<div align="center">
  <a href="brand/logo/transparent/logo-light-2048.png#gh-light-mode-only"><img src="brand/logo/transparent/logo-light-2048.png#gh-light-mode-only" alt="墨呈 MorphDoc Logo" width="188"></a>
  <a href="brand/logo/transparent/logo-dark-2048.png#gh-dark-mode-only"><img src="brand/logo/transparent/logo-dark-2048.png#gh-dark-mode-only" alt="墨呈 MorphDoc Logo" width="188"></a>

  # 墨呈 · MorphDoc

  **一稿多式，即写即呈**

  面向结构化 Markdown 的「徽墨黛青」同构文档排版、直连打印与多格式发布工作台

  [![CI](https://github.com/TidaltoLabs/MorphDoc/actions/workflows/ci.yml/badge.svg)](https://github.com/TidaltoLabs/MorphDoc/actions/workflows/ci.yml)
  [![Release](https://img.shields.io/github/v/release/TidaltoLabs/MorphDoc?label=release)](https://github.com/TidaltoLabs/MorphDoc/releases)
  [![License](https://img.shields.io/badge/license-Apache%202.0-green.svg)](LICENSE)
  [![Platform](https://img.shields.io/badge/platform-Web%20%7C%20Windows%20%7C%20macOS-lightgrey.svg)](#web-与桌面端能力对比)
  [![Node](https://img.shields.io/badge/node-%3E%3D22-brightgreen.svg)](#本地开发与构建)

  [界面预览](#界面预览与明暗双主题) · [核心特性](#核心特性) · [能力对比](#web-与桌面端能力对比) · [Docker 部署](#docker-compose-与-ghcr-部署) · [本地开发](#本地开发与构建) · [工程文档](docs/README.md)

</div>

<br/>

<div align="center">
  <a href="docs/assets/screenshots/workbench-light.png#gh-light-mode-only"><img src="docs/assets/screenshots/workbench-light.png#gh-light-mode-only" alt="墨呈 MorphDoc 同构工作台（宣纸素笺浅色）" width="100%"></a>
  <a href="docs/assets/screenshots/workbench-dark.png#gh-dark-mode-only"><img src="docs/assets/screenshots/workbench-dark.png#gh-dark-mode-only" alt="墨呈 MorphDoc 同构工作台（端砚松烟深色）" width="100%"></a>
</div>

---

## 界面预览与明暗双主题

墨呈以 **「预览优先 · 纸张居中 · 湿润墨柱」** 重塑交互布局：打开即呈现居中物理画卷，Markdown 源码编辑区默认折叠于左侧窄轨之后按需滑出；全局遵循 `brand/` 定义的 **「徽墨黛青」深浅双套设计令牌**（宣纸素笺浅色 / 端砚松烟深色），并支持一键切换 **液态水滴玻璃动效** 与 **省电降级态**。

<table>
  <tr>
    <th width="50%">宣纸素笺 · 浅色工作台（<code>#F3EFE7</code> / <code>#1F5463</code> 黛青）</th>
    <th width="50%">端砚松烟 · 深色工作台（<code>#141517</code> / <code>#52AAB8</code> 青碧）</th>
  </tr>
  <tr>
    <td><img src="docs/assets/screenshots/workbench-light.png" alt="宣纸素笺浅色工作台" width="100%"/></td>
    <td><img src="docs/assets/screenshots/workbench-dark.png" alt="端砚松烟深色工作台与湿润墨柱展开态" width="100%"/></td>
  </tr>
  <tr>
    <td align="center"><sub>默认预览优先布局：极薄 42px 融合标题栏 + 湿润墨柱悬浮窄轨 + 居中 A4 画卷 + 底部高亮悬浮胶囊栏</sub></td>
    <td align="center"><sub>端砚夜墨深色模式：悬停窄轨图标触发多珠水滴舒卷展开，预览纸张仍严格忠实于最终印刷白底</sub></td>
  </tr>
</table>

<table>
  <tr>
    <th width="50%">双栏实时编辑 · 40% 预览红线与中线对齐</th>
    <th width="50%">PDF 分页引擎直连打印预览（<code>Mod+P</code>）</th>
  </tr>
  <tr>
    <td><img src="docs/assets/screenshots/editor-split.png" alt="双栏实时编辑与纸张中线对齐" width="100%"/></td>
    <td><img src="docs/assets/screenshots/print-dialog.png" alt="PDF 分页引擎直连打印预览弹窗" width="100%"/></td>
  </tr>
  <tr>
    <td align="center"><sub>CodeMirror 6 支持自动换行与拖拽调宽（右栏预览始终保持 &gt;= 40% 且物理纸张中线严格对齐视窗），支持选择/手型工具切换</sub></td>
    <td align="center"><sub>无需先导出临时 PDF，直接基于真实分页渲染多页缩略图，支持页码筛选、系统打印机选型、无打印机警示与「另存为 PDF」兜底</sub></td>
  </tr>
</table>

<details>
<summary>查看更多：导出与排版设置抽屉（纸张 / 边距 / 页眉页脚 / 图表渲染）及「徽墨黛青」品牌令牌</summary>

<br/>

<div align="center">
  <img src="docs/assets/screenshots/export-settings.png" alt="导出与排版设置抽屉" width="90%"/>
</div>

- **四步无干扰精细排版**：自研高透下拉选择框、纸张尺寸/横纵切换、外置 `mm` 单位的四向页边距与主题预设一键切换、页眉/页脚与中英文页码、Mermaid 引擎/外观与 ECharts 矢量 SVG / 高清 PNG 切换全部收纳于右侧毛玻璃抽屉。
- **单一品牌资产事实源**：全新「悬滴舒卷」LOGO 与深浅双套全尺寸图标（`.icns` / `.ico` / Web PWA / 透明大图）及 W3C DTCG 令牌统一收敛于 [brand/](brand/README.md)，可通过 `@tidaltolabs/morphdoc-ui` 在 Web 与桌面端同构消费。

</details>

---

## 核心特性

- **预览优先同构工作台** — Web 与 Electron 桌面端共享 `@tidaltolabs/morphdoc-ui` 组件库：macOS `hiddenInset` 与 Windows `hidden` 跨端融合标题栏、湿润墨柱悬浮窄轨（`LiquidRail`）、液态玻璃/水墨特效及一键省电降级（`data-md-effects="reduced"`）。
- **物理画卷与精准交互红线** — 固定物理纸张宽度（绝不随窗口收窄而畸变压缩），始终与预览视窗中线对齐；支持拖拽分栏（守住右侧预览区 `>= 40%` 宽度底线）、底部选择/手型工具拖拽平移，以及 `Ctrl/⌘ + 滚轮` 与触摸板捏合缩放。
- **PDF 分页引擎直连打印** — Web 与 Desktop 均支持按 `Mod+P` 或点击标题栏「打印」，直接基于分页引擎真实出纸状态拉起打印预览与系统打印对话框（`PrintDialog` 支持 `pdfjs-dist` 实时缩略图勾选、份数/范围/双面设置与「另存为 PDF」兜底），不污染用户目录。
- **主题化专业排版** — 内置 15 套专业主题（5 套常用 Markdown 排版、4 套政企红头、3 套正式文档、3 套标书），支持 `theme.json` 扩展清单与 Front Matter 公文结构（发文机关、文号、签发人、密级、主送/抄送、封面与落款）。
- **所见即所得多格式发布** — 网页预览与 PDF 共享同一份安全 HTML、`#write` DOM、主题 CSS 与固定版本 Chromium 分页运行时；DOCX 导出基于 Pandoc 与原生 Word 样式映射、真实分节、页眉页脚及高分辨率媒体捕获。
- **丰富技术媒体与开箱交互** — 原生支持 GFM 表格、任务列表、脚注、highlight.js 代码高亮（跨页分片与自动换行）、KaTeX 公式、Mermaid 流程图与安全 ECharts YAML 图表；支持全系统 `.md` / `.markdown` 文件关联、全局拖拽文件打开与非 Markdown 格式容错 Toast 提示。
- **内网安全与零留存** — 不建立用户文档或打印历史数据库，仅在浏览器 `localStorage` 保存外观与分栏偏好；所有文档和媒体均于每请求独立会话中处理，严格限制原始 HTML、内网地址访问与路径穿越。

> 当前发行版本号以上方 Release 徽章为准；仓库内版本号仅在根 `package.json` 与 `apps/desktop/package.json` 中维护，逐版变更详见 [CHANGELOG.md](CHANGELOG.md) 与 [GitHub Releases](https://github.com/TidaltoLabs/MorphDoc/releases)。

---

## Web 与桌面端能力对比

| 能力维度 | Web / Docker 部署版 | Windows 桌面版 | macOS 桌面版 |
| --- | --- | --- | --- |
| **窗口与标题栏** | 浏览器工作台 + `42px` 同构顶栏 | `titleBarStyle: "hidden"` 原生 DWM 贴边分屏与窗口控制 IPC | `titleBarStyle: "hiddenInset"` 原生红绿灯与标题栏拖拽 |
| **打开与拖拽打开** | 文件选择框 + 全局文件拖拽打开（含非 `.md` 提示） | 原生对话框、全局拖拽、`Ctrl+O/N/S`、资源管理器关联与单实例转交 | 原生对话框、全局拖拽、`⌘O/N/S`、Finder 打开方式关联 |
| **直连引擎打印** | `/api/pdf` 缓存复用 + 隐藏同源帧拉起浏览器打印（含降级） | 系统打印机枚举 + `ElectronPdfGenerator.print()` 参数化直打 | 系统打印机枚举 + `ElectronPdfGenerator.print()` 参数化直打 |
| **相对本地图片** | 不支持本地磁盘目录（支持 Data URL / 受限公网图） | 以 Markdown 所在目录为安全边界自动解析 | 以 Markdown 所在目录为安全边界自动解析 |
| **外部文件变化** | 不适用 | 窗口聚焦时提示重新加载 | 窗口聚焦时提示重新加载 |
| **自定义主题** | Compose 只读挂载 `.local/themes/` 目录 | 菜单「打开自定义主题目录」+ 热刷新 | 菜单「打开自定义主题目录」+ 热刷新 |
| **PDF / DOCX 引擎** | `@tidaltolabs/morphdoc-server` 内置 Playwright Chromium + Pandoc | Electron 内置 Chromium + 固定 Pandoc `3.9.0.2` | Electron 内置 Chromium + 固定 Pandoc `3.9.0.2` |
| **产物形态与签名** | GHCR 双架构镜像（`linux/amd64` / `linux/arm64`）与 Compose 包 | NSIS 安装包（`Setup.exe`）+ 免安装 `.zip`（未签名） | `arm64.dmg` 与 `x64.dmg`（未签名，首次打开需系统放行） |

---

## 系统架构与技术栈

MorphDoc 采用 **「公有底层基座 + 徽墨黛青同构壳层 + 极简平台集成」** 单向分层架构，严格遵循 [Storybook 设计先行（§6.5）](AGENTS.md#65-storybook-设计先行storybook-first-标准范式) 与 `.md-ui-root` / `#write` 双层样式物理隔离：

```mermaid
flowchart LR
    Brand["brand/ 品牌资产<br/>徽墨黛青深浅令牌 & 多端图标"] --> UI["packages/ui<br/>@tidaltolabs/morphdoc-ui（Storybook 基准）"]
    UI --> WebApp["apps/web<br/>同构工作台（CodeMirror 6 & 协议壳）"]
    Desktop["apps/desktop<br/>Electron 主进程（IPC & 本地安全边界）"] -. "融合标题栏 / 拖拽路径<br/>打印机枚举 & 直连打印" .-> WebApp

    WebApp -. "postMessage 与 CSS 隔离" .-> Preview["markdown-document<br/>安全渲染 & Paged.js 运行时"]
    WebApp --> WebServer["apps/server<br/>morphdoc-web-server BFF 薄壳"]
    WebServer --> EngineServer["@tidaltolabs/morphdoc-server<br/>无头 Playwright PDF & Pandoc DOCX"]
    Desktop --> LocalApp["packages/application & Electron<br/>离线 PDF 与内置 Pandoc DOCX"]
```

- **同构前端与设计系统**：React 19、TypeScript、Vite、CodeMirror 6、`pdfjs-dist`、Storybook 10（`packages/ui`）。
- **公有渲染与文档生态**：[`@tidaltolabs/markdown-document`](https://github.com/TidaltoLabs/markdown-document)、[`@tidaltolabs/markdown-docx`](https://github.com/TidaltoLabs/markdown-docx)、[`@tidaltolabs/markdown-font-pack`](https://github.com/TidaltoLabs/markdown-font-pack)、[`@tidaltolabs/markdown-echarts`](https://github.com/TidaltoLabs/markdown-echarts)、[`@tidaltolabs/morphdoc-server`](https://github.com/TidaltoLabs/morphdoc-server)（协同组件总仓：[TidaltoLabs/markdown-kit](https://github.com/TidaltoLabs/markdown-kit)）。
- **后端与桌面端**：Fastify、Electron 43、electron-builder、Zod、Vitest、Playwright。

### 项目目录

```text
apps/
  web/                  React 同构工作台（编辑器、预览 iframe 通信、PrintDialog、全局拖拽与直连打印）
  server/               Web BFF 薄壳（@tidaltolabs/morphdoc-web-server），代理前端并转发至 morphdoc-server
  desktop/              Electron 主进程（融合标题栏、打印机/拖拽/打开 IPC、ElectronPdfGenerator & 打包）
packages/
  ui/                   跨端同构 UI 组件库（@tidaltolabs/morphdoc-ui）与 Storybook 目视评审基准
  application/          仅面向 Desktop 离线能力的本地图片边界、主题注册与 DOCX 编排服务
  document-visual-diff/ PDF / DOCX 视觉回归比对工具包
brand/                  徽墨黛青深浅设计令牌（tokens.css / tokens.json）与多平台 LOGO/图标单一事实源
themes/                 14 套仓库内置主题目录（配合内置 Slate 共 15 套主题，含红头/公文/标书/Typora 风格）
deploy/                 Dockerfile（继承 morphdoc-server-full）、Compose、Nginx 与容器冒烟脚本
docs/                   架构规格（A1/A2）、决策记录（D1–D3）、里程碑（M01–M03）、审查（R1+）与发布归档
scripts/                品牌图标生成、字体包构建、覆盖率棘轮、发布归集与版本校验脚本
```

---

## Docker Compose 与 GHCR 部署

官方维护的 Release 流水线在通过双架构容器冒烟验收后，会直接向 GHCR 推送 `linux/amd64` 与 `linux/arm64` 多架构生产镜像：

```sh
docker compose -f deploy/compose.yaml up -d
```

默认访问地址：<http://localhost:8080>。端口、环境变量、自定义主题只读挂载（`.local/themes/`）、PDF 并发与超时调优见 [AIO 容器部署说明](deploy/README.md)。

如需在本地验证镜像真实 PDF/DOCX 生成与 Node 运行时指标，可运行：

```sh
pnpm run build:font-pack
docker build -f deploy/Dockerfile -t morphdoc:local .
MORPHDOC_IMAGE=morphdoc:local pnpm run verify:docker-smoke
```

---

## 本地开发与构建

要求 Node.js `>= 22`（CI、桌面打包与容器统一遵循仓库根目录 `.nvmrc` 指定版本，当前为 `26.13.1`），并使用 `pnpm`。

### 安装与启动开发模式

```sh
git clone git@github.com:TidaltoLabs/MorphDoc.git
cd MorphDoc
pnpm install

# 同时启动应用服务、Web BFF 与同构前端工作台（Web http://localhost:5173，API http://localhost:3001）
pnpm run dev

# 启动 Storybook 设计先行目视工作台（http://localhost:6006）
pnpm run storybook

# 启动 Electron 桌面端热重载调试
pnpm run desktop:dev
```

> **开发约定**：所有视觉令牌、品牌图标与跨端壳层交互改动均遵循 [Storybook 设计先行规范（AGENTS.md §6.5）](AGENTS.md#65-storybook-设计先行storybook-first-标准范式)，须先在 `brand/` 与 `packages/ui/` 完成双主题校验与目视定稿后再同步回填 `apps/web` 与 `apps/desktop`。

### 多平台桌面端打包

桌面打包脚本会自动完整构建前端运行时与内嵌共享依赖，并校验固定 Pandoc `3.9.0.2` 最小运行时（产物输出至 `apps/desktop/out/v<版本>/`）：

```sh
# 仅生成未打包桌面目录（用于快速真机调试）
pnpm run desktop:package

# 构建正式安装器 / dmg 发行包
pnpm run desktop:make              # Windows（NSIS Setup.exe 与免安装 zip）
pnpm run desktop:make:mac:arm64    # macOS Apple Silicon (arm64.dmg)
pnpm run desktop:make:mac:x64      # macOS Intel (x64.dmg)
```

### 验证与质量门禁

```sh
pnpm run ci:local        # 空白检查、依赖校验、全仓 typecheck、全仓 unit tests 与生产 build
pnpm run build:storybook # 验证 Storybook 静态原型可构建
pnpm run test:coverage   # 运行全工作区测试覆盖率并校验单向棘轮阈值
pnpm run test:e2e        # 启动真实应用栈运行 Playwright 端到端回归（含图表、公式与同构交互）
```

分支保护、三平台 CI、视觉基线与标签发布细则详见 [开发工作流与 CI/CD](docs/WORKFLOW.md)。

---

## 主题、文档媒体与安全边界

- **主题与样式扩展**：默认主题为 `GitHub`；本地开发与 Compose 可将自定义主题目录挂载至 `.local/themes/`，桌面端可在主菜单点击「打开自定义主题目录」后一键刷新生效；主题清单规范与许可登记详见 [主题开发指南](docs/THEMES.md) 与 [THIRD_PARTY / THEME_NOTICE](themes/THEME_NOTICE.md)。
- **媒体排版契约**：图片（独立成行 `![标题](地址)`）、Mermaid 与 ECharts 及其标题在分页引擎中视作不可拆分媒体块；在「导出与排版设置 → 图表与渲染」可切换 ECharts 矢量 SVG / 高清 PNG 及默认图表配色主题（同步作用于连续预览、分页预览、PDF 与 DOCX）。
- **安全与隐私原则**：零服务端文档落盘与历史数据库；Markdown 原始 HTML 经过白名单过滤且仅精确放行 KaTeX 所需 SVG/样式属性；Mermaid 运行于严格安全模式，ECharts 仅接受纯数据 YAML；本地路径防穿越及符号链接越界，远程资源阻止内网地址并限制体积与超时。

工程推进历程、最新架构交接与版本演进详见 [docs/PROGRESS.md](docs/PROGRESS.md) 与 [ROADMAP.md](ROADMAP.md)。
