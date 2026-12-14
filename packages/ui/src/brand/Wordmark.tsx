import { LogoMark, type LogoSurface, type LogoVariant } from "./LogoMark";

export interface WordmarkProps {
  /** LOGO 候选变体 */
  variant?: LogoVariant | undefined;
  /** 载体底色模式 */
  surface?: LogoSurface | undefined;
  /** 紧凑模式用于 46px 融合标题栏；完整模式用于品牌规范与欢迎页 */
  layout?: "compact" | "showcase" | undefined;
  /** 中文品牌名称 */
  displayName?: string | undefined;
  /** 英文品牌副标 */
  englishName?: string | undefined;
  /** 品牌标语（仅 showcase 展示） */
  slogan?: string | undefined;
  /** 可选徽章文字（例如 "预览版"） */
  badge?: string | undefined;
}

/**
 * 墨呈品牌组合字标：东方水墨图标 + 书卷衬线中文名 + 英文副标。
 */
export function Wordmark({
  variant = "mark",
  surface = "auto",
  layout = "compact",
  displayName = "墨呈",
  englishName = "MorphDoc",
  slogan = "一稿多式，即写即呈",
  badge
}: WordmarkProps) {
  const isShowcase = layout === "showcase";

  return (
    <div
      className={`md-ui-wordmark md-ui-wordmark--${layout}`}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: isShowcase ? "14px" : "9px",
        minWidth: 0
      }}
    >
      <LogoMark variant={variant} surface={surface} size={isShowcase ? 48 : 22} />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          lineHeight: 1.15,
          minWidth: 0
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "7px"
          }}
        >
          <span
            style={{
              fontFamily: "var(--md-ui-font-display)",
              fontSize: isShowcase ? "20px" : "15px",
              fontWeight: 700,
              letterSpacing: "0.04em",
              color: "var(--md-ui-fg-primary)"
            }}
          >
            {displayName}
          </span>
          <span
            style={{
              fontFamily: "var(--md-ui-font-sans)",
              fontSize: isShowcase ? "12px" : "11px",
              fontWeight: 600,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "var(--md-ui-fg-muted)"
            }}
          >
            {englishName}
          </span>
          {badge ? (
            <span
              style={{
                padding: "1px 6px",
                borderRadius: "var(--md-ui-radius-pill)",
                border: "1px solid var(--md-ui-border-subtle)",
                background: "var(--md-ui-bg-subtle)",
                color: "var(--md-ui-fg-secondary)",
                fontSize: "10px",
                fontWeight: 600,
                letterSpacing: "0.02em",
                whiteSpace: "nowrap"
              }}
            >
              {badge}
            </span>
          ) : null}
        </div>
        {isShowcase && slogan ? (
          <span
            style={{
              marginTop: "3px",
              fontSize: "12px",
              color: "var(--md-ui-fg-secondary)",
              letterSpacing: "0.06em"
            }}
          >
            {slogan}
          </span>
        ) : null}
      </div>
    </div>
  );
}
