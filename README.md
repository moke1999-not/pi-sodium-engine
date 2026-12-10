# pi 钠引擎 0.1.8

PI-Desktop 主界面的保守型性能插件。**本版运行时实现隐藏会话装饰动画暂停、消息时间戳格式器复用、消息行查询缓存和按需性能采样。**

**普通用户请从 [Release v0.1.8](https://github.com/moke1999-not/pi-sodium-engine/releases/tag/v0.1.8) 的 Assets 下载 [`local.pi-sodium-engine-0.1.8.piplug`](https://github.com/moke1999-not/pi-sodium-engine/releases/download/v0.1.8/local.pi-sodium-engine-0.1.8.piplug)，不要使用源码 ZIP。**

## 当前能力

- 会话的宿主容器被标记为不可见时，暂停六类已确认的循环装饰动画；重新可见后从暂停时的相位续播，不销毁节点、不重播入场动画；这不等于继续推进不可见期间的墙钟相位。
- 保留所有可见动画的时长、缓动、过渡属性、布局终点、展开语义和减少动态效果偏好。
- 聊天输入框左侧有足够空位时，「钠引擎」位于 MemOS 左边；空间不足但左侧栏仍可容纳时，移到输入框左下方（绿色框位置）；极窄窗口则落到输入框下方。设置面板始终跟随按钮。
- 采样显示 RAF 帧间隔 P95、主线程长任务次数/总时长和浏览器上报的交互时长 P95。采样只在用户点击后运行；结束、取消、切到后台或卸载时释放观察器与 RAF。
- 「消息时间戳」开关（默认开）复用 Intl.DateTimeFormat。它只拦截 PI 已知的两种 Date#toLocaleString / toLocaleTimeString 调用（单个语言代码、固定选项、有效日期），其他调用保留原生行为。关闭或卸载时，若方法仍属本插件则恢复原值；被后装包装器保留的旧函数也只转发原方法，不再重建缓存。宿主若已应用时间戳补丁，这个开关不再有收益。
- 「消息行观察」开关默认开启，只缓存 `.thread-content` 容器内的 `[data-message-id], [data-minimap-id]` 查询。行成员或标记属性变化时立即丢弃旧 NodeList，下次查询再重建；流式文字更新复用缓存。观察器检查变动节点自身的行标记，仅对有子元素的节点查询后代，并直接遍历变更节点列表以减少开销。容器移出文档后释放缓存根及观察器，最后一个根释放时断开共享移除观察器；仍挂载的隐藏会话和同轮重新挂载保持缓存。脱离当前文档、跨文档和 Shadow DOM 查询走原生方法。关闭或卸载会断开所有观察器，并使被后装代码保留的旧包装器透传原方法。
- 开关即时生效，设置保存在本机当前 renderer origin 的命名空间 localStorage 中。关闭或卸载后移除本插件样式；无需修复安装文件。

不读取消息或输入内容，不改写流式协议，不读取文件、不联网、不上传遥测，不改变模型速度、后台 Agent 执行、草稿归属、发送/停止、复制、搜索或权限状态。

## 安装

1. 在 PI-Desktop 打开「插件」页面。
2. 打开页面顶部的更多菜单，选择「安装插件包」（英文为 Install plugin package）。
3. 选择本目录 dist 中的 `local.pi-sodium-engine-0.1.8.piplug`，或从上方 Release 下载；`.sha256` 仅用于完整性校验。
4. 审核并允许 renderer.extension 权限，启用插件。该权限允许代码运行在主窗口，属于高风险权限，应只授予可信代码；本包没有网络或文件权限。
5. 打开聊天会话，点击输入框左侧或下方的「钠引擎」，可开关优化或开始采样。

Release 附件中的 `.piplug` 才是普通用户需要安装的文件；`.sha256` 仅用于校验，`Source code (zip/tar.gz)` 只是源码归档。
也可以通过「加载开发插件」选择本目录。安装包是未签名的本地开发包；不是插件市场发布版本。

关闭设置里的「启用优化」会恢复隐藏会话动效。在插件页禁用或卸载会移除按钮、弹层和窄窗预留行，并停止采样。重新加载会沿用已保存的偏好。

## 兼容范围与实现边界

本轮专项开发验证使用 PI-Desktop 0.25.0-beta.2 源码，提交 3f280e396d42f2a287201e0ee377dc89f6f80530。manifest 的 engines 是兼容声明，不代替宿主实际校验；其他版本需要重新核对选择器和 SDK。

renderer 插件使用官方 slots.register、ui.injectStyle 和 ui.openLayer。官方 injectStyle 只影响插件自己的 UI；暂停宿主动效所用的 CSS 是一个**明确、可撤销的宿主 DOM 兼容层**，通过插件自己持有的 style 节点注入，并非稳定的性能 API。选择器来自目标源码；宿主改类名后可能不生效，应关闭并升级插件。它与现有主题叠加，不替换主题。

仅在 .session-pane[data-visible="false"] 内暂停：

- .working-indicator-mark > span
- .activity-marker
- .text-shimmer-peak
- .tool-row-state.is-running .tool-row-state-dot
- .tool-spinner
- .subagent-topology-node.outcome-creating .subagent-topology-status-icon

隐藏会话规则只改变 animation-play-state，不改变可见动画、transition、display、content-visibility、尺寸、滚动位置或 React 状态。页面隐藏工作已有原生 content-visibility 优化，额外暂停的实际 CPU 收益可能很小，必须实机 A/B 验证。0.1.8 另外让 dock 内的入口在初始定位阶段即脱离行内布局，减少一次多余挂载尺寸反馈；非 dock 宿主仍保留 inline 回退。

已知宿主限制：beta.2 文件差异卡片渐现中切走、返回时，原生动画可能取消并重建，关闭插件也能复现，严格无重播验收未通过。缩窄窗口至按钮下置时仍可能出现一次 `ResizeObserver loop completed with undelivered notifications.` 反馈；隔离开发检查的终态几何、焦点和交互通过，但该反馈尚未消除。详见[验证记录](VALIDATION.md)，不能据此声称全部宿主验收完成。

## 方案映射：已做与未做

| 优化方向 | 本版状态 |
|---|---|
| 隐藏会话的无效显示工作 | 已实现已知循环装饰动画暂停；没有停止 JS 计时器或 React 渲染 |
| 性能基线与对照入口 | 已提供按需采样；没有 React Profiler、CPU/内存或输入法延迟测量 |
| 流式事件批次、稳定历史复用 | 未实现：公开 SDK 不提供替换宿主归并/订阅的接口 |
| 工具正文缓存、按需高亮、JSON 格式化 | 未实现：公开 SDK 不提供替换宿主解析器的接口 |
| 输入框与侧栏订阅、过期请求过滤 | 未实现：需要宿主改动或新的官方扩展点 |
| transcript 行列表扫描 | 已实现精确选择器查询缓存、行成员变化失效及容器脱离文档后的引用释放；未接管 React/IPC 或流式事件 |
| 缓存退出与引用管理 | 已修复两处缓存退出路径；尚未测量进程内存、GPU 资源或显存变化 |

最新版优化文档新增了“必须保留既有可见动画”的硬约束。本版已移除开发中尝试的工具组高度过渡简化与侧栏立即展开方案，没有将它们打包为可选或隐藏开关。

## 如何做真实对照

1. 固定 PI 构建、主题、窗口尺寸、DPR、会话内容和后台任务；先关闭本插件优化。
2. 点击「开始 10 秒采样」，执行固定操作：保持当前会话可见，切换之前已访问且仍保留的运行中会话，滚动/展开详情。
3. 记录结果。打开优化，以同样步骤再采样，至少重复三轮；不要把空闲采样和繁忙采样直接相比。
4. 逐帧或录屏检查普通/大日志展开、动画中反向、追加内容、分栏变宽、隐藏再显示与卸载。检查草稿、焦点、内外滚动和最终内容。
5. 只有性能指标与正确性同时成立才判断有效。RAF 帧间隔不是渲染执行时长；交互统计仅包含浏览器上报的 ≥16ms 事件，并不是 P95 输入到可见反馈延迟或 INP。后台中断与无样本不得当成零延迟。

## 开发与验证

运行插件不需要 npm、Python、Node 安装包或任何第三方运行时依赖；React / ReactDOM 由 PI 的 import map 提供。开发测试依赖只在本目录 node_modules，不进入 piplug。

- node --test test/core.test.mjs：配置校验、样式约束、存储失败、清理、采样上限测试。
- node test/browser.mjs：独立 Edge 无头夹具，加载真实 renderer 模块并模拟 SDK；不是已安装 PI 的集成测试。
- node test/row-cache-lifecycle.mjs：独立 Edge 生命周期回归。`--baseline` 需要先将已发布的 0.1.6 `renderer/row-cache.mjs` 保存为 `test/artifacts/pre-0.1.7-renderer-row-cache.mjs`；这是临时基线文件，不进入插件包或版本控制。
- python scripts/pack.py：生成 store-only ZIP 格式的 piplug 和 SHA-256 文件，只打包 10 个明确列出的运行与说明文件，不包含宿主补丁资源。

本机验证结果与限制见 VALIDATION.md。交付时未修改、重启或向正在使用的 PI 安装目录写入内容。

历史宿主源码补丁仍保留在 `dist/`，仅供匹配基线的开发者手工审查、应用和重建宿主；插件安装不会自动应用它们。安装包只含上述 10 个运行与说明文件，不含宿主补丁、依赖、测试截图或本机配置。
