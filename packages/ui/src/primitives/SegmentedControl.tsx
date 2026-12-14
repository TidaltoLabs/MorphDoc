import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode
} from "react";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode | undefined;
  disabled?: boolean | undefined;
  title?: string | undefined;
}

export interface SegmentedControlProps<T extends string> {
  /** 当前选中值 */
  value: T;
  /** 可选项清单 */
  options: ReadonlyArray<SegmentedOption<T>>;
  /** 无障碍组名称 */
  ariaLabel: string;
  /** 尺寸规格 */
  size?: "sm" | "md" | undefined;
  /** 是否等分占满父容器全部宽度（如 50% / 50% 或三等分） */
  fullWidth?: boolean | undefined;
  /** 切换回调 */
  onChange: (value: T) => void;
  /** 可选自定义类名 */
  className?: string | undefined;
}

interface ThumbRect {
  left: number;
  width: number;
}

/**
 * 胶囊式分段控制器：
 * 在浏览器真实排版环境下自动测量激活项几何位置，以液态玻璃水滴胶囊平滑滑动切换。
 */
export function SegmentedControl<T extends string>({
  value,
  options,
  ariaLabel,
  size = "sm",
  fullWidth = false,
  onChange,
  className = ""
}: SegmentedControlProps<T>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [thumb, setThumb] = useState<ThumbRect | null>(null);

  const measure = useCallback(() => {
    const activeButton = itemRefs.current[value];
    if (!activeButton) {
      setThumb(null);
      return;
    }
    const width = activeButton.offsetWidth;
    const left = activeButton.offsetLeft;
    if (width > 0) {
      setThumb({ left, width });
    } else {
      setThumb(null);
    }
  }, [value]);

  useLayoutEffect(() => {
    measure();
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(() => measure());
    observer.observe(track);
    return () => observer.disconnect();
  }, [measure, options]);

  const hasThumb = thumb !== null && thumb.width > 0;

  return (
    <div
      ref={trackRef}
      className={[
        "md-ui-segmented",
        `md-ui-segmented--${size}`,
        fullWidth ? "md-ui-segmented--full" : "",
        hasThumb ? "has-sliding-thumb" : "",
        className
      ]
        .filter(Boolean)
        .join(" ")}
      role="group"
      aria-label={ariaLabel}
    >
      {hasThumb ? (
        <span
          className="md-ui-segmented__thumb"
          aria-hidden="true"
          style={{
            width: `${thumb.width}px`,
            transform: `translateX(${thumb.left - 2}px)`
          }}
        />
      ) : null}

      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            ref={(node) => {
              itemRefs.current[option.value] = node;
            }}
            type="button"
            className={`md-ui-segmented__item${selected ? " is-active" : ""}`}
            aria-pressed={selected}
            disabled={option.disabled}
            title={option.title ?? option.label}
            onClick={() => onChange(option.value)}
          >
            {option.icon ? (
              <span className="md-ui-segmented__icon">{option.icon}</span>
            ) : null}
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
