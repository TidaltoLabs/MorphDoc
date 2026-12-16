// @vitest-environment happy-dom
import { history } from "@codemirror/commands";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  executeMarkdownEditorCommand,
  getActiveToolbarState,
  markdownEditorCommands,
  replaceDocumentRange,
  scrollEditorToLine
} from "../src/markdown-editor-commands";
import {
  copyPngBlobToClipboard,
  rasterizeImageUrlToBlob,
  rasterizeSvgToBlob
} from "../src/media-export";
import { usePreviewMediaExport } from "../src/hooks/usePreviewMediaExport";
import { usePreviewOutlineAndSync } from "../src/hooks/usePreviewOutlineAndSync";
import * as backend from "../src/application-backend";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe("media-export 光栅化、hooks 与全量编辑器命令扩展回归", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:mock-raster");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);

    const ctxStub = {
      fillStyle: "",
      fillRect: vi.fn(),
      drawImage: vi.fn(),
      clearRect: vi.fn(),
      scale: vi.fn()
    } as unknown as CanvasRenderingContext2D;
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctxStub);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
      (cb, type) => {
        cb?.(new Blob(["mock-bitmap"], { type: type || "image/png" }));
      }
    );

    vi.stubGlobal(
      "Image",
      class MockImage {
        naturalWidth = 400;
        naturalHeight = 200;
        crossOrigin: string | null = null;
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(_value: string) {
          queueMicrotask(() => {
            this.onload?.();
          });
        }
      }
    );
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("rasterizeSvgToBlob 与 rasterizeImageUrlToBlob 支持 SVG/外链位图多背景与 Preset 导出，及 ClipboardItem 路径", async () => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180"/></svg>';

    const pngBlob = await rasterizeSvgToBlob(svg, {
      format: "png",
      scale: 2,
      padding: 16,
      background: "theme",
      themeBackgroundColor: "#21343b",
      preset: "presentation-16x9"
    });
    expect(pngBlob.type).toBe("image/png");

    const jpegBlob = await rasterizeSvgToBlob(svg, {
      format: "jpeg",
      scale: 2,
      padding: 20,
      background: "transparent",
      quality: 90
    });
    expect(jpegBlob.type).toBe("image/jpeg");

    const imgBlob = await rasterizeImageUrlToBlob("https://example.com/a.png", {
      format: "webp",
      background: "white",
      quality: 85
    });
    expect(imgBlob.type).toBe("image/webp");

    // 模拟安全上下文下 navigator.clipboard.write 成功
    const writeSpy = vi.fn(async () => undefined);
    Object.defineProperty(window, "isSecureContext", {
      configurable: true,
      value: true
    });
    vi.stubGlobal(
      "ClipboardItem",
      class MockClipboardItem {
        constructor(public data: Record<string, Blob>) {}
      }
    );
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { write: writeSpy }
    });

    const outcome = await copyPngBlobToClipboard(pngBlob, "chart.png");
    expect(outcome.method).toBe("web-clipboard");
    expect(writeSpy).toHaveBeenCalledTimes(1);
  });

  it("usePreviewMediaExport 支持右键定位、复制 PNG/SVG、导出弹层及服务端渲染失败本地兜底", async () => {
    const onSetStatus = vi.fn();
    const onShowToast = vi.fn();
    vi.spyOn(backend, "renderMermaidAsset").mockRejectedValue(
      new Error("服务端不可用")
    );
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      () => undefined
    );
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn(async () => undefined) }
    });

    const iframeEl = document.createElement("iframe");
    vi.spyOn(iframeEl, "getBoundingClientRect").mockReturnValue({
      left: 100,
      top: 50,
      width: 794,
      height: 1123,
      right: 894,
      bottom: 1173,
      x: 100,
      y: 50,
      toJSON: () => ({})
    } as DOMRect);

    let mediaApi!: ReturnType<typeof usePreviewMediaExport>;
    function Harness() {
      mediaApi = usePreviewMediaExport({
        editableBlocks: [
          {
            id: "block-mermaid-1",
            kind: "mermaid",
            label: "流程图",
            summary: "核心架构",
            startLine: 1,
            endLine: 4,
            from: 0,
            to: 30,
            body: "flowchart LR\nA-->B"
          }
        ],
        previewFrameRef: { current: iframeEl },
        defaultMermaidLayout: "dagre",
        defaultMermaidTheme: "default",
        defaultEChartsTheme: "editorial",
        themeBackgroundColor: "#ffffff",
        onSetStatus,
        onShowToast
      });
      return null;
    }

    act(() => {
      root.render(<Harness />);
    });

    act(() => {
      mediaApi.openMediaContextMenu({
        kind: "mermaid",
        clientX: 40,
        clientY: 60,
        fenceIndex: 0,
        svgMarkup:
          '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"></svg>'
      });
    });

    expect(mediaApi.mediaContextMenu?.open).toBe(true);
    expect(mediaApi.mediaContextMenu?.target.title).toBe("核心架构");

    // 复制 SVG
    await act(async () => {
      await mediaApi.handleCopySvgForMedia({
        title: "核心架构",
        svgMarkup:
          '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"></svg>'
      });
    });
    expect(onSetStatus).toHaveBeenCalledWith("SVG 矢量源码已复制");

    // 复制 PNG 到剪贴板（有 SVG）
    await act(async () => {
      await mediaApi.handleCopyPngForMedia({
        kind: "mermaid",
        title: "核心架构",
        svgMarkup:
          '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"></svg>'
      });
    });

    // 打开高清导出弹窗，触发服务端失败后的本地 SVG -> PNG 降级下载
    act(() => {
      mediaApi.handleOpenAssetExportForContext({
        kind: "mermaid",
        title: "核心架构",
        sourceCode: "flowchart LR\nA-->B",
        svgMarkup:
          '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"></svg>'
      });
    });
    expect(mediaApi.assetExportDialog?.open).toBe(true);

    await act(async () => {
      await mediaApi.handleConfirmAssetExport({
        format: "png",
        preset: "standard-hd",
        scale: 2,
        padding: 20,
        background: "white",
        quality: 95,
        fileName: "arch-diagram"
      });
    });
    expect(mediaApi.assetExportDialog).toBeNull();
    expect(onShowToast).toHaveBeenCalledWith(
      expect.objectContaining({ status: "success", title: "图片已导出" })
    );
  });

  it("usePreviewOutlineAndSync 覆盖精准模式跳转、连续模式测量与双击反查源码行", () => {
    const onNavigatePrecisePage = vi.fn();
    const onSyncQuickPageNumber = vi.fn();
    const onUpdatePreviewCurrentPage = vi.fn();
    const onSetStatus = vi.fn();
    const setEditorOpen = vi.fn();
    const scrollToLine = vi.fn();

    const editorRef = {
      current: {
        focus: vi.fn(),
        scrollToLine,
        getScrollRatio: () => 0.4,
        setScrollRatio: vi.fn()
      } as never
    };

    const previewScrollEl = document.createElement("div");
    Object.defineProperty(previewScrollEl, "scrollHeight", { value: 2400 });
    Object.defineProperty(previewScrollEl, "clientHeight", { value: 600 });
    previewScrollEl.scrollTo = vi.fn();

    const iframeEl = document.createElement("iframe");
    const iframeDoc = document.implementation.createHTMLDocument("preview");
    iframeDoc.body.innerHTML = `
      <div id="write">
        <h1 data-paging-heading-id="h-0">首页总览</h1>
        <p>第一段说明文字</p>
        <h2 data-paging-heading-id="h-1">详细方案</h2>
      </div>
    `;
    Object.defineProperty(iframeEl, "contentDocument", { value: iframeDoc });

    let hookApi!: ReturnType<typeof usePreviewOutlineAndSync>;
    function OutlineHarness({ mode }: { mode: "precise" | "continuous" }) {
      hookApi = usePreviewOutlineAndSync({
        previewMode: mode,
        previewZoom: 100,
        editorOpen: false,
        setEditorOpen,
        scrollSyncEnabled: true,
        uiEffects: "reduced",
        markdown: "# 首页总览\n\n第一段说明文字\n\n## 详细方案",
        markdownHeadings: [
          { id: "h-0", level: 1, text: "首页总览", line: 1, from: 0, to: 6 },
          { id: "h-1", level: 2, text: "详细方案", line: 5, from: 18, to: 25 }
        ],
        editorRef,
        previewScrollRef: { current: previewScrollEl },
        previewFrameRef: { current: iframeEl },
        onNavigatePrecisePage,
        onSyncQuickPageNumber,
        onUpdatePreviewCurrentPage,
        onSetStatus
      });
      return null;
    }

    // 精准模式点击大纲跳转页码
    act(() => {
      root.render(<OutlineHarness mode="precise" />);
    });
    act(() => {
      hookApi.handleSelectOutlineItem({
        id: "h-1",
        level: 2,
        text: "详细方案",
        sourceLine: 5,
        pageNumber: 3
      });
    });
    expect(onNavigatePrecisePage).toHaveBeenCalledWith(3);

    // 连续模式测量标题、双击反查与双向同步滚动
    act(() => {
      root.render(<OutlineHarness mode="continuous" />);
    });
    act(() => {
      hookApi.refreshOutlineMeasurements();
      hookApi.updateActiveOutlineHeading();
      hookApi.synchronizeScrollFromEditor();
      hookApi.handleDoubleClickSource({
        headingIndex: 1,
        textSnippet: "详细方案"
      });
    });
    expect(setEditorOpen).toHaveBeenCalledWith(true);
    expect(onSetStatus).toHaveBeenCalledWith(expect.stringContaining("第 5 行"));
  });

  it("executeMarkdownEditorCommand 遍历执行所有内置编辑器格式命令与多分支选区编辑", () => {
    const view = new EditorView({
      state: EditorState.create({
        doc: "## 二级标题\n- [ ] 待办事项\nhello world\nsecond line",
        selection: { anchor: 0, head: 5 },
        extensions: [history()]
      })
    });

    const toolbarBefore = getActiveToolbarState(view);
    expect(toolbarBefore.headingCommandId).toBe("heading-2");

    scrollEditorToLine(view, 2, { focus: true });
    const todoToolbar = getActiveToolbarState(view);
    expect(todoToolbar.activeCommands["task-list"]).toBe(true);

    scrollEditorToLine(view, 3);
    const openPanel = vi.fn();
    for (const cmd of markdownEditorCommands) {
      if (cmd.id === "undo" || cmd.id === "redo") {
        continue;
      }
      expect(
        executeMarkdownEditorCommand(cmd.id, { view, openPanel })
      ).toBe(true);
    }
    expect(openPanel).toHaveBeenCalledWith("table");
    // 不传 openPanel 时直接插入默认表格
    expect(executeMarkdownEditorCommand("table", { view })).toBe(true);
    expect(executeMarkdownEditorCommand("undo", { view })).toBe(true);
    expect(executeMarkdownEditorCommand("redo", { view })).toBe(true);
    replaceDocumentRange(view, 0, 2, "###");

    expect(
      executeMarkdownEditorCommand("non-existent-command", { view })
    ).toBe(false);
    expect(view.state.doc.toString().length).toBeGreaterThan(0);
    view.destroy();
  });
});
