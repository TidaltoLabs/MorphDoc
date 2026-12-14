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
