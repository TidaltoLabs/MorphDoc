# 墨呈（MorphDoc）品牌资产与设计令牌库

本目录是 **墨呈 · MorphDoc** 跨端品牌视觉的单一事实来源，供 Web、Electron 桌面端（macOS / Windows）、文档、发布页及外部工具直接复用。

---

## 目录结构

```text
brand/
├── README.md                          # 本说明文档
├── tokens/
│   ├── tokens.json                    # W3C DTCG 结构化设计令牌（配色/字体/字阶/圆角/间距/动效）
│   └── tokens.css                     # 标准 CSS 变量（--md-ui-*，浅色·宣纸素笺 / 深色·端砚松烟）
└── logo/
    ├── source/
    │   └── morphdoc-1a-source.jpg     # 「悬滴舒卷」原始高清母版
    ├── transparent/                   # 物理去底透明大图（2048 / 1024 / 512，明暗双版）
    ├── tile/                          # 1024×1024 宣纸微黄白底 & 端砚深底母版（方形与圆角 Squircle）
    ├── png/
    │   ├── light/                     # 16~1024px 宣纸底圆角全尺寸矩阵
    │   └── dark/                      # 16~1024px 端砚底反色圆角全尺寸矩阵
    ├── web/                           # favicon.ico（多尺寸）、明暗 PNG、Apple Touch、PWA 清单
    └── desktop/
        ├── windows/                   # 多尺寸 app.ico & app-dark.ico（16~256px 全图层）
        └── macos/                     # 原生 iconutil 打包 app.icns & app-dark.icns + 1024 母图
```

---

## 色彩与宣纸视觉规范

| 主题 | 画台底色 | 面板表面 | 品牌主色 | 点缀印色 | 图标载体背景 |
| --- | --- | --- | --- | --- | --- |
| **宣纸素笺（浅色）** | `#F3EFE7` | `#FAF8F3` | `#1F5463` 黛青 | `#C64732` 朱砂 | `#FAF5E8 → #F1E8D5` 白中透微黄熟宣 |
| **端砚松烟（深色）** | `#141517` | `#1C1E22` | `#52AAB8` 青碧 | `#E2654F` 暖朱砂 | `#20242A → #14161A` 端砚夜墨 |

---

## 资产再生命令

所有派生图标均可由原始母版一键重新生成（需要 Python 3 + Pillow；生成 macOS `.icns` 需在 macOS 下调用原生 `/usr/bin/iconutil`）：

```text
python3 scripts/build-brand-assets.py
```

### 消费方式

- **CSS 令牌**：引入 `brand/tokens/tokens.css`，并在根节点挂载 `.md-ui-root` 与 `data-md-theme="light" | "dark"`；
- **Web 站点**：`apps/web/vite.config.ts` 将 `publicDir` 指向 `brand/logo/web`；
- **桌面端打包**：`apps/desktop/electron-builder.config.cjs` 与 `apps/desktop/src/main.ts` 直接消费 `brand/logo/desktop/windows/app.ico` 与 `brand/logo/desktop/macos/app.icns`。
