---
title: 01 · 通用渲染包兼容基线
type: research-report
status: active
updated: 2026-12-05
---

# 通用渲染包兼容基线

## 总体兼容基线

- [官方] 发布提交 `af7e5f7` 已用 Linux Playwright 验证既有 7 张视觉基线及真实 Paged.js 页数。详细报告见根目录 CHANGELOG 中对应版本的发布验收链接。 [基线发布提交](https://github.com/TidaltoLabs/MorphDoc/commit/af7e5f7)
- [官方] 四份本地导出样例位于 `output/v0.6.8-acceptance/`，Web 与 Electron 在 SVG／PNG 模式下各得到 3 页含文字 PDF，配套 DOCX 各含 4 个媒体文件。此处记录页数与结构，像素对照使用固定浏览器和字体另行验证。
- [官方] `themes/*/theme.json` 存在 14 个无重复的内置 ID，包含字体声明、页式及 DOCX 映射。共享字体和第三方主题的授权以 [主题署名与许可证](../../themes/THEME_NOTICE.md) 及随附字体许可证为准。
- [官方] 分页独立仓 v0.1.0 实际报告包含逐文件覆盖率、真实 Chromium 和打包安装，尚需在同等 MorphDoc 输入上验证生产替换。 [分页发布验收](https://github.com/TidaltoLabs/paging-engine/actions/runs/47422231408)
- [推断] 测试 MorphDoc 时使用完全相同的 HTML、CSS、字体及打印配置，可隔离基线已有的平台差异与拆分回归。
- [待确认] 各独立资产包的实际引用和授权随包可核查，Webpack/Vite 与 Node 对资源路径、导出结束时机的行为均可用独立项目和真实双端导出证明。

## 演练规则

压缩包使用各仓同一验收提交构建，记录 SHA-512。对照运行固定样例和依赖。判断结果涵盖可见差异、分页位置、内容守恒、PDF 可搜索文字及链接、DOCX 可编辑结构、字体和媒体。遇到原版已有的差异，保留双份证据。
