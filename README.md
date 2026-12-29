<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/brand/final/areaforge-logo-lockup-outlined-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/brand/final/areaforge-logo-lockup-outlined-light.svg">
  <img alt="AreaForge" src="assets/brand/final/areaforge-logo-lockup-outlined-light.svg" width="520">
</picture>

# AreaForge

**面向个人长期备考的自我锻造与考研督战系统。**

AreaForge 不是普通打卡软件，也不是泛化待办清单。它把直接学习、专注投入、知识证据、复盘与阶段调整串成一条长期学习闭环，持续回答两个核心问题：**这次是否真正学进去**，以及**接下来该如何复测与调整**。

[线上版本](https://forge.areasong.top/) · [产品定位](docs/product/charter.md) · [学习闭环](docs/product/learning-loop.md) · [使用指南](docs/guide/user-guide.md) · [文档索引](docs/README.md) · [自托管指南](docs/deployment/operator-onboarding.md) · [安全披露](SECURITY.md)

## 核心学习闭环

```text
首次设置 -> 今日判断 -> 专注计时 -> 活动收口 -> 知识证据与复测 -> 每日复盘 -> 周期报告与阶段调整
```

- **服务个人长期备考**：单管理员私有 Web 应用，支持自定义工作区、动态科目管理与安全科目合并。
- **五大一级工作台**：开始学习（`/focus`）、今日（`/today`）、知识（`/knowledge`）、检验（`/test`）、路线（`/roadmap`），配合顶部灵动岛全局状态调度与统一确认中心（`/confirmations`）。
- **明确的安全与 AI 边界**：AI 只生成建议或草稿，不静默修改用户记录；外部 AI Provider 默认关闭且仅在服务端持有密钥；附件保存在 `public/` 之外的私有目录并通过鉴权 API 访问；Web runtime 不直接执行服务器运维命令。

## 核心能力

| 模块 | 能力概览 |
|---|---|
| 开始学习 (`/focus`) | 选科目即刻开启大计时器、单一活动约束、本地优先离线恢复与结构化收口 |
| 今日行动 (`/today`) | 今日推荐行动、日期视图、任务债务处理、恢复模式与学习收口概览 |
| 知识证据 (`/knowledge`) | 独立知识点、考纲树与导入、掌握条件与证据、间隔复习、笔记、私有附件、错题本与知识画布 |
| 检验中心 (`/test`) | 专项复测、全科模拟考试、薄弱模块失分统计与整改草稿 |
| 路线规划 (`/roadmap`) | 阶段计划、滚动任务分配、计划收件箱、每日复盘与周报/月报校准 |
| AI 协助 (`/settings/ai`) | OpenAI-compatible Provider、结构化输出校验、本地规则回退与最小化上下文 |
| 私有交付 (`/settings/system`) | Docker Compose + PostgreSQL 持久化、备份恢复、Cosign 签名 GitHub Release 与服务器侧受控更新 |

## 工程结构

```text
apps/web          Next.js 16 私有 Web 应用与 API（App Router）
packages/core     平台无关业务规则（零 Next.js / React / Prisma / 浏览器依赖）
packages/db       PostgreSQL + Prisma 数据访问层
packages/ai       AI Provider 适配、结构化校验与规则回退
packages/auth     会话认证与密码哈希
packages/storage  私有附件安全存储规则
packages/ui       共享基础 UI 原语
packages/config   环境变量与运行时配置校验
prisma            数据模型与数据库迁移
docs              产品、架构、模块、UX、开发与部署文档
ops               服务器侧 GitHub Release updater、update-agent 与告警脚本
scripts           认证、品牌导出、种子数据、本地测试池与代码边界检查脚本
```

## 本地开发

环境要求：Node.js `24`、pnpm `11.7.0`、Docker Compose。

```bash
pnpm install
docker compose up -d postgres
cp .env.example .env
```

按 `.env.example` 填写本地配置（`AUTH_SESSION_SECRET`、`AUTH_ADMIN_EMAIL`、`UPLOAD_DIR` 等），并生成管理员密码哈希写入 `AUTH_ADMIN_PASSWORD_HASH`：

```bash
pnpm auth:hash '<your-password>'
```

执行数据库迁移、初始化管理员并启动开发服务：

```bash
pnpm db:generate
pnpm db:migrate:dev
pnpm db:seed
pnpm dev
```

默认访问地址为 `http://localhost:3000`。详细说明见 [本地开发与环境搭建](docs/development/setup.md)。

## 常用命令

| 命令 | 用途 |
|---|---|
| `pnpm dev` | 启动本地开发服务器 |
| `pnpm check` | 运行完整本地门禁（架构边界、文档链接、类型检查、单测、Lint、Prisma 校验、构建） |
| `pnpm arch:check` | 检查分层依赖、前端组件边界、组件行数上限与品牌资源 |
| `pnpm docs:links` | 检查全仓 Markdown 相对路径链接完整性 |
| `pnpm typecheck` | 生成 Prisma Client 并运行全仓 TypeScript 类型检查 |
| `pnpm test` | 运行全仓单元测试 |
| `pnpm lint` | 运行 Web ESLint 检查 |
| `pnpm build` | 构建生产版 Next.js 应用 |
| `pnpm db:migrate:dev` / `pnpm db:seed` | 本地开发迁移与管理员初始化 |
| `pnpm dev:test:refresh` / `pnpm dev:test:latest` | 本地三槽位生产构建容器测试池 |
| `pnpm ops:doctor` | 数据库状态一致性只读诊断 |

## 部署与更新

生产环境采用 Docker Compose + PostgreSQL + Nginx HTTPS，并通过 GitHub Release 发布的不可变镜像与 Cosign 签名资产完成服务器侧受控更新与回滚。详见：

- [版本发布与服务器运维](docs/development/release-and-ops.md)
- [操作者上手指南](docs/deployment/operator-onboarding.md)
- [Docker Compose 部署](docs/deployment/docker-compose.md)
- [GitHub Release Updater](docs/deployment/github-release-updater.md)
- [备份与恢复](docs/deployment/backup-restore.md)
- [版本历史](CHANGELOG.md)
