/**
 * M04 四类可视化工作室零依赖纯函数工具聚合入口：
 * ECharts / Mermaid / Front Matter 纯协议实现已收编至 `@tidaltolabs/*@0.8.2` 子路径，本文件保留向后兼容重导出。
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
} from "@tidaltolabs/markdown-echarts/studio";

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
} from "@tidaltolabs/markdown-mermaid/studio";

export {
  DEFAULT_MATH_SAMPLE,
  MATH_TOOL_GROUPS,
  type MathSnippetGroup,
  type MathToolGroupId
} from "./studio/math-snippets";
