/**
 * M05 Storybook 目视评审沙箱：黄金样例预设、真实 `README.md` 资产映射与隔离 iframe 拼装工具。
 *
 * 注意：仅服务 Storybook 目视评审，禁止导出至 `@tidaltolabs/morphdoc-ui` 正式组件入口。
 * 主题采用 `@tidaltolabs/markdown-themes/themes/<id>` 纯 ESM 单主题入口，保持零 `zod`。
 */
import readmeRaw from "../../../README.md?raw";
import logoLight2048 from "../../../brand/logo/transparent/logo-light-2048.png";
import logoDark2048 from "../../../brand/logo/transparent/logo-dark-2048.png";
import workbenchLight from "../../../docs/assets/screenshots/workbench-light.png";
import workbenchDark from "../../../docs/assets/screenshots/workbench-dark.png";
import editorSplit from "../../../docs/assets/screenshots/editor-split.png";
import printDialog from "../../../docs/assets/screenshots/print-dialog.png";
import exportSettings from "../../../docs/assets/screenshots/export-settings.png";
import htmlBaseCss from "@tidaltolabs/markdown-html/styles.css?raw";
import typoraGithubTheme from "@tidaltolabs/markdown-themes/themes/typora-github";
import slateTheme from "@tidaltolabs/markdown-themes/themes/slate";
import formalReportTheme from "@tidaltolabs/markdown-themes/themes/formal-report";
import tenderBusinessBlueTheme from "@tidaltolabs/markdown-themes/themes/tender-business-blue";
import type { HtmlColorScheme } from "@tidaltolabs/markdown-html";

export type HtmlSandboxPresetId =
  | "readme"
  | "mixed-nesting"
  | "scoped-cards"
  | "css-conflicts"
  | "security-redteam";

export type HtmlSandboxThemeId =
  | "typora-github"
  | "slate"
  | "formal-report"
  | "tender-business-blue";

export interface HtmlSandboxPreset {
  id: HtmlSandboxPresetId;
  label: string;
  description: string;
  markdown: string;
}

export interface HtmlSandboxThemeEntry {
  id: HtmlSandboxThemeId;
  label: string;
  css: string;
}

/** 4 套用于交叉验收抗主题覆盖能力的真实官方主题 */
export const HTML_SANDBOX_THEMES: readonly HtmlSandboxThemeEntry[] = [
  { id: "typora-github", label: "GitHub 排版", css: typoraGithubTheme.css },
  { id: "slate", label: "Slate 石青", css: slateTheme.css },
  { id: "formal-report", label: "正式报告", css: formalReportTheme.css },
  { id: "tender-business-blue", label: "标书商务蓝", css: tenderBusinessBlueTheme.css }
];

/** 构造离线徽章 SVG Data URI（仅用于沙箱离线目视时稳定展现 `.md-html-badge-row` 排版） */
function makeBadgeDataUri(left: string, right: string, rightColor: string): string {
  const leftWidth = Math.max(40, left.length * 8 + 14);
  const rightWidth = Math.max(44, right.length * 7.2 + 14);
  const totalWidth = leftWidth + rightWidth;
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="20" role="img" aria-label="${left}: ${right}">`,
    `<rect width="${leftWidth}" height="20" rx="3" fill="#475569"/>`,
    `<rect x="${leftWidth}" width="${rightWidth}" height="20" rx="3" fill="${rightColor}"/>`,
    `<rect x="${leftWidth}" width="4" height="20" fill="${rightColor}"/>`,
    `<text x="${leftWidth / 2}" y="14" fill="#fff" font-family="ui-sans-serif,system-ui,sans-serif" font-size="11" text-anchor="middle">${left}</text>`,
    `<text x="${leftWidth + rightWidth / 2}" y="14" fill="#fff" font-family="ui-sans-serif,system-ui,sans-serif" font-size="11" text-anchor="middle">${right}</text>`,
    `</svg>`
  ].join("");
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** 真实 MorphDoc `README.md` 资源映射表（兼容带与不带 `#gh-*-mode-only` 哈希） */
export const README_IMAGE_SOURCE_MAP: ReadonlyMap<string, string> = new Map([
  ["brand/logo/transparent/logo-light-2048.png", logoLight2048],
  ["brand/logo/transparent/logo-dark-2048.png", logoDark2048],
  ["docs/assets/screenshots/workbench-light.png", workbenchLight],
  ["docs/assets/screenshots/workbench-dark.png", workbenchDark],
  ["docs/assets/screenshots/editor-split.png", editorSplit],
  ["docs/assets/screenshots/print-dialog.png", printDialog],
  ["docs/assets/screenshots/export-settings.png", exportSettings],
  ["https://github.com/TidaltoLabs/MorphDoc/actions/workflows/ci.yml/badge.svg", makeBadgeDataUri("CI", "passing", "#16a34a")],
  ["https://img.shields.io/github/v/release/TidaltoLabs/MorphDoc?label=release", makeBadgeDataUri("release", "latest", "#1f5463")],
  ["https://img.shields.io/badge/license-Apache%202.0-green.svg", makeBadgeDataUri("license", "Apache 2.0", "#2563eb")],
  ["https://img.shields.io/badge/platform-Web%20%7C%20Windows%20%7C%20macOS-lightgrey.svg", makeBadgeDataUri("platform", "Web | Win | macOS", "#64748b")],
  ["https://img.shields.io/badge/node-%3E%3D22-brightgreen.svg", makeBadgeDataUri("node", ">=22", "#16a34a")]
]);

const MIXED_NESTING_SAMPLE = `# 8 类 Markdown ↔ HTML 双向混合嵌套矩阵

## 1. 普通代码围栏与行内反引号（100% 源代码高亮）

行内示例：\`<div style="color: red">原样展示</div>\`。

\`\`\`html
<div style="color: #dc2626; font-weight: 700;">
  普通 html 围栏必须保持源代码高亮，绝不渲染为红色块！
</div>
\`\`\`

\`\`\`xml
<document><section title="XML 源码"/></document>
\`\`\`

## 2. <span style="color: #1f5463">标题内嵌 HTML</span> 与行内语义 <sub>v2</sub>

正文支持 **重要 <mark>高亮文本</mark>**、快捷键 <kbd>⌘</kbd> + <kbd>P</kbd> 以及 <u>下划线</u> / <s>删除线</s>。

## 3. HTML 容器内嵌 Markdown（带空行）

<div align="center" style="border: 1px solid #cbd5e1; border-radius: 10px; padding: 16px; background: #f8fafc; color: #1e293b;">

### 居中容器内的 Markdown 标题

这里包含 **加粗文本** 与 \`行内代码\`，不应被主题强行拉回左对齐。

</div>

## 4. 无空行容器与 4 空格美化缩进剥离

<details open>
<summary>点击查看 **缩进列表详情**（已自动剥离 4 空格美化缩进）</summary>
    - 条目一：支持 **加粗** 与 \`code\`
    - 条目二：不会被 CommonMark 误判为缩进代码块
    - 条目三：支持 \`markdown="1"\` 显式标记
</details>

<section markdown="1" style="padding: 12px 16px; border-left: 4px solid #1f5463; background: #f1f5f9; color: #1e293b; border-radius: 0 8px 8px 0;">
**显式 \`markdown="1"\` 容器**：内部标题与列表正常解析，且输出时已剥离辅助 \`markdown\` 属性。
</section>

## 5. HTML 表格单元格混排（保护 URL 与属性中的下划线）

<table>
  <tr>
    <th width="50%" align="center">宣纸浅色截图</th>
    <th width="50%" align="center">双栏编辑截图</th>
  </tr>
  <tr>
    <td align="center"><img src="docs/assets/screenshots/workbench-light.png" alt="workbench_light_demo" width="100%"/><br/><sub>图片属性含 <strong>workbench_light_demo</strong> 不被误解析为斜体</sub></td>
    <td align="center"><img src="docs/assets/screenshots/editor-split.png" alt="editor_split_demo" width="100%"/><br/><sub>双栏等宽自适应布局与 <code>width="50%"</code></sub></td>
  </tr>
</table>

## 6. 非法嵌套与未闭合标签平衡封口

<div style="padding: 10px; border: 1px dashed #94a3b8; border-radius: 6px;">
  <p>未闭合段落示例：<b>这里遗漏了闭合标签，但不会泄漏污染后续内容。
`;

const SCOPED_CARDS_SAMPLE = `# 显式 HTML 渲染围栏与 Scoped CSS 卡片

普通段落用于验证：显式围栏内的 \`:root\`、\`body\` 与 \`.card\` **绝不会污染**此处文字颜色或外层工作台。

## KPI 指标卡片（\`\`\`\`html preview\`\`\`\`）

\`\`\`html preview title="KPI 卡片"
<style>
  :root {
    font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif;
  }
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
  }
  .kpi-card {
    padding: 14px 16px;
    border-radius: 10px;
    border: 1px solid #cbd5e1;
    background: linear-gradient(135deg, #f8fafc, #ecfeff);
  }
  .kpi-label {
    font-size: 12px;
    color: #475569;
  }
  .kpi-value {
    margin-top: 4px;
    font-size: 24px;
    font-weight: 700;
    color: #1f5463;
  }
  .kpi-trend {
    margin-top: 4px;
    font-size: 12px;
    color: #059669;
  }
  @media print {
    .kpi-card {
      break-inside: avoid;
    }
  }
</style>
<div class="kpi-grid">
  <div class="kpi-card">
    <div class="kpi-label">黄金用例通过率</div>
    <div class="kpi-value">100%</div>
    <div class="kpi-trend">35 / 35 通过</div>
  </div>
  <div class="kpi-card">
    <div class="kpi-label">引擎产物体积</div>
    <div class="kpi-value">416 KB</div>
    <div class="kpi-trend">零 Node 原生依赖</div>
  </div>
  <div class="kpi-card">
    <div class="kpi-label">大文档解析耗时</div>
    <div class="kpi-value">~10 ms</div>
    <div class="kpi-trend">120 组混合容器</div>
  </div>
</div>
\`\`\`

## Pandoc 风格状态公告卡（\`\`\`\`{=html}\`\`\`\`）

\`\`\`{=html}
<style>
  .banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 18px;
    border-radius: 10px;
    background: linear-gradient(90deg, #1f5463, #2c7a8c);
    color: #ffffff;
  }
  .banner strong {
    font-size: 15px;
  }
  .banner-tag {
    padding: 3px 10px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.2);
    font-size: 12px;
    font-weight: 600;
  }
</style>
<div class="banner">
  <div>
    <strong>M05 · 安全 HTML 与 Scoped CSS 隔离渲染</strong>
    <div style="font-size: 12px; opacity: 0.9; margin-top: 2px;">不使用 Shadow DOM，完整兼容 Paged.js 跨页切分。</div>
  </div>
  <span class="banner-tag">Scoped AST</span>
</div>
\`\`\`

普通收尾段落：请观察此段文字样式是否保持当前文档主题默认，零样式串扰。
`;

const CSS_CONFLICTS_SAMPLE = `# 6 层级联与语义覆盖合并实验

## 1. HTML 表现属性 vs 内联 style vs 就近子元素覆盖

<div align="center" style="border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px; background: #f8fafc; color: #1e293b;">
  <p>外层 <code>align="center"</code>：本段应居中对齐（抗主题覆盖）。</p>
  <p align="center" style="text-align: left; background: #fef9c3; color: #1e293b; padding: 6px 10px; border-radius: 4px;">
    同时写了 <code>align="center"</code> 与 <code>style="text-align: left"</code>：<strong>内联 style 永远胜出（左对齐）</strong>。
  </p>
  <div align="left" style="background: #e0f2fe; color: #0f172a; padding: 6px 10px; border-radius: 4px;">
    内层嵌套 <code>&lt;div align="left"&gt;</code>：遵循就近覆盖原则（左对齐，无 <code>!important</code> 暴力穿透）。
  </div>
</div>

## 2. 同属性 Last-Valid-Wins 与非法值回退前值

<div style="color: #dc2626; color: #1f5463; background: #ecfeff; background: url(https://evil.example/track.png); padding: 10px 14px; border-radius: 8px; border: 1px solid #0891b2;">
  声明了 <code>color: #dc2626; color: #1f5463</code>（应为黛青 #1f5463）以及 <code>background: #ecfeff; background: url(...)</code>（非法 url 被剔除，应保留 #ecfeff 背景）。
</div>

## 3. 简写与长写顺序保真

<div style="padding-left: 48px; padding: 10px; background: #f1f5f9; color: #1e293b; border: 1px solid #94a3b8; margin-bottom: 8px;">
  <code>padding-left: 48px; padding: 10px</code>（后写简写覆盖长写，四边均为 10px）
</div>

<div style="padding: 10px; padding-left: 48px; background: #f1f5f9; color: #1e293b; border: 1px solid #94a3b8;">
  <code>padding: 10px; padding-left: 48px</code>（后写长写生效，左侧明显缩进 48px）
</div>

## 4. 表格单元格对齐优先级（style &gt; align &gt; data-align）

<table>
  <thead>
    <tr>
      <th width="44%">声明方式</th>
      <th width="18%" style="white-space: nowrap;">预期对齐</th>
      <th width="38%">实测单元格</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>style="text-align: left"</code> + <code>align="center"</code> + <code>data-align="right"</code></td>
      <td style="white-space: nowrap;">左对齐</td>
      <td align="center" data-align="right" style="text-align: left; background: #fef3c7; color: #1e293b;">左对齐胜出</td>
    </tr>
    <tr>
      <td><code>align="center"</code> + <code>data-align="right"</code></td>
      <td style="white-space: nowrap;">居中</td>
      <td align="center" data-align="right" style="background: #dbeafe; color: #1e293b;">居中胜出</td>
    </tr>
    <tr>
      <td>仅 <code>data-align="right"</code></td>
      <td style="white-space: nowrap;">右对齐</td>
      <td data-align="right" style="background: #dcfce7; color: #14532d;">1,234.56</td>
    </tr>
  </tbody>
</table>

## 5. \`!important\` 剥离测试

<p style="color: #0f766e !important; font-weight: 700 !important;">
  本段原带 <code>!important</code>，已被剥离为常规合法声明并记录诊断，不影响整体版式红线。
</p>
`;

const SECURITY_REDTEAM_SAMPLE = `# 红队安全拦截与静态降级演示

以下所有恶意载荷均在清洗阶段被拦截剔除，请切换下方「安全与合并诊断」选项卡查看完整拦截日志。

## 1. 脚本、内嵌框架与事件属性拦截

<script>alert("XSS")</script>
<iframe src="https://evil.example"></iframe>
<object data="evil.swf"></object>
<form action="https://evil.example"><input type="text" name="password"></form>
<p><img src="docs/assets/screenshots/workbench-light.png" alt="安全保留截图但剔除事件" width="240" onerror="alert(1)"/></p>
<p><a href="JaVaScRiPt:alert(1)">危险 javascript: 协议链接（已剥离 href）</a></p>

## 2. CSS 混淆与越界定位拦截

<div style="background: u/*bypass*/rl(https://evil.example/pixel.png); position: fixed; z-index: 99999; padding: 10px 14px; border: 1px solid #16a34a; border-radius: 8px; background-color: #f0fdf4; color: #14532d;">
  本卡片原含注释混淆 <code>u/*bypass*/rl()</code>、<code>position: fixed</code> 与 <code>z-index: 99999</code>，全部被拦截且正常文字与安全边框完整保留。
</div>

## 3. 恶意内联 SVG 清洗（保留安全静态图形）

<svg width="64" height="64" viewBox="0 0 64 64">
  <circle cx="32" cy="32" r="28" fill="#1f5463" onclick="alert(1)"/>
  <circle cx="32" cy="32" r="12" fill="#e0f2fe"/>
  <foreignObject><div>恶意嵌入 HTML</div></foreignObject>
  <animate attributeName="r" from="10" to="30"/>
</svg>

## 4. 不可打印富媒体静态降级

<video poster="docs/assets/screenshots/print-dialog.png" src="https://example.com/demo.mp4" controls></video>

<audio src="https://example.com/audio.mp3"></audio>

## 5. 重复 \`id\` 全局去重

<h3 id="dup-anchor">重复锚点一</h3>
<h3 id="dup-anchor">重复锚点二</h3>
`;

/** 5 组黄金验收预设 */
export const HTML_SANDBOX_PRESETS: readonly HtmlSandboxPreset[] = [
  {
    id: "readme",
    label: "真实 README.md",
    description: "直接加载仓库根目录真实 README.md，验证深浅双图择一、居中头部、徽章行、双栏表与 Mermaid 围栏保护。",
    markdown: readmeRaw
  },
  {
    id: "mixed-nesting",
    label: "8 类混合嵌套",
    description: "验证普通 html 源码高亮、带/无空行容器、4 空格美化缩进剥离、markdown=\"1\"、表格混排与未闭合封口。",
    markdown: MIXED_NESTING_SAMPLE
  },
  {
    id: "scoped-cards",
    label: "Scoped 卡片围栏",
    description: "验证 html preview 与 {=html} 显式渲染围栏及 AST 级 Scoped CSS（零 Shadow DOM、零样式串扰）。",
    markdown: SCOPED_CARDS_SAMPLE
  },
  {
    id: "css-conflicts",
    label: "6 层冲突合并",
    description: "验证 align 与内联 style 覆盖、Last-Valid-Wins、非法回退、简写/长写顺序保真、表格对齐与 !important 剥离。",
    markdown: CSS_CONFLICTS_SAMPLE
  },
  {
    id: "security-redteam",
    label: "红队安全与降级",
    description: "验证 script/iframe/事件/协议/CSS 混淆/SVG foreignObject 拦截、video/audio 静态降级与 id 去重。",
    markdown: SECURITY_REDTEAM_SAMPLE
  }
];

/**
 * 拼装完全物理隔离的 Storybook 预览 iframe 文档 HTML。
 */
export function buildSandboxIframeHtml(options: {
  bodyHtml: string;
  themeCss: string;
  colorScheme: HtmlColorScheme;
}): string {
  const { bodyHtml, themeCss, colorScheme } = options;
  const pageBg = colorScheme === "dark" ? "#16191e" : "#ffffff";
  const pageText = colorScheme === "dark" ? "#e2e8f0" : "#1f2937";
  const darkAdjustCss =
    colorScheme === "dark"
      ? `
#write {
  background-color: #16191e !important;
  color: #e2e8f0 !important;
}
#write :is(h1, h2, h3, h4, h5, h6) { color: #f8fafc; }
#write a { color: #67c3d0; }
#write pre {
  background-color: rgba(255, 255, 255, 0.06) !important;
  border-color: rgba(148, 163, 184, 0.25) !important;
  color: #e2e8f0 !important;
}
#write code {
  background-color: rgba(255, 255, 255, 0.1);
  color: #e2e8f0;
}
#write pre > code {
  background: transparent !important;
  color: inherit !important;
}
#write [style*="background"] code {
  background-color: rgba(15, 23, 42, 0.08) !important;
  color: #0f172a !important;
}
#write table {
  background: transparent !important;
  color: #e2e8f0 !important;
}
#write table thead,
#write table tbody,
#write table tfoot {
  background: transparent !important;
}
#write table tr {
  background: transparent !important;
}
#write table thead tr {
  background: rgba(255, 255, 255, 0.08) !important;
}
#write table tr:nth-child(2n) {
  background: rgba(255, 255, 255, 0.04) !important;
}
#write table th {
  background: rgba(255, 255, 255, 0.08) !important;
  border-color: rgba(148, 163, 184, 0.3) !important;
  color: #f8fafc !important;
}
#write table td:not([style*="background"]) {
  background: transparent !important;
  color: #e2e8f0 !important;
}
#write table td {
  border-color: rgba(148, 163, 184, 0.3) !important;
}
`
      : "";

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  *, *::before, *::after { box-sizing: border-box; }
  ${themeCss}
  ${htmlBaseCss}
  html, body {
    margin: 0;
    padding: 0;
    background: ${pageBg};
    color: ${pageText};
  }
  .md-sandbox-paper {
    width: 100%;
    padding: 40px 54px 56px;
  }
  @media (max-width: 640px) {
    .md-sandbox-paper {
      padding: 24px 20px 36px;
    }
  }
  #write {
    max-width: 100%;
    margin: 0 auto;
    padding: 0 !important;
  }
  #write pre {
    padding: 12px 16px;
    border-radius: 8px;
    border: 1px solid rgba(148, 163, 184, 0.28);
    background: #f6f8fa;
    overflow-x: auto;
    line-height: 1.5;
  }
  #write pre > code {
    display: block;
    padding: 0 !important;
    background: transparent !important;
    border: 0 !important;
    border-radius: 0 !important;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 13px;
    white-space: pre;
  }
  ${darkAdjustCss}
</style>
</head>
<body>
  <div id="preview-root" class="md-sandbox-paper">
    <article id="write" class="markdown-body" data-md-html-root="true">
      ${bodyHtml}
    </article>
  </div>
</body>
</html>`;
}
