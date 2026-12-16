import type { MouseEvent, ReactNode } from "react";
import { formatShortcut, useHostCapabilities } from "../host";
import {
  IconBold,
  IconCodeBlock,
  IconHorizontalRule,
  IconImage,
  IconInlineCode,
  IconItalic,
  IconLink,
  IconListBullet,
  IconListOrdered,
  IconListTask,
  IconQuote,
  IconRedo,
  IconStrikethrough,
  IconTable,
  IconUndo
} from "../primitives/Icons";
import { Select, type SelectOption } from "../primitives/Select";
import { MarkdownTablePopover } from "./MarkdownTablePopover";
import {
  TOOLBAR_STUDIO_ORDER,
  VISUAL_STUDIO_META
} from "./studio/studio-meta";

/** 四类可视化块工作室标识。 */
export type VisualStudioKind = "front-matter" | "mermaid" | "echarts" | "math";

/** 编辑区格式工具栏命令定义。 */
export interface ToolbarCommandItem {
  id: string;
  label: string;
  icon: ReactNode;
  ariaLabel: string;
  title?: string | undefined;
  group: "history" | "inline" | "block" | "insert";
}

export interface MarkdownToolbarProps {
  /** 是否处于可编辑状态 */
  enabled?: boolean | undefined;
  /** 执行格式指令回调 */
  onCommand: (commandId: string) => void;
  /** 打开独立可视化块工作室回调（未传时退回 `onCommand(kind)`） */
  onOpenStudio?: ((kind: VisualStudioKind) => void) | undefined;
  /** 插入指定行列的表格回调（传入时启用 10×10 可视化网格选表器） */
  onInsertTable?: ((columns: number, rows: number) => void) | undefined;
  /** 最近一次点击的指令 ID（仅用于在无真实编辑器时演示反馈） */
  activeHintId?: string | undefined;
  /** 当前光标上下文命中的激活指令集合 */
  activeCommands?: Record<string, boolean> | undefined;
  /** 禁用特定指令 */
  disabledCommands?: Record<string, boolean> | undefined;
}

interface StudioEntryItem {
  kind: VisualStudioKind;
  shortLabel: string;
  ariaLabel: string;
  title: string;
  icon: ReactNode;
}

const headingOptions: SelectOption[] = [
  { value: "heading-0", label: "正文" },
  { value: "heading-1", label: "标题 1", badge: "H1" },
  { value: "heading-2", label: "标题 2", badge: "H2" },
  { value: "heading-3", label: "标题 3", badge: "H3" },
  { value: "heading-4", label: "标题 4", badge: "H4" },
  { value: "heading-5", label: "标题 5", badge: "H5" },
  { value: "heading-6", label: "标题 6", badge: "H6" }
];

const defaultGroups: Array<{
  id: ToolbarCommandItem["group"];
  items: ToolbarCommandItem[];
}> = [
  {
    id: "history",
    items: [
      {
        id: "undo",
        label: "撤销",
        icon: <IconUndo size={14} />,
        ariaLabel: "撤销",
        title: "Mod+Z",
        group: "history"
      },
      {
        id: "redo",
        label: "重做",
        icon: <IconRedo size={14} />,
        ariaLabel: "重做",
        title: "Mod+Shift+Z",
        group: "history"
      }
    ]
  },
  {
    id: "inline",
    items: [
      {
        id: "bold",
        label: "加粗",
        icon: <IconBold size={14} />,
        ariaLabel: "加粗",
        title: "加粗 (**文本**)",
        group: "inline"
      },
      {
        id: "italic",
        label: "斜体",
        icon: <IconItalic size={14} />,
        ariaLabel: "斜体",
        title: "斜体 (*文本*)",
        group: "inline"
      },
      {
        id: "strikethrough",
        label: "删除线",
        icon: <IconStrikethrough size={14} />,
        ariaLabel: "删除线",
        title: "删除线 (~~文本~~)",
        group: "inline"
      },
      {
        id: "inline-code",
        label: "行内代码",
        icon: <IconInlineCode size={14} />,
        ariaLabel: "行内代码",
        title: "行内代码 (`code`)",
        group: "inline"
      }
    ]
  },
  {
    id: "block",
    items: [
      {
        id: "quote",
        label: "引用",
        icon: <IconQuote size={14} />,
        ariaLabel: "引用",
        title: "引用块 (> 文本)",
        group: "block"
      },
      {
        id: "unordered-list",
        label: "无序列表",
        icon: <IconListBullet size={14} />,
        ariaLabel: "无序列表",
        title: "无序列表 (- 项目)",
        group: "block"
      },
      {
        id: "ordered-list",
        label: "有序列表",
        icon: <IconListOrdered size={14} />,
        ariaLabel: "有序列表",
        title: "有序列表 (1. 项目)",
        group: "block"
      },
      {
        id: "task-list",
        label: "任务列表",
        icon: <IconListTask size={14} />,
        ariaLabel: "任务列表",
        title: "任务列表 (- [ ] 待办)",
        group: "block"
      },
      {
        id: "code-block",
        label: "代码块",
        icon: <IconCodeBlock size={14} />,
        ariaLabel: "代码块",
        title: "代码块 (```)",
        group: "block"
      }
    ]
  },
  {
    id: "insert",
    items: [
      {
        id: "link",
        label: "链接",
        icon: <IconLink size={14} />,
        ariaLabel: "插入链接",
        title: "插入超链接 ([标题](url))",
        group: "insert"
      },
      {
        id: "image",
        label: "图片",
        icon: <IconImage size={14} />,
        ariaLabel: "插入图片",
        title: "插入图片或粘贴本地图片",
        group: "insert"
      },
      {
        id: "horizontal-rule",
        label: "分割线",
        icon: <IconHorizontalRule size={14} />,
        ariaLabel: "分割线",
        title: "分割线 (---)",
        group: "insert"
      }
    ]
  }
];

const studioItems: StudioEntryItem[] = TOOLBAR_STUDIO_ORDER.map((kind) => {
  const meta = VISUAL_STUDIO_META[kind];
  return {
    kind,
    shortLabel: meta.toolbarShortLabel,
    ariaLabel: meta.toolbarAriaLabel,
    title: meta.toolbarTitle,
    icon: meta.renderIcon(14)
  };
});

function resolveActiveHeading(
  activeCommands: Record<string, boolean> | undefined,
  activeHintId: string | undefined
): string {
  if (activeCommands) {
    for (let level = 1; level <= 6; level += 1) {
      const cmdId = `heading-${level}`;
      if (activeCommands[cmdId]) {
        return cmdId;
      }
    }
  }
  return activeHintId?.startsWith("heading-") ? activeHintId : "heading-0";
}

function preserveSelection(event: MouseEvent<HTMLButtonElement>) {
  event.preventDefault();
}

/**
 * 同构 Markdown 编辑格式工具栏：
 * - 采用统一 16×16 线性 SVG 图标并保留既有 `aria-label` 与 `command-*` 选择符；
 * - 独立分离 Front Matter、数学公式、Mermaid 与 ECharts 四类工作室入口；
 * - 所有按钮均通过 `onMouseDown(preventDefault)` 保护 CodeMirror 选区焦点。
 */
export function MarkdownToolbar({
  enabled = true,
  onCommand,
  onOpenStudio,
  onInsertTable,
  activeHintId,
  activeCommands,
  disabledCommands
}: MarkdownToolbarProps) {
  const host = useHostCapabilities();
  const activeHeading = resolveActiveHeading(activeCommands, activeHintId);

  const isCommandActive = (commandId: string) =>
    Boolean(activeCommands?.[commandId] || activeHintId === commandId);

  const resolveItemTitle = (item: ToolbarCommandItem): string => {
    if (item.id === "undo") {
      return `撤销 (${formatShortcut("Mod+Z", host.platform)})`;
    }
    if (item.id === "redo") {
      return `重做 (${formatShortcut("Mod+Shift+Z", host.platform)})`;
    }
    return item.title ?? item.label;
  };

  return (
    <div
      className="md-ui-md-toolbar"
      role="toolbar"
      aria-label="Markdown 格式工具栏"
    >
      <div className="md-ui-md-toolbar__group md-ui-md-toolbar__group--first">
        {(defaultGroups[0]?.items ?? []).map((item) => {
          const disabled = !enabled || Boolean(disabledCommands?.[item.id]);
          const active = isCommandActive(item.id);
          return (
            <button
              key={item.id}
              type="button"
              className={`md-ui-md-toolbar__btn command-${item.id}${active ? " is-active" : ""}`}
              aria-label={item.ariaLabel}
              aria-pressed={active || undefined}
              title={resolveItemTitle(item)}
              disabled={disabled}
              onMouseDown={preserveSelection}
              onClick={() => onCommand(item.id)}
            >
              {item.icon}
            </button>
          );
        })}
      </div>

      <div className="md-ui-md-toolbar__heading">
        <Select
          ariaLabel="设置标题级别"
          density="sm"
          placement="auto"
          preserveFocus
          popoverMinWidth={128}
          popoverMaxHeight={380}
          value={activeHeading}
          disabled={!enabled}
          options={headingOptions}
          onChange={(val) => onCommand(val)}
        />
      </div>

      {defaultGroups.slice(1).map((group) => (
        <div key={group.id} className="md-ui-md-toolbar__group">
          {group.items.map((item) => {
            const disabled = !enabled || Boolean(disabledCommands?.[item.id]);
            const active = isCommandActive(item.id);
            const buttonNode = (
              <button
                key={item.id}
                type="button"
                className={`md-ui-md-toolbar__btn command-${item.id}${active ? " is-active" : ""}`}
                aria-label={item.ariaLabel}
                aria-pressed={active || undefined}
                title={resolveItemTitle(item)}
                disabled={disabled}
                onMouseDown={preserveSelection}
                onClick={() => onCommand(item.id)}
              >
                {item.icon}
              </button>
            );

            // 将 10×10 可视化网格表格器放在「插入图片」之后、「分割线」之前
            if (group.id === "insert" && item.id === "image") {
              return (
                <span key="insert-with-table" className="md-ui-md-toolbar__cluster">
                  {buttonNode}
                  {onInsertTable ? (
                    <MarkdownTablePopover
                      enabled={enabled && !disabledCommands?.table}
                      active={isCommandActive("table")}
                      onInsertTable={onInsertTable}
                    />
                  ) : (
                    <button
                      type="button"
                      className={`md-ui-md-toolbar__btn command-table${isCommandActive("table") ? " is-active" : ""}`}
                      aria-label="插入表格"
                      title="插入表格"
                      disabled={!enabled || Boolean(disabledCommands?.table)}
                      onMouseDown={preserveSelection}
                      onClick={() => onCommand("table")}
                    >
                      <IconTable size={14} />
                    </button>
                  )}
                </span>
              );
            }

            return buttonNode;
          })}
        </div>
      ))}

      <div
        className="md-ui-md-toolbar__group md-ui-md-toolbar__group--studios"
        role="group"
        aria-label="可视化块工作室"
      >
        {studioItems.map((studio) => {
          const disabled = !enabled || Boolean(disabledCommands?.[studio.kind]);
          const active = isCommandActive(studio.kind);
          return (
            <button
              key={studio.kind}
              type="button"
              className={`md-ui-md-toolbar__btn md-ui-md-toolbar__btn--studio command-${studio.kind}${active ? " is-active" : ""}`}
              aria-label={studio.ariaLabel}
              aria-pressed={active || undefined}
              title={studio.title}
              disabled={disabled}
              onMouseDown={preserveSelection}
              onClick={() =>
                onOpenStudio ? onOpenStudio(studio.kind) : onCommand(studio.kind)
              }
            >
              {studio.icon}
              <span>{studio.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
