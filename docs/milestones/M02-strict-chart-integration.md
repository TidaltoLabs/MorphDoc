---
title: M02 · 图表严格契约接入
type: milestone
status: accepted
updated: 2026-12-06
related:
  - "[[ROADMAP]]"
  - "[[A1-rendering-packages]]"
---

# M02 · 图表严格契约接入

## 一、目标

先交付固定 ECharts `0.4.2` 的 MorphDoc `0.6.11`，再交付使用 ECharts `0.5.0` 严格统计契约的 MorphDoc `0.7.0`。两轮均通过正式包验收，旧版 Markdown 图表能在预览和 PDF 中完整显示。

## 二、范围边界

第一轮属于 M01 的宿主维护版本，交付新版图表依赖和 macOS 文件关联。第二轮收紧宿主的统计契约，Markdown 围栏格式和导出设置继续由现有协议处理。

## 三、前置调研与依赖

- `packages/preview-engine/src/morphdoc-content-blocks.ts` 使用分页 ECharts 适配器。图表公开渲染入口按规范化 option 派生统计。沿用 [[A1-rendering-packages]] C15，将 npm 版本与子模块发布提交对应。
- 已查明三个直接依赖和分页适配器的间接依赖均需同步。`0.6.11` 和 `0.7.0` 对应的接入轮次先核对图表 npm 包，再更新并发布对应分页适配器。大数据前端在这两轮改用同一图表公开 API。`0.7.1` 由 MorphDoc 工作区定向覆盖分页图表适配器的传递依赖。
- `apps/desktop/src/main.ts` 已接收 macOS `open-file` 事件。现有打包配置与本机旧版应用缺少文档类型声明，需要在安装版核对 Finder 和 Launch Services 的实际行为。 [Apple 文档类型参考](https://developer.apple.com/documentation/bundleresources/information-property-list/cfbundledocumenttypes/lsitemcontenttypes)

## 四、交付物

| 宿主版本 | 依赖 | 交付 |
| --- | --- | --- |
| `0.6.11` | ECharts `0.4.2` 和锁定该版本的分页适配器 | 锁文件与源码指针、macOS Markdown 文件关联、兼容基线验收与正式产物 |
| `0.7.0` | ECharts `0.5.0` 和分页核心及三个适配包 `0.2.2` | 完整统计接入契约、严格 API 消费测试、相对兼容基线的回归证据与正式产物 |
| `0.7.1` | ECharts `0.5.1` 及分页核心和适配包 `0.2.2` | 图表源码指针、定向依赖覆盖、`0.7.0` 对照验收及正式产物 |

## 五、数据模型

`0.7.0` 消费公开入口派生的完整 `ThemeStats`。两轮沿用现有 Markdown、导出配置和用户设置的数据结构。

## 六、测试套件

- 单元与集成覆盖图表入口、依赖解析和桌面文件打开事件。严格版覆盖完整统计和缺字段拒绝，复用图表渲染失败时的局部降级用例。
- 浏览器与桌面端以双轴组合图、漏斗和桑基验证预览、分页与 SVG／PNG PDF。安装版用 `.md` 和 `.markdown` 验证 Finder「打开方式」及应用冷启动和已运行时的文件打开。

## 七、验收门禁

- [x] 用户确认两轮版本对应关系、顺序和严格版范围。
- [x] 每轮独立冻结安装，核对正式 npm 完整性、锁文件和源码子模块指针。
- [x] 两轮通过本地 CI、覆盖率门禁、混排 PDF 检查和 macOS arm64 安装包验证。
- 发布执行门禁包括分支 CI、Linux E2E、完整发布演练、注释标签及产物校验，见 [0.7.0 发行说明](../releases/v0.7.0.md)。

## 八、风险与未决

上游 `0.5.0` 可在 `0.4.2` 发布后接续推进。第一轮消费方固定精确版本，第二轮使用 `0.6.11` 的兼容验收结果做对照。macOS 系统登记以真实安装包和普通文件打开流程实测。

## 九、验收记录

### 第一轮兼容基线

- 四个分页 `0.2.1` 包通过 npm 独立安装与公开入口检查。MorphDoc 的冻结锁文件对应正式包，ECharts 和分页源码指针分别为 `85a857f` 与 `bf7c908`。 [分页发布](https://github.com/TidaltoLabs/paging-engine/releases/tag/v0.2.1) · [MorphDoc 接入](https://github.com/TidaltoLabs/MorphDoc/pull/33)
- MorphDoc 通过本地 CI、逐包覆盖率门禁及 Linux 129 项端到端测试。双轴组合图、漏斗图和桑基图通过连续预览、分页及 Web／Electron 的 SVG 和 PNG PDF 验证。macOS arm64 试装验证了两种扩展名的打开方式、冷启动和已有实例复用。 [端到端测试](https://github.com/TidaltoLabs/MorphDoc/actions/runs/47530240875)
- 大数据前端通过 943 项单测、生产构建及 Chromium 渲染复验。Windows、macOS 双架构与 Web 镜像通过 MorphDoc 发布演练。注释标签 `v0.6.11` 指向 `b7eab64`，正式任务按该标签生成发布清单与 SHA-256 校验文件。 [大数据前端接入](https://gitea.rk-health.com/renkang/big-data-project/pulls/129) · [发布演练](https://github.com/TidaltoLabs/MorphDoc/actions/runs/47530242776) · [MorphDoc 发行](https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.6.11)

### 第二轮严格接入

图表 `0.5.0` 和四个分页 `0.2.2` 包已发布。源码分别固定在 `df3e597` 和 `622635d`。MorphDoc 经冻结安装核对三处直接依赖与分页适配器共用同一个正式图表实例，完整统计可消费，缺字段时抛出带路径的错误。 [图表标签](https://github.com/TidaltoLabs/markdown-echarts/tree/v0.5.0) · [分页发布](https://github.com/TidaltoLabs/paging-engine/releases/tag/v0.2.2)

Web 和实际安装的 arm64 桌面端使用同一份样例对照 `0.6.11`。双轴组合图、漏斗与桑基在 SVG 和 PNG 下均可完整显示。Web 两种分页预览截图逐像素一致，桌面连续与分页预览四种状态的图表尺寸一致，四份 PDF 各 4 页并逐页像素一致。实机试装复验 .md 与 .markdown 的打开方式。

大数据前端已合并正式 `0.5.0`，943 项单测及 Chromium 图例、组合图和 PNG 用例通过。 [大数据前端接入](https://gitea.rk-health.com/renkang/big-data-project/pulls/130)

### `0.7.1` 维护轮次

先从正式 npm 独立安装图表 `0.5.1`，核对压缩包与上游标签产物一致，并验收严格类型、围栏、CLI 和 Chromium 边距。MorphDoc 通过冻结安装、正式摘要和物理路径检查，核对三处直接依赖与分页适配器共用该图表实例。 [上游图表发布](https://github.com/TidaltoLabs/markdown-echarts/tree/v0.5.1)

以 `0.7.0` 正式版为基线，用同一份双轴组合图、漏斗和桑基混排文档完成 Web 和桌面对照。两张 Web 分页截图及四份 PDF 的 16 页逐像素一致，桌面四种预览状态的图表尺寸一致。本地 CI 五项、逐包覆盖率及 macOS arm64 试装通过。分支 CI、Linux E2E 和完整发布演练是注释标签的发布门禁。 [发行说明](../releases/v0.7.1.md)
