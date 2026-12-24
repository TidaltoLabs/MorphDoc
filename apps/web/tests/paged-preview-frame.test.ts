// @vitest-environment happy-dom
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGED_PREVIEW_MESSAGE_SCOPE } from "../src/preview-protocol";

const {
  runtimeRender,
  runtimeRenderContinuous,
  renderDocxMediaCapturePlan
} = vi.hoisted(() => ({
  runtimeRender: vi.fn(),
  runtimeRenderContinuous: vi.fn(),
  renderDocxMediaCapturePlan: vi.fn()
}));

vi.mock("@tidaltolabs/markdown-document/browser", () => ({
  SHARED_HIGHLIGHT_CSS: "/* hljs */",
  PagedDocumentRuntime: class MockPagedDocumentRuntime {
    render = runtimeRender;
    renderContinuous = runtimeRenderContinuous;
  }
}));

vi.mock("@tidaltolabs/markdown-docx/browser", () => ({
  renderDocxMediaCapturePlan
}));

vi.mock("@tidaltolabs/markdown-echarts/styles.css?inline", () => ({
  default: "/* echarts */"
}));

vi.mock("@tidaltolabs/markdown-html/styles.css?inline", () => ({
  default: "/* markdown-html */"
}));

vi.mock("katex/dist/katex.min.css?inline", () => ({
  default: "/* katex */"
}));

function dispatchHostMessage(data: unknown) {
  const evt = new MessageEvent("message", {
    origin: window.location.origin,
    data
  });
  Object.defineProperty(evt, "source", { value: window.parent });
  window.dispatchEvent(evt);
}

describe("paged-preview-frame 消息、渲染与交互桥接回归", () => {
  let postSpy: ReturnType<typeof vi.spyOn>;
  let previewRoot: HTMLDivElement;

  beforeAll(async () => {
    document.body.innerHTML = '<div id="preview-root"></div>';
    previewRoot = document.querySelector<HTMLDivElement>("#preview-root")!;
    postSpy = vi
      .spyOn(window.parent, "postMessage")
      .mockImplementation(() => undefined);
    await import("../src/paged-preview-frame");
  });

  beforeEach(() => {
    runtimeRender.mockReset();
    runtimeRenderContinuous.mockReset();
    renderDocxMediaCapturePlan.mockReset();
    previewRoot.innerHTML = "";
  });

  afterAll(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = "";
    delete window.__morphDocRender;
    delete window.__morphDocRenderDocxMedia;
    delete window.__morphDocDesktopPdf;
  });

  it("启动时发射 ready 并处理分页/连续渲染及错误回传", async () => {
    expect(postSpy).toHaveBeenCalledWith(
      { scope: PAGED_PREVIEW_MESSAGE_SCOPE, type: "ready" },
      window.location.origin
    );
    expect(document.documentElement.dataset.runtimeReady).toBe("true");
    postSpy.mockClear();

    runtimeRender.mockResolvedValueOnce({
      pageCount: 2,
      renderMs: 12,
      mode: "paged",
      headings: []
    });

    dispatchHostMessage({
      scope: PAGED_PREVIEW_MESSAGE_SCOPE,
      type: "render",
      requestId: 1,
      layout: "paged",
      payload: { articleHtml: "<h1>标题</h1>", themeCss: "" }
    });

    await vi.waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          scope: PAGED_PREVIEW_MESSAGE_SCOPE,
          type: "rendered",
          requestId: 1,
          layout: "paged",
          pageCount: 2
        }),
        window.location.origin
      );
    });

    runtimeRenderContinuous.mockRejectedValueOnce(new Error("连续渲染崩溃"));
    dispatchHostMessage({
      scope: PAGED_PREVIEW_MESSAGE_SCOPE,
      type: "render",
      requestId: 2,
      layout: "continuous",
      payload: { articleHtml: "<h1>崩溃</h1>", themeCss: "" }
    });

    await vi.waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        {
          scope: PAGED_PREVIEW_MESSAGE_SCOPE,
          type: "error",
          requestId: 2,
          message: "连续渲染崩溃"
        },
        window.location.origin
      );
    });

    // window.__morphDocRender 与 __morphDocRenderDocxMedia 可用（PDF 目标自动展开 <details> 并注入 htmlBaseCss）
    runtimeRender.mockResolvedValueOnce({ pageCount: 1, headings: [] });
    const directRes = await window.__morphDocRender?.(
      {
        articleHtml: '<article id="write"><details><summary>标题</summary><p>详情</p></details></article>',
        themeCss: ""
      } as never,
      "pdf"
    );
    expect(directRes?.pageCount).toBe(1);
    expect(runtimeRender).toHaveBeenLastCalledWith(
      expect.objectContaining({
        articleHtml: expect.stringContaining('<details open="">'),
        extraCss: expect.stringContaining("/* markdown-html */")
      }),
      expect.objectContaining({ target: "pdf" })
    );

    renderDocxMediaCapturePlan.mockResolvedValueOnce([{ id: "m1" }]);
    const docxMedia = await window.__morphDocRenderDocxMedia?.(
      { markdown: "ok" } as never,
      {} as never
    );
    expect(docxMedia).toEqual([{ id: "m1" }]);
  });

  it("拦截链接点击、全局弹层关闭、双击源码跳转与滚轮缩放事件", () => {
    previewRoot.innerHTML = `
      <div id="write">
        <a href="https://example.com/docs">外链</a>
        <h2 data-paging-heading-id="h-1">第二节 架构说明</h2>
        <p>普通段落文本</p>
      </div>
    `;

    // 1. 链接点击
    const link = previewRoot.querySelector("a")!;
    link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    expect(postSpy).toHaveBeenCalledWith(
      {
        scope: PAGED_PREVIEW_MESSAGE_SCOPE,
        type: "link",
        href: "https://example.com/docs"
      },
      window.location.origin
    );

    // 2. pointerdown 与 Escape 触发 dismiss-overlays
    document.dispatchEvent(
      new MouseEvent("pointerdown", { button: 0, bubbles: true })
    );
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
    );
    expect(postSpy).toHaveBeenCalledWith(
      { scope: PAGED_PREVIEW_MESSAGE_SCOPE, type: "dismiss-overlays" },
      window.location.origin
    );

    // 3. 双击标题回传 headingIndex 与文本片段；双击段落仅回传片段
    const heading = previewRoot.querySelector("h2")!;
    heading.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(postSpy).toHaveBeenCalledWith(
      {
        scope: PAGED_PREVIEW_MESSAGE_SCOPE,
        type: "double-click-source",
        headingIndex: 0,
        textSnippet: "第二节 架构说明"
      },
      window.location.origin
    );

    const para = previewRoot.querySelector("p")!;
    para.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(postSpy).toHaveBeenCalledWith(
      {
        scope: PAGED_PREVIEW_MESSAGE_SCOPE,
        type: "double-click-source",
        textSnippet: "普通段落文本"
      },
      window.location.origin
    );

    // 4. Ctrl + Wheel 转发缩放意图
    const wheelEvt = new Event("wheel", {
      bubbles: true,
      cancelable: true
    });
    Object.assign(wheelEvt, { ctrlKey: true, deltaY: -120 });
    document.dispatchEvent(wheelEvt);
    expect(postSpy).toHaveBeenCalledWith(
      {
        scope: PAGED_PREVIEW_MESSAGE_SCOPE,
        type: "zoom-wheel",
        deltaY: -120
      },
      window.location.origin
    );
  });

  it("支持 Mermaid/ECharts/普通图片右键菜单提取以及文件拖拽跨帧转发", () => {
    const svgUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40"></svg>'
    )}`;
    previewRoot.innerHTML = `
      <div data-paging-document="true">
        <figure>
          <div class="mermaid"><svg xmlns="http://www.w3.org/2000/svg" width="60" height="30"></svg></div>
          <figcaption>图 1 流程</figcaption>
        </figure>
        <div class="md-echarts" aria-label="柱状图"><img src="${svgUri}" alt="chart" /></div>
        <img src="https://example.com/photo.png" alt="示例照片" />
      </div>
    `;

    // 右键 Mermaid
    previewRoot
      .querySelector(".mermaid svg")!
      .dispatchEvent(
        new MouseEvent("contextmenu", {
          clientX: 120,
          clientY: 220,
          bubbles: true,
          cancelable: true
        })
      );
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        scope: PAGED_PREVIEW_MESSAGE_SCOPE,
        type: "media-context-menu",
        kind: "mermaid",
        fenceIndex: 0,
        title: "图 1 流程",
        clientX: 120,
        clientY: 220
      }),
      window.location.origin
    );

    // 右键 ECharts（data:image/svg+xml 解码）
    previewRoot
      .querySelector(".md-echarts img")!
      .dispatchEvent(
        new MouseEvent("contextmenu", {
          clientX: 300,
          clientY: 400,
          bubbles: true,
          cancelable: true
        })
      );
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        scope: PAGED_PREVIEW_MESSAGE_SCOPE,
        type: "media-context-menu",
        kind: "echarts",
        title: "柱状图",
        svgMarkup: expect.stringContaining("<svg")
      }),
      window.location.origin
    );

    // 右键普通正文图片
    previewRoot
      .querySelector('img[alt="示例照片"]')!
      .dispatchEvent(
        new MouseEvent("contextmenu", {
          clientX: 50,
          clientY: 80,
          bubbles: true,
          cancelable: true
        })
      );
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        scope: PAGED_PREVIEW_MESSAGE_SCOPE,
        type: "media-context-menu",
        kind: "image",
        alt: "示例照片",
        src: "https://example.com/photo.png"
      }),
      window.location.origin
    );

    // 拖拽文件跨 iframe 转发
    const mdFile = new File(["# Hi"], "note.md", { type: "text/markdown" });
    const dataTransfer = {
      types: ["Files"],
      items: [{ kind: "file" }],
      files: [mdFile],
      dropEffect: "none"
    } as unknown as DataTransfer;

    const enterEvt = new Event("dragenter", { bubbles: true, cancelable: true });
    Object.defineProperty(enterEvt, "dataTransfer", { value: dataTransfer });
    window.dispatchEvent(enterEvt);
    expect(postSpy).toHaveBeenCalledWith(
      { scope: PAGED_PREVIEW_MESSAGE_SCOPE, type: "file-drag-enter", itemCount: 1 },
      window.location.origin
    );

    const dropEvt = new Event("drop", { bubbles: true, cancelable: true });
    Object.defineProperty(dropEvt, "dataTransfer", { value: dataTransfer });
    window.dispatchEvent(dropEvt);
    expect(postSpy).toHaveBeenCalledWith(
      { scope: PAGED_PREVIEW_MESSAGE_SCOPE, type: "file-drop", files: [mdFile] },
      window.location.origin
    );
  });

  it("处理 Escape 关闭浮层、dragover/dragleave 越界转发及双击正文定位", () => {
    postSpy.mockClear();

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(postSpy).toHaveBeenCalledWith(
      { scope: PAGED_PREVIEW_MESSAGE_SCOPE, type: "dismiss-overlays" },
      window.location.origin
    );

    const dataTransfer = {
      types: ["Files"],
      items: [{ kind: "file" }],
      files: [],
      dropEffect: "none"
    } as unknown as DataTransfer;
    const overEvt = new Event("dragover", { bubbles: true, cancelable: true });
    Object.defineProperty(overEvt, "dataTransfer", { value: dataTransfer });
    window.dispatchEvent(overEvt);
    expect(dataTransfer.dropEffect).toBe("copy");

    const leaveEvt = new MouseEvent("dragleave", {
      bubbles: true,
      cancelable: true,
      clientX: -10,
      clientY: 10
    });
    window.dispatchEvent(leaveEvt);
    expect(postSpy).toHaveBeenCalledWith(
      { scope: PAGED_PREVIEW_MESSAGE_SCOPE, type: "file-drag-leave" },
      window.location.origin
    );

    previewRoot.innerHTML = '<article id="write"><h2>章节标题</h2><p>正文段落</p></article>';
    const heading = previewRoot.querySelector("h2")!;
    heading.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        scope: PAGED_PREVIEW_MESSAGE_SCOPE,
        type: "double-click-source",
        textSnippet: "章节标题"
      }),
      window.location.origin
    );
  });
});
