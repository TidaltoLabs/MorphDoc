import { afterEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { buildApp } from "../src/app.js";
import {
  createPdfContentDisposition,
  createPdfFileName
} from "../src/app.js";
import {
  EngineRequestError,
  type MorphdocEngineClient
} from "../src/engine-client.js";
import { defaultExportConfig } from "@tidaltolabs/markdown-document/config";

let app: FastifyInstance | undefined;
let temporaryDirectory: string | undefined;

function localThemeManifest(
  id: string,
  overrides: Record<string, unknown> = {}
) {
  return {
    manifestVersion: 1,
    id,
    name: "本地测试主题",
    version: "local",
    description: "本地主题测试",
    author: "test",
    license: "local-only",
    entry: "theme.css",
    domPreset: "typora",
    defaultFontSize: "16px",
    supportedFeatures: ["code", "table"],
    bundled: false,
    ...overrides
  };
}

function sha256(content: Uint8Array | string) {
  return createHash("sha256").update(content).digest("hex");
}

async function createServerFontPack(root: string) {
  const directory = join(root, "official-cjk", "1.0.0");
  const web = Buffer.from([31, 32, 33, 34]);
  const docx = Buffer.from([41, 42, 43, 44, 45]);
  const license = "SIL Open Font License 1.1";
  await mkdir(join(directory, "fonts"), { recursive: true });
  await writeFile(join(directory, "fonts", "serif.woff2"), web);
  await writeFile(join(directory, "fonts", "serif.ttf"), docx);
  await writeFile(join(directory, "OFL.txt"), license, "utf8");
  await writeFile(
    join(directory, "font-pack.json"),
    JSON.stringify({
      manifestVersion: 1,
      id: "official-cjk",
      version: "1.0.0",
      name: "政务中文字体包",
      description: "Server 字体包资源测试",
      license: "OFL-1.1",
      licenseFile: "OFL.txt",
      licenseSha256: sha256(license),
      licenseBytes: Buffer.byteLength(license),
      compatibility: {
        minimumAppVersion: "0.6.0",
        maximumAppVersionExclusive: "42.7.0"
      },
      faces: [
        {
          id: "serif-regular",
          targets: ["FandolSong", "MorphDoc Fandol Song"],
          weight: 400,
          style: "normal",
          web: {
            path: "fonts/serif.woff2",
            format: "woff2",
            bytes: web.byteLength,
            sha256: sha256(web)
          },
          docx: {
            path: "fonts/serif.ttf",
            format: "truetype",
            bytes: docx.byteLength,
            sha256: sha256(docx)
          }
        }
      ]
    }),
    "utf8"
  );
  return { web };
}

afterEach(async () => {
  await app?.close();
  if (temporaryDirectory) {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
  app = undefined;
  temporaryDirectory = undefined;
});

function createMockEngineClient(
  overrides: Partial<MorphdocEngineClient> = {}
): MorphdocEngineClient {
  return {
    getDocxCapability: vi.fn(async () => ({
      format: "docx" as const,
      status: "available" as const,
      expectedVersion: "3.9.0.2",
      detectedVersion: "3.9.0.2"
    })),
    listThemes: vi.fn(async () => ({ themes: [] })),
    getThemeCss: vi.fn(async () => "#write { color: #333; }"),
    getThemeAsset: vi.fn(async () => undefined),
    getFontPackAsset: vi.fn(async () => undefined),
    renderDocument: vi.fn(async (req) => ({
      rendererVersion: 1,
      articleHtml: `<article id="write">${req.markdown}</article>`,
      bodyHtml: `<p>${req.markdown}</p>`,
      metadata: {
        title: "测试文档",
        author: "",
        subject: "",
        keywords: [],
        language: req.language ?? "zh-CN"
      },
      semanticDocument: {
        schemaVersion: 1,
        titlePolicy: {
          metadataTitle: "suppress",
          firstBodyHeading: "keep"
        },
        regions: []
      },
      features: [],
      warnings: []
    })),
    generatePdf: vi.fn(async () => ({
      pdf: Buffer.from("%PDF-test"),
      pageCount: 1,
      echartsErrorsCount: 0,
      mermaidErrorsCount: 0
    })),
    generateDocx: vi.fn(async () => ({
      docx: Buffer.from([80, 75, 3, 4]),
      warningCount: 0,
      echartsErrorsCount: 0,
      mermaidErrorsCount: 0
    })),
    validateMermaid: vi.fn(async () => ({
      valid: true,
      diagramType: "flowchart" as const,
      theme: "default",
      layout: "dagre" as const
    })),
    validateECharts: vi.fn(async () => ({
      valid: true,
      theme: "editorial",
      seriesTypes: ["bar"]
    })),
    renderMermaidAsset: vi.fn(async () => ({
      data: Buffer.from("PNG-MERMAID"),
      contentType: "image/png",
      contentDisposition: 'inline; filename="mermaid.png"',
      format: "png",
      width: 1280,
      height: 720,
      scale: 2,
      themeId: "default",
      layoutUsed: "dagre",
      renderMs: 25,
      blockedRequests: 0
    })),
    renderEChartsAsset: vi.fn(async () => ({
      data: Buffer.from("PNG-ECHARTS"),
      contentType: "image/png",
      contentDisposition: 'inline; filename="echarts.png"',
      format: "png",
      width: 1600,
      height: 900,
      scale: 2,
      themeId: "editorial",
      renderMs: 30,
      blockedRequests: 0
    })),
    close: vi.fn(async () => undefined),
    ...overrides
  };
}

describe("预览 API", () => {
  it("关闭应用时释放渲染引擎客户端", async () => {
    const close = vi.fn(async () => undefined);
    const engineClient = createMockEngineClient({ close });
    app = buildApp({ engineClient, logger: false });

    await app.close();

    expect(close).toHaveBeenCalledTimes(1);
    app = undefined;
  });

  it("按配置在应用就绪时预热渲染引擎", async () => {
    const warmup = vi.fn(async () => undefined);
    const engineClient = createMockEngineClient({ warmup });
    app = buildApp({
      logger: false,
      prewarmEngine: true,
      engineClient
    });

    await app.ready();
    expect(warmup).toHaveBeenCalledTimes(1);
  });

  it("渲染 Markdown 并返回安全文章结构", async () => {
    app = buildApp();
    const response = await app.inject({
      method: "POST",
      url: "/api/render",
      payload: {
        markdown: "# 文档\n\n<script>alert('xss')</script>"
      }
    });

    expect(response.statusCode).toBe(200);
    const result = response.json();
    expect(result.articleHtml).toContain('id="write"');
    expect(result.articleHtml).not.toContain("<script");
    expect(result.metadata.title).toBe("文档");
  });

  it("拒绝非字符串 Markdown", async () => {
    app = buildApp();
    const response = await app.inject({
      method: "POST",
      url: "/api/render",
      payload: {
        markdown: 42
      }
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error).toBe("INVALID_MARKDOWN");
  });

  it("将无效 Front Matter 映射为文档请求错误", async () => {
    app = buildApp({ logger: false });
    const response = await app.inject({
      method: "POST",
      url: "/api/render",
      payload: {
        markdown: "---\ntitle: [未闭合\n---\n\n# 文档"
      }
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error).toBe("INVALID_FRONT_MATTER");
  });

  it("返回内置主题 CSS", async () => {
    app = buildApp();
    const response = await app.inject({
      method: "GET",
      url: "/api/themes/typora-like/css"
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("text/css");
    expect(response.body).toContain("#write");
  });

  it("为主题 CSS 提供经过注册器验证的字体包 Web 资源", async () => {
    temporaryDirectory = await mkdtemp(join(tmpdir(), "morphdoc-font-pack-"));
    const fontPack = await createServerFontPack(temporaryDirectory);
    app = buildApp({
      logger: false,
      fontPacks: {
        roots: [temporaryDirectory],
        appVersion: "0.6.0"
      }
    });

    const cssResponse = await app.inject({
      method: "GET",
      url: "/api/themes/gov-red-standard/css"
    });
    expect(cssResponse.statusCode).toBe(200);
    expect(cssResponse.body).toContain("morphdoc-font-packs: official-cjk@1.0.0");
    expect(cssResponse.body).toContain(
      "/api/font-packs/official-cjk/1.0.0/serif-regular/web?v="
    );

    const assetResponse = await app.inject({
      method: "GET",
      url: `/api/font-packs/official-cjk/1.0.0/serif-regular/web?v=${sha256(fontPack.web)}`
    });
    expect(assetResponse.statusCode).toBe(200);
    expect(assetResponse.headers["content-type"]).toContain("font/woff2");
    expect(assetResponse.headers["cache-control"]).toContain("immutable");
    expect(assetResponse.rawPayload).toEqual(fontPack.web);

    const missingResponse = await app.inject({
      method: "GET",
      url: "/api/font-packs/official-cjk/2.0.0/serif-regular/web"
    });
    expect(missingResponse.statusCode).toBe(404);
  });

  it("发现本地主题并安全提供相对字体资源", async () => {
    temporaryDirectory = await mkdtemp(join(tmpdir(), "morphdoc-theme-"));
    const themeDirectory = join(temporaryDirectory, "local-test");
    await mkdir(join(themeDirectory, "partials", "fonts"), {
      recursive: true
    });
    await writeFile(
      join(themeDirectory, "theme.json"),
      JSON.stringify(
        localThemeManifest("local-test", {
          base: "typora-base.css"
        })
      ),
      "utf8"
    );
    await writeFile(
      join(themeDirectory, "typora-base.css"),
      "/* base-layer */ table { width: 100%; border-collapse: collapse; }",
      "utf8"
    );
    await writeFile(
      join(themeDirectory, "theme.css"),
      [
        "@include-when-export url(https://example.com/font.css);",
        "@import \"partials/typography.css\";",
        "#write { font-family: LocalTest; }"
      ].join("\n"),
      "utf8"
    );
    await writeFile(
      join(themeDirectory, "partials", "typography.css"),
      [
        "/* imported-layer */",
        "@font-face { src: url('./fonts/test.woff2') format('woff2'); }"
      ].join("\n"),
      "utf8"
    );
    await writeFile(
      join(themeDirectory, "partials", "fonts", "test.woff2"),
      Buffer.from([0, 1, 2, 3])
    );

    app = buildApp({
      localThemeRoot: temporaryDirectory,
      logger: false
    });
    const themesResponse = await app.inject({
      method: "GET",
      url: "/api/themes"
    });
    expect(themesResponse.statusCode).toBe(200);
    expect(themesResponse.json().themes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "local-test",
          bundled: false,
          source: "local"
        })
      ])
    );

    const cssResponse = await app.inject({
      method: "GET",
      url: "/api/themes/local-test/css"
    });
    expect(cssResponse.statusCode).toBe(200);
    expect(cssResponse.body).not.toContain("@include-when-export");
    expect(cssResponse.body).toContain(
      "/api/themes/local-test/assets/partials/fonts/test.woff2"
    );
    expect(cssResponse.body.indexOf("base-layer")).toBeLessThan(
      cssResponse.body.indexOf("imported-layer")
    );
    expect(cssResponse.body.indexOf("imported-layer")).toBeLessThan(
      cssResponse.body.indexOf("font-family: LocalTest")
    );

    const assetResponse = await app.inject({
      method: "GET",
      url: "/api/themes/local-test/assets/partials/fonts/test.woff2"
    });
    expect(assetResponse.statusCode).toBe(200);
    expect(assetResponse.headers["content-type"]).toContain("font/woff2");
    expect(assetResponse.rawPayload).toEqual(Buffer.from([0, 1, 2, 3]));
  });
});

describe("PDF API", () => {
  it("生成 PDF 并返回安全的 UTF-8 下载文件名", async () => {
    const generatePdf = vi.fn(async () => ({
      pdf: Buffer.from("%PDF-test"),
      pageCount: 3,
      echartsErrorsCount: 1,
      mermaidErrorsCount: 1,
      serverTiming:
        "document-render;dur=4.0, echarts;dur=0.1, mermaid;dur=0.2, mermaid-conversion;dur=0.3, pagination;dur=0.5, pdf-print;dur=5.0"
    }));
    app = buildApp({
      logger: false,
      engineClient: createMockEngineClient({ generatePdf })
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/pdf",
      payload: {
        markdown: "# 测试文档",
        fileName: "目录/测试文档.md",
        language: "zh-CN",
        exportConfig: defaultExportConfig
      }
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain(
      "application/pdf"
    );
    expect(response.headers["content-disposition"]).toContain(
      "filename*=UTF-8''%E6%B5%8B%E8%AF%95%E6%96%87%E6%A1%A3.pdf"
    );
    expect(response.headers["x-pdf-page-count"]).toBe("3");
    expect(response.headers["x-echarts-error-count"]).toBe("1");
    expect(response.headers["x-mermaid-error-count"]).toBe("1");
    expect(response.headers["server-timing"]).toContain(
      "document-render;dur=4.0"
    );
    expect(response.headers["server-timing"]).toContain(
      "pdf-print;dur=5.0"
    );
    expect(response.headers["server-timing"]).toContain(
      "echarts;dur=0.1"
    );
    expect(response.headers["server-timing"]).toContain(
      "mermaid;dur=0.2"
    );
    expect(response.headers["server-timing"]).toContain(
      "mermaid-conversion;dur=0.3"
    );
    expect(response.headers["server-timing"]).toContain(
      "pagination;dur=0.5"
    );
    expect(response.rawPayload).toEqual(Buffer.from("%PDF-test"));
    expect(generatePdf).toHaveBeenCalledWith(
      expect.objectContaining({
        markdown: "# 测试文档",
        fileName: "目录/测试文档.md",
        language: "zh-CN",
        exportConfig: defaultExportConfig
      }),
      expect.any(AbortSignal)
    );
  });

  it("拒绝无效导出配置", async () => {
    app = buildApp({
      logger: false,
      engineClient: createMockEngineClient()
    });
    const response = await app.inject({
      method: "POST",
      url: "/api/pdf",
      payload: {
        markdown: "# 测试",
        exportConfig: {
          ...defaultExportConfig,
          version: 999
        }
      }
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error).toBe("INVALID_EXPORT_CONFIG");
  });

  it("在 PDF 生成前拒绝无效 Front Matter", async () => {
    const generatePdf = vi.fn();
    app = buildApp({
      logger: false,
      engineClient: createMockEngineClient({ generatePdf })
    });
    const response = await app.inject({
      method: "POST",
      url: "/api/pdf",
      payload: {
        markdown: "---\ntitle: [未闭合\n---\n",
        exportConfig: defaultExportConfig
      }
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error).toBe("INVALID_FRONT_MATTER");
    expect(generatePdf).not.toHaveBeenCalled();
  });

  it("映射 PDF 队列已满错误", async () => {
    app = buildApp({
      logger: false,
      engineClient: createMockEngineClient({
        generatePdf: vi.fn(async () => {
          throw new EngineRequestError(
            503,
            "PDF_QUEUE_FULL",
            "PDF 生成队列已满，请稍后重试",
            true,
            "5"
          );
        })
      })
    });
    const response = await app.inject({
      method: "POST",
      url: "/api/pdf",
      payload: {
        markdown: "# 测试",
        exportConfig: defaultExportConfig
      }
    });

    expect(response.statusCode).toBe(503);
    expect(response.headers["retry-after"]).toBe("5");
    expect(response.json().error).toBe("PDF_QUEUE_FULL");
  });

  it("前置校验无效渲染参数并映射上游引擎错误与 404 主题缺失", async () => {
    const engineError = new EngineRequestError(
      503,
      "RENDER_ENGINE_UNAVAILABLE",
      "上游服务不可用",
      true
    );
    app = buildApp({
      logger: false,
      engineClient: createMockEngineClient({
        listThemes: vi.fn(async () => {
          throw engineError;
        }),
        getThemeCss: vi.fn(async (id) =>
          id === "missing"
            ? undefined
            : id === "down"
              ? (() => {
                  throw engineError;
                })()
              : "#write {}"
        ),
        getThemeAsset: vi.fn(async (_id, path) => {
          if (path === "forbidden") {
            throw new EngineRequestError(403, "FORBIDDEN", "禁止访问");
          }
          throw engineError;
        }),
        getFontPackAsset: vi.fn(async () => {
          throw engineError;
        }),
        renderDocument: vi.fn(async () => {
          throw engineError;
        }),
        generatePdf: vi.fn(async () => {
          throw new Error("unexpected");
        })
      })
    });

    expect((await app.inject({ method: "GET", url: "/api/themes" })).statusCode).toBe(503);
    expect((await app.inject({ method: "GET", url: "/api/themes/missing/css" })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: "/api/themes/down/css" })).statusCode).toBe(503);

    const forbiddenAsset = await app.inject({
      method: "GET",
      url: "/api/themes/typora-like/assets/forbidden"
    });
    expect(forbiddenAsset.statusCode).toBe(404);
    expect(forbiddenAsset.json().error).toBe("THEME_ASSET_NOT_FOUND");
    expect(
      (await app.inject({ method: "GET", url: "/api/themes/typora-like/assets/other" })).statusCode
    ).toBe(503);
    expect(
      (await app.inject({ method: "GET", url: "/api/font-packs/p/1.0.0/f/web" })).statusCode
    ).toBe(503);

    const tooLarge = await app.inject({
      method: "POST",
      url: "/api/render",
      payload: { markdown: "x".repeat(1_500_001) }
    });
    expect(tooLarge.statusCode).toBe(413);
    expect(tooLarge.json().error).toBe("MARKDOWN_TOO_LARGE");

    const badLang = await app.inject({
      method: "POST",
      url: "/api/render",
      payload: { markdown: "# ok", language: 123 }
    });
    expect(badLang.statusCode).toBe(400);
    expect(badLang.json().error).toBe("INVALID_LANGUAGE");

    const badRes = await app.inject({
      method: "POST",
      url: "/api/render",
      payload: { markdown: "# ok", resources: "bad" }
    });
    expect(badRes.statusCode).toBe(400);
    expect(badRes.json().error).toBe("INVALID_IMAGE_RESOURCES");

    const upstreamRenderFail = await app.inject({
      method: "POST",
      url: "/api/render",
      payload: { markdown: "# ok" }
    });
    expect(upstreamRenderFail.statusCode).toBe(503);

    const pdfMissingTheme = await app.inject({
      method: "POST",
      url: "/api/pdf",
      payload: {
        markdown: "# ok",
        exportConfig: { ...defaultExportConfig, themeId: "missing" }
      }
    });
    expect(pdfMissingTheme.statusCode).toBe(404);
    expect(pdfMissingTheme.json().error).toBe("THEME_NOT_FOUND");

    const pdfBadFile = await app.inject({
      method: "POST",
      url: "/api/pdf",
      payload: {
        markdown: "# ok",
        fileName: "a".repeat(501),
        exportConfig: defaultExportConfig
      }
    });
    expect(pdfBadFile.statusCode).toBe(400);
    expect(pdfBadFile.json().error).toBe("INVALID_FILE_NAME");

    const pdfUnexpected = await app.inject({
      method: "POST",
      url: "/api/pdf",
      payload: { markdown: "# ok", exportConfig: defaultExportConfig }
    });
    expect(pdfUnexpected.statusCode).toBe(500);
    expect(pdfUnexpected.json().error).toBe("PDF_GENERATION_FAILED");

    const docxMissingTheme = await app.inject({
      method: "POST",
      url: "/api/docx",
      payload: {
        markdown: "# ok",
        exportConfig: { ...defaultExportConfig, themeId: "missing" }
      }
    });
    expect(docxMissingTheme.statusCode).toBe(404);
    expect(docxMissingTheme.json().error).toBe("THEME_NOT_FOUND");

    const docxBadFrontMatter = await app.inject({
      method: "POST",
      url: "/api/docx",
      payload: {
        markdown: "---\ntitle: [未闭合\n---\n",
        exportConfig: defaultExportConfig
      }
    });
    expect(docxBadFrontMatter.statusCode).toBe(400);
    expect(docxBadFrontMatter.json().error).toBe("INVALID_FRONT_MATTER");

    const docxBadFile = await app.inject({
      method: "POST",
      url: "/api/docx",
      payload: {
        markdown: "# ok",
        fileName: "a".repeat(501),
        exportConfig: defaultExportConfig
      }
    });
    expect(docxBadFile.statusCode).toBe(400);
    expect(docxBadFile.json().error).toBe("INVALID_FILE_NAME");
  });

  it("规范化 PDF 文件名和下载响应头", () => {
    expect(createPdfFileName("../报告.markdown")).toBe("报告.pdf");
    expect(createPdfFileName("非法<>名称.md")).toBe(
      "非法__名称.pdf"
    );
    expect(createPdfFileName(undefined)).toBe("文档.pdf");
    expect(createPdfContentDisposition("报告.pdf")).toContain(
      "filename*=UTF-8''%E6%8A%A5%E5%91%8A.pdf"
    );
  });

  it("真实调用内嵌 morphdoc-server 0.6.0 执行 Mermaid 与 ECharts 零浏览器静态校验", async () => {
    app = buildApp({ logger: false });

    const validMermaid = await app.inject({
      method: "POST",
      url: "/api/validate/mermaid",
      payload: { code: "flowchart LR\n  A --> B" }
    });
    expect(validMermaid.statusCode).toBe(200);
    expect(validMermaid.json()).toMatchObject({
      valid: true,
      diagramType: "flowchart",
      layout: "elk"
    });

    const dagreMermaid = await app.inject({
      method: "POST",
      url: "/api/validate/mermaid",
      payload: { code: "flowchart LR\n  A --> B", layout: "dagre" }
    });
    expect(dagreMermaid.statusCode).toBe(200);
    expect(dagreMermaid.json()).toMatchObject({
      valid: true,
      diagramType: "flowchart",
      layout: "dagre"
    });

    const validECharts = await app.inject({
      method: "POST",
      url: "/api/validate/echarts",
      payload: {
        yaml: [
          "version: 1",
          "height: 80mm",
          "option:",
          "  xAxis:",
          "    type: category",
          "    data: [A, B]",
          "  yAxis:",
          "    type: value",
          "  series:",
          "    - type: bar",
          "      data: [10, 20]"
        ].join("\n")
      }
    });
    expect(validECharts.statusCode).toBe(200);
    expect(validECharts.json()).toMatchObject({
      valid: true,
      seriesTypes: ["bar"]
    });
  });

  it("代理 /api/render/mermaid 与 /api/render/echarts 响应头并正确透传引擎限流与错误", async () => {
    const engineClient = createMockEngineClient({
      renderMermaidAsset: vi.fn(async () => ({
        data: Buffer.from("MERMAID_PNG"),
        contentType: "image/png",
        contentDisposition: 'inline; filename="flow.png"',
        format: "png",
        width: 1200,
        height: 600,
        scale: 2,
        themeId: "default",
        layoutUsed: "elk",
        renderMs: 42,
        blockedRequests: 0,
        serverTiming: "mermaid-asset;dur=42.0"
      })),
      renderEChartsAsset: vi.fn(async () => {
        throw new EngineRequestError(503, "ASSET_QUEUE_FULL", "队列已满", true, "6");
      })
    });
    app = buildApp({ logger: false, engineClient });

    const okRes = await app.inject({
      method: "POST",
      url: "/api/render/mermaid",
      payload: { code: "flowchart LR\n A-->B", format: "png", preset: "hd" }
    });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.headers["content-type"]).toBe("image/png");
    expect(okRes.headers["x-image-width"]).toBe("1200");
    expect(okRes.headers["x-image-height"]).toBe("600");
    expect(okRes.headers["x-image-scale"]).toBe("2");
    expect(okRes.headers["x-asset-format"]).toBe("png");
    expect(okRes.headers["x-layout-used"]).toBe("elk");
    expect(okRes.headers["server-timing"]).toContain("mermaid-asset");
    expect(okRes.rawPayload.toString()).toBe("MERMAID_PNG");

    const busyRes = await app.inject({
      method: "POST",
      url: "/api/render/echarts",
      payload: { yaml: "version: 1" }
    });
    expect(busyRes.statusCode).toBe(503);
    expect(busyRes.headers["retry-after"]).toBe("6");
    expect(busyRes.json().error).toBe("ASSET_QUEUE_FULL");
  });

  it("/api/render 透传 includeCover 开关并校验非法类型，/api/pdf 支持 hideCover 注入受控 CSS", async () => {
    const renderDocument = vi.fn(async (req) => ({
      articleHtml: req.includeCover
        ? '<article id="write"><section data-semantic-region="cover"></section><h1>正文</h1></article>'
        : '<article id="write"><h1>正文</h1></article>',
      metadata: {
        title: "正文",
        author: "",
        subject: "",
        keywords: [],
        language: "zh-CN"
      },
      semanticDocument: {
        schemaVersion: 1,
        titlePolicy: { metadataTitle: "suppress", firstBodyHeading: "keep" },
        regions: []
      },
      features: []
    }));
    const generatePdf = vi.fn(async () => ({
      pdf: Buffer.from("%PDF-1.7"),
      pageCount: 1,
      echartsErrorsCount: 0,
      mermaidErrorsCount: 0
    }));

    app = buildApp({
      logger: false,
      engineClient: createMockEngineClient({
        renderDocument,
        generatePdf
      })
    });

    const invalidRes = await app.inject({
      method: "POST",
      url: "/api/render",
      payload: { markdown: "# 正文", includeCover: "yes" }
    });
    expect(invalidRes.statusCode).toBe(400);
    expect(invalidRes.json().error).toBe("INVALID_INCLUDE_COVER");

    const okRes = await app.inject({
      method: "POST",
      url: "/api/render",
      payload: { markdown: "# 正文", includeCover: true }
    });
    expect(okRes.statusCode).toBe(200);
    expect(renderDocument).toHaveBeenCalledWith(
      expect.objectContaining({ includeCover: true }),
      expect.any(AbortSignal)
    );

    const pdfRes = await app.inject({
      method: "POST",
      url: "/api/pdf",
      payload: {
        markdown: "# 正文",
        exportConfig: defaultExportConfig,
        includeCover: false,
        hideCover: true
      }
    });
    expect(pdfRes.statusCode).toBe(200);
    expect(generatePdf).toHaveBeenCalledWith(
      expect.objectContaining({
        includeCover: false,
        extraCss: expect.stringContaining('[data-semantic-region="cover"]')
      }),
      expect.any(AbortSignal)
    );

    const badHideCoverRes = await app.inject({
      method: "POST",
      url: "/api/pdf",
      payload: {
        markdown: "# 正文",
        exportConfig: defaultExportConfig,
        hideCover: "invalid"
      }
    });
    expect(badHideCoverRes.statusCode).toBe(400);
    expect(badHideCoverRes.json().error).toBe("INVALID_HIDE_COVER");

    // 校验 /api/render/mermaid 限流缺失 retry-after 与 504/400 错误映射及通用引擎异常转发
    const errClient = createMockEngineClient({
      validateECharts: vi.fn(async () => {
        throw new EngineRequestError(400, "ECHARTS_SYNTAX", "配置无效");
      }),
      renderEChartsAsset: vi.fn(async () => {
        throw new EngineRequestError(504, "ASSET_RENDER_TIMEOUT", "渲染超时");
      })
    });
    const errApp = buildApp({ logger: false, engineClient: errClient });
    const badVal = await errApp.inject({
      method: "POST",
      url: "/api/validate/echarts",
      payload: { yaml: "bad" }
    });
    expect(badVal.statusCode).toBe(400);
    expect(badVal.json().error).toBe("ECHARTS_SYNTAX");

    const timeoutRender = await errApp.inject({
      method: "POST",
      url: "/api/render/echarts",
      payload: { yaml: "bad" }
    });
    expect(timeoutRender.statusCode).toBe(504);
    expect(timeoutRender.json().error).toBe("ASSET_RENDER_TIMEOUT");
    await errApp.close();
  });

  it("支持 /api/docx 封面透传、/api/pdf hideCover 冲突消解、资产请求体校验与 SVG 沙箱头", async () => {
    const generatePdf = vi.fn(async () => ({
      pdf: Buffer.from("%PDF-1.7"),
      pageCount: 1,
      echartsErrorsCount: 0,
      mermaidErrorsCount: 0
    }));
    const generateDocx = vi.fn(async () => ({
      docx: Buffer.from("PK\x03\x04"),
      warningCount: 0,
      echartsErrorsCount: 0,
      mermaidErrorsCount: 0
    }));
    const renderMermaidAsset = vi.fn(async () => ({
      data: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
      contentType: "image/svg+xml; charset=utf-8",
      format: "svg",
      width: 400,
      height: 300,
      scale: 1,
      renderMs: 8,
      blockedRequests: 0
    }));

    app = buildApp({
      logger: false,
      engineClient: createMockEngineClient({
        generatePdf,
        generateDocx,
        renderMermaidAsset
      })
    });

    // 1. includeCover: true + hideCover: true 时应强制关闭封面并附带受控隐藏 CSS
    const pdfConflict = await app.inject({
      method: "POST",
      url: "/api/pdf",
      payload: {
        markdown: "# 报告",
        exportConfig: defaultExportConfig,
        includeCover: true,
        hideCover: true
      }
    });
    expect(pdfConflict.statusCode).toBe(200);
    expect(generatePdf).toHaveBeenCalledWith(
      expect.objectContaining({
        includeCover: false,
        extraCss: expect.stringContaining('[data-semantic-region="cover"]')
      }),
      expect.any(AbortSignal)
    );

    // 2. /api/docx 透传 hideCover / includeCover
    const docxHide = await app.inject({
      method: "POST",
      url: "/api/docx",
      payload: {
        markdown: "# 报告",
        exportConfig: defaultExportConfig,
        includeCover: true,
        hideCover: true
      }
    });
    expect(docxHide.statusCode).toBe(200);
    expect(generateDocx).toHaveBeenCalledWith(
      expect.objectContaining({
        includeCover: false,
        extraCss: expect.stringContaining('[data-semantic-region="cover"]')
      }),
      expect.any(AbortSignal)
    );

    // 3. /api/validate/mermaid 与 /api/render/mermaid 边界校验（非对象/超 1MB）与 SVG CSP 响应头
    const badAsset = await app.inject({
      method: "POST",
      url: "/api/validate/mermaid",
      payload: { code: 123 }
    });
    expect(badAsset.statusCode).toBe(400);

    const hugeAsset = await app.inject({
      method: "POST",
      url: "/api/render/echarts",
      payload: { yaml: "x".repeat(1_048_577) }
    });
    expect(hugeAsset.statusCode).toBe(413);

    const svgRender = await app.inject({
      method: "POST",
      url: "/api/render/mermaid",
      payload: { code: "flowchart LR\n A-->B", format: "svg" }
    });
    expect(svgRender.statusCode).toBe(200);
    expect(svgRender.headers["content-security-policy"]).toBe(
      "default-src 'none'; sandbox"
    );
    expect(svgRender.headers["x-content-type-options"]).toBe("nosniff");
  });
});
