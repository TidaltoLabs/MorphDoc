#!/usr/bin/env bash
set -Eeuo pipefail

engine_pid=""
server_pid=""
nginx_pid=""

terminate() {
  trap - TERM INT
  if [[ -n "${nginx_pid}" ]]; then
    kill -TERM "${nginx_pid}" 2>/dev/null || true
  fi
  if [[ -n "${server_pid}" ]]; then
    kill -TERM "${server_pid}" 2>/dev/null || true
  fi
  if [[ -n "${engine_pid}" ]]; then
    kill -TERM "${engine_pid}" 2>/dev/null || true
  fi
}

trap terminate TERM INT

# 默认在同容器内拉起独立回环 morphdoc-server 引擎进程；设置 EMBEDDED_ENGINE_SERVER=0 时可对接外部引擎集群
if [[ "${EMBEDDED_ENGINE_SERVER:-1}" == "1" ]]; then
  export ENGINE_SERVER_URL="${ENGINE_SERVER_URL:-http://127.0.0.1:3000}"
  (
    cd /app
    HOST=127.0.0.1 \
    PORT=3000 \
    LOCAL_THEMES_DIR="${LOCAL_THEMES_DIR:-/opt/morphdoc/.local/themes}" \
    FONT_PACK_ROOT="${FONT_PACK_ROOT:-/opt/morphdoc/.local/font-packs}" \
    exec node /app/dist/cli.js
  ) &
  engine_pid=$!

  engine_ready=0
  for _ in $(seq 1 45); do
    if ! kill -0 "${engine_pid}" 2>/dev/null; then
      echo "morphdoc-server 引擎进程在就绪前退出" >&2
      exit 1
    fi
    if curl -fsS http://127.0.0.1:3000/health/live >/dev/null 2>&1; then
      engine_ready=1
      break
    fi
    sleep 1
  done
  if [[ "${engine_ready}" != "1" ]]; then
    echo "morphdoc-server 引擎未在预期时间内通过健康检查" >&2
    terminate
    wait "${engine_pid}" 2>/dev/null || true
    exit 1
  fi
fi

node /opt/morphdoc/apps/server/dist/index.js &
server_pid=$!

nginx -g "daemon off;" &
nginx_pid=$!

set +e
if [[ -n "${engine_pid}" ]]; then
  wait -n "${engine_pid}" "${server_pid}" "${nginx_pid}"
else
  wait -n "${server_pid}" "${nginx_pid}"
fi
status=$?
set -e

terminate
if [[ -n "${engine_pid}" ]]; then
  wait "${engine_pid}" 2>/dev/null || true
fi
wait "${server_pid}" 2>/dev/null || true
wait "${nginx_pid}" 2>/dev/null || true
exit "${status}"
