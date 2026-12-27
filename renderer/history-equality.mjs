// Pure, bounded policy for the beta.4 transcript history compatibility layer.
export const HISTORY_PROP_KEYS = new Set(["entries", "isRunning", "liveDelegations", "liveTurnId"]);

export function historyEntriesForReuse(a, b) {
  try {
    if (!a || !b) return null;
    // Execution updates keep the host's path, including a live turn inside history.
    if (Object.getOwnPropertyDescriptor(a, "isRunning")?.value !== false
        || Object.getOwnPropertyDescriptor(b, "isRunning")?.value !== false) return null;
    const keys = Reflect.ownKeys(a);
    if (keys.length !== Reflect.ownKeys(b).length) return null;
    let entries;
    for (const key of keys) {
      if (!HISTORY_PROP_KEYS.has(key)) return null;
      const x = Object.getOwnPropertyDescriptor(a, key), y = Object.getOwnPropertyDescriptor(b, key);
      if (!x || !y || !("value" in x) || !("value" in y) || x.enumerable !== y.enumerable) return null;
      if (key === "entries") entries = [x.value, y.value];
      else if (!Object.is(x.value, y.value) || (key === "liveTurnId" && x.value !== undefined)) return null;
    }
    return entries && entries.every(Array.isArray) && entries[0].length === entries[1].length ? entries : null;
  } catch { return null; } // Exotic input cannot establish equality.
}

function equalData(a, b, budget, depth) {
  if (Object.is(a, b)) return true;
  if (depth > 16 || !a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const proto = Object.getPrototypeOf(a);
  if (proto !== Object.getPrototypeOf(b) || (proto !== Object.prototype && proto !== Array.prototype)) return false;
  const keys = Reflect.ownKeys(a), nextKeys = Reflect.ownKeys(b);
  if (keys.length > budget.left || keys.length !== nextKeys.length) return false;
  // The newest history entry is most likely to change; key order still must match.
  for (let index = keys.length - 1; index >= 0; index--) {
    const key = keys[index];
    if (key !== nextKeys[index] || --budget.left < 0) return false;
    const x = Object.getOwnPropertyDescriptor(a, key), y = Object.getOwnPropertyDescriptor(b, key);
    if (!x || !y || x.enumerable !== y.enumerable || !("value" in x) || !("value" in y)
        || !equalData(x.value, y.value, budget, depth + 1)) return false;
  }
  return true;
}

export function equalHistoryEntries(entries) {
  try { return equalData(entries[0], entries[1], { left: 4096 }, 0); }
  catch { return false; }
}

export function historyPropsEqual(a, b) {
  const entries = historyEntriesForReuse(a, b);
  return entries !== null && equalHistoryEntries(entries);
}
