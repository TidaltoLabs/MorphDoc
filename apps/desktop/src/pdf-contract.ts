import {
  exportConfigSchema,
  semanticDocumentModelSchema,
  themeFeatureSchema,
  type PagedDocumentPayload,
  type PagedDocumentRenderResult
} from "@tidaltolabs/markdown-document/config";
import {
  createElectronPrintOptions,
  type ElectronPdfPrintOptions
} from "@tidaltolabs/paging-engine/pdf/electron";

export type { ElectronPdfPrintOptions };

const MAX_ARTICLE_HTML_LENGTH = 20 * 1024 * 1024;
const MAX_THEME_CSS_LENGTH = 10 * 1024 * 1024;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readString(
  record: Record<string, unknown>,
  key: string,
  maximum: number
) {
  const value = record[key];
  if (typeof value !== "string" || value.length > maximum) {
    throw new Error(`${key} 无效`);
  }
  return value;
}

function readStringArray(value: unknown, key: string, maximum: number) {
  if (
    !Array.isArray(value) ||
    value.length > maximum ||
    value.some((item) => typeof item !== "string")
  ) {
    throw new Error(`${key} 无效`);
  }
  return value as string[];
}

export const HIDE_COVER_EXTRA_CSS =
  '#write [data-semantic-region="cover"] { display: none !important; }';

export function parsePagedDocumentPayload(
  value: unknown
): PagedDocumentPayload {
  if (!isRecord(value) || !isRecord(value.metadata)) {
    throw new Error("PDF 分页载荷无效");
  }

  const metadata = value.metadata;
  const features = readStringArray(value.features, "features", 20);
  const parsedFeatures = features.map((feature) =>
    themeFeatureSchema.parse(feature)
  );
  // 仅白名单放行精确匹配的隐藏封面样式，绝不接受任意注入 CSS
  const extraCss =
    typeof value.extraCss === "string" && value.extraCss === HIDE_COVER_EXTRA_CSS
      ? HIDE_COVER_EXTRA_CSS
      : undefined;

  return {
    articleHtml: readString(
      value,
      "articleHtml",
      MAX_ARTICLE_HTML_LENGTH
    ),
    fileName: readString(value, "fileName", 500),
    metadata: {
      title: readString(metadata, "title", 500),
      author: readString(metadata, "author", 500),
      subject: readString(metadata, "subject", 1_000),
      keywords: readStringArray(
        metadata.keywords,
        "metadata.keywords",
        100
      ),
      language: readString(metadata, "language", 50)
    },
    semanticDocument: semanticDocumentModelSchema.parse(
      value.semanticDocument
    ),
    features: parsedFeatures,
    themeCss: readString(
      value,
      "themeCss",
      MAX_THEME_CSS_LENGTH
    ),
    exportConfig: exportConfigSchema.parse(value.exportConfig),
    ...(extraCss ? { extraCss } : {})
  };
}

export function createElectronPdfPrintOptions(
  payload: PagedDocumentPayload,
  renderResult: PagedDocumentRenderResult
): ElectronPdfPrintOptions {
  return createElectronPrintOptions(renderResult, payload.exportConfig.print);
}

export function isAllowedPdfRuntimeUrl(
  requestUrl: string,
  renderUrl: string
) {
  const requested = new URL(requestUrl);
  if (["about:", "blob:", "data:"].includes(requested.protocol)) {
    return true;
  }
  if (
    requested.protocol === "morphdoc:" &&
    ["theme", "font-pack"].includes(requested.host)
  ) {
    return true;
  }
  return requested.origin === new URL(renderUrl).origin;
}
