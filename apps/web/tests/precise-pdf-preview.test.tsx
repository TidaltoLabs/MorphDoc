// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderPdfBlobThumbnails } from "../src/pdf-thumbnails";
import { PrecisePdfPreview } from "../src/PrecisePdfPreview";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const {
  mockGetDocument,
  MockRenderingCancelledException,
  MockTextLayer,
  MockAnnotationLayer
} = vi.hoisted(() => {
  class HoistedCancelled extends Error {}
  class HoistedTextLayer {
    render = vi.fn(async () => undefined);
    cancel = vi.fn();
  }
  class HoistedAnnotationLayer {
    render = vi.fn(async () => undefined);
    cancel = vi.fn();
  }
  return {
    mockGetDocument: vi.fn(),
    MockRenderingCancelledException: HoistedCancelled,
    MockTextLayer: HoistedTextLayer,
    MockAnnotationLayer: HoistedAnnotationLayer
  };
});

vi.mock("pdfjs-dist", () => ({
  GlobalWorkerOptions: { workerSrc: "" },
  RenderingCancelledException: MockRenderingCancelledException,
  TextLayer: MockTextLayer,
  AnnotationLayer: MockAnnotationLayer,
  getDocument: mockGetDocument
}));

vi.mock("pdfjs-dist/build/pdf.worker.min.mjs?url", () => ({
  default: "/mock-pdf-worker.mjs"
}));

function makeFakeBlob(text = "%PDF-1.4") {
  const bytes = new TextEncoder().encode(text);
  return {
    arrayBuffer: async () => bytes.buffer
  } as unknown as Blob;
}

describe("PrecisePdfPreview 与 renderPdfBlobThumbnails 覆盖回归", () => {
  let container: HTMLDivElement;
  let root: Root;
  let originalIO: typeof window.IntersectionObserver;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    originalIO = window.IntersectionObserver;
    mockGetDocument.mockReset();

    // 默认提供伪造的 2D Canvas 上下文
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      () => ({ clearRect: vi.fn() }) as unknown as CanvasRenderingContext2D
    );
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
      "data:image/png;base64,iVBORw0KGgo="
    );
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    Object.defineProperty(window, "IntersectionObserver", {
      configurable: true,
      writable: true,
      value: originalIO
    });
    vi.restoreAllMocks();
  });

  it("PrecisePdfPreview 加载多页 PDF、在视口内渲染 Canvas/TextLayer/AnnotationLayer 并回调页数", async () => {
    const fakePage = {
      getViewport: ({ scale }: { scale: number }) => ({
        width: 595 * scale,
        height: 842 * scale
      }),
      render: () => ({ promise: Promise.resolve(), cancel: vi.fn() }),
      streamTextContent: () => ({}),
      getAnnotations: async () => [],
      cleanup: vi.fn()
    };

    mockGetDocument.mockReturnValue({
      promise: Promise.resolve({
        numPages: 2,
        getPage: vi.fn(async () => fakePage),
        destroy: vi.fn(async () => undefined)
      }),
      destroy: vi.fn(async () => undefined)
    });

    // 让 IntersectionObserver 立即触发相交
    window.IntersectionObserver = class ImmediateIO {
      constructor(private cb: IntersectionObserverCallback) {}
      observe(target: Element) {
        this.cb(
          [{ isIntersecting: true, target } as IntersectionObserverEntry],
          this as unknown as IntersectionObserver
        );
      }
      disconnect() {}
      unobserve() {}
      takeRecords() {
        return [];
      }
      root = null;
      rootMargin = "";
      thresholds = [];
    } as unknown as typeof window.IntersectionObserver;

    const onPageCount = vi.fn();
    await act(async () => {
      root.render(
        <PrecisePdfPreview
          blob={makeFakeBlob()}
          zoomPercent={100}
          onPageCount={onPageCount}
          onExternalLink={vi.fn()}
          onNavigateToPage={vi.fn()}
        />
      );
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onPageCount).toHaveBeenCalledWith(2);
    const pages = container.querySelectorAll(".precise-pdf-page");
    expect(pages).toHaveLength(2);
  });

  it("PrecisePdfPreview 在损坏 PDF 时展示错误状态", async () => {
    mockGetDocument.mockReturnValue({
      promise: Promise.reject(new Error("PDF 文档头损坏")),
      destroy: vi.fn(async () => undefined)
    });

    await act(async () => {
      root.render(<PrecisePdfPreview blob={makeFakeBlob("bad")} zoomPercent={100} />);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    const errBox = container.querySelector(".precise-pdf-status.is-error");
    expect(errBox?.textContent).toContain("PDF 文档头损坏");
  });

  it("PrecisePdfPreview 在缺少 IntersectionObserver 的环境下直接降级渲染首页", async () => {
    const fakePage = {
      getViewport: ({ scale }: { scale: number }) => ({
        width: 595 * scale,
        height: 842 * scale
      }),
      render: () => ({ promise: Promise.resolve(), cancel: vi.fn() }),
      streamTextContent: () => ({}),
      getAnnotations: async () => [],
      cleanup: vi.fn()
    };
    mockGetDocument.mockReturnValue({
      promise: Promise.resolve({
        numPages: 1,
        getPage: vi.fn(async () => fakePage),
        destroy: vi.fn(async () => undefined)
      }),
      destroy: vi.fn(async () => undefined)
    });

    // 模拟全局无 IntersectionObserver（满足 `"IntersectionObserver" in window === false`）
    Reflect.deleteProperty(window, "IntersectionObserver");

    await act(async () => {
      root.render(
        <PrecisePdfPreview
          blob={makeFakeBlob()}
          zoomPercent={125}
          onPageCount={vi.fn()}
        />
      );
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(container.querySelectorAll(".precise-pdf-page")).toHaveLength(1);
  });

  it("renderPdfBlobThumbnails 支持正常绘制、缺失 2D 上下文占位、Abort 取消与异常降级", async () => {
    const pageMock = {
      getViewport: ({ scale }: { scale: number }) => ({
        width: 595 * scale,
        height: 842 * scale
      }),
      render: () => ({ promise: Promise.resolve() }),
      cleanup: vi.fn()
    };
    const destroyDoc = vi.fn(async () => undefined);
    mockGetDocument.mockReturnValue({
      promise: Promise.resolve({
        numPages: 2,
        getPage: vi.fn(async () => pageMock),
        destroy: destroyDoc
      }),
      destroy: vi.fn(async () => undefined)
    });

    const thumbs = await renderPdfBlobThumbnails(makeFakeBlob(), {
      targetWidthPx: 200,
      fallbackPageCount: 2
    });
    expect(thumbs).toHaveLength(2);
    expect(thumbs[0]?.imageUrl).toContain("data:image/png");

    // 缺失 2D 上下文时返回尺寸占位而不抛错
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValueOnce(null);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValueOnce(null);
    const placeholderThumbs = await renderPdfBlobThumbnails(makeFakeBlob(), {
      fallbackPageCount: 2
    });
    expect(placeholderThumbs).toHaveLength(2);
    expect(placeholderThumbs[0]?.imageUrl).toBeUndefined();

    // 预取消直接返回空数组
    const controller = new AbortController();
    controller.abort();
    expect(
      await renderPdfBlobThumbnails(makeFakeBlob(), { signal: controller.signal })
    ).toEqual([]);

    // 加载失败时返回 fallbackPageCount 占位清单
    mockGetDocument.mockReturnValueOnce({
      promise: Promise.reject(new Error("无法解码")),
      destroy: vi.fn(async () => undefined)
    });
    const fallbackThumbs = await renderPdfBlobThumbnails(makeFakeBlob(), {
      fallbackPageCount: 3
    });
    expect(fallbackThumbs).toHaveLength(3);
  });
});
