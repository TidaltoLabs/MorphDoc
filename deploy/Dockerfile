# Node 版本以仓库根目录的 .nvmrc 为准。此处的 ARG 是同一版本的字面量副本（构建参数无法读取文件），
# 由 apps/server 的契约测试保证与 .nvmrc、compose.yaml、CI 复合 action 一致。
ARG NODE_BASE_IMAGE=node:26.13.1-bookworm-slim
ARG ENGINE_BASE_IMAGE=ghcr.io/tidaltolabs/morphdoc-server:0.4.1-full

FROM ${NODE_BASE_IMAGE} AS build

WORKDIR /app
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 \
    ELECTRON_SKIP_BINARY_DOWNLOAD=1 \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0

# Node 26 官方镜像已不再自带 corepack，因此按根 package.json 的 packageManager 字段
# 直接用 npm 安装同一版本的 pnpm。版本只在 package.json 中维护，这里不写死数字。
COPY package.json ./
RUN PNPM_VERSION="$(node -p "require('./package.json').packageManager.replace(/^pnpm@/, '')")" \
    && npm install -g "pnpm@${PNPM_VERSION}" \
    && test "$(pnpm -v)" = "${PNPM_VERSION}"
COPY pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY apps/desktop/package.json apps/desktop/package.json
COPY apps/server/package.json apps/server/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/application/package.json packages/application/package.json
COPY packages/core/package.json packages/core/package.json
COPY packages/document-visual-diff/package.json packages/document-visual-diff/package.json
COPY packages/font-pack-builder/package.json packages/font-pack-builder/package.json
COPY packages/font-pack-registry/package.json packages/font-pack-registry/package.json
COPY packages/preview-engine/package.json packages/preview-engine/package.json
RUN pnpm install --frozen-lockfile

COPY tsconfig.base.json product.json ./
COPY apps ./apps
COPY packages ./packages
COPY logos ./logos
COPY samples ./samples
RUN pnpm --filter @tidaltolabs/morphdoc-core run build \
    && pnpm --filter @tidaltolabs/morphdoc-font-pack-registry run build \
    && pnpm --filter @tidaltolabs/morphdoc-preview-engine run build \
    && pnpm --filter @tidaltolabs/morphdoc-application run build \
    && pnpm --filter @tidaltolabs/morphdoc-web run build \
    && pnpm --filter @tidaltolabs/morphdoc-web-server run build

FROM ${NODE_BASE_IMAGE} AS production-dependencies

WORKDIR /app
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 \
    ELECTRON_SKIP_BINARY_DOWNLOAD=1 \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0

# Node 26 官方镜像已不再自带 corepack，因此按根 package.json 的 packageManager 字段
# 直接用 npm 安装同一版本的 pnpm。版本只在 package.json 中维护，这里不写死数字。
COPY package.json ./
RUN PNPM_VERSION="$(node -p "require('./package.json').packageManager.replace(/^pnpm@/, '')")" \
    && npm install -g "pnpm@${PNPM_VERSION}" \
    && test "$(pnpm -v)" = "${PNPM_VERSION}"
COPY pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY apps/desktop/package.json apps/desktop/package.json
COPY apps/server/package.json apps/server/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/application/package.json packages/application/package.json
COPY packages/core/package.json packages/core/package.json
COPY packages/document-visual-diff/package.json packages/document-visual-diff/package.json
COPY packages/font-pack-builder/package.json packages/font-pack-builder/package.json
COPY packages/font-pack-registry/package.json packages/font-pack-registry/package.json
COPY packages/preview-engine/package.json packages/preview-engine/package.json
RUN pnpm install --frozen-lockfile --prod --filter @tidaltolabs/morphdoc-web-server...
# pnpm 的 workspace 包各自持有 node_modules，其符号链接使用相对路径指向根的 .pnpm 存储。
# 运行层只复制根 node_modules 会使这些链接断开（服务报 Cannot find package fastify）。
# 这里把全部 workspace 包的 node_modules 原样收集到 /app-deps，保留相对结构，并在构建期断言
# web-server 的依赖可解析，避免把缺陷留到容器启动时才暴露。
RUN set -eu; mkdir -p /app-deps; \
    for d in $(find /app -path /app/node_modules -prune -o -name node_modules -type d -print -prune); do \
      rel="${d#/app/}"; mkdir -p "/app-deps/$(dirname "$rel")"; cp -a "$d" "/app-deps/$rel"; \
    done; \
    mkdir -p /app-deps/node_modules && cp -a /app/node_modules/. /app-deps/node_modules/; \
    test -e /app-deps/apps/server/node_modules/fastify/package.json && \
    test -e /app-deps/apps/server/node_modules/@tidaltolabs/morphdoc-server/package.json

# 运行层直接继承 @tidaltolabs/morphdoc-server 全功能基座（已内置 Node、Noto CJK、Chromium 与双架构 Pandoc 3.9.0.2）
FROM ${ENGINE_BASE_IMAGE} AS runtime

USER root

# 仅补充 Nginx 反代与静态前端托管，不重复安装 Chromium 或 Pandoc
RUN apt-get update \
    && apt-get install -y --no-install-recommends nginx \
    && rm -rf /var/lib/apt/lists/* \
    && test "$(pandoc --version | head -n 1)" = "pandoc 3.9.0.2"

# 将 MorphDoc Web 外壳及静态资源置于 /opt/morphdoc，避免覆盖基座 /app 中的 morphdoc-server
WORKDIR /opt/morphdoc

COPY --chown=node:node package.json ./
COPY --chown=node:node apps/server/package.json apps/server/package.json
COPY --chown=node:node apps/web/package.json apps/web/package.json
COPY --chown=node:node packages/core/package.json packages/core/package.json
COPY --chown=node:node packages/font-pack-registry/package.json packages/font-pack-registry/package.json
COPY --chown=node:node packages/application/package.json packages/application/package.json
COPY --chown=node:node packages/preview-engine/package.json packages/preview-engine/package.json
COPY --chown=node:node --from=production-dependencies /app-deps/ ./

COPY --chown=node:node --from=build /app/apps/server/dist ./apps/server/dist
COPY --chown=node:node --from=build /app/apps/web/dist ./apps/web/dist
COPY --chown=node:node --from=build /app/packages/core/dist ./packages/core/dist
COPY --chown=node:node --from=build /app/packages/font-pack-registry/dist ./packages/font-pack-registry/dist
COPY --chown=node:node --from=build /app/packages/application/dist ./packages/application/dist
COPY --chown=node:node --from=build /app/packages/preview-engine/dist ./packages/preview-engine/dist
COPY --chown=node:node --from=build /app/samples ./samples
COPY --chown=node:node themes ./themes
COPY --chown=node:node output/font-packs/root /opt/morphdoc/.local/font-packs
COPY deploy/nginx.conf /etc/nginx/nginx.conf
COPY --chown=node:node deploy/entrypoint.sh /opt/morphdoc/deploy/entrypoint.sh

# 将受校验字体包中的 TTF 字体同步注册至系统 fontconfig，保证无头 Chromium 离线导出一致字体指标
RUN mkdir -p /usr/local/share/fonts/morphdoc /opt/morphdoc/.local/themes \
    && chown -R node:node /opt/morphdoc/.local \
    && find /opt/morphdoc/.local/font-packs -type f -name '*.ttf' -exec cp -f {} /usr/local/share/fonts/morphdoc/ \; \
    && chmod 0644 /usr/local/share/fonts/morphdoc/*.ttf \
    && fc-cache -fv \
    && chmod 0755 /opt/morphdoc/deploy/entrypoint.sh

ENV HOST=127.0.0.1 \
    PORT=3001 \
    EMBEDDED_ENGINE_SERVER=1 \
    ENGINE_SERVER_URL=http://127.0.0.1:3000 \
    LOCAL_THEMES_DIR=/opt/morphdoc/.local/themes \
    FONT_PACK_ROOT=/opt/morphdoc/.local/font-packs \
    PDF_CONCURRENCY=1 \
    PDF_MAX_QUEUE=4 \
    PDF_TIMEOUT_MS=120000

RUN test -f /opt/morphdoc/.local/font-packs/morphdoc-serif-sc/1.0.0/font-pack.json \
    && test -f /opt/morphdoc/.local/font-packs/morphdoc-sans-sc/1.0.0/font-pack.json \
    && test -f /opt/morphdoc/.local/font-packs/morphdoc-mono/1.0.0/font-pack.json

USER node

EXPOSE 8080

ENTRYPOINT ["dumb-init", "--", "/opt/morphdoc/deploy/entrypoint.sh"]
