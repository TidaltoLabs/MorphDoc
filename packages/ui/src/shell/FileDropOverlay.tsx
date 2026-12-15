import { IconFileText } from "../primitives";

export interface FileDropOverlayProps {
  /** 是否处于文件拖拽悬停激活状态 */
  open: boolean;
  /** 主标题文案 */
  title?: string | undefined;
  /** 副标题说明文案 */
  description?: string | undefined;
  /** 可选文件名提示或拖入状态徽标 */
  fileHint?: string | undefined;
}

/**
 * 全局 Markdown 文件拖拽打开遮罩：
 * 当检测到用户从系统桌面/文件管理器拖入 Markdown 文件至窗口时，
 * 以宣纸毛玻璃与黛青虚线框给出明确释放引导并接管整个可视区域（含预览 iframe）。
 */
export function FileDropOverlay({
  open,
  title = "松开鼠标以打开 Markdown 文档",
  description = "支持拖入 .md / .markdown 文件；若当前文档有未保存修改，将先提示保存",
  fileHint
}: FileDropOverlayProps) {
  if (!open) {
    return null;
  }

  return (
    <div
      className="md-ui-file-drop-overlay"
      data-file-drop-overlay="true"
      role="region"
      aria-live="polite"
      aria-label="拖拽打开文件提示"
    >
      <div className="md-ui-file-drop-card">
        <div className="md-ui-file-drop-card__icon" aria-hidden="true">
          <IconFileText size={28} />
        </div>
        <h2 className="md-ui-file-drop-card__title">{title}</h2>
        <p className="md-ui-file-drop-card__desc">{description}</p>
        {fileHint ? (
          <span className="md-ui-file-drop-card__hint">{fileHint}</span>
        ) : null}
      </div>
    </div>
  );
}
