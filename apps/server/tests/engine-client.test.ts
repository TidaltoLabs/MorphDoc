import { describe, expect, it, vi } from "vitest";
import { defaultExportConfig } from "@tidaltolabs/markdown-document/config";
import { DOCX_PANDOC_VERSION } from "@tidaltolabs/markdown-docx/config";
import {
  EngineRequestError,
  createMorphdocEngineClient
} from "../src/engine-client.js";

describe("MorphdocEngineClient", () => {
  it("通过 HTTP 转发能力探测并处理异常响应", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            docx: {
              format: "docx",
              status: "available",
              expectedVersion: DOCX_PANDOC_VERSION,
              detectedVersion: DOCX_PANDOC_VERSION
            }
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(new Response("error", { status: 502 }))
      .mockRejectedValueOnce(new Error("connect ECONNREFUSED"));

    const client = createMorphdocEngineClient({
      engineUrl: "http://127.0.0.1:3000/",
      engineApiKey: "secret-key",
      fetchImpl: fetchMock
    });

    await expect(client.getDocxCapability()).resolves.toMatchObject({
      format: "docx",
      status: "available",
      detectedVersion: DOCX_PANDOC_VERSION
    });
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://127.0.0.1:3000/api/v1/capabilities",
      expect.objectContaining({
        headers: { authorization: "Bearer secret-key" }
      })
    );

    await expect(client.getDocxCapability()).resolves.toMatchObject({
      format: "docx",
      status: "not-found"
    });
    await expect(client.getDocxCapability()).resolves.toMatchObject({
      format: "docx",
      status: "not-found",
      message: expect.stringContaining("ECONNREFUSED")
    });
  });

  it("转发 PDF 请求并解析分页与诊断响应头", async () => {
    const pdfBytes = Buffer.from("%PDF-1.7");
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(pdfBytes, {
        status: 200,
        headers: {
          "x-page-count": "5",
          "x-echarts-error-count": "2",
          "x-mermaid-error-count": "1",
          "server-timing": "pdf-print;dur=12.3"
        }
      })
    );

    const client = createMorphdocEngineClient({
      engineUrl: "http://127.0.0.1:3000",
      fetchImpl: fetchMock
    });

    const result = await client.generatePdf({
      markdown: "# 测试",
      language: "zh-CN",
      fileName: "目录/演示.md",
      exportConfig: defaultExportConfig,
      extraCss: "body { color: #111; }"
    });

    expect(result.pdf).toEqual(pdfBytes);
    expect(result.pageCount).toBe(5);
    expect(result.echartsErrorsCount).toBe(2);
    expect(result.mermaidErrorsCount).toBe(1);
    expect(result.serverTiming).toBe("pdf-print;dur=12.3");
  });

  it("精确映射 PDF 与 DOCX 队列满、超时与运行时不可用错误", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: "队列已满" }), {
          status: 429,
          headers: { "retry-after": "8" }
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: "渲染超时" }), { status: 504 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: "DOCX_RUNTIME_UNAVAILABLE",
            message: "缺少 Pandoc"
          }),
          { status: 503 }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: "DOCX 排队满" }), { status: 429 })
      );

    const client = createMorphdocEngineClient({
      engineUrl: "http://127.0.0.1:3000",
      fetchImpl: fetchMock
    });

    const request = {
      markdown: "# 测试",
      exportConfig: defaultExportConfig
    };

    await expect(client.generatePdf(request)).rejects.toMatchObject({
      statusCode: 503,
      code: "PDF_QUEUE_FULL",
      retryable: true,
      retryAfter: "8"
    });
    await expect(client.generatePdf(request)).rejects.toMatchObject({
      statusCode: 504,
      code: "PDF_RENDER_TIMEOUT"
    });
    await expect(client.generateDocx(request)).rejects.toMatchObject({
      statusCode: 503,
      code: "DOCX_RUNTIME_UNAVAILABLE",
      retryable: false
    });
    await expect(client.generateDocx(request)).rejects.toMatchObject({
      statusCode: 503,
      code: "DOCX_QUEUE_FULL",
      retryable: true,
      retryAfter: "5"
    });
  });

  it("支持请求取消与关闭后的拒绝保护", async () => {
    const controller = new AbortController();
    controller.abort(new Error("aborted"));
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new DOMException("Aborted", "AbortError"));

    const client = createMorphdocEngineClient({
      engineUrl: "http://127.0.0.1:3000",
      fetchImpl: fetchMock
    });

    await expect(
      client.generatePdf(
        { markdown: "# 测试", exportConfig: defaultExportConfig },
        controller.signal
      )
    ).rejects.toBeInstanceOf(EngineRequestError);

    await client.close();
    await expect(
      client.generatePdf({
        markdown: "# 测试",
        exportConfig: defaultExportConfig
      })
    ).rejects.toMatchObject({
      statusCode: 503,
      code: "PDF_ENGINE_UNAVAILABLE"
    });
  });

  it("映射 400 / 404 / 413 / 500 / 503 与网络异常到统一引擎错误", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "NOT_FOUND", message: "主题不存在" }), { status: 404 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: "过大" }), { status: 413 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "BAD_REQUEST", message: "参数错" }), { status: 400 })
      )
      .mockResolvedValueOnce(new Response("boom", { status: 500 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: "主题缺失" }), { status: 404 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: "超限" }), { status: 413 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: "格式错" }), { status: 400 })
      )
      .mockResolvedValueOnce(new Response("fail", { status: 500 }))
      .mockRejectedValueOnce(new Error("ECONNREFUSED"))
      .mockRejectedValueOnce(new Error("ECONNREFUSED"));

    const client = createMorphdocEngineClient({
      engineUrl: "http://127.0.0.1:3000",
      fetchImpl: fetchMock
    });
    const req = { markdown: "# 正文", exportConfig: defaultExportConfig };

    await expect(client.generatePdf(req)).rejects.toMatchObject({ statusCode: 404, code: "THEME_NOT_FOUND" });
    await expect(client.generatePdf(req)).rejects.toMatchObject({ statusCode: 413, code: "MARKDOWN_TOO_LARGE" });
    await expect(client.generatePdf(req)).rejects.toMatchObject({ statusCode: 400, code: "BAD_REQUEST" });
    await expect(client.generatePdf(req)).rejects.toMatchObject({ statusCode: 500, code: "PDF_GENERATION_FAILED" });

    await expect(client.generateDocx(req)).rejects.toMatchObject({ statusCode: 404, code: "THEME_NOT_FOUND" });
    await expect(client.generateDocx(req)).rejects.toMatchObject({ statusCode: 413, code: "MARKDOWN_TOO_LARGE" });
    await expect(client.generateDocx(req)).rejects.toMatchObject({ statusCode: 400, code: "INVALID_DOCX_REQUEST" });
    await expect(client.generateDocx(req)).rejects.toMatchObject({ statusCode: 500, code: "DOCX_GENERATION_FAILED" });

    await expect(client.generatePdf(req)).rejects.toMatchObject({ statusCode: 503, code: "PDF_ENGINE_UNAVAILABLE" });
    await expect(client.generateDocx(req)).rejects.toMatchObject({ statusCode: 503, code: "DOCX_RUNTIME_UNAVAILABLE" });
  });

  it("代理主题列表、主题 CSS（/api 资源前缀）、主题资产、字体包资产与文档渲染", async () => {
    const cssText = "/* morphdoc-font-packs: demo@1.0.0 */ #write {}";
    const assetBytes = Buffer.from([1, 2, 3, 4]);
    const fontBytes = Buffer.from([5, 6, 7, 8]);
    const renderedDoc = {
      rendererVersion: 1,
      articleHtml: '<article id="write"><h1>标题</h1></article>',
      bodyHtml: "<h1>标题</h1>",
      metadata: {
        title: "标题",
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
      features: [],
      warnings: []
    };
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ themes: [{ id: "typora-like" }] }), {
          status: 200
        })
      )
      .mockResolvedValueOnce(new Response(cssText, { status: 200 }))
      .mockResolvedValueOnce(new Response("not found", { status: 404 }))
      .mockResolvedValueOnce(
        new Response(assetBytes, {
          status: 200,
          headers: { "content-type": "font/woff2" }
        })
      )
      .mockResolvedValueOnce(
        new Response(fontBytes, {
          status: 200,
          headers: { "content-type": "font/woff2", etag: '"abc123"' }
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(renderedDoc), { status: 200 })
      );

    const client = createMorphdocEngineClient({
      engineUrl: "http://127.0.0.1:3000",
      engineApiKey: "token-1",
      fetchImpl: fetchMock
    });

    await expect(client.listThemes()).resolves.toEqual({
      themes: [{ id: "typora-like" }]
    });
    await expect(client.getThemeCss("typora-like")).resolves.toBe(cssText);
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "http://127.0.0.1:3000/api/v1/themes/typora-like/css?assetPrefix=%2Fapi",
      expect.any(Object)
    );
    await expect(client.getThemeCss("missing")).resolves.toBeUndefined();
    await expect(
      client.getThemeAsset("local-test", "partials/fonts/test.woff2")
    ).resolves.toEqual({
      content: assetBytes,
      contentType: "font/woff2"
    });
    await expect(
      client.getFontPackAsset("demo", "1.0.0", "serif-regular")
    ).resolves.toEqual({
      content: fontBytes,
      contentType: "font/woff2",
      etag: '"abc123"'
    });
    await expect(
      client.renderDocument({ markdown: "# 标题", language: "zh-CN" })
    ).resolves.toEqual(renderedDoc);
  });

  it("映射主题、字体包与文档渲染代理的 400 / 403 / 413 / 500 / 503 及取消错误", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new Error("ECONNREFUSED"))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: "主题失败" }), { status: 500 })
      )
      .mockRejectedValueOnce(new Error("ECONNREFUSED"))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: "CSS 失败" }), { status: 502 })
      )
      .mockRejectedValueOnce(new Error("ECONNREFUSED"))
      .mockResolvedValueOnce(new Response("nf", { status: 404 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "FORBIDDEN", message: "越界" }), {
          status: 403
        })
      )
      .mockResolvedValueOnce(new Response("err", { status: 500 }))
      .mockRejectedValueOnce(new Error("ECONNREFUSED"))
      .mockResolvedValueOnce(new Response("err", { status: 500 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: "过大" }), { status: 413 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ error: "BAD_REQUEST", message: "格式无效" }),
          { status: 400 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ error: "CUSTOM_BAD", message: "自定义错误" }),
          { status: 400 }
        )
      )
      .mockResolvedValueOnce(new Response("down", { status: 503 }))
      .mockResolvedValueOnce(new Response("boom", { status: 500 }))
      .mockRejectedValueOnce(new DOMException("Aborted", "AbortError"))
      .mockRejectedValueOnce(new Error("ECONNREFUSED"));

    const client = createMorphdocEngineClient({
      engineUrl: "http://127.0.0.1:3000",
      fetchImpl: fetchMock
    });

    await expect(client.listThemes()).rejects.toMatchObject({
      statusCode: 503,
      code: "RENDER_ENGINE_UNAVAILABLE"
    });
    await expect(client.listThemes()).rejects.toMatchObject({
      statusCode: 500,
      code: "THEMES_UNAVAILABLE"
    });

    await expect(client.getThemeCss("t1")).rejects.toMatchObject({
      statusCode: 503,
      code: "RENDER_ENGINE_UNAVAILABLE"
    });
    await expect(client.getThemeCss("t1")).rejects.toMatchObject({
      statusCode: 502,
      code: "THEME_CSS_UNAVAILABLE"
    });

    await expect(client.getThemeAsset("t1", "/")).resolves.toBeUndefined();
    await expect(client.getThemeAsset("t1", "a.woff2")).rejects.toMatchObject({
      statusCode: 503,
      code: "RENDER_ENGINE_UNAVAILABLE"
    });
    await expect(client.getThemeAsset("t1", "a.woff2")).resolves.toBeUndefined();
    await expect(client.getThemeAsset("t1", "../x")).rejects.toMatchObject({
      statusCode: 403,
      code: "FORBIDDEN"
    });
    await expect(client.getThemeAsset("t1", "a.woff2")).rejects.toMatchObject({
      statusCode: 500,
      code: "THEME_ASSET_UNAVAILABLE"
    });

    await expect(
      client.getFontPackAsset("p", "1.0.0", "f")
    ).rejects.toMatchObject({
      statusCode: 503,
      code: "RENDER_ENGINE_UNAVAILABLE"
    });
    await expect(
      client.getFontPackAsset("p", "1.0.0", "f")
    ).rejects.toMatchObject({
      statusCode: 500,
      code: "FONT_PACK_ASSET_UNAVAILABLE"
    });

    await expect(
      client.renderDocument({ markdown: "# a" })
    ).rejects.toMatchObject({
      statusCode: 413,
      code: "MARKDOWN_TOO_LARGE"
    });
    await expect(
      client.renderDocument({ markdown: "# a" })
    ).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_DOCUMENT_RENDER_REQUEST"
    });
    await expect(
      client.renderDocument({ markdown: "# a" })
    ).rejects.toMatchObject({
      statusCode: 400,
      code: "CUSTOM_BAD"
    });
    await expect(
      client.renderDocument({ markdown: "# a" })
    ).rejects.toMatchObject({
      statusCode: 503,
      code: "RENDER_ENGINE_UNAVAILABLE"
    });
    await expect(
      client.renderDocument({ markdown: "# a" })
    ).rejects.toMatchObject({
      statusCode: 500,
      code: "DOCUMENT_RENDER_FAILED"
    });

    const controller = new AbortController();
    controller.abort(new Error("aborted"));
    await expect(
      client.renderDocument({ markdown: "# a" }, controller.signal)
    ).rejects.toMatchObject({
      statusCode: 499,
      code: "DOCUMENT_RENDER_ABORTED"
    });
    await expect(
      client.renderDocument({ markdown: "# a" })
    ).rejects.toMatchObject({
      statusCode: 503,
      code: "RENDER_ENGINE_UNAVAILABLE"
    });
  });

  it("未配置 ENGINE_SERVER_URL 时懒启动内嵌 morphdoc-server 并正常释放", async () => {
    const client = createMorphdocEngineClient();
    await client.warmup?.();
    const capability = await client.getDocxCapability();
    expect(capability.format).toBe("docx");
    expect(capability.expectedVersion).toBe(DOCX_PANDOC_VERSION);
    await client.close();
  });

  it("转发 0.6.0 静态校验与高清围栏转图请求并解析图像元信息响应头", async () => {
    const svgBuffer = Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>");
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            valid: true,
            diagramType: "flowchart",
            theme: "default",
            layout: "dagre"
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(svgBuffer, {
          status: 200,
          headers: {
            "content-type": "image/svg+xml; charset=utf-8",
            "content-disposition": 'inline; filename="chart.svg"',
            "x-asset-format": "svg",
            "x-image-width": "1920",
            "x-image-height": "1080",
            "x-image-scale": "2",
            "x-theme-id": "editorial",
            "x-render-ms": "18",
            "x-blocked-requests": "0",
            "server-timing": "asset;dur=18.0"
          }
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: "超出限流" }), {
          status: 429,
          headers: { "retry-after": "9" }
        })
      );

    const client = createMorphdocEngineClient({
      engineUrl: "http://127.0.0.1:3000",
      engineApiKey: "asset-key",
      fetchImpl: fetchMock
    });

    const validation = await client.validateMermaid({ code: "flowchart LR\n A-->B" });
    expect(validation).toMatchObject({ valid: true, diagramType: "flowchart" });
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://127.0.0.1:3000/api/v1/validate/mermaid",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ authorization: "Bearer asset-key" })
      })
    );

    const rendered = await client.renderEChartsAsset({ yaml: "version: 1" });
    expect(rendered.data).toEqual(svgBuffer);
    expect(rendered.format).toBe("svg");
    expect(rendered.width).toBe(1920);
    expect(rendered.height).toBe(1080);
    expect(rendered.scale).toBe(2);
    expect(rendered.themeId).toBe("editorial");

    await expect(client.renderMermaidAsset({ code: "bad" })).rejects.toMatchObject({
      statusCode: 503,
      code: "ASSET_QUEUE_FULL",
      retryable: true,
      retryAfter: "9"
    });

    // 补全不同异常状态码映射（504 超时 / 413 过载 / 400 参数非法 / 503 不可用 / 网络错误）
    const errorFetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: "超时" }), { status: 504 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: "太大" }), { status: 413 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: "SYNTAX", message: "语法错误" }), { status: 400 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: "不可用" }), { status: 503 }))
      .mockRejectedValueOnce(new Error("ECONNREFUSED"));

    const errorClient = createMorphdocEngineClient({
      engineUrl: "http://127.0.0.1:3000",
      fetchImpl: errorFetchMock
    });

    await expect(errorClient.validateECharts({ yaml: "x" })).rejects.toMatchObject({
      statusCode: 504,
      code: "ASSET_RENDER_TIMEOUT"
    });
    await expect(errorClient.renderEChartsAsset({ yaml: "x" })).rejects.toMatchObject({
      statusCode: 413,
      code: "ASSET_PAYLOAD_TOO_LARGE"
    });
    await expect(errorClient.validateMermaid({ code: "x" })).rejects.toMatchObject({
      statusCode: 400,
      code: "SYNTAX"
    });
    await expect(errorClient.renderMermaidAsset({ code: "x" })).rejects.toMatchObject({
      statusCode: 503,
      code: "RENDER_ENGINE_UNAVAILABLE"
    });
    await expect(errorClient.renderMermaidAsset({ code: "x" })).rejects.toMatchObject({
      statusCode: 503,
      code: "RENDER_ENGINE_UNAVAILABLE"
    });

    // 覆盖 abort 中断、429 缺失 retry-after 默认 "5"、及未覆盖响应头组合
    const abortFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: "排队" }), { status: 429 })
      )
      .mockResolvedValueOnce(
        new Response("fallback", { status: 502 })
      )
      .mockResolvedValueOnce(
        new Response(Buffer.from("PNG"), {
          status: 200,
          headers: { "content-type": "image/png" }
        })
      );
    const branchClient = createMorphdocEngineClient({
      engineUrl: "http://127.0.0.1:3000",
      fetchImpl: abortFetch
    });
    await expect(branchClient.validateECharts({ yaml: "x" })).rejects.toMatchObject({
      statusCode: 503,
      code: "ASSET_QUEUE_FULL",
      retryAfter: "5"
    });
    await expect(branchClient.renderEChartsAsset({ yaml: "x" })).rejects.toMatchObject({
      statusCode: 502,
      code: "ASSET_RENDER_FAILED"
    });
    const fallbackAsset = await branchClient.renderMermaidAsset({ code: "flowchart LR\n A-->B" });
    expect(fallbackAsset.format).toBe("png");
    expect(fallbackAsset.width).toBe(0);
    expect(fallbackAsset.scale).toBe(1);

    const abortController = new AbortController();
    abortController.abort(new Error("aborted"));
    abortFetch.mockRejectedValueOnce(new Error("aborted"));
    await expect(
      branchClient.validateMermaid({ code: "x" }, abortController.signal)
    ).rejects.toMatchObject({
      statusCode: 499,
      code: "ASSET_REQUEST_ABORTED"
    });
  });

  it("将上游 401/403 鉴权失败收敛映射为 502 ENGINE_AUTH_FAILED 并透传 details", async () => {
    const authFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ message: "Unauthorized", details: ["reason: bad-key"] }),
          { status: 401 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: "SYNTAX_ERR",
            message: "语法错",
            details: ["line 3: 语法错误"]
          }),
          { status: 400 }
        )
      );

    const client = createMorphdocEngineClient({
      engineUrl: "http://127.0.0.1:3000",
      fetchImpl: authFetch
    });

    await expect(
      client.generatePdf({
        markdown: "# 测试",
        exportConfig: defaultExportConfig
      })
    ).rejects.toMatchObject({
      statusCode: 502,
      code: "ENGINE_AUTH_FAILED",
      details: ["reason: bad-key"]
    });

    await expect(client.validateMermaid({ code: "bad" })).rejects.toMatchObject({
      statusCode: 400,
      code: "SYNTAX_ERR",
      details: ["line 3: 语法错误"]
    });
  });

  it("覆盖 warmup 非 2xx、能力缺省、字体包 404 及 DOCX 超时与取消映射", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("down", { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 200 }))
      .mockResolvedValueOnce(new Response("not found", { status: 404 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 504 }))
      .mockRejectedValueOnce(new DOMException("Aborted", "AbortError"));

    const client = createMorphdocEngineClient({
      engineUrl: "http://127.0.0.1:3000",
      fetchImpl: fetchMock
    });

    await expect(client.warmup?.()).rejects.toThrow("HTTP 503");
    await expect(client.getDocxCapability()).resolves.toMatchObject({
      format: "docx",
      status: "not-found",
      expectedVersion: DOCX_PANDOC_VERSION
    });
    await expect(
      client.getFontPackAsset("demo", "1.0.0", "missing")
    ).resolves.toBeUndefined();
    await expect(
      client.generateDocx({
        markdown: "# 测试",
        exportConfig: defaultExportConfig
      })
    ).rejects.toMatchObject({
      statusCode: 504,
      code: "DOCX_RENDER_TIMEOUT"
    });

    const controller = new AbortController();
    controller.abort(new Error("aborted"));
    await expect(
      client.generateDocx(
        {
          markdown: "# 测试",
          exportConfig: defaultExportConfig
        },
        controller.signal
      )
    ).rejects.toMatchObject({
      statusCode: 499,
      code: "DOCX_RENDER_ABORTED"
    });
  });

  it("远端与嵌入式模式均通过 morphdoc-server@0.9.0 透传 rawHtml、detailsMode 与 htmlMode", async () => {
    const sentBodies: Array<{ url: string; body: Record<string, unknown> }> = [];
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (input, init) => {
      const url = String(input);
      sentBodies.push({
        url,
        body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {}
      });
      if (url.endsWith("/api/v1/render/docx")) {
        return new Response(Buffer.from("PK\x03\x04"), {
          status: 200,
          headers: { "content-type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }
        });
      }
      return new Response(JSON.stringify({ articleHtml: '<article data-md-html-root="true"></article>', bodyHtml: "" }), {
        status: 200,
        headers: { "content-type": "application/json" }
      });
    });

    const remote = createMorphdocEngineClient({
      engineUrl: "http://127.0.0.1:3000",
      fetchImpl: fetchMock
    });
    await remote.renderDocument({
      markdown: "<details><summary>A</summary><p>B</p></details>",
      rawHtml: "off",
      detailsMode: "expand-all"
    });
    await remote.generateDocx({
      markdown: "# Docx",
      exportConfig: defaultExportConfig,
      rawHtml: "safe",
      detailsMode: "expand-all",
      htmlMode: "snapshot"
    });
    expect(sentBodies[0]?.body).toMatchObject({
      rawHtml: "off",
      detailsMode: "expand-all"
    });
    expect(sentBodies[1]?.body).toMatchObject({
      rawHtml: "safe",
      detailsMode: "expand-all",
      htmlMode: "snapshot"
    });

    // 嵌入式回环模式也走真实 morphdoc-server@0.9.0
    const embedded = createMorphdocEngineClient({});
    try {
      const doc = await embedded.renderDocument({
        markdown: '<div class="x"><strong>原文</strong></div>',
        rawHtml: "off"
      });
      expect(doc.bodyHtml).toContain("&lt;div");
    } finally {
      await embedded.close();
    }
  });
});
