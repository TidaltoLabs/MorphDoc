import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent
} from "react";

export interface MarkdownTablePopoverProps {
  /** 是否处于可编辑状态 */
  enabled?: boolean | undefined;
  /** 是否高亮激活态 */
  active?: boolean | undefined;
  /** 选择尺寸并插入表格回调 */
  onInsertTable: (columns: number, rows: number) => void;
}

const MAX_COLUMNS = 10;
const MAX_ROWS = 10;
const MIN_ROWS = 2;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function preserveSelection(event: MouseEvent<HTMLElement>) {
  event.preventDefault();
}

/**
 * 10 × 10 可视化 Markdown 表格尺寸选择器：
 * - 对齐原有 MarkdownTableTool 的网格点选、键盘方向键步进与 Esc 关闭逻辑；
 * - 统一采用高透液态玻璃浮层外观。
 */
export function MarkdownTablePopover({
  enabled = true,
  active = false,
  onInsertTable
}: MarkdownTablePopoverProps) {
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState({ columns: 3, rows: 3 });
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const focusCell = (columns: number, rows: number) => {
    window.requestAnimationFrame(() => {
      rootRef.current
        ?.querySelector<HTMLButtonElement>(
          `[data-table-size="${columns}x${rows}"]`
        )
        ?.focus();
    });
  };

  useEffect(() => {
    if (!enabled) {
      setOpen(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (!open) {
      return;
    }
    focusCell(size.columns, size.rows);

    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !rootRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const moveSelection = (
    event: KeyboardEvent<HTMLButtonElement>,
    deltaColumns: number,
    deltaRows: number
  ) => {
    event.preventDefault();
    const next = {
      columns: clamp(size.columns + deltaColumns, 1, MAX_COLUMNS),
      rows: clamp(size.rows + deltaRows, MIN_ROWS, MAX_ROWS)
    };
    setSize(next);
    focusCell(next.columns, next.rows);
  };

  const commitTable = (columns: number, rows: number) => {
    if (!enabled) {
      return;
    }
    onInsertTable(columns, clamp(rows, MIN_ROWS, MAX_ROWS));
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div className="md-ui-table-popover" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className={`md-ui-md-toolbar__btn command-table${open || active ? " is-active" : ""}`}
        aria-label="插入表格"
        aria-expanded={open}
        aria-haspopup="dialog"
        title="插入表格（可视化选择行列）"
        disabled={!enabled}
        onMouseDown={preserveSelection}
        onClick={() => setOpen((prev) => !prev)}
      >
        表格
      </button>

      {open ? (
        <div
          className="md-ui-table-popover__panel"
          role="dialog"
          aria-label="选择表格尺寸"
        >
          <div className="md-ui-table-popover__head">
            <span>插入 Markdown 表格</span>
            <strong className="md-ui-tabular">
              {size.columns} × {size.rows}
            </strong>
          </div>
          <div
            className="md-ui-table-popover__grid"
            role="grid"
            aria-label="表格行列网格"
          >
            {Array.from({ length: MAX_ROWS }, (_, rIdx) => {
              const row = rIdx + 1;
              const effectiveRows = clamp(row, MIN_ROWS, MAX_ROWS);
              return Array.from({ length: MAX_COLUMNS }, (__, cIdx) => {
                const col = cIdx + 1;
                const isSelected =
                  col <= size.columns && row <= size.rows;
                return (
                  <button
                    key={`${col}x${row}`}
                    type="button"
                    data-table-size={`${col}x${row}`}
                    className={`md-ui-table-popover__cell${isSelected ? " is-selected" : ""}`}
                    aria-label={`插入 ${col} 列 ${effectiveRows} 行表格`}
                    onMouseDown={preserveSelection}
                    onMouseEnter={() =>
                      setSize({ columns: col, rows: effectiveRows })
                    }
                    onFocus={() =>
                      setSize({ columns: col, rows: effectiveRows })
                    }
                    onKeyDown={(event) => {
                      if (event.key === "ArrowRight") {
                        moveSelection(event, 1, 0);
                      } else if (event.key === "ArrowLeft") {
                        moveSelection(event, -1, 0);
                      } else if (event.key === "ArrowDown") {
                        moveSelection(event, 0, 1);
                      } else if (event.key === "ArrowUp") {
                        moveSelection(event, 0, -1);
                      } else if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        commitTable(size.columns, size.rows);
                      }
                    }}
                    onClick={() => commitTable(col, effectiveRows)}
                  />
                );
              });
            })}
          </div>
          <div className="md-ui-table-popover__hint">
            最少包含 2 行（表头 + 1 行数据），支持方向键微调
          </div>
        </div>
      ) : null}
    </div>
  );
}
