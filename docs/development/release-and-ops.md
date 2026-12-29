# 版本发布与服务器运维

AreaForge 采用 **Docker Compose + PostgreSQL + Nginx HTTPS** 的单机私有部署模式。Web 应用只处理业务请求，**严禁在 Web runtime 内直接执行 Docker、备份、恢复或数据库迁移命令**。

## 1. 发布流程（GitHub Release）

发布新版本前：

1. 确认所有 workspace `package.json` 版本号与目标版本 `X.Y.Z` 对齐，并更新 [CHANGELOG.md](../../CHANGELOG.md)。
2. 本地通过完整检查：`pnpm check`。
3. 合并到 `main` 后，在目标提交创建并推送 annotated tag（例如 `v1.3.0`）：

```bash
git tag -a v1.3.0 -m "Release v1.3.0"
git push origin v1.3.0
```

推送 `v*.*.*` tag 后，`.github/workflows/release.yml` 自动完成以下流程：

1. 运行完整校验（密钥扫描、ShellCheck、生产依赖审计、`pnpm check`）。
2. 通过 `release:admission` 与 `release:identity:probe` 校验版本一致性与镜像不可覆盖性。
3. 构建并推送 `ghcr.io/<owner>/areaforge-web:<tag>` 与 `ghcr.io/<owner>/areaforge-migration:<tag>` 镜像。
4. 生成包含镜像不可变 digest 的 `areaforge-release-manifest.json` 与 `SHA256SUMS`，并随 `docker-compose.prod.yml` 发布 GitHub Release。

## 2. 服务器侧更新与回滚

服务器侧使用轻量脚本 [ops/deploy/update.sh](../../ops/deploy/update.sh) 完成受控更新：

```bash
./ops/deploy/update.sh v1.3.0
```

脚本按顺序执行：数据库 `pg_dump` 压缩备份 → 拉取 `migration` / `web` 镜像 → 运行一次性 `migration` 容器执行 `prisma migrate deploy` → 切换 `web` 容器 → 轮询本机 `/api/health` 确认健康。

## 3. 数据一致性诊断与备份恢复

- 只读状态巡检：`pnpm ops:doctor`（检查活跃计时、任务与会话状态一致性，只读不写数据）。
- 完整部署、备份恢复与告警配置详见：
  - [操作者上手指南](../deployment/operator-onboarding.md)
  - [Docker Compose 部署](../deployment/docker-compose.md)
  - [备份与恢复](../deployment/backup-restore.md)
  - [告警通知配置](../deployment/alerting.md)
  - [部署更新脚本说明](../../ops/deploy/README.md)
