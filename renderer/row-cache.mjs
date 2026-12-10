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
  const release = root => {
    const entry = roots.get(root);
    if (!entry) return;
    entry.observer.disconnect();
    entry.value = null;
    roots.delete(root);
    if (!roots.size) removals.disconnect();
  };
  // Root observers cannot see removal of their own container from the document.
  const removals = new MutationObserverCtor(records => {
    if (disposed || !records.some(record => {
      for (const node of record.removedNodes) if (node.nodeType === 1) return true;
      return false;
    })) return;
    for (const root of roots.keys()) if (!root.isConnected || root.getRootNode() !== document) release(root);
  });
  const invalidate = (entry, records) => {
    if (!touchesRows(records)) return;
    entry.value = null;
    entry.dirty = true;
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
    if (!entry) {
      if (roots.size >= MAX_ROOTS) {
        const oldest = roots.keys().next().value;
        release(oldest);
      }
      entry = { value: null, dirty: true, observer: null };
      entry.observer = new MutationObserverCtor(records => invalidate(entry, records));
      try {
        entry.observer.observe(this, { childList: true, subtree: true, attributes: true, attributeFilter: ATTRIBUTES });
        if (!roots.size) removals.observe(document, { childList: true, subtree: true });
      } catch { entry.observer.disconnect(); return native.apply(this, arguments); }
      roots.set(this, entry);
    }
    // takeRecords closes the ordering gap before the MutationObserver callback runs.
    const pending = entry.observer.takeRecords?.() || [];
    invalidate(entry, pending);
    if (entry.dirty) {
      entry.value = native.call(this, selectors);
      entry.dirty = false;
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
