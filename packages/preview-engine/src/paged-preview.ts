import {
  type MarkdownDocumentMetadata,
  type PagedDocumentPayload
} from "@tidaltolabs/morphdoc-core";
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
    };

export const documentBaseCss = `
:root {
  color-scheme: light;
  background: transparent;
}

* {
  box-sizing: border-box;
}

html,
body {
  width: 100%;
  min-width: 0;
  margin: 0;
  padding: 0;
  overflow: hidden;
  background: transparent;
}

img,
svg {
  max-width: 100%;
}

/* KaTeX 的重音符等内联 SVG 是 position:absolute，参照物 .accent-body 的宽度按设计为 0，
   其尺寸完全由 KaTeX 自己的内联样式决定。上面的全局 max-width:100% 会把它们夹成 0 宽，
   重音符箭头因此消失，所以公式内部的 SVG 不受这条约束。 */
.katex svg {
  max-width: none;
}

#write pre.md-fences,
#write .md-code-pagination-chunk {
  min-width: 0;
  max-width: 100%;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  word-break: break-word;
}

#write pre.md-fences > code,
#write .md-code-pagination-chunk > code {
  display: block;
  min-width: 0;
  max-width: 100%;
  padding: 0;
  padding-left: 8px;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  font-size: inherit;
  font-weight: inherit;
  line-height: inherit;
  white-space: inherit;
  overflow-wrap: inherit;
  word-break: inherit;
}

.md-document-image-block {
  break-inside: avoid;
  page-break-inside: avoid;
  text-align: center;
}

.md-document-image-block > .md-document-image {
  display: block;
  margin-inline: auto;
}

.md-document-image-caption {
  margin-top: 0.55em;
  color: #64748b;
  font-size: 0.875em;
  line-height: 1.5;
  text-align: center;
}

#write table {
  width: 100%;
  table-layout: auto;
}

#write table[data-stabilized-columns="true"] {
  table-layout: fixed !important;
}

#write th,
#write td {
  overflow-wrap: anywhere;
  word-break: break-word;
}

#write th code,
#write td code {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.mermaid {
  display: flex;
  justify-content: center;
  margin: 1.5em 0;
  overflow: visible;
}

.mermaid-error {
  display: block;
  padding: 0.85em 1em;
  border: 1px solid #dc2626;
  color: #991b1b;
  background: #fef2f2;
  white-space: pre-wrap;
}

.md-echarts {
  break-inside: avoid;
  page-break-inside: avoid;
}
`;

export const documentInteractionCss = `
:where(#write a[href]) {
  color: var(--md-link-color, var(--md-accent, #0969da));
  text-decoration-line: underline;
  text-decoration-thickness: 0.08em;
  text-underline-offset: 0.16em;
  cursor: pointer;
}

:where(#write a[href]:hover) {
  color: var(--md-link-hover-color, #0550ae);
}

:where(#write a[href]:focus-visible) {
  border-radius: 2px;
  outline: 2px solid currentColor;
  outline-offset: 2px;
}
`;

export const continuousDocumentGeometryCss = `
html,
body,
#preview-root {
  height: auto !important;
  min-height: 0 !important;
  overflow: hidden !important;
  background: transparent !important;
}

#preview-root {
  padding: 34px 0;
}

#write {
  width: 100% !important;
  max-width: none !important;
  height: auto !important;
  min-height: 0 !important;
  margin: 0 !important;
  padding: 16mm !important;
  background: #fff;
  box-shadow: 0 3px 16px rgb(34 43 38 / 16%);
}

#write[data-continuous-render-stage="true"] {
  position: fixed !important;
  inset: 0 auto auto 0 !important;
  z-index: -1 !important;
  visibility: hidden !important;
  pointer-events: none !important;
}
`;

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
    (candidate.layout === "paged" ||
      candidate.layout === "continuous") &&
    Boolean(candidate.payload) &&
    typeof candidate.payload?.articleHtml === "string" &&
    typeof candidate.payload?.themeCss === "string"
  );
}

export function isPagedPreviewFrameMessage(
  value: unknown
): value is PagedPreviewFrameMessage {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Partial<PagedPreviewFrameMessage>;
  if (
    candidate.scope !== PAGED_PREVIEW_MESSAGE_SCOPE ||
    !["ready", "link", "rendering", "rendered", "error"].includes(
      candidate.type ?? ""
    )
  ) {
    return false;
  }

  if (candidate.type === "ready") {
    return true;
  }

  if (candidate.type === "link") {
    return (
      typeof candidate.href === "string" &&
      candidate.href.trim().length > 0
    );
  }

  if (candidate.type === "rendering") {
    return (
      Number.isInteger(candidate.requestId) &&
      (candidate.layout === "paged" ||
        candidate.layout === "continuous")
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
    (rendered.layout === "paged" ||
      rendered.layout === "continuous") &&
    Number.isInteger(rendered.pageCount) &&
    typeof rendered.contentHeight === "number" &&
    Number.isFinite(rendered.contentHeight) &&
    rendered.contentHeight > 0 &&
    Array.isArray(rendered.echartsErrors) &&
    Array.isArray(rendered.mermaidErrors)
  );
}
