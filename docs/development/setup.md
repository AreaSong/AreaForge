# 本地开发与环境搭建

## 前置要求

- Node.js `24`
- pnpm `11.7.0`
- Docker 与 Docker Compose（用于运行本地 PostgreSQL 及可选的本地生产构建测试池）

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

普通 seed 只初始化管理员账户，不预置业务科目；首次登录后在 `/settings/exams` 建立备考工作区和自定义科目即可。如需填充完整演示数据用于本地体验或验证，可运行：

```bash
pnpm db:seed:test
```

## 4. 启动应用与日常检查

```bash
pnpm dev        # 启动开发服务器（http://localhost:3000）
pnpm check      # 运行完整质量门禁（架构边界、文档链接、类型检查、测试、Lint、Prisma 校验、构建）
pnpm test       # 运行全部 workspace 单元测试
pnpm typecheck  # 运行全部 workspace TypeScript 检查
```

## 5. 本地容器测试池（可选）

需要用生产构建（`next build` + standalone）进行浏览器验证或版本对比时，使用内置的三槽位测试池（端口 `43171/43172/43173`）：

```bash
pnpm dev:test:refresh -- --note "当前迭代"
pnpm dev:test:snapshot -- --note "保留对比版本"
pnpm dev:test:latest
pnpm dev:test:list
pnpm dev:test:stop -- --slot 1
```

测试池只负责构建和替换本地 Web 容器，不会自动执行破坏性迁移，也不会触碰生产环境。更多 Docker 部署细节见 [Docker Compose 部署](../deployment/docker-compose.md)。
