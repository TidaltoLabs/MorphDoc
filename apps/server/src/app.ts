import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { performance } from "node:perf_hooks";
import Fastify from "fastify";
import {
  EXPORT_CONFIG_VERSION,
  defaultExportConfig,
  exportConfigSchema,
  supportedPaperFormats
} from "@tidaltolabs/markdown-document/config";
import {
  MarkdownDocumentParseError,
  RENDERER_VERSION,
  parseDocumentFrontMatter
} from "@tidaltolabs/markdown-document/renderer";
import {
  DOCX_MIME_TYPE,
  createDocxFileName,
  docxExportRequestSchema
} from "@tidaltolabs/markdown-docx/config";
import {
  HIDE_COVER_EXTRA_CSS,
  MAXIMUM_MARKDOWN_LENGTH
} from "@tidaltolabs/markdown-document/node";
import {
  ASSET_OUTPUT_FORMATS,
  ASSET_PRESET_IDS,
  MERMAID_LAYOUT_MODES
} from "@tidaltolabs/morphdoc-server/contracts";
import {
  EngineRequestError,
  createMorphdocEngineClient,
  type EngineAssetRenderResult,
  type MorphdocEngineClient
} from "./engine-client.js";

export { HIDE_COVER_EXTRA_CSS };

const MAXIMUM_ASSET_SOURCE_LENGTH = 1_048_576;
const ALLOWED_ASSET_FORMATS = new Set<string>(ASSET_OUTPUT_FORMATS);
const ALLOWED_ASSET_PRESETS = new Set<string>(ASSET_PRESET_IDS);
const ALLOWED_MERMAID_LAYOUTS = new Set<string>(MERMAID_LAYOUT_MODES);

async function withClientAbort<T>(
  request: { raw: NodeJS.EventEmitter },
  reply: { raw: NodeJS.EventEmitter & { writableEnded?: boolean } },
  run: (signal: AbortSignal) => Promise<T>
): Promise<T> {
  const abortController = new AbortController();
  const abortRequest = () => abortController.abort(new Error("HTTP 请求已中断"));
  const abortOnClose = () => {
    if (!reply.raw.writableEnded) {
      abortRequest();
    }
  };
  request.raw.once("aborted", abortRequest);
  reply.raw.once("close", abortOnClose);
  try {
    return await run(abortController.signal);
  } finally {
    request.raw.removeListener("aborted", abortRequest);
    reply.raw.removeListener("close", abortOnClose);
  }
}

function validateAssetProxyBody(
  kind: "mermaid" | "echarts",
  mode: "validate" | "render",
  body: unknown
): Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new RequestValidationError(
      400,
      "INVALID_ASSET_REQUEST",
      "图表请求体必须是 JSON 对象"
    );
  }
  const record = body as Record<string, unknown>;
  const sourceField = kind === "mermaid" ? "code" : "yaml";
  const sourceValue = record[sourceField];
  if (typeof sourceValue !== "string") {
    throw new RequestValidationError(
      400,
      "INVALID_ASSET_REQUEST",
      `${sourceField} 必须是字符串`
    );
  }
  if (sourceValue.length > MAXIMUM_ASSET_SOURCE_LENGTH) {
    throw new RequestValidationError(
      413,
      "ASSET_PAYLOAD_TOO_LARGE",
      `${sourceField} 源码体积不能超过 1 MB`
    );
  }
  if (
    kind === "mermaid" &&
    record.layout !== undefined &&
    (typeof record.layout !== "string" ||
      !ALLOWED_MERMAID_LAYOUTS.has(record.layout))
  ) {
    throw new RequestValidationError(
      400,
      "INVALID_ASSET_REQUEST",
      "Mermaid layout 参数无效"
    );
  }
  if (mode === "render") {
    if (
      record.format !== undefined &&
      (typeof record.format !== "string" ||
        !ALLOWED_ASSET_FORMATS.has(record.format))
    ) {
      throw new RequestValidationError(
        400,
        "INVALID_ASSET_REQUEST",
        "图表输出格式不支持"
      );
    }
    if (
      record.preset !== undefined &&
      (typeof record.preset !== "string" ||
        !ALLOWED_ASSET_PRESETS.has(record.preset))
    ) {
      throw new RequestValidationError(
        400,
        "INVALID_ASSET_REQUEST",
        "图表分辨率预设无效"
      );
    }
    if (
      record.scale !== undefined &&
      (typeof record.scale !== "number" ||
        !Number.isFinite(record.scale) ||
        record.scale <= 0 ||
        record.scale > 8)
    ) {
      throw new RequestValidationError(
        400,
        "INVALID_ASSET_REQUEST",
        "scale 缩放倍数必须为不超过 8 的正数"
      );
    }
    if (
      record.padding !== undefined &&
      (typeof record.padding !== "number" ||
        !Number.isFinite(record.padding) ||
        record.padding < 0 ||
        record.padding > 512)
    ) {
      throw new RequestValidationError(
        400,
        "INVALID_ASSET_REQUEST",
        "padding 边距参数超出安全范围"
      );
    }
  }
  return record;
}

interface RenderRequestBody {
  markdown?: unknown;
  language?: unknown;
  resources?: unknown;
  includeCover?: unknown;
  rawHtml?: unknown;
  detailsMode?: unknown;
}

interface PdfRequestBody extends RenderRequestBody {
  fileName?: unknown;
  exportConfig?: unknown;
  hideCover?: unknown;
}

const projectRoot = fileURLToPath(new URL("../../../", import.meta.url));

/** 轻量化请求校验错误，用于在转发至渲染引擎前维持既有对外 HTTP 错误码 */
class RequestValidationError extends Error {
  constructor(
    readonly statusCode: 400 | 404 | 413,
    readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "RequestValidationError";
  }
}

function encodeRfc5987(value: string) {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (character) =>
      `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

/** 构造安全的 PDF 下载文件名 */
export function createPdfFileName(fileName: unknown) {
  const source =
    typeof fileName === "string"
      ? fileName.split(/[\\/]/).at(-1) ?? ""
      : "";
  const stem = source
    .replace(/\.(?:md|markdown)$/i, "")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")
    .replace(/[.\s]+$/g, "")
    .trim();
  return `${stem || "文档"}.pdf`;
}

/** 构造符合 RFC 5987 编码规范的 PDF Content-Disposition 响应头 */
export function createPdfContentDisposition(fileName: string) {
  return (
    `attachment; filename="document.pdf"; ` +
    `filename*=UTF-8''${encodeRfc5987(fileName)}`
  );
}

/** 构造符合 RFC 5987 编码规范的 DOCX Content-Disposition 响应头 */
export function createDocxContentDisposition(fileName: string) {
  return (
    `attachment; filename="document.docx"; ` +
    `filename*=UTF-8''${encodeRfc5987(fileName)}`
  );
}

export interface FontPackClientConfig {
  roots: readonly string[];
  appVersion?: string;
  cacheTtlMs?: number;
  preferredPackIds?: readonly string[];
}

export interface BuildAppOptions {
  localThemeRoot?: string;
  logger?: boolean;
  fontPacks?: FontPackClientConfig;
  engineClient?: MorphdocEngineClient;
  engineUrl?: string;
  engineApiKey?: string;
  prewarmEngine?: boolean;
}

function milliseconds(value: number) {
  return Math.max(0, value).toFixed(1);
}

function createForwardedServerTiming(
  validationMs: number,
  upstreamServerTiming: string | undefined,
  requestMs: number
) {
  return [
    `validation;dur=${milliseconds(validationMs)}`,
    ...(upstreamServerTiming ? [upstreamServerTiming] : []),
    `web-server-total;dur=${milliseconds(requestMs)}`
  ].join(", ");
}

/** 构造用于校验 DOCX 请求体错误字段的请求错误 */
function parseDocxValidationError(
  issues: ReadonlyArray<{ path: PropertyKey[]; code: string }>
): RequestValidationError {
  const firstField = issues[0]?.path[0];
  if (firstField === "exportConfig") {
    return new RequestValidationError(
      400,
      "INVALID_EXPORT_CONFIG",
      "导出配置无效"
    );
  }
  if (firstField === "fileName") {
    return new RequestValidationError(
      400,
      "INVALID_FILE_NAME",
      "fileName 必须是长度不超过 500 的字符串"
    );
  }
  if (firstField === "markdown") {
    const markdownTooLarge = issues.some(
      (issue) => issue.path[0] === "markdown" && issue.code === "too_big"
    );
    return new RequestValidationError(
      markdownTooLarge ? 413 : 400,
      markdownTooLarge ? "MARKDOWN_TOO_LARGE" : "INVALID_MARKDOWN",
      markdownTooLarge
        ? "Markdown 内容不能超过 1.5 MB"
        : "markdown 必须是字符串"
    );
  }
  if (firstField === "resources") {
    return new RequestValidationError(
      400,
      "INVALID_IMAGE_RESOURCES",
      "图片资源参数无效"
    );
  }
  if (firstField === "htmlMode") {
    return new RequestValidationError(
      400,
      "INVALID_DOCX_REQUEST",
      "htmlMode 必须是 auto、snapshot 或 raw-text"
    );
  }
  return new RequestValidationError(
    400,
    "INVALID_DOCX_REQUEST",
    "DOCX 导出请求无效"
  );
}

/**
 * 在转发给 `morphdoc-server` 前执行轻量前置校验：
 * 保持既有的错误码（`INVALID_MARKDOWN` / `MARKDOWN_TOO_LARGE` / `INVALID_LANGUAGE` /
 * `INVALID_IMAGE_RESOURCES` / `INVALID_FRONT_MATTER`），并拦截畸形请求避免无效转发。
 */
function validateMarkdownRenderInput(body: RenderRequestBody): {
  markdown: string;
  language?: string;
  resources?: unknown;
  includeCover?: boolean;
  rawHtml?: "safe" | "off";
  detailsMode?: "native" | "expand-all";
} {
  const { markdown, language, resources, includeCover, rawHtml, detailsMode } = body;
  if (typeof markdown !== "string") {
    throw new RequestValidationError(
      400,
      "INVALID_MARKDOWN",
      "markdown 必须是字符串"
    );
  }
  if (markdown.length > MAXIMUM_MARKDOWN_LENGTH) {
    throw new RequestValidationError(
      413,
      "MARKDOWN_TOO_LARGE",
      "Markdown 内容不能超过 1.5 MB"
    );
  }
  if (language !== undefined && typeof language !== "string") {
    throw new RequestValidationError(
      400,
      "INVALID_LANGUAGE",
      "language 必须是字符串"
    );
  }
  if (resources !== undefined && !Array.isArray(resources)) {
    throw new RequestValidationError(
      400,
      "INVALID_IMAGE_RESOURCES",
      "图片资源参数无效"
    );
  }
  if (includeCover !== undefined && typeof includeCover !== "boolean") {
    throw new RequestValidationError(
      400,
      "INVALID_INCLUDE_COVER",
      "includeCover 必须是布尔值"
    );
  }
  if (rawHtml !== undefined && rawHtml !== "safe" && rawHtml !== "off") {
    throw new RequestValidationError(
      400,
      "INVALID_RAW_HTML",
      "rawHtml 必须是 safe 或 off"
    );
  }
  if (
    detailsMode !== undefined &&
    detailsMode !== "native" &&
    detailsMode !== "expand-all"
  ) {
    throw new RequestValidationError(
      400,
      "INVALID_DETAILS_MODE",
      "detailsMode 必须是 native 或 expand-all"
    );
  }

  try {
    parseDocumentFrontMatter(markdown, {
      ...(language ? { language } : {})
    });
  } catch (error) {
    if (error instanceof MarkdownDocumentParseError) {
      throw new RequestValidationError(
        400,
        "INVALID_FRONT_MATTER",
        error.message
      );
    }
    throw error;
  }

  return {
    markdown,
    ...(language ? { language } : {}),
    ...(resources !== undefined ? { resources } : {}),
    ...(includeCover !== undefined ? { includeCover } : {}),
    ...(rawHtml !== undefined ? { rawHtml } : {}),
    ...(detailsMode !== undefined ? { detailsMode } : {})
  };
}

/** 构建轻量级 Web 壳 Fastify 服务，将文档/主题/导出能力代理至 `morphdoc-server` */
export function buildApp(options: BuildAppOptions = {}) {
  const app = Fastify({
    logger: options.logger ?? true,
    bodyLimit: 24 * 1024 * 1024
  });
  const localThemeRoot =
    options.localThemeRoot ??
    process.env.LOCAL_THEMES_DIR?.trim() ??
    resolve(projectRoot, ".local", "themes");
  const engineClient =
    options.engineClient ??
    createMorphdocEngineClient({
      engineUrl: options.engineUrl ?? process.env.ENGINE_SERVER_URL,
      engineApiKey:
        options.engineApiKey ?? process.env.ENGINE_SERVER_API_KEY,
      localThemesDir: localThemeRoot,
      fontPackRoot:
        options.fontPacks?.roots?.[0] ??
        process.env.FONT_PACK_ROOT?.trim()
    });

  if (options.prewarmEngine) {
    app.addHook("onReady", async () => {
      try {
        await engineClient.warmup?.();
      } catch (error) {
        app.log.warn({ error }, "Render engine prewarm failed");
      }
    });
  }

  app.addHook("onClose", async () => {
    await engineClient.close();
  });

  app.get("/api/health", async () => ({
    status: "ok",
    service: "morphdoc",
    configVersion: EXPORT_CONFIG_VERSION,
    rendererVersion: RENDERER_VERSION
  }));

  app.get("/api/capabilities", async () => {
    const docx = await engineClient.getDocxCapability();
    return {
      defaultExportConfig,
      supportedPaperFormats,
      docx,
      implemented: [
        "project-skeleton",
        "export-config",
        "theme-manifest",
        "markdown-render",
        "html-preview",
        "pdf-export",
        "docx-export"
      ],
      planned: []
    };
  });

  app.get("/api/docx/capability", async () =>
    engineClient.getDocxCapability()
  );

  app.get("/api/themes", async (_request, reply) => {
    try {
      return await engineClient.listThemes();
    } catch (error) {
      if (error instanceof EngineRequestError) {
        return reply.code(error.statusCode).send({
          error: error.code,
          message: error.message
        });
      }
      throw error;
    }
  });

  app.get<{ Params: { themeId: string } }>(
    "/api/themes/:themeId/css",
    async (request, reply) => {
      try {
        const css = await engineClient.getThemeCss(request.params.themeId);
        if (css === undefined) {
          return reply.code(404).send({
            error: "THEME_NOT_FOUND",
            message: "未找到指定主题"
          });
        }

        return reply
          .header("content-type", "text/css; charset=utf-8")
          .header("cache-control", "public, max-age=300")
          .send(css);
      } catch (error) {
        if (error instanceof EngineRequestError) {
          return reply.code(error.statusCode).send({
            error: error.code,
            message: error.message
          });
        }
        throw error;
      }
    }
  );

  app.get<{ Params: { themeId: string; "*": string } }>(
    "/api/themes/:themeId/assets/*",
    async (request, reply) => {
      try {
        const asset = await engineClient.getThemeAsset(
          request.params.themeId,
          request.params["*"]
        );
        if (!asset) {
          return reply.code(404).send({
            error: "THEME_NOT_FOUND",
            message: "未找到指定主题"
          });
        }

        return reply
          .header("content-type", asset.contentType)
          .header("cache-control", "public, max-age=300")
          .header("content-security-policy", "default-src 'none'; sandbox")
          .header("x-content-type-options", "nosniff")
          .send(asset.content);
      } catch (error) {
        if (error instanceof EngineRequestError && error.statusCode >= 500) {
          return reply.code(error.statusCode).send({
            error: error.code,
            message: error.message
          });
        }
        return reply.code(404).send({
          error: "THEME_ASSET_NOT_FOUND",
          message: "未找到指定主题资源"
        });
      }
    }
  );

  app.get<{
    Params: {
      packId: string;
      packVersion: string;
      faceId: string;
    };
  }>(
    "/api/font-packs/:packId/:packVersion/:faceId/web",
    async (request, reply) => {
      try {
        const asset = await engineClient.getFontPackAsset(
          request.params.packId,
          request.params.packVersion,
          request.params.faceId
        );
        if (!asset) {
          return reply.code(404).send({
            error: "FONT_PACK_ASSET_NOT_FOUND",
            message: "未找到指定字体包资源"
          });
        }
        const res = reply
          .header("content-type", asset.contentType)
          .header("cache-control", "public, max-age=31536000, immutable")
          .header("content-security-policy", "default-src 'none'; sandbox")
          .header("x-content-type-options", "nosniff");
        if (asset.etag) {
          res.header("etag", asset.etag);
        }
        return res.send(asset.content);
      } catch (error) {
        if (error instanceof EngineRequestError && error.statusCode >= 500) {
          return reply.code(error.statusCode).send({
            error: error.code,
            message: error.message
          });
        }
        return reply.code(404).send({
          error: "FONT_PACK_ASSET_NOT_FOUND",
          message: "未找到指定字体包资源"
        });
      }
    }
  );

  app.post<{ Body: RenderRequestBody }>(
    "/api/render",
    async (request, reply) => {
      try {
        const validated = validateMarkdownRenderInput(request.body ?? {});
        return await withClientAbort(request, reply, (signal) =>
          engineClient.renderDocument(validated, signal)
        );
      } catch (error) {
        if (error instanceof RequestValidationError || error instanceof EngineRequestError) {
          return reply.code(error.statusCode).send({
            error: error.code,
            message: error.message,
            ...(error instanceof EngineRequestError &&
            error.details !== undefined
              ? { details: error.details }
              : {})
          });
        }
        throw error;
      }
    }
  );

  // 注册 0.8.2 零浏览器静态校验代理（Mermaid / ECharts）
  const registerAssetValidationRoute = (
    routePath: string,
    kind: "mermaid" | "echarts",
    validateFn: (body: unknown, signal?: AbortSignal) => Promise<unknown>
  ) => {
    app.post<{ Body: unknown }>(routePath, async (request, reply) => {
      try {
        const payload = validateAssetProxyBody(kind, "validate", request.body);
        return await withClientAbort(request, reply, (signal) =>
          validateFn(payload, signal)
        );
      } catch (error) {
        if (error instanceof RequestValidationError) {
          return reply.code(error.statusCode).send({
            error: error.code,
            message: error.message
          });
        }
        if (error instanceof EngineRequestError) {
          if (error.retryAfter) {
            reply.header("retry-after", error.retryAfter);
          }
          return reply.code(error.statusCode).send({
            error: error.code,
            message: error.message,
            ...(error.details !== undefined ? { details: error.details } : {})
          });
        }
        throw error;
      }
    });
  };

  registerAssetValidationRoute(
    "/api/validate/mermaid",
    "mermaid",
    (body, signal) => engineClient.validateMermaid(body, signal)
  );
  registerAssetValidationRoute(
    "/api/validate/echarts",
    "echarts",
    (body, signal) => engineClient.validateECharts(body, signal)
  );

  // 注册 0.8.2 高清图表直出代理（Mermaid / ECharts）
  const registerAssetRenderRoute = (
    routePath: string,
    kind: "mermaid" | "echarts",
    renderFn: (
      body: unknown,
      signal?: AbortSignal
    ) => Promise<EngineAssetRenderResult>
  ) => {
    app.post<{ Body: unknown }>(routePath, async (request, reply) => {
      const requestStartedAt = performance.now();
      try {
        const payload = validateAssetProxyBody(kind, "render", request.body);
        const outcome = await withClientAbort(request, reply, (signal) =>
          renderFn(payload, signal)
        );
        const requestMs = performance.now() - requestStartedAt;
        const builder = reply
          .header("content-type", outcome.contentType)
          .header("cache-control", "no-store")
          .header(
            "server-timing",
            createForwardedServerTiming(0, outcome.serverTiming, requestMs)
          )
          .header("x-image-width", String(outcome.width))
          .header("x-image-height", String(outcome.height))
          .header("x-image-scale", String(outcome.scale))
          .header("x-asset-format", outcome.format)
          .header("x-render-ms", String(outcome.renderMs))
          .header("x-blocked-requests", String(outcome.blockedRequests));
        // SVG 直出附加沙箱 CSP 与 nosniff 响应头，隔离潜在主动内容
        if (
          outcome.format === "svg" ||
          outcome.contentType.toLowerCase().includes("image/svg+xml")
        ) {
          builder
            .header("content-security-policy", "default-src 'none'; sandbox")
            .header("x-content-type-options", "nosniff");
        }
        if (outcome.contentDisposition) {
          builder.header("content-disposition", outcome.contentDisposition);
        }
        if (outcome.themeId) {
          builder.header("x-theme-id", outcome.themeId);
        }
        if (outcome.layoutUsed) {
          builder.header("x-layout-used", outcome.layoutUsed);
        }
        return builder.send(outcome.data);
      } catch (error) {
        if (error instanceof RequestValidationError) {
          return reply.code(error.statusCode).send({
            error: error.code,
            message: error.message
          });
        }
        if (error instanceof EngineRequestError) {
          if (error.retryAfter) {
            reply.header("retry-after", error.retryAfter);
          }
          return reply.code(error.statusCode).send({
            error: error.code,
            message: error.message,
            ...(error.details !== undefined ? { details: error.details } : {})
          });
        }
        request.log.error({ error }, "Asset render proxy failed");
        return reply.code(500).send({
          error: "ASSET_RENDER_FAILED",
          message: "图表渲染失败"
        });
      }
    });
  };

  registerAssetRenderRoute("/api/render/mermaid", "mermaid", (body, signal) =>
    engineClient.renderMermaidAsset(body, signal)
  );
  registerAssetRenderRoute("/api/render/echarts", "echarts", (body, signal) =>
    engineClient.renderEChartsAsset(body, signal)
  );

  app.post<{ Body: PdfRequestBody }>(
    "/api/pdf",
    async (request, reply) => {
      const requestStartedAt = performance.now();
      const parsedConfig = exportConfigSchema.safeParse(
        request.body?.exportConfig
      );
      if (!parsedConfig.success) {
        return reply.code(400).send({
          error: "INVALID_EXPORT_CONFIG",
          message: "导出配置无效",
          issues: parsedConfig.error.issues
        });
      }
      if (
        request.body?.fileName !== undefined &&
        (typeof request.body.fileName !== "string" ||
          request.body.fileName.length > 500)
      ) {
        return reply.code(400).send({
          error: "INVALID_FILE_NAME",
          message: "fileName 必须是长度不超过 500 的字符串"
        });
      }

      if (
        request.body?.hideCover !== undefined &&
        typeof request.body.hideCover !== "boolean"
      ) {
        return reply.code(400).send({
          error: "INVALID_HIDE_COVER",
          message: "hideCover 必须是布尔值"
        });
      }

      let validated: ReturnType<typeof validateMarkdownRenderInput>;
      try {
        validated = validateMarkdownRenderInput(request.body ?? {});
      } catch (error) {
        if (error instanceof RequestValidationError) {
          return reply.code(error.statusCode).send({
            error: error.code,
            message: error.message
          });
        }
        throw error;
      }

      const themeCss = await engineClient.getThemeCss(
        parsedConfig.data.themeId
      );
      if (themeCss === undefined) {
        return reply.code(404).send({
          error: "THEME_NOT_FOUND",
          message: "未找到指定主题"
        });
      }
      const validationMs = performance.now() - requestStartedAt;

      const hideCover = request.body?.hideCover === true;
      const effectiveIncludeCover = hideCover ? false : validated.includeCover;

      try {
        const generated = await withClientAbort(request, reply, (signal) =>
          engineClient.generatePdf(
            {
              markdown: validated.markdown,
              ...(validated.language ? { language: validated.language } : {}),
              ...(validated.resources !== undefined
                ? { resources: validated.resources }
                : {}),
              ...(effectiveIncludeCover !== undefined
                ? { includeCover: effectiveIncludeCover }
                : {}),
              ...(hideCover ? { extraCss: HIDE_COVER_EXTRA_CSS } : {}),
              ...(validated.rawHtml !== undefined
                ? { rawHtml: validated.rawHtml }
                : {}),
              ...(validated.detailsMode !== undefined
                ? { detailsMode: validated.detailsMode }
                : {}),
              fileName:
                typeof request.body?.fileName === "string"
                  ? request.body.fileName
                  : "文档.md",
              exportConfig: parsedConfig.data
            },
            signal
          )
        );
        const pdfFileName = createPdfFileName(request.body?.fileName);
        const requestMs = performance.now() - requestStartedAt;
        const serverTiming = createForwardedServerTiming(
          validationMs,
          generated.serverTiming,
          requestMs
        );

        request.log.info(
          {
            pageCount: generated.pageCount,
            requestMs
          },
          "PDF generated"
        );

        return reply
          .header("content-type", "application/pdf")
          .header(
            "content-disposition",
            createPdfContentDisposition(pdfFileName)
          )
          .header("cache-control", "no-store")
          .header("server-timing", serverTiming)
          .header("x-pdf-page-count", String(generated.pageCount))
          .header(
            "x-echarts-error-count",
            String(generated.echartsErrorsCount)
          )
          .header(
            "x-mermaid-error-count",
            String(generated.mermaidErrorsCount)
          )
          .send(generated.pdf);
      } catch (error) {
        if (error instanceof EngineRequestError) {
          if (error.retryAfter) {
            reply.header("retry-after", error.retryAfter);
          }
          return reply.code(error.statusCode).send({
            error: error.code,
            message: error.message,
            ...(error.details !== undefined ? { details: error.details } : {})
          });
        }

        request.log.error(
          {
            error,
            errorMessage:
              error instanceof Error ? error.message : String(error),
            errorStack: error instanceof Error ? error.stack : undefined
          },
          "PDF generation failed"
        );
        return reply.code(500).send({
          error: "PDF_GENERATION_FAILED",
          message: "PDF 生成失败"
        });
      }
    }
  );

  app.post<{ Body: unknown }>("/api/docx", async (request, reply) => {
    const requestStartedAt = performance.now();
    const rawBody =
      request.body && typeof request.body === "object" && !Array.isArray(request.body)
        ? (request.body as Record<string, unknown>)
        : {};
    if (
      rawBody.includeCover !== undefined &&
      typeof rawBody.includeCover !== "boolean"
    ) {
      return reply.code(400).send({
        error: "INVALID_INCLUDE_COVER",
        message: "includeCover 必须是布尔值",
        retryable: false
      });
    }
    if (
      rawBody.hideCover !== undefined &&
      typeof rawBody.hideCover !== "boolean"
    ) {
      return reply.code(400).send({
        error: "INVALID_HIDE_COVER",
        message: "hideCover 必须是布尔值",
        retryable: false
      });
    }
    const rawIncludeCover = rawBody.includeCover as boolean | undefined;
    const hideCover = rawBody.hideCover === true;
    const effectiveIncludeCover = hideCover ? false : rawIncludeCover;

    const parsed = docxExportRequestSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      const validationError = parseDocxValidationError(parsed.error.issues);
      return reply.code(validationError.statusCode).send({
        error: validationError.code,
        message: validationError.message,
        retryable: false
      });
    }

    try {
      validateMarkdownRenderInput(parsed.data);
    } catch (error) {
      if (error instanceof RequestValidationError) {
        return reply.code(error.statusCode).send({
          error: error.code,
          message: error.message,
          retryable: false
        });
      }
      throw error;
    }

    const themeCss = await engineClient.getThemeCss(
      parsed.data.exportConfig.themeId
    );
    if (themeCss === undefined) {
      return reply.code(404).send({
        error: "THEME_NOT_FOUND",
        message: "未找到指定主题",
        retryable: false
      });
    }
    const validationMs = performance.now() - requestStartedAt;

    try {
      const generated = await withClientAbort(request, reply, (signal) =>
        engineClient.generateDocx(
          {
            markdown: parsed.data.markdown,
            language: parsed.data.language,
            resources: parsed.data.resources,
            fileName: parsed.data.fileName,
            exportConfig: parsed.data.exportConfig,
            ...(effectiveIncludeCover !== undefined
              ? { includeCover: effectiveIncludeCover }
              : {}),
            ...(hideCover ? { extraCss: HIDE_COVER_EXTRA_CSS } : {}),
            ...(parsed.data.htmlMode !== undefined
              ? { htmlMode: parsed.data.htmlMode }
              : {})
          },
          signal
        )
      );
      const docxFileName = createDocxFileName(parsed.data.fileName);
      const requestMs = performance.now() - requestStartedAt;
      const serverTiming = createForwardedServerTiming(
        validationMs,
        generated.serverTiming,
        requestMs
      );

      request.log.info(
        {
          fileName: docxFileName,
          bytes: generated.docx.byteLength,
          warningCount: generated.warningCount,
          requestMs
        },
        "DOCX generated"
      );

      return reply
        .header("content-type", DOCX_MIME_TYPE)
        .header(
          "content-disposition",
          createDocxContentDisposition(docxFileName)
        )
        .header("cache-control", "no-store")
        .header("server-timing", serverTiming)
        .header("x-docx-warning-count", String(generated.warningCount))
        .header(
          "x-echarts-error-count",
          String(generated.echartsErrorsCount)
        )
        .header(
          "x-mermaid-error-count",
          String(generated.mermaidErrorsCount)
        )
        .send(generated.docx);
    } catch (error) {
      if (error instanceof EngineRequestError) {
        if (error.retryAfter) {
          reply.header("retry-after", error.retryAfter);
        }
        return reply.code(error.statusCode).send({
          error: error.code,
          message: error.message,
          retryable: error.retryable,
          ...(error.details !== undefined ? { details: error.details } : {})
        });
      }
      request.log.error({ error }, "DOCX generation failed");
      return reply.code(500).send({
        error: "DOCX_GENERATION_FAILED",
        message: "DOCX 生成失败",
        retryable: false
      });
    }
  });

  return app;
}
