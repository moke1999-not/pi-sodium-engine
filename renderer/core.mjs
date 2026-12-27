import { installRowObservationCache } from "./row-cache.mjs";
import { installTimestampCache } from "./timestamp.mjs";
import { installRenderMemo } from "./render-memo.mjs";

export const DEFAULT_OPTIONS = Object.freeze({ enabled: true, hiddenMotion: true, timestampCache: true, rowObservationCache: true, renderMemo: false });
export const STORAGE_KEY = "local.pi-sodium-engine.options.v1";

export function normalizeOptions(raw) {
  const value = raw && typeof raw === "object" ? raw : {};
  return Object.fromEntries(Object.entries(DEFAULT_OPTIONS).map(([key, fallback]) =>
    [key, typeof value[key] === "boolean" ? value[key] : fallback]));
}

export function buildHostCss(raw) {
  const options = normalizeOptions(raw);
  if (!options.enabled || !options.hiddenMotion) return "";
  const decorations = [".working-indicator-mark > span", ".activity-marker", ".text-shimmer-peak",
    ".tool-row-state.is-running .tool-row-state-dot", ".tool-spinner",
    ".subagent-topology-node.outcome-creating .subagent-topology-status-icon"];
  return decorations.map(selector => '.session-pane[data-visible="false"] ' + selector).join(",\n") +
    " { animation-play-state: paused !important; }";
}

export function createEngine(env = window) {
  let raw;
  let storageAvailable = true;
  try { raw = JSON.parse(env.localStorage.getItem(STORAGE_KEY) || "null"); }
  catch { storageAvailable = false; }
  let options;
  let disposed = false;
  const style = env.document.createElement("style");
  style.setAttribute("data-pi-sodium-engine", "0.2.3");
  // injectStyle is slot-scoped; this owned node is the reversible host-DOM layer.
  env.document.head.append(style);
  const installers = { timestampCache: installTimestampCache, rowObservationCache: installRowObservationCache, renderMemo: installRenderMemo };
  const hooks = new Map();
  function apply(next) {
    const added = new Map();
    try {
      for (const [key, install] of Object.entries(installers)) {
        if (next.enabled && next[key] && !hooks.has(key)) added.set(key, install(env));
      }
      const pause = next.enabled && next.hiddenMotion;
      if (!options || pause !== (options.enabled && options.hiddenMotion)) style.textContent = buildHostCss(next);
    } catch (error) {
      try { release(added); }
      catch (cleanupError) { throw new AggregateError([error, cleanupError], "Sodium initialization and rollback failed"); }
      throw error;
    }
    for (const [key, hook] of hooks) {
      if (!next.enabled || !next[key]) { hook.dispose(); hooks.delete(key); }
    }
    for (const [key, hook] of added) hooks.set(key, hook);
    options = next;
  }
  // Every owned hook gets a cleanup attempt, even if one of its peers fails.
  function release(owned) {
    let failure;
    for (const hook of owned.values()) {
      try { hook.dispose(); } catch (error) { failure ??= error; }
    }
    owned.clear();
    if (failure) throw failure;
  }
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    try { release(hooks); } finally { style.remove(); }
  };
  try { apply(normalizeOptions(raw)); }
  catch (error) { dispose(); throw error; }
  return {
    getTimestampStats: () => hooks.get("timestampCache")?.stats() ?? null,
    getRowObservationStats: () => hooks.get("rowObservationCache")?.stats() ?? null,
    getRenderMemoStats: () => hooks.get("renderMemo")?.stats() ?? null,
    getOptions: () => ({ ...options }),
    getStorageAvailable: () => storageAvailable,
    setOptions(patch) {
      if (disposed) return;
      apply(normalizeOptions({ ...options, ...patch }));
      try { env.localStorage.setItem(STORAGE_KEY, JSON.stringify(options)); storageAvailable = true; }
      catch { storageAvailable = false; }
    },
    dispose,
  };
}
