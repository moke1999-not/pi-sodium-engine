import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { DEFAULT_OPTIONS, STORAGE_KEY, normalizeOptions, buildHostCss, createEngine } from "../renderer/core.mjs";
import { percentile95, startSample } from "../renderer/probe.mjs";
import { installTimestampCache } from "../renderer/timestamp.mjs";

const TIME = { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false };
const DATE_TIME = { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false };

test("manifest keeps the checked beta.2-through-beta.4 compatibility range", async () => {
  const manifest = JSON.parse(await readFile(new URL("../manifest.json", import.meta.url), "utf8"));
  assert.equal(manifest.version, "0.1.20");
  assert.equal(manifest.engines.piDesktop, ">=0.25.0-beta.2 <0.25.0-beta.5");
  assert.deepEqual(manifest.permissions, ["renderer.extension"]);
});

test("timestamp cache keeps PI output, reuses formatters and restores natives", () => {
  const nativeString = Date.prototype.toLocaleString, nativeTime = Date.prototype.toLocaleTimeString;
  const dates = Array.from({ length: 60 }, (_, i) => new Date(i * 3.3e9));
  const expected = l => dates.map(d => [nativeTime.call(d, l, TIME), nativeString.call(d, l, DATE_TIME)]);
  const want = ["en", "zh-CN", "zh-TW", "ja"].map(expected);
  const cache = installTimestampCache(globalThis);
  try {
    const got = ["en", "zh-CN", "zh-TW", "ja"].map(l => dates.map(d => [d.toLocaleTimeString(l, TIME), d.toLocaleString(l, DATE_TIME)]));
    assert.deepEqual(got, want);
    assert.equal(cache.stats().formatters, 8);
    assert.ok(cache.stats().hits >= 400);
    // Other shapes and inputs keep native behavior.
    const d = dates[5];
    assert.equal(d.toLocaleString(), nativeString.call(d));
    assert.equal(d.toLocaleString("en", { ...DATE_TIME, timeZone: "UTC" }), nativeString.call(d, "en", { ...DATE_TIME, timeZone: "UTC" }));
    assert.equal(d.toLocaleTimeString(["en"], TIME), nativeTime.call(d, ["en"], TIME));
    assert.equal(new Date("x").toLocaleString("en", DATE_TIME), "Invalid Date");
    assert.throws(() => d.toLocaleString("not a locale!!", DATE_TIME), RangeError);
    assert.equal(cache.stats().formatters, 8);
  } finally { cache.dispose(); cache.dispose(); }
  assert.equal(Date.prototype.toLocaleString, nativeString);
  assert.equal(Date.prototype.toLocaleTimeString, nativeTime);
});

test("timestamp cache follows a time-zone change while formatters stay cached", () => {
  const previous = process.env.TZ;
  const d = new Date(Date.UTC(2026, 0, 1, 12, 0, 0));
  const old = new Date(Date.UTC(1900, 0, 1, 12, 0, 0));
  const cache = installTimestampCache(globalThis);
  try {
    process.env.TZ = "UTC";
    assert.equal(d.toLocaleTimeString("en-US", TIME), "12:00:00");
    process.env.TZ = "Asia/Tokyo";
    assert.equal(d.toLocaleTimeString("en-US", TIME), "21:00:00");
    process.env.TZ = "America/St_Johns";
    const want = [d.toLocaleTimeString("en-US", { ...TIME, timeZone: "America/St_Johns" }), d.toLocaleString("en-US", { ...DATE_TIME, timeZone: "America/St_Johns" })];
    assert.deepEqual([d.toLocaleTimeString("en-US", TIME), d.toLocaleString("en-US", DATE_TIME)], want);
    // Pre-1970 offsets can include seconds, so those dates stay on the native path.
    const misses = cache.stats().misses;
    old.toLocaleString("en-US", DATE_TIME);
    assert.equal(cache.stats().misses, misses);
  } finally {
    cache.dispose();
    if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous;
  }
});

test("timestamp cache disposal does not clobber a later patch", () => {
  const native = Date.prototype.toLocaleString;
  const cache = installTimestampCache(globalThis);
  const later = function () { return "later"; };
  Date.prototype.toLocaleString = later;
  cache.dispose();
  assert.equal(Date.prototype.toLocaleString, later);
  Date.prototype.toLocaleString = native;
});

test("disposed timestamp wrappers stay native when retained by a later layer", () => {
  class LocalDate extends Date {}
  const calls = { toLocaleString: 0, toLocaleTimeString: 0 };
  const names = Object.keys(calls);
  for (const name of names) LocalDate.prototype[name] = function (...args) {
    calls[name]++;
    return Date.prototype[name].apply(this, args);
  };
  const date = new LocalDate(1_700_000_000_000);
  const args = { toLocaleString: ["en", DATE_TIME], toLocaleTimeString: ["en", TIME] };
  const expected = Object.fromEntries(names.map(name => [name, date[name](...args[name])]));
  calls.toLocaleString = calls.toLocaleTimeString = 0;
  const cache = installTimestampCache({ Date: LocalDate, Intl });
  for (const name of names) date[name](...args[name]);
  assert.equal(cache.stats().formatters, 2);
  const later = {};
  for (const name of names) {
    const sodium = LocalDate.prototype[name];
    later[name] = function (...values) { return sodium.apply(this, values); };
    LocalDate.prototype[name] = later[name];
  }
  cache.dispose(); cache.dispose();
  const disposed = cache.stats();
  for (const name of names) {
    assert.equal(LocalDate.prototype[name], later[name]);
    assert.equal(date[name](...args[name]), expected[name]);
    assert.equal(date[name](...args[name]), expected[name]);
  }
  assert.deepEqual(calls, { toLocaleString: 2, toLocaleTimeString: 2 });
  assert.deepEqual(cache.stats(), disposed);
  assert.equal(disposed.formatters, 0);
  const reinstalled = installTimestampCache({ Date: LocalDate, Intl });
  for (const name of names) date[name](...args[name]);
  assert.equal(reinstalled.stats().formatters, 2);
  reinstalled.dispose();
  for (const name of names) assert.equal(LocalDate.prototype[name], later[name]);
});

test("timestamp cache reuses a formatter for the default locale", () => {
  const cache = installTimestampCache({ Date, Intl });
  try {
    const date = new Date(2026, 11, 11, 8, 9, 10);
    const options = { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false };
    const expected = new Intl.DateTimeFormat(undefined, options).format(date);
    assert.equal(date.toLocaleTimeString(undefined, options), expected);
    assert.equal(date.toLocaleTimeString(undefined, options), expected);
    assert.deepEqual([cache.stats().hits, cache.stats().misses], [1, 1]);
  } finally { cache.dispose(); }
});

test("empty locales still throw after warming the default locale", () => {
  class LocalDate extends Date {}
  const cache = installTimestampCache({ Date: LocalDate, Intl });
  try {
    const date = new LocalDate(2026, 0, 1);
    for (const [name, options] of [["toLocaleString", DATE_TIME], ["toLocaleTimeString", TIME]]) {
      date[name](undefined, options);
      assert.throws(() => date[name]("", options), RangeError);
    }
  } finally { cache.dispose(); }
});

test("failed timestamp installation rolls back both methods and descriptors", () => {
  for (const silent of [false, true]) {
    class LocalDate extends Date {}
    const native = Date.prototype.toLocaleString, nativeTime = Date.prototype.toLocaleTimeString;
    Object.defineProperty(LocalDate.prototype, "toLocaleString", { value: native, writable: true, configurable: true });
    Object.defineProperty(LocalDate.prototype, "toLocaleTimeString", silent
      ? { get: () => nativeTime, set() {}, configurable: true }
      : { value: nativeTime, writable: false, configurable: true });
    const before = Object.getOwnPropertyDescriptors(LocalDate.prototype);
    assert.throws(() => installTimestampCache({ Date: LocalDate, Intl }));
    assert.deepEqual(Object.getOwnPropertyDescriptors(LocalDate.prototype), before);
  }
});

test("failed row-cache startup releases the engine style and timestamp hooks", () => {
  class LocalDate extends Date {}
  const before = Object.getOwnPropertyDescriptors(LocalDate.prototype);
  const env = { ...engineEnv(), Date: LocalDate, Intl,
    Element: class { querySelectorAll() {} },
    MutationObserver: class { constructor() { throw new Error("Simulated observer construction failure"); } },
  };
  assert.throws(() => createEngine(env), /Simulated observer construction failure/);
  assert.equal(env.nodes.length, 0, "failed startup must not leave a host style");
  assert.deepEqual(Object.getOwnPropertyDescriptors(LocalDate.prototype), before);
});

test("failed re-enable preserves settings, hooks and styles and allows retry", () => {
  class LocalDate extends Date {}
  const saved = '{"enabled":false}';
  const env = { ...engineEnv(saved), Date: LocalDate, Intl,
    Element: class { querySelectorAll() {} },
    MutationObserver: class { constructor() { throw new Error("observer unavailable"); } },
  };
  const engine = createEngine(env);
  try {
    assert.throws(() => engine.setOptions({ enabled: true }), /observer unavailable/);
    assert.equal(engine.getOptions().enabled, false);
    assert.equal(engine.getTimestampStats(), null);
    assert.equal(LocalDate.prototype.toLocaleString, Date.prototype.toLocaleString);
    assert.equal(env.nodes[0].textContent, "");
    assert.equal(env.storage.get(STORAGE_KEY), saved);
    engine.setOptions({ enabled: true, rowObservationCache: false });
    assert.ok(engine.getTimestampStats());
    assert.ok(env.nodes[0].textContent);
    let writes = 0;
    Object.defineProperty(env.nodes[0], "textContent", { set() { writes++; } });
    engine.setOptions({ timestampCache: false });
    assert.equal(writes, 0, "cache changes leave the stylesheet untouched");
  } finally { engine.dispose(); }
});

test("timestamp installation rejects accessor hooks without calling their setters", () => {
  class LocalDate extends Date {}
  const native = Date.prototype.toLocaleString;
  let current = native, writes = 0;
  Object.defineProperty(LocalDate.prototype, "toLocaleString", {
    get: () => current, set(value) { writes++; current = value; },
  });
  assert.throws(() => installTimestampCache({ Date: LocalDate, Intl }), /cannot replace accessor/);
  assert.equal(current, native);
  assert.equal(writes, 0);
});

test("engine toggles the timestamp cache with its options", () => {
  const native = Date.prototype.toLocaleString;
  const engine = createEngine(engineEnv());
  assert.notEqual(Date.prototype.toLocaleString, native);
  assert.ok(engine.getRowObservationStats());
  engine.setOptions({ rowObservationCache: false });
  assert.equal(engine.getRowObservationStats(), null);
  engine.setOptions({ rowObservationCache: true });
  assert.ok(engine.getRowObservationStats());
  engine.setOptions({ timestampCache: false });
  assert.equal(Date.prototype.toLocaleString, native);
  assert.equal(engine.getTimestampStats(), null);
  engine.setOptions({ timestampCache: true });
  assert.notEqual(Date.prototype.toLocaleString, native);
  engine.setOptions({ enabled: false });
  assert.equal(Date.prototype.toLocaleString, native);
  engine.setOptions({ enabled: true });
  engine.dispose();
  assert.equal(Date.prototype.toLocaleString, native);
});

test("options reject invalid values and unknown keys", () => {
  assert.deepEqual(normalizeOptions({ enabled: false, details: "false", extra: true }), { ...DEFAULT_OPTIONS, enabled: false });
  for (const invalid of [null, 1, [], "false"]) assert.deepEqual(normalizeOptions(invalid), DEFAULT_OPTIONS);
});

test("rules are reversible and touch only the declared display paths", () => {
  assert.equal(buildHostCss({ enabled: false }), "");
  const css = buildHostCss(DEFAULT_OPTIONS);
  assert.ok(css.includes('.session-pane[data-visible="false"] .tool-spinner'));
  assert.doesNotMatch(css, /transition|sidebar|duration/);
  assert.match(css, /animation-play-state/);
  assert.doesNotMatch(css, /display:|content-visibility:|grid-template-rows:|overflow:|scroll|will-change|animation:\s*none/);
  assert.doesNotMatch(buildHostCss({ hiddenMotion: false }), /animation-play-state/);
});

function engineEnv(saved = null, denied = false) {
  const nodes = [];
  const storage = new Map(saved === null ? [] : [[STORAGE_KEY, saved]]);
  return { nodes, storage, document: {
    createElement: () => ({ textContent: "", setAttribute() {}, remove() { const at = nodes.indexOf(this); if (at >= 0) nodes.splice(at, 1); } }),
    head: { append: node => nodes.push(node) },
  }, localStorage: {
    getItem: key => { if (denied) throw Error("denied"); return storage.get(key); },
    setItem: (key, value) => { if (denied) throw Error("denied"); storage.set(key, value); },
  } };
}

test("engine persistence, immediate rollback and idempotent disposal", () => {
  const env = engineEnv('{"hiddenMotion":false}');
  const engine = createEngine(env);
  assert.equal(env.nodes.length, 1);
  assert.equal(engine.getOptions().hiddenMotion, false);
  engine.setOptions({ enabled: false });
  assert.equal(env.nodes[0].textContent, "");
  assert.equal(JSON.parse(env.storage.get(STORAGE_KEY)).enabled, false);
  engine.dispose(); engine.dispose(); engine.setOptions({ enabled: true });
  assert.equal(env.nodes.length, 0);
  const restored = createEngine(env);
  assert.equal(restored.getOptions().enabled, false);
  restored.dispose();
});

test("denied storage and corrupt preferences do not prevent cleanup", () => {
  for (const env of [engineEnv("invalid"), engineEnv(null, true)]) {
    const engine = createEngine(env);
    assert.deepEqual(engine.getOptions(), DEFAULT_OPTIONS);
    engine.setOptions({ enabled: false });
    assert.equal(env.nodes[0].textContent, "");
    engine.dispose(); assert.equal(env.nodes.length, 0);
  }
});

function probeEnv(supported = ["longtask", "event"]) {
  let now = 0, seq = 0;
  const raf = new Map(), timers = new Map(), listeners = new Map(), observers = [];
  class Observer {
    static supportedEntryTypes = supported;
    constructor(callback) { this.callback = callback; observers.push(this); }
    observe(options) { this.type = options.type; this.options = options; }
    disconnect() { this.disconnected = true; }
    takeRecords() { return []; }
    send(entries) { this.callback({ getEntries: () => entries }); }
  }
  const env = { performance: { now: () => now }, PerformanceObserver: Observer,
    requestAnimationFrame: cb => { raf.set(++seq, cb); return seq; }, cancelAnimationFrame: id => raf.delete(id),
    setTimeout: cb => { timers.set(++seq, cb); return seq; }, clearTimeout: id => timers.delete(id),
    document: { hidden: false, addEventListener: (type, cb) => listeners.set(type, cb), removeEventListener: type => listeners.delete(type) },
  };
  return { env, raf, timers, listeners, observers,
    frame(time) { now = time; const callbacks = [...raf.values()]; raf.clear(); callbacks.forEach(cb => cb(time)); },
    end() { [...timers.values()].forEach(cb => cb()); },
    hide() { env.document.hidden = true; listeners.get("visibilitychange")?.(); },
  };
}

test("percentiles and finite sampling report only numeric aggregates", () => {
  assert.equal(percentile95([]), null); assert.equal(percentile95([10, 30, 20]), 30);
  const p = probeEnv(); let result;
  startSample(p.env, report => { result = report; });
  p.frame(0); p.frame(16); p.frame(36);
  p.observers[0].send([{ startTime: -1, duration: 90 }, { startTime: 2, duration: 60 }]);
  p.observers[1].send([{ startTime: 3, duration: 24, name: "private draft must not be stored" }]);
  p.end();
  assert.equal(result.frameP95Ms, 20); assert.equal(result.longTasks, 1); assert.equal(result.eventP95Ms, 24);
  assert.equal(result.reason, "complete"); assert.doesNotMatch(JSON.stringify(result), /private draft/);
  assert.equal(p.raf.size + p.timers.size + p.listeners.size, 0);
  assert.ok(p.observers.every(observer => observer.disconnected));
});

test("cancel and hidden-window interruption release all resources", () => {
  for (const hide of [true, false]) {
    const p = probeEnv([]); let called = 0, result;
    const cancel = startSample(p.env, report => { called++; result = report; });
    if (hide) p.hide(); else cancel();
    cancel(); p.end();
    assert.equal(called, hide ? 1 : 0);
    if (hide) { assert.equal(result.reason, "hidden"); assert.equal(result.longTaskSupported, false); }
    assert.equal(p.raf.size + p.timers.size + p.listeners.size, 0);
  }
});

test("sampling buffers stay bounded", () => {
  const p = probeEnv(); let result;
  startSample(p.env, report => { result = report; });
  for (let i = 0; i < 5000; i++) p.frame(i * 16);
  p.observers[1].send(Array.from({ length: 400 }, (_, i) => ({ startTime: i, duration: 24 })));
  p.end();
  assert.equal(result.frameSamples, 4096); assert.equal(result.eventSamples, 256); assert.equal(result.truncated, true);
});
