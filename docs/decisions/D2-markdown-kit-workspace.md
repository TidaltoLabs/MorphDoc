---
title: D2 · 公用子模块迁出至 markdown-kit 总仓
type: decision
status: accepted
updated: 2026-12-06
---

# D2 · 公用子模块迁出至 markdown-kit 总仓

## 背景

随组件生态扩展，MorphDoc 根目录 `submodules/` 下已挂载 6 个独立公用子仓库（`markdown-echarts`、`markdown-themes`、`markdown-stream`、`markdown-block-styler`、`paging-engine`、`paging-pdf`）。然而 MorphDoc 正式构建已完全通过 `pnpm-lock.yaml` 消费公开 npm 包，不再依赖 `submodules/` 源码；将上游生态子模块继续留在具体产品仓库中，会导致子仓发版或新增通用包时频繁向宿主提交纯指针 PR，使产品应用与上游生态职责混淆。

## 选项

- 继续在 MorphDoc 保留 `submodules/`，随子仓演进不断补充新子模块和更新指针。
- 完全移除子模块聚合入口，开发者各自散落克隆各个子仓库。
- 新建独立生态协同总仓 `TidaltoLabs/markdown-kit` 统一收编全部公用子仓并负责跨仓同步与校验，MorphDoc 卸载 `submodules/` 回归纯粹的 npm 下游宿主。

## 决定

采用第三项。由 [TidaltoLabs/markdown-kit](https://github.com/TidaltoLabs/markdown-kit) 统一挂载 6 个公用子仓并提供协同脚本与版本矩阵文档；MorphDoc 移除 `.gitmodules` 与 `submodules/`，仅通过 `package.json` 和 `pnpm-lock.yaml` 升级消费已发布的 `@tidaltolabs/*` npm 包。详见 [[A1-rendering-packages]] 第十四节。

## 理由

1. **职责边界清晰**：宿主产品仓库只关注自身应用迭代与锁文件依赖，不再因上游生态指针变动产生噪音提交；
2. **多宿主协同友好**：除 MorphDoc 外，流式与图表等公用包还服务于其他宿主项目，在独立的 `markdown-kit` 总仓内协同演进和检查版本漂移更合理；
3. **零破坏性迁移**：MorphDoc 的构建、CI、Docker 镜像与桌面端打包原本就与 `submodules/` 隔离，迁出后可直接精简仓库与忽略规则。

## 代价

跨仓源码联调需要额外克隆一次 `TidaltoLabs/markdown-kit`，并通过总仓提供的协同脚本更新基线指针与兼容矩阵。

## 推翻条件

若未来 MorphDoc 与各公用包的拆分关系撤销并重新合并为单一代码库，再重新评估子仓库组织形态。
