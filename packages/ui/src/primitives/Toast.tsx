import type { ReactNode } from "react";
import { IconButton } from "./Button";
import { IconAlertCircle, IconCheckCircle, IconClose } from "./Icons";

export type ToastStatus = "progress" | "success" | "error";

export interface ToastProps {
  status: ToastStatus;
  title: string;
  detail?: string | undefined;
  onDismiss?: (() => void) | undefined;
  action?: ReactNode | undefined;
}

/**
 * 轻盈浮层通知条，对应导出进行中、导出完成与异常提醒。
 */
export function Toast({
  status,
  title,
  detail,
  onDismiss,
  action
}: ToastProps) {
  const isError = status === "error";

  return (
    <div
      className={`md-ui-toast md-ui-toast--${status}`}
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
    >
      <span className="md-ui-toast__icon" aria-hidden="true">
        {status === "progress" ? (
          <span className="md-ui-spinner" />
        ) : status === "success" ? (
          <IconCheckCircle size={17} />
        ) : (
          <IconAlertCircle size={17} />
        )}
      </span>
      <div className="md-ui-toast__content">
        <strong className="md-ui-toast__title">{title}</strong>
        {detail ? <span className="md-ui-toast__detail">{detail}</span> : null}
      </div>
      {action}
      {onDismiss ? (
        <IconButton
          label="关闭提示"
          icon={<IconClose size={14} />}
          size="sm"
          onClick={onDismiss}
        />
      ) : null}
    </div>
  );
}
