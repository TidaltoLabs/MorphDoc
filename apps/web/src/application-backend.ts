import type {
  DocumentProfileName,
  FooterConfig,
  HeaderConfig,
  PageMargins,
  RenderedMarkdownDocument
} from "@tidaltolabs/markdown-document/config";
import type { ThemeCategory } from "@tidaltolabs/markdown-docx/config";
import { listMermaidPresetMetadata } from "@tidaltolabs/markdown-mermaid/studio";

export interface ThemeSummary {
  id: string;
  name: string;
  version: string;
  description: string;
  category: ThemeCategory;
  compatibleProfiles: DocumentProfileName[];
  pageDefaults?: {
    margins: PageMargins;
    header?: HeaderConfig;
    footer?: FooterConfig;
  };
  defaultCover?: boolean;
  bundled: boolean;
  source: "bundled" | "local";
}

export interface MarkdownRenderInput {
  markdown: string;
  language: string;
  resources?: MarkdownImageResource[];
  includeCover?: boolean;
}

/** 隐藏支持封面主题封面页的受控额外 CSS，不干扰正文排版几何 */
export const HIDE_COVER_EXTRA_CSS =
  '#write [data-semantic-region="cover"] { display: none !important; }';

/** 判断主题是否支持封面页呈现（显式 `defaultCover` 或兼容带封面文档画像） */
export function themeSupportsCover(
  theme?: Pick<ThemeSummary, "compatibleProfiles" | "defaultCover">
): boolean {
  if (!theme) {
    return false;
  }
  if (theme.defaultCover === true) {
    return true;
  }
  return theme.compatibleProfiles.some(
    (profile) => profile === "project-report" || profile === "tender"
  );
}

export interface MarkdownImageResource {
  path: string;
  data: string;
}

function throwIfAborted(signal?: AbortSignal) {
  signal?.throwIfAborted();
}

async function readErrorMessage(
  response: Response,
  fallback: string
) {
  try {
    const payload = (await response.json()) as { message?: unknown };
    return typeof payload.message === "string"
      ? payload.message
      : fallback;
  } catch {
    return fallback;
  }
}

export async function renderMarkdownDocument(
  input: MarkdownRenderInput,
  signal?: AbortSignal
) {
  throwIfAborted(signal);
  if (window.morphDocDesktop) {
    const result = await window.morphDocDesktop.renderMarkdown(input);
    throwIfAborted(signal);
    return result;
  }

  const response = await fetch("/api/render", {
    method: "POST",
    headers: {
      "content-type": "application/json"
    },
    body: JSON.stringify(input),
    ...(signal ? { signal } : {})
  });
  if (!response.ok) {
    throw new Error(await readErrorMessage(response, "渲染失败"));
  }
  return response.json() as Promise<RenderedMarkdownDocument>;
}

export async function listThemes(signal?: AbortSignal) {
  throwIfAborted(signal);
  if (window.morphDocDesktop) {
    const result = await window.morphDocDesktop.listThemes();
    throwIfAborted(signal);
    return result;
  }

  const response = await fetch("/api/themes", {
    ...(signal ? { signal } : {})
  });
  if (!response.ok) {
    throw new Error("无法加载主题清单");
  }
  return response.json() as Promise<{ themes: ThemeSummary[] }>;
}

export async function getThemeCss(
  themeId: string,
  signal?: AbortSignal
) {
  throwIfAborted(signal);
  if (window.morphDocDesktop) {
    const result = await window.morphDocDesktop.getThemeCss(themeId);
    throwIfAborted(signal);
    return result;
  }

  const response = await fetch(
    `/api/themes/${encodeURIComponent(themeId)}/css`,
    { ...(signal ? { signal } : {}) }
  );
  if (!response.ok) {
    throw new Error("无法加载主题");
  }
  return response.text();
}

export interface AssetValidationResponse {
  valid: boolean;
  errors: string[];
  warnings: string[];
  diagramType?: string;
  layout?: string;
  seriesTypes?: string[];
}

export interface AssetRenderRequest {
  format?: "png" | "svg" | "webp" | "jpeg";
  preset?: "im-card" | "hd" | "slide-16x9" | "print-300dpi" | "uhd-4k";
  background?: string;
  scale?: number;
  padding?: number;
  quality?: number;
  fileName?: string;
  theme?: string;
}

export interface AssetRenderResult {
  blob: Blob;
  contentType: string;
  format: string;
  width: number;
  height: number;
  scale: number;
  fileName: string;
}

function parseContentDispositionFileNameSafe(
  headerValue: string | null,
  fallbackFileName: string
): string {
  const encoded = headerValue?.match(/filename\*=UTF-8''([^;]+)/iu)?.[1];
  if (encoded) {
    try {
      return decodeURIComponent(encoded);
    } catch {
      // 回退解析普通 filename
    }
  }
  return (
    headerValue?.match(/filename="([^"]+)"/iu)?.[1]?.trim() || fallbackFileName
  );
}

function extractStringList(raw: unknown): string[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * 将 `morphdoc-server@0.8.2` 图表校验接口返回体归一化为统一结构：
 * 兼容 `{ valid, diagramType/layout/seriesTypes, error? }` 与可选 `errors`/`warnings` 数组。
 */
export function normalizeAssetValidationResponse(
  raw: unknown
): AssetValidationResponse {
  const record =
    raw && typeof raw === "object"
      ? (raw as Record<string, unknown>)
      : {};
  const errorSet = new Set(extractStringList(record.errors));
  if (typeof record.error === "string" && record.error.trim()) {
    errorSet.add(record.error.trim());
  }
  const warnings = extractStringList(record.warnings);
  const seriesTypes = extractStringList(record.seriesTypes);
  const diagramType =
    typeof record.diagramType === "string" && record.diagramType.trim()
      ? record.diagramType.trim()
      : undefined;
  const layout =
    typeof record.layout === "string" && record.layout.trim()
      ? record.layout.trim()
      : undefined;

  return {
    valid: Boolean(record.valid),
    errors: Array.from(errorSet),
    warnings,
    ...(diagramType ? { diagramType } : {}),
    ...(layout ? { layout } : {}),
    ...(seriesTypes.length > 0 ? { seriesTypes } : {})
  };
}

/**
 * 校验 Mermaid 源码语法（Web 走 `POST /api/validate/mermaid`，Desktop 离线做基础结构检查）。
 */
export async function validateMermaidCode(
  input: { code: string; layout?: "auto" | "dagre" | "elk" },
  signal?: AbortSignal
): Promise<AssetValidationResponse> {
  throwIfAborted(signal);
  if (window.morphDocDesktop) {
    const trimmed = input.code.trim();
    return trimmed
      ? {
          valid: true,
          errors: [],
          warnings: []
        }
      : {
          valid: false,
          errors: ["Mermaid 图表源码不能为空"],
          warnings: []
        };
  }

  const response = await fetch("/api/validate/mermaid", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
    ...(signal ? { signal } : {})
  });
  if (!response.ok) {
    throw new Error(await readErrorMessage(response, "Mermaid 校验失败"));
  }
  return normalizeAssetValidationResponse(await response.json());
}

/**
 * 校验 ECharts YAML 源码（Web 走 `POST /api/validate/echarts`，Desktop 离线复用 `parseEChartsFence`）。
 */
export async function validateEChartsYaml(
  input: { yaml: string },
  signal?: AbortSignal
): Promise<AssetValidationResponse> {
  throwIfAborted(signal);
  if (window.morphDocDesktop) {
    try {
      const { parseEChartsFence } = await import("@tidaltolabs/markdown-echarts");
      const spec = parseEChartsFence(input.yaml);
      throwIfAborted(signal);
      const rawSeries = (spec.option as { series?: unknown } | undefined)?.series;
      const seriesTypes = Array.isArray(rawSeries)
        ? rawSeries
            .map((item) =>
              typeof item === "object" &&
              item !== null &&
              typeof (item as { type?: unknown }).type === "string"
                ? (item as { type: string }).type
                : ""
            )
            .filter(Boolean)
        : [];
      return {
        valid: true,
        errors: [],
        warnings: [],
        ...(seriesTypes.length > 0 ? { seriesTypes } : {})
      };
    } catch (reason: unknown) {
      return {
        valid: false,
        errors: [
          reason instanceof Error ? reason.message : "ECharts YAML 格式无效"
        ],
        warnings: []
      };
    }
  }

  const response = await fetch("/api/validate/echarts", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
    ...(signal ? { signal } : {})
  });
  if (!response.ok) {
    throw new Error(await readErrorMessage(response, "ECharts 校验失败"));
  }
  return normalizeAssetValidationResponse(await response.json());
}

async function postRenderAssetEndpoint(
  url: string,
  body: object,
  fallbackFileName: string,
  errorFallback: string,
  signal?: AbortSignal
): Promise<AssetRenderResult> {
  throwIfAborted(signal);
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    ...(signal ? { signal } : {})
  });
  if (!response.ok) {
    throw new Error(await readErrorMessage(response, errorFallback));
  }
  const format = response.headers.get("x-asset-format") ?? "png";
  const width = Number.parseInt(response.headers.get("x-image-width") ?? "0", 10) || 0;
  const height = Number.parseInt(response.headers.get("x-image-height") ?? "0", 10) || 0;
  const scale = Number.parseFloat(response.headers.get("x-image-scale") ?? "1") || 1;
  return {
    blob: await response.blob(),
    contentType: response.headers.get("content-type") ?? "image/png",
    format,
    width,
    height,
    scale,
    fileName: parseContentDispositionFileNameSafe(
      response.headers.get("content-disposition"),
      fallbackFileName
    )
  };
}

/** 服务端 `morphdoc-server@0.8.2` 允许的 Mermaid 主题预设白名单（由 `@tidaltolabs/markdown-mermaid/studio` 派生） */
export type ServerMermaidPreset =
  | "midnight-glass"
  | "editorial"
  | "print"
  | "aurora-glass";

const VALID_SERVER_MERMAID_PRESETS = new Set<string>(
  listMermaidPresetMetadata().map((item) => item.name)
);

/**
 * 将客户端或主题清单中的 Mermaid 主题名规范化为 `morphdoc-server@0.8.2` 接受的预设枚举。
 * 例：`"default" -> "aurora-glass"`、`"dark" -> "midnight-glass"`、`"neutral" -> "editorial"`。
 */
export function resolveServerMermaidPreset(theme?: string): ServerMermaidPreset {
  const normalized = theme?.trim().toLowerCase();
  if (!normalized || normalized === "default" || normalized === "light") {
    return "aurora-glass";
  }
  if (normalized === "dark") {
    return "midnight-glass";
  }
  if (normalized === "neutral" || normalized === "forest") {
    return "editorial";
  }
  if (VALID_SERVER_MERMAID_PRESETS.has(normalized)) {
    return normalized as ServerMermaidPreset;
  }
  return "aurora-glass";
}

/**
 * 调用 `morphdoc-server@0.8.2` 高清导图接口生成 Mermaid 静态图片或 SVG。
 */
export async function renderMermaidAsset(
  input: AssetRenderRequest & {
    code: string;
    layout?: "auto" | "dagre" | "elk";
  },
  signal?: AbortSignal
): Promise<AssetRenderResult> {
  const resolvedTheme = resolveServerMermaidPreset(input.theme);
  return postRenderAssetEndpoint(
    "/api/render/mermaid",
    {
      ...input,
      theme: resolvedTheme
    },
    input.fileName || `mermaid.${input.format === "jpeg" ? "jpg" : input.format ?? "png"}`,
    "Mermaid 导图失败",
    signal
  );
}

/**
 * 调用 `morphdoc-server@0.8.2` 高清导图接口生成 ECharts 静态图片或 SVG。
 */
export async function renderEChartsAsset(
  input: AssetRenderRequest & { yaml: string },
  signal?: AbortSignal
): Promise<AssetRenderResult> {
  return postRenderAssetEndpoint(
    "/api/render/echarts",
    input,
    input.fileName || `echarts.${input.format === "jpeg" ? "jpg" : input.format ?? "png"}`,
    "ECharts 导图失败",
    signal
  );
}
