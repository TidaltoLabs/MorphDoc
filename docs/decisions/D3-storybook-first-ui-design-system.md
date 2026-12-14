---
title: D3 · Storybook 设计先行与同构 UI 组件体系
type: decision
status: accepted
updated: 2026-12-14
---

# D3 · Storybook 设计先行与同构 UI 组件体系

## 背景

随 `@tidaltolabs/markdown-document` 与 `morphdoc-server` 承担起底层文档渲染与导出引擎职责，MorphDoc 自身已演进为横跨 Web 浏览器、macOS 与 Windows 桌面端的产品外壳。然而此前壳层样式与组件直接散落在 `apps/web/src` 中：既缺少全局一致的品牌视觉资产与深浅两套设计令牌，也难以在脱离后端/桌面容器的情况下独立推敲跨端标题栏、浮层交互、液态水墨动效及降级体验；同时 AI 时代文档「编辑低频、预览高频」的使用习惯，要求重构为以预览舞台为中心的同构工作台。

## 选项

1. **继续在 `apps/web/src` 内直接迭代 CSS 与页面组件**：局部改动快，但 Web 与桌面端融合标题栏、品牌图标与设计令牌长期分散，缺少独立目视评审基准，极易与 `#write` 预览区样式相互耦合或产生视觉漂移。
2. **引入第三方通用组件库并通过全局覆盖换肤**：内置控件多，但液态玻璃、徽墨黛青水墨动效、SVG 连续流态窄轨与省电降级语义均需深度魔改，且容易引入与 `.md-ui-root` 冲突的全局 reset。
3. **建设 `brand/` 品牌事实源与 `packages/ui`（`@tidaltolabs/morphdoc-ui`）同构组件库，确立「Storybook 设计先行」标准开发范式**：由独立品牌资产目录与受作用域隔离的跨端原语/外壳组件构成唯一 UI 基准，所有界面与动效先在 Storybook 完成双主题、三端及降级态目视定稿，再向 `apps/web` 与 `apps/desktop` 回填。

## 决定

采用第三项。设立 [brand](../../brand/README.md) 维护「徽墨黛青」深浅双套设计令牌与多端图标资产，建立 `@tidaltolabs/morphdoc-ui`（`packages/ui`）承载跨端原语与工作台外壳，并将「Storybook 设计先行」写入 [开发规约](../../AGENTS.md#65-storybook-设计先行storybook-first-标准范式) 作为仓库标准开发范式；Web 与 Electron 桌面端共同消费同一套组件与令牌，按宿主能力自适应。架构规格与约束见 [[A2-isomorphic-ui-shell]]。

## 理由

1. **视觉与交互唯一权威**：通过 `pnpm run storybook` 提供脱离业务状态机的高保真沙盒，设计评审一次定稿即可同构落入 Web 与 Desktop，避免双端风格分裂。
2. **严格的渲染隔离边界**：将壳层控件全部收口到 `.md-ui-root` 命名空间，从机制上保证任何换肤、浮层与动效升级不会干扰 `#write` 文档主题或 PDF 分页几何。
3. **跨端平台差异显式建模**：通过 `HostPlatformProvider` 将 macOS `hiddenInset`、Windows 无边框窗口控件、Web 浏览器限制及 GPU 省电降级收拢在统一抽象层后，业务组件树保持完全同构。
4. **品牌资产单一事实源**：图标、favicon、`.icns`/`.ico` 及深浅 CSS/JSON 令牌统一由 `brand/` 导出生成，消除历史散落资源与不同端配色偏差。

## 放弃的代价

1. **前期抽象与同步成本上升**：新增或大幅调整业务界面时，需先在 `packages/ui` 更新 Storybook 原型、原语导出与单测，再完成宿主适配，单次小改动的端到端路径变长。
2. **基础无障碍与键盘交互需自研维护**：为消除系统原生 `<select>` 双重箭头与样式失控，下拉框、弹出菜单、抽屉与组合按钮等基础原语需在 `packages/ui` 自行维护焦点管理、键盘导航与 ARIA 语义，不能依赖浏览器原生控件白盒行为。
3. **构建与依赖链增加一层内部工作区包**：测试、类型检查与覆盖率门禁需纳入 `@tidaltolabs/morphdoc-ui`，并同步维护 Storybook 静态构建状态。

## 何时可能推翻

若未来 MorphDoc 发生以下任一可观测变化，则需重新评估或取代本决策：

1. 桌面端明确放弃 Electron/React 同构前端，改用原生 SwiftUI / AppKit 或 WinUI 独立重写界面，不再与 Web 共享工作台组件层；
2. Web 端与 Desktop 端演进为交互范式完全不同的两款独立产品，同构外壳带来的适配胶水代码超过双端直接独立维护成本。
