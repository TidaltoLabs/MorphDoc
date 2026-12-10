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

await build({
  entryPoints: ["src/main.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  external: ["electron"],
  outfile: "dist/main.js",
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
