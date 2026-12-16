import { useEffect, useId, useRef, useState, type FocusEvent, type ReactNode } from "react";
import type { UiEffectsMode } from "../host";
import { IconButton } from "./Button";
import { IconClose, IconPin } from "./Icons";
import { useModalLayer } from "./useModalLayer";

/** 悬浮水滴面板锚定方向与径向墨迹扩散原点。 */
export type FloatingDropletPanelAlign = "left" | "right";

/** 传给悬浮水滴面板内容渲染函数的上下文。 */
export interface FloatingDropletPanelRenderContext {
  /** 在未固定状态下触发平滑收缩回水滴（例如点击列表条目跳转后调用） */
  requestCollapse: () => void;
  /** 当前是否处于固定常驻态 */
  pinned: boolean;
}

export interface FloatingDropletPanelProps {
  /** 是否启用当前悬浮面板（`false` 时彻底卸载并重置内部展开与定时器状态） */
  open: boolean;
  /** 靠左或靠右锚定：决定卫星墨珠位置、径向扩散中心与墨珠扩散方向（默认 `"left"`） */
  align?: FloatingDropletPanelAlign | undefined;
  /** 收拢态水滴胶囊中的线性图标 */
  dropletIcon: ReactNode;
  /** 收拢态水滴胶囊中的简短标签（2–4 字，如“大纲”“围栏”） */
  dropletLabel: string;
  /** 可选：水滴胶囊与卡片标题旁的数量角标 */
  badgeCount?: number | undefined;
  /** 收拢态水滴按钮无障碍标签 */
  dropletAriaLabel: string;
  /** 可选：收拢态水滴悬停提示 */
  dropletTitle?: string | undefined;
  /** 展开卡片区域无障碍标签 */
  panelAriaLabel: string;
  /** 展开卡片头部主标题 */
  panelTitle: string;
  /** 可选：展开卡片头部图标（默认复用 `dropletIcon`） */
  panelIcon?: ReactNode | undefined;
  /** 是否固定常驻（`false` 时未悬停收敛为水滴，悬停从边缘墨球扩散展开） */
  pinned?: boolean | undefined;
  /** 切换固定状态回调；未传入时不渲染图钉按钮 */
  onPinnedChange?: ((pinned: boolean) => void) | undefined;
  /** 图钉按钮文案覆盖 */
  pinLabels?:
    | {
        pin: string;
        unpin: string;
      }
    | undefined;
  /** 关闭回调；传入时在头部渲染关闭按钮（可搭配 `closeOnEscape`） */
  onClose?: (() => void) | undefined;
  /** 关闭按钮无障碍标签 */
  closeLabel?: string | undefined;
  /** 是否支持按 `Escape` 键触发 `onClose`（默认仅在传入 `onClose` 且为 `true` 时启用） */
  closeOnEscape?: boolean | undefined;
  /** 可选：展开卡片头部的额外操作区（位于图钉与关闭按钮左侧） */
  headerExtra?: ReactNode | undefined;
  /** 动效等级（默认随宿主 `liquid` / `reduced` 联动） */
  effects?: UiEffectsMode | undefined;
  /** 仅用于测试或故事初始展开预览（默认 `false`，未固定时默认收起为水滴） */
  defaultExpanded?: boolean | undefined;
  /** 外层锚点附加类名（如定位类名 `.md-ui-outline-anchor`） */
  anchorClassName?: string | undefined;
  /** 水滴胶囊按钮附加类名 */
  dropletClassName?: string | undefined;
  /** 展开卡片附加类名 */
  panelClassName?: string | undefined;
  /** 卡片主体内容：支持直接传入节点或接收 `{ requestCollapse, pinned }` 渲染函数 */
  children:
    | ReactNode
    | ((context: FloatingDropletPanelRenderContext) => ReactNode);
}

const HOVER_COLLAPSE_DELAY_MS = 220;
const DROPLET_COLLAPSE_ANIM_MS = 240;

/**
 * 通用三态湿墨悬浮水滴面板原语：
 * - 未固定（`pinned=false`）且未悬停时，以「湿墨水滴胶囊」轻栖于容器角落；
 * - 鼠标悬停或点击水滴后，按 `align` 方向从左上或右上小墨球径向扩散润开为玻璃卡片；
 * - 取消固定时若指针仍在面板有效区域内，保持展开绝不瞬收；移出防误触延迟或子项调用 `requestCollapse()` 后播单次平滑收缩回水滴；
 * - 支持 `effects="reduced"` 省电降级（关闭滤镜与动画，直切静态表面）。
 */
export function FloatingDropletPanel({
  open,
  align = "left",
  dropletIcon,
  dropletLabel,
  badgeCount,
  dropletAriaLabel,
  dropletTitle,
  panelAriaLabel,
  panelTitle,
  panelIcon,
  pinned = false,
  onPinnedChange,
  pinLabels = { pin: "固定面板", unpin: "取消固定面板" },
  onClose,
  closeLabel = "关闭面板",
  closeOnEscape = Boolean(onClose),
  headerExtra,
  effects = "liquid",
  defaultExpanded = false,
  anchorClassName,
  dropletClassName,
  panelClassName,
  children
}: FloatingDropletPanelProps) {
  const [hoverExpanded, setHoverExpanded] = useState(defaultExpanded);
  const [collapsing, setCollapsing] = useState(false);
  const [dropletInitialEnter, setDropletInitialEnter] = useState(
    !defaultExpanded && !pinned
  );
  const anchorRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const pointerInsideRef = useRef(false);
  const collapsingRef = useRef(false);
  const prevPinnedRef = useRef(pinned);
  const leaveTimerRef = useRef<number | null>(null);
  const collapseTimerRef = useRef<number | null>(null);
  const focusRafRef = useRef<number | null>(null);

  const uid = useId().replace(/:/g, "");
  const fillGradId = `md-droplet-fill-${uid}`;
  const sheenGradId = `md-droplet-sheen-${uid}`;
  const bleedFilterId = `md-droplet-bleed-${uid}`;

  const clearLeaveTimer = () => {
    if (leaveTimerRef.current !== null) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
  };

  const clearCollapseTimer = () => {
    if (collapseTimerRef.current !== null) {
      window.clearTimeout(collapseTimerRef.current);
      collapseTimerRef.current = null;
    }
  };

  const triggerSmoothCollapse = () => {
    clearLeaveTimer();
    if (collapsingRef.current) {
      return;
    }
    if (effects === "reduced") {
      clearCollapseTimer();
      collapsingRef.current = false;
      setHoverExpanded(false);
      setCollapsing(false);
      return;
    }
    clearCollapseTimer();
    collapsingRef.current = true;
    setCollapsing(true);
    collapseTimerRef.current = window.setTimeout(() => {
      collapsingRef.current = false;
      setHoverExpanded(false);
      setCollapsing(false);
      collapseTimerRef.current = null;
    }, DROPLET_COLLAPSE_ANIM_MS);
  };

  useEffect(() => {
    if (!open) {
      clearLeaveTimer();
      clearCollapseTimer();
      pointerInsideRef.current = false;
      collapsingRef.current = false;
      prevPinnedRef.current = pinned;
      setCollapsing(false);
      setHoverExpanded(defaultExpanded);
      setDropletInitialEnter(!defaultExpanded && !pinned);
    }
  }, [open, defaultExpanded, pinned]);

  useEffect(() => {
    const wasPinned = prevPinnedRef.current;
    prevPinnedRef.current = pinned;
    if (!open) {
      return;
    }
    if (pinned) {
      clearLeaveTimer();
      clearCollapseTimer();
      collapsingRef.current = false;
      setDropletInitialEnter(false);
      setCollapsing(false);
      setHoverExpanded(true);
    } else if (wasPinned && !pinned) {
      // 取消固定时若指针仍在展开卡片有效区域内，保持展开绝不瞬收
      const isHoveredViaCss = (() => {
        try {
          return Boolean(anchorRef.current?.matches(":hover"));
        } catch {
          return false;
        }
      })();
      if (pointerInsideRef.current || isHoveredViaCss) {
        pointerInsideRef.current = true;
        clearLeaveTimer();
        clearCollapseTimer();
        collapsingRef.current = false;
        setCollapsing(false);
        setHoverExpanded(true);
      } else {
        triggerSmoothCollapse();
      }
    }
  }, [pinned, open, effects]);

  useEffect(() => {
    return () => {
      clearLeaveTimer();
      clearCollapseTimer();
      if (focusRafRef.current !== null && typeof window !== "undefined") {
        window.cancelAnimationFrame(focusRafRef.current);
      }
    };
  }, []);

  useModalLayer({
    open: Boolean(open && onClose && closeOnEscape),
    onEscape: onClose
  });

  if (!open) {
    return null;
  }

  const expanded = pinned || hoverExpanded;
  const panelMounted = expanded || collapsing;
  const dropletMounted = !expanded || collapsing;
  const isLiquid = effects === "liquid";

  const handlePointerEnter = () => {
    pointerInsideRef.current = true;
    clearLeaveTimer();
    clearCollapseTimer();
    collapsingRef.current = false;
    setDropletInitialEnter(false);
    setCollapsing(false);
    if (!pinned) {
      setHoverExpanded(true);
    }
  };

  const handlePointerLeave = () => {
    pointerInsideRef.current = false;
    clearLeaveTimer();
    if (pinned || !hoverExpanded || collapsingRef.current) {
      return;
    }
    leaveTimerRef.current = window.setTimeout(() => {
      leaveTimerRef.current = null;
      if (!pointerInsideRef.current && !collapsingRef.current) {
        triggerSmoothCollapse();
      }
    }, HOVER_COLLAPSE_DELAY_MS);
  };

  const handleAnchorBlur = (event: FocusEvent<HTMLDivElement>) => {
    const related = event.relatedTarget as Node | null;
    if (related && anchorRef.current?.contains(related)) {
      return;
    }
    if (!pinned && hoverExpanded && !pointerInsideRef.current && !collapsingRef.current) {
      triggerSmoothCollapse();
    }
  };

  const capsuleX = align === "right" ? 12 : 6;
  const satelliteCx = align === "right" ? 7 : 109;

  return (
    <div
      ref={anchorRef}
      className={[
        "md-ui-droplet-anchor",
        `md-ui-droplet-anchor--${align}`,
        anchorClassName,
        panelMounted && !collapsing ? "is-expanded" : "is-droplet",
        pinned ? "is-pinned" : ""
      ]
        .filter(Boolean)
        .join(" ")}
      onMouseEnter={handlePointerEnter}
      onMouseLeave={handlePointerLeave}
      onBlur={handleAnchorBlur}
    >
      {dropletMounted ? (
        <button
          type="button"
          className={[
            "md-ui-droplet-trigger",
            dropletClassName,
            collapsing
              ? "is-underlay"
              : dropletInitialEnter
                ? "is-initial-enter"
                : ""
          ]
            .filter(Boolean)
            .join(" ")}
          aria-label={dropletAriaLabel}
          aria-expanded={false}
          aria-hidden={collapsing || undefined}
          tabIndex={collapsing ? -1 : 0}
          title={dropletTitle}
          onClick={() => {
            clearLeaveTimer();
            clearCollapseTimer();
            collapsingRef.current = false;
            setDropletInitialEnter(false);
            setCollapsing(false);
            setHoverExpanded(true);
            if (typeof window !== "undefined") {
              if (focusRafRef.current !== null) {
                window.cancelAnimationFrame(focusRafRef.current);
              }
              focusRafRef.current = window.requestAnimationFrame(() => {
                focusRafRef.current = null;
                cardRef.current?.focus();
              });
            }
          }}
        >
          <svg
            className="md-ui-droplet-trigger__svg"
            viewBox="0 0 116 44"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={fillGradId} x1="0%" y1="15%" x2="100%" y2="85%">
                <stop offset="0%" stopColor="var(--md-ui-liquid-rail-stop-1)" />
                <stop offset="50%" stopColor="var(--md-ui-liquid-rail-stop-2)" />
                <stop offset="100%" stopColor="var(--md-ui-liquid-rail-stop-3)" />
              </linearGradient>
              <linearGradient id={sheenGradId} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="var(--md-ui-liquid-rail-sheen)" />
                <stop offset="55%" stopColor="transparent" />
                <stop offset="100%" stopColor="var(--md-ui-liquid-rail-sheen)" />
              </linearGradient>
              {isLiquid ? (
                <filter
                  id={bleedFilterId}
                  x="-14%"
                  y="-24%"
                  width="128%"
                  height="148%"
                  colorInterpolationFilters="sRGB"
                >
                  <feTurbulence
                    type="fractalNoise"
                    baseFrequency="0.045 0.045"
                    numOctaves={2}
                    seed={11}
                    result="grain"
                  />
                  <feDisplacementMap
                    in="SourceGraphic"
                    in2="grain"
                    scale={3.4}
                    xChannelSelector="R"
                    yChannelSelector="G"
                    result="rough"
                  />
                  <feGaussianBlur in="rough" stdDeviation={1.8} />
                </filter>
              ) : null}
            </defs>
            {isLiquid ? (
              <rect
                x={capsuleX}
                y="6"
                width="98"
                height="32"
                rx="16"
                fill="var(--md-ui-liquid-rail-bleed)"
                stroke="var(--md-ui-liquid-rail-bleed)"
                strokeWidth="2.4"
                filter={`url(#${bleedFilterId})`}
              />
            ) : null}
            <rect
              x={capsuleX}
              y="6"
              width="98"
              height="32"
              rx="16"
              fill={`url(#${fillGradId})`}
              stroke={`url(#${sheenGradId})`}
              strokeWidth="1.6"
            />
            <rect
              x={capsuleX}
              y="6"
              width="98"
              height="32"
              rx="16"
              fill="none"
              stroke="var(--md-ui-liquid-rail-stroke)"
              strokeWidth="1.05"
            />
            {isLiquid ? (
              <circle
                cx={satelliteCx}
                cy="33"
                r="2.4"
                fill="var(--md-ui-liquid-rail-bead-fill)"
                stroke="var(--md-ui-liquid-rail-bead-stroke)"
                strokeWidth="0.9"
              />
            ) : null}
          </svg>
          <span className="md-ui-droplet-trigger__content">
            {dropletIcon}
            <span className="md-ui-droplet-trigger__label">{dropletLabel}</span>
            {badgeCount !== undefined ? (
              <span className="md-ui-droplet-trigger__count md-ui-tabular">
                {badgeCount}
              </span>
            ) : null}
          </span>
        </button>
      ) : null}

      {panelMounted ? (
        <aside
          ref={cardRef}
          tabIndex={-1}
          className={[
            "md-ui-droplet-card",
            `md-ui-droplet-card--${align}`,
            panelClassName,
            pinned ? "is-pinned" : "",
            collapsing ? "is-collapsing" : ""
          ]
            .filter(Boolean)
            .join(" ")}
          role="region"
          aria-label={panelAriaLabel}
        >
          {isLiquid && !collapsing ? (
            <div
              className={`md-ui-droplet-ink-beads md-ui-droplet-ink-beads--${align}`}
              aria-hidden="true"
            >
              <span className="md-ui-droplet-ink-bead md-ui-droplet-ink-bead--1" />
              <span className="md-ui-droplet-ink-bead md-ui-droplet-ink-bead--2" />
              <span className="md-ui-droplet-ink-bead md-ui-droplet-ink-bead--3" />
            </div>
          ) : null}

          <header className="md-ui-droplet-card__header">
            <div className="md-ui-droplet-card__title">
              {panelIcon ?? dropletIcon}
              <strong>{panelTitle}</strong>
              {badgeCount !== undefined ? (
                <span className="md-ui-droplet-card__count md-ui-tabular">
                  {badgeCount}
                </span>
              ) : null}
            </div>
            <div className="md-ui-droplet-card__actions">
              {headerExtra}
              {onPinnedChange ? (
                <IconButton
                  label={pinned ? pinLabels.unpin : pinLabels.pin}
                  icon={<IconPin size={14} />}
                  active={pinned}
                  aria-pressed={pinned}
                  onClick={(event) => {
                    if (pinned && event.detail > 0) {
                      pointerInsideRef.current = true;
                    }
                    onPinnedChange(!pinned);
                  }}
                />
              ) : null}
              {onClose ? (
                <IconButton
                  label={closeLabel}
                  icon={<IconClose size={14} />}
                  onClick={onClose}
                />
              ) : null}
            </div>
          </header>

          <div className="md-ui-droplet-card__body">
            {typeof children === "function"
              ? children({
                  requestCollapse: triggerSmoothCollapse,
                  pinned
                })
              : children}
          </div>
        </aside>
      ) : null}
    </div>
  );
}
