import tileDarkSquircle from "../../../../brand/logo/tile/icon-ink-squircle-1024.png";
import tileLightSquircle from "../../../../brand/logo/tile/icon-xuan-squircle-1024.png";
import markDark from "../../../../brand/logo/transparent/logo-dark-512.png";
import markLight from "../../../../brand/logo/transparent/logo-light-512.png";

/** 品牌标志载体形态：mark 透明水墨标（顶栏/字标），tile 宣纸/端砚圆角应用徽章。 */
export type LogoVariant = "mark" | "tile";

/** LOGO 色彩模式：彩色水墨版或单色水印版。 */
export type LogoTone = "color" | "mono";

/** 载体底色适应策略：auto 跟随外层主题，light/dark 用于固定底色容器。 */
export type LogoSurface = "auto" | "light" | "dark";

export interface LogoMarkProps {
  /** 标志载体形态（默认 mark 透明水墨标） */
  variant?: LogoVariant | undefined;
  /** 渲染边长（px） */
  size?: number | undefined;
  /** 色彩模式 */
  tone?: LogoTone | undefined;
  /** 载体底色模式 */
  surface?: LogoSurface | undefined;
  /** 可选额外类名 */
  className?: string | undefined;
  /** 无障碍标题 */
  title?: string | undefined;
}

/** 品牌形态说明清单，供 Storybook 品牌展板与评审控制台消费。 */
export const logoVariantCatalog: Array<{
  id: LogoVariant;
  name: string;
  subtitle: string;
  rationale: string;
}> = [
  {
    id: "mark",
    name: "透明水墨标（Mark）",
    subtitle: "物理去底悬滴舒卷 · 自适应浅色松烟 / 深色月白玉青",
    rationale:
      "用于 46px 融合标题栏、Wordmark 横标及文档水印；完美融入宣纸浅底与端砚深底，无背景遮挡。"
  },
  {
    id: "tile",
    name: "宣纸 / 端砚徽章（Tile）",
    subtitle: "白中透微黄熟宣底 & 端砚深墨反色底 · 跨端系统图标母版",
    rationale:
      "对应 Web Favicon、Windows 多尺寸 app.ico 与 macOS 原生 app.icns；宣纸温润微黄渐层让图标在任意桌面壁纸上都能清晰立住。"
  }
];

const logoAssetMap: Record<LogoVariant, { light: string; dark: string }> = {
  mark: {
    light: markLight,
    dark: markDark
  },
  tile: {
    light: tileLightSquircle,
    dark: tileDarkSquircle
  }
};

/**
 * 墨呈（MorphDoc）品牌标志组件，资产单一事实来源位于仓库根 `brand/logo/`。
 */
export function LogoMark({
  variant = "mark",
  size = 32,
  tone = "color",
  surface = "auto",
  className = "",
  title = "墨呈 MorphDoc"
}: LogoMarkProps) {
  const assets = logoAssetMap[variant];
  const isCompact = size <= 28;

  return (
    <span
      role="img"
      aria-label={title}
      className={`md-ui-logo-mark ${className}`.trim()}
      data-logo-variant={variant}
      data-logo-surface={surface}
      data-logo-tone={tone}
      data-logo-compact={isCompact ? "true" : "false"}
      style={{ width: size, height: size }}
    >
      <img
        src={assets.light}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="md-ui-logo-mark__img md-ui-logo-mark__img--light"
      />
      <img
        src={assets.dark}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="md-ui-logo-mark__img md-ui-logo-mark__img--dark"
      />
    </span>
  );
}
