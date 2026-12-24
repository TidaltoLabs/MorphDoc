import { SHARED_HTML_BASE_CSS } from "@tidaltolabs/markdown-document/browser";
import {
  createPagedDocumentPayload,
  type PagedDocumentPayload
} from "@tidaltolabs/markdown-document/config";
import type { PreparedDocxMedia } from "@tidaltolabs/markdown-docx/config";
import {
  buildPreparedDocxMedia,
  computeDocxContentDimensions
} from "@tidaltolabs/markdown-docx/engine";
import {
  HIDE_COVER_EXTRA_CSS,
  type PreparedDocxExport
} from "./application-service.js";

export interface DocxMediaRenderDimensions {
  contentWidthPx: number;
  contentHeightPx: number;
}

export interface DocxMediaCaptureRequest {
  payload: PagedDocumentPayload;
  dimensions: DocxMediaRenderDimensions;
}

export interface DocxMediaCapture {
  id: string;
  png: Uint8Array;
}

export interface DocxMediaCaptureOutput {
  plan: unknown;
  captures: DocxMediaCapture[];
}

export interface DocxMediaCaptureAdapter {
  capture(
    request: DocxMediaCaptureRequest,
    signal?: AbortSignal
  ): Promise<DocxMediaCaptureOutput>;
}

/** 计算 DOCX 正文可用区域 CSS 像素尺寸（委派至 `@tidaltolabs/markdown-docx/engine`）。 */
export function getDocxMediaRenderDimensions(
  prepared: PreparedDocxExport
): DocxMediaRenderDimensions {
  return computeDocxContentDimensions(
    prepared.request.exportConfig.paper,
    prepared.theme.manifest.pageDefaults?.margins
  );
}

/** 驱动适配器捕获媒体并委派至 `@tidaltolabs/markdown-docx/engine` 完成校验与打包。 */
export async function prepareDocxMedia(
  prepared: PreparedDocxExport,
  adapter: DocxMediaCaptureAdapter,
  signal?: AbortSignal
): Promise<PreparedDocxMedia> {
  signal?.throwIfAborted();
  const dimensions = getDocxMediaRenderDimensions(prepared);
  const extraCss = [
    SHARED_HTML_BASE_CSS,
    prepared.hideCover ? HIDE_COVER_EXTRA_CSS : ""
  ]
    .filter(Boolean)
    .join("\n");
  const output = await adapter.capture(
    {
      payload: createPagedDocumentPayload({
        document: prepared.mediaDocument ?? prepared.document,
        fileName: prepared.request.fileName,
        themeCss: prepared.theme.css,
        exportConfig: prepared.request.exportConfig,
        extraCss
      }),
      dimensions
    },
    signal
  );
  signal?.throwIfAborted();
  return buildPreparedDocxMedia(
    output.plan,
    output.captures,
    prepared.document.warnings
  );
}
