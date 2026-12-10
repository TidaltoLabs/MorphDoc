/**
 * 渲染引擎客户端适配层（连接 `@tidaltolabs/morphdoc-server`）：
 * - 当配置了 `ENGINE_SERVER_URL`（如容器内双进程协同或独立无头集群部署）时，
 *   通过 HTTP 将 PDF / DOCX 渲染与能力探测转发至独立 `morphdoc-server` 实例；
 * - 未配置 `ENGINE_SERVER_URL`（如 `pnpm dev` / 本地测试 / E2E 环境）时，
 *   在进程内按需懒启动 `@tidaltolabs/morphdoc-server` 回环实例并复用同一 HTTP 协议，
 *   使 `@tidaltolabs/morphdoc-web-server` 彻底剥离 Playwright 与 Pandoc/Chromium 直接依赖。
 */
import {
  DOCX_PANDOC_VERSION,
  type DocxCapability,
  type ExportConfig
} from "@tidaltolabs/morphdoc-core";
import {
  createMorphdocServer,
  loadConfig,
  type CreatedServer
} from "@tidaltolabs/morphdoc-server";

export interface EngineRenderRequest {
  markdown: string;
  language?: string | undefined;
  resources?: unknown;
  fileName?: string | undefined;
  exportConfig: ExportConfig;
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

export interface MorphdocEngineClient {
  getDocxCapability(): Promise<DocxCapability>;
  generatePdf(
    request: EngineRenderRequest,
    signal?: AbortSignal
  ): Promise<EnginePdfResult>;
  generateDocx(
    request: EngineRenderRequest,
    signal?: AbortSignal
  ): Promise<EngineDocxResult>;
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
    readonly retryAfter?: string | undefined
  ) {
    super(message);
    this.name = "EngineRequestError";
  }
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
}> {
  try {
    const parsed = (await response.json()) as Record<string, unknown>;
    return {
      ...(typeof parsed.error === "string" ? { error: parsed.error } : {}),
      ...(typeof parsed.message === "string" ? { message: parsed.message } : {})
    };
  } catch {
    return {};
  }
}

function mapPdfFailure(
  status: number,
  payload: { error?: string; message?: string },
  retryAfterHeader: string | null
): EngineRequestError {
  const message = payload.message?.trim();
  if (status === 429) {
    return new EngineRequestError(
      503,
      "PDF_QUEUE_FULL",
      message || "PDF 生成队列已满，请稍后重试",
      true,
      retryAfterHeader || "5"
    );
  }
  if (status === 504) {
    return new EngineRequestError(
      504,
      "PDF_RENDER_TIMEOUT",
      "PDF 生成超时，请缩短文档或稍后重试",
      true
    );
  }
  if (status === 404) {
    return new EngineRequestError(
      404,
      "THEME_NOT_FOUND",
      message || "未找到指定主题",
      false
    );
  }
  if (status === 413) {
    return new EngineRequestError(
      413,
      "MARKDOWN_TOO_LARGE",
      message || "Markdown 内容超出限制",
      false
    );
  }
  if (status === 400) {
    return new EngineRequestError(
      400,
      payload.error || "INVALID_REQUEST",
      message || "PDF 导出请求无效",
      false
    );
  }
  if (status === 503) {
    return new EngineRequestError(
      503,
      "PDF_ENGINE_UNAVAILABLE",
      message || "PDF 生成服务暂不可用",
      true
    );
  }
  return new EngineRequestError(
    500,
    "PDF_GENERATION_FAILED",
    message || "PDF 生成失败",
    false
  );
}

function mapDocxFailure(
  status: number,
  payload: { error?: string; message?: string },
  retryAfterHeader: string | null
): EngineRequestError {
  const message = payload.message?.trim();
  if (status === 429) {
    return new EngineRequestError(
      503,
      "DOCX_QUEUE_FULL",
      message || "DOCX 生成队列已满，请稍后重试",
      true,
      retryAfterHeader || "5"
    );
  }
  if (status === 503) {
    return new EngineRequestError(
      503,
      payload.error || "DOCX_RUNTIME_UNAVAILABLE",
      message || "DOCX 运行时不可用",
      false
    );
  }
  if (status === 504) {
    return new EngineRequestError(
      504,
      "DOCX_RENDER_TIMEOUT",
      message || "DOCX 生成超时，请缩短文档或稍后重试",
      true
    );
  }
  if (status === 404) {
    return new EngineRequestError(
      404,
      "THEME_NOT_FOUND",
      message || "未找到指定主题",
      false
    );
  }
  if (status === 413) {
    return new EngineRequestError(
      413,
      "MARKDOWN_TOO_LARGE",
      message || "Markdown 内容超出限制",
      false
    );
  }
  if (status === 400) {
    return new EngineRequestError(
      400,
      payload.error || "INVALID_DOCX_REQUEST",
      message || "DOCX 导出请求无效",
      false
    );
  }
  return new EngineRequestError(
    500,
    "DOCX_GENERATION_FAILED",
    message || "DOCX 生成失败",
    false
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

    async generatePdf(
      request: EngineRenderRequest,
      signal?: AbortSignal
    ): Promise<EnginePdfResult> {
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
          ...(signal ? { signal } : {})
        });
      } catch (error) {
        if (error instanceof EngineRequestError) {
          throw error;
        }
        if (signal?.aborted || isAbortError(error)) {
          throw new EngineRequestError(499, "PDF_RENDER_ABORTED", "PDF 渲染请求已取消", false);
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
          ...(signal ? { signal } : {})
        });
      } catch (error) {
        if (error instanceof EngineRequestError) {
          throw error;
        }
        if (signal?.aborted || isAbortError(error)) {
          throw new EngineRequestError(499, "DOCX_RENDER_ABORTED", "DOCX 导出请求已取消", false);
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
