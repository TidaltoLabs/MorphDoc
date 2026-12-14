import { useEffect, type ReactNode } from "react";
import { IconButton } from "./Button";
import { IconClose } from "./Icons";

export interface DrawerProps {
  /** 是否打开 */
  open: boolean;
  /** 眉题 */
  kicker?: string;
  /** 标题 */
  title: string;
  /** ARIA 标识 */
  ariaLabel?: string;
  /** 关闭回调 */
  onClose: () => void;
  /** 底部操作区 */
  footer?: ReactNode;
  /** 抽屉内容 */
  children: ReactNode;
}

/**
 * 右侧滑出式配置抽屉，带点击遮罩与 Escape 关闭支持。
 */
export function Drawer({
  open,
  kicker,
  title,
  ariaLabel,
  onClose,
  footer,
  children
}: DrawerProps) {
  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="md-ui-drawer-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <aside
        className="md-ui-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel ?? title}
      >
        <header className="md-ui-drawer__header">
          <div>
            {kicker ? <span className="md-ui-kicker">{kicker}</span> : null}
            <h2 className="md-ui-drawer__title">{title}</h2>
          </div>
          <IconButton
            label="关闭"
            icon={<IconClose size={15} />}
            onClick={onClose}
          />
        </header>
        <div className="md-ui-drawer__body">{children}</div>
        {footer ? <footer className="md-ui-drawer__footer">{footer}</footer> : null}
      </aside>
    </div>
  );
}
