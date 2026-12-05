---
title: M01 · 独立渲染包兼容接入
type: milestone
status: accepted
updated: 2026-12-05
version_range: 0.6.x
---

# M01 · 独立渲染包兼容接入

## 一、目标

用独立主题、分页和 PDF 包处理同一批输入。Web、Electron 与 Docker 复现 MorphDoc 发布提交 `af7e5f7` 的功能和可观测效果。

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

独立包候选累计 21 个压缩包，使用 SHA-512 校验并由独立 npm 项目安装。分页包四项逐文件覆盖率均为 100%，207 项 Vitest 用例和 4 项 Chromium 验证通过。主题引擎 16 项测试、PDF 打印包 9 项单元测试均通过逐文件 100% 门禁。

MorphDoc 候选通过 121 项 macOS Playwright 用例。另使用同一个 Linux Chromium 和两份容器部署的宿主，对照七个场景的首页图像，截图逐字节一致。SVG 与 PNG 两种模式下，Web 和 Electron 的 12 页 PDF 等比例渲染后均逐像素一致。两端 DOCX 的正文和样式 XML 一致，四个图形均已解码。桌面捕获的个别媒体边缘存在轻微像素差异，尺寸与内容一致。

基于固定的生产镜像和已校验 npm 候选压缩包启动的 Linux 容器，通过 Node 版本、健康检查、Chromium 预热和可搜索中文 PDF 冒烟。

构建、类型检查、单元测试和宿主覆盖率门禁均通过。macOS arm64 应用包装入全部 14 套主题，在安装形态中生成 PDF，并使用内置 Pandoc 生成 DOCX。DOCX 媒体转换、纸张与页饰矩阵和 HTTP 路由验收均通过。验收脚本使用标准 Letter 横向尺寸并显式提供空字体列表，覆盖不嵌入字体的转换路径。压缩包校验和保存在本地验收目录 `output/a1-npm-checksums/`。

验收候选源版本为分页包 `95934f1`、PDF 包 `3dbbe99` 和主题包 `1420ac2`。项目维护方已确认三套 Typora 派生主题可独立分发，随三个包系准备 `0.2.0`。正式接入使用对应版本标签的发布制品和 npm 锁文件。 [分页 CI](https://github.com/TidaltoLabs/paging-engine/actions/runs/47470697002) · [PDF CI](https://github.com/TidaltoLabs/paging-pdf/actions/runs/47470172768) · [ECharts CI](https://github.com/TidaltoLabs/markdown-echarts/actions/runs/47469612150)

三个 `v0.2.0` 标签工作流均已通过并生成 21 份正式压缩包。制品内容与本地本版本验收包一致，Git 提交元数据由标签构建写入。使用这些原始压缩包复跑 MorphDoc 本地 CI 和 121 项 macOS Playwright 测试，双端 SVG／PNG PDF 对照与 DOCX 正文、样式 XML 对照通过。 [主题制品](https://github.com/TidaltoLabs/markdown-themes/releases/tag/v0.2.0) · [分页制品](https://github.com/TidaltoLabs/paging-engine/releases/tag/v0.2.0) · [PDF 制品](https://github.com/TidaltoLabs/paging-pdf/releases/tag/v0.2.0)

2026-12-05，21 个 `0.2.0` 版本全部在 npm 公开。逐一核对 GitHub Release、npm `dist.integrity` 和 `pnpm-lock.yaml` 的 SHA-512，结果一致。使用空 pnpm store 从正式锁文件完成冻结安装。

三个子模块分别固定到主题 `00b9034`、分页 `dab36da`、PDF `0f10b8f` 的发布提交。

首次 Linux amd64 Compose 冷构建和 PR CI 在安装时触发发布年龄门禁。按维护方确认的策略，MorphDoc 工作区对 `@tidaltolabs/*` 自有包配置例外，第三方依赖继续执行默认门禁。

Linux amd64 使用 `docker compose -f deploy/compose.yaml build --pull --no-cache` 从正式锁文件完成构建。构建和生产依赖两层均从 npm 冻结安装。对同一镜像执行 `pnpm run verify:docker-smoke`，Node.js 26.13.1、健康检查、Chromium 预热和可搜索 PDF 全部通过。

正式锁文件安装通过本地类型检查、单元测试、生产构建和覆盖率门禁。121 项 macOS Playwright 用例通过，7 项 Linux 视觉用例由远端 E2E 工作流执行。远端检查见 [MorphDoc PR #28](https://github.com/TidaltoLabs/MorphDoc/pull/28)。

2026-12-05 维护方确认验收，9 项 PR 检查全部通过，Linux Playwright 通过 128 项，包含 7 项视觉基线。接入合并为 `dca0022`，三个子模块实际检出与发布标签核对一致。 [CI](https://github.com/TidaltoLabs/MorphDoc/actions/runs/47478405074) · [Linux E2E](https://github.com/TidaltoLabs/MorphDoc/actions/runs/47478405028)
