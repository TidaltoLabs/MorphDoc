/** Web 端直连 PDF 分页引擎打印所使用的实际执行通道。 */
export type WebDirectPrintMethod =
  | "pdf-blob-iframe"
  | "preview-frame-fallback";

/** Web 端直连打印完成后的通道诊断信息。 */
export interface WebDirectPrintOutcome {
  method: WebDirectPrintMethod;
}

export interface PrintPdfBlobOptions {
  /** 等待隐藏 PDF iframe 加载完成的超时时间（毫秒） */
  loadTimeoutMs?: number | undefined;
  /** 打印结束后释放 Blob 与 iframe 的兜底延时（毫秒） */
  cleanupDelayMs?: number | undefined;
}

export interface ExecuteWebDirectPrintOptions {
  blob: Blob;
  previewFrameWindow?: Window | null | undefined;
  canFallbackToPreviewFrame: boolean;
  printBlob?: ((blob: Blob) => Promise<void>) | undefined;
  printFallback?: ((frameWindow: Window) => void) | undefined;
}

/**
 * 通过隐藏同源 iframe 载入内存 PDF Blob 并调起浏览器系统打印，
 * 全程不向用户磁盘下载或写入临时 PDF 文件。
 *
 * @param blob 已生成的固定版式 PDF 内存数据
 * @param options 超时与清理参数
 */
export function printPdfBlobInHiddenIframe(
  blob: Blob,
  options: PrintPdfBlobOptions = {}
): Promise<void> {
  if (
    typeof document === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    return Promise.reject(new Error("当前环境不支持内存 PDF 打印"));
  }
  if (
    typeof navigator !== "undefined" &&
    navigator.pdfViewerEnabled === false
  ) {
    return Promise.reject(
      new Error("当前浏览器未启用内嵌 PDF 预览，无法通过隐藏 PDF 帧打印")
    );
  }

  const loadTimeoutMs = options.loadTimeoutMs ?? 4_000;
  const cleanupDelayMs = options.cleanupDelayMs ?? 60_000;
  const blobUrl = URL.createObjectURL(blob);
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.title = "PDF 打印帧";
  iframe.tabIndex = -1;
  iframe.style.position = "fixed";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";

  return new Promise<void>((resolve, reject) => {
    let cleaned = false;
    let settled = false;
    let loadTimer: number | undefined;
    let cleanupTimer: number | undefined;

    const cleanup = () => {
      if (cleaned) {
        return;
      }
      cleaned = true;
      if (loadTimer !== undefined) {
        window.clearTimeout(loadTimer);
        loadTimer = undefined;
      }
      if (cleanupTimer !== undefined) {
        window.clearTimeout(cleanupTimer);
        cleanupTimer = undefined;
      }
      iframe.removeEventListener("load", handleLoad);
      iframe.removeEventListener("error", handleError);
      try {
        iframe.contentWindow?.removeEventListener("afterprint", cleanup);
      } catch {
        // 某些浏览器在 PDF 插件帧卸载后访问 contentWindow 可能抛异常，可安全忽略。
      }
      iframe.remove();
      URL.revokeObjectURL(blobUrl);
    };

    const fail = (message: string) => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(new Error(message));
      }
    };

    const handleError = () => {
      fail("浏览器未能载入 PDF 打印视图");
    };

    const handleLoad = () => {
      if (settled) {
        return;
      }
      if (loadTimer !== undefined) {
        window.clearTimeout(loadTimer);
        loadTimer = undefined;
      }

      const targetWindow = iframe.contentWindow;
      if (!targetWindow || typeof targetWindow.print !== "function") {
        fail("浏览器当前未开放 PDF 帧打印接口");
        return;
      }

      try {
        targetWindow.addEventListener("afterprint", cleanup, { once: true });
      } catch {
        // 依赖下方定时器做资源释放兜底。
      }

      try {
        targetWindow.focus();
        targetWindow.print();
        settled = true;
        cleanupTimer = window.setTimeout(cleanup, cleanupDelayMs);
        resolve();
      } catch (reason) {
        fail(
          reason instanceof Error
            ? reason.message
            : "浏览器拒绝调起 PDF 打印对话框"
        );
      }
    };

    loadTimer = window.setTimeout(() => {
      fail("PDF 打印视图载入超时");
    }, loadTimeoutMs);

    iframe.addEventListener("load", handleLoad, { once: true });
    iframe.addEventListener("error", handleError, { once: true });
    iframe.src = blobUrl;
    document.body.appendChild(iframe);
  });
}

/**
 * 降级方案：当浏览器插件阻止直接对 PDF 帧调用 print() 时，
 * 直接调用已同步完 Paged.js 分页样式的预览 iframe 打印。
 *
 * @param frameWindow 分页预览 iframe 的 contentWindow
 */
export function printPagedPreviewFrame(
  frameWindow: Window | null | undefined
): void {
  if (!frameWindow || typeof frameWindow.print !== "function") {
    throw new Error("分页预览帧当前不可打印");
  }
  frameWindow.focus();
  frameWindow.print();
}

/**
 * 执行 Web 端直连 PDF 分页引擎打印，优先使用固定版本 Chromium 产出的 PDF Blob；
 * 若浏览器插件拦截，则在已有分页预览帧时平滑降级。
 *
 * @param options 打印载荷、降级视图与测试桩
 * @returns 实际生效的打印通道
 */
export async function executeWebDirectPrint({
  blob,
  previewFrameWindow,
  canFallbackToPreviewFrame,
  printBlob = printPdfBlobInHiddenIframe,
  printFallback = printPagedPreviewFrame
}: ExecuteWebDirectPrintOptions): Promise<WebDirectPrintOutcome> {
  try {
    await printBlob(blob);
    return { method: "pdf-blob-iframe" };
  } catch (primaryError) {
    if (canFallbackToPreviewFrame && previewFrameWindow) {
      printFallback(previewFrameWindow);
      return { method: "preview-frame-fallback" };
    }
    throw primaryError;
  }
}
