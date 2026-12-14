import type { PrintPageThumbnail } from "@tidaltolabs/morphdoc-ui";
import type { PDFDocumentLoadingTask } from "pdfjs-dist";

export interface RenderPdfThumbnailsOptions {
  /** 缩略图目标像素宽度（默认 220） */
  targetWidthPx?: number | undefined;
  /** 降级总页数（当无法绘制 Canvas 或文档流损坏时用于占位） */
  fallbackPageCount?: number | undefined;
  /** 取消信号 */
  signal?: AbortSignal | undefined;
}

/**
 * 基于 `pdfjs-dist` 将真实 Chromium PDF Blob 逐页渲染为高保真缩略图数据。
 * 若运行环境缺失 2D Canvas（如单元测试 DOM 环境）或任务中途取消，则返回安全占位清单或提前退出。
 */
export async function renderPdfBlobThumbnails(
  blob: Blob,
  options: RenderPdfThumbnailsOptions = {}
): Promise<PrintPageThumbnail[]> {
  const targetWidthPx = options.targetWidthPx ?? 220;
  const fallbackCount = Math.max(1, options.fallbackPageCount ?? 1);
  const { signal } = options;

  if (signal?.aborted) {
    return [];
  }

  let loadingTask: PDFDocumentLoadingTask | undefined;

  try {
    const [pdfjs, workerModule] = await Promise.all([
      import("pdfjs-dist"),
      import("pdfjs-dist/build/pdf.worker.min.mjs?url")
    ]);

    if (signal?.aborted) {
      return [];
    }

    if (
      workerModule.default &&
      pdfjs.GlobalWorkerOptions.workerSrc !== workerModule.default
    ) {
      pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
    }

    const bytes = new Uint8Array(await blob.arrayBuffer());
    loadingTask = pdfjs.getDocument({ data: bytes });
    const loadedDoc = await loadingTask.promise;

    if (signal?.aborted) {
      return [];
    }

    const totalPages = Math.max(1, loadedDoc.numPages || fallbackCount);
    const thumbnails: PrintPageThumbnail[] = [];

    for (let pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
      if (signal?.aborted) {
        return thumbnails;
      }

      const page = await loadedDoc.getPage(pageNumber);
      try {
        const baseViewport = page.getViewport({ scale: 1 });
        const scale =
          baseViewport.width > 0 ? targetWidthPx / baseViewport.width : 0.3;
        const viewport = page.getViewport({ scale });

        const canvas = document.createElement("canvas");
        const width = Math.max(1, Math.ceil(viewport.width));
        const height = Math.max(1, Math.ceil(viewport.height));
        canvas.width = width;
        canvas.height = height;

        const context = canvas.getContext("2d");
        if (!context) {
          thumbnails.push({ pageNumber, width, height });
          continue;
        }

        await page.render({
          canvas,
          canvasContext: context,
          viewport
        }).promise;

        thumbnails.push({
          pageNumber,
          imageUrl: canvas.toDataURL("image/png"),
          width,
          height
        });
      } finally {
        page.cleanup();
      }
    }

    return thumbnails;
  } catch {
    if (signal?.aborted) {
      return [];
    }
    return Array.from({ length: fallbackCount }, (_, index) => ({
      pageNumber: index + 1
    }));
  } finally {
    if (loadingTask) {
      await loadingTask.destroy().catch(() => undefined);
    }
  }
}
