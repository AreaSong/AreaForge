# AreaForge 文档索引

本目录保存 AreaForge 的产品定义、架构边界、模块设计、交互规范与部署运维文档。

## 文档导航

| 目录 | 说明 | 核心入口 |
|---|---|---|
| `docs/product/` | 产品定位、学习闭环、PRD 与演进路线 | [产品 Charter](product/charter.md) · [学习闭环](product/learning-loop.md) · [功能范围](product/feature-scope.md) · [PRD](product/prd.md) · [路线图](product/roadmap.md) |
| `docs/guide/` | 上手步骤、用户使用说明、配置项与 FAQ | [快速开始](guide/getting-started.md) · [使用指南](guide/user-guide.md) · [配置参考](guide/configuration.md) · [FAQ](guide/faq.md) |
| `docs/architecture/` | 系统分层、工程结构、数据模型、API 与边界设计 | [架构总览](architecture/overview.md) · [工程结构](architecture/project-structure.md) · [数据模型](architecture/data-model.md) · [API 边界](architecture/api-surface.md) · [认证与安全](architecture/auth-security.md) · [AI 边界](architecture/ai-boundary.md) · [文件存储](architecture/file-storage.md) |
| `docs/modules/` | 各业务模块规则与领域模型说明 | 涵盖工作区、今日、计时、任务、债务、恢复模式、考纲、知识点、笔记、错题、复测、模考、复盘、阶段计划、周期报告与 AI 建议 |
| `docs/ux/` | 导航体系、工作台布局、UI 原语、动态主题与品牌规范 | [应用壳层与布局](ux/application-shell-and-workbench-layouts.md) · [站点导航](ux/site-navigation.md) · [共享 UI 基础](ux/shared-ui-foundations.md) · [专注计时](ux/focus-timer.md) · [品牌素材](ux/brand-assets.md) |
| `docs/development/` | 本地开发搭建、测试池使用与发布运维流程 | [本地开发与环境搭建](development/setup.md) · [版本发布与服务器运维](development/release-and-ops.md) |
| `docs/deployment/` | 自托管生产部署、更新代理、备份恢复与告警 | [操作者上手](deployment/operator-onboarding.md) · [Docker Compose](deployment/docker-compose.md) · [GitHub Release Updater](deployment/github-release-updater.md) · [备份与恢复](deployment/backup-restore.md) · [告警配置](deployment/alerting.md) |
| `docs/security/` | 威胁模型与文件/AI 安全边界 | [威胁模型](security/threat-model.md) · [文件与 AI 安全](security/file-ai-safety.md) |
| `docs/adr/` | 关键架构决策记录（ADR） | [技术栈](adr/0001-tech-stack.md) · [私有 Web 优先](adr/0002-private-web-first.md) · [PostgreSQL 主状态](adr/0003-postgresql-primary-state.md) · [AI 适配边界](adr/0004-ai-adapter-boundary.md) |
