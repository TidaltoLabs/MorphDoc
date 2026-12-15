---
title: MorphDoc 架构索引
type: index
status: active
updated: 2026-12-15
---

# MorphDoc 架构索引

## 文档清单

| 编号与文档 | 回答什么问题 | 状态 |
| --- | --- | --- |
| [[A1-rendering-packages]] | 主题、分页、图表与 PDF/DOCX 通用包的依赖方向、媒体布局契约及部署模型（含第 14 节迁出 `markdown-kit` 后边界） | `draft-v8` |
| [[A2-isomorphic-ui-shell]] | 品牌与 `@tidaltolabs/morphdoc-ui` 同构外壳边界、`.md-ui-root` 与 `#write` 隔离、跨端融合标题栏 IPC 与直连 PDF 引擎打印架构 | `accepted`（M03 冻结基线） |

已有分页实现细节见 [分页适配层](../PAGINATION.md)，实时运行进度见 [PROGRESS](../PROGRESS.md)。

## 阅读顺序与依赖方向

1. 先读 [[A1-rendering-packages]] 理解通用渲染内核、分页运行环境与核心一致性的不可变前提（`C1`–`C16`）。
2. 再读 [[A2-isomorphic-ui-shell]] 理解产品外壳如何消费底层渲染产物并对外提供跨端同构体验（`C17`–`C22`）。

```mermaid
flowchart LR
    A2["A2 · 同构产品外壳与直连打印"] -- "消费渲染载荷与 PDF 引擎会话（C18 / C22）" --> A1["A1 · 通用渲染包设计"]
```

## 约束索引

| 约束范围 | 出处 | 核心主题 |
| --- | --- | --- |
| `C1`–`C10` | [[A1-rendering-packages]] 第一节 | 通用包独立性、统一内容块注册、统一媒体布局、预览与 PDF 一致性（被 [[M01-independent-rendering-packages]] 引用） |
| `C11`–`C14` | [[A1-rendering-packages]] 第九、十一节 | 独立仓打包校验、输出行为基线（被 [[M01-independent-rendering-packages]] 引用） |
| `C15` | [[A1-rendering-packages]] 第十三节 | 图表严格契约（被 [[M02-strict-chart-integration]] 引用） |
| `C16` | [[A1-rendering-packages]] 第十四节 | 通用包总仓迁出至 `TidaltoLabs/markdown-kit`，宿主按锁文件消费 npm |
| `C17`–`C22` | [[A2-isomorphic-ui-shell]] 第一节 | Storybook 设计先行、`.md-ui-root` 与 `#write` 隔离、预览优先、特效省电降级、跨端融合标题栏 IPC、双端直连 PDF 引擎打印（被 [[M03-ink-wash-ui-and-direct-print]] 引用） |
