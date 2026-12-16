import type { VisualStudioKind } from "./MarkdownToolbar";
import { VISUAL_STUDIO_META } from "./studio/studio-meta";

export interface FenceBlockActionChipProps {
  /** 对应的可视化工作室类型 */
  kind: VisualStudioKind;
  /** 按钮显示文案（未传时按类型自动填充默认中文动作名） */
  label?: string | undefined;
  /** 可选：该围栏在源码中的起始行号（1-based），以 `L{n}` 轻标注展示 */
  lineNumber?: number | undefined;
  /** 可选：辅助悬停说明（如图表标题或图类型） */
  summary?: string | undefined;
  /** 点击触发进入对应工作室弹窗 */
  onClick: () => void;
}

/**
 * 源码围栏 / Front Matter 快速可视化编辑芯片：
 * - 复用 `VISUAL_STUDIO_META` 单一元数据字典，供行内围栏挂件与示例预览使用。
 */
export function FenceBlockActionChip({
  kind,
  label,
  lineNumber,
  summary,
  onClick
}: FenceBlockActionChipProps) {
  const meta = VISUAL_STUDIO_META[kind];
  const resolvedLabel = label ?? meta.editActionLabel;
  const fullTitle = [
    resolvedLabel,
    lineNumber !== undefined ? `第 ${lineNumber} 行` : undefined,
    summary
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <button
      type="button"
      className={`md-ui-fence-chip md-ui-fence-chip--${kind}`}
      data-fence-kind={kind}
      title={fullTitle}
      aria-label={lineNumber !== undefined ? `${resolvedLabel}（第 ${lineNumber} 行）` : resolvedLabel}
      onClick={onClick}
    >
      {meta.renderIcon(13)}
      <span>{resolvedLabel}</span>
      {lineNumber !== undefined ? (
        <span className="md-ui-fence-chip__line md-ui-tabular">
          L{lineNumber}
        </span>
      ) : null}
    </button>
  );
}
