import { createElement as h, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createEngine } from "./core.mjs";
import { startSample } from "./probe.mjs";

let runtime;
// Match the MemOS corner control and stack above it without depending on its lifecycle.
const launcherWidth = 104;
const launcherHeight = 28;
const cornerGap = 12;
const edgeInset = 4;
const labels = [
  ["enabled", "启用优化", "关闭后立即恢复 PI 原生样式。"],
  ["hiddenMotion", "隐藏会话", "仅暂停已知装饰动画；后台任务照常执行。"],
  ["timestampCache", "消息时间戳", "复用时间格式器，减轻切换会话时的卡顿；显示格式不变。"],
  ["renderMemo", "历史消息复用（实验性）", "识别宿主历史列表，跳过数据未变化时的重绘；不支持时使用原路径。"],
  ["rowObservationCache", "消息行观察", "只在消息行增删或标记变化时更新行集合，流式文字更新不重复扫描。"] ,
];
const ms = value => value === null ? "无样本" : value.toFixed(1) + " ms";
const emit = state => state.listeners.forEach(listener => listener());

function ComposerControl() {
  const state = runtime;
  const [, redraw] = useState(0);
  const [open, setOpen] = useState(false);
  const [layer, setLayer] = useState(null);
  const id = useId();
  const wrapper = useRef(null), trigger = useRef(null), panel = useRef(null);
  const [placement, setPlacement] = useState("inline");
  useLayoutEffect(() => {
    const shell = wrapper.current?.closest(".composer-shell");
    const dock = shell?.closest(".composer-dock-docked");
    if (!dock) return;
    const measure = () => {
      const shellBounds = shell.getBoundingClientRect();
      const dockGap = shellBounds.left - dock.getBoundingClientRect().left;
      setPlacement(dockGap >= launcherWidth + cornerGap + 8 ? "left" : "below");
    };
    const observer = new ResizeObserver(measure);
    observer.observe(dock);
    observer.observe(shell);
    measure();
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!open) return;
    const created = state.ui.openLayer();
    state.layers.add(created);
    setLayer(created);
    return () => { state.layers.delete(created); created.close(); setLayer(null); };
  }, [open, state]);
  useEffect(() => {
    const listener = () => redraw(value => value + 1);
    state.listeners.add(listener);
    return () => state.listeners.delete(listener);
  }, [state]);
  useEffect(() => {
    if (!open || !layer) return;
    const suspended = () => Boolean(layer.element.closest("[hidden], [inert]"));
    const escape = event => {
      if (!suspended() && event.key === "Escape") { setOpen(false); trigger.current?.focus(); }
    };
    const outside = event => {
      if (!suspended() && !wrapper.current?.contains(event.target) && !panel.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", outside);
    return () => { document.removeEventListener("keydown", escape); document.removeEventListener("pointerdown", outside); };
  }, [open, layer]);
  useLayoutEffect(() => {
    const button = trigger.current;
    const element = panel.current;
    if (!layer || !button || !element) return;
    const measure = () => {
      const { left, top } = button.getBoundingClientRect();
      const width = document.documentElement.clientWidth;
      const height = document.documentElement.clientHeight;
      const bottom = Math.max(12, height - top + 8);
      element.style.left = Math.max(12, Math.min(left, width - 372)) + "px";
      element.style.bottom = bottom + "px";
      element.style.maxHeight = Math.max(0, height - bottom - 12) + "px";
    };
    const observer = new ResizeObserver(measure);
    const shell = button.closest(".composer-shell");
    const dock = shell?.closest(".composer-dock");
    observer.observe(button);
    if (shell) observer.observe(shell);
    if (dock) observer.observe(dock);
    window.addEventListener("resize", measure);
    measure();
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); };
  }, [layer, placement]);
  const options = state.engine.getOptions();
  const memoStats = state.engine.getRenderMemoStats();
  const update = patch => {
    if (state.sampling) { state.cancel(); state.sampling = false; state.report = null; }
    state.engine.setOptions(patch);
    emit(state);
  };
  const sample = () => {
    state.report = null;
    state.sampleOptions = { ...options };
    state.sampling = true;
    state.cancel = startSample(window, report => {
      state.report = report; state.sampling = false; state.cancel = null; emit(state);
    });
    emit(state);
  };
  const stop = () => {
    state.cancel?.(); state.cancel = null; state.sampling = false; emit(state);
  };
  const report = state.report;
  return h("span", { className: "sodium-control", ref: wrapper, "data-placement": placement },
    h("button", { type: "button", ref: trigger, className: "sodium-trigger", "aria-expanded": open,
      "aria-controls": id, onClick: () => setOpen(value => !value), title: "钠引擎：优化与本地采样" },
      "钠引擎", h("span", { className: "sodium-state" }, options.enabled ? "开" : "关")),
    open && layer && createPortal(h("section", { className: "sodium-panel", ref: panel, id, "aria-label": "pi 钠引擎设置" },
      h("header", null, h("h2", null, "pi 钠引擎"), h("button", { type: "button", onClick: () => { setOpen(false); trigger.current?.focus(); }, "aria-label": "关闭设置" }, "关闭")),
      h("p", { className: "sodium-intro" }, "复用未变化的消息，保留全部可见动效。"),
      ...labels.map(([key, title, description]) => h("label", { key, className: "sodium-option" },
        h("input", { type: "checkbox", checked: options[key], disabled: key !== "enabled" && !options.enabled,
          onChange: event => update({ [key]: event.target.checked }) }),
        h("span", null, h("strong", null, title), h("small", null, description)))),
      h("p", { className: "sodium-memo-status" }, "历史消息复用：" + (!options.enabled || !options.renderMemo ? "已关闭" : memoStats?.supported ? "已接入" : memoStats?.status === "waiting" ? "等待识别历史消息列表" : "未识别到兼容组件，使用原路径")),
      !state.engine.getStorageAvailable() && h("p", { role: "status" }, "无法保存偏好，本次窗口仍可使用。"),
      h("div", { className: "sodium-sampling" }, state.sampling
        ? h("button", { type: "button", onClick: stop }, "停止采样")
        : h("button", { type: "button", onClick: sample }, "开始 10 秒采样")),
      h("div", { role: "status", "aria-live": "polite", className: "sodium-report" },
        state.sampling ? "正在采样，请滚动或展开详情。切到后台将终止采样。" :
        !report ? "尚未采样。" : h("div", null,
          h("p", null, report.reason === "hidden" ? "采样中断：窗口进入后台，结果无效。" : "采样完成 · 优化" + (state.sampleOptions.enabled ? "开启" : "关闭")),
          report.reason === "complete" ? h("div", null,
            h("dl", null,
              h("dt", null, "帧间隔 P95"), h("dd", null, ms(report.frameP95Ms)),
              h("dt", null, "主线程长任务"), h("dd", null, report.longTaskSupported ? report.longTasks + " 次 / " + ms(report.longTaskMs) : "当前环境不支持"),
              h("dt", null, "交互时长 P95"), h("dd", null, report.eventTimingSupported ? ms(report.eventP95Ms) : "当前环境不支持")),
            report.tasks?.length ? h("div", { className: "sodium-attribution" },
              h("strong", null, "阻塞最长样本"), h("ul", null, report.tasks.slice().sort((a, b) => b.blockMs - a.blockMs).slice(0, 3).map((task, i) =>
                h("li", { key: i }, ms(task.blockMs) + " 阻塞 / " + ms(task.renderMs) + " 渲染" + (task.attribution?.length ? " · " + task.attribution.join(", ") : ""))))) : null,
            report.slowEvents?.length ? h("div", { className: "sodium-attribution" },
              h("strong", null, "慢交互目标"), h("ul", null, report.slowEvents.slice(0, 3).map((event, i) =>
                h("li", { key: i }, event.type + " " + ms(event.durationMs) + " · " + (event.target || "未知目标"))))) : null,
            report.truncated ? h("p", null, "样本达到上限；百分位仅覆盖保留样本。") : null) : null),
        h("small", null, "帧间隔不是渲染耗时；阻塞时间表示主线程没有机会处理输入；交互统计仅含浏览器上报的 ≥16 ms 事件。")),
      h("p", { className: "sodium-boundary" }, "0.1 兼容层 · 已核对 PI 0.25.0-beta.2 与 beta.4。时间戳缓存只接管 PI 消息时间所用的两种日期格式；消息行观察只缓存精确行选择器并监听行成员变化；其余调用走原生方法，未接管 React 订阅、Markdown 解析或流式事件。")), layer.element));
}


const styles = ".sodium-control{display:inline-flex;align-items:center;font-size:12px;color:var(--ds-text-primary,inherit)}" +
".sodium-control button,.sodium-panel button{font:inherit;color:inherit;background:var(--ds-bg-elevated,var(--ds-bg-primary,#fff));border:1px solid var(--ds-border,#b8b8b8);border-radius:6px;padding:5px 9px;cursor:pointer}" +
".sodium-control button:hover,.sodium-panel button:hover{background:var(--ds-bg-hover,#eee)}.sodium-control button:focus-visible,.sodium-panel button:focus-visible,.sodium-panel input:focus-visible{outline:2px solid var(--ds-accent,#2766c4);outline-offset:3px}" +
`.sodium-control[data-placement="left"],.sodium-control[data-placement="below"]{position:absolute;pointer-events:auto;width:${launcherWidth}px}.sodium-control[data-placement="left"]{right:calc(100% + ${cornerGap}px);bottom:${launcherHeight + edgeInset}px}.sodium-control[data-placement="below"]{left:0;top:calc(100% + ${edgeInset}px)}` +
".sodium-control .sodium-trigger{display:inline-flex;gap:6px;align-items:center;justify-content:center;box-sizing:border-box;min-height:28px;padding:0 8px;font-size:var(--text-xs,12px);border-color:var(--ds-border-strong,var(--ds-border,#b8b8b8));border-radius:var(--radius-md,6px);white-space:nowrap}.sodium-state{font-size:11px}" +
".sodium-control:not([data-placement=inline]) .sodium-trigger{width:100%;background:var(--ds-bg-composer,var(--ds-bg-elevated,#fff))}" +
".sodium-control:not([data-placement=inline]) .sodium-trigger:hover{background:var(--ds-bg-hover,#eee)}" +
".sodium-panel{position:fixed;font-size:12px;width:min(360px,calc(100vw - 24px));overflow:auto;box-sizing:border-box;padding:18px;background:var(--ds-bg-primary,#fff);color:var(--ds-text-primary,#202124);border:1px solid var(--ds-border,#b8b8b8);border-radius:10px;box-shadow:0 8px 28px #0003;line-height:1.55;text-align:left;overflow-wrap:anywhere}" +
".sodium-panel header{display:flex;align-items:center;justify-content:space-between;gap:12px}.sodium-panel h2{font-size:16px;margin:0}.sodium-panel h3{font-size:13px;margin:0 0 6px}.sodium-panel p{margin:8px 0}.sodium-intro{margin-bottom:16px!important}" +
".sodium-option{display:flex;align-items:flex-start;gap:10px;margin:14px 0;cursor:pointer}.sodium-option input{flex:none;margin-top:4px;accent-color:var(--ds-accent,#2766c4)}.sodium-option strong{display:block;font-size:13px;font-weight:600}.sodium-option small{display:block;margin-top:2px}" +
".sodium-sampling{margin-top:18px;padding-top:16px;border-top:1px solid var(--ds-border,#b8b8b8)}.sodium-report{margin:10px 0}.sodium-panel small,.sodium-boundary{font-size:11px;line-height:1.6}.sodium-boundary{margin-top:16px!important}.sodium-report dl{display:grid;grid-template-columns:1fr auto;gap:4px 12px;margin:8px 0}.sodium-report dd{margin:0;font-variant-numeric:tabular-nums}.sodium-attribution{margin-top:10px}.sodium-attribution strong{display:block;font-size:11px}.sodium-attribution ul{padding-left:16px;margin:3px 0}.sodium-attribution li{font-size:11px;overflow-wrap:anywhere}" +
".sodium-log-block{border:1px solid var(--ds-border,#b8b8b8);border-radius:8px;overflow:hidden;background:var(--ds-bg-elevated,var(--ds-bg-primary,#fff));margin:8px 0}.sodium-log-head{display:flex;align-items:center;justify-content:space-between;padding:6px 10px;border-bottom:1px solid var(--ds-border,#b8b8b8);font-size:11px}.sodium-log-copy{font:inherit;color:inherit;background:transparent;border:1px solid var(--ds-border,#b8b8b8);border-radius:5px;padding:3px 8px;cursor:pointer}.sodium-log-copy:focus-visible,.sodium-log-source:focus-visible{outline:2px solid var(--ds-accent,#2766c4);outline-offset:2px}.sodium-log-source{display:block;width:100%;height:min(52vh,420px);min-height:140px;resize:vertical;overflow:auto;border:0;padding:10px;background:transparent;color:inherit;font:12px/1.5 ui-monospace,SFMono-Regular,Consolas,monospace;white-space:pre;tab-size:2}";

function LogBlock({ source }) {
  const [copyLabel, setCopyLabel] = useState("复制日志");
  const copy = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard API unavailable");
      await navigator.clipboard.writeText(source);
      setCopyLabel("已复制");
    } catch {
      setCopyLabel("复制失败");
    }
  };
  return h("section", { className: "sodium-log-block" },
    h("header", { className: "sodium-log-head" },
      h("span", null, "纯文本日志"),
      h("button", { type: "button", className: "sodium-log-copy", onClick: copy }, copyLabel)),
    h("textarea", { className: "sodium-log-source", "aria-label": "日志内容", readOnly: true, spellCheck: false, value: source }));
}

// The slot can paint outside its composer, but only the host dock can reserve height.
const dockSpacing = `.chat-width-handles{inset:0 !important;clip-path:inset(0 0 var(--composer-dock-height,168px) 0)} .composer-dock-docked .sodium-control[data-placement="inline"] { position: absolute; } .composer-dock-docked > .composer-stack:has(.sodium-control[data-placement="below"]) { padding-bottom: ${launcherHeight + edgeInset + 4}px; }`;

export function onLoad(pi) {
  onUnload();
  const state = { engine: createEngine(window), ui: pi.ui, layers: new Set(), listeners: new Set(), sampling: false, cancel: null, report: null };
  runtime = state;
  try {
    state.disposeStyle = pi.ui.injectStyle(styles);
    state.dockStyle = document.createElement("style");
    state.dockStyle.dataset.piSodiumDock = "";
    state.dockStyle.textContent = dockSpacing;
    document.head.append(state.dockStyle);
    state.disposeSlot = pi.slots.register({ slot: "composerControl", positions: ["left"], component: ComposerControl });
    state.disposeLogBlock = pi.slots.register({ slot: "blockRenderer", language: "local.pi-sodium-engine:log", component: LogBlock });
  } catch (error) { onUnload(); throw error; }
}

export function onUnload() {
  const state = runtime;
  if (!state) return;
  runtime = undefined;
  for (const dispose of [state.cancel, state.disposeSlot, state.disposeLogBlock, state.disposeStyle, () => state.dockStyle?.remove(), () => state.engine.dispose(), ...[...state.layers].map(layer => () => layer.close())]) {
    try { dispose?.(); } catch { console.warn("pi Sodium Engine cleanup failed"); }
  }
  state.layers.clear();
  state.listeners.clear();
}
