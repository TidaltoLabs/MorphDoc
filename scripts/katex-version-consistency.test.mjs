import assert from "node:assert/strict";
import { readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

/**
 * 守卫：生成公式标记的 KaTeX 与提供样式表的 KaTeX 必须是同一个版本。
 *
 * `@tidaltolabs/markdown-document` 经由 @mdit/plugin-tex 直接调用其依赖的 KaTeX 生成标记；
 * 预览、服务端 PDF 与桌面端显示公式用的样式表则来自 apps/web 打包的 katex/dist/katex.min.css。
 * 两者版本错开时不会有任何报错，而单元测试与类型检查都发现不了。
 */
const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function readVersion(directory) {
  return JSON.parse(readFileSync(join(directory, "package.json"), "utf8")).version;
}

/** apps/web 打包样式表所用的 katex 目录。 */
function webKatexDirectory() {
  return realpathSync(join(root, "apps", "web", "node_modules", "katex"));
}

/**
 * markdown-document 生成标记所用的 katex 目录。
 */
function rendererKatexDirectory() {
  const docPackageJson = realpathSync(
    join(
      root,
      "packages",
      "application",
      "node_modules",
      "@tidaltolabs",
      "markdown-document",
      "package.json"
    )
  );
  return realpathSync(join(dirname(docPackageJson), "..", "..", "katex"));
}

test("web 打包的 KaTeX 样式表与渲染器生成标记的 KaTeX 版本一致", () => {
  const stylesheet = readVersion(webKatexDirectory());
  const markup = readVersion(rendererKatexDirectory());

  assert.equal(
    stylesheet,
    markup,
    `apps/web 的 katex 为 ${stylesheet}，渲染器经 @mdit/plugin-katex 使用的 katex 为 ${markup}。` +
      "两者版本错开会让公式的字号与排版悄悄显示错误；请让 apps/web 的 katex 与插件依赖的版本保持一致。"
  );
});

test("样式表定义了渲染器标记中会用到的结构性 class", () => {
  // 0.19 起使用带 katex- 前缀的新名字；样式表缺少它们说明版本错开或样式表被替换
  const css = readFileSync(join(webKatexDirectory(), "dist", "katex.css"), "utf8");
  for (const name of ["katex-sizing", "katex-strut", "katex-base", "katex-rule", "katex-hline"]) {
    assert.match(css, new RegExp(`\\.${name}\\b`, "u"), `样式表应包含 .${name}`);
  }
});
