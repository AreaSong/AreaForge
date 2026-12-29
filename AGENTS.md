# AreaForge Agent Guide

## 项目定位

- AreaForge 是面向个人长期备考的自我锻造与考研督战系统（单管理员私有 Web 应用，支持自定义工作区与动态科目管理）。
- 交流、注释、文档与提交说明默认使用**简体中文**；代码标识符、类型名、命令与文件名中的技术词保持**英文**。
- 产品与工程源事实以 `docs/**`、`prisma/schema.prisma` 与源码为准。

## 架构分层红线

改动前先读目标文件及直接调用方，严格遵守以下分层边界（由 `pnpm arch:check` 强制校验）：

- `packages/core`：纯业务规则与领域计算，**禁止**依赖 Next.js、React、Prisma、`packages/db`、浏览器 API 或环境变量。
- `packages/db`：集中封装 Prisma 与数据库访问；`apps/web` 的页面与组件**禁止**直接导入 `@prisma/client` 或深层路径，必须通过 `@areaforge/db` 公开入口访问。
- `packages/ai`：只生成建议与草稿，不直接读写数据库，也不静默覆盖用户学习记录。
- `packages/storage` 与附件安全：上传文件**禁止**放入 `apps/web/public/`，必须保存在私有 `UPLOAD_DIR` 并经鉴权 API 访问；PostgreSQL 仅存元数据、哈希与 URI。
- 服务器运维边界：Web runtime **禁止**直接执行 Docker、备份、恢复、数据库迁移或宿主机 Shell 命令；受控更新由服务器侧 `ops/update-agent` 与 `ops/github-release-updater` 完成。

## 常用开发与验证命令

改动完成后按影响范围运行验证，未实跑不宣称已验证：

- 完整门禁：`pnpm check`（串联 `arch:check`、`docs:links`、`typecheck`、`test`、`lint`、`db:validate`、`build`）
- 单项检查：`pnpm arch:check`、`pnpm docs:links`、`pnpm typecheck`、`pnpm test`、`pnpm lint`、`pnpm db:validate`、`pnpm build`
- 数据库辅助：`pnpm db:generate`、`pnpm db:migrate:dev`、`pnpm db:seed`、`pnpm ops:doctor`
- 本地容器测试池：`pnpm dev:test:refresh`、`pnpm dev:test:latest`、`pnpm dev:test:list`、`pnpm dev:test:stop`

## 高风险操作边界

以下操作必须先说明影响、风险、验证与回滚方案，经用户明确确认后再执行：

- 数据库迁移、数据修复、批量删除或清空记录。
- 删除用户附件、变更上传目录或修改备份/恢复策略。
- 认证、会话、密钥生命周期、加密与 AI 隐私数据最小化边界变更。
- 生产服务器操作、发布 Tag / GitHub Release 或远端 `git push`。
