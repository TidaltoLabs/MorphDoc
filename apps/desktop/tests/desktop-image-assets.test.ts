import {
  access,
  mkdtemp,
  readdir,
  readFile,
  rm,
  symlink,
  writeFile
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  MAXIMUM_PASTED_IMAGE_BYTES,
  detectImageExtensionFromBytes,
  parseClipboardPngBytes,
  parseSaveImageAssetInput,
  parseSavePastedImageInput,
  resolveDesktopImageAssetTargetPath,
  saveDesktopImageAsset,
  savePastedImageToDocumentAssets
} from "../src/desktop-image-assets.js";
import { parseMarkdownRenderRequest } from "../src/application-contract.js";

const pngHeaderBytes = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x10, 0x00, 0x00, 0x00, 0x10
]);
const jpegHeaderBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
const webpHeaderBytes = Buffer.from("RIFF\x00\x00\x00\x00WEBP", "latin1");
const gifHeaderBytes = Buffer.from("GIF89a\x01\x00", "latin1");

let tempDirs: string[] = [];

async function createTempDir(prefix: string) {
  const dir = await mkdtemp(path.join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(
    tempDirs.map((dir) => rm(dir, { recursive: true, force: true }))
  );
  tempDirs = [];
});

describe("桌面图像资产校验与安全落盘", () => {
  it("通过文件头魔数准确识别受支持图片并拒绝伪装载荷", () => {
    expect(detectImageExtensionFromBytes(pngHeaderBytes)).toBe("png");
    expect(detectImageExtensionFromBytes(jpegHeaderBytes)).toBe("jpg");
    expect(detectImageExtensionFromBytes(webpHeaderBytes)).toBe("webp");
    expect(detectImageExtensionFromBytes(gifHeaderBytes)).toBe("gif");
    expect(detectImageExtensionFromBytes(Buffer.from("<script>"))).toBeUndefined();

    const parsed = parseSavePastedImageInput({
      fileName: "paste.png",
      mimeType: "image/png",
      dataBase64: Buffer.from(pngHeaderBytes).toString("base64")
    });
    expect(parsed.extension).toBe("png");
    expect(parsed.bytes).toEqual(Buffer.from(pngHeaderBytes));

    expect(() =>
      parseSavePastedImageInput({
        fileName: "fake.png",
        mimeType: "image/png",
        dataBase64: Buffer.from("not-an-image").toString("base64")
      })
    ).toThrow(/不符/u);

    expect(() =>
      parseSavePastedImageInput({
        fileName: "bad.svg",
        mimeType: "image/svg+xml",
        dataBase64: Buffer.from("<svg></svg>").toString("base64")
      })
    ).toThrow(/暂仅支持/u);

    const oversized = Buffer.alloc(MAXIMUM_PASTED_IMAGE_BYTES + 4);
    oversized.set(pngHeaderBytes, 0);
    expect(() =>
      parseSavePastedImageInput({
        fileName: "big.png",
        mimeType: "image/png",
        dataBase64: oversized.toString("base64")
      })
    ).toThrow(/8 MB/u);
  });

  it("在文档同级 assets/ 安全独占落盘并防止重名覆盖与符号链接越界", async () => {
    const docRoot = await createTempDir("morphdoc-desktop-assets-");
    const fixedDate = new Date(2026, 11, 16, 8, 15, 30);

    const first = await savePastedImageToDocumentAssets(
      docRoot,
      pngHeaderBytes,
      "png",
      fixedDate
    );
    expect(first.relativePath).toBe("./assets/image-20261216-081530.png");
    expect(await readFile(first.targetPath)).toEqual(Buffer.from(pngHeaderBytes));

    const second = await savePastedImageToDocumentAssets(
      docRoot,
      jpegHeaderBytes,
      "jpg",
      new Date(2026, 11, 16, 8, 15, 30)
    );
    expect(second.relativePath).toBe("./assets/image-20261216-081530.jpg");

    const collision = await savePastedImageToDocumentAssets(
      docRoot,
      pngHeaderBytes,
      "png",
      fixedDate
    );
    expect(collision.relativePath).toBe("./assets/image-20261216-081530-2.png");

    // 符号链接越界防护测试
    if (process.platform !== "win32") {
      const escapedRoot = await createTempDir("morphdoc-symlink-target-");
      const symlinkDocRoot = await createTempDir("morphdoc-symlink-doc-");
      await symlink(escapedRoot, path.join(symlinkDocRoot, "assets"));
      await expect(
        savePastedImageToDocumentAssets(
          symlinkDocRoot,
          pngHeaderBytes,
          "png",
          fixedDate
        )
      ).rejects.toThrow(/符号链接越界/u);
    }
  });

  it("校验系统剪贴板 PNG 签名及另存为图片载荷", () => {
    expect(parseClipboardPngBytes(pngHeaderBytes)).toEqual(
      Buffer.from(pngHeaderBytes)
    );
    expect(() =>
      parseClipboardPngBytes(Buffer.from("not-png"))
    ).toThrow(/有效的 PNG/u);
    expect(() => parseClipboardPngBytes(new Uint8Array())).toThrow(
      /参数无效/u
    );

    const parsedAsset = parseSaveImageAssetInput({
      fileName: "../图表/架构*图?.png",
      format: "jpeg",
      bytes: jpegHeaderBytes
    });
    expect(parsedAsset.suggestedFileName).toBe("架构_图_.jpg");
    expect(parsedAsset.filterName).toBe("JPEG 图片");
    expect(parsedAsset.extensions).toEqual(["jpg", "jpeg"]);

    expect(resolveDesktopImageAssetTargetPath("/tmp/chart", "webp")).toBe(
      "/tmp/chart.webp"
    );
    expect(
      resolveDesktopImageAssetTargetPath("/tmp/chart.JPEG", "jpeg")
    ).toBe("/tmp/chart.JPEG");
  });

  it("以临时文件 + 原子重命名保存图片资产且不留临时垃圾文件", async () => {
    const outDir = await createTempDir("morphdoc-save-asset-");
    const chosenPath = path.join(outDir, "exported-diagram");
    const saved = await saveDesktopImageAsset(chosenPath, "png", pngHeaderBytes);

    expect(saved.fileName).toBe("exported-diagram.png");
    await access(saved.targetPath);
    expect(await readFile(saved.targetPath)).toEqual(Buffer.from(pngHeaderBytes));
    const entries = await readdir(outDir);
    expect(entries).toEqual(["exported-diagram.png"]);
  });

  it("桌面应用渲染契约透传 includeCover 参数", () => {
    expect(
      parseMarkdownRenderRequest({
        markdown: "# 标题",
        language: "zh-CN",
        includeCover: true
      })
    ).toEqual({
      markdown: "# 标题",
      language: "zh-CN",
      resources: undefined,
      includeCover: true
    });
  });

  it("parseClipboardPngBytes 校检 PNG IHDR 块头及尺寸上限，parseSaveImageAssetInput 拒绝格式与字节魔数不符", () => {
    const nonIhdrPng = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x46, 0x41, 0x4b, 0x45,
      0x00, 0x00, 0x00, 0x10, 0x00, 0x00, 0x00, 0x10
    ]);
    expect(() => parseClipboardPngBytes(nonIhdrPng)).toThrow(/IHDR/u);

    const hugeIhdrPng = new Uint8Array(pngHeaderBytes);
    const view = new DataView(hugeIhdrPng.buffer);
    view.setUint32(16, 20_000);
    view.setUint32(20, 100);
    expect(() => parseClipboardPngBytes(hugeIhdrPng)).toThrow(/安全上限/u);

    expect(() =>
      parseSaveImageAssetInput({
        fileName: "mismatch.png",
        format: "png",
        bytes: jpegHeaderBytes
      })
    ).toThrow(/不匹配/u);

    expect(() =>
      parseSaveImageAssetInput({
        fileName: "bad.svg",
        format: "svg",
        bytes: Buffer.from("not an svg document")
      })
    ).toThrow(/<svg>/u);
  });
});
