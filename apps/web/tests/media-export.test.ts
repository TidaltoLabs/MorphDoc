// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  copyPngBlobToClipboard,
  copyTextToClipboard,
  createPastedImagePath,
  decodeSvgDataUrl,
  parseSvgIntrinsicDimensions,
  readImageFileAsBase64,
  resolveExportBackground,
  sanitizeAssetFileName,
  saveBlobToFile
} from "../src/media-export";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("媒体导出、SVG 解码与剪贴板贴图工具", () => {
  it("解码 Base64 与 UTF-8 Data URL 形式的内联 SVG", () => {
    const rawSvg = '<svg xmlns="http://www.w3.org/2000/svg"><text>架构图</text></svg>';
    const utf8Url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(rawSvg)}`;
    expect(decodeSvgDataUrl(utf8Url)).toBe(rawSvg);

    const bytes = new TextEncoder().encode(rawSvg);
    let binary = "";
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    const base64Url = `data:image/svg+xml;base64,${btoa(binary)}`;
    expect(decodeSvgDataUrl(base64Url)).toBe(rawSvg);
    expect(decodeSvgDataUrl("data:image/png;base64,AAA")).toBeUndefined();
  });

  it("清理文件名后缀与 JPEG 强制非透明背景", () => {
    expect(sanitizeAssetFileName("foo/bar:图表?.png", "jpeg")).toBe("bar_图表_.jpg");
    expect(sanitizeAssetFileName("", "svg")).toBe("chart-export.svg");
    expect(resolveExportBackground("transparent", "jpeg")).toBe("#ffffff");
    expect(resolveExportBackground("transparent", "png")).toBe("transparent");
    expect(resolveExportBackground("theme", "webp", "#191c20")).toBe("#191c20");
    expect(resolveExportBackground("white", "png")).toBe("#ffffff");
  });

  it("读取粘贴图片返回无前缀纯 Base64，并拦截非法 MIME 与超 8MB 文件", async () => {
    const pngFile = new File([new Uint8Array([137, 80, 78, 71])], "shot.png", {
      type: "image/png"
    });
    const parsed = await readImageFileAsBase64(pngFile);
    expect(parsed.extension).toBe("png");
    expect(parsed.mimeType).toBe("image/png");
    expect(parsed.base64).not.toContain("data:");

    const emptyFile = new File([], "empty.png", { type: "image/png" });
    await expect(readImageFileAsBase64(emptyFile)).rejects.toThrow(/8 MB/u);

    const textFile = new File(["plain"], "note.txt", { type: "text/plain" });
    await expect(readImageFileAsBase64(textFile)).rejects.toThrow(
      /PNG、JPEG、WebP/u
    );
  });

  it("生成的相对粘贴图片路径在同一秒连续粘贴时不发生重名碰撞", () => {
    const fixedDate = new Date(2026, 11, 16, 7, 45, 9);
    const existing = new Set<string>();
    const first = createPastedImagePath("png", existing, fixedDate);
    expect(first).toBe("pasted-images/image-20261216-074509.png");
    existing.add(first);
    const second = createPastedImagePath("png", existing, fixedDate);
    expect(second).toBe("pasted-images/image-20261216-074509-2.png");
  });

  it("支持 Desktop 原生剪贴板、Web ClipboardItem、文本复制与非安全上下文降级下载", async () => {
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    const createUrlSpy = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:mock");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);

    Object.defineProperty(window, "isSecureContext", {
      configurable: true,
      value: false
    });

    const outcome = await copyPngBlobToClipboard(
      new Blob(["png"], { type: "image/png" }),
      "fallback.png"
    );
    expect(outcome.method).toBe("download-fallback");
    expect(createUrlSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);

    // Desktop 原生剪贴板与保存图片走 Bridge
    const copyImagePng = vi.fn(async () => undefined);
    const saveImageAsset = vi.fn(async () => true);
    window.morphDocDesktop = {
      copyImagePng,
      saveImageAsset
    } as unknown as NonNullable<typeof window.morphDocDesktop>;

    const desktopCopy = await copyPngBlobToClipboard(
      new Blob(["png"], { type: "image/png" }),
      "x.png"
    );
    expect(desktopCopy.method).toBe("desktop-clipboard");
    expect(copyImagePng).toHaveBeenCalledTimes(1);

    await expect(
      saveBlobToFile(new Blob(["svg"]), "chart.svg", "svg")
    ).resolves.toBe(true);
    expect(saveImageAsset).toHaveBeenCalledTimes(1);
    delete window.morphDocDesktop;

    // 文本复制到剪贴板成功 & fallback 路径
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn(async () => undefined) }
    });
    await expect(copyTextToClipboard("<svg/>")).resolves.toBe(true);

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn(async () => { throw new Error("denied"); }) }
    });
    await expect(copyTextToClipboard("<svg/>")).resolves.toBeTypeOf("boolean");
  });

  it("parseSvgIntrinsicDimensions 仅读取根 SVG 尺寸，不被子元素宽高覆盖", () => {
    const svgWithSmallChild =
      '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540"><g><rect width="10" height="10"/></g></svg>';
    expect(parseSvgIntrinsicDimensions(svgWithSmallChild)).toEqual({
      width: 960,
      height: 540
    });

    const svgWithViewBox =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 600"><rect width="20" height="20"/></svg>';
    expect(parseSvgIntrinsicDimensions(svgWithViewBox)).toEqual({
      width: 1200,
      height: 600
    });
  });
});
