---
title: D4 · 独立安全 HTML 解析包孵化与跨仓下沉策略
type: decision
status: accepted
updated: 2026-12-23
---

# D4 · 独立安全 HTML 解析包孵化与跨仓下沉策略

## 背景

MorphDoc 当前在渲染带内联样式 HTML、显式 HTML 片段围栏及 GitHub 开源仓库 README 高定制化头部的 Markdown 文档时，因 `markdown-document` 固定 `html: false` 且白名单极窄，导致全部 HTML 均被转义为纯文本（详见 [[03-html-rendering-and-sanitization]]）。同时，该能力涉及词法围栏保护、Markdown ↔ HTML 双向混合嵌套、6 层样式语义合并、AST 级 Scoped CSS 编译、GitHub 资产适配与红队 XSS/SSRF 防护，属于高细腻度基础解析能力，未来不仅服务 MorphDoc，也应被 `markdown-kit` 生态（如流式 AI 前端与 `morphdoc-server`）共同复用。

若在方案尚未通过真实样本与视觉评审收敛前就立即新建独立仓库并跨 14+ 子仓锁步发版，早期每调整一次嵌套规则或样式优先级都要反复 `pnpm pack` 与同步发版，反馈周期过长。

## 选项

1. **直接在 `markdown-document` 内部耦合开启 `html: true`**：改动入口少，但与 L0 复用目标违背，流式 AI 前端等轻量宿主无法单独消费安全 HTML 解析能力，且混合解析与 CSS 编译逻辑会持续膨胀 `markdown-document`。
2. **立即在 `TidaltoLabs/markdown-kit` 新建 `markdown-html` 子仓并跨仓锁步联调**：一步到位符合最终拓扑，但早期高频调整边界规则、语义覆盖与视觉细节时，跨仓发版与依赖同步摩擦极高。
3. **先在 MorphDoc 内以 `packages/markdown-html` 独立 L0 包孵化并借 Storybook 沙箱收敛，定稿后再整包迁出至 `TidaltoLabs/markdown-kit`**：孵化期享受工作区内热更新与本仓库真实样本（含 `README.md`）快速验证，从第一天起严守 L0 零宿主耦合与标准制品规范，成熟后整目录平滑迁出并恢复 MorphDoc 纯 npm 锁文件消费。

## 决定

采用第三项。在 MorphDoc 仓库内以 `packages/markdown-html`（包名 `@tidaltolabs/markdown-html`）作为阶段性独立 L0 孵化包推进开发与 Storybook 目视收敛，待阶段 2 验收定稿后整包迁出至 `TidaltoLabs/markdown-kit` 并按 `L0 -> L1 -> L2 -> morphdoc-server -> MorphDoc` 顺序完成集成与发版，迁出后立即移除本地孵化目录以重新严格遵守 [[D2-markdown-kit-workspace]] 与 [[A1-rendering-packages]] `C16`。

同时确立以下四条不可妥协的技术设计原则（细化约束见 [[A1-rendering-packages]] `C30`–`C35` 与 [[M05-safe-html-rendering]]）：

1. **普通 ```` ```html ```` 围栏始终按源代码高亮**：仅显式渲染围栏（```` ```html preview ````、```` ```html render ````、```` ```html-preview ````、```` ```{=html} ````）渲染为独立富样式 HTML 块，杜绝技术文档示例代码误执行或误渲染。
2. **安全混合嵌套与标签平衡封口**：按 8 类嵌套处置矩阵处理 Markdown ↔ HTML 双向嵌套，并在 AST 规整与 HTML5 解析层提前消除 `<p>` 内块级元素、嵌套 `<a>` 与未闭合标签泄漏。
3. **AST 级 Scoped CSS 取代 Shadow DOM**：为保证 Paged.js 分页切分与内容守恒，禁用 Shadow DOM，改用 `css-tree` AST 白名单校验、顺序保真合并、`!important` 剥离与选择器作用域前缀重写。
4. **DOCX 按复杂度分流**：简单语义 HTML 走 Pandoc 原生转换保持可编辑性，带复杂布局或 Scoped `<style>` 的显式围栏 HTML 块复用浏览器高清截图嵌入。

## 理由

1. **反馈闭环最短**：在 MorphDoc 工作区内通过 `workspace:*` 与 Storybook 目视沙箱直接迭代真实 README 与混合嵌套样本，免除早期跨仓打包摩擦。
2. **零返工平滑迁移**：孵化期严守零宿主耦合、标准 4 子路径导出（`.`、`./css`、`./assets`、`./styles.css`）、独立 `tsconfig.json`/`vitest.config.ts` 与高覆盖率门槛，迁出 `markdown-kit` 时可直接整体建仓。
3. **历史成功路径复用**：此前 `markdown-echarts`、`markdown-document`、`markdown-docx` 均采用“产品仓按独立包孵化收敛 → 迁出公共生态 → 宿主纯 npm 消费”的演进策略，风险可控。
4. **安全与排版一致性兼顾**：词法保护、`css-tree` 校验、图片全量并入 `imageSourceMap` 与禁用 Shadow DOM 同时守住了 `AGENTS.md §6.1` 与 `§6.3` 两条核心红线。

## 放弃的代价

1. **孵化期内存在临时工作区包**：在正式迁出至 `markdown-kit` 之前，MorphDoc 的 `packages/` 下会暂时多出一个最终要迁出的 `packages/markdown-html` 目录，且 CI 需同步运行其单测与类型检查。
2. **阶段 1–2 不直接改写线上 Web/Desktop 渲染链路**：因 Web 代理至外部 `morphdoc-server`、Desktop 经 `packages/application` 消费 npm 版 `markdown-document`，孵化期视觉验收主要依托 Storybook 沙箱；待阶段 3 迁出并完成 `markdown-kit` 锁步发版后一次性贯通 Web / Desktop / PDF / DOCX。
3. **新增轻量解析依赖**：`@tidaltolabs/markdown-html` 引入 `css-tree`（及 HTML5 树平衡能力），需严格管控包体积与浏览器 ESM 兼容性。

## 何时可能推翻

若出现以下任一可观测变化，则需重新评估或取代本决策：

1. 在阶段 1–2 之前，其他下游项目（如企业 AI 对话前端）产生即刻接入安全 HTML 围栏的强阻塞需求，无法等待 MorphDoc 孵化收敛后再迁出；
2. 实测证明 Paged.js 与 Scoped CSS 在复杂 HTML 卡片跨页切分上存在不可解的结构性缺陷，迫使将显式 HTML 围栏改为服务端/浏览器预先栅格化方案。
