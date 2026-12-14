// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  executeWebDirectPrint,
  printPdfBlobInHiddenIframe
} from "../src/direct-print";

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("Web 直连 PDF 分页引擎打印", () => {
  it("通过隐藏同源 iframe 载入内存 PDF Blob 调起系统打印并在 afterprint 后释放资源", async () => {
    const createObjectURL = vi.fn(() => "blob:morphdoc-test-pdf");
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: createObjectURL
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: revokeObjectURL
    });

    const blob = new Blob(["%PDF-1.7"], { type: "application/pdf" });
    const focus = vi.fn();
    const print = vi.fn();
    let afterPrintHandler: (() => void) | undefined;

    const promise = printPdfBlobInHiddenIframe(blob, {
      loadTimeoutMs: 2_000,
      cleanupDelayMs: 30_000
    });

    const iframe = document.querySelector(
      'iframe[title="PDF 打印帧"]'
    ) as HTMLIFrameElement | null;
    expect(iframe).not.toBeNull();
    expect(createObjectURL).toHaveBeenCalledWith(blob);

    Object.defineProperty(iframe, "contentWindow", {
      configurable: true,
      value: {
        focus,
        print,
        addEventListener: (event: string, listener: () => void) => {
          if (event === "afterprint") {
            afterPrintHandler = listener;
          }
        },
        removeEventListener: vi.fn()
      }
    });

    iframe?.dispatchEvent(new Event("load"));
    await promise;

    expect(focus).toHaveBeenCalledTimes(1);
    expect(print).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).not.toHaveBeenCalled();

    afterPrintHandler?.();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:morphdoc-test-pdf");
    expect(document.querySelector('iframe[title="PDF 打印帧"]')).toBeNull();
  });

  it("浏览器阻断 PDF 帧打印且分页预览帧就绪时自动降级打印", async () => {
    const printBlob = vi.fn(async () => {
      throw new Error("PDF 插件未开放 print");
    });
    const printFallback = vi.fn();
    const mockFrameWindow = {} as Window;

    const outcome = await executeWebDirectPrint({
      blob: new Blob(["%PDF"], { type: "application/pdf" }),
      previewFrameWindow: mockFrameWindow,
      canFallbackToPreviewFrame: true,
      printBlob,
      printFallback
    });

    expect(outcome.method).toBe("preview-frame-fallback");
    expect(printFallback).toHaveBeenCalledWith(mockFrameWindow);

    // 当浏览器明确关闭内嵌 PDF 预览时应 0ms 立即降级，不创建隐藏 iframe
    const descriptor = Object.getOwnPropertyDescriptor(
      navigator,
      "pdfViewerEnabled"
    );
    Object.defineProperty(navigator, "pdfViewerEnabled", {
      configurable: true,
      value: false
    });
    try {
      const fastFallbackPrint = vi.fn();
      const fastOutcome = await executeWebDirectPrint({
        blob: new Blob(["%PDF"], { type: "application/pdf" }),
        previewFrameWindow: mockFrameWindow,
        canFallbackToPreviewFrame: true,
        printFallback: fastFallbackPrint
      });
      expect(fastOutcome.method).toBe("preview-frame-fallback");
      expect(fastFallbackPrint).toHaveBeenCalledWith(mockFrameWindow);
      expect(document.querySelector('iframe[title="PDF 打印帧"]')).toBeNull();
    } finally {
      if (descriptor) {
        Object.defineProperty(navigator, "pdfViewerEnabled", descriptor);
      } else {
        delete (navigator as unknown as { pdfViewerEnabled?: boolean })
          .pdfViewerEnabled;
      }
    }
  });

  it("PDF 帧载入失败、超时或双路径均不可用时彻底释放资源并报错", async () => {
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn(() => "blob:broken-pdf")
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: revokeObjectURL
    });

    const brokenPending = printPdfBlobInHiddenIframe(
      new Blob(["%PDF"], { type: "application/pdf" }),
      { loadTimeoutMs: 2_000 }
    );
    const brokenIframe = document.querySelector(
      'iframe[title="PDF 打印帧"]'
    ) as HTMLIFrameElement | null;
    brokenIframe?.dispatchEvent(new Event("error"));
    await expect(brokenPending).rejects.toThrow("浏览器未能载入 PDF 打印视图");
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:broken-pdf");
    expect(document.querySelector('iframe[title="PDF 打印帧"]')).toBeNull();

    const unopenablePending = printPdfBlobInHiddenIframe(
      new Blob(["%PDF"], { type: "application/pdf" }),
      { loadTimeoutMs: 2_000 }
    );
    const unopenableIframe = document.querySelector(
      'iframe[title="PDF 打印帧"]'
    ) as HTMLIFrameElement | null;
    Object.defineProperty(unopenableIframe, "contentWindow", {
      configurable: true,
      value: {}
    });
    unopenableIframe?.dispatchEvent(new Event("load"));
    await expect(unopenablePending).rejects.toThrow(
      "浏览器当前未开放 PDF 帧打印接口"
    );

    vi.useFakeTimers();
    const realCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation(((
      tagName: string
    ) => {
      const el = realCreateElement(tagName);
      if (tagName.toLowerCase() === "iframe") {
        // 阻断 load 与网络失败回调，模拟浏览器视图永久挂起直到超时
        Object.defineProperty(el, "src", {
          configurable: true,
          set() {},
          get() {
            return "";
          }
        });
        const origAdd = el.addEventListener.bind(el);
        el.addEventListener = ((
          type: string,
          listener: EventListenerOrEventListenerObject,
          options?: boolean | AddEventListenerOptions
        ) => {
          if (type === "load") {
            return;
          }
          origAdd(type, listener, options);
        }) as typeof el.addEventListener;
      }
      return el;
    }) as typeof document.createElement);

    try {
      const revokeTimeoutUrl = vi.fn();
      Object.defineProperty(URL, "createObjectURL", {
        configurable: true,
        value: vi.fn(() => "blob:timeout-pdf")
      });
      Object.defineProperty(URL, "revokeObjectURL", {
        configurable: true,
        value: revokeTimeoutUrl
      });

      const pending = printPdfBlobInHiddenIframe(
        new Blob(["%PDF"], { type: "application/pdf" }),
        { loadTimeoutMs: 500 }
      );
      const assertion = expect(pending).rejects.toThrow("PDF 打印视图载入超时");
      await vi.advanceTimersByTimeAsync(500);
      await assertion;

      expect(revokeTimeoutUrl).toHaveBeenCalledWith("blob:timeout-pdf");
      expect(document.querySelector('iframe[title="PDF 打印帧"]')).toBeNull();
    } finally {
      vi.useRealTimers();
    }

    await expect(
      executeWebDirectPrint({
        blob: new Blob(["%PDF"], { type: "application/pdf" }),
        canFallbackToPreviewFrame: false,
        printBlob: async () => {
          throw new Error("主通道不可用");
        }
      })
    ).rejects.toThrow("主通道不可用");
  });
});
