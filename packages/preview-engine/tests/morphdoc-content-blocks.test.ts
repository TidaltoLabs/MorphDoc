// @vitest-environment happy-dom

import { defaultExportConfig } from "@tidaltolabs/morphdoc-core";
import { expect, it, vi } from "vitest";
import type { EChartsBlockRenderOutcome } from "@tidaltolabs/markdown-echarts/browser";
import type { MermaidConfig } from "mermaid";
import { collectContentBlockDiagnostics, ContentBlockRegistry } from "@tidaltolabs/paging-engine/content-blocks";
import { createEChartsContentBlock, createImageContentBlock, createMermaidContentBlock, createMorphDocContentBlockRegistry } from "../src/morphdoc-content-blocks.js";

it("Mermaid 的站点配置和整个渲染批次在两个实例之间保持隔离", async () => {
  let activeTheme = "";
  const rendered: Array<[string, string]> = [];
  const configurations: MermaidConfig[] = [];
  const engine = {
    initialize(configuration: MermaidConfig) {
      configurations.push(configuration);
      activeTheme = configuration.theme ?? "";
    },
    registerLayoutLoaders() {},
    async render() {
      const before = activeTheme;
      await Promise.resolve();
      rendered.push([before, activeTheme]);
      return { svg: "<svg viewBox='0 0 10 10'></svg>", diagramType: "flowchart-v2" };
    }
  };
  async function render(theme: "default" | "dark") {
    const root = document.createElement("section");
    root.innerHTML = "<div class='mermaid' data-mermaid-pending>graph TD; A-->B</div>".repeat(2);
    const registry = new ContentBlockRegistry();
    registry.register(createMermaidContentBlock(async () => engine));
    await registry.render(root, {
      target: "preview",
      width: 720,
      height: 960,
      configuration: { mermaid: { ...defaultExportConfig.mermaid, theme, securityLevel: "loose" } }
    });
    return collectContentBlockDiagnostics(root);
  }

  expect(await Promise.all([render("default"), render("dark")])).toEqual([[], []]);
  expect(rendered).toEqual([
    ["default", "default"], ["default", "default"], ["dark", "dark"], ["dark", "dark"]
  ]);
  for (const site of configurations) {
    expect(site).toMatchObject({
      securityLevel: "strict",
      secure: expect.arrayContaining(["securityLevel", "themeCSS"])
    });
  }
});

it("ECharts 只对跟随文档的图表应用已注册的默认主题", async () => {
  vi.doMock("@tidaltolabs/markdown-echarts/browser", () => ({
    async renderEChartsBlock(node: HTMLElement): Promise<EChartsBlockRenderOutcome> {
      node.removeAttribute("data-echarts-pending");
      return { element: node, outputMode: "inline-svg", success: true, durationMs: 1 };
    },
    freezeEChartsSvg() {
      return document.createElement("img");
    }
  }));

  try {
    const registry = createMorphDocContentBlockRegistry();
    const definitions = ['{"theme":"document","option":{}}', '{"theme":"light"}', "无效 JSON", "null", ""];
    async function render(theme?: string) {
      const root = document.createElement("section");
      for (const definition of definitions) {
        const chart = document.createElement("figure");
        chart.className = "md-echarts";
        chart.dataset.echartsPending = "true";
        const source = document.createElement("pre");
        source.className = "md-echarts-definition";
        source.textContent = definition;
        chart.append(source);
        root.append(chart);
      }
      await registry.render(root, {
        target: "preview", width: 720, height: 960,
        configuration: { echarts: { output: "svg", theme } }
      });
      return Array.from(root.querySelectorAll(".md-echarts-definition"), (node) => node.textContent);
    }

    expect(await Promise.all([render("editorial"), render("dark")])).toEqual([
      ['{"theme":"editorial","option":{}}', ...definitions.slice(1)],
      ['{"theme":"dark","option":{}}', ...definitions.slice(1)]
    ]);
    await expect(render()).resolves.toEqual(definitions);
    await expect(render("light")).resolves.toEqual(definitions);
    await expect(render("document")).resolves.toEqual(definitions);
    await expect(render("unknown")).resolves.toEqual(definitions);
  } finally {
    vi.doUnmock("@tidaltolabs/markdown-echarts/browser");
  }
});

it.each(["svg", "png"] as const)("ECharts %s 经同一适配器返回静态媒体", async (output) => {
  const root = document.createElement("section");
  root.innerHTML = '<figure class="md-echarts" data-echarts-pending><div class="md-echarts-host"></div></figure>';
  const registry = new ContentBlockRegistry();
  const expectedMode = output === "svg" ? "inline-svg" : "png-image";
  registry.register(createEChartsContentBlock(async () => ({
    async renderEChartsBlock(node, options): Promise<EChartsBlockRenderOutcome> {
      expect(options?.outputMode).toBe(expectedMode);
      node.removeAttribute("data-echarts-pending");
      node.querySelector(".md-echarts-host")!.innerHTML = output === "svg"
        ? '<svg viewBox="0 0 320 200"></svg>'
        : '<img class="md-echarts-png-image" width="1280" height="800">';
      return { element: node, outputMode: expectedMode, success: true, durationMs: 1 };
    },
    freezeEChartsSvg() {
      return document.createElement("img");
    }
  })));
  const options = { target: "pdf" as const, width: 720, height: 960, configuration: { echarts: { output } } };

  await registry.render(root, options);
  expect(collectContentBlockDiagnostics(root)).toEqual([]);
  const media = await registry.collectMedia(root, options);
  expect(media).toHaveLength(1);
  expect(media[0]?.item.sizingElement).toBe(root.querySelector(".md-echarts-host"));
  if (output === "svg") {
    expect(media[0]?.item.finalize?.()).toBe(root.querySelector(".md-echarts-host img"));
  } else {
    expect(media[0]?.item.visual).toBe(root.querySelector(".md-echarts-png-image"));
    expect(media[0]?.item.finalize).toBeUndefined();
  }
});

it("普通图片扩展区分独立插图和正文中的行内图片", async () => {
  const root = document.createElement("section");
  root.innerHTML = '<p><img alt="独立插图"></p><p>正文中的 <img alt="行内图片"> 保留原位置。</p>';
  for (const image of root.querySelectorAll("img")) {
    Object.defineProperties(image, { complete: { value: true }, naturalWidth: { value: 300 } });
  }
  const registry = new ContentBlockRegistry();
  registry.register(createImageContentBlock("img"));
  const options = { target: "preview" as const, width: 720, height: 960, configuration: {} };
  await registry.render(root, options);
  const media = await registry.collectMedia(root, options);
  expect(media).toHaveLength(2);
  expect(media[0]?.item.container).toBe(root.querySelector("p.md-document-image-block"));
  expect(media[1]?.item.container).toBeUndefined();
  expect(media[1]?.item.visual).toBe(root.querySelector('img[alt="行内图片"]'));
});
