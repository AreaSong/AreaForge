# AreaForge GitHub Release Updater

本目录包含面向服务器侧的 GitHub Release 更新脚本。更新执行逻辑位于 Web runtime 之外：AreaForge 页面与 API 不直接执行 Docker、备份、恢复或数据库迁移命令。

## 发布资产与校验机制

`.github/workflows/release.yml` 在发布稳定版本时会构建并推送 `areaforge-web` 与 `areaforge-migration` 镜像，同时发布以下资产：

- `areaforge-release-manifest.json`
- `areaforge-sbom.spdx.json`
- `areaforge-provenance.json`
- `docker-compose.prod.yml`
- `SHA256SUMS` 与 `SHA256SUMS.sig`（Cosign 签名，稳定版发布强校验）

更新脚本默认启用 `AREAFORGE_REQUIRE_SIGNATURE=true` 与 `AREAFORGE_AUTO_APPLY=none`，下载资产后会校验 `SHA256SUMS` 与 Cosign 签名，并在切换前自动备份数据库与配置文件。

## 运行模式

- `check`：检查最新 Release manifest，报告是否存在可用更新。
- `run`：检查并根据 `AREAFORGE_AUTO_APPLY` 策略决定是否应用。
- `apply --yes`：显式应用指定 tag 或最新版本。

手动执行更新示例：

```bash
sudo /opt/areaforge/ops/github-release-updater/areaforge-updater.sh \
  apply --yes --tag v1.2.0 --config /etc/areaforge/updater.env
```

## Systemd 定时任务配置

```bash
sudo cp ops/github-release-updater/areaforge-updater.env.example /etc/areaforge/updater.env
sudo chmod 600 /etc/areaforge/updater.env
sudo cp ops/github-release-updater/areaforge-updater.service /etc/systemd/system/
sudo cp ops/github-release-updater/areaforge-updater.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now areaforge-updater.timer
```

## Web 版本中心受控更新协作

Web 端的版本中心只向共享的 `ops-state` 目录提交受控请求（check / apply / rollback / policy）；服务器侧的 `ops/update-agent/areaforge-update-agent.sh` 负责消费请求并调用本更新脚本，Web 进程本身不持有宿主机运维权限。

可通过 `AREAFORGE_EXTRA_SMOKE_COMMAND` 配置更新后的只读冒烟检查脚本（例如 `/opt/areaforge/ops/update-agent/areaforge-release-readonly-smoke.sh`）。详细部署与恢复说明见 [GitHub Release Updater 文档](../../docs/deployment/github-release-updater.md) 与 [发布与运维指南](../../docs/development/release-and-ops.md)。
