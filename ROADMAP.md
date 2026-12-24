---
title: MorphDoc 路线图
type: roadmap
status: active
updated: 2026-12-24
related:
  - "[[AGENTS]]"
  - "[[CHANGELOG]]"
---

# MorphDoc 路线图

> 本文件是**里程碑与版本号映射的唯一权威**。版本治理与前置调研门禁见 [[AGENTS]] 第 10 节。
> 规则：大里程碑沿用 `0.y.z` 升级 `y`（验收通过打 `0.y.0`），缺陷修复与性能优化递增 `z`；具体里程碑绑定的 `y` 号以经确认的规划为准。

---

## 一、版本 × 里程碑映射

| 里程碑 | 版本区间 | 目标 | 状态 | 前置调研与验收基线 |
| --- | --- | --- | --- | --- |
| 历史应用基线 | [基线发布提交](https://github.com/TidaltoLabs/MorphDoc/commit/af7e5f7) | 主题、连续与分页预览、Web 和 Electron PDF／DOCX | ✅ 已发布 | — |
| **M01** · [[M01-independent-rendering-packages]] | `0.6.9` – `0.6.11` | 组合独立主题、分页、PDF 与图表包，保持基线输出一致 | ✅ 已验收 | [[01-rendering-package-baseline]] · [PR #28](https://github.com/TidaltoLabs/MorphDoc/pull/28) |
| **M02** · [[M02-strict-chart-integration]] | `0.7.0` – `0.7.1` | 固定 ECharts `0.5.0`/`0.5.1` 与分页适配器 `0.2.2`，统一严格派生统计 | ✅ 已验收 | 兼容基线对照验收 |
| 外壳拆分与公有引擎收敛 | `0.8.0-beta.1` → `0.8.0-beta.2` | 剥离内部核包迁至 `markdown-kit` 与 `morphdoc-server`，全面代理至公有引擎 | ✅ 已发布 | [[D2-markdown-kit-workspace]] · [[A1-rendering-packages]] §14 |
| **M03** · [[M03-ink-wash-ui-and-direct-print]] | `0.8.0-beta.3` → `0.8.0` | 建立「Storybook 设计先行」规范，回填徽墨黛青同构外壳与直连打印 | ✅ 已验收 | 内部四项 + 外部能力核查 · [[R2-isomorphic-ui-release-audit]] |
| **M03 维护轮次** | `0.8.1` | 修复预览区文件拖拽穿透、编辑区工具栏弹层裁切与焦点丢失，并完善工程化治理与 Storybook CI 门禁 | ✅ 已发布 | 见 [0.8.1 发行说明](docs/releases/v0.8.1.md) |
| **M04** · [[M04-workbench-studios-and-editing]] | `0.9.0` | 基于 Storybook 先行设计推进单向滚动同步、悬浮大纲、工具栏重构、Front Matter/Mermaid/ECharts/公式四类可视化工作室与编辑体验升级 | ✅ 已发布 | [[02-m04-workbench-studios-and-sync]] · [0.9.0 发行说明](docs/releases/v0.9.0.md) |
| **M04 维护轮次** | `0.9.1` | 修复悬浮水滴面板展开/收起动画在 macOS Retina 屏的渲染卡顿，并优化 CI/发版流门控与 E2E 并发效率 | ✅ 已发布 | 见 [0.9.1 发行说明](docs/releases/v0.9.1.md) |
| **M04 维护轮次** | `0.9.2` | 修复编辑区滚动容器错位导致的同步滚动失效及末尾标题锚点底端截断缺陷，并补齐单测与真实滚轮 E2E 回归守护 | ✅ 已发布 | [PR #51](https://github.com/TidaltoLabs/MorphDoc/pull/51) · [0.9.2 发行说明](docs/releases/v0.9.2.md) |
| **M04 维护轮次** | `0.9.3` | 升级并精确锁定 `markdown-kit@0.8.2` 与 `morphdoc-server@0.8.2` 基座，收编 7 份重复纯协议源文件与运行时包装（净删减 4,223 行），Storybook 实现彻底零 `zod` | ✅ 已发布 | [PR #53](https://github.com/TidaltoLabs/MorphDoc/pull/53) · [0.9.3 发行说明](docs/releases/v0.9.3.md) |
| **M04 维护轮次** | `0.9.4` | 升级 Electron 至 `43.10.1` 修复 `webContents.print()` 忽略 `duplexMode` 与 `printBackground` 的上游缺陷，并修复 `PrintDialog` 异步总页数更新重置用户参数的竞态 | ✅ 已发布 | [PR #55](https://github.com/TidaltoLabs/MorphDoc/pull/55) · [0.9.4 发行说明](docs/releases/v0.9.4.md) |
| **M05** · [[M05-safe-html-rendering]] | `0.10.0` | 安全 HTML 解析、8 类 Markdown ↔ HTML 混合嵌套、6 层语义覆盖合并与方案 C DOCX 路由（`markdown-kit@0.9.0` 与 `morphdoc-server@0.9.0` 全链路切换与三平台验收完成） | ✅ 已发布 | [[03-html-rendering-and-sanitization]] · [[D4-safe-html-rendering-architecture]] · [PR #57](https://github.com/TidaltoLabs/MorphDoc/pull/57) · [0.10.0 发行说明](docs/releases/v0.10.0.md) |
| 首个稳定大版本 | `1.0.0` | 达成正式对外稳定接口与全端能力完备基线 | ⏳ 待规划 | — |

状态图例：`⏳ 待规划 / 待开工` · `🔄 进行中` · `✅ 已验收 / 已发布` · `⛔ 阻塞`

---

## 二、已冻结架构、调研与审查基线

| 类别 | 文档 | 说明 |
| --- | --- | --- |
| 架构基线 | [[A1-rendering-packages]] | 通用渲染包依赖方向、统一内容块注册、媒体布局契约、`markdown-kit` 迁出边界与安全 HTML 混合解析（`C1`–`C16`、`C30`–`C35`） |
| 架构基线 | [[A2-isomorphic-ui-shell]] | 徽墨黛青同构外壳隔离（`.md-ui-root` vs `#write`）、跨端融合标题栏 IPC、直连打印与 M04 工作室扩展（`C17`–`C27`） |
| 历史调研 | [[01-rendering-package-baseline]] | 独立渲染包必须匹配的历史主题、分页与多格式输出证据 |
| 前置调研 | [[02-m04-workbench-studios-and-sync]] | M04 单向滚动同步锚点、Front Matter 4 类 Profile、可视化工作室运行时与 CM6 扩展前置核查 |
| 前置调研 | [[03-html-rendering-and-sanitization]] | M05 CommonMark/HTML5 嵌套边界、6 层语义合并、GitHub README 高定制化头部与安全 HTML 清洗方案 |
| 审查归档 | [[R1-rendering-bootstrap-audit]] | 独立渲染包工程文档初审 |
| 审查归档 | [[R2-isomorphic-ui-release-audit]] | 同构外壳、`README` 与 `M03` 冻结前全库一致性审查 |

---

## 三、决策索引

已落定决策的完整记录见 `docs/decisions/`（被取代时原文档标为 `superseded`，不删除）。

| 编号 | 文档 | 核心决策 | 状态 |
| --- | --- | --- | --- |
| D1 | [[D1-independent-rendering-repositories]] | 主题、分页与 PDF 独立分仓并按锁文件消费 npm 正式包 | ✅ 已定 |
| D2 | [[D2-markdown-kit-workspace]] | 将 6 个公共子模块整体迁出至协同总仓 `TidaltoLabs/markdown-kit` | ✅ 已定 |
| D3 | [[D3-storybook-first-ui-design-system]] | 建立 `brand/` 与 `@tidaltolabs/morphdoc-ui`，确立「Storybook 设计先行」范式 | ✅ 已定 |
| D4 | [[D4-safe-html-rendering-architecture]] | 先在 `packages/markdown-html` 独立孵化 L0 安全 HTML 解析包并经 Storybook 收敛，再迁出至 `markdown-kit` | ✅ 已定 |

---

## 四、修订记录

| 日期 | 变更摘要 |
| --- | --- |
| 2026-12-05 | 建立路线图，确定 `M01`–`M02` 独立渲染包与严格图表统计依赖顺序 |
| 2026-12-14 | 新增 `D2`、`D3`、`A2` 与 `M03`，确立公有生态底座与「Storybook 设计先行」双端同构路线 |
| 2026-12-15 | `M03` 验收封箱；升级工程化体系与存量文档索引结构，明确后续 `0.y.z` 大里程碑与 `z` 位修复规则，预留 `M04` 规划入口 |
| 2026-12-15 | 签发 `M03` 维护版 `0.8.1`（修复预览区拖拽与工具栏弹层/焦点缺陷，并合入工程化校验与 Storybook CI 门禁） |
| 2026-12-15 | 启动 `M04`（绑定 `0.9.0`），落盘 `[[02-m04-workbench-studios-and-sync]]` 与 `[[A2-isomorphic-ui-shell]]` `draft-v3`（`C23`–`C27`） |
| 2026-12-16 | `M04` 验收封箱并正式发布 `0.9.0`（PR #46 14 项跨三平台检查与 Release 演练全过，全包覆盖率锁入 >= 76% 门槛） |
| 2026-12-17 | 签发 `M04` 维护版 `0.9.1`（`FloatingDropletPanel` 纯 GPU 合成层动画重构、CI/E2E 变更门控与双并发提速） |
| 2026-12-18 | 签发 `M04` 维护版 `0.9.2`（修复编辑区与预览区同步滚动容器高度链错位、末尾锚点底端截断与状态更新器副作用，并补齐真实滚轮 E2E 守护） |
| 2026-12-19 | 签发 `M04` 维护版 `0.9.3`（升级并精确锁定 `markdown-kit@0.8.2` 与 `morphdoc-server@0.8.2`，全栈瘦身净删减 4,223 行，Storybook 实现彻底零 `zod`） |
| 2026-12-21 | 签发 `M04` 维护版 `0.9.4`（升级 Electron 至 `43.10.1` 修复桌面端双面打印与背景打印失效，并修复 `PrintDialog` 异步页数更新重置用户参数竞态） |
| 2026-12-23 | 启动 `M05`（绑定 `0.10.0`），落盘 `[[03-html-rendering-and-sanitization]]`、`[[D4-safe-html-rendering-architecture]]` 与 `[[A1-rendering-packages]]` `draft-v9`（`C30`–`C35`） |
| 2026-12-24 | `M05` 验收封箱并正式发布 `0.10.0`（PR #57 全 15/15 项跨三平台检查通过，清理本地孵化包并锁定纯 npm `markdown-kit@0.9.0` / `morphdoc-server@0.9.0`） |
