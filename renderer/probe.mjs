export function percentile95(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1];
}

// Sampling is opt-in and finite; no message text, targets, drafts or session IDs.
export function startSample(env, onDone, { durationMs = 10000 } = {}) {
  const started = env.performance.now();
  const frames = [], events = [];
  let previous = null, frameCount = 0, eventCount = 0, longTasks = 0, longTaskMs = 0;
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
  const acceptLong = entry => {
    if (entry.startTime < started || !Number.isFinite(entry.duration)) return;
    longTasks++; longTaskMs += entry.duration;
  };
  const acceptEvent = entry => {
    if (entry.startTime < started || !Number.isFinite(entry.duration)) return;
    eventCount++;
    if (events.length < 256) events.push(entry.duration);
  };
  const longTaskSupported = observe("longtask", acceptLong);
  const eventTimingSupported = observe("event", acceptEvent, { durationThreshold: 16 });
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
      longTaskSupported, longTasks, longTaskMs, eventTimingSupported,
      eventP95Ms: percentile95(events), eventCount, eventSamples: events.length,
      truncated: frameCount > frames.length || eventCount > events.length });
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
