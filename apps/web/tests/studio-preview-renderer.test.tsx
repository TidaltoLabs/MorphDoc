// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StudioLivePreview } from "../src/studio-preview-renderer";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const {
  mockMermaidInitialize,
  mockMermaidRender,
  mockRenderStandaloneECharts,
  mockValidateMermaidCode,
  mockValidateEChartsYaml
} = vi.hoisted(() => ({
  mockMermaidInitialize: vi.fn(),
  mockMermaidRender: vi.fn(),
  mockRenderStandaloneECharts: vi.fn(),
  mockValidateMermaidCode: vi.fn(),
  mockValidateEChartsYaml: vi.fn()
}));

vi.mock("@tidaltolabs/markdown-document/browser", () => ({
  createMermaidLoader: () => async () => ({
    initialize: mockMermaidInitialize,
    render: mockMermaidRender
  }),
  resolveMermaidLayout: (_code: string, layout?: string) => layout ?? "dagre",
  sanitizeMermaidSource: (code: string) => code.trim()
}));

vi.mock("@tidaltolabs/markdown-echarts/browser", () => ({
  renderStandaloneECharts: mockRenderStandaloneECharts
}));

vi.mock("../src/application-backend", () => ({
  validateMermaidCode: mockValidateMermaidCode,
  validateEChartsYaml: mockValidateEChartsYaml
}));

describe("StudioLivePreview 渲染分支与报错去重回归", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    mockMermaidInitialize.mockReset();
    mockMermaidRender.mockReset();
    mockRenderStandaloneECharts.mockReset();
    mockValidateMermaidCode.mockReset();
    mockValidateEChartsYaml.mockReset();
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:mock-studio-svg");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("front-matter 返回 null；math 区分有效公式、无诊断回调完整错误与带回调简洁提示", () => {
    const onDiagnostics = vi.fn();
    act(() => {
      root.render(
        <StudioLivePreview
          context={{ kind: "front-matter", code: "title: a" }}
          onDiagnosticsChange={onDiagnostics}
        />
      );
    });
    expect(container.innerHTML).toBe("");
    expect(onDiagnostics).toHaveBeenCalledWith([]);

    // 有效公式
    act(() => {
      root.render(
        <StudioLivePreview
          context={{ kind: "math", code: "E = mc^2", mathMode: "block" }}
          onDiagnosticsChange={onDiagnostics}
        />
      );
    });
    expect(container.querySelector(".studio-live-preview__math")?.innerHTML).toContain(
      "katex"
    );

    // 错公式 + 有 onDiagnosticsChange：顶部收详细错误，下方显示单行提示
    act(() => {
      root.render(
        <StudioLivePreview
          context={{ kind: "math", code: "\\invalidcommand{", mathMode: "inline" }}
          onDiagnosticsChange={onDiagnostics}
        />
      );
    });
    expect(container.querySelector(".studio-live-preview__error")?.textContent).toBe(
      "语法解析失败，请根据上方诊断提示修正公式后自动刷新预览"
    );

    // 错公式 + 无 onDiagnosticsChange：下方直接显示原始错误
    act(() => {
      root.render(
        <StudioLivePreview
          context={{ kind: "math", code: "\\frac{1}", mathMode: "block" }}
        />
      );
    });
    expect(container.querySelector(".studio-live-preview__error")?.textContent).not.toBe(
      ""
    );
  });

  it("mermaid 分支支持渲染成功并导出 SVG，以及校验失败去重", async () => {
    const onDiagnostics = vi.fn();
    const onRenderedSvg = vi.fn();

    mockValidateMermaidCode.mockResolvedValueOnce({ valid: true, errors: [], warnings: [] });
    mockMermaidRender.mockResolvedValueOnce({
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"></svg>'
    });

    act(() => {
      root.render(
        <StudioLivePreview
          context={{
            kind: "mermaid",
            code: "flowchart LR\nA-->B",
            mermaidLayout: "elk"
          }}
          mermaidTheme="default"
          onDiagnosticsChange={onDiagnostics}
          onRenderedSvgChange={onRenderedSvg}
        />
      );
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(260);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockMermaidInitialize).toHaveBeenCalledWith(
      expect.objectContaining({ layout: "elk" })
    );
    expect(
      container.querySelector<HTMLImageElement>("img.studio-live-preview__img")?.src
    ).toBe("blob:mock-studio-svg");
    expect(onRenderedSvg).toHaveBeenCalledWith(expect.stringContaining("<svg"));

    // Mermaid 渲染与校验同时报错去重
    mockValidateMermaidCode.mockResolvedValueOnce({
      valid: false,
      errors: ["Parse error at line 1"]
    });
    mockMermaidRender.mockRejectedValueOnce(new Error("Parse error at line 1"));

    act(() => {
      root.render(
        <StudioLivePreview
          context={{ kind: "mermaid", code: "bad mermaid", mermaidLayout: "dagre" }}
          onDiagnosticsChange={onDiagnostics}
          onRenderedSvgChange={onRenderedSvg}
        />
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(260);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onDiagnostics).toHaveBeenLastCalledWith(["Parse error at line 1"]);
    expect(container.querySelector(".studio-live-preview__error")?.textContent).toBe(
      "语法解析失败，请根据上方诊断提示修正代码后自动刷新预览"
    );
  });

  it("echarts 分支覆盖空代码、渲染成功及多源 YAML 错误去重", async () => {
    const onDiagnostics = vi.fn();
    const onRenderedSvg = vi.fn();

    act(() => {
      root.render(
        <StudioLivePreview
          context={{ kind: "echarts", code: "   " }}
          onDiagnosticsChange={onDiagnostics}
        />
      );
    });
    expect(container.querySelector(".studio-live-preview__error")?.textContent).toBe(
      "请输入 ECharts YAML 配置"
    );

    mockValidateEChartsYaml.mockResolvedValueOnce({ valid: true, errors: [] });
    mockRenderStandaloneECharts.mockResolvedValueOnce({
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"></svg>'
    });

    act(() => {
      root.render(
        <StudioLivePreview
          context={{
            kind: "echarts",
            code: "option:\n  series:\n    - type: bar",
            echartsTheme: "editorial"
          }}
          onDiagnosticsChange={onDiagnostics}
          onRenderedSvgChange={onRenderedSvg}
        />
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(260);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onRenderedSvg).toHaveBeenCalledWith(expect.stringContaining("640"));

    // 同源不同排版错误文本自动合并为一条
    mockValidateEChartsYaml.mockResolvedValueOnce({
      valid: false,
      errors: ["Flow map error ; Missing series"]
    });
    mockRenderStandaloneECharts.mockRejectedValueOnce(
      new Error("Flow map error\n;\nMissing series")
    );
    act(() => {
      root.render(
        <StudioLivePreview
          context={{ kind: "echarts", code: "{{{broken" }}
          onDiagnosticsChange={onDiagnostics}
          onRenderedSvgChange={onRenderedSvg}
        />
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(260);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(onDiagnostics).toHaveBeenLastCalledWith([
      "Flow map error ; Missing series"
    ]);
  });
});
