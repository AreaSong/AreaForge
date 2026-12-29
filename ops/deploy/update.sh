#!/usr/bin/env bash
set -euo pipefail

# AreaForge V2 单容器服务器升级脚本：升级前自动备份 SQLite 数据库并做健康检查

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DATA_DIR="${ROOT_DIR}/data"
BACKUP_DIR="${ROOT_DIR}/backups"
PORT="${AREAFORGE_PORT:-3000}"

cd "${ROOT_DIR}"

if [[ ! -f ".env" ]]; then
  echo "[AreaForge] 未找到 .env，请先从 .env.example 复制并配置 FORGE_SYNC_TOKEN。" >&2
  exit 1
fi

ENV_PORT="$(grep -E '^AREAFORGE_PORT=' .env | tail -n 1 | cut -d '=' -f 2- | tr -dc '0-9' || true)"
if [[ -n "${ENV_PORT}" ]]; then
  PORT="${ENV_PORT}"
fi

mkdir -p "${DATA_DIR}" "${BACKUP_DIR}"

if [[ -f "${DATA_DIR}/areaforge.db" ]]; then
  STAMP="$(date +%Y%m%d-%H%M%S)"
  BACKUP_FILE="${BACKUP_DIR}/areaforge-${STAMP}.db"
  if command -v sqlite3 >/dev/null 2>&1; then
    sqlite3 "${DATA_DIR}/areaforge.db" ".backup '${BACKUP_FILE}'"
  else
    cp "${DATA_DIR}/areaforge.db" "${BACKUP_FILE}"
  fi
  echo "[AreaForge] 已备份 SQLite 数据库至 ${BACKUP_FILE}"
fi

echo "[AreaForge] 拉取最新服务端镜像..."
docker compose pull areaforge

echo "[AreaForge] 平滑重建并启动服务..."
docker compose up -d --remove-orphans areaforge

echo "[AreaForge] 等待 /api/health 就绪..."
for _ in $(seq 1 20); do
  if curl -fsS "http://127.0.0.1:${PORT}/api/health" >/dev/null 2>&1; then
    echo "[AreaForge] 升级成功，服务已就绪。"
    exit 0
  fi
  sleep 1
done

echo "[AreaForge] 健康检查超时，请查看 docker compose logs areaforge" >&2
exit 1
