<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AreaForge Web 局部开发约定

先遵循根目录 [AGENTS.md](../../AGENTS.md)，再遵循以下 Web 层具体边界（均由根目录 `pnpm arch:check` 自动检查）：

- **数据访问**：页面、组件与 API 只能通过 `@areaforge/db` 公开入口访问数据库，不直接导入 `@prisma/client`。
- **共享 UI 原语**：表单与按钮原语归口 `components/ui/**`，业务 TSX 不新增非豁免的原生 `<input>` / `<select>` / `<textarea>` / `<button>`。
- **客户端边界**：浏览器请求归口 `lib/api/**`，DTO 归口 `lib/contracts/**`；业务组件与客户端适配器不直接调用 `fetch`、手写响应体解析或跨边界 `runtime-import` 服务端 `lib/study/**`。
- **异步竞争与草稿冲突**：并发请求与互斥批次使用 `lib/client/operation-gates.ts`；带 revision 的草稿需保留 `baseRevision` 并在冲突时保护用户输入。
- **组件复杂度**：非测试 TSX 单文件硬上限为 500 行，超限时拆分视图与控制器模块。
- **安全与运行边界**：首页 SSR 不触发真实 AI Provider 外呼；附件禁止进入 `public/`；Web runtime 不执行 Docker、备份、恢复、迁移或宿主机命令。
