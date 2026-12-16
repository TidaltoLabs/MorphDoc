import type {
  AssetExportBackground,
  AssetExportFormat,
  AssetExportPresetId
} from "@tidaltolabs/morphdoc-ui";

/** 允许剪贴板粘贴的单张图片大小上限（与 `packages/application` 严格一致：8 MB） */
export const MAXIMUM_PASTED_IMAGE_BYTES = 8 * 1024 * 1024;
/** 允许单文档累积的最大图片数量 */
export const MAXIMUM_DOCUMENT_IMAGE_COUNT = 50;
/** 离屏画布导出单边物理像素保护上限（防止 OOM） */
const MAXIMUM_CANVAS_EDGE_PX = 8192;
/** 离屏画布导出总像素面积保护上限（8192 × 8192） */
const MAXIMUM_CANVAS_AREA_PX = 67_108_864;

const ALLOWED_IMAGE_MIME_TO_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif"
};

/**
 * 解析 `data:image/svg+xml` Data URL（支持 Base64 与 UTF-8/Percent 编码）还原为 SVG 源码。
 */
export function decodeSvgDataUrl(src: string): string | undefined {
  const trimmed = src.trim();
  const match = trimmed.match(/^data:image\/svg\+xml([^,]*),(.*)$/isu);
  if (!match) {
    return undefined;
  }
  const meta = (match[1] ?? "").toLowerCase();
  const data = match[2] ?? "";
  try {
    if (meta.includes(";base64")) {
      const binary = atob(data.replace(/\s+/gu, ""));
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new TextDecoder("utf-8").decode(bytes);
    }
    return decodeURIComponent(data);
  } catch {
    return undefined;
  }
}

/**
 * 清理导出文件名并补齐与导出格式匹配的扩展名。
 */
export function sanitizeAssetFileName(
  rawName: string,
  format: AssetExportFormat
): string {
  const stem = rawName
    .split(/[\\/]/u)
    .at(-1)
    ?.replace(/\.(png|svg|webp|jpe?g)$/iu, "")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/gu, "_")
    .replace(/[.\s]+$/gu, "")
    .trim();
  const extension = format === "jpeg" ? "jpg" : format;
  return `${stem || "chart-export"}.${extension}`;
}

/**
 * 解析导出背景色字符串（`jpeg` 格式自动禁选透明并回落为纯白底）。
 */
export function resolveExportBackground(
  background: AssetExportBackground,
  format: AssetExportFormat,
  themeBackgroundColor = "#fcfaf5"
): string {
  if (format === "jpeg" && background === "transparent") {
    return "#ffffff";
  }
  if (background === "transparent") {
    return "transparent";
  }
  if (background === "theme") {
    return themeBackgroundColor;
  }
  return "#ffffff";
}

export function parseSvgIntrinsicDimensions(svgText: string): {
  width: number;
  height: number;
} {
  let rootViewBox: string | null = null;
  let rootWidthAttr: string | null = null;
  let rootHeightAttr: string | null = null;

  if (typeof DOMParser !== "undefined") {
    try {
      const parsed = new DOMParser().parseFromString(svgText, "image/svg+xml");
      const root = parsed.documentElement;
      if (root && root.tagName.toLowerCase() === "svg") {
        rootViewBox = root.getAttribute("viewBox");
        rootWidthAttr = root.getAttribute("width");
        rootHeightAttr = root.getAttribute("height");
      }
    } catch {
      // 忽略解析异常并回落标签头读取
    }
  }

  if (rootViewBox === null && rootWidthAttr === null && rootHeightAttr === null) {
    const rootTagMatch = svgText.match(/<svg\b([^>]*)>/iu);
    const rootAttrs = rootTagMatch?.[1] ?? "";
    rootViewBox =
      rootAttrs.match(/\bviewBox\s*=\s*["']([^"']+)["']/iu)?.[1] ?? null;
    rootWidthAttr =
      rootAttrs.match(/\bwidth\s*=\s*["']([^"']+)["']/iu)?.[1] ?? null;
    rootHeightAttr =
      rootAttrs.match(/\bheight\s*=\s*["']([^"']+)["']/iu)?.[1] ?? null;
  }

  if (rootViewBox) {
    const viewBoxMatch = rootViewBox.match(
      /^\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)\s*$/u
    );
    if (viewBoxMatch) {
      const vbWidth = Number.parseFloat(viewBoxMatch[1] ?? "");
      const vbHeight = Number.parseFloat(viewBoxMatch[2] ?? "");
      if (
        Number.isFinite(vbWidth) &&
        vbWidth > 0 &&
        Number.isFinite(vbHeight) &&
        vbHeight > 0
      ) {
        return { width: vbWidth, height: vbHeight };
      }
    }
  }

  const parsePx = (raw: string | null) => {
    if (!raw) return Number.NaN;
    const matched = raw.trim().match(/^([\d.]+)(?:px)?$/iu);
    return matched ? Number.parseFloat(matched[1] ?? "") : Number.NaN;
  };
  const w = parsePx(rootWidthAttr);
  const h = parsePx(rootHeightAttr);
  if (Number.isFinite(w) && w > 0 && Number.isFinite(h) && h > 0) {
    return { width: w, height: h };
  }
  return { width: 800, height: 480 };
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("无法解码图片资源，可能受跨域限制"));
    img.src = src;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
          return;
        }
        reject(new Error("浏览器画布导出图片失败"));
      },
      mimeType,
      Math.max(0.1, Math.min(1, quality / 100))
    );
  });
}

/**
 * 将 SVG 源码在离屏 Canvas 上按指定倍率与边距极速栅格化为位图 Blob（用于一键复制 PNG 或离线高清导出）。
 */
export async function rasterizeSvgToBlob(
  svgText: string,
  options: {
    format: "png" | "webp" | "jpeg";
    scale: number;
    padding: number;
    background: AssetExportBackground;
    quality: number;
    themeBackgroundColor?: string | undefined;
    preset?: AssetExportPresetId | undefined;
  }
): Promise<Blob> {
  const { width, height } = parseSvgIntrinsicDimensions(svgText);
  const rawScale = Number.isFinite(options.scale) && options.scale > 0 ? options.scale : 2;
  const padding = Number.isFinite(options.padding) && options.padding >= 0 ? options.padding : 24;
  let logicalWidth = width + padding * 2;
  let logicalHeight = height + padding * 2;
  if (options.preset === "slide-16x9") {
    const slideRatio = 16 / 9;
    if (logicalWidth / Math.max(1, logicalHeight) < slideRatio) {
      logicalWidth = logicalHeight * slideRatio;
    } else {
      logicalHeight = logicalWidth / slideRatio;
    }
  }
  const drawX = (logicalWidth - width) / 2;
  const drawY = (logicalHeight - height) / 2;

  const areaScaleLimit = Math.sqrt(
    MAXIMUM_CANVAS_AREA_PX / Math.max(1, logicalWidth * logicalHeight)
  );
  const effectiveScale = Math.min(
    rawScale,
    MAXIMUM_CANVAS_EDGE_PX / Math.max(1, logicalWidth),
    MAXIMUM_CANVAS_EDGE_PX / Math.max(1, logicalHeight),
    areaScaleLimit
  );

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(logicalWidth * effectiveScale));
  canvas.height = Math.max(1, Math.round(logicalHeight * effectiveScale));
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("当前环境不支持 2D 画布导出");
  }

  const bg = resolveExportBackground(
    options.background,
    options.format,
    options.themeBackgroundColor
  );
  if (bg !== "transparent") {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  const svgBlob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
  const objectUrl = URL.createObjectURL(svgBlob);
  try {
    const img = await loadHtmlImage(objectUrl);
    ctx.scale(effectiveScale, effectiveScale);
    ctx.drawImage(img, drawX, drawY, width, height);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  const mimeType =
    options.format === "jpeg"
      ? "image/jpeg"
      : options.format === "webp"
        ? "image/webp"
        : "image/png";
  return canvasToBlob(canvas, mimeType, options.quality);
}

/**
 * 将普通图片 URL / Data URL 栅格化转换为目标位图 Blob（用于复制 PNG 或格式另存为）。
 */
export async function rasterizeImageUrlToBlob(
  imageSrc: string,
  options: {
    format: "png" | "webp" | "jpeg";
    quality: number;
    background?: AssetExportBackground;
  }
): Promise<Blob> {
  const svgMarkup = decodeSvgDataUrl(imageSrc);
  if (svgMarkup) {
    return rasterizeSvgToBlob(svgMarkup, {
      format: options.format,
      scale: 2,
      padding: 0,
      background: options.background ?? "transparent",
      quality: options.quality
    });
  }

  const img = await loadHtmlImage(imageSrc);
  const width = Math.max(1, img.naturalWidth || img.width || 800);
  const height = Math.max(1, img.naturalHeight || img.height || 600);
  const ratio = Math.min(
    1,
    MAXIMUM_CANVAS_EDGE_PX / width,
    MAXIMUM_CANVAS_EDGE_PX / height,
    Math.sqrt(MAXIMUM_CANVAS_AREA_PX / Math.max(1, width * height))
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("当前环境不支持 2D 画布导出");
  }
  const bg = resolveExportBackground(
    options.background ?? (options.format === "jpeg" ? "white" : "transparent"),
    options.format
  );
  if (bg !== "transparent") {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const mimeType =
    options.format === "jpeg"
      ? "image/jpeg"
      : options.format === "webp"
        ? "image/webp"
        : "image/png";
  return canvasToBlob(canvas, mimeType, options.quality);
}

/**
 * 将二进制图片或 SVG Blob 保存为本地文件（Desktop 走原生对话框，Web 触发浏览器下载）。
 */
export async function saveBlobToFile(
  blob: Blob,
  fileName: string,
  format: AssetExportFormat = "png"
): Promise<boolean> {
  if (window.morphDocDesktop?.saveImageAsset) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return window.morphDocDesktop.saveImageAsset({
      fileName,
      format,
      bytes
    });
  }

  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = fileName;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
  return true;
}

/**
 * 复制 PNG 位图至剪贴板：
 * - 桌面端优先 Electron 原生 `clipboard.writeImage`；
 * - Web 安全上下文优先 `navigator.clipboard.write(ClipboardItem)`；
 * - 非 HTTPS 内网或无权限环境自动降级触发文件下载，避免能力彻底失效。
 */
export async function copyPngBlobToClipboard(
  blob: Blob,
  fallbackFileName: string
): Promise<{
  method: "desktop-clipboard" | "web-clipboard" | "download-fallback";
}> {
  if (window.morphDocDesktop?.copyImagePng) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    await window.morphDocDesktop.copyImagePng(bytes);
    return { method: "desktop-clipboard" };
  }

  if (
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    typeof navigator.clipboard.write === "function" &&
    typeof ClipboardItem !== "undefined" &&
    (typeof window === "undefined" || window.isSecureContext !== false)
  ) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "image/png": blob
        })
      ]);
      return { method: "web-clipboard" };
    } catch {
      // 浏览器策略或内网非安全上下文拒绝剪贴板写入时回落文件下载
    }
  }

  await saveBlobToFile(blob, fallbackFileName, "png");
  return { method: "download-fallback" };
}

/**
 * 复制 SVG 等文本内容到剪贴板，带隐藏 `textarea` 回退策略。
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === "function"
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // 尝试 execCommand 兜底
    }
  }

  if (typeof document === "undefined") {
    return false;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "true");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  textarea.style.pointerEvents = "none";
  document.body.appendChild(textarea);
  textarea.select();
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  } finally {
    textarea.remove();
  }
  return copied;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

/**
 * 读取剪贴板粘贴的图片文件并校验格式与大小，返回不带 Data URL 前缀的纯 Base64 字符串。
 */
export async function readImageFileAsBase64(file: File): Promise<{
  base64: string;
  mimeType: string;
  extension: string;
}> {
  const mimeType = file.type.toLowerCase().trim();
  const extension = ALLOWED_IMAGE_MIME_TO_EXT[mimeType];
  if (!extension) {
    throw new Error("暂仅支持粘贴 PNG、JPEG、WebP 或 GIF 图片");
  }
  if (file.size <= 0 || file.size > MAXIMUM_PASTED_IMAGE_BYTES) {
    throw new Error("粘贴图片大小不能超过 8 MB");
  }
  const buffer = await file.arrayBuffer();
  return {
    base64: uint8ArrayToBase64(new Uint8Array(buffer)),
    mimeType,
    extension
  };
}

/**
 * 生成不与当前文档已有内存资源冲突的相对图片路径（格式：`pasted-images/image-YYYYMMDD-HHMMSS[-N].ext`）。
 */
export function createPastedImagePath(
  extension: string,
  existingPaths: ReadonlySet<string>,
  now = new Date()
): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  const stamp = [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    "-",
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds())
  ].join("");
  const ext = extension.replace(/^\./u, "") || "png";
  const basePath = `pasted-images/image-${stamp}.${ext}`;
  if (!existingPaths.has(basePath)) {
    return basePath;
  }
  let suffix = 2;
  while (existingPaths.has(`pasted-images/image-${stamp}-${suffix}.${ext}`)) {
    suffix += 1;
  }
  return `pasted-images/image-${stamp}-${suffix}.${ext}`;
}
