# AreaForge 服务器侧部署与更新

`ops/deploy/update.sh` 是面向单机 Docker Compose 自托管的轻量更新脚本，遵循「Web 进程不直接操作宿主机 Docker 或数据库迁移」的安全边界。

## 用法

在服务器项目根目录执行：

```bash
./ops/deploy/update.sh v1.3.0
```

脚本按顺序执行四个步骤：

1. 通过 `pg_dump` 压缩备份当前 PostgreSQL 数据库到 `backups/`；
2. 从 GHCR 拉取目标 tag 的 `areaforge-migration` 与 `areaforge-web` 镜像；
3. 运行一次性 `areaforge-migration` 容器执行 `prisma migrate deploy`；
4. 切换 `web` 容器到目标镜像，并轮询本机 `http://127.0.0.1:${WEB_PORT:-3000}/api/health` 确认健康。

## 回滚

若需回滚到上一版本：

1. 恢复对应时间戳的 SQL 备份（如有破坏性迁移）；
2. 将 `.env` 中的 `AREAFORGE_IMAGE` 与 `APP_VERSION` 改回旧版本 tag 并执行 `docker compose -f docker-compose.prod.yml up -d web`。

更多部署与恢复细节见 [版本发布与服务器运维](../../docs/development/release-and-ops.md) 与 [备份与恢复](../../docs/deployment/backup-restore.md)。
