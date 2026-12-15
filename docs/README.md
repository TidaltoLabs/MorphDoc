---
title: MorphDoc 工程文档总导航
type: index
status: active
updated: 2026-12-15
---

# MorphDoc 工程文档总导航

本页面是仓库内所有设计规格、工程决策、里程碑、操作指南与历史归档的统一入口。

## 一、顶层权威入口

| 文档 | 职责边界 |
| --- | --- |
| [开发规约（AGENTS）](../AGENTS.md) | **唯一强制规约**：项目目标、明确不做的事、架构边界、版本号规则、调研与 Storybook 门禁 |
| [路线图（ROADMAP）](../ROADMAP.md) | **版本号与里程碑映射唯一权威**：各里程碑版本区间、冻结基线与决策索引 |
| [变更日志（CHANGELOG）](../CHANGELOG.md) | 用户与部署方可感知的逐版变更摘要（Keep a Changelog） |
| [项目首页（README）](../README.md) | 产品定位、明暗主题预览、能力矩阵、Docker 快速部署与本地启动命令 |

## 二、受治理工程文档域（`eng-system`）

| 目录与索引 | 编号空间 | 用途 |
| --- | --- | --- |
| [架构规格](architecture/README.md) | `A<N>` / `C<N>` | 系统架构边界、模块契约、数据结构与可引用设计约束 |
| [决策记录](decisions/README.md) | `D<N>` | 有长期取舍代价的重大架构与技术选型 ADR（推翻时标 `superseded`） |
| [里程碑文档](milestones/README.md) | `M<NN>` | 阶段目标、范围边界、前置调研、交付物、测试分层与验收门禁 |
| [前置调研](research/README.md) | `NN` | 外部平台能力核查与基线取证（严格遵循四档来源标注） |
| [一致性审查](reviews/README.md) | `R<N>` | 机械 + 逻辑一致性审查报告与基线冻结记录 |

## 三、实时交接、专项指南与归档区

| 文档 / 目录 | 职责说明 |
| --- | --- |
| [实时进度（PROGRESS）](PROGRESS.md) | 当前迭代上下文、最近验收实测结果与跨会话交接清单 |
| [开发工作流与 CI/CD](WORKFLOW.md) | 分支保护、本地 CI（`ci:local`）、覆盖率棘轮、E2E 视觉基线与 Release 流水线 |
| [发版规则](RELEASE.md) | `version:set`、`version:check`、归集清单与官方产物目录约定 |
| [主题开发指南](THEMES.md) | `theme.json` 清单格式、CSS 层级与 `.local/themes` 本地扩展方法 |
| [分页适配层](PAGINATION.md) | Paged.js 实测行为契约、三层防护机制与已知排版限制 |
| [Pandoc 运行时规范](PANDOC_DISTRIBUTION.md) | 桌面与容器固定版 Pandoc 校验摘要、路径优先级与许可证义务 |
| [发行说明归档](releases/README.md) | 各正式版与预发布版本的完整 Release Notes |
| [历史阶段归档](archive/README.md) | 体系建制前早期版本（如 DOCX 初始设计与审计）的原始参考记录 |
