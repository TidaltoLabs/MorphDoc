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
  /** 可选覆盖默认远程图片安全策略（供服务端按配置收紧 SSRF/白名单） */
  remotePolicy?: Partial<RemoteImagePolicy> | undefined;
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
 * 创建受控图片资源解析器（薄适配层，委派至 `@tidaltolabs/markdown-document@0.9.0/node` `createSafeImageResolver`）。
 * 上游已原生合并 HTML `<img>`/`<picture>`/`<video poster>`（含缩进 HTML 表格与折叠块）图片提取，
 * 统一复用 SSRF、魔数校验、SVG 清洗与路径边界防护。
 */
export function createImageResourceResolver(
  options: ImageResourceResolverOptions = {}
) {
  const mergedPolicy: RemoteImagePolicy = {
    ...DEFAULT_REMOTE_POLICY,
    ...options.remotePolicy
  };
  const resolver = createSafeImageResolver({
    policy: mergedPolicy,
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
