import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent
} from "react";
import { IconCheck, IconChevronDown } from "./Icons";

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
  /** 是否禁用 */
  disabled?: boolean | undefined;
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
  disabled = false,
  className = ""
}: SelectProps) {
  const listboxId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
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

  const computePlacement = (): "bottom" | "top" => {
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
  };

  const openMenu = () => {
    if (disabled || flatOptions.length === 0) {
      return;
    }
    setResolvedPlacement(computePlacement());
    const selectedIdx = flatOptions.findIndex(
      (item) => item.value === value && !item.disabled
    );
    setHighlightedIndex(selectedIdx >= 0 ? selectedIdx : firstEnabledIndex);
    setOpen(true);
  };

  const closeMenu = (restoreFocus = false) => {
    setOpen(false);
    setHighlightedIndex(-1);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  };

  const commitOption = (option: SelectOption) => {
    if (option.disabled) {
      return;
    }
    onChange(option.value);
    closeMenu(true);
  };

  useEffect(() => {
    if (!open) {
      return;
    }
    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !rootRef.current?.contains(event.target)
      ) {
        setOpen(false);
        setHighlightedIndex(-1);
      }
    };
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu(true);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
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

      {open ? (
        <div
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          className={`md-ui-select__popover md-ui-select__popover--${resolvedPlacement}`}
          style={
            popoverMinWidth !== undefined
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
      ) : null}
    </div>
  );
}
