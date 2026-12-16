---
title: 02 · M04 工作台同步滚动、大纲、可视化工作室与贴图前置调研
type: research-report
status: accepted
updated: 2026-12-16
related:
  - "[[ROADMAP]]"
  - "[[A2-isomorphic-ui-shell]]"
  - "[[M04-workbench-studios-and-editing]]"
---

# 02 · M04 工作台同步滚动、大纲、可视化工作室与贴图前置调研

## 零、结论

1. **单向滚动同步方案确定**：`@tidaltolabs/markdown-document` 渲染输出已稳定为各级标题注入锚点 `id`，但尚未在普通段落节点注入 `data-source-line` / `source-line` 行号属性；因此 M04 采用「仅左驱动右」的**标题锚点分段线性插值**（无标题文档降级为比例滚动），严禁预览区反向拉扯源码编辑器。
2. **四类可视化工作室均有现成上游 Schema 与浏览器运行时支撑**：Front Matter 可直接消费 `@tidaltolabs/markdown-document` 的 `documentProfileSchema`（覆盖默认文档及 4 类公文/简报/项目/投标扩展 Profile）与 `MarkdownDocumentMetadata`；Mermaid 可直接复用 `createMermaidLoader`（含 `sanitizeMermaidSource` 与 Dagre/ELK 布局解析）；ECharts 可直接复用 `@tidaltolabs/markdown-echarts` 的浏览器渲染与语义校验器；KaTeX 公式可基于统一公式语法与片段模板预览。
3. **CodeMirror 6 围栏快捷入口与贴图具备直接扩展基础**：工作区当前已锁定 `@codemirror/view`、`@codemirror/state`、`@codemirror/commands`、`@codemirror/lang-markdown`，且 `App.tsx`、Web PDF/DOCX 导出管线已原生接收 `resources?: MarkdownImageResource[]`，仅需补齐贴图临时资源管理与 Desktop 本地受控落盘 IPC。
4. **待编码前逐项验证项**：`@codemirror/search` 在 `apps/web` 的直接/传递导入方式，以及双向跳转中非标题段落的精确行号定位策略（是文本片段回退匹配还是向上游补充可选 `data-source-line`）。

---

## 一、来源索引

| 编号 | 来源 | 位置 / 类型 |
| --- | --- | --- |
| S1 | `@tidaltolabs/markdown-document` 类型与渲染构建产物 | `node_modules/@tidaltolabs/markdown-document/dist/renderer/render-markdown.js`、`dist/config/{document,document-profile}.d.ts`、`dist/browser/mermaid-adapter.d.ts`（依赖事实源） |
| S2 | `@tidaltolabs/markdown-echarts` 类型与浏览器渲染产物 | `apps/web/node_modules/@tidaltolabs/markdown-echarts/dist/{index,browser,browser/render-chart}.d.ts`（依赖事实源） |
| S3 | CodeMirror 6 已安装依赖解析目录 | `apps/web/node_modules/@codemirror/{commands,lang-markdown,state,view}/package.json`（依赖事实源） |
| S4 | 宿主资源管线（`apps/web/src/App.tsx`、`pdf-export.ts`、`docx-export.ts`、`use-markdown-render.ts`） | 仓库源码（内部事实源） |
| S5 | 壳层与工具栏现状（`packages/ui/src/shell/{WorkspaceShell,MarkdownToolbar,LiquidRail}.tsx`） | 仓库源码（内部事实源） |
| S6 | `@tidaltolabs/morphdoc-server@0.6.0` 类型与文档及 `@tidaltolabs/*@0.6.0` 契约 | npm 发布产物（`package/dist/formats/{asset-service,asset-types,output-format}.d.ts`、`package/README.md`） |

---

## 二、能力与事实核查（含四档标注）

### 1. Markdown 渲染输出与滚动锚点能力

- `[官方]`（来源 S1：`dist/renderer/render-markdown.js`）`renderMarkdown` 启用了 `@mdit/plugin-anchor`，渲染输出的 `<h1>`–`<h6>` 元素稳定带有锚点 `id` 属性，并随渲染载荷提供结构化标题目录信息。
- `[未找到]`（来源 S1：`dist/renderer/render-markdown.js` 与 `dist/renderer/render-markdown.d.ts`）未发现任何开关或默认逻辑会为正文 `<p>`、`<li>`、`<blockquote>` 或代码块节点输出 `data-source-line` / `source-line` 属性。
- `[推断]` 基于上述事实，若在缺乏行号属性时强行实现双向精确滚动或字符级双向映射，必然在跨表格、跨图表与分页场景产生抖动与漂移；采用「左侧编辑器滚动事件 → 按可视区上下相邻标题源码行号计算在预览 DOM 对应标题 `id` 之间的分段线性偏移」最稳健，且无标题时自动退化为 `scrollTop / (scrollHeight - clientHeight)` 比例插值。

### 2. Front Matter 元数据与 `DocumentProfile` 模型

- `[官方]`（来源 S1：`dist/config/document-profile.d.ts`）`documentProfileSchema` 明确导出 4 类扩展文档形态及其专有字段：
  - `official`（公文）：`issuer`、`number`、`secrecy`、`urgency`、`signatory`、`date`、`copyTo`（`string[]`）、`printingOffice`
  - `briefing`（简报）：`masthead`、`issue`、`publisher`、`signatory`、`date`、`contact`
  - `project-report`（项目报告）：`projectName`、`documentType`、`owner`、`preparedBy`、`version`、`date`
  - `tender`（投标文件）：`copyMark`、`projectName`、`projectNumber`、`volume`、`bidder`、`representative`、`date`
- `[官方]`（来源 S1：`dist/config/document.d.ts`）`MarkdownDocumentMetadata` 定义基础字段 `title`、`subtitle`、`author`、`department`、`date`、`version`、`subject`、`keywords`（`string[]`）、`language` 及可选 `document?: DocumentProfile`。
- `[推断]` Front Matter 工作室可采用「表单视图 ↔ YAML 源码视图」双页签同步架构：基础文档仅展示 `standard` 公共字段，切换 4 类 `DocumentProfile` 后动态展开对应中文标签表单项，既保持 YAML 零丢失往返，也降低非技术用户手写公文头 YAML 的出错率。

### 3. Mermaid、ECharts 与 KaTeX 浏览器运行时适配

- `[官方]`（来源 S1：`dist/browser/mermaid-adapter.d.ts`）浏览器子路径已提供 `createMermaidLoader`、`sanitizeMermaidSource` 与 `resolveMermaidLayout`，支持严格安全过滤与 Dagre / ELK 布局解析。
- `[官方]`（来源 S2：`dist/index.d.ts`、`dist/browser.d.ts`、`dist/browser/render-chart.d.ts`）`@tidaltolabs/markdown-echarts` 已导出 `renderEChartsBlock`、`disposeEChartsBlock`、YAML 解析模块及语义校验器，可在弹窗内部独立预览容器直接渲染图表并捕获语法/语义诊断信息。
- `[推断]` 为遵守 [[A2-isomorphic-ui-shell]] 对 `@tidaltolabs/morphdoc-ui` 仅依赖 `react`/`react-dom` 的边界约束，M04 新增的 `VisualBlockStudioDialog` 只定义统一的 `renderPreview` 渲染插槽与 `diagnostics` 诊断条，具体 Mermaid / ECharts / KaTeX / 封面渲染器由 Storybook mock 与 `apps/web` 适配器在外部注入。

### 4. CodeMirror 6 扩展、搜索面板与剪贴板贴图

- `[官方]`（来源 S3）`apps/web` 已安装 `@codemirror/view`、`@codemirror/state`、`@codemirror/commands`、`@codemirror/lang-markdown`，支持通过 `ViewPlugin` + `Decoration.widget` 在 Front Matter 头部及 `mermaid` / `echarts` / `$$` 围栏块首行挂载轻量化快捷入口控件，并通过 `EditorView.domEventHandlers({ paste })` 拦截剪贴板图片文件。
- `[官方]`（来源 S4：`App.tsx`、`pdf-export.ts`、`docx-export.ts`、`use-markdown-render.ts`）前端预览渲染、PDF 导出及 DOCX 导出链路均已接收 `resources?: MarkdownImageResource[]`。
- `[待确认]` `@codemirror/search` 当前是否为 `apps/web` 的直接依赖、默认快捷键 `Mod+F` / `Mod+H` 面板主题化是否需显式补充依赖及声明文件；**验证方式**：进入阶段 2 前核查 `apps/web/package.json` 与 `pnpm-lock.yaml`。

### 5. 预览区双击定位源码行策略

- `[官方]`（来源 S1 与 S5）当前预览区运行于同源隔离 `preview-frame.html` 中（遵守 [[A2-isomorphic-ui-shell]] C18）。
- `[待确认]` 双击预览区段落跳转到源码行的精确度：标题与带 `id` 元素可直接精准回查源码行；普通段落目前需通过高亮上下文文本片段检索回查源码行，抑或评估在未来上游版本引入可选 `data-source-line`；**验证方式**：在阶段 2 实现中先以「标题精确匹配 + 段落首尾文本归一化搜索回退」验证中文/表格/公式混合文档命中率。

### 6. `markdown-kit` / `morphdoc-server` `0.6.0` 围栏转图与零浏览器校验能力

- `[官方]`（来源 S6）`@tidaltolabs/morphdoc-server@0.6.0` 与全套 `markdown-kit` 核心包（`@tidaltolabs/markdown-document`、`@tidaltolabs/markdown-docx`、`@tidaltolabs/markdown-echarts`、`@tidaltolabs/markdown-mermaid`、`@tidaltolabs/markdown-font-pack`、`@tidaltolabs/paging-engine`、`@tidaltolabs/paging-pdf` 及 15 套主题）已统一发布 `0.6.0` 版本。
- `[官方]`（来源 S6）`morphdoc-server@0.6.0` 通过 `AssetService` 新增同步高清图表直出与零浏览器静态校验路由：
  - `POST /api/v1/render/mermaid` 与 `POST /api/v1/render/echarts`：支持 `png` / `webp` / `jpeg` / `svg` 四种格式、透明底 / 自定义背景、缩放倍率 `scale`、留白 `padding`、质量 `quality` 及 5 档预设（`im-card`、`hd`、`slide-16x9`、`print-300dpi`、`uhd-4k`）；
  - `POST /api/v1/validate/mermaid` 与 `POST /api/v1/validate/echarts`：零浏览器静态校验并返回诊断与推荐渲染几何；
  - `AssetService.getCapabilities()` 提供 `formats`、`presets`、`limits` 及 `mermaidThemes` / `echartsThemes` 元数据。
- `[推断]` 结合 Web 与 Desktop 双端架构，预览区图类（Mermaid / ECharts / 普通图片）右键菜单适合采用双路径分流：**快速复制 PNG** 优先走预览 SVG 本地高分栅格化（兼顾浏览器剪贴板 User Gesture 时效，纯内网非 HTTPS 环境下不可写剪贴板时自动降级下载并提示，Desktop 端用 Electron `clipboard.writeImage`）；**另存为高清图片（含预设与 300DPI/4K）** 在 Web 端经 `apps/server` 薄壳透传 `morphdoc-server@0.6.0` `/api/v1/render/*`，Desktop 端保持离线闭环（本地离屏高分渲染 + 系统保存对话框）；精确预览模式（PDF.js Canvas）因无独立图表 DOM 节点，需在界面清晰界定仅快速分页/连续预览及工作室预览区支持图类右键。
- `[待确认]` `apps/server` 升级消费 `@tidaltolabs/morphdoc-server@0.6.0` 并在 `apps/web` / `packages/application` 对齐 `@tidaltolabs/*@0.6.0` 时的全量导出类型变更与依赖适配；**验证方式**：在阶段 1.5 执行依赖统一升级并通过 `pnpm run ci:local` 与 `verify:docx-http`。

---

## 三、选型对比与结论影响

| 决策点 | 备选方案 A | 备选方案 B | M04 结论 |
| --- | --- | --- | --- |
| 滚动绑定方向 | 双向相互绑定 | 左侧源码单向驱动右侧预览（默认关闭） | **选 B**：避免分页重排、高图片块或鼠标滚动预览时编辑器反跳，开关仅在编辑区展开时出现并默认关闭 |
| 可视化编辑交互形态 | 侧边推挤抽屉 | 居中悬浮双栏玻璃弹窗（模板+源码 ∥ 实时预览） | **选 B**：不挤压已居中的 A4 纸张舞台，与 `PrintDialog` 共用视觉体系且可容纳双栏对照与诊断提示 |
| 壳层包依赖控制 | 在 `packages/ui` 内直接依赖 `mermaid`/`echarts`/`katex` | `packages/ui` 保持零重库依赖，通过渲染插槽由宿主/Storybook 注入 | **选 B**：继续满足 [[A2-isomorphic-ui-shell]] 的轻量跨端外壳边界与 Storybook 构建速度 |

---

## 四、待确认与后续验证

1. **阶段 2 开工验证**：检查 `apps/web/package.json` 是否已显式声明 `@codemirror/search`，若为间接依赖须按包规范显式引入后方能定制其徽墨黛青深浅样式。
2. **阶段 2 粘贴图片安全验证**：Desktop 端新增 `DESKTOP_SAVE_PASTED_IMAGE` IPC 时，必须对当前打开的 Markdown 文档路径进行合法性校验，仅允许在当前文档同级受控 `assets/` 目录写入受限图片格式（PNG/JPEG/WebP/GIF），严禁向任意目录或无当前文件路径的未保存文档盲目落盘。
3. **阶段 2/3 E2E 与 Storybook 回归验证**：`MarkdownToolbar` 既有 `aria-label` 与 `command-*` 类名保持不变，新增编辑按钮与四类工作室入口必须补全单元测试与 Storybook 明暗/降级态目视校验。
