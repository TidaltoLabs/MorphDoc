---
title: M04 · 工作台效率提升与可视化块工作室
type: milestone
status: active
updated: 2026-12-16
version_range: 0.9.0
related:
  - "[[ROADMAP]]"
  - "[[A2-isomorphic-ui-shell]]"
  - "[[D3-storybook-first-ui-design-system]]"
  - "[[02-m04-workbench-studios-and-sync]]"
---

# M04 · 工作台效率提升与可视化块工作室

## 一、目标

依据「Storybook 设计先行」规范（[开发规约 §6.5](../../AGENTS.md#65-storybook-设计先行storybook-first-标准范式)）与 [[02-m04-workbench-studios-and-sync]] 前置调研结论，在 `0.9.0` 大里程碑中围绕「编辑流畅度 + 结构化内容可视化创作 + 同构视觉打磨」完成全链路升级：

1. **阶段 0–1（文档治理与 `@tidaltolabs/morphdoc-ui` Storybook 设计先行）**：落盘前置调研、升级 [[A2-isomorphic-ui-shell]] 约束 `C23`–`C29`、重构并补齐全套线性 SVG 工具栏图标、抽象通用湿墨悬浮水滴原语 `FloatingDropletPanel`（复用于 `DocumentOutlinePanel` 与 `FenceBlockNavigator`）、新增滚动绑定开关、四类可视化块工作室弹窗、预览区图类右键菜单 `PreviewMediaContextMenu`、高清图片导出设置弹窗 `AssetExportDialog` 与底部状态插槽，并完成 Storybook 深浅主题隔离及视觉修复；待 Storybook 浏览器目视评审与用户签字确认后再进入统一升级与宿主回填。
2. **阶段 1.5（统一升级 `0.6.0` 基线）**：全仓将 `@tidaltolabs/*`（`markdown-document`、`markdown-docx`、`markdown-echarts`、`markdown-font-pack`、`paging-engine`、`paging-pdf`、15 套主题与 `@tidaltolabs/morphdoc-server`）统一升级至 `0.6.0`，并在 `apps/server` 透传 `/api/v1/render/{mermaid,echarts}` 与 `/api/v1/validate/{mermaid,echarts}` 新接口，回归验证现有功能稳定后再回填工作台前端与桌面端。
3. **阶段 2–4（`apps/web` 与 `apps/desktop` 宿主回填及发版）**：在 Web 与 Desktop 端落地单向标题锚点滚动同步、Markdown 源码字数/行号/页数状态条、CodeMirror 6 围栏/Front Matter 快捷入口插件与徽墨黛青搜索替换栏、四类工作室真实渲染绑定、预览区图类右键复制/高清另存/直达工作室闭环、剪贴板 `Ctrl/⌘+V` 贴图与预览双击跳转源码行，经四层测试、覆盖率棘轮与跨平台发布验证后发布 `0.9.0`。

---

## 二、范围边界

### 纳入范围

- **Phase 0–1（Storybook 与 `@tidaltolabs/morphdoc-ui`）**：
  - `LiquidRail` 新增**单向滚动同步开关**（仅当 `editorOpen === true` 时展示，默认关闭）与**文档大纲开关**。
  - 新增 **`FloatingDropletPanel`**（`primitives/`）、**`DocumentOutlinePanel`** 与 **`FenceBlockNavigator`**：分别承担预览舞台左上角文档大纲与编辑区右上角自动显隐围栏块导航（0 围栏时完全隐藏），支持悬停墨球扩散、单次平滑收起与图钉固定不瞬收。
  - 重构 **`MarkdownToolbar`**：全量替换为统一 16×16 线性 SVG 图标（保留全部既有 `aria-label` 与 `command-*` 类名），补齐「插入链接」「插入图片」，独立配置 **Front Matter**、**数学公式**、**Mermaid 图表**、**ECharts 图表** 四类工作室入口及活跃态高亮。
  - 新增 **`VisualBlockStudioDialog`**：统一居中双栏玻璃弹窗，涵盖 **Front Matter Studio**（表单 + YAML 双视图，支持基础模板及 `official`/`briefing`/`project-report`/`tender` 4 类 `DocumentProfile` 动态字段）、**Mermaid Studio**（模板库 + Dagre/ELK 布局 + 实时预览插槽 + 诊断）、**ECharts Studio**（YAML 图表模板 + 主题切换 + 实时预览插槽 + 诊断）、**KaTeX Math Studio**（行内/块级切换 + 符号/结构快捷栏 + 实时预览插槽 + 诊断），预览头栏支持快捷复制与导出单图。
  - 新增 **`PreviewMediaContextMenu`** 与 **`AssetExportDialog`**：在预览区支持 Mermaid、ECharts、普通图片的「复制图片（PNG）/ 复制矢量 SVG / 另存为高清图片（含 `im-card` / `hd` / `slide-16x9` / `print-300dpi` / `uhd-4k` 预设与背景开关）/ 在工作室中编辑此图表」闭环。
  - 拓展 **`WorkspaceShell`** 可选插槽：`scrollSyncEnabled` / `onToggleScrollSync`、`outlineOpen` / `onOutlineOpenChange` / `outlineItems` / `activeOutlineId` / `onSelectOutlineItem`、`fenceBlocks` / `onSelectFenceBlock` / `fenceNavigatorPinned`、`editorFooter`。
  - **Storybook P1/P2 视觉缺陷修复**：暗色模式 `.md-ui-studio-dock` 对白纸底的透光对比度与 `1440×900` 单行适配、暗色 `PopoverMenu` 二级菜单抗透底、`Button` 加载/幽灵态反差、`.md-ui-input` 长文本省略号，以及 `<=1024px` 窄屏抽屉与 `LiquidRail` 间距核查。
- **Phase 2–4（`apps/web` 与 `apps/desktop` 宿主回填）**：
  - 左侧驱动右侧的单向标题锚点分段线性滚动同步（无标题回退比例插值，[[A2-isomorphic-ui-shell]] C23）。
  - CodeMirror 6 源码围栏快捷入口装饰器（`front-matter`、`mermaid`、`echarts`、`$$...$$` 块一键打开对应工作室）与徽墨黛青主题搜索替换面板（`Mod+F`/`Mod+H`）。
  - `editorFooter` 字数 / 行数 / 预估页数实时统计与剪贴板贴图（Web 内存 `MarkdownImageResource[]`；Desktop `DESKTOP_SAVE_PASTED_IMAGE` 受控 `assets/` 落盘，[[A2-isomorphic-ui-shell]] C27）。
  - 阶段 1.5：全仓 `@tidaltolabs/*` 与 `morphdoc-server` 升级 `0.6.0` 基线；`apps/server` 代理 `/api/v1/render/{mermaid,echarts}` 与 `/api/v1/validate/{mermaid,echarts}`（同步检查 `deploy/` 镜像版本号对齐）。
  - 预览区双击跳转源码对应行、四类工作室真实渲染与静态校验绑定，以及快速分页/连续预览图类右键复制/高清另存（Web 透传 `morphdoc-server@0.6.0`，Desktop 离线高分渲染与原生保存对话框）。

### 明确不做

- **不实现预览区反向驱动编辑器的双向滚动绑定**：避免长表格、分页异步重排与手动查阅预览时编辑位置被强行拉回（[[A2-isomorphic-ui-shell]] C23）。
- **不在 `@tidaltolabs/morphdoc-ui` 内直接捆绑 Mermaid、ECharts 或 KaTeX 运行库**：保持壳层纯 UI 与轻量级（[[A2-isomorphic-ui-shell]] C25）。
- **不维护第二套 Markdown 解析或分页规则**：所有编辑结果仅回写 Markdown/YAML 源码文本并交由公有渲染管线重绘（[[A2-isomorphic-ui-shell]] C26）。
- **不建立用户文档或贴图服务端历史库**：遵守 [开发规约 §6.3](../../AGENTS.md#63-安全与隐私)。

---

## 三、前置调研与依赖

### 内部四项前置调研结论

1. **现有可复用能力**：
   - `@tidaltolabs/morphdoc-ui` 的 `Select` 与 `MarkdownTablePopover` 已建立 `.md-ui-root` Portal 挂载与非 `.md-ui-root` 回退架构，可直接复用且保持单元测试兼容。
   - `apps/web/src/App.tsx`、`pdf-export.ts`、`docx-export.ts` 与 `use-markdown-render.ts` 已支持传递 `resources?: MarkdownImageResource[]`，贴图资源可无侵入接入现有渲染和导出管线。
   - `@tidaltolabs/markdown-document` 浏览器适配器与 `@tidaltolabs/markdown-echarts` 已具备 Mermaid 布局安全加载及 ECharts YAML 实时渲染校验能力。
2. **须适配或新增的接口与模块**：
   - `packages/ui/src/primitives/Icons.tsx` 与 `primitives/index.ts`：补充 21 枚 16×16 线性 SVG 图标，消除工具栏文字降级与占位图标。
   - `packages/ui/src/shell/`：新增 `DocumentOutlinePanel.tsx`、`VisualBlockStudioDialog.tsx`；扩展 `MarkdownToolbar.tsx`、`MarkdownTablePopover.tsx` 与 `WorkspaceShell.tsx`（全部新增 props 保持可选向后兼容）。
   - `apps/desktop/src/{channels.ts,app-preload.ts,desktop-application-controller.ts}`：在阶段 3 新增经 Origin 与受控目录校验的 `DESKTOP_SAVE_PASTED_IMAGE` IPC。
3. **数据与配置迁移**：
   - 滚动同步默认关闭（`false`），不污染既有用户本地偏好键；`DocumentOutlinePanel` 折叠态与 Front Matter 表单与标准 YAML 保持无损双向转换，无需破坏性迁移。
4. **既有测试与门禁耦合点**：
   - `e2e/tests/preview.spec.ts` 与相关 E2E 用例依赖 `MarkdownToolbar` 既有按钮的 `aria-label` 与 `command-*` 类名，重绘图标与扩展入口时严格保留既有属性；`packages/ui` 与全仓覆盖率阈值须在阶段 4 按 `coverage-thresholds.json` 执行单向棘轮更新（见 [开发规约 §7](../../AGENTS.md#7-开发和验证)）。

### 外部能力核查判定

详细四档证据（`[官方]` / `[推断]` / `[待确认]` / `[未找到]`）见 [[02-m04-workbench-studios-and-sync]]。其中「`@codemirror/search` 直接依赖声明」与「段落双击精准行号匹配策略」标注为 `[待确认]`，将在阶段 2 编码前按既定验证步骤落地确认。

---

## 四、交付物

| 交付阶段 | 目标版本 | 交付物 |
| --- | --- | --- |
| 阶段 0 · 调研与里程碑建制 | `0.9.0` 前置 | [[02-m04-workbench-studios-and-sync]]、[[A2-isomorphic-ui-shell]] `draft-v4`（`C23`–`C29`）、本文档及索引更新 |
| 阶段 1 · `@tidaltolabs/morphdoc-ui` 与 Storybook | `0.9.0` 设计基准 | 线性 SVG 图标库、P1/P2 视觉缺陷修复、`FloatingDropletPanel`、`DocumentOutlinePanel`、`FenceBlockNavigator`、新版 `MarkdownToolbar`、`VisualBlockStudioDialog`、`PreviewMediaContextMenu`、`AssetExportDialog`、`WorkspaceShell` 插槽扩展、`06-M04-Studios.stories.tsx`、升级版 `05-Workbench.stories.tsx` 与组件单测 |
| 阶段 1.5 · `0.6.0` 引擎与套件统一升级 | `0.9.0` 前置基线 | 全仓 `@tidaltolabs/*` 升至 `0.6.0`、`apps/server` 代理高清图表导出与静态校验路由、既有全端导出链路回归 |
| 阶段 2 · Web 宿主与工作室集成 | `0.9.0` | 单向标题锚点滚动同步、CM6 围栏/Front Matter 入口挂件、CM6 搜替主题化、四类工作室实时渲染与校验、预览右键复制/高清导出闭环、会话贴图、字数状态栏与预览双击跳转 |
| 阶段 3 · Desktop IPC 与贴图持久化 | `0.9.0` | `DESKTOP_SAVE_PASTED_IMAGE` IPC、路径与格式安全拦截、Desktop 真机贴图与工作室回归 |
| 阶段 4 · 全量验证与 `0.9.0` 发版 | `0.9.0` | `ci:local`、覆盖率棘轮、`test:e2e`、macOS/Windows/Docker 回归、文档审计与 `v0.9.0` 发布 |

---

## 五、数据模型

- **核心接口契约（阶段 1 在 `packages/ui` 定稿）**：
  - `DocumentOutlineItem`：`id: string`、`text: string`、`level: 1 | 2 | 3 | 4 | 5 | 6`、`pageNumber?: number`、`sourceLine?: number`。
  - `VisualStudioKind`：`"front-matter" | "mermaid" | "echarts" | "math"`。
  - `FrontMatterFormValue`：对齐 `MarkdownDocumentMetadata` 及 `documentProfileSchema` 的 5 种文档形态（`standard`、`official`、`briefing`、`project-report`、`tender`），与 YAML 文本双向解析/序列化。
  - `WorkspaceShellProps` 新增可选滚动同步、大纲卡片状态与 `editorFooter` 插槽。

---

## 六、测试套件

| 测试层 | 覆盖目标与关键断言 |
| --- | --- |
| 单元测试 | `packages/ui`：滚动同步仅编辑态可见且默认关闭、`DocumentOutlinePanel` 缩进/固定/Esc/`activeOutlineId`、`MarkdownToolbar` 线性图标/链接图片/四工作室回调与旧选择符兼容、`VisualBlockStudioDialog` 4 类工作室与 5 类 Front Matter 表单切换及 `Mod+Enter`/`Esc`；`apps/web`：标题锚点插值算法、YAML/表单互转、贴图资源管理与 CM6 命令 |
| 集成测试 | `WorkspaceShell` 联调单向滚动驱动（预览滚动不触发编辑器回调）、四类工作室在 `App.tsx` 的真实 Mermaid/ECharts/KaTeX 渲染与源码回写、`DESKTOP_SAVE_PASTED_IMAGE` Origin 与路径穿越拦截 |
| E2E 与实机校验 | Playwright 全量用例（验证工具栏每颗按钮可用性、Mermaid/ECharts/公式/Front Matter 工作室修改实时生效、滚动绑定开/关行为差异、拖拽全局遮罩、`Ctrl+V` 贴图导出 PDF 保真）；Storybook 静态构建与浏览器明暗视觉审查 |
| 故障注入 | 工作室传入非法 Mermaid/ECharts/KaTeX 语法或损坏 YAML 时保留源码并展示可读诊断条；无标题/空文档触发滚动同步或打开大纲降级不崩溃；Desktop 无绑定文件路径或拖入非图片/越界路径时拒绝落盘并提示原因 |

---

## 七、验收门禁

### 文档阶段（阶段 0）

- [x] [[02-m04-workbench-studios-and-sync]] 完成四档证据核查并标注全部前提与待确认项（含 `0.6.0` 围栏转图与校验能力）。
- [x] [[A2-isomorphic-ui-shell]] 完成 `draft-v4` 校准（新增 `C23`–`C29`），本文档与 `ROADMAP.md`、`docs/*/README.md` 通过 `pnpm run docs:check` 与 `node scripts/version.mjs check`。

### Storybook 与壳层设计阶段（阶段 1）

- [x] `@tidaltolabs/morphdoc-ui` 完成线性图标、滚动绑定、通用水滴原语（大纲 + 围栏导航）、新版工具栏、四类工作室弹窗、预览图类右键菜单、高清图片导出弹窗、底部按需封面开关与 `WorkspaceShell` 扩展及组件单测。
- [x] 完成既定 P1/P2 视觉缺陷修复并在 Storybook（`1440×900` 明/暗双主题、中窄双栏与降级态）经内置浏览器目视确认，获用户确认进入阶段 1.5（统一升级 `0.6.0`）与阶段 2。

### 编码、测试与发版阶段（阶段 2–4）

- [x] `pnpm run ci:local`（空白检查、依赖校验、全仓 `typecheck`、全仓 `test`、全端 `build`、`build:storybook`）全部通过。
- [x] `pnpm run test:coverage` 达标并按 `coverage-thresholds.json` 规则完成棘轮更新；`pnpm run test:e2e` 全绿。
- [ ] 完成 `apps/web` 与 `apps/desktop` 实机/容器回归、文档审计与 `v0.9.0` 正式发版。

---

## 八、风险与未决

1. **高密图文/跨页表格下的滚动插值漂移**：若预览中插入大高度图表或长表格，相邻标题间距非线性；须确保分段线性插值严格以对应标题 `offsetTop` 为控制点，且预览自身滚动绝不回传编辑区引发反馈震荡。
2. **Front Matter 未知扩展字段保真**：用户手动编写的自定义 Front Matter 键（如 `theme`、`toc` 或扩展键）在表单视图修改其他字段并写回时不能丢失，需在阶段 2 解析器中保留未知键透传。
3. **E2E 对工具栏按钮的既有选择器契约**：阶段 1 重绘工具栏按钮时严禁修改既有按钮的 `aria-label` 与 `command-*` 类名。

---

## 九、验收记录

- `2026-12-15 · 阶段 0`：完成 M04 前置调研 [[02-m04-workbench-studios-and-sync]]、[[A2-isomorphic-ui-shell]] `draft-v3`（`C23`–`C27`）校准与本文档建制，进入阶段 1 Storybook 原型设计。
- `2026-12-16 · 阶段 1 增量校准`：完成 `FloatingDropletPanel` 通用原语与 `FenceBlockNavigator` 围栏直达水滴评审定稿；吸收 `@tidaltolabs/morphdoc-server@0.6.0` 高清围栏转图与零浏览器校验调研结论，校准 [[A2-isomorphic-ui-shell]] 至 `draft-v4`（`C28`–`C29`），补充 `PreviewMediaContextMenu`、`AssetExportDialog` 与 `PreviewStage` 按主题能力显隐的底部封面开关并增设「阶段 1.5：`0.6.0` 基线统一升级」。
- `2026-12-16 · 阶段 1.5`：全仓 `@tidaltolabs/*` 包与 `deploy/` 基座镜像统一升级至 `0.6.0`（通过 KaTeX 版本一致性检验），并在 `apps/server` 完成 `/api/validate/{mermaid,echarts}` 与 `/api/render/{mermaid,echarts}` BFF 代理及单测，回归通过 `pnpm run ci:local`。
- `2026-12-16 · 阶段 2A`：`apps/web` 完成条件封面开关（`themeSupportsCover` + `hideCover` 受控关闭且保留正文几何）、编辑区单向标题锚点分段线性滚动同步、悬浮文档大纲页码联动、预览正文双击定位源码行、右上角「围栏块直达」悬浮水滴面板、底部统计状态栏与 CodeMirror 6 徽墨黛青中文化搜替面板。
- `2026-12-16 · 阶段 2B`：`apps/web` 完成四大可视化块工作室真实实时渲染与校验绑定（Front Matter 5 画像封面预览 / Mermaid / ECharts / KaTeX）、右键预览图表/图片宿主菜单（复制高清 PNG / 复制矢量 SVG / 高清预设另存为 / 跳转工作室）、剪贴板图片粘贴会话资源管理，并通过 `apps/web` 144 项单测与类型检查。
- `2026-12-16 · 阶段 3`：`apps/desktop` 完成 `DESKTOP_SAVE_PASTED_IMAGE`（同目录 `assets/` 原子落盘与符号链接穿越拦截）、`DESKTOP_COPY_IMAGE_PNG` 与 `DESKTOP_SAVE_IMAGE_ASSET` 三条受 Origin 守卫的离线 IPC 通道，并通过 `apps/desktop` 新增单元测试验证。
- `2026-12-16 · 阶段 4`：完成全仓覆盖率门禁与 `coverage-thresholds.json` 单向棘轮更新，Playwright E2E 全量通过（`125 passed, 7 skipped`）；经内置浏览器在 `http://localhost:5173/` 完成真实应用全链路核验，闭环修复并复验 4 项问题（`0.6.0` 校验接口返回体缺省 `errors`/`warnings` 归一化、Paged.js 第 2..N 页大纲页码/跳转与图表右键菜单兼容 `:is(#write, [data-paging-document], [data-id="write"])`、中窄屏编辑态墨水柱与大纲防重叠布局），最终全仓复跑覆盖率检查与 `pnpm run ci:local` 全部通过。
- `2026-12-16 · 全仓代码审查同构重构与全场景 E2E 加固`：针对 UI、Web、Server/Application、Desktop 与部署契约实施系统性架构收敛与 60+ 项稳健性加固——抽取 `useModalLayer` / `useAnchoredPortal` 与 `shell/studio/*` 子模块；在 `apps/web` 拆出 `usePreviewOutlineAndSync`、`useVisualBlockStudio`、`usePreviewMediaExport` 与 `usePastedImageResources` 四大领域 Hook 并根治大纲跳转回弹，通过 `<SvgBlobPreview>` 与服务端 SVG `CSP sandbox` 头彻底隔离非信任 SVG；贯通预览 / Web PDF / Desktop PDF·打印 / Web DOCX / Desktop DOCX 5 端封面控制一致性并校准 Mermaid 服务端预设映射；补充 `apps/desktop` 落盘 `lstat` 符号链接与 `IHDR` 校验；新增 `e2e/tests/m04-workbench-studios.spec.ts` 6 大真实场景用例并全绿通过（全套 E2E `131 passed, 7 skipped`），同步完成 `coverage-thresholds.json` 棘轮更新与全仓 `pnpm run ci:local`、`git diff --check` 验证（待用户确认后提交与 `v0.9.0` 发版）。
