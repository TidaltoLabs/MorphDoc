---
title: R2 · 同构外壳与 M03 工程文档一致性审查
type: review-record
status: completed
updated: 2026-12-15
---

# R2 · 同构外壳与 M03 工程文档一致性审查

## 一、范围与方法

本次审查在 **M03 正式版收口冻结前** 执行，覆盖范围包括：

- 顶层规约与入口：[AGENTS.md](../../AGENTS.md)、[ROADMAP.md](../../ROADMAP.md)、[README.md](../../README.md)
- 工程文档与流程：[docs/README.md](../README.md)、[docs/PROGRESS.md](../PROGRESS.md)、[docs/WORKFLOW.md](../WORKFLOW.md)
- 架构规格：`docs/architecture/`（[[A1-rendering-packages]]、[[A2-isomorphic-ui-shell]]、索引）
- 决策记录：`docs/decisions/`（[[D1-independent-rendering-repositories]]、[[D2-markdown-kit-workspace]]、[[D3-storybook-first-ui-design-system]]、索引）
- 里程碑与调研：`docs/milestones/`（[[M01-independent-rendering-packages]]、[[M02-strict-chart-integration]]、[[M03-ink-wash-ui-and-direct-print]]）、`docs/research/`（[[01-rendering-package-baseline]]）
- 审查记录：`docs/reviews/`（[[R1-rendering-bootstrap-audit]]、索引）

审查方法结合「机械五项」（`[[...]]` 双链完整性、编号唯一连续性、版本映射、相对路径有效性、frontmatter 字段）与「逻辑四项」（主题级矛盾、数字矛盾、章节引用有效性、术语一致性）及规范对齐检查。

---

## 二、机械与逻辑审查结果

### 1. 阻断级问题

**无问题。**（全库无破坏性结论冲突、无编号抢号/重号、非白名单文档无当前版本号字面量残留。）

### 2. 建议级问题（均纳入阶段二修复）

| 编号 | 位置 | 问题描述 | 修复方式 |
| --- | --- | --- | --- |
| `AUD-01` | `docs/architecture/A1-rendering-packages.md:106,127,143,173` | 仍包含 6 处指向已迁出/删除内部包的相对链接（`../../apps/server/src/pdf-engine.ts`、`../../packages/preview-engine/*`），导致 Markdown 链路实测报死链 | 保留原技术描述但将失效相对链接改为行内代码路径并注明已迁入 `@tidaltolabs/markdown-document` / `@tidaltolabs/markdown-docx` / `@tidaltolabs/morphdoc-server` |
| `AUD-02` | `docs/WORKFLOW.md:32-34,116-119` | 升级依赖指引与夹具说明仍提及已迁出的 `packages/renderer`、`packages/preview-engine` 及其单测路径 | 校准为按 `pnpm-lock.yaml` 消费 `@tidaltolabs/markdown-*` 公共包与 `e2e/tests/` 现行夹具消费路径（保留 `markdown-kit` 跨仓指引） |
| `AUD-03` | `docs/README.md:5,11` 与 `docs/architecture/A2-isomorphic-ui-shell.md:4,11` | `docs/README.md` 更新日期滞后且未体现 `M03` / `A2` / `D3` 同构外壳体系；`A2` 状态仍为 `draft-v1` 与第二轮校准（`draft-v2`）对齐不足 | 阶段二及正式版封箱时将 `A2`、`docs/README.md`、`docs/reviews/README.md`、`docs/architecture/README.md` 状态与日期同步更新 |
| `AUD-04` | `README.md`（项目目录 `themes/` 项） | `themes/` 目录内含 14 个独立主题文件夹，第 15 套（`Slate`）随 `@tidaltolabs/markdown-theme-slate` / 引擎提供；需写明「14 套仓库内置目录 + 内置 Slate = 15 套主题」避免读者盘点目录产生数字误解 | 在 `README.md` 目录说明中准确标明构成来源 |

### 3. 核验通过项（无问题）

- **编号连续与唯一性**：架构 `A1`–`A2`（约束 `C1`–`C22`）、决策 `D1`–`D3`、里程碑 `M01`–`M03`、审查 `R1`–`R2` 全部连续唯一、零重号。
- **双链完整性**：全库 `[[...]]` 双链（含 `docs/research/`）全部解析到唯一目标文件。
- **章节引用与规范对齐**：`AGENTS.md §6.5` 与 `D3` / `A2` / `M03` 一致；`M01`–`M03` 均完整包含九段结构；`README.md` 全部本地图片链接（LOGO 与 5 张实机截图）均存在且经 `read_file` 目视确认。

---

## 三、登记但不修（含理由）

| 文件与位置 | 现象 | 保留理由 |
| --- | --- | --- |
| `docs/research/01-rendering-package-baseline.md`、`docs/milestones/M01-*`、`M02-*`、`docs/decisions/D1-*`、`D2-*`、`docs/archive/V0.6.*.md`（原位于 `docs/` 根） | 仍记录拆分早期子模块、Paged.js 独立包与早期目录结构 | 属于合法的历史决策/调研/里程碑存档，改写会破坏可追溯性；最新边界已由 `D2`、`A1` 第 14 节及 `D3`/`A2` 覆盖 |
| `README.md` 正文 `![标题](地址)` | 机械脚本将其误识为 Markdown 链接 | 处于行内反引号代码示例内，属工具正则误报 |

---

## 四、冻结基线

- **冻结含义**：随 `M03` 正式版发布，`A1`（`C1`–`C16`）与 `A2`（`C17`–`C22`）共同构成 MorphDoc「公有底座 + 徽墨黛青同构产品外壳」冻结架构基线；此后涉及跨端外壳隔离、标题栏 IPC 或直连打印契约的变更，须通过 `eng-decision` 记录或向 `A2` 追加校准节，并在 `AGENTS.md` / `packages/ui`（Storybook）同步更新。
- **待办**：进入阶段二执行 `AUD-01`–`AUD-04` 修复并复查机械链路零报错，随后完成 `M03` 正式封箱与版本发布。
