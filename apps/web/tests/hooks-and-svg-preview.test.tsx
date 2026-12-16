// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SvgBlobPreview } from "../src/SvgBlobPreview";
import { dedupeStudioDiagnostics } from "../src/studio-preview-renderer";
import { usePreviewOutlineAndSync } from "../src/hooks/usePreviewOutlineAndSync";
import type { MarkdownEditorHandle } from "../src/MarkdownEditor";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
  vi.restoreAllMocks();
});

describe("SvgBlobPreview 与 usePreviewOutlineAndSync 回归测试", () => {
  it("SvgBlobPreview 通过 blob: 隔离 SVG 且不将内联脚本或 SVG 节点挂载进宿主 DOM", () => {
    const createSpy = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:svg-isolated-preview");
    const revokeSpy = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => undefined);

    const maliciousSvg =
      '<svg xmlns="http://www.w3.org/2000/svg"><script>window.__xss=1</script><rect width="10" height="10"/></svg>';

    act(() => {
      root.render(
        <SvgBlobPreview
          svg={maliciousSvg}
          alt="Mermaid 图表预览"
          className="studio-live-preview__img"
        />
      );
    });

    const img = container.querySelector<HTMLImageElement>("img");
    expect(img).not.toBeNull();
    expect(img?.getAttribute("src")).toBe("blob:svg-isolated-preview");
    expect(container.querySelector("svg")).toBeNull();
    expect(container.querySelector("script")).toBeNull();
    expect(createSpy).toHaveBeenCalledTimes(1);

    act(() => {
      root.unmount();
    });
    expect(revokeSpy).toHaveBeenCalledWith("blob:svg-isolated-preview");
  });

  it("handleSelectOutlineItem 使用 y:'start' 定位源码并在抑制时间窗内阻止编辑器回弹覆盖预览", () => {
    const previewScrollEl = document.createElement("div");
    let currentPreviewTop = 0;
    Object.defineProperty(previewScrollEl, "scrollTop", {
      get: () => currentPreviewTop,
      set: (value: number) => {
        currentPreviewTop = value;
      }
    });
    Object.defineProperty(previewScrollEl, "scrollHeight", { value: 2400 });
    Object.defineProperty(previewScrollEl, "clientHeight", { value: 600 });
    previewScrollEl.scrollTo = ((opts?: ScrollToOptions | number, y?: number) => {
      if (typeof opts === "number") {
        currentPreviewTop = y ?? 0;
      } else if (opts && typeof opts.top === "number") {
        currentPreviewTop = opts.top;
      }
    }) as typeof previewScrollEl.scrollTo;

    const iframeEl = document.createElement("iframe");
    const fakeDoc = document.implementation.createHTMLDocument("preview");
    const writeEl = fakeDoc.createElement("article");
    writeEl.id = "write";
    const h2El = fakeDoc.createElement("h2");
    h2El.setAttribute("data-paging-heading-id", "h-target");
    h2El.textContent = "目标章节";
    h2El.getBoundingClientRect = () =>
      ({
        top: 1200,
        left: 0,
        width: 300,
        height: 28,
        right: 300,
        bottom: 1228,
        x: 0,
        y: 1200,
        toJSON: () => ({})
      }) as DOMRect;
    writeEl.appendChild(h2El);
    fakeDoc.body.appendChild(writeEl);

    Object.defineProperty(iframeEl, "contentDocument", { value: fakeDoc });
    Object.defineProperty(iframeEl, "offsetWidth", { value: 800 });
    iframeEl.getBoundingClientRect = () =>
      ({
        top: 0,
        left: 0,
        width: 800,
        height: 2000,
        right: 800,
        bottom: 2000,
        x: 0,
        y: 0,
        toJSON: () => ({})
      }) as DOMRect;
    previewScrollEl.getBoundingClientRect = () =>
      ({
        top: 0,
        left: 0,
        width: 800,
        height: 600,
        right: 800,
        bottom: 600,
        x: 0,
        y: 0,
        toJSON: () => ({})
      }) as DOMRect;

    const scrollToLine = vi.fn();
    const editorScroller = document.createElement("div");
    Object.defineProperty(editorScroller, "scrollTop", { value: 0 });
    Object.defineProperty(editorScroller, "scrollHeight", { value: 2000 });
    Object.defineProperty(editorScroller, "clientHeight", { value: 600 });

    const editorRef = {
      current: {
        focus: vi.fn(),
        getScrollElement: () => editorScroller,
        getView: () => null,
        scrollToLine,
        replaceRange: vi.fn()
      } as MarkdownEditorHandle
    };

    let hookApi!: ReturnType<typeof usePreviewOutlineAndSync>;
    function TestHarness() {
      hookApi = usePreviewOutlineAndSync({
        previewMode: "quick",
        previewZoom: 100,
        editorOpen: true,
        setEditorOpen: vi.fn(),
        scrollSyncEnabled: true,
        uiEffects: "reduced",
        markdown: "# 首页\n\n## 目标章节",
        markdownHeadings: [
          { id: "h-target", level: 2, text: "目标章节", line: 3, from: 6, to: 13 }
        ],
        editorRef,
        previewScrollRef: { current: previewScrollEl },
        previewFrameRef: { current: iframeEl },
        onNavigatePrecisePage: vi.fn(),
        onSyncQuickPageNumber: vi.fn(),
        onUpdatePreviewCurrentPage: vi.fn(),
        onSetStatus: vi.fn()
      });
      return null;
    }

    act(() => {
      root.render(<TestHarness />);
    });

    act(() => {
      hookApi.handleSelectOutlineItem({
        id: "h-target",
        level: 2,
        text: "目标章节",
        sourceLine: 3
      });
    });

    expect(scrollToLine).toHaveBeenCalledWith(3, {
      focus: false,
      y: "start"
    });
    expect(currentPreviewTop).toBe(1176);

    // 模拟 scrollToLine 触发的紧邻 editor onScroll：抑制时间内禁止反向拉回 0
    act(() => {
      hookApi.synchronizeScrollFromEditor();
    });
    expect(currentPreviewTop).toBe(1176);
  });

  it("dedupeStudioDiagnostics 会消除空白/换行与分号差异导致的同源 YAML 重复诊断", () => {
    const validationMsg =
      "Flow map must end with a } at line 1, column 10: {{{broken ^ ; Missing option field";
    const renderMsg =
      "Flow map must end with a } at line 1, column 10:\n\n{{{broken\n  ^ ; Missing option field";

    const deduped = dedupeStudioDiagnostics([
      validationMsg,
      renderMsg,
      "   ",
      "Flow map must end with a } at line 1, column 10: {{{broken ^"
    ]);

    expect(deduped).toEqual([validationMsg]);
  });
});
