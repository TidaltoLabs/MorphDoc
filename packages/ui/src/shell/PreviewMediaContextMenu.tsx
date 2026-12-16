import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  IconCopy,
  IconDownload,
  IconEChartsChart,
  IconImage,
  IconMermaidDiagram
} from "../primitives/Icons";
import { useAnchoredPortal } from "../primitives/useAnchoredPortal";
import { useModalLayer } from "../primitives/useModalLayer";

/** 预览区支持右键上下文菜单的视觉媒体类型。 */
export type PreviewMediaKind = "mermaid" | "echarts" | "image";

/** 预览区右键命中的媒体目标上下文。 */
export interface PreviewMediaTarget {
  /** 媒体块类型 */
  kind: PreviewMediaKind;
  /** 可选：图表或图片展示标题 */
  title?: string | undefined;
  /** 可选：渲染产物元素或块标识 */
  blockId?: string | undefined;
  /** 可选：文档中同类型围栏索引（0-based） */
  fenceIndex?: number | undefined;
  /** 可选：普通图片资源路径 */
  src?: string | undefined;
  /** 可选：普通图片替代文本 */
  alt?: string | undefined;
}

export interface PreviewMediaContextMenuProps {
  /** 是否打开上下文菜单 */
  open: boolean;
  /** 触发菜单的视口 X 坐标 */
  x: number;
  /** 触发菜单的视口 Y 坐标 */
  y: number;
  /** 命中的媒体目标信息（为 `null` 时不渲染） */
  target: PreviewMediaTarget | null;
  /** 当前正在执行中的异步动作（用于禁用按钮并提示执行中状态） */
  busyAction?: "copy-png" | "copy-svg" | "save-as" | null | undefined;
  /** 复制高清 PNG 位图到剪贴板 */
  onCopyPng: (target: PreviewMediaTarget) => void;
  /** 复制矢量 SVG 源码（仅 Mermaid / ECharts 图表展示） */
  onCopySvg?: ((target: PreviewMediaTarget) => void) | undefined;
  /** 打开另存为高清图片对话框或保存原图 */
  onSaveAs: (target: PreviewMediaTarget) => void;
  /** 直达对应的图表可视化工作室（仅 Mermaid / ECharts 图表展示） */
  onEditInStudio?: ((target: PreviewMediaTarget) => void) | undefined;
  /** 关闭菜单回调 */
  onClose: () => void;
}

const VIEWPORT_EDGE_MARGIN_PX = 12;
const DEFAULT_MENU_WIDTH_PX = 228;
const DEFAULT_MENU_HEIGHT_PX = 196;

/**
 * 根据触发点坐标与当前视口尺寸夹紧上下文菜单位置，保证上下左右均保留至少 `12px` 安全边距，不发生裁切溢出。
 */
export function clampContextMenuPosition(
  x: number,
  y: number,
  viewportWidth: number,
  viewportHeight: number,
  menuWidth = DEFAULT_MENU_WIDTH_PX,
  menuHeight = DEFAULT_MENU_HEIGHT_PX
): { left: number; top: number } {
  const safeWidth = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 1280;
  const safeHeight = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight : 800;
  const maxLeft = Math.max(
    VIEWPORT_EDGE_MARGIN_PX,
    safeWidth - menuWidth - VIEWPORT_EDGE_MARGIN_PX
  );
  const maxTop = Math.max(
    VIEWPORT_EDGE_MARGIN_PX,
    safeHeight - menuHeight - VIEWPORT_EDGE_MARGIN_PX
  );
  const left = Math.max(
    VIEWPORT_EDGE_MARGIN_PX,
    Math.min(maxLeft, Number.isFinite(x) ? Math.round(x) : VIEWPORT_EDGE_MARGIN_PX)
  );
  const top = Math.max(
    VIEWPORT_EDGE_MARGIN_PX,
    Math.min(maxTop, Number.isFinite(y) ? Math.round(y) : VIEWPORT_EDGE_MARGIN_PX)
  );
  return { left, top };
}

function resolveMediaHeaderMeta(target: PreviewMediaTarget) {
  if (target.kind === "mermaid") {
    return {
      badge: "Mermaid 图表",
      icon: <IconMermaidDiagram size={14} />,
      subtitle: target.title || "矢量流程图"
    };
  }
  if (target.kind === "echarts") {
    return {
      badge: "ECharts 图表",
      icon: <IconEChartsChart size={14} />,
      subtitle: target.title || "数据可视化图表"
    };
  }
  return {
    badge: "文档图片",
    icon: <IconImage size={14} />,
    subtitle: target.title || target.alt || "内嵌图片资源"
  };
}

/**
 * 预览区图类右键上下文菜单（支持 Mermaid、ECharts 与普通 Markdown 图片）：
 * - 统一采用徽墨黛青浮层毛玻璃样式，由宿主外壳承接渲染，绝不注入 `#write` 文档 DOM；
 * - 支持复制图片（PNG）、复制矢量 SVG（图表）、另存为高清图片与直达可视化工作室；
 * - 支持 `Escape` 键、点击菜单外区域及页面滚动自动关闭，并依据视口安全边距夹紧位置。
 */
export function PreviewMediaContextMenu({
  open,
  x,
  y,
  target,
  busyAction = null,
  onCopyPng,
  onCopySvg,
  onSaveAs,
  onEditInStudio,
  onClose
}: PreviewMediaContextMenuProps) {
  const anchorRef = useRef<HTMLSpanElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const ignoreRefs = useRef([menuRef]);
  const [measuredPos, setMeasuredPos] = useState<{ left: number; top: number } | null>(
    null
  );

  const effectiveOpen = Boolean(open && target);
  const isDiagram = target?.kind === "mermaid" || target?.kind === "echarts";
  const estimatedHeight = isDiagram ? 204 : 132;

  const recalcPosition = useCallback(() => {
    const viewportW = typeof window !== "undefined" ? window.innerWidth : 1280;
    const viewportH = typeof window !== "undefined" ? window.innerHeight : 800;
    const rect = menuRef.current?.getBoundingClientRect();
    const width = rect && rect.width > 0 ? rect.width : DEFAULT_MENU_WIDTH_PX;
    const height = rect && rect.height > 0 ? rect.height : estimatedHeight;
    setMeasuredPos(
      clampContextMenuPosition(x, y, viewportW, viewportH, width, height)
    );
  }, [estimatedHeight, x, y]);

  const { portalHost } = useAnchoredPortal({
    open: effectiveOpen,
    hostAnchorRef: anchorRef,
    onClose,
    closeOnOutsidePointer: true,
    closeOnScroll: true,
    closeOnWindowBlurOrResize: true,
    ignoreOutsideRefs: ignoreRefs.current,
    onReposition: recalcPosition
  });

  useModalLayer({
    open: effectiveOpen,
    onEscape: onClose
  });

  useLayoutEffect(() => {
    if (!effectiveOpen) {
      setMeasuredPos(null);
      return;
    }
    recalcPosition();
  }, [effectiveOpen, recalcPosition, target?.kind, target?.title]);

  const viewportW = typeof window !== "undefined" ? window.innerWidth : 1280;
  const viewportH = typeof window !== "undefined" ? window.innerHeight : 800;
  const fallbackPos = clampContextMenuPosition(
    x,
    y,
    viewportW,
    viewportH,
    DEFAULT_MENU_WIDTH_PX,
    estimatedHeight
  );
  const pos = measuredPos ?? fallbackPos;
  const meta = target ? resolveMediaHeaderMeta(target) : null;
  const disabled = Boolean(busyAction);

  const menuNode =
    effectiveOpen && target && meta ? (
      <div
        ref={menuRef}
        className="md-ui-context-menu"
        role="menu"
        aria-label={`${meta.badge}操作菜单`}
        data-media-kind={target.kind}
        style={{ left: `${pos.left}px`, top: `${pos.top}px` }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
            return;
          }
          const items = Array.from(
            event.currentTarget.querySelectorAll<HTMLButtonElement>(
              'button[role="menuitem"]:not(:disabled)'
            )
          );
          if (items.length === 0) {
            return;
          }
          event.preventDefault();
          const currentIndex = items.indexOf(
            document.activeElement as HTMLButtonElement
          );
          const nextIndex =
            event.key === "ArrowDown"
              ? (currentIndex + 1 + items.length) % items.length
              : (currentIndex - 1 + items.length) % items.length;
          items[nextIndex]?.focus();
        }}
      >
        <div className="md-ui-context-menu__header">
          <span className="md-ui-context-menu__header-icon" aria-hidden="true">
            {meta.icon}
          </span>
          <div className="md-ui-context-menu__header-text">
            <strong>{meta.badge}</strong>
            <span>{meta.subtitle}</span>
          </div>
        </div>

        <div className="md-ui-context-menu__items">
          <button
            type="button"
            className="md-ui-context-menu__item"
            role="menuitem"
            disabled={disabled}
            onClick={() => {
              onCopyPng(target);
              onClose();
            }}
          >
            <IconCopy size={14} />
            <span>{busyAction === "copy-png" ? "正在复制 PNG…" : "复制图片（PNG）"}</span>
          </button>

          {isDiagram && onCopySvg ? (
            <button
              type="button"
              className="md-ui-context-menu__item"
              role="menuitem"
              disabled={disabled}
              onClick={() => {
                onCopySvg(target);
                onClose();
              }}
            >
              <IconCopy size={14} />
              <span>{busyAction === "copy-svg" ? "正在复制 SVG…" : "复制矢量 SVG"}</span>
            </button>
          ) : null}

          <button
            type="button"
            className="md-ui-context-menu__item"
            role="menuitem"
            disabled={disabled}
            onClick={() => {
              onSaveAs(target);
              onClose();
            }}
          >
            <IconDownload size={14} />
            <span>{isDiagram ? "另存为高清图片…" : "另存为图片"}</span>
          </button>

          {isDiagram && onEditInStudio ? (
            <>
              <div className="md-ui-context-menu__separator" role="separator" />
              <button
                type="button"
                className="md-ui-context-menu__item md-ui-context-menu__item--accent"
                role="menuitem"
                disabled={disabled}
                onClick={() => {
                  onEditInStudio(target);
                  onClose();
                }}
              >
                {meta.icon}
                <span>在工作室中编辑此图表</span>
              </button>
            </>
          ) : null}
        </div>
      </div>
    ) : null;

  if (!effectiveOpen) {
    return null;
  }

  return (
    <>
      <span ref={anchorRef} hidden aria-hidden="true" />
      {menuNode ? (portalHost ? createPortal(menuNode, portalHost) : menuNode) : null}
    </>
  );
}
