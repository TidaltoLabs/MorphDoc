import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  type RefObject
} from "react";
import {
  Badge,
  Button,
  IconButton,
  IconChevronLeft,
  IconChevronRight,
  IconCursorSelect,
  IconFrontMatter,
  IconHand,
  IconMinus,
  IconPlus,
  IconSliders,
  SegmentedControl,
  Select,
  type SelectOption,
  type SelectOptionGroup
} from "../primitives";

/** 预览模式：快速分页 / 精确 Chromium PDF / 连续长页。 */
export type PreviewMode = "quick" | "precise" | "continuous";

/** 预览交互工具：选择工具（文本选择/点击链接）或手型工具（拖拽平移画布）。 */
export type PreviewToolMode = "select" | "hand";

/**
 * 计算让纸张保持居中（或按既定中心偏移量保持相对居中）的横向滚动位置。
 * @param scrollWidth 滚动容器总内容宽度
 * @param clientWidth 滚动容器可视区域宽度
 * @param centerOffset 用户偏离中线的像素偏移（默认 0 即纸张中线严格对齐视窗中线）
 */
export function computeCenteredScrollLeft(
  scrollWidth: number,
  clientWidth: number,
  centerOffset = 0
): number {
  if (
    !Number.isFinite(scrollWidth) ||
    !Number.isFinite(clientWidth) ||
    scrollWidth <= clientWidth
  ) {
    return 0;
  }
  const maxScrollLeft = scrollWidth - clientWidth;
  const target = maxScrollLeft / 2 + (Number.isFinite(centerOffset) ? centerOffset : 0);
  return Math.max(0, Math.min(maxScrollLeft, Math.round(target)));
}

export interface PreviewThemeOption {
  id: string;
  name: string;
  source?: "bundled" | "local" | undefined;
  /** 该主题是否支持独立封面页展示 */
  supportsCover?: boolean | undefined;
}

export interface PreviewThemeGroup {
  category: string;
  label: string;
  themes: PreviewThemeOption[];
}

export interface PreviewStageProps {
  /** 保留兼容：文档标题用于无障碍说明 */
  documentTitle?: string | undefined;
  /** 预览模式 */
  previewMode: PreviewMode;
  onPreviewModeChange: (mode: PreviewMode) => void;
  /** 是否正在生成精确 PDF */
  preciseBusy?: boolean | undefined;
  /** 主题分组与当前主题 ID */
  themeId: string;
  themeGroups: PreviewThemeGroup[];
  onThemeChange: (themeId: string) => void;
  /** 可选：是否开启封面页（仅当所选主题 `supportsCover === true` 时在底部指挥条显现开关） */
  coverEnabled?: boolean | undefined;
  /** 可选：切换封面页开关回调 */
  onCoverEnabledChange?: ((enabled: boolean) => void) | undefined;
  /** 页码与缩放状态 */
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  zoomPercent: number;
  onZoomChange: (zoomPercent: number) => void;
  /** 可选：从底部悬浮胶囊快速打开排版与导出设置 */
  onOpenSettings?: (() => void) | undefined;
  /** 渲染状态：正常 / 生成中 / 未生成精确预览 / 错误 */
  stageState?: "ready" | "loading-precise" | "needs-precise" | "error" | undefined;
  errorMessage?: string | undefined;
  onRequestPreciseGenerate?: (() => void) | undefined;
  /** 可选：外部注入滚动容器引用（供滚动同步与页码探测复用） */
  scrollContainerRef?: RefObject<HTMLDivElement | null> | undefined;
  /** 可选：滚动容器滚动回调 */
  onScroll?: (() => void) | undefined;
  /** 可选：跳过内建固定宽度纸张与二次 scale，由调用方直接渲染自控尺寸纸张内容 */
  rawContent?: boolean | undefined;
  /** 可选：演示纸张物理像素宽度（96dpi 下默认 A4 794px；仅 rawContent=false 时生效，绝不随容器缩小） */
  paperWidthPx?: number | undefined;
  /** 可选：外部（如 iframe 内手势）触发缩放 HUD 亮起的递增版本号 */
  zoomHudTrigger?: number | undefined;
  /** 可选：预览区交互工具（select 选择工具 / hand 手型工具，默认 select） */
  toolMode?: PreviewToolMode | undefined;
  /** 可选：交互工具切换回调 */
  onToolModeChange?: ((mode: PreviewToolMode) => void) | undefined;
  /** 纸张内容插槽（真实业务中为 iframe / PrecisePdfPreview） */
  children?: ReactNode | undefined;
}

/** PreviewFloatingBar 扩展交互工具状态。 */
interface PreviewFloatingBarProps
  extends Pick<
    PreviewStageProps,
    | "previewMode"
    | "onPreviewModeChange"
    | "preciseBusy"
    | "themeId"
    | "themeGroups"
    | "onThemeChange"
    | "coverEnabled"
    | "onCoverEnabledChange"
    | "currentPage"
    | "totalPages"
    | "onPageChange"
    | "zoomPercent"
    | "onZoomChange"
    | "onOpenSettings"
  > {
  toolMode: PreviewToolMode;
  onToolModeChange: (mode: PreviewToolMode) => void;
}

const zoomPresets = [50, 75, 90, 100, 125, 150, 200];

/**
 * 底部居中悬浮指挥胶囊（Bottom Studio Dock）：
 * 一站式集成主题快切、预览模式、页码跳转、缩放与排版设置，彻底解放顶部空间。
 */
export function PreviewFloatingBar({
  previewMode,
  onPreviewModeChange,
  preciseBusy = false,
  themeId,
  themeGroups,
  onThemeChange,
  coverEnabled = true,
  onCoverEnabledChange,
  currentPage,
  totalPages,
  onPageChange,
  zoomPercent,
  onZoomChange,
  toolMode,
  onToolModeChange,
  onOpenSettings
}: PreviewFloatingBarProps) {
  const [draftPage, setDraftPage] = useState(String(currentPage));

  useEffect(() => {
    setDraftPage(String(currentPage));
  }, [currentPage]);

  const selectedTheme = themeGroups
    .flatMap((group) => group.themes)
    .find((item) => item.id === themeId);

  const themeSelectGroups: SelectOptionGroup[] =
    themeGroups.length === 0
      ? [
          {
            label: "主题",
            options: [{ value: themeId, label: "加载主题…" }]
          }
        ]
      : themeGroups.map((group) => ({
          label: group.label,
          options: group.themes.map((theme) => ({
            value: theme.id,
            label: theme.name,
            badge: theme.source === "local" ? "本地" : undefined
          }))
        }));

  const zoomOptions: SelectOption[] = [
    ...(zoomPresets.includes(zoomPercent)
      ? []
      : [{ value: String(zoomPercent), label: `${zoomPercent}%` }]),
    ...zoomPresets.map((preset) => ({
      value: String(preset),
      label: `${preset}%`
    }))
  ];

  const commitPage = () => {
    const parsed = Number.parseInt(draftPage, 10);
    if (Number.isFinite(parsed) && totalPages > 0) {
      const clamped = Math.max(1, Math.min(totalPages, parsed));
      onPageChange(clamped);
      setDraftPage(String(clamped));
    } else {
      setDraftPage(String(currentPage));
    }
  };

  return (
    <div className="md-ui-studio-dock" aria-label="预览悬浮指挥条">
      {/* 主题快切（自研高透下拉，向上展开且单行紧凑） */}
      <div className="md-ui-studio-dock__theme">
        <Select
          ariaLabel="预览主题"
          density="sm"
          variant="ghost"
          placement="top"
          popoverMinWidth={210}
          value={themeId}
          groups={themeSelectGroups}
          onChange={onThemeChange}
        />
        {selectedTheme?.source === "local" ? (
          <Badge tone="accent">本地</Badge>
        ) : null}
      </div>

      {selectedTheme?.supportsCover && onCoverEnabledChange ? (
        <button
          type="button"
          className={`md-ui-studio-dock__cover-toggle${coverEnabled ? " is-active" : ""}`}
          aria-pressed={Boolean(coverEnabled)}
          aria-label={coverEnabled ? "关闭封面页" : "开启封面页"}
          title={
            coverEnabled
              ? "当前主题已开启独立封面页（点击关闭）"
              : "当前主题支持独立封面页（点击开启）"
          }
          onClick={() => onCoverEnabledChange(!coverEnabled)}
        >
          <IconFrontMatter size={13} />
          <span>封面</span>
        </button>
      ) : null}

      <span className="md-ui-studio-dock__divider" aria-hidden="true" />

      {/* 预览模式 */}
      <SegmentedControl<PreviewMode>
        ariaLabel="预览模式"
        value={previewMode}
        onChange={onPreviewModeChange}
        options={[
          { value: "quick", label: "快速" },
          { value: "precise", label: "精确", disabled: Boolean(preciseBusy) },
          { value: "continuous", label: "连续" }
        ]}
      />

      {totalPages > 0 ? (
        <>
          <span className="md-ui-studio-dock__divider" aria-hidden="true" />
          <div className="md-ui-studio-dock__group" aria-label="页码跳转">
            <button
              type="button"
              className="md-ui-studio-dock__icon-btn"
              aria-label="上一页"
              disabled={currentPage <= 1}
              onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            >
              <IconChevronLeft size={13} />
            </button>
            <span className="md-ui-studio-dock__page md-ui-tabular">
              <input
                type="text"
                inputMode="numeric"
                aria-label="当前页码"
                value={draftPage}
                onFocus={(event) => event.currentTarget.select()}
                onChange={(event) => setDraftPage(event.target.value)}
                onBlur={commitPage}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    commitPage();
                  }
                }}
              />
              <span>/ {totalPages}</span>
            </span>
            <button
              type="button"
              className="md-ui-studio-dock__icon-btn"
              aria-label="下一页"
              disabled={currentPage >= totalPages}
              onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            >
              <IconChevronRight size={13} />
            </button>
          </div>
        </>
      ) : null}

      <span className="md-ui-studio-dock__divider" aria-hidden="true" />

      {/* 缩放控制 */}
      <div className="md-ui-studio-dock__group" aria-label="缩放比例">
        <button
          type="button"
          className="md-ui-studio-dock__icon-btn"
          aria-label="缩小预览"
          disabled={zoomPercent <= 50}
          onClick={() => onZoomChange(Math.max(50, zoomPercent - 10))}
        >
          <IconMinus size={13} />
        </button>
        <Select
          ariaLabel="预览缩放比例"
          density="sm"
          variant="ghost"
          placement="top"
          popoverMinWidth={88}
          value={String(zoomPercent)}
          options={zoomOptions}
          onChange={(next) => onZoomChange(Number(next))}
          className="md-ui-studio-dock__zoom-select"
        />
        <button
          type="button"
          className="md-ui-studio-dock__icon-btn"
          aria-label="放大预览"
          disabled={zoomPercent >= 200}
          onClick={() => onZoomChange(Math.min(200, zoomPercent + 10))}
        >
          <IconPlus size={13} />
        </button>
      </div>

      <span className="md-ui-studio-dock__divider" aria-hidden="true" />

      {/* 选择工具 / 手型工具切换 */}
      <div
        className="md-ui-studio-dock__tool-group"
        role="group"
        aria-label="预览交互工具"
      >
        <button
          type="button"
          className={`md-ui-studio-dock__tool-btn${toolMode === "select" ? " is-active" : ""}`}
          aria-label="选择工具"
          aria-pressed={toolMode === "select"}
          title="选择工具：划选文本与点击链接"
          onClick={() => onToolModeChange("select")}
        >
          <IconCursorSelect size={13} />
        </button>
        <button
          type="button"
          className={`md-ui-studio-dock__tool-btn${toolMode === "hand" ? " is-active" : ""}`}
          aria-label="手型工具"
          aria-pressed={toolMode === "hand"}
          title="手型工具：按住左键拖拽平移画布"
          onClick={() => onToolModeChange("hand")}
        >
          <IconHand size={13} />
        </button>
      </div>

      {onOpenSettings ? (
        <>
          <span className="md-ui-studio-dock__divider" aria-hidden="true" />
          <IconButton
            label="打开排版与导出设置"
            icon={<IconSliders size={14} />}
            onClick={onOpenSettings}
          />
        </>
      ) : null}
    </div>
  );
}

/**
 * 画卷居正案几预览舞台：
 * - 无顶部二级栏遮挡，纸张始终维持设定物理尺寸（缩窄视窗仅触发横向滚动，且保持纸张中线对齐视窗中线）；
 * - 提供与 PDF 阅读器一致的「选择工具 / 手型工具」双态切换：选择工具专注正文选词与点击，手型工具支持全局拖拽平移；
 * - 原生支持触摸板双指捏合（Ctrl+Wheel）与 Ctrl/⌘ + 鼠标滚轮直控缩放。
 */
export function PreviewStage({
  documentTitle,
  previewMode,
  onPreviewModeChange,
  preciseBusy = false,
  themeId,
  themeGroups,
  onThemeChange,
  coverEnabled = true,
  onCoverEnabledChange,
  currentPage,
  totalPages,
  onPageChange,
  zoomPercent,
  onZoomChange,
  onOpenSettings,
  stageState = "ready",
  errorMessage,
  onRequestPreciseGenerate,
  scrollContainerRef,
  onScroll,
  rawContent = false,
  paperWidthPx = 794,
  zoomHudTrigger,
  toolMode,
  onToolModeChange,
  children
}: PreviewStageProps) {
  const internalScrollRef = useRef<HTMLDivElement | null>(null);
  const externalScrollRef = useRef(scrollContainerRef);
  const zoomRef = useRef(zoomPercent);
  const onZoomChangeRef = useRef(onZoomChange);
  const hudTimerRef = useRef<number | null>(null);
  const centerOffsetRef = useRef(0);
  const lastSizeRef = useRef({ clientWidth: 0, scrollWidth: 0 });
  const programmaticScrollRef = useRef(false);
  const panSessionRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startScrollLeft: number;
    startScrollTop: number;
  } | null>(null);
  const [gestureZoomActive, setGestureZoomActive] = useState(false);
  const [internalToolMode, setInternalToolMode] =
    useState<PreviewToolMode>("select");
  const [panning, setPanning] = useState(false);

  const effectiveToolMode = toolMode ?? internalToolMode;
  const handleToolModeChange = useCallback(
    (nextMode: PreviewToolMode) => {
      if (toolMode === undefined) {
        setInternalToolMode(nextMode);
      }
      onToolModeChange?.(nextMode);
    },
    [onToolModeChange, toolMode]
  );

  externalScrollRef.current = scrollContainerRef;
  zoomRef.current = zoomPercent;
  onZoomChangeRef.current = onZoomChange;

  const setScrollNode = useCallback((node: HTMLDivElement | null) => {
    internalScrollRef.current = node;
    if (externalScrollRef.current) {
      externalScrollRef.current.current = node;
    }
  }, []);

  const flashZoomHud = useCallback(() => {
    setGestureZoomActive(true);
    if (hudTimerRef.current !== null) {
      window.clearTimeout(hudTimerRef.current);
    }
    hudTimerRef.current = window.setTimeout(() => {
      setGestureZoomActive(false);
      hudTimerRef.current = null;
    }, 800);
  }, []);

  useEffect(() => {
    if (zoomHudTrigger !== undefined && zoomHudTrigger > 0) {
      flashZoomHud();
    }
  }, [flashZoomHud, zoomHudTrigger]);

  useEffect(() => {
    const node = internalScrollRef.current;
    if (!node) {
      return;
    }

    const handleWheel = (event: WheelEvent) => {
      // 仅拦截触摸板捏合（浏览器派发为 ctrlKey=true）或显式 Ctrl/⌘ + 滚轮缩放
      if (!event.ctrlKey && !event.metaKey) {
        return;
      }
      event.preventDefault();

      if (event.deltaY === 0) {
        return;
      }

      // 触摸板精细捏合一般 deltaY 较小，按连续比例缩放；鼠标滚轮则按 ±10% 步进
      const isFinePinch = Math.abs(event.deltaY) < 25;
      const delta = isFinePinch
        ? -event.deltaY * 1.25
        : event.deltaY < 0
          ? 10
          : -10;

      const current = zoomRef.current;
      const rawNext = Math.max(50, Math.min(200, Math.round(current + delta)));
      const nextZoom =
        rawNext === current
          ? Math.max(50, Math.min(200, current + (delta > 0 ? 1 : -1)))
          : rawNext;

      if (nextZoom !== current) {
        zoomRef.current = nextZoom;
        onZoomChangeRef.current(nextZoom);
      }

      flashZoomHud();
    };

    node.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      node.removeEventListener("wheel", handleWheel);
      if (hudTimerRef.current !== null) {
        window.clearTimeout(hudTimerRef.current);
        hudTimerRef.current = null;
      }
    };
  }, [flashZoomHud]);

  const syncCenteredScroll = useCallback(() => {
    const node = internalScrollRef.current;
    if (!node) {
      return;
    }
    const { scrollWidth, clientWidth } = node;
    lastSizeRef.current = { clientWidth, scrollWidth };
    if (scrollWidth <= clientWidth) {
      centerOffsetRef.current = 0;
      return;
    }
    const targetLeft = computeCenteredScrollLeft(
      scrollWidth,
      clientWidth,
      centerOffsetRef.current
    );
    if (Math.abs(node.scrollLeft - targetLeft) > 1) {
      programmaticScrollRef.current = true;
      node.scrollLeft = targetLeft;
      window.requestAnimationFrame(() => {
        programmaticScrollRef.current = false;
      });
    }
  }, []);

  useLayoutEffect(() => {
    syncCenteredScroll();
  }, [paperWidthPx, previewMode, rawContent, stageState, syncCenteredScroll, zoomPercent]);

  useEffect(() => {
    const node = internalScrollRef.current;
    if (!node || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(() => {
      syncCenteredScroll();
    });
    observer.observe(node);
    const firstChild = node.firstElementChild;
    if (firstChild) {
      observer.observe(firstChild);
    }
    return () => observer.disconnect();
  }, [syncCenteredScroll, rawContent, stageState]);

  const handleContainerScroll = useCallback(() => {
    const node = internalScrollRef.current;
    if (node && !programmaticScrollRef.current) {
      const { clientWidth, scrollWidth, scrollLeft } = node;
      if (scrollWidth <= clientWidth) {
        centerOffsetRef.current = 0;
        lastSizeRef.current = { clientWidth, scrollWidth };
      } else if (
        clientWidth === lastSizeRef.current.clientWidth &&
        scrollWidth === lastSizeRef.current.scrollWidth
      ) {
        // 仅当容器尺寸未变化时，记录用户主动横向拖动产生的中心偏移
        centerOffsetRef.current = scrollLeft - (scrollWidth - clientWidth) / 2;
      } else {
        // 容器尺寸/纸张宽度刚变化时，优先按原中心偏移校准纸张中线对齐
        syncCenteredScroll();
      }
    }
    onScroll?.();
  }, [onScroll, syncCenteredScroll]);

  const handleScrollPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const node = internalScrollRef.current;
    if (!node || effectiveToolMode !== "hand" || event.button !== 0) {
      return;
    }
    panSessionRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startScrollLeft: node.scrollLeft,
      startScrollTop: node.scrollTop
    };
    setPanning(true);
    node.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  };

  const handleScrollPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const session = panSessionRef.current;
    const node = internalScrollRef.current;
    if (!session || !node || session.pointerId !== event.pointerId) {
      return;
    }
    const nextScrollLeft = session.startScrollLeft - (event.clientX - session.startX);
    node.scrollLeft = nextScrollLeft;
    node.scrollTop = session.startScrollTop - (event.clientY - session.startY);
    if (node.scrollWidth > node.clientWidth) {
      centerOffsetRef.current =
        node.scrollLeft - (node.scrollWidth - node.clientWidth) / 2;
    }
  };

  const handleScrollPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    const session = panSessionRef.current;
    if (!session || session.pointerId !== event.pointerId) {
      return;
    }
    panSessionRef.current = null;
    setPanning(false);
    internalScrollRef.current?.releasePointerCapture?.(event.pointerId);
  };

  const scale = zoomPercent / 100;
  const naturalPaperWidth = Math.max(320, Math.round(paperWidthPx));
  const scaledPaperWidth = naturalPaperWidth * scale;

  return (
    <section
      className="md-ui-preview-stage"
      aria-label={documentTitle ? `文档预览：${documentTitle}` : "文档预览"}
    >
      <div className="md-ui-preview-stage__desk">
        {/* 手势缩放水滴百分比浮标 */}
        <div
          className={`md-ui-zoom-hud md-ui-tabular${gestureZoomActive ? " is-visible" : ""}`}
          aria-live="polite"
        >
          {zoomPercent}%
        </div>

        <div
          ref={setScrollNode}
          className={[
            "md-ui-preview-stage__scroll",
            effectiveToolMode === "hand" ? "is-hand-tool" : "is-select-tool",
            panning ? "is-panning" : ""
          ]
            .filter(Boolean)
            .join(" ")}
          data-tool-mode={effectiveToolMode}
          onScroll={handleContainerScroll}
          onPointerDown={handleScrollPointerDown}
          onPointerMove={handleScrollPointerMove}
          onPointerUp={handleScrollPointerEnd}
          onPointerCancel={handleScrollPointerEnd}
        >
          {stageState === "loading-precise" ? (
            <div className="md-ui-stage-empty">
              <span className="md-ui-spinner" />
              <p>正在使用固定版本 Chromium 生成精确预览…</p>
            </div>
          ) : stageState === "needs-precise" ? (
            <div className="md-ui-stage-empty">
              <p>当前内容尚未生成精确预览</p>
              <Button
                variant="primary"
                size="sm"
                onClick={onRequestPreciseGenerate}
              >
                生成精确预览
              </Button>
            </div>
          ) : stageState === "error" ? (
            <div className="md-ui-stage-empty is-error">
              <p>
                {errorMessage ||
                  "预览渲染出现异常，请检查 Markdown 语法或图表配置。"}
              </p>
            </div>
          ) : rawContent ? (
            children
          ) : (
            <div
              className="md-ui-paper-sheet-frame"
              style={{
                width: `${scaledPaperWidth}px`,
                minWidth: `${scaledPaperWidth}px`
              }}
            >
              <div
                className={[
                  "md-ui-paper-sheet",
                  previewMode === "continuous" ? "is-continuous" : "",
                  gestureZoomActive ? "is-gesture-zooming" : ""
                ]
                  .filter(Boolean)
                  .join(" ")}
                style={
                  {
                    "--md-ui-paper-width": `${naturalPaperWidth}px`,
                    transform: `scale(${scale})`,
                    transformOrigin: "top left"
                  } as CSSProperties
                }
              >
                {children}
              </div>
            </div>
          )}
        </div>

        <div className="md-ui-preview-stage__floating">
          <PreviewFloatingBar
            previewMode={previewMode}
            onPreviewModeChange={onPreviewModeChange}
            preciseBusy={preciseBusy}
            themeId={themeId}
            themeGroups={themeGroups}
            onThemeChange={onThemeChange}
            coverEnabled={coverEnabled}
            onCoverEnabledChange={onCoverEnabledChange}
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={onPageChange}
            zoomPercent={zoomPercent}
            onZoomChange={onZoomChange}
            toolMode={effectiveToolMode}
            onToolModeChange={handleToolModeChange}
            onOpenSettings={onOpenSettings}
          />
        </div>
      </div>
    </section>
  );
}
