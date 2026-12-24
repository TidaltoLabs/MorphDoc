import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { unzipSync } from "fflate";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { defaultExportConfig } from "@tidaltolabs/markdown-document/config";
import { DOCX_MIME_TYPE, DOCX_PANDOC_VERSION } from "@tidaltolabs/markdown-docx/config";
import { buildApp } from "../src/app.js";
import type { EngineRenderRequest, MorphdocEngineClient } from "../src/engine-client.js";

const pngBase64 = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a
]).toString("base64");

let app: FastifyInstance | undefined;

afterEach(async () => {
  await app?.close();
  app = undefined;
});

describe("纯 npm morphdoc-server@0.9.0 安全 HTML、多页 PDF 与 DOCX htmlMode 集成", () => {
  it("POST /api/render 完整支持混合 HTML、GitHub README Hero、rawHtml=off、detailsMode、参数校验与 XSS 拦截", async () => {
    app = buildApp({ logger: false });
    const markdown = [
      '<div align="center">',
      '<img src="assets/hero-light.png#gh-light-mode-only" alt="亮色徽标" width="120">',
      '<img src="assets/hero-dark.png#gh-dark-mode-only" alt="暗色徽标" width="120">',
      "",
      "# **墨呈** 实测",
      "</div>",
      "",
      "```html",
      '<script>alert("code")</script>',
      "```",
      "",
      "```html preview",
      "<style>",
      ".accent-box { color: #1f5463; padding: 12px; border: 1px solid #cbd5e1; }",
      "</style>",
      '<div class="accent-box"><strong>显式渲染卡片</strong></div>',
      "```",
      "",
      "<details><summary>技术附录</summary><p>原生预览默认折叠</p></details>",
      "",
      '<img src="http://127.0.0.1/ssrf.png" onerror="alert(1)">',
      '<a href="javascript:alert(2)">危险链接</a>'
    ].join("\n");

    const response = await app.inject({
      method: "POST",
      url: "/api/render",
      payload: {
        markdown,
        resources: [{ path: "assets/hero-light.png", data: pngBase64 }]
      }
    });

    expect(response.statusCode).toBe(200);
    const result = response.json();
    expect(result.articleHtml).toContain('data-md-html-root="true"');
    expect(result.bodyHtml).toContain("data:image/png;base64,");
    expect(result.bodyHtml).not.toContain("hero-dark.png");
    expect(result.bodyHtml).toContain('lang="html"');
    expect(result.bodyHtml).toContain('<span class="hljs-name">script</span>');
    expect(result.bodyHtml).not.toContain("<script");
    expect(result.bodyHtml).toContain('class="md-html-block" data-md-html-scope="hb-1"');
    expect(result.bodyHtml).toContain("<details>");
    expect(result.bodyHtml).not.toContain('<details open="">');
    expect(result.bodyHtml).not.toContain("onerror");
    expect(result.bodyHtml).not.toContain("javascript:");

    // detailsMode=expand-all
    const expandedResp = await app.inject({
      method: "POST",
      url: "/api/render",
      payload: {
        markdown: "<details><summary>附录</summary><p>展开</p></details>",
        detailsMode: "expand-all"
      }
    });
    expect(expandedResp.statusCode).toBe(200);
    expect(expandedResp.json().bodyHtml).toMatch(/<details[^>]*\sopen(?:="")?>/u);

    // rawHtml=off
    const offResp = await app.inject({
      method: "POST",
      url: "/api/render",
      payload: {
        markdown: '<div class="raw"><strong>文本</strong></div>',
        rawHtml: "off"
      }
    });
    expect(offResp.statusCode).toBe(200);
    expect(offResp.json().bodyHtml).toContain("&lt;div");

    // 非法 rawHtml / detailsMode
    expect(
      (await app.inject({
        method: "POST",
        url: "/api/render",
        payload: { markdown: "# A", rawHtml: "unsafe" }
      })).statusCode
    ).toBe(400);
    expect(
      (await app.inject({
        method: "POST",
        url: "/api/render",
        payload: { markdown: "# A", detailsMode: "collapse" }
      })).statusCode
    ).toBe(400);
  });

  it("POST /api/render 拒绝非数组图片资源并保留既有错误码", async () => {
    app = buildApp({ logger: false });
    const badRes = await app.inject({
      method: "POST",
      url: "/api/render",
      payload: {
        markdown: '<img src="a.png">',
        resources: "not-an-array"
      }
    });
    expect(badRes.statusCode).toBe(400);
    expect(badRes.json().error).toBe("INVALID_IMAGE_RESOURCES");

    const badFm = await app.inject({
      method: "POST",
      url: "/api/render",
      payload: {
        markdown: "---\ntitle: [broken\n---\n"
      }
    });
    expect(badFm.statusCode).toBe(400);
    expect(badFm.json().error).toBe("INVALID_FRONT_MATTER");
  });

  it("POST /api/docx 校验并透传 htmlMode（auto / snapshot / raw-text），非法值返回 400 INVALID_DOCX_REQUEST", async () => {
    const receivedDocx: EngineRenderRequest[] = [];
    const mockEngine: MorphdocEngineClient = {
      getDocxCapability: vi.fn().mockResolvedValue({
        format: "docx",
        status: "available",
        expectedVersion: DOCX_PANDOC_VERSION,
        detectedVersion: DOCX_PANDOC_VERSION
      }),
      listThemes: vi.fn().mockResolvedValue({ themes: [] }),
      getThemeCss: vi.fn().mockResolvedValue("#write { color: #111; }"),
      getThemeAsset: vi.fn().mockResolvedValue(undefined),
      getFontPackAsset: vi.fn().mockResolvedValue(undefined),
      renderDocument: vi.fn(),
      generatePdf: vi.fn(),
      generateDocx: vi.fn().mockImplementation(async (req: EngineRenderRequest) => {
        receivedDocx.push(req);
        return {
          docx: Buffer.from("PK\x03\x04mock"),
          warningCount: 0,
          echartsErrorsCount: 0,
          mermaidErrorsCount: 0
        };
      }),
      validateMermaid: vi.fn(),
      validateECharts: vi.fn(),
      renderMermaidAsset: vi.fn(),
      renderEChartsAsset: vi.fn(),
      close: vi.fn().mockResolvedValue(undefined)
    };
    app = buildApp({ logger: false, engineClient: mockEngine });

    for (const mode of ["auto", "snapshot", "raw-text"] as const) {
      const resp = await app.inject({
        method: "POST",
        url: "/api/docx",
        payload: {
          markdown: "# DOCX htmlMode",
          fileName: "test.md",
          language: "zh-CN",
          exportConfig: defaultExportConfig,
          htmlMode: mode
        }
      });
      expect(resp.statusCode).toBe(200);
      expect(resp.headers["content-type"]).toBe(DOCX_MIME_TYPE);
    }
    expect(receivedDocx.map((r) => r.htmlMode)).toEqual(["auto", "snapshot", "raw-text"]);

    const invalidResp = await app.inject({
      method: "POST",
      url: "/api/docx",
      payload: {
        markdown: "# DOCX invalid",
        fileName: "test.md",
        language: "zh-CN",
        exportConfig: defaultExportConfig,
        htmlMode: "bad-mode"
      }
    });
    expect(invalidResp.statusCode).toBe(400);
    expect(invalidResp.json()).toMatchObject({
      error: "INVALID_DOCX_REQUEST",
      message: "htmlMode 必须是 auto、snapshot 或 raw-text"
    });
  });

  it("POST /api/pdf 真实导出多页 PDF（含第 2 页 HTML 表格、Scoped 卡片、details 自动展开、KaTeX、Mermaid 与仓库 README）", async () => {
    app = buildApp({ logger: false });
    const repoRoot = resolve(import.meta.dirname, "../../..");
    const readme = readFileSync(resolve(repoRoot, "README.md"), "utf8");

    const fillerParagraphs = Array.from(
      { length: 14 },
      (_, i) =>
        `## 第 ${i + 1} 节 分页压力段落\n\n本段用于强制将 HTML 合并单元格表格与 Scoped 卡片推送至第 2 页及后续页面。`
    ).join("\n\n");

    const multiPageMarkdown = [
      "# 多页安全 HTML PDF 实测",
      "",
      "行内公式 $E=mc^2$ 与块级公式：",
      "",
      "$$\\sqrt{a^2 + b^2} = c$$",
      "",
      "```mermaid",
      "flowchart LR",
      '  A["开始"] --> B["分页校验"]',
      "```",
      "",
      fillerParagraphs,
      "",
      "```html preview",
      "<style>",
      ".page2-card { background: linear-gradient(135deg, #1f5463, #2c7a7b); color: #ffffff; padding: 14px; border-radius: 8px; }",
      "</style>",
      '<div class="page2-card"><strong>第二页 Scoped 卡片</strong></div>',
      "```",
      "",
      '<table><thead><tr><th>模块</th><th colspan="2">能力矩阵</th></tr></thead><tbody>',
      '<tr><td rowspan="2">HTML</td><td>围栏隔离</td><td align="right">通过</td></tr>',
      '<tr><td>AST 清洗</td><td align="right">通过</td></tr>',
      "</tbody></table>",
      "",
      "<details><summary>展开校验项</summary><p>PDF 模式下必须自动展开并可搜索该中文段落。</p></details>"
    ].join("\n");

    const pdfResponse = await app.inject({
      method: "POST",
      url: "/api/pdf",
      payload: {
        markdown: multiPageMarkdown,
        fileName: "html-multipage.md",
        exportConfig: {
          ...defaultExportConfig,
          themeId: "typora-github"
        }
      }
    });
    expect(pdfResponse.statusCode).toBe(200);
    expect(pdfResponse.headers["content-type"]).toContain("application/pdf");
    expect(pdfResponse.rawPayload.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(Number(pdfResponse.headers["x-pdf-page-count"])).toBeGreaterThanOrEqual(2);
    expect(pdfResponse.headers["x-mermaid-error-count"]).toBe("0");
    expect(pdfResponse.headers["x-echarts-error-count"]).toBe("0");

    const readmePdfResponse = await app.inject({
      method: "POST",
      url: "/api/pdf",
      payload: {
        markdown: readme,
        fileName: "README.md",
        exportConfig: {
          ...defaultExportConfig,
          themeId: "typora-github"
        }
      }
    });
    expect(readmePdfResponse.statusCode).toBe(200);
    expect(readmePdfResponse.rawPayload.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  }, 60_000);

  const localPandoc = resolve(
    import.meta.dirname,
    "../../desktop/.runtime/pandoc/3.9.0.2/darwin-arm64/pandoc"
  );
  const hasLocalPandoc = existsSync(localPandoc) && (() => {
    try {
      return execFileSync(localPandoc, ["--version"], { encoding: "utf8" }).includes("3.9.0.2");
    } catch {
      return false;
    }
  })();

  it.skipIf(!hasLocalPandoc)("本机 Pandoc 3.9.0.2 存在时验证 POST /api/docx 真实导出三模式产物", async () => {
    const prevPath = process.env.PATH;
    process.env.PATH = `${resolve(localPandoc, "..")}:${prevPath ?? ""}`;
    try {
      app = buildApp({ logger: false });
      const md = [
        "# Web BFF DOCX 真实导出",
        "",
        "```html preview",
        "<style>.bff-card { background: linear-gradient(135deg,#1f5463,#2c7a7b); color: #fff; padding: 10px; }</style>",
        '<div class="bff-card"><strong>快照块</strong></div>',
        "```",
        "",
        "<table><thead><tr><th>列</th><th>值</th></tr></thead><tbody><tr><td>原生表</td><td>OK</td></tr></tbody></table>"
      ].join("\n");
      for (const mode of ["auto", "snapshot", "raw-text"] as const) {
        const resp = await app.inject({
          method: "POST",
          url: "/api/docx",
          payload: {
            markdown: md,
            fileName: `bff-${mode}.md`,
            language: "zh-CN",
            exportConfig: { ...defaultExportConfig, themeId: "formal-report" },
            htmlMode: mode
          }
        });
        expect(resp.statusCode).toBe(200);
        const zip = unzipSync(new Uint8Array(resp.rawPayload));
        const xml = new TextDecoder().decode(zip["word/document.xml"]!);
        expect(xml).not.toContain("data-md-docx-html-snapshot");
      }
    } finally {
      process.env.PATH = prevPath;
    }
  }, 60_000);
});
