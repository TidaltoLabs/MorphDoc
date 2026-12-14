import { Toast, type ToastStatus } from "../primitives";

export interface ExportToastState {
  status: ToastStatus;
  title: string;
  detail?: string | undefined;
}

export interface ExportToastProps {
  toast: ExportToastState | null;
  onDismiss: () => void;
}

/**
 * 位于工作台右上角的轻盈导出状态通知浮层。
 */
export function ExportToast({ toast, onDismiss }: ExportToastProps) {
  if (!toast) {
    return null;
  }

  return (
    <div className="md-ui-toast-anchor">
      <Toast
        status={toast.status}
        title={toast.title}
        detail={toast.detail}
        onDismiss={toast.status === "progress" ? undefined : onDismiss}
      />
    </div>
  );
}
