// PI 0.25.0-beta.2 formats every transcript timestamp with
// Date#toLocaleTimeString / Date#toLocaleString plus an options object. Each such
// call builds a new Intl.DateTimeFormat inside the engine, which was the largest
// renderer CPU cost when switching sessions. This layer reuses one formatter for
// exactly those two option shapes. Any other call goes to the native method.

const TIME_KEYS = ["hour", "minute", "second", "hour12"];
const DATE_TIME_KEYS = ["year", "month", "day", ...TIME_KEYS];
const EXPECTED = { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false };
const MAX_LOCALES = 32;

function matches(options, keys) {
  if (!options || typeof options !== "object" || Object.getPrototypeOf(options) !== Object.prototype) return false;
  const own = Object.keys(options);
  return own.length === keys.length && keys.every(key => Object.prototype.hasOwnProperty.call(options, key) && options[key] === EXPECTED[key]);
}

export function installTimestampCache(env = globalThis) {
  const DateCtor = env.Date ?? globalThis.Date, IntlNs = env.Intl ?? globalThis.Intl;
  const proto = DateCtor.prototype;
  const native = { toLocaleString: proto.toLocaleString, toLocaleTimeString: proto.toLocaleTimeString };
  const getTime = proto.getTime, getTimezoneOffset = proto.getTimezoneOffset;
  const getSeconds = proto.getSeconds, getUTCSeconds = proto.getUTCSeconds;
  const cache = new Map();
  const stats = { hits: 0, misses: 0 };
  let disposed = false;
  // Formatters are pinned to UTC and receive the instant shifted by the current local
  // offset, so a system time-zone change takes effect immediately without invalidation.
  const formatter = (shape, locale, options) => {
    const key = shape + "\u0000" + (locale ?? "");
    let value = cache.get(key);
    if (!value) {
      if (cache.size >= MAX_LOCALES) cache.clear();
      value = new IntlNs.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
      cache.set(key, value);
      stats.misses++;
    } else stats.hits++;
    return value;
  };
  const wrap = (name, shape, keys) => function (locale, options) {
    // Keep dates with sub-minute historical offsets native; Date#getTimezoneOffset loses seconds.
    if (!disposed && arguments.length === 2 && (typeof locale === "string" || locale === undefined) && matches(options, keys)
        && this instanceof DateCtor) {
      try {
        const time = getTime.call(this);
        const shifted = new DateCtor(time - getTimezoneOffset.call(this) * 60000);
        if (time < 0 || getSeconds.call(this) !== getUTCSeconds.call(shifted)) return native[name].apply(this, arguments);
        return formatter(shape, locale, options).format(shifted);
      } catch { /* fall through to native */ }
    }
    return native[name].apply(this, arguments);
  };
  const patched = { toLocaleString: wrap("toLocaleString", "d", DATE_TIME_KEYS), toLocaleTimeString: wrap("toLocaleTimeString", "t", TIME_KEYS) };
  for (const name of Object.keys(patched)) {
    Object.defineProperty(patched[name], "name", { value: name });
    proto[name] = patched[name];
  }
  return {
    stats: () => ({ ...stats, formatters: cache.size }),
    dispose() {
      if (disposed) return;
      disposed = true;
      // Restore only methods still owned by this layer, so a later patch by someone else is not clobbered.
      for (const name of Object.keys(patched)) if (proto[name] === patched[name]) proto[name] = native[name];
      cache.clear();
    },
  };
}
