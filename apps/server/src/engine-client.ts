/**
 * 渲染引擎客户端适配层（连接 `@tidaltolabs/morphdoc-server`）：
 * - 当配置了 `ENGINE_SERVER_URL`（如容器内双进程协同或独立无头集群部署）时，
 *   通过 HTTP 将主题清单/CSS/资产、字体包、Markdown 结构化渲染与 PDF/DOCX 导出转发至独立 `morphdoc-server` 实例；
 * - 未配置 `ENGINE_SERVER_URL`（如 `pnpm dev` / 本地测试 / E2E 环境）时，
 *   在进程内按需懒启动 `@tidaltolabs/morphdoc-server` 回环实例并复用同一 HTTP 协议，
 *   使 `@tidaltolabs/morphdoc-web-server` 彻底剥离应用引擎、Playwright 与 Pandoc/Chromium 直接依赖。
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
  type ThemeCategory
} from "@tidaltolabs/markdown-docx/config";
import {
  createMorphdocServer,
  loadConfig,
  type CreatedServer,
  type EChartsValidationResponse,
  type MermaidValidationResponse
} from "@tidaltolabs/morphdoc-server";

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
}

export interface EngineRenderRequest {
  markdown: string;
  language?: string | undefined;
  resources?: unknown;
  fileName?: string | undefined;
  exportConfig: ExportConfig;
  includeCover?: boolean | undefined;
  extraCss?: string | undefined;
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

function combineAbortSignal(
  signal: AbortSignal | undefined,
  timeoutMs: number
): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  return signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;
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

function encodeAssetPath(assetPath: string): string {
  return assetPath
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function buildEngineRenderBody(request: EngineRenderRequest) {
  const trimmedFileName = request.fileName?.trim();
  const trimmedLanguage = request.language?.trim();
  return {
    markdown: request.markdown,
    ...(trimmedLanguage ? { language: trimmedLanguage } : {}),
    ...(request.resources !== undefined ? { resources: request.resources } : {}),
    ...(trimmedFileName
      ? { fileName: trimmedFileName.slice(0, 240) }
      : {}),
    exportConfig: request.exportConfig,
    ...(request.includeCover !== undefined
      ? { includeCover: request.includeCover }
      : {}),
    ...(request.extraCss?.trim() ? { extraCss: request.extraCss } : {})
  };
}

function isAbortError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "AbortError" ||
      error.message.includes("aborted") ||
      error.message.includes("中断"))
  );
}

async function readErrorPayload(response: Response): Promise<{
  error?: string;
  message?: string;
  details?: unknown;
}> {
  try {
    const parsed = (await response.json()) as Record<string, unknown>;
    return {
      ...(typeof parsed.error === "string" ? { error: parsed.error } : {}),
      ...(typeof parsed.message === "string" ? { message: parsed.message } : {}),
      ...(parsed.details !== undefined ? { details: parsed.details } : {})
    };
  } catch {
    return {};
  }
}

function mapPdfFailure(
  status: number,
  payload: { error?: string; message?: string; details?: unknown },
  retryAfterHeader: string | null
): EngineRequestError {
  const message = payload.message?.trim();
  if (status === 401 || status === 403) {
    return new EngineRequestError(
      502,
      "ENGINE_AUTH_FAILED",
      "渲染引擎内部鉴权失败，请检查服务端配置",
      false,
      undefined,
      payload.details
    );
  }
  if (status === 429) {
    return new EngineRequestError(
      503,
      "PDF_QUEUE_FULL",
      message || "PDF 生成队列已满，请稍后重试",
      true,
      retryAfterHeader || "5",
      payload.details
    );
  }
  if (status === 504) {
    return new EngineRequestError(
      504,
      "PDF_RENDER_TIMEOUT",
      "PDF 生成超时，请缩短文档或稍后重试",
      true,
      undefined,
      payload.details
    );
  }
  if (status === 404) {
    return new EngineRequestError(
      404,
      "THEME_NOT_FOUND",
      message || "未找到指定主题",
      false,
      undefined,
      payload.details
    );
  }
  if (status === 413) {
    return new EngineRequestError(
      413,
      "MARKDOWN_TOO_LARGE",
      message || "Markdown 内容超出限制",
      false,
      undefined,
      payload.details
    );
  }
  if (status === 400) {
    return new EngineRequestError(
      400,
      payload.error || "INVALID_REQUEST",
      message || "PDF 导出请求无效",
      false,
      undefined,
      payload.details
    );
  }
  if (status === 503) {
    return new EngineRequestError(
      503,
      "PDF_ENGINE_UNAVAILABLE",
      message || "PDF 生成服务暂不可用",
      true,
      undefined,
      payload.details
    );
  }
  return new EngineRequestError(
    500,
    "PDF_GENERATION_FAILED",
    message || "PDF 生成失败",
    false,
    undefined,
    payload.details
  );
}

function mapDocxFailure(
  status: number,
  payload: { error?: string; message?: string; details?: unknown },
  retryAfterHeader: string | null
): EngineRequestError {
  const message = payload.message?.trim();
  if (status === 401 || status === 403) {
    return new EngineRequestError(
      502,
      "ENGINE_AUTH_FAILED",
      "渲染引擎内部鉴权失败，请检查服务端配置",
      false,
      undefined,
      payload.details
    );
  }
  if (status === 429) {
    return new EngineRequestError(
      503,
      "DOCX_QUEUE_FULL",
      message || "DOCX 生成队列已满，请稍后重试",
      true,
      retryAfterHeader || "5",
      payload.details
    );
  }
  if (status === 503) {
    return new EngineRequestError(
      503,
      payload.error || "DOCX_RUNTIME_UNAVAILABLE",
      message || "DOCX 运行时不可用",
      false,
      undefined,
      payload.details
    );
  }
  if (status === 504) {
    return new EngineRequestError(
      504,
      "DOCX_RENDER_TIMEOUT",
      message || "DOCX 生成超时，请缩短文档或稍后重试",
      true,
      undefined,
      payload.details
    );
  }
  if (status === 404) {
    return new EngineRequestError(
      404,
      "THEME_NOT_FOUND",
      message || "未找到指定主题",
      false,
      undefined,
      payload.details
    );
  }
  if (status === 413) {
    return new EngineRequestError(
      413,
      "MARKDOWN_TOO_LARGE",
      message || "Markdown 内容超出限制",
      false,
      undefined,
      payload.details
    );
  }
  if (status === 400) {
    return new EngineRequestError(
      400,
      payload.error || "INVALID_DOCX_REQUEST",
      message || "DOCX 导出请求无效",
      false,
      undefined,
      payload.details
    );
  }
  return new EngineRequestError(
    500,
    "DOCX_GENERATION_FAILED",
    message || "DOCX 生成失败",
    false,
    undefined,
    payload.details
  );
}

function mapDocumentRenderFailure(
  status: number,
  payload: { error?: string; message?: string; details?: unknown }
): EngineRequestError {
  const message = payload.message?.trim();
  if (status === 401 || status === 403) {
    return new EngineRequestError(
      502,
      "ENGINE_AUTH_FAILED",
      "渲染引擎内部鉴权失败，请检查服务端配置",
      false,
      undefined,
      payload.details
    );
  }
  if (status === 413) {
    return new EngineRequestError(
      413,
      "MARKDOWN_TOO_LARGE",
      message || "Markdown 内容不能超过 1.5 MB",
      false,
      undefined,
      payload.details
    );
  }
  if (status === 400) {
    return new EngineRequestError(
      400,
      payload.error && payload.error !== "BAD_REQUEST" && payload.error !== "VALIDATION_ERROR"
        ? payload.error
        : "INVALID_DOCUMENT_RENDER_REQUEST",
      message || "Markdown 渲染请求无效",
      false,
      undefined,
      payload.details
    );
  }
  if (status === 503) {
    return new EngineRequestError(
      503,
      "RENDER_ENGINE_UNAVAILABLE",
      message || "渲染引擎服务暂不可用",
      true,
      undefined,
      payload.details
    );
  }
  return new EngineRequestError(
    status >= 400 && status < 600 ? status : 500,
    payload.error || "DOCUMENT_RENDER_FAILED",
    message || "Markdown 渲染失败",
    false,
    undefined,
    payload.details
  );
}

function mapAssetServiceFailure(
  status: number,
  payload: { error?: string; message?: string; details?: unknown },
  retryAfterHeader: string | null
): EngineRequestError {
  const message = payload.message?.trim();
  if (status === 401 || status === 403) {
    return new EngineRequestError(
      502,
      "ENGINE_AUTH_FAILED",
      "渲染引擎内部鉴权失败，请检查服务端配置",
      false,
      undefined,
      payload.details
    );
  }
  if (status === 429) {
    return new EngineRequestError(
      503,
      "ASSET_QUEUE_FULL",
      message || "图表渲染队列已满，请稍后重试",
      true,
      retryAfterHeader || "5",
      payload.details
    );
  }
  if (status === 504) {
    return new EngineRequestError(
      504,
      "ASSET_RENDER_TIMEOUT",
      message || "图表渲染超时，请简化配置或稍后重试",
      true,
      undefined,
      payload.details
    );
  }
  if (status === 413) {
    return new EngineRequestError(
      413,
      payload.error || "ASSET_PAYLOAD_TOO_LARGE",
      message || "图表源码或目标像素超出服务上限",
      false,
      undefined,
      payload.details
    );
  }
  if (status === 400) {
    return new EngineRequestError(
      400,
      payload.error || "INVALID_ASSET_REQUEST",
      message || "图表请求参数无效",
      false,
      undefined,
      payload.details
    );
  }
  if (status === 503) {
    return new EngineRequestError(
      503,
      payload.error || "RENDER_ENGINE_UNAVAILABLE",
      message || "图表渲染服务暂不可用",
      true,
      undefined,
      payload.details
    );
  }
  return new EngineRequestError(
    status >= 400 && status < 600 ? status : 500,
    payload.error || "ASSET_RENDER_FAILED",
    message || "图表处理失败",
    false,
    undefined,
    payload.details
  );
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
  const fetchFn = options.fetchImpl ?? fetch;

  let embeddedServer: CreatedServer | undefined;
  let startupPromise: Promise<string> | undefined;
  let closed = false;

  async function ensureBaseUrl(): Promise<string> {
    if (closed) {
      throw new EngineRequestError(
        503,
        "PDF_ENGINE_UNAVAILABLE",
        "渲染引擎客户端已关闭",
        false
      );
    }
    if (configuredUrl) {
      return configuredUrl;
    }
    if (embeddedServer) {
      return embeddedServer.getLoopbackOrigin();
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
        return server.getLoopbackOrigin();
      })().catch((error) => {
        startupPromise = undefined;
        throw error;
      });
    }
    return startupPromise;
  }

  function authHeaders(): Record<string, string> {
    return apiKey ? { authorization: `Bearer ${apiKey}` } : {};
  }

  async function postAssetEndpoint(
    endpointPath: string,
    body: unknown,
    timeoutMs: number,
    signal?: AbortSignal
  ): Promise<Response> {
    const combinedSignal = combineAbortSignal(signal, timeoutMs);
    try {
      const baseUrl = await ensureBaseUrl();
      return await fetchFn(`${baseUrl}${endpointPath}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...authHeaders()
        },
        body: JSON.stringify(body ?? {}),
        signal: combinedSignal
      });
    } catch (error) {
      if (error instanceof EngineRequestError) {
        throw error;
      }
      if (signal?.aborted) {
        throw new EngineRequestError(
          499,
          "ASSET_REQUEST_ABORTED",
          "图表处理请求已取消",
          false
        );
      }
      if (combinedSignal.aborted || isAbortError(error)) {
        throw new EngineRequestError(
          504,
          "ASSET_RENDER_TIMEOUT",
          "图表处理超时，请稍后重试",
          true
        );
      }
      throw new EngineRequestError(
        503,
        "RENDER_ENGINE_UNAVAILABLE",
        "渲染引擎服务暂不可达，请稍后重试",
        true
      );
    }
  }

  async function forwardAssetValidation<TResponse>(
    endpointPath: string,
    body: unknown,
    signal?: AbortSignal
  ): Promise<TResponse> {
    const response = await postAssetEndpoint(endpointPath, body, 15_000, signal);
    if (!response.ok) {
      const payload = await readErrorPayload(response);
      throw mapAssetServiceFailure(
        response.status,
        payload,
        response.headers.get("retry-after")
      );
    }
    return (await response.json()) as TResponse;
  }

  async function forwardAssetRender(
    endpointPath: string,
    body: unknown,
    signal?: AbortSignal
  ): Promise<EngineAssetRenderResult> {
    const response = await postAssetEndpoint(endpointPath, body, 60_000, signal);
    if (!response.ok) {
      const payload = await readErrorPayload(response);
      throw mapAssetServiceFailure(
        response.status,
        payload,
        response.headers.get("retry-after")
      );
    }
    const data = Buffer.from(await response.arrayBuffer());
    const contentDisposition =
      response.headers.get("content-disposition") ?? undefined;
    const themeId = response.headers.get("x-theme-id") ?? undefined;
    const layoutUsed = response.headers.get("x-layout-used") ?? undefined;
    const serverTiming = response.headers.get("server-timing") ?? undefined;
    return {
      data,
      contentType:
        response.headers.get("content-type") ?? "application/octet-stream",
      ...(contentDisposition ? { contentDisposition } : {}),
      format: response.headers.get("x-asset-format") ?? "png",
      width: parseNonNegativeInt(response.headers.get("x-image-width"), 0),
      height: parseNonNegativeInt(response.headers.get("x-image-height"), 0),
      scale:
        Number.parseFloat(response.headers.get("x-image-scale") ?? "1") || 1,
      ...(themeId ? { themeId } : {}),
      ...(layoutUsed ? { layoutUsed } : {}),
      renderMs: parseNonNegativeInt(response.headers.get("x-render-ms"), 0),
      blockedRequests: parseNonNegativeInt(
        response.headers.get("x-blocked-requests"),
        0
      ),
      ...(serverTiming ? { serverTiming } : {})
    };
  }

  return {
    async warmup() {
      const baseUrl = await ensureBaseUrl();
      // 探测远端/内嵌引擎存活接口，确认服务已就绪（浏览器上下文随首次渲染按需懒起或预热）
      const response = await fetchFn(`${baseUrl}/health/live`, {
        headers: authHeaders()
      });
      if (!response.ok) {
        throw new Error(`渲染引擎就绪探测失败（HTTP ${response.status}）`);
      }
    },

    async getDocxCapability(): Promise<DocxCapability> {
      try {
        const baseUrl = await ensureBaseUrl();
        const response = await fetchFn(`${baseUrl}/api/v1/capabilities`, {
          headers: authHeaders(),
          signal: AbortSignal.timeout(5_000)
        });
        if (!response.ok) {
          return {
            format: "docx",
            status: "not-found",
            expectedVersion: DOCX_PANDOC_VERSION,
            message: `渲染引擎能力探测返回异常状态（HTTP ${response.status}）`
          };
        }
        const data = (await response.json()) as { docx?: DocxCapability };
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
      let response: Response;
      try {
        const baseUrl = await ensureBaseUrl();
        response = await fetchFn(`${baseUrl}/api/v1/themes`, {
          headers: authHeaders(),
          signal: AbortSignal.timeout(5_000)
        });
      } catch {
        throw new EngineRequestError(
          503,
          "RENDER_ENGINE_UNAVAILABLE",
          "渲染引擎服务暂不可达，无法加载主题列表",
          true
        );
      }
      if (!response.ok) {
        const payload = await readErrorPayload(response);
        throw new EngineRequestError(
          response.status,
          payload.error || "THEMES_UNAVAILABLE",
          payload.message || "无法加载主题清单",
          response.status >= 500
        );
      }
      return (await response.json()) as { themes: EngineThemeSummary[] };
    },

    async getThemeCss(themeId: string): Promise<string | undefined> {
      let response: Response;
      try {
        const baseUrl = await ensureBaseUrl();
        response = await fetchFn(
          `${baseUrl}/api/v1/themes/${encodeURIComponent(themeId)}/css?assetPrefix=/api`,
          {
            headers: authHeaders(),
            signal: AbortSignal.timeout(10_000)
          }
        );
      } catch {
        throw new EngineRequestError(
          503,
          "RENDER_ENGINE_UNAVAILABLE",
          "渲染引擎服务暂不可达，无法加载主题样式",
          true
        );
      }
      if (response.status === 404) {
        return undefined;
      }
      if (!response.ok) {
        const payload = await readErrorPayload(response);
        throw new EngineRequestError(
          response.status,
          payload.error || "THEME_CSS_UNAVAILABLE",
          payload.message || "无法加载主题样式",
          response.status >= 500
        );
      }
      return response.text();
    },

    async getThemeAsset(
      themeId: string,
      assetPath: string
    ): Promise<EngineThemeAsset | undefined> {
      const encodedPath = encodeAssetPath(assetPath);
      if (!encodedPath) {
        return undefined;
      }
      let response: Response;
      try {
        const baseUrl = await ensureBaseUrl();
        response = await fetchFn(
          `${baseUrl}/api/v1/themes/${encodeURIComponent(themeId)}/assets/${encodedPath}`,
          {
            headers: authHeaders(),
            signal: AbortSignal.timeout(10_000)
          }
        );
      } catch {
        throw new EngineRequestError(
          503,
          "RENDER_ENGINE_UNAVAILABLE",
          "渲染引擎服务暂不可达，无法加载主题资源",
          true
        );
      }
      if (response.status === 404) {
        return undefined;
      }
      if (response.status === 403) {
        const payload = await readErrorPayload(response);
        throw new EngineRequestError(
          403,
          payload.error || "THEME_ASSET_FORBIDDEN",
          payload.message || "主题资源路径不被允许",
          false
        );
      }
      if (!response.ok) {
        const payload = await readErrorPayload(response);
        throw new EngineRequestError(
          response.status,
          payload.error || "THEME_ASSET_UNAVAILABLE",
          payload.message || "无法加载主题资源",
          response.status >= 500
        );
      }
      return {
        content: Buffer.from(await response.arrayBuffer()),
        contentType:
          response.headers.get("content-type") ?? "application/octet-stream"
      };
    },

    async getFontPackAsset(
      packId: string,
      packVersion: string,
      faceId: string
    ): Promise<EngineFontPackAsset | undefined> {
      let response: Response;
      try {
        const baseUrl = await ensureBaseUrl();
        response = await fetchFn(
          `${baseUrl}/api/v1/font-packs/${encodeURIComponent(packId)}/${encodeURIComponent(packVersion)}/${encodeURIComponent(faceId)}/web`,
          {
            headers: authHeaders(),
            signal: AbortSignal.timeout(10_000)
          }
        );
      } catch {
        throw new EngineRequestError(
          503,
          "RENDER_ENGINE_UNAVAILABLE",
          "渲染引擎服务暂不可达，无法加载字体包资源",
          true
        );
      }
      if (response.status === 404) {
        return undefined;
      }
      if (!response.ok) {
        const payload = await readErrorPayload(response);
        throw new EngineRequestError(
          response.status,
          payload.error || "FONT_PACK_ASSET_UNAVAILABLE",
          payload.message || "无法加载字体包资源",
          response.status >= 500
        );
      }
      const etag = response.headers.get("etag") ?? undefined;
      return {
        content: Buffer.from(await response.arrayBuffer()),
        contentType: response.headers.get("content-type") ?? "font/woff2",
        ...(etag ? { etag } : {})
      };
    },

    async renderDocument(
      request: EngineDocumentRenderRequest,
      signal?: AbortSignal
    ): Promise<RenderedMarkdownDocument> {
      const combinedSignal = combineAbortSignal(signal, 30_000);
      let response: Response;
      try {
        const baseUrl = await ensureBaseUrl();
        response = await fetchFn(`${baseUrl}/api/v1/render/document`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            ...authHeaders()
          },
          body: JSON.stringify({
            markdown: request.markdown,
            ...(request.language !== undefined
              ? { language: request.language }
              : {}),
            ...(request.resources !== undefined
              ? { resources: request.resources }
              : {}),
            ...(request.includeCover !== undefined
              ? { includeCover: request.includeCover }
              : {}),
            ...(request.breaks !== undefined ? { breaks: request.breaks } : {}),
            ...(request.enableBlockStyler !== undefined
              ? { enableBlockStyler: request.enableBlockStyler }
              : {})
          }),
          signal: combinedSignal
        });
      } catch (error) {
        if (error instanceof EngineRequestError) {
          throw error;
        }
        if (signal?.aborted) {
          throw new EngineRequestError(
            499,
            "DOCUMENT_RENDER_ABORTED",
            "文档渲染请求已取消",
            false
          );
        }
        if (combinedSignal.aborted || isAbortError(error)) {
          throw new EngineRequestError(
            504,
            "DOCUMENT_RENDER_TIMEOUT",
            "文档渲染超时，请稍后重试",
            true
          );
        }
        throw new EngineRequestError(
          503,
          "RENDER_ENGINE_UNAVAILABLE",
          "渲染引擎服务暂不可达，请稍后重试",
          true
        );
      }

      if (!response.ok) {
        const payload = await readErrorPayload(response);
        throw mapDocumentRenderFailure(response.status, payload);
      }

      return (await response.json()) as RenderedMarkdownDocument;
    },

    async generatePdf(
      request: EngineRenderRequest,
      signal?: AbortSignal
    ): Promise<EnginePdfResult> {
      const combinedSignal = combineAbortSignal(signal, 180_000);
      let response: Response;
      try {
        const baseUrl = await ensureBaseUrl();
        response = await fetchFn(`${baseUrl}/api/v1/render/pdf`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            ...authHeaders()
          },
          body: JSON.stringify(buildEngineRenderBody(request)),
          signal: combinedSignal
        });
      } catch (error) {
        if (error instanceof EngineRequestError) {
          throw error;
        }
        if (signal?.aborted) {
          throw new EngineRequestError(
            499,
            "PDF_RENDER_ABORTED",
            "PDF 渲染请求已取消",
            false
          );
        }
        if (combinedSignal.aborted || isAbortError(error)) {
          throw new EngineRequestError(
            504,
            "PDF_RENDER_TIMEOUT",
            "PDF 生成超时，请缩短文档或稍后重试",
            true
          );
        }
        throw new EngineRequestError(
          503,
          "PDF_ENGINE_UNAVAILABLE",
          "PDF 渲染引擎服务暂不可达，请稍后重试",
          true
        );
      }

      if (!response.ok) {
        const payload = await readErrorPayload(response);
        throw mapPdfFailure(
          response.status,
          payload,
          response.headers.get("retry-after")
        );
      }

      const pdf = Buffer.from(await response.arrayBuffer());
      return {
        pdf,
        pageCount: parseNonNegativeInt(response.headers.get("x-page-count"), 1),
        echartsErrorsCount: parseNonNegativeInt(
          response.headers.get("x-echarts-error-count"),
          0
        ),
        mermaidErrorsCount: parseNonNegativeInt(
          response.headers.get("x-mermaid-error-count"),
          0
        ),
        ...(response.headers.get("server-timing")
          ? { serverTiming: response.headers.get("server-timing") ?? undefined }
          : {})
      };
    },

    async generateDocx(
      request: EngineRenderRequest,
      signal?: AbortSignal
    ): Promise<EngineDocxResult> {
      const combinedSignal = combineAbortSignal(signal, 180_000);
      let response: Response;
      try {
        const baseUrl = await ensureBaseUrl();
        response = await fetchFn(`${baseUrl}/api/v1/render/docx`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            ...authHeaders()
          },
          body: JSON.stringify(buildEngineRenderBody(request)),
          signal: combinedSignal
        });
      } catch (error) {
        if (error instanceof EngineRequestError) {
          throw error;
        }
        if (signal?.aborted) {
          throw new EngineRequestError(
            499,
            "DOCX_RENDER_ABORTED",
            "DOCX 导出请求已取消",
            false
          );
        }
        if (combinedSignal.aborted || isAbortError(error)) {
          throw new EngineRequestError(
            504,
            "DOCX_RENDER_TIMEOUT",
            "DOCX 生成超时，请缩短文档或稍后重试",
            true
          );
        }
        throw new EngineRequestError(
          503,
          "DOCX_RUNTIME_UNAVAILABLE",
          "DOCX 渲染引擎服务暂不可达，请稍后重试",
          true
        );
      }

      if (!response.ok) {
        const payload = await readErrorPayload(response);
        throw mapDocxFailure(
          response.status,
          payload,
          response.headers.get("retry-after")
        );
      }

      const docx = Buffer.from(await response.arrayBuffer());
      return {
        docx,
        warningCount: parseNonNegativeInt(
          response.headers.get("x-docx-warning-count"),
          0
        ),
        echartsErrorsCount: parseNonNegativeInt(
          response.headers.get("x-echarts-error-count"),
          0
        ),
        mermaidErrorsCount: parseNonNegativeInt(
          response.headers.get("x-mermaid-error-count"),
          0
        ),
        ...(response.headers.get("server-timing")
          ? { serverTiming: response.headers.get("server-timing") ?? undefined }
          : {})
      };
    },

    async validateMermaid(
      body: unknown,
      signal?: AbortSignal
    ): Promise<MermaidValidationResponse> {
      return forwardAssetValidation<MermaidValidationResponse>(
        "/api/v1/validate/mermaid",
        body,
        signal
      );
    },

    async validateECharts(
      body: unknown,
      signal?: AbortSignal
    ): Promise<EChartsValidationResponse> {
      return forwardAssetValidation<EChartsValidationResponse>(
        "/api/v1/validate/echarts",
        body,
        signal
      );
    },

    async renderMermaidAsset(
      body: unknown,
      signal?: AbortSignal
    ): Promise<EngineAssetRenderResult> {
      return forwardAssetRender("/api/v1/render/mermaid", body, signal);
    },

    async renderEChartsAsset(
      body: unknown,
      signal?: AbortSignal
    ): Promise<EngineAssetRenderResult> {
      return forwardAssetRender("/api/v1/render/echarts", body, signal);
    },

    async close() {
      if (closed) {
        return;
      }
      closed = true;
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
