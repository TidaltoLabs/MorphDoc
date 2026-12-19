import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type {
  DocumentOutlineItem,
  UiEffectsMode
} from "@tidaltolabs/morphdoc-ui";
import type { MarkdownEditorHandle } from "../MarkdownEditor";
import { getPreviewPageScrollTop } from "../preview-page";
import {
  computeAnchoredPreviewScrollTop,
  findActiveOutlineHeadingId,
  findMarkdownLineForPreviewDoubleClick,
  getSyncedScrollTop,
  type MarkdownHeadingAnchor,
  type ScrollAnchorPair
} from "@tidaltolabs/markdown-document/source";

export type OutlinePreviewMode = "quick" | "continuous" | "precise";

export interface MeasuredPreviewHeading {
  id: string;
  top: number;
  pageNumber?: number | undefined;
}

export interface DoubleClickSourcePayload {
  headingIndex?: number | undefined;
  textSnippet: string;
}

export interface UsePreviewOutlineAndSyncOptions {
  previewMode: OutlinePreviewMode;
  previewZoom: number;
  editorOpen: boolean;
  setEditorOpen: (open: boolean) => void;
  scrollSyncEnabled: boolean;
  uiEffects: UiEffectsMode;
  markdown: string;
  markdownHeadings: readonly MarkdownHeadingAnchor[];
  editorRef: RefObject<MarkdownEditorHandle | null>;
  previewScrollRef: RefObject<HTMLDivElement | null>;
  previewFrameRef: RefObject<HTMLIFrameElement | null>;
  onNavigatePrecisePage: (pageNumber: number) => void;
  onSyncQuickPageNumber: (pageNumber: number) => void;
  onUpdatePreviewCurrentPage: () => void;
  onSetStatus: (status: string) => void;
}

const PREVIEW_DOC_SELECTOR = ':is(#write, [data-paging-document], [data-id="write"])';

/**
 * 预览大纲测量、目录平滑跳转（防编辑器回弹）、双向/单向滚动同步与预览双击定位 Hook。
 */
export function usePreviewOutlineAndSync(
  options: UsePreviewOutlineAndSyncOptions
) {
  const [activeOutlineId, setActiveOutlineId] = useState<string | undefined>();
  const [previewHeadingPages, setPreviewHeadingPages] = useState<
    Record<string, number>
  >({});

  // 记录最新的响应式依赖到 Ref，保证异步滚动、iframe postMessage 与定时器永不读取陈旧闭包
  const optionsRef = useRef(options);
  optionsRef.current = options;

  /** 大纲主动点击跳转后短时屏蔽由 editorRef.scrollToLine 触发的 onScroll 回弹 */
  const suppressEditorSyncUntilRef = useRef(0);
  const syncRafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (syncRafRef.current !== null) {
        window.cancelAnimationFrame(syncRafRef.current);
      }
    };
  }, []);

  const getPreviewScroller = useCallback((): HTMLElement | null => {
    const previewScroller = optionsRef.current.previewScrollRef.current;
    if (!previewScroller) {
      return (document.scrollingElement as HTMLElement | null) || null;
    }
    return previewScroller.scrollHeight > previewScroller.clientHeight + 1
      ? previewScroller
      : ((document.scrollingElement as HTMLElement | null) || previewScroller);
  }, []);

  /** 动态读取 iframe 内部坐标到外层滚动容器像素坐标的缩放比 */
  const resolvePreviewScale = useCallback((): number => {
    const iframe = optionsRef.current.previewFrameRef.current;
    if (iframe) {
      const logicalWidth = iframe.offsetWidth || iframe.clientWidth;
      const renderedWidth = iframe.getBoundingClientRect().width;
      if (logicalWidth > 0 && renderedWidth > 0) {
        return renderedWidth / logicalWidth;
      }
    }
    return Math.max(0.25, optionsRef.current.previewZoom / 100);
  }, []);

  /**
   * 测量预览 iframe 内全部正文标题相对外层滚动容器的真实像素偏移，
   * 兼容 Paged.js 分页重复标记、隐藏空壳节点及模糊文本配对。
   */
  const measurePreviewHeadings = useCallback((): MeasuredPreviewHeading[] => {
    const frame = optionsRef.current.previewFrameRef.current;
    const frameDocument = frame?.contentDocument;
    const scrollElement = getPreviewScroller();
    const { markdownHeadings, previewMode } = optionsRef.current;
    if (
      !frame ||
      !frameDocument ||
      !scrollElement ||
      markdownHeadings.length === 0
    ) {
      return [];
    }

    const scrollerViewportTop =
      scrollElement === document.scrollingElement
        ? 0
        : scrollElement.getBoundingClientRect().top;
    const frameRect = frame.getBoundingClientRect();
    const frameViewportTop = frameRect.top;
    const scale = resolvePreviewScale();

    const rawDomHeadings = Array.from(
      frameDocument.querySelectorAll<HTMLElement>(
        `${PREVIEW_DOC_SELECTOR} :is(h1, h2, h3, h4, h5, h6)`
      )
    ).filter(
      (element) =>
        !element.closest(
          '[data-semantic-region="cover"], [data-semantic-region="masthead"]'
        )
    );

    const hasVisibleRect = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      return r.width > 0.5 && r.height > 0.5;
    };

    // Paged.js 分页可能产生重复标题标识或隐藏空壳，优先保留拥有真实可视盒的节点
    const dedupedHeadings: HTMLElement[] = [];
    const seenHeadingIdIndex = new Map<string, number>();
    for (const element of rawDomHeadings) {
      const headingId = element.getAttribute("data-paging-heading-id");
      if (!headingId) {
        if (hasVisibleRect(element)) {
          dedupedHeadings.push(element);
        }
        continue;
      }
      const existingIndex = seenHeadingIdIndex.get(headingId);
      if (existingIndex === undefined) {
        seenHeadingIdIndex.set(headingId, dedupedHeadings.length);
        dedupedHeadings.push(element);
      } else if (
        !hasVisibleRect(dedupedHeadings[existingIndex]!) &&
        hasVisibleRect(element)
      ) {
        dedupedHeadings[existingIndex] = element;
      }
    }

    const domByPagingId = new Map<string, HTMLElement>();
    for (const element of dedupedHeadings) {
      const pid = element.getAttribute("data-paging-heading-id");
      if (pid && hasVisibleRect(element)) {
        domByPagingId.set(pid, element);
      }
    }

    const pageNodes =
      previewMode === "quick"
        ? Array.from(
            frameDocument.querySelectorAll<HTMLElement>(".pagedjs_page")
          )
        : [];
    const pageIndexMap = new Map<HTMLElement, number>();
    pageNodes.forEach((pageNode, index) => {
      pageIndexMap.set(pageNode, index + 1);
    });

    const measurements: MeasuredPreviewHeading[] = [];
    const domCursor = { value: 0 };

    const resolveDomHeadingElement = (
      index: number,
      mdHeading: MarkdownHeadingAnchor
    ): HTMLElement | undefined => {
      const byId = domByPagingId.get(mdHeading.id);
      if (byId) {
        return byId;
      }
      if (dedupedHeadings.length === markdownHeadings.length) {
        const direct = dedupedHeadings[index];
        if (direct && hasVisibleRect(direct)) {
          return direct;
        }
      }
      const normalizedMd = mdHeading.text
        .replace(/\s+/gu, " ")
        .trim()
        .toLowerCase();
      for (
        let probe = domCursor.value;
        probe < dedupedHeadings.length;
        probe += 1
      ) {
        const candidate = dedupedHeadings[probe]!;
        if (!hasVisibleRect(candidate)) {
          continue;
        }
        const candidateText = (candidate.textContent ?? "")
          .replace(/\s+/gu, " ")
          .trim()
          .toLowerCase();
        if (
          candidateText === normalizedMd ||
          (normalizedMd.length >= 4 && candidateText.includes(normalizedMd)) ||
          (candidateText.length >= 4 && normalizedMd.includes(candidateText))
        ) {
          domCursor.value = probe + 1;
          return candidate;
        }
      }
      const fallback = dedupedHeadings[index];
      return fallback && hasVisibleRect(fallback) ? fallback : undefined;
    };

    for (let index = 0; index < markdownHeadings.length; index += 1) {
      const heading = markdownHeadings[index]!;
      const element = resolveDomHeadingElement(index, heading);
      if (!element) {
        continue;
      }
      const top = getPreviewPageScrollTop(
        scrollElement.scrollTop,
        frameViewportTop + element.getBoundingClientRect().top * scale,
        scrollerViewportTop
      );
      const enclosingPage = element.closest<HTMLElement>(".pagedjs_page");
      const pageNumber = enclosingPage
        ? pageIndexMap.get(enclosingPage)
        : undefined;
      measurements.push({
        id: heading.id,
        top: Math.max(0, top),
        ...(pageNumber !== undefined ? { pageNumber } : {})
      });
    }

    return measurements;
  }, [getPreviewScroller, resolvePreviewScale]);

  /** 刷新各标题页码映射供大纲角标展示 */
  const refreshOutlineMeasurements = useCallback(() => {
    const measured = measurePreviewHeadings();
    if (measured.length === 0) {
      setPreviewHeadingPages({});
      return;
    }
    const nextPages: Record<string, number> = {};
    for (const item of measured) {
      if (item.pageNumber !== undefined) {
        nextPages[item.id] = item.pageNumber;
      }
    }
    setPreviewHeadingPages(nextPages);
  }, [measurePreviewHeadings]);

  /** 根据右侧当前滚动偏移高亮所属大纲章节 */
  const updateActiveOutlineHeading = useCallback(() => {
    const scrollElement = getPreviewScroller();
    if (!scrollElement) {
      return;
    }
    const measured = measurePreviewHeadings();
    if (measured.length === 0) {
      return;
    }
    const nextActiveId = findActiveOutlineHeadingId(
      scrollElement.scrollTop,
      measured
    );
    if (nextActiveId) {
      setActiveOutlineId((current) =>
        current === nextActiveId ? current : nextActiveId
      );
    }
  }, [getPreviewScroller, measurePreviewHeadings]);

  /** 编辑区驱动预览区的锚点插值同步滚动（受 rAF 节流与大纲跳转屏蔽保护） */
  const synchronizeScrollFromEditor = useCallback(() => {
    const {
      scrollSyncEnabled,
      editorOpen,
      previewMode,
      editorRef,
      markdownHeadings,
      onUpdatePreviewCurrentPage
    } = optionsRef.current;

    if (
      !scrollSyncEnabled ||
      !editorOpen ||
      performance.now() < suppressEditorSyncUntilRef.current
    ) {
      return;
    }
    const editorHandle = editorRef.current;
    const editorScroller = editorHandle?.getScrollElement();
    const previewScroller = getPreviewScroller();
    if (!editorScroller || !previewScroller) {
      return;
    }

    if (syncRafRef.current !== null) {
      return;
    }

    syncRafRef.current = window.requestAnimationFrame(() => {
      syncRafRef.current = null;
      const latest = optionsRef.current;
      if (
        !latest.scrollSyncEnabled ||
        !latest.editorOpen ||
        performance.now() < suppressEditorSyncUntilRef.current
      ) {
        return;
      }
      if (latest.previewMode === "precise") {
        previewScroller.scrollTop = getSyncedScrollTop(
          editorScroller,
          previewScroller
        );
        latest.onUpdatePreviewCurrentPage();
        updateActiveOutlineHeading();
        return;
      }

      const view = editorHandle?.getView();
      const previewHeadings = measurePreviewHeadings();
      const previewById = new Map<string, MeasuredPreviewHeading>();
      for (const item of previewHeadings) {
        previewById.set(item.id, item);
      }

      const anchors: ScrollAnchorPair[] = [];
      if (view && previewHeadings.length > 0) {
        for (let index = 0; index < markdownHeadings.length; index += 1) {
          const mdHeading = markdownHeadings[index]!;
          const previewHeading =
            previewById.get(mdHeading.id) ?? previewHeadings[index];
          if (!previewHeading || mdHeading.from > view.state.doc.length) {
            continue;
          }
          try {
            const block = view.lineBlockAt(mdHeading.from);
            anchors.push({
              editorTop: block.top,
              previewTop: previewHeading.top
            });
          } catch {
            // 事务尚未对齐时跳过当前锚点
          }
        }
      }

      previewScroller.scrollTop = computeAnchoredPreviewScrollTop(
        editorScroller.scrollTop,
        editorScroller,
        previewScroller,
        anchors
      );
      onUpdatePreviewCurrentPage();
      updateActiveOutlineHeading();
    });
  }, [
    getPreviewScroller,
    measurePreviewHeadings,
    updateActiveOutlineHeading
  ]);

  /** 点击文档大纲条目跳转（先设抑制窗再以 y="start" 同步源码行，避免触发回弹） */
  const handleSelectOutlineItem = useCallback(
    (item: DocumentOutlineItem) => {
      const {
        previewMode,
        uiEffects,
        editorOpen,
        editorRef,
        onNavigatePrecisePage,
        onSyncQuickPageNumber,
        onUpdatePreviewCurrentPage
      } = optionsRef.current;

      setActiveOutlineId(item.id);
      suppressEditorSyncUntilRef.current = performance.now() + 480;

      if (previewMode === "precise") {
        if (item.pageNumber !== undefined) {
          onNavigatePrecisePage(item.pageNumber);
        }
      } else {
        const target = measurePreviewHeadings().find(
          (entry) => entry.id === item.id
        );
        const scrollElement = getPreviewScroller();
        if (target && scrollElement) {
          const reducedMotion =
            uiEffects === "reduced" ||
            (typeof window !== "undefined" &&
              window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ===
                true);
          const destinationTop = Math.max(0, target.top - 24);
          if (typeof scrollElement.scrollTo === "function") {
            scrollElement.scrollTo({
              top: destinationTop,
              behavior: reducedMotion ? "auto" : "smooth"
            });
          } else {
            scrollElement.scrollTop = destinationTop;
          }
          if (previewMode === "quick" && target.pageNumber !== undefined) {
            onSyncQuickPageNumber(target.pageNumber);
          }
          window.requestAnimationFrame(onUpdatePreviewCurrentPage);
        } else if (previewMode === "quick" && item.pageNumber !== undefined) {
          onNavigatePrecisePage(item.pageNumber);
        }
      }

      if (editorOpen && item.sourceLine) {
        editorRef.current?.scrollToLine(item.sourceLine, {
          focus: false,
          y: "start"
        });
      }
    },
    [getPreviewScroller, measurePreviewHeadings]
  );

  /** 预览正文双击反查并定位源码行 */
  const handleDoubleClickSource = useCallback(
    (payload: DoubleClickSourcePayload) => {
      const { markdown, editorRef, setEditorOpen, onSetStatus } =
        optionsRef.current;
      const matchedLine = findMarkdownLineForPreviewDoubleClick(
        markdown,
        payload
      );
      if (!matchedLine) {
        return;
      }
      suppressEditorSyncUntilRef.current = 0;
      setEditorOpen(true);
      window.requestAnimationFrame(() => {
        editorRef.current?.scrollToLine(matchedLine, {
          focus: true,
          y: "center"
        });
      });
      onSetStatus(`已定位至源码第 ${matchedLine} 行`);
    },
    []
  );

  return {
    activeOutlineId,
    setActiveOutlineId,
    previewHeadingPages,
    getPreviewScroller,
    measurePreviewHeadings,
    refreshOutlineMeasurements,
    updateActiveOutlineHeading,
    synchronizeScrollFromEditor,
    handleSelectOutlineItem,
    handleDoubleClickSource
  };
}
