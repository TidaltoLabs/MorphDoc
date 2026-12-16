import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & {
  size?: number;
};

function BaseIcon({ size = 16, children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.45}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export function IconFolderOpen(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M2 4.5a1 1 0 0 1 1-1h3.2l1.2 1.4H13a1 1 0 0 1 1 1V7H3.4L2 12.5V4.5Z" />
      <path d="M2 12.5 3.6 7h11l-1.5 5.5H2Z" />
    </BaseIcon>
  );
}

export function IconFileText(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4 2h5.2L12.5 5.3V13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1Z" />
      <path d="M9 2v3.5h3.5" />
      <path d="M5.5 8.2h5M5.5 10.8h3.5" />
    </BaseIcon>
  );
}

export function IconDownload(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M8 2.5v7.5" />
      <path d="M5.2 7.5 8 10.3l2.8-2.8" />
      <path d="M3 12.5h10" />
    </BaseIcon>
  );
}

export function IconSliders(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />
      <circle cx="5.5" cy="4.5" r="1.3" fill="var(--md-ui-bg-surface)" />
      <circle cx="10.5" cy="8" r="1.3" fill="var(--md-ui-bg-surface)" />
      <circle cx="6.5" cy="11.5" r="1.3" fill="var(--md-ui-bg-surface)" />
    </BaseIcon>
  );
}

export function IconSun(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="8" cy="8" r="2.8" />
      <path d="M8 2v1.3M8 12.7V14M2 8h1.3M12.7 8H14M3.8 3.8l.9.9M11.3 11.3l.9.9M12.2 3.8l-.9.9M4.7 11.3l-.9.9" />
    </BaseIcon>
  );
}

export function IconMoon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M12.8 9.9A5.2 5.2 0 0 1 6.1 3.2a5.2 5.2 0 1 0 6.7 6.7Z" />
    </BaseIcon>
  );
}

export function IconChevronDown(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4.5 6.2 8 9.8l3.5-3.6" />
    </BaseIcon>
  );
}

export function IconChevronRight(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M6.2 4.5 9.8 8l-3.6 3.5" />
    </BaseIcon>
  );
}

export function IconChevronLeft(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M9.8 4.5 6.2 8l3.6 3.5" />
    </BaseIcon>
  );
}

export function IconClose(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4 4l8 8M12 4l-8 8" />
    </BaseIcon>
  );
}

export function IconLayoutSplit(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="2" y="2.8" width="12" height="10.4" rx="1.6" />
      <path d="M8 2.8v10.4" />
    </BaseIcon>
  );
}

export function IconLayoutEditor(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="2" y="2.8" width="12" height="10.4" rx="1.6" />
      <path d="M4.6 6h4.5M4.6 8.2h6.8M4.6 10.4h5" />
    </BaseIcon>
  );
}

export function IconLayoutPreview(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="2" y="2.8" width="12" height="10.4" rx="1.6" />
      <rect x="5" y="4.8" width="6" height="6.4" rx="0.8" />
    </BaseIcon>
  );
}

export function IconPanelCollapse(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="2" y="2.8" width="12" height="10.4" rx="1.6" />
      <path d="M6.5 2.8v10.4M4.8 6.4 3.4 8l1.4 1.6" />
    </BaseIcon>
  );
}

export function IconPanelExpand(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="2" y="2.8" width="12" height="10.4" rx="1.6" />
      <path d="M6.5 2.8v10.4M3.6 6.4 5 8 3.6 9.6" />
    </BaseIcon>
  );
}

export function IconPlus(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M8 3.5v9M3.5 8h9" />
    </BaseIcon>
  );
}

export function IconMinus(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3.5 8h9" />
    </BaseIcon>
  );
}

export function IconCheckCircle(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="8" cy="8" r="5.8" />
      <path d="M5.5 8.1 7.2 9.8l3.4-3.6" />
    </BaseIcon>
  );
}

export function IconAlertCircle(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="8" cy="8" r="5.8" />
      <path d="M8 5.2v3.3M8 10.9h.01" />
    </BaseIcon>
  );
}

export function IconUndo(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4.5 6.2H10a3.3 3.3 0 1 1 0 6.6H7.5" />
      <path d="M6.3 4 4.2 6.2l2.1 2.1" />
    </BaseIcon>
  );
}

export function IconRedo(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M11.5 6.2H6a3.3 3.3 0 1 0 0 6.6h2.5" />
      <path d="M9.7 4l2.1 2.2-2.1 2.1" />
    </BaseIcon>
  );
}

export function IconMoreHorizontal(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="3.5" cy="8" r="1" fill="currentColor" stroke="none" />
      <circle cx="8" cy="8" r="1" fill="currentColor" stroke="none" />
      <circle cx="12.5" cy="8" r="1" fill="currentColor" stroke="none" />
    </BaseIcon>
  );
}

export function IconWindowMinimize(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3.5 8h9" />
    </BaseIcon>
  );
}

export function IconWindowMaximize(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="3.5" y="3.5" width="9" height="9" rx="0.8" />
    </BaseIcon>
  );
}

/** Windows 窗口最大化后的还原图标（双层错位方框）。 */
export function IconWindowRestore(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="3.5" y="5" width="7.5" height="7.5" rx="0.8" />
      <path d="M5.5 5V3.7A.7.7 0 0 1 6.2 3h6.1a.7.7 0 0 1 .7.7v6.1a.7.7 0 0 1-.7.7H11" />
    </BaseIcon>
  );
}

export function IconPrinter(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4.5 5.5V2.8h7v2.7" />
      <path d="M4.5 11H3.2A1.2 1.2 0 0 1 2 9.8V6.7a1.2 1.2 0 0 1 1.2-1.2h9.6A1.2 1.2 0 0 1 14 6.7v3.1A1.2 1.2 0 0 1 12.8 11h-1.3" />
      <rect x="4.5" y="9.2" width="7" height="4" rx="0.6" />
    </BaseIcon>
  );
}

export function IconEditPen(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M11.2 2.4a1.6 1.6 0 0 1 2.3 2.3L6.1 12.1l-3.3.9.9-3.3 7.5-7.3Z" />
      <path d="M9.8 3.8 12.2 6.2" />
    </BaseIcon>
  );
}

export function IconTypeFormat(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3 4h10M8 4v8.5M5.5 12.5h5" />
    </BaseIcon>
  );
}

export function IconDroplet(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M8 2.2C8 2.2 3.5 7 3.5 10a4.5 4.5 0 0 0 9 0C12.5 7 8 2.2 8 2.2Z" />
      <path d="M6.2 10.6a1.9 1.9 0 0 0 1.8 1.4" />
    </BaseIcon>
  );
}

export function IconCheck(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3.2 8.4 6.4 11.6 12.8 4.8" />
    </BaseIcon>
  );
}

/** 刷新图标。 */
export function IconRefresh(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M13.2 4.5V7.8H9.9" />
      <path d="M13 7.6A5.2 5.2 0 1 0 12.1 11.5" />
    </BaseIcon>
  );
}

/** 文本选择光标箭头图标。 */
export function IconCursorSelect(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4.2 2.4v10.2l2.6-2.5 2.1 3.7 1.6-.8-2.1-3.7h3.6L4.2 2.4Z" />
    </BaseIcon>
  );
}

/** 手型抓握平移图标。 */
export function IconHand(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M5.5 8.5V4.2a.9.9 0 0 1 1.8 0v3.3" />
      <path d="M7.3 7.5V3.1a.9.9 0 0 1 1.8 0v4.4" />
      <path d="M9.1 7.6V3.9a.9.9 0 0 1 1.8 0v4.6" />
      <path d="M10.9 8.5V5.7a.9.9 0 0 1 1.7 0v4.1a4.2 4.2 0 0 1-4.2 4.2H7.6a3.9 3.9 0 0 1-3.5-2.2L2.8 9.2a.95.95 0 0 1 1.6-1l1.1 1.5V8.5Z" />
    </BaseIcon>
  );
}

/** 同步滚动绑定图标（锁链相连）。 */
export function IconLinkSync(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M6.8 9.2 9.2 6.8" />
      <path d="M9.4 9.8 7.8 11.4a2.4 2.4 0 1 1-3.4-3.4L6 6.4" />
      <path d="M6.6 6.2 8.2 4.6a2.4 2.4 0 0 1 3.4 3.4L10 9.6" />
    </BaseIcon>
  );
}

/** 独立滚动未绑定图标（断开锁链）。 */
export function IconLinkUnlink(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M9.4 9.8 7.8 11.4a2.4 2.4 0 1 1-3.4-3.4L6 6.4" />
      <path d="M6.6 6.2 8.2 4.6a2.4 2.4 0 0 1 3.4 3.4L10 9.6" />
      <path d="M2.6 2.6 13.4 13.4" />
    </BaseIcon>
  );
}

/** 文档大纲目录图标（层级标尺）。 */
export function IconOutline(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3 4h10M5.5 7.5h7.5M5.5 11h6" />
      <circle cx="3.3" cy="7.5" r=".7" fill="currentColor" stroke="none" />
      <circle cx="3.3" cy="11" r=".7" fill="currentColor" stroke="none" />
    </BaseIcon>
  );
}

/** 固定图钉图标（大纲面板常驻开关）。 */
export function IconPin(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M5.5 3.2h5l-.8 3.6 1.8 1.9v.8H8.6v3.7L8 14l-.6-.8V9.5H4.5v-.8l1.8-1.9-.8-3.6Z" />
    </BaseIcon>
  );
}

/** 加粗线性图标。 */
export function IconBold(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path strokeWidth={1.7} d="M4.6 3.2h3.9a2.2 2.2 0 0 1 0 4.4H4.6V3.2Z" />
      <path strokeWidth={1.7} d="M4.6 7.6h4.4a2.4 2.4 0 0 1 0 4.8H4.6V7.6Z" />
    </BaseIcon>
  );
}

/** 斜体线性图标。 */
export function IconItalic(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M6.8 3.2h4.4M4.8 12.8h4.4M9 3.2 7 12.8" />
    </BaseIcon>
  );
}

/** 删除线线性图标。 */
export function IconStrikethrough(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M2.6 8h10.8" />
      <path d="M10.8 4.8c-.4-1-1.4-1.6-2.8-1.6-1.5 0-2.5.7-2.5 1.8 0 .8.5 1.3 1.4 1.6" />
      <path d="M5.2 11.1c.4 1 1.5 1.7 2.9 1.7 1.6 0 2.7-.8 2.7-1.9 0-.5-.2-.9-.5-1.2" />
    </BaseIcon>
  );
}

/** 行内代码尖括号图标。 */
export function IconInlineCode(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M5.6 4.8 2.6 8l3 3.2M10.4 4.8 13.4 8l-3 3.2" />
    </BaseIcon>
  );
}

/** 代码块图标（带框线代码块）。 */
export function IconCodeBlock(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="2" y="2.6" width="12" height="10.8" rx="1.6" />
      <path d="M5.4 6.2 3.8 8l1.6 1.8M10.6 6.2 12.2 8l-1.6 1.8M8.7 5.6 7.3 10.4" />
    </BaseIcon>
  );
}

/** 引用块线性图标。 */
export function IconQuote(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3.2 3.4v9.2M6.4 5h6.4M6.4 8h5.2M6.4 11h3.8" />
    </BaseIcon>
  );
}

/** 无序列表线性图标。 */
export function IconListBullet(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="3.3" cy="4.3" r=".85" fill="currentColor" stroke="none" />
      <circle cx="3.3" cy="8" r=".85" fill="currentColor" stroke="none" />
      <circle cx="3.3" cy="11.7" r=".85" fill="currentColor" stroke="none" />
      <path d="M6 4.3h7M6 8h7M6 11.7h7" />
    </BaseIcon>
  );
}

/** 有序列表线性图标。 */
export function IconListOrdered(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M2.6 3.5h1v2.2M2.5 5.7h1.4M2.4 7.7h1.5l-1.5 1.9h1.6M2.4 11.4h1.5v2H2.4M2.6 12.4h1.2" />
      <path d="M6.2 4.4h6.8M6.2 8h6.8M6.2 11.6h6.8" />
    </BaseIcon>
  );
}

/** 任务列表复选线性图标。 */
export function IconListTask(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="2.4" y="3.2" width="3.8" height="3.8" rx="0.8" />
      <path d="M3.4 5.1 4.2 5.9l1.2-1.4" />
      <rect x="2.4" y="9" width="3.8" height="3.8" rx="0.8" />
      <path d="M8.2 5.1h5.2M8.2 10.9h5.2" />
    </BaseIcon>
  );
}

/** 插入超链接图标。 */
export function IconLink(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M6.4 8h3.2" />
      <path d="M6.8 5.4H5a2.6 2.6 0 0 0 0 5.2h1.8" />
      <path d="M9.2 5.4H11a2.6 2.6 0 0 1 0 5.2H9.2" />
    </BaseIcon>
  );
}

/** 插入图片线性图标。 */
export function IconImage(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="2.2" y="2.8" width="11.6" height="10.4" rx="1.6" />
      <circle cx="5.5" cy="6" r="1" />
      <path d="M3 11.6 6.2 8.5l2.3 2.1 2-1.8 2.5 2.8" />
    </BaseIcon>
  );
}

/** 插入表格网格图标。 */
export function IconTable(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="2.2" y="2.8" width="11.6" height="10.4" rx="1.4" />
      <path d="M2.2 6.3h11.6M2.2 9.7h11.6M6.1 6.3v6.9M9.9 6.3v6.9" />
    </BaseIcon>
  );
}

/** 分割线线性图标。 */
export function IconHorizontalRule(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4.5 4.2h7M2.4 8h11.2M4.5 11.8h7" />
    </BaseIcon>
  );
}

/** Front Matter 封面元数据文档图标。 */
export function IconFrontMatter(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="2.6" y="2.2" width="10.8" height="11.6" rx="1.4" />
      <path d="M2.6 5.8h10.8M5 4h2.5M5 8.2h6M5 10.6h4.2" />
    </BaseIcon>
  );
}

/** KaTeX 数学公式线性图标（Σ）。 */
export function IconMathFormula(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M11.8 3.4H4.2L8.4 8l-4.2 4.6h7.6" />
      <path d="M11.8 3.4v1.1M11.8 11.5v1.1" />
    </BaseIcon>
  );
}

/** Mermaid 流程图线性图标。 */
export function IconMermaidDiagram(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="5.8" y="2.3" width="4.4" height="2.8" rx="0.7" />
      <rect x="2.2" y="10.7" width="4.2" height="2.8" rx="0.7" />
      <rect x="9.6" y="10.7" width="4.2" height="2.8" rx="0.7" />
      <path d="M8 5.1v2.6M4.3 10.7V8.4a.7.7 0 0 1 .7-.7h6a.7.7 0 0 1 .7.7v2.3" />
    </BaseIcon>
  );
}

/** ECharts 数据可视化图表图标。 */
export function IconEChartsChart(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M2.6 2.8v10.4h10.8" />
      <path d="M5.4 13.2V8.8M8.4 13.2V6.4M11.4 13.2V4.5" />
      <path d="m4.8 6.4 3.4-2.1 3.4-1.4" />
    </BaseIcon>
  );
}

/** 复制到剪贴板线性图标。 */
export function IconCopy(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.6" />
      <path d="M3.5 10.5H3a1.5 1.5 0 0 1-1.5-1.5V3A1.5 1.5 0 0 1 3 1.5h6A1.5 1.5 0 0 1 10.5 3v.5" />
    </BaseIcon>
  );
}
