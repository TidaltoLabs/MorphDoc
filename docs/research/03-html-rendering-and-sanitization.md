---
title: 03 · Markdown 与 HTML 混合解析、语义合并及安全渲染前置调研
type: research-report
status: accepted
updated: 2026-12-23
---

# 03 · Markdown 与 HTML 混合解析、语义合并及安全渲染前置调研

> 来源标注遵循项目规范：`[官方]`（附公开规范或源码链接）、`[推断]`（基于实测源码或规范逻辑推导）、`[待确认]`（附验证方式）、`[未找到]`。

---

## 一、调研背景与现状根因

当前 MorphDoc（消费 `@tidaltolabs/markdown-document`、`@tidaltolabs/paging-engine` 与 `@tidaltolabs/markdown-docx`）在打开包含原生内嵌 HTML 样式、GitHub 开源仓库 README 头部或显式 HTML 片段围栏的 Markdown 文档时，全部按纯文本或代码展示，无法还原对应视觉样式。核查上游渲染链路后定位到以下四处显式阻断点：

1. **Markdown 解析层禁用原生 HTML** `[官方]`：在 `@tidaltolabs/markdown-document` 的 `src/renderer/render-markdown.ts` 中，`MarkdownIt` 实例固定配置为 `html: false`。除表格单元格内 `<br>` 特例外，正文中所有原生 HTML 标签均被转义为文本；```` ```html ```` 围栏则交由 `highlight.js` 输出代码高亮。
2. **HTML 清洗白名单仅放行极少量样式** `[官方]`：`sanitizeRenderedHtml` 仅对 `span`、`svg`、`td`、`th` 放行 KaTeX 与表格对齐所需的少量 CSS 属性，不支持排版高频使用的颜色、背景、边框、间距、字体、布局及作用域化 `<style>`。
3. **DOCX 管线将 HTML 强制降级为纯文本** `[官方]`：`@tidaltolabs/markdown-docx` 的 `assets/docx-media-filter.lua` 显式把 Pandoc 解析得到的 `RawInline` 与 `RawBlock` HTML 改写为 `pandoc.Str` 纯文本节点。
4. **图片抽取与分页等待未覆盖原生 HTML `<img>`** `[官方]`：`extractMarkdownImageSources` 仅遍历 `markdown-it` 的 `image` token，`@tidaltolabs/paging-engine` 的 `createImageContentBlock` 默认仅匹配 `img.md-document-image`，导致原生 `<img src="...">` 与 `<picture><source srcset="..."></picture>` 既不会进入 `imageSourceMap` 安全解析，也不会被 Paged.js 等待解码完成。

在既有架构基线 [[A1-rendering-packages]] 第五节中已明确预留演进方向：“普通 `html` 围栏按代码显示。宿主日后可以注册显式的 HTML 预览扩展。围栏外的原始 HTML 默认按当前策略关闭，启用时先通过 Markdown 入口的安全过滤，再进入分页。”

---

## 二、业界主流 Markdown 渲染器与生态横向调研

| 渲染器 / 生态 | 原生 HTML 支持策略 | 普通 ```` ```html ```` 围栏 | 显式渲染围栏 / 扩展语法 | 安全清洗与隔离机制 | 证据等级与来源 |
| --- | --- | --- | --- | --- | --- |
| **GitHub（`cmark-gfm` + `html-pipeline`）** | 解析安全结构标签（`<table>`、`<details>`、`<kbd>`、`align`、`width` 等），按 CommonMark 空行规则切分 | 始终按代码高亮 | 不支持 | GFM `tagfilter` 仅转义 9 类高危标签（`title`、`textarea`、`style`、`xmp`、`iframe`、`noembed`、`noframes`、`script`、`plaintext`），后端仍需专用白名单清洗并剥离全部 `style` 属性 | `[官方]` [GFM 规范](https://github.github.com/gfm/) |
| **Typora** | 默认实时渲染常见块级/行内 HTML 与安全内联 `style` | 始终按代码高亮 | 不支持 | 剥离 `<script>`、`<style>`、`<link>`、`<meta>`、`<object>`、`<embed>`、事件属性及 `position: fixed/absolute`、`url()`；`<iframe>` 强制加 `sandbox` | `[官方]` [Typora HTML 支持说明](https://support.typora.io/HTML/) |
| **Obsidian** | 默认渲染安全 HTML 子集与有限内联 `style` | 始终按代码高亮 | 依赖社区插件 | Electron 环境内置硬编码清洗器（不可关闭）；高自由度 HTML 卡片插件采用 Shadow DOM 隔离 | `[官方]` [Obsidian 格式说明](https://help.obsidian.md/syntax) |
| **Pandoc / Quarto** | `+raw_html` 识别为 `RawBlock`/`RawInline`，默认启用 `+markdown_in_html_blocks` 解析容器内 Markdown | 按代码高亮 | 原生支持 ```` ```{=html} ```` 声明原始 HTML 输出块 | 面向文档出版管线，按目标格式分流；不可信输入需由上层宿主控制执行权限 | `[官方]` [Pandoc 手册](https://pandoc.org/MANUAL.html#extension-markdown_in_html_blocks) |
| **Python-Markdown（`md_in_html`）** | 默认 HTML 块内不解析 Markdown | 按代码高亮 | 容器显式添加 `markdown="1"` / `"block"` / `"span"` | 由扩展显式 opt-in，避免误解析普通 HTML 片段 | `[官方]` [Python-Markdown md_in_html](https://python-markdown.github.io/extensions/md_in_html/) |
| **Unified（`remark-rehype` + `rehype-raw`）** | 开启 `allowDangerousHtml: true` 后经 `rehype-raw`（底层 `parse5`）拼合为 `hast` | 按代码高亮 | 通过 remark/rehype 插件扩展 | 强依赖下游接入 `rehype-sanitize` 做白名单过滤 | `[官方]` [rehype-raw](https://github.com/rehypejs/rehype-raw) |
| **MDX v2/v3** | JSX 组件与 Markdown 交错解析 | 按代码高亮 | 同行行内、跨行空行块级 | 严格校验 JSX 闭合与表达式边界 | `[官方]` [MDX 规范](https://mdxjs.com/docs/what-is-mdx/) |
| **Marp** | 默认允许 HTML 与局部样式以支撑幻灯片排版 | 按代码高亮 | 自定义指令与样式作用域 | 提供 `--safe` 安全模式在受限环境禁用危险 HTML 与样式 | `[官方]` [Marp 文档](https://marpit.marp.app/) |
| **Markdown Preview Enhanced（MPE）** | 富 Webview + 图表/公式扩展 | 按代码高亮（部分属性触发执行） | 自定义块属性与渲染器 | 使用 Cheerio/DOMPurify，但历史安全通告显示 `eval`/`vm` 与图例属性曾绕过纯 HTML 过滤（印证绝不可放行脚本执行） | `[官方]` [OpenCVE 记录](https://www.opencve.io/) / `[推断]` |

**核心结论** `[推断]`：
- 业界无一例外保持普通 ```` ```html ```` 围栏为**源代码高亮**，需要渲染的独立 HTML 片段应走显式声明围栏（如 ```` ```html preview ````、```` ```html render ````、```` ```html-preview ````、```` ```{=html} ````）。
- 不同于 Obsidian 等纯滚动笔记应用，MorphDoc 必须满足连续预览、精确分页与 PDF 同源输出，**禁止采用 Shadow DOM 隔离 HTML 块**（详见第六节）。

---

## 三、HTML ↔ Markdown 互相嵌套机制与规范边界

### 3.1 CommonMark §4.6 的 7 类 HTML Block 规则

CommonMark 为避免昂贵的回溯，不做 HTML 标签配对，而是依赖 7 类逐行规则切分 HTML 块 `[官方]`（[CommonMark 0.31.2 §4.6](https://spec.commonmark.org/0.31.2/#html-blocks)）：

| 类型 | 起始条件 | 结束条件 | 允许空行 | 真实文档高发陷阱 |
| --- | --- | --- | --- | --- |
| **Type 1** | `<pre>`、`<script>`、`<style>`、`<textarea>` | 匹配闭合标签 | 允许 | 内部永不解析 Markdown，必须保持原样 |
| **Type 2–5** | `<!--`、`<?`、`<!A`、`<![CDATA[` | `-->`、`?>`、`>`、`]]>` | 允许 | 多行注释若未闭合会吞掉后文 |
| **Type 6** | 标准块级标签开/闭行（`div`、`table`、`details`、`summary`、`p`、`h1`–`h6`、`ul`、`section` 等 62 个标签） | **遇到第一个空行**（不校验闭合标签） | 不允许 | ① 开标签后无空行紧跟 `# 标题` / `- 列表` / `**加粗**` 会被整段吞为原始 HTML，Markdown 完全失效；② 属性值跨空行会被截断 |
| **Type 7** | 其他完整独立成行的开/闭标签（如自定义标签、`<span>` 独占行） | **遇到第一个空行** | 不允许 | **无法打断段落**：紧跟正文下方会被吞进 `<p>` |
| **缩进陷阱** | HTML 块行首缩进 **≥ 4 空格** | — | — | 会被 CommonMark 降级为**缩进代码块** `<pre><code>`，在美化嵌套 `<div>` 时极易触发 |

### 3.2 HTML5 解析器的 3 大致命嵌套陷阱

即使 Markdown 端输出了合法混合 HTML，浏览器 HTML5 解析器仍会在以下 3 类结构下静默改写 DOM `[官方]`（[HTML Living Standard §13.2](https://html.spec.whatwg.org/multipage/parsing.html)）：

1. **块级元素闯入 `<p>` 触发自动闭合**：`<p>` 内容模型不允许包含 `<div>`、`<table>`、`<ul>` 等块级元素；遇到块级子元素时浏览器会提前关闭 `<p>`，导致后续文本裸奔到 `<p>` 外并破坏主题 `p + p` 选择器。
2. **嵌套交互元素（`<a>` 套 `<a>`）触发强制拆散**：如 `<a href="u1">标题 [子链](u2)</a>`，解析器遇到内层 `<a>` 会强制截断外层 `<a>`，使 DOM 结构断裂。
3. **跨块错位格式标签触发 Adoption Agency Algorithm**：如 `<b>段落1<div>段落2</div></b>` 或未闭合标签，解析器会克隆重建格式节点；不同运行时（浏览器、Pandoc、服务端清洗器）边缘实现可能存在微差，引发预览与 PDF/DOCX 漂移 `[推断]`。

### 3.3 `@tidaltolabs/markdown-html` 的 8 类嵌套场景确定性处置矩阵

| 序号 | 嵌套形态 | 典型示例 | 确定性处置规则 |
| --- | --- | --- | --- |
| 1 | 普通代码围栏与行内反引号 | ```` ```html ````、```` ```xml ````、```` ```jsx ````、```` ```vue ````、```` ```markdown ````、`` `<div>` `` | 第一阶段词法扫描器锁定保护，**零介入，100% 按源代码高亮/展示** |
| 2 | 显式渲染围栏 | ```` ```html preview ````、```` ```html render ````、```` ```html-preview ````、```` ```{=html} ```` | 仅按纯 HTML 片段 + 可选 Scoped `<style>` 解析，**不做 Markdown 误转换** |
| 3 | Markdown 内嵌安全行内 HTML | `## <span style="color:#c0392b">核心</span> 架构 <sub>v2</sub>`、`**重要 <mark>高亮</mark>**` | 放行安全行内 HTML 与样式；大纲、滚动锚点、封面标题提取层**剥离内联 HTML 标签仅保留纯文本** |
| 4 | HTML 容器内嵌 Markdown（带空行） | `<div align="center">\n\n# 标题\n\n**说明**\n\n</div>` | 兼容 CommonMark/GFM 空行切分语义，同时剥离安全容器内 ≥4 空格的**美化公共缩进**（豁免 `<pre>`/`<code>`） |
| 5 | HTML 容器内嵌 Markdown（无空行或 `markdown="1"`） | `<details><summary>展开 **详情**</summary>\n- 条目\n</details>` | 仅对安全块级语义容器（`div`/`details`/`summary`/`section`/`article`/`figure`/`figcaption`/`aside`/`header`/`footer`/`center`）提供规范化补空行或 `markdown="1\|block\|span"` 兼容；**严格豁免** `<pre>`/`<code>`/`<style>`/`<svg>`/`<textarea>` 与全部属性值 |
| 6 | HTML 表格单元格混排 | `<td><img width="100%"/><sub>说明 **加粗**</sub></td>` | 支持单元格内 HTML 与安全行内 Markdown，严格保护 URL/属性中的 `_` 不被误解析为斜体 |
| 7 | 非法嵌套（`<p>` 含块级、`<a>` 套 `<a>`、双标题） | `<a href="u1">[子链](u2)</a>`、`<h1># 标题</h1>` | 在 AST 规整阶段提前修复（内层嵌套 `<a>` 降级为 `<span>`、拆解含块级子节点的孤立 `<p>`、消除 `<h1># ...</h1>` 重复标题语义），不依赖浏览器猜测 |
| 8 | 未闭合 / 畸形标签 | `<div align="center">` 遗漏 `</div>` | 经标准 HTML5 解析树执行确定性标签平衡闭合，确保绝不泄漏污染后续正文、封面或尾页 |

---

## 四、重复声明语义的渲染覆盖与合并规则

为消除主题 CSS、HTML 历史表现属性、内联 `style` 与 Scoped `<style>` 之间的样式打架，定义如下 **6 层确定性级联优先级**：

```mermaid
flowchart LR
    L1["1. 宿主安全与分页红线（禁 fixed/url、剥离 !important、max-width:100%）"]
    L2["2. 用户合法内联 style 属性（同属性后声明胜出，保持简写与长写顺序）"]
    L3["3. 围栏 Scoped style 规则（AST 前缀限定 .md-html-block 容器）"]
    L4["4. HTML 显式表现属性归一化层（align/valign/width/height/border）"]
    L5["5. Markdown 语义默认层（GFM 表格对齐、数字列右对齐）"]
    L6["6. 文档主题默认 CSS（#write 字体、行高、边框、块图居中）"]

    L1 -->|"最高优先不可覆盖"| L2
    L2 -->|"高于"| L3
    L3 -->|"高于"| L4
    L4 -->|"高于（修补 0-0-0 弱势）"| L5
    L5 -->|"高于"| L6
```

### 六大类冲突合并准则

1. **HTML 表现属性 vs 主题 CSS vs 内联 `style`** `[官方]`（[WHATWG Presentational Hints](https://html.spec.whatwg.org/multipage/rendering.html#the-css-user-agent-style-sheet-and-presentational-hints)）：
   - HTML 表现属性（`align="center"`、`width="188"`、`valign="top"`）在规范中特异性仅为 `(0,0,0)`，会被主题任意 `#write h1` 或 `#write td` 选择器覆盖。
   - **准则**：若元素同时存在 `align="center"` 与 `style="text-align: left"`，**内联 `style` 永远胜出**；若仅存在表现属性，则由 `@tidaltolabs/markdown-html/styles.css` 提供高于主题默认的选择器（不加 `!important`），保证内层元素（如 `<div align="center">` 内的 `<div align="left">` 或 `<td align="right">`）仍遵循**就近覆盖**。
2. **同一 `style` 内重复属性与简写/长写（Shorthand vs Longhand）合并** `[官方]`（[MDN CSS Cascade](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_cascade/Cascade)）：
   - 简写属性（如 `padding`、`background`、`margin`、`border`）会重置未显式声明的长写子属性，`padding-left: 20px; padding: 10px` 与反序语义完全不同。
   - **准则**：使用 `css-tree` 按原始声明顺序遍历校验，**禁止丢入无序 Map 乱序重排**。同一精确属性名重复声明时取**最后一条合法声明（Last-Valid-Wins）**；若后续声明非法被安全策略剔除（如 `background: #fff; background: url(http://evil)`），则保留前一条合法值 `#fff`；简写与长写交错时保持相对顺序输出。
3. **`!important` 声明治理** `[推断]`：
   - 用户原生 HTML 内联 `style` 与围栏 `<style>` 中的 `!important` 统一剥离，并记录可观测诊断警告，防止击穿纸张宽度限制、分页约束或宿主安全样式。
4. **重复/叠加语义标签与属性归并**：
   - `class`：按安全规则过滤后与系统语义类（如 `.md-html-block`、`.md-html-badge-row`）取**有序并集去重**；
   - `id`：HTML 显式 `id`（如 `<h2 id="intro">`、`<a id="top">`）优先保留，并与 `markdown-it-anchor` 共享全篇唯一 `slug` 去重表，冲突时追加 `-2`、`-3`；
   - 重复语义包装：`<h1># 标题</h1>`、`**<strong>加粗</strong>**`、嵌套 `<a>` 提前归并，避免双层标题或碎裂链接；
   - 表格对齐优先级：`style="text-align"` > HTML `align` 属性 > GFM `:---:` > `markdown-block-styler` 自动数字右对齐（`data-align="right"`）。
5. **深浅模式重复资产声明合并** `[官方]`（[GitHub 文档：指定图片主题](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#specifying-the-theme-an-image-is-shown-to)）：
   - 对成对出现的 `#gh-light-mode-only` / `#gh-dark-mode-only` 与 `<picture><source media="(prefers-color-scheme: ...)">`，按当前文档 `colorScheme`（纸张与 PDF 默认 `"light"`）**择一保留、裁剪另一支**，并跳过对被裁剪分支的资源抓取。
6. **文档主标题与封面协同**：
   - 顶部 `<div align="center">` 内包裹的 `# 标题` 或 `<h1>标题</h1>` 在大纲提取、滚动同步及 `firstBodyHeading` 识别中保持单一主标题视图，不因 HTML 包裹而丢失或重复计入。

---

## 五、GitHub 开源仓库 README 高定制化顶部专项核查

以本仓库 [README.md](../../README.md) 头部及典型开源仓库为对照样本，梳理出 7 大高频模式及对应适配策略：

1. **深浅双图自动择一**：覆盖 `<a><img></a>`、独立 `<img>`、Markdown `![]()` 的 `#gh-light-mode-only` / `#gh-dark-mode-only` 哈希以及 `<picture><source media="...">`，消除双 Logo / 双截图重影。
2. **徽章行（Badge Strip）保护**：识别 `<div align="center">` / `<p align="center">` 中连续排列的 `<a><img></a>` 或小尺寸徽章组合，标记 `.md-html-badge-row`，强制 `display: inline-block; vertical-align: middle`，避免被主题 CSS 或分页图片适配拉伸或竖排。
3. **历史排版属性抗覆盖**：将 `align`、`valign`、`width`、`height`（含百分比）、`colspan`、`rowspan`、`border="0"` 映射为受控样式规则，确保 `<div align="center">` 内嵌套的 `<h1>`、`<h2>`、`<p>`、`<img>`、`<table>` 正确继承居中对齐。
4. **双栏/多栏对比布局表**：保留 `th/td` 的列宽百分比、`align`/`valign`/`colspan`/`rowspan` 及单元格内 `<img width="100%"/>`、`<code>`、`<sub>`，与分页引擎表格宽适配和行守恒机制协同。
5. **HTML 图片资源统一与解码等待**：提取 `<img src>` 与命中分支 `<source srcset>` 统一并入 `imageSourceMap`（100% 沿用本地目录安全边界、上传资源、受控远程白名单、SSRF/DNS 重绑定防护与 SVG 清洗）；扩展分页引擎图片等待覆盖全部有效 HTML `<img>`。
6. **`<details><summary>` 预览与打印双态**：连续预览保留原生折叠交互；分页预览与 PDF 导出按策略（默认自动展开，避免纸质/PDF 丢失隐藏内容）输出完整信息。
7. **不可打印富媒体降级**：`<video poster="..." src="...">` 与 `<audio>` 自动降级为带海报图或链接说明的静态语义卡片，不留空白黑框。

---

## 六、安全红线与 `[待确认]` 验证清单

### 为什么禁止使用 Shadow DOM

- MorphDoc 的核心前提是连续预览、分页预览与 PDF 共用同一份 DOM 与分页运行时（[[A1-rendering-packages]] `C9`）。
- Paged.js `0.4.3` 基于常规 DOM 树递归测量与切分页面，无法穿透 Shadow Root 进行跨页断行与内容守恒校验 `[推断]`（结合 Paged.js 分页实现与 `paged-inline-style-guard.ts` 源码行为）。
- 因此围栏内 `<style>` 必须采用 **`css-tree` AST 级校验 + 选择器作用域前缀重写**（限定于 `.md-html-block[data-md-html-scope="hb-N"]`，将 `html`/`body`/`:root` 映射至块自身容器），兼顾零污染隔离与完整分页切分。

### 安全红线（严守 [开发规约 §6.3](../../AGENTS.md#63-安全与隐私)）

- 始终拦截 `<script>`、`<iframe>`、`<object>`、`<embed>`、`<form>`、非任务列表 `<input>`、`<base>`、`<meta>`、`<link>`、所有 `on*` 事件属性与 `javascript:` / `vbscript:` 协议。
- `css-tree` 校验层硬拦截 `url(...)`、`image-set(...)`、`@import`、`@font-face`、`expression(...)`、`position: fixed/sticky` 与越界 `z-index`，彻底阻断 CSS 路径 SSRF、隐私探测与 UI 覆盖攻击。
- 内联 `<svg>` 仅放行静态矢量元素白名单（禁止 `<script>`、`<foreignObject>`、SMIL `<animate>` 与外部 `href`）。

### `[待确认]` 验证项

| 编号 | 待确认项 | 验证方式 |
| --- | --- | --- |
| U1 | `css-tree` 在 Node 22+ 与浏览器打包环境（Vite / Storybook）中的 ESM 体积与 tree-shaking 表现 | 在阶段 1 初始化 `packages/markdown-html` 后跑 `tsc`、Vitest 与 Storybook 构建并检查产物体积 |
| U2 | Paged.js 对带复杂 `rowspan`/`colspan` 与嵌套 `<img>` 的 HTML 双栏对比表跨页守恒表现 | 在阶段 2 Storybook 沙箱及阶段 3 迁出联调时，以本仓库 `README.md` 与长表夹具执行 Chromium 分页守恒验证 |
| U3 | `parse5` 与 `sanitize-html` 协同处理未闭合 HTML 容器及内嵌 Markdown 时的性能开销 | 在阶段 1 编写大文档基准用例（含多段混合容器与长代码围栏）测量解析耗时 |
| U4 | Pandoc 3.9 对安全语义 HTML（`<u>`、`<sub>`、`<sup>`、`<mark>`、`<kbd>`、`align`）与复杂围栏截图分流的最终 DOCX 样式保真度 | 在阶段 3 集成 `markdown-docx` 时使用混排黄金样例做实机 Word/LibreOffice 验收 |
