import { ContentBlockRegistry } from "@tidaltolabs/paging-engine/content-blocks";
import { createImageContentBlock } from "@tidaltolabs/markdown-paging";
import { createEChartsContentBlock } from "@tidaltolabs/markdown-paging-echarts";
import { createMermaidContentBlock } from "@tidaltolabs/markdown-paging-mermaid";

export { createImageContentBlock, createEChartsContentBlock, createMermaidContentBlock };

export function createMorphDocContentBlockRegistry() {
  const registry = new ContentBlockRegistry();
  registry.register(createMermaidContentBlock());
  registry.register(createEChartsContentBlock());
  registry.register(createImageContentBlock());
  return registry;
}
