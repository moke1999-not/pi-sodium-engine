import assert from "node:assert/strict";
import { test } from "node:test";
import { historyPropsEqual, installRenderMemo } from "../renderer/render-memo.mjs";
import { createEngine } from "../renderer/core.mjs";

const props = () => ({ entries: [{ kind: "message", message: { id: "a", role: "user", content: "hello", attachments: [] } }], isRunning: false });
function fixture({ frozen = false, missing = false } = {}) {
  const original = (a, b) => a === b;
  const type = { $$typeof: Symbol.for("react.memo"), type() {}, compare: original };
  if (frozen) Object.freeze(type);
  const row = { __reactFiber$fixture: { tag: 5, return: { tag: 14, elementType: type, memoizedProps: props(), return: null } } };
  let rows = missing ? [] : [row];
  const observers = [];
  class Observer {
    constructor(callback) { this.callback = callback; observers.push(this); }
    observe() { this.active = true; }
    disconnect() { this.active = false; }
    trigger() { this.callback([{ addedNodes: [{ nodeType: 1, matches: () => true }] }]); }
  }
  const nodes = [];
  const env = { MutationObserver: Observer, document: {
    body: {}, querySelectorAll: () => rows,
    createElement: () => ({ setAttribute() {}, remove() { nodes.splice(nodes.indexOf(this), 1); } }),
    head: { append(node) { nodes.push(node); } },
  }, localStorage: { getItem: () => '{"timestampCache":false,"rowObservationCache":false}', setItem() {} } };
  return { env, type, row, original, observers, nodes, mount() { rows = [row]; } };
}

test("history equality reuses equal serialized entries and keeps changed data visible", () => {
  const a = props(), b = props();
  assert.equal(historyPropsEqual(a, b), true);
  for (const change of [
    p => { p.entries[0].message.content += "!"; },
    p => { p.entries[0].message.attachments.push({ name: "new" }); },
    p => { p.entries[0].message.revision = 2; },
    p => { p.entries.push(structuredClone(p.entries[0])); },
    p => { p.isRunning = true; },
    p => { p.liveTurnId = "new"; },
    p => { p.unknown = undefined; },
  ]) { const next = props(); change(next); assert.equal(historyPropsEqual(a, next), false); }
});

test("history equality rejects accessors, symbols, Maps and excessive or cyclic input", () => {
  let reads = 0;
  const getter = props();
  Object.defineProperty(getter.entries[0].message, "content", { get() { reads++; return "hello"; } });
  assert.equal(historyPropsEqual(getter, props()), false);
  assert.equal(reads, 0);
  const a = props(), b = props();
  a[Symbol("new")] = b[Symbol("new")] = true;
  assert.equal(historyPropsEqual(a, b), false);
  const x = props(), y = props();
  x.entries[0].message.data = new Map(); y.entries[0].message.data = new Map();
  assert.equal(historyPropsEqual(x, y), false);
  x.entries[0].message.data = x; y.entries[0].message.data = y;
  assert.equal(historyPropsEqual(x, y), false);
  x.entries = Array.from({ length: 4097 }, () => 1); y.entries = [...x.entries];
  assert.equal(historyPropsEqual(x, y), false);
  const proxy = new Proxy(props(), { ownKeys() { throw Error("unsupported"); } });
  assert.equal(historyPropsEqual(proxy, props()), false);
});

test("recognized memo wrapper is restored exactly and retained wrappers stay native", () => {
  const f = fixture(), before = Object.getOwnPropertyDescriptor(f.type, "compare");
  const cache = installRenderMemo(f.env), retained = f.type.compare;
  assert.equal(cache.stats().supported, true);
  assert.equal(f.observers[0].active, false);
  const a = props();
  assert.equal(retained(a, a), true);
  assert.equal(retained(a, props()), true);
  assert.equal(cache.stats().reused, 1);
  cache.dispose(); cache.dispose();
  assert.deepEqual(Object.getOwnPropertyDescriptor(f.type, "compare"), before);
  const stats = cache.stats();
  assert.equal(retained(a, props()), false);
  assert.deepEqual(cache.stats(), stats);
});

test("disposal preserves a later comparator wrapper", () => {
  const f = fixture(), cache = installRenderMemo(f.env), sodium = f.type.compare;
  const later = (a, b) => sodium(a, b);
  f.type.compare = later;
  cache.dispose();
  assert.equal(f.type.compare, later);
  assert.equal(f.type.compare(props(), props()), false);
});

test("discovery can wait for a transcript and stops after matching", () => {
  const f = fixture({ missing: true }), cache = installRenderMemo(f.env);
  assert.equal(cache.stats().status, "waiting");
  f.mount(); f.observers[0].trigger();
  assert.equal(cache.stats().supported, true);
  assert.equal(f.observers[0].active, false);
  cache.dispose();
});

test("unsupported or read-only hosts stop discovery without modifying their comparator", () => {
  for (const frozen of [false, true]) {
    const f = fixture({ frozen });
    if (!frozen) f.row.__reactFiber$fixture.return.memoizedProps.other = true;
    const cache = installRenderMemo(f.env);
    for (let i = 0; i < 8; i++) f.observers[0].trigger();
    assert.equal(cache.stats().discoveries, 4);
    assert.equal(cache.stats().status, "unsupported");
    assert.equal(f.type.compare, f.original);
    assert.equal(f.observers[0].active, false);
    cache.dispose();
  }
  const cache = installRenderMemo({});
  assert.equal(cache.stats().supported, false);
  cache.dispose();
});

test("engine toggle, re-enable and unload own the memo comparator and observer", () => {
  const f = fixture(), engine = createEngine(f.env);
  assert.equal(engine.getRenderMemoStats(), null, "experimental reuse is opt-in");
  engine.setOptions({ renderMemo: true });
  assert.equal(engine.getRenderMemoStats().supported, true);
  assert.equal(f.type.compare(props(), props()), true);
  engine.setOptions({ renderMemo: false });
  assert.equal(engine.getRenderMemoStats(), null);
  assert.equal(f.type.compare, f.original);
  engine.setOptions({ renderMemo: true });
  assert.equal(f.type.compare(props(), props()), true);
  engine.setOptions({ enabled: false });
  assert.equal(f.type.compare, f.original);
  engine.setOptions({ enabled: true });
  engine.dispose();
  assert.equal(f.type.compare, f.original);
  assert.equal(f.nodes.length, 0);
  assert(f.observers.every(observer => !observer.active));
});

test("day and timezone changes suspend additional reuse", () => {
  for (const zoneChange of [false, true]) {
    const f = fixture();
    let instant = Date.UTC(2026, 0, 1, 12), offset = 0;
    f.env.Date = class extends Date {
      constructor() { super(instant); }
      getTimezoneOffset() { return offset; }
    };
    const cache = installRenderMemo(f.env);
    assert.equal(f.type.compare(props(), props()), true);
    if (zoneChange) offset = 60; else instant += 86400000;
    assert.equal(f.type.compare(props(), props()), false);
    assert.equal(cache.stats().supported, false);
    cache.dispose();
    assert.equal(f.type.compare, f.original);
  }
});

test("startup reports both activation and rollback failures and removes its style", () => {
  class LocalDate extends Date {}
  const f = fixture();
  f.env.localStorage.getItem = () => null;
  f.env.Date = LocalDate; f.env.Intl = Intl;
  f.env.Element = class { querySelectorAll() {} };
  f.env.MutationObserver = class { constructor() {
    Object.defineProperty(LocalDate.prototype, "toLocaleString", { configurable: false });
    throw new Error("observer failed");
  } };
  assert.throws(() => createEngine(f.env), error => error instanceof AggregateError
    && error.errors[0].message === "observer failed" && error.errors[1] instanceof TypeError);
  assert.equal(f.nodes.length, 0);
});

test("history equality preserves key order and enumerability of rendered data", () => {
  const a = props(), b = props();
  a.entries[0].message.data = { a: 1, b: 2 };
  b.entries[0].message.data = { b: 2, a: 1 };
  assert.equal(historyPropsEqual(a, b), false);
  b.entries[0].message.data = { a: 1, b: 2 };
  Object.defineProperty(b.entries[0].message.data, "a", { enumerable: false });
  assert.equal(historyPropsEqual(a, b), false);
});

test("discovery and disposal leave comparator accessors untouched", () => {
  const f = fixture();
  let reads = 0;
  const getter = () => { reads++; return f.original; };
  Object.defineProperty(f.type, "compare", { get: getter, configurable: true });
  const unavailable = installRenderMemo(f.env);
  assert.equal(unavailable.stats().supported, false);
  unavailable.dispose();
  assert.equal(reads, 0);
  const g = fixture(), cache = installRenderMemo(g.env);
  Object.defineProperty(g.type, "compare", { get: getter, configurable: true });
  cache.dispose();
  assert.equal(Object.getOwnPropertyDescriptor(g.type, "compare").get, getter);
  assert.equal(reads, 0);
});

test("running and live histories never enter structural comparison", () => {
  for (const state of [{ isRunning: true }, { liveTurnId: "active" }]) {
    const a = Object.assign(props(), state), b = Object.assign(props(), state);
    let scans = 0;
    for (const p of [a, b]) p.entries = new Proxy(p.entries, { ownKeys(target) { scans++; return Reflect.ownKeys(target); } });
    assert.equal(historyPropsEqual(a, b), false);
    assert.equal(scans, 0);
  }
  const a = props(), b = props();
  delete a.isRunning; delete b.isRunning;
  assert.equal(historyPropsEqual(a, b), false, "missing execution state cannot establish settled history");
});

test("ineligible history skips clock reads and comparison counters", () => {
  const f = fixture();
  let clocks = 0;
  f.env.Date = class extends Date { constructor() { super(); clocks++; } };
  const cache = installRenderMemo(f.env);
  clocks = 0;
  for (const change of [
    p => { p.isRunning = true; },
    p => { p.liveTurnId = "active"; },
    p => { p.entries.push(structuredClone(p.entries[0])); },
    p => { p.liveDelegations = new Map(); },
    p => { p.unknown = true; },
  ]) {
    const a = props(), b = props(); change(b);
    assert.equal(f.type.compare(a, b), false);
  }
  const a = props(), b = props(); a.isRunning = b.isRunning = true;
  assert.equal(f.type.compare(a, b), false);
  assert.equal(clocks, 0);
  assert.equal(cache.stats().comparisons, 0);
  assert.equal(f.type.compare(props(), props()), true);
  assert.equal(clocks, 1);
  assert.equal(cache.stats().comparisons, 1);
  cache.dispose();
});

test("length mismatch rejects before scanning entry keys", () => {
  const a = props(), b = props();
  b.entries.push(structuredClone(b.entries[0]));
  let scans = 0;
  for (const p of [a, b]) p.entries = new Proxy(p.entries, { ownKeys(target) { scans++; return Reflect.ownKeys(target); } });
  assert.equal(historyPropsEqual(a, b), false);
  assert.equal(scans, 0);
});

test("a changed final entry rejects before walking earlier rebuilt entries", () => {
  const a = props(), b = props();
  for (const p of [a, b]) p.entries.push({ kind: "message", message: { id: "last", content: "before" } });
  b.entries[1].message.content = "after";
  let scans = 0;
  for (const p of [a, b]) p.entries[0] = new Proxy(p.entries[0], { ownKeys(target) { scans++; return Reflect.ownKeys(target); } });
  assert.equal(historyPropsEqual(a, b), false);
  assert.equal(scans, 0);
});
