---
title: MorphDoc 路线图
type: roadmap
status: active
updated: 2026-12-15
---

# MorphDoc 路线图

本页是宿主里程碑和计划版本的唯一入口。已发布版本及正文见 [[CHANGELOG]]，运行进度见 [PROGRESS](docs/PROGRESS.md)。

| 里程碑 | 版本 | 目标 | 状态 |
| --- | --- | --- | --- |
| 历史应用基线 | [基线发布提交](https://github.com/TidaltoLabs/MorphDoc/commit/af7e5f7) | 主题、连续与分页预览、Web 和 Electron PDF／DOCX | 已发布 |
| [[M01-independent-rendering-packages]] | [当期维护版](CHANGELOG.md#069---2026-12-05) | 组合独立主题、分页、PDF 包，保持基线输出效果 | 已验收并合并 [接入 PR](https://github.com/TidaltoLabs/MorphDoc/pull/28) |
| [[M01-independent-rendering-packages]] 维护轮次 | [0.6.11](https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.6.11) | 固定 ECharts `0.4.2` 及分页适配器 `0.2.1`，修复 macOS Markdown 文件关联 | 已验收 |
| [[M02-strict-chart-integration]] | [0.7.0](https://github.com/TidaltoLabs/MorphDoc/releases/tag/v0.7.0) | 固定 ECharts `0.5.0` 及分页适配器 `0.2.2`，统一使用完整派生统计 | 通过兼容基线对照验收 |
| [[M02-strict-chart-integration]] 维护轮次 | [0.7.1](docs/releases/v0.7.1.md) | 统一 ECharts `0.5.1`，定向覆盖分页适配器 `0.2.2` 的图表依赖 | 通过 `0.7.0` 基线对照验收 |
| 外壳拆分与公有引擎收敛 | [0.8.0-beta.1](docs/releases/v0.8.0-beta.1.md) | 迁出 DOCX/渲染内核至 `markdown-kit` 与 `morphdoc-server@0.4.1`，Web 容器直继 `:0.4.1-full` 并切换 GHCR 双架构发布 | 已发布 |
| 极简外壳收口与零冗余架构 | [0.8.0-beta.2](docs/releases/v0.8.0-beta.2.md) | 剥离 `core`/`preview-engine`/`font-pack-*` 至 `markdown-document@0.2.0` 与 `markdown-font-pack@0.1.0`，`morphdoc-web-server` 全面代理 `morphdoc-server@0.5.0` | 已发布 |
| [[M03-ink-wash-ui-and-direct-print]] | `0.8.0-beta.3` → `0.8.0` | 建立「Storybook 设计先行」规范，全量回填徽墨黛青同构外壳、跨端融合标题栏与双端直连 PDF 分页引擎打印 | 已验收并发布 [0.8.0](docs/releases/v0.8.0.md) |

`package.json` 记录实际版本。维护版的变更和验收记录随 CHANGELOG 与发行说明归档。

## 调研与决策

- [[01-rendering-package-baseline]] 记录要保留的输出及来源。
- [[D1-independent-rendering-repositories]] 记录独立仓库、源码联调和正式依赖方式。
- [[D2-markdown-kit-workspace]] 记录将 6 个公共子模块迁出至独立总仓 `TidaltoLabs/markdown-kit` 的解耦决策。
- [[D3-storybook-first-ui-design-system]] 记录建设 `brand/` 与 `@tidaltolabs/morphdoc-ui`、确立「Storybook 设计先行」同构 UI 开发范式。
- [[A1-rendering-packages]] 记录跨仓渲染包契约、依赖与接入次序。
- [[A2-isomorphic-ui-shell]] 记录同构产品外壳、`.md-ui-root` 与 `#write` 隔离、融合标题栏 IPC 与直连打印架构。

## 依赖顺序

主题、分页和 PDF 的首次拆分按里程碑完成分仓验收与统一发布。当前正式构建从锁文件安装已核验的 npm 包。通用组件源码的跨仓联调与协同更新已整体迁出至 [TidaltoLabs/markdown-kit](https://github.com/TidaltoLabs/markdown-kit)，MorphDoc 仓库自身不再保留 `submodules/`，跨仓契约见 [[A1-rendering-packages]]。

图表升级分两轮。各轮先发布并独立验证对应的 ECharts npm 包，再更新分页适配器、大数据前端与 MorphDoc。MorphDoc 两轮分别冻结 npm 版本、锁文件和源码指针，使用各自对应的依赖完成验收与打标。
