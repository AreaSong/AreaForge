# AreaForge Web (`apps/web`)

AreaForge 的 Next.js 16（App Router）私有 Web 应用与 API 层。

## 目录结构

- `app/(app)/`：核心学习工作台页面（`/focus`、`/today`、`/knowledge`、`/test`、`/roadmap`、`/confirmations`、`/settings`）。
- `app/api/`：后端 Route Handlers，负责鉴权、输入校验与调用服务层。
- `components/`：业务界面组件及 `components/ui/` 共享原语。
- `lib/api/`：客户端请求封装与响应解析。
- `lib/contracts/`：前后端共享 DTO 与契约类型。
- `lib/client/`：浏览器端状态协调、离线同步与操作门禁。
- `lib/study/`、`lib/knowledge/`、`lib/auth/`：服务端业务服务层与环境校验。

## 开发与校验

在仓库根目录执行：

```bash
pnpm dev        # 启动开发服务器
pnpm test       # 运行单元测试
pnpm typecheck  # TypeScript 类型检查
pnpm lint       # ESLint 检查
pnpm arch:check # 校验前端组件边界、复杂度与分层约束
pnpm build      # 生产构建
```

更多项目文档见根目录 [README.md](../../README.md) 与 [文档索引](../../docs/README.md)。
