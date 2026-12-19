// @vitest-environment happy-dom
import React, { useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { extractEditableBlocks } from "@tidaltolabs/markdown-document/source";
import { useVisualBlockStudio } from "../src/hooks/useVisualBlockStudio";
import { usePastedImageResources } from "../src/hooks/usePastedImageResources";
import { MAXIMUM_DOCUMENT_IMAGE_COUNT } from "../src/media-export";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
(globalThis as Record<string, any>).IS_REACT_ACT_ENVIRONMENT = true;

describe("useVisualBlockStudio 与 usePastedImageResources Hook 覆盖测试", () => {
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
    delete window.morphDocDesktop;
    vi.restoreAllMocks();
  });

  it("useVisualBlockStudio 支持块定位、围栏列表直达、实时源码二次校验与有/无 view 写回", async () => {
    const sampleDoc = [
      "---",
      "title: 初始",
      "---",
      "",
      "```mermaid",
      "flowchart LR",
      "  A --> B",
      "```"
    ].join("\n");
    const blocks = extractEditableBlocks(sampleDoc);
    const mermaidBlock = blocks.find((b) => b.kind === "mermaid")!;
    const replaceRange = vi.fn();
    const scrollToLine = vi.fn();
    const onSyncMermaidLayout = vi.fn();
    const onReplaceFallbackMarkdown = vi.fn();
    const onSetStatus = vi.fn();
    const setEditorOpen = vi.fn();

    // 模拟带与不带 view 的编辑器句柄切换
    let currentDoc = sampleDoc;
    let hasView = true;
    const editorHandle = {
      getView: () =>
        hasView
          ? ({
              state: {
                doc: { toString: () => currentDoc },
                selection: { main: { from: 0, to: 0, head: mermaidBlock.from + 2 } }
              }
            } as never)
          : null,
      replaceRange,
      scrollToLine
    };

    let hookApi!: ReturnType<typeof useVisualBlockStudio>;
    function Harness() {
      const editorRef = useRef(editorHandle as never);
      hookApi = useVisualBlockStudio({
        markdown: currentDoc,
        editableBlocks: blocks,
        editorRef,
        setEditorOpen,
        defaultMermaidLayout: "dagre",
        defaultEChartsTheme: "morphdoc-ink",
        onSyncMermaidLayout,
        onReplaceFallbackMarkdown,
        onSetStatus
      });
      return null;
    }

    await act(async () => {
      root.render(<Harness />);
    });

    // 1. 直接按光标所在偏移打开 Mermaid 工作室 -> 命中既有块，修改布局并写回
    await act(async () => {
      hookApi.openVisualStudio("mermaid");
    });
    expect(hookApi.studioState?.targetBlock?.kind).toBe("mermaid");

    await act(async () => {
      hookApi.handleApplyVisualStudio({
        kind: "mermaid",
        code: "flowchart TD\n  A --> C",
        mermaidLayout: "elk"
      });
    });
    expect(onSyncMermaidLayout).toHaveBeenCalledWith("elk");
    expect(replaceRange).toHaveBeenCalledTimes(1);
    expect(onSetStatus).toHaveBeenCalledWith("已更新可视化块并同步预览");
    expect(hookApi.studioState).toBeNull();

    // 2. 通过围栏列表直达（命中与未命中各测一次）
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      cb(0);
      return 1;
    });
    await act(async () => {
      hookApi.handleSelectFenceBlock({
        id: mermaidBlock.id,
        kind: "mermaid",
        label: "Mermaid",
        summary: "流程图",
        lineNumber: mermaidBlock.line
      });
    });
    expect(setEditorOpen).toHaveBeenCalledWith(true);
    expect(scrollToLine).toHaveBeenCalledWith(mermaidBlock.line, { focus: true });

    await act(async () => {
      hookApi.handleSelectFenceBlock({
        id: "non-existent-id",
        kind: "echarts",
        label: "ECharts",
        summary: "新图表",
        lineNumber: 1
      });
    });
    expect(hookApi.studioState?.kind).toBe("echarts");

    // 3. 当 view 为空时写回走 onReplaceFallbackMarkdown 回退分支
    hasView = false;
    await act(async () => {
      hookApi.handleApplyVisualStudio({
        kind: "echarts",
        code: "title:\n  text: Demo"
      });
    });
    expect(onReplaceFallbackMarkdown).toHaveBeenCalledTimes(1);
    expect(onSetStatus).toHaveBeenCalledWith("已插入可视化块并同步预览");
  });

  it("usePastedImageResources 覆盖 Web 内存贴图、Desktop 落盘、大小数量限制与清空", async () => {
    const onSetStatus = vi.fn();
    const onShowErrorToast = vi.fn();
    let docKind: "sample" | "new" | "file" = "sample";
    let hookApi!: ReturnType<typeof usePastedImageResources>;

    function Harness() {
      hookApi = usePastedImageResources({
        documentKind: docKind,
        onSetStatus,
        onShowErrorToast
      });
      return null;
    }

    await act(async () => {
      root.render(<Harness />);
    });

    const smallPng = new File([new Uint8Array([137, 80, 78, 71])], "shot.png", {
      type: "image/png"
    });

    // 1. 纯 Web 模式内存贴图
    let firstRel: string | undefined;
    await act(async () => {
      firstRel = await hookApi.handlePasteImage(smallPng);
    });
    expect(firstRel).toMatch(/^pasted-images\/image-.*\.png$/u);
    expect(hookApi.pastedResources).toHaveLength(1);

    // 2. Desktop 模式且已绑定文档 -> 调 savePastedImage 落盘
    const savePastedImage = vi.fn(async () => ({
      relativePath: "./assets/saved-1.png"
    }));
    window.morphDocDesktop = { savePastedImage } as never;
    docKind = "file";
    await act(async () => {
      root.render(<Harness />);
    });
    let desktopRel: string | undefined;
    await act(async () => {
      desktopRel = await hookApi.handlePasteImage(smallPng);
    });
    expect(desktopRel).toBe("./assets/saved-1.png");
    expect(savePastedImage).toHaveBeenCalledTimes(1);

    // 3. 新建空白文档在 Desktop 下跳过本地落盘，走内存内嵌
    docKind = "new";
    await act(async () => {
      root.render(<Harness />);
    });
    await act(async () => {
      await hookApi.handlePasteImage(smallPng);
    });
    expect(savePastedImage).toHaveBeenCalledTimes(1);

    // 4. 清空 + 超大小 / 超数量报错拦截
    await act(async () => {
      hookApi.clearPastedResources();
    });
    expect(hookApi.pastedResources).toHaveLength(0);

    const oversized = {
      name: "huge.png",
      type: "image/png",
      size: 9 * 1024 * 1024
    } as File;
    await act(async () => {
      expect(await hookApi.handlePasteImage(oversized)).toBeUndefined();
    });
    expect(onShowErrorToast).toHaveBeenCalledWith(
      "粘贴图片失败",
      "单张粘贴图片不能超过 8 MB"
    );

    // 5. 总大小超 15MB 拦截 + 达到数量上限拦截
    await act(async () => {
      hookApi.setPastedResources(
        Array.from({ length: 2 }, (_, idx) => ({
          path: `p/${idx}.png`,
          data: "A".repeat(12 * 1024 * 1024)
        }))
      );
    });
    await act(async () => {
      await hookApi.handlePasteImage({
        name: "limit.png",
        type: "image/png",
        size: 7 * 1024 * 1024
      } as File);
    });
    expect(onShowErrorToast).toHaveBeenCalledWith(
      "粘贴图片失败",
      "当前文档粘贴图片总大小已接近 15 MB 上限"
    );

    await act(async () => {
      hookApi.setPastedResources(
        Array.from({ length: MAXIMUM_DOCUMENT_IMAGE_COUNT }, (_, idx) => ({
          path: `p/${idx}.png`,
          data: "AA=="
        }))
      );
    });
    await act(async () => {
      await hookApi.handlePasteImage(smallPng);
    });
    expect(onShowErrorToast).toHaveBeenCalledWith(
      "粘贴图片失败",
      expect.stringContaining("最多粘贴")
    );
  });
});
