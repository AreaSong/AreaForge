# 版本发布与服务器运维

AreaForge 采用 **Docker Compose + PostgreSQL + Nginx HTTPS + GitHub Release Updater** 的单机私有部署模式。Web 应用只负责提供业务界面和提交受控更新请求，**严禁在 Web runtime 内直接执行 Docker、备份、恢复或数据库迁移命令**。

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

1. 运行完整校验（密钥扫描、ShellCheck、生产依赖审计、`pnpm check`、SBOM 冒烟测试）。
2. 通过 `release:admission` 与 `release:identity:probe` 校验版本一致性与镜像不可覆盖性。
3. 构建并推送 `ghcr.io/<owner>/areaforge-web:<tag>` 与 `ghcr.io/<owner>/areaforge-migration:<tag>` 镜像。
4. 生成 `areaforge-release-manifest.json`、`areaforge-sbom.spdx.json`、`areaforge-provenance.json`、`SHA256SUMS`，并使用 Cosign 私钥签名生成 `SHA256SUMS.sig`（稳定版缺少签名密钥时直接失败）。
5. 发布 GitHub Release 并附带上述全部资产与 `docker-compose.prod.yml`。

## 2. 服务器侧更新与回滚

服务器侧使用 `ops/github-release-updater/areaforge-updater.sh` 执行受控更新，默认配置 `AREAFORGE_REQUIRE_SIGNATURE=true` 与 `AREAFORGE_AUTO_APPLY=none`（不静默自动更新）：

```bash
# 检查新版本
sudo /opt/areaforge/ops/github-release-updater/areaforge-updater.sh \
  check --config /etc/areaforge/updater.env

# 显式应用指定版本（自动验签、备份、执行 migration 镜像、切换容器与健康检查）
sudo /opt/areaforge/ops/github-release-updater/areaforge-updater.sh \
  apply --yes --tag v1.3.0 --config /etc/areaforge/updater.env
```

Web 端的 `/settings/system` 版本中心只能向共享状态目录写入受控更新请求，由宿主机上的 `ops/update-agent/areaforge-update-agent.sh` 校验并调用 updater 执行。

## 3. 数据完整性检查与备份恢复

- 只读状态巡检：`pnpm ops:doctor`（检查重复活跃计时、任务与会话状态一致性等，只读不写数据）。
- 完整部署、备份恢复与告警配置详见：
  - [操作者上手指南](../deployment/operator-onboarding.md)
  - [Docker Compose 部署](../deployment/docker-compose.md)
  - [GitHub Release Updater 说明](../deployment/github-release-updater.md)
  - [备份与恢复](../deployment/backup-restore.md)
  - [告警通知配置](../deployment/alerting.md)
