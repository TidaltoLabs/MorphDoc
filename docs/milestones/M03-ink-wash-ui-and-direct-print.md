---
title: M03 · 徽墨黛青同构工作台与直连 PDF 引擎打印
type: milestone
status: completed
updated: 2026-12-15
version_range: 0.8.0-beta.3 → 0.8.0
related:
  - "[[ROADMAP]]"
  - "[[D3-storybook-first-ui-design-system]]"
  - "[[A2-isomorphic-ui-shell]]"
  - "[[A1-rendering-packages]]"
---

# M03 · 徽墨黛青同构工作台与直连 PDF 引擎打印

## 一、目标

依据第一阶段定稿的 [brand](../../brand/README.md) 品牌资产与 `@tidaltolabs/morphdoc-ui` Storybook 设计基准，完成 Web 与 Electron 桌面端的「徽墨黛青」同构工作台重塑与双端直连 PDF 分页引擎打印能力。本里程碑采用「先试发、再收口」两轮节奏：

1. **首轮测试版 `0.8.0-beta.3`**：完成「Storybook 设计先行」规范建制、`apps/web` 同构壳层回填、`apps/desktop` macOS/Windows 融合标题栏与窗口控制 IPC、Web/Desktop 直连 PDF 引擎打印，以及四层自动化测试与覆盖率棘轮升级；
2. **终轮正式版 `0.8.0`**：基于 `0.8.0-beta.3` 完成 macOS / Windows 桌面端真机实测与 Docker 生产容器全量回归，清零遗留视觉与平台细节问题后冻结发布 `v0.8.0`。

## 二、范围边界

### 纳入范围

- 确立并落盘「Storybook 设计先行」开发范式（[开发规约 §6.5](../../AGENTS.md#65-storybook-设计先行storybook-first-标准范式)、[[D3-storybook-first-ui-design-system]]、[[A2-isomorphic-ui-shell]]）。
- 将 `apps/web` 全面迁移至 `@tidaltolabs/morphdoc-ui`：`42px` 融合标题栏、`LiquidRail` 悬浮湿墨窄轨、默认折叠源码的居中 `PreviewStage`（含 `Ctrl/⌘ + 滚轮` 与捏合缩放）、自研高透 `<Select>`、新版 `ExportSettingsDrawer`、`MarkdownToolbar`（含 10×10 表格选择器）、弹窗与轻提示，以及持久化深浅主题与液态玻璃省电降级。
- 升级 `apps/desktop` 主进程与预加载桥接：macOS `titleBarStyle: "hiddenInset"`、Windows `titleBarStyle: "hidden"` 窗口控制 IPC（最小化/最大化切换/关闭/状态同步）。
- 新增 Web 与 Desktop 不落盘临时文件的直连 PDF 分页引擎打印流程（`Mod+P` 与标题栏打印按钮）。
- 将 `@tidaltolabs/morphdoc-ui` 纳入根包校验与覆盖率棘轮，更新 Playwright E2E 选择器与基线。

### 明确不做

- **不修改上游渲染与服务端基座协议**：不改动 `@tidaltolabs/markdown-document`、`@tidaltolabs/markdown-docx`、`@tidaltolabs/morphdoc-server` 的核心解析、分页算法或 `/api/pdf`、`/api/docx` 协议格式。
- **不建立文档历史或打印队列数据库**：沿用 [开发规约 §6.3](../../AGENTS.md#63-安全与隐私)，仅在浏览器 `localStorage` 记录外观偏好。
- **不提供静默后台直打或自定义打印机驱动层**：一律交由操作系统或浏览器系统打印对话框（`silent: false`）执行打印。

## 三、前置调研与依赖

### 内部四项前置调研结论

1. **现有可复用能力**：
   - `brand/tokens/tokens.css`、`brand/logo/` 多端图标资产与 `@tidaltolabs/morphdoc-ui` 全套组件（`WorkspaceShell`、`AppTitlebar`、`LiquidRail`、`PreviewStage`、`ExportSettingsDrawer`、`MarkdownToolbar`、`DocumentActionDialog`、`ExportToast`）已在 Storybook 定稿并通过 10 项组件基础测试。
   - `apps/web/src/pdf-export.ts` 中的 `getOrRequestPdfExport` 已提供按 `{ markdown, fileName, language, resources, exportConfig }` 严格键控的 PDF 结果缓存（`cachedPdf`）。
   - `apps/desktop/src/electron-pdf-generator.ts` 中的 `ElectronPdfGenerator` 已具备单窗口串行队列、`DESKTOP_PDF_PARTITION` 网络隔离及复用 `/preview-frame.html?target=pdf` 的完整分页与图表等待管线。
2. **须适配或新增的接口与模块**：
   - `packages/ui/src/shell/PreviewStage.tsx`：当前内置纸张阴影与 CSS `transform: scale(...)`，需补充 `scrollContainerRef`、`onScroll`、`rawContent` 透传并支持外部受控纸张内容（以免与 `apps/web/src/App.tsx` 中 `iframe` 缩放或 `PrecisePdfPreview` Canvas DPR 缩放叠加造成双重缩放）。
   - `apps/web/src/paged-preview-frame.ts` 与 `preview-protocol.ts`：由于预览内容运行在同源 `<iframe>` 内，指针位于纸张上方触发的触摸板捏合或 `Ctrl/⌘ + 滚轮` 事件默认不会冒泡到外层 `PreviewStage`，须在 `paged-preview-frame.ts` 拦截带 `ctrlKey`/`metaKey` 的 `wheel` 事件并通过 `postMessage` 转发给父窗口触发缩放（遵循 [[A2-isomorphic-ui-shell]] C18 隔离边界）。
   - `apps/web/src/document-shortcuts.ts`：扩展 `Mod+E`（切换源码编辑区展开/收起）与 `Mod+P`（直连 PDF 引擎打印），保持 `isComposing` / `repeat` 保护。
   - `apps/desktop/src/{channels.ts,app-preload.ts,desktop-application-controller.ts}` 与 `apps/web/src/vite-env.d.ts`：补齐宿主 `platform`、窗口控制/最大化同步 IPC 及 `DESKTOP_PRINT_DOCUMENT` 通道（遵循 [[A2-isomorphic-ui-shell]] C21–C22）。
3. **数据与配置迁移**：
   - 新增 `morphdoc.ui-theme` 与 `morphdoc.ui-effects` 两个 `localStorage` 键，无历史数据结构破坏性迁移；`apps/web/src/export-settings-adapter.ts` 负责现存 `ExportConfig`（`loadExportConfig()`）与 `UiExportSettings` 之间无损双向映射，确保用户已保存纸张、页边距、页眉页脚与图表偏好平滑继承。
4. **既有测试与门禁耦合点**：
   - `e2e/tests/preview.spec.ts` 原先直接调用原生 `<select>` 的 `.selectOption(...)`（主题切换、ECharts 输出格式与默认主题）并依赖旧版常驻顶栏「导出设置」按钮位置；回填自定义液态玻璃 `<Select>` 与默认居中预览后，须按无障碍语义（`combobox` / `listbox` 角色及新版抽屉按钮文本）同步升级 E2E 用例，严禁放松内容守恒或视觉像素断言。
   - 根 `package.json` 的 `scripts.test` 须纳入 `@tidaltolabs/morphdoc-ui`，并在 `coverage-thresholds.json` 建立其初始覆盖率棘轮基线。

### 外部平台能力核查判定

- **Electron 跨平台无框融合标题栏与 `webContents.print()`**：Electron `BrowserWindow` 在 macOS 支持 `titleBarStyle: "hiddenInset"`（保留原生红绿灯与拖拽）、在 Windows 支持 `titleBarStyle: "hidden"`（保留原生 DWM 阴影与贴边分屏）；`ElectronPdfGenerator` 的离屏渲染窗口在 `window.showInactive()` 与 `target=pdf` 就绪后可调用 `webContents.print({ silent: false, printBackground: true, ... })` 拉起系统打印弹窗（与既有 `printToPDF` 共用分页等待流，遵守 [[A1-rendering-packages]] C9）。**风险标注**：macOS 下隐藏/偏置屏幕外窗体调用原生 `webContents.print()` 的对话框挂靠行为需在阶段 4 真机实测验证，若系统限制无焦点离屏窗口弹窗，则启用「仅展示或临时聚焦渲染窗口期间打印」降级路径。
- **Web 同源 PDF Blob 隐藏帧打印**：现代 Chromium/Safari 支持在同源隐藏 `<iframe>` 载入 `application/pdf` Blob URL 后调用 `contentWindow.print()`；考虑到少数浏览器的 PDF 查看器插件禁用脚本 `.print()`，遵循 [[A2-isomorphic-ui-shell]] C22 设计降级至已分页 `preview-frame` 的 `window.print()`，确保零死胡同。

## 四、交付物

| 交付阶段 | 目标版本 | 交付物 |
| --- | --- | --- |
| 阶段 1 · 规范与里程碑建制 | `0.8.0-beta.3` 前置 | 更新 `AGENTS.md` / `README.md`，落地 [[D3-storybook-first-ui-design-system]]、[[A2-isomorphic-ui-shell]]、本文档及索引更新 |
| 阶段 2 · Web 同构外壳回填 | `0.8.0-beta.3` | `PreviewStage` 容器适配、`iframe` 缩放消息转发、`export-settings-adapter.ts`、`ui-preferences.ts`、`App.tsx` 全量迁移至 `@tidaltolabs/morphdoc-ui`、旧散落 UI 组件退场 |
| 阶段 3 · Desktop 融合标题栏 | `0.8.0-beta.3` | `apps/desktop` 平台标题栏配置、`channels.ts` / `app-preload.ts` / `DesktopApplicationController` 窗口控制 IPC 与最大化状态同步 |
| 阶段 4 · 双端直连 PDF 引擎打印 | `0.8.0-beta.3` | `ElectronPdfGenerator.print()` + `DESKTOP_PRINT_DOCUMENT` IPC；`apps/web/src/direct-print.ts` + 缓存复用与降级逻辑；`Mod+P` 与标题栏打印按钮 |
| 阶段 5 · 全量验证与正式收口 | `0.8.0-beta.3` → `0.8.0` | 四层测试与覆盖率棘轮达标、`v0.8.0-beta.3` 预发布试装与容器校验、全库文档审计修正后发布 `v0.8.0` 正式版 |

## 五、数据模型

沿用无服务端历史存储原则。客户端偏好键与 `ExportConfig` ↔ `UiExportSettings` 字段映射规格见 [[A2-isomorphic-ui-shell]] 第四节。

## 六、测试套件

| 测试层 | 覆盖目标与关键断言 |
| --- | --- |
| 单元测试 | `packages/ui` 原语/自定义 `Select`/缩放手势/`LiquidRail`；`apps/web` 的 `export-settings-adapter` 双向保真、`ui-preferences` 容错回退、`direct-print` Blob 生命周期与快捷键映射；`apps/desktop` 窗口控制与打印契约校验 |
| 集成测试 | `HostPlatformProvider` 在 `web`/`macos`/`windows` 下标题栏与菜单权限差异；`App.tsx` 联调 `@tidaltolabs/morphdoc-ui` 主题切换、设置抽屉实时生效、`Mod+E` 编辑区展开/收起；`ElectronPdfGenerator.print()` 串行排队与权限 Origin 拦截 |
| E2E 与实机校验 | Playwright 全量用例（适配自定义 `<Select>` 与居中预览工作台，含滚轮缩放、明暗/特效切换、直连打印请求及图文/图表/表格/公式混排 PDF 视觉检查）；`npm` 静态 Storybook 构建；macOS / Windows 真机客户端标题栏拖拽、窗口控制与直接打印实测；Docker Compose 生产镜像冒烟 |
| 故障注入 | Electron `webContents.print()` 返回 `cancelled` 不报错与超时/异常销毁重建；PDF 引擎返回 500/超时时打印按钮恢复可用并展示可理解提示；浏览器阻断 PDF Blob 帧打印时自动切换分页 DOM 打印降级；`localStorage` 写入损坏 JSON 与开启 `data-md-effects="reduced"` 下的可读性检查 |

## 七、验收门禁

### 阶段一：规范与设计基准（当前阶段已/待检查）

- [x] `brand/` 品牌多端图标与深浅令牌、`@tidaltolabs/morphdoc-ui` 组件库及 Storybook 完成目视评审定稿。
- [x] 「Storybook 设计先行」规范写入 [开发规约 §6.5](../../AGENTS.md#65-storybook-设计先行storybook-first-标准范式)，[[D3-storybook-first-ui-design-system]]、[[A2-isomorphic-ui-shell]] 与本里程碑文档通过工程规范审查。

### 阶段二至阶段五：编码、测试与发版门禁

- [x] `pnpm run ci:local`（空白检查、依赖安装、全仓 `typecheck`、全仓 `test`、全端 `build`）全部通过。
- [x] `pnpm run build:storybook` 与 `node scripts/version.mjs check` 通过，且全仓库 `logos/` 死链已清零。
- [x] `pnpm run test:coverage`（覆盖率阈值按 [开发规约](../../AGENTS.md) 与 `scripts/coverage.mjs` 单向棘轮规则执行，包含 `@tidaltolabs/morphdoc-ui`、Web、Web-Server、Application 与 Desktop）全部达标。
- [x] Playwright E2E（含混排文档预览与 PDF 一致性检验：`123 passed, 7 skipped`，仅余 7 条 Linux 视觉基线用例按平台跳过）已通过，且已完成 macOS `arm64` 本地打包客户端真机实测与 Docker 本地容器冒烟；`v0.8.0-beta.3` PR #41 远端 9 项必需检查与跨平台 Release 流水线（`49333368276`）均已全绿通过。
- [x] 完成 `v0.8.0-beta.3` 远端全架构构建验收、全新产品首页 `README.md` 与 5 张实机明暗截图采编及 `[[R2-isomorphic-ui-release-audit]]` 全库一致性审查与修复，已更新 [PROGRESS](../PROGRESS.md)、[CHANGELOG](../../CHANGELOG.md) 与 [[ROADMAP]] 并签发 `v0.8.0` 正式版。

## 八、风险与未决

1. **macOS 离屏窗口触发 `webContents.print()` 的系统窗口归属**：现有 `ElectronPdfGenerator` 复用坐标位于 `-32000`、透明度 `0` 的渲染窗口；在 macOS 下调起原生打印面板是否能正常弹出或需要临时锚定当前窗口，将在 `v0.8.0-beta.3` 桌面包真机实测验证并准备备用方案。
2. **Windows `titleBarStyle: "hidden"` 多屏 DPI 缩放一致性**：标题栏高度固定 `42px`，需在 `v0.8.0-beta.3` 实测阶段关注 Windows 客户端窗口按钮点击热区与 `maximize` / `unmaximize` 状态图标同步。
3. **E2E 测试对 UI 交互重构的适配范围**：已完成选择器迁移与 `ExportSettingsDrawer` 适配，保留了图文尺寸守恒、分页数量与截图像素回归强度，未降格断言。

## 九、验收记录

> 状态：`v0.8.0-beta.3` 编码与本地全量门禁已完成（待 Docker Compose 冒烟、macOS/Windows 桌面客户端实机验收与签发 `v0.8.0-beta.3` / `v0.8.0`）。

### 阶段 1–5 本地门禁实测（2026-12-14）

- **全量校验流水线**：`pnpm run ci:local`（空白检查、依赖校验、全仓 `typecheck`、全仓 `test`、全端 `build`）全部通过。
- **Storybook 与版本约束**：`pnpm run build:storybook` 与 `node scripts/version.mjs check` 通过；`AGENTS.md`、`ROADMAP.md`、`D3`、`A2`、`M03` 与 `docs/*/README.md` 内链巡检零死链。
- **覆盖率单向棘轮（`pnpm run test:coverage` 实际观测并更新 `coverage-thresholds.json`）**：
  - `@tidaltolabs/morphdoc-ui`：Lines `65.17%` / Statements `64.49%` / Functions `53.08%` / Branches `54.94%`
  - `apps/web`：Lines `53.51%` / Statements `53.07%` / Functions `56.12%` / Branches `50.26%`
  - `apps/desktop`：Lines `37.90%` / Statements `37.96%` / Functions `35.64%` / Branches `36.05%`
  - `apps/server`（`web-server`）：Lines `88.32%` / Statements `87.40%` / Functions `84.48%` / Branches `76.36%`
  - `packages/application`：Lines `76.78%` / Statements `76.95%` / Functions `87.39%` / Branches `61.47%`
  - `document-visual-diff`：Lines `92.01%` / Statements `92.20%` / Functions `92.90%` / Branches `81.39%`
- **端到端测试（`pnpm run test:e2e`，本地清除代理后直连 `127.0.0.1` 运行）**：`123 passed, 7 skipped`（7 条为既有的 Linux 容器视觉基线比对用例）。
- **macOS `arm64` 打包真机实测（2026-12-15）**：`pnpm run desktop:package:mac:arm64` 成功产出 `MorphDoc.app`，Playwright `_electron` 实测确认 Preload 新增能力（打印机枚举、拖入打开）、二级菜单边界自动收敛、CodeMirror 自动换行、40% 分栏红线与 794px 固定纸张视窗中线居中对齐（`centerDeltaPx=0.15`）、选择/手型工具切换拖动、`Ctrl+滚轮` 缩放、`PrintDialog` 10 页真实 PDF 缩略图渲染与 0 打印机兜底、非 `.md` 文件拖入 Toast 报错与 `.md` 文件拖入打开全部通过。
- **远端 `v0.8.0-beta.3` 预发布与跨平台流水线验收（2026-12-15）**：
  1. [PR #41](https://github.com/TidaltoLabs/MorphDoc/pull/41) 通过全部 9 项必需检查（`Whitespace Check`、`Actionlint`、`Type Check`、`Build`、Linux/macOS/Windows 三平台 `Test`、`Coverage`、`E2E (Linux)`）并 Squash 合并至 `main`；
  2. 注释标签 `v0.8.0-beta.3` 触发 [Release 流水线 `49333368276`](https://github.com/TidaltoLabs/MorphDoc/actions/runs/49333368276)，成功完成 Windows（`Setup.exe`/`.zip`）、macOS `arm64` dmg、macOS `x64` dmg、`linux/amd64` 与 `linux/arm64` 容器无缓存构建及 `verify:docker-smoke` 冒烟、GHCR 双架构清单推送及 8 项发布资产归集（[v0.8.0-beta.3 Pre-release](https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.8.0-beta.3)）。
- **正式版 `v0.8.0` 收口封箱（2026-12-15）**：
  1. 从最新 `MorphDoc.app`（`1440×900`）采集 5 张实机高清截图落盘至 `docs/assets/screenshots/`（`workbench-light.png`、`workbench-dark.png`、`editor-split.png`、`print-dialog.png`、`export-settings.png`）并完成逐张目视审查，同步重写产品首页 [README.md](../../README.md)；
  2. 完成全库文档一致性审查与修复，落盘 `[[R2-isomorphic-ui-release-audit]]`，全库零死链、零编号冲突、零版本泄漏，签署发布 [v0.8.0 正式版](../../docs/releases/v0.8.0.md)（架构基线由 `A1` + `A2` 共同冻结）。
- **遗留说明**：桌面端 Windows/macOS 安装包仍未配置商业代码签名，继续在 `README.md` 与发行说明如实告知用户。
