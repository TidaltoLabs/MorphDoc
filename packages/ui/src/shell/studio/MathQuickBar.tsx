import {
  MATH_TOOL_GROUPS,
  type MathToolGroupId
} from "./math-snippets";

export interface MathQuickBarProps {
  /** 当前选中的数学工具分组 */
  groupId: MathToolGroupId;
  /** 向公式光标位置插入 LaTeX 片段 */
  onInsertSnippet: (snippet: string) => void;
}

/**
 * KaTeX 数学公式工作室三分组常用结构与符号快捷插入栏。
 */
export function MathQuickBar({ groupId, onInsertSnippet }: MathQuickBarProps) {
  const activeGroup =
    MATH_TOOL_GROUPS.find((g) => g.id === groupId) ?? MATH_TOOL_GROUPS[0]!;

  return (
    <div
      className="md-ui-studio-quickbar md-ui-studio-quickbar--math"
      role="group"
      aria-label={`${activeGroup.label}插入栏`}
    >
      <div className="md-ui-studio-dialog__chips">
        {activeGroup.items.map((item) => (
          <button
            key={item.id}
            type="button"
            className="md-ui-chip"
            onClick={() => onInsertSnippet(item.snippet)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
