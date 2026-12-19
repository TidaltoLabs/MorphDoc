import {
  DocxThemeTokenCoordinator,
  type DocxThemeStyleCaptureAdapter,
  type PreparedDocxThemeTokens
} from "@tidaltolabs/markdown-docx/theme";
import { SHARED_HIGHLIGHT_CSS } from "@tidaltolabs/markdown-document/browser";
import type { PreparedDocxExport } from "./application-service.js";

export type { PreparedDocxThemeTokens };

export interface DocxThemeTokenProvider {
  prepare(
    prepared: PreparedDocxExport,
    signal?: AbortSignal
  ): Promise<PreparedDocxThemeTokens>;
}

/**
 * DOCX 主题样式令牌服务（薄适配层，委派至 `@tidaltolabs/markdown-docx/theme` `DocxThemeTokenCoordinator`）。
 */
export class DocxThemeTokenService implements DocxThemeTokenProvider {
  private readonly coordinator: DocxThemeTokenCoordinator;

  constructor(adapter: DocxThemeStyleCaptureAdapter) {
    this.coordinator = new DocxThemeTokenCoordinator(adapter, {
      defaultSharedHighlightCss: SHARED_HIGHLIGHT_CSS
    });
  }

  prepare(
    prepared: PreparedDocxExport,
    signal?: AbortSignal
  ): Promise<PreparedDocxThemeTokens> {
    return this.coordinator.prepare({
      themeManifest: prepared.theme.manifest,
      themeCss: prepared.theme.css,
      ...(signal ? { signal } : {})
    });
  }

  invalidate(themeId?: string) {
    this.coordinator.invalidate(themeId);
  }
}
