# pi 钠引擎验证记录

## 0.2.3 — 2026-12-20

- Register the official, plugin-owned `blockRenderer` for `local.pi-sodium-engine:log`. Explicitly tagged closed fences render as a selectable, scrollable read-only text control with full-source copy; ordinary and streaming fences retain the host renderer.
- Isolated Edge user-path regression: 1,200 synthetic log lines remain in one text control, copied content and line separators match exactly, slot registration is removed on unload. 38 Node tests and 153 browser assertions passed.
- This validates the opt-in renderer path, not a general PI transcript or session-switch speedup. No installed PI instance was modified or restarted.

## 0.2.2 bounded row-cache recency — 2026-12-20

- Updated the existing 32-root transcript query cache to refresh root recency on exact-selector hits. Capacity pressure now evicts the least recently queried root while preserving the existing observer release path and native fallback.
- Regression: 38 Node tests and 28 isolated Edge lifecycle assertions passed. The new capacity case confirms a recently reused root keeps its cached static NodeList while the coldest root is rebuilt; detach still releases all roots and observers.
- This verifies eviction behavior only; it does not establish a PI session-switch latency improvement. No installed PI instance was modified or restarted.

## 0.2.1 comparison-policy refactor — 2026-12-19

- Separate pure history policy into renderer/history-equality.mjs; retain the existing single history memo target, original-first comparator behavior, private discovery, ownership and clock-change fallback. No additional host component hooks, dependency, permission or storage changes. Experimental reuse remains disabled by default.
- Running/live histories, changed non-entry props and different list lengths exit before additional clock/deep-data work. Eligible plain data is checked newest-first with ordered keys, data descriptors, equal enumerability, depth <=16 and a 4096-key budget. No message copies are retained.
- Baseline evidence: new running-history and preflight assertions failed on 0.2.0 before implementation. Final regression: 38 Node tests, 150 isolated Edge browser assertions, 27 row-cache lifecycle assertions passed. Tests cover avoiding entry-key scans on active/length-mismatch paths, avoiding older rebuilt rows after a final-row change, changed content/attachments/revisions, unsupported data, Context/local state, streaming clones, settled reuse after stop, toggles, owned restoration and clock changes. Existing browser checks preserve visible motion, drafts, focus, scroll, settings and the 104x28 MemOS-aligned launcher with narrow-window fallback.
- Direct comparison: preserved 0.2.0 vs 0.2.1, memo/timestamp/row options enabled in both arms; three interleaved isolated Electron pairs, reversed order in pair two. Official beta.4 source 814b2ae765f92d9bea56ef8b7a9fb8581d663a94, existing dependencies, production profiling build, synthetic 40ms preload responses, 100 messages/session, plan a,b,c,a,b,c,d,a. Nine retained-pane selections per arm.
- Warm visible median: 48.3 -> 50.0 ms; warm React commit-total median: 43.3 -> 43.5 ms; cold visible median: 119.0 -> 119.1 ms. Per-pair warm medians old/new: 47.6/50.0, 53.3/47.6, 45.7/54.0 ms. No consistent latency improvement was demonstrated; do not promote this refactor as a session-switch speedup.
- Each switch round: one discovery, nine reuses in both versions. Old fallback-attempt count was 14; new eligible-data-comparison count is 9. The counter now excludes preflight rejections, so the difference alone is not evidence of five eliminated deep scans or CPU savings. Unit assertions establish the specific early exits and reverse traversal behavior.
- One stream run/version: all 300 deltas and 1800 characters rendered completely. Old fallback-attempt count was 2 and new eligible-comparison count 0, with zero added reuses in both; no streaming-speed claim. Raw results/summary remain in session scratch as sodium021-ab.json and sodium021-ab-summary.json.
- Installed PI, the user theme/other-plugin combination, beta.2/beta.3 memo injection and long-duration memory are not measured. No installation/restart of the live app. The private hook may become unavailable after host updates; the existing beta.2 difference-card animation replay limitation remains unresolved.

## 0.2.0 runtime history reuse — 2026-12-19

- Runtime module: renderer/render-memo.mjs. Only the existing recognized custom memo comparator is replaced; React fiber ancestry is read for discovery. No fiber/state/Hook or host-file mutation. Existing storage key and renderer.extension permission remain unchanged.
- Final shipped-runner test: three isolated Electron pairs against official beta.4 source 814b2ae765f92d9bea56ef8b7a9fb8581d663a94, existing toolchain, synthetic preload responses (40 ms), 100 messages/session; plan a,b,c,a,b,c,d,a. Both arms use timestamp/row caches; only the candidate enables runtime memo reuse through createEngine. Order reverses in the second pair. React profiling enabled, minified production bundle; no CPU profiler in this final runner.
- Nine retained-pane selections per arm: visible median 78.0 -> 92.9 ms; commit-total median per selection 89.3 -> 79.4 ms. Cold visibility median 154.8 -> 151.4 ms. Per-pair warm medians baseline/candidate: 44.7/52.4, 96.7/104.4, 98.9/95.7 ms. No consistent end-to-end benefit: experimental reuse is disabled by default. An earlier unminified CPU-profiled exploration measured 52.3 -> 48.6 ms, but that preliminary result is superseded for release assessment.
- Every candidate pair: one discovery, 14 additional comparisons, 9 structural-equality reuses. Raw probe outputs remain in session scratch as sodium020-switch-final.json.
- Separate streaming probe: all 300 deltas/1800 characters rendered correctly; memo active with zero inappropriate history reuses. This verifies correctness, not a streaming-speed improvement.
- Regression checks: 34 Node tests, 146 isolated browser assertions, 27 row-cache lifecycle assertions passed. New React user path covers equal-data node reuse, changed text, running state, local state, Context changes, disable/re-enable and exact comparator restoration.
- Not measured in installed PI, beta.2/beta.3 runtime memo injection, the user theme/plugin combination or real user conversations. No claim of eliminating all stalls, faster model output or improved cold rendering. The hook is experimental and may stop recognizing future host builds.

## 0.1.20 launcher alignment — 2026-12-19

- Scope: isolated Edge source-selector fixture, not the installed PI application or theme.
- Baseline: the new geometry assertion fails on 0.1.19 (96x30px launcher beside the 104x28px MemOS button).
- Candidate: 135 browser checks pass, including equal button dimensions, aligned left/right edges, a 4px vertical gap, matching radius/font/padding/border, expanded-sidebar positioning, 650px and 390px fallback layouts, panel anchoring, and independent placement with MemOS hidden.
- Existing browser paths also verify settings, sampling, user state, visible motion, and unload cleanup.
- Mechanical design scan of renderer/index.mjs reports no findings. Captures were inspected in the browser preview. No installed-PI integration claim is made.

## 0.1.18 PI beta.4 源码适配核对 — 2026-12-17

- 官方 `v0.25.0-beta.4` tag 指向 `814b2ae765f92d9bea56ef8b7a9fb8581d663a94`。此外，本地只读 beta.4 集成来源 `e213fbfe2fdfd9a565a814fe57d7cf0f21f13016` 的 `package.json` 版本为 `0.25.0-beta.4`；不要将它说成官方 tag。既有 beta.2 对照源为 `3f280e396d42f2a287201e0ee377dc89f6f80530`。主工作树仍在 beta.2；只读比较 Git 对象，没有 checkout/fetch/改写 host worktree。manifest 范围限定 `>=0.25.0-beta.2 <0.25.0-beta.5`；beta.3 位于范围内但未单独核对源码。
- beta.4 集成 loader 的 `slots.register` 仍可单项注册，返回值是可调用 disposer（另带 `update`）；loader 还批处理 `onLoad` 注册、提供可选 `batch/createScope`、延迟 slot load，并在动态 import 前安装 React import map。Sodium 继续使用 `onLoad(pi)`/`onUnload()`、单个 `composerControl`、`ui.injectStyle` 和 `ui.openLayer`，不需要改用新 API。
- Transcript 仍使用 `.thread-content` 与 `[data-message-id], [data-minimap-id]`；两种时间戳调用形状也未改变。新 `ThinkingRow` 使用已有 `.text-shimmer-peak` CSS，受隐藏窗格规则覆盖；另有一次性的 300ms WAAPI 入场动画，CSS 暂停规则不能控制它。未拦截该短效动画或调整宿主 React 流；未发现可由 renderer 插件独立实现且有证据支持的新热点。
- 本机串行回归：`npm test` 核心与时区 21/21、`node test/row-cache-lifecycle.mjs` 25/25、`node test/browser.mjs` 119/119，合计 165 项，exit 0。浏览器和生命周期测试均是独立 fixture；不是已安装 beta.4 PI 的 E2E/延迟测试。
- 0.1.18 无 renderer 运行时代码/依赖变更；生成 beta.4 基线开发包前，dist 尚无 0.1.18 包。本版没有安装或重启现用 PI，也不宣称端到端提速。

## 0.1.17 安装回滚与原生日期语义 — 2026-12-17

- 修复前先加入失败注入：第二个日期方法不可写时，第一个方法残留；行缓存 MutationObserver 构造失败时，宿主样式和日期补丁残留。两项回归先失败，修复后通过。安装现在会回滚已拥有的方法及原始属性描述符；继承方法恢复为继承，后装包装器保留；访问器方法不经过 setter 安装。引擎初始化失败时依次释放日期、行缓存和自有样式。
- 精确选项检查原先使用 Object.keys，并读取 getter。Asia/Singapore 的 2024-01-01T00:30Z 加非枚举 timeZone: UTC，原生为 00:30:00，旧缓存为 08:30:00；非枚举 timeStyle 与显式 hour 冲突，原生抛 TypeError，旧缓存却返回时间。修复后额外非枚举/符号属性、访问器和继承 Intl 选项回到原生；覆盖 getter 副作用、Invalid Date、Proxy ownKeys 抛错、数字系统及原生异常。普通 PI 格式仍命中缓存。反射有副作用的任意 Proxy 不在完整透明兼容保证内。
- 串行验证共 164 项：核心与时区 20/20、行缓存生命周期 25/25、独立 Edge 浏览器 119 项，exit 0。浏览器新增两类加载失败的日期/行方法、样式、slot/layer、草稿、选区、焦点和滚动检查；原有可见动效、暂停恢复相位、正常重载与卸载断言全部通过，未放宽 watchdog。
- 本版是已复现缺陷的兼容性修复，未新增渲染策略、缓存、选项或依赖。未安装、连接、启动或重启现用 PI；没有测量本版端到端延迟、长时间内存或真实性能提升。0.1.16 的双会话查询测量仍仅适用于下方记录的隔离场景。

## 0.1.16 活跃/后台双会话行查询测量 — 2026-12-16

- PI 源码 `a9281d6dc` 的 `ChatSurface` 与 store 运行在独立离屏 Electron。预热会话 b 后回到可见会话 a；两路各发送 300 个、每个 6 字符的增量，间隔 16 ms。a 保持活动渲染，b 经后台 transcript 缓存更新；结束后切回 b 核对两路最终文本和状态。5 组交错 `off`/`rows` 对照，全部通过正确性检查。探针用合成 IPC 直连真实 `handleAgentEvent` store ingress，未覆盖 app-shell 的生产订阅接线。
- 只计时精确 `.thread-content` 行选择器。`off` 每轮原生扫描 593–598 次、累计 130.8–160.2 ms；`rows` 每轮原生扫描 1 次、缓存命中 594–599 次，累计原生查询 0.1–0.2 ms。测得的是隔离 renderer 中该 DOM 查询的 CPU 工作减少，不代表整体 PI 延迟或掉帧改善。
- React Profiler commit P95 没有一致改善（off 6.5–7.3 ms；rows 6.7–7.2 ms）；Long Task 数 off 为每轮 1，rows 为 1/1/1/1/2，RAF 均约 60–62/s。不能从这些运行声称端到端渲染提速。行缓存已在 0.1.16 默认开启，所以本次不改运行时、不 bump 版本、不重打包。原始逐轮指标见 `test/artifacts/ab-active-background-0.1.16.json`。未安装、启动或重启现用 PI。

## 0.1.16 容器移除监听 — 2026-12-15

- 使用 PI 源码的 ChatSurface、合成消息及独立离屏 Electron 配置。设置 PI_HOST_ROOT 后执行 `node scripts/ab-attribution.mjs stream 3 rows`，每轮 300 次增量，每次 6 个字符。插件专用观察器从初始化计数到场景结束，随后运行的合成对照不计入。
- 0.1.15 与 0.1.16 各三轮。移除监听器的回调次数从 101、102、107 降至 2、2、2，收到的变更记录从 414、408、413 降至 2、2、2。行内容监听器仍然工作，回调次数分别为 96、97、102 和 104、108、105。六轮均为 3 次未命中、0 次命中、2 次失效，最终文本校验通过。
- 原始数据保存在源码目录 `test/artifacts/observer-before.json` 与 `test/artifacts/observer-0.1.16.json`。`observerWork.document` 统计共享移除监听器，`observerWork.content` 统计行内容监听器。两类回调累计耗时约 1.3–1.8 ms 和 1.1–1.6 ms，计时精度有限，未包含全部注册成本。结果只证明回调减少，无法推断在用 PI 的延迟、帧率或内存变化。
- 双缓存模式下 8 次会话选择均观察到目标面板和 React 提交，找到滚动容器。串行回归通过核心与时区 15 项、生命周期 25 项、浏览器 111 项。覆盖同轮移动、监听失败回退、独立释放、可见动效、草稿、焦点、选区及滚动位置。

## 0.1.15 发布复核 — 2026-12-15

- 串行命令 node --test test/core.test.mjs test/timestamp.test.mjs && node test/row-cache-lifecycle.mjs && node test/browser.mjs 以 exit 0 完成：Node 15/15、行缓存生命周期 18/18、独立浏览器夹具 111 项；浏览器断言约 2.2 秒，清理在约 2.4 秒完成。
- 时间戳回归覆盖运行时 TZ 切换、DST、Kathmandu、New York、Lord Howe、Monrovia 的历史秒级偏移，以及 Date 方法覆盖；输出与原生一致。浏览器夹具保留可见动效、输入/草稿/焦点/滚动和卸载清理断言，并只接受数值/布尔/null 采样聚合。
- 四模式 split A/B（off/timestamp/rows/on）仍只是合成源码夹具诊断：保留的 artifact 没有缓存 hook 统计，不能证明各模式产生了缓存命中或有效性能差异；因此不把它写成缓存加速、真实 PI 延迟、CPU/内存/GPU 或多小时稳定性证据。
- 早先浏览器关闭曾出现约 47 秒的环境性延迟；本轮独立运行与串行运行均正常完成，未放宽 28 秒 watchdog 或断言。插件仍未安装、重启或连接正在使用的 PI。

## 0.1.14 按更新方案复核 — 2026-12-11

- 按《Sodium 可迁移到 PI 的优化思路》8.7、14.2 与 14.4 复核：浏览器渲染调整须先有录制定位，0.1.13 的宽度把手 containment 没有对照数据，已撤回。现行运行时只有隐藏会话装饰动画暂停、时间戳格式器复用和行查询缓存，不改变任何可见动效时长、缓动或过渡。
- 会话切换专项验收仍缺已安装 PI 的实机对照，不声称“已保证切换不卡”。

## 0.1.12 撤回侧边栏加速 — 2026-12-11

- 移除 0.1.10 的侧边栏 1 ms 规则。浏览器夹具断言插件启用时侧栏 200 ms 动画、聊天区宽度过渡和顶栏过渡保持原值。以下 0.1.10 数据仅作历史记录，现行版本不再包含该行为。

## 0.1.10 左侧边栏开关（已撤回） — 2026-12-11

- 沿用 beta.2 的侧栏动画名称、关键帧和结束事件。插件只在侧栏进入或退出期间缩短对应动画及聊天区、顶栏过渡。系统减少动态效果仍由宿主处理。
- 隔离 Edge 158 源码夹具使用 beta.2 原生 CSS 和侧栏状态钩子，以 1,000 px、1,440 px 两种宽度和 120 行合成消息做六组交错 A/B。每轮检查侧栏开关结束事件、275 px 布局位移、草稿文本及选区、焦点和滚动位置。
- 点击到结束状态可读的中位耗时，打开 214.0 → 12.3 ms，关闭 159.6 → 14.2 ms。Chromium 布局计数中位数，打开 38.5 → 3，关闭 29 → 3。CSS 时长从 200/150 ms 降为 1 ms。实际耗时包含浏览器帧调度，结果来自隔离夹具。

## 0.1.9 窄窗尺寸反馈 — 2026-12-11

- 只在插件自有 `dockSpacing` 样式中加入 `.chat-width-handles` 的全高稳定盒与 `clip-path`：宿主发布 dock 高度时，观察目标盒不随底部留白改变；可见且可交互的范围仍裁到 dock 上沿。没有修改宿主源码、dock 高度变量或按钮布局逻辑。
- 独立 Electron 43.6.0 / Chromium 150.0.7871.250 六轮交错对照，固定 beta.2 宿主源码与同一插件基线，仅候选臂注入这条插件 CSS。650 px 下 dock 高度为 174 px，原始样式精确警告 `ResizeObserver loop completed with undelivered notifications.` 出现在 3/3 基线臂，候选为 0/3；16 项会话、焦点、滚动锚点、宽度与布局断言全部通过。候选把 650×726 的受限盒改为 650×900 全高盒并裁切 174 px，绘制底边仍为 726 px，dock 上下的命中测试一致。完整原始逐轮 JSON 保留在隔离验证工作区，不随安装包分发。
- 另有浏览器夹具回归覆盖 dock 高度 138→174 px：观察盒保持 300 px 高，剪裁值跟随变量变化，可见把手仍可命中，新增 dock 区域不再截获命中。
- 差异卡片动画仍是未解决的宿主限制：隔离测试观察到原生动画取消并重建，严格无重播验收未通过；没有打包会快进或重置动画的变通方案。
- 未安装、运行或重启现用 PI。

## 0.1.8 行观察回调减负 — 2026-12-11

- 在独立 Electron 43.6.0 / Chromium 150 中运行 beta.2 源码，模拟 40 ms 的 IPC 详情读取。每版本 6 轮 × 18 次，216 次切换都校验到正确会话与完整消息。快速连切和两路流式增量断言均通过。两版缓存命中、失效和最终保留容器数一致。
- 单独诊断的一轮 18 次切换中，行标记后代查询从 156 次降为 12 次。计时轮关闭了查询计数。计时组只加载行缓存与相同的时间戳模块。首次打开到首个所属消息节点出现的中位数 / P95 为 181.0 / 218.4 → 170.8 / 196.4 ms，已保留面板为 109.85 / 125 → 109.6 / 126 ms，淘汰后返回为 131.1 / 150.3 → 125.9 / 140.5 ms。主线程任务时间中位数为 5,771.17 → 5,571.91 ms，六组中四组下降。热切换耗时基本持平，内存终点读数存在重叠。
- Node 单元测试 11/11，Edge 行缓存生命周期 18/18，完整浏览器夹具 105/105，命令均以 exit 0 完成。新增断言验证替换行内叶节点时复用行集合、插入和移除嵌套行仍刷新缓存，以及非 dock 宿主继续使用 inline 定位回退。
- 隔离 ChatSurface 动效对照共 9 次：关闭插件、0.1.7 行缓存和初版 0.1.8 各 3 次，其余 16 项会话、焦点、阅读锚点和缩窄终态断言均通过。三组均复现文件差异卡片原生 200 ms 渐现在切走时取消、返回后重建；严格的无重播验收未通过，不能声称文档全部验收完成。
- 控件在 dock 内初始挂载时即脱离行内布局，避免宿主先发布 139 px、再改为 138 px 的多余高度更新。独立 Electron 三轮对照中，关闭插件每轮 0 条尺寸反馈通知、修复前每轮 2 条、最终候选每轮 1 条；挂载通知三轮均消失，16 项状态、焦点及几何断言均通过。候选只新增一条 dock 专属 CSS 规则，非 dock 的 inline 回退保留。
- 窗口缩窄到按钮下置时，必需的底部留白使 dock 从 138 px 变为 174 px，仍出现一次 `ResizeObserver loop completed with undelivered notifications.`。宿主在回调中更新 `--composer-dock-height` 后，祖先观察器下一轮再递交，终态几何与交互正确。此项仍列为已知问题，行缓存改动不是触发所需条件。
- 使用独立配置和合成消息验证。离屏内容就绪耗时与真实桌面点击到呈现的耗时有差别。本轮没有在现用 PI 安装或运行插件。

## 0.1.7 缓存退出与引用释放 — 2026-12-10

本轮验证使用插件源码和独立 Edge 无头夹具，没有连接已安装的 PI 或用户浏览器配置。插件尚未安装，PI 安装目录未写入。收尾清理旧启动任务时误终止了 PI，随后已重新启动；此次重启不作为插件集成验收。以下历史章节保留各版当时的结果。

- 行缓存：容器或其祖先移出当前文档后，在 MutationObserver 回调中释放缓存根、旧 NodeList 和对应观察器；最后一个根释放时，断开共享的文档移除观察器。行成员变化后立即丢弃旧 NodeList，下次查询再构建。最多保留 32 个根，无轮询、无新增布局读取。
- 保留仍挂载的隐藏会话和同轮 DOM 操作内重新挂载的缓存；脱离文档、跨文档、Shadow DOM 和未标记容器走原生查询。关闭、卸载、后装包装器和重新启用路径均有回归覆盖。
- 时间戳：后装包装器继续持有已卸载的旧包装器时，旧包装器只转发原方法，不能重建格式器缓存；不覆盖后装方法。该回归修复前两种原生方法调用次数均为 0，修复后各为 2，且卸载后的缓存统计保持不变。

本轮最终命令均以 exit 0 完成：

| 检查 | 结果 |
|---|---|
| `node --test test/core.test.mjs` | 11/11 通过 |
| `node test/row-cache-lifecycle.mjs` | 16/16 通过 |
| `node test/row-cache-lifecycle.mjs --baseline` | 2/2 基线探针通过，加载本地保留的 0.1.6 源码 |
| `node test/browser.mjs` | 104/104 通过；断言 2583ms，包含清理共 2758ms；无页面异常或控制台错误 |
| `node --check`（main、renderer 和 test 的全部 mjs） | 全部通过 |

生命周期对照移除了 24 个合成消息容器，每个含 16 行日志。0.1.6 移除后仍保留 24 个缓存根、24 个活跃观察器；0.1.7 从 24 个根、25 个观察器（24 个根观察器加 1 个共享观察器）降到 0/0。候选还覆盖直接/祖先移除、同步重新挂载、即时失效、离线查询、重新挂载后草稿保持、跨文档搬移、Shadow DOM、非目标查询、取消标记与重复卸载。可复现结果保存在 `test/artifacts/row-cache-lifecycle-baseline.json` 和 `test/artifacts/row-cache-lifecycle-candidate.json`。

这些数字是缓存持有数量和活跃观察器统计，不是垃圾回收、进程内存、GPU 资源或显存测量。尚无已安装 PI 的集成验收或性能 A/B 数据；不据此承诺内存、CPU 或速度改善。本轮运行时代码未改变可见动画、流式协议、宿主状态订阅或后台 Agent 执行。

## 0.1.6 transcript 行查询缓存

- 已核对 beta.2 提交 `3f280e396d42` 的 `.thread-content` 容器和分页查询。插件只在该容器中缓存精确选择器 `[data-message-id], [data-minimap-id]`。分页代码读取查询结果并构造自己的 `Set`。每个查询根单独监听子树，最多保留 32 个。淘汰或停用时断开对应观察器。
- 单测 10/10，独立 Chromium 源码夹具 104/104，无页面或控制台错误。覆盖流式文本节点替换、行增删和标记变化、开关与卸载、其他容器的原生查询行为，以及卸载后通过后装包装器查询两次均进入原生方法。修复前，同一回归只记录到一次原生查询。
- 安装包包含实际执行的 renderer 行缓存模块。当前安装版 PI 保持原状，尚无安装版集成或性能 A/B 数据。

## 0.1.4 消息时间戳格式器复用

- 依据：隔离 Electron 会话切换探针（0.25.0-beta.2，3f280e396d42，100 条消息/会话，模拟宿主延迟 40ms）的 CPU 采样中，formatMessageTime 每次新建格式器，占 560.3ms，是最大单项。
- 插件单测 10/10、浏览器夹具 90 项通过；1644 个日期 × 6 种语言输出与原生一致，0 处不同。
- 宿主源码版另有补丁 dist/pi-sodium-engine-host-timestamp-3f280e396d42.patch（含回归测试），在干净基线上 apply --check 通过。宿主版 A/B：热切换显示中位数 102.6 → 51.8ms。
- 未安装或重启 PI；未在安装版上测量。

## 0.1.3 入口位置微调

- 将空间不足时的入口移到输入框下方，并与左侧 MemOS 栏对齐；最窄布局仍回退到输入框正下方。设置面板持续锚定入口。
- 独立 Edge 源码夹具几何断言：侧栏加宽后的按钮与 MemOS 左边缘对齐、位于输入框底边以下且保持可点击；390px 布局回退检查通过。生成 `test/artifacts/sodium-below-left.png` 作为夹具预览（不是正在运行的 PI 截图）。
- 插件单测7/7、浏览器夹具90/90通过；Impeccable detector 无发现。未安装或重启 PI。

## 0.1.1 布局回归

- 7 项单测和 90 项浏览器夹具断言通过。覆盖 1200px 宽窗与 MemOS 并排、同窗加宽侧栏后换行、侧栏恢复后回到左侧、390px 窄窗、设置面板跟随、按钮命中与卸载后移除预留行样式。
- 对照检查保留原生可见过渡、隐藏动画暂停及恢复行为。截图来自隔离的 Chromium 夹具。

## 0.1.0 历史记录

日期：2026-12-09。此记录区分源码/夹具验证与真实 PI 集成验收，不将二者混同。

## 固定输入

- 目标源码：PI-Desktop 0.25.0-beta.2，HEAD a9281d6dc7299fa41e0722139e62d8121d65d201。
- 方案文档在开发期间由外部更新：最初读取 231 行，最终读取 257 行，SHA-256 5786245224917f817809950ce91f36c2d69b4001e49f3e4c7e43ff4275fe5ff1。
- 最终实现遵守新增硬约束：不删除、缩短、跳过任何可见动画。开发期间的可见 grid 过渡覆盖已移除。
- 宿主工作区未修改；git status 始终仅有既存未跟踪 pi-desktop-dsh-image-gen/。

## 已执行

- 所有运行 JS 模块的 Node 语法检查通过。
- 7 项 Node 单测通过：非法配置、样式白名单和可见过渡不覆盖、即时回滚/幂等卸载/设置恢复、损坏或拒绝的存储、有限采样与数值聚合、取消/后台中断清理、样本容量上限。
- 独立代码审查核对官方 SDK 的 renderer.entry、slots、injectStyle、openLayer 和卸载契约。使用宿主祖先 hidden/inert 状态保护权限提示焦点。
- 最终锁版 manifest 通过目标仓库真实 SDK 的 validateManifest：ok: true，无错误。审查代理读取 12 个 SDK 源模块，在内存去除 TypeScript 类型后执行校验；未安装宿主依赖、未构建或改写 SDK。浏览器夹具最终 76 项检查通过（测试负责人报告 exit 0），断言 2.070 秒，含 context/browser/server 清理总耗时 3.076 秒。覆盖可见过渡属性/时长/缓动保持、隐藏后样式结算后的冻结与续播/同一 CSSAnimation 对象、祖先 hidden/inert 下权限焦点与 Escape 保护、开关与偏好、消息/草稿/焦点/滚动保持、快速反向、主题/390px 窄窗口、卸载和重复挂载清理。

- 已查看 1200×880 明色和 390×844 深色夹具截图：设置面板、说明文字与控制均在视口内，沿用宿主色彩变量，没有额外动效或主题重设计。截图明确标记“不是 PI 真实应用”，不作为安装版截图。

- 根代理最终独立重跑：7/7 单测、76/76 浏览器检查均通过，命令 exit 0。浏览器断言 1.980 秒，含关闭独立浏览器和服务器的总耗时 26.284 秒；退出清理时间受本机进程状态影响，不将断言时间冒充总耗时。没有 pageerror 或 console error。
- 历史打包验证采用固定文件清单，检查了 ZIP 条目、CRC 和 manifest 往返。

## 边界与尚未执行

- 未安装、重启或修改正在使用的 PI；未分析其安装包、锁定其实际发布版本，也未在其真实会话运行性能 A/B。
- REA MCP 不可连接，read-only launcher --check 返回 no-supported-node：本机找到 Node 24.21.0 与 24.14.1，现有 REA 要求 22.23.4+ / 24.22.1+ / 26.12.1+。未为此升级用户环境或重复注册 MCP。因此只把源代码副本作为实现依据，不推断安装版行为。
- 浏览器验收是离线源选择器夹具，模拟 SDK，不等于权限审批、包安装、Electron 原生集成或 PI 完整动效验收。
- 未完成方案规定的长流式输出+真实中文 IME、大日志、侧栏、多会话 LRU、DPR/缩放和分栏的真实运行时逐帧矩阵。
- 未测得或承诺 FPS、CPU、输入延迟、内存和速度倍数改善。原生 content-visibility 可能已压低后台成本。
- 恢复语义是已实现暂停后的冻结相位续播，不是不可见期间的墙钟相位继续前进。content-visibility:hidden 可能延后子树样式结算；浏览器相位探针读取 computed style 来确认暂停规则已实现，不能据此声称自然运行时立即冻结或后台 CPU 收益。生产插件没有为此增加强制样式或几何读取。
- 性能采样只保留数字聚合；RAF 帧间隔不是 React 提交耗时，慢事件时长百分位不是输入法延迟或 INP。

## 交付判定

可交付本地开发试用包，不标记为整套方案完成或实机性能达标版。公开 SDK 缺少宿主状态归并、Markdown/JSON cache 和布局测量替换接口；这些项需宿主修改或官方性能扩展点。
