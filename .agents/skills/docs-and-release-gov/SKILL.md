---
name: docs-and-release-gov
description: 涉及 Git 提交、发版打标（release: 与 annotated tag）、版本号调整或 scripts/version.mjs 校验、M04+ 里程碑前置调研、docs/ 工程文档编撰或 pnpm run docs:check 校验时使用。
---

# Git 提交、发版、版本与工程文档治理规范

## 1. 开发验证分项命令与提交前检查清单

分项命令包括：

```text
pnpm run docs:check
pnpm test
pnpm run typecheck
pnpm run build
pnpm run build:storybook
```

其中 `pnpm run docs:check` 与 `test:docs` 已纳入 `pnpm test`；`pnpm run build:storybook` 已并入 `pnpm run ci:local` 与 CI 的 `Build` 任务。

任何功能提交前至少满足：

- `pnpm run docs:check` 文档链路、编号、frontmatter 与本地引用校验通过；
- 相关单元测试通过；
- 全项目类型检查通过；
- 生产构建通过；
- `@tidaltolabs/morphdoc-ui` 单测与 `pnpm run build:storybook` 通过；如涉及 UI、动效或品牌资产改动，须先完成 Storybook 目视确认；
- `git diff --check` 无空白错误；
- 未意外纳入 `node_modules`、`dist`、临时文件或用户文档。

如涉及 PDF 输出，还须按 [pdf-render-and-themes](../pdf-render-and-themes/SKILL.md) 的端到端样例清单完成 PDF 页面渲染检查。

## 2. Git 提交与发版标签规范

- 默认分支为 `main`。
- 提交前先检查 `git status --short` 和 `git diff`。
- 不覆盖或混入与当前任务无关的用户修改。
- 一个提交只表达一个清晰阶段。
- 提交信息前缀使用标准英文，正文使用简体中文，例如：

```text
feat: 实现网页实时预览
fix: 修复表格跨页断裂
docs: 更新内网部署说明
chore: 初始化项目骨架
```

- 不修改或重写已有提交，除非用户明确要求。
- 版本标签必须指向专门的发布提交。发布提交信息使用标准英文前缀 `release:`，简体中文正文必须完整列出该版本的新增能力、问题修复、兼容性或部署变化、验证结果和发布产物，不得只写版本号或简略摘要。
- 版本标签使用 annotated tag；标签说明应与发布提交正文保持一致，完整记录本版本更新，不得使用只有版本号的标签说明。

## 3. 版本号与里程碑绑定规则（`x.y.z`）

- **`y` 位对应大里程碑**：每个新功能里程碑独立占用一个 `y` 位版本区间（`0.y.z`），验收通过后打 `0.y.0`（具体每个里程碑占用的 `y` 号以 [ROADMAP.md](../../../ROADMAP.md) 中经用户确认的映射为准）。
- **`z` 位对应维护迭代**：同里程碑内的缺陷修复与性能优化递增 `z`（`0.y.1`、`0.y.2`…），**不得**未立项擅自跳升下一个 `y`；预发布迭代使用 `-beta.N` / `-rc.N` 后缀。
- **`x` 位对应主版本**：仅在发生不兼容重大变更或达成首个对外稳定大版本时升级至 `1.0.0`。
- **版本号唯一出处**：手写版本号只允许存在于根 `package.json` 与 `apps/desktop/package.json`（由 `scripts/version.mjs check` 强制守卫），非白名单文档不得写死当前版本字面量；跨里程碑发版时必须同步更新 `ROADMAP.md`、`CHANGELOG.md` 与 `docs/releases/`。

## 4. 里程碑开工前置调研门禁（`M04+`）

每个新里程碑（`M04+`）进入编码阶段前，必须先在 `docs/milestones/M<NN>-<slug>.md` 完成并落盘前置调研：

1. **内部前置调研（必做）**：写清可复用模块、须改动或新增的接口、与既有冻结架构（`A1`/`A2`）及决策（`D1`–`D3`）的冲突点、数据模型及测试耦合点。
2. **外部前置调研（按需必判）**：凡涉及新增外部库、浏览器/Electron 新特性或平台能力核查，须落盘 `docs/research/<NN>-<slug>.md`，结论严格标注 `[官方]`（附来源链接）、`[推断]`、`[待确认]`（附验证方式）或 `[未找到]`，并在里程碑中建立 `[[...]]` 双链。
3. **跨模块与重大取舍留痕**：存在跨模块长期约束时沉淀到 `docs/architecture/A<N>-*.md`（约束编号 `C<N>` 全局唯一递增不重用）；有长期取舍代价的重大决策记入 `docs/decisions/D<N>-*.md`，推翻旧决策时将其 `status` 改为 `superseded`（不删除原文）。

## 5. `docs/` 双层文档域与 Frontmatter 规范

- **受治理工程文档域（`docs/` 五子目录）**：
  - `docs/architecture/`（`A<N>-<slug>.md`）；
  - `docs/decisions/`（`D<N>-<slug>.md`）；
  - `docs/milestones/`（`M<NN>-<slug>.md`）；
  - `docs/research/`（`<NN>-<slug>.md`）；
  - `docs/reviews/`（`R<N>-<slug>.md`）。
- **专项指南、实时进度与归档域**：
  - `docs/PROGRESS.md`、`docs/WORKFLOW.md`、`docs/RELEASE.md`、`docs/THEMES.md`、`docs/PAGINATION.md`、`docs/PANDOC_DISTRIBUTION.md`、`docs/releases/`（自动与发版记录）与 `docs/archive/`（早期归档）。
- **Frontmatter 必填字段与枚举**（`AGENTS.md`、`ROADMAP.md` 与 `docs/**/*.md` 除 `docs/releases/v*.md` 外均须遵守，由 `pnpm run docs:check` 校验）：
  - `title`：文档标题；
  - `type`：`index` | `architecture` | `decision` | `milestone` | `research-report` | `review-record` | `guide` | `progress` | `archive` | `roadmap` | `agents-guide`；
  - `status`：`draft` | `draft-v<N>` | `active` | `accepted` | `completed` | `superseded` | `archived`；
  - `updated`：`YYYY-MM-DD`。
- **双链规则**：工程文档之间优先使用 `[[文件名不含扩展名]]` 双链；外部链接与文件相对路径须保持有效，不可存在悬空引用。
