/**
 * 渲染引擎客户端适配层（委派至 `@tidaltolabs/morphdoc-server/client`）：
 * - 当配置了 `ENGINE_SERVER_URL` 时，通过标准 HTTP 客户端将主题清单/CSS/资产、字体包、
 *   Markdown 结构化渲染、静态图表校验与 PDF/DOCX/高清导图请求转发至独立 `morphdoc-server` 实例；
 * - 未配置 `ENGINE_SERVER_URL` 时，在进程内按需懒启动 `@tidaltolabs/morphdoc-server` 回环实例，
 *   复用同一 `MorphdocClient` 协议栈，避免在 BFF 层重复维护 fetch/超时/错误解析逻辑。
 */
import type {
  DocumentProfileName,
  ExportConfig,
  RenderedMarkdownDocument,
  ThemePageDefaults
} from "@tidaltolabs/markdown-document/config";
import {
  DOCX_PANDOC_VERSION,
  type DocxCapability,
  type DocxHtmlMode,
  type ThemeCategory
} from "@tidaltolabs/markdown-docx/config";
import {
  createMorphdocServer,
  loadConfig,
  type CreatedServer,
  type EChartsValidationResponse,
  type MermaidValidationResponse
} from "@tidaltolabs/morphdoc-server";
import {
  MorphdocClientError,
  createMorphdocClient,
  type MorphdocClient
} from "@tidaltolabs/morphdoc-server/client";
import type {
  EChartsRenderRequestDto,
  EChartsValidateRequestDto,
  HtmlDetailsMode,
  HtmlRawMode,
  MermaidRenderRequestDto,
  MermaidValidateRequestDto
} from "@tidaltolabs/morphdoc-server/contracts";

export interface EngineThemeSummary {
  id: string;
  name: string;
  version: string;
  description: string;
  category: ThemeCategory;
  compatibleProfiles: DocumentProfileName[];
  pageDefaults?: ThemePageDefaults | undefined;
  defaultCover?: boolean | undefined;
  bundled: boolean;
  source: "bundled" | "local";
}

export interface EngineThemeAsset {
  content: Buffer;
  contentType: string;
}

export interface EngineFontPackAsset {
  content: Buffer;
  contentType: string;
  etag?: string | undefined;
}

export interface EngineDocumentRenderRequest {
  markdown: string;
  language?: string | undefined;
  resources?: unknown;
  includeCover?: boolean | undefined;
  breaks?: boolean | undefined;
  enableBlockStyler?: boolean | undefined;
  rawHtml?: HtmlRawMode | undefined;
  detailsMode?: HtmlDetailsMode | undefined;
}

export interface EngineRenderRequest {
  markdown: string;
  language?: string | undefined;
  resources?: unknown;
  fileName?: string | undefined;
  exportConfig: ExportConfig;
  includeCover?: boolean | undefined;
  extraCss?: string | undefined;
  rawHtml?: HtmlRawMode | undefined;
  detailsMode?: HtmlDetailsMode | undefined;
  htmlMode?: DocxHtmlMode | undefined;
}

export interface EnginePdfResult {
  pdf: Buffer;
  pageCount: number;
  echartsErrorsCount: number;
  mermaidErrorsCount: number;
  serverTiming?: string | undefined;
}

export interface EngineDocxResult {
  docx: Buffer;
  warningCount: number;
  echartsErrorsCount: number;
  mermaidErrorsCount: number;
  serverTiming?: string | undefined;
}

export interface EngineAssetRenderResult {
  data: Buffer;
  contentType: string;
  contentDisposition?: string | undefined;
  format: string;
  width: number;
  height: number;
  scale: number;
  themeId?: string | undefined;
  layoutUsed?: string | undefined;
  renderMs: number;
  blockedRequests: number;
  serverTiming?: string | undefined;
}

export interface MorphdocEngineClient {
  getDocxCapability(): Promise<DocxCapability>;
  listThemes(): Promise<{ themes: EngineThemeSummary[] }>;
  getThemeCss(themeId: string): Promise<string | undefined>;
  getThemeAsset(
    themeId: string,
    assetPath: string
  ): Promise<EngineThemeAsset | undefined>;
  getFontPackAsset(
    packId: string,
    packVersion: string,
    faceId: string
  ): Promise<EngineFontPackAsset | undefined>;
  renderDocument(
    request: EngineDocumentRenderRequest,
    signal?: AbortSignal
  ): Promise<RenderedMarkdownDocument>;
  generatePdf(
    request: EngineRenderRequest,
    signal?: AbortSignal
  ): Promise<EnginePdfResult>;
  generateDocx(
    request: EngineRenderRequest,
    signal?: AbortSignal
  ): Promise<EngineDocxResult>;
  validateMermaid(
    body: unknown,
    signal?: AbortSignal
  ): Promise<MermaidValidationResponse>;
  validateECharts(
    body: unknown,
    signal?: AbortSignal
  ): Promise<EChartsValidationResponse>;
  renderMermaidAsset(
    body: unknown,
    signal?: AbortSignal
  ): Promise<EngineAssetRenderResult>;
  renderEChartsAsset(
    body: unknown,
    signal?: AbortSignal
  ): Promise<EngineAssetRenderResult>;
  warmup?(): Promise<void>;
  close(): Promise<void>;
}

export interface CreateMorphdocEngineClientOptions {
  engineUrl?: string | undefined;
  engineApiKey?: string | undefined;
  localThemesDir?: string | undefined;
  fontPackRoot?: string | undefined;
  fetchImpl?: typeof fetch | undefined;
}

export class EngineRequestError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
    readonly retryable = false,
    readonly retryAfter?: string | undefined,
    readonly details?: unknown
  ) {
    super(message);
    this.name = "EngineRequestError";
  }
}

/** 提取业务错误码；将客户端合成的 `HTTP_<status>` 视为未指定以便回落至领域默认码。 */
function extractExplicitErrorCode(error: MorphdocClientError): string | undefined {
  return error.code && !/^HTTP_\d+$/u.test(error.code)
    ? error.code
    : undefined;
}

function formatRetryAfter(error: MorphdocClientError): string {
  return error.retryAfterSeconds !== undefined
    ? String(error.retryAfterSeconds)
    : "5";
}

function parseNonNegativeInt(headerValue: string | null, fallback = 0): number {
  if (!headerValue) {
    return fallback;
  }
  const parsed = Number.parseInt(headerValue, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function normalizeBaseUrl(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/u, "");
}

function hasNonEmptyAssetPath(assetPath: string): boolean {
  return assetPath.split("/").some((segment) => segment.length > 0);
}

function buildEngineRenderBody(request: EngineRenderRequest) {
  const trimmedFileName = request.fileName?.trim();
  const trimmedLanguage = request.language?.trim();
  return {
    markdown: request.markdown,
    ...(trimmedLanguage ? { language: trimmedLanguage } : {}),
    ...(request.resources !== undefined ? { resources: request.resources } : {}),
    ...(trimmedFileName ? { fileName: trimmedFileName.slice(0, 240) } : {}),
    exportConfig: request.exportConfig,
    ...(request.includeCover !== undefined
      ? { includeCover: request.includeCover }
      : {}),
    ...(request.extraCss?.trim() ? { extraCss: request.extraCss } : {}),
    ...(request.rawHtml !== undefined ? { rawHtml: request.rawHtml } : {}),
    ...(request.detailsMode !== undefined
      ? { detailsMode: request.detailsMode }
      : {}),
    ...(request.htmlMode !== undefined ? { htmlMode: request.htmlMode } : {})
  };
}

function isAbortError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "AbortError" ||
      error.message.includes("aborted") ||
      error.message.includes("超时") ||
      error.message.includes("中断"))
  );
}

interface FailureMappingSpec {
  abortedCode: string;
  abortedMessage: string;
  timeoutCode: string;
  timeoutMessage: string;
  unavailableCode: string;
  unavailableMessage: string;
  mapHttpError: (error: MorphdocClientError) => EngineRequestError;
}

function authFailedError(error: MorphdocClientError): EngineRequestError {
  return new EngineRequestError(
    502,
    "ENGINE_AUTH_FAILED",
    "渲染引擎内部鉴权失败，请检查服务端配置",
    false,
    undefined,
    error.details
  );
}

const PDF_FAILURE_SPEC: FailureMappingSpec = {
  abortedCode: "PDF_RENDER_ABORTED",
  abortedMessage: "PDF 渲染请求已取消",
  timeoutCode: "PDF_RENDER_TIMEOUT",
  timeoutMessage: "PDF 生成超时，请缩短文档或稍后重试",
  unavailableCode: "PDF_ENGINE_UNAVAILABLE",
  unavailableMessage: "PDF 渲染引擎服务暂不可达，请稍后重试",
  mapHttpError(error) {
    const code = extractExplicitErrorCode(error);
    const message = error.message.trim();
    if (error.status === 401 || error.status === 403) return authFailedError(error);
    if (error.status === 429) {
      return new EngineRequestError(503, "PDF_QUEUE_FULL", message || "PDF 生成队列已满，请稍后重试", true, formatRetryAfter(error), error.details);
    }
    if (error.status === 504) {
      return new EngineRequestError(504, "PDF_RENDER_TIMEOUT", "PDF 生成超时，请缩短文档或稍后重试", true, undefined, error.details);
    }
    if (error.status === 404) {
      return new EngineRequestError(404, "THEME_NOT_FOUND", message || "未找到指定主题", false, undefined, error.details);
    }
    if (error.status === 413) {
      return new EngineRequestError(413, "MARKDOWN_TOO_LARGE", message || "Markdown 内容超出限制", false, undefined, error.details);
    }
    if (error.status === 400) {
      return new EngineRequestError(400, code || "INVALID_REQUEST", message || "PDF 导出请求无效", false, undefined, error.details);
    }
    if (error.status === 503) {
      return new EngineRequestError(503, "PDF_ENGINE_UNAVAILABLE", message || "PDF 生成服务暂不可用", true, undefined, error.details);
    }
    return new EngineRequestError(500, "PDF_GENERATION_FAILED", message || "PDF 生成失败", false, undefined, error.details);
  }
};

const DOCX_FAILURE_SPEC: FailureMappingSpec = {
  abortedCode: "DOCX_RENDER_ABORTED",
  abortedMessage: "DOCX 导出请求已取消",
  timeoutCode: "DOCX_RENDER_TIMEOUT",
  timeoutMessage: "DOCX 生成超时，请缩短文档或稍后重试",
  unavailableCode: "DOCX_RUNTIME_UNAVAILABLE",
  unavailableMessage: "DOCX 渲染引擎服务暂不可达，请稍后重试",
  mapHttpError(error) {
    const code = extractExplicitErrorCode(error);
    const message = error.message.trim();
    if (error.status === 401 || error.status === 403) return authFailedError(error);
    if (error.status === 429) {
      return new EngineRequestError(503, "DOCX_QUEUE_FULL", message || "DOCX 生成队列已满，请稍后重试", true, formatRetryAfter(error), error.details);
    }
    if (error.status === 503) {
      return new EngineRequestError(503, code || "DOCX_RUNTIME_UNAVAILABLE", message || "DOCX 运行时不可用", false, undefined, error.details);
    }
    if (error.status === 504) {
      return new EngineRequestError(504, "DOCX_RENDER_TIMEOUT", message || "DOCX 生成超时，请缩短文档或稍后重试", true, undefined, error.details);
    }
    if (error.status === 404) {
      return new EngineRequestError(404, "THEME_NOT_FOUND", message || "未找到指定主题", false, undefined, error.details);
    }
    if (error.status === 413) {
      return new EngineRequestError(413, "MARKDOWN_TOO_LARGE", message || "Markdown 内容超出限制", false, undefined, error.details);
    }
    if (error.status === 400) {
      return new EngineRequestError(400, code || "INVALID_DOCX_REQUEST", message || "DOCX 导出请求无效", false, undefined, error.details);
    }
    return new EngineRequestError(500, "DOCX_GENERATION_FAILED", message || "DOCX 生成失败", false, undefined, error.details);
  }
};

const DOCUMENT_RENDER_FAILURE_SPEC: FailureMappingSpec = {
  abortedCode: "DOCUMENT_RENDER_ABORTED",
  abortedMessage: "文档渲染请求已取消",
  timeoutCode: "DOCUMENT_RENDER_TIMEOUT",
  timeoutMessage: "文档渲染超时，请稍后重试",
  unavailableCode: "RENDER_ENGINE_UNAVAILABLE",
  unavailableMessage: "渲染引擎服务暂不可达，请稍后重试",
  mapHttpError(error) {
    const code = extractExplicitErrorCode(error);
    const message = error.message.trim();
    if (error.status === 401 || error.status === 403) return authFailedError(error);
    if (error.status === 413) {
      return new EngineRequestError(413, "MARKDOWN_TOO_LARGE", message || "Markdown 内容不能超过 1.5 MB", false, undefined, error.details);
    }
    if (error.status === 400) {
      const resolvedCode =
        code && code !== "BAD_REQUEST" && code !== "VALIDATION_ERROR"
          ? code
          : "INVALID_DOCUMENT_RENDER_REQUEST";
      return new EngineRequestError(400, resolvedCode, message || "Markdown 渲染请求无效", false, undefined, error.details);
    }
    if (error.status === 503) {
      return new EngineRequestError(503, "RENDER_ENGINE_UNAVAILABLE", message || "渲染引擎服务暂不可用", true, undefined, error.details);
    }
    return new EngineRequestError(
      error.status >= 400 && error.status < 600 ? error.status : 500,
      code || "DOCUMENT_RENDER_FAILED",
      message || "Markdown 渲染失败",
      false,
      undefined,
      error.details
    );
  }
};

const ASSET_FAILURE_SPEC: FailureMappingSpec = {
  abortedCode: "ASSET_REQUEST_ABORTED",
  abortedMessage: "图表处理请求已取消",
  timeoutCode: "ASSET_RENDER_TIMEOUT",
  timeoutMessage: "图表处理超时，请稍后重试",
  unavailableCode: "RENDER_ENGINE_UNAVAILABLE",
  unavailableMessage: "渲染引擎服务暂不可达，请稍后重试",
  mapHttpError(error) {
    const code = extractExplicitErrorCode(error);
    const message = error.message.trim();
    if (error.status === 401 || error.status === 403) return authFailedError(error);
    if (error.status === 429) {
      return new EngineRequestError(503, "ASSET_QUEUE_FULL", message || "图表渲染队列已满，请稍后重试", true, formatRetryAfter(error), error.details);
    }
    if (error.status === 504) {
      return new EngineRequestError(504, "ASSET_RENDER_TIMEOUT", message || "图表渲染超时，请简化配置或稍后重试", true, undefined, error.details);
    }
    if (error.status === 413) {
      return new EngineRequestError(413, code || "ASSET_PAYLOAD_TOO_LARGE", message || "图表源码或目标像素超出服务上限", false, undefined, error.details);
    }
    if (error.status === 400) {
      return new EngineRequestError(400, code || "INVALID_ASSET_REQUEST", message || "图表请求参数无效", false, undefined, error.details);
    }
    if (error.status === 503) {
      return new EngineRequestError(503, code || "RENDER_ENGINE_UNAVAILABLE", message || "图表渲染服务暂不可用", true, undefined, error.details);
    }
    return new EngineRequestError(
      error.status >= 400 && error.status < 600 ? error.status : 500,
      code || "ASSET_RENDER_FAILED",
      message || "图表处理失败",
      false,
      undefined,
      error.details
    );
  }
};

function convertToEngineError(
  error: unknown,
  signal: AbortSignal | undefined,
  spec: FailureMappingSpec
): EngineRequestError {
  if (error instanceof EngineRequestError) {
    return error;
  }
  if (error instanceof MorphdocClientError) {
    return spec.mapHttpError(error);
  }
  if (signal?.aborted) {
    return new EngineRequestError(499, spec.abortedCode, spec.abortedMessage, false);
  }
  if (isAbortError(error)) {
    return new EngineRequestError(504, spec.timeoutCode, spec.timeoutMessage, true);
  }
  return new EngineRequestError(503, spec.unavailableCode, spec.unavailableMessage, true);
}

function toEngineAssetResult(res: {
  bytes: Uint8Array;
  contentType: string;
  headers: Headers;
}): EngineAssetRenderResult {
  const contentDisposition = res.headers.get("content-disposition") ?? undefined;
  const themeId = res.headers.get("x-theme-id") ?? undefined;
  const layoutUsed = res.headers.get("x-layout-used") ?? undefined;
  const serverTiming = res.headers.get("server-timing") ?? undefined;
  return {
    data: Buffer.from(res.bytes),
    contentType: res.contentType,
    ...(contentDisposition ? { contentDisposition } : {}),
    format: res.headers.get("x-asset-format") ?? "png",
    width: parseNonNegativeInt(res.headers.get("x-image-width"), 0),
    height: parseNonNegativeInt(res.headers.get("x-image-height"), 0),
    scale: Number.parseFloat(res.headers.get("x-image-scale") ?? "1") || 1,
    ...(themeId ? { themeId } : {}),
    ...(layoutUsed ? { layoutUsed } : {}),
    renderMs: parseNonNegativeInt(res.headers.get("x-render-ms"), 0),
    blockedRequests: parseNonNegativeInt(res.headers.get("x-blocked-requests"), 0),
    ...(serverTiming ? { serverTiming } : {})
  };
}

/**
 * 创建面向 `@tidaltolabs/morphdoc-server` 的渲染引擎客户端。
 */
export function createMorphdocEngineClient(
  options: CreateMorphdocEngineClientOptions = {}
): MorphdocEngineClient {
  const configuredUrl = options.engineUrl?.trim()
    ? normalizeBaseUrl(options.engineUrl)
    : undefined;
  const apiKey = options.engineApiKey?.trim() || undefined;

  let embeddedServer: CreatedServer | undefined;
  let cachedClient: MorphdocClient | undefined;
  let startupPromise: Promise<MorphdocClient> | undefined;
  let closed = false;

  function buildClient(baseUrl: string): MorphdocClient {
    return createMorphdocClient({
      baseUrl,
      ...(apiKey ? { apiKey } : {}),
      ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {})
    });
  }

  async function ensureClient(): Promise<MorphdocClient> {
    if (closed) {
      throw new EngineRequestError(
        503,
        "PDF_ENGINE_UNAVAILABLE",
        "渲染引擎客户端已关闭",
        false
      );
    }
    if (cachedClient) {
      return cachedClient;
    }
    if (configuredUrl) {
      cachedClient = buildClient(configuredUrl);
      return cachedClient;
    }
    if (!startupPromise) {
      startupPromise = (async () => {
        const baseConfig = loadConfig();
        const server = createMorphdocServer({
          config: {
            ...baseConfig,
            host: "127.0.0.1",
            port: 0,
            ...(options.localThemesDir
              ? { localThemesDir: options.localThemesDir }
              : {}),
            ...(options.fontPackRoot
              ? { fontPackRoot: options.fontPackRoot }
              : {})
          },
          logger: false
        });
        await server.app.listen({ host: "127.0.0.1", port: 0 });
        if (closed) {
          await server.app.close().catch(() => undefined);
          throw new EngineRequestError(
            503,
            "PDF_ENGINE_UNAVAILABLE",
            "渲染引擎客户端已关闭",
            false
          );
        }
        embeddedServer = server;
        const client = buildClient(server.getLoopbackOrigin());
        cachedClient = client;
        return client;
      })().catch((error) => {
        startupPromise = undefined;
        throw error;
      });
    }
    return startupPromise;
  }

  async function runWithMapping<T>(
    spec: FailureMappingSpec,
    signal: AbortSignal | undefined,
    task: (client: MorphdocClient) => Promise<T>
  ): Promise<T> {
    try {
      const client = await ensureClient();
      return await task(client);
    } catch (error) {
      throw convertToEngineError(error, signal, spec);
    }
  }

  return {
    async warmup() {
      const client = await ensureClient();
      try {
        await client.getHealth();
      } catch (error) {
        if (error instanceof MorphdocClientError) {
          throw new Error(`渲染引擎就绪探测失败（HTTP ${error.status}）`);
        }
        throw error;
      }
    },

    async getDocxCapability(): Promise<DocxCapability> {
      try {
        const client = await ensureClient();
        const data = (await client.getCapabilities({ timeoutMs: 5_000 })) as unknown as {
          docx?: DocxCapability;
        };
        if (data?.docx && typeof data.docx.status === "string") {
          return data.docx;
        }
        return {
          format: "docx",
          status: "not-found",
          expectedVersion: DOCX_PANDOC_VERSION,
          message: "渲染引擎未返回有效 DOCX 能力状态"
        };
      } catch (error) {
        if (error instanceof MorphdocClientError) {
          return {
            format: "docx",
            status: "not-found",
            expectedVersion: DOCX_PANDOC_VERSION,
            message: `渲染引擎能力探测返回异常状态（HTTP ${error.status}）`
          };
        }
        return {
          format: "docx",
          status: "not-found",
          expectedVersion: DOCX_PANDOC_VERSION,
          message:
            error instanceof Error
              ? `渲染引擎暂不可达：${error.message}`
              : "渲染引擎暂不可达"
        };
      }
    },

    async listThemes(): Promise<{ themes: EngineThemeSummary[] }> {
      try {
        const client = await ensureClient();
        const themes = await client.listThemes({ timeoutMs: 5_000 });
        return { themes: themes as unknown as EngineThemeSummary[] };
      } catch (error) {
        if (error instanceof MorphdocClientError) {
          throw new EngineRequestError(
            error.status,
            extractExplicitErrorCode(error) || "THEMES_UNAVAILABLE",
            error.message || "无法加载主题清单",
            error.status >= 500
          );
        }
        throw new EngineRequestError(
          503,
          "RENDER_ENGINE_UNAVAILABLE",
          "渲染引擎服务暂不可达，无法加载主题列表",
          true
        );
      }
    },

    async getThemeCss(themeId: string): Promise<string | undefined> {
      try {
        const client = await ensureClient();
        return await client.getThemeCss(themeId, "/api", { timeoutMs: 10_000 });
      } catch (error) {
        if (error instanceof MorphdocClientError) {
          if (error.status === 404) {
            return undefined;
          }
          throw new EngineRequestError(
            error.status,
            extractExplicitErrorCode(error) || "THEME_CSS_UNAVAILABLE",
            error.message || "无法加载主题样式",
            error.status >= 500
          );
        }
        throw new EngineRequestError(
          503,
          "RENDER_ENGINE_UNAVAILABLE",
          "渲染引擎服务暂不可达，无法加载主题样式",
          true
        );
      }
    },

    async getThemeAsset(
      themeId: string,
      assetPath: string
    ): Promise<EngineThemeAsset | undefined> {
      if (!hasNonEmptyAssetPath(assetPath)) {
        return undefined;
      }
      try {
        const client = await ensureClient();
        const res = await client.getThemeAsset(themeId, assetPath, {
          timeoutMs: 10_000
        });
        return {
          content: Buffer.from(res.bytes),
          contentType: res.contentType
        };
      } catch (error) {
        if (error instanceof MorphdocClientError) {
          if (error.status === 404) {
            return undefined;
          }
          if (error.status === 403) {
            throw new EngineRequestError(
              403,
              extractExplicitErrorCode(error) || "THEME_ASSET_FORBIDDEN",
              error.message || "主题资源路径不被允许",
              false
            );
          }
          throw new EngineRequestError(
            error.status,
            extractExplicitErrorCode(error) || "THEME_ASSET_UNAVAILABLE",
            error.message || "无法加载主题资源",
            error.status >= 500
          );
        }
        throw new EngineRequestError(
          503,
          "RENDER_ENGINE_UNAVAILABLE",
          "渲染引擎服务暂不可达，无法加载主题资源",
          true
        );
      }
    },

    async getFontPackAsset(
      packId: string,
      packVersion: string,
      faceId: string
    ): Promise<EngineFontPackAsset | undefined> {
      try {
        const client = await ensureClient();
        const res = await client.getFontPackWebAsset(
          packId,
          packVersion,
          faceId,
          { timeoutMs: 10_000 }
        );
        const etag = res.headers.get("etag") ?? undefined;
        return {
          content: Buffer.from(res.bytes),
          contentType: res.contentType || "font/woff2",
          ...(etag ? { etag } : {})
        };
      } catch (error) {
        if (error instanceof MorphdocClientError) {
          if (error.status === 404) {
            return undefined;
          }
          throw new EngineRequestError(
            error.status,
            extractExplicitErrorCode(error) || "FONT_PACK_ASSET_UNAVAILABLE",
            error.message || "无法加载字体包资源",
            error.status >= 500
          );
        }
        throw new EngineRequestError(
          503,
          "RENDER_ENGINE_UNAVAILABLE",
          "渲染引擎服务暂不可达，无法加载字体包资源",
          true
        );
      }
    },

    renderDocument(request, signal) {
      return runWithMapping(DOCUMENT_RENDER_FAILURE_SPEC, signal, async (client) => {
        const body = {
          markdown: request.markdown,
          ...(request.language !== undefined ? { language: request.language } : {}),
          ...(request.resources !== undefined ? { resources: request.resources } : {}),
          ...(request.includeCover !== undefined ? { includeCover: request.includeCover } : {}),
          ...(request.breaks !== undefined ? { breaks: request.breaks } : {}),
          ...(request.enableBlockStyler !== undefined
            ? { enableBlockStyler: request.enableBlockStyler }
            : {}),
          ...(request.rawHtml !== undefined ? { rawHtml: request.rawHtml } : {}),
          ...(request.detailsMode !== undefined
            ? { detailsMode: request.detailsMode }
            : {})
        };
        const result = await client.renderDocument(body as never, {
          timeoutMs: 30_000,
          ...(signal ? { signal } : {})
        });
        return result as unknown as RenderedMarkdownDocument;
      });
    },

    generatePdf(request, signal) {
      return runWithMapping(PDF_FAILURE_SPEC, signal, async (client) => {
        const res = await client.renderPdf(
          buildEngineRenderBody(request) as never,
          {
            timeoutMs: 180_000,
            ...(signal ? { signal } : {})
          }
        );
        const serverTiming = res.headers.get("server-timing") ?? undefined;
        return {
          pdf: Buffer.from(res.bytes),
          pageCount: parseNonNegativeInt(res.headers.get("x-page-count"), 1),
          echartsErrorsCount: parseNonNegativeInt(
            res.headers.get("x-echarts-error-count"),
            0
          ),
          mermaidErrorsCount: parseNonNegativeInt(
            res.headers.get("x-mermaid-error-count"),
            0
          ),
          ...(serverTiming ? { serverTiming } : {})
        };
      });
    },

    generateDocx(request, signal) {
      return runWithMapping(DOCX_FAILURE_SPEC, signal, async (client) => {
        const res = await client.renderDocx(
          buildEngineRenderBody(request) as never,
          {
            timeoutMs: 180_000,
            ...(signal ? { signal } : {})
          }
        );
        const serverTiming = res.headers.get("server-timing") ?? undefined;
        return {
          docx: Buffer.from(res.bytes),
          warningCount: parseNonNegativeInt(
            res.headers.get("x-docx-warning-count"),
            0
          ),
          echartsErrorsCount: parseNonNegativeInt(
            res.headers.get("x-echarts-error-count"),
            0
          ),
          mermaidErrorsCount: parseNonNegativeInt(
            res.headers.get("x-mermaid-error-count"),
            0
          ),
          ...(serverTiming ? { serverTiming } : {})
        };
      });
    },

    validateMermaid(body, signal) {
      return runWithMapping(ASSET_FAILURE_SPEC, signal, (client) =>
        client.validateMermaid((body ?? {}) as MermaidValidateRequestDto, {
          timeoutMs: 15_000,
          ...(signal ? { signal } : {})
        })
      ) as Promise<MermaidValidationResponse>;
    },

    validateECharts(body, signal) {
      return runWithMapping(ASSET_FAILURE_SPEC, signal, (client) =>
        client.validateECharts((body ?? {}) as EChartsValidateRequestDto, {
          timeoutMs: 15_000,
          ...(signal ? { signal } : {})
        })
      ) as Promise<EChartsValidationResponse>;
    },

    renderMermaidAsset(body, signal) {
      return runWithMapping(ASSET_FAILURE_SPEC, signal, async (client) =>
        toEngineAssetResult(
          await client.renderMermaid((body ?? {}) as MermaidRenderRequestDto, {
            timeoutMs: 60_000,
            ...(signal ? { signal } : {})
          })
        )
      );
    },

    renderEChartsAsset(body, signal) {
      return runWithMapping(ASSET_FAILURE_SPEC, signal, async (client) =>
        toEngineAssetResult(
          await client.renderECharts((body ?? {}) as EChartsRenderRequestDto, {
            timeoutMs: 60_000,
            ...(signal ? { signal } : {})
          })
        )
      );
    },

    async close() {
      if (closed) {
        return;
      }
      closed = true;
      cachedClient = undefined;
      if (startupPromise) {
        await startupPromise.catch(() => undefined);
      }
      if (embeddedServer) {
        const serverToClose = embeddedServer;
        embeddedServer = undefined;
        await serverToClose.app.close().catch(() => undefined);
      }
    }
  };
}
