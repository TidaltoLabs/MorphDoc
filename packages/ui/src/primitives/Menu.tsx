import { useEffect, useRef, useState, type ReactNode } from "react";
import { IconChevronRight } from "./Icons";
import { Kbd } from "./Kbd";

export type MenuEntry =
  | {
      type: "item";
      id: string;
      label: string;
      description?: string | undefined;
      shortcut?: string | undefined;
      disabled?: boolean | undefined;
      title?: string | undefined;
      icon?: ReactNode | undefined;
      onSelect: () => void | Promise<void>;
    }
  | {
      type: "separator";
      id: string;
    }
  | {
      type: "submenu";
      id: string;
      label: string;
      groups: Array<{
        id: string;
        label?: string;
        items: Array<{
          id: string;
          label: string;
          onSelect: () => void | Promise<void>;
        }>;
      }>;
    };

export interface PopoverMenuProps {
  id: string;
  trigger: (props: {
    open: boolean;
    toggle: () => void;
    buttonProps: {
      "aria-controls": string;
      "aria-expanded": boolean;
      "aria-haspopup": "menu";
    };
  }) => ReactNode;
  entries: MenuEntry[];
  ariaLabel?: string;
  align?: "left" | "right" | undefined;
  className?: string | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
}

/**
 * 通用弹出菜单，支持分隔线、快捷键提示、副标题说明以及悬停/键盘展开二级菜单。
 */
export function PopoverMenu({
  id,
  trigger,
  entries,
  ariaLabel,
  align = "right",
  className = "",
  onOpenChange
}: PopoverMenuProps) {
  const [open, setOpen] = useState(false);
  const [activeSubmenuId, setActiveSubmenuId] = useState<string | undefined>(
    undefined
  );
  const containerRef = useRef<HTMLDivElement>(null);

  const updateOpen = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    if (!open) {
      return;
    }
    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        updateOpen(false);
        setActiveSubmenuId(undefined);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        updateOpen(false);
        setActiveSubmenuId(undefined);
      }
    };
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function closeMenu() {
    updateOpen(false);
    setActiveSubmenuId(undefined);
  }

  return (
    <div
      className={`md-ui-menu ${className}`.trim()}
      ref={containerRef}
    >
      {trigger({
        open,
        toggle: () => {
          updateOpen(!open);
          setActiveSubmenuId(undefined);
        },
        buttonProps: {
          "aria-controls": id,
          "aria-expanded": open,
          "aria-haspopup": "menu"
        }
      })}
      {open ? (
        <div
          id={id}
          className={`md-ui-menu__popover md-ui-menu__popover--${align}`}
          role="menu"
          aria-label={ariaLabel}
        >
          {entries.map((entry) => {
            if (entry.type === "separator") {
              return (
                <div
                  key={entry.id}
                  className="md-ui-menu__separator"
                  role="separator"
                />
              );
            }
            if (entry.type === "submenu") {
              const submenuOpen = activeSubmenuId === entry.id;
              return (
                <div
                  key={entry.id}
                  className="md-ui-menu__submenu-host"
                  onPointerEnter={() => setActiveSubmenuId(entry.id)}
                  onPointerLeave={() => setActiveSubmenuId(undefined)}
                >
                  <button
                    type="button"
                    className={`md-ui-menu__item${submenuOpen ? " is-active" : ""}`}
                    role="menuitem"
                    aria-expanded={submenuOpen}
                    aria-haspopup="menu"
                    onFocus={() => setActiveSubmenuId(entry.id)}
                    onClick={() =>
                      setActiveSubmenuId((current) =>
                        current === entry.id ? undefined : entry.id
                      )
                    }
                  >
                    <span className="md-ui-menu__item-main">
                      <span>{entry.label}</span>
                    </span>
                    <IconChevronRight size={14} />
                  </button>
                  {submenuOpen ? (
                    <div
                      className="md-ui-menu__submenu"
                      role="menu"
                      aria-label={entry.label}
                    >
                      {entry.groups.map((group) => (
                        <div key={group.id} className="md-ui-menu__group">
                          {group.label ? (
                            <div className="md-ui-menu__group-label">
                              {group.label}
                            </div>
                          ) : null}
                          {group.items.map((subItem) => (
                            <button
                              key={subItem.id}
                              type="button"
                              className="md-ui-menu__item"
                              role="menuitem"
                              onClick={() => {
                                closeMenu();
                                void subItem.onSelect();
                              }}
                            >
                              <span className="md-ui-menu__item-main">
                                <span>{subItem.label}</span>
                              </span>
                            </button>
                          ))}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            }
            return (
              <button
                key={entry.id}
                type="button"
                className="md-ui-menu__item"
                role="menuitem"
                disabled={entry.disabled}
                title={entry.title}
                onClick={() => {
                  closeMenu();
                  void entry.onSelect();
                }}
              >
                <span className="md-ui-menu__item-main">
                  {entry.icon ? (
                    <span className="md-ui-menu__item-icon">{entry.icon}</span>
                  ) : null}
                  <span className="md-ui-menu__item-text">
                    <span className="md-ui-menu__item-label">
                      {entry.label}
                    </span>
                    {entry.description ? (
                      <small className="md-ui-menu__item-desc">
                        {entry.description}
                      </small>
                    ) : null}
                  </span>
                </span>
                {entry.shortcut ? <Kbd>{entry.shortcut}</Kbd> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
