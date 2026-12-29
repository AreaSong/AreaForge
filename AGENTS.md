# AreaForge V2 Agent Guide

## 项目定位

- AreaForge V2 是面向个人长期备考的 **Local-First 多端个人学习与督战系统**（Rust + SQLite WAL + Tauri v2 + React 19），覆盖 macOS、Windows、iOS、iPadOS、Android 与 Web PWA。
- 交流、注释、提交说明与文档默认使用**简体中文**；代码标识符、类型名、命令与文件名保持**英文**。
- 源事实以 `crates/forge-core/src/schema.rs`、`crates/forge-core/src/models.rs`、`apps/ui/src/types/domain.ts` 与源码为准。

## 架构分层红线

- `crates/forge-core`：纯本地领域引擎与 SQLite WAL 存储层，**禁止**引入 HTTP 客户端、OpenSSL/TLS 或任何桌面/浏览器 GUI 依赖，确保 iOS / Android / Windows / macOS 零障碍交叉编译。
- `crates/forge-server`：自托管 Axum 同步与 Web 托管服务，复用 `forge-core` 同一套存储逻辑；附件必须按 SHA-256 存于私有 `FORGE_DATA_DIR/uploads/` 并经鉴权 API 读取，**禁止**将用户上传文件写入静态公开目录。
- `apps/tauri/src-tauri`：Tauri v2 原生宿主；所有桌面专属 API（菜单栏托盘 `tray-icon`、窗口置顶与尺寸切换）必须使用 `#[cfg(desktop)]` 严格隔离，确保移动端编译通过。
- `apps/ui`：单一响应前端，通过 `apps/ui/src/bridge/transport.ts` 透明切换 Tauri `invoke()` 与 Web `/api/*`，业务逻辑与状态同步以 Rust 核心为准。

## 常用验证命令

改动完成后按影响范围实跑以下检查，未实跑不宣称已验证：

- 完整门禁：`pnpm check`（串联 `pnpm check:ui` 与 `pnpm check:rust`）
- 前端门禁：`pnpm check:ui`（`tsc --noEmit`、`tsx --test`、`vite build`）
- Rust 门禁：`pnpm check:rust`（`cargo fmt --check`、`cargo clippy -D warnings`、`cargo test --workspace`）
- 原生宿主检查：`cargo clippy --manifest-path apps/tauri/src-tauri/Cargo.toml --all-targets -- -D warnings` 与 `cargo check --manifest-path apps/tauri/src-tauri/Cargo.toml --target aarch64-apple-ios`
- 运维脚本与容器：`pnpm shellcheck:ops`、`docker build -t areaforge-server:local .`

## 高风险操作边界

以下操作必须先说明影响、风险与回滚方案，经用户明确确认后再执行：

- 修改 SQLite schema、同步协议（HLC/LWW）或批量清理/迁移用户数据。
- 修改 Bearer 鉴权逻辑、附件路径校验或 AI 隐私外发边界。
- 生产服务器操作、发布 Git Tag / GitHub Release 或远端强制推送。
