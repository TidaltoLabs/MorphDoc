import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { performance } from "node:perf_hooks";
import Fastify from "fastify";
import {
  EXPORT_CONFIG_VERSION,
  DOCX_MIME_TYPE,
  createDocxFileName,
  defaultExportConfig,
  docxExportRequestSchema,
  exportConfigSchema,
  supportedPaperFormats
} from "@tidaltolabs/morphdoc-core";
import {
  ApplicationRequestError,
  createApplicationService,
  type ApplicationService,
  type ApplicationServiceOptions
} from "@tidaltolabs/morphdoc-application";
import { RENDERER_VERSION } from "@tidaltolabs/markdown-document/renderer";
import {
  EngineRequestError,
  createMorphdocEngineClient,
  type MorphdocEngineClient
} from "./engine-client.js";

interface RenderRequestBody {
  markdown?: unknown;
  language?: unknown;
  resources?: unknown;
}

interface PdfRequestBody extends RenderRequestBody {
  fileName?: unknown;
  exportConfig?: unknown;
}

const projectRoot = fileURLToPath(new URL("../../../", import.meta.url));

function encodeRfc5987(value: string) {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (character) =>
      `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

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

export function createPdfContentDisposition(fileName: string) {
  return (
    `attachment; filename="document.pdf"; ` +
    `filename*=UTF-8''${encodeRfc5987(fileName)}`
  );
}

export function createDocxContentDisposition(fileName: string) {
  return (
    `attachment; filename="document.docx"; ` +
    `filename*=UTF-8''${encodeRfc5987(fileName)}`
  );
}

export interface BuildAppOptions {
  localThemeRoot?: string;
  logger?: boolean;
  applicationService?: ApplicationService;
  fontPacks?: NonNullable<ApplicationServiceOptions["fontPacks"]>;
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
): ApplicationRequestError {
  const firstField = issues[0]?.path[0];
  if (firstField === "exportConfig") {
    return new ApplicationRequestError(
      400,
      "INVALID_EXPORT_CONFIG",
      "导出配置无效"
    );
  }
  if (firstField === "fileName") {
    return new ApplicationRequestError(
      400,
      "INVALID_FILE_NAME",
      "fileName 必须是长度不超过 500 的字符串"
    );
  }
  if (firstField === "markdown") {
    const markdownTooLarge = issues.some(
      (issue) => issue.path[0] === "markdown" && issue.code === "too_big"
    );
    return new ApplicationRequestError(
      markdownTooLarge ? 413 : 400,
      markdownTooLarge ? "MARKDOWN_TOO_LARGE" : "INVALID_MARKDOWN",
      markdownTooLarge
        ? "Markdown 内容不能超过 1.5 MB"
        : "markdown 必须是字符串"
    );
  }
  if (firstField === "resources") {
    return new ApplicationRequestError(
      400,
      "INVALID_IMAGE_RESOURCES",
      "图片资源参数无效"
    );
  }
  return new ApplicationRequestError(
    400,
    "INVALID_DOCX_REQUEST",
    "DOCX 导出请求无效"
  );
}

export function buildApp(options: BuildAppOptions = {}) {
  const app = Fastify({
    logger: options.logger ?? true,
    bodyLimit: 24 * 1024 * 1024
  });
  const localThemeRoot =
    options.localThemeRoot ??
    process.env.LOCAL_THEMES_DIR?.trim() ??
    resolve(projectRoot, ".local", "themes");
  const applicationService =
    options.applicationService ??
    createApplicationService({
      localRoot: localThemeRoot,
      onWarning: (message) => app.log.warn(message),
      ...(options.fontPacks ? { fontPacks: options.fontPacks } : {})
    });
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

  app.get("/api/themes", async () =>
    applicationService.listThemes()
  );

  app.get<{ Params: { themeId: string } }>(
    "/api/themes/:themeId/css",
    async (request, reply) => {
      const { themeId } = request.params;

      const css = await applicationService.getThemeCss(themeId);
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
    }
  );

  app.get<{ Params: { themeId: string; "*": string } }>(
    "/api/themes/:themeId/assets/*",
    async (request, reply) => {
      try {
        const asset = await applicationService.getThemeAsset(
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
      } catch {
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
        const asset = await applicationService.getFontPackAsset(
          request.params.packId,
          request.params.packVersion,
          request.params.faceId,
          "web"
        );
        if (!asset) {
          return reply.code(404).send({
            error: "FONT_PACK_ASSET_NOT_FOUND",
            message: "未找到指定字体包资源"
          });
        }
        return reply
          .header("content-type", asset.contentType)
          .header("cache-control", "public, max-age=31536000, immutable")
          .header("content-security-policy", "default-src 'none'; sandbox")
          .header("x-content-type-options", "nosniff")
          .header("etag", `\"${asset.sha256}\"`)
          .send(asset.content);
      } catch {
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
        return await applicationService.render(request.body ?? {});
      } catch (error) {
        if (error instanceof ApplicationRequestError) {
          return reply.code(error.statusCode).send({
            error: error.code,
            message: error.message
          });
        }
        throw error;
      }
    }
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

      const themeCss = await applicationService.getThemeCss(
        parsedConfig.data.themeId
      );
      if (themeCss === undefined) {
        return reply.code(404).send({
          error: "THEME_NOT_FOUND",
          message: "未找到指定主题"
        });
      }

      try {
        await applicationService.render(request.body ?? {});
      } catch (error) {
        if (error instanceof ApplicationRequestError) {
          return reply.code(error.statusCode).send({
            error: error.code,
            message: error.message
          });
        }
        throw error;
      }
      const validationMs = performance.now() - requestStartedAt;

      const abortController = new AbortController();
      const abortRequest = () =>
        abortController.abort(new Error("HTTP 请求已中断"));
      request.raw.once("aborted", abortRequest);

      try {
        const generated = await engineClient.generatePdf(
          {
            markdown: request.body.markdown as string,
            ...(typeof request.body.language === "string"
              ? { language: request.body.language }
              : {}),
            ...(request.body.resources !== undefined
              ? { resources: request.body.resources }
              : {}),
            fileName:
              typeof request.body.fileName === "string"
                ? request.body.fileName
                : "文档.md",
            exportConfig: parsedConfig.data
          },
          abortController.signal
        );
        const pdfFileName = createPdfFileName(request.body.fileName);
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
            message: error.message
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
      } finally {
        request.raw.removeListener("aborted", abortRequest);
      }
    }
  );

  app.post<{ Body: unknown }>("/api/docx", async (request, reply) => {
    const requestStartedAt = performance.now();
    const parsed = docxExportRequestSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      const validationError = parseDocxValidationError(parsed.error.issues);
      return reply.code(validationError.statusCode).send({
        error: validationError.code,
        message: validationError.message,
        retryable: false
      });
    }

    const themeCss = await applicationService.getThemeCss(
      parsed.data.exportConfig.themeId
    );
    if (themeCss === undefined) {
      return reply.code(404).send({
        error: "THEME_NOT_FOUND",
        message: "未找到指定主题",
        retryable: false
      });
    }

    try {
      await applicationService.render(parsed.data);
    } catch (error) {
      if (error instanceof ApplicationRequestError) {
        return reply.code(error.statusCode).send({
          error: error.code,
          message: error.message,
          retryable: false
        });
      }
      throw error;
    }
    const validationMs = performance.now() - requestStartedAt;

    const abortController = new AbortController();
    const abortRequest = () =>
      abortController.abort(new Error("HTTP 请求已中断"));
    request.raw.once("aborted", abortRequest);

    try {
      const generated = await engineClient.generateDocx(
        {
          markdown: parsed.data.markdown,
          language: parsed.data.language,
          resources: parsed.data.resources,
          fileName: parsed.data.fileName,
          exportConfig: parsed.data.exportConfig
        },
        abortController.signal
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
          retryable: error.retryable
        });
      }
      request.log.error({ error }, "DOCX generation failed");
      return reply.code(500).send({
        error: "DOCX_GENERATION_FAILED",
        message: "DOCX 生成失败",
        retryable: false
      });
    } finally {
      request.raw.removeListener("aborted", abortRequest);
    }
  });

  return app;
}
