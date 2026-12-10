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
  if (!options.enabled) return "";
  const rules = [];
  // Never change a visible transition, layout endpoint or pre-paint anchor repair.
  if (options.hiddenMotion) {
    const decorations = [".working-indicator-mark > span", ".activity-marker", ".text-shimmer-peak",
      ".tool-row-state.is-running .tool-row-state-dot", ".tool-spinner",
      ".subagent-topology-node.outcome-creating .subagent-topology-status-icon"];
    rules.push(decorations.map(selector => '.session-pane[data-visible="false"] ' + selector).join(",\n") +
      " { animation-play-state: paused !important; }");
  }
  return rules.join("\n");
}

export function createEngine(env = window) {
  let raw;
  let storageAvailable = true;
  try { raw = JSON.parse(env.localStorage.getItem(STORAGE_KEY) || "null"); }
  catch { storageAvailable = false; }
  let options = normalizeOptions(raw);
  let disposed = false;
  const style = env.document.createElement("style");
  style.setAttribute("data-pi-sodium-engine", "0.1.7");
  style.textContent = buildHostCss(options);
  // injectStyle is intentionally slot-scoped. This owned node is an explicit
  // host-DOM compatibility layer under the trusted renderer.extension grant.
  env.document.head.append(style);
  let timestamps = null;
  let rows = null;
  const applyTimestamps = () => {
    const wanted = !disposed && options.enabled && options.timestampCache;
    if (wanted && !timestamps) timestamps = installTimestampCache(env);
    else if (!wanted && timestamps) { timestamps.dispose(); timestamps = null; }
  };
  const applyRows = () => {
    const wanted = !disposed && options.enabled && options.rowObservationCache;
    if (wanted && !rows) rows = installRowObservationCache(env);
    else if (!wanted && rows) { rows.dispose(); rows = null; }
  };
  applyTimestamps();
  applyRows();
  return {
    getTimestampStats: () => timestamps?.stats() ?? null,
    getRowObservationStats: () => rows?.stats() ?? null,
    getOptions: () => ({ ...options }),
    getStorageAvailable: () => storageAvailable,
    setOptions(patch) {
      if (disposed) return;
      options = normalizeOptions({ ...options, ...patch });
      style.textContent = buildHostCss(options);
      applyTimestamps();
      applyRows();
      try { env.localStorage.setItem(STORAGE_KEY, JSON.stringify(options)); storageAvailable = true; }
      catch { storageAvailable = false; }
      return { ...options };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      applyTimestamps();
      applyRows();
      style.remove();
    },
  };
}
