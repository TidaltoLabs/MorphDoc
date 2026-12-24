import echartsCss from "@tidaltolabs/markdown-echarts/styles.css?inline";
import htmlBaseCss from "@tidaltolabs/markdown-html/styles.css?inline";
import {
  PagedDocumentRuntime,
  SHARED_HIGHLIGHT_CSS
} from "@tidaltolabs/markdown-document/browser";
import { renderDocxMediaCapturePlan } from "@tidaltolabs/markdown-docx/browser";
import {
  isPagedPreviewRenderRequest,
  PAGED_PREVIEW_MESSAGE_SCOPE,
  resolveMermaidOutputMode,
  resolvePagedRenderTarget,
  type PagedPreviewFrameMessage,
  type PagedPreviewPayload
} from "./preview-protocol";
import katexCss from "katex/dist/katex.min.css?inline";
import {
  beginPreviewFrameRender,
  completePreviewFrameRender
} from "./preview-frame-visibility";
import { hasDraggedFiles } from "./file-drop";
import { withHiddenWindowAnimationFrames } from "./hidden-window-animation-frame";
import { decodeSvgDataUrl } from "./media-export";

function getPreviewRoot() {
  const element = document.querySelector<HTMLElement>("#preview-root");
  if (!element) {
    throw new Error("分页预览容器不存在");
  }
  return element;
}

const previewRoot = getPreviewRoot();
/** Paged.js 分页后会移除第 2..N 页重复的 `#write` ID，统一以属性选择器兼容分页与连续模式 */
const PREVIEW_DOC_ROOT = ':is(#write, [data-paging-document], [data-id="write"])';
/** 防止主题中的 `#write svg { max-width: 100%; height: auto; }` 将 KaTeX 根号等矢量压扁为 0.2px 隐形线条 */
const KATEX_SVG_POLISH_CSS =
  ':is(#write, [data-md-html-root], [data-paging-document], [data-id="write"]) .katex svg { max-width: none; height: inherit; }';
const renderTarget = resolvePagedRenderTarget(window.location.search);
const mermaidOutput = resolveMermaidOutputMode(window.location.search);
const runtime = new PagedDocumentRuntime(previewRoot, {
  highlightCss: SHARED_HIGHLIGHT_CSS,
  katexCss,
  echartsCss
});
document.documentElement.dataset.renderTarget = renderTarget;

let latestRequestId = 0;
let renderQueue = Promise.resolve();
let activePreviewRequest: AbortController | undefined;

function post(message: PagedPreviewFrameMessage) {
  window.parent.postMessage(message, window.location.origin);
}

function measurePreviewContentHeight() {
  const rootRect = previewRoot.getBoundingClientRect();
  const documentRect =
    document.documentElement.getBoundingClientRect();
  return Math.ceil(
    Math.max(
      document.documentElement.scrollHeight,
      document.body.scrollHeight,
      previewRoot.scrollHeight,
      rootRect.bottom - documentRect.top
    )
  );
}

document.addEventListener(
  "click",
  (event) => {
    const target =
      event.target instanceof Element
        ? event.target.closest<HTMLAnchorElement>("a[href]")
        : undefined;
    const href = target?.getAttribute("href")?.trim();
    if (!href) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    post({
      scope: PAGED_PREVIEW_MESSAGE_SCOPE,
      type: "link",
      href
    });
  },
  { capture: true }
);

// 预览区点按或按 Esc 时通知父窗口收起悬停右键菜单/非固定弹层，避免跨 iframe 点击无法关闭菜单
document.addEventListener(
  "pointerdown",
  (event) => {
    if (event.button === 2) {
      return;
    }
    post({
      scope: PAGED_PREVIEW_MESSAGE_SCOPE,
      type: "dismiss-overlays"
    });
  },
  { capture: true }
);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    post({
      scope: PAGED_PREVIEW_MESSAGE_SCOPE,
      type: "dismiss-overlays"
    });
  }
});

// 预览正文双击反查：回传标题下标或文本片段以便宿主跳转并展开编辑区对应源码行
document.addEventListener("dblclick", (event) => {
  const targetElement =
    event.target instanceof Element
      ? event.target
      : event.target instanceof Node
        ? event.target.parentElement
        : null;
  if (!targetElement) {
    return;
  }
  if (
    targetElement.closest(
      'a, button, input, textarea, select, [data-semantic-region="cover"], [data-semantic-region="masthead"], .md-echarts, .mermaid, .katex'
    )
  ) {
    return;
  }

  const block = targetElement.closest<HTMLElement>(
    `${PREVIEW_DOC_ROOT} :is(h1, h2, h3, h4, h5, h6, p, li, blockquote, td, th, pre)`
  );
  if (!block) {
    return;
  }

  const textSnippet = (block.textContent ?? "")
    .replace(/\s+/gu, " ")
    .trim()
    .slice(0, 80);
  if (!textSnippet) {
    return;
  }

  let headingIndex: number | undefined;
  if (/^H[1-6]$/u.test(block.tagName)) {
    const seenHeadingIds = new Set<string>();
    const headings = Array.from(
      previewRoot.querySelectorAll<HTMLElement>(
        `${PREVIEW_DOC_ROOT} :is(h1, h2, h3, h4, h5, h6)`
      )
    ).filter((element) => {
      if (
        element.closest(
          '[data-semantic-region="cover"], [data-semantic-region="masthead"]'
        )
      ) {
        return false;
      }
      const headingId = element.getAttribute("data-paging-heading-id");
      if (headingId) {
        if (seenHeadingIds.has(headingId)) {
          return false;
        }
        seenHeadingIds.add(headingId);
      }
      return true;
    });
    const matchedHeading =
      headings.indexOf(block) >= 0
        ? block
        : block.getAttribute("data-paging-heading-id")
          ? headings.find(
              (el) =>
                el.getAttribute("data-paging-heading-id") ===
                block.getAttribute("data-paging-heading-id")
            )
          : undefined;
    const foundIndex = matchedHeading ? headings.indexOf(matchedHeading) : -1;
    if (foundIndex >= 0) {
      headingIndex = foundIndex;
    }
  }

  post({
    scope: PAGED_PREVIEW_MESSAGE_SCOPE,
    type: "double-click-source",
    ...(headingIndex !== undefined ? { headingIndex } : {}),
    textSnippet
  });
});

function extractElementTitle(element: Element): string | undefined {
  const figureCaption = element
    .closest("figure")
    ?.querySelector("figcaption")
    ?.textContent?.trim();
  if (figureCaption) {
    return figureCaption.slice(0, 80);
  }
  const aria =
    element.getAttribute("aria-label")?.trim() ||
    element.closest("[aria-label]")?.getAttribute("aria-label")?.trim();
  if (aria) {
    return aria.slice(0, 80);
  }
  if (element instanceof HTMLImageElement && element.alt.trim()) {
    return element.alt.trim().slice(0, 80);
  }
  return undefined;
}

// 预览图类右键菜单拦截（仅作用于 Mermaid、ECharts 与正文普通图片；文字选区保持浏览器原生菜单）
document.addEventListener("contextmenu", (event) => {
  const targetElement =
    event.target instanceof Element
      ? event.target
      : event.target instanceof Node
        ? event.target.parentElement
        : null;
  if (!targetElement) {
    return;
  }

  const mermaidNode = targetElement.closest<HTMLElement>(
    `${PREVIEW_DOC_ROOT} .mermaid`
  );
  const echartsNode = mermaidNode
    ? null
    : targetElement.closest<HTMLElement>(`${PREVIEW_DOC_ROOT} .md-echarts`);

  if (mermaidNode || echartsNode) {
    event.preventDefault();
    event.stopPropagation();
    const kind: "mermaid" | "echarts" = mermaidNode ? "mermaid" : "echarts";
    const diagramNode = (mermaidNode ?? echartsNode)!;
    const selector =
      kind === "mermaid"
        ? `${PREVIEW_DOC_ROOT} .mermaid`
        : `${PREVIEW_DOC_ROOT} .md-echarts`;
    const allNodes = Array.from(
      previewRoot.querySelectorAll<HTMLElement>(selector)
    );
    const fenceIndex = allNodes.indexOf(diagramNode);

    const inlineSvg = diagramNode.querySelector("svg");
    const svgImg = diagramNode.querySelector<HTMLImageElement>("img[src]");
    const imgSrc = svgImg?.currentSrc || svgImg?.getAttribute("src") || undefined;
    let svgMarkup: string | undefined;
    if (inlineSvg) {
      svgMarkup = new XMLSerializer().serializeToString(inlineSvg);
    } else if (imgSrc) {
      svgMarkup = decodeSvgDataUrl(imgSrc);
    }
    const title = extractElementTitle(diagramNode);

    post({
      scope: PAGED_PREVIEW_MESSAGE_SCOPE,
      type: "media-context-menu",
      kind,
      clientX: event.clientX,
      clientY: event.clientY,
      ...(fenceIndex >= 0 ? { fenceIndex } : {}),
      ...(title ? { title } : {}),
      ...(imgSrc ? { src: imgSrc } : {}),
      ...(svgMarkup ? { svgMarkup } : {})
    });
    return;
  }

  const imageNode = targetElement.closest<HTMLImageElement>(
    `${PREVIEW_DOC_ROOT} img[src]`
  );
  if (
    imageNode &&
    !imageNode.closest('[data-semantic-region="cover"]')
  ) {
    event.preventDefault();
    event.stopPropagation();
    const src = imageNode.currentSrc || imageNode.getAttribute("src") || "";
    const alt = imageNode.alt.trim();
    const title = extractElementTitle(imageNode);
    const svgMarkup = src ? decodeSvgDataUrl(src) : undefined;
    post({
      scope: PAGED_PREVIEW_MESSAGE_SCOPE,
      type: "media-context-menu",
      kind: "image",
      clientX: event.clientX,
      clientY: event.clientY,
      ...(title ? { title } : {}),
      ...(alt ? { alt } : {}),
      ...(src ? { src } : {}),
      ...(svgMarkup ? { svgMarkup } : {})
    });
  }
});

/** 在打印/PDF 模式下利用 DOM 模板安全展开全部 `<details>`（不触碰代码块内的字面量文本） */
function expandDetailsForPrintHtml(articleHtml: string): string {
  if (!articleHtml.includes("<details")) {
    return articleHtml;
  }
  const template = document.createElement("template");
  template.innerHTML = articleHtml;
  const detailsList = template.content.querySelectorAll("details");
  if (detailsList.length === 0) {
    return articleHtml;
  }
  for (const details of detailsList) {
    details.setAttribute("open", "");
  }
  return template.innerHTML;
}

/** 为分页与 PDF 载荷注入位于主题 CSS 之后的 HTML 基底样式，并在 PDF 目标下展开折叠块 */
function prepareHtmlPayload(
  payload: PagedPreviewPayload,
  target: "preview" | "pdf"
): PagedPreviewPayload {
  const mergedExtraCss = [htmlBaseCss, KATEX_SVG_POLISH_CSS, payload.extraCss]
    .filter(Boolean)
    .join("\n");
  const nextArticleHtml =
    target === "pdf"
      ? expandDetailsForPrintHtml(payload.articleHtml)
      : payload.articleHtml;
  return {
    ...payload,
    articleHtml: nextArticleHtml,
    ...(mergedExtraCss ? { extraCss: mergedExtraCss } : {})
  };
}

async function renderPagedPreview(
  requestId: number,
  payload: PagedPreviewPayload,
  layout: "paged" | "continuous"
) {
  if (requestId !== latestRequestId) {
    return;
  }
  const controller = new AbortController();
  activePreviewRequest = controller;

  beginPreviewFrameRender(document.documentElement, requestId);
  post({
    scope: PAGED_PREVIEW_MESSAGE_SCOPE,
    type: "rendering",
    requestId,
    layout
  });

  try {
    const continuousGeometryCss = [htmlBaseCss, KATEX_SVG_POLISH_CSS, payload.extraCss]
      .filter(Boolean)
      .join("\n");
    const result =
      layout === "continuous"
        ? await runtime.renderContinuous(payload, {
            ...(continuousGeometryCss
              ? { geometryCss: continuousGeometryCss }
              : {}),
            signal: controller.signal,
            shouldContinue: () => requestId === latestRequestId
          })
        : await runtime.render(prepareHtmlPayload(payload, renderTarget), {
            target: renderTarget,
            mermaidOutput,
            signal: controller.signal,
            shouldContinue: () => requestId === latestRequestId
          });
    if (!result) {
      return;
    }

    post({
      scope: PAGED_PREVIEW_MESSAGE_SCOPE,
      type: "rendered",
      requestId,
      layout,
      contentHeight: measurePreviewContentHeight(),
      ...result
    });
  } finally {
    activePreviewRequest = undefined;
    if (requestId === latestRequestId) {
      completePreviewFrameRender(document.documentElement, requestId);
    }
  }
}

window.__morphDocRender = async (
  payload,
  target = renderTarget
) => {
  const result = await runtime.render(prepareHtmlPayload(payload, target), {
    target,
    mermaidOutput
  });
  if (!result) {
    throw new Error("分页文档渲染已取消");
  }
  return result;
};
window.__morphDocRenderDocxMedia = (payload, dimensions) =>
  withHiddenWindowAnimationFrames(window, () =>
    renderDocxMediaCapturePlan(
      runtime,
      previewRoot,
      payload,
      dimensions
    )
  );
document.documentElement.dataset.runtimeReady = "true";

const desktopPdfBridge = window.__morphDocDesktopPdf;
if (desktopPdfBridge) {
  desktopPdfBridge.onRender(async (requestId, payload) => {
    try {
      const result = await withHiddenWindowAnimationFrames(
        window,
        async () => window.__morphDocRender?.(payload, "pdf")
      );
      if (!result) {
        throw new Error("PDF 分页运行时不可用");
      }
      desktopPdfBridge.complete(requestId, result);
    } catch (reason: unknown) {
      desktopPdfBridge.fail(
        requestId,
        reason instanceof Error ? reason.message : "PDF 分页失败"
      );
    }
  });
  desktopPdfBridge.ready();
}

window.addEventListener("message", (event: MessageEvent<unknown>) => {
  if (
    event.origin !== window.location.origin ||
    event.source !== window.parent ||
    !isPagedPreviewRenderRequest(event.data)
  ) {
    return;
  }

  if (event.data.requestId > latestRequestId) {
    latestRequestId = event.data.requestId;
    activePreviewRequest?.abort();
  }
  const { requestId, layout, payload } = event.data;
  renderQueue = renderQueue
    .catch(() => undefined)
    .then(async () => {
      try {
        await renderPagedPreview(requestId, payload, layout);
      } catch (reason: unknown) {
        if (requestId !== latestRequestId) {
          return;
        }
        post({
          scope: PAGED_PREVIEW_MESSAGE_SCOPE,
          type: "error",
          requestId,
          message:
            reason instanceof Error ? reason.message : "分页预览失败"
        });
      }
    });
});

document.addEventListener(
  "wheel",
  (event) => {
    if (!event.ctrlKey && !event.metaKey) {
      return;
    }
    event.preventDefault();
    if (event.deltaY === 0 || !Number.isFinite(event.deltaY)) {
      return;
    }
    post({
      scope: PAGED_PREVIEW_MESSAGE_SCOPE,
      type: "zoom-wheel",
      deltaY: event.deltaY
    });
  },
  { passive: false }
);

// 预览页面占主要视窗面积，必须拦截文件拖拽默认打开行为并立即唤醒父窗口全局遮罩
window.addEventListener(
  "dragenter",
  (event) => {
    if (!hasDraggedFiles(event.dataTransfer)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    post({
      scope: PAGED_PREVIEW_MESSAGE_SCOPE,
      type: "file-drag-enter",
      itemCount: event.dataTransfer?.items?.length ?? event.dataTransfer?.files?.length ?? 0
    });
  },
  { capture: true }
);

window.addEventListener(
  "dragover",
  (event) => {
    if (!hasDraggedFiles(event.dataTransfer)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = "copy";
    }
  },
  { capture: true }
);

window.addEventListener(
  "dragleave",
  (event) => {
    const outOfFrame =
      event.relatedTarget === null &&
      (event.clientX <= 0 ||
        event.clientY <= 0 ||
        event.clientX >= window.innerWidth ||
        event.clientY >= window.innerHeight);
    if (outOfFrame) {
      post({
        scope: PAGED_PREVIEW_MESSAGE_SCOPE,
        type: "file-drag-leave"
      });
    }
  },
  { capture: true }
);

window.addEventListener(
  "drop",
  (event) => {
    if (!hasDraggedFiles(event.dataTransfer)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    post({
      scope: PAGED_PREVIEW_MESSAGE_SCOPE,
      type: "file-drop",
      files: Array.from(event.dataTransfer?.files ?? [])
    });
  },
  { capture: true }
);

post({
  scope: PAGED_PREVIEW_MESSAGE_SCOPE,
  type: "ready"
});
