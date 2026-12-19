// PI 0.25.0-beta.2 and beta.4 format transcript timestamps with
// Date#toLocaleTimeString / Date#toLocaleString plus an options object. Each such
// call builds a new Intl.DateTimeFormat inside the engine, which was the largest
// renderer CPU cost when switching sessions. This layer reuses one formatter for
// exactly those two option shapes. Any other call goes to the native method.

const TIME = { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false };
const DATE_TIME = { year: "numeric", month: "2-digit", day: "2-digit", ...TIME };
const INTL_KEYS = ["localeMatcher", "calendar", "numberingSystem", "hour12", "hourCycle", "timeZone",
  "weekday", "era", "year", "month", "day", "dayPeriod", "hour", "minute", "second",
  "fractionalSecondDigits", "timeZoneName", "formatMatcher", "dateStyle", "timeStyle"];
const MAX_LOCALES = 32;

function optionMatcher(expected) {
  const keys = Object.keys(expected);
  const extraKeys = INTL_KEYS.filter(key => !Object.hasOwn(expected, key));
  return options => {
    if (!options || typeof options !== "object" || Object.getPrototypeOf(options) !== Object.prototype
        || Reflect.ownKeys(options).length !== keys.length) return false;
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(options, key);
      if (!descriptor || !Object.hasOwn(descriptor, "value") || descriptor.value !== expected[key]) return false;
    }
    for (const key of extraKeys) if (key in options) return false;
    return true;
  };
}

export function installTimestampCache(env = globalThis) {
  const DateCtor = env.Date ?? globalThis.Date, IntlNs = env.Intl ?? globalThis.Intl;
  const proto = DateCtor.prototype;
  const native = { toLocaleString: proto.toLocaleString, toLocaleTimeString: proto.toLocaleTimeString };
  const descriptors = Object.fromEntries(Object.keys(native).map(name => [name, Object.getOwnPropertyDescriptor(proto, name)]));
  const getTime = proto.getTime, getTimezoneOffset = proto.getTimezoneOffset;
  const getSeconds = proto.getSeconds, getUTCSeconds = proto.getUTCSeconds;
  const cache = new Map();
  const stats = { hits: 0, misses: 0 };
  let disposed = false;
  // Formatters are pinned to UTC and receive the instant shifted by the current local
  // offset, so a system time-zone change takes effect immediately without invalidation.
  const formatter = (shape, locale, expected) => {
    const key = locale === undefined ? shape : shape + "\u0000" + locale;
    let value = cache.get(key);
    if (!value) {
      value = new IntlNs.DateTimeFormat(locale, { ...expected, timeZone: "UTC" });
      if (cache.size >= MAX_LOCALES) cache.clear();
      cache.set(key, value);
      stats.misses++;
    } else stats.hits++;
    return value;
  };
  const wrap = (name, shape, expected) => {
    const matches = optionMatcher(expected);
    return function (locale, options) {
      // Keep dates with sub-minute historical offsets native; Date#getTimezoneOffset loses seconds.
      if (!disposed && arguments.length === 2 && (typeof locale === "string" || locale === undefined)
          && this instanceof DateCtor) {
        try {
          const time = getTime.call(this);
          if (Number.isFinite(time) && time >= 0 && matches(options)) {
            const shifted = new DateCtor(time - getTimezoneOffset.call(this) * 60000);
            if (getSeconds.call(this) === getUTCSeconds.call(shifted)) return formatter(shape, locale, expected).format(shifted);
          }
        } catch { /* fall through to native */ }
      }
      return native[name].apply(this, arguments);
    };
  };
  const patched = { toLocaleString: wrap("toLocaleString", "d", DATE_TIME), toLocaleTimeString: wrap("toLocaleTimeString", "t", TIME) };
  const restore = () => {
    for (const name of Object.keys(patched)) if (proto[name] === patched[name]) {
      if (descriptors[name]) Object.defineProperty(proto, name, descriptors[name]);
      else delete proto[name];
    }
  };
  try {
    for (const name of Object.keys(patched)) {
      if (descriptors[name] && !("value" in descriptors[name])) throw new TypeError("Timestamp cache cannot replace accessor " + name);
      Object.defineProperty(patched[name], "name", { value: name });
      proto[name] = patched[name];
      if (proto[name] !== patched[name]) throw new TypeError("Timestamp cache could not install " + name);
    }
  } catch (error) {
    disposed = true;
    restore();
    cache.clear();
    throw error;
  }
  return {
    stats: () => ({ ...stats, formatters: cache.size }),
    dispose() {
      if (disposed) return;
      disposed = true;
      // Restore only methods still owned by this layer, so a later patch by someone else is not clobbered.
      restore();
      cache.clear();
    },
  };
}
