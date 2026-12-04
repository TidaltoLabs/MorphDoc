import type { ExportConfig } from "@tidaltolabs/morphdoc-core";
import { fitDiagramsToPage } from "./diagram-page-fit.js";

export function fitOversizedEChartsToPage(
  container: ParentNode,
  config: ExportConfig
) {
  fitDiagramsToPage(container, config, {
    containerSelector: ".md-echarts",
    diagramSelector: ".md-echarts-host svg, .md-echarts-host img.md-echarts-png-image",
    resolvePageContent(figure, pageContent) {
      const host = figure.querySelector<HTMLElement>(
        ".md-echarts-host"
      );
      const figureHeight = figure.getBoundingClientRect().height;
      const hostHeight = host?.getBoundingClientRect().height ?? 0;
      const nonChartHeight = Math.max(
        0,
        figureHeight - hostHeight
      );
      return {
        width: pageContent.width,
        height: Math.max(0, pageContent.height - nonChartHeight)
      };
    },
    onFit(figure, fit) {
      const host = figure.querySelector<HTMLElement>(
        ".md-echarts-host"
      );
      if (!host) {
        return;
      }
      host.style.setProperty(
        "width",
        `${fit.width}px`,
        "important"
      );
      host.style.setProperty(
        "height",
        `${fit.height}px`,
        "important"
      );
      host.style.setProperty("margin-inline", "auto", "important");
      host.style.removeProperty("aspect-ratio");
    }
  });
}
