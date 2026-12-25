---
name: storybook-ui-design
description: 涉及 MorphDoc 产品级 UI、视觉令牌（brand/）、品牌图标、动效/液态玻璃/水墨特效、@tidaltolabs/morphdoc-ui（packages/ui）外壳组件、Storybook 评审或向 apps/web、apps/desktop 回填外壳改动时使用。
---

# Storybook 设计先行与同构 UI 外壳规范

所有产品级 UI、交互动效、品牌图标与设计令牌变更均须严格遵循「Storybook 设计先行」开发范式（详见 [D3 决策记录](../../../docs/decisions/D3-storybook-first-ui-design-system.md) 与 [A2 同构外壳架构](../../../docs/architecture/A2-isomorphic-ui-shell.md)）。

## 1. 资产与组件单一事实源

- **`brand/`**：徽墨黛青深浅双套设计令牌（`tokens.css` / `tokens.json`）与全平台品牌图标 / LOGO 单一事实源。
- **`packages/ui/`（`@tidaltolabs/morphdoc-ui`）**：Web 与 Desktop 同构 UI 设计系统，承载跨端原语、工作台外壳组件与 Storybook 目视评审环境。

## 2. 核心强制约束（Storybook-First）

- **设计定稿先于宿主回填**：任何视觉令牌（配色、字体、阴影、液态玻璃/水墨特效）、跨端外壳组件或布局交互修改，必须先在 `brand/` 与 `packages/ui/`（Storybook）完成编码、双主题校验与目视评审定稿，然后再同步回填 `apps/web` 与 `apps/desktop`；禁止绕过 `@tidaltolabs/morphdoc-ui` 在业务页面内散写一次性壳层控件或重复视觉样式。
- **禁止全局覆盖与外观分裂**：不在业务页绕过 `@tidaltolabs/morphdoc-ui` 散写壳层控件或全局覆盖样式，防止 Web 与 Desktop 双端外观分裂，避免样式污染 `#write` 正文排版几何。
- **壳层与文档作用域物理隔离**：产品外壳样式全部限定在 `.md-ui-root` 与 `--md-ui-*` / `--md-brand-*` 变量层，必须与 `preview-frame.html` 中的 `#write` 文档主题 CSS 严格隔离，不得污染渲染区语义或改变预览与 PDF 的排版几何。
- **全维度状态强制覆盖**：所有 `@tidaltolabs/morphdoc-ui` 组件与原型须同时适配：
  - 宣纸浅色 / 端砚深色两套令牌；
  - Web / macOS / Windows 宿主形态；
  - `data-md-effects="reduced"` 省电降级态。

## 3. 验证与门禁

- 启动评审环境：`pnpm run storybook`（变更涉及 UI、动效或品牌资产时，提交前须先完成 Storybook 目视确认）。
- 自动化守护：`@tidaltolabs/morphdoc-ui` 单元测试与 `pnpm run build:storybook` 必须全部通过（`pnpm run build:storybook` 已并入 `pnpm run ci:local` 与 CI 的 `Build` 任务）。
- 产品级 UI、动效、品牌图标与 Storybook 视觉改动优先路由 Claude Opus，大重构或跨端壳层改动合入前执行 `cross-review --base main`。
