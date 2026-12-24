---
title: MorphDoc 决策索引
type: index
status: active
updated: 2026-12-23
---

# MorphDoc 决策索引

| 编号与文档 | 状态 | 核心决策摘要 |
| --- | --- | --- |
| [[D1-independent-rendering-repositories]] | `accepted` | 主题、分页与 PDF 拆分为独立仓库，先子模块联调再按锁文件消费正式 npm 包 |
| [[D2-markdown-kit-workspace]] | `accepted` | 将 6 个公共子模块统一迁出至协同总仓 `TidaltoLabs/markdown-kit`，MorphDoc 彻底去子模块化 |
| [[D3-storybook-first-ui-design-system]] | `accepted` | 设立 `brand/` 与 `@tidaltolabs/morphdoc-ui`，确立「Storybook 设计先行」同构 UI 开发范式 |
| [[D4-safe-html-rendering-architecture]] | `accepted` | 先在 `packages/markdown-html` 独立孵化 L0 安全 HTML 解析包并经 Storybook 收敛，再迁出至 `markdown-kit` |
