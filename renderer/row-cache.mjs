// PI's history paging hook repeatedly asks for this exact row selector. Cache only that
// selector and invalidate on row membership changes; text streaming keeps the cache hot.

export const ROW_SELECTOR = "[data-message-id], [data-minimap-id]";
const ATTRIBUTES = ["data-message-id", "data-minimap-id"];
const MAX_ROOTS = 32;

function hasRowMarker(node) {
  return node?.nodeType === 1 && typeof node.matches === "function" && node.matches(ROW_SELECTOR);
}

function subtreeHasRowMarker(node) {
  return hasRowMarker(node) || Boolean(node?.firstElementChild && node.querySelector(ROW_SELECTOR));
}

function touchesRows(records) {
  return records.some(record => {
    if (record.type === "attributes") return true;
    if (record.type !== "childList") return false;
    for (const node of record.addedNodes) if (subtreeHasRowMarker(node)) return true;
    for (const node of record.removedNodes) if (subtreeHasRowMarker(node)) return true;
    return false;
  });
}

function unsupported() {
  return { stats: () => ({ supported: false, hits: 0, misses: 0, invalidations: 0, roots: 0 }), dispose() {} };
}

export function installRowObservationCache(env = globalThis) {
  const ElementCtor = env.Element ?? globalThis.Element;
  const MutationObserverCtor = env.MutationObserver ?? globalThis.MutationObserver;
  const proto = ElementCtor?.prototype;
  const native = proto?.querySelectorAll;
  const document = env.document ?? globalThis.document;
  if (typeof native !== "function" || typeof MutationObserverCtor !== "function" || !document) return unsupported();

  const roots = new Map();
  const stats = { hits: 0, misses: 0, invalidations: 0 };
  let disposed = false;
  const release = (root, refresh = true) => {
    const entry = roots.get(root);
    if (!entry) return;
    entry.observer.disconnect();
    entry.value = null;
    roots.delete(root);
    if (refresh && !disposed) refreshPaths();
  };
  // Watch only direct children on the paths to cached roots, never a whole transcript.
  let parents = new WeakSet();
  const watchPath = root => {
    const path = [];
    for (let node = root.parentNode; node && !parents.has(node); node = node.parentNode) {
      path.push(node);
    }
    // A registered node must already have a complete path to the document.
    for (const node of path.reverse()) {
      removals.observe(node, { childList: true });
      parents.add(node);
    }
  };
  const removals = new MutationObserverCtor(records => {
    if (disposed || !records.some(record => {
      for (const node of record.removedNodes) if (roots.has(node) || parents.has(node)) return true;
      return false;
    })) return;
    // A synchronous move keeps the cached rows but changes the path to observe.
    refreshPaths();
  });
  function refreshPaths() {
    // Each failed pass drops at least one root. Rebuild to remove partial registrations.
    let retry;
    do {
      retry = false;
      removals.disconnect();
      parents = new WeakSet();
      for (const root of roots.keys()) {
        if (!root.isConnected || root.getRootNode() !== document) {
          release(root, false);
          continue;
        }
        try { watchPath(root); }
        catch { release(root, false); retry = true; }
      }
    } while (retry);
  }
  const invalidate = (entry, records) => {
    if (entry.value === null || !records.length || !touchesRows(records)) return;
    entry.value = null;
    stats.invalidations++;
  };
  const patched = function (selectors) {
    // A later wrapper can keep calling this function after disposal.
    if (disposed || selectors !== ROW_SELECTOR || !(this instanceof ElementCtor)) return native.apply(this, arguments);
    if (!this.classList.contains("thread-content") || !this.isConnected || this.getRootNode() !== document) {
      release(this);
      return native.apply(this, arguments);
    }
    let entry = roots.get(this);
    if (entry) { roots.delete(this); roots.set(this, entry); }
    if (!entry) {
      if (roots.size >= MAX_ROOTS) {
        const oldest = roots.keys().next().value;
        release(oldest);
      }
      entry = { value: null, observer: null };
      entry.observer = new MutationObserverCtor(records => invalidate(entry, records));
      try {
        entry.observer.observe(this, { childList: true, subtree: true, attributes: true, attributeFilter: ATTRIBUTES });
        watchPath(this);
      } catch {
        entry.observer.disconnect();
        refreshPaths();
        return native.apply(this, arguments);
      }
      roots.set(this, entry);
    }
    // takeRecords closes the ordering gap before the MutationObserver callback runs.
    const pending = entry.observer.takeRecords?.() || [];
    invalidate(entry, pending);
    if (entry.value === null) {
      entry.value = native.call(this, selectors);
      stats.misses++;
    } else stats.hits++;
    // shortcut: matching transcript queries share a static NodeList until invalidation.
    return entry.value;
  };
  try { proto.querySelectorAll = patched; }
  catch { return unsupported(); }
  if (proto.querySelectorAll !== patched) return unsupported();

  return {
    stats: () => ({ supported: true, ...stats, roots: roots.size }),
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const root of roots.keys()) release(root);
      removals.disconnect();
      if (proto.querySelectorAll === patched) proto.querySelectorAll = native;
    },
  };
}
