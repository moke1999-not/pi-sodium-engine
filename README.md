# pi 钠引擎 0.2.4

PI-Desktop 主界面性能插件，提供隐藏会话装饰动画暂停、消息时间戳和行查询缓存，以及按需性能采样。不缩短、跳过或移除任何可见动效。

## Runtime history reuse (experimental, disabled by default)

The reversible compatibility layer reads React DOM fiber ancestry only to discover the existing custom history memo object, then wraps its comparator. The original comparator runs first. Version 0.2.1 separates the pure comparison policy into renderer/history-equality.mjs. Running histories, live turns, changed non-entry props and different list lengths skip additional deep comparison and clock reads. Eligible settled histories compare from the newest entry backwards, within the existing depth/key budget and descriptor checks. Changed content, revisions, unknown props and unsupported data render normally. React state and Context updates remain active. A local-day or timezone-offset change suspends additional reuse at the next eligible comparison until the option is re-enabled. No fibers, Hooks, props, store data, host source files or installed bundles are rewritten.

The settings panel includes an independent experimental switch and a detection status. Discovery checks a small number of rows per container, stops after success or four unsuccessful row-bearing passes, and disconnects its observer. Disable/unload restores the original comparator only if still owned; retained wrappers delegate to the original after disposal. This relies on private React/host details, is tested against official beta.4 only, and may become unavailable after host updates.

The previous 0.2.0 release comparison against memo-disabled caches did not demonstrate a consistent end-to-end latency benefit (warm visibility median 78.0 to 92.9 ms). Experimental reuse therefore remains disabled by default. Version 0.2.1 is measured directly against 0.2.0 with memo enabled in both arms; see VALIDATION.md for results and limitations. All measurements use isolated synthetic fixtures, not installed-PI latency or a guarantee that pauses disappear.

## 当前能力

- 会话的宿主容器被标记为不可见时，暂停六类已确认的循环装饰动画；重新可见后从暂停时的相位续播，不销毁节点、不重播入场动画；这不等于继续推进不可见期间的墙钟相位。
- 保留所有可见动画的时长、缓动、过渡属性、布局终点、展开语义和减少动态效果偏好，包括左侧边栏开关动画。
- The launcher sits directly above MemOS when the composer has enough left gutter space, with a 4px vertical gap and the same 104px width, 28px minimum height, 12px composer gap, and theme radius/font/border tokens. Narrow gutters fall back below the composer. The settings panel follows the launcher, and placement does not depend on MemOS being loaded.
- 采样显示 RAF 帧间隔 P95、主线程长任务次数/总时长和浏览器上报的交互时长 P95。采样只在用户点击后运行；结束、取消、切到后台或卸载时释放观察器与 RAF。
- 「消息时间戳」开关（默认开）复用 Intl.DateTimeFormat。它只拦截与 PI 消息时间戳完全相同的两种 Date#toLocaleString / toLocaleTimeString 调用（单个语言代码、固定选项、有效日期），输出与原生一致；其他调用原样交给原生方法。关闭或卸载时，若方法仍属本插件则恢复原值；被后装包装器保留的旧函数也只转发原方法，不再重建缓存。宿主若已应用时间戳补丁，这个开关不再有收益。
- 「消息行观察」开关默认开启。只缓存 `.thread-content` 容器内的 `[data-message-id], [data-minimap-id]` 查询。增删消息行或修改标记属性时立即丢弃旧 `NodeList`，下次查询再重建；流式更新文字时复用缓存。观察器仍检查变动节点自身的行标记，只对有子元素的节点检查后代。共享移除观察器只监听容器各级祖先的直接子节点变化。容器移动后重建监听路径，注册失败时受影响的容器回退到原生查询。容器移出文档后，在 MutationObserver 回调中清理缓存及对应观察器，最后一个容器释放时也断开共享移除观察器。仍挂载的隐藏会话和同轮 DOM 操作中的重新挂载保持缓存；已脱离文档、位于其他文档或 Shadow DOM 中的查询直接转发原方法。关闭或卸载会断开所有观察器。若其他代码已接管查询方法，插件会保留该方法，旧包装器会将查询直接转给原方法。beta.2 与 beta.4 的 DOM 结构和分页查询已核对一致。缓存最多保留 32 个根；容量达到上限时淘汰最久未查询的根。
- 支持把大型纯文本日志写进 `local.pi-sodium-engine:log` fenced block；使用只读文本框显示完整内容并保留独立滚动、选择和复制，避免通用代码高亮路径。普通代码块和未闭合流式代码块仍由 PI 原生渲染。
- 开关即时生效，设置保存在本机当前 renderer origin 的命名空间 localStorage 中。关闭或卸载后移除本插件样式；无需修复安装文件。
- 0.1.17 修复缓存初始化失败后的补丁和样式残留。时间戳缓存只接受精确的数据属性选项；包含 getter、额外非枚举或继承 Intl 选项的调用交给原生处理，保留输出与异常语义。日期方法已被访问器接管时停止安装，且不调用其 setter。
- 0.1.18 将 PI 兼容范围限制在 `>=0.25.0-beta.2 <0.25.0-beta.5`；复核 beta.2 与 beta.4 两端源码。beta.3 没有单独做源码核对。未更改插件运行逻辑或增加依赖。

The new comparator transiently compares message props inside the current renderer. It does not retain message copies, read composer drafts, add file/network access or upload telemetry. Streaming protocols, agent execution, draft ownership, send/stop, copy/search and permissions remain unchanged.

## 安装

**普通用户请从 [GitHub Release v0.2.4](https://github.com/moke1999-not/pi-sodium-engine/releases/tag/v0.2.4) 下载 [`local.pi-sodium-engine-0.2.4.piplug`](https://github.com/moke1999-not/pi-sodium-engine/releases/download/v0.2.4/local.pi-sodium-engine-0.2.4.piplug)。这是插件安装包；`Source code (zip/tar.gz)` 是源码归档，不能安装。**

1. 在 PI-Desktop「插件」页面打开更多菜单，选择「安装插件包」。
2. 选择下载的 `.piplug`，审核并允许 `renderer.extension` 高风险权限后启用。
3. 打开聊天会话，点击「钠引擎」配置。

[可选完整性校验文件](https://github.com/moke1999-not/pi-sodium-engine/releases/download/v0.2.4/local.pi-sodium-engine-0.2.4.piplug.sha256)只用于校验，不能安装。
也可以通过「加载开发插件」选择本目录。安装包是未签名的本地开发包；不是插件市场发布版本。

关闭设置里的「启用优化」会恢复隐藏会话动效。在插件页禁用或卸载会移除按钮、弹层和窄窗预留行，并停止采样。重新加载会沿用已保存的偏好。

## 兼容范围与实现边界

本版兼容范围为 `>=0.25.0-beta.2 <0.25.0-beta.5`，范围包括 beta.2、beta.3、beta.4；源码只核对了 beta.2 和 beta.4，beta.3 未单独核对。该范围排除 beta.5、release candidate 与尚未核对的 `0.25.0` 稳定版。beta.4 官方发布 tag `v0.25.0-beta.4` 指向提交 `814b2ae765f92d9bea56ef8b7a9fb8581d663a94`；本地 beta.4 集成源码提交 `e213fbfe2fdfd9a565a814fe57d7cf0f21f13016` 的 package.json 也标为 `0.25.0-beta.4`，两者是不同提交，不混作一个 tag。beta.2 对照源码为 `3f280e396d42f2a287201e0ee377dc89f6f80530`。

beta.4 集成 loader 保留 `onLoad(pi)`/`onUnload()`、`renderer.extension`、单个 `composerControl` 左侧注册、`ui.injectStyle` 与 `ui.openLayer`；同时新增 `slots.batch`、`createScope`、可调用且带 `update` 的 slot handle、延迟 slot loader 和导入前安装 React import map。本插件只使用原有单项注册/清理函数及 UI API，不依赖新增接口。beta.4 transcript 的 `ThinkingRow` 复用既有 `.text-shimmer-peak`，现有隐藏会话规则仍覆盖其 CSS shimmer；另有一次性 300ms Web Animations API rise，不受 CSS `animation-play-state` 控制。该短暂动画不是已测热点，本版不拦截它，也不声称已降低 beta.4 的端到端渲染成本。

`engines.piDesktop` 是作者兼容元数据，PI 本地插件运行时不据此执行版本门禁；实际加载仍依赖 manifest 的 `renderer` 路径、`renderer.extension` 授权、项目范围与 renderer 模块的 `onLoad(pi)`。改窄/改宽该字段不会改变这些实际加载条件。源码选择器与两种日期选项已对照 beta.4 的 transcript 代码复核。

renderer 插件使用官方 slots.register、ui.injectStyle 和 ui.openLayer。官方 injectStyle 只影响插件自己的 UI；暂停宿主动效所用的 CSS 是一个**明确、可撤销的宿主 DOM 兼容层**，通过插件自己持有的 style 节点注入，并非稳定的性能 API。选择器来自目标源码；宿主改类名后可能不生效，应关闭并升级插件。它与现有主题叠加，不替换主题。

仅在 .session-pane[data-visible="false"] 内暂停：

- .working-indicator-mark > span
- .activity-marker
- .text-shimmer-peak
- .tool-row-state.is-running .tool-row-state-dot
- .tool-spinner
- .subagent-topology-node.outcome-creating .subagent-topology-status-icon

隐藏会话规则只改变 animation-play-state，不改变可见动画、transition、display、content-visibility、尺寸、滚动位置或 React 状态。页面隐藏工作已经有原生 content-visibility 优化，因此额外暂停的实际 CPU 收益可能很小，必须实机 A/B 验证。

已知宿主限制：beta.2 文件差异卡片在渐现中切走、返回时，原生动画可能取消并重建；关闭插件也能复现。严格无重播验收尚未通过，详见 [验证记录](VALIDATION.md)。本插件没有修复宿主的这项行为。

窄窗尺寸反馈：0.1.9 使用插件自有 CSS 稳定宽度把手的观察盒，并裁切 dock 覆盖区域。隔离 Electron A/B 在 650 px 下，基线三轮均复现 `ResizeObserver loop completed with undelivered notifications.`，候选三轮均未复现；16 项会话、焦点、滚动锚点与布局检查通过。这是隔离源码夹具结果，不是已安装 PI 的集成验收。

## 方案映射：已做与未做

| 优化方向 | 本版状态 |
|---|---|
| 隐藏会话的无效显示工作 | 已实现已知循环装饰动画暂停；没有停止 JS 计时器或 React 渲染 |
| 性能基线与对照入口 | 已提供按需采样；没有 React Profiler、CPU/内存或输入法延迟测量 |
| Streaming batches / stable history reuse | Experimental settled-history reuse through a reversible private memo hook; streaming batching is not implemented |
| 工具正文缓存、按需高亮、JSON 格式化 | 未实现：公开 SDK 不提供替换宿主解析器的接口 |
| 输入框与侧栏订阅、过期请求过滤 | 未实现：需要宿主改动或新的官方扩展点 |
| transcript 行列表扫描 | 已实现精确选择器查询缓存、行成员变更失效及脱离文档后的引用释放；未接管 React/IPC 或流式事件 |
| 会话切换专项验收（方案 14.4） | 0.1.7–0.1.8 有隔离夹具的冷/热/淘汰后切换对照；尚无已安装 PI 的点击到可用延迟、P95 与内存驻留对照 |
| 浏览器渲染局部调整（方案 P3） | 未实施：没有录制证据定位到 layout/paint 瓶颈前不做；0.1.13 的未测量 containment 已在 0.1.14 撤回 |
| 缓存退出与引用管理 | 已修复两处缓存退出路径；尚未测量进程内存、GPU 资源或显存变化 |

本插件不通过缩短、跳过或移除可见动画来换取速度。0.1.10–0.1.11 曾把左侧边栏开关动画缩短到 1 ms，0.1.12 已撤回。

## 如何做真实对照

1. 固定 PI 构建、主题、窗口尺寸、DPR、会话内容和后台任务；先关闭本插件优化。
2. 点击「开始 10 秒采样」，执行固定操作：保持当前会话可见，切换之前已访问且仍保留的运行中会话，滚动/展开详情。
3. 记录结果。打开优化，以同样步骤再采样，至少重复三轮；不要把空闲采样和繁忙采样直接相比。
4. 逐帧或录屏检查普通/大日志展开、动画中反向、追加内容、分栏变宽、隐藏再显示与卸载。检查草稿、焦点、内外滚动和最终内容。
5. 只有性能指标与正确性同时成立才判断有效。RAF 帧间隔不是渲染执行时长；交互统计仅包含浏览器上报的 ≥16ms 事件，并不是 P95 输入到可见反馈延迟或 INP。后台中断与无样本不得当成零延迟。

## 开发与验证

运行插件不需要 npm、Python、Node 安装包或任何第三方运行时依赖；React / ReactDOM 由 PI 的 import map 提供。开发测试依赖只在本目录 node_modules，不进入 piplug。

- npm test：运行核心、时区与运行时比较器回归，包括配置、安装失败回滚、原生日期选项、存储失败、清理与采样上限。
- node test/browser.mjs：独立 Edge 无头夹具，加载真实 renderer 模块并模拟 SDK；不是已安装 PI 的集成测试。
- node test/row-cache-lifecycle.mjs：独立 Edge 生命周期回归；加 --baseline 可对照本地保留的 0.1.6 行缓存源码。
- Packaging: the release uses PI PluginCheck/PluginPack with 12 explicit runtime/documentation files; scripts/pack.py retains the same file list for Python-equipped development environments. No host patches or test fixtures enter the package.

本机验证结果与限制见 VALIDATION.md。插件包尚未安装，PI 安装目录未写入内容。
