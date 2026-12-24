# 变更日志

本文档记录 MorphDoc（原 Markdown PDF 导出器）的重要版本变更。

格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循
[Semantic Versioning](https://semver.org/lang/zh-CN/)。发布时以对应版本章节作为
GitHub Release 页面正文的基础；构建产物、校验和及详细验收记录可继续写入
`docs/releases/v<version>.md`。

## [Unreleased]

## [0.10.0] - 2026-12-24

### 新增

- 完成 M05 安全 HTML 渲染、8 类 Markdown ↔ HTML 混合嵌套、GitHub README 保真适配与方案 C DOCX 分级路由（`rawHtml`、`detailsMode`、`htmlMode`），全工作区切换并锁定 `markdown-kit@0.9.0` 与 `morphdoc-server@0.9.0`（容器基座 `ghcr.io/tidaltolabs/morphdoc-server:0.9.0-full`）([#57](https://github.com/TidaltoLabs/MorphDoc/pull/57))
- 补齐全栈单元测试、Pandoc `3.9.0.2` 三模式回归与三平台 Playwright 安全 HTML 浏览器端到端门禁，清理本地孵化包 `packages/markdown-html/` 与重复桥接实现 ([#57](https://github.com/TidaltoLabs/MorphDoc/pull/57))

### 修复

- 修复 `apps/desktop/scripts/build-main.mjs` 打包 `css-tree` 动态 JSON `require` 导致的 Electron 三平台启动崩溃，并修正 `preview.spec.ts` 与 `html-rendering.spec.ts` 选择器回归 ([#57](https://github.com/TidaltoLabs/MorphDoc/pull/57))


## [0.9.4] - 2026-12-21

### 修复

- 修复桌面端双面打印失效及打印参数被异步重置问题 ([#55](https://github.com/TidaltoLabs/MorphDoc/pull/55))


## [0.9.3] - 2026-12-19

### 变更

- 升级 markdown-kit 与 morphdoc-server 至 0.8.2 并收编重复代码 ([#53](https://github.com/TidaltoLabs/MorphDoc/pull/53))


## [0.9.2] - 2026-12-18

### 修复

- 修复编辑与预览同步滚动失效及底端截断问题 ([#51](https://github.com/TidaltoLabs/MorphDoc/pull/51))


## [0.9.1] - 2026-12-17

### 性能优化

- 优化 `FloatingDropletPanel`（文档大纲与围栏块直达悬浮面板）展开与收起流畅度：移除 SVG 三级滤镜、`backdrop-filter` 与 `clip-path` 逐帧重绘，改为纯 GPU 合成层 `transform + opacity` 动画并同步修复 E2E 悬停点击竞态 ([#49](https://github.com/TidaltoLabs/MorphDoc/pull/49))

### 变更

- 优化 CI 与发版流水线：移除 `main` 分支重复 `push` 触发、新增 `Detect E2E Scope` 变更门控（纯文档/发版 PR 秒级放行）并启用 E2E 文件级双并发 ([#48](https://github.com/TidaltoLabs/MorphDoc/pull/48))


## [0.9.0] - 2026-12-16

### 新增

- 实现 M04 工作台效率升级、四大可视化工作室与跨平台 CI 基线 ([#46](https://github.com/TidaltoLabs/MorphDoc/pull/46))


## [0.8.1] - 2026-12-15

### 修复

- 修复文件拖拽至预览 `<iframe>` 上方时未弹出全局遮罩而直接打开文件或显示禁用符号的问题，使整窗（含预览画卷）统一接管 `.md`/`.markdown` 拖拽打开与非 Markdown 报错提示。
- 修复编辑区展开时格式工具栏「标题」下拉与「表格」10×10 网格被折叠容器裁切的问题，改用 `.md-ui-root` 视口级 Portal 定位并补全全部 7 项标题选项一次性展开、保持插入后编辑器焦点、补充「正文（清除标题）」与独立围栏代码块命令，以及实时刷新撤销/重做按钮状态。

### 变更

- 完善工程化规约与文档索引体系，新增跨平台 `pnpm run docs:check` 文档一致性门禁并将 `pnpm run build:storybook` 并入本地与 CI `Build` 流水线。
- 更新 `README.md` 顶部 LOGO 与主视觉大图为 GitHub 原生明暗主题后缀写法（`#gh-light-mode-only` / `#gh-dark-mode-only`），修复站内切换主题时的适配问题。


## [0.8.0] - 2026-12-15

### 新增

- 建立 `brand/` 多端品牌视觉资产与「徽墨黛青」深浅双套设计令牌（宣纸素笺浅色 / 端砚松烟深色），打造 `@tidaltolabs/morphdoc-ui` 同构组件库及 Storybook 目视评审基准，并确立「Storybook 设计先行」工程规范。
- 全面升级为「预览优先」同构工作台：支持 macOS `hiddenInset` / Windows `hidden` `42px` 跨端融合标题栏、湿润墨柱悬浮窄轨（`LiquidRail`）、一键切换液态水滴玻璃动效与省电降级态，并持久化明暗主题、动效模式及分栏比例。
- 强化物理画布与编辑协同体验：支持拖拽调宽且守住右侧预览区 `>= 40%` 底线、CodeMirror 6 自动换行、固定物理纸张宽度与视窗中线居中对齐、选择/手型拖拽工具切换、`Ctrl/⌘ + 滚轮` 与捏合缩放，以及多级菜单视窗边界自适应收敛。
- 新增 Web 与 Desktop 双端 PDF 分页引擎直连打印与 `PrintDialog` 打印预览弹窗（`Mod+P`）：左侧基于 `pdfjs-dist` 渲染分页缩略图并支持选页，右侧集成系统打印机枚举、份数/范围/色彩/双面设置、只读排版摘要及「另存为 PDF」兜底。
- 完善全系统 `.md` / `.markdown` 文件关联登记，新增全局文件拖拽打开交互、`FileDropOverlay` 全局遮罩及非 Markdown 误拖错误 Toast 兜底。
- 全面重写产品首页 `README.md`，接入自适应明暗「悬滴舒卷」LOGO、五组双主题/核心工作流实机高清截图、三端能力矩阵与 `R2` 全库一致性冻结基线审计。

### 变更

- 将全部内部渲染、字体包与导出底层模块剥离迁出至 `TidaltoLabs/markdown-kit` 与 `@tidaltolabs/morphdoc-server@0.5.0`，全仓收口为「公有生态底座 + 同构产品外壳」极简分层架构。
- `@tidaltolabs/morphdoc-web-server`（`apps/server`）全面代理至 `@tidaltolabs/morphdoc-server@0.5.0`；`deploy/Dockerfile` 运行层直接继承双架构全功能基座 `ghcr.io/tidaltolabs/morphdoc-server:0.5.0-full`，Release 流水线切换为双架构镜像直接推送 `ghcr.io/tidaltolabs/morphdoc`（正式版同时发布 `:0.8.0` 与 `:latest`）。


## [0.8.0-beta.3] - 2026-12-15

### 新增

- 构建 `brand/` 跨端品牌资产与「徽墨黛青」深浅双套设计令牌，落地 `@tidaltolabs/morphdoc-ui` 同构组件库及 Storybook 目视原型基准，并确立「Storybook 设计先行」开发规范。
- 全面升级为「预览优先」同构工作台：支持 `42px` 跨端融合标题栏（macOS `hiddenInset` / Windows `hidden` 窗口控制 IPC）、悬浮湿润墨柱 `LiquidRail`、一键切换「液态水滴玻璃」与省电降级态，以及持久化深浅主题与分栏比例。
- 升级分栏与排版物理画布：支持拖拽调节编辑/预览分栏并守住右侧预览区 `>= 40%` 宽度底线、CodeMirror 自动换行、固定物理纸张宽度（不随视口压缩）与视窗中线居中对齐、底部手型拖拽/文本选择工具切换，以及多级悬浮菜单边界自适应收敛。
- 新增 PDF 分页引擎直连打印与 `PrintDialog` 打印预览弹窗（Web/Desktop 共用 `Mod+P` 与标题栏入口）：左侧基于 `pdfjs-dist` 展示真实分页缩略图与选页、右侧支持系统打印机枚举、份数/页码范围/色彩/双面参数设置、只读排版摘要直达调整与「另存为 PDF」兜底。
- 完善跨系统 Markdown（`.md` / `.markdown`）文件关联登记，新增 Web 与 Desktop 全局拖拽打开文件交互、`FileDropOverlay` 全局遮罩及非 Markdown 文件误拖错误 Toast 兜底。

### 变更

- 同步迁移 Playwright 同构工作台端到端测试用例，将 `@tidaltolabs/morphdoc-ui` 纳入根包测试与覆盖率单向棘轮基线。


## [0.8.0-beta.2] - 2026-12-11

### 变更

- 删除 4 个已彻底沉淀至独立生态包的冗余内部工作区（`core`、`preview-engine`、`font-pack-registry`、`font-pack-builder`），全仓库正式包结构收口为“公有底层基座 + 极简平台外壳”。
- `apps/web` 直接消费 `@tidaltolabs/markdown-document@0.2.0/browser` 的 `DocumentPreviewRuntime` / `PagedDocumentRuntime` 与 `@tidaltolabs/markdown-docx@0.1.1/browser` 媒体捕获引擎，仅在 `apps/web/src/preview-protocol.ts` 保留 MorphDoc 专属 iframe `postMessage` 协议与查询参数解析。
- `@tidaltolabs/morphdoc-web-server`（`apps/server`）解除对 `@tidaltolabs/morphdoc-application` 的依赖，主题清单/CSS/资源、字体包与 Markdown 结构化渲染均经 `MorphdocEngineClient` 统一代理至 `@tidaltolabs/morphdoc-server@0.5.0`；`packages/application` 仅保留供 `apps/desktop` 离线运行使用。
- 字体包构建脚本与登记表能力全面切换至 `@tidaltolabs/markdown-font-pack@0.1.0`。
- `deploy/Dockerfile`、`deploy/compose.yaml` 升级至全功能双架构基座 `ghcr.io/tidaltolabs/morphdoc-server:0.5.0-full`，Web 运行层不再复制任何 `packages/*` 编译产物。

## [0.8.0-beta.1] - 2026-12-10

### 新增

- 将 Web 服务壳更名为 `@tidaltolabs/morphdoc-web-server`，通过 `MorphdocEngineClient` 复用 `@tidaltolabs/morphdoc-server@0.4.1`（支持 `ENGINE_SERVER_URL` 转发与本地回环按需懒启动两种运行模式），对外保持 100% 既有 HTTP API 与响应头契约不变。
- `deploy/Dockerfile` 运行层直接继承官方双架构全功能基座 `ghcr.io/tidaltolabs/morphdoc-server:0.4.1-full`，应用目录迁至 `/opt/morphdoc`，内置字体包 TTF 自动注册至系统 fontconfig；Release 工作流改为双架构镜像直接推送 `ghcr.io/tidaltolabs/morphdoc`（移除 `.tar.gz` 离线镜像归档）。

### 变更

- 删除 4 个已被公共生态包完全替代的工作区内部包（`semantic-document`、`renderer`、`docx-theme-engine`、`docx-engine`），`core`、`preview-engine`、`application`、`font-pack-builder`、`desktop` 全面切换至 `@tidaltolabs/markdown-document@0.1.1` 与 `@tidaltolabs/markdown-docx@0.1.0`。
- 从 `@tidaltolabs/morphdoc-web-server` 剥离 Playwright、`@tidaltolabs/paging-pdf` 及浏览器内联采集代码，桌面端保留本地离线 Electron PDF 与 Pandoc DOCX 导出。
- 将公用子模块迁出至 markdown-kit 总仓 ([#38](https://github.com/TidaltoLabs/MorphDoc/pull/38))
- 接入 markdown-stream/markdown-block-styler 0.1.0 并升级 markdown-echarts 至 0.5.3 ([#37](https://github.com/TidaltoLabs/MorphDoc/pull/37))


## [0.7.1] - 2026-12-06

### 变更

- 将图表运行库及图表源码子模块同步到 `@tidaltolabs/markdown-echarts@0.5.1`。工作区定向覆盖分页 ECharts 适配器 `0.2.2` 的传递依赖，预览、分页与 PDF 共用同一个严格统计运行库实例。
- 接入按实际图表高度计算 CSS 百分比和 `px` 网格边距的上游修复，图表布局入口在标题和图例处留出所需空间。

## [0.7.0] - 2026-12-05

### 变更

- 接入 `@tidaltolabs/markdown-echarts@0.5.0` 的严格统计契约。分页核心与三个 Markdown 适配器统一到 `0.2.2`，同步锁文件和图表、分页源码指针。
- 预览、分页与 PDF 通过同一公开渲染入口派生完整图表统计。现有 Markdown 围栏、主题选择和 SVG／PNG 导出选项可继续使用。


## [0.6.11] - 2026-12-05

### 修复

- 修复 Electron 在同一进程先导出 SVG 再导出 PNG 时的图表编码超时。
- macOS Finder 的「打开方式」支持用 MorphDoc 打开 `.md` 和 `.markdown`。

### 变更

- 更新图表运行库至 `@tidaltolabs/markdown-echarts@0.4.2`，分页核心与三个 Markdown 适配器统一更新到 `0.2.1`，并同步两个源码子模块与锁文件。


## [0.6.10] - 2026-12-05

### 新增

- 「导出设置 → ECharts 图表」新增默认主题选择，主题清单来自 `markdown-echarts`。旧配置使用亮色，围栏显式指定的主题优先。连续预览、分页预览及 Web、桌面端的 PDF 与 DOCX 共用这项设置。
- 新增 Slate 文档主题及内置示例，共提供 15 套文档主题。

### 变更

- 补记 MorphDoc 历史验收与归档 ([#30](https://github.com/TidaltoLabs/MorphDoc/pull/30))


## [0.6.9] - 2026-12-05

### 变更

- 接入三个独立仓库的 21 个主题、分页和 PDF npm 包。正式构建从锁文件安装，三个平级子模块固定源码联调版本。 ([#28](https://github.com/TidaltoLabs/MorphDoc/pull/28))
- Mermaid、ECharts 和普通图片共享分页媒体注册机制。保留原有主题、默认 SVG、可选 PNG 和 Web、桌面导出的现有行为。
- MorphDoc 工作区允许 `@tidaltolabs/*` 自有包发布后立即安装，第三方依赖沿用 pnpm 默认发布年龄门禁。

## [0.6.8] - 2026-12-04

### 新增

- 导出设置新增 ECharts 静态 PNG 选项，应用于连续预览、分页预览以及 Web 和桌面 PDF。默认输出 SVG。

### 变更

- 图表运行库切换为 npm 上的 `@tidaltolabs/markdown-echarts@0.4.0`，ECharts 围栏可直接使用内置主题。源码构建从锁文件安装图表运行库。
- 迁移到 TidaltoLabs 组织并统一工作区包名 ([#25](https://github.com/TidaltoLabs/MorphDoc/pull/25))
- 仓库迁移后将徽章与对比链接更新到 TidaltoLabs 组织 ([#24](https://github.com/TidaltoLabs/MorphDoc/pull/24))


## [0.6.7] - 2026-11-27

### 修复

- 修复 Paged.js 分页接缝导致的表格重复、空页与标题孤立 ([#22](https://github.com/TidaltoLabs/MorphDoc/pull/22))

### 变更

- 记录阶段收尾状态、分支与镜像清理结果 ([#21](https://github.com/TidaltoLabs/MorphDoc/pull/21))
- 同步 Node 版本、平台说明、发版流程与进度文档 ([#20](https://github.com/TidaltoLabs/MorphDoc/pull/20))
- 发布 Prepare 接入发布门禁 ([#19](https://github.com/TidaltoLabs/MorphDoc/pull/19))


## [0.6.6] - 2026-11-21

### 修复

- 锁定 Node.js 26.13.1 并增加镜像冒烟验收 ([#16](https://github.com/TidaltoLabs/MorphDoc/pull/16))

### 变更

- 将 CI 与发布基线升级到 Node 26，并使用 node24 运行时的 action ([#14](https://github.com/TidaltoLabs/MorphDoc/pull/14))

### 其他变更

- 容器运行时基础镜像升级到 Node 26，并修复两个既有启动缺陷 ([#15](https://github.com/TidaltoLabs/MorphDoc/pull/15))

## [0.6.5] - 2026-11-20

### 新增

- 版本号同步时生成 CHANGELOG 与发行说明骨架 ([#6](https://github.com/TidaltoLabs/MorphDoc/pull/6))

### 修复

- 折叠块的去除只匹配完整结构，不误删人工段落 ([#10](https://github.com/TidaltoLabs/MorphDoc/pull/10))
- 发行说明末尾只保留一个换行 ([#9](https://github.com/TidaltoLabs/MorphDoc/pull/9))
- 发行说明的占位检查忽略折叠的提交正文 ([#8](https://github.com/TidaltoLabs/MorphDoc/pull/8))
- 修复渲染器与公式显示的已知缺陷并补充回归测试 ([#2](https://github.com/TidaltoLabs/MorphDoc/pull/2))

### 变更

- 临时仓库的 git 身份改为 TidaltoLabs ([#7](https://github.com/TidaltoLabs/MorphDoc/pull/7))
- 统一版本号来源并建立版本校验 ([#5](https://github.com/TidaltoLabs/MorphDoc/pull/5))
- 增加常驻的 Actionlint 检查 ([#4](https://github.com/TidaltoLabs/MorphDoc/pull/4))
- Release 以版本标签为唯一触发器并改用手动演练 ([#3](https://github.com/TidaltoLabs/MorphDoc/pull/3))
- 建立 CI/CD 流水线与测试体系 ([#1](https://github.com/TidaltoLabs/MorphDoc/pull/1))


## [0.6.4] - 2026-08-26

### 新增

- 桌面端新增 macOS 打包能力：`electron-builder` 增加独立 `mac` 配置块，产出
  `dmg`，按 arm64、x64 分别单独构建，不产出 universal 包（内置完整
  Chromium/Electron 与固定版本 Pandoc，合并双架构会让单包体积翻倍）。
- Pandoc 运行时清单新增 `darwin/arm64`、`darwin/x64` 两个官方发行项及独立
  许可证文件来源（macOS 官方 zip 本身不随附许可证文本）；桌面 Pandoc 候选
  路径与 `prepare-pandoc-runtime.mjs` 均已泛化为按 `--platform`/`--arch`
  参数选取目标，不再只认 Windows x64。

### 修复

- 修复 `apps/desktop/scripts/prepare-pandoc-runtime.mjs` 解压内置 Pandoc 时
  未保留 Unix 可执行权限位的问题（`unzipSync` 不保留压缩包内的权限信息），
  macOS/Linux 上解压出的二进制此前无法直接执行。
- 修复根 `package.json` 中 `build:web-runtime`、`dev`、`desktop:dev` 三个
  脚本的构建顺序错误：`@tidaltolabs/morphdoc-application` 依赖
  `@tidaltolabs/morphdoc-preview-engine`，但被排在其构建之前，在没有历史 `dist/`
  残留的全新环境（如全新克隆 + 全新 `pnpm install`）中会导致类型解析失败。
- 修正 `AGENTS.md` 中硬编码的 Windows 绝对路径与强制 PowerShell 语法，改为
  按当前 Shell 与仓库实际位置自适应。
- 修正测试用例 `packages/docx-engine/tests/pandoc-runtime.test.ts` 中硬编码
  反斜杠路径分隔符的断言，避免该测试仅能在 Windows 宿主上通过。

### 验证

- `docx-engine` 包 15 个测试文件、93 项测试通过；类型检查通过。
- 本机 macOS（Apple Silicon）实测：`pnpm run package:mac:arm64` 全链路成功，
  内置 darwin-arm64 版 Pandoc 3.9.0.2 完成下载、哈希校验与真实 DOCX 冒烟
  转换；未打包应用（`--dir`）可正常启动，主进程/渲染进程/GPU 进程/网络
  服务进程均稳定运行，AppleScript 可正常触发退出。实际截图确认窗口、
  macOS 原生菜单栏、Markdown 编辑器工具栏、中文字体与实时预览（标题、
  任务列表、表格、行内公式、引用块）均渲染正常。
- 补跑跳过真实语料依赖的全部工作区测试与全项目类型检查、生产构建均
  通过；`test:docx-real-world-corpus` 与 `test:docx-release-gate-suites`
  依赖 Git 忽略的真实客户文档语料（`tmp/`），本机没有该目录，这两步
  在当前环境下无法验证，留待接入真实语料的机器上执行。

### 兼容与部署

- 本版本仅完成开发基础设施与验证，未构建正式发行文件：没有产出真实签名
  的 dmg、没有重新构建 Windows 安装包，也没有重新构建 Docker 镜像；正式
  macOS 发行产物、Windows/Docker 同步验证留待后续门禁阶段完成后一并发布。

## [0.6.2] - 2026-08-26

### 修复

- 修复真实长文档中表格分页后的列宽、偏移和行样式丢失，冻结逻辑表格列轨并将
  打印几何稳定传递到 Paged.js 分片。
- 修复 Markdown 表格中 `<br>` 变体、连续换行、实体和行内代码的 DOCX 翻译，
  避免换行逃逸到目标单元格段落之外。
- 修复全 JSON 围栏缩进、表格末行对齐、代码高亮和行内代码连续性。
- 改进 PDF 文本流排序和数值范围归一化，减少窄字符重叠、跨视觉行破折号及重复
  表头映射造成的视觉比较误报。

### 验证

- 合成基线与真实文档样本A两套严格门禁为 `280/280`，真实文档样本C为
  `140/140`。
- 真实文档样本B残余误报为 `6/115`（`5.22%`），均核查为重复表头自动对齐或
  取样错配，基础设施错误为 0。
- 全项目测试、类型检查、生产构建、正式 Docker、内置字体 NSIS/ZIP 和离线发行
  归集通过。

### 发行与兼容性

- Desktop 安装器、免安装 ZIP 与 Docker 镜像统一为 0.6.2。
- Docker 继续内置固定 Chromium、Pandoc 3.9.0.2 和受校验字体包；Desktop
  继续直接内置 Serif、Sans、Mono 字体，无需安装系统字体。
- Windows 安装器尚未进行 Authenticode 签名，公开分发前需要完成签名。

## [0.6.1] - 2026-08-04

### 修复

- 重构通用 CSS 到 WordprocessingML 翻译链，统一字体、字号、行距、段距、缩进、
  边框、底纹、表格、引用和代码样式。
- 修复字体实际嵌入、中文标点字距、精确行距、打印媒体环境和 Markdown 行内代码
  连续性问题。

### 验证

- 建立 14 套主题 × 两个方向 × 五组页边距的 140 场景视觉矩阵，`140/140`
  全部通过。
- 四套独立封面执行 Chromium、Word、WPS 整页严格门禁，正文执行与物理分页无关
  的语义块门禁。
- 源码服务、Docker Web API 和实际安装 Desktop 三条生产 DOCX 导出链通过。

### 发行与兼容性

- Serif、Sans、Mono 三套字体直接内置于 Desktop 安装器和免安装 ZIP，不再发布
  独立字体安装器或字体 ZIP。
- Docker 内置固定 Chromium、Pandoc 3.9.0.2 和三套正式字体包。

## [0.6.0] - 2026-08-02

### 新增

- 新增原生可编辑 DOCX 导出，支持 Microsoft Word 与 WPS，并保留纸张、页边距、
  字体、段落、标题、代码块、表格、媒体、封面、页眉页脚和页码配置。
- 建立通用主题到 DOCX 样式翻译引擎，覆盖 14 套内置主题。
- 新增可扩展 Markdown 工具栏，支持标题、强调、代码、引用、列表、任务列表、
  分隔线及 M×N 表格。
- PDF 与 DOCX 统一收口至“导出”菜单，并提供生成进度提示。

### 变更

- 产品更名为“墨呈”，英文名 MorphDoc，并保留原 NSIS 安装身份以支持覆盖升级。
- Desktop 内置固定 Pandoc 3.9.0.2；Docker 内置 Chromium、Pandoc 和正式字体，
  支持完全离线部署。
- 正式字体资产改由仓库固定目录管理（公开版已取消 Git LFS），发行产物统一归集到 `release/v<version>/`。

### 修复

- 修复精确预览放大后的右侧留白、保存与导出默认路径、Desktop DOCX 媒体捕获
  超时及品牌迁移后的安装目录问题。

## [0.5.1] - 2026-07-29

### 新增

- 新增 4 套红头、3 套正式文档和 3 套标书主题，内置主题总数增至 14 套。
- 支持主题推荐页边距、页面装饰、页眉页脚、页码和结构化公文、报告及标书
  Front Matter。
- 内置 Fandol 中文字体、两份教程和 14 份主题示例。
- Desktop 增加新建、保存、另存为快捷键和未保存确认；另存为后跟随新路径。

### 修复

- 修复红头标题居中、正式文档字体、代码块长内容越界和大型代码块跨页留白。
- Docker Web 镜像补齐 `samples` 目录。

### 兼容性

- 未声明主题推荐设置的主题继续使用原有 16mm 默认页边距。

## [0.5.0] - 2026-07-28

### 新增

- 新增共享 Preview Engine，统一 Web 连续预览、快速分页、Playwright PDF 与
  Electron PDF 渲染链路。
- 新增连续预览和修改位置之后的增量分页，支持稳定前缀复用。
- Desktop 支持多窗口、同文件单例、本地路径与 Markdown 链接，以及聚焦时检测
  外部文件变化。
- Web 统一处理文档锚点和 HTTP/HTTPS 外链。

### 变更

- 内置主题统一为 GitHub、Pixyll、Whitey 和 Clean。
- Windows 安装包统一使用 NSIS，并提供免安装 ZIP。

### 修复

- 修复连续预览双滚动条、ECharts 尺寸、PDF 本地链接、围栏代码块样式和发行包
  复用陈旧 Web 构建产物的问题。

## [0.4.5] - 2026-07-28

### 新增

- Web 与 Desktop 支持新建和保存 Markdown；Desktop 增加 `.md`、`.markdown`
  文件关联、单实例系统打开、自定义主题目录和窗口状态恢复。
- 新文档可按一级标题或首行生成合法文件名，并直接导出 PDF。

### 变更

- 图片、Mermaid 和 ECharts 改为按文档顺序串行执行媒体分页回填，每个媒体元素
  至多重排一次，并保持标题原尺寸。
- Web 取消本地素材目录入口。

## [0.4.4] - 2026-07-27

### 变更

- Desktop 发行包仅保留简体中文和英文语言资源，显著缩减目录版、安装包和 ZIP
  体积，同时保留 Chromium 图形与软件渲染后备组件。

## [0.4.3] - 2026-07-27

### 变更

- Windows Desktop 从 Squirrel 迁移到标准 NSIS 安装向导，支持安装范围和安装目录
  选择。
- 安装包改用英文、无空格、包含版本与平台的文件名，并继续提供免安装 ZIP。

## [0.4.2] - 2026-07-27

### 变更

- 移除 Windows Desktop 原生应用菜单栏，使应用内容直接位于系统标题栏下方。
- 此版本仅更新 Desktop，Web 与 Docker Compose 继续保持 0.4.1。

## [0.4.1] - 2026-07-27

### 新增

- 支持 Web 素材目录、Desktop 同目录资源和受限公网图片下载。
- 支持图片标题、图片整块分页以及超高图片在单页内容区内自适应缩放。

### 修复

- 修复本地与网络图片的资源解析、自然尺寸解码和 PDF 分页边界问题。

## [0.4.0] - 2026-07-27

### 新增

- 首次发布 Electron Windows Desktop，复用与 Web 相同的渲染和 PDF 核心。
- 支持桌面 Markdown 文件选择、原生保存和离线 PDF 导出。

### 修复

- 固定桌面端英文可执行文件名，避免中文名称影响安装和自动化链路。

## [0.3.1] - 2026-07-27

### 新增

- 扩展 ECharts 第二阶段图表协议和示例覆盖，完善更多系列、坐标轴及组合图表。

## [0.3.0] - 2026-07-27

### 新增

- 新增 ECharts YAML 围栏、安全校验、浏览器 SVG 渲染和 PDF 输出。
- 增强编辑区折叠、页码导航和快速预览外层滚动交互。

### 修复

- ECharts 媒体块参与统一不可跨页处理，避免图表被分页裁断。

## [0.2.0] - 2026-07-27

### 新增

- 完善 Mermaid 配置、安全渲染、资源等待和预览缩放。
- 增强长文档分页、滚动同步和预览/PDF 边界处理。

### 变更

- 收敛 Web 预览和 Chromium PDF 的共享渲染抽象，减少链路分叉。

## [0.1.0] - 2026-07-26

### 新增

- 实现 Markdown 安全渲染核心、网页实时预览、本地主题兼容和导出设置。
- 支持真实分页预览、固定 Chromium PDF 导出和 PDF 精确预览。
- 支持长文档分页、页码导航、滚动同步以及 AIO Docker 容器部署。

[Unreleased]: https://github.com/TidaltoLabs/MorphDoc/compare/v0.7.1...main
[0.7.1]: https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.7.1
[0.7.0]: https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.7.0
[0.6.11]: https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.6.11
[0.6.4]: https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.6.4
[0.6.2]: https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.6.2
[0.6.1]: https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.6.1
[0.6.0]: https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.6.0
[0.5.1]: https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.5.1
[0.5.0]: https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.5.0
[0.4.5]: https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.4.5
[0.4.4]: https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.4.4
[0.4.3]: https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.4.3
[0.4.2]: https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.4.2
[0.4.1]: https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.4.1
[0.4.0]: https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.4.0
[0.3.1]: https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.3.1
[0.3.0]: https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.3.0
[0.2.0]: https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.2.0
[0.1.0]: https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.1.0
