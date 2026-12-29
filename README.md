# AreaForge V2

面向个人长期备考与深度自学的 **Local-First（本地优先）多端同步系统**。  
基于 **Rust + SQLite WAL + Tauri v2 + React 19** 构建，一套核心引擎与响应式界面原生覆盖 **macOS / Windows / iOS / iPadOS / Android / Web PWA**，并配套超轻量单容器自托管同步服务器。

---

## 核心特性

1. **今日行动（Today）**：目标考试倒计时、智能下一步行动卡片、今日任务内联增删与一键带入专注秒表、到期 FSRS 卡片提醒、每日一句话复盘与 AI 督战诊断。
2. **专注秒表（Focus）**：正计时心流秒表、全局唯一活跃会话跨设备接力、macOS 菜单栏 / Windows 托盘实时计时、Always-on-Top 迷你悬浮小窗、零摩擦一键收口（理解度 1~5、最小产出与顺手沉淀错题/闪卡）。
3. **考纲·闪卡·错题库（Vault）**：Desktop & iPad 分栏视图（左侧动态考纲树与掌握度自动汇总，右侧错题/闪卡检索）、完整 KaTeX 数学公式渲染（`$...$` 与 `$$...$$`）、移动端拍照/上传题图、AI 一键提炼闪卡，以及内置四键 **FSRS 间隔复习器**（`重来 / 困难 / 良好 / 简单` + 快捷键 `Space / 1~4`）。
4. **模考与趋势洞察（Insights）**：近 7/14 天有效专注统计、14 天专注热力柱图、分科目投入与掌握度对比、模考成绩曲线与在线录入、薄弱考点失分排行。
5. **多端同步与私有部署（Settings）**：工作区与动态科目完全自定义、基于 **HLC（混合逻辑时钟）+ LWW（最后写入胜出）** 的增量双向同步、OpenAI 兼容接口配置（留空自动回退确定性本地引擎）。

---

## 仓库架构

```text
AreaForge/
├── crates/
│   ├── forge-core/        # 纯 Rust 领域引擎：SQLite WAL、FSRS 调度、HLC/LWW 增量同步、Demo 种子
│   └── forge-server/      # Axum 同步与 Web 托管服务端：REST API、Bearer 鉴权、SHA-256 私有附件、AI 代理
├── apps/
│   ├── ui/                # 统一响应式前端（React 19 + Tailwind v4 + KaTeX，自动适配 Desktop / iPad / Mobile）
│   └── tauri/             # Tauri v2 多端原生宿主（macOS / Windows / iOS / iPadOS / Android + 桌面托盘）
├── ops/deploy/update.sh   # 生产服务器一键备份与升级脚本
├── Dockerfile             # 单容器多阶段构建（静态前端 + Rust 服务端 + SQLite）
└── docker-compose.yml     # 零外部数据库依赖的单容器编排
```

---

## 本地开发

环境要求：Rust `1.85+`、Node.js `22+`、pnpm `11+`。

```bash
# 1. 安装前端与 Tauri CLI 依赖
pnpm install

# 2. 运行全量质量门禁（UI 类型检查/单测/构建 + Rust fmt/clippy/单测与集成测试）
pnpm check

# 3. 启动 Web + 同步服务器模式（访问 http://localhost:3000）
pnpm build:ui
FORGE_ALLOW_UNAUTHENTICATED=true cargo run -p forge-server

# 4. 启动原生桌面端开发模式（macOS / Windows，本地 SQLite 零延迟）
pnpm dev:desktop
```

### iOS / iPadOS 与多端构建

```bash
# 初始化并检查 iOS / iPadOS 原生工程（需 macOS + Xcode）
pnpm --filter @areaforge/tauri tauri ios init
cargo check --manifest-path apps/tauri/src-tauri/Cargo.toml --target aarch64-apple-ios

# 打包当前桌面端安装包（macOS .dmg / Windows .msi）
pnpm build:desktop
```

推送 `v*.*.*` Tag 至 GitHub 后，`.github/workflows/release.yml` 将自动并行构建并发布：
- macOS `.dmg`
- Windows `.msi` / `.exe`
- Android `.apk`
- GHCR 单容器服务端镜像 `ghcr.io/areasong/areaforge`

---

## 服务器一键部署（单容器 SQLite）

无需安装 PostgreSQL 或 Redis，全部数据保存在 `./data/areaforge.db` 与 `./data/uploads/`：

```bash
cp .env.example .env
# 编辑 .env 设置强随机 FORGE_SYNC_TOKEN
docker compose up -d
```

后续升级执行 `./ops/deploy/update.sh`，脚本会自动备份 SQLite 数据库、拉取最新镜像并校验 `/api/health`。
