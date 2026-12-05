import { ContentBlockRegistry } from "@tidaltolabs/paging-engine/content-blocks";
import { DEFAULT_ECHARTS_THEME } from "@tidaltolabs/morphdoc-core";
import { createImageContentBlock } from "@tidaltolabs/markdown-paging";
import { createEChartsContentBlock } from "@tidaltolabs/markdown-paging-echarts";
import { createMermaidContentBlock } from "@tidaltolabs/markdown-paging-mermaid";

export { createImageContentBlock, createEChartsContentBlock, createMermaidContentBlock };

function applyDocumentTheme(
  node: HTMLElement,
  definitionClass: string,
  theme: string
) {
  const definition = node.querySelector(`.${definitionClass}`);
  if (!definition?.textContent) {
    return;
  }
  let spec: unknown;
  try {
    spec = JSON.parse(definition.textContent);
  } catch {
    // 无效定义交由 ECharts 渲染器记录协议错误。
    return;
  }
  if (spec && typeof spec === "object" && "theme" in spec && spec.theme === "document") {
    definition.textContent = JSON.stringify({ ...spec, theme });
  }
}

function createDocumentEChartsContentBlock() {
  const extension = createEChartsContentBlock();
  return {
    ...extension,
    async load() {
      const [renderer, { echartsDomContract, listThemes }] = await Promise.all([
        extension.load(),
        import("@tidaltolabs/markdown-echarts")
      ]);
      const themes = new Set(listThemes().map(({ name }) => name));
      return {
        ...renderer,
        async render(...args: Parameters<typeof renderer.render>) {
          const [, nodes, configuration] = args;
          if (configuration && typeof configuration === "object" && "theme" in configuration) {
            const theme = configuration.theme;
            if (typeof theme === "string" && theme !== DEFAULT_ECHARTS_THEME &&
                theme !== "document" && themes.has(theme)) {
              // 改写测量容器里的语义主题名，使原生主题和预设统一经过库的解析。
              for (const node of nodes) {
                applyDocumentTheme(node, echartsDomContract.definitionClass, theme);
              }
            }
          }
          await renderer.render(...args);
        }
      };
    }
  };
}

export function createMorphDocContentBlockRegistry() {
  const registry = new ContentBlockRegistry();
  registry.register(createMermaidContentBlock());
  registry.register(createDocumentEChartsContentBlock());
  registry.register(createImageContentBlock());
  return registry;
}
