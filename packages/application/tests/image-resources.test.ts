import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  createImageResourceResolver,
  downloadRemoteImage,
  normalizeDocumentAssetPath
} from "../src/index.js";

const png = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a
]);

describe("Markdown 图片资源安全", () => {
  it("解码合法相对路径并拒绝越界与绝对路径", () => {
    expect(
      normalizeDocumentAssetPath(
        "./%E6%96%87%E6%A1%A3.assets/a%20b.png?raw=1"
      )
    ).toBe("文档.assets/a b.png");
    expect(() => normalizeDocumentAssetPath("../secret.png")).toThrow(
      "越过工作目录"
    );
    expect(() => normalizeDocumentAssetPath("C:/secret.png")).toThrow(
      "绝对图片路径"
    );
  });

  it("在发起请求前拒绝直接指向本机的远程地址", async () => {
    const fetcher = vi.fn<typeof fetch>();
    await expect(
      downloadRemoteImage("http://127.0.0.1/private.png", fetcher)
    ).rejects.toThrow("非公网 IP");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("缓存成功的远程图片并把失败转换为可诊断占位", async () => {
    const remoteLoader = vi
      .fn()
      .mockResolvedValueOnce({
        content: png,
        contentType: "image/png"
      })
      .mockRejectedValueOnce(new Error("网络不可用"));
    const resolve = createImageResourceResolver({ remoteLoader });
    const first = await resolve(
      "![a](https://example.com/a.png)\n![a2](https://example.com/a.png)",
      undefined
    );
    const failed = await resolve(
      "![b](https://example.com/b.png)",
      undefined
    );

    expect(remoteLoader).toHaveBeenCalledTimes(2);
    expect(first.sources.get("https://example.com/a.png")).toMatch(
      /^data:image\/png;base64,/u
    );
    expect(failed.sources.get("https://example.com/b.png")).toMatch(
      /^data:image\/svg\+xml;base64,/u
    );
    expect(failed.warnings[0]).toContain("网络不可用");
  });

  it("仅在显式授权时允许桌面读取上级、绝对及 file URI 图片", async () => {
    const directory = await mkdtemp(
      path.join(os.tmpdir(), "morphdoc-local-images-")
    );
    const documentRoot = path.join(directory, "docs");
    const imagePath = path.join(directory, "共享图片.png");
    try {
      await writeFile(imagePath, png);
      const resolve = createImageResourceResolver();
      const sources = [
        "../共享图片.png",
        imagePath,
        pathToFileURL(imagePath).href
      ];
      const markdown = sources
        .map((source) => `![图](${source.replace(/ /gu, "%20")})`)
        .join("\n");

      const restricted = await resolve(markdown, undefined, {
        localRoot: documentRoot
      });
      expect(restricted.warnings).toHaveLength(3);

      const unrestricted = await resolve(markdown, undefined, {
        localRoot: documentRoot,
        allowUnrestrictedLocalFiles: true
      });
      expect(unrestricted.warnings).toEqual([]);
      expect(unrestricted.sources).toHaveLength(3);
      for (const dataUrl of unrestricted.sources.values()) {
        expect(dataUrl).toMatch(/^data:image\/png;base64,/u);
      }
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("提取 HTML 图片与视频海报并复用 SSRF 拦截，同时跳过纯代码围栏与被裁剪的暗色分支", async () => {
    const remoteLoader = vi.fn().mockResolvedValue({
      content: png,
      contentType: "image/png"
    });
    const resolve = createImageResourceResolver({ remoteLoader });
    const markdown = [
      "```html",
      '<img src="https://example.com/code-only.png">',
      "```",
      "",
      '<img src="https://example.com/light.png#gh-light-mode-only">',
      '<img src="https://example.com/dark.png#gh-dark-mode-only">',
      '<picture><source media="(prefers-color-scheme: dark)" srcset="https://example.com/pic-dark.png"><img src="https://example.com/pic-light.png"></picture>',
      '<video poster="https://example.com/poster.png"></video>'
    ].join("\n");

    const resolved = await resolve(markdown, undefined);
    expect(remoteLoader).toHaveBeenCalledTimes(3);
    expect(resolved.sources.has("https://example.com/code-only.png")).toBe(false);
    expect(resolved.sources.has("https://example.com/dark.png")).toBe(false);
    expect(resolved.sources.has("https://example.com/pic-dark.png")).toBe(false);
    expect(resolved.sources.get("https://example.com/light.png")).toMatch(/^data:image\/png;base64,/u);
    expect(resolved.sources.get("https://example.com/pic-light.png")).toMatch(/^data:image\/png;base64,/u);
    expect(resolved.sources.get("https://example.com/poster.png")).toMatch(/^data:image\/png;base64,/u);

    // 服务端收紧 remotePolicy.enabled=false 时同样拦截 HTML 图片 SSRF
    const strictResolve = createImageResourceResolver({
      remotePolicy: { enabled: false }
    });
    const blocked = await strictResolve('<img src="http://127.0.0.1/secret.png">', undefined);
    expect(blocked.warnings).toHaveLength(1);
    expect(blocked.sources.get("http://127.0.0.1/secret.png")).toMatch(/^data:image\/svg\+xml;base64,/u);
  });

  it("流式文档末尾存在未闭合代码围栏时，前置合成引用仍能提取文档前部的 HTML 图片", async () => {
    const remoteLoader = vi.fn().mockResolvedValue({
      content: png,
      contentType: "image/png"
    });
    const resolve = createImageResourceResolver({ remoteLoader });
    const streamingDoc = [
      "---",
      "title: 流式草稿",
      "---",
      "",
      '<img src="https://example.com/hero.png" alt="头图">',
      "",
      "```js",
      "const unfinished = true;"
    ].join("\n");

    const resolved = await resolve(streamingDoc, undefined);
    expect(remoteLoader).toHaveBeenCalledTimes(1);
    expect(resolved.sources.get("https://example.com/hero.png")).toMatch(
      /^data:image\/png;base64,/u
    );
  });

  it("原生上游 0.9.0 支持提取 4 空格/Tab 缩进 HTML <table>、<picture> 与 <details> 内嵌图片并拦越界", async () => {
    const remoteLoader = vi.fn().mockResolvedValue({
      content: png,
      contentType: "image/png"
    });
    const resolve = createImageResourceResolver({ remoteLoader });
    const indentedHtml = [
      "<table>",
      "  <tbody><tr><td>",
      '    <picture><img src="https://example.com/in-table.png" alt="缩进表内图"></picture>',
      "  </td></tr></tbody>",
      "</table>",
      "",
      "<details>",
      "  <summary>折叠区</summary>",
      '\t<img src="https://example.com/in-details.png" alt="Tab 缩进图">',
      "</details>",
      "",
      "    <img src=\"https://example.com/indented-code-only.png\">"
    ].join("\n");

    const resolved = await resolve(indentedHtml, undefined);
    expect(resolved.sources.get("https://example.com/in-table.png")).toMatch(
      /^data:image\/png;base64,/u
    );
    expect(resolved.sources.get("https://example.com/in-details.png")).toMatch(
      /^data:image\/png;base64,/u
    );
    expect(
      resolved.sources.has("https://example.com/indented-code-only.png")
    ).toBe(false);
  });
});
