import type { MouseEvent } from "react";
import { IconRedo, IconUndo, Select } from "../primitives";
import { MarkdownTablePopover } from "./MarkdownTablePopover";

export interface ToolbarCommandItem {
  id: string;
  label: string;
  toolbarLabel: string;
  shortcut?: string | undefined;
  disabled?: boolean | undefined;
}

export interface MarkdownToolbarProps {
  /** 是否处于可编辑状态 */
  enabled?: boolean | undefined;
  /** 执行格式指令回调 */
  onCommand: (commandId: string) => void;
  /** 插入指定行列的表格回调（传入时启用 10×10 可视化网格选表器） */
  onInsertTable?: ((columns: number, rows: number) => void) | undefined;
  /** 最近一次点击的指令 ID（仅用于在无真实编辑器时演示反馈） */
  activeHintId?: string | undefined;
  /** 禁用特定指令 */
  disabledCommands?: Record<string, boolean> | undefined;
}

const defaultGroups: ToolbarCommandItem[][] = [
  [
    { id: "undo", label: "撤销", toolbarLabel: "撤销", shortcut: "Mod+Z" },
    { id: "redo", label: "重做", toolbarLabel: "重做", shortcut: "Mod+Shift+Z" }
  ],
  [
    { id: "bold", label: "加粗", toolbarLabel: "B", shortcut: "Mod+B" },
    { id: "italic", label: "斜体", toolbarLabel: "I", shortcut: "Mod+I" },
    { id: "strikethrough", label: "删除线", toolbarLabel: "S" },
    { id: "inline-code", label: "行内代码", toolbarLabel: "` `" }
  ],
  [
    { id: "code-block", label: "代码块", toolbarLabel: "{ }" },
    { id: "quote", label: "引用块", toolbarLabel: "“”" },
    { id: "unordered-list", label: "无序列表", toolbarLabel: "• 列表" },
    { id: "ordered-list", label: "有序列表", toolbarLabel: "1. 列表" },
    { id: "task-list", label: "任务列表", toolbarLabel: "☑ 任务" }
  ],
  [
    { id: "table", label: "插入表格", toolbarLabel: "表格" },
    { id: "horizontal-rule", label: "分隔线", toolbarLabel: "—" }
  ]
];

function preserveSelection(event: MouseEvent<HTMLElement>) {
  event.preventDefault();
}

const headingOptions = [
  { value: "heading-0", label: "正文", description: "清除标题格式" },
  ...[1, 2, 3, 4, 5, 6].map((level) => ({
    value: `heading-${level}`,
    label: `H${level}`,
    description: `${level} 级标题`
  }))
];

/**
 * 紧凑型 Markdown 格式工具栏，保持原有无障碍 role 与分组结构。
 */
export function MarkdownToolbar({
  enabled = true,
  onCommand,
  onInsertTable,
  activeHintId,
  disabledCommands = {}
}: MarkdownToolbarProps) {
  return (
    <div
      className="md-ui-md-toolbar"
      role="toolbar"
      aria-label="Markdown 格式工具栏"
    >
      <div className="md-ui-md-toolbar__heading">
        <span className="md-ui-sr-only">标题级别</span>
        <Select
          ariaLabel="设置标题级别"
          density="sm"
          placement="auto"
          preserveFocus
          popoverMinWidth={128}
          popoverMaxHeight={380}
          value=""
          placeholder="标题"
          disabled={!enabled}
          options={headingOptions}
          onChange={(val) => {
            if (val) {
              onCommand(val);
            }
          }}
        />
      </div>

      {defaultGroups.map((group, groupIndex) => (
        <div
          key={`group-${groupIndex}`}
          className="md-ui-md-toolbar__group"
          aria-label={`工具组 ${groupIndex + 1}`}
        >
          {group.map((item) => {
            const disabled = !enabled || Boolean(disabledCommands[item.id]);
            const isActive = activeHintId === item.id;
            if (item.id === "table" && onInsertTable) {
              return (
                <MarkdownTablePopover
                  key={item.id}
                  enabled={!disabled}
                  active={isActive}
                  onInsertTable={onInsertTable}
                />
              );
            }

            const icon =
              item.id === "undo" ? (
                <IconUndo size={14} />
              ) : item.id === "redo" ? (
                <IconRedo size={14} />
              ) : null;

            return (
              <button
                key={item.id}
                type="button"
                className={`md-ui-md-toolbar__btn command-${item.id}${isActive ? " is-active" : ""}`}
                aria-label={item.label}
                title={
                  item.shortcut ? `${item.label}（${item.shortcut}）` : item.label
                }
                disabled={disabled}
                onMouseDown={preserveSelection}
                onClick={() => onCommand(item.id)}
              >
                {icon ?? item.toolbarLabel}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
