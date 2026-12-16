/**
 * M04 四类可视化工作室零依赖纯函数工具聚合入口：
 * 具体实现已按领域拆分至 `packages/ui/src/shell/studio/`，本文件保留向后兼容重导出。
 */

export {
  DEFAULT_ECHARTS_TEMPLATES,
  ECHARTS_HEIGHT_OPTIONS,
  ECHARTS_THEME_OPTIONS,
  appendEChartsSampleSeries,
  inspectEChartsYaml,
  patchEChartsYaml,
  type EChartsInspectorState,
  type EChartsLegendPosition,
  type EChartsYamlPatch,
  type StudioTemplateItem
} from "./studio/echarts-yaml";

export {
  DEFAULT_MERMAID_TEMPLATES,
  MERMAID_DIAGRAM_PALETTES,
  detectMermaidDiagramType,
  detectMermaidFlowchartDirection,
  setMermaidFlowchartDirection,
  type MermaidDiagramPalette,
  type MermaidDiagramType,
  type MermaidFlowchartDirection,
  type MermaidSnippetItem
} from "./studio/mermaid-helpers";

export {
  DEFAULT_MATH_SAMPLE,
  MATH_TOOL_GROUPS,
  type MathSnippetGroup,
  type MathToolGroupId
} from "./studio/math-snippets";
