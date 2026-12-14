<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo/transparent/logo-dark-2048.png"/>
    <img src="brand/logo/transparent/logo-light-2048.png" alt="MorphDoc Logo" width="200"/>
  </picture>

  # 墨呈 · MorphDoc

  **一稿多式，即写即呈**

  面向结构化 Markdown 的主题化文档创作与发布工具

  [![CI](https://github.com/TidaltoLabs/MorphDoc/actions/workflows/ci.yml/badge.svg)](https://github.com/TidaltoLabs/MorphDoc/actions/workflows/ci.yml)
  [![Release](https://img.shields.io/github/v/release/TidaltoLabs/MorphDoc?label=release)](https://github.com/TidaltoLabs/MorphDoc/releases)
  [![License](https://img.shields.io/badge/license-Apache%202.0-green.svg)](LICENSE)
  [![Platform](https://img.shields.io/badge/platform-Web%20%7C%20Windows%20%7C%20macOS-lightgrey.svg)](#web-与桌面端)
  [![Node](https://img.shields.io/badge/node-%3E%3D22-brightgreen.svg)](#本地开发)

  [快速开始](#本地开发) · [功能特性](#核心特性) · [部署指南](#docker-compose-部署) · [工程文档](docs/README.md)

</div>

---

## 核心特性

- 🎨 **主题化设计** — 15 套内置主题，支持政企红头、正式文档、标书等专业排版
- 📄 **多格式导出** — 支持 PDF 和可编辑 DOCX，预览与导出使用同一渲染引擎
- 🖼️ **丰富媒体** — 内置 Mermaid 图表、ECharts 数据可视化、公式和代码高亮
- 🔧 **多端部署** — 提供 Web/Docker 容器，以及 Windows 与 macOS 桌面客户端
- 🔒 **安全可控** — 内网部署，不保存文档历史，严格资源隔离

预览与 PDF 复用同一份安全 HTML、`#write` DOM、主题 CSS 和分页运行时，DOCX 使用同源语义文档、主题令牌和可编辑 OOXML。

当前版本以上方 Release 徽章为准（由 GitHub Release 决定）；仓库内的版本号只在根 `package.json` 中维护。

---

## 最近更新

- **Docker 镜像**：v0.6.5 的 Docker 镜像与离线部署包无法启动，已从发布页删除。请使用 Release 页面中最新版本的镜像与部署包。
- **Node.js**：开发与容器使用的 Node.js 版本由仓库根目录的 `.nvmrc` 指定（当前 26.13.1），CI 与容器镜像使用同一版本。
- **发布检查**：发布前会以真实容器生成 PDF 做启动验收；标签发布由发布门禁校验版本、发行说明与变更记录。

版本号与逐项变更见 [CHANGELOG.md](CHANGELOG.md) 与 GitHub Release。本页不写具体版本号，以免与 Release 徽章不一致。

---

## v0.6.0 核心更新

- 新增可编辑 DOCX 导出，使用固定 Pandoc、动态 Word 样式、原生分节、
  页眉页脚、页码和高分辨率 PNG 媒体管线；
- 主题 CSS 通过通用语义槽位翻译为 Word 样式，支持 15 套内置主题、
  公文结构、独立封面、代码、表格、图片、Mermaid 与 ECharts；
- 新增 CodeMirror 6 Markdown 工具栏，支持标题、行内格式、引用、列表、
  代码块、分隔线和尺寸表格；
- 产品品牌升级为“墨呈”，Windows 主程序和发行产物使用英文名
  `MorphDoc`。

## v0.5.1 主题与公文能力

- 新增政企标准红头、函件红头、企业简版红头、简报红头等 4 套红头主题，
  以及 3 套正式文档主题和 3 套标书主题；
- 正式主题可声明推荐页边距、页眉页脚、页码和页面装饰；未声明时继续使用
  16mm 默认页边距，选择正式主题时自动采用其规范参数；
- 新增公文、项目报告和标书结构化 Front Matter，支持发文机关、文号、
  签发人、密级、主送、抄送、印发信息、封面及落款等文档结构；
- 内置方正书版兼容的 Fandol 中文字体资源，统一正文、红头标题与页眉页脚
  字体，并修复红头标题居中；代码块支持按正文宽度自动换行、跨页分片，
  同时保留 `8px` 左侧内容留白；
- 内置 ECharts 与公文主题教程，并为当时的 14 套主题提供示例 Markdown；
  Desktop 发行包包含全部教程和示例，打开示例时自动切换相应主题；
- “更多”菜单按文件、教程与示例、主题管理分区；Desktop 新增
  `Ctrl+N/W/S/Shift+S` 工作流、未保存确认及跟随新路径的“另存为”，
  Web 端隐藏不适用的“另存为”。

## Web 与桌面端

| 能力 | Web / Docker | Windows Desktop |
| --- | --- | --- |
| 新建 Markdown | 支持 | 支持 |
| 打开 Markdown | 浏览器文件选择 | 原生对话框、文件关联、第二实例转交 |
| 保存文件 | 浏览器下载 | 原生保存与另存为 |
| 相对本地图片 | 默认不支持 | 以 Markdown 所在目录为安全边界 |
| 文档内锚点 | 当前预览定位 | 当前预览定位 |
| HTTP/HTTPS 链接 | 浏览器新窗口 | 系统默认浏览器 |
| 本地文件链接 | 不执行 | 相对、绝对路径及 `file:` URI 均可尝试打开 |
| 多文件 | 当前浏览器文档 | 多窗口、同一文件单例 |
| 外部文件变化 | 不适用 | 窗口聚焦时提示重新加载 |
| 远程图片 | 服务端受限下载并内嵌 | 应用服务受限下载并内嵌 |
| 自定义主题 | Compose 只读挂载目录 | “更多 → 打开自定义主题目录” |
| PDF 引擎 | 固定版本 Playwright Chromium | Electron 自带 Chromium |
| DOCX 引擎 | 固定版本 Pandoc | 内置固定版本 Pandoc |

macOS 桌面版以 dmg 发布，分别提供 arm64 与 x64 两份安装包，目前未签名。上表的桌面行为以 Windows 版为准，macOS 版的交互行为尚未逐项验收。

Web 端不提供本地素材目录能力。需要包含本地相对资源的文档时，请使用
Desktop；Web 端可使用 Base64/Data URL 或受限公网图片。

## 渲染架构

```mermaid
flowchart LR
    A["Markdown 与受限资源"] --> B["markdown-document 安全渲染"]
    B --> C["统一 #write HTML"]
    D["主题 CSS 与导出配置"] --> C
    C --> E["DocumentPreviewRuntime 双模式运行时"]
    E --> F["连续预览"]
    E --> G["快速分页预览"]
    E --> H["morphdoc-server Playwright Chromium"]
    E --> I["Electron Chromium"]
    H --> J["Web PDF"]
    I --> K["Desktop PDF"]
```

连续预览适合高频编辑；快速预览提供客户端分页反馈；精确预览直接展示
服务端生成的 PDF，是 Web 最终分页的权威结果。桌面 PDF 复用相同分页
载荷和运行时。

## 项目目录

```text
apps/
  web/                  React 编辑、设置、连续/分页预览（含 preview-protocol）与浏览器文件操作
  server/               Web BFF 薄壳（@tidaltolabs/morphdoc-web-server），全量代理至 @tidaltolabs/morphdoc-server
  desktop/              Electron 主进程、IPC、原生文件，以及 Windows 与 macOS 打包
packages/
  ui/                   Web 与 Desktop 同构 UI 设计系统（@tidaltolabs/morphdoc-ui）及 Storybook 目视评审基准
  application/          仅面向 Desktop 离线使用的本地图片边界、主题注册与 DOCX 编排服务
  document-visual-diff/ PDF / DOCX 视觉对比工具包
brand/                  徽墨黛青深浅设计令牌（tokens.css/json）与全平台品牌图标资产
themes/                 内置主题与主题清单
deploy/                 Dockerfile、Compose、Nginx 和部署文档
docs/                   项目进度、里程碑与主题开发说明
scripts/                字体包构建、质量门禁与发布脚本
.local/themes/          本地开发和 Compose 自定义主题目录
```

包依赖保持单向：`@tidaltolabs/markdown-document`、`@tidaltolabs/markdown-docx`、`@tidaltolabs/markdown-font-pack` 与 `@tidaltolabs/markdown-echarts` 提供通用核心与无状态运行时；`@tidaltolabs/morphdoc-server` 提供无头 PDF / DOCX / 主题与文档渲染 HTTP 引擎；三个 `apps/*` 只负责平台界面、传输、链接动作与宿主集成（其中 `application` 仅服务 `desktop` 离线能力）。

各包的目录和用法：

- [ui](packages/ui)
- [application](packages/application/README.md)
- [markdown-document](https://github.com/TidaltoLabs/markdown-document)
- [markdown-docx](https://github.com/TidaltoLabs/markdown-docx)
- [markdown-font-pack](https://github.com/TidaltoLabs/markdown-font-pack)
- [markdown-echarts](https://github.com/TidaltoLabs/markdown-echarts)
- [morphdoc-server](https://github.com/TidaltoLabs/morphdoc-server)

## 本地开发

要求 Node.js 22 或更高版本；推荐使用仓库根目录 `.nvmrc` 指定的版本（当前 26.13.1，与 CI 和容器镜像一致）。

图表运行库由 pnpm 从 npm 安装，版本由锁文件固定。

```text
git clone git@github.com:TidaltoLabs/MorphDoc.git
cd MorphDoc
pnpm install
pnpm run dev
pnpm run storybook
```

默认地址：

- Web：http://localhost:5173
- API：http://localhost:3001
- 健康检查：http://localhost:3001/api/health

### 通用渲染包源码联调

所有通用的 Markdown 与文档渲染组件仓库（`markdown-echarts`、`markdown-themes`、`markdown-stream`、`markdown-block-styler`、`paging-engine`、`paging-pdf`）已统一迁出至独立的生态协同总仓 [TidaltoLabs/markdown-kit](https://github.com/TidaltoLabs/markdown-kit)。

如需对底层组件进行多仓源码联调或批量校验，请在独立目录克隆该总仓：

```sh
git clone --recursive git@github.com:TidaltoLabs/markdown-kit.git
cd markdown-kit
pnpm run status
pnpm run check --repo paging-engine --install
```

MorphDoc 正式构建直接从 `pnpm-lock.yaml` 安装已发布的 npm 包，不再挂载 `submodules/`。仓库与 npm 包的对应关系见 [A1 通用渲染包设计](docs/architecture/A1-rendering-packages.md)。

桌面端开发：

```text
pnpm run desktop:dev
```

桌面端目录包和 Windows 安装包：

```text
pnpm run desktop:package
pnpm --filter @tidaltolabs/morphdoc-desktop run make
```

macOS 安装包（dmg）分别构建 arm64 与 x64：

```text
pnpm run desktop:make:mac:arm64
pnpm run desktop:make:mac:x64
```

桌面 `package` 和 `make` 会先完整重建内嵌 Web 及全部共享依赖，再准备并
校验固定 Pandoc `3.9.0.2` 最小运行时，不能复用陈旧的
`apps/web/dist`。产物位于 `apps/desktop/out/v<版本>/`。
正式安装包命名为 `MorphDoc-<版本>-x86_64-Setup.exe`，同时生成免安装 ZIP；当前发行包
未配置代码签名。

## 文档与媒体

Markdown 支持 Front Matter、表格、任务列表、脚注、highlight.js、
KaTeX、Mermaid 和安全的 ECharts YAML 围栏。

独立一行的 `![标题](地址)` 会生成带标题的图片块。分页引擎将图片、
Mermaid、ECharts 及其紧邻标题视为不可拆分媒体块，并按文档顺序串行
计算。图片的缩放基准是原图先收缩到内容限宽后的高度；需要回填上一页时
只缩放媒体内容，不缩放标题。这样可利用接近可容纳的页尾空白，同时避免
跨页、重复重排和后续媒体顺序变化。

ECharts 围栏语法、支持系列和安全边界详见
[markdown-echarts 包文档](https://github.com/TidaltoLabs/markdown-echarts/blob/v0.4.0/docs/USAGE.md)。
在「导出设置 → ECharts 图表」可选择 SVG 矢量图或 PNG 静态图。默认使用 SVG，
连续预览、分页预览和 PDF 共用该设置。
同一区域可以选择 ECharts 默认主题。旧配置沿用亮色。省略 `theme` 或使用
`theme: document` 的围栏会跟随此设置，显式指定的主题优先。主题选择同时应用于预览、PDF 和 DOCX。

## 主题

仓库内置 5 套 Markdown 排版风格主题、4 套红头主题、3 套正式文档主题和
3 套标书主题，默认使用 GitHub。主题由版本化
`theme.json` 清单、主体 CSS、可选基础 CSS、打印 CSS 和资源组成。

- 本地开发与 Compose：将主题目录放入 `.local/themes/`；
- Desktop：从“更多 → 打开自定义主题目录”打开实际安装目录，再放入主题；
- 主题格式、安全限制和资源引用详见[主题开发指南](docs/THEMES.md)。

Compose 会把 `.local/themes` 只读挂载到容器。主题导入脚本只用于
刷新本地开发副本：

```text
pnpm run theme:import-typora
```

## Docker Compose 部署

```text
docker compose -f deploy/compose.yaml up --build -d
```

默认访问 http://localhost:8080。端口、镜像、主题挂载、PDF 并发和超时
配置详见 [AIO 容器部署说明](deploy/README.md)。离线环境请使用 Release 页面中的离线部署包，步骤见该文档的“离线部署包”一节。

发布前或排查镜像问题时，运行 `pnpm run verify:docker-smoke`。它会以 Compose 相同的参数启动
`MORPHDOC_IMAGE` 指定的镜像（默认 `morphdoc:local`），检查运行时 Node 版本、健康检查与真实
PDF 生成。只构建成功并不代表镜像可用。需要 Docker 引擎已启动；在 Apple Silicon 上验证 amd64
镜像时，先设置 `DOCKER_DEFAULT_PLATFORM=linux/amd64`。

## 验证

```text
pnpm test
pnpm run typecheck
pnpm run build
git diff --check
```

以上检查可通过 `pnpm run ci:local` 一次执行，与 CI 保持一致。分支协作、
持续集成、发布流程与分支保护详见[开发工作流文档](docs/WORKFLOW.md)。

涉及分页或 PDF 的改动还应使用包含中文、长表格、代码、公式、图片、
Mermaid、ECharts 和分页边界的示例完成 Web、Compose 与 Desktop 端到端
验证，并检查 PDF 页面渲染结果。

## 安全与隐私

- 不建立 Markdown、图片或 PDF 历史数据库；
- 文档和资源只在当前请求或当前桌面会话中处理；
- Markdown 原始 HTML 不执行，输出经过白名单过滤；
- Mermaid 使用严格安全模式，ECharts 只接受受限纯数据 YAML；
- 本地资源阻止路径穿越和符号链接越界；
- 远程资源阻止内网地址，并限制数量、单文件大小、总大小和超时；
- PDF 页面阻止未授权外部网络访问。

当前实现与交接状态详见 [docs/PROGRESS.md](docs/PROGRESS.md)。
