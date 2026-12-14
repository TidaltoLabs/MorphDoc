import { useEffect, type ReactNode } from "react";

export interface DialogProps {
  open: boolean;
  kicker?: string;
  title: string;
  description?: string;
  onClose: () => void;
  footer?: ReactNode;
  children?: ReactNode;
}

/**
 * 居中模态确认弹窗。
 */
export function Dialog({
  open,
  kicker,
  title,
  description,
  onClose,
  footer,
  children
}: DialogProps) {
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
      className="md-ui-dialog-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="md-ui-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="md-ui-dialog-title"
      >
        <div className="md-ui-dialog__head">
          {kicker ? <span className="md-ui-kicker">{kicker}</span> : null}
          <h2 id="md-ui-dialog-title" className="md-ui-dialog__title">
            {title}
          </h2>
          {description ? (
            <p className="md-ui-dialog__desc">{description}</p>
          ) : null}
        </div>
        {children ? <div className="md-ui-dialog__body">{children}</div> : null}
        {footer ? <div className="md-ui-dialog__footer">{footer}</div> : null}
      </div>
    </div>
  );
}
