---
title: M05 · 安全 HTML 解析、混合嵌套与 GitHub README 保真渲染
type: milestone
status: completed
updated: 2026-12-24
version_range: 0.10.0
related:
  - "[[ROADMAP]]"
  - "[[A1-rendering-packages]]"
  - "[[D4-safe-html-rendering-architecture]]"
  - "[[03-html-rendering-and-sanitization]]"
---

# M05 · 安全 HTML 解析、混合嵌套与 GitHub README 保真渲染

## 一、目标

在 `0.10.0` 大里程碑中为 MorphDoc 及 `markdown-kit` 生态补齐细腻、安全、高保真的 HTML 混合解析与渲染能力：

1. **阶段 0 · 工程调研与架构定案**：落盘 [[03-html-rendering-and-sanitization]]、[[D4-safe-html-rendering-architecture]]、校准 [[A1-rendering-packages]]（`C30`–`C35`）并建立本里程碑及路线图映射。
2. **阶段 1 · `packages/markdown-html` 独立孵化核心实现（L0 零宿主耦合）**：在本地 `packages/markdown-html` 以 `@tidaltolabs/markdown-html` 独立包形态完成词法保护扫描器、8 类 Markdown ↔ HTML 双向混合嵌套解析、显式 HTML 渲染围栏、6 层语义覆盖合并与 `css-tree` Scoped `<style>` 编译、GitHub README 一级适配、HTML 图片提取回写及完整红队安全测试集。
3. **阶段 2 · Storybook 目视评审沙箱与真实样本收敛**：在 `packages/ui` 的 Storybook 中搭建独立视觉沙箱，使用本仓库 [README.md](../../README.md)、混合嵌套矩阵、显式 HTML 卡片围栏与样式冲突覆盖样例在明/暗双主题外壳及多套文档主题下目视打磨收敛。
4. **阶段 3 · 迁出至 `markdown-kit` 并贯通全端（待阶段 2 收敛后另行确认启动）**：整包迁出为 `TidaltoLabs/markdown-html`，按 `L0 -> L1 -> L2 -> morphdoc-server -> MorphDoc` 顺序联动适配 `markdown-block-styler`、`paging-engine`、`markdown-document`、`markdown-docx` 与 UI 设置开关，移除本地孵化目录恢复 `C16` 纯 npm 消费并完成 Web / Desktop / PDF / DOCX 全链路验收。

---

## 二、范围边界

### 纳入范围

- **普通代码围栏绝对绝缘（`C30`）**：```` ```html ````、```` ```xml ````、```` ```jsx ````、```` ```vue ````、```` ```markdown ```` 及行内反引号永不渲染为 HTML。
- **显式 HTML 渲染围栏（`C30`）**：支持 ```` ```html preview ````、```` ```html render ````、```` ```html-preview ```` 与 ```` ```{=html} ````，渲染为 `.md-html-block` 容器并支持 AST 级 Scoped `<style>`。
- **Markdown ↔ HTML 双向混合嵌套与容错（`C31`）**：完整实现 8 类嵌套处置矩阵（含容器内公共美化缩进剥离、`markdown="1|block|span"` 兼容、`<p>` 内块级/嵌套 `<a>`/重复标题提前规整与未闭合标签平衡封口）。
- **6 层语义级联与 CSS 安全合并（`C32`）**：`css-tree` 顺序保真校验、简写/长写相对顺序不乱序、重复属性 Last-Valid-Wins、`!important` 剥离与诊断、硬拦截 `url()` / `@import` / `@font-face` / `expression()` / `position: fixed/sticky`。
- **GitHub README 一级适配与资产安全统一（`C33`）**：`#gh-light-mode-only` / `#gh-dark-mode-only` 与 `<picture>` 深浅双图择一裁剪、`.md-html-badge-row` 徽章流保护、`align`/`valign`/`width`/`height`/`colspan`/`rowspan`/`border` 抗主题覆盖、双栏布局表、HTML `<img src>`/`<source srcset>` 抽取回写与 `<video>`/`<audio>` 静态降级。
- **多格式协同（阶段 3 集成，`C35`）**：大纲/滚动同步/封面标题纯文本剥离、分页引擎等待全部有效 HTML `<img>`、`<details>` 打印/PDF 默认展开、DOCX 按简单语义透传与复杂围栏截图分流，以及 Storybook 先行的导出策略 UI 开关。

### 明确不做

- **不将普通 ```` ```html ```` 默认无条件渲染为 HTML 样式**（`C30`）：避免破坏技术文档代码示例。
- **不使用 Shadow DOM 隔离围栏 HTML 块**（`C32`）：避免阻断 Paged.js 分页切分与内容守恒校验。
- **不放行任何脚本、交互表单或外部 CSS 网络请求**（[开发规约 §6.3](../../AGENTS.md#63-安全与隐私)）：严禁 `<script>`、`<iframe>`、`on*` 事件、`javascript:` 协议与 `url()`/`@import`。
- **不在孵化期（阶段 1–2）魔改 `apps/server` 或在宿主内复制第二套 `renderMarkdown`**（`C34`）：保持架构清洁，迁出 `markdown-kit` 后一次性全端贯通。

---

## 三、前置调研与依赖

### 内部四项前置调研结论

1. **现有可复用能力**：`markdown-block-styler` 的 `info-parser` 参数解析规则、MorphDoc `packages/ui` 的 Storybook 目视评审体系与双主题隔离外壳（`.md-ui-root` vs `#write`）、`markdown-document` 既有 `imageSourceMap` 与 SSRF/路径穿越/SVG 清洗管线，以及 `paging-engine` 既有 `InlineStyleVisibilityHandler` 内联样式守卫。
2. **须新增或适配的模块**：
   - 阶段 1 新增独立 L0 孵化包 `packages/markdown-html`（`C34`），包含 `.`、`./css`、`./assets`、`./styles.css` 四子路径；
   - 阶段 2 在 `packages/ui` 新增仅用于 Storybook 目视验收的 HTML 混合渲染沙箱故事；
   - 阶段 3 迁出后协同更新 `markdown-kit`（`markdown-block-styler`、`paging-engine`、`markdown-document`、`markdown-docx`）、`morphdoc-server` 与 MorphDoc（UI/Web/Desktop），并移除 `packages/markdown-html`。
3. **数据与配置迁移**：新增 `HtmlRenderPolicy` 策略配置项默认保持安全兼容（普通 ```` ```html ```` 代码高亮、原生 HTML 经严格白名单过滤），不破坏既有 `ExportConfig` 反序列化；支持切回严格纯文本模式。
4. **既有测试与门禁耦合点**：孵化期新增 `packages/markdown-html` 后须接入根 `package.json` 测试/类型检查与覆盖率棘轮；迁出时须同步更新根工作区与覆盖率键配置，并保证既有全部 E2E 与视觉基线零回退。

### 外部能力核查判定

详尽规范来源与四档标注见 [[03-html-rendering-and-sanitization]]（涵盖 CommonMark §4.6、GFM、HTML Living Standard、MDN CSS Cascade、Pandoc/Python-Markdown/Unified/MDX/Marp/MPE 横向对比及 `U1`–`U4` 待确认验证项）。

---

## 四、交付物

| 交付阶段 | 目标范围 | 核心交付物 |
| --- | --- | --- |
| 阶段 0 · 调研与治理定案 | `0.10.0` 前置 | [[03-html-rendering-and-sanitization]]、[[D4-safe-html-rendering-architecture]]、[[A1-rendering-packages]] `draft-v9`（`C30`–`C35`）、本文档及索引/`ROADMAP.md`/`PROGRESS.md` 更新 |
| 阶段 1 · `packages/markdown-html` 独立孵化 | L0 核心引擎 | 独立包骨架（4 子路径 + `README`/`LICENSE`/`NOTICE`）、词法保护扫描器、8 类混合嵌套预处理器与插件、`css-tree` CSS 校验与 Scoped 编译器、GitHub 资产适配与图片提取、样式表及黄金/红队单测集 |
| 阶段 2 · Storybook 沙箱与收敛 | 目视评审基准 | `packages/ui` 内 `MarkdownHtmlSandbox` 故事（实测渲染本仓库 [README.md](../../README.md)、嵌套矩阵、显式卡片围栏与冲突覆盖样例），明暗双主题与多文档主题视觉收敛 |
| 阶段 3 · 迁出 `markdown-kit` 与全端贯通 | `0.10.0` 正式验收 | 迁出 `TidaltoLabs/markdown-html`、L1/L2 跨仓适配与锁步发版、`morphdoc-server` 升级、MorphDoc 移除孵化目录并恢复纯 npm 消费、导出设置 UI、Web/Desktop/PDF/DOCX 全链路 E2E 与发版 |

---

## 五、数据模型

`@tidaltolabs/markdown-html` 核心公开契约（阶段 1 细化定稿）：

- **`HtmlRenderPolicy`**：
  - `rawHtml`: `"off" | "safe"`（控制正文原生 HTML 开关与白名单过滤）；
  - `fencedHtml`: `"code" | "explicit" | "render-all"`（默认 `"explicit"`：仅显式渲染围栏生效，普通 ```` ```html ```` 始终按代码高亮）；
  - `colorScheme`: `"light" | "dark"`（控制 `#gh-*-mode-only` 与 `<picture>` 择一裁剪，纸张/PDF 默认 `"light"`）；
  - `detailsMode`: `"native" | "expand-all"`（连续预览 `"native"`，分页/PDF 默认 `"expand-all"`）；
  - `allowScopedStyle`: `boolean`（是否允许显式渲染围栏内 `<style>` 经 AST 前缀作用域化后保留）；
  - `allowMarkdownInHtml`: `boolean`（是否启用安全容器无空行/公共缩进剥离与 `markdown="1"` 混合解析）。
- **`HtmlDiagnostic`**：`code`、`severity`（`"info" | "warning" | "error"`）、`message`、`scopeId?`、`property?`（用于记录 `!important` 剥离、危险 CSS 属性拦截、未闭合标签自动修复、非法嵌套降级等可观测信息）。
- **四个标准子路径**：`.`（主入口与 `markdownItHtml`）、`./css`（`css-tree` 校验与 Scoped 编译）、`./assets`（深浅图裁剪与 HTML 图片抽取/回写）、`./styles.css`（归一化与基底样式）。

---

## 六、测试套件

| 测试层 | 覆盖目标与关键断言 |
| --- | --- |
| 单元测试（阶段 1） | 覆盖 8 类嵌套场景矩阵（含普通 ```` ```html ```` 绝缘、带/无空行、4 空格公共缩进剥离、`<pre>`/`<code>` 豁免、表格混排、非法嵌套规整、未闭合平衡封口）；6 层级联与 6 类语义冲突合并（简写/长写顺序保真、Last-Valid-Wins、剔除回退前值、`!important` 剥离、`class` 有序并集、`id` 全篇去重）；GitHub 模式（`#gh-*-mode-only`/`<picture>` 择一、徽章行、布局表、`<video>` 降级）及本仓库 [README.md](../../README.md) 黄金快照 |
| 红队安全测试（阶段 1） | 全面覆盖 `<script>`、`<iframe>`、`<object>`、`<embed>`、`<form>`、`on*` 事件、HTML 实体与大小写混淆、`javascript:`/`vbscript:` 协议、CSS `url()`/`image-set()`/`@import`/`@font-face`/`expression()`/`position: fixed/sticky`、恶意 `<svg>`（`<foreignObject>`/SMIL/外部 `href`）与超深嵌套拒绝服务边界 |
| Storybook 目视验收（阶段 2） | 在宣纸浅色 / 端砚深色外壳及多套内置文档主题下，目视核验本仓库 README 顶部居中双图切换、徽章行横排、双栏对比表、显式 HTML 卡片围栏（含 Scoped `<style>`）、`<details>` 展开与冲突覆盖样本，零样式外泄到 `.md-ui-root` |
| 跨端集成与 E2E（阶段 3） | `markdown-kit` 跨仓 `pnpm pack` 联调与 Paged.js 分页守恒验证（含长表跨页、HTML 图片等待解码、大纲无标签源码）；MorphDoc Web / Desktop 连续预览、精确分页、PDF、DOCX 实机验收及全仓 `ci:local` / 覆盖率棘轮门禁 |

---

## 七、验收门禁

### 阶段 0 · 调研与治理定案

- [x] [[03-html-rendering-and-sanitization]] 完成四档来源标注、CommonMark/HTML5 规范核查、8 类嵌套矩阵与 6 类语义覆盖合并规则。
- [x] [[D4-safe-html-rendering-architecture]] 落盘并确立 `packages/markdown-html` 本地孵化后迁出路线。
- [x] [[A1-rendering-packages]] 完成 `draft-v9` 校准（新增 `C30`–`C35`），本文档与 `ROADMAP.md`、`docs/*/README.md`、`docs/PROGRESS.md` 通过 `pnpm run docs:check` 与 `node scripts/version.mjs check`。

### 阶段 1 · `packages/markdown-html` 独立孵化

- [x] `packages/markdown-html` 具备完整 L0 零宿主耦合结构与 4 个标准子路径导出，`tsc` 与 Vitest 通过且覆盖率达标。
- [x] 8 类嵌套矩阵、6 类语义合并、红队 XSS/SSRF/CSS 注入及本仓库 README 黄金测试全部通过，并确认 `U1`、`U3` 验证结果。

### 阶段 2 · Storybook 目视评审沙箱

- [x] Storybook `MarkdownHtmlSandbox` 完成明暗双主题与多套文档主题目视审查并获用户确认定稿（已通过真实 Chrome 几何不变量与截图核验及 3 项样式反哺收敛，待用户最终确认进入阶段 3）。

### 阶段 3 · 迁出 `markdown-kit` 与全端贯通

- [x] 整包迁出至 `TidaltoLabs/markdown-kit`（全 15 仓 / 16 公开包锁步 `v0.9.0`），完成 L1/L2 联动适配与 `morphdoc-server` `v0.9.0` 同步发版，确认 `U2`、`U4` 验证结果（含方案 C `htmlMode` 5 道真实 Pandoc 3.9.0.2 门禁）。
- [x] MorphDoc 移除本地孵化目录 `packages/markdown-html`、`local-html-bridge.ts` 与重复融合渲染器，恢复 `C16` 纯 npm `0.9.0` 消费，补齐 Web/Server/Desktop/E2E 测试门禁并完成 [PR #57](https://github.com/TidaltoLabs/MorphDoc/pull/57) 全 15/15 项跨三平台验收与 `v0.10.0` 正式发版。

---

## 八、风险与未决

1. **`css-tree` 打包体积与浏览器兼容（`U1`）**：须在阶段 1 核验 ESM tree-shaking 产物，避免拖慢 Storybook 与前端首屏。
2. **Paged.js 复杂 HTML 布局表跨页守恒（`U2`）**：高定制 README 中的双栏截图表与 `rowspan`/`colspan` 在跨页时易触发表格高度重算边界，需结合 `InlineStyleVisibilityHandler` 与既有不变量运行器实测验证。
3. **无空行嵌套规范化误伤边界**：启发式补空行或剥离缩进若规则过宽，可能误改正常代码或自定义块；必须以显式容器白名单与词法保护扫描器严格收口。
4. **DOCX 混排保真度差异（`U4`）**：Word 对 CSS Flex/Grid 与复杂阴影支持有限，必须通过“简单语义透传 + 复杂围栏截图”分流策略保障最终文档观感。

---

## 九、验收记录

- `2026-12-23 · 阶段 0`：完成公开调研报告 [[03-html-rendering-and-sanitization]]、架构决策 [[D4-safe-html-rendering-architecture]]、架构校准 [[A1-rendering-packages]] `draft-v9`（`C30`–`C35`）与本里程碑建制，待用户确认启动阶段 1（`packages/markdown-html` 独立孵化）。
- `2026-12-23 · 阶段 1`：在 `packages/markdown-html` 完成 `@tidaltolabs/markdown-html` 独立 L0 核心引擎孵化（`.`、`./css`、`./assets`、`./styles.css` 四子路径、`dist/` 总体积 `416K`，确认 `U1` 轻量 ESM 产物合规）；实现 CommonMark 围栏保护扫描器与显式渲染围栏、8 类混合嵌套预处理器与 `parse5` 平衡规整、`css-tree` 顺序保真合并与 AST 级 Scoped `<style>` 编译（含防伪造幂等校验）、GitHub README 7 大适配与图片抽取回写；6 组共 35 项测试（含真实仓库 `README.md` 黄金校验、红队 XSS/CSS 混淆/SVG 攻击与大规模性能基准 `U3` 耗时 `~10ms`）全绿，覆盖率达 lines `86.44%` / statements `86.47%` / functions `90.35%` / branches `74.60%`。待用户确认后进入阶段 2（Storybook 目视评审沙箱）。
- `2026-12-23 · 阶段 2`：在 `packages/ui/stories/` 落地隔离式 Storybook 目视评审沙箱（`07-M05-Html-Sandbox.stories.tsx` 与 `m05-html-samples.ts`，所有新增依赖仅置于 `devDependencies` 并保持 Storybook 产物零 `zod`），涵盖真实仓库 `README.md`、8 类混合嵌套、Scoped 卡片围栏、6 层冲突合并与红队安全 5 组预设及诊断/纯文本大纲/有效图片资源观察栏；使用真实 Chrome 对 4 套文档主题与宣纸/端砚双外壳完成几何断言与截图目视核验，反哺修复 3 项样式细节（补充 `[data-align]` 低优先级兜底使 `style > align > data-align` 视觉兑现、`[align="center"]` 归零 `text-indent: 0` 消除中文公文缩进偏右、`a:not([href])` 收敛裸链接外观），补充回归单测（`markdown-html` `36/36` 通过）并二次复验通过。待用户确认收敛定稿后启动阶段 3（迁出 `markdown-kit`）。
- `2026-12-23 · 阶段 3`：完成 `TidaltoLabs/markdown-kit` 全 15 仓 / 16 公开包 `v0.9.0` 严格锁步发版（`658a0a9`）及 `TidaltoLabs/morphdoc-server` `v0.9.0`（`83f5c92`，`Release #51354102709`，npm + 双架构 `0.9.0` / `0.9.0-full` GHCR，含 `full` 容器 HTML DOCX 冒烟）；MorphDoc 清理 `packages/markdown-html/`、`local-html-bridge.ts` 与重复融合渲染器，全工作区切换纯 npm `0.9.0` 消费，补齐 `html-and-docx-mode.test.ts`、`html-rendering.test.ts`、`engine-client.test.ts`、`docx-contract.test.ts` 与 `e2e/tests/html-rendering.spec.ts` 全链路门禁。
- `2026-12-24 · 验收封箱与正式发版`：修复桌面端 `css-tree` 动态 JSON 打包路径及两处 E2E 选择器回归后，[PR #57](https://github.com/TidaltoLabs/MorphDoc/pull/57) 全部 15/15 项跨三平台检查（含三平台 `Web E2E`、Linux 7 张视觉基线与三平台 `Electron Smoke`）全绿并合入 `main`，完成 `v0.10.0` 版本标定、发行说明定稿与正式标签发布。
