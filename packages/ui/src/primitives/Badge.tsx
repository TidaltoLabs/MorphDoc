import type { ReactNode } from "react";

export type BadgeTone = "neutral" | "accent" | "seal" | "success" | "warning";

export interface BadgeProps {
  tone?: BadgeTone;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * 轻量状态徽标（例如未保存朱砂标记、本地主题标签、版本胶囊）。
 */
export function Badge({
  tone = "neutral",
  dot = false,
  children,
  className = ""
}: BadgeProps) {
  return (
    <span
      className={`md-ui-badge md-ui-badge--${tone} ${className}`.trim()}
    >
      {dot ? <span className="md-ui-badge__dot" aria-hidden="true" /> : null}
      <span>{children}</span>
    </span>
  );
}
