import type { UiEffectsMode } from "../host";
import { FloatingDropletPanel } from "../primitives/FloatingDropletPanel";
import { IconCodeBlock } from "../primitives/Icons";
import type { VisualStudioKind } from "./MarkdownToolbar";
import { VISUAL_STUDIO_META } from "./studio/studio-meta";

/** 源码围栏块快捷导航条目。 */
export interface EditorFenceBlockItem {
  /** 唯一条目 ID */
  id: string;
  /** 对应的可视化工作室类型 */
  kind: VisualStudioKind;
  /** 围栏在源码中的起始行号（1-based） */
  lineNumber: number;
  /** 可选：辅助摘要（如图表标题或首行声明） */
  summary?: string | undefined;
  /** 可选：自定义展示动作标签 */
  label?: string | undefined;
}

export interface FenceBlockNavigatorProps<
  TBlock extends EditorFenceBlockItem = EditorFenceBlockItem
> {
  /** 探测到的可编辑可视化围栏块列表；为空时自动隐藏，不渲染任何 DOM */
  blocks: TBlock[];
  /** 是否固定常驻展开 */
  pinned?: boolean | undefined;
  /** 切换固定状态回调 */
  onPinnedChange?: ((pinned: boolean) => void) | undefined;
  /** 动效等级（随宿主 `liquid` / `reduced` 联动） */
  effects?: UiEffectsMode | undefined;
  /** 仅用于测试或故事初始展开预览（默认 `false`） */
  defaultExpanded?: boolean | undefined;
  /** 点击条目直达对应可视化工作室回调 */
  onSelectBlock: (block: TBlock) => void;
}

/**
 * 编辑区右上角三态湿墨「围栏块直达」悬浮水滴导航：
 * - 当文档中没有任何可编辑围栏块（`blocks.length === 0`）时自动彻底隐藏；
 * - 检测到围栏块后，在编辑区右上角轻栖为「围栏 N」湿墨水滴，不占一行源码垂直高度；
 * - 悬停或点击水滴从右上角墨球扩散润开，点击任一条目直达对应工作室弹窗，非固定态自动缩回水滴。
 */
export function FenceBlockNavigator<
  TBlock extends EditorFenceBlockItem = EditorFenceBlockItem
>({
  blocks,
  pinned = false,
  onPinnedChange,
  effects = "liquid",
  defaultExpanded = false,
  onSelectBlock
}: FenceBlockNavigatorProps<TBlock>) {
  return (
    <FloatingDropletPanel
      open={blocks.length > 0}
      align="right"
      dropletIcon={<IconCodeBlock size={15} />}
      dropletLabel="围栏"
      badgeCount={blocks.length}
      dropletAriaLabel="展开围栏块快捷编辑"
      dropletTitle="悬停或点击快速进入当前文档中的封面、图表与公式工作室"
      panelAriaLabel="文档围栏块直达"
      panelTitle="围栏块直达"
      pinned={pinned}
      onPinnedChange={onPinnedChange}
      pinLabels={{ pin: "固定围栏块面板", unpin: "取消固定围栏块面板" }}
      effects={effects}
      defaultExpanded={defaultExpanded}
      anchorClassName="md-ui-fence-nav-anchor"
      dropletClassName="md-ui-fence-nav-droplet"
      panelClassName="md-ui-fence-nav-panel"
    >
      {({ requestCollapse }) => (
        <nav className="md-ui-fence-nav__list" aria-label="文档围栏块列表">
          {blocks.map((block) => {
            const meta = VISUAL_STUDIO_META[block.kind];
            const titleLabel = block.label ?? meta.editActionLabel;
            const fullTitle = [
              titleLabel,
              `第 ${block.lineNumber} 行`,
              block.summary
            ]
              .filter(Boolean)
              .join(" · ");

            return (
              <button
                key={block.id}
                type="button"
                className={`md-ui-fence-nav__item md-ui-fence-nav__item--${block.kind}`}
                data-fence-kind={block.kind}
                title={fullTitle}
                aria-label={`${titleLabel}（第 ${block.lineNumber} 行）`}
                onClick={() => {
                  onSelectBlock(block);
                  if (!pinned) {
                    requestCollapse();
                  }
                }}
              >
                <span className="md-ui-fence-nav__icon" aria-hidden="true">
                  {meta.renderIcon(14)}
                </span>
                <span className="md-ui-fence-nav__meta">
                  <strong className="md-ui-fence-nav__label">
                    {titleLabel}
                  </strong>
                  {block.summary ? (
                    <span className="md-ui-fence-nav__summary">
                      {block.summary}
                    </span>
                  ) : null}
                </span>
                <span className="md-ui-fence-nav__line md-ui-tabular">
                  L{block.lineNumber}
                </span>
              </button>
            );
          })}
        </nav>
      )}
    </FloatingDropletPanel>
  );
}
