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
  const cache = new Map();
  const stats = { hits: 0, misses: 0 };
  const formatter = (shape, locale, options) => {
    const key = shape + "\u0000" + locale;
    let value = cache.get(key);
    if (!value) {
      if (cache.size >= MAX_LOCALES) cache.clear();
      value = new IntlNs.DateTimeFormat(locale, options);
      cache.set(key, value);
      stats.misses++;
    } else stats.hits++;
    return value;
  };
  const wrap = (name, shape, keys) => function (locale, options) {
    // Only a single string (or absent) locale and the exact PI option shape are cached;
    // invalid dates keep native output ("Invalid Date").
    if (!disposed && arguments.length === 2 && (typeof locale === "string" || locale === undefined) && matches(options, keys)
        && this instanceof DateCtor && !Number.isNaN(this.getTime())) {
      try { return formatter(shape, locale ?? "", options).format(this); } catch { /* fall through to native */ }
    }
    return native[name].apply(this, arguments);
  };
  const patched = { toLocaleString: wrap("toLocaleString", "d", DATE_TIME_KEYS), toLocaleTimeString: wrap("toLocaleTimeString", "t", TIME_KEYS) };
  for (const name of Object.keys(patched)) {
    Object.defineProperty(patched[name], "name", { value: name });
    proto[name] = patched[name];
  }
  let disposed = false;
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
