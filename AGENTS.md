---
title: MorphDoc 项目开发规约
type: agents-guide
status: active
updated: 2026-12-25
---

# AGENTS.md

MorphDoc：内网可部署的 Markdown 排版与 PDF/DOCX 导出工具（Web + Electron 桌面端，零留存处理）。新会话先读本文件与 [docs/PROGRESS.md](docs/PROGRESS.md)。

## 1. 仓库地图

```text
apps/web/             前端编辑、配置、预览 iframe 协议（preview-protocol.ts）与界面
apps/server/          Web BFF 薄壳（@tidaltolabs/morphdoc-web-server），全量代理 morphdoc-server
apps/desktop/         Electron 桌面壳、IPC、原生文件、本地 PDF 与 Pandoc DOCX
packages/ui/          同构 UI 设计系统（@tidaltolabs/morphdoc-ui）与 Storybook 评审基准
packages/application/ 桌面端离线应用服务、主题注册与受限本地图片处理
brand/                徽墨黛青深浅设计令牌（tokens.css/json）与全平台品牌图标资产
themes/               内置主题（theme.json 与 THEME_NOTICE.md）
deploy/               Docker、Compose、Nginx 与部署文档
docs/                 实时进度、架构、决策、调研、里程碑与审查文档
```

## 2. 最小验证命令

Node.js >= 22，推荐 `.nvmrc`（`26.13.1`，可执行 `nvm use`）。

- 安装 / 开发 / 评审：`pnpm install` | `pnpm run dev` | `pnpm run storybook`
- 门禁 / 全量校验：`pnpm run docs:check` | `pnpm run ci:local`

## 3. 模型与跨端路由约定

- 架构/里程碑拆单：`Gemini Neon (High)` 或 `Orchestrator (Neon)`；常规实现/单测：`Gemini Neon (Medium)`。
- 产品级 UI、动效、品牌图标与 Storybook 视觉改动：优先路由 **Claude Opus**（配合前端视觉/动效规范）。
- 大重构或跨端壳层改动合入前：执行本机 `cross-review --base main` 做异构盲审。

## 4. 核心红线（不可突破）

- **预览与 PDF 单源同构**：复用同一套渲染结果、`#write` DOM、主题 CSS 与打印 CSS，严禁两套解析逻辑。
- **零留存隐私**：文档仅当次请求临时处理，严禁建立用户文档、导出或打印历史数据库（仅 `localStorage` 存界面偏好）。
- **Storybook-First 与隔离**：视觉/壳层改动先在 `brand/` 与 `packages/ui/` 定稿再回填；`.md-ui-root` 与 `#write` 物理隔离。
- **明确不做的事（5 条）**：① 不建历史库；② 宿主不维护第二套 Markdown 解析或分页；③ 不绕过 `@tidaltolabs/morphdoc-ui` 散写壳层或全局覆盖样式；④ 不做静默后台直打（`silent: false`）或自建打印驱动；⑤ 不重挂通用包 `submodules/`。
- **防丢弃与交接真源**：未经明确要求禁止 `git reset --hard`、`git checkout --`、`git clean`；实时进度唯一真源为 [docs/PROGRESS.md](docs/PROGRESS.md)。

## 5. 按需 Skill 触发索引

命中下表任一场景时，须先读取对应 `SKILL.md` 再执行：

| Skill | 触发场景 | 路径 |
| --- | --- | --- |
| `storybook-ui-design` | 产品级 UI、设计令牌、品牌图标、动效、Storybook 评审与外壳回填 | [.agents/skills/storybook-ui-design/SKILL.md](.agents/skills/storybook-ui-design/SKILL.md) |
| `pdf-render-and-themes` | 渲染链路、PDF/DOCX 一致性、主题扩展、安全/SSRF、页眉页脚与 PDF 验收 | [.agents/skills/pdf-render-and-themes/SKILL.md](.agents/skills/pdf-render-and-themes/SKILL.md) |
| `docs-and-release-gov` | Git 提交、`release:` 打标、版本号规则、`M04+` 前置调研与文档治理 | [.agents/skills/docs-and-release-gov/SKILL.md](.agents/skills/docs-and-release-gov/SKILL.md) |
| `session-and-cross-shell` | 会话启动检查、确认节奏、跨平台 Shell/UTF-8 规范与交接入口 | [.agents/skills/session-and-cross-shell/SKILL.md](.agents/skills/session-and-cross-shell/SKILL.md) |
