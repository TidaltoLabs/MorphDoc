import { afterEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createThemeRegistry } from "../src/index.js";

let temporaryDirectory: string | undefined;

function localThemeManifest(
  id: string,
  overrides: Record<string, unknown> = {}
) {
  return {
    manifestVersion: 1,
    id,
    name: "本地测试主题",
    version: "local",
    description: "本地主题测试",
    author: "test",
    license: "local-only",
    entry: "theme.css",
    domPreset: "typora",
    defaultFontSize: "16px",
    supportedFeatures: ["code", "table"],
    bundled: false,
    ...overrides
  };
}

afterEach(async () => {
  if (temporaryDirectory) {
    await rm(temporaryDirectory, { recursive: true, force: true });
    temporaryDirectory = undefined;
  }
});

describe("ThemeRegistry 本地主题与安全策略", () => {
  it("拒绝主题 CSS 循环导入", async () => {
    temporaryDirectory = await mkdtemp(join(tmpdir(), "morphdoc-theme-"));
    const bundledRoot = join(temporaryDirectory, "bundled");
    const localRoot = join(temporaryDirectory, "local");
    const themeDirectory = join(localRoot, "cycle-test");
    await mkdir(bundledRoot, { recursive: true });
    await mkdir(themeDirectory, { recursive: true });
    await writeFile(
      join(themeDirectory, "theme.json"),
      JSON.stringify(localThemeManifest("cycle-test")),
      "utf8"
    );
    await writeFile(
      join(themeDirectory, "theme.css"),
      '@import "nested.css";',
      "utf8"
    );
    await writeFile(
      join(themeDirectory, "nested.css"),
      '@import "theme.css";',
      "utf8"
    );

    const registry = createThemeRegistry({ bundledRoot, localRoot });
    await expect(registry.getCss("cycle-test")).rejects.toThrow(
      "主题 CSS 存在循环引用"
    );
  });

  it("忽略无效本地主题而不影响其他主题", async () => {
    temporaryDirectory = await mkdtemp(join(tmpdir(), "morphdoc-theme-"));
    const bundledRoot = join(temporaryDirectory, "bundled");
    const localRoot = join(temporaryDirectory, "local");
    const validThemeRoot = join(localRoot, "valid-theme");
    const invalidThemeRoot = join(localRoot, "invalid-theme");
    await mkdir(bundledRoot, { recursive: true });
    await mkdir(validThemeRoot, { recursive: true });
    await mkdir(invalidThemeRoot, { recursive: true });
    await writeFile(
      join(validThemeRoot, "theme.json"),
      JSON.stringify(localThemeManifest("valid-theme")),
      "utf8"
    );
    await writeFile(
      join(validThemeRoot, "theme.css"),
      "#write { color: #333; }",
      "utf8"
    );
    const onWarning = vi.fn();
    const registry = createThemeRegistry({
      bundledRoot,
      localRoot,
      onWarning
    });

    await expect(registry.list()).resolves.toEqual([
      expect.objectContaining({
        manifest: expect.objectContaining({ id: "valid-theme" })
      })
    ]);
    expect(onWarning).toHaveBeenCalledWith(
      expect.stringContaining("invalid-theme")
    );
  });

  it("缓存主题目录扫描并支持主动失效", async () => {
    temporaryDirectory = await mkdtemp(join(tmpdir(), "morphdoc-theme-"));
    const bundledRoot = join(temporaryDirectory, "bundled");
    const localRoot = join(temporaryDirectory, "local");
    const firstThemeRoot = join(localRoot, "first-theme");
    const secondThemeRoot = join(localRoot, "second-theme");
    await mkdir(bundledRoot, { recursive: true });
    await mkdir(firstThemeRoot, { recursive: true });
    await writeFile(
      join(firstThemeRoot, "theme.json"),
      JSON.stringify(localThemeManifest("first-theme")),
      "utf8"
    );
    await writeFile(
      join(firstThemeRoot, "theme.css"),
      "#write { color: #333; }",
      "utf8"
    );

    const registry = createThemeRegistry({
      bundledRoot,
      localRoot,
      cacheTtlMs: 60_000
    });
    await expect(registry.list()).resolves.toHaveLength(1);

    await mkdir(secondThemeRoot, { recursive: true });
    await writeFile(
      join(secondThemeRoot, "theme.json"),
      JSON.stringify(localThemeManifest("second-theme")),
      "utf8"
    );
    await writeFile(
      join(secondThemeRoot, "theme.css"),
      "#write { color: #666; }",
      "utf8"
    );
    await expect(registry.list()).resolves.toHaveLength(1);

    registry.invalidate();
    await expect(registry.list()).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          manifest: expect.objectContaining({ id: "first-theme" })
        }),
        expect.objectContaining({
          manifest: expect.objectContaining({ id: "second-theme" })
        })
      ])
    );
  });

  it("拒绝主题 CSS 导入外部地址", async () => {
    temporaryDirectory = await mkdtemp(join(tmpdir(), "morphdoc-theme-"));
    const bundledRoot = join(temporaryDirectory, "bundled");
    const localRoot = join(temporaryDirectory, "local");
    const themeDirectory = join(localRoot, "external-test");
    await mkdir(bundledRoot, { recursive: true });
    await mkdir(themeDirectory, { recursive: true });
    await writeFile(
      join(themeDirectory, "theme.json"),
      JSON.stringify(localThemeManifest("external-test")),
      "utf8"
    );
    await writeFile(
      join(themeDirectory, "theme.css"),
      '@import "https://example.com/theme.css";',
      "utf8"
    );

    const registry = createThemeRegistry({ bundledRoot, localRoot });
    await expect(registry.getCss("external-test")).rejects.toThrow(
      "主题 CSS 路径不安全"
    );
  });
});
