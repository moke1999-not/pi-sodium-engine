export function percentile95(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1];
}

const SCRIPT_LIMIT = 24;
const shortScript = url => {
  let path = url;
  try { path = new URL(url).pathname; } catch {}
  return path.split("/").pop() || url;
};

function conf(entry) {
  const node = entry.target || entry.firstInput?.target;
  if (!node || !node.tagName) return "";
  const classes = typeof node.className === "string" ? node.className.trim().split(/\s+/).slice(0, 3).join(".") : "";
  return node.tagName.toLowerCase() + (classes ? "." + classes : "");
}

// Attribution only: which script, which event, which container. No message text.
function attribute(entry) {
  const names = entry.scripts?.map(script => shortScript(script.sourceURL || "")).filter(Boolean).slice(0, SCRIPT_LIMIT) || [];
  if (entry.invoker) names.unshift(entry.invoker + (entry.invokerType ? ":" + entry.invokerType : ""));
  return [...new Set(names)].slice(0, 4);
}

export function startSample(env, onDone, { durationMs = 10000 } = {}) {
  const started = env.performance.now();
  const frames = [], events = [];
  let previous = null, frameCount = 0, eventCount = 0, longTasks = 0, longTaskMs = 0;
  let tasks = [], taskCount = 0, loafSupported = false, eventTimingSupported = false, longTaskSupported = false;
  let stopped = false, frameId, timeout;
  const observers = [];
  const support = env.PerformanceObserver?.supportedEntryTypes || [];
  const observe = (type, accept, extra = {}) => {
    if (!support.includes(type)) return false;
    let observer;
    try {
      observer = new env.PerformanceObserver(list => list.getEntries().forEach(accept));
      observer.observe({ type, buffered: false, ...extra });
      observers.push({ observer, accept });
      return true;
    } catch { observer?.disconnect(); return false; }
  };
  const acceptTask = entry => {
    if (entry.startTime < started || !Number.isFinite(entry.duration)) return;
    longTasks++; longTaskMs += entry.duration; taskCount++;
    if (tasks.length < 64) tasks.push(entry);
  };
  const acceptEvent = entry => {
    if (entry.startTime < started || !Number.isFinite(entry.duration)) return;
    eventCount++;
    if (events.length < 256) events.push(entry);
  };
  // LoAF carries the script list and the invoker; "longtask" alone does not.
  loafSupported = observe("long-animation-frame", acceptTask);
  longTaskSupported = loafSupported || observe("longtask", acceptTask);
  eventTimingSupported = observe("event", acceptEvent, { durationThreshold: 16 });
  const finish = (reason, notify = true) => {
    if (stopped) return;
    stopped = true;
    env.cancelAnimationFrame(frameId);
    env.clearTimeout(timeout);
    env.document.removeEventListener("visibilitychange", visibility);
    for (const { observer, accept } of observers) {
      observer.takeRecords().forEach(accept);
      observer.disconnect();
    }
    if (notify) onDone({ reason, durationMs: env.performance.now() - started,
      frameP95Ms: percentile95(frames), frameCount, frameSamples: frames.length,
      longTaskSupported, loafSupported, longTasks, longTaskMs, eventTimingSupported,
      eventP95Ms: percentile95(events.map(entry => entry.duration)), eventCount, eventSamples: events.length,
      tasks: tasks.map(entry => ({ startMs: Math.round(entry.startTime - started),
        durationMs: Math.round(entry.duration),
        blockMs: Math.round(entry.blockingDuration ?? entry.duration),
        renderMs: Math.round(entry.renderStart ? entry.startTime + entry.duration - entry.renderStart : 0),
        attribution: attribute(entry) })),
      slowEvents: events.filter(entry => entry.duration >= 50).slice(0, 16)
        .map(entry => ({ name: entry.name, type: entry.entryType, durationMs: Math.round(entry.duration),
          delayMs: Math.round(entry.processingStart - entry.startTime), target: conf(entry) })),
      truncated: taskCount > tasks.length || eventCount > events.length });
  };
  const visibility = () => { if (env.document.hidden) finish("hidden"); };
  const tick = now => {
    if (stopped) return;
    if (previous !== null) {
      frameCount++;
      if (frames.length < 4096) frames.push(now - previous);
    }
    previous = now;
    frameId = env.requestAnimationFrame(tick);
  };
  env.document.addEventListener("visibilitychange", visibility);
  timeout = env.setTimeout(() => finish("complete"), durationMs);
  if (env.document.hidden) finish("hidden");
  else frameId = env.requestAnimationFrame(tick);
  return () => finish("cancelled", false);
}
