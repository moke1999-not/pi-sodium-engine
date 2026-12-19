import { installRowObservationCache } from "./row-cache.mjs";
import { installTimestampCache } from "./timestamp.mjs";

export const DEFAULT_OPTIONS = Object.freeze({ enabled: true, hiddenMotion: true, timestampCache: true, rowObservationCache: true });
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
  style.setAttribute("data-pi-sodium-engine", "0.1.20");
  // injectStyle is intentionally slot-scoped. This owned node is an explicit
  // host-DOM compatibility layer under the trusted renderer.extension grant.
  env.document.head.append(style);
  let timestamps = null;
  let rows = null;
  function apply(next) {
    const wantTime = next.enabled && next.timestampCache;
    const wantRows = next.enabled && next.rowObservationCache;
    const pause = next.enabled && next.hiddenMotion;
    // Install before releasing active hooks so a failed toggle can be retried.
    let newTime, newRows;
    try {
      if (wantTime && !timestamps) newTime = installTimestampCache(env);
      if (wantRows && !rows) newRows = installRowObservationCache(env);
      if (!options || pause !== (options.enabled && options.hiddenMotion)) style.textContent = buildHostCss(next);
    } catch (error) {
      try { newTime?.dispose(); } finally { newRows?.dispose(); }
      throw error;
    }
    if (!wantTime) timestamps?.dispose();
    if (!wantRows) rows?.dispose();
    timestamps = wantTime ? timestamps ?? newTime : null;
    rows = wantRows ? rows ?? newRows : null;
    options = next;
  }
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    try { timestamps?.dispose(); }
    finally {
      try { rows?.dispose(); }
      finally { timestamps = rows = null; style.remove(); }
    }
  };
  try { apply(normalizeOptions(raw)); }
  catch (error) { dispose(); throw error; }
  return {
    getTimestampStats: () => timestamps?.stats() ?? null,
    getRowObservationStats: () => rows?.stats() ?? null,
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
