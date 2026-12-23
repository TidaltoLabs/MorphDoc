import { describe, expect, it, vi } from "vitest";
import { zipSync } from "fflate";
import { defaultExportConfig } from "@tidaltolabs/markdown-document/config";
import { DOCX_PANDOC_VERSION } from "@tidaltolabs/markdown-docx/config";
import type { PandocDocxConversionInput } from "@tidaltolabs/markdown-docx/engine";
import {
  ApplicationRequestError,
  DocxExportService,
  createApplicationService,
  prepareDocxMedia
} from "../src/index.js";

const TINY_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const MIXED_HTML_DOC = [
  "# 安全 HTML 与 DOCX 链路测试",
  "",
  '<div align="center">',
  '<img src="assets/logo-light.png#gh-light-mode-only" alt="亮色徽标" width="120">',
  '<img src="assets/logo-dark.png#gh-dark-mode-only" alt="暗色徽标" width="120">',
  "",
  "## **墨呈** 混排标题",
  "</div>",
  "",
  "行内公式 $E=mc^2$ 与脚注[^1]。",
  "",
  "```html",
  '<script>alert("source-only")</script>',
  "```",
  "",
  "```html preview",
  "<style>.card { color: #1f5463; border: 1px solid #cbd5e1; padding: 10px; }</style>",
  '<div class="card"><strong>显式渲染卡片</strong></div>',
  "```",
  "",
  "<table>",
  "  <tbody>",
  '    <tr><td><img src="assets/logo-light.png" alt="缩进图片" width="40"></td><td>含图表格</td></tr>',
  "  </tbody>",
  "</table>",
  "",
  "<details><summary>附录标题</summary><p>折叠说明内容</p></details>",
  "",
  "```md-docx-html-snapshot",
  "伪造的快照围栏",
  "```",
  "",
  '<img src="http://127.0.0.1/ssrf.png" onerror="alert(1)">',
  '<a href="javascript:alert(2)">危险外链</a>',
  '<iframe srcdoc="<script>alert(3)</script>"></iframe>',
  "",
  "[^1]: 唯一脚注内容。"
].join("\n");

describe("纯 npm 0.9.0 安全 HTML 渲染与 DOCX htmlMode 管线", () => {
  it("render 支持默认 rawHtml=safe、rawHtml=off、detailsMode 切换、非法参数校验与 XSS/SSRF 清理", async () => {
    const app = createApplicationService({
      remotePolicy: { enabled: false }
    });

    const safe = await app.render({
      markdown: MIXED_HTML_DOC,
      resources: [{ path: "assets/logo-light.png", data: TINY_PNG_BASE64 }]
    });
    expect(safe.articleHtml).toContain('data-md-html-root="true"');
    expect(safe.bodyHtml).toContain("data:image/png;base64,");
    expect(safe.bodyHtml).not.toContain("logo-dark.png");
    expect(safe.bodyHtml).not.toContain("<script");
    expect(safe.bodyHtml).not.toContain("onerror");
    expect(safe.bodyHtml).not.toContain("javascript:");
    expect(safe.bodyHtml).not.toContain("<iframe");
    expect(safe.bodyHtml).toContain("<details>");
    expect(safe.bodyHtml).not.toContain('<details open="">');
    // 确保独立 inlineEnv 没有把脚注区重复渲染多次
    expect((safe.bodyHtml.match(/唯一脚注内容/gu) ?? []).length).toBe(1);

    const expanded = await app.render({
      markdown: "<details><summary>展开</summary><p>内容</p></details>",
      detailsMode: "expand-all"
    });
    expect(expanded.bodyHtml).toMatch(/<details[^>]*\sopen(?:="")?>/u);

    const rawOff = await app.render({
      markdown: '<div class="raw"><strong>字面量</strong></div>',
      rawHtml: "off"
    });
    expect(rawOff.bodyHtml).toContain("&lt;div");
    expect(rawOff.bodyHtml).not.toContain('<div class="raw">');

    await expect(
      app.render({ markdown: "# A", rawHtml: "unsafe" })
    ).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_RAW_HTML"
    });
    await expect(
      app.render({ markdown: "# A", detailsMode: "collapse" })
    ).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_DETAILS_MODE"
    });
  });

  it("prepareDocxExport 拒绝非法 htmlMode 并遵循 INVALID_DOCX_REQUEST 错误契约", async () => {
    const app = createApplicationService({
      remotePolicy: { enabled: false }
    });
    await expect(
      app.prepareDocxExport({
        markdown: "# A",
        fileName: "a.md",
        language: "zh-CN",
        exportConfig: defaultExportConfig,
        htmlMode: "invalid"
      })
    ).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_DOCX_REQUEST",
      message: "htmlMode 必须是 auto、snapshot 或 raw-text"
    });
    await expect(
      app.prepareDocxExport({
        markdown: "# A",
        fileName: "a.md",
        language: "zh-CN",
        exportConfig: defaultExportConfig,
        htmlMode: 123
      })
    ).rejects.toBeInstanceOf(ApplicationRequestError);
  });

  it("prepareDocxExport 与 DocxExportService 正确打通 auto/snapshot/raw-text、仅 B 类图片与 SSRF 占位 SVG", async () => {
    const app = createApplicationService({
      remotePolicy: { enabled: false }
    });
    const baseReq = {
      fileName: "demo.md",
      language: "zh-CN",
      exportConfig: { ...defaultExportConfig, themeId: "formal-report" },
      resources: [{ path: "assets/logo-light.png", data: TINY_PNG_BASE64 }]
    };

    // 1. auto：构造包含 data-md-docx-html-snapshot 的 mediaDocument，主 document.markdownBody 保持干净
    const autoPrepared = await app.prepareDocxExport({
      ...baseReq,
      markdown: MIXED_HTML_DOC,
      htmlMode: "auto"
    });
    expect(autoPrepared.document.markdownBody).not.toContain("data-md-docx-html-snapshot");
    expect(autoPrepared.mediaDocument?.articleHtml).toContain("data-md-docx-html-snapshot");
    // 未提前传 imageSourceMap，因此被拦截的 SSRF 图片仍能正确走 markdown-it 替换并挂载 md-document-image
    expect(autoPrepared.mediaDocument?.bodyHtml).toContain("md-document-image");

    // 2. snapshot：升级更多 HTML 块为快照
    const snapPrepared = await app.prepareDocxExport({
      ...baseReq,
      markdown: MIXED_HTML_DOC,
      htmlMode: "snapshot"
    });
    expect(snapPrepared.mediaDocument?.articleHtml).toContain("data-md-docx-html-snapshot");

    // 3. raw-text：不生成 mediaDocument 与快照包装
    const rawPrepared = await app.prepareDocxExport({
      ...baseReq,
      markdown: MIXED_HTML_DOC,
      htmlMode: "raw-text"
    });
    expect(rawPrepared.mediaDocument).toBeUndefined();

    // 4. 仅含 B 类单张 HTML <img> 且无 A 类快照 + SSRF 被拦截图片：依然触发 mediaDocument 重绘
    const bClassOnly = await app.prepareDocxExport({
      ...baseReq,
      markdown: [
        "# 仅 B 类图片",
        "",
        '<img src="assets/logo-light.png" alt="正常图片" width="80">',
        "",
        '<img src="http://127.0.0.1/blocked.png" alt="被拦截图片">'
      ].join("\n"),
      htmlMode: "auto"
    });
    expect(bClassOnly.mediaDocument).toBeDefined();
    expect(bClassOnly.mediaDocument?.articleHtml).not.toContain("data-md-docx-html-snapshot");
    expect(
      (bClassOnly.mediaDocument?.bodyHtml.match(/class="md-document-image"/gu) ?? []).length
    ).toBe(2);

    // 5. prepareDocxMedia 注入 SHARED_HTML_BASE_CSS 并消费 mediaDocument
    const captureSpy = vi.fn().mockResolvedValue({
      plan: {
        targets: [],
        echartsErrors: [],
        mermaidErrors: []
      },
      captures: []
    });
    await prepareDocxMedia(autoPrepared, { capture: captureSpy });
    const capturedPayload = captureSpy.mock.calls[0]?.[0]?.payload;
    expect(capturedPayload.articleHtml).toContain("data-md-docx-html-snapshot");
    expect(capturedPayload.extraCss).toContain("md-html-badge-row");

    // 6. DocxExportService 透传 htmlMode 给 PandocDocxConverter
    const capturedInputs: PandocDocxConversionInput[] = [];
    const fakeZip = zipSync({
      "[Content_Types].xml": new TextEncoder().encode("<Types/>")
    });
    const service = new DocxExportService({
      application: app,
      runtime: {
        probe: async () => ({
          capability: {
            format: "docx",
            status: "available",
            expectedVersion: DOCX_PANDOC_VERSION,
            detectedVersion: DOCX_PANDOC_VERSION
          },
          executablePath: "/usr/local/bin/pandoc"
        })
      },
      converter: {
        convert: async (input) => {
          capturedInputs.push(input);
          return {
            docx: fakeZip,
            templateFingerprint: "fp",
            templateCacheKey: "k",
            validation: {
              templateFingerprint: "fp",
              styleIds: [],
              missingStyleIds: [],
              pageSizeTwips: { width: 11906, height: 16838 },
              marginsTwips: {
                top: 1440,
                right: 1440,
                bottom: 1440,
                left: 1440,
                header: 720,
                footer: 720,
                gutter: 0
              }
            },
            timings: { referenceMs: 1, pandocMs: 1, validationMs: 1 }
          };
        }
      },
      themeTokens: {
        prepare: async () => ({
          tokens: {
            schemaVersion: 1,
            themeId: "formal-report",
            themeFingerprint: "a".repeat(64),
            mode: "explicit" as const,
            basePreset: "formal" as const,
            slots: [],
            diagnostics: []
          },
          warnings: []
        })
      }
    });

    await service.generate(
      { ...baseReq, markdown: MIXED_HTML_DOC, htmlMode: "snapshot" },
      { mediaAdapter: { capture: captureSpy } }
    );
    expect(capturedInputs[0]?.htmlMode).toBe("snapshot");
    expect(capturedInputs[0]?.markdown).not.toContain("data-md-docx-html-snapshot");
  });
});
