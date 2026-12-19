import {
  MERMAID_DIAGRAM_PALETTES,
  type MermaidDiagramType,
  type MermaidFlowchartDirection
} from "@tidaltolabs/markdown-mermaid/studio";

export interface MermaidQuickBarProps {
  /** 当前识别到的 Mermaid 图表类型 */
  diagramType: MermaidDiagramType;
  /** 流程图当前方向（仅 diagramType === "flowchart" 时使用） */
  direction: MermaidFlowchartDirection;
  /** 切换流程图方向 */
  onChangeDirection: (direction: MermaidFlowchartDirection) => void;
  /** 向源码光标处插入图元片段 */
  onInsertSnippet: (snippet: string) => void;
}

/**
 * Mermaid 工作室自适应元素插入栏（依据图型自动切换流程图、时序图、类图、状态图、甘特图与 ER 图词表）。
 */
export function MermaidQuickBar({
  diagramType,
  direction,
  onChangeDirection,
  onInsertSnippet
}: MermaidQuickBarProps) {
  const palette = MERMAID_DIAGRAM_PALETTES[diagramType];

  return (
    <div
      className="md-ui-studio-quickbar md-ui-studio-quickbar--mermaid"
      role="group"
      aria-label="Mermaid 自适应元素插入栏"
    >
      <div className="md-ui-studio-quickbar__row">
        <span className="md-ui-studio-quickbar__tag">{palette.label}</span>
        {diagramType === "flowchart" ? (
          <div className="md-ui-studio-quickcluster" aria-label="流程图方向切换">
            {(["LR", "TD", "RL", "BT"] as MermaidFlowchartDirection[]).map(
              (dir) => (
                <button
                  key={dir}
                  type="button"
                  className={`md-ui-studio-seg-btn${direction === dir ? " is-active" : ""}`}
                  aria-pressed={direction === dir}
                  onClick={() => onChangeDirection(dir)}
                >
                  {dir}
                </button>
              )
            )}
          </div>
        ) : null}
      </div>
      <div className="md-ui-studio-dialog__chips">
        {palette.items.map((item) => (
          <button
            key={item.id}
            type="button"
            className="md-ui-chip"
            onClick={() => onInsertSnippet(item.snippet)}
          >
            + {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
