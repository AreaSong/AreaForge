#!/usr/bin/env bash
set -euo pipefail

# AreaForge 轻量服务器侧更新脚本：备份数据库 -> 执行 Prisma 迁移 -> 拉取并切换 Web 容器 -> 健康检查
TAG="${1:-}"
if [[ ! "$TAG" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "Usage: $0 <vX.Y.Z>" >&2
  exit 1
fi

APP_DIR="${AREAFORGE_APP_DIR:-$(pwd)}"
COMPOSE_FILE="${AREAFORGE_COMPOSE_FILE:-${APP_DIR}/docker-compose.prod.yml}"
ENV_FILE="${AREAFORGE_ENV_FILE:-${APP_DIR}/.env}"
IMAGE_OWNER="${AREAFORGE_IMAGE_OWNER:-areasong}"
BACKUP_ROOT="${AREAFORGE_BACKUP_DIR:-${APP_DIR}/backups}"

if [[ ! -f "$COMPOSE_FILE" || ! -f "$ENV_FILE" ]]; then
  echo "Error: compose file ($COMPOSE_FILE) or env file ($ENV_FILE) not found." >&2
  exit 1
fi

# 读取部署所需环境变量（POSTGRES_USER / POSTGRES_DB / POSTGRES_PASSWORD / WEB_PORT）
set -a
# shellcheck source=/dev/null
source "$ENV_FILE"
set +a

WEB_IMAGE="ghcr.io/${IMAGE_OWNER}/areaforge-web:${TAG}"
MIGRATION_IMAGE="ghcr.io/${IMAGE_OWNER}/areaforge-migration:${TAG}"
WEB_PORT="${WEB_PORT:-3000}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUP_FILE="${BACKUP_ROOT}/areaforge-${TAG}-${TIMESTAMP}.sql.gz"

mkdir -p "$BACKUP_ROOT"

echo "[1/4] Backing up PostgreSQL -> ${BACKUP_FILE}"
docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" exec -T postgres \
  pg_dump -U "${POSTGRES_USER:?POSTGRES_USER is required}" "${POSTGRES_DB:?POSTGRES_DB is required}" \
  | gzip -c > "$BACKUP_FILE"

echo "[2/4] Pulling images (${WEB_IMAGE}, ${MIGRATION_IMAGE})"
docker pull "$MIGRATION_IMAGE"
docker pull "$WEB_IMAGE"

echo "[3/4] Running Prisma migrations"
NETWORK_NAME="$(docker inspect -f '{{range $k,$v := .NetworkSettings.Networks}}{{$k}}{{end}}' areaforge-postgres)"
docker run --rm --network "$NETWORK_NAME" \
  -e "DATABASE_URL=postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD:?POSTGRES_PASSWORD is required}@postgres:5432/${POSTGRES_DB}" \
  "$MIGRATION_IMAGE"

echo "[4/4] Switching Web container and verifying /api/health"
AREAFORGE_IMAGE="$WEB_IMAGE" APP_VERSION="${TAG#v}" \
  docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" up -d --no-deps web

for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${WEB_PORT}/api/health" | grep -q '"ok":true'; then
    echo "Update succeeded: AreaForge ${TAG} is healthy."
    exit 0
  fi
  sleep 2
done

echo "Error: health check failed after switching to ${TAG}. Backup saved at ${BACKUP_FILE}." >&2
exit 1
