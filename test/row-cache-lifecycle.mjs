import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";

// Synthetic source-module fixture; never attaches to installed PI or user profiles.
const baseline = process.argv.includes("--baseline");
const source = await readFile(new URL(baseline ? "./artifacts/pre-0.1.7-renderer-row-cache.mjs" : "../renderer/row-cache.mjs", import.meta.url));
const server = createServer((request, response) => {
  if (request.url === "/row-cache.mjs") {
    response.writeHead(200, { "Content-Type": "text/javascript" }).end(source);
  } else response.writeHead(200, { "Content-Type": "text/html" }).end('<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><body></body>');
});
let browser;
const checks = [];
const check = (name, actual, expected) => { assert.deepEqual(actual, expected, name); checks.push(name); };
try {
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
  browser = await chromium.launch({ executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("http://127.0.0.1:" + server.address().port);
  await page.evaluate(async () => {
    const { installRowObservationCache, ROW_SELECTOR } = await import("/row-cache.mjs");
    const NativeObserver = MutationObserver;
    const active = new Set();
    let cleanupRecords = 0;
    window.MutationObserver = class extends NativeObserver {
      constructor(callback) {
        super((records, observer) => {
          if (observer.cleanup) cleanupRecords += records.length;
          callback(records, observer);
        });
      }
      observe(target, config) {
        if (target.dataset?.rejectObserver) throw new Error("Simulated observation failure");
        super.observe(target, config);
        this.cleanup = !config.attributes;
        active.add(this);
      }
      disconnect() { super.disconnect(); active.delete(this); }
    };
    window.probe = {
      install: () => installRowObservationCache(window), selector: ROW_SELECTOR,
      active: () => active.size,
      cleanupRecords: () => cleanupRecords,
      settle: () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      root(rows = 16) {
        const node = document.createElement("section");
        node.className = "thread-content";
        for (let i = 0; i < rows; i++) {
          const row = document.createElement("p");
          row.dataset.messageId = String(i);
          row.textContent = "synthetic log ".repeat(640);
          node.append(row);
        }
        document.body.append(node);
        return node;
      },
    };
    window.cache = probe.install();
  });
  const removal = await page.evaluate(async () => {
    const roots = Array.from({ length: 24 }, () => probe.root());
    for (const root of roots) root.querySelectorAll(probe.selector);
    const before = { roots: cache.stats().roots, observers: probe.active() };
    for (const root of roots) root.remove();
    await probe.settle();
    return { before, after: { roots: cache.stats().roots, observers: probe.active() } };
  });
  check("all synthetic roots were cached", removal.before.roots, 24);
  if (!baseline) {
    check("detaching containers releases all cached roots", removal.after.roots, 0);
    check("last root removal disconnects cache observers", removal.after.observers, 0);
    const connected = await page.evaluate(async () => {
      const visible = probe.root(2), hidden = probe.root(2);
      hidden.dataset.visible = "false";
      hidden.style.contentVisibility = "hidden";
      const draft = document.createElement("textarea");
      draft.value = "synthetic unsent draft";
      visible.append(draft);
      const first = visible.querySelectorAll(probe.selector);
      const kept = hidden.querySelectorAll(probe.selector);
      document.body.append(hidden); // same-turn reparenting stays cached
      await probe.settle();
      const reparented = hidden.querySelectorAll(probe.selector) === kept;
      visible.querySelectorAll("textarea");
      const stable = visible.querySelectorAll(probe.selector) === first;
      const row = visible.firstElementChild;
      row.remove();
      const fresh = visible.querySelectorAll(probe.selector);
      const immediate = fresh.length === 1 && ![...fresh].includes(row);
      visible.remove(); hidden.remove();
      await probe.settle();
      const dropped = cache.stats().roots;
      const before = cache.stats();
      visible.querySelectorAll(probe.selector);
      visible.querySelectorAll(probe.selector);
      const disconnected = cache.stats();
      document.body.append(visible);
      const restored = visible.querySelectorAll(probe.selector);
      const state = draft.value;
      visible.remove();
      await probe.settle();
      return { reparented, stable, immediate, dropped,
        detachedNotCached: disconnected.roots === before.roots && disconnected.hits === before.hits,
        restored: restored.length, state, finalRoots: cache.stats().roots, observers: probe.active() };
    });
    check("hidden connected and synchronously reparented roots stay reusable", [connected.reparented, connected.stable], [true, true]);
    check("same-turn removal invalidates cached membership", connected.immediate, true);
    check("queries on detached roots do not retain them again", [connected.dropped, connected.detachedNotCached], [0, true]);
    check("reattachment rebuilds rows and preserves draft", [connected.restored, connected.state], [1, "synthetic unsent draft"]);
    check("repeated removal releases observers", [connected.finalRoots, connected.observers], [0, 0]);
    const boundaries = await page.evaluate(async () => {
      const parent = document.createElement("article"), root = probe.root(1);
      document.body.append(parent); parent.append(root);
      root.querySelectorAll(probe.selector);
      parent.remove(); await probe.settle();
      const ancestorReleased = cache.stats().roots === 0 && probe.active() === 0;
      document.body.append(root); root.querySelectorAll(probe.selector);
      const other = document.implementation.createHTMLDocument();
      other.body.append(root); await probe.settle();
      const adopted = cache.stats().roots === 0 && root.querySelectorAll(probe.selector) !== root.querySelectorAll(probe.selector);
      document.body.append(root); root.querySelectorAll(probe.selector);
      const host = document.createElement("aside"); document.body.append(host);
      host.attachShadow({ mode: "open" }).append(root); await probe.settle();
      const shadow = cache.stats().roots === 0 && root.querySelectorAll(probe.selector) !== root.querySelectorAll(probe.selector);
      host.remove(); document.body.append(root); root.querySelectorAll(probe.selector);
      root.classList.remove("thread-content"); root.querySelectorAll(probe.selector);
      const unmarked = cache.stats().roots === 0 && probe.active() === 0;
      root.remove();
      return { ancestorReleased, adopted, shadow, unmarked };
    });
    check("removing an ancestor releases nested cache roots", boundaries.ancestorReleased, true);
    check("adopted roots delegate without retaining the other document", boundaries.adopted, true);
    check("shadow roots bypass caching outside removal observation", boundaries.shadow, true);
    check("unmarked roots release cached state on the next row query", boundaries.unmarked, true);
    const moved = await page.evaluate(async () => {
      const parent = document.createElement("article"), target = document.createElement("section");
      const root = probe.root(1), sibling = probe.root(1);
      document.body.append(parent, target);
      parent.append(root);
      const first = root.querySelectorAll(probe.selector);
      const kept = sibling.querySelectorAll(probe.selector);
      await probe.settle();
      const before = probe.cleanupRecords();
      root.firstElementChild.replaceChildren(document.createElement("b"));
      await probe.settle();
      const unrelated = probe.cleanupRecords() - before;
      target.append(parent);
      await probe.settle();
      const reused = first === root.querySelectorAll(probe.selector);
      target.remove();
      await probe.settle();
      const isolated = cache.stats().roots === 1 && kept === sibling.querySelectorAll(probe.selector);
      sibling.remove();
      await probe.settle();
      return { unrelated, reused, isolated, final: [cache.stats().roots, probe.active()] };
    });
    check("content updates do not notify the removal observer", moved.unrelated, 0);
    check("moving an ancestor preserves the cached query", moved.reused, true);
    check("detaching the new parent releases only its root", moved.isolated, true);
    check("last sibling releases all observers", moved.final, [0, 0]);
    const failure = await page.evaluate(async () => {
      const blocked = document.createElement("article"), inner = document.createElement("section");
      blocked.dataset.rejectObserver = "true";
      document.body.append(blocked); blocked.append(inner);
      const a = probe.root(1), b = probe.root(1), safe = document.createElement("section");
      document.body.append(safe); inner.append(a);
      const query = node => node.querySelectorAll(probe.selector);
      const native = query(a).length === 1 && query(a) !== query(a);
      const initial = [native, cache.stats().roots, probe.active()];
      document.body.append(a);
      query(a);
      const kept = query(b);
      inner.append(a); safe.append(b);
      await probe.settle();
      const moved = [cache.stats().roots, probe.active(), query(b) === kept, query(a) !== query(a)];
      safe.remove(); blocked.remove();
      await probe.settle();
      return { initial, moved, final: [cache.stats().roots, probe.active()] };
    });
    check("partial registration rolls back and uses native queries", failure.initial, [true, 0, 0]);
    check("a failed move does not break a sibling moving in the same turn", failure.moved, [1, 2, true, true]);
    check("no orphan observers after failed registration", failure.final, [0, 0]);
    const mutationWork = await page.evaluate(async () => {
      const root = probe.root(1), row = root.firstElementChild;
      row.append(document.createElement("b"));
      const rows = () => root.querySelectorAll(probe.selector);
      const first = rows();
      const original = Element.prototype.querySelector;
      let scans = 0;
      Element.prototype.querySelector = function (selector) {
        if (selector === probe.selector) scans++;
        return original.apply(this, arguments);
      };
      try {
        row.lastElementChild.replaceWith(document.createElement("em"));
        const sameRows = rows() === first;
        const leafScans = scans;
        const wrapper = document.createElement("section");
        wrapper.innerHTML = '<div><p data-minimap-id="nested"></p></div>';
        const fragment = document.createDocumentFragment();
        fragment.append(wrapper);
        root.append(fragment);
        const inserted = rows().length === 2 && rows()[1].dataset.minimapId === "nested";
        wrapper.remove();
        const removed = rows().length === 1 && rows()[0] === row;
        row.removeAttribute("data-message-id");
        await probe.settle();
        scans = 0;
        root.append(wrapper);
        await probe.settle();
        row.append(wrapper.cloneNode(true));
        const rebuilt = rows();
        return { sameRows, leafScans, inserted, removed, scans,
          fresh: rebuilt.length === 2 && rebuilt[1] === wrapper.querySelector("p") && rows() === rebuilt };
      } finally {
        Element.prototype.querySelector = original;
        root.remove();
        await probe.settle();
      }
    });
    check("inline leaf replacement skips descendant scans and keeps cached rows", [mutationWork.leafScans, mutationWork.sameRows], [0, true]);
    check("nested marker insertion and removal still rebuild rows", [mutationWork.inserted, mutationWork.removed], [true, true]);
    check("invalidated roots skip subsequent scans until the next query", mutationWork.scans, 0);
    check("rebuild includes both delivered and pending mutations", mutationWork.fresh, true);
    const capacity = await page.evaluate(async () => {
      const hot = probe.root(1), roots = Array.from({ length: 32 }, () => probe.root(1));
      const hotRows = hot.querySelectorAll(probe.selector);
      const coldRows = roots[0].querySelectorAll(probe.selector);
      for (const root of roots.slice(1, 31)) root.querySelectorAll(probe.selector);
      hot.querySelectorAll(probe.selector); // Keep this active root most recently used.
      roots[31].querySelectorAll(probe.selector);
      const bounded = cache.stats().roots;
      const hotRetained = hot.querySelectorAll(probe.selector) === hotRows;
      const coldEvicted = roots[0].querySelectorAll(probe.selector) !== coldRows;
      [hot, ...roots].forEach(root => root.remove());
      await probe.settle();
      const released = cache.stats().roots;
      // Delivery already queued when dispose happens must not recreate the cache.
      const root = probe.root(1);
      root.querySelectorAll(probe.selector);
      const sodium = Element.prototype.querySelectorAll;
      const later = function () { return sodium.apply(this, arguments); };
      Element.prototype.querySelectorAll = later;
      root.remove(); cache.dispose(); cache.dispose();
      await probe.settle();
      const a = root.querySelectorAll(probe.selector), b = root.querySelectorAll(probe.selector);
      return { bounded, hotRetained, coldEvicted, released, roots: cache.stats().roots, observers: probe.active(), passThrough: a !== b, laterKept: Element.prototype.querySelectorAll === later };
    });
    check("cache retains the existing 32-root capacity", capacity.bounded, 32);
    check("LRU retains the recently used root and evicts the cold root", [capacity.hotRetained, capacity.coldEvicted], [true, true]);
    check("capacity eviction and final detach release roots", capacity.released, 0);
    check("dispose wins over queued removals and keeps later wrappers", [capacity.roots, capacity.observers, capacity.passThrough, capacity.laterKept], [0, 0, true, true]);
  }
  await page.evaluate(() => cache.dispose());
  check("no browser errors", errors, []);
  const report = { scope: "synthetic source-module fixture, not installed PI", mode: baseline ? "baseline" : "candidate", removal, checks: checks.length };
  const artifacts = new URL("./artifacts/", import.meta.url);
  await mkdir(artifacts, { recursive: true });
  await writeFile(new URL("row-cache-lifecycle-" + report.mode + ".json", artifacts), JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser?.close();
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
}
