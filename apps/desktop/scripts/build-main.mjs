import { build } from "esbuild";
import { copyFile, cp, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import {
  getBuiltinThemeDirectories,
  getBuiltinThemeSharedDirectory
} from "@tidaltolabs/morphdoc-application";

const productBrand = JSON.parse(
  await readFile(
    fileURLToPath(new URL("../../../product.json", import.meta.url)),
    "utf8"
  )
);

/**
 * 将 css-tree 内依赖运行时 createRequire(import.meta.url) 的 JSON 数据加载改写为静态 ES import，
 * 避免 esbuild 打包至 dist/main.js（及 asar 归档）后相对路径 ../data/patch.json 与 mdn-data/*.json 失效。
 */
const cssTreeStaticJsonPlugin = {
  name: "css-tree-static-json",
  setup(build) {
    build.onLoad(
      { filter: /[\\/]css-tree[\\/]lib[\\/](data-patch|data|version)\.js$/ },
      async (args) => {
        const source = await readFile(args.path, "utf8");
        const transformed = source
          .replace(
            /import\s*\{\s*createRequire\s*\}\s*from\s*['"]module['"];?\s*/gu,
            ""
          )
          .replace(
            /const\s+require\s*=\s*createRequire\(import\.meta\.url\);?\s*/gu,
            ""
          )
          .replace(
            /const\s+patch\s*=\s*require\(['"]\.\.\/data\/patch\.json['"]\);/u,
            'import patch from "../data/patch.json";'
          )
          .replace(
            /const\s+mdnAtrules\s*=\s*require\(['"]mdn-data\/css\/at-rules\.json['"]\);/u,
            'import mdnAtrules from "mdn-data/css/at-rules.json";'
          )
          .replace(
            /const\s+mdnProperties\s*=\s*require\(['"]mdn-data\/css\/properties\.json['"]\);/u,
            'import mdnProperties from "mdn-data/css/properties.json";'
          )
          .replace(
            /const\s+mdnSyntaxes\s*=\s*require\(['"]mdn-data\/css\/syntaxes\.json['"]\);/u,
            'import mdnSyntaxes from "mdn-data/css/syntaxes.json";'
          )
          .replace(
            /export\s+const\s*\{\s*version\s*\}\s*=\s*require\(['"]\.\.\/package\.json['"]\);/u,
            'import __cssTreePkg from "../package.json";\nexport const { version } = __cssTreePkg;'
          );
        return { contents: transformed, loader: "js" };
      }
    );
  }
};

await build({
  entryPoints: ["src/main.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  external: ["electron"],
  outfile: "dist/main.js",
  plugins: [cssTreeStaticJsonPlugin],
  define: {
    __APP_ID__: JSON.stringify(productBrand.appId),
    __APP_ENGLISH_NAME__: JSON.stringify(productBrand.englishName),
    __APP_DISPLAY_NAME__: JSON.stringify(productBrand.displayName),
    __APP_WINDOW_TITLE__: JSON.stringify(productBrand.windowTitle),
    __APP_LEGACY_DISPLAY_NAME__: JSON.stringify(
      productBrand.legacyDisplayName
    )
  },
  banner: {
    js: [
      'import { createRequire as __morphDocCreateRequire } from "node:module";',
      'import { dirname as __morphDocDirname } from "node:path";',
      'import { fileURLToPath as __morphDocFileURLToPath } from "node:url";',
      "const require = __morphDocCreateRequire(import.meta.url);",
      "const __dirname = __morphDocDirname(__morphDocFileURLToPath(import.meta.url));"
    ].join("\n")
  }
});

const require = createRequire(import.meta.url);

await copyFile(
  require.resolve("@tidaltolabs/markdown-docx/assets/docx-media-filter.lua"),
  fileURLToPath(
    new URL("../dist/docx-media-filter.lua", import.meta.url)
  )
);

const themeDirectory = new URL("../dist/themes/", import.meta.url);
await Promise.all([
  ...getBuiltinThemeDirectories().map(([id, directory]) =>
    cp(directory, new URL(id, themeDirectory), { recursive: true })),
  cp(getBuiltinThemeSharedDirectory(), new URL("_shared", themeDirectory), { recursive: true })
]);
