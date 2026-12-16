import { afterEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { defaultExportConfig } from "@tidaltolabs/markdown-document/config";
import {
  DOCX_MIME_TYPE,
  type DocxCapability
} from "@tidaltolabs/markdown-docx/config";
import { buildApp } from "../src/app.js";
import {
  EngineRequestError,
  type EngineDocxResult,
  type MorphdocEngineClient
} from "../src/engine-client.js";

let app: FastifyInstance | undefined;

afterEach(async () => {
  await app?.close();
  app = undefined;
});

const availableCapability: DocxCapability = {
  format: "docx",
  status: "available",
  expectedVersion: "3.9.0.2",
  detectedVersion: "3.9.0.2"
};

function generatedDocx(): EngineDocxResult {
  return {
    docx: Buffer.from([80, 75, 3, 4]),
    warningCount: 1,
    echartsErrorsCount: 1,
    mermaidErrorsCount: 0,
    serverTiming: "runtime-probe;dur=2.0, pandoc;dur=7.0, total;dur=36.0"
  };
}

function createEngineClient(
  overrides: Partial<MorphdocEngineClient> = {}
): MorphdocEngineClient {
  return {
    getDocxCapability: vi.fn(async () => availableCapability),
    listThemes: vi.fn(async () => ({ themes: [] })),
    getThemeCss: vi.fn(async () => "#write { color: #333; }"),
    getThemeAsset: vi.fn(async () => undefined),
    getFontPackAsset: vi.fn(async () => undefined),
    renderDocument: vi.fn(async (req) => ({
      rendererVersion: 1,
      articleHtml: `<article id="write">${req.markdown}</article>`,
      bodyHtml: `<p>${req.markdown}</p>`,
      metadata: {
        title: "测试报告",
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
      pdf: Buffer.from("%PDF-1.7"),
      pageCount: 1,
      echartsErrorsCount: 0,
      mermaidErrorsCount: 0
    })),
    generateDocx: vi.fn(async () => generatedDocx()),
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
      data: Buffer.from("<svg/>"),
      contentType: "image/svg+xml",
      format: "svg",
      width: 400,
      height: 200,
      scale: 2,
      renderMs: 12,
      blockedRequests: 0
    })),
    renderEChartsAsset: vi.fn(async () => ({
      data: Buffer.from("<svg/>"),
      contentType: "image/svg+xml",
      format: "svg",
      width: 400,
      height: 200,
      scale: 2,
      renderMs: 12,
      blockedRequests: 0
    })),
    close: vi.fn(async () => undefined),
    ...overrides
  };
}

function createTestApp(engineClient = createEngineClient()) {
  app = buildApp({
    logger: false,
    engineClient
  });
  return { app, engineClient };
}

describe("DOCX HTTP API", () => {
  it("在统一 capability 中报告 DOCX 运行时状态", async () => {
    const { app: instance, engineClient } = createTestApp();

    const response = await instance.inject({
      method: "GET",
      url: "/api/capabilities"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().docx).toEqual(availableCapability);
    expect(response.json().implemented).toContain("docx-export");
    expect(engineClient.getDocxCapability).toHaveBeenCalledTimes(1);
  });

  it("通过独立端点返回不可用 capability", async () => {
    const capability: DocxCapability = {
      format: "docx",
      status: "not-found",
      expectedVersion: "3.9.0.2",
      message: "未找到 Pandoc 运行时"
    };
    const { app: instance } = createTestApp(
      createEngineClient({
        getDocxCapability: vi.fn(async () => capability)
      })
    );

    const response = await instance.inject({
      method: "GET",
      url: "/api/docx/capability"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(capability);
  });

  it("生成 DOCX 并返回安全文件名、诊断和耗时", async () => {
    const { app: instance, engineClient } = createTestApp();
    const payload = {
      markdown: "# 测试报告",
      fileName: "目录/测试报告.md",
      language: "zh-CN",
      resources: [],
      exportConfig: defaultExportConfig
    };

    const response = await instance.inject({
      method: "POST",
      url: "/api/docx",
      payload
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain(DOCX_MIME_TYPE);
    expect(response.headers["content-disposition"]).toContain(
      "filename*=UTF-8''%E6%B5%8B%E8%AF%95%E6%8A%A5%E5%91%8A.docx"
    );
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["x-docx-warning-count"]).toBe("1");
    expect(response.headers["x-echarts-error-count"]).toBe("1");
    expect(response.headers["x-mermaid-error-count"]).toBe("0");
    expect(response.headers["server-timing"]).toContain("runtime-probe;dur=2.0");
    expect(response.headers["server-timing"]).toContain("pandoc;dur=7.0");
    expect(response.rawPayload).toEqual(Buffer.from([80, 75, 3, 4]));
    expect(engineClient.generateDocx).toHaveBeenCalledWith(
      expect.objectContaining({
        markdown: "# 测试报告",
        fileName: "目录/测试报告.md",
        language: "zh-CN",
        exportConfig: defaultExportConfig
      }),
      expect.any(AbortSignal)
    );
  });

  it("校验无效 DOCX 请求并返回结构化错误", async () => {
    const { app: instance, engineClient } = createTestApp();

    const response = await instance.inject({
      method: "POST",
      url: "/api/docx",
      payload: {}
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: "INVALID_MARKDOWN",
      message: "markdown 必须是字符串",
      retryable: false
    });
    expect(engineClient.generateDocx).not.toHaveBeenCalled();
  });

  it("映射可重试的队列错误", async () => {
    const engineClient = createEngineClient({
      generateDocx: vi.fn(async () => {
        throw new EngineRequestError(
          503,
          "DOCX_QUEUE_FULL",
          "DOCX 生成队列已满",
          true,
          "5"
        );
      })
    });
    const { app: instance } = createTestApp(engineClient);

    const response = await instance.inject({
      method: "POST",
      url: "/api/docx",
      payload: {
        markdown: "# 测试报告",
        exportConfig: defaultExportConfig
      }
    });

    expect(response.statusCode).toBe(503);
    expect(response.headers["retry-after"]).toBe("5");
    expect(response.json()).toEqual({
      error: "DOCX_QUEUE_FULL",
      message: "DOCX 生成队列已满",
      retryable: true
    });
  });

  it("关闭应用时释放渲染引擎客户端", async () => {
    const engineClient = createEngineClient();
    const { app: instance } = createTestApp(engineClient);

    await instance.close();

    expect(engineClient.close).toHaveBeenCalledTimes(1);
    app = undefined;
  });
});
