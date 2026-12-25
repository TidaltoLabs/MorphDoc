---
title: A2 · 同构产品外壳与直连打印架构
type: architecture
status: draft-v4
updated: 2026-12-25
---

# A2 · 同构产品外壳与直连打印架构

本规格定义 MorphDoc 产品外壳（`brand/` 与 `packages/ui`）、跨端宿主集成（Web / Electron macOS / Windows / Linux）及双端直连 PDF 分页引擎打印的设计约束、模块边界、数据模型与关键流程。采用同构设计与「Storybook 设计先行」的取舍背景见 [[D3-storybook-first-ui-design-system]]；底层文档渲染、分页与 PDF/DOCX 引擎契约继续遵循 [[A1-rendering-packages]]。

## 一、设计约束

| 编号 | 约束 | 类型 | 来源 |
| --- | --- | --- | --- |
| C17 | 品牌图标与徽墨黛青深浅双套设计令牌以 `brand/` 为唯一事实源，`@tidaltolabs/morphdoc-ui`（`packages/ui`）为 Web 与桌面端唯一壳层组件库；UI 令牌与跨端壳层变更必须先在 Storybook 完成评审定稿后再回填宿主。 | 工程 | [[D3-storybook-first-ui-design-system]] 与 [Storybook 设计先行](../../.agents/skills/storybook-ui-design/SKILL.md) |
| C18 | 产品外壳样式严格限定在 `.md-ui-root` 作用域与 `--md-ui-*` / `--md-brand-*` CSS 变量层，与 `preview-frame.html` 内 `#write` 文档主题 CSS 物理隔离，不得改动预览与 PDF 的文档排版几何。 | 工程 | [[A1-rendering-packages]] C9 与 [预览与 PDF 一致性](../../.agents/skills/pdf-render-and-themes/SKILL.md) |
| C19 | 工作台默认采用「预览优先」单中心布局（源码编辑区默认折叠），通过 `HostPlatformProvider` 注入宿主能力矩阵适配平台差异，不按平台分叉页面组件树。 | 工程 | [[D3-storybook-first-ui-design-system]] |
| C20 | 所有液态玻璃（backdrop blur）、水墨晕染 SVG 滤镜与连续过渡动效必须受根属性 `data-md-effects="liquid" \| "reduced"` 控制；处于 `reduced` 或系统 `prefers-reduced-motion: reduce` 时，滤镜与连续帧动画均关闭并直落可读静态表面。 | 工程 | [[D3-storybook-first-ui-design-system]] |
| C21 | macOS Electron 窗口使用 `titleBarStyle: "hiddenInset"` 复用系统红绿灯并保留左侧安全区；Windows Electron 窗口使用 `titleBarStyle: "hidden"` 保留原生 DWM 窗框与贴边分屏，通过受 Origin 校验的 IPC 驱动标题栏窗口控件；Linux 保持原生系统标题栏。 | 客观 | Electron `BrowserWindow` 平台差异与 `apps/desktop/src/desktop-application-controller.ts` |
| C22 | Web 与 Desktop 均须提供「不向用户导出目录落盘 PDF、直接通过 PDF 分页引擎拉起系统打印」能力：Desktop 由 `ElectronPdfGenerator` 复用 `preview-frame.html?target=pdf` 会话就绪后调用 `webContents.print()`；Web 复用 `/api/pdf`（含同输入缓存）流经内存同源隐藏 `<iframe>` 拉起打印，并在浏览器拦截 PDF 打印时降级调用分页预览帧 `window.print()`。 | 工程 | [[A1-rendering-packages]] C9 与 [渲染一致性与安全约束](../../.agents/skills/pdf-render-and-themes/SKILL.md) |

## 二、模块与依赖方向

实线表示包/源码依赖方向，虚线表示运行时注入、IPC 通信或 iframe 隔离边界。

```mermaid
flowchart LR
    Brand["brand/<br/>多端图标与深浅设计令牌"] --> UI["packages/ui<br/>@tidaltolabs/morphdoc-ui<br/>Storybook 基准与同构外壳"]
    UI --> Web["apps/web<br/>同构前端工作台"]
    Preload["apps/desktop<br/>preload 与主进程控制器"] -. "IPC 注入 HostCapabilities<br/>与窗口控制/直连打印" .-> Web

    Web -. "postMessage 与双层 CSS 隔离" .-> PreviewFrame["preview-frame.html<br/>#write 文档与 Paged.js 运行时"]
    Web -. "POST /api/pdf 或缓存复用" .-> DirectPrintWeb["Web 直连打印<br/>内存 Blob PDF 隐藏帧"]
    Preload --> DesktopPdf["ElectronPdfGenerator<br/>target=pdf 离屏打印会话"]
```

| 模块 | 核心职责 | 严格边界 |
| --- | --- | --- |
| `brand/` | 生成并导出全平台 `.icns`/`.ico`/`.png`/favicon 与深浅 CSS/JSON 令牌（`tokens.css`/`tokens.json`） | 不引入框架依赖；不直接被 `preview-frame.html` 中的 `#write` 注入 |
| `packages/ui` | 提供无障碍原语（含自定义液态玻璃 `Select`、抽屉、菜单、分段器）、`WorkspaceShell`、`LiquidRail`、`PreviewStage`、`ExportSettingsDrawer`、`MarkdownToolbar` 及 Storybook | 只依赖 `react`/`react-dom`；不直接访问 `window.morphDocDesktop`、Fastify API 或文件系统 |
| `apps/web` | 组装编辑器（CodeMirror 6）、预览运行时、`HostPlatformProvider`、本地偏好持久化、`ExportConfig` 映射、导出与 Web 直连打印 | 通过 props 与适配器对接 `@tidaltolabs/morphdoc-ui`，不在业务 CSS 中复写壳层原语外观 |
| `apps/desktop` | 管理安全 `morphdoc://` 协议、系统标题栏风格、窗口控制 IPC、本地文件访问及 `ElectronPdfGenerator` 打印/导出 | 所有 IPC 先经 `#getSession(event)` 校验 `sender` 与 `applicationOrigin`（仅允许 `morphdoc://bundle` 或开发环境白名单） |

## 三、宿主能力与融合标题栏契约

`@tidaltolabs/morphdoc-ui` 通过 `HostPlatformProvider` 注入 `HostCapabilities`：

| 宿主形态 | `platform` 值 | `hasIntegratedTitlebar` | 标题栏窗口控件行为 |
| --- | --- | --- | --- |
| 浏览器 Web / Linux 桌面 | `"web"`（Linux 桌面另在 `desktopBridge` 保留桌面文件/本地主题能力） | `false` | 标题栏无系统红绿灯预留区，也无模拟 Windows 按钮；Linux 沿用系统原生标题栏 |
| macOS Electron | `"macos"` | `true` | `BrowserWindow` 配置 `titleBarStyle: "hiddenInset"` 与 `trafficLightPosition`，标题栏左侧预留红绿灯安全区且 `simulateWindowControls={false}`；`data-drag-region="true"` 启用拖拽区域 |
| Windows Electron | `"windows"` | `true` | `BrowserWindow` 配置 `titleBarStyle: "hidden"`，前端渲染最小化 / 最大化（或还原）/ 关闭按钮并绑定 IPC 回调；标题栏空白区启用 `-webkit-app-region: drag`，交互按钮显式标为 `no-drag` |

### Electron 新增 Preload 与 IPC 契约

在 `apps/desktop/src/channels.ts` 与 `apps/desktop/src/app-preload.ts`（`window.morphDocDesktop`）扩展如下只受当前应用窗口授权的接口：

| 通道 / 方法 | 方向 | 参数与校验 | 返回值 / 行为 |
| --- | --- | --- | --- |
| `platform`（预加载只读属性） | Preload 常量 | 取自 `process.platform` 映射：`"darwin" \| "win32" \| "linux"` | 供前端组合 `HostPlatform` 与桌面原生功能开关 |
| `DESKTOP_WINDOW_MINIMIZE` / `windowMinimize()` | Renderer → Main | 校验 `#getSession(event)`；忽略已销毁窗口 | 若 `!window.isDestroyed()` 执行 `window.minimize()` |
| `DESKTOP_WINDOW_TOGGLE_MAXIMIZE` / `windowToggleMaximize()` | Renderer → Main | 校验 `#getSession(event)`；忽略已销毁窗口 | 在 `isMaximized()` 与 `unmaximize()` / `maximize()` 间切换并返回新布尔状态 |
| `DESKTOP_WINDOW_CLOSE` / `windowClose()` | Renderer → Main | 校验 `#getSession(event)` | 触发 `window.close()`（复用既有 `window-close-policy.ts` 未保存拦截逻辑） |
| `DESKTOP_WINDOW_IS_MAXIMIZED` / `isWindowMaximized()` | Renderer → Main | 校验 `#getSession(event)` | 返回当前窗口 `boolean` 最大化状态 |
| `DESKTOP_WINDOW_MAXIMIZED_CHANGED` / `onWindowMaximizedChange(cb)` | Main → Renderer | 监听 `BrowserWindow` 的 `maximize` / `unmaximize` 事件 | 实时同步标题栏最大化/还原图标状态；返回取消订阅函数 |
| `DESKTOP_PRINT_DOCUMENT` / `printDocument(payload, options)` | Renderer → Main | 校验 `#getSession(event)` 与 `parsePagedDocumentPayload(unsafePayload)`，透传打印机/份数/页码范围/色彩/双面参数 | 串行调用 `ElectronPdfGenerator.print(payload, options)`，返回 `{ printed: boolean; pageCount: number; echartsErrors: string[]; mermaidErrors: string[] }` |
| `DESKTOP_LIST_PRINTERS` / `listPrinters()` | Renderer → Main | 校验 `#getSession(event)` | 通过 `webContents.getPrintersAsync()` 返回可用系统打印机清单，供 `PrintDialog` 选型与空列表兜底 |
| `DESKTOP_OPEN_DROPPED_MARKDOWN` / `openDroppedMarkdown(filePath)` & `getPathForFile(file)` | Preload & Renderer → Main | Preload 借助 `webUtils.getPathForFile(file)` 解析系统拖入路径；主进程校验 `#getSession(event)` 与 `.md`/`.markdown` 扩展名边界 | 读取合法 Markdown 文件及其所在基准目录并返回完整文档会话载荷；非 Markdown 扩展名拒绝并返回可读错误 |

## 四、用户界面偏好与配置映射数据模型

遵循 [安全与隐私约束](../../.agents/skills/pdf-render-and-themes/SKILL.md)，服务端与桌面端均不建立用户文档或操作历史数据库；外观偏好仅在浏览器/渲染进程本地 `localStorage` 轻量存储，结构如下（`JSON` Schema 无强绑定数据库 DDL，无持久用户文档记录）：

| `localStorage` 键 | 允许值域 | 默认值逻辑 | 损坏/未知值回退 |
| --- | --- | --- | --- |
| `morphdoc.ui-theme` | `"light" \| "dark"` | 系统未存储时默认 `"light"`（可选探测 `prefers-color-scheme: dark`） | 回退 `"light"` |
| `morphdoc.ui-effects` | `"liquid" \| "reduced"` | 调用 `detectDefaultEffectsMode()`（若系统开启 `prefers-reduced-motion: reduce` 或逻辑核 `<= 2` 则默认 `"reduced"`，否则 `"liquid"`） | 回退 `detectDefaultEffectsMode()` |

### `ExportConfig` 与 `UiExportSettings` 映射契约

`apps/web/src/export-settings-adapter.ts` 负责无损双向转换 `@tidaltolabs/markdown-document/config` 的 `ExportConfig` 与 `@tidaltolabs/morphdoc-ui` 的 `UiExportSettings`：

1. **纸张与边距**：`exportConfig.paper.{format, orientation, marginMode, margins}` 一对一映射到 `UiExportSettings.{paperFormat, orientation, marginMode, margins}`。
2. **页眉与页脚**：`exportConfig.pageDecorationsMode`、`header.{enabled, fontFamily, fontSize, left, center, right, showOnFirstPage, showDivider}` 与 `footer.{enabled, fontFamily, fontSize, format, alignment, template, startFrom, showOnFirstPage, showDivider}` 字段名称与枚举逐一保持等价，UI 修改页眉/页脚或四向边距任一字段自动切换对应 `marginMode` / `pageDecorationsMode` 为 `"custom"`。
3. **图表渲染**：`exportConfig.mermaid.{layout, look, theme, fontFamily}` 与 `{ echartsOutput, echartsTheme }` 一对一映射到 `UiExportSettings.{mermaid, echarts}`。

## 五、双端直连 PDF 分页引擎打印流程

```mermaid
flowchart TD
    Trigger["用户点击标题栏打印或按下 Mod+P"] --> Guard{"文档为空或正在导出/打印?"}
    Guard -- "是" --> EndSkip["阻止重复触发并提示原因"]
    Guard -- "否" --> CheckHost{"当前宿主是否为 Electron?"}

    CheckHost -- "是（Desktop）" --> BuildPayload["构造 PagedDocumentPayload"]
    BuildPayload --> InvokeIpc["IPC 调用 DESKTOP_PRINT_DOCUMENT"]
    InvokeIpc --> RenderPdfFrame["ElectronPdfGenerator 串行复用 target=pdf 窗口等待图表/公式/Paged.js 就绪"]
    RenderPdfFrame --> WebPrint["调用 webContents.print() 拉起系统打印对话框"]
    WebPrint --> CheckCancel{"用户取消或成功?"}
    CheckCancel -- "cancelled" --> ReturnCancelled["返回 printed=false（不视为报错）"]
    CheckCancel -- "成功" --> ToastDone["轻提示打印对话已完成"]

    CheckHost -- "否（Web）" --> FetchPdf["getOrRequestPdfExport（命中 cachedPdf 则零请求，否则 POST /api/pdf）"]
    FetchPdf --> BlobPrint["创建内存 Blob URL 挂载隐藏同源 iframe 调起 contentWindow.print()"]
    BlobPrint --> BlobSupported{"iframe 打印成功调度?"}
    BlobSupported -- "是" --> Cleanup["afterprint / 超时兜底释放 Blob URL 与 iframe"]
    BlobSupported -- "否（浏览器限制 PDF 帧打印）" --> FallbackPreview["降级调用分页预览 iframe 的 contentWindow.print()（连续模式先切回分页）"]
```

## 六、明确不做的（架构级）

1. **不在 UI 壳层维护第二套 Markdown 解析或分页逻辑**：一切渲染、目录/公式/图表处理与分页仍由 `@tidaltolabs/markdown-document` 与服务端/离屏引擎唯一执行。
2. **不持久化用户文档或打印/导出历史**：标题栏与设置仅维护当前窗口内存会话状态及本地外观偏好键。
3. **不提供静默后台强制打印**：系统打印必须始终交由操作系统或浏览器打印对话框（`silent: false`）确认目标打印机与份数，不在未交互下直出物理纸张。
4. **不在 `@tidaltolabs/morphdoc-ui` 内直接打包主题内容样式**：所有文档主题 CSS 继续随 `@tidaltolabs/markdown-document` / `themes/` 管理与注入，壳层不干预正文排版规则。

## 七、校准记录

- `2026-12-14 · draft-v1`：依据阶段一 Storybook 评审定稿结果，确立「徽墨黛青」深浅双套令牌、`@tidaltolabs/morphdoc-ui` 同构外壳隔离边界、macOS `hiddenInset` / Windows `hidden` 融合标题栏 IPC 契约，以及 Web / Desktop 直连 PDF 分页引擎打印链路。
- `2026-12-15 · draft-v2`：完成同构交互打磨校准——新增 `PrintDialog` 分页缩略图打印预览弹窗（基于 `pdfjs-dist`、含只读排版摘要直达调整与 0 打印机兜底提示）及 `DESKTOP_LIST_PRINTERS` / 参数化 `printDocument` IPC；确立分栏拖拽 `>= 40%` 预览区宽度红线、固定物理纸张不压缩与视窗中线居中对齐、底部选择/手型（`select`/`hand`）拖拽平移工具切换、`PopoverMenu` 视口边界碰撞自适应翻转，以及全端 `FileDropOverlay` 文件拖拽打开（含 `webUtils.getPathForFile` 桥接与非 Markdown 报错 Toast 兜底）和 `morphdoc.editor-width-ratio` 本地分栏持久化。
- `2026-12-15 · draft-v3`：启动 M04 工作台效率与可视化工作室校准，新增 `C23`–`C27` 约束，明确单向滚动同步、浮动玻璃大纲卡、四类可视化工作室插槽边界与贴图安全边界。
- `2026-12-16 · draft-v4`：补充通用湿墨水滴原语与围栏自动导航约束 `C28`，以及基于 `morphdoc-server@0.6.0` 围栏转图的预览区图类右键菜单与双端高清图导出分流边界 `C29`。

## 八、M04 校准：同步滚动、大纲、可视化工作室、贴图与围栏转图边界（draft-v4）

| 编号 | 约束 | 类型 | 来源 |
| --- | --- | --- | --- |
| C23 | **单向标题锚点滚动同步（默认关闭）**：`LiquidRail` 仅在 `editorOpen === true` 时显示滚动绑定开关且默认关闭（双方独立滚动）；开启后仅允许左侧 Markdown 编辑区通过标题锚点分段线性插值（无标题时回退比例插值）单向驱动右侧预览滚动，禁止预览滚动反向拉扯编辑区。 | 工程 | [[02-m04-workbench-studios-and-sync]] 与用户交互约定 |
| C24 | **三态湿墨大纲胶囊与非挤压舞台**：`DocumentOutlinePanel` 支持「隐藏 ↔ 左上角湿墨水滴胶囊 ↔ 图钉常驻面板」三态流转（未固定时在预览舞台左上角以湿墨水滴轻栖，悬停润开、点击跳转或移出后自动回落水滴，随 `uiEffects` 自动降级；展开分栏时随分栏右移且底部保留安全高度），不得挤压居中 A4 纸张舞台或遮挡底部悬浮指挥条。 | 工程 | [[A2-isomorphic-ui-shell]] C18、C20 与 [[02-m04-workbench-studios-and-sync]] |
| C25 | **统一可视化工作室插槽、场景化快捷工具、封面按需显隐与选择符兼容**：`VisualBlockStudioDialog` 为 Front Matter（覆盖默认与 `DocumentProfile` 四类扩展形态）、Mermaid（按图类型切换专属元素栏与流向开关）、ECharts（严格对齐 `@tidaltolabs/markdown-echarts` 的 `version: 1` + `option:` 协议读写标题/图注/图例/轴单位/双 Y 轴/数值标签）与 KaTeX 数学公式（三分组快捷符号）提供统一居中双栏弹窗，在 `@tidaltolabs/morphdoc-ui` 内只暴露 `renderPreview` 渲染插槽与 `diagnostics` 状态，不引入重型图表或公式运行库；预览正文顶部不额外展示非封面主题元数据横块，支持封面的主题由引擎渲染独立封面页并在 `PreviewStage` 底部指挥条按主题 `supportsCover` 能力按需显现「开启/关闭封面页」切换按钮；`MarkdownToolbar` 必须保留既有 `aria-label` 与 `command-*` 类名供既有端到端测试稳定定位。 | 工程 | [[A2-isomorphic-ui-shell]] 模块边界与 [[02-m04-workbench-studios-and-sync]] |
| C26 | **单源源码回写与 `#write` 隔离延展**：工作室弹窗与 CodeMirror 围栏快捷入口只向当前编辑器回写规范化 Markdown/YAML 文本并交由公有渲染管线重绘，不得直接修改 `preview-frame.html` 内 `#write` DOM 节点或维护第二套解析逻辑。 | 工程 | [[A2-isomorphic-ui-shell]] C18 与 [预览与 PDF 一致性](../../.agents/skills/pdf-render-and-themes/SKILL.md) |
| C27 | **剪贴板贴图零历史与受控路径边界**：`Ctrl/⌘+V` 贴图在 Web 端以当前会话内存 `MarkdownImageResource[]` 流转，不建立服务端文件库；在 Desktop 端必须经 Origin 校验的 `DESKTOP_SAVE_PASTED_IMAGE` IPC 写入当前已保存文档同级受控 `assets/` 子目录并校验扩展名与大小上限，未关联本地路径的草稿回退内存资源且严禁路径穿越。 | 工程 | [安全与隐私约束](../../.agents/skills/pdf-render-and-themes/SKILL.md) 与 [[02-m04-workbench-studios-and-sync]] |
| C28 | **通用湿墨水滴原语与编辑区围栏自动显隐导航**：三态悬浮水滴面板（`FloatingDropletPanel`）以最近 `.md-ui-root` 作用域语义变量控制明暗主题且禁止主题后代穿透选择器，支持左右双向径向扩散与 `reduced` 降级，同时承担预览大纲（`DocumentOutlinePanel`）与编辑区右上角围栏直达（`FenceBlockNavigator`）；文档无任何可编辑围栏块时 `FenceBlockNavigator` 须彻底隐去，不占位、不留空壳。 | 工程 | [[A2-isomorphic-ui-shell]] C20、C24 与 [[D3-storybook-first-ui-design-system]] |
| C29 | **预览图类右键菜单与双端高清导出分流**：在快速分页、连续预览及工作室预览区中针对 Mermaid、ECharts 与普通图片提供的「复制图片 / 复制矢量 SVG / 另存为高清图片 / 在工作室中编辑」能力，由同源隔离消息与宿主浮层 `PreviewMediaContextMenu` / `AssetExportDialog` 统一承担，严禁污染 `#write` DOM 排版几何；「复制图片（PNG）」优先走本地 SVG/图片高分栅格化以满足浏览器剪贴板用户激活时效（纯 HTTP 环境不可写剪贴板时自动降级下载提示，Desktop 走 `clipboard.writeImage`）；「另存为高清图片」Web 端通过薄壳 BFF 透传 `morphdoc-server@0.6.0` `/api/v1/render/*` 预设能力，Desktop 端走本地离线高分渲染与原生保存对话框；精确 PDF 预览模式因渲染为栅格页面，诚实限定不支持图类 DOM 右键并提示切换模式或从工作室导出。 | 工程 | [[A2-isomorphic-ui-shell]] C18、[[02-m04-workbench-studios-and-sync]] S6 与 [预览与 PDF 一致性](../../.agents/skills/pdf-render-and-themes/SKILL.md) |
