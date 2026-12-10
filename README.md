# pi 钠引擎 0.1.4

PI-Desktop 主界面的保守型性能插件。**本版实现隐藏会话装饰动画暂停、消息时间戳格式缓存和按需性能采样，不是方案中全部宿主优化的实现，也没有未经实机测量的加速承诺。**

**只想安装？[直接下载 0.1.4 插件安装包（.piplug）](https://github.com/moke1999-not/pi-sodium-engine/releases/download/v0.1.4/local.pi-sodium-engine-0.1.4.piplug)**，或打开 [Release 页面](https://github.com/moke1999-not/pi-sodium-engine/releases/tag/v0.1.4)的 Assets 下载，然后按下方[下载与安装](#下载与安装)操作。不要用「Code → Download ZIP」安装。

## 当前能力

- 会话的宿主容器被标记为不可见时，暂停六类已确认的循环装饰动画；重新可见后从暂停时的相位续播，不销毁节点、不重播入场动画；这不等于继续推进不可见期间的墙钟相位。
- 保留所有可见动画的时长、缓动、过渡属性、布局终点、展开语义和减少动态效果偏好。
- 「消息时间戳」开关（默认开）复用 Intl.DateTimeFormat，仅拦截 PI 已知的两种 Date#toLocaleString / toLocaleTimeString 调用（单个语言代码、固定选项、有效日期）；其他调用保留原生行为。关闭或卸载时，若方法仍属本插件则恢复原值。宿主若已应用时间戳补丁，这个开关不再有收益。
- 聊天输入框左侧有足够空位时，「钠引擎」位于 MemOS 左边；空间不足但左侧栏仍可容纳时，移到输入框左下方（绿色框位置）；极窄窗口则落到输入框下方。设置面板始终跟随按钮。
- 采样显示 RAF 帧间隔 P95、主线程长任务次数/总时长和浏览器上报的交互时长 P95。采样只在用户点击后运行；结束、取消、切到后台或卸载时释放观察器与 RAF。
- 开关即时生效，设置保存在本机当前 renderer origin 的命名空间 localStorage 中。关闭或卸载后移除本插件样式；无需修复安装文件。

不读取消息或输入内容，不改写流式协议，不读取文件、不联网、不上传遥测，不改变模型速度、后台 Agent 执行、草稿归属、发送/停止、复制、搜索或权限状态。

## 下载与安装

### 1. 下载正确的安装包

点击本页顶部的「直接下载」链接，保存 **`local.pi-sodium-engine-0.1.4.piplug`**。这是导入 PI-Desktop 的插件包，不是 PI-Desktop 主程序安装包；需先安装兼容的 PI-Desktop（当前声明兼容 `0.25.0-beta.2`）。

如果直达链接没有自动下载：

1. 打开[安装包文件页](dist/local.pi-sodium-engine-0.1.4.piplug)（也可从仓库首页依次进入 `dist` → `local.pi-sodium-engine-0.1.4.piplug`）。
2. 点击文件区域右上方的下载箭头 **Download raw file**；部分 GitHub 界面显示为 **Raw**。不要把 GitHub 网页另存为 HTML。
3. 确认下载后的文件名以 **`.piplug`** 结尾，不需要解压或改名。如需核验完整性，可与[SHA-256 校验文件](dist/local.pi-sodium-engine-0.1.4.piplug.sha256)对照。

**不要选错文件：**「Code → Download ZIP」和 `Source code (zip/tar.gz)` 是源码；`.patch` 是供开发者重新构建宿主使用的补丁；`.sha256` 只是校验文件。它们都不是插件安装包，不能通过改扩展名来安装。安装本插件不需要 Node、Python、npm 或编译源码。

### 2. 在 PI-Desktop 中安装

1. 打开 PI-Desktop 的「插件」页面。
2. 打开页面顶部的更多菜单，选择「安装插件包」（英文为 Install plugin package）。
3. 选择刚下载的 **`local.pi-sodium-engine-0.1.4.piplug`**，不是 `.sha256` 或源码 ZIP。
4. 审核并允许 `renderer.extension` 权限，启用插件。该权限允许代码运行在主窗口，属于高风险权限，应只授予可信代码；本包没有网络或文件权限。
5. 打开聊天会话，点击输入框左侧或下方的「钠引擎」，可开关优化或开始采样。

只有开发者才需要下载源码并通过「加载开发插件」选择包含 `manifest.json` 的项目目录。普通用户直接导入 `.piplug` 即可；它是未签名的本地开发包，不是插件市场发布版本。

关闭设置里的「启用优化」会恢复隐藏会话动效。在插件页禁用或卸载会移除按钮、弹层和窄窗预留行，并停止采样。重新加载会沿用已保存的偏好。

## 兼容范围与实现边界

核对的源码：PI-Desktop 0.25.0-beta.2，提交 a9281d6dc7299fa41e0722139e62d8121d65d201。manifest 的 engines 是兼容声明，不代替宿主实际校验；其他版本需要重新核对选择器和 SDK。

renderer 插件使用官方 slots.register、ui.injectStyle 和 ui.openLayer。官方 injectStyle 只影响插件自己的 UI；暂停宿主动效所用的 CSS 是一个**明确、可撤销的宿主 DOM 兼容层**，通过插件自己持有的 style 节点注入，并非稳定的性能 API。选择器来自目标源码；宿主改类名后可能不生效，应关闭并升级插件。它与现有主题叠加，不替换主题。

仅在 .session-pane[data-visible="false"] 内暂停：

- .working-indicator-mark > span
- .activity-marker
- .text-shimmer-peak
- .tool-row-state.is-running .tool-row-state-dot
- .tool-spinner
- .subagent-topology-node.outcome-creating .subagent-topology-status-icon

只改变 animation-play-state，不改变可见动画、transition、display、content-visibility、尺寸、滚动位置或 React 状态。页面隐藏工作已经有原生 content-visibility 优化，因此额外暂停的实际 CPU 收益可能很小，必须实机 A/B 验证。

## 方案映射：已做与未做

| 优化方向 | 本版状态 |
|---|---|
| 隐藏会话的无效显示工作 | 已实现已知循环装饰动画暂停；没有停止 JS 计时器或 React 渲染 |
| 性能基线与对照入口 | 已提供按需采样；没有 React Profiler、CPU/内存或输入法延迟测量 |
| 流式事件批次、稳定历史复用 | 未实现：公开 SDK 不提供替换宿主归并/订阅的接口 |
| 工具正文缓存、按需高亮、JSON 格式化 | 未实现：公开 SDK 不提供替换宿主解析器的接口 |
| 输入框与侧栏订阅、过期请求过滤 | 未实现：需要宿主改动或新的官方扩展点 |
| 重复几何读取、锚点修正、可见动效内部布局优化 | 未实现：本版不 monkey-patch DOM/RAF/ResizeObserver/React 或 IPC |

最新版优化文档新增了“必须保留既有可见动画”的硬约束。本版已移除开发中尝试的工具组高度过渡简化与侧栏立即展开方案，没有将它们打包为可选或隐藏开关。

## 宿主源码补充（不是插件安装包）

本次补充的内容是宿主源码补丁和开发验证记录；插件运行代码仍为 0.1.4，原安装包与 SHA-256 保持不变。**单独安装或重新安装 `.piplug` 不会启用下面的宿主优化。**

两份补丁均以 PI-Desktop `0.25.0-beta.2` 的 `3f280e396d42f2a287201e0ee377dc89f6f80530` 为基线，彼此独立：

- [消息时间戳格式器复用补丁](dist/pi-sodium-engine-host-timestamp-3f280e396d42.patch)：包含宿主格式器复用实现和日期输出回归测试；若已应用，插件的对应开关不再增加收益。
- [历史消息行尺寸观察器补丁](dist/pi-sodium-engine-host-row-observer-3f280e396d42.patch)：仅在相关 DOM 行增删或标记变化时同步 ResizeObserver 成员，避免无变化文本更新时反复扫描全部行。
- [行观察器开发验证记录与限制](dist/ROW-OBSERVER-VALIDATION.md)及[补充文件 SHA-256 清单](dist/HOST-UPDATES-SHA256SUMS.txt)。这些历史开发结果不是本次重新执行的宿主测试，也不是安装版整体性能承诺。

仅供开发者在匹配基线的独立源码工作树中审查、应用并重新构建宿主；不要将 `.patch` 导入插件安装器或应用到正在使用的 PI 安装目录。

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
- python scripts/pack.py：生成 store-only ZIP 格式的 piplug 和 SHA-256 文件，只打包 9 个明确列出的运行/说明文件。

本机验证结果与限制见 VALIDATION.md。交付时未修改、重启或向正在使用的 PI 安装目录写入内容。

## 公开仓库范围

- 保留插件源码、开发测试、宿主源码补丁与可读的历史验证资料。宿主补丁位于 `dist/`，必须应用到各自标明的宿主源码基线后重新构建；安装插件不会自动应用补丁。
- 保留已发布的 0.1.4 插件包及原校验值；运行代码未变时只补充文档和宿主补丁，不以同一版本号替换安装包。旧版插件二进制、历史 ZIP 交付包、测试截图、依赖目录和本机缓存不纳入版本控制；历史报告中的测试数字不表示本次重新验证了宿主。
- 交付记录中的本机绝对路径已泛化，`.gitignore` 排除凭据、私人配置和生成文件。请勿提交 API 密钥、环境变量文件或真实会话资料。
- 许可证沿用仓库已有的 [MIT License](LICENSE)。
