import echartsCss from "@tidaltolabs/markdown-echarts/styles.css?inline";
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

function getPreviewRoot() {
  const element = document.querySelector<HTMLElement>("#preview-root");
  if (!element) {
    throw new Error("分页预览容器不存在");
  }
  return element;
}

const previewRoot = getPreviewRoot();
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
    const result =
      layout === "continuous"
        ? await runtime.renderContinuous(payload, {
            signal: controller.signal,
            shouldContinue: () => requestId === latestRequestId
          })
        : await runtime.render(payload, {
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
  const result = await runtime.render(payload, {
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
