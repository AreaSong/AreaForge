# 本地开发与环境搭建

## 前置要求

- Node.js `24`
- pnpm `11.7.0`
- Docker 与 Docker Compose（用于运行本地 PostgreSQL 或生产构建验证）

## 1. 安装依赖与启动数据库

```bash
pnpm install
docker compose up -d postgres
```

默认开发数据库连接为 `postgresql://areaforge:areaforge@127.0.0.1:54329/areaforge`。

## 2. 配置环境变量

从 `.env.example` 复制创建本地 `.env`：

```bash
cp .env.example .env
```

首次启动至少确认以下配置项：

- `DATABASE_URL`：指向本地 PostgreSQL 实例。
- `AUTH_SESSION_SECRET`：不少于 32 字符的本地随机密钥。
- `AUTH_ADMIN_EMAIL`：管理员登录邮箱。
- `AUTH_ADMIN_PASSWORD_HASH`：通过 `pnpm auth:hash '<your-password>'` 生成的密码哈希。
- `UPLOAD_DIR`：指向 `apps/web/public` 之外的本机可写绝对路径。
- `APP_VERSION`：与根 `package.json` 的版本号保持一致。

## 3. 数据库迁移与初始化

```bash
pnpm db:generate
pnpm db:migrate:dev
pnpm db:seed
```

普通 seed 只初始化管理员账户，不预置业务科目；首次登录后在 `/settings/exams` 建立备考工作区和自定义科目即可。如需填充演示数据，可运行 `pnpm db:seed:test`。

## 4. 启动应用与日常检查

```bash
pnpm dev        # 启动开发服务器（http://localhost:3000）
pnpm check      # 运行完整质量门禁（架构边界、文档链接、类型检查、测试、Lint、Prisma 校验、构建）
pnpm test       # 运行全部 workspace 单元测试
pnpm typecheck  # 运行全部 workspace TypeScript 检查
```

如需本地验证生产镜像构建，可直接运行：

```bash
docker build --file infra/docker/web.Dockerfile .
docker build --file infra/docker/migration.Dockerfile .
```

更多 Docker 部署说明见 [Docker Compose 部署](../deployment/docker-compose.md)。
