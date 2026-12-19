import { dirname, join, resolve } from "node:path";
import { createRequire } from "node:module";
import {
  BUILTIN_THEME_IDS
} from "@tidaltolabs/markdown-themes";
import { getBuiltinThemesRoot } from "@tidaltolabs/markdown-themes/node";
import {
  DocumentThemeAssetForbiddenError,
  DocumentThemeAssetNotFoundError,
  UnsupportedDocumentThemeError,
  createDocumentThemeRegistry,
  type ResolvedThemeFontAsset
} from "@tidaltolabs/markdown-document/node";
import {
  MAXIMUM_DOCX_FONT_TOTAL_SOURCE_BYTES,
  type DocxFontFace,
  type ThemeManifest
} from "@tidaltolabs/markdown-docx/config";
import type { FontPackDiagnostic } from "@tidaltolabs/markdown-font-pack";

export interface ThemeRecord {
  manifest: ThemeManifest;
  directory: string;
  source: "bundled" | "local";
}

export type ThemeFontAsset = ResolvedThemeFontAsset;

export interface ThemeRegistryOptions {
  bundledRoot?: string;
  localRoot: string;
  onWarning?: (message: string) => void;
  cacheTtlMs?: number;
  createAssetUrl?: (themeId: string, assetPath: string) => string;
  fontPacks?: {
    roots: readonly string[];
    appVersion: string;
    cacheTtlMs?: number;
    preferredPackIds?: readonly string[];
    createAssetUrl?: (
      packId: string,
      packVersion: string,
      faceId: string,
      kind: "web" | "docx",
      sha256: string
    ) => string;
  };
}

export interface ThemeFontPackStatus {
  registryFingerprint: string;
  appliedFaces: Array<{
    family: string;
    weight: number;
    style: "normal" | "italic";
    packId: string;
    packVersion: string;
    faceId: string;
    webSha256: string;
    docxSha256: string;
  }>;
  diagnostics: FontPackDiagnostic[];
}

const ALLOWED_ASSET_EXTENSIONS = new Set([
  ".gif",
  ".jpeg",
  ".jpg",
  ".png",
  ".svg",
  ".ttf",
  ".webp",
  ".woff",
  ".woff2"
]);

const SHARED_THEME_ASSET_ID = "_shared";
const SHARED_FONT_CSS_PATH = "official-fonts/fonts.css";
const BUILTIN_DIR_ALIASES: Partial<Record<(typeof BUILTIN_THEME_IDS)[number], string>> = {
  "typora-github": "github",
  "typora-pixyll": "pixyll",
  "typora-whitey": "whitey"
};

const require = createRequire(import.meta.url);

const ENGINE_CODE_FONT_FACES: readonly DocxFontFace[] = [
  {
    family: "MorphDoc Mono",
    aliases: [
      "Cascadia Mono",
      "Cascadia Code",
      "Consolas",
      "Lucida Console",
      "SFMono-Regular",
      "Menlo",
      "Monaco",
      "Courier New",
      "Courier",
      "Source Code Pro",
      "JetBrains Mono"
    ],
    source: "fonts/morphdoc-mono.ttf",
    weight: 400,
    style: "normal",
    license: "OFL-1.1"
  },
  {
    family: "MorphDoc Mono",
    aliases: [
      "Cascadia Mono",
      "Cascadia Code",
      "Consolas",
      "Lucida Console",
      "SFMono-Regular",
      "Menlo",
      "Monaco",
      "Courier New",
      "Courier",
      "Source Code Pro",
      "JetBrains Mono"
    ],
    source: "fonts/morphdoc-mono-bold.ttf",
    weight: 700,
    style: "normal",
    license: "OFL-1.1"
  }
];

function isNotFoundError(error: unknown): boolean {
  return (
    error instanceof UnsupportedDocumentThemeError ||
    error instanceof DocumentThemeAssetNotFoundError
  );
}

/** 返回 15 套内置主题 ID 与其包内物理目录映射（供桌面打包脚本复用）。 */
export function getBuiltinThemeDirectories() {
  const root = getBuiltinThemesRoot();
  return BUILTIN_THEME_IDS.map((id) => {
    const dirName = BUILTIN_DIR_ALIASES[id] ?? id;
    return [id, join(root, dirName)] as const;
  });
}

/** 返回内置主题共享静态字体资源根目录（供桌面打包脚本复用）。 */
export function getBuiltinThemeSharedDirectory() {
  const stylesheet = require.resolve(
    `@tidaltolabs/markdown-theme-assets/${SHARED_FONT_CSS_PATH}`
  );
  return resolve(dirname(stylesheet), "..");
}

function encodeAssetPath(assetPath: string) {
  return assetPath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/**
 * 创建文档主题注册表（薄适配层，委派至 `@tidaltolabs/markdown-document/node` `createDocumentThemeRegistry`）。
 */
export function createThemeRegistry(options: ThemeRegistryOptions) {
  const cacheTtlMs = options.cacheTtlMs ?? 1_000;
  if (!Number.isFinite(cacheTtlMs) || cacheTtlMs < 0) {
    throw new Error("主题缓存有效期必须是非负有限数值");
  }
  const fontPackCacheTtlMs = options.fontPacks?.cacheTtlMs ?? 5 * 60_000;
  if (!Number.isFinite(fontPackCacheTtlMs) || fontPackCacheTtlMs < 0) {
    throw new Error("字体包缓存有效期必须是非负有限数值");
  }

  const sharedAssetsRoot = options.bundledRoot
    ? resolve(options.bundledRoot, SHARED_THEME_ASSET_ID)
    : getBuiltinThemeSharedDirectory();

  const defaultAssetUrl =
    options.createAssetUrl ??
    ((themeId: string, assetPath: string) =>
      `/api/themes/${encodeURIComponent(themeId)}/assets/${encodeAssetPath(assetPath)}`);

  const customFontPackUrl = options.fontPacks?.createAssetUrl;
  const defaultFontPackUrl = ({
    pack,
    face
  }: {
    pack: { id: string; version: string };
    face: { id: string; web: { sha256: string } };
  }) =>
    customFontPackUrl
      ? customFontPackUrl(pack.id, pack.version, face.id, "web", face.web.sha256)
      : `/api/font-packs/${encodeURIComponent(pack.id)}/${encodeURIComponent(
          pack.version
        )}/${encodeURIComponent(face.id)}/web?v=${face.web.sha256}`;

  const registry = createDocumentThemeRegistry({
    ...(options.bundledRoot ? { bundledRoot: options.bundledRoot } : {}),
    localThemesDir: options.localRoot,
    allowLocalOverride: false,
    sharedAssetsRoot,
    extraCodeFontFaces: ENGINE_CODE_FONT_FACES,
    defaultAssetUrl,
    defaultFontPackUrl,
    cacheTtlMs,
    fontPackCacheTtlMs,
    allowedAssetExtensions: ALLOWED_ASSET_EXTENSIONS,
    ...(options.fontPacks
      ? {
          fontPackRoots: options.fontPacks.roots,
          fontPackAppVersion: options.fontPacks.appVersion,
          ...(options.fontPacks.preferredPackIds
            ? { preferredPackIds: options.fontPacks.preferredPackIds }
            : {})
        }
      : {}),
    ...(options.onWarning ? { onWarning: options.onWarning } : {})
  });

  function toThemeRecord(record: {
    manifest: unknown;
    directory: string;
    source: "bundled" | "local";
  }): ThemeRecord {
    return {
      manifest: record.manifest as ThemeManifest,
      directory: record.directory,
      source: record.source
    };
  }

  async function list(): Promise<ThemeRecord[]> {
    const summaries = await registry.listThemes();
    const records = await Promise.all(
      summaries.map((summary) => registry.getTheme(summary.id))
    );
    return records.map(toThemeRecord);
  }

  async function get(themeId: string): Promise<ThemeRecord | undefined> {
    try {
      return toThemeRecord(await registry.getTheme(themeId));
    } catch (error) {
      if (isNotFoundError(error)) {
        return undefined;
      }
      throw error;
    }
  }

  async function getCss(themeId: string): Promise<string | undefined> {
    try {
      const bundle = await registry.resolveThemeBundle(themeId, {
        assetUrl: defaultAssetUrl,
        fontPackUrl: defaultFontPackUrl
      });
      return bundle.css;
    } catch (error) {
      if (isNotFoundError(error)) {
        return undefined;
      }
      throw error;
    }
  }

  async function getFontPackAsset(
    packId: string,
    packVersion: string,
    faceId: string,
    kind: "web" | "docx"
  ) {
    try {
      return await registry.readFontPackAsset(packId, packVersion, faceId, kind);
    } catch (error) {
      if (isNotFoundError(error)) {
        return undefined;
      }
      throw error;
    }
  }

  async function getFontPackStatus(
    themeId: string
  ): Promise<ThemeFontPackStatus | undefined> {
    try {
      return await registry.getFontPackStatus(themeId);
    } catch (error) {
      if (isNotFoundError(error)) {
        return undefined;
      }
      throw error;
    }
  }

  async function getAsset(themeId: string, assetPath: string) {
    try {
      const asset = await registry.readThemeStaticAsset(themeId, assetPath);
      return {
        contentType: asset.contentType,
        content: asset.content
      };
    } catch (error) {
      if (error instanceof DocumentThemeAssetForbiddenError) {
        throw error;
      }
      if (isNotFoundError(error)) {
        return undefined;
      }
      throw error;
    }
  }

  async function getDocxFonts(
    themeId: string
  ): Promise<ThemeFontAsset[] | undefined> {
    try {
      return await registry.readThemeFontAssets(themeId, {
        maxTotalBytes: MAXIMUM_DOCX_FONT_TOTAL_SOURCE_BYTES
      });
    } catch (error) {
      if (error instanceof DocumentThemeAssetForbiddenError) {
        throw error;
      }
      if (isNotFoundError(error)) {
        return undefined;
      }
      throw error;
    }
  }

  return {
    get,
    getAsset,
    getCss,
    getDocxFonts,
    getFontPackAsset,
    getFontPackStatus,
    invalidate: () => registry.invalidateCaches(),
    list
  };
}
