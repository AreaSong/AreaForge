# 工程结构

## 当前目录结构

```text
AreaForge/
  AGENTS.md
  README.md
  CHANGELOG.md
  package.json
  pnpm-workspace.yaml
  docker-compose.yml
  docker-compose.prod.yml
  .env.example
  .gitignore

  apps/
    web/                 Next.js 16 私有 Web 应用与 API（App Router）

  packages/
    core/                平台无关业务规则（零 Next.js / React / Prisma / 浏览器依赖）
    db/                  PostgreSQL + Prisma 数据访问层
    ai/                  AI Provider 适配、结构化输出校验与本地回退
    auth/                会话认证与密码哈希
    storage/             私有附件安全存储规则
    ui/                  共享基础 UI 原语

  prisma/
    schema.prisma
    migrations/

  infra/
    docker/              web.Dockerfile 与 migration.Dockerfile
    nginx/               Nginx HTTPS 反向代理示例配置

  ops/
    deploy/              服务器侧轻量更新脚本（备份 + 迁移 + 切换 + 健康检查）
    alerting/            可选 systemd 告警通知脚本

  scripts/
    auth/                密码哈希生成（hash-password.ts）
    db/                  管理员初始化与测试种子数据
    ops/                 数据库一致性只读诊断（data-integrity-doctor.ts）
    quality/             架构边界、文档断链、密钥扫描与发布准入检查

  docs/
    product/             产品定位、学习闭环、PRD、功能范围与路线图
    architecture/        架构总览、工程结构、数据模型、API 与安全边界
    adr/                 关键技术决策记录
    modules/             业务模块规则与领域模型说明
    ux/                  界面布局、导航体系、UI 基础与品牌规范
    development/         本地环境搭建与版本发布运维指南
    deployment/          自托管部署、Docker Compose、备份恢复与告警
    guide/               用户上手指南、配置参考与 FAQ
    security/            威胁模型与文件/AI 安全边界

  assets/
    brand/final/         README 深浅色矢量 Logo
```

## 设计取舍

- 单管理员私有 Web 应用优先，保持 `apps/web` + 6 个高内聚共享包的清晰分层。
- 使用 pnpm workspace 直接编排任务，不引入额外构建编排框架；所有边界检查由根目录 `pnpm check` 统一守卫。
- 文档聚焦产品事实、架构边界与实用运维指南，不在主仓库堆砌过程快照与临时任务流水账。
