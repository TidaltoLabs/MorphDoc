import type { ExportConfig } from "@tidaltolabs/morphdoc-core";
import {
  calculateDiagramPageFit,
  fitDiagramsToPage,
  getPageContentDimensions,
  parseSvgViewBox,
  type DiagramDimensions,
  type DiagramPageFit
} from "./diagram-page-fit.js";

export type MermaidDimensions = DiagramDimensions;
export type MermaidPageFit = DiagramPageFit;
export {
  getPageContentDimensions,
  parseSvgViewBox
};
export const calculateMermaidPageFit = calculateDiagramPageFit;

export function fitOversizedMermaidToPage(
  container: ParentNode,
  config: ExportConfig
) {
  fitDiagramsToPage(container, config, {
    containerSelector: ".mermaid"
  });
}
