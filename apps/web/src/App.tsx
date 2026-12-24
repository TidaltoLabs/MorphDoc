import {
  type CSSProperties,
  type ChangeEvent,
  lazy,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import type { EditorView } from "@codemirror/view";
import {
  createPagedDocumentPayload,
  getPaperDimensionsMm,
  millimetersToCssPixels,
  type ExportConfig
} from "@tidaltolabs/markdown-document/config";
import type { DocxCapability } from "@tidaltolabs/markdown-docx/config";
import {
  AssetExportDialog,
  DocumentActionDialog,
  ExportSettingsDrawer,
  ExportToast,
  HostPlatformProvider,
  MarkdownToolbar,
  PreviewMediaContextMenu,
  PrintDialog,
  VisualBlockStudioDialog,
  WorkspaceShell,
  buildPrintPageRanges,
  type AssetExportOptions,
  type DocumentOutlineItem,
  type EditorFenceBlockItem,
  type ExportToastState,
  type HostPlatform,
  type PreviewMode,
  type PreviewThemeGroup,
  type PrintJobOptions,
  type PrintPageThumbnail,
  type PrintPrinterInfo,
  type StudioPreviewContext,
  type TitlebarExportCommand,
  type TitlebarSampleGroup,
  type UiEffectsMode,
  type UiTheme,
  type VisualStudioKind
} from "@tidaltolabs/morphdoc-ui";
import {
  loadExportConfig,
  resetExportConfig,
  saveExportConfig
} from "./export-settings";
import {
  applyUiSettingsToExportConfig,
  exportConfigToUiSettings
} from "./export-settings-adapter";
import {
  createPagedPreviewRenderRequest,
  isPagedPreviewFrameMessage,
  type PagedPreviewPayload
} from "./preview-protocol";
import {
  getNearestPageNumber,
  getPreviewPageScrollTop
} from "./preview-page";
import {
  createPdfExportCacheKey,
  downloadPdf,
  getCachedPdfExport,
  getOrRequestPdfExport,
  requestDesktopPdfExport,
  type CachedPdfExport,
  type PdfExportRequest
} from "./pdf-export";
import { executeWebDirectPrint } from "./direct-print";
import { renderPdfBlobThumbnails } from "./pdf-thumbnails";
import {
  cleanDesktopIpcError,
  formatUnsupportedDropDetail,
  hasDraggedFiles,
  pickDroppedMarkdownFile
} from "./file-drop";
import {
  HIDE_COVER_EXTRA_CSS,
  themeSupportsCover
} from "./application-backend";
import { SvgBlobPreview } from "./SvgBlobPreview";
import { usePastedImageResources } from "./hooks/usePastedImageResources";
import { usePreviewMediaExport } from "./hooks/usePreviewMediaExport";
import { usePreviewOutlineAndSync } from "./hooks/usePreviewOutlineAndSync";
import { useVisualBlockStudio } from "./hooks/useVisualBlockStudio";
import { extractMarkdownHeadings } from "@tidaltolabs/markdown-document/source";
import { stripHtmlToPlainText } from "@tidaltolabs/markdown-html";
import {
  computeMarkdownStats,
  extractEditableBlocks,
  toEditorFenceBlockItems
} from "@tidaltolabs/markdown-document/source";
import { StudioLivePreview } from "./studio-preview-renderer";
import {
  loadPreviewZoom,
  savePreviewZoom
} from "./preview-zoom";
import {
  loadEditorWidthRatio,
  loadUiEffects,
  loadUiTheme,
  saveEditorWidthRatio,
  saveUiEffects,
  saveUiTheme
} from "./ui-preferences";
import { useMarkdownRender } from "./use-markdown-render";
import {
  createMarkdownFileName,
  downloadMarkdown,
  ensureMarkdownFileName
} from "./document-file";
import { resolveWebDocumentLinkAction } from "./document-link";
import {
  type ThemeSummary,
  useThemeResources
} from "./use-theme-resources";
import { sampleMarkdown } from "./sample-markdown";
import { groupThemesByCategory } from "./theme-groups";
import { getBuiltinThemeSample } from "./builtin-theme-samples";
import {
  builtinTutorials,
  type BuiltinTutorial
} from "./builtin-tutorials";
import { getDocumentShortcut } from "./document-shortcuts";
import {
  applyThemeDefaults,
  selectTheme
} from "./theme-margins";
import {
  MarkdownEditor,
  type MarkdownEditorHandle
} from "./MarkdownEditor";
import {
  executeMarkdownEditorCommand,
  getActiveToolbarState,
  getMarkdownEditorCommand,
  insertMarkdownTable
} from "./markdown-editor-commands";
import {
  createDocxDiagnosticsMessage,
  downloadDocx,
  getDocxCapability,
  requestDesktopDocxExport,
  requestDocxExport
} from "./docx-export";

const PrecisePdfPreview = lazy(async () => {
  const module = await import("./PrecisePdfPreview");
  return { default: module.PrecisePdfPreview };
});

type DocumentKind = "sample" | "new" | "file";
type PendingDocumentAction =
  | {
      type: "new-current";
    }
  | {
      type: "open-dropped";
      file: File;
      desktopPath?: string | undefined;
    }
  | {
      type: "close";
      systemRequest: boolean;
    };
type DocumentDialogState =
  | {
      type: "new-location";
    }
  | {
      type: "unsaved";
      action: PendingDocumentAction;
    };

const startsWithBlankMarkdown =
  Boolean(window.morphDocDesktop) &&
  new URLSearchParams(window.location.search).get("new") === "1";
const initialMarkdown = startsWithBlankMarkdown ? "" : sampleMarkdown;
const initialFileName = startsWithBlankMarkdown ? "" : "示例文档.md";
const initialDocumentKind: DocumentKind = startsWithBlankMarkdown
  ? "new"
  : "sample";

const toolbarCommandIds = [
  "undo",
  "redo",
  "bold",
  "italic",
  "strikethrough",
  "inline-code",
  "code-block",
  "quote",
  "unordered-list",
  "ordered-list",
  "task-list",
  "link",
  "image",
  "table",
  "horizontal-rule"
] as const;

function resolveInitialHostPlatform(): HostPlatform {
  const bridge = window.morphDocDesktop;
  if (!bridge) {
    return "web";
  }
  if (bridge.platform === "darwin") {
    return "macos";
  }
  if (bridge.platform === "win32") {
    return "windows";
  }
  if (bridge.platform === "linux") {
    return "web";
  }
  const userAgent =
    typeof navigator !== "undefined" ? navigator.userAgent : "";
  if (/Macintosh|Mac OS X/i.test(userAgent)) {
    return "macos";
  }
  if (/Windows/i.test(userAgent)) {
    return "windows";
  }
  return "web";
}

function clampZoomPercent(current: number, deltaY: number): number {
  const isFinePinch = Math.abs(deltaY) < 25;
  const delta = isFinePinch ? -deltaY * 1.25 : deltaY < 0 ? 10 : -10;
  const rawNext = Math.max(50, Math.min(200, Math.round(current + delta)));
  return rawNext === current
    ? Math.max(50, Math.min(200, current + (delta > 0 ? 1 : -1)))
    : rawNext;
}

export function App() {
  const hostPlatform = useMemo(resolveInitialHostPlatform, []);
  const [markdown, setMarkdown] = useState(initialMarkdown);
  const [editorDocumentVersion, setEditorDocumentVersion] = useState(0);
  const [editorView, setEditorView] = useState<EditorView | null>(null);
  const [editorStateVersion, setEditorStateVersion] = useState(0);
  const [editorOpen, setEditorOpen] = useState(startsWithBlankMarkdown);
  const [editorWidthRatio, setEditorWidthRatio] =
    useState<number>(loadEditorWidthRatio);
  const [windowMaximized, setWindowMaximized] = useState(false);
  const [uiTheme, setUiTheme] = useState<UiTheme>(loadUiTheme);
  const [uiEffects, setUiEffects] = useState<UiEffectsMode>(loadUiEffects);
  const [fileName, setFileName] = useState(initialFileName);
  const [documentKind, setDocumentKind] =
    useState<DocumentKind>(initialDocumentKind);
  const [savedMarkdown, setSavedMarkdown] = useState(initialMarkdown);
  const [exportConfig, setExportConfig] =
    useState<ExportConfig>(loadExportConfig);
  const [echartsThemes, setEchartsThemes] = useState<
    Array<{ id: string; label: string }>
  >([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [documentDialog, setDocumentDialog] =
    useState<DocumentDialogState>();
  const [documentActionBusy, setDocumentActionBusy] = useState(false);
  const [themeRefreshKey, setThemeRefreshKey] = useState(0);
  const [status, setStatus] = useState("正在准备预览…");
  const [appError, setAppError] = useState("");
  const [echartsError, setEChartsError] = useState("");
  const [mermaidError, setMermaidError] = useState("");
  const [paginationError, setPaginationError] = useState("");
  const [pdfError, setPdfError] = useState("");
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [printDialogOpen, setPrintDialogOpen] = useState(false);
  const [printPrinters, setPrintPrinters] = useState<PrintPrinterInfo[]>([]);
  const [printersLoading, setPrintersLoading] = useState(false);
  const [printThumbnails, setPrintThumbnails] = useState<PrintPageThumbnail[]>(
    []
  );
  const [printThumbnailsLoading, setPrintThumbnailsLoading] = useState(false);
  const [printDialogError, setPrintDialogError] = useState("");
  const [fileDropActive, setFileDropActive] = useState(false);
  const [fileDropHint, setFileDropHint] = useState<string | undefined>(
    undefined
  );
  const [docxCapability, setDocxCapability] =
    useState<DocxCapability>();
  const [docxCapabilityError, setDocxCapabilityError] = useState("");
  const [exportToast, setExportToast] = useState<ExportToastState | null>(
    null
  );
  const [previewMode, setPreviewMode] = useState<PreviewMode>("quick");
  const [previewZoom, setPreviewZoom] = useState(loadPreviewZoom);
  const [zoomHudTrigger, setZoomHudTrigger] = useState(0);
  const [pdfCache, setPdfCache] = useState<CachedPdfExport>();
  const [previewFrameReady, setPreviewFrameReady] = useState(false);
  const [quickPreviewContentHeight, setQuickPreviewContentHeight] =
    useState<number>();
  const [previewPagination, setPreviewPagination] = useState({
    current: 0,
    total: 0
  });
  const [scrollSyncEnabled, setScrollSyncEnabled] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [outlinePinned, setOutlinePinned] = useState(false);
  const [fenceNavigatorPinned, setFenceNavigatorPinned] = useState(false);
  const [coverEnabled, setCoverEnabled] = useState(true);

  const editorRef = useRef<MarkdownEditorHandle>(null);
  const markdownFileInputRef = useRef<HTMLInputElement>(null);
  const previewScrollRef = useRef<HTMLDivElement>(null);
  const previewFrameRef = useRef<HTMLIFrameElement>(null);
  const previewRequestIdRef = useRef(0);
  const pdfRequestKeyRef = useRef("");
  const previewModeRef = useRef<PreviewMode>("quick");
  const scrollSyncEnabledRef = useRef(false);
  const editorOpenRef = useRef(editorOpen);
  const previewScaleRef = useRef(1);
  const documentDirty = markdown !== savedMarkdown;
  const documentDirtyRef = useRef(documentDirty);
  const themeRefreshTargetRef = useRef<number | undefined>(undefined);
  const printHandlerRef = useRef<() => Promise<void>>(async () => undefined);
  const printThumbnailAbortRef = useRef<AbortController | null>(null);
  const dragDepthRef = useRef(0);
  const fileDropActiveRef = useRef(false);
  const dropHandlerRef = useRef<
    (files: FileList | readonly File[] | null | undefined) => Promise<void>
  >(async () => undefined);
  const previewCallbacksRef = useRef({
    dismissMediaOverlays: () => undefined as void,
    doubleClickSync: (_payload: {
      headingIndex?: number | undefined;
      textSnippet: string;
    }) => undefined as void,
    openMediaContextMenu: (_msg: {
      kind: "mermaid" | "echarts" | "image";
      clientX: number;
      clientY: number;
      fenceIndex?: number | undefined;
      title?: string | undefined;
      alt?: string | undefined;
      src?: string | undefined;
      svgMarkup?: string | undefined;
    }) => undefined as void,
    refreshOutlineMeasurements: () => undefined as void,
    synchronizeScrollFromEditor: () => undefined as void,
    updatePreviewCurrentPage: () => undefined as void,
    updateActiveOutlineHeading: () => undefined as void
  });
  documentDirtyRef.current = documentDirty;
  scrollSyncEnabledRef.current = scrollSyncEnabled;
  editorOpenRef.current = editorOpen;

  const activateFileDrop = useCallback((itemCount = 0) => {
    fileDropActiveRef.current = true;
    setFileDropActive(true);
    setFileDropHint(
      itemCount > 1
        ? `检测到 ${itemCount} 个拖入项目，将打开第一个 .md / .markdown 文件`
        : undefined
    );
  }, []);

  const resetFileDrop = useCallback(() => {
    dragDepthRef.current = 0;
    fileDropActiveRef.current = false;
    setFileDropActive(false);
    setFileDropHint(undefined);
  }, []);

  const dismissExportToast = useCallback(
    () => setExportToast(null),
    []
  );

  const showMediaErrorToast = useCallback((title: string, detail: string) => {
    setExportToast({
      status: "error",
      title,
      detail
    });
  }, []);

  const {
    pastedResources,
    clearPastedResources,
    handlePasteImage
  } = usePastedImageResources({
    documentKind,
    onSetStatus: setStatus,
    onShowErrorToast: showMediaErrorToast
  });

  const deferredMarkdown = useDeferredValue(markdown);
  const markdownHeadings = useMemo(
    () =>
      extractMarkdownHeadings(deferredMarkdown).map((heading) => {
        const cleanText = stripHtmlToPlainText(heading.text);
        return cleanText && cleanText !== heading.text
          ? { ...heading, text: cleanText }
          : heading;
      }),
    [deferredMarkdown]
  );
  const editableBlocks = useMemo(
    () => extractEditableBlocks(deferredMarkdown),
    [deferredMarkdown]
  );
  const fenceBlockItems = useMemo<EditorFenceBlockItem[]>(
    () => toEditorFenceBlockItems(editableBlocks),
    [editableBlocks]
  );
  const markdownStats = useMemo(
    () => computeMarkdownStats(deferredMarkdown),
    [deferredMarkdown]
  );

  const defaultMermaidLayout =
    exportConfig.mermaid?.layout === "dagre" ? "dagre" : "elk";
  const defaultMermaidTheme = exportConfig.mermaid?.theme || "default";
  const defaultEChartsTheme =
    exportConfig.echartsTheme === "document"
      ? "light"
      : exportConfig.echartsTheme || "light";

  const {
    studioState,
    studioDiagnostics,
    setStudioDiagnostics,
    studioRenderedSvgRef,
    openVisualStudio,
    handleSelectFenceBlock,
    handleApplyVisualStudio,
    closeVisualStudio
  } = useVisualBlockStudio({
    markdown,
    editableBlocks,
    editorRef,
    setEditorOpen,
    defaultMermaidLayout,
    defaultEChartsTheme,
    onSyncMermaidLayout: (layout) => {
      setExportConfig((current) => ({
        ...current,
        mermaid: {
          ...current.mermaid,
          layout
        }
      }));
    },
    onReplaceFallbackMarkdown: (nextMarkdown) => {
      setMarkdown(nextMarkdown.replace(/\r\n/gu, "\n"));
      setEditorDocumentVersion((version) => version + 1);
    },
    onSetStatus: setStatus
  });

  const {
    mediaContextMenu,
    assetExportDialog,
    setAssetExportDialog,
    mediaBusyAction,
    exportingAsset,
    dismissMediaOverlays,
    openMediaContextMenu,
    handleCopyPngForMedia,
    handleCopySvgForMedia,
    handleOpenAssetExportForContext,
    handleConfirmAssetExport
  } = usePreviewMediaExport({
    editableBlocks,
    previewFrameRef,
    defaultMermaidLayout,
    defaultMermaidTheme,
    defaultEChartsTheme,
    themeBackgroundColor: uiTheme === "dark" ? "#191c20" : "#fcfaf5",
    onSetStatus: setStatus,
    onShowToast: setExportToast
  });

  const previewPageChangeRef = useRef<(pageNumber: number) => void>(
    () => undefined
  );
  const updatePreviewPageRef = useRef<() => void>(() => undefined);

  const {
    activeOutlineId,
    previewHeadingPages,
    refreshOutlineMeasurements,
    updateActiveOutlineHeading,
    synchronizeScrollFromEditor,
    handleSelectOutlineItem,
    handleDoubleClickSource
  } = usePreviewOutlineAndSync({
    previewMode,
    previewZoom,
    editorOpen,
    setEditorOpen,
    scrollSyncEnabled,
    uiEffects,
    markdown,
    markdownHeadings,
    editorRef,
    previewScrollRef,
    previewFrameRef,
    onNavigatePrecisePage: (pageNumber) =>
      previewPageChangeRef.current(pageNumber),
    onSyncQuickPageNumber: (pageNumber) =>
      setPreviewPagination((pagination) => ({
        ...pagination,
        current: pageNumber
      })),
    onUpdatePreviewCurrentPage: () => updatePreviewPageRef.current(),
    onSetStatus: setStatus
  });

  function replaceMarkdownDocument(content: string) {
    setMarkdown(content.replace(/\r\n/gu, "\n"));
    clearPastedResources();
    dismissMediaOverlays();
    setAssetExportDialog(null);
    closeVisualStudio();
    setEditorDocumentVersion((version) => version + 1);
  }

  useEffect(() => {
    saveUiTheme(uiTheme);
  }, [uiTheme]);

  useEffect(() => {
    saveUiEffects(uiEffects);
  }, [uiEffects]);

  useEffect(() => {
    const handleDragEnter = (event: DragEvent) => {
      if (!hasDraggedFiles(event.dataTransfer)) {
        return;
      }
      event.preventDefault();
      dragDepthRef.current += 1;
      const itemCount =
        event.dataTransfer?.items?.length ??
        event.dataTransfer?.files?.length ??
        0;
      activateFileDrop(itemCount);
    };

    const handleDragOver = (event: DragEvent) => {
      if (!hasDraggedFiles(event.dataTransfer)) {
        return;
      }
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = "copy";
      }
      if (!fileDropActiveRef.current) {
        activateFileDrop(
          event.dataTransfer?.items?.length ??
            event.dataTransfer?.files?.length ??
            0
        );
      }
    };

    const handleDragLeave = (event: DragEvent) => {
      if (!fileDropActiveRef.current && dragDepthRef.current <= 0) {
        return;
      }
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      const leftViewport =
        event.relatedTarget === null &&
        (event.clientX <= 0 ||
          event.clientY <= 0 ||
          event.clientX >= window.innerWidth ||
          event.clientY >= window.innerHeight);
      // 从父元素移入预览 iframe 时 client 坐标仍在视口内，交由子帧协同接管，不误关遮罩
      if (leftViewport || dragDepthRef.current === 0) {
        resetFileDrop();
      }
    };

    const handleDrop = (event: DragEvent) => {
      if (!hasDraggedFiles(event.dataTransfer)) {
        resetFileDrop();
        return;
      }
      event.preventDefault();
      const files = event.dataTransfer?.files;
      resetFileDrop();
      void dropHandlerRef.current(files);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && fileDropActiveRef.current) {
        resetFileDrop();
      }
    };

    window.addEventListener("dragenter", handleDragEnter, { capture: true });
    window.addEventListener("dragover", handleDragOver, { capture: true });
    window.addEventListener("dragleave", handleDragLeave, { capture: true });
    window.addEventListener("drop", handleDrop, { capture: true });
    window.addEventListener("dragend", resetFileDrop, { capture: true });
    window.addEventListener("blur", resetFileDrop);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("dragenter", handleDragEnter, {
        capture: true
      });
      window.removeEventListener("dragover", handleDragOver, { capture: true });
      window.removeEventListener("dragleave", handleDragLeave, {
        capture: true
      });
      window.removeEventListener("drop", handleDrop, { capture: true });
      window.removeEventListener("dragend", resetFileDrop, { capture: true });
      window.removeEventListener("blur", resetFileDrop);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activateFileDrop, resetFileDrop]);

  useEffect(() => {
    let active = true;
    void import("@tidaltolabs/markdown-echarts/studio").then(
      ({ listCoreThemes }) => {
        if (!active) {
          return;
        }
        setEchartsThemes(
          listCoreThemes()
            .filter(({ name }) => name !== "document")
            .map(({ name, label }) => ({ id: name, label }))
        );
      },
      () => {
        if (active) {
          setEchartsThemes([]);
        }
      }
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const bridge = window.morphDocDesktop;
    if (!bridge) {
      return;
    }
    let active = true;
    const consumeOpenedMarkdown = async (
      reason: "open" | "reload" | "replace" = "open"
    ) => {
      if (
        reason === "open" &&
        documentDirtyRef.current &&
        !window.confirm("当前文档有未保存修改，是否放弃并打开其他文件？")
      ) {
        try {
          await bridge.discardPendingMarkdown();
        } catch (reason) {
          if (active) {
            setAppError(
              reason instanceof Error
                ? reason.message
                : "无法丢弃待打开的 Markdown 文件"
            );
          }
        }
        return;
      }
      try {
        const opened = await bridge.consumePendingMarkdown();
        if (!active || !opened) {
          return;
        }
        setAppError("");
        replaceMarkdownDocument(opened.markdown);
        setFileName(opened.fileName);
        setDocumentKind("file");
        setSavedMarkdown(opened.markdown);
        setStatus("Markdown 与同目录图片素材已载入");
      } catch (reason) {
        if (active) {
          setAppError(
            reason instanceof Error
              ? reason.message
              : "无法打开 Markdown 文件"
          );
        }
      }
    };
    const removeListener = bridge.onMarkdownOpened((reason) => {
      void consumeOpenedMarkdown(reason);
    });
    void consumeOpenedMarkdown();
    return () => {
      active = false;
      removeListener();
    };
  }, []);

  useEffect(() => {
    const bridge = window.morphDocDesktop;
    if (!bridge) {
      return;
    }
    void bridge.setDocumentDirty(documentDirty).catch(
      (reason: unknown) => {
        console.warn("无法同步桌面文档修改状态", reason);
      }
    );
  }, [documentDirty]);

  useEffect(() => {
    let active = true;
    void getDocxCapability()
      .then((capability) => {
        if (!active) {
          return;
        }
        setDocxCapability(capability);
        setDocxCapabilityError("");
      })
      .catch((reason: unknown) => {
        if (!active) {
          return;
        }
        setDocxCapabilityError(
          reason instanceof Error
            ? reason.message
            : "无法检测 DOCX 导出能力"
        );
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const bridge = window.morphDocDesktop;
    if (!bridge) {
      return;
    }
    return bridge.onWindowCloseRequested(() => {
      requestDocumentClose(true);
    });
  }, [documentDialog, documentDirty]);

  useEffect(() => {
    const bridge = window.morphDocDesktop;
    if (!bridge || hostPlatform !== "windows") {
      return;
    }
    let active = true;
    void bridge.isWindowMaximized?.().then((maximized) => {
      if (active) {
        setWindowMaximized(maximized);
      }
    }).catch(() => undefined);
    const removeListener = bridge.onWindowMaximizedChange?.((maximized) => {
      setWindowMaximized(maximized);
    });
    return () => {
      active = false;
      removeListener?.();
    };
  }, [hostPlatform]);

  const shortcutStateRef = useRef({
    documentDialog,
    save: () => handleSaveMarkdown(),
    saveAs: () => handleSaveMarkdownAs(),
    requestNew: () => requestNewMarkdown(),
    requestClose: () => requestDocumentClose(false)
  });
  shortcutStateRef.current = {
    documentDialog,
    save: () => handleSaveMarkdown(),
    saveAs: () => handleSaveMarkdownAs(),
    requestNew: () => requestNewMarkdown(),
    requestClose: () => requestDocumentClose(false)
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const shortcut = getDocumentShortcut(
        event,
        Boolean(window.morphDocDesktop)
      );
      if (!shortcut) {
        return;
      }
      event.preventDefault();
      const latest = shortcutStateRef.current;
      if (latest.documentDialog) {
        return;
      }
      if (shortcut === "toggle-editor") {
        setEditorOpen((open) => {
          const nextOpen = !open;
          if (nextOpen) {
            window.requestAnimationFrame(() => editorRef.current?.focus());
          }
          return nextOpen;
        });
      } else if (shortcut === "print") {
        void printHandlerRef.current();
      } else if (shortcut === "save") {
        void latest.save();
      } else if (shortcut === "save-as") {
        void latest.saveAs();
      } else if (shortcut === "new") {
        latest.requestNew();
      } else {
        latest.requestClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleThemesLoaded = useCallback(
    (availableThemes: ThemeSummary[], loadedRefreshKey: number) => {
      setExportConfig((currentConfig) => {
        const currentTheme = availableThemes.find(
          (theme) => theme.id === currentConfig.themeId
        );
        if (currentTheme) {
          return applyThemeDefaults(currentConfig, currentTheme);
        }
        const preferredTheme =
          availableThemes.find((theme) => theme.id === "typora-github") ??
          availableThemes.find((theme) => theme.id === "typora-like") ??
          availableThemes[0];
        return preferredTheme
          ? selectTheme(currentConfig, preferredTheme)
          : currentConfig;
      });
      if (themeRefreshTargetRef.current === loadedRefreshKey) {
        themeRefreshTargetRef.current = undefined;
        setStatus("主题清单已刷新");
      }
    },
    []
  );

  const handleRenderStart = useCallback(() => {
    setEChartsError("");
    setMermaidError("");
  }, []);

  const {
    error: themeError,
    themeCss,
    themes
  } = useThemeResources(
    exportConfig.themeId,
    handleThemesLoaded,
    themeRefreshKey
  );

  const themeId = exportConfig.themeId;
  const selectedTheme = themes.find((theme) => theme.id === themeId);
  const selectedThemeSupportsCover = themeSupportsCover(selectedTheme);
  const effectiveIncludeCover = selectedThemeSupportsCover && coverEnabled;
  const shouldHideCover = selectedThemeSupportsCover && !coverEnabled;

  const { error: renderError, result } = useMarkdownRender(
    markdown,
    "zh-CN",
    pastedResources,
    {
      includeCover: effectiveIncludeCover,
      onRenderStart: handleRenderStart,
      onStatusChange: setStatus
    }
  );

  const error =
    renderError ||
    themeError ||
    appError ||
    echartsError ||
    mermaidError ||
    paginationError ||
    pdfError;
  const themeGroups = useMemo(
    () => groupThemesByCategory(themes),
    [themes]
  );
  const previewThemeGroups = useMemo<PreviewThemeGroup[]>(
    () =>
      themeGroups.map((group) => ({
        category: group.category,
        label: group.label,
        themes: group.themes.map((theme) => ({
          id: theme.id,
          name: theme.name,
          source: theme.source,
          supportsCover: themeSupportsCover(theme)
        }))
      })),
    [themeGroups]
  );
  const outlineItems = useMemo<DocumentOutlineItem[]>(
    () =>
      markdownHeadings.map((heading) => ({
        id: heading.id,
        text: heading.text,
        level: heading.level,
        sourceLine: heading.line,
        ...(previewHeadingPages[heading.id] !== undefined
          ? { pageNumber: previewHeadingPages[heading.id] }
          : {})
      })),
    [markdownHeadings, previewHeadingPages]
  );
  const sampleThemeGroups = useMemo(
    () =>
      groupThemesByCategory(
        themes.filter((theme) => getBuiltinThemeSample(theme.id))
      ),
    [themes]
  );
  const titlebarSampleGroups = useMemo<TitlebarSampleGroup[]>(
    () =>
      sampleThemeGroups.map((group) => ({
        id: group.category,
        label: group.label,
        items: group.themes.map((theme) => ({
          id: theme.id,
          name: theme.name
        }))
      })),
    [sampleThemeGroups]
  );

  const effectiveFileName =
    documentKind === "new" || !fileName
      ? createMarkdownFileName(markdown)
      : fileName;
  const documentDisplayName =
    documentKind === "new" ? "新建文档" : fileName;
  const showUnsavedState = documentKind === "new" || documentDirty;
  const paperDimensions = getPaperDimensionsMm(
    exportConfig.paper.format,
    exportConfig.paper.orientation
  );
  const previewScale = previewZoom / 100;
  previewScaleRef.current = previewScale;
  const naturalPaperWidth = millimetersToCssPixels(paperDimensions.width);
  const scaledPaperWidth = naturalPaperWidth * previewScale;
  const paperStyle = {
    width: `${scaledPaperWidth}px`,
    minWidth: `${scaledPaperWidth}px`,
    ...(quickPreviewContentHeight
      ? {
          height: `${quickPreviewContentHeight * previewScale}px`,
          minHeight: `${quickPreviewContentHeight * previewScale}px`
        }
      : {})
  } satisfies CSSProperties;
  const previewFrameStyle = {
    width: `${100 / previewScale}%`,
    height: quickPreviewContentHeight
      ? `${quickPreviewContentHeight}px`
      : `${100 / previewScale}%`,
    transform: `scale(${previewScale})`,
    transformOrigin: "top left"
  } satisfies CSSProperties;
  const previewPayload = useMemo<PagedPreviewPayload | undefined>(
    () =>
      result && themeCss
        ? createPagedDocumentPayload({
            document: result,
            fileName: effectiveFileName,
            themeCss,
            ...(shouldHideCover ? { extraCss: HIDE_COVER_EXTRA_CSS } : {}),
            exportConfig
          })
        : undefined,
    [effectiveFileName, exportConfig, result, shouldHideCover, themeCss]
  );
  const pdfRequest = useMemo<PdfExportRequest>(
    () => ({
      markdown,
      fileName: effectiveFileName,
      language: "zh-CN",
      resources: pastedResources,
      exportConfig,
      includeCover: effectiveIncludeCover,
      ...(shouldHideCover ? { hideCover: true } : {})
    }),
    [
      effectiveFileName,
      effectiveIncludeCover,
      exportConfig,
      markdown,
      pastedResources,
      shouldHideCover
    ]
  );
  const pdfCacheKey = useMemo(
    () => createPdfExportCacheKey(pdfRequest),
    [pdfRequest]
  );
  const cachedPdf = getCachedPdfExport(pdfCache, pdfCacheKey);
  previewModeRef.current = previewMode;
  pdfRequestKeyRef.current = pdfCacheKey;

  useEffect(() => {
    if (!printDialogOpen) {
      printThumbnailAbortRef.current?.abort();
      printThumbnailAbortRef.current = null;
      return;
    }
    const controller = new AbortController();
    printThumbnailAbortRef.current = controller;
    setPrintThumbnailsLoading(true);
    const requestedKey = pdfCacheKey;

    void (async () => {
      try {
        const resolved = await getOrRequestPdfExport(
          pdfRequest,
          pdfCache,
          previewPayload && window.morphDocDesktop
            ? () => requestDesktopPdfExport(previewPayload)
            : undefined
        );
        if (
          controller.signal.aborted ||
          pdfRequestKeyRef.current !== requestedKey
        ) {
          return;
        }
        setPdfCache(resolved);
        const thumbs = await renderPdfBlobThumbnails(resolved.result.blob, {
          fallbackPageCount:
            resolved.result.pageCount ?? previewPagination.total ?? 1,
          signal: controller.signal
        });
        if (!controller.signal.aborted) {
          setPrintThumbnails(thumbs);
        }
      } catch {
        if (!controller.signal.aborted) {
          const fallbackCount = Math.max(
            1,
            pdfCache?.result.pageCount ?? previewPagination.total ?? 1
          );
          setPrintThumbnails(
            Array.from({ length: fallbackCount }, (_, index) => ({
              pageNumber: index + 1
            }))
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setPrintThumbnailsLoading(false);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [pdfCacheKey, printDialogOpen]);

  useEffect(() => {
    try {
      saveExportConfig(exportConfig);
      setAppError("");
    } catch {
      setAppError("无法保存导出设置，当前设置仅在本次页面中有效");
    }
  }, [exportConfig]);

  useEffect(() => {
    savePreviewZoom(previewZoom);
    const frame = window.requestAnimationFrame(() => {
      if (scrollSyncEnabledRef.current) {
        previewCallbacksRef.current.synchronizeScrollFromEditor();
      }
      previewCallbacksRef.current.updatePreviewCurrentPage();
      previewCallbacksRef.current.updateActiveOutlineHeading();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [previewZoom]);

  useEffect(() => {
    if (pdfCache && pdfCache.key !== pdfCacheKey) {
      setPdfCache(undefined);
      setPreviewPagination({ current: 0, total: 0 });
    }
  }, [pdfCache, pdfCacheKey]);

  useEffect(() => {
    setPreviewFrameReady(false);
  }, [themeId]);

  useEffect(() => {
    function handlePreviewFrameMessage(event: MessageEvent<unknown>) {
      const frame = previewFrameRef.current;
      if (
        event.origin !== window.location.origin ||
        event.source !== frame?.contentWindow ||
        !isPagedPreviewFrameMessage(event.data)
      ) {
        return;
      }

      if (event.data.type === "ready") {
        setPreviewFrameReady(true);
        return;
      }

      if (event.data.type === "link") {
        handlePagedPreviewLink(event.data.href);
        return;
      }

      if (event.data.type === "zoom-wheel") {
        const deltaY = event.data.deltaY;
        setPreviewZoom((current) => clampZoomPercent(current, deltaY));
        setZoomHudTrigger((trigger) => trigger + 1);
        return;
      }

      if (event.data.type === "file-drag-enter") {
        activateFileDrop(event.data.itemCount);
        return;
      }

      if (event.data.type === "file-drag-leave") {
        if (dragDepthRef.current <= 0) {
          resetFileDrop();
        }
        return;
      }

      if (event.data.type === "file-drop") {
        resetFileDrop();
        void dropHandlerRef.current(event.data.files);
        return;
      }

      if (event.data.type === "dismiss-overlays") {
        previewCallbacksRef.current.dismissMediaOverlays();
        return;
      }

      if (event.data.type === "double-click-source") {
        previewCallbacksRef.current.doubleClickSync({
          headingIndex: event.data.headingIndex,
          textSnippet: event.data.textSnippet
        });
        return;
      }

      if (event.data.type === "media-context-menu") {
        previewCallbacksRef.current.openMediaContextMenu(event.data);
        return;
      }

      if (event.data.requestId !== previewRequestIdRef.current) {
        return;
      }

      if (event.data.type === "rendering") {
        setPaginationError("");
        setEChartsError("");
        setMermaidError("");
        setQuickPreviewContentHeight(undefined);
        setPreviewPagination({ current: 0, total: 0 });
        setStatus(
          event.data.layout === "continuous"
            ? "正在更新连续预览…"
            : "正在分页…"
        );
        return;
      }

      if (event.data.type === "error") {
        setPaginationError(event.data.message);
        setStatus("分页失败");
        return;
      }

      setEChartsError(
        event.data.echartsErrors.length > 0
          ? `ECharts：${event.data.echartsErrors.join("；")}`
          : ""
      );
      setMermaidError(
        event.data.mermaidErrors.length > 0
          ? `Mermaid：${event.data.mermaidErrors.join("；")}`
          : ""
      );
      setStatus(
        event.data.layout === "continuous"
          ? "连续预览已更新"
          : `预览已分页（${event.data.pageCount} 页）`
      );
      setQuickPreviewContentHeight(event.data.contentHeight);
      setPreviewPagination(
        event.data.layout === "continuous"
          ? { current: 0, total: 0 }
          : {
              current: event.data.pageCount > 0 ? 1 : 0,
              total: event.data.pageCount
            }
      );
      window.requestAnimationFrame(() => {
        previewCallbacksRef.current.refreshOutlineMeasurements();
        if (scrollSyncEnabledRef.current) {
          previewCallbacksRef.current.synchronizeScrollFromEditor();
        }
        window.requestAnimationFrame(() => {
          previewCallbacksRef.current.updatePreviewCurrentPage();
          previewCallbacksRef.current.updateActiveOutlineHeading();
        });
      });
    }

    window.addEventListener("message", handlePreviewFrameMessage);
    return () =>
      window.removeEventListener("message", handlePreviewFrameMessage);
  }, []);

  useEffect(() => {
    function handleWindowScroll() {
      if (getOuterPreviewScroller() === document.scrollingElement) {
        previewCallbacksRef.current.updatePreviewCurrentPage();
        previewCallbacksRef.current.updateActiveOutlineHeading();
      }
    }

    window.addEventListener("scroll", handleWindowScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleWindowScroll);
  }, [previewMode, quickPreviewContentHeight, markdownHeadings]);

  useEffect(() => {
    const frameWindow = previewFrameRef.current?.contentWindow;
    if (!frameWindow || !previewFrameReady || !previewPayload) {
      return;
    }

    previewRequestIdRef.current += 1;
    frameWindow.postMessage(
      createPagedPreviewRenderRequest(
        previewRequestIdRef.current,
        previewPayload,
        previewMode === "continuous" ? "continuous" : "paged"
      ),
      window.location.origin
    );
  }, [previewFrameReady, previewMode, previewPayload]);

  function getOuterPreviewScroller() {
    const previewScroller = previewScrollRef.current;
    if (!previewScroller) {
      return null;
    }

    return previewScroller.scrollHeight > previewScroller.clientHeight + 1
      ? previewScroller
      : (document.scrollingElement as HTMLElement | null);
  }

  function getPreviewScroller() {
    return getOuterPreviewScroller();
  }

  function handlePagedPreviewLink(href: string) {
    const action = resolveWebDocumentLinkAction(href);
    if (action.type !== "anchor" && window.morphDocDesktop) {
      void window.morphDocDesktop.openDocumentLink(href).catch(
        (reason: unknown) => {
          setAppError(
            reason instanceof Error
              ? reason.message
              : "无法打开文档链接"
          );
        }
      );
      return;
    }
    if (action.type === "open") {
      window.open(
        action.href,
        "_blank",
        "noopener,noreferrer"
      );
      return;
    }
    if (action.type !== "anchor") {
      return;
    }

    const frame = previewFrameRef.current;
    const frameDocument = frame?.contentDocument;
    const scrollElement = getPreviewScroller();
    if (!frame || !frameDocument || !scrollElement) {
      return;
    }

    const rawAnchorId = action.href.slice(1);
    const anchorIds = [rawAnchorId];
    try {
      const decodedAnchorId = decodeURIComponent(rawAnchorId);
      if (decodedAnchorId !== rawAnchorId) {
        anchorIds.push(decodedAnchorId);
      }
    } catch {
      // 保留原始片段继续查找，兼容不完整的百分号编码。
    }
    const target = anchorIds
      .map(
        (anchorId) =>
          frameDocument.getElementById(anchorId) ??
          frameDocument.getElementsByName(anchorId).item(0)
      )
      .find((element) => Boolean(element));
    if (!target) {
      return;
    }

    const scrollerViewportTop =
      scrollElement === document.scrollingElement
        ? 0
        : scrollElement.getBoundingClientRect().top;
    const frameRect = frame.getBoundingClientRect();
    const frameScale =
      frame.offsetWidth > 0 ? frameRect.width / frame.offsetWidth : 1;
    const targetTop = getPreviewPageScrollTop(
      scrollElement.scrollTop,
      frameRect.top + target.getBoundingClientRect().top * frameScale,
      scrollerViewportTop
    );
    scrollElement.scrollTo({ top: Math.max(0, targetTop) });
    window.requestAnimationFrame(updatePreviewCurrentPage);
  }

  function handleToggleScrollSync() {
    const next = !scrollSyncEnabledRef.current;
    scrollSyncEnabledRef.current = next;
    setScrollSyncEnabled(next);
    if (next) {
      window.requestAnimationFrame(() =>
        previewCallbacksRef.current.synchronizeScrollFromEditor()
      );
      setStatus("已开启单向同步滚动：预览跟随源码位置");
    } else {
      setStatus("已解除同步滚动：左右视图独立滚动");
    }
  }

  function handleOpenStudioEntry(kind: VisualStudioKind) {
    openVisualStudio(kind);
  }

  function updatePreviewCurrentPage() {
    if (previewModeRef.current === "precise") {
      updatePrecisePreviewCurrentPage();
      return;
    }
    if (previewModeRef.current === "continuous") {
      return;
    }
    const frame = previewFrameRef.current;
    const frameDocument = frame?.contentDocument;
    const scrollElement = getPreviewScroller();
    if (!frame || !frameDocument || !scrollElement) {
      return;
    }

    const scrollerViewportTop =
      scrollElement === document.scrollingElement
        ? 0
        : scrollElement.getBoundingClientRect().top;
    const frameViewportTop = frame.getBoundingClientRect().top;
    const viewportCenter =
      scrollElement.scrollTop + scrollElement.clientHeight / 2;
    const pages = Array.from(
      frameDocument.querySelectorAll<HTMLElement>(".pagedjs_page")
    ).map((page) => {
      const rect = page.getBoundingClientRect();
      return {
        top: getPreviewPageScrollTop(
          scrollElement.scrollTop,
          frameViewportTop + rect.top * previewScale,
          scrollerViewportTop
        ),
        bottom: getPreviewPageScrollTop(
          scrollElement.scrollTop,
          frameViewportTop + rect.bottom * previewScale,
          scrollerViewportTop
        )
      };
    });
    const current = getNearestPageNumber(viewportCenter, pages);

    setPreviewPagination((pagination) =>
      pagination.current === current && pagination.total === pages.length
        ? pagination
        : {
            current,
            total: pages.length
          }
    );
  }

  function updatePrecisePreviewCurrentPage() {
    const scrollElement = getOuterPreviewScroller();
    if (!scrollElement) {
      return;
    }
    const scrollerViewportTop =
      scrollElement === document.scrollingElement
        ? 0
        : scrollElement.getBoundingClientRect().top;
    const viewportCenter =
      scrollElement.scrollTop + scrollElement.clientHeight / 2;
    const pages = Array.from(
      scrollElement.querySelectorAll<HTMLElement>(".precise-pdf-page")
    ).map((page) => {
      const rect = page.getBoundingClientRect();
      return {
        top: getPreviewPageScrollTop(
          scrollElement.scrollTop,
          rect.top,
          scrollerViewportTop
        ),
        bottom: getPreviewPageScrollTop(
          scrollElement.scrollTop,
          rect.bottom,
          scrollerViewportTop
        )
      };
    });
    const current = getNearestPageNumber(viewportCenter, pages);

    setPreviewPagination((pagination) =>
      pagination.current === current && pagination.total === pages.length
        ? pagination
        : {
            current,
            total: pages.length
          }
    );
  }

  function handlePreviewPageChange(pageNumber: number) {
    const scrollElement = getPreviewScroller();
    if (!scrollElement) {
      return;
    }

    let targetTop: number | undefined;
    if (previewModeRef.current === "precise") {
      const page = scrollElement.querySelectorAll<HTMLElement>(
        ".precise-pdf-page"
      )[pageNumber - 1];
      if (page) {
        const scrollerViewportTop =
          scrollElement === document.scrollingElement
            ? 0
            : scrollElement.getBoundingClientRect().top;
        targetTop = getPreviewPageScrollTop(
          scrollElement.scrollTop,
          page.getBoundingClientRect().top,
          scrollerViewportTop
        );
      }
    } else {
      const page =
        previewFrameRef.current?.contentDocument?.querySelectorAll<HTMLElement>(
          ".pagedjs_page"
        )[pageNumber - 1];
      if (page) {
        const scrollerViewportTop =
          scrollElement === document.scrollingElement
            ? 0
            : scrollElement.getBoundingClientRect().top;
        const frameViewportTop =
          previewFrameRef.current?.getBoundingClientRect().top ?? 0;
        targetTop = getPreviewPageScrollTop(
          scrollElement.scrollTop,
          frameViewportTop + page.getBoundingClientRect().top * previewScale,
          scrollerViewportTop
        );
      }
    }

    if (targetTop === undefined) {
      return;
    }

    setPreviewPagination((pagination) => ({
      ...pagination,
      current: pageNumber
    }));
    scrollElement.scrollTo({ top: Math.max(0, targetTop) });
  }

  const handlePrecisePageCount = useCallback((pageCount: number) => {
    setPreviewPagination({
      current: pageCount > 0 ? 1 : 0,
      total: pageCount
    });
    window.requestAnimationFrame(updatePrecisePreviewCurrentPage);
  }, []);

  function confirmDiscardChanges() {
    return (
      !documentDirty ||
      window.confirm("当前文档有未保存修改，是否放弃这些修改？")
    );
  }

  function handleOpenMarkdown() {
    if (!confirmDiscardChanges()) {
      return;
    }
    if (window.morphDocDesktop) {
      void handleDesktopOpenMarkdown();
      return;
    }
    markdownFileInputRef.current?.click();
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      setAppError("");
      const content = await file.text();
      replaceMarkdownDocument(content);
      setFileName(file.name);
      setDocumentKind("file");
      setSavedMarkdown(content);
      setStatus("Markdown 已载入；Web 端不读取本地相对图片");
    } catch {
      setAppError("无法读取所选 Markdown 文件");
    } finally {
      event.target.value = "";
    }
  }

  async function handleDesktopOpenMarkdown() {
    try {
      setAppError("");
      const opened = await window.morphDocDesktop?.openMarkdown();
      if (!opened) {
        return;
      }
      replaceMarkdownDocument(opened.markdown);
      setFileName(opened.fileName);
      setDocumentKind("file");
      setSavedMarkdown(opened.markdown);
      setStatus("Markdown 与同目录图片素材已载入");
    } catch (reason) {
      setAppError(
        reason instanceof Error ? reason.message : "无法打开 Markdown 文件"
      );
    }
  }

  function requestNewMarkdown() {
    if (window.morphDocDesktop) {
      setDocumentDialog({ type: "new-location" });
      return;
    }
    requestCurrentWindowNew();
  }

  function requestCurrentWindowNew() {
    if (documentDirty) {
      setDocumentDialog({
        type: "unsaved",
        action: { type: "new-current" }
      });
      return;
    }
    setDocumentDialog(undefined);
    void createMarkdownInCurrentWindow();
  }

  async function createMarkdownInCurrentWindow() {
    try {
      setAppError("");
      await window.morphDocDesktop?.startNewMarkdown();
      replaceMarkdownDocument("");
      setFileName("");
      setDocumentKind("new");
      setSavedMarkdown("");
      setEditorOpen(true);
      setStatus("新建文档尚未保存，可直接编辑或导出 PDF");
      window.requestAnimationFrame(() => editorRef.current?.focus());
    } catch (reason) {
      setAppError(
        reason instanceof Error ? reason.message : "无法新建 Markdown"
      );
    }
  }

  async function createMarkdownInNewWindow() {
    setDocumentDialog(undefined);
    try {
      setAppError("");
      await window.morphDocDesktop?.createNewWindow();
      setStatus("已在新窗口创建空白 Markdown");
    } catch (reason) {
      setAppError(
        reason instanceof Error
          ? reason.message
          : "无法创建新的 Markdown 窗口"
      );
    }
  }

  function requestDocumentClose(systemRequest: boolean) {
    const bridge = window.morphDocDesktop;
    if (!bridge) {
      return;
    }
    if (documentDialog) {
      if (systemRequest) {
        void bridge.resolveWindowClose(false);
      }
      return;
    }
    if (documentDirty) {
      setDocumentDialog({
        type: "unsaved",
        action: {
          type: "close",
          systemRequest
        }
      });
      return;
    }
    void bridge.resolveWindowClose(true);
  }

  async function openDroppedFileNow(file: File, desktopPath?: string) {
    try {
      setAppError("");
      if (desktopPath && window.morphDocDesktop?.openDroppedMarkdown) {
        const result = await window.morphDocDesktop.openDroppedMarkdown(
          desktopPath
        );
        if (result.focusedExistingWindow) {
          setStatus(`已切换至「${file.name}」所在窗口`);
          return;
        }
        replaceMarkdownDocument(result.document.markdown);
        setFileName(result.document.fileName);
        setDocumentKind("file");
        setSavedMarkdown(result.document.markdown);
        setStatus("Markdown 与同目录图片素材已载入");
        return;
      }

      const content = await file.text();
      replaceMarkdownDocument(content);
      setFileName(file.name);
      setDocumentKind("file");
      setSavedMarkdown(content);
      setStatus(
        window.morphDocDesktop
          ? `已载入 ${file.name}`
          : "Markdown 已载入；Web 端不读取本地相对图片"
      );
    } catch (reason) {
      const message = cleanDesktopIpcError(reason, "无法打开拖入的 Markdown 文件");
      setAppError(message);
      setExportToast({
        status: "error",
        title: "打开文件失败",
        detail: message
      });
    }
  }

  async function handleDroppedFiles(
    files: FileList | readonly File[] | null | undefined
  ) {
    const picked = pickDroppedMarkdownFile(files);
    if (!picked.file) {
      setExportToast({
        status: "error",
        title: "不支持的文件格式",
        detail: formatUnsupportedDropDetail(picked.rejectedNames)
      });
      return;
    }

    let desktopPath: string | undefined;
    if (window.morphDocDesktop?.getPathForFile) {
      try {
        const resolved = window.morphDocDesktop.getPathForFile(picked.file);
        desktopPath = resolved?.trim() || undefined;
      } catch {
        desktopPath = undefined;
      }
    }

    if (documentDirty) {
      setDocumentDialog({
        type: "unsaved",
        action: {
          type: "open-dropped",
          file: picked.file,
          desktopPath
        }
      });
      return;
    }

    await openDroppedFileNow(picked.file, desktopPath);
  }
  dropHandlerRef.current = handleDroppedFiles;

  async function completePendingDocumentAction(
    action: PendingDocumentAction
  ) {
    setDocumentDialog(undefined);
    if (action.type === "new-current") {
      await createMarkdownInCurrentWindow();
      return;
    }
    if (action.type === "open-dropped") {
      await openDroppedFileNow(action.file, action.desktopPath);
      return;
    }
    await window.morphDocDesktop?.resolveWindowClose(true);
  }

  function cancelDocumentDialog() {
    const currentDialog = documentDialog;
    setDocumentDialog(undefined);
    if (
      currentDialog?.type === "unsaved" &&
      currentDialog.action.type === "close" &&
      currentDialog.action.systemRequest
    ) {
      void window.morphDocDesktop?.resolveWindowClose(false);
    }
  }

  function discardPendingDocumentChanges() {
    if (documentDialog?.type !== "unsaved") {
      return;
    }
    void completePendingDocumentAction(documentDialog.action);
  }

  async function saveBeforePendingDocumentAction() {
    if (documentDialog?.type !== "unsaved" || documentActionBusy) {
      return;
    }
    const action = documentDialog.action;
    setDocumentActionBusy(true);
    try {
      if (await saveMarkdown()) {
        await completePendingDocumentAction(action);
      }
    } finally {
      setDocumentActionBusy(false);
    }
  }

  async function handleOpenThemeSampleById(nextThemeId: string) {
    const theme = themes.find((item) => item.id === nextThemeId);
    if (!theme) {
      setAppError(`找不到主题：${nextThemeId}`);
      return;
    }
    const sample = getBuiltinThemeSample(theme.id);
    if (!sample) {
      setAppError(`找不到“${theme.name}”的内置示例`);
      return;
    }
    if (!confirmDiscardChanges()) {
      return;
    }
    try {
      setAppError("");
      await window.morphDocDesktop?.startNewMarkdown();
      replaceMarkdownDocument(sample.markdown);
      setFileName(sample.fileName);
      setDocumentKind("sample");
      setSavedMarkdown(sample.markdown);
      setExportConfig((currentConfig) =>
        selectTheme(
          {
            ...currentConfig,
            paper: {
              ...currentConfig.paper,
              marginMode: "theme"
            },
            pageDecorationsMode: "theme"
          },
          theme
        )
      );
      setStatus(
        `已打开“${theme.name}”主题示例，可编辑后另存为 Markdown`
      );
    } catch (reason) {
      setAppError(
        reason instanceof Error ? reason.message : "无法打开主题示例"
      );
    }
  }

  async function handleOpenTutorialById(tutorialId: string) {
    const tutorial: BuiltinTutorial | undefined = builtinTutorials.find(
      (item) => item.id === tutorialId
    );
    if (!tutorial) {
      setAppError(`找不到内置教程：${tutorialId}`);
      return;
    }
    const theme = themes.find(
      (availableTheme) => availableTheme.id === tutorial.themeId
    );
    if (!theme) {
      setAppError(`找不到教程需要的主题：${tutorial.themeId}`);
      return;
    }
    if (!confirmDiscardChanges()) {
      return;
    }
    try {
      setAppError("");
      await window.morphDocDesktop?.startNewMarkdown();
      replaceMarkdownDocument(tutorial.markdown);
      setFileName(tutorial.fileName);
      setDocumentKind("sample");
      setSavedMarkdown(tutorial.markdown);
      setExportConfig((currentConfig) =>
        selectTheme(
          {
            ...currentConfig,
            paper: {
              ...currentConfig.paper,
              marginMode: "theme"
            },
            pageDecorationsMode: "theme"
          },
          theme
        )
      );
      setStatus(`已打开“${tutorial.name}”，可编辑后另存为 Markdown`);
    } catch (reason) {
      setAppError(
        reason instanceof Error ? reason.message : "无法打开内置教程"
      );
    }
  }

  async function saveMarkdown(forceSaveAs = false) {
    const suggestedName = ensureMarkdownFileName(fileName, markdown);
    try {
      setAppError("");
      const bridge = window.morphDocDesktop;
      let savedFileName = suggestedName;
      if (bridge) {
        const saved = forceSaveAs
          ? await bridge.saveMarkdownAs(suggestedName, markdown)
          : await bridge.saveMarkdown(suggestedName, markdown);
        if (!saved) {
          setStatus(
            forceSaveAs ? "已取消 Markdown 另存为" : "已取消 Markdown 保存"
          );
          return false;
        }
        savedFileName = saved.fileName;
      } else {
        downloadMarkdown(markdown, suggestedName);
      }
      setFileName(savedFileName);
      setDocumentKind("file");
      setSavedMarkdown(markdown);
      setStatus(
        forceSaveAs
          ? `Markdown 已另存为：${savedFileName}`
          : `Markdown 已保存：${savedFileName}`
      );
      return true;
    } catch (reason) {
      setAppError(
        reason instanceof Error
          ? reason.message
          : forceSaveAs
            ? "Markdown 另存为失败"
            : "Markdown 保存失败"
      );
      return false;
    }
  }

  async function handleSaveMarkdown() {
    return saveMarkdown();
  }

  async function handleSaveMarkdownAs() {
    return saveMarkdown(true);
  }

  async function handleOpenThemeDirectory() {
    try {
      setAppError("");
      const themeDirectory =
        await window.morphDocDesktop?.openThemeDirectory();
      if (themeDirectory) {
        setStatus(`自定义主题目录：${themeDirectory}`);
      }
    } catch (reason) {
      setAppError(
        reason instanceof Error
          ? reason.message
          : "无法打开自定义主题目录"
      );
    }
  }

  async function handleRefreshThemes() {
    try {
      setAppError("");
      await window.morphDocDesktop?.refreshThemes();
      setStatus("正在刷新主题清单…");
      setThemeRefreshKey((key) => {
        const nextKey = key + 1;
        themeRefreshTargetRef.current = nextKey;
        return nextKey;
      });
    } catch (reason) {
      setAppError(
        reason instanceof Error ? reason.message : "无法刷新主题清单"
      );
    }
  }

  async function generatePdf(download: boolean) {
    if (exportingPdf) {
      return;
    }

    setExportingPdf(true);
    setPdfError("");
    if (download) {
      setExportToast({
        status: "progress",
        title: "正在生成 PDF",
        detail: "正在渲染页面、图表和字体，请稍候"
      });
    } else {
      setStatus("正在生成精确预览…");
    }
    const requestedKey = pdfCacheKey;
    try {
      const resolved = await getOrRequestPdfExport(
        pdfRequest,
        pdfCache,
        previewPayload && window.morphDocDesktop
          ? () => requestDesktopPdfExport(previewPayload)
          : undefined
      );
      if (pdfRequestKeyRef.current !== requestedKey) {
        if (download) {
          setExportToast({
            status: "error",
            title: "PDF 导出已停止",
            detail: "文档已更新，请重新导出"
          });
        } else {
          setStatus("文档已更新，已丢弃过期 PDF");
        }
        return;
      }
      setPdfCache(resolved);
      const exported = resolved.result;
      if (download) {
        const saved = await downloadPdf(exported.blob, exported.fileName);
        if (!saved) {
          setExportToast(null);
          return;
        }
      }
      const pageDescription =
        exported.pageCount === undefined ? "" : `（${exported.pageCount} 页）`;
      const mermaidDescription =
        exported.mermaidErrorCount > 0
          ? `，${exported.mermaidErrorCount} 个 Mermaid 图表渲染失败`
          : "";
      const echartsDescription =
        exported.echartsErrorCount > 0
          ? `，${exported.echartsErrorCount} 个 ECharts 图表渲染失败`
          : "";
      const resultMessage = `${
        download ? "PDF 已导出" : "精确预览已生成"
      }${pageDescription}${echartsDescription}${mermaidDescription}`;
      if (download) {
        setExportToast({
          status: "success",
          title: `PDF 已导出${pageDescription}`,
          detail:
            echartsDescription || mermaidDescription
              ? `${echartsDescription}${mermaidDescription}`.replace(/^，/u, "")
              : "文件已保存"
        });
      } else {
        setStatus(resultMessage);
      }
    } catch (reason) {
      const message =
        reason instanceof Error ? reason.message : "PDF 导出失败";
      if (download) {
        setExportToast({
          status: "error",
          title: "PDF 导出失败",
          detail: message
        });
      } else {
        setPdfError(message);
        setStatus("精确预览失败");
      }
    } finally {
      setExportingPdf(false);
    }
  }

  async function generateDocx() {
    if (exportingDocx || docxCapability?.status !== "available") {
      return;
    }
    setExportingDocx(true);
    setExportToast({
      status: "progress",
      title: "正在生成 DOCX",
      detail: "正在转换样式并将图片和图表渲染为 PNG"
    });
    try {
      const request = {
        markdown,
        fileName: effectiveFileName,
        language: "zh-CN",
        resources: pastedResources,
        exportConfig,
        includeCover: effectiveIncludeCover,
        ...(shouldHideCover ? { hideCover: true } : {})
      };
      let diagnostics;
      if (window.morphDocDesktop) {
        const result = await requestDesktopDocxExport(request);
        if (!result.saved) {
          setExportToast(null);
          return;
        }
        diagnostics = result;
      } else {
        const result = await requestDocxExport(request);
        downloadDocx(result);
        diagnostics = result;
      }
      setExportToast({
        status: "success",
        title: "DOCX 已导出",
        detail: createDocxDiagnosticsMessage(diagnostics)
      });
    } catch (reason) {
      setExportToast({
        status: "error",
        title: "DOCX 导出失败",
        detail: reason instanceof Error ? reason.message : "DOCX 导出失败"
      });
    } finally {
      setExportingDocx(false);
    }
  }

  const refreshDesktopPrinters = useCallback(async () => {
    const listPrinters = window.morphDocDesktop?.listPrinters;
    if (!listPrinters) {
      return;
    }
    setPrintersLoading(true);
    try {
      const printers = await listPrinters();
      setPrintPrinters(printers);
    } catch (reason) {
      setPrintDialogError(
        cleanDesktopIpcError(reason, "无法读取系统打印机列表")
      );
    } finally {
      setPrintersLoading(false);
    }
  }, []);

  async function openPrintDialog() {
    if (exportBusy || !markdown.trim()) {
      return;
    }
    setPrintDialogError("");
    setPrintDialogOpen(true);
    if (window.morphDocDesktop) {
      void refreshDesktopPrinters();
    }
  }
  printHandlerRef.current = openPrintDialog;

  async function handleConfirmPrint(jobOptions: PrintJobOptions) {
    if (exportBusy || !markdown.trim()) {
      return;
    }

    const desktopPrintBridge = window.morphDocDesktop?.printDocument;
    if (desktopPrintBridge) {
      if (!previewPayload) {
        setPrintDialogError("文档仍在渲染中，请稍候重试");
        return;
      }

      const totalPages = Math.max(
        1,
        printThumbnails.length ||
          pdfCache?.result.pageCount ||
          previewPagination.total ||
          1
      );
      const pageRanges = buildPrintPageRanges(jobOptions, totalPages);

      setPrinting(true);
      setPrintDialogError("");
      setExportToast({
        status: "progress",
        title: "正在准备打印",
        detail: "正在通过 PDF 分页引擎渲染页面与图表"
      });
      try {
        const result = await desktopPrintBridge(previewPayload, {
          ...(jobOptions.deviceName
            ? { deviceName: jobOptions.deviceName }
            : {}),
          ...(pageRanges.length > 0 ? { pageRanges } : {}),
          copies: jobOptions.copies,
          collate: jobOptions.collate,
          color: jobOptions.colorMode === "color",
          duplexMode: jobOptions.duplexMode,
          silent: Boolean(jobOptions.deviceName)
        });
        if (!result.printed) {
          setExportToast(null);
          setStatus("已取消打印");
          setPrintDialogOpen(false);
          return;
        }
        const errorHints = [
          result.echartsErrors.length > 0
            ? `${result.echartsErrors.length} 个 ECharts 图表渲染失败`
            : "",
          result.mermaidErrors.length > 0
            ? `${result.mermaidErrors.length} 个 Mermaid 图表渲染失败`
            : ""
        ]
          .filter(Boolean)
          .join("，");
        setPrintDialogOpen(false);
        setExportToast({
          status: "success",
          title: `已投递打印作业（${result.pageCount} 页）`,
          detail:
            errorHints ||
            (jobOptions.deviceName
              ? `打印机 ${jobOptions.deviceName} · ${jobOptions.copies} 份`
              : "已交由系统打印队列处理")
        });
      } catch (reason) {
        const message = cleanDesktopIpcError(reason, "打印失败");
        setPrintDialogError(message);
        setExportToast({
          status: "error",
          title: "打印失败",
          detail: message
        });
      } finally {
        setPrinting(false);
      }
      return;
    }

    setPrinting(true);
    setPrintDialogError("");
    setExportToast({
      status: "progress",
      title: "正在准备打印",
      detail: "正在通过固定版本 Chromium PDF 引擎排版分页"
    });
    const requestedKey = pdfCacheKey;
    try {
      const resolved = await getOrRequestPdfExport(pdfRequest, pdfCache);
      if (pdfRequestKeyRef.current !== requestedKey) {
        const stoppedMsg = "文档已更新，请重新触发打印";
        setPrintDialogError(stoppedMsg);
        setExportToast({
          status: "error",
          title: "打印已停止",
          detail: stoppedMsg
        });
        return;
      }
      setPdfCache(resolved);
      const outcome = await executeWebDirectPrint({
        blob: resolved.result.blob,
        previewFrameWindow: previewFrameRef.current?.contentWindow,
        canFallbackToPreviewFrame:
          previewMode === "quick" &&
          previewFrameReady &&
          Boolean(previewFrameRef.current?.contentWindow)
      });
      const pageDescription =
        resolved.result.pageCount === undefined
          ? ""
          : `（${resolved.result.pageCount} 页）`;
      setPrintDialogOpen(false);
      setExportToast({
        status: "success",
        title: `已拉起系统打印${pageDescription}`,
        detail:
          outcome.method === "preview-frame-fallback"
            ? "已回退至分页预览帧拉起打印"
            : "直接由 PDF 分页引擎出纸，未写入临时文件"
      });
    } catch (reason) {
      const message = cleanDesktopIpcError(reason, "打印失败");
      setPrintDialogError(message);
      setExportToast({
        status: "error",
        title: "打印失败",
        detail: message
      });
    } finally {
      setPrinting(false);
    }
  }

  function handlePreviewModeChange(mode: PreviewMode) {
    if (mode === previewMode) {
      return;
    }
    const keepsFrame =
      previewMode !== "precise" && mode !== "precise";
    setPreviewMode(mode);
    if (!keepsFrame) {
      setPreviewFrameReady(false);
    }
    setQuickPreviewContentHeight(undefined);
    setPreviewPagination({ current: 0, total: 0 });
    previewScrollRef.current?.scrollTo({ top: 0 });
    if (mode === "precise" && !cachedPdf) {
      void generatePdf(false);
    }
  }

  previewPageChangeRef.current = handlePreviewPageChange;
  updatePreviewPageRef.current = updatePreviewCurrentPage;
  previewCallbacksRef.current = {
    dismissMediaOverlays,
    doubleClickSync: handleDoubleClickSource,
    openMediaContextMenu,
    refreshOutlineMeasurements,
    synchronizeScrollFromEditor,
    updatePreviewCurrentPage,
    updateActiveOutlineHeading
  };

  function handlePreviewScroll() {
    // 严格遵守 C23 单向同步契约：预览区滚动绝不反向拉扯编辑区
    updatePreviewCurrentPage();
    updateActiveOutlineHeading();
  }

  function handleThemeSelect(nextThemeId: string) {
    const nextTheme = themes.find((theme) => theme.id === nextThemeId);
    if (nextTheme) {
      setExportConfig((currentConfig) =>
        selectTheme(currentConfig, nextTheme)
      );
    }
  }

  const activeToolbarState = useMemo(
    () =>
      editorView
        ? getActiveToolbarState(editorView)
        : {
            headingCommandId: "heading-0",
            activeCommands: {}
          },
    [editorView, editorStateVersion]
  );

  const disabledToolbarCommands = useMemo(() => {
    const resultMap: Record<string, boolean> = {};
    for (const commandId of toolbarCommandIds) {
      const command = getMarkdownEditorCommand(commandId);
      if (
        command &&
        editorView &&
        command.isEnabled?.({ view: editorView }) === false
      ) {
        resultMap[commandId] = true;
      }
    }
    return resultMap;
  }, [editorView, editorStateVersion]);

  const docxDisabledReason = !markdown.trim()
    ? "文档内容为空"
    : docxCapabilityError
      ? docxCapabilityError
      : !docxCapability
        ? "正在检测 DOCX 导出能力"
        : docxCapability.status === "available"
          ? undefined
          : docxCapability.message;
  const exportBusy = exportingPdf || exportingDocx || printing;
  const printDisabled =
    exportBusy ||
    !markdown.trim() ||
    (Boolean(window.morphDocDesktop?.printDocument) && !previewPayload);
  const exportCommands: TitlebarExportCommand[] = [
    {
      id: "pdf",
      label: "PDF",
      description: "固定版式，适合打印与归档",
      disabled: exportBusy || !markdown.trim(),
      disabledReason: !markdown.trim()
        ? "文档内容为空"
        : exportBusy
          ? "已有导出任务正在进行"
          : undefined,
      busy: exportingPdf,
      onSelect: () => generatePdf(true)
    },
    {
      id: "docx",
      label: "DOCX",
      description: "保留样式，可在 Word 与 WPS 中编辑",
      disabled: exportBusy || Boolean(docxDisabledReason),
      disabledReason: exportBusy ? "已有导出任务正在进行" : docxDisabledReason,
      busy: exportingDocx,
      onSelect: generateDocx
    }
  ];

  const stageState =
    previewMode === "precise"
      ? exportingPdf && !cachedPdf
        ? "loading-precise"
        : !cachedPdf
          ? "needs-precise"
          : "ready"
      : "ready";

  return (
    <HostPlatformProvider platform={hostPlatform}>
      <div
        className="md-ui-root"
        data-md-theme={uiTheme}
        data-md-platform={hostPlatform}
        data-md-effects={uiEffects}
        style={{ height: "100%" }}
      >
        <input
          ref={markdownFileInputRef}
          hidden
          type="file"
          accept=".md,.markdown,text/markdown"
          onChange={handleFileChange}
        />

        <WorkspaceShell
          editorOpen={editorOpen}
          onEditorOpenChange={(nextOpen) => {
            setEditorOpen(nextOpen);
            if (nextOpen) {
              window.requestAnimationFrame(() => editorRef.current?.focus());
            }
          }}
          editorWidthRatio={editorWidthRatio}
          onEditorWidthRatioChange={(nextRatio) => {
            setEditorWidthRatio(nextRatio);
            saveEditorWidthRatio(nextRatio);
          }}
          fileDropActive={fileDropActive}
          fileDropHint={fileDropHint}
          uiTheme={uiTheme}
          onToggleUiTheme={() =>
            setUiTheme((current) => (current === "light" ? "dark" : "light"))
          }
          uiEffects={uiEffects}
          onToggleUiEffects={() =>
            setUiEffects((current) =>
              current === "liquid" ? "reduced" : "liquid"
            )
          }
          onOpenSettings={() => setSettingsOpen(true)}
          documentActions={{
            onOpenMarkdown: handleOpenMarkdown,
            onNewMarkdown: requestNewMarkdown,
            onSaveMarkdown: () => void handleSaveMarkdown(),
            onSaveMarkdownAs: () => void handleSaveMarkdownAs(),
            onOpenTutorial: (id) => void handleOpenTutorialById(id),
            onOpenThemeSample: (id) => void handleOpenThemeSampleById(id),
            onOpenThemeDirectory: () => void handleOpenThemeDirectory(),
            onRefreshThemes: () => void handleRefreshThemes()
          }}
          tutorials={builtinTutorials.map((tutorial) => ({
            id: tutorial.id,
            name: tutorial.name
          }))}
          themeSampleGroups={titlebarSampleGroups}
          titlebar={{
            documentName: documentDisplayName,
            unsaved: showUnsavedState,
            statusText: error || status,
            hasError: Boolean(error),
            exportCommands,
            onPrint: () => void openPrintDialog(),
            printDisabled,
            printing,
            simulateWindowControls: false,
            windowMaximized,
            ...(hostPlatform === "windows" && window.morphDocDesktop
              ? {
                  onWindowMinimize: () =>
                    void window.morphDocDesktop?.windowMinimize?.(),
                  onWindowToggleMaximize: () =>
                    void window.morphDocDesktop
                      ?.windowToggleMaximize?.()
                      .then((maximized) => setWindowMaximized(maximized)),
                  onWindowClose: () =>
                    void window.morphDocDesktop?.windowClose?.()
                }
              : {})
          }}
          scrollSyncEnabled={scrollSyncEnabled}
          onToggleScrollSync={handleToggleScrollSync}
          outlineOpen={outlineOpen}
          onOutlineOpenChange={setOutlineOpen}
          outlineItems={outlineItems}
          activeOutlineId={activeOutlineId}
          outlinePinned={outlinePinned}
          onOutlinePinnedChange={setOutlinePinned}
          onSelectOutlineItem={handleSelectOutlineItem}
          fenceBlocks={fenceBlockItems}
          onSelectFenceBlock={handleSelectFenceBlock}
          fenceNavigatorPinned={fenceNavigatorPinned}
          onFenceNavigatorPinnedChange={setFenceNavigatorPinned}
          editorFooter={
            <div className="editor-footer-stats" aria-label="文档统计与同步状态">
              <div className="editor-footer-stats__group">
                <span>{markdownStats.lines} 行</span>
                <span>{markdownStats.words} 词</span>
                <span>{markdownStats.nonWhitespaceCharacters} 字</span>
                {previewPagination.total > 0 ? (
                  <span>约 {previewPagination.total} 页</span>
                ) : null}
              </div>
              <span
                className={`editor-footer-stats__sync${scrollSyncEnabled ? " is-active" : ""}`}
              >
                {scrollSyncEnabled ? "预览单向跟随中" : "双栏独立滚动"}
              </span>
            </div>
          }
          editorToolbar={
            <MarkdownToolbar
              enabled={Boolean(editorView)}
              activeHintId={activeToolbarState.headingCommandId}
              activeCommands={activeToolbarState.activeCommands}
              disabledCommands={disabledToolbarCommands}
              onCommand={(commandId) => {
                if (editorView) {
                  executeMarkdownEditorCommand(commandId, {
                    view: editorView
                  });
                }
              }}
              onOpenStudio={handleOpenStudioEntry}
              onInsertTable={(columns, rows) => {
                if (editorView) {
                  insertMarkdownTable(editorView, columns, rows);
                }
              }}
            />
          }
          editorContent={
            <MarkdownEditor
              ref={editorRef}
              value={markdown}
              documentVersion={editorDocumentVersion}
              onChange={setMarkdown}
              onEditorReady={setEditorView}
              onViewUpdate={() =>
                setEditorStateVersion((version) => version + 1)
              }
              onScroll={synchronizeScrollFromEditor}
              onPasteImage={handlePasteImage}
            />
          }
          preview={{
            documentTitle: result?.metadata.title || "未命名文档",
            previewMode,
            onPreviewModeChange: handlePreviewModeChange,
            preciseBusy: exportingPdf,
            themeId,
            themeGroups: previewThemeGroups,
            onThemeChange: handleThemeSelect,
            coverEnabled,
            onCoverEnabledChange: setCoverEnabled,
            currentPage: previewPagination.current,
            totalPages: previewPagination.total,
            onPageChange: handlePreviewPageChange,
            zoomPercent: previewZoom,
            onZoomChange: setPreviewZoom,
            stageState,
            rawContent: true,
            scrollContainerRef: previewScrollRef,
            onScroll: handlePreviewScroll,
            zoomHudTrigger,
            onRequestPreciseGenerate: () => void generatePdf(false),
            children:
              previewMode !== "precise" ? (
                <div
                  className={`paper${
                    previewMode === "continuous" ? " continuous-paper" : ""
                  }`}
                  style={paperStyle}
                >
                  {previewPayload ? (
                    <iframe
                      ref={previewFrameRef}
                      className="preview-frame"
                      scrolling="no"
                      style={previewFrameStyle}
                      title="文档内容预览"
                      sandbox="allow-same-origin allow-scripts allow-modals"
                      src="/preview-frame.html"
                    />
                  ) : (
                    <div className="preview-loading">
                      正在生成文档预览…
                    </div>
                  )}
                </div>
              ) : cachedPdf ? (
                <Suspense
                  fallback={
                    <div className="precise-pdf-status">
                      正在加载 PDF 查看器…
                    </div>
                  }
                >
                  <PrecisePdfPreview
                    blob={cachedPdf.blob}
                    zoomPercent={previewZoom}
                    onExternalLink={handlePagedPreviewLink}
                    onNavigateToPage={handlePreviewPageChange}
                    onPageCount={handlePrecisePageCount}
                  />
                </Suspense>
              ) : null
          }}
          overlays={
            <>
              <ExportToast
                toast={exportToast}
                onDismiss={dismissExportToast}
              />
              {studioState?.open ? (
                <VisualBlockStudioDialog
                  open={studioState.open}
                  sessionKey={studioState.sessionKey}
                  kind={studioState.kind}
                  initialCode={studioState.initialCode}
                  editingExistingBlock={Boolean(studioState.targetBlock)}
                  initialMathMode={studioState.mathMode}
                  initialMermaidLayout={studioState.mermaidLayout}
                  initialEChartsTheme={studioState.echartsTheme}
                  echartsThemes={echartsThemes.map((item) => ({
                    value: item.id,
                    label: item.label
                  }))}
                  diagnostics={studioDiagnostics}
                  renderPreview={(context: StudioPreviewContext) =>
                    context.kind === "front-matter" ? null : (
                      <StudioLivePreview
                        context={context}
                        mermaidTheme={exportConfig.mermaid?.theme || "default"}
                        onDiagnosticsChange={setStudioDiagnostics}
                        onRenderedSvgChange={(svg) => {
                          studioRenderedSvgRef.current = svg;
                        }}
                      />
                    )
                  }
                  onCopyPreviewImage={(context) =>
                    void handleCopyPngForMedia({
                      kind: context.kind === "echarts" ? "echarts" : "mermaid",
                      title: `${context.kind}-diagram`,
                      svgMarkup: studioRenderedSvgRef.current ?? undefined
                    })
                  }
                  onExportPreviewImage={(context) =>
                    handleOpenAssetExportForContext({
                      mediaKind:
                        context.kind === "echarts" ? "echarts" : "mermaid",
                      mediaTitle:
                        context.kind === "echarts"
                          ? "ECharts 数据图表"
                          : "Mermaid 流程图",
                      fileName: `${context.kind}-diagram`,
                      sourceCode: context.code,
                      svgMarkup: studioRenderedSvgRef.current ?? undefined,
                      mermaidLayout: context.mermaidLayout,
                      echartsTheme: context.echartsTheme
                    })
                  }
                  onApply={handleApplyVisualStudio}
                  onClose={closeVisualStudio}
                />
              ) : null}
              {mediaContextMenu?.open ? (
                <PreviewMediaContextMenu
                  open={mediaContextMenu.open}
                  x={mediaContextMenu.x}
                  y={mediaContextMenu.y}
                  target={mediaContextMenu.target}
                  busyAction={mediaBusyAction}
                  onCopyPng={(target) =>
                    void handleCopyPngForMedia({
                      kind: target.kind,
                      title: target.title || target.alt,
                      svgMarkup: mediaContextMenu.svgMarkup,
                      imageSrc: mediaContextMenu.imageSrc || target.src
                    })
                  }
                  onCopySvg={
                    mediaContextMenu.svgMarkup
                      ? () =>
                          void handleCopySvgForMedia(mediaContextMenu.svgMarkup)
                      : undefined
                  }
                  onSaveAs={(target) =>
                    handleOpenAssetExportForContext({
                      mediaKind: target.kind,
                      mediaTitle: target.title || target.alt || "图片导出",
                      fileName: target.title || target.alt || `${target.kind}-export`,
                      sourceCode: mediaContextMenu.sourceCode,
                      svgMarkup: mediaContextMenu.svgMarkup,
                      imageSrc: mediaContextMenu.imageSrc || target.src
                    })
                  }
                  onEditInStudio={
                    mediaContextMenu.target.kind === "mermaid" ||
                    mediaContextMenu.target.kind === "echarts"
                      ? (target) => {
                          const targetKind = target.kind as "mermaid" | "echarts";
                          const sameKindFences = editableBlocks.filter(
                            (block) => block.kind === targetKind
                          );
                          const matchedFence =
                            typeof target.fenceIndex === "number"
                              ? sameKindFences[target.fenceIndex]
                              : sameKindFences[0];
                          setEditorOpen(true);
                          if (matchedFence) {
                            window.requestAnimationFrame(() =>
                              editorRef.current?.scrollToLine(matchedFence.line)
                            );
                          }
                          openVisualStudio(targetKind, matchedFence);
                        }
                      : undefined
                  }
                  onClose={dismissMediaOverlays}
                />
              ) : null}
              {assetExportDialog?.open ? (
                <AssetExportDialog
                  open={assetExportDialog.open}
                  mediaKind={assetExportDialog.mediaKind}
                  svgSupported={Boolean(
                    assetExportDialog.svgMarkup || assetExportDialog.sourceCode
                  )}
                  mediaTitle={assetExportDialog.mediaTitle}
                  initialFileName={assetExportDialog.initialFileName}
                  exporting={exportingAsset}
                  renderThumbnail={
                    assetExportDialog.svgMarkup
                      ? () => (
                          <div className="asset-export-thumb-svg">
                            <SvgBlobPreview
                              svg={assetExportDialog.svgMarkup ?? ""}
                              alt={assetExportDialog.mediaTitle}
                              className="asset-export-thumb-img"
                            />
                          </div>
                        )
                      : assetExportDialog.imageSrc
                        ? () => (
                            <img
                              className="asset-export-thumb-img"
                              src={assetExportDialog.imageSrc}
                              alt={assetExportDialog.mediaTitle}
                            />
                          )
                        : undefined
                  }
                  onCopyPng={() =>
                    void handleCopyPngForMedia({
                      kind: assetExportDialog.mediaKind,
                      title: assetExportDialog.mediaTitle,
                      svgMarkup: assetExportDialog.svgMarkup,
                      imageSrc: assetExportDialog.imageSrc
                    })
                  }
                  onExport={(options) => void handleConfirmAssetExport(options)}
                  onClose={() => setAssetExportDialog(null)}
                />
              ) : null}
              <ExportSettingsDrawer
                open={settingsOpen}
                value={exportConfigToUiSettings(exportConfig)}
                themeName={selectedTheme?.name ?? exportConfig.themeId}
                themeHasPageDefaults={Boolean(selectedTheme?.pageDefaults)}
                echartsThemes={echartsThemes}
                onChange={(nextUiSettings) =>
                  setExportConfig((currentConfig) =>
                    applyUiSettingsToExportConfig(currentConfig, nextUiSettings)
                  )
                }
                onReset={() => setExportConfig(resetExportConfig())}
                onResetMarginsToTheme={() =>
                  setExportConfig((currentConfig) =>
                    applyThemeDefaults(
                      {
                        ...currentConfig,
                        paper: {
                          ...currentConfig.paper,
                          marginMode: "theme"
                        }
                      },
                      selectedTheme
                    )
                  )
                }
                onResetDecorationsToTheme={() =>
                  setExportConfig((currentConfig) =>
                    applyThemeDefaults(
                      {
                        ...currentConfig,
                        pageDecorationsMode: "theme"
                      },
                      selectedTheme
                    )
                  )
                }
                onClose={() => setSettingsOpen(false)}
              />
              <PrintDialog
                open={printDialogOpen}
                mode={window.morphDocDesktop ? "desktop" : "web"}
                documentName={documentDisplayName}
                layoutSummary={{
                  paperFormat: exportConfig.paper.format,
                  orientation: exportConfig.paper.orientation,
                  themeName: selectedTheme?.name ?? exportConfig.themeId,
                  totalPages: Math.max(
                    1,
                    printThumbnails.length ||
                      pdfCache?.result.pageCount ||
                      previewPagination.total ||
                      1
                  )
                }}
                thumbnails={printThumbnails}
                thumbnailsLoading={printThumbnailsLoading}
                printers={printPrinters}
                printersLoading={printersLoading}
                onRefreshPrinters={
                  window.morphDocDesktop
                    ? () => void refreshDesktopPrinters()
                    : undefined
                }
                printing={printing}
                errorMessage={printDialogError || undefined}
                onOpenLayoutSettings={() => {
                  setPrintDialogOpen(false);
                  setSettingsOpen(true);
                }}
                onSaveAsPdf={() => {
                  setPrintDialogOpen(false);
                  void generatePdf(true);
                }}
                onSubmit={(jobOptions) => void handleConfirmPrint(jobOptions)}
                onClose={() => setPrintDialogOpen(false)}
              />
              {documentDialog?.type === "new-location" ? (
                <DocumentActionDialog
                  open
                  type="new-location"
                  onCurrentWindow={requestCurrentWindowNew}
                  onNewWindow={() => void createMarkdownInNewWindow()}
                  onCancel={cancelDocumentDialog}
                />
              ) : documentDialog?.type === "unsaved" ? (
                <DocumentActionDialog
                  open
                  type="unsaved"
                  busy={documentActionBusy}
                  onSave={() => void saveBeforePendingDocumentAction()}
                  onDiscard={discardPendingDocumentChanges}
                  onCancel={cancelDocumentDialog}
                />
              ) : null}
            </>
          }
        />
      </div>
    </HostPlatformProvider>
  );
}
