# 容器部署（基于 morphdoc-server 全功能基座）

本目录提供单容器开箱部署：Nginx 在 `8080` 端口托管前端并将 `/api/` 代理到同容器内的 `@tidaltolabs/morphdoc-web-server`（Fastify）；后者通过本地回环连接基座进程 `@tidaltolabs/morphdoc-server`（已内置无头 Chromium 与双架构 Pandoc `3.9.0.2`），生成 PDF 与可编辑 DOCX。发行镜像固定内置受校验字体包并注册至系统 fontconfig，不依赖宿主机字体挂载。

## 直接拉取官方 GHCR 镜像（推荐）

官方多架构镜像托管于 GitHub Container Registry（支持 `linux/amd64` 与 `linux/arm64` 原生运行）：

```bash
docker pull ghcr.io/tidaltolabs/morphdoc:latest
docker compose -f deploy/compose.yaml up -d --no-build
```

打开：

```text
http://localhost:8080
```

健康检查（bash / zsh）：

```bash
curl -fsS http://localhost:8080/api/health
```

查看日志和停止：

```bash
docker compose -f deploy/compose.yaml logs -f
docker compose -f deploy/compose.yaml down
```

## 从源码构建镜像

> [!IMPORTANT]
> 源码构建前请先从字体包清单生成 `output/font-packs/root`。

```bash
pnpm run build:font-pack
export MORPHDOC_IMAGE='morphdoc:local'
docker compose -f deploy/compose.yaml build --pull
docker compose -f deploy/compose.yaml up -d
```

如无头部署需要拆分 Web 门户与渲染集群，也可设置 `EMBEDDED_ENGINE_SERVER=0` 并配置 `ENGINE_SERVER_URL=http://<morphdoc-server-host>:3000`（按需附带 `ENGINE_SERVER_API_KEY`）连接外部独立的 `morphdoc-server` 集群。

## 主题挂载

Compose 默认将项目的 `.local/themes` 只读挂载到容器中的 `/opt/morphdoc/.local/themes`。可以通过环境变量指定其他目录：

PowerShell：

```powershell
$env:MORPHDOC_THEME_DIR = '<主题目录的绝对路径>'
docker compose -f deploy/compose.yaml up -d
```

bash / zsh：

```bash
export MORPHDOC_THEME_DIR='<主题目录的绝对路径>'
docker compose -f deploy/compose.yaml up -d
```

目录下每套主题都应包含 `theme.json`。主题规范详见 [`docs/THEMES.md`](../docs/THEMES.md)。

## 内置字体包

发行镜像固定将受校验字体包内置到 `/opt/morphdoc/.local/font-packs`，并同步将 `.ttf` 字体注册至系统 `/usr/local/share/fonts/morphdoc`（`fc-cache -fv`）。Preview、PDF 和 DOCX 可以离线共享同一套原生字体资产。

发布前执行真实内置字体门禁与容器冒烟验收：

```bash
export MORPHDOC_IMAGE='morphdoc:local'
pnpm run verify:docker-smoke
pnpm run verify:docker-font-pack
```

## 运行参数

| 环境变量 | 默认值 | 说明 |
| --- | ---: | --- |
| `MORPHDOC_IMAGE` | `ghcr.io/tidaltolabs/morphdoc:latest` | 拉取或构建的镜像标签 |
| `MORPHDOC_ENGINE_BASE_IMAGE` | `ghcr.io/tidaltolabs/morphdoc-server:0.4.1-full` | 构建期继承的 `morphdoc-server` 全功能基座镜像 |
| `MORPHDOC_PORT` | `8080` | 宿主机监听端口 |
| `MORPHDOC_THEME_DIR` | `../.local/themes` | 宿主机本地扩展主题目录 |
| `EMBEDDED_ENGINE_SERVER` | `1` | 是否在同容器内拉起 `@tidaltolabs/morphdoc-server`（设为 `0` 时使用外部 `ENGINE_SERVER_URL`） |
| `ENGINE_SERVER_URL` | `http://127.0.0.1:3000` | `morphdoc-server` 引擎服务地址 |
| `ENGINE_SERVER_API_KEY` | 留空 | 连接外部开启鉴权的 `morphdoc-server` 时附加的 Bearer Token |
| `MORPHDOC_APP_VERSION` | 留空 | 显式覆盖应用版本；留空时读取镜像内 `/opt/morphdoc/package.json` |
| `PDF_CONCURRENCY` | `1` | 透传给引擎的并发浏览器上下文数 |
| `PDF_MAX_QUEUE` | `4` | 等待队列上限 |
| `PDF_TIMEOUT_MS` | `120000` | 单次导出超时（毫秒） |
