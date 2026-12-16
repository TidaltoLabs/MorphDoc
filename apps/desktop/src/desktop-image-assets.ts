import { randomUUID } from "node:crypto";
import { lstat, mkdir, realpath, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/** 允许剪贴板粘贴落盘的单张图片字节上限（8 MB，对齐 application-service） */
export const MAXIMUM_PASTED_IMAGE_BYTES = 8 * 1024 * 1024;
/** 允许写入系统剪贴板的 PNG 字节上限（24 MB） */
export const MAXIMUM_CLIPBOARD_PNG_BYTES = 24 * 1024 * 1024;
/** 允许导出另存为的高清图片文件字节上限（32 MB） */
export const MAXIMUM_EXPORT_IMAGE_ASSET_BYTES = 32 * 1024 * 1024;

/** 桌面端受支持的高清导出图片格式 */
export type DesktopImageAssetFormat = "png" | "svg" | "webp" | "jpeg";
export type PastedImageExtension = "png" | "jpg" | "webp" | "gif";

export interface SavePastedImageInput {
  fileName: string;
  mimeType: string;
  dataBase64: string;
}

export interface SaveImageAssetInput {
  fileName: string;
  format: DesktopImageAssetFormat;
  bytes: Uint8Array;
}

const SUPPORTED_PASTED_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif"
]);

const ASSET_FORMAT_FILTER_MAP: Record<
  DesktopImageAssetFormat,
  { filterName: string; extensions: string[]; primaryExtension: string }
> = {
  png: { filterName: "PNG 图片", extensions: ["png"], primaryExtension: "png" },
  svg: { filterName: "SVG 矢量图", extensions: ["svg"], primaryExtension: "svg" },
  webp: { filterName: "WebP 图片", extensions: ["webp"], primaryExtension: "webp" },
  jpeg: {
    filterName: "JPEG 图片",
    extensions: ["jpg", "jpeg"],
    primaryExtension: "jpg"
  }
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isContainedPath(root: string, candidate: string): boolean {
  const normalizedRoot =
    process.platform === "win32" ? root.toLowerCase() : root;
  const normalizedCandidate =
    process.platform === "win32" ? candidate.toLowerCase() : candidate;
  const rel = path.relative(normalizedRoot, normalizedCandidate);
  return (
    rel === "" ||
    (rel !== ".." && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel))
  );
}

/**
 * 校验前 8 字节是否为标准 PNG 文件头签名。
 */
export function hasValidPngSignature(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  );
}

/**
 * 通过文件头魔数识别图片真实格式，防止恶意伪造扩展名或 MIME 类型。
 */
export function detectImageExtensionFromBytes(
  bytes: Uint8Array
): PastedImageExtension | undefined {
  if (hasValidPngSignature(bytes)) {
    return "png";
  }
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "jpg";
  }
  if (bytes.length >= 12) {
    const riff = String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!);
    const webp = String.fromCharCode(bytes[8]!, bytes[9]!, bytes[10]!, bytes[11]!);
    if (riff === "RIFF" && webp === "WEBP") {
      return "webp";
    }
  }
  if (bytes.length >= 6) {
    const gifHeader = String.fromCharCode(
      bytes[0]!,
      bytes[1]!,
      bytes[2]!,
      bytes[3]!,
      bytes[4]!,
      bytes[5]!
    );
    if (gifHeader === "GIF87a" || gifHeader === "GIF89a") {
      return "gif";
    }
  }
  return undefined;
}

/**
 * 解析并严格校验剪贴板粘贴图片的 IPC 请求载荷。
 */
export function parseSavePastedImageInput(value: unknown): {
  extension: PastedImageExtension;
  bytes: Buffer;
} {
  if (!isRecord(value)) {
    throw new Error("粘贴图片参数无效");
  }
  const { mimeType, dataBase64 } = value;
  if (
    typeof mimeType !== "string" ||
    !SUPPORTED_PASTED_MIMES.has(mimeType.toLowerCase().trim())
  ) {
    throw new Error("暂仅支持粘贴 PNG、JPEG、WebP 或 GIF 图片");
  }
  const maxBase64Chars = Math.ceil((MAXIMUM_PASTED_IMAGE_BYTES * 4) / 3) + 32;
  if (
    typeof dataBase64 !== "string" ||
    dataBase64.length === 0 ||
    dataBase64.length > maxBase64Chars
  ) {
    throw new Error("粘贴图片数据为空或超出 8 MB 上限");
  }

  const normalizedBase64 = dataBase64.replace(/\s+/gu, "");
  if (
    normalizedBase64.length === 0 ||
    normalizedBase64.length % 4 === 1 ||
    !/^[A-Za-z0-9+/]*={0,2}$/u.test(normalizedBase64)
  ) {
    throw new Error("粘贴图片 Base64 编码无效");
  }
  const bytes = Buffer.from(normalizedBase64, "base64");
  if (bytes.byteLength === 0 || bytes.byteLength > MAXIMUM_PASTED_IMAGE_BYTES) {
    throw new Error("粘贴图片大小无效或超出 8 MB 上限");
  }

  const detectedExtension = detectImageExtensionFromBytes(bytes);
  if (!detectedExtension) {
    throw new Error("粘贴的图片内容与声明格式不符或不受支持");
  }

  return {
    extension: detectedExtension,
    bytes
  };
}

/**
 * 解析并校验写入桌面原生剪贴板的 PNG 字节流（同时检查 IHDR 块头及像素上限防膨胀攻击）。
 */
export function parseClipboardPngBytes(value: unknown): Buffer {
  if (
    !(value instanceof Uint8Array) ||
    value.byteLength === 0 ||
    value.byteLength > MAXIMUM_CLIPBOARD_PNG_BYTES
  ) {
    throw new Error("剪贴板图片参数无效或超出大小限制");
  }
  if (!hasValidPngSignature(value)) {
    throw new Error("仅支持将有效的 PNG 图像写入系统剪贴板");
  }
  if (value.byteLength < 24) {
    throw new Error("PNG 文件缺少标准 IHDR 信息头");
  }
  const chunkType = String.fromCharCode(
    value[12]!,
    value[13]!,
    value[14]!,
    value[15]!
  );
  if (chunkType !== "IHDR") {
    throw new Error("PNG 文件缺少标准 IHDR 信息头");
  }
  const view = new DataView(value.buffer, value.byteOffset, value.byteLength);
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (
    width < 1 ||
    height < 1 ||
    width > 16_384 ||
    height > 16_384 ||
    width * height > 67_108_864
  ) {
    throw new Error("PNG 像素尺寸超出桌面剪贴板安全上限");
  }
  return Buffer.from(value.buffer, value.byteOffset, value.byteLength);
}

/**
 * 解析并校验桌面端“另存为图片”IPC 请求载荷，返回安全的默认文件名与过滤器设置。
 */
export function parseSaveImageAssetInput(value: unknown): {
  suggestedFileName: string;
  format: DesktopImageAssetFormat;
  bytes: Uint8Array;
  filterName: string;
  extensions: string[];
} {
  if (!isRecord(value)) {
    throw new Error("图片导出参数无效");
  }
  const { fileName, format, bytes } = value;
  if (
    typeof format !== "string" ||
    !Object.hasOwn(ASSET_FORMAT_FILTER_MAP, format)
  ) {
    throw new Error("不支持的图片导出格式");
  }
  const typedFormat = format as DesktopImageAssetFormat;
  if (
    typeof fileName !== "string" ||
    fileName.trim().length === 0 ||
    fileName.length > 500
  ) {
    throw new Error("导出文件名无效");
  }
  if (
    !(bytes instanceof Uint8Array) ||
    bytes.byteLength === 0 ||
    bytes.byteLength > MAXIMUM_EXPORT_IMAGE_ASSET_BYTES
  ) {
    throw new Error("导出的图片内容为空或超出大小限制");
  }

  // 校验字节魔数/文本与声明的导出格式匹配，防止伪造后缀文件落盘
  if (typedFormat === "svg") {
    const snippet = Buffer.from(
      bytes.buffer,
      bytes.byteOffset,
      Math.min(bytes.byteLength, 2048)
    ).toString("utf8");
    if (!/<svg\b/iu.test(snippet)) {
      throw new Error("SVG 文件内容缺少有效的 <svg> 根节点");
    }
  } else {
    const detected = detectImageExtensionFromBytes(bytes);
    const expectedExt = typedFormat === "jpeg" ? "jpg" : typedFormat;
    if (detected !== expectedExt) {
      throw new Error(`图片二进制内容与声明格式（${typedFormat}）不匹配`);
    }
  }

  const meta = ASSET_FORMAT_FILTER_MAP[typedFormat];
  const rawBase = fileName.split(/[\\/]/u).at(-1) ?? "";
  const stem = rawBase
    .replace(/\.(png|svg|webp|jpe?g)$/iu, "")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/gu, "_")
    .replace(/[.\s]+$/gu, "")
    .trim();
  const suggestedFileName = `${stem || "chart-export"}.${meta.primaryExtension}`;

  return {
    suggestedFileName,
    format: typedFormat,
    bytes,
    filterName: meta.filterName,
    extensions: meta.extensions
  };
}

/**
 * 将粘贴图片安全落盘至当前已打开文档同级 `assets/` 目录，阻止符号链接越界并避免重名覆盖。
 */
export async function savePastedImageToDocumentAssets(
  documentRoot: string,
  bytes: Uint8Array,
  extension: PastedImageExtension,
  now = new Date()
): Promise<{ relativePath: string; targetPath: string }> {
  const realRoot = await realpath(documentRoot);
  const assetsDir = path.join(realRoot, "assets");
  // 若已存在符号链接形式的 assets 目录，mkdir 前立即阻断，防止写入外部位置
  try {
    const existingStats = await lstat(assetsDir);
    if (existingStats.isSymbolicLink() || !existingStats.isDirectory()) {
      throw new Error("目标图片资源目录包含非法符号链接越界或类型无效");
    }
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
      throw err;
    }
  }
  await mkdir(assetsDir, { recursive: true });

  const realAssetsDir = await realpath(assetsDir);
  if (!isContainedPath(realRoot, realAssetsDir)) {
    throw new Error("目标图片资源目录包含非法符号链接越界");
  }

  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    "-",
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds())
  ].join("");

  for (let attempt = 0; attempt < 500; attempt += 1) {
    const suffix = attempt === 0 ? "" : `-${attempt + 1}`;
    const fileName = `image-${stamp}${suffix}.${extension}`;
    const targetPath = path.join(realAssetsDir, fileName);
    if (!isContainedPath(realAssetsDir, targetPath)) {
      throw new Error("图片目标路径越界");
    }
    try {
      await writeFile(targetPath, bytes, { flag: "wx", mode: 0o600 });
      return {
        relativePath: `./assets/${fileName}`,
        targetPath
      };
    } catch (error) {
      if (
        error instanceof Error &&
        "code" in error &&
        (error as NodeJS.ErrnoException).code === "EEXIST"
      ) {
        continue;
      }
      throw error;
    }
  }

  throw new Error("同一秒内粘贴图片次数过多，无法分配唯一文件名");
}

/**
 * 规范化用户通过原生保存对话框选择的图片文件路径后缀。
 */
export function resolveDesktopImageAssetTargetPath(
  selectedPath: string,
  format: DesktopImageAssetFormat
): string {
  const meta = ASSET_FORMAT_FILTER_MAP[format];
  const lower = selectedPath.toLowerCase();
  if (meta.extensions.some((ext) => lower.endsWith(`.${ext}`))) {
    return selectedPath;
  }
  return `${selectedPath}.${meta.primaryExtension}`;
}

/**
 * 在同目录通过临时文件 + 原子重命名保存桌面端导出的高清图片文件。
 */
export async function saveDesktopImageAsset(
  selectedPath: string,
  format: DesktopImageAssetFormat,
  bytes: Uint8Array
): Promise<{ targetPath: string; fileName: string }> {
  if (!selectedPath || bytes.byteLength === 0) {
    throw new Error("图片保存参数无效");
  }
  const targetPath = resolveDesktopImageAssetTargetPath(selectedPath, format);
  const directory = path.dirname(targetPath);
  const tempPath = path.join(
    directory,
    `.${path.basename(targetPath)}.${process.pid}.${randomUUID()}.tmp`
  );
  try {
    await writeFile(tempPath, bytes, { flag: "wx", mode: 0o600 });
    await rename(tempPath, targetPath);
  } catch (error) {
    await rm(tempPath, { force: true }).catch(() => undefined);
    throw error;
  }
  return {
    targetPath,
    fileName: path.basename(targetPath)
  };
}
