import { lookup } from "node:dns/promises";
import {
  MAXIMUM_IMAGE_BYTES,
  MAXIMUM_IMAGE_COUNT,
  MAXIMUM_REMOTE_REDIRECTS,
  MAXIMUM_TOTAL_IMAGE_BYTES,
  createSafeImageResolver,
  downloadRemoteImage as upstreamDownloadRemoteImage,
  normalizeAssetPath,
  type ImageResolutionResult,
  type LoadedImage,
  type RemoteImagePolicy
} from "@tidaltolabs/markdown-document/node";

export {
  MAXIMUM_IMAGE_BYTES,
  MAXIMUM_IMAGE_COUNT,
  MAXIMUM_REMOTE_REDIRECTS,
  MAXIMUM_TOTAL_IMAGE_BYTES,
  type LoadedImage
};

export const REMOTE_IMAGE_TIMEOUT_MS = 10_000;

export interface MarkdownImageResource {
  path: string;
  contentType?: string;
  data: string;
}

export interface ImageResolutionContext {
  localRoot?: string;
  allowUnrestrictedLocalFiles?: boolean;
}

export type ResolvedMarkdownImages = ImageResolutionResult;

export interface ImageResourceResolverOptions {
  remoteLoader?: (url: string) => Promise<LoadedImage>;
}

const DEFAULT_REMOTE_POLICY: RemoteImagePolicy = {
  enabled: true,
  allowlist: "*",
  allowPrivateIp: false,
  timeoutMs: REMOTE_IMAGE_TIMEOUT_MS
};

/** 规范化并校验相对文档素材路径（委派至 `@tidaltolabs/markdown-document/node`）。 */
export function normalizeDocumentAssetPath(source: string): string {
  return normalizeAssetPath(source);
}

/** 安全抓取远程图片（默认启用私网/DNS 重绑定防护，兼容桌面端 2/3 参调用签名）。 */
export async function downloadRemoteImage(
  source: string,
  fetcher: typeof fetch = fetch,
  dnsLookup: typeof lookup = lookup
): Promise<LoadedImage> {
  return upstreamDownloadRemoteImage(
    source,
    DEFAULT_REMOTE_POLICY,
    fetcher,
    dnsLookup
  );
}

/**
 * 创建受控图片资源解析器（薄适配层，委派至 `@tidaltolabs/markdown-document/node` `createSafeImageResolver`）。
 * 支持桌面离线端按次传入 `{ localRoot, allowUnrestrictedLocalFiles }`，单实例跨文档复用远程缓存。
 */
export function createImageResourceResolver(
  options: ImageResourceResolverOptions = {}
) {
  const resolver = createSafeImageResolver({
    policy: DEFAULT_REMOTE_POLICY,
    ...(options.remoteLoader
      ? { remoteLoader: (url: string) => options.remoteLoader!(url) }
      : {})
  });

  return function resolve(
    markdown: string,
    resources: unknown,
    context: ImageResolutionContext = {}
  ): Promise<ResolvedMarkdownImages> {
    return resolver(markdown, resources, {
      ...(context.localRoot !== undefined
        ? { localRoot: context.localRoot }
        : {}),
      ...(context.allowUnrestrictedLocalFiles !== undefined
        ? { allowUnrestrictedLocalFiles: context.allowUnrestrictedLocalFiles }
        : {})
    });
  };
}
