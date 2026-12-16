import type {
  MarkdownDocumentMetadata,
  PagedDocumentPayload
} from "@tidaltolabs/markdown-document/config";
import type {
  MermaidOutputMode,
  PagedRenderTarget
} from "@tidaltolabs/markdown-document/browser";

/** 分页预览 iframe `postMessage` 通信作用域标识 */
export const PAGED_PREVIEW_MESSAGE_SCOPE = "morphdoc:paged-preview";

export type PreviewMetadata = MarkdownDocumentMetadata;
export type PagedPreviewPayload = PagedDocumentPayload;

export interface PagedPreviewRenderRequest {
  scope: typeof PAGED_PREVIEW_MESSAGE_SCOPE;
  type: "render";
  requestId: number;
  layout: "paged" | "continuous";
  payload: PagedPreviewPayload;
}

export type PagedPreviewFrameMessage =
  | {
      scope: typeof PAGED_PREVIEW_MESSAGE_SCOPE;
      type: "ready";
    }
  | {
      scope: typeof PAGED_PREVIEW_MESSAGE_SCOPE;
      type: "link";
      href: string;
    }
  | {
      scope: typeof PAGED_PREVIEW_MESSAGE_SCOPE;
      type: "rendering";
      requestId: number;
      layout: "paged" | "continuous";
    }
  | {
      scope: typeof PAGED_PREVIEW_MESSAGE_SCOPE;
      type: "rendered";
      requestId: number;
      layout: "paged" | "continuous";
      pageCount: number;
      contentHeight: number;
      echartsErrors: string[];
      mermaidErrors: string[];
    }
  | {
      scope: typeof PAGED_PREVIEW_MESSAGE_SCOPE;
      type: "error";
      requestId: number;
      message: string;
    }
  | {
      scope: typeof PAGED_PREVIEW_MESSAGE_SCOPE;
      type: "zoom-wheel";
      deltaY: number;
    }
  | {
      scope: typeof PAGED_PREVIEW_MESSAGE_SCOPE;
      type: "file-drag-enter";
      itemCount: number;
    }
  | {
      scope: typeof PAGED_PREVIEW_MESSAGE_SCOPE;
      type: "file-drag-leave";
    }
  | {
      scope: typeof PAGED_PREVIEW_MESSAGE_SCOPE;
      type: "file-drop";
      files: File[];
    }
  | {
      scope: typeof PAGED_PREVIEW_MESSAGE_SCOPE;
      type: "double-click-source";
      headingIndex?: number;
      textSnippet: string;
    }
  | {
      scope: typeof PAGED_PREVIEW_MESSAGE_SCOPE;
      type: "dismiss-overlays";
    }
  | {
      scope: typeof PAGED_PREVIEW_MESSAGE_SCOPE;
      type: "media-context-menu";
      kind: "mermaid" | "echarts" | "image";
      clientX: number;
      clientY: number;
      fenceIndex?: number;
      title?: string;
      alt?: string;
      src?: string;
      svgMarkup?: string;
    };

/** 构造发往预览 iframe 的渲染请求消息 */
export function createPagedPreviewRenderRequest(
  requestId: number,
  payload: PagedPreviewPayload,
  layout: "paged" | "continuous" = "paged"
): PagedPreviewRenderRequest {
  return {
    scope: PAGED_PREVIEW_MESSAGE_SCOPE,
    type: "render",
    requestId,
    layout,
    payload
  };
}

/** 校验来自父窗口的渲染请求消息结构 */
export function isPagedPreviewRenderRequest(
  value: unknown
): value is PagedPreviewRenderRequest {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Partial<PagedPreviewRenderRequest>;
  return (
    candidate.scope === PAGED_PREVIEW_MESSAGE_SCOPE &&
    candidate.type === "render" &&
    Number.isInteger(candidate.requestId) &&
    (candidate.layout === "paged" || candidate.layout === "continuous") &&
    Boolean(candidate.payload) &&
    typeof candidate.payload?.articleHtml === "string" &&
    typeof candidate.payload?.themeCss === "string"
  );
}

/** 校验来自预览 iframe 的状态通知与事件消息 */
export function isPagedPreviewFrameMessage(
  value: unknown
): value is PagedPreviewFrameMessage {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Partial<PagedPreviewFrameMessage>;
  if (
    candidate.scope !== PAGED_PREVIEW_MESSAGE_SCOPE ||
    ![
      "ready",
      "link",
      "rendering",
      "rendered",
      "error",
      "zoom-wheel",
      "file-drag-enter",
      "file-drag-leave",
      "file-drop",
      "double-click-source",
      "dismiss-overlays",
      "media-context-menu"
    ].includes(candidate.type ?? "")
  ) {
    return false;
  }

  if (
    candidate.type === "ready" ||
    candidate.type === "file-drag-leave" ||
    candidate.type === "dismiss-overlays"
  ) {
    return true;
  }

  if (candidate.type === "file-drag-enter") {
    return (
      typeof candidate.itemCount === "number" &&
      Number.isInteger(candidate.itemCount) &&
      candidate.itemCount >= 0
    );
  }

  if (candidate.type === "file-drop") {
    return (
      Array.isArray(candidate.files) &&
      candidate.files.every(
        (item) =>
          Boolean(item) &&
          typeof item === "object" &&
          typeof (item as Partial<File>).name === "string"
      )
    );
  }

  if (candidate.type === "double-click-source") {
    const doubleClick = candidate as Partial<
      Extract<PagedPreviewFrameMessage, { type: "double-click-source" }>
    >;
    const validHeadingIndex =
      doubleClick.headingIndex === undefined ||
      (typeof doubleClick.headingIndex === "number" &&
        Number.isInteger(doubleClick.headingIndex) &&
        doubleClick.headingIndex >= 0);
    return (
      validHeadingIndex &&
      typeof doubleClick.textSnippet === "string" &&
      doubleClick.textSnippet.trim().length > 0
    );
  }

  if (candidate.type === "media-context-menu") {
    const menu = candidate as Partial<
      Extract<PagedPreviewFrameMessage, { type: "media-context-menu" }>
    >;
    const validKind =
      menu.kind === "mermaid" ||
      menu.kind === "echarts" ||
      menu.kind === "image";
    const validFenceIndex =
      menu.fenceIndex === undefined ||
      (typeof menu.fenceIndex === "number" &&
        Number.isInteger(menu.fenceIndex) &&
        menu.fenceIndex >= 0);
    const validOptionalStrings =
      (menu.title === undefined || typeof menu.title === "string") &&
      (menu.alt === undefined || typeof menu.alt === "string") &&
      (menu.src === undefined || typeof menu.src === "string") &&
      (menu.svgMarkup === undefined || typeof menu.svgMarkup === "string");
    return (
      validKind &&
      typeof menu.clientX === "number" &&
      Number.isFinite(menu.clientX) &&
      typeof menu.clientY === "number" &&
      Number.isFinite(menu.clientY) &&
      validFenceIndex &&
      validOptionalStrings
    );
  }

  if (candidate.type === "zoom-wheel") {
    return (
      typeof candidate.deltaY === "number" &&
      Number.isFinite(candidate.deltaY)
    );
  }

  if (candidate.type === "link") {
    return (
      typeof candidate.href === "string" && candidate.href.trim().length > 0
    );
  }

  if (candidate.type === "rendering") {
    return (
      Number.isInteger(candidate.requestId) &&
      (candidate.layout === "paged" || candidate.layout === "continuous")
    );
  }

  if (candidate.type === "error") {
    return (
      Number.isInteger(candidate.requestId) &&
      typeof candidate.message === "string"
    );
  }

  if (candidate.type !== "rendered") {
    return false;
  }
  const rendered = candidate as Partial<
    Extract<PagedPreviewFrameMessage, { type: "rendered" }>
  >;
  return (
    Number.isInteger(rendered.requestId) &&
    (rendered.layout === "paged" || rendered.layout === "continuous") &&
    Number.isInteger(rendered.pageCount) &&
    typeof rendered.contentHeight === "number" &&
    Number.isFinite(rendered.contentHeight) &&
    rendered.contentHeight > 0 &&
    Array.isArray(rendered.echartsErrors) &&
    Array.isArray(rendered.mermaidErrors)
  );
}

/** 从预览页面查询串解析渲染目标模式（`preview` 或 `pdf`） */
export function resolvePagedRenderTarget(search: string): PagedRenderTarget {
  const target = new URLSearchParams(search).get("target");
  return target === "pdf" ? "pdf" : "preview";
}

/** 从预览页面查询串解析 Mermaid 输出形态（`inline-svg` 或 `svg-image`） */
export function resolveMermaidOutputMode(search: string): MermaidOutputMode {
  return new URLSearchParams(search).get("mermaid-output") === "inline-svg"
    ? "inline-svg"
    : "svg-image";
}
