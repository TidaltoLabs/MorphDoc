---
title: A1 · 通用渲染包设计
type: architecture
status: draft-v9
updated: 2026-12-25
---

# A1 · 通用渲染包设计

MorphDoc 将主题、分页和 PDF 导出作为三套可独立安装的能力，由宿主组合。第一阶段用 Mermaid、ECharts 和普通 Markdown 图片验证统一注册与媒体布局契约。兼容对照固定到 MorphDoc 发布提交 `af7e5f7`。

## 一、设计约束

| 编号 | 约束 | 类型 | 来源 |
| --- | --- | --- | --- |
| C1 | 通用包的公开入口由独立宿主调用。主题、分页和 PDF 核心的依赖图中均无 MorphDoc 应用或工作区包。 | 工程 | 独立包系列目标 |
| C2 | `paging-engine` 接受浏览器 DOM、样式和已解析的页面配置。Markdown 语法和围栏渲染由外层适配。 | 工程 | 通用 HTML 分页目标 |
| C3 | Mermaid、ECharts 和普通图片使用同一个实例级注册表。同类内容的匹配键唯一，注册冲突在启动时报告。 | 工程 | 统一注册方案 |
| C4 | 扩展按自身契约校验配置。宿主注册加载器，并决定文档可覆盖的字段及运行限制。 | 工程 | 统一注册方案与 [MorphDoc 安全约束](../../.agents/skills/pdf-render-and-themes/SKILL.md) |
| C5 | 普通图片、SVG 和 Canvas 产物共用一次媒体布局计算。尺寸使用 CSS 像素，媒体所在的行内、块级或容器上下文由布局输入表达。 | 工程 | 统一媒体布局方案 |
| C6 | Paged.js 0.4.3 将 handler 注册写入模块级列表。 | 客观 | [Paged.js 0.4.3 注册源码](https://raw.githubusercontent.com/pagedjs/pagedjs/v0.4.3/src/utils/handlers.js) |
| C7 | 区域测量产生局部约束，整篇文档统一确定断点、页码和媒体回填。回填后重新检查内容守恒。 | 工程 | [现有分页适配层](../PAGINATION.md#3-三层结构) |
| C8 | 主题包提供样式、资源和可选版式建议。宿主将建议解析为页面配置，显式页面设置优先。 | 工程 | [主题规范](../../.agents/skills/pdf-render-and-themes/SKILL.md)与[现有导出设置](../../apps/web/src/theme-margins.ts) |
| C9 | 分页预览与 PDF 使用同一份文档、主题、页面配置和分页运行时。PDF 由宿主选定的 Chromium 驱动输出。 | 工程 | [预览与 PDF 一致性](../../.agents/skills/pdf-render-and-themes/SKILL.md)及现有双端导出 |
| C10 | `markdown-it` 的 `render(src, env)` 同步返回 HTML。 | 客观 | [markdown-it 14.3.3 渲染入口](https://raw.githubusercontent.com/markdown-it/markdown-it/14.3.3/lib/index.mjs) |

分页引擎通过固定桥接层注册 Paged.js handler，按当前分页实例分派。Markdown 解析侧同步生成可序列化的块描述，浏览器侧异步加载和渲染。

## 二、包依赖与运行时组装

图中省略 `@tidaltolabs/`。实线从调用方指向软件依赖，虚线表示宿主组装或运行时传递。两个图表适配器与普通图片适配器共用同一个入口。

```mermaid
flowchart LR
    Host["MorphDoc 或其他宿主"]
    MarkdownIt["markdown-it"]

    subgraph Themes["主题包系"]
        ThemePack["markdown-theme-*"]
        ThemeEngine["markdown-themes-engine"]
        ThemePlugin["markdown-themes-engine/markdown-it"]
        ThemePack -. "提供清单、CSS 和资源" .-> ThemeEngine
        ThemePlugin --> ThemeEngine
    end

    subgraph Pagination["分页包系"]
        MarkdownPaging["markdown-paging"]
        Registry["内容块注册表"]
        PagingEngine["paging-engine"]
        PagedJs["Paged.js"]
        MarkdownPaging --> PagingEngine
        MarkdownPaging -. "按文档调用" .-> Registry
        Registry -. "交付统一内容块" .-> PagingEngine
        PagingEngine --> PagedJs
    end

    subgraph Media["内容块扩展"]
        MermaidAdapter["Mermaid 适配器"]
        EChartsAdapter["ECharts 适配器"]
        ImageAdapter["Markdown 图片适配器"]
        MermaidAdapter --> MermaidLibrary["Mermaid"]
        EChartsAdapter --> EChartsLibrary["markdown-echarts"]
    end

    subgraph PDF["PDF 包系"]
        PdfExport["paging-pdf"]
        PlaywrightDriver["Playwright Chromium 驱动"]
        ElectronDriver["Electron Chromium 驱动"]
        PlaywrightDriver -. "注入打印会话" .-> PdfExport
        ElectronDriver -. "注入打印会话" .-> PdfExport
    end

    ThemePlugin --> MarkdownIt
    MarkdownPaging --> MarkdownIt
    Host -. "组装文档样式和配置" .-> ThemeEngine
    Host -. "传入纯 HTML 根节点" .-> PagingEngine
    Host -. "选择并注册扩展" .-> Registry
    MermaidAdapter -. "注册" .-> Registry
    EChartsAdapter -. "注册" .-> Registry
    ImageAdapter -. "注册" .-> Registry
    ThemeEngine -. "宿主传入已解析样式" .-> PagingEngine
    PdfExport -. "调用浏览器中的分页运行时" .-> PagingEngine
```

| 包或入口 | 公共职责 | 依赖与装配 |
| --- | --- | --- |
| `markdown-themes-engine` | 注册已安装主题，设置实例默认主题，按次选择主题并解析样式和资源 | 核心接受主题清单与资源解析器。文件目录、字体包与 DOCX 主题仍由对应宿主能力接入 |
| `markdown-theme-*` | 发布版本化清单、CSS、资源和许可随附信息 | 安装后可直接通过模块导入。首个样板主题使用自有或许可明确的资源 |
| `markdown-themes-engine/markdown-it` | 输出文档容器和主题标识，读取本次渲染的主题选择 | 使用显式入口接入 `markdown-it`。宿主按次选择的已注册主题优先于实例默认主题 |
| `paging-engine` | 分页尺寸、边距、页眉页脚、页码、分页意图与布局校验 | 依赖 Paged.js 和浏览器 DOM。纯 HTML 调用方直接传入已准备的根节点和样式 |
| `markdown-paging` | 将 Markdown 内容映射到可分页的 DOM 或注册内容块，调度同一套布局运行时 | 依赖 `markdown-it` 和 `paging-engine`。图表引擎通过宿主注册 |
| 内容块适配器 | 识别输入、校验配置、加载渲染器并交付结果 | Mermaid 可发布为 `markdown-paging-mermaid`。ECharts 适配器消费现有 `markdown-echarts`。普通图片采用同一注册接口 |
| `paging-pdf` | 调用已选定的渲染运行时，等待结果，生成 PDF 并释放运行资源 | Node 或 Electron 主进程入口。Playwright 与 Electron 驱动按宿主选用，浏览器分页入口可独立加载 |

主题 CSS 按 `base → entry → print` 组合。宿主在每次渲染前解析主题和页面设置，再将结果传给分页运行时。换主题或字体会改变可测几何，应重新测量和分页。已有 `#write` 及其样式由 MorphDoc 兼容入口保持。具体的主题资产授权沿用 [第三方主题说明](../../themes/THEME_NOTICE.md)。

## 三、运行环境

| 环境 | 持有的对象 | 通路 |
| --- | --- | --- |
| Markdown 解析端 | markdown-it、注册声明、可序列化的文档和块描述 | 同一份解析结果可以送到预览 iframe 或 PDF 渲染页 |
| 浏览器预览页 | 渲染根节点、已解析样式、扩展加载器、分页实例 | 准备资源及媒体，调用分页并展示结果 |
| Node 的 PDF 服务 | Playwright 引擎与请求级浏览器会话 | 载入同一浏览器分页入口，在该会话完成分页，再调用 `page.pdf()` |
| Electron 主进程 | 隔离的渲染窗口及打印驱动 | 载入同一分页入口，收到就绪结果后调用 `webContents.printToPDF()` |

DOM 与已渲染媒体留在运行它们的浏览器会话中。宿主跨进程传送可序列化的输入、配置和结果摘要。驱动负责会话、网络访问策略、超时和释放。预览和 PDF 共用页尺寸与页饰，打印阶段关闭原生重复页饰。DOCX 的媒体捕获与表格几何仍经 MorphDoc 的兼容入口调用，共享分页可同时服务这条通路。 [桌面导出](../../apps/desktop/src/electron-pdf-generator.ts) · 原 `apps/server/src/pdf-engine.ts`（已迁入 `@tidaltolabs/morphdoc-server`）· 原 `packages/preview-engine/src/docx-media-runtime.ts`（已迁入 `@tidaltolabs/markdown-docx`）

## 四、内容块及渲染结果

以下名称用于标识本设计的契约，实际签名由第一阶段验证后确认。

| 数据 | 最小字段 | 生命周期与含义 |
| --- | --- | --- |
| 内容块描述 | 扩展 ID、稳定的块 ID、来源类型、可序列化定义 | 解析后生成并随文档传递。来源包括带语言名的围栏和 Markdown 图片 token |
| 渲染上下文 | 渲染目标、当前文档可用宽高、样式及资源解析入口、取消信号 | 每次渲染独立。宿主决定输出目标和资源权限，扩展读取上下文完成渲染 |
| 媒体结果 | 块 ID、已就绪的视觉节点、逻辑宽高或宽高比、可选图注和替代文本 | 同一浏览器会话中的临时产物。视觉节点可由普通图片、内联 SVG、SVG 图片或 Canvas 的静态图像提供 |
| 媒体布局输入 | 视觉尺寸、可用空间、行内或块级位置、图注与关联标题占用、保持同页意图 | 由文档上下文形成。宽高以 CSS 像素传入，采样像素只描述图像质量 |
| 渲染诊断 | 扩展 ID、块 ID、失败阶段、可展示的信息 | 归因到具体内容块。扩展错误可显示局部占位，内容守恒失败由分页结果报告 |

### 统一媒体布局入口

1. 图片适配器在解析阶段识别 Markdown 图片 token，将引用、替代文本和位置交给注册表。图表适配器将围栏定义交给同一注册表。三类内容在浏览器阶段均产出媒体结果。
2. 测量前先等待字体和图像资源。普通图片用实际显示尺寸或内在比例确定逻辑尺寸。内联 SVG 用显示盒或 `viewBox` 确定尺寸。Canvas 输出进入静态分页前冻结成图像，并把原逻辑宽高与位图采样尺寸一并交给适配层。内联 SVG 可以保留为矢量节点。
3. 一处媒体计算根据内容宽度、可用高度、图注和关联标题确定缩放。行内图片保留行内位置并遵守容器宽度。独立媒体的宽度上限取内容区与容器宽度的较小值，高度预算扣除图注和关联标题。优先使用已测得的显示尺寸，溢出时等比例缩小。
4. 独立媒体连同图注和需要跟随的标题提交同页意图。分页引擎统一处理换页与回填，并校验每个源媒体块只出现一次。分页重试复用已就绪的视觉节点或静态图像。容器宽度、主题、扩展配置或输出目标变化时重新计算受影响的结果。

现有图片和图表已共用部分尺寸函数。第一阶段将它们收敛为同一个入口，并保留普通行内图与独立图的现有语义（原原型 `packages/preview-engine/src/document-image-fit.ts`、`packages/preview-engine/src/diagram-page-fit.ts` 已并入 `@tidaltolabs/markdown-document`）。

## 五、注册、加载与配置契约

| 接口 | 调用方与输入 | 必须交付的结果 |
| --- | --- | --- |
| 注册扩展 | 宿主传入扩展 ID、契约版本、匹配键、配置校验器及浏览器加载器 | 注册项归属于当前实例。匹配键使用围栏语言或图片 token 类型。重复注册和版本不兼容在初始化时报告 |
| 识别并描述内容块 | Markdown 适配器传入 token、源位置和本次解析配置 | 生成稳定块 ID、类型化定义和占位。未匹配的围栏采用普通代码渲染 |
| 按需加载 | 文档包含已注册类型的占位时，由浏览器侧调用宿主给出的加载器 | 同一运行环境复用成功加载的模块和正在进行的加载。失败返回可诊断状态，后续请求可重新调用加载器 |
| 解析有效配置 | 扩展接收宿主配置及该块允许的覆盖值 | 扩展校验并返回规范化配置。可配置范围随扩展更新，新增引擎选项由该扩展处理 |
| 渲染与释放 | 运行时传入定义、规范化配置及渲染上下文 | 交付媒体结果或局部诊断。取消后释放当前块的临时资源，过期结果退出当前文档 |

Markdown 内容用语言名选择已注册模块。宿主通过本地注册项决定实际模块和资源解析位置。同一文档的加载与渲染遵守宿主的取消及资源限制。

**配置合并顺序**采用扩展默认值 → 宿主实例配置 → 该块获准覆盖的配置 → 宿主强制限制。页面宽高和目标属于共同上下文，Mermaid 的主题、布局、前置配置与 ECharts 的主题注册表、布局模式及输出策略由各自的适配器解释。

- **Mermaid**加载器可按布局需求注入额外布局模块。适配器管理 `initialize` 的站点配置及加载生命周期。对同一运行环境中的不同站点配置，初始化与渲染批次需要串行或隔离。图表作者的 front matter 只应用获准字段，`securityLevel` 和资源限制跟随宿主策略。 [Mermaid 11.16.0 配置](https://raw.githubusercontent.com/mermaid-js/mermaid/mermaid@11.16.0/docs/config/configuration.md) · 原 `packages/preview-engine/src/mermaid-config.ts`（已迁入 `@tidaltolabs/markdown-document`）
- **ECharts**沿用已发布包的围栏协议、主题注册和浏览器输出接口。适配器将 Web 或 PDF 的输出意图翻译为宿主渲染选项，再从 SVG 或 PNG 结果生成媒体块。验证阶段覆盖默认 SVG 和指定静态 PNG。 [markdown-echarts v0.5.1 浏览器用法](https://github.com/TidaltoLabs/markdown-echarts/blob/v0.5.1/README.md#浏览器渲染)
- **普通图片**由 Markdown 图片 token 进入，沿用宿主的图片资源解析和替代文本。其加载器负责取得可解码的图像，随后交给与图表相同的计算入口。

普通 `html` 围栏按代码显示。宿主日后可以注册显式的 HTML 预览扩展。围栏外的原始 HTML 默认按当前策略关闭，启用时先通过 Markdown 入口的安全过滤，再进入分页。纯 HTML 宿主提供已通过其内容和资源策略的 DOM。

## 六、渲染流程

1. 宿主注册所需的主题和扩展，解析主题、明确纸张及页饰，在 Markdown 端生成正文和占位。
2. 浏览器运行时挂载正文与样式，测出文档和容器的可用宽度，按实际出现的块类型加载扩展并渲染。
3. 统一计算普通图片、SVG 与 Canvas 静态图像的媒体布局，将局部约束交给一次整篇分页。断点、表头、页码和回填由共享分页运行时统一完成。
4. 预览使用分页结果，PDF 驱动在同一浏览器会话中打印已就绪的页面。当前运行结束后释放临时资源，返回页面摘要和诊断。

## 七、第一阶段验收

| 验证项 | 通过条件 |
| --- | --- |
| 独立加载和注册 | 用同一注册契约接入 Mermaid、ECharts 与普通图片。一份只有普通图片的文档只加载图片处理入口。新增内容块的接入通过宿主注册完成 |
| 统一媒体计算 | 选用相同的逻辑尺寸与可用空间，三类媒体得到一致的缩放结果。ECharts 的 SVG 和 Canvas 生成的 PNG 显示尺寸一致。高采样像素倍率只影响清晰度 |
| 分页回归 | 用窄纸和两级连续标题检验超高媒体适配。独立媒体、图注和关联标题同页，行内图片保留原位置，媒体块分页前后数量一致。跨页表格行守恒，DOCX 仍可按原配置获取几何 |
| 配置隔离 | 两份文档使用不同 Mermaid 配置时图表各自生效，文档配置无法覆盖宿主的受保护字段。ECharts 的输出格式经宿主配置切换，普通图片继续正确加载 |
| 扩展故障 | 模拟加载失败、无效配置、超时和取消。错误能定位到块，其他正文可继续分页，过期媒体不会进入后来任务 |
| 宿主边界 | 用纯 HTML 和生成的 Markdown DOM 调用同一个分页内核。Web 与 Electron 首轮兼容对照核对页数、页饰、图表完整性和可搜索正文，使用当前 MorphDoc 导出作参照 |

第一阶段冻结公共注册、媒体与分页输入边界。独立发布主题集合、迁移 PDF 编排和适配器发布节奏在各自实施阶段确认。

## 八、校准记录

2026-12-05 · draft-v1。合并包系与扩展注册两版讨论图。Mermaid、ECharts 与普通图片采用同一注册面，布局计算统一消费媒体结果。后续兼容实测引起的调整以追加校准记录保留。

2026-12-05 · draft-v2。第一阶段在原 `packages/preview-engine`（后已沉淀入 `@tidaltolabs/markdown-document`）中验证注册和媒体布局，Markdown 解析端沿用既有占位。扩展通过同一注册契约声明渲染阶段。Mermaid 在测量容器的分页样式挂载前生成图形，以保持基线的字体测量结果。ECharts 和普通图片在测量阶段就绪。两阶段的产物均进入同一媒体布局入口。

## 九、独立仓库与接入方式校准（draft-v3）

| 编号 | 约束 | 类型 | 来源 |
| --- | --- | --- | --- |
| C11 | 主题、分页和 PDF 各维护一个独立仓库，在 MorphDoc 根目录下作为三个平级 Git submodule 登记。每个仓库可独立构建、测试及发布所辖 npm 包。 | 工程 | 独立包系列目标与仓库划分确认 |
| C12 | 源码联调显式使用 submodule。MorphDoc 的正式构建根据包清单和锁文件安装已发布的 npm 包，可在未检出 submodule 的环境中完成。 | 工程 | MorphDoc 构建接入方式确认 |

### 仓库、子模块与 npm 包

| 独立仓库 | MorphDoc 中的子模块路径 | 发布的 npm 包或入口 |
| --- | --- | --- |
| `TidaltoLabs/markdown-themes` | `submodules/markdown-themes` | `@tidaltolabs/markdown-themes-engine`（含 `/markdown-it` 入口）、`@tidaltolabs/markdown-theme-assets` 和 15 个主题包 |
| `TidaltoLabs/paging-engine` | `submodules/paging-engine` | `@tidaltolabs/paging-engine`、`@tidaltolabs/markdown-paging`、`@tidaltolabs/markdown-paging-mermaid` 和 `@tidaltolabs/markdown-paging-echarts`。普通图片适配器随 `markdown-paging` 提供。ECharts 适配包依赖 `@tidaltolabs/markdown-echarts` |
| `TidaltoLabs/paging-pdf` | `submodules/paging-pdf` | `@tidaltolabs/paging-pdf` 及 Playwright、Electron 打印驱动接入入口 |

`submodules/` 位于现有 pnpm workspace 的 `apps/*` 和 `packages/*` 匹配范围之外。MorphDoc 用三个 Git 指针分别固定联调的源码提交。各独立仓库维护自己的 CI、CHANGELOG 和版本标签，并发布自身负责的 npm 包。MorphDoc 升级正式依赖时更新包声明与 `pnpm-lock.yaml`。

### 依赖方向

图中省略 `@tidaltolabs/`。实线表示 npm 消费方向，虚线表示传入数据、调用运行时或注入驱动。

```mermaid
flowchart LR
    Host["MorphDoc 或其他宿主"]
    ThemeEngine["主题引擎"]
    ThemePack["按需安装的主题包"]
    MarkdownPaging["Markdown 分页适配"]
    PagingEngine["浏览器分页引擎"]
    PdfExport["PDF 导出入口"]
    Driver["宿主的 Playwright 或 Electron 驱动"]

    Host --> ThemeEngine
    Host --> ThemePack
    Host --> MarkdownPaging
    Host --> PagingEngine
    Host --> PdfExport
    ThemePack -. "由宿主注册清单与资源" .-> ThemeEngine
    ThemeEngine -. "由宿主传入已解析的样式" .-> PagingEngine
    MarkdownPaging --> PagingEngine
    PdfExport -. "在浏览器会话中调用公开分页入口" .-> PagingEngine
    Driver -. "由宿主注入打印会话" .-> PdfExport
```

分页仓库的核心依赖 Paged.js。Markdown 适配层消费分页核心，Mermaid 和 ECharts 由可选适配层加载。PDF 仓库使用已发布的分页运行时，由 Node 或 Electron 宿主提供浏览器驱动。三个独立仓库均按 C1 使用公开契约，MorphDoc 在应用层完成最终组装。

## 十、公开仓库落地校准（draft-v4）

`paging-pdf` 为正式仓库名。主题、分页与 PDF 分别采用第九节所列的平级子模块路径。三个公开仓库各自维护 README 和许可证。 [markdown-themes](https://github.com/TidaltoLabs/markdown-themes) · [paging-engine](https://github.com/TidaltoLabs/paging-engine) · [paging-pdf](https://github.com/TidaltoLabs/paging-pdf)

分页仓库已抽取浏览器分页核心、统一注册与媒体布局、Markdown 图片适配，以及独立可选的 `@tidaltolabs/markdown-paging-mermaid` 和 `@tidaltolabs/markdown-paging-echarts`。独立仓库运行类型检查、单元测试及真实 Chromium 验证。主题和 PDF 仓库现阶段提供各自的设计与接入说明。

子模块按提交固定源码联调版本，Docker 构建上下文排除 `submodules/`。分页包首次通过 npm 发布前，MorphDoc 继续使用现有 `preview-engine` 兼容入口和锁定的 npm 依赖。首次接入已发布分页包时，通过应用的包清单和锁文件切换。

## 十一、整体兼容与统一收口（draft-v5）

| 编号 | 约束 | 类型 | 来源 |
| --- | --- | --- | --- |
| C13 | 三仓先按固定提交构建并验证各个 npm 压缩包，MorphDoc 以实际打包产物验证发布前集成。 | 工程 | [[D1-independent-rendering-repositories]] |
| C14 | 保持原有主题 ID、Markdown 输入、分页、Web/Electron PDF 和 DOCX 的外部表现，以相同环境和发布提交 `af7e5f7` 的样例对照。 | 工程 | [[M01-independent-rendering-packages]] |

独立仓库维护本仓版本与工程文档，MorphDoc 维护跨仓验收与部署。兼容阶段保留本地自定义主题、主题共享字体、资源策略及 DOCX 表格几何的宿主语义。`paging-engine` 的既有 `v0.1.0` 标签记录独立制品验收，统一 npm 发布在三仓和宿主对照通过后进行。

## 十二、宿主接入校准（draft-v6）

MorphDoc 的 Markdown 解析继续处理资源与安全过滤，图片标记和 Mermaid 围栏由独立适配器接入。预览适配层将 `#write`、主题 CSS、页饰和渲染目标传给分页引擎，使用同一注册表加载 Mermaid、ECharts 与普通图片。Web 和 Electron 分别把同一分页回执交给独立 PDF 包的 Playwright 和 Electron 驱动。

Web 在运行时从已安装的主题包解析资源。Electron 构建时从同一批包收集主题文件到应用资源目录，保留现有本地 URL 与自定义主题目录。DOCX 在分页后复用连续预览采集媒体和表格几何，最终生成仍沿用现有 Pandoc 管线。对照结论见 [[M01-independent-rendering-packages]]。

## 十三、图表源码联调校准（draft-v7）

第九节的三个子模块对应首次拆分的仓库。已独立发布的 `markdown-echarts` 加入同一层级，沿用 C12 的构建规则。

| 编号 | 约束 | 类型 | 来源 |
| --- | --- | --- | --- |
| C15 | `TidaltoLabs/markdown-echarts` 在 MorphDoc 中登记为 `submodules/markdown-echarts`，其 Git 指针固定到正式依赖版本对应的发布提交。 | 工程 | [[D1-independent-rendering-repositories]] |

图表源码固定到 `v0.5.1`（`441ab76`），分页源码固定到 `v0.2.2`（`622635d`）。Web、Markdown 渲染器与共享预览引擎直接声明 `@tidaltolabs/markdown-echarts@0.5.1`。`pnpm-workspace.yaml` 定向覆盖 `@tidaltolabs/markdown-paging-echarts@0.2.2` 的图表传递依赖，四处通过锁文件解析同一个正式 npm 实例。分页核心和三个 Markdown 适配器使用正式 npm 版 `0.2.2`，四个源码子模块位于 pnpm 工作区及 Docker 构建上下文之外。

图表公开渲染入口从规范化的 option 派生完整 `ThemeStats`。宿主传入主题、输出模式及容器尺寸，统计形状和运行期校验由图表版本提供。双轴组合图、漏斗和桑基的兼容基线与严格接入门禁见 [[M02-strict-chart-integration]]。

MorphDoc 通过 Markdown 围栏插件和分页适配器调用图表库的公开渲染入口。图表库按规范化的 option 派生完整的 `ThemeStats`，预览、分页和 PDF 共用此路径。

## 十四、源码联调总仓迁出校准（draft-v8）

随 `markdown-stream` 与 `markdown-block-styler` 等通用组件持续拆分，将公用源码子模块继续保留在 MorphDoc 产品仓内已不再合适。按 [[D2-markdown-kit-workspace]]，原挂在 MorphDoc 下的 6 个子模块（`markdown-echarts`、`markdown-themes`、`markdown-stream`、`markdown-block-styler`、`paging-engine`、`paging-pdf`）已整体迁出至独立的生态协同总仓 [TidaltoLabs/markdown-kit](https://github.com/TidaltoLabs/markdown-kit)。

| 编号 | 约束 | 类型 | 来源 |
| --- | --- | --- | --- |
| C16 | 6 个通用组件子仓统一由独立总仓 `TidaltoLabs/markdown-kit` 聚合联调与版本对齐；MorphDoc 不再维护 `.gitmodules` 与 `submodules/`，继续遵守 C12 仅通过 `package.json` 与 `pnpm-lock.yaml` 消费已发布的 npm 包。 | 工程 | [[D2-markdown-kit-workspace]] |

> 注：第九节 C11、第十三节 C15 中记录的 `submodules/*` 路径为历史状态快照；当前源码联调目录统一位于 `markdown-kit/repos/*`。

## 十五、安全 HTML 渲染与混合解析校准（draft-v9）

依据 [[03-html-rendering-and-sanitization]] 调研结论与 [[D4-safe-html-rendering-architecture]] 决策，在保持本文档 `C1`–`C16` 既有边界不变的前提下，引入 L0 基础包 `@tidaltolabs/markdown-html`，补齐原生受控 HTML、显式 HTML 渲染围栏、Markdown ↔ HTML 双向混合嵌套、6 层语义覆盖合并与 GitHub README 头部高保真渲染契约。

| 编号 | 约束 | 类型 | 来源 |
| --- | --- | --- | --- |
| C30 | 普通代码围栏（```` ```html ````、```` ```xml ````、```` ```jsx ````、```` ```vue ````、```` ```markdown ```` 等）与行内反引号必须由词法保护扫描器提前锁定，100% 按源代码高亮或原样展示，严禁参与 HTML 渲染或混合预处理；仅显式渲染围栏（```` ```html preview ````、```` ```html render ````、```` ```html-preview ````、```` ```{=html} ````）渲染为独立 `.md-html-block` 容器。 | 工程 | [[03-html-rendering-and-sanitization]] §3.3 与 [[D4-safe-html-rendering-architecture]] |
| C31 | Markdown ↔ HTML 双向混合解析必须严格遵循 8 类处置矩阵：安全块级语义容器支持带空行、无空行或 `markdown="1\|block\|span"` 混合解析并剥离 ≥4 空格美化公共缩进；`<pre>`、`<code>`、`<style>`、`<svg>`、`<textarea>` 及全部属性值严格豁免；在 AST 规整与标准 HTML5 解析层提前消除 `<p>` 内块级元素、嵌套 `<a>`、重复主标题语义与未闭合标签泄漏。 | 工程 | [[03-html-rendering-and-sanitization]] §3.1–3.3 |
| C32 | 重复声明语义必须遵循 6 层确定性级联优先级（`宿主安全与分页红线 > 用户合法内联 style > 围栏 Scoped style > HTML 显式表现属性归一化层 > Markdown 语义默认层 > 主题默认 CSS`）。内联 `style` 与围栏 `<style>` 须经 `css-tree` 按原始声明顺序校验，保留简写与长写相对顺序、同属性取 Last-Valid-Wins（非法剔除时回退前值）、统一剥离 `!important` 并产出诊断；围栏样式隔离严禁使用 Shadow DOM，必须采用 AST 级 Scoped CSS 选择器前缀重写。 | 工程 | [[03-html-rendering-and-sanitization]] §4、§6 与 Paged.js `0.4.3` 分页兼容前提 |
| C33 | GitHub 开源仓库 README 一级适配（`#gh-light-mode-only`/`#gh-dark-mode-only` 与 `<picture>` 深浅双图择一裁剪、徽章行 `.md-html-badge-row` 行内防拉伸防竖排、`align`/`valign`/`width`/`height`/`colspan`/`rowspan`/`border` 抗主题覆盖、双栏对比布局表、`<video>`/`<audio>` 静态降级）由 `@tidaltolabs/markdown-html` 统一承载；全部有效 HTML `<img src>` 与命中分支 `<source srcset>` 必须并入 `imageSourceMap` 并沿用既有 SSRF/路径穿越/SVG 安全防线。 | 工程 | [[03-html-rendering-and-sanitization]] §5–6 与 [MorphDoc 安全约束](../../.agents/skills/pdf-render-and-themes/SKILL.md) |
| C34 | `@tidaltolabs/markdown-html` 必须保持纯粹 L0 零宿主耦合（严禁依赖 `apps/*` 或其他产品包，与 `C1` 一致），提供 `.`、`./css`、`./assets`、`./styles.css` 四个标准子路径导出。阶段 1–2 允许按 [[D4-safe-html-rendering-architecture]] 暂驻 `packages/markdown-html` 本地孵化并用 Storybook 沙箱收敛；定稿迁出至 `TidaltoLabs/markdown-kit` 并完成锁步发版后，须移除本地孵化目录以完全恢复 `C16` 纯 npm 锁文件消费。 | 工程 | [[D4-safe-html-rendering-architecture]] 与 `C1` / `C16` |
| C35 | 多格式输出保持语义一致：连续预览、分页预览与 PDF 共享同一清洗后 `#write` DOM 与分页运行时（`C9`），分页引擎图片就绪等待须覆盖全部有效 HTML `<img>`；`<details>` 支持连续预览折叠与打印/PDF 默认展开双态；大纲、滚动同步锚点与封面 `firstBodyHeading` 须剥离标题内联 HTML 仅保留纯文本；DOCX 管线按复杂度分流（简单语义 HTML 走 Pandoc 原生转换，复杂围栏 HTML 块走浏览器高清截图嵌入）。 | 工程 | [[03-html-rendering-and-sanitization]] §1、§5 与 `C9` |

### `@tidaltolabs/markdown-html` 子路径与跨仓消费拓扑

```mermaid
flowchart TB
    subgraph HtmlPkg["@tidaltolabs/markdown-html（L0 独立引擎）"]
        Main["主入口（.）：策略 / 混合预处理器 / markdownItHtml / 平衡清洗"]
        Css["./css：css-tree 白名单校验 / 顺序保真合并 / Scoped CSS 编译"]
        Assets["./assets：深浅图择一裁剪 / HTML 图片提取与回写"]
        Styles["./styles.css：表现属性归一化 / 徽章流 / 布局表 / .md-html-block"]
    end

    Main --> Css
    Main --> Assets
    HtmlPkg --> Styler["markdown-block-styler（L1 围栏协调）"]
    HtmlPkg --> Paging["paging-engine（L1 HTML 图片等待与分页守恒）"]
    HtmlPkg --> Doc["markdown-document（L2 渲染与大纲纯文本剥离）"]
    Doc --> Docx["markdown-docx（L2 语义透传与围栏截图分流）"]
    Doc --> Server["morphdoc-server 与 MorphDoc 宿主"]
```
