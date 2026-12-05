import { defaultExportConfig } from "@tidaltolabs/morphdoc-core";
import { describe, expect, it } from "vitest";
import {
  continuousDocumentGeometryCss,
  createPagedPreviewRenderRequest,
  documentBaseCss,
  documentInteractionCss,
  isPagedPreviewFrameMessage,
  isPagedPreviewRenderRequest,
  PAGED_PREVIEW_MESSAGE_SCOPE,
  type PagedPreviewPayload
} from "../src/paged-preview.js";

const payload: PagedPreviewPayload = {
  articleHtml: '<article id="write"><h1>分页测试</h1></article>',
  fileName: "分页测试.md",
  metadata: {
    title: "分页测试",
    author: "",
    subject: "",
    keywords: [],
    language: "zh-CN"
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
  themeCss: "#write { color: #333; }",
  exportConfig: defaultExportConfig
};

describe("分页预览协议", () => {
  it("避免围栏容器重复应用行内代码盒模型", () => {
    expect(documentBaseCss).toContain(
      "#write pre.md-fences > code"
    );
    expect(documentBaseCss).toContain("background: transparent;");
    expect(documentBaseCss).toContain("font-size: inherit;");
    expect(documentBaseCss).not.toMatch(
      /#write pre\.md-fences > code,[\s\S]*?font-family:\s*inherit;/u
    );
    expect(documentBaseCss).not.toMatch(
      /#write pre\.md-fences > code\s*\{[^}]*!important/su
    );
  });

  it("全局 svg 的 max-width 约束不作用于 KaTeX 公式内部的 SVG", () => {
    // 回归：KaTeX 的重音符 SVG 是 position:absolute，参照物 .accent-body 的宽度按设计为 0，
    // 全局 `img, svg { max-width: 100% }` 会把它夹成 0 宽，\vec 的箭头因此消失。
    const rules = [...documentBaseCss.matchAll(/([^{}]+)\{([^{}]*)\}/gu)].map((match) => ({
      selector: (match[1] ?? "").replace(/\/\*[\s\S]*?\*\//gu, "").trim(),
      body: match[2] ?? ""
    }));
    const globalRule = rules.find(
      ({ selector, body }) =>
        selector.split(",").map((part) => part.trim()).includes("svg") &&
        /max-width:\s*100%/u.test(body)
    );
    const katexRule = rules.find(({ selector }) => selector === ".katex svg");

    expect(globalRule, "存在全局 svg 的 max-width:100% 规则").toBeDefined();
    expect(katexRule, "存在 .katex svg 的覆盖规则").toBeDefined();
    expect(katexRule?.body).toMatch(/max-width:\s*none/u);
    // 覆盖规则必须排在全局规则之后，否则同等优先级下会被全局规则盖掉
    expect(rules.indexOf(katexRule as (typeof rules)[number])).toBeGreaterThan(
      rules.indexOf(globalRule as (typeof rules)[number])
    );
  });

  it("代码围栏按正文宽度保留缩进并自动折行", () => {
    expect(documentBaseCss).toContain("#write pre.md-fences,");
    expect(documentBaseCss).toContain(
      "#write .md-code-pagination-chunk"
    );
    expect(documentBaseCss).toContain("max-width: 100%;");
    expect(documentBaseCss).toContain("padding-left: 8px;");
    expect(documentBaseCss).toContain("white-space: pre-wrap;");
    expect(documentBaseCss).toContain("overflow-wrap: anywhere;");
    expect(documentBaseCss).toContain("word-break: break-word;");
    expect(documentBaseCss).toMatch(
      /#write th,[\s\S]*#write td \{[\s\S]*word-break: break-word;/u,
    );
    expect(documentBaseCss).toMatch(
      /#write th code,[\s\S]*#write td code \{[\s\S]*white-space: pre-wrap;[\s\S]*overflow-wrap: anywhere;[\s\S]*word-break: break-word;/u,
    );
  });

  it("以低优先级兜底样式保留链接识别和焦点反馈", () => {
    expect(documentInteractionCss).toContain(":where(#write a[href])");
    expect(documentInteractionCss).toContain(
      "text-decoration-line: underline;"
    );
    expect(documentInteractionCss).toContain(":focus-visible");
    expect(documentInteractionCss).toContain("--md-accent");
    expect(documentInteractionCss).not.toContain("!important");
  });

  it("连续预览由内容高度驱动且不创建内部滚动容器", () => {
    expect(continuousDocumentGeometryCss).toContain(
      "overflow: hidden !important"
    );
    expect(continuousDocumentGeometryCss).toContain(
      "min-height: 0 !important"
    );
    expect(continuousDocumentGeometryCss).toContain(
      '[data-continuous-render-stage="true"]'
    );
    expect(continuousDocumentGeometryCss).toContain(
      "position: fixed !important"
    );
    expect(continuousDocumentGeometryCss).not.toContain("100vh");
  });

  it("生成并识别分页渲染请求", () => {
    const request = createPagedPreviewRenderRequest(7, payload);

    expect(request).toEqual({
      scope: PAGED_PREVIEW_MESSAGE_SCOPE,
      type: "render",
      requestId: 7,
      layout: "paged",
      payload
    });
    expect(isPagedPreviewRenderRequest(request)).toBe(true);
    expect(
      createPagedPreviewRenderRequest(
        8,
        payload,
        "continuous"
      ).layout
    ).toBe("continuous");
    expect(
      isPagedPreviewRenderRequest({
        ...request,
        requestId: "7"
      })
    ).toBe(false);
  });

  it("只接受分页 iframe 协议消息", () => {
    expect(
      isPagedPreviewFrameMessage({
        scope: PAGED_PREVIEW_MESSAGE_SCOPE,
        type: "link",
        href: "https://example.com"
      })
    ).toBe(true);
    expect(
      isPagedPreviewFrameMessage({
        scope: PAGED_PREVIEW_MESSAGE_SCOPE,
        type: "link",
        href: ""
      })
    ).toBe(false);
    expect(
      isPagedPreviewFrameMessage({
        scope: PAGED_PREVIEW_MESSAGE_SCOPE,
        type: "rendered",
        requestId: 3,
        layout: "paged",
        pageCount: 2,
        contentHeight: 2400,
        echartsErrors: [],
        mermaidErrors: []
      })
    ).toBe(true);
    expect(
      isPagedPreviewFrameMessage({
        scope: PAGED_PREVIEW_MESSAGE_SCOPE,
        type: "rendered",
        requestId: 3,
        layout: "paged",
        pageCount: 2,
        echartsErrors: [],
        mermaidErrors: []
      })
    ).toBe(false);
    expect(
      isPagedPreviewFrameMessage({
        scope: "other",
        type: "ready"
      })
    ).toBe(false);
  });
});
