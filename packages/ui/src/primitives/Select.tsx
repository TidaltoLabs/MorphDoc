import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent
} from "react";
import { createPortal } from "react-dom";
import { IconCheck, IconChevronDown } from "./Icons";
import { useModalLayer } from "./useModalLayer";

export interface SelectOption {
  /** 选项唯一值 */
  value: string;
  /** 展示文本 */
  label: string;
  /** 可选右侧或副标题说明 */
  description?: string | undefined;
  /** 可选轻徽标（如“本地”、“默认”） */
  badge?: string | undefined;
  /** 是否禁用 */
  disabled?: boolean | undefined;
}

export interface SelectOptionGroup {
  /** 分组标题 */
  label: string;
  /** 分组内选项清单 */
  options: ReadonlyArray<SelectOption>;
}

export interface SelectProps {
  /** 当前选中值 */
  value: string;
  /** 扁平选项清单 */
  options?: ReadonlyArray<SelectOption> | undefined;
  /** 分组选项清单（优先于 options） */
  groups?: ReadonlyArray<SelectOptionGroup> | undefined;
  /** 值变更回调 */
  onChange: (value: string) => void;
  /** 无障碍名称 */
  ariaLabel: string;
  /** 未匹配选中项时的占位文案 */
  placeholder?: string | undefined;
  /** 紧凑程度 */
  density?: "sm" | "md" | undefined;
  /** 外观变体：default 带边框卡片感，ghost 透明融入胶囊 */
  variant?: "default" | "ghost" | undefined;
  /** 是否撑满容器宽度 */
  fullWidth?: boolean | undefined;
  /** 弹出方向：auto 自动避让视口底边，top 固定向上，bottom 固定向下 */
  placement?: "auto" | "bottom" | "top" | undefined;
  /** 弹出列表最小宽度（像素） */
  popoverMinWidth?: number | undefined;
  /** 弹出列表最大高度（像素，默认 360，长列表自动受视口剩余空间夹紧） */
  popoverMaxHeight?: number | undefined;
  /** 是否禁用 */
  disabled?: boolean | undefined;
  /** 选择后是否保持调用方（如编辑器）原有焦点，不将焦点抢回触发按钮 */
  preserveFocus?: boolean | undefined;
  /** 可选附加类名 */
  className?: string | undefined;
}

/**
 * 东方墨韵自研高透水滴下拉选择控件（完全替代浏览器原生 <select>）：
 * - 消除原生双箭头、换行与跨系统丑陋系统弹框；
 * - 支持分组清单、徽标、自动上下避让与完整键盘导航。
 */
export function Select({
  value,
  options = [],
  groups,
  onChange,
  ariaLabel,
  placeholder = "请选择",
  density = "sm",
  variant = "default",
  fullWidth = false,
  placement = "auto",
  popoverMinWidth,
  popoverMaxHeight = 360,
  disabled = false,
  preserveFocus = false,
  className = ""
}: SelectProps) {
  const listboxId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [portalHost, setPortalHost] = useState<HTMLElement | null>(null);
  const [portalStyle, setPortalStyle] = useState<CSSProperties | undefined>(
    undefined
  );
  const [resolvedPlacement, setResolvedPlacement] = useState<"bottom" | "top">(
    placement === "top" ? "top" : "bottom"
  );
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  const normalizedGroups: ReadonlyArray<SelectOptionGroup> = useMemo(() => {
    if (groups && groups.length > 0) {
      return groups;
    }
    return [{ label: "", options }];
  }, [groups, options]);

  const flatOptions = useMemo(
    () => normalizedGroups.flatMap((group) => group.options),
    [normalizedGroups]
  );

  const selectedOption = useMemo(
    () => flatOptions.find((item) => item.value === value),
    [flatOptions, value]
  );

  const optionIndexByValue = useMemo(() => {
    const map = new Map<string, number>();
    flatOptions.forEach((opt, idx) => {
      if (!map.has(opt.value)) {
        map.set(opt.value, idx);
      }
    });
    return map;
  }, [flatOptions]);

  const firstEnabledIndex = useMemo(
    () => flatOptions.findIndex((item) => !item.disabled),
    [flatOptions]
  );

  const computePlacement = useCallback((): "bottom" | "top" => {
    if (placement === "top" || placement === "bottom") {
      return placement;
    }
    const triggerEl = triggerRef.current;
    if (!triggerEl || typeof window === "undefined") {
      return "bottom";
    }
    const rect = triggerEl.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    return spaceBelow < 220 && spaceAbove > spaceBelow ? "top" : "bottom";
  }, [placement]);

  const updatePortalPosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl || typeof window === "undefined") {
      return;
    }
    const rect = triggerEl.getBoundingClientRect();
    const gap = 5;
    const margin = 8;
    const viewportLimit = Math.max(120, window.innerWidth - margin * 2);
    const minWidth = Math.max(rect.width, popoverMinWidth ?? 0);
    const panelWidth = Math.min(
      viewportLimit,
      Math.max(minWidth, panelRef.current?.offsetWidth ?? 0)
    );
    const measuredHeight = panelRef.current?.scrollHeight ?? 220;
    const spaceBelow = Math.max(0, window.innerHeight - rect.bottom - gap - margin);
    const spaceAbove = Math.max(0, rect.top - gap - margin);
    const nextPlacement =
      placement === "top"
        ? "top"
        : placement === "bottom"
          ? "bottom"
          : spaceBelow < Math.min(220, measuredHeight) && spaceAbove > spaceBelow
            ? "top"
            : "bottom";
    setResolvedPlacement(nextPlacement);

    const maxLeft = Math.max(margin, window.innerWidth - panelWidth - margin);
    const left = Math.max(margin, Math.min(rect.left, maxLeft));
    const maxHeight = Math.max(
      120,
      Math.min(popoverMaxHeight, nextPlacement === "top" ? spaceAbove : spaceBelow)
    );

    setPortalStyle({
      position: "fixed",
      left: `${Math.round(left)}px`,
      ...(nextPlacement === "top"
        ? { bottom: `${Math.round(window.innerHeight - rect.top + gap)}px` }
        : { top: `${Math.round(rect.bottom + gap)}px` }),
      minWidth: `${Math.round(minWidth)}px`,
      maxWidth: `${Math.round(viewportLimit)}px`,
      maxHeight: `${Math.round(maxHeight)}px`,
      zIndex: 100
    });
  }, [placement, popoverMaxHeight, popoverMinWidth]);

  const openMenu = () => {
    if (disabled || flatOptions.length === 0) {
      return;
    }
    const host = rootRef.current?.closest<HTMLElement>(".md-ui-root") ?? null;
    setPortalHost(host);
    setResolvedPlacement(computePlacement());
    const selectedIdx = flatOptions.findIndex(
      (item) => item.value === value && !item.disabled
    );
    setHighlightedIndex(selectedIdx >= 0 ? selectedIdx : firstEnabledIndex);
    setOpen(true);
  };

  const closeMenu = useCallback(
    (restoreFocus = false) => {
      setOpen(false);
      setHighlightedIndex(-1);
      setPortalStyle(undefined);
      if (restoreFocus && !preserveFocus) {
        triggerRef.current?.focus();
      }
    },
    [preserveFocus]
  );

  useModalLayer({
    open,
    onEscape: () => closeMenu(true)
  });

  const commitOption = (option: SelectOption) => {
    if (option.disabled) {
      return;
    }
    onChange(option.value);
    closeMenu(!preserveFocus);
  };

  useLayoutEffect(() => {
    if (!open || !portalHost) {
      return;
    }
    updatePortalPosition();
    window.addEventListener("resize", updatePortalPosition);
    window.addEventListener("scroll", updatePortalPosition, { capture: true });
    return () => {
      window.removeEventListener("resize", updatePortalPosition);
      window.removeEventListener("scroll", updatePortalPosition, {
        capture: true
      });
    };
  }, [open, portalHost, updatePortalPosition]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !rootRef.current?.contains(event.target) &&
        !panelRef.current?.contains(event.target)
      ) {
        setOpen(false);
        setHighlightedIndex(-1);
        setPortalStyle(undefined);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [open]);

  const moveHighlight = (delta: number) => {
    if (flatOptions.length === 0) {
      return;
    }
    let next = highlightedIndex;
    for (let step = 0; step < flatOptions.length; step += 1) {
      next = (next + delta + flatOptions.length) % flatOptions.length;
      const candidate = flatOptions[next];
      if (candidate && !candidate.disabled) {
        setHighlightedIndex(next);
        return;
      }
    }
  };

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) {
      return;
    }
    if (!open) {
      if (
        event.key === "ArrowDown" ||
        event.key === "ArrowUp" ||
        event.key === "Enter" ||
        event.key === " "
      ) {
        event.preventDefault();
        openMenu();
      }
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveHighlight(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveHighlight(-1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const activeOption =
        highlightedIndex >= 0 ? flatOptions[highlightedIndex] : undefined;
      if (activeOption && !activeOption.disabled) {
        commitOption(activeOption);
      } else {
        closeMenu(true);
      }
    } else if (event.key === "Tab") {
      setOpen(false);
      setHighlightedIndex(-1);
    }
  };

  const handlePreserveMouseDown = (event: MouseEvent<HTMLButtonElement>) => {
    if (preserveFocus) {
      event.preventDefault();
    }
  };

  const popoverNode = open ? (
    <div
      ref={panelRef}
      id={listboxId}
      role="listbox"
      aria-label={ariaLabel}
      className={[
        "md-ui-select__popover",
        `md-ui-select__popover--${resolvedPlacement}`,
        portalHost ? "is-portaled" : ""
      ]
        .filter(Boolean)
        .join(" ")}
      style={
        portalHost
          ? portalStyle
          : popoverMinWidth !== undefined
            ? { minWidth: `${popoverMinWidth}px` }
            : undefined
      }
    >
      {normalizedGroups.map((group, groupIndex) => (
        <div
          key={`${group.label || "default"}-${groupIndex}`}
          className="md-ui-select__group"
        >
          {group.label ? (
            <div className="md-ui-select__group-label">{group.label}</div>
          ) : null}
          {group.options.map((option) => {
            const isSelected = option.value === value;
            const flatIdx = optionIndexByValue.get(option.value) ?? -1;
            const isHighlighted = flatIdx >= 0 && flatIdx === highlightedIndex;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-option-value={option.value}
                disabled={option.disabled}
                className={[
                  "md-ui-select__option",
                  isSelected ? "is-selected" : "",
                  isHighlighted ? "is-highlighted" : ""
                ]
                  .filter(Boolean)
                  .join(" ")}
                onMouseDown={handlePreserveMouseDown}
                onMouseEnter={() => {
                  if (!option.disabled && flatIdx >= 0) {
                    setHighlightedIndex(flatIdx);
                  }
                }}
                onClick={() => commitOption(option)}
              >
                <span className="md-ui-select__option-main">
                  <span className="md-ui-select__option-label">
                    {option.label}
                  </span>
                  {option.description ? (
                    <span className="md-ui-select__option-desc">
                      {option.description}
                    </span>
                  ) : null}
                </span>
                <span className="md-ui-select__option-tail">
                  {option.badge ? (
                    <span className="md-ui-select__badge">
                      {option.badge}
                    </span>
                  ) : null}
                  {isSelected ? (
                    <span className="md-ui-select__check" aria-hidden="true">
                      <IconCheck size={13} />
                    </span>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  ) : null;

  return (
    <div
      ref={rootRef}
      className={[
        "md-ui-select",
        `md-ui-select--${density}`,
        `md-ui-select--${variant}`,
        fullWidth ? "is-full-width" : "",
        open ? "is-open" : "",
        className
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <button
        ref={triggerRef}
        type="button"
        className="md-ui-select__trigger"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listboxId : undefined}
        data-select-value={value}
        disabled={disabled}
        onMouseDown={handlePreserveMouseDown}
        onClick={() => (open ? closeMenu(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
      >
        <span
          className={`md-ui-select__value${selectedOption ? "" : " is-placeholder"}`}
        >
          {selectedOption?.label ?? placeholder}
        </span>
        <span className="md-ui-select__caret" aria-hidden="true">
          <IconChevronDown size={13} />
        </span>
      </button>

      {popoverNode
        ? portalHost
          ? createPortal(popoverNode, portalHost)
          : popoverNode
        : null}
    </div>
  );
}
