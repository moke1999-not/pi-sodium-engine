// PI beta.4 compatibility layer: replace only a recognized custom memo comparator.
// Fiber links are read for discovery; fibers, hooks, props and store state stay untouched.
import { HISTORY_PROP_KEYS, historyEntriesForReuse, equalHistoryEntries } from "./history-equality.mjs";
export { historyPropsEqual } from "./history-equality.mjs";
const MEMO = Symbol.for("react.memo");
const MARKERS = "[data-message-id], [data-minimap-id]";
const ROWS = ".thread-content [data-message-id], .thread-content [data-minimap-id]";
const MAX_DISCOVERIES = 4;


export function installRenderMemo(env = globalThis) {
  const document = env.document;
  const DateCtor = env.Date ?? Date;
  const clock = () => {
    const now = new DateCtor();
    return now.getFullYear() + ":" + now.getMonth() + ":" + now.getDate() + ":" + now.getTimezoneOffset();
  };
  const stats = { supported: false, status: "unsupported", discoveries: 0, comparisons: 0, reused: 0 };
  let disposed = false, target, descriptor, patched, observer;
  function discover() {
    if (disposed || target) return;
    const rows = document.querySelectorAll(ROWS);
    if (!rows.length) return;
    stats.discoveries++;
    // Inspect a few rows per container, including later retained sessions.
    const containers = new Map();
    for (const row of rows) {
      const root = row.closest?.(".thread-content") ?? row;
      const count = containers.get(root) ?? 0;
      if (count >= 4 || (!containers.has(root) && containers.size >= 32)) continue;
      containers.set(root, count + 1);
      const key = Object.keys(row).find(key => key.startsWith("__reactFiber$"));
      for (let fiber = key && row[key], depth = 0; fiber && depth++ < 32; fiber = fiber.return) {
        const props = fiber.memoizedProps, type = fiber.elementType;
        if (fiber.tag !== 14 || type?.$$typeof !== MEMO || typeof type.type !== "function"
            || typeof props?.isRunning !== "boolean"
            || !Array.isArray(props.entries) || !props.entries.length
            || Reflect.ownKeys(props).some(key => !HISTORY_PROP_KEYS.has(key))
            || !props.entries.every(entry => ["message", "assistant-turn", "compaction"].includes(entry?.kind))) continue;
        const own = Object.getOwnPropertyDescriptor(type, "compare");
        if (!own || !("value" in own) || typeof own.value !== "function" || !own.writable) continue;
        const original = own.value, installedClock = clock();
        const compare = function (a, b) {
          if (original(a, b)) return true;
          if (disposed || !stats.supported) return false;
          const entries = historyEntriesForReuse(a, b);
          if (!entries) return false;
          if (clock() !== installedClock) { stats.supported = false; stats.status = "unsupported"; return false; }
          stats.comparisons++;
          if (equalHistoryEntries(entries)) { stats.reused++; return true; }
          return false;
        };
        type.compare = compare;
        if (type.compare !== compare) continue;
        target = type; descriptor = own; patched = compare;
        stats.supported = true; stats.status = "active";
        observer?.disconnect();
        return;
      }
    }
    if (stats.discoveries >= MAX_DISCOVERIES) { stats.status = "unsupported"; observer?.disconnect(); }
  }
  if (document?.querySelectorAll && document.body && typeof env.MutationObserver === "function") {
    stats.status = "waiting";
    observer = new env.MutationObserver(records => {
      if (disposed || target || stats.status !== "waiting") return;
      const hasRows = records.some(record => Array.from(record.addedNodes).some(node =>
        node.nodeType === 1 && (node.matches(MARKERS) || (node.firstElementChild && node.querySelector(MARKERS)))));
      if (hasRows) discover();
    });
    try {
      observer.observe(document.body, { childList: true, subtree: true });
      discover();
    } catch (error) { observer.disconnect(); throw error; }
  }
  return {
    stats: () => ({ ...stats }),
    dispose() {
      if (disposed) return;
      disposed = true;
      observer?.disconnect();
      if (target && Object.getOwnPropertyDescriptor(target, "compare")?.value === patched) Object.defineProperty(target, "compare", descriptor);
      target = descriptor = patched = observer = null;
    },
  };
}
