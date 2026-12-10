# pi 钠引擎 · PI-Desktop 宿主工具行优化

工具结果连续刷新时，工具行复用未变参数的标题摘要与输入展示块。每行缓存当前一组参数，参数引用变化时重新生成，卸载时释放。结果、错误、成功状态仍由当前消息生成。渲染器依赖宿主以替换快照的方式更新参数内容。

## 使用哪个文件

- **直接安装到 PI 的插件**提供按需性能采样、隐藏会话装饰动画暂停和消息时间戳格式缓存。在插件页选择「安装插件包」，打开公开仓库中的 [0.1.4 插件包](local.pi-sodium-engine-0.1.4.piplug)，按界面提示审核其 `renderer.extension` 权限。旧版插件和历史 ZIP 不纳入公开仓库。
- **工具行缓存**需要把补丁应用到 PI-Desktop 源码并重新构建。适用基线为 `3f280e396d42f2a287201e0ee377dc89f6f80530`（`0.25.0-beta.2`）。请使用独立工作树验证，其他提交需要重新核对补丁和测试结果。 [宿主补丁](pi-sodium-engine-host-3f280e396d42.patch)

## 集成和复测

从包含上述基线的 PI-Desktop 源码仓库创建独立工作树。在该工作树的根目录执行以下命令，将 `PATH_TO_PATCH` 替换成补丁的完整路径。使用与该基线兼容、已应用锁文件补丁的开发依赖。

```sh
git rev-parse HEAD
git apply --check "PATH_TO_PATCH"
git apply "PATH_TO_PATCH"
node --test apps/desktop/test/tool-presentation-cache.test.mjs apps/desktop/test/tool-presentation.test.mjs apps/desktop/test/render-content-limits.test.mjs apps/desktop/test/transcript-summary.test.mjs apps/desktop/test/session-transcript*.test.mjs
node scripts/typecheck-tool-cache.mjs
node scripts/benchmark-tool-presentation.mjs
```

生产渲染器构建完成后，在有图形会话和 Electron 测试运行时的环境中执行 `node scripts/e2e-tool-presentation-cache.mjs`。需要打包完整桌面应用时，使用仓库的 `pnpm dist` 发布入口和对应构建依赖。回退源码补丁可先执行 `git apply --check --reverse "PATH_TO_PATCH"`，确认可逆后执行 `git apply --reverse "PATH_TO_PATCH"` 并重新构建。

## 验证结果

| 检查 | 结果 |
|---|---|
| 正文计算微基准 | 298,113 个 UTF-16 代码单元的稳定参数，120 次小结果更新，5 轮总耗时中位数 **62.41 → 1.05 ms**。每轮单次耗时 P95 的中位数 **0.746 → 0.0065 ms**。 |
| 真实 Electron 工具行 | 33 项断言通过。首开后连续 15 次结果更新只计算过一次标题摘要和一次输入块。实测翻页、非零内部滚动、重开补齐、同 ID 参数替换、错误与成功结果、卸载重挂。 |
| 普通工具组动效 | 基线与候选的箭头旋转均为 150 ms，缓动均为 `cubic-bezier(0.22, 1, 0.36, 1)`。两版遵循相同的减少动效设置，快速反向后均回到展开终点。源码补丁未编辑样式或动效控制。 |
| 构建及回归 | 生产渲染器构建通过，81 项相关单测通过，三个生产变更文件的类型诊断为零，架构检查通过。 |

基准数据只覆盖合成参数的正文计算。真实组件测试使用候选的生产样式和合成消息，未测量整机 FPS、输入延迟或已安装 PI 的真实会话表现。完整宿主类型检查和现有转录集成套件仍受共享开发依赖阻塞。基线需要已打补丁的 Pi 1.8.0 依赖，本机宿主恢复阶段缺少 `dist/utils/hosted-search.js`。本次交付的是源码补丁，完整桌面安装包尚未验证。正在使用的 PI 安装和聊天数据未参与测试。

原始记录见 [微基准 JSON](benchmark.json) 和 [组件与动效 JSON](component-motion.json)。
