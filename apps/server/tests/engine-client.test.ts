import { describe, expect, it, vi } from "vitest";
import { DOCX_PANDOC_VERSION, defaultExportConfig } from "@tidaltolabs/morphdoc-core";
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

  it("未配置 ENGINE_SERVER_URL 时懒启动内嵌 morphdoc-server 并正常释放", async () => {
    const client = createMorphdocEngineClient();
    await client.warmup?.();
    const capability = await client.getDocxCapability();
    expect(capability.format).toBe("docx");
    expect(capability.expectedVersion).toBe(DOCX_PANDOC_VERSION);
    await client.close();
  });
});
