import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

interface PackageManifest {
  scripts?: Record<string, string>;
}

const projectRoot = fileURLToPath(
  new URL("../../../", import.meta.url)
);

function readProjectFile(relativePath: string) {
  return readFileSync(`${projectRoot}/${relativePath}`, "utf8");
}

describe("Docker 部署契约", () => {
  it("完整构建并复制 Web 外壳运行产物，不再包含已迁出的内核工作区", () => {
    const dockerfile = readProjectFile("deploy/Dockerfile");
    const removedWorkspaces = [
      "core",
      "font-pack-registry",
      "font-pack-builder",
      "preview-engine",
      "application"
    ];

    for (const workspace of removedWorkspaces) {
      expect(dockerfile).not.toContain(
        `pnpm --filter @tidaltolabs/morphdoc-${workspace} run build`
      );
      expect(dockerfile).not.toContain(`./packages/${workspace}/dist`);
    }
    expect(dockerfile).toContain(
      "pnpm --filter @tidaltolabs/morphdoc-web run build"
    );
    expect(dockerfile).toContain(
      "pnpm --filter @tidaltolabs/morphdoc-web-server run build"
    );
    expect(dockerfile).toContain(
      "pnpm install --frozen-lockfile --prod --filter @tidaltolabs/morphdoc-web-server..."
    );
    expect(dockerfile).toContain("COPY tsconfig.base.json product.json ./");
  });

  it("基于 morphdoc-server 0.6.0 全功能官方基座镜像并校验 Pandoc 3.9.0.2", () => {
    const dockerfile = readProjectFile("deploy/Dockerfile");
    const compose = readProjectFile("deploy/compose.yaml");

    expect(dockerfile).toContain(
      "ARG ENGINE_BASE_IMAGE=ghcr.io/tidaltolabs/morphdoc-server:0.6.0-full"
    );
    expect(dockerfile).toContain("FROM ${ENGINE_BASE_IMAGE} AS runtime");
    expect(dockerfile).toContain(
      'test "$(pandoc --version | head -n 1)" = "pandoc 3.9.0.2"'
    );
    expect(compose).toContain(
      "ENGINE_BASE_IMAGE: \"${MORPHDOC_ENGINE_BASE_IMAGE:-ghcr.io/tidaltolabs/morphdoc-server:0.6.0-full}\""
    );
  });

  it("将受校验字体包内置到 /opt/morphdoc 并注册至 fontconfig", () => {
    const dockerfile = readProjectFile("deploy/Dockerfile");
    const compose = readProjectFile("deploy/compose.yaml");
    const dockerignore = readProjectFile(".dockerignore");
    const dockerfileIgnore = readProjectFile(
      "deploy/Dockerfile.dockerignore"
    );

    expect(compose).toContain(
      "FONT_PACK_ROOT: /opt/morphdoc/.local/font-packs"
    );
    expect(compose).not.toContain("MORPHDOC_FONT_PACK_DIR");
    expect(dockerfile).toContain(
      "COPY --chown=node:node output/font-packs/root /opt/morphdoc/.local/font-packs"
    );
    expect(dockerfile).toContain(
      "FONT_PACK_ROOT=/opt/morphdoc/.local/font-packs"
    );
    expect(dockerfile).toContain("fc-cache -fv");
    // 版本号不再写死默认值：留空时服务读取镜像内的 package.json
    expect(compose).toContain('APP_VERSION: "${MORPHDOC_APP_VERSION:-}"');
    expect(compose).not.toMatch(/MORPHDOC_APP_VERSION:-\d/u);
    expect(dockerignore.split(/\r?\n/u)).toContain(".local");
    expect(dockerignore).toContain("!output/font-packs/root/**");
    expect(dockerfileIgnore).toBe(dockerignore);
  });

  it("提供镜像冒烟验收命令，并把其单元测试纳入 pnpm test", () => {
    const manifest = JSON.parse(
      readProjectFile("package.json")
    ) as PackageManifest;

    expect(manifest.scripts?.["verify:docker-smoke"]).toContain(
      "deploy/smoke-image.mjs"
    );
    expect(manifest.scripts?.["test:deploy-tools"]).toContain(
      "deploy/smoke-image.test.mjs"
    );
    expect(manifest.scripts?.["test"]).toContain(
      "pnpm run test:deploy-tools"
    );
  });

  it("提供显式真实 Docker 字体包验收命令", () => {
    const manifest = JSON.parse(
      readProjectFile("package.json")
    ) as PackageManifest;

    expect(manifest.scripts?.["verify:docker-font-pack"]).toContain(
      "deploy/verify-font-pack-compose.mjs"
    );
  });

  it("运行层置于 /opt/morphdoc 并携带根 package.json 确定版本", () => {
    const dockerfile = readProjectFile("deploy/Dockerfile");
    const entrypoint = readProjectFile("deploy/entrypoint.sh");
    const runtime = dockerfile.slice(dockerfile.indexOf("AS runtime"));

    expect(runtime).toContain("WORKDIR /opt/morphdoc");
    expect(runtime).toContain("COPY --chown=node:node package.json ./");
    expect(runtime).toContain(
      "COPY --chown=node:node --from=build /app/apps/server/dist ./apps/server/dist"
    );
    expect(entrypoint).toContain("node /app/dist/cli.js");
    expect(entrypoint).toContain("node /opt/morphdoc/apps/server/dist/index.js");
  });
});

describe("Node 版本锁定", () => {
  const nodeVersion = readProjectFile(".nvmrc").trim();

  it(".nvmrc 是精确的 semver 版本，不是浮动的大版本", () => {
    expect(nodeVersion).toMatch(/^\d+\.\d+\.\d+$/u);
  });

  it("Dockerfile 的构建阶段引用精确 Node 版本，compose 默认值同步", () => {
    const dockerfile = readProjectFile("deploy/Dockerfile");
    const compose = readProjectFile("deploy/compose.yaml");

    expect(dockerfile).toContain(
      `ARG NODE_BASE_IMAGE=node:${nodeVersion}-bookworm-slim`
    );
    expect(dockerfile.match(/^FROM \$\{NODE_BASE_IMAGE\} AS /gmu)).toHaveLength(2);
    expect(dockerfile).not.toMatch(/^FROM node:/mu);
    expect(compose).toContain(
      `NODE_BASE_IMAGE: "node:${nodeVersion}-bookworm-slim"`
    );
  });

  it("CI 复合 action 从 .nvmrc 读取 Node 版本，而不是另写一份", () => {
    const action = readProjectFile(".github/actions/setup/action.yml");

    expect(action).toContain("node-version-file: '.nvmrc'");
    expect(action).not.toMatch(/node-version: '\d/u);
  });

  it("仓库中不再残留浮动的 Node 大版本镜像引用", () => {
    for (const path of [
      "deploy/Dockerfile",
      "deploy/compose.yaml",
      "deploy/README.md",
      "docs/PANDOC_DISTRIBUTION.md"
    ]) {
      expect(readProjectFile(path), path).not.toMatch(/node:2[0-9]-bookworm/u);
    }
  });
});

describe("发布工作流契约", () => {
  it("Docker 构建矩阵先通过冒烟验收，再推 GHCR", () => {
    const workflow = readProjectFile(".github/workflows/release.yml");
    const buildIndex = workflow.indexOf("uses: docker/build-push-action@");
    const smokeIndex = workflow.indexOf("run: pnpm run verify:docker-smoke");
    const pushIndex = workflow.indexOf("push-by-digest=true");

    expect(buildIndex).toBeGreaterThan(-1);
    expect(smokeIndex).toBeGreaterThan(buildIndex);
    expect(pushIndex).toBeGreaterThan(smokeIndex);
  });

  it("Prepare 用同一份门禁校验标签发布，演练只给警告，不再手写平行规则", () => {
    const workflow = readProjectFile(".github/workflows/release.yml");
    const prepare = workflow.slice(
      workflow.indexOf("  prepare:"),
      workflow.indexOf("  build-windows:")
    );

    expect(prepare).toContain(
      'if ! node scripts/version.mjs check --tag "$REF_NAME" --release; then'
    );
    expect(prepare).toContain("if ! node scripts/version.mjs check --release; then");
    expect(prepare).toContain("::warning::");
    expect(prepare).not.toContain('if [ "$REF_NAME" != "v${version}" ]');
    expect(prepare).not.toContain('if [ ! -s "docs/releases/v${version}.md" ]');
  });

  it("Prepare 用 .nvmrc 指定的 Node 运行门禁，而不是依赖 runner 预装版本", () => {
    const workflow = readProjectFile(".github/workflows/release.yml");
    const prepare = workflow.slice(
      workflow.indexOf("  prepare:"),
      workflow.indexOf("  build-windows:")
    );

    expect(prepare).toContain("uses: actions/setup-node@v7");
    expect(prepare).toContain("node-version-file: '.nvmrc'");
  });

  it("Nginx 上传体上限对齐 24m 且 compose 透传 ENGINE_SERVER_API_KEY", () => {
    const nginx = readProjectFile("deploy/nginx.conf");
    const compose = readProjectFile("deploy/compose.yaml");

    expect(nginx).toContain("client_max_body_size 24m;");
    expect(compose).toContain(
      'ENGINE_SERVER_API_KEY: "${ENGINE_SERVER_API_KEY:-}"'
    );
  });
});
