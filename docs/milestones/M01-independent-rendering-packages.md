---
title: M01 · 独立渲染包兼容接入
type: milestone
status: active
updated: 2026-12-05
version_range: 0.6.x
---

# M01 · 独立渲染包兼容接入

## 一、目标

用独立主题、分页和 PDF 包处理同一批输入。Web、Electron 与 Docker 复现 MorphDoc v0.6.8 的功能和可观测效果。

## 二、非目标与依赖

继续由 MorphDoc 提供 UI、安全资源边界、平台文件接口和 DOCX 组装，以保持应用的现有接口。依赖三个仓库的工作区测试、打包验证和真实浏览器冒烟。

## 三、前置调研

| 核对项 | 结论 |
| --- | --- |
| 现有模块 | `packages/application/src/theme-registry.ts`、`packages/preview-engine`、Web 与 Electron PDF 生成入口 |
| 接入接口 | 主题清单及资源、分页根节点和请求回执、打印驱动、DOCX 几何 |
| 兼容约束 | [[A1-rendering-packages]] C1–C14，尤其是页式、资源访问和正式依赖来源 |
| 决策 | [[D1-independent-rendering-repositories]] |

历史与外部证据入口在 [[01-rendering-package-baseline]]。

## 四、交付物

- 三个源码子模块固定提交，独立包均有可安装、可验证的压缩包。
- 在临时消费环境从压缩包逐个接入并复跑测试，记录对照证据。
- 正式发布后更新 npm 依赖及锁文件，提交含完整回归结果的 PR。

## 五、数据模型变更

保留现有主题 ID、Markdown、分页配置和导出输入。暂无持久化数据库迁移。

## 六、测试套件

| 测试层 | 内容 |
| --- | --- |
| 单元 | 主题选择、页面与媒体几何、打印配置和错误转换 |
| 集成 | `pnpm run ci:local`、锁文件安装、逐包覆盖率、主题与 DOCX 样式解析 |
| E2E | `pnpm run test:e2e`、Linux 视觉与内容守恒、Web/Electron PDF 和 DOCX、Docker 冒烟 |
| 故障注入 | 无法访问的资源、无效主题、分页取消、Chromium 超时和关闭 |

## 七、门禁

文档阶段覆盖率为 N/A。编码阶段按 [开发规约](../../AGENTS.md) 及既有覆盖率门禁执行。正负样例保持比对，不能用更新截图代替回归修复。基线与候选的 Chromium、字体与纸张相同。正式依赖从 npm 可重建。

## 八、风险与未决

复核共享字体、第三方主题分发许可、页面边界和 DOCX 表格几何。各平台已有差异在同环境复现后登记。

## 九、验收记录

准备阶段已定位 `v0.6.8` 产物和现有回归入口。完成独立产物、宿主接入、对照验收及发布后更新。
