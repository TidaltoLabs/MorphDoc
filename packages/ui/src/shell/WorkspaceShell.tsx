import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode
} from "react";
import {
  useHostCapabilities,
  type UiEffectsMode,
  type UiTheme
} from "../host";
import {
  IconButton,
  IconClose,
  IconDroplet,
  IconEditPen,
  IconFolderOpen,
  IconLinkSync,
  IconLinkUnlink,
  IconMoon,
  IconOutline,
  IconSliders,
  IconSun,
  IconTypeFormat,
  PopoverMenu
} from "../primitives";
import {
  AppTitlebar,
  buildDocumentMenuEntries,
  type AppTitlebarProps,
  type TitlebarDocumentActions,
  type TitlebarSampleGroup
} from "./AppTitlebar";
import {
  DocumentOutlinePanel,
  type DocumentOutlineItem
} from "./DocumentOutlinePanel";
import { FileDropOverlay } from "./FileDropOverlay";
import {
  FenceBlockNavigator,
  type EditorFenceBlockItem
} from "./FenceBlockNavigator";
import { LiquidRail, type LiquidRailItem } from "./LiquidRail";
import { PreviewStage, type PreviewStageProps } from "./PreviewStage";

const DEFAULT_EDITOR_WIDTH_RATIO = 0.42;
const MIN_EDITOR_WIDTH_PX = 280;
const MAX_EDITOR_WIDTH_RATIO = 0.6;
const NARROW_LAYOUT_BREAKPOINT = 1024;

/**
 * 计算夹紧后的左侧编辑区像素宽度，保证右侧预览区至少保留 40% 可视宽度。
 * @param containerWidth 工作区主体容器总宽度（像素）
 * @param desiredWidthPx 期望的编辑区宽度（像素）
 * @returns 夹紧后的编辑区整数宽度（像素）
 */
export function clampEditorPaneWidth(
  containerWidth: number,
  desiredWidthPx: number
): number {
  const roundedDesired = Number.isFinite(desiredWidthPx)
    ? Math.round(desiredWidthPx)
    : MIN_EDITOR_WIDTH_PX;
  if (!Number.isFinite(containerWidth) || containerWidth <= 0) {
    return Math.max(MIN_EDITOR_WIDTH_PX, roundedDesired);
  }
  const maxEditorWidth = Math.floor(containerWidth * MAX_EDITOR_WIDTH_RATIO);
  const minEditorWidth = Math.min(MIN_EDITOR_WIDTH_PX, maxEditorWidth);
  return Math.max(minEditorWidth, Math.min(maxEditorWidth, roundedDesired));
}

export interface WorkspaceShellProps {
  /** 极薄 42px 融合标题栏配置（自动同步 editorOpen） */
  titlebar: Omit<AppTitlebarProps, "editorOpen" | "onToggleEditor">;
  /** 右侧/中心预览舞台配置 */
  preview: PreviewStageProps;
  /** 左侧 Markdown 编辑区是否展开（默认 false，纯预览居中） */
  editorOpen?: boolean | undefined;
  /** 切换编辑区展开/收起回调 */
  onEditorOpenChange: (open: boolean) => void;
  /** 编辑区宽度比例（0.2–0.6，默认 0.42） */
  editorWidthRatio?: number | undefined;
  /** 编辑区宽度比例变更回调（拖拽结束或双击复位后触发） */
  onEditorWidthRatioChange?: ((ratio: number) => void) | undefined;
  /** 文件与主题操作（供左侧悬浮窄轨文件菜单使用） */
  documentActions: TitlebarDocumentActions;
  /** 内置教程清单 */
  tutorials?: Array<{ id: string; name: string }> | undefined;
  /** 主题示例分组清单 */
  themeSampleGroups?: TitlebarSampleGroup[] | undefined;
  /** 当前界面明暗主题 */
  uiTheme: UiTheme;
  /** 切换明暗主题 */
  onToggleUiTheme: () => void;
  /** 当前全局特效模式（liquid 液态玻璃 / reduced 省电降级） */
  uiEffects?: UiEffectsMode | undefined;
  /** 一键切换特效模式回调（传入后在窄轨展示水滴开关） */
  onToggleUiEffects?: (() => void) | undefined;
  /** 打开排版与导出设置侧栏 */
  onOpenSettings: () => void;
  /** 左侧 Markdown 格式工具栏插槽（默认折叠，按需展开） */
  editorToolbar?: ReactNode | undefined;
  /** 左侧 Markdown 编辑器插槽 */
  editorContent: ReactNode;
  /** 左侧编辑区底部状态信息插槽（字数 / 行数 / 页数估计） */
  editorFooter?: ReactNode | undefined;
  /** 可选：编辑区右上角悬浮「围栏块直达」列表（为空时自动隐藏，不渲染任何水滴或占高） */
  fenceBlocks?: EditorFenceBlockItem[] | undefined;
  /** 可选：点击围栏块条目回调（传入后在编辑区展开且存在围栏时显示右上角水滴） */
  onSelectFenceBlock?: ((block: EditorFenceBlockItem) => void) | undefined;
  /** 可选：围栏块直达悬浮面板是否固定常驻 */
  fenceNavigatorPinned?: boolean | undefined;
  /** 可选：切换围栏块直达悬浮面板固定状态 */
  onFenceNavigatorPinnedChange?: ((pinned: boolean) => void) | undefined;
  /** 是否启用单向滚动同步（默认关闭；仅编辑区展开时在墨水柱显现） */
  scrollSyncEnabled?: boolean | undefined;
  /** 切换滚动同步回调（传入且编辑器展开时显示滚动绑定按钮） */
  onToggleScrollSync?: (() => void) | undefined;
  /** 是否展开悬浮文档大纲面板 */
  outlineOpen?: boolean | undefined;
  /** 切换文档大纲面板显隐 */
  onOutlineOpenChange?: ((open: boolean) => void) | undefined;
  /** 大纲标题条目列表 */
  outlineItems?: DocumentOutlineItem[] | undefined;
  /** 当前高亮的活跃标题 ID */
  activeOutlineId?: string | undefined;
  /** 是否将文档大纲固定常驻 */
  outlinePinned?: boolean | undefined;
  /** 切换文档大纲固定状态回调 */
  onOutlinePinnedChange?: ((pinned: boolean) => void) | undefined;
  /** 点击文档大纲标题跳转回调 */
  onSelectOutlineItem?: ((item: DocumentOutlineItem) => void) | undefined;
  /** 抽屉 / 弹窗 / Toast 浮层插槽 */
  overlays?: ReactNode | undefined;
  /** 是否显示全局文件拖拽打开提示遮罩 */
  fileDropActive?: boolean | undefined;
  /** 可选：文件拖拽提示附带信息 */
  fileDropHint?: string | undefined;
}

/**
 * 墨呈「画卷居正 · 沉浸案几」同构工作台外壳：
 * - 默认纯预览居中；
 * - 左侧悬浮液态玻璃窄轨支持水滴流动指示器与悬停动态展开中文标签；
 * - 支持拖拽分栏调整编辑区宽度，并强制右侧预览区至少保留 40% 空间；
 * - 编辑区与内嵌格式工具栏均常驻平滑动画展开/收起。
 */
export function WorkspaceShell({
  titlebar,
  preview,
  editorOpen = false,
  onEditorOpenChange,
  editorWidthRatio,
  onEditorWidthRatioChange,
  documentActions,
  tutorials = [],
  themeSampleGroups = [],
  uiTheme,
  onToggleUiTheme,
  uiEffects = "liquid",
  onToggleUiEffects,
  onOpenSettings,
  editorToolbar,
  editorContent,
  editorFooter,
  fenceBlocks = [],
  onSelectFenceBlock,
  fenceNavigatorPinned = false,
  onFenceNavigatorPinnedChange,
  scrollSyncEnabled = false,
  onToggleScrollSync,
  outlineOpen = false,
  onOutlineOpenChange,
  outlineItems = [],
  activeOutlineId,
  outlinePinned = false,
  onOutlinePinnedChange,
  onSelectOutlineItem,
  overlays,
  fileDropActive = false,
  fileDropHint
}: WorkspaceShellProps) {
  const host = useHostCapabilities();
  const bodyRef = useRef<HTMLDivElement>(null);
  const dragSessionRef = useRef<{
    pointerId: number;
    startX: number;
    startWidth: number;
    containerWidth: number;
  } | null>(null);
  const [formatBarOpen, setFormatBarOpen] = useState(false);
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [containerWidth, setContainerWidth] = useState(0);
  const [internalRatio, setInternalRatio] = useState(
    editorWidthRatio ?? DEFAULT_EDITOR_WIDTH_RATIO
  );
  const [resizing, setResizing] = useState(false);

  useEffect(() => {
    if (
      typeof editorWidthRatio === "number" &&
      Number.isFinite(editorWidthRatio)
    ) {
      setInternalRatio(editorWidthRatio);
    }
  }, [editorWidthRatio]);

  useEffect(() => {
    const node = bodyRef.current;
    if (!node) {
      return;
    }
    const measure = () => {
      const nextWidth = Math.round(node.getBoundingClientRect().width);
      if (nextWidth > 0) {
        setContainerWidth(nextWidth);
      }
    };
    measure();
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(() => measure());
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const canSplitResize = containerWidth > NARROW_LAYOUT_BREAKPOINT;
  const computedEditorWidth = canSplitResize
    ? clampEditorPaneWidth(containerWidth, containerWidth * internalRatio)
    : undefined;
  const effectiveRatio =
    canSplitResize && computedEditorWidth !== undefined && containerWidth > 0
      ? Number((computedEditorWidth / containerWidth).toFixed(4))
      : internalRatio;

  const commitRatio = useCallback(
    (nextRatio: number) => {
      setInternalRatio(nextRatio);
      onEditorWidthRatioChange?.(nextRatio);
    },
    [onEditorWidthRatioChange]
  );

  const handleResizerPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!editorOpen || !canSplitResize || event.button !== 0) {
      return;
    }
    const startWidth =
      computedEditorWidth ??
      clampEditorPaneWidth(containerWidth, containerWidth * internalRatio);
    dragSessionRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth,
      containerWidth
    };
    setResizing(true);
    event.currentTarget.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  };

  const handleResizerPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== event.pointerId) {
      return;
    }
    const nextWidth = clampEditorPaneWidth(
      session.containerWidth,
      session.startWidth + (event.clientX - session.startX)
    );
    const nextRatio = Number(
      (nextWidth / Math.max(1, session.containerWidth)).toFixed(4)
    );
    setInternalRatio(nextRatio);
  };

  const finishResize = (event: PointerEvent<HTMLDivElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== event.pointerId) {
      return;
    }
    const nextWidth = clampEditorPaneWidth(
      session.containerWidth,
      session.startWidth + (event.clientX - session.startX)
    );
    const nextRatio = Number(
      (nextWidth / Math.max(1, session.containerWidth)).toFixed(4)
    );
    dragSessionRef.current = null;
    setResizing(false);
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    commitRatio(nextRatio);
  };

  const handleResizerDoubleClick = () => {
    if (!editorOpen || !canSplitResize) {
      return;
    }
    commitRatio(DEFAULT_EDITOR_WIDTH_RATIO);
  };

  const handleResizerKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!editorOpen || !canSplitResize) {
      return;
    }
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
      return;
    }
    event.preventDefault();
    const step = event.shiftKey ? 48 : 24;
    const baseWidth =
      computedEditorWidth ??
      clampEditorPaneWidth(containerWidth, containerWidth * internalRatio);
    const delta = event.key === "ArrowRight" ? step : -step;
    const nextWidth = clampEditorPaneWidth(containerWidth, baseWidth + delta);
    commitRatio(Number((nextWidth / Math.max(1, containerWidth)).toFixed(4)));
  };

  const railMenuEntries = buildDocumentMenuEntries(
    documentActions,
    host.platform,
    host.canSaveAs,
    host.canManageLocalThemes,
    tutorials,
    themeSampleGroups
  );

  const railItems: LiquidRailItem[] = [
    {
      id: "files",
      label: "文件与示例",
      icon: <IconFolderOpen size={16} />,
      ariaLabel: "文件与示例",
      title: "文件与示例",
      renderCustom: ({ onFocusTrigger, labelStyle, labelTextRef }) => (
        <PopoverMenu
          id="document-actions-menu"
          align="left"
          ariaLabel="文件与主题菜单"
          entries={railMenuEntries}
          onOpenChange={setFileMenuOpen}
          trigger={({ buttonProps, open, toggle }) => (
            <button
              type="button"
              className={`md-ui-liquid-rail__btn${open ? " is-active" : ""}`}
              aria-label="文件与示例"
              title="文件与示例"
              onFocus={onFocusTrigger}
              onClick={toggle}
              {...buttonProps}
            >
              <span className="md-ui-liquid-rail__icon">
                <IconFolderOpen size={16} />
              </span>
              <span className="md-ui-liquid-rail__label" style={labelStyle}>
                <span
                  ref={labelTextRef}
                  className="md-ui-liquid-rail__label-text"
                >
                  文件与示例
                </span>
              </span>
            </button>
          )}
        />
      )
    },
    {
      id: "editor",
      label: editorOpen ? "收起源码" : "编辑源码",
      icon: <IconEditPen size={16} />,
      ariaLabel: editorOpen ? "收起 Markdown 源码" : "编辑 Markdown 源码",
      ariaPressed: editorOpen,
      active: editorOpen,
      title: editorOpen ? "收起源码" : "编辑源码",
      onClick: () => onEditorOpenChange(!editorOpen)
    },
    ...(editorOpen && onToggleScrollSync
      ? [
          {
            id: "scroll-sync",
            label: scrollSyncEnabled ? "解除同步" : "同步滚动",
            icon: scrollSyncEnabled ? (
              <IconLinkSync size={16} />
            ) : (
              <IconLinkUnlink size={16} />
            ),
            ariaLabel: scrollSyncEnabled
              ? "关闭源码与预览同步滚动"
              : "开启源码跟随同步滚动",
            ariaPressed: scrollSyncEnabled,
            active: scrollSyncEnabled,
            title: scrollSyncEnabled
              ? "同步滚动已开启：预览单向跟随编辑位置（点击解除）"
              : "同步滚动已关闭：左右各自独立滚动（点击开启）",
            onClick: onToggleScrollSync
          } satisfies LiquidRailItem
        ]
      : []),
    ...(onOutlineOpenChange
      ? [
          {
            id: "outline",
            label: "文档大纲",
            icon: <IconOutline size={16} />,
            ariaLabel: outlineOpen ? "收起文档大纲" : "展开文档大纲",
            ariaPressed: outlineOpen,
            active: outlineOpen,
            title: outlineOpen ? "收起文档大纲" : "展开文档大纲",
            onClick: () => onOutlineOpenChange(!outlineOpen)
          } satisfies LiquidRailItem
        ]
      : []),
    {
      id: "theme",
      label: uiTheme === "light" ? "端砚深色" : "宣纸浅色",
      icon:
        uiTheme === "light" ? <IconMoon size={16} /> : <IconSun size={16} />,
      ariaLabel: uiTheme === "light" ? "切换至端砚深色" : "切换至宣纸浅色",
      title: uiTheme === "light" ? "端砚深色" : "宣纸浅色",
      onClick: onToggleUiTheme
    },
    ...(onToggleUiEffects
      ? [
          {
            id: "effects",
            label: uiEffects === "liquid" ? "水滴特效" : "省电关闭",
            icon: <IconDroplet size={16} />,
            ariaLabel:
              uiEffects === "liquid" ? "关闭液态玻璃特效" : "开启液态玻璃特效",
            ariaPressed: uiEffects === "liquid",
            active: uiEffects === "liquid",
            title:
              uiEffects === "liquid" ? "液态玻璃：开启" : "省电模式：已降级",
            onClick: onToggleUiEffects
          } satisfies LiquidRailItem
        ]
      : []),
    {
      id: "settings",
      label: "排版设置",
      icon: <IconSliders size={16} />,
      ariaLabel: "排版与导出设置",
      title: "排版设置",
      onClick: onOpenSettings
    }
  ];

  const bodyStyle: CSSProperties | undefined =
    computedEditorWidth !== undefined
      ? ({ "--md-ui-editor-width": `${computedEditorWidth}px` } as CSSProperties)
      : undefined;

  return (
    <main
      className={[
        "md-ui-workspace",
        editorOpen ? "is-editor-open" : "is-preview-focused",
        resizing ? "is-resizing" : "",
        fileDropActive ? "is-file-dragging" : ""
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <AppTitlebar
        {...titlebar}
        editorOpen={editorOpen}
        onToggleEditor={() => onEditorOpenChange(!editorOpen)}
      />

      <div ref={bodyRef} className="md-ui-workspace__body" style={bodyStyle}>
        {/* 左侧一体化液态水滴玻璃窄轨 */}
        <LiquidRail
          items={railItems}
          uiEffects={uiEffects}
          lockedId={fileMenuOpen ? "files" : null}
        />

        {/* 常驻挂载、平滑推拉展开/收起的 Markdown 源码编辑区 */}
        <aside
          className={`md-ui-editor-pane${editorOpen ? " is-open" : " is-closed"}`}
          aria-label="Markdown 编辑区"
          aria-hidden={!editorOpen}
          data-editor-open={editorOpen ? "true" : "false"}
        >
          <div className="md-ui-editor-pane__inner">
            <div className="md-ui-editor-pane__header">
              <div className="md-ui-editor-pane__title">
                <span className="md-ui-kicker">源文本</span>
                <strong>Markdown 原文</strong>
              </div>
              <div className="md-ui-editor-pane__actions">
                {editorToolbar ? (
                  <IconButton
                    label={formatBarOpen ? "隐藏格式工具栏" : "显示格式工具栏"}
                    active={formatBarOpen}
                    aria-pressed={formatBarOpen}
                    icon={<IconTypeFormat size={14} />}
                    tabIndex={editorOpen ? 0 : -1}
                    onClick={() => setFormatBarOpen((open) => !open)}
                  />
                ) : null}
                <IconButton
                  label="收起编辑区"
                  icon={<IconClose size={14} />}
                  tabIndex={editorOpen ? 0 : -1}
                  onClick={() => onEditorOpenChange(false)}
                />
              </div>
            </div>

            {editorToolbar ? (
              <div
                className={`md-ui-collapse-box${formatBarOpen ? " is-open" : ""}`}
                aria-hidden={!formatBarOpen}
              >
                <div className="md-ui-collapse-box__inner">{editorToolbar}</div>
              </div>
            ) : null}

            <div className="md-ui-editor-pane__stage">
              <div className="md-ui-editor-pane__surface">{editorContent}</div>
              {editorOpen && onSelectFenceBlock ? (
                <FenceBlockNavigator
                  blocks={fenceBlocks}
                  pinned={fenceNavigatorPinned}
                  onPinnedChange={onFenceNavigatorPinnedChange}
                  effects={uiEffects}
                  onSelectBlock={onSelectFenceBlock}
                />
              ) : null}
            </div>
            {editorFooter ? (
              <div className="md-ui-editor-pane__footer">{editorFooter}</div>
            ) : null}
          </div>
        </aside>

        {/* 双栏可拖拽分隔手柄（强制右侧预览区 >= 40%） */}
        <div
          className={`md-ui-editor-resizer${editorOpen && canSplitResize ? " is-visible" : ""}`}
          role="separator"
          aria-orientation="vertical"
          aria-label="调整编辑区与预览区宽度"
          aria-valuemin={20}
          aria-valuemax={60}
          aria-valuenow={Math.round(effectiveRatio * 100)}
          tabIndex={editorOpen && canSplitResize ? 0 : -1}
          title="拖拽调整分栏宽度（双击恢复默认比例，右侧预览至少保留 40%）"
          onPointerDown={handleResizerPointerDown}
          onPointerMove={handleResizerPointerMove}
          onPointerUp={finishResize}
          onPointerCancel={finishResize}
          onDoubleClick={handleResizerDoubleClick}
          onKeyDown={handleResizerKeyDown}
        />

        {/* 居正案几预览舞台 */}
        <PreviewStage
          {...preview}
          onOpenSettings={preview.onOpenSettings ?? onOpenSettings}
        />

        {/* 悬浮文档大纲（未固定时收敛于左上角湿墨水滴胶囊，悬停润开） */}
        {onOutlineOpenChange ? (
          <DocumentOutlinePanel
            open={outlineOpen}
            items={outlineItems}
            activeId={activeOutlineId}
            pinned={outlinePinned}
            effects={uiEffects}
            onPinnedChange={onOutlinePinnedChange}
            onSelectItem={(item) => onSelectOutlineItem?.(item)}
            onClose={() => onOutlineOpenChange(false)}
          />
        ) : null}
      </div>

      {overlays}
      <FileDropOverlay open={Boolean(fileDropActive)} fileHint={fileDropHint} />
    </main>
  );
}
