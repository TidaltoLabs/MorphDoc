import {
  DEFAULT_ECHARTS_THEME,
  type PagedDocumentRenderResult,
  type PagedDocumentTimings
} from "@tidaltolabs/morphdoc-core";
import {
  PagedDocumentRuntime as PagingRuntime,
  getPageContentDimensions,
  type PagingResult
} from "@tidaltolabs/paging-engine";
import { markdownPagingCss } from "@tidaltolabs/markdown-paging";
import {
  createNodeSignature,
  findCommonPrefixLength,
  mountContinuousRenderStage
} from "./continuous-preview.js";
import {
  collectContentBlockDiagnostics,
  waitForImages,
  type ContentBlockDiagnostic,
  type ContentBlockRegistry,
  type ContentBlockRunOptions
} from "@tidaltolabs/paging-engine/content-blocks";
import { createMorphDocContentBlockRegistry } from "./morphdoc-content-blocks.js";
import type { MermaidOutputMode } from "./mermaid-static-image.js";
import { enablePrintMediaForPreview } from "./preview-styles.js";
import {
  continuousDocumentGeometryCss,
  documentBaseCss,
  documentInteractionCss,
  type PagedPreviewPayload
} from "./paged-preview.js";
import type { PagedRenderTarget } from "./paged-render-target.js";
import { preparePdfDocumentLinks } from "./pdf-document-links.js";

export type {
  PagedDocumentRenderResult,
  PagedDocumentTimings
} from "@tidaltolabs/morphdoc-core";

export interface PagedDocumentRenderOptions {
  target: PagedRenderTarget;
  shouldContinue?: () => boolean;
  signal?: AbortSignal;
  blockConfiguration?: Readonly<Record<string, unknown>>;
  mermaidOutput?: MermaidOutputMode;
  allowIncompleteTableGeometry?: boolean;
  /**
   * 是否把比页面内容区更宽的表格收进页面（压缩内边距、必要时缩列）。
   * 默认开启；DOCX 借用分页布局测量表格几何，列宽要与 Word 表格模型对应，
   * 必须显式关闭。
   */
  fitTablesToPageWidth?: boolean;
}

export interface ContinuousDocumentRenderOptions {
  shouldContinue?: () => boolean;
  signal?: AbortSignal;
  blockConfiguration?: Readonly<Record<string, unknown>>;
  geometryCss?: string;
  themeMedia?: "preview" | "print";
}

export interface PreviewEngineStyles {
  highlightCss: string;
  katexCss: string;
  echartsCss: string;
}

export { protectFittableInlineCodeParagraphs, removeInheritedPagedSplitJustification } from "@tidaltolabs/paging-engine";

export interface PagedRuntimeResult extends PagedDocumentRenderResult {
  contentBlockDiagnostics: ContentBlockDiagnostic[];
}

function contentBlockErrors(diagnostics: readonly ContentBlockDiagnostic[], extensionId: string) {
  return diagnostics
    .filter((diagnostic) => diagnostic.extensionId === extensionId)
    .map(({ message }, index) => `图表 ${index + 1}：${message}`);
}

function createBlockRunOptions(
  payload: PagedPreviewPayload,
  options: PagedDocumentRenderOptions | ContinuousDocumentRenderOptions,
  target: ContentBlockRunOptions["target"]
): ContentBlockRunOptions {
  return {
    target,
    ...getPageContentDimensions(payload.exportConfig),
    signal: options.signal,
    configuration: {
      mermaid: {
        ...payload.exportConfig.mermaid,
        output: "mermaidOutput" in options ? options.mermaidOutput : undefined
      },
      echarts: {
        output: payload.exportConfig.echartsOutput ?? "svg",
        theme: payload.exportConfig.echartsTheme ?? DEFAULT_ECHARTS_THEME
      },
      ...options.blockConfiguration
    }
  };
}

function toMorphDocResult(result: PagingResult): PagedRuntimeResult {
  const { pageCount, contentBlockDiagnostics, blockTimings, timings } = result;
  const echarts = blockTimings.echarts;
  const mermaid = blockTimings.mermaid;
  return {
    pageCount,
    bodyPageCount:
      "bodyPageCount" in result && typeof result.bodyPageCount === "number"
        ? result.bodyPageCount
        : pageCount,
    diagnostics: contentBlockDiagnostics,
    contentBlockDiagnostics,
    echartsErrors: contentBlockErrors(contentBlockDiagnostics, "echarts"),
    mermaidErrors: contentBlockErrors(contentBlockDiagnostics, "mermaid"),
    timings: {
      setupMs: timings.setupMs,
      echartsMs: echarts?.renderMs ?? 0,
      echartsFitMs: (echarts?.fitMs ?? 0) + (echarts?.finalizeMs ?? 0),
      mermaidMs: mermaid?.renderMs ?? 0,
      mermaidFitMs: mermaid?.fitMs ?? 0,
      mermaidConversionMs: mermaid?.finalizeMs ?? 0,
      resourceWaitMs: timings.resourceWaitMs,
      paginationMs: timings.paginationMs,
      finalizeMs: timings.finalizeMs,
      totalMs: timings.totalMs
    }
  };
}

const markdownPagedStyles = markdownPagingCss.replaceAll("[data-paging-document]", "#write") +
  "\n#write .katex-display, #write .md-document-image-block { break-inside: avoid; }";

export class PagedDocumentRuntime {
  private readonly paging: PagingRuntime;
  private showingPagedContent = false;
  private continuousSignatures: string[] = [];
  private continuousIdentity = "";
  private continuousStyle: HTMLStyleElement | undefined;

  constructor(
    private readonly root: HTMLElement,
    private readonly styles: PreviewEngineStyles,
    private readonly contentBlocks = createMorphDocContentBlockRegistry()
  ) {
    this.paging = new PagingRuntime(root, contentBlocks);
  }

  private resetContinuousState() {
    this.continuousSignatures = [];
    this.continuousIdentity = "";
    this.continuousStyle?.remove();
    this.continuousStyle = undefined;
  }

  private applyContinuousStyles(
    documentRef: Document,
    payload: PagedPreviewPayload,
    geometryCss = "",
    themeMedia: ContinuousDocumentRenderOptions["themeMedia"] = "preview"
  ) {
    const style =
      this.continuousStyle ?? documentRef.createElement("style");
    style.dataset.continuousPreviewStyle = "true";
    style.textContent = [
      documentBaseCss,
      this.styles.highlightCss,
      this.styles.katexCss,
      this.styles.echartsCss,
      themeMedia === "preview"
        ? enablePrintMediaForPreview(payload.themeCss)
        : payload.themeCss,
      documentInteractionCss,
      continuousDocumentGeometryCss,
      geometryCss
    ].join("\n");
    if (!style.isConnected) {
      documentRef.head.append(style);
    }
    this.continuousStyle = style;
  }

  async render(
    payload: PagedPreviewPayload,
    options: PagedDocumentRenderOptions
  ): Promise<PagedRuntimeResult | undefined> {
    if (options.signal?.aborted || options.shouldContinue?.() === false) {
      return undefined;
    }
    const documentRef = this.root.ownerDocument;
    const template = documentRef.createElement("template");
    template.innerHTML = payload.articleHtml;
    const article = template.content.querySelector<HTMLElement>("#write");
    if (!article) {
      throw new Error("分页预览缺少 #write 文档容器");
    }
    if (options.target === "pdf") {
      preparePdfDocumentLinks(article);
    }
    this.resetContinuousState();
    this.showingPagedContent = true;
    documentRef.documentElement.dataset.previewLayout = "paged";
    const cover = payload.semanticDocument.regions.find(
      (region) => region.kind === "cover" && region.section
    )?.section;
    const sharedCss = [this.styles.highlightCss, this.styles.katexCss, this.styles.echartsCss];
    const result = await this.paging.render(article, {
      page: payload.exportConfig,
      metadata: {
        ...payload.metadata,
        language: payload.metadata.language || "zh-CN",
        title: payload.metadata.title || "Markdown 分页文档"
      },
      fileName: payload.fileName,
      ...(cover && { cover }),
      target: options.target,
      documentSelector: "#write",
      outputSelector: "#preview-root",
      baseStyles: markdownPagedStyles,
      styles: [...sharedCss, payload.themeCss].join("\n"),
      measurementStyles: [
        ...sharedCss,
        options.target === "preview" ? enablePrintMediaForPreview(payload.themeCss) : payload.themeCss
      ].join("\n"),
      blockConfiguration: createBlockRunOptions(payload, options, options.target).configuration!,
      ...(options.signal && { signal: options.signal }),
      ...(options.allowIncompleteTableGeometry !== undefined && {
        allowIncompleteTableGeometry: options.allowIncompleteTableGeometry
      }),
      ...(options.fitTablesToPageWidth !== undefined && {
        fitTablesToPageWidth: options.fitTablesToPageWidth
      })
    });
    return result && options.shouldContinue?.() !== false ? toMorphDocResult(result) : undefined;
  }

  async renderContinuous(
    payload: PagedPreviewPayload,
    options: ContinuousDocumentRenderOptions = {}
  ): Promise<PagedRuntimeResult | undefined> {
    const totalStartedAt = performance.now();
    const shouldContinue = () => !(options.signal?.aborted) && (options.shouldContinue?.() ?? true);
    if (!shouldContinue()) {
      return undefined;
    }

    const setupStartedAt = performance.now();
    const documentRef = this.root.ownerDocument;
    if (this.showingPagedContent) {
      await this.paging.destroy();
      this.showingPagedContent = false;
    }
    documentRef.documentElement.dataset.renderTarget = "preview";
    documentRef.documentElement.dataset.previewLayout = "continuous";
    documentRef.documentElement.lang =
      payload.metadata.language || "zh-CN";
    documentRef.title =
      payload.metadata.title || "Markdown 连续预览";
    this.applyContinuousStyles(
      documentRef,
      payload,
      options.geometryCss,
      options.themeMedia
    );

    const template = documentRef.createElement("template");
    template.innerHTML = payload.articleHtml;
    const nextArticle =
      template.content.querySelector<HTMLElement>("#write");
    if (!nextArticle) {
      throw new Error("连续预览缺少 #write 文档容器");
    }
    this.contentBlocks.identify(nextArticle);
    const nextNodes = Array.from(nextArticle.childNodes);
    const nextSignatures = nextNodes.map(createNodeSignature);
    const identity = JSON.stringify({
      themeCss: payload.themeCss,
      mermaid: payload.exportConfig.mermaid,
      echartsOutput: payload.exportConfig.echartsOutput ?? "svg",
      echartsTheme: payload.exportConfig.echartsTheme ?? DEFAULT_ECHARTS_THEME,
      blockConfiguration: options.blockConfiguration,
      registryRevision: this.contentBlocks.revision,
      geometryCss: options.geometryCss,
      themeMedia: options.themeMedia ?? "preview"
    });
    const currentArticle =
      this.root.querySelector<HTMLElement>(":scope > #write");
    const prefixLength =
      currentArticle && identity === this.continuousIdentity
        ? findCommonPrefixLength(
            this.continuousSignatures,
            nextSignatures
          )
        : 0;
    const suffix = documentRef.createDocumentFragment();
    for (const node of nextNodes.slice(prefixLength)) {
      suffix.append(node);
    }
    const setupMs = performance.now() - setupStartedAt;

    const blockOptions = createBlockRunOptions(payload, options, "continuous");
    const preparationTimes = await this.contentBlocks.render(suffix, {
      ...blockOptions, phase: "before-measurement"
    });
    if (!shouldContinue()) {
      return undefined;
    }
    const resourceWaitStartedAt = performance.now();
    await documentRef.fonts.ready;
    const fontWaitMs = performance.now() - resourceWaitStartedAt;
    const stage = mountContinuousRenderStage(this.root, nextArticle, suffix);
    let renderedSuffix: DocumentFragment;
    let renderTimes: Map<string, number>;
    let resourceWaitMs: number;
    try {
      const { width } = stage.article.getBoundingClientRect();
      renderTimes = await this.contentBlocks.render(
        stage.article, { ...blockOptions, width: width || blockOptions.width, phase: "measurement" }
      );
      const imagesStartedAt = performance.now();
      await waitForImages(stage.article, undefined, options.signal);
      resourceWaitMs = fontWaitMs + (performance.now() - imagesStartedAt);
      if (!shouldContinue()) {
        return undefined;
      }
      renderedSuffix = stage.takeContent();
    } finally {
      stage.dispose();
    }

    const finalizeStartedAt = performance.now();
    let article = currentArticle;
    if (!article || prefixLength === 0) {
      article = nextArticle.cloneNode(false) as HTMLElement;
      this.root.replaceChildren(article);
    } else {
      for (
        let index = article.childNodes.length - 1;
        index >= prefixLength;
        index -= 1
      ) {
        article.childNodes[index]?.remove();
      }
    }
    article.append(renderedSuffix);
    this.continuousSignatures = nextSignatures;
    this.continuousIdentity = identity;
    const diagnostics = collectContentBlockDiagnostics(article);
    const finalizeMs = performance.now() - finalizeStartedAt;

    return {
      pageCount: 0,
      bodyPageCount: 0,
      diagnostics,
      contentBlockDiagnostics: diagnostics,
      echartsErrors: contentBlockErrors(diagnostics, "echarts"),
      mermaidErrors: contentBlockErrors(diagnostics, "mermaid"),
      timings: {
        setupMs,
        echartsMs: renderTimes.get("echarts") ?? 0,
        echartsFitMs: 0,
        mermaidMs: preparationTimes.get("mermaid") ?? 0,
        mermaidFitMs: 0,
        mermaidConversionMs: 0,
        resourceWaitMs,
        paginationMs: 0,
        finalizeMs,
        totalMs: performance.now() - totalStartedAt
      }
    };
  }
}

declare global {
  interface Window {
    __morphDocRender?: (
      payload: PagedPreviewPayload,
      target?: PagedRenderTarget
    ) => Promise<PagedDocumentRenderResult>;
  }
}
