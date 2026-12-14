import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** 按钮视觉变体 */
  variant?: ButtonVariant | undefined;
  /** 尺寸规格 */
  size?: ButtonSize | undefined;
  /** 左侧图标 */
  icon?: ReactNode | undefined;
  /** 右侧图标或下拉箭头 */
  trailingIcon?: ReactNode | undefined;
  /** 是否处于激活按下态 */
  active?: boolean | undefined;
  /** 加载中状态 */
  loading?: boolean | undefined;
}

/**
 * 标准同构按钮，内置黛青主按钮、宣纸次级按钮、透明幽灵按钮与朱砂危险按钮。
 */
export function Button({
  variant = "secondary",
  size = "md",
  icon,
  trailingIcon,
  active = false,
  loading = false,
  disabled,
  className = "",
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  const classes = [
    "md-ui-btn",
    `md-ui-btn--${variant}`,
    `md-ui-btn--${size}`,
    active ? "is-active" : "",
    loading ? "is-loading" : "",
    className
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      {...rest}
    >
      {icon ? <span className="md-ui-btn__icon">{icon}</span> : null}
      {children ? <span className="md-ui-btn__label">{children}</span> : null}
      {trailingIcon ? (
        <span className="md-ui-btn__trailing">{trailingIcon}</span>
      ) : null}
    </button>
  );
}

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** 无障碍说明（必填，确保图标按钮语义清晰） */
  label: string;
  /** 图标元素 */
  icon: ReactNode;
  /** 视觉变体 */
  variant?: ButtonVariant;
  /** 尺寸 */
  size?: ButtonSize;
  /** 是否激活态 */
  active?: boolean;
}

/**
 * 纯图标按钮，强制要求提供无障碍 `label` 与 `title`。
 */
export function IconButton({
  label,
  icon,
  variant = "ghost",
  size = "sm",
  active = false,
  className = "",
  title,
  type = "button",
  ...rest
}: IconButtonProps) {
  const classes = [
    "md-ui-icon-btn",
    `md-ui-btn--${variant}`,
    `md-ui-icon-btn--${size}`,
    active ? "is-active" : "",
    className
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type={type}
      className={classes}
      aria-label={label}
      title={title ?? label}
      {...rest}
    >
      {icon}
    </button>
  );
}
