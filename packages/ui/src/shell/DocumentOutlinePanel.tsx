import type { UiEffectsMode } from "../host";
import { FloatingDropletPanel } from "../primitives/FloatingDropletPanel";
import { IconOutline } from "../primitives/Icons";

/** 文档大纲标题条目。 */
export interface DocumentOutlineItem {
  /** 标题唯一锚点 ID（对应渲染产物标题 `id`） */
  id: string;
  /** 标题展示文本 */
  text: string;
  /** 标题级别（1 - 6） */
  level: 1 | 2 | 3 | 4 | 5 | 6;
  /** 可选：分页模式下所在页码 */
  pageNumber?: number | undefined;
  /** 可选：Markdown 源码对应起始行号（1-based） */
  sourceLine?: number | undefined;
}

export interface DocumentOutlinePanelProps {
  /** 是否打开悬浮大纲面板（为 true 时按固定状态呈现水滴胶囊或展开目录卡） */
  open: boolean;
  /** 标题列表 */
  items: DocumentOutlineItem[];
  /** 当前高亮的活跃标题 ID */
  activeId?: string | undefined;
  /** 是否固定常驻（未固定时在左上角收拢为湿墨水滴胶囊，悬停润开） */
  pinned?: boolean | undefined;
  /** 动效等级（默认随宿主 `liquid` / `reduced` 联动） */
  effects?: UiEffectsMode | undefined;
  /** 仅用于测试或故事初始展开预览（默认 `false`，未固定时默认收起为水滴） */
  defaultExpanded?: boolean | undefined;
  /** 切换固定状态回调 */
  onPinnedChange?: ((pinned: boolean) => void) | undefined;
  /** 选中标题条目回调 */
  onSelectItem: (item: DocumentOutlineItem) => void;
  /** 彻底关闭大纲开关回调 */
  onClose: () => void;
}

/**
 * 三态悬浮湿墨文档大纲组件（基于 `FloatingDropletPanel` 原语封装）：
 * - 未固定（`pinned=false`）且未悬停时，以「湿墨水滴胶囊」轻栖于预览舞台左上角；
 * - 鼠标悬停或点击水滴后平滑从左上角小墨球扩散展开为完整悬浮目录卡片；
 * - 取消固定时若指针仍在大纲有效区域内，保持展开绝不瞬收；点击标题跳转或移出后平滑收缩回水滴；
 * - `Esc` 或关闭按钮彻底关闭，`effects="reduced"` 下禁用动画并直切静态表面。
 */
export function DocumentOutlinePanel({
  open,
  items,
  activeId,
  pinned = false,
  effects = "liquid",
  defaultExpanded = false,
  onPinnedChange,
  onSelectItem,
  onClose
}: DocumentOutlinePanelProps) {
  return (
    <FloatingDropletPanel
      open={open}
      align="left"
      dropletIcon={<IconOutline size={15} />}
      dropletLabel="大纲"
      badgeCount={items.length}
      dropletAriaLabel="展开悬浮文档大纲"
      dropletTitle="悬停或点击展开文档大纲（点击图钉可常驻固定）"
      panelAriaLabel="文档大纲"
      panelTitle="文档大纲"
      pinned={pinned}
      onPinnedChange={onPinnedChange}
      pinLabels={{ pin: "固定常驻大纲", unpin: "取消固定大纲" }}
      onClose={onClose}
      closeLabel="关闭文档大纲"
      closeOnEscape
      effects={effects}
      defaultExpanded={defaultExpanded}
      anchorClassName="md-ui-outline-anchor"
      dropletClassName="md-ui-outline-droplet"
      panelClassName="md-ui-outline-panel"
    >
      {({ requestCollapse }) =>
        items.length === 0 ? (
          <div className="md-ui-outline-panel__empty">
            <strong>暂无结构化标题</strong>
            <span>使用 # 或 ## 编写标题后可在此快速定位</span>
          </div>
        ) : (
          <nav className="md-ui-outline-panel__list" aria-label="文档标题导航">
            {items.map((item) => {
              const isActive = item.id === activeId;
              const indentPx = Math.max(0, item.level - 1) * 12;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`md-ui-outline-panel__item is-level-${item.level}${isActive ? " is-active" : ""}`}
                  style={{ paddingLeft: `${10 + indentPx}px` }}
                  aria-current={isActive ? "location" : undefined}
                  title={item.text}
                  onClick={() => {
                    onSelectItem(item);
                    if (!pinned) {
                      requestCollapse();
                    }
                  }}
                >
                  <span
                    className="md-ui-outline-panel__bullet"
                    aria-hidden="true"
                  />
                  <span className="md-ui-outline-panel__text">
                    {item.text}
                  </span>
                  {item.pageNumber !== undefined ? (
                    <span className="md-ui-outline-panel__page md-ui-tabular">
                      P{item.pageNumber}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        )
      }
    </FloatingDropletPanel>
  );
}
