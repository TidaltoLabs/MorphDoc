import {
  getPaperDimensionsMm,
  lengthToMillimeters,
  type ExportConfig,
  type FooterConfig
} from "@tidaltolabs/markdown-document/config";
import type { UiExportSettings } from "@tidaltolabs/morphdoc-ui";

const FONT_FAMILY_PATTERN = /^[\p{L}\p{N}\s,"'-]+$/u;

function fitMarginPair(
  first: number,
  second: number,
  available: number
): readonly [number, number] {
  const total = first + second;
  if (total <= available || total === 0) {
    return [first, second];
  }
  const scale = available / total;
  const scaledFirst = Math.floor(first * scale * 10) / 10;
  return [scaledFirst, Math.floor((available - scaledFirst) * 10) / 10];
}

function sanitizeDecorationFont(next: string, fallback: string): string {
  const trimmed = next.trim();
  if (!trimmed || trimmed.length > 300 || !FONT_FAMILY_PATTERN.test(trimmed)) {
    return fallback;
  }
  return trimmed;
}

function sanitizeMermaidFont(next: string, fallback: string): string {
  const trimmed = next.trim();
  if (!trimmed || trimmed.length > 300) {
    return fallback;
  }
  return trimmed;
}

function resolveStartFrom(value: number, fallback: number): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(1, Math.trunc(value));
}

/**
 * 将引擎侧 `ExportConfig` 转换为 `@tidaltolabs/morphdoc-ui` 设置面板状态模型。
 *
 * @param config 当前导出配置
 * @returns 同构设置面板状态对象
 */
export function exportConfigToUiSettings(
  config: ExportConfig
): UiExportSettings {
  return {
    paperFormat: config.paper.format,
    orientation: config.paper.orientation,
    marginMode: config.paper.marginMode,
    margins: {
      top: config.paper.margins.top,
      right: config.paper.margins.right,
      bottom: config.paper.margins.bottom,
      left: config.paper.margins.left
    },
    pageDecorationsMode: config.pageDecorationsMode,
    header: {
      enabled: config.header.enabled,
      fontFamily: config.header.fontFamily,
      fontSize: config.header.fontSize,
      left: { ...config.header.left },
      center: { ...config.header.center },
      right: { ...config.header.right },
      showOnFirstPage: config.header.showOnFirstPage,
      showDivider: config.header.showDivider
    },
    footer: {
      enabled: config.footer.enabled,
      fontFamily: config.footer.fontFamily,
      fontSize: config.footer.fontSize,
      format: config.footer.format,
      alignment: config.footer.alignment,
      template: config.footer.template ?? "",
      startFrom: config.footer.startFrom,
      showOnFirstPage: config.footer.showOnFirstPage,
      showDivider: config.footer.showDivider
    },
    mermaid: {
      layout: config.mermaid.layout,
      look: config.mermaid.look,
      theme: config.mermaid.theme,
      fontFamily: config.mermaid.fontFamily
    },
    echarts: {
      defaultTheme: config.echartsTheme,
      exportFormat: config.echartsOutput
    }
  };
}

/**
 * 将设置面板改动回写至 `ExportConfig`，执行边距防重叠钳制及字体安全过滤。
 *
 * @param current 当前导出配置
 * @param next 更新后的界面设置状态
 * @returns 合规的新 `ExportConfig`
 */
export function applyUiSettingsToExportConfig(
  current: ExportConfig,
  next: UiExportSettings
): ExportConfig {
  const dimensions = getPaperDimensionsMm(
    next.paperFormat,
    next.orientation
  );
  const [left, right] = fitMarginPair(
    lengthToMillimeters(next.margins.left),
    lengthToMillimeters(next.margins.right),
    dimensions.width - 1
  );
  const [top, bottom] = fitMarginPair(
    lengthToMillimeters(next.margins.top),
    lengthToMillimeters(next.margins.bottom),
    dimensions.height - 1
  );

  const normalizedTemplate = next.footer.template.trim();
  const nextFooter: FooterConfig = {
    ...current.footer,
    enabled: next.footer.enabled,
    fontFamily: sanitizeDecorationFont(
      next.footer.fontFamily,
      current.footer.fontFamily
    ),
    fontSize: next.footer.fontSize,
    format: next.footer.format,
    alignment: next.footer.alignment,
    startFrom: resolveStartFrom(next.footer.startFrom, current.footer.startFrom),
    showOnFirstPage: next.footer.showOnFirstPage,
    showDivider: next.footer.showDivider,
    ...(normalizedTemplate || next.footer.format === "custom"
      ? { template: next.footer.template }
      : {})
  };

  return {
    ...current,
    paper: {
      ...current.paper,
      format: next.paperFormat,
      orientation: next.orientation,
      marginMode: next.marginMode,
      margins: {
        top: `${top}mm`,
        right: `${right}mm`,
        bottom: `${bottom}mm`,
        left: `${left}mm`
      }
    },
    pageDecorationsMode: next.pageDecorationsMode,
    header: {
      ...current.header,
      enabled: next.header.enabled,
      fontFamily: sanitizeDecorationFont(
        next.header.fontFamily,
        current.header.fontFamily
      ),
      fontSize: next.header.fontSize,
      left: { ...next.header.left },
      center: { ...next.header.center },
      right: { ...next.header.right },
      showOnFirstPage: next.header.showOnFirstPage,
      showDivider: next.header.showDivider
    },
    footer: nextFooter,
    mermaid: {
      ...current.mermaid,
      layout: next.mermaid.layout,
      look: next.mermaid.look,
      theme: next.mermaid.theme,
      fontFamily: sanitizeMermaidFont(
        next.mermaid.fontFamily,
        current.mermaid.fontFamily
      )
    },
    echartsOutput: next.echarts.exportFormat,
    echartsTheme: next.echarts.defaultTheme
  };
}
