# 贡献指南

感谢关注 AreaForge。这是一个面向个人长期备考的单管理员私有 Web 应用，欢迎提交 Issue 反馈与聚焦明确的小范围 PR；较大范围的功能改动请先开 Issue 讨论再实施。

## 开始之前

- 产品定位与范围：[产品 Charter](docs/product/charter.md) 与 [功能范围](docs/product/feature-scope.md)。
- 本地环境搭建：[本地开发与环境搭建](docs/development/setup.md)。
- 工程分层约束：[架构总览](docs/architecture/overview.md) 与 [AGENTS.md](AGENTS.md)。核心规则：`packages/core` 平台无关；页面不直接调用 Prisma；上传文件不进 `public/`。

## 提交 Issue

- 使用仓库提供的 Issue 模板（Bug 报告、功能建议、运维支持）。
- 不要在公开 Issue 中粘贴生产日志、`.env`、密钥、数据库链接或个人隐私学习数据，详见 [SUPPORT.md](SUPPORT.md)。
- 安全漏洞请按 [SECURITY.md](SECURITY.md) 走私密披露渠道，不要在公开 Issue 中暴露利用细节。

## 提交 PR

1. 从 `main` 创建特性分支，保持单一主题与清晰改动边界。
2. 提交说明与文档默认使用中文，代码标识符保持英文。
3. 提交前在本地通过完整门禁：`pnpm check`（含架构边界、文档链接、类型检查、单测、Lint、Prisma 校验与构建）。
4. 涉及数据库迁移、认证与会话、文件存储安全、AI 隐私边界或部署更新链路的改动，请在 PR 中说明影响、验证方式与回滚思路。
