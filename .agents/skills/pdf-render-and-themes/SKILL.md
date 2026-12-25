---
name: pdf-render-and-themes
description: 涉及 Markdown 渲染链路、预览与 PDF 一致性、Chromium PDF 或 Pandoc DOCX 导出、主题扩展（themes/、theme.json、THEME_NOTICE.md）、零留存与 SSRF/路径穿越安全约束、页眉页脚与页码，或 PDF 端到端渲染验收时使用。
---

# Markdown 渲染、PDF/DOCX 导出、主题扩展与安全约束

## 1. 项目目标与核心渲染链路

本项目是一个可在内网部署的 Markdown 排版与 PDF 导出工具，目标包括：

- 浏览器选择或编辑 Markdown；
- 使用服务端统一渲染 Markdown；
- 网页预览和 PDF 使用同一份 HTML、主题 CSS 与资源；
- 使用固定版本 Chromium 生成真实、可搜索的 PDF 文件；
- 支持纸张尺寸、方向、页边距、页眉、页脚和多种页码样式；
- 支持主题清单与 CSS 主题扩展；
- 支持 Front Matter、表格、任务列表、脚注、代码高亮、KaTeX、Mermaid 和 ECharts；
- 提供 Web 与 Electron 桌面端，共用渲染、主题和分页核心；
- 使用 Docker Compose 在内网部署；
- 文档只在当前请求中临时处理，不建立文档历史数据库。

核心渲染链路：

```mermaid
flowchart LR
    A["Markdown 与资源"] --> B["安全 Markdown 渲染"]
    B --> C["统一 HTML 结构"]
    D["主题 CSS"] --> C
    E["导出配置"] --> C
    C --> F["网页预览"]
    C --> G["Playwright Chromium"]
    G --> H["真实 PDF 文件"]
```

## 2. 技术架构与核心依赖

- 前端：React、TypeScript、Vite。
- 后端：Node.js、TypeScript、Fastify。
- 桌面端：Electron、electron-builder；Windows 安装包使用 NSIS，macOS 安装包使用 dmg。
- 应用服务：`packages/application`（仅服务桌面端离线能力、主题注册与受限本地图片资源处理）。
- 同构 UI 设计系统与品牌资产：`brand/`（徽墨黛青深浅双套令牌与多端 LOGO 单一事实源）与 `packages/ui`（`@tidaltolabs/morphdoc-ui`，承载跨端原语、工作台外壳组件与 Storybook 目视评审环境）。
- Markdown 文档与浏览器预览核心：`@tidaltolabs/markdown-document`（配置 Schema、安全渲染、`DocumentPreviewRuntime` 连续/分页统一运行时与无头打印适配）。
- DOCX 生成管线：`@tidaltolabs/markdown-docx`（DOCX 主题令牌、浏览器媒体捕获引擎、OOXML 与 Pandoc 集成）。
- 受校验字体包工具与注册表：`@tidaltolabs/markdown-font-pack`。
- ECharts 协议与运行时：npm 包 `@tidaltolabs/markdown-echarts`。
- PDF / DOCX 引擎：Web 网关薄壳（`@tidaltolabs/morphdoc-web-server`）全量代理 `@tidaltolabs/morphdoc-server` 基座服务执行；桌面端使用 Electron Chromium 与内置 Pandoc。
- Markdown：markdown-it 及 `@mdit/plugin-*` 插件。
- 元数据：gray-matter。
- 安全过滤：sanitize-html。
- 代码高亮：highlight.js。
- 数学公式：KaTeX。
- 图表：Mermaid、ECharts。
- 校验：Zod。
- 测试：Vitest。
- 部署：Docker、Docker Compose。

## 3. 预览与 PDF 一致性

- 预览和 PDF 必须复用 Markdown 渲染结果、`#write` DOM、主题 CSS 和打印 CSS。
- 不允许前端和 PDF 服务分别维护两套 Markdown 解析逻辑。
- PDF 使用容器中固定版本的 Chromium，确保不同部署环境结果可复现。
- Mermaid、字体、图片和公式完成渲染后，才能调用 PDF 输出。

## 4. 主题扩展规范

- 主题通过版本化 `theme.json` 清单接入，不在业务代码中写死主题行为。
- 主题负责字体、颜色、标题、表格、引用、代码块等视觉样式。
- 纸张、页边距、页眉页脚、页码和 PDF 元数据属于导出配置，不属于主题。
- 主题需要声明作者、版本、许可证、DOM 预设和支持能力。
- 第三方主题资源必须先在 [themes/THEME_NOTICE.md](../../../themes/THEME_NOTICE.md) 中登记来源与作者，并保留其 `theme.json` 中的署名信息。
- 可以自行实现视觉接近的主题，也可以引入已登记的第三方主题资源。

## 5. 安全与隐私约束

- 默认不保存用户 Markdown、图片或生成历史。
- 资源上传和 PDF 生成使用每请求独立临时目录，并在 `finally` 中清理。
- 阻止 `../` 路径穿越、任意本地文件读取和符号链接越界。
- Markdown 原始 HTML 默认走安全白名单清洗（严禁脚本、事件属性、危险协议与未授权外链）；渲染结果必须经过安全过滤。
- Mermaid 使用严格安全模式。
- 自定义 CSS、远程图片和远程字体需要限制网络访问，避免信息泄漏和 SSRF。
- 对 Markdown、资源数量、单文件大小、总大小、渲染时间和 Chromium 并发设置上限。

## 6. 页眉页脚与页码

- 普通页眉页脚优先使用 Chromium 的 header/footer template。
- 模板样式必须内联，不假设继承正文 CSS。
- 基础页码支持当前页、总页数、中英文组合及左右中位置。
- 罗马数字、章节页码、封面不计页码等复杂能力放在 PDF 后处理扩展层，不阻塞首版。

## 7. 明确不做的事（完整边界与原因）

| 不做项 | 原因 |
| --- | --- |
| 不建立用户文档、导出或打印历史数据库 | 遵守零留存隐私底线，降低内网部署运维面与敏感数据泄露风险；仅本地 `localStorage` 保存轻量界面偏好 |
| 不在宿主外壳维护第二套 Markdown 解析或分页逻辑 | 防止网页预览与最终 PDF/DOCX 出现语义或分页漂移，渲染与分页由 `@tidaltolabs/markdown-document` 与服务端唯一承担 |
| 不绕过 `@tidaltolabs/morphdoc-ui` 在业务页散写壳层控件或全局覆盖样式 | 防止 Web 与 Desktop 双端外观分裂，避免样式污染 `#write` 正文排版几何 |
| 不提供无交互静默后台直打或自建打印机驱动层 | 系统打印必须交由操作系统或浏览器打印对话框（`silent: false`）确认目标打印机与份数，避免误打印与跨平台驱动脆弱性 |
| 不在 MorphDoc 仓库内重新挂载通用渲染包 `submodules/` | 通用底层包已迁出至 `TidaltoLabs/markdown-kit` 独立协同，MorphDoc 保持纯粹的 npm 锁文件下游宿主 |

## 8. PDF 端到端样例渲染检查清单

涉及 PDF 输出改动时，必须使用覆盖以下元素的样例执行端到端验证，并对生成 PDF 做页面渲染检查：

- [ ] 中文正文与字体回退；
- [ ] 长表格及跨页断行；
- [ ] 代码块及语法高亮；
- [ ] 数学公式（KaTeX）；
- [ ] Mermaid 图表；
- [ ] 图片资源；
- [ ] 分页边界（无异常空白页或截断）。
