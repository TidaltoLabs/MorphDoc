// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { defaultExportConfig } from "@tidaltolabs/morphdoc-core";
import { PagedDocumentRuntime as PagingRuntime, type PagingResult } from "@tidaltolabs/paging-engine";
import { ContentBlockRegistry } from "@tidaltolabs/paging-engine/content-blocks";
import { PagedDocumentRuntime } from "../src/paged-document-runtime.js";
import type { PagedPreviewPayload } from "../src/paged-preview.js";

const styles = { highlightCss: "pre {}", katexCss: ".katex {}", echartsCss: ".md-echarts {}" };
const timing = { setupMs: 1, mediaMs: 2, resourceWaitMs: 3, paginationMs: 4, finalizeMs: 5, totalMs: 15 };
const emptyResult: PagingResult = {
  pageCount: 2,
  sequence: { pages: [], physicalPageCount: 2, bodyPageCount: 2, bodyPageNumberStart: 1 },
  contentBlockDiagnostics: [],
  blockTimings: {},
  timings: timing
};
let root: HTMLElement;
let payload: PagedPreviewPayload;

beforeEach(() => {
  Object.defineProperty(document, "fonts", {
    value: { ready: Promise.resolve() }, configurable: true
  });
  root = document.createElement("main");
  root.id = "preview-root";
  document.body.replaceChildren(root);
  payload = {
    articleHtml: '<article id="write"><h1>标题</h1><p>正文</p></article>',
    exportConfig: structuredClone(defaultExportConfig),
    features: [],
    fileName: "样例.md",
    metadata: { title: "报告", language: "zh-CN", author: "", keywords: [], subject: "" },
    semanticDocument: {
      schemaVersion: 1, titlePolicy: { metadataTitle: "suppress", firstBodyHeading: "keep" }, regions: []
    },
    themeCss: "@media print { #write { color: black; } }"
  };
});

afterEach(() => {
  vi.restoreAllMocks();
  document.querySelector("style[data-continuous-preview-style]")?.remove();
});

it("分页预览把宿主 CSS、纸张和媒体策略交给独立分页包", async () => {
  const render = vi.spyOn(PagingRuntime.prototype, "render").mockResolvedValue(emptyResult);
  const runtime = new PagedDocumentRuntime(root, styles);
  await expect(runtime.render(payload, { target: "preview" })).resolves.toMatchObject({
    pageCount: 2, echartsErrors: [], mermaidErrors: [],
    timings: { echartsMs: 0, echartsFitMs: 0, mermaidMs: 0, mermaidFitMs: 0, mermaidConversionMs: 0 }
  });
  const [documentNode, options] = render.mock.calls[0]!;
  expect(documentNode.id).toBe("write");
  expect(options).toMatchObject({
    page: payload.exportConfig, metadata: payload.metadata, target: "preview",
    documentSelector: "#write", outputSelector: "#preview-root",
    blockConfiguration: { echarts: { output: "svg" } }
  });
  expect(options?.measurementStyles).not.toContain("@media print");
  expect(options?.styles).toContain(payload.themeCss);
});

it("导出映射封面、链接、媒体诊断和 DOCX 表格选项", async () => {
  const runtime = new PagedDocumentRuntime(root, styles);
  const result: PagingResult = {
    ...emptyResult,
    contentBlockDiagnostics: [
      { extensionId: "echarts", blockId: "1", phase: "render", message: "图表无效" },
      { extensionId: "mermaid", blockId: "2", phase: "load", message: "解析失败" }
    ],
    blockTimings: {
      echarts: { renderMs: 3, fitMs: 1, finalizeMs: 2 },
      mermaid: { renderMs: 4, fitMs: 5, finalizeMs: 6 }
    }
  };
  const render = vi.spyOn(PagingRuntime.prototype, "render").mockResolvedValue(result);
  const signal = new AbortController().signal;
  payload.articleHtml = '<article id="write"><a href="./附件.md">本地文件</a></article>';
  payload.metadata.title = "";
  payload.metadata.language = "";
  payload.semanticDocument.regions = [{
    kind: "cover",
    nodes: [{ kind: "text", role: "project-report-title", text: "封面" }],
    section: {
      headerFooter: "none", pageNumber: "hidden", breakAfter: "next-page",
      followingPageNumberStart: 7
    }
  }];
  payload.exportConfig.echartsOutput = "png";
  await expect(runtime.render(payload, {
    target: "pdf", signal, mermaidOutput: "svg-image",
    allowIncompleteTableGeometry: true, fitTablesToPageWidth: false
  })).resolves.toMatchObject({
    echartsErrors: ["图表 1：图表无效"], mermaidErrors: ["图表 1：解析失败"],
    timings: { echartsMs: 3, echartsFitMs: 3, mermaidMs: 4, mermaidFitMs: 5, mermaidConversionMs: 6 }
  });
  const [documentNode, options] = render.mock.calls[0]!;
  expect(documentNode.querySelector("a")?.href).toContain("https://morphdoc.local.invalid/");
  expect(options).toMatchObject({
    cover: { followingPageNumberStart: 7 },
    metadata: { title: "Markdown 分页文档", language: "zh-CN" },
    signal, allowIncompleteTableGeometry: true, fitTablesToPageWidth: false,
    blockConfiguration: { mermaid: { output: "svg-image" }, echarts: { output: "png" } }
  });
  expect(options?.measurementStyles).toContain(payload.themeCss);
});

it("在分页前后识别取消、拒绝缺少正文容器的输入", async () => {
  const runtime = new PagedDocumentRuntime(root, styles);
  const render = vi.spyOn(PagingRuntime.prototype, "render").mockResolvedValue(undefined);
  await expect(runtime.render(payload, {
    target: "preview", signal: AbortSignal.abort()
  })).resolves.toBeUndefined();
  await expect(runtime.render(payload, {
    target: "preview", shouldContinue: () => false
  })).resolves.toBeUndefined();
  expect(render).not.toHaveBeenCalled();
  await expect(runtime.render({ ...payload, articleHtml: "<div></div>" }, {
    target: "preview"
  })).rejects.toThrow("#write");
  await expect(runtime.render(payload, { target: "preview" })).resolves.toBeUndefined();
  render.mockResolvedValueOnce(emptyResult);
  await expect(runtime.render(payload, {
    target: "preview", shouldContinue: vi.fn().mockReturnValueOnce(true).mockReturnValue(false)
  })).resolves.toBeUndefined();
});

it("从分页切回连续预览后复用正文前缀，主题媒体设置变化时重建", async () => {
  vi.spyOn(PagingRuntime.prototype, "render").mockResolvedValue(emptyResult);
  const destroy = vi.spyOn(PagingRuntime.prototype, "destroy");
  const runtime = new PagedDocumentRuntime(root, styles);
  await runtime.render(payload, { target: "preview" });
  await expect(runtime.renderContinuous(payload)).resolves.toMatchObject({ pageCount: 0 });
  expect(destroy).toHaveBeenCalledOnce();
  const title = root.querySelector("h1");
  const next = { ...payload, articleHtml: payload.articleHtml.replace("正文", "修改后正文") };
  await runtime.renderContinuous(next);
  expect(root.querySelector("h1")).toBe(title);
  expect(root.querySelector("p")?.textContent).toBe("修改后正文");
  await runtime.renderContinuous(next, { themeMedia: "print", geometryCss: ".custom {}" });
  expect(root.querySelector("h1")).not.toBe(title);
  expect(document.querySelector("style[data-continuous-preview-style]")?.textContent).toContain(".custom {}");
});

it("连续预览在图表测量期间取消时清理隐藏舞台", async () => {
  const registry = new ContentBlockRegistry();
  const controller = new AbortController();
  vi.spyOn(registry, "render").mockImplementation(async (_root, options) => {
    if (options.phase === "measurement") controller.abort();
    return new Map();
  });
  const runtime = new PagedDocumentRuntime(root, styles, registry);
  await expect(runtime.renderContinuous(payload, { signal: controller.signal })).resolves.toBeUndefined();
  expect(root.querySelector("[data-continuous-render-stage]")).toBeNull();
  await expect(runtime.renderContinuous({ ...payload, articleHtml: "" })).rejects.toThrow("#write");
  await expect(runtime.renderContinuous(payload, { signal: AbortSignal.abort() })).resolves.toBeUndefined();
});
