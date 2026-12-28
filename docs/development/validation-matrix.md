# 验证矩阵

## 原则

验证从改动范围出发，选择最小充分集合。不要因为任务小就不验证，也不要每次都默认跑最大集合。

不能运行的验证必须说明原因。没有验证，不宣称完成。

涉及 `pnpm ops:status` 或 `pnpm ops:handoff` 输出格式时，默认 JSON、对应 `*:validate <json>` 和 `--summary` 人读摘要都要运行；JSON 是机器接口，摘要只用于维护窗口快速阅读，不能替代 validator、live evidence 或长期运营 gate。`sourceSnapshot.protectedPathFingerprint` 和 `releaseEvidenceGaps` 是 `ops:status` JSON 契约的一部分，`ops:handoff` 和 `ops:long-term:snapshot` 也必须保留同一 fingerprint 绑定。变更 protected path 集合、fingerprint 算法、release evidence gap 摘要或对应 validator 时，至少运行 `pnpm ops:status`、`pnpm ops:status:validate <operability-status.json>`、`pnpm ops:status:selftest`、`pnpm ops:status:validate:selftest`、`pnpm ops:handoff`、`pnpm ops:handoff:validate <operational-handoff.json>`、`pnpm ops:handoff:selftest`、`pnpm ops:handoff:validate:selftest`、`pnpm ops:long-term:snapshot:selftest`、`pnpm ops:readonly-side-effect:selftest`、`pnpm docs:readiness` 和 `git diff --check`。

`ops:handoff:validate` 默认必须返回 `bindingStatus: current`；格式合法但 source hash 或 protected fingerprint 已漂移的记录必须失败。`--shape-only` 仅用于历史归档并返回 `bindingStatus: unavailable`，不能支持当前维护、release 或生产健康声明。

涉及 `pnpm ops:backup-restore:preview` 输出格式时，validator 必须校验 `blockingGaps` 与 `evidenceInventory` 完全派生一致，并保留 metadata-only、no-secret、no-server-command 边界；`releaseEvidenceBundleHash` 必须和三类 backup hash 一起进入机器可读缺口清单。schema v2 必须绑定 package、生成/校验实现、Release record、可选 restore drill record 和组合 `sourceSetHash`；生成期间输入变化必须失败，默认 validator 必须重新生成完整 current preview，并在记录修改/删除/symlink 替换、package/实现漂移或派生内容篡改时失败并输出 `bindingStatus: current`。历史 schema v1/v2 只允许显式 `--shape-only`，输出 `bindingStatus: unavailable`；至少运行 `pnpm ops:backup-restore:preview:selftest`、真实 preview 生成、默认 validator、`pnpm quality:operability:typecheck` 和 `git diff --check`。

涉及目录责任、路径分级、`governance:changed-paths` 或 `governance:protected-path-review:*` 时，至少运行 `pnpm governance:changed-paths --summary`、`pnpm governance:changed-paths:selftest`、`pnpm governance:protected-path-review:selftest`、`pnpm ops:readonly-side-effect:selftest`、`pnpm governance:preflight`、`pnpm docs:readiness`、`pnpm docs:completion` 和 `git diff --check`。路径报告只能从已见路径推导 routine/protected-path/high-risk 审阅级别，不能提供高风险确认或生产证据；审阅记录校验只约束字段、fingerprint 形态、decision consistency 与 no-write safety facts，不读取 git diff，也不证明工作区干净或所有路径已被审阅。

涉及 residual schema V2、task promotion 或 accepted exception 时，至少运行 `pnpm residuals:validate:selftest`、`pnpm residuals:validate`、`pnpm tasks:doctor:selftest`、`pnpm tasks:doctor`、`pnpm residuals:review-due:selftest`、`pnpm residuals:promotion-preview:selftest`、`pnpm residuals:promotion-preview`、`pnpm docs:readiness` 和 `git diff --check`。权威 reader/validator 必须校验每个 item 的 exact keys、`taskRefs` 与 task YAML `residualRiskIds` 双向绑定、`executableNow=true` 的 active task/有效 waiver 支撑，以及 accepted exception 的状态、来源、到期日、重新打开条件和 canonical `basisHash`；所有 status/support/release/governance 消费者必须 fail closed，不得把 V1、无效或部分台账投影为成功。promotion preview 只能形成只读人工复核输入，不得生成目标路径、创建/移动任务、修改台账或自动关闭 residual。

涉及 enterprise residual 覆盖、控制面持续复核清单、`scripts/quality/enterprise-operability-residual-coverage.ts`、`scripts/quality/enterprise-operability-preflight.selftest.ts` 或对应 preflight 时，运行 `pnpm enterprise:operability:preflight:selftest` 和 `pnpm enterprise:operability:preflight`。selftest 必须证明权威 V2 台账与 `## 当前必须持续复核的证据` 章节全量双向一致，并覆盖新增未同步、清单外孤儿、重复条目、缺少 metadata 和章节边界异常；不得退回整篇文档字符串搜索。

涉及 `docs/development/release-evidence-closeout-contract.md`、`scripts/quality/release-closeout-binding.ts`、`scripts/quality/release-closeout-binding.selftest.ts`、SC-002/OPS-005/OPS-006/UX 的 Release 后证据提交绑定时，运行 `pnpm release:closeout:binding:selftest`、`pnpm ops:v11:browser-evidence:selftest`、`pnpm release:v11:admission:selftest`、`pnpm sc:sc-002:preflight:selftest`、`pnpm ops:ops-005:preflight:selftest`、`pnpm ops:ops-006:production:preflight:selftest`、`pnpm experience:review:selftest`、`pnpm governance:preflight`、`pnpm secrets:scan` 和 `git diff --check`。evidence-only 后代逐提交只允许契约精确白名单中的普通 redacted 文件；v1.1 浏览器目录只允许两份固定结构化 JSON、18 张固定 journey PNG、24 份固定 a11y observation JSON 和受限 runtime identity，其他截图、trace/video/auth state、merge、删除、任意 task/design 路径、symlink/executable、敏感内容及任何产品源码、migration、workflow、updater、依赖或运行配置变化必须失败并要求新 Release。

## 路径到验证

| 改动范围 | 最小验证 |
|---|---|
| `docs/**`、`README.md`、`AGENTS.md` | `rg` 检查旧引用和入口路径，`pnpm docs:readiness`，`pnpm docs:links`，`pnpm docs:evergreen`，`git diff --check`；若涉及完成声明、运行时写边界、release/ops/UX 残余项，补跑对应专项预检或记录校验；若新增完成声明记录，运行 `pnpm completion:evidence:validate <record>` |
| `scripts/dev/dev-test-*`、`scripts/quality/dev-test-pool.selftest.ts`、`infra/docker/web.dev-test.Dockerfile`、`package.json` 中 `dev:test:*`、本地测试池文档 | `pnpm dev:test:selftest`、`pnpm dev:test:typecheck`、`pnpm dev:test:latest -- --json`、`pnpm dev:test:doctor -- --json`、`pnpm dev:test:snapshot -- --dry-run --json`、`pnpm package-e:preflight`、`pnpm governance:preflight`、`pnpm docs:readiness`、`pnpm risk:preflight`、`pnpm check`、`git diff --check`；selftest 必须覆盖固定三槽、refresh 复用、snapshot FIFO、latest 不依赖槽位数字、FIFO 后 latest、失败候选不改变 latest、删除 latest 后回退、重复槽位/异名/端口拒绝、真实锁竞争和陈旧锁恢复，源码护栏必须保持 loopback bind、AI 外呼关闭、宿主机 standalone build 先于交换锁、测试镜像不重复安装依赖、失败回滚且无全局 prune/volume 删除。latest/doctor/dry-run 只证明当前本地池投影与选择计划，不证明真实镜像已构建、页面体验通过或生产状态变化 |
| `scripts/quality/arch-layer-boundary.ts`、`scripts/quality/docs-link-integrity.ts`、`scripts/quality/docs-evergreen-check.ts` 及对应 selftest | `pnpm arch:boundary`、`pnpm arch:boundary:selftest`、`pnpm docs:links`、`pnpm docs:links:selftest`、`pnpm docs:evergreen`、`pnpm docs:evergreen:selftest`、`git diff --check`；三者已并入 `pnpm check`。分层检查只做静态 import/用法扫描，不证明运行时行为；链接检查只验证仓库内相对路径存在，不校验外部 URL 可达性；evergreen 检查只做长期文档的禁用模式扫描，白名单见脚本内注释 |
| `assets/brand/**`、`scripts/brand/**`、`scripts/quality/brand-assets-validate.ts`、`docs/ux/brand-assets.md` | 运行 `pnpm brand:validate`；SVG 运行 `xmllint --noout`；PDF 用 `pdfinfo` 并渲染抽查；检查没有 `.DS_Store` 等元数据文件；运行 `pnpm docs:readiness` 和 `git diff --check`；若接入 Web favicon、PWA manifest 或 UI，再按 `apps/web/**` 运行 typecheck、lint、build 和桌面/移动截图验证 |
| `docs/deployment/operator-onboarding.md`、`scripts/quality/operator-onboarding-preflight.ts`、自托管上手入口 | `pnpm operator:onboarding:preflight`，`pnpm docs:readiness`，`pnpm ops:readiness`，`pnpm skills:validate`，`git diff --check` |
| `tasks/**`、`workflow/**` | 检查对应 `docs/**` 源事实是否存在，`pnpm tasks:doctor`，`pnpm docs:readiness`，`git diff --check`；若 task 绑定 residual，补跑 `pnpm residuals:validate`，确认 `taskRefs` 与 `residualRiskIds` 双向一致 |
| `.codex/skills-src/**`、`.agents/skills/**` | `pnpm skills:validate`，`git diff --check`；若 skill 改变企业治理、发布、运维、观测、事故、安全、上传/附件存储、供应链、残余风险、AI 或文档同步口径，补跑 `pnpm docs:readiness` 和 `pnpm risk:preflight` |
| `package.json`、`pnpm-workspace.yaml` | `pnpm install --frozen-lockfile` 或说明无法运行原因，`pnpm check`；涉及 `pg` / Prisma adapter 时补跑 `pnpm pg:trace-deprecation` |
| `SECURITY.md`、`.github/dependabot.yml`、`.github/pull_request_template.md`、`.gitleaksignore`、`docs/development/dependency-policy.md`、`docs/development/external-capability-admission.md`、`scripts/quality/secret-scan.ts`、`scripts/quality/governance-preflight.ts` | `pnpm secrets:scan`，`pnpm governance:preflight`，`pnpm docs:readiness`，`git diff --check`；Gitleaks 误报只允许按已核验 fingerprint 放行，不允许按整个文件、目录或规则放行 |
| `SUPPORT.md`、`.github/ISSUE_TEMPLATE/**`、`.github/pull_request_template.md`、`docs/development/support-intake.md`、`docs/development/support-bundle-preview.md`、`.codex/skills-src/areaforge-public-maintenance/**`、`scripts/quality/support-intake-preflight.ts`、`scripts/ops/support-bundle-preview.ts`、`scripts/quality/support-bundle-preview-validate.ts`、`scripts/quality/support-bundle-preview.selftest.ts`、`scripts/ops/backup-restore-preview.ts`、`scripts/quality/backup-restore-preview-validate.ts`、`scripts/quality/backup-restore-preview.selftest.ts` | `pnpm support:intake:preflight`，`pnpm ops:support:bundle-preview:selftest`，`pnpm ops:backup-restore:preview:selftest`，`pnpm governance:preflight`，`pnpm docs:readiness`，`pnpm skills:validate`，`git diff --check` |
| `scripts/quality/backup-restore-preview-source.ts`、backup/restore preview current source binding | `pnpm ops:backup-restore:preview:selftest`、真实 preview 生成和默认 validator、`pnpm quality:operability:typecheck`、`pnpm ops:readonly-side-effect:selftest`、`pnpm docs:readiness`、`git diff --check`；负向矩阵必须覆盖 record 修改/删除/symlink、package/实现漂移、派生内容重写和生成中途输入变化，历史 `--shape-only` 只能返回 `bindingStatus: unavailable` |
| `docs/development/error-recovery-matrix.md`、`docs/development/error-recovery-matrix.json`、`scripts/quality/error-recovery-matrix-validate.ts`、`scripts/quality/error-recovery-matrix-validate.selftest.ts` | `pnpm error-recovery:validate`、`pnpm error-recovery:selftest`、`pnpm enterprise:operability:preflight`、`pnpm docs:readiness`、`pnpm residuals:validate`、`pnpm check`、`git diff --check`；矩阵通过只证明错误提示、恢复动作、诊断入口、副作用边界和 residual 重新开启条件存在，不证明生产动作或 residual 关闭 |
| `docs/development/operations-lifecycle.md`、`docs/development/operations-lifecycle.json`、`scripts/quality/operations-lifecycle-validate.ts`、`scripts/quality/operations-lifecycle-validate.selftest.ts` | `pnpm ops:lifecycle:selftest`、`pnpm ops:lifecycle:validate`、`pnpm ops:lifecycle:typecheck`、`pnpm ops:readiness`、`pnpm maintenance:cadence:preflight`、`pnpm enterprise:operability:preflight`、`pnpm docs:readiness`、`git diff --check`；通过只证明 SLO 来源、incident transition、capability lifecycle、residual 绑定和只读安全事实一致，不证明生产 SLO、事故处置或真实退役完成 |
| `docs/development/post-release-observation-template.json`、`docs/development/post-release-observation-v*.json`、`scripts/quality/post-release-observation-validate.ts`、`scripts/ops/post-release-observation-status.ts`、Release 后 D14/D30 观察记录 | `pnpm release:post-observation:validate:selftest`、`pnpm release:post-observation:status:selftest`、`pnpm release:post-observation:validate <record>`、`pnpm release:post-observation:status <record>`、`pnpm ops:lifecycle:validate`、`pnpm maintenance:cadence:preflight`、`pnpm enterprise:operability:preflight`、`pnpm docs:readiness`、`git diff --check`。validator 严格校验 `mode=post_release_observation`、release identity、release record `{path,sha256}`、UTC 日历 D14/D30、观察项 status/summary/evidence、派生 checkpoint/overall gate 和五项 safetyFacts；status 只投影 `pending_observation`、`needs_attention`、`blocked`、`ready_for_human_review`，不证明生产健康、观测已执行或 residual 关闭 |
| `docs/development/governance-register.md`、`docs/development/governance-register.json`、`scripts/quality/governance-register-validate.ts`、`scripts/quality/governance-register-validate.selftest.ts` | `pnpm governance:register:selftest`、`pnpm governance:register:validate`、`pnpm governance:preflight`、`pnpm ops:status:selftest`、`pnpm docs:readiness`、`git diff --check`；通过只证明权威路径、accountable owner、已有 package script 门禁和复审触发器一致，不证明引用命令已执行、lifecycle 状态、生产激活或 residual 关闭 |
| `docs/development/operational-readiness.md`、`docs/development/support-bundle-preview.md`、`docs/development/production-smoke-alerting-strategy.md`、`docs/development/production-readonly-smoke-record-template.md`、`docs/development/ops-001-closure-packet-template.md`、`docs/development/ops-001-production-readonly-attempt-*.md`、`docs/development/alert-drill-record-template.md`、`docs/development/residual-risk-ledger.md`、`docs/development/residual-risk-ledger.json`、`docs/development/residual-closure-review-template.md`、`scripts/quality/ops-readiness-preflight.ts`、`scripts/quality/residual-ledger-validate.ts`、`scripts/quality/residual-evidence-preflight.ts`、`scripts/quality/residual-evidence-preflight.selftest.ts`、`scripts/quality/residual-closure-review-validate.ts`、`scripts/quality/residual-closure-review-validate.selftest.ts`、`scripts/ops/operability-status.ts`、`scripts/quality/operability-status-validate.ts`、`scripts/quality/operability-status-validate.selftest.ts`、`scripts/quality/operability-status.selftest.ts`、`scripts/ops/operational-handoff.ts`、`scripts/quality/operational-handoff-validate.ts`、`scripts/quality/operational-handoff-validate.selftest.ts`、`scripts/quality/operational-handoff.selftest.ts`、`scripts/quality/ops-readonly-side-effect.selftest.ts`、`scripts/ops/long-term-evidence-snapshot.ts`、`scripts/quality/long-term-evidence-snapshot-validate.ts`、`scripts/quality/long-term-evidence-snapshot.selftest.ts`、`scripts/ops/support-bundle-preview.ts`、`scripts/quality/support-bundle-preview-validate.ts`、`scripts/quality/support-bundle-preview.selftest.ts`、`scripts/ops/backup-restore-preview.ts`、`scripts/quality/backup-restore-preview-validate.ts`、`scripts/quality/backup-restore-preview.selftest.ts`、`scripts/ops/ops001-evidence-preflight.ts`、`scripts/quality/ops001-evidence-preflight.selftest.ts`、`scripts/quality/ops001-blocked-record-validate.ts`、`scripts/quality/ops001-blocked-record.selftest.ts`、`scripts/ops/generate-ops001-fallback-closure.ts`、`scripts/quality/ops001-fallback-closure.selftest.ts`、`scripts/ops/ops004-alert-evidence-preflight.ts`、`scripts/quality/ops004-alert-evidence-preflight.selftest.ts`、`scripts/ops/residual-review-due.ts`、`scripts/quality/prod-readonly-smoke-validate.ts`、`scripts/quality/prod-readonly-smoke-validate.selftest.ts`、`scripts/quality/prod-readonly-smoke-config-preflight.ts`、`scripts/quality/prod-readonly-smoke-config-preflight.selftest.ts`、`scripts/ops/generate-prod-readonly-smoke-record.ts`、`scripts/quality/prod-readonly-smoke-record.selftest.ts`、`scripts/ops/generate-ops001-closure-packet.ts`、`scripts/quality/ops001-closure-packet-validate.ts`、`scripts/quality/ops001-closure-packet.selftest.ts`、`scripts/quality/alert-drill-validate.ts`、`scripts/quality/alert-drill-validate.selftest.ts`、`scripts/ops/generate-alert-drill-record.ts`、`scripts/quality/alert-drill-record.selftest.ts`、`scripts/ops/operational-readiness-summary.ts`、`scripts/quality/operational-readiness-summary.selftest.ts`、`scripts/ops/operational-evidence-bundle.ts`、`scripts/quality/operational-evidence-bundle-validate.ts`、`scripts/quality/operational-evidence-bundle-validate.selftest.ts`、`scripts/ops/operational-alert-preview.ts` | `pnpm ops:readiness`，`pnpm ops:status`，`pnpm ops:status:validate <operability-status.json>`，`pnpm ops:status:validate:selftest`，`pnpm ops:status:selftest`，`pnpm ops:handoff`，`pnpm ops:handoff:validate <operational-handoff.json>`，`pnpm ops:handoff:validate:selftest`，`pnpm ops:handoff:selftest`，`pnpm ops:readonly-side-effect:selftest`，`pnpm ops:long-term:snapshot:selftest`，`pnpm ops:support:bundle-preview:selftest`，`pnpm ops:backup-restore:preview:selftest`，`pnpm ops:ops-001:preflight`，`pnpm ops:ops-001:preflight:selftest`，`pnpm ops:ops-001:blocked:selftest`，`pnpm ops:ops-001:fallback:selftest`，`pnpm ops:ops-001:fallback:finalize:selftest`，`pnpm ops:ops-004:preflight`，`pnpm ops:ops-004:preflight:selftest`，`pnpm residuals:validate`，`pnpm residuals:evidence:preflight:selftest`，`pnpm residuals:evidence:preflight`，`pnpm residuals:closure:selftest`，`pnpm residuals:review-due`，`pnpm ops:readiness:summary`，`pnpm ops:readiness:summary:selftest`，`pnpm ops:evidence:bundle`，`pnpm ops:evidence:bundle:selftest`，`pnpm ops:ops-001:closure:selftest`，`pnpm ops:alert:preview`，`pnpm smoke:prod-readonly:selftest`，`pnpm smoke:prod-readonly:config:selftest`，`pnpm smoke:prod-readonly:record:selftest`，`pnpm alert:drill:selftest`，`pnpm alert:drill:record:selftest`，`pnpm docs:readiness`，`git diff --check`；若形成 OPS-001 blocked record，运行 `pnpm ops:ops-001:blocked:validate <ops001-blocked-record.txt>` 和 `AREAFORGE_OPS001_BLOCKED_RECORD=<record> pnpm ops:ops-001:preflight`；若形成 fallback redacted 输出目录，运行 `AREAFORGE_READINESS_RELEASE_MANIFEST_FILE=<manifest> pnpm ops:ops-001:fallback:finalize <dir> <out>`；若形成真实证据包，运行 `pnpm ops:evidence:bundle:validate <operational-evidence-bundle.json>`、`pnpm ops:ops-001:preflight` 和 `pnpm ops:ops-001:closure:validate <ops-001-closure-packet.txt>`；若形成长期证据快照，运行 `pnpm ops:long-term:snapshot:validate <long-term-evidence-snapshot.json>`，并保留 `needs_live_evidence` 不能证明生产健康；若形成告警演练证据，运行 `pnpm alert:drill:validate <alert-drill-record.txt>` 和 `pnpm ops:ops-004:preflight`；若形成 residual 人工复核记录，运行 `pnpm residuals:closure:validate <residual-closure-review-record>`，且该记录保持 `closesResidual=no`，不等于台账已关闭；若形成支持包预览，运行 `pnpm ops:support:bundle-preview:validate <support-bundle-preview.json>`；若形成备份/恢复证据预览，运行 `pnpm ops:backup-restore:preview:validate <backup-restore-preview.json>` |
| `docs/development/product-experience-review-record-template.md`、`scripts/quality/product-experience-review-discovery.ts`、`scripts/quality/product-experience-review-validate.ts`、`scripts/quality/product-experience-review-validate.selftest.ts`、`scripts/ops/operability-status.ts`、`scripts/ops/operational-handoff.ts`、`scripts/ops/long-term-operability-live-gate.ts`、本地 UX smoke 与 `docs/ux/**` | `pnpm experience:review:selftest`、`pnpm smoke:local-ux:selftest`、`pnpm ops:long-term:gate:selftest`、`pnpm ops:status:selftest`、`pnpm ops:status:validate:selftest`、`pnpm ops:handoff:selftest`、`pnpm ops:handoff:validate:selftest`、`pnpm docs:readiness`、`pnpm residuals:validate`、`pnpm skills:validate`、`git diff --check`；共享 evaluator 必须按 invalid 优先于 stale 的顺序投影 `fresh/stale/invalid/missing`，status/handoff V2 只能继承这一份结果，不能从 residual `currentImpact` 推断。真实记录仍需 `ux-source-v2`、14 天新鲜度/300 秒未来偏差、current runtime identity 和 desktop/mobile 证据；若改 UI，补跑真实浏览器/Playwright smoke。 |
| `scripts/ops/v11-browser-{fixtures,journeys,evidence}.ts`、`scripts/ops/v11-accessibility-suite.ts`、`scripts/quality/v11-browser-evidence-{contract,validate}*`、`scripts/quality/v11-release-admission*`、`docs/development/v11-release-admission-record-template.md` | `pnpm ops:v11:browser-evidence:selftest`、`pnpm experience:review:selftest`、`pnpm release:v11:admission:selftest`、`pnpm release:closeout:binding:selftest`、`pnpm quality:operability:typecheck`、`pnpm governance:preflight`、`pnpm secrets:scan`、`git diff --check`；真实采集另运行 `pnpm ops:v11:browser-evidence`，随后分别以 `pnpm ops:v11:browser-evidence:validate <journey.json|accessibility.json> --expected-commit <sha> --expected-version <1.1.patch>` 校验。runner 是本地写入型证据采集：会要求 loopback production-build runtime、本地 PostgreSQL、restricted password file、显式 write opt-in，并创建 18 个旅程账号与 1 个无障碍账号；执行现有 migration 或创建账号前仍需独立确认。两份 JSON 必须直接进入 Product Experience/独立无障碍记录并由 v1.1 admission 重验 schema、hash、commit/version/source hash 与最终重读。 |
| `docs/development/completion-evidence-checklist.md`、`scripts/quality/completion-evidence-validate.ts`、`scripts/quality/completion-evidence-validate.selftest.ts`、`scripts/quality/worktree-validation-fingerprint.ts`、`scripts/quality/worktree-validation-fingerprint.selftest.ts`、`docs/development/runtime-write-boundary.md` | `pnpm completion:evidence:fingerprint:selftest`、`pnpm completion:evidence:selftest`；schema V2 记录先运行 `pnpm completion:evidence:validate <record> --print-current-fingerprint`，写回 HEAD/worktree/changed paths/commands/profile fingerprint 后运行默认 validator；历史 V1 只能 `--shape-only`；再运行 `pnpm docs:readiness`、`pnpm risk:preflight`、`pnpm ops:readiness`、`pnpm skills:validate`、`git diff --check`；若改变 release/update 口径，补跑 `pnpm release:train:preflight` |
| `docs/development/long-term-operability-control-plane.md`、`docs/development/support-bundle-preview.md`、`docs/deployment/backup-restore.md`、`scripts/quality/enterprise-operability-preflight.ts`、`scripts/ops/operability-status.ts`、`scripts/quality/operability-status-validate.ts`、`scripts/quality/operability-status-validate.selftest.ts`、`scripts/ops/operational-handoff.ts`、`scripts/quality/operational-handoff-validate.ts`、`scripts/quality/operational-handoff-validate.selftest.ts`、`scripts/quality/ops-readonly-side-effect.selftest.ts`、`scripts/ops/long-term-evidence-snapshot.ts`、`scripts/quality/long-term-evidence-snapshot-validate.ts`、`scripts/quality/long-term-evidence-snapshot.selftest.ts`、`scripts/ops/support-bundle-preview.ts`、`scripts/ops/backup-restore-preview.ts`、`scripts/quality/backup-restore-preview-validate.ts`、`scripts/quality/backup-restore-preview.selftest.ts`、长期运营控制面入口 | `pnpm enterprise:operability:preflight`，`pnpm maintenance:cadence:preflight`，`pnpm release:train:preflight`，`pnpm ops:readiness`，`pnpm ops:status`，`pnpm ops:status:validate <operability-status.json>`，`pnpm ops:status:validate:selftest`，`pnpm ops:status:selftest`，`pnpm ops:handoff`，`pnpm ops:handoff:validate <operational-handoff.json>`，`pnpm ops:handoff:validate:selftest`，`pnpm ops:handoff:selftest`，`pnpm ops:readonly-side-effect:selftest`，`pnpm ops:long-term:snapshot:selftest`，`pnpm ops:support:bundle-preview:selftest`，`pnpm ops:backup-restore:preview:selftest`，`pnpm residuals:validate`，`pnpm residuals:review-due`，`pnpm residuals:closure:selftest`，`pnpm docs:readiness`，`pnpm skills:validate`，`git diff --check`；若保存 residual 人工复核记录，运行 `pnpm residuals:closure:validate <record>`；若需要固定当前证据与缺口，运行 `pnpm ops:long-term:snapshot > <snapshot.json>` 和 `pnpm ops:long-term:snapshot:validate <snapshot.json>`；若需要固定备份/恢复证据缺口，运行 `pnpm ops:backup-restore:preview > <backup-restore-preview.json>` 和 `pnpm ops:backup-restore:preview:validate <backup-restore-preview.json>` |
| `scripts/ops/long-term-operability-live-gate.ts`、`scripts/quality/long-term-operability-live-gate.selftest.ts`、长期运营完成声明 gate | `pnpm ops:long-term:gate:selftest`，`pnpm enterprise:operability:preflight`，`pnpm ops:status`，`pnpm ops:status:selftest`，`pnpm docs:readiness`，`pnpm skills:validate`，`git diff --check`；若用于实际长期运营完成声明，运行 `pnpm ops:long-term:gate`，缺 OPS-001、OPS-004、OPS-005、OPS-006 production evidence、与 OPS-006 after-doctor 同 SHA/hash 的 data-integrity record、可校验 Release 发布记录、strict 签名 Release 供应链或新鲜 UX 证据时该命令应失败 |
| `apps/web/lib/system/product-experience-contract.ts`、`scripts/quality/product-experience-source.ts`、`apps/web/lib/system/runtime-identity-core.ts`、`apps/web/lib/system/runtime-identity-development.ts`、`apps/web/lib/system/runtime-identity.ts`、`apps/web/next.config.ts`、`scripts/ops/generate-runtime-identity.ts`、`scripts/ops/product-experience-runtime-probe.ts`、`/api/health` runtime identity、体验记录 runtime binding | `pnpm experience:runtime:selftest`、`pnpm release:runtime-identity:selftest`、`pnpm experience:review:selftest`、`pnpm github-release-updater:preflight:selftest`、`pnpm github-release-updater:preflight`、`pnpm release:workflow:policy:selftest`、`pnpm quality:operability:typecheck`、`pnpm check`、`git diff --check`；真实复核先运行 `pnpm experience:runtime:probe <baseUrl> <repo-relative-output.json>`，再运行 record hash/validate。health route 只能依赖纯 identity core 和固定 production identity 文件；Git/worktree 指纹只允许在开发启动配置或 CLI/selftest 中计算，且实现必须位于 Web runtime 扫描范围外。缺失、损坏、runtime mode 错误或与 `APP_VERSION` 冲突的 immutable identity 必须使 health 返回 503。 |
| `scripts/ops/long-term-evidence-snapshot.ts`、`scripts/quality/long-term-evidence-snapshot-validate.ts`、`scripts/quality/long-term-evidence-snapshot.selftest.ts`、长期运营只读证据快照 | `pnpm ops:long-term:snapshot:selftest`，`pnpm ops:long-term:snapshot > <snapshot.json>`，`pnpm ops:long-term:snapshot:validate <snapshot.json>`，`pnpm enterprise:operability:preflight`，`pnpm ops:readiness`，`pnpm ops:status`，`pnpm ops:handoff`，`pnpm docs:readiness`，`pnpm skills:validate`，`git diff --check`；schema v3 必须包含 dataIntegrity check/path/file hash/internal doctorHash/freshness/nextCommand，UX check 必须继承共享 evaluator 的四态、同一注入时钟、expected version、安全命令和 record hash，禁止 subprocess 二次判定或读取 workspace 外 UX 路径。默认 validator 必须返回 `bindingStatus: current`，v1/v2 只允许 `--shape-only` 且不可 ready。缺 doctor、OPS-001 或 backup hash 时快照保持 `needs_live_evidence`；validator 通过不等于生产健康、并发根因修复或 residual 关闭 |
| `docs/development/maintenance-cadence.md`、`scripts/quality/maintenance-cadence-preflight.ts`、维护节奏入口 | `pnpm maintenance:cadence:preflight`，`pnpm ops:readiness`，`pnpm ops:status`，`pnpm ops:status:validate:selftest`，`pnpm ops:status:selftest`，`pnpm ops:handoff`，`pnpm ops:handoff:validate:selftest`，`pnpm ops:handoff:selftest`，`pnpm ops:backup-restore:preview:selftest`，`pnpm residuals:validate`，`pnpm residuals:review-due`，`pnpm docs:readiness`，`pnpm skills:validate`，`git diff --check` |
| `docs/development/maintenance-window-record-template.md`、`docs/development/maintenance-window-index.json`、`scripts/ops/generate-maintenance-window-record.ts`、`scripts/quality/maintenance-window-record.selftest.ts`、`scripts/quality/maintenance-window-record-validate.ts`、`scripts/quality/maintenance-window-record-validate.selftest.ts`、`scripts/ops/maintenance-window-index.ts`、`scripts/quality/maintenance-window-index-common.ts`、`scripts/quality/maintenance-window-index-validate.ts`、`scripts/quality/maintenance-window-index.selftest.ts` | `pnpm maintenance:window:record:selftest`，`pnpm maintenance:window:selftest`，`pnpm maintenance:window:index:selftest`，`pnpm maintenance:window:index:validate docs/development/maintenance-window-index.json`，`pnpm maintenance:cadence:preflight`，`pnpm enterprise:operability:preflight`，`pnpm docs:readiness`，`git diff --check`；若形成真实维护窗口记录，运行 `pnpm maintenance:window:validate <record>`，完整重建索引后再校验，禁止保留部分索引或把索引当成维护动作证据 |
| `docs/development/incident-record-template.md`、`docs/development/incident-index.json`、`docs/development/rollback-proof-record-template.md`、`scripts/ops/generate-incident-record.ts`、`scripts/quality/incident-record-validate.ts`、`scripts/quality/incident-record-validate.selftest.ts`、`scripts/ops/incident-index.ts`、`scripts/quality/incident-index-common.ts`、`scripts/quality/incident-index-validate.ts`、`scripts/quality/incident-index.selftest.ts`、`scripts/quality/rollback-proof-record-validate.ts`、`scripts/quality/rollback-proof-record-validate.selftest.ts`、`.codex/skills-src/areaforge-incident-response/**` | `pnpm incident:record:selftest`，`pnpm incident:index:selftest`，`pnpm incident:index:validate docs/development/incident-index.json`，`pnpm rollback:proof:selftest`，`pnpm ops:status:selftest`，`pnpm ops:status:validate:selftest`，`pnpm ops:handoff:selftest`，`pnpm ops:handoff:validate:selftest`，`pnpm ops:readonly-side-effect:selftest`，`pnpm ops:readiness`，`pnpm maintenance:cadence:preflight`，`pnpm enterprise:operability:preflight`，`pnpm docs:readiness`，`pnpm skills:validate`，`git diff --check`；若形成真实事故记录，运行 `pnpm incident:record:validate <record>`，`pnpm incident:index` 将 open/mitigated/follow-up 投影到 active，只有 `resolved + postIncidentReview=yes` 的记录进入 resolved 组；若实际执行 rollback，另运行 `pnpm rollback:proof:validate <record>`，`ready-for-human-review` 不等于自动重新开放更新通道 |
| `docs/development/restore-drill-record-template.md`、`scripts/quality/restore-drill-validate.ts`、`scripts/quality/restore-drill-validate.selftest.ts`、`docs/deployment/backup-restore.md`、`scripts/ops/backup-restore-preview.ts`、`scripts/quality/backup-restore-preview-validate.ts`、`scripts/quality/backup-restore-preview.selftest.ts` | `pnpm restore:drill:selftest`，`pnpm ops:backup-restore:preview:selftest`，`pnpm operator:onboarding:preflight`，`pnpm maintenance:cadence:preflight`，`pnpm enterprise:operability:preflight`，`pnpm ops:readiness`，`pnpm docs:readiness`，`git diff --check`；若形成真实恢复演练记录，运行 `pnpm restore:drill:validate <record>`；若形成备份/恢复证据预览，运行 `pnpm ops:backup-restore:preview:validate <backup-restore-preview.json>` |
| `docs/development/update-agent-status-record-template.md`、`scripts/ops/generate-update-agent-status-record.ts`、`scripts/quality/update-agent-status-record.selftest.ts`、`scripts/quality/update-agent-status-validate.ts`、`scripts/quality/update-agent-status-validate.selftest.ts`、update-agent redacted status 交接入口 | `pnpm update-agent:status:record:selftest`，`pnpm update-agent:status:selftest`，`pnpm github-release-updater:preflight`，`pnpm ops:readiness`，`pnpm enterprise:operability:preflight`，`pnpm docs:readiness`，`git diff --check`；若形成真实 redacted status JSON，运行 `pnpm update-agent:status:record <status.json> > <record.json>` 和 `pnpm update-agent:status:validate <record.json>`；用于当前版本 OPS-001 或长期运营证据时，带 `AREAFORGE_UPDATE_AGENT_EXPECTED_VERSION=<version>`，需要新鲜度门禁时再带 `AREAFORGE_UPDATE_AGENT_MAX_AGE_SECONDS=<seconds>` |
| `prisma/schema.prisma`、`prisma/migrations/**` | `pnpm db:validate`，涉及 migration 时补充迁移和回滚说明 |
| `packages/core/**` | 相关单元测试，至少 `pnpm typecheck` |
| `packages/db/**` | `pnpm db:generate`、`pnpm typecheck`，涉及查询行为时补测试或手动验证 |
| `packages/ai/**` | AI 输出 schema 校验测试，本地回退路径验证 |
| `apps/web/lib/study/ai-provider-preference.ts`、`apps/web/app/api/ai/preferences/**`、`apps/web/app/api/ai/**`、`apps/web/app/api/simulation/stage-adjustment-drafts/ai/**`、`apps/web/app/api/stage-adjustment-drafts/ai/**`、`apps/web/components/ai-settings-*.tsx`、`scripts/quality/v11-ai-provider-preference.selftest.ts` | `pnpm ops:v11:ai-provider-preference:selftest`、`pnpm --filter @areaforge/ai test`、`pnpm --filter @areaforge/web typecheck`、`pnpm --filter @areaforge/web lint`、`pnpm --filter @areaforge/web build`、`pnpm error-recovery:validate`、`pnpm risk:preflight`、`git diff --check`；专项静态门禁还必须证明旧阶段 AI 路径只 re-export canonical POST handler。真实 UI 验证覆盖未登录 401、默认/畸形/关闭 fail-closed、开启/关闭 Cookie 属性、`AI_ENABLED=false` 无外呼、策略确认 Modal、Escape/失败后的焦点恢复，以及桌面/390px 移动端无溢出。不得使用真实生产 key，不得把本地通过写成 Release、生产 apply 或 residual 关闭 |
| `packages/storage/**`、`docs/architecture/file-storage.md`、`.codex/skills-src/areaforge-file-storage-safety/**` | 上传策略测试，大小、MIME、路径穿越边界验证；涉及附件、`UPLOAD_DIR`、对账、备份/恢复或迁移时补跑 `pnpm risk:preflight`、相关 upload/download smoke 和 docs gates |
| Web 共享能力、`docs/architecture/web-shared-capability-inventory.json`、`apps/web/components/ui/**`、`apps/web/lib/api/**`、`apps/web/lib/client/**`、`apps/web/lib/contracts/**`、`scripts/quality/web-*-boundary*`、`scripts/quality/web-component-complexity*` | 运行五个专项 gate：`pnpm web:shared-boundary`、`pnpm web:api-parser-boundary`、`pnpm web:ui-primitives-boundary`、`pnpm web:client-boundary`、`pnpm web:component-complexity`；再运行对应五个 `*:selftest`、`pnpm web:governance:typecheck`、Web typecheck/lint/test、`pnpm check`、`pnpm docs:readiness` 和 `git diff --check`。Inventory 必须通过 JSON parse 和 `web:shared-boundary` schema/path/重叠校验；raw UI、直接 storage、显式 `401/409` 的 legacy budget 必须保持为空；组件 500 行为硬门禁，函数 50 行仅为 observation/warning。涉及 UI 行为时仍需刷新测试池并补当前源指纹的浏览器证据 |
| `apps/web/**` UI | `pnpm check`，可启动时用浏览器或截图检查主要页面；涉及版本中心请求边界时补跑 `pnpm update-center:request-guard:selftest` 和 `pnpm github-release-updater:preflight`；涉及核心学习闭环、附件、模拟、阶段或版本中心体验时，在本地临时库上补跑 `pnpm smoke:local-ux`；用于体验收口或 release/update 交接时，按 `docs/development/product-experience-review-record-template.md` 留下记录并运行 `pnpm experience:review:validate <record>` |
| App Shell、共享布局原语或响应式页面迁移 | `pnpm check`；使用 `pnpm dev:test:refresh` 更新本任务对应的测试池实例并以 `pnpm dev:test:latest -- --json` 返回的 URL 验收；浏览器至少覆盖 `320x844`、`390x844`、`768x1024`、`820x1180`、`1024x768`、`1280x800`、`1440x1000` 和 `125%` 缩放，逐档检查页面根 `scrollWidth`、固定区域遮挡、长文本、工具栏收纳、键盘焦点和返回上下文。常规页与 `workspace-full` 分别只能有一个主纵向滚动所有者；有意横向滚动的区域必须有可见提示且不能藏住主操作。只迁移部分页面时不得据此声明全站响应式完成 |
| `docs/development/update-request-expected-before-design.md`、`apps/web/lib/system/update-center.ts`、`apps/web/lib/system/update-center-health.ts`、`apps/web/app/api/system/update-requests/route.ts`、`ops/update-agent/areaforge-update-agent.sh`、`ops/github-release-updater/areaforge-updater.sh` 的 shared-lock/target-identity 接口、update request fixture/selftest | 确认前只运行 docs/risk/governance gates；确认后运行 `pnpm ops:ops-005:local:selftest`，覆盖 V2 schema、safe-integer Release ID、三类 domain-separated hash、queued status 与 rollback availability binding、TTL 初始/最终边界、双重 expected-before、target identity、`TARGET_VERSION_NOT_NEWER`、durability/网络不确定重试 key 复用、idempotency conflict、processing reconciliation 与多 request ambiguity、decision -> status -> claim cleanup 的 fsync 恢复、root inode 原子替换失败、shared lock、legacy、重复/矛盾 marker、atomic publish 和 zero-side-effect，并补跑 `pnpm shellcheck:updater`、`pnpm github-release-updater:preflight`、Web typecheck/lint、`pnpm check`、`pnpm governance:preflight`、`pnpm risk:preflight`、`git diff --check`。本地通过不授权生产 timer、队列、agent 部署、updater apply、rollback 或策略变化；脏工作树不得绑定为 Release commit。 |
| `docs/development/ops-005-expected-before-production-evidence-template.md`、`scripts/ops/ops005-evidence-preflight.ts`、`scripts/quality/ops005-evidence-preflight.selftest.ts`、`scripts/quality/ops005-production-evidence-validate.ts`、`scripts/quality/ops005-production-evidence-validate.selftest.ts`、OPS-005 生产证据记录 | `pnpm ops:ops-005:evidence:selftest`、`pnpm ops:ops-005:preflight:selftest`、`pnpm ops:ops-005:preflight`、`pnpm release:supply-chain:selftest`、`pnpm release:workflow:policy:selftest`、`pnpm github-release-updater:preflight:selftest`、`pnpm ops:long-term:gate:selftest`、`pnpm ops:long-term:snapshot:selftest`、`pnpm ops:readonly-side-effect:selftest`、`pnpm ops:readiness`、`pnpm enterprise:operability:preflight`、`pnpm maintenance:cadence:preflight`、`pnpm docs:readiness`、`pnpm residuals:validate`、`git diff --check`；signed Release 阶段和独立 production evidence validator 都必须提供 assets 目录并通过 strict assets/checksum/cosign 校验。若形成生产证据记录，运行 `pnpm ops:ops-005:evidence:validate <record> <release-record> <release-assets-dir>`，并要求 24 小时 freshness、生产 web digest 与签名 Release 一致、生产 agent/updater hash 与该 Release commit checkout 一致、实际 redacted rejection/history/operational 文件 path+hash 绑定、成功零执行 V2 check、shared lock/reconciliation 证据和至少一条 `executionAttempted=no` rejection。`ready_for_ops005_human_review` 不自动关闭 residual。 |
| `docs/development/data-integrity-doctor.md`、`scripts/ops/data-integrity-doctor.ts`、`scripts/quality/data-integrity-doctor-validate.ts`、`scripts/quality/data-integrity-doctor.selftest.ts`、业务数据完整性只读诊断 | `pnpm ops:data-integrity:selftest`、`pnpm ops:status:selftest`、`pnpm ops:handoff:selftest`、`pnpm ops:long-term:gate:selftest`、`pnpm ops:long-term:snapshot:selftest`、`pnpm ops:readiness`、`pnpm enterprise:operability:preflight`、`pnpm maintenance:cadence:preflight`、`pnpm residuals:validate`、`pnpm docs:readiness`、`pnpm check`、`git diff --check`；真实记录使用只读数据库账号运行 doctor 和 validator，再以 `AREAFORGE_LONG_TERM_DATA_INTEGRITY_RECORD=<record>` 生成 schema v3 snapshot 并通过默认 current-binding validator。validator 通过不修复数据或关闭 OPS-006。 |
| `docs/development/ops-006-business-state-concurrency-design.md`、`apps/web/lib/study/concurrency.ts`、session/task/simulation/debt-reorder/CheckIn 写路径、canonical migration、`scripts/quality/ops006-concurrency-preflight*`、`scripts/quality/ops006-concurrency-runtime*`、OPS-006 本地并发证据链 | `pnpm quality:operability:typecheck`、`pnpm ops:ops-006:preflight:selftest`、`pnpm ops:ops-006:runtime:validate:selftest`、`pnpm ops:ops-006:runtime:validate <record>`、带 fresh doctor/runtime 环境变量的 `pnpm ops:ops-006:preflight:strict`、`pnpm ops:data-integrity:selftest`、before/after doctor validator、`pnpm db:generate`、`pnpm db:validate`、隔离 PostgreSQL `pnpm db:migrate:deploy` 与 runtime selftest、Web typecheck/lint、`pnpm check`、`pnpm risk:preflight`、`pnpm docs:readiness`、`git diff --check`；V2 `local_concurrency_verified` 必须绑定 canonical migration、24 小时内 `configured_read_only_query` doctor、隔离 PostgreSQL runtime record、当前实现文件以及 task/design/确认包 source hash。strict 通过只证明 `local_verified`，不授权签名 Release、生产 migration/deploy、历史修复或 residual 关闭；附件状态不参与 OPS-006 session/task 判定。 |
| `docs/development/ops-006-production-evidence-template.md`、`scripts/quality/bound-json-evidence.ts`、`scripts/quality/ops006-production-evidence-validate*`、`scripts/ops/ops006-production-evidence-preflight.ts`、OPS-006 生产证据链 | `pnpm ops:ops-006:evidence:selftest`、`pnpm ops:ops-006:production:preflight:selftest`、`pnpm ops:ops-006:preflight:selftest`、带 current local doctor/runtime 的 strict local preflight、`pnpm release:supply-chain:selftest`、`pnpm sc:sc-002:preflight:selftest`、`pnpm release:evidence:selftest`、`pnpm ops:data-integrity:selftest`、`pnpm ops:long-term:gate:selftest`、`pnpm enterprise:operability:preflight`、`pnpm docs:readiness`、`pnpm residuals:validate`、`pnpm governance:preflight`、`pnpm secrets:scan`、`pnpm check`、`git diff --check`。先用 `pnpm ops:ops-006:confirmation-scopes <production-record-draft>` 生成 domain-separated rollout/probe scope；真实终态必须用 `pnpm ops:ops-006:evidence:validate <production-record> <release-record> <release-assets-dir> <release-evidence-record> <attachment-reconciliation.csv> <attachment-reconciliation-summary.json>`，并为基础 rollout 与 controlled probe 分别配置 confirmation ID 和 canonical scope SHA256 后运行 `pnpm ops:ops-006:production:preflight -- --require-human-review-ready`；它固定 24 小时 freshness，强制 strict assets/checksum/cosign、Release source-at-commit、生产 before/after doctor、canonical index、health/authenticated smoke、另行确认的 synthetic 409/单次副作用 probe、完整 Release evidence/reconciliation 和 rollback 绑定。`ready_for_ops006_human_review` 不自动关闭 residual。 |
| `docs/development/ops-007-attachment-crash-window-design.md`、`scripts/quality/ops007-attachment-preflight.ts`、`scripts/quality/ops007-attachment-preflight.selftest.ts`、`scripts/quality/attachment-crash-window-validate.ts`、`scripts/quality/attachment-crash-window-validate.selftest.ts`、`scripts/quality/fixtures/attachment-crash-window/ops007-preconfirmation.json`、OPS-007 确认前静态 preflight | `pnpm quality:operability:typecheck`、`pnpm ops:ops-007:preflight:selftest`、状态投影 `pnpm ops:ops-007:preflight`、确认边界断言 `pnpm ops:ops-007:preflight:strict`、`pnpm attachment:crash-window:selftest`、`pnpm attachment:crash-window:validate scripts/quality/fixtures/attachment-crash-window/ops007-preconfirmation.json`、`pnpm attachment:reconciliation:summary:selftest`、`pnpm risk:preflight`、`pnpm docs:readiness`、`git diff --check`；`evidenceClass: protocol_preimage_candidate` 分别绑定 task/design/high-risk packet/current schema/fixture file hash、fixture 内部 hash 和组合 `sourceBindingHash`。该只读证据不修改或证明 Attachment migration、runtime、filesystem、backup/restore、上传目录或 production；未经高风险实施确认，strict 必须非零退出。确认后另跑临时 PostgreSQL/上传目录 kill-point、fsync、O_NOFOLLOW 和 reconciliation 行为测试。 |
| `docs/development/ops-008-updater-phase-journal-design.md`、`scripts/quality/ops008-updater-preflight.ts`、`scripts/quality/ops008-updater-preflight.selftest.ts`、`scripts/quality/updater-phase-journal-validate.ts`、`scripts/quality/updater-phase-journal-validate.selftest.ts`、`scripts/quality/updater-maintenance-control-validate.ts`、`scripts/quality/updater-maintenance-control-validate.selftest.ts`、OPS-008 checked-in fixtures | `pnpm ops:ops-008:preflight:typecheck`、`pnpm ops:ops-008:preflight:selftest`、状态投影 `pnpm ops:ops-008:preflight`、确认边界断言 `pnpm ops:ops-008:preflight:strict`、`pnpm updater:phase-journal:selftest`、`pnpm updater:phase-journal:validate scripts/quality/fixtures/update-agent/phase-journal/ops008-preconfirmation.json`、`pnpm updater:maintenance-control:selftest`、drained/active-claim-waiting/production-lock-waiting 三份 fixture validate、`pnpm shellcheck:updater`、`pnpm github-release-updater:preflight`、`pnpm docs:readiness`、`git diff --check`；`evidenceClass: runtime_preimage_candidate` 只绑定 task/design/确认包、当前 updater/update-agent 脚本和 4 份 phase-journal/3 份 maintenance fixture 的 source hash 与 `OPS-008-PREFLIGHT-CONTRACT-V1`。phase event 必须逐事件绑定 operation/Release identity，reconciliation 必须保留截至 uncertain started 的完整阶段前缀，terminal 使用 started/applied。candidate 完整不证明 journal durability、hold/claim 锁顺序、timer 状态或生产行为；未经高风险实施确认，strict 必须非零退出。 |
| `infra/**`、`docker-compose*.yml` | `docker compose config`，部署文档同步检查 |
| `ops/alerting/**`（告警推送 helper、systemd 单元、env 示例） | `pnpm shellcheck:updater`、`pnpm docs:links`、部署文档同步检查（`docs/deployment/alerting.md` 与 `docs/development/production-smoke-alerting-strategy.md` 阈值口径一致）；行为改动时用合成 env/status/backup fixture 本地跑一次 `check` 与 `notify --dry-run` 验证 severity/退出码/dedup 决策。helper 只读采集与推送，本地通过不代表服务器已安装 timer、真实接收人可达或 OPS-004 可关闭。 |
| `.github/workflows/**`、`ops/github-release-updater/**`、`ops/update-agent/**`、Release admission/identity/policy、供应链和 updater 脚本 | `pnpm secrets:scan`、`pnpm release:admission:selftest`、`pnpm release:identity:probe:selftest`、`pnpm release:workflow:policy`、`pnpm release:workflow:policy:selftest`、`pnpm audit:all`、`pnpm audit:prod`、`pnpm shellcheck:updater`、`pnpm github-release-updater:preflight`、`pnpm update-center:request-guard:selftest`、`pnpm governance:preflight`、`pnpm ops:readiness`；涉及 expected-before V2、processing reconciliation 或 shared production-state lock 时运行 `pnpm ops:ops-005:local:selftest`；涉及供应链记录校验时运行 `pnpm release:supply-chain:selftest`、`pnpm release:supply-chain:record:selftest`、`pnpm ci:supply-chain:selftest` 和 `pnpm sc:sc-002:preflight:selftest`；不可变身份探测只有明确 absent 才能继续，exists 或 probe failure 都必须阻断 |
| `docs/development/release-train.md`、`scripts/quality/release-train-preflight.ts`、Release train 入口 | `pnpm release:train:preflight`，`pnpm release:admission:selftest`，`pnpm release:identity:probe:selftest`，`pnpm release:workflow:policy`，`pnpm release:workflow:policy:selftest`，核对 default-branch ancestry、全部 workspace version、tag-bound concurrency、channel 白名单和不可变身份三态 fail-closed，`pnpm github-release-updater:preflight`，`pnpm governance:preflight`，`pnpm ops:readiness`，`pnpm docs:readiness`，`pnpm skills:validate`，`git diff --check` |
| `docs/development/github-main-protection-record-template.md`、`scripts/quality/github-main-protection-validate.ts`、`scripts/ops/sc004-main-protection-preflight.ts`、SC-004 本地证据链 | `pnpm sc:sc-004:validate:selftest`、`pnpm sc:sc-004:preflight:selftest`、`pnpm ops:status:selftest`、`pnpm ops:handoff:selftest`、`pnpm ops:readiness`、`pnpm governance:preflight`、`git diff --check`；真实 readback/controlled PR 记录必须绑定 `ci / verify`、PR URL/number/head SHA、failure/success check conclusion 和 Actions run URL，再运行 `pnpm sc:sc-004:validate <readback.json> <controlled-pr.json>` 与带环境变量的 `pnpm sc:sc-004:preflight`。本地通过不修改 GitHub 设置、不创建 PR、不关闭 residual。 |
| Release evidence redacted export、fallback finalizer、release record 修订稿 | `pnpm ops:ops-001:fallback:selftest`、`pnpm release:evidence:redacted-export:selftest`、`pnpm release:evidence:redacted-export:record:selftest`、`pnpm ops:ops-001:fallback:finalize:selftest`；真实 redacted export 目录先运行 `pnpm release:evidence:redacted-export:validate <dir>`，再生成 draft record 并运行 `pnpm release:evidence:validate <draft-record> <attachment.csv> <attachment-summary.json>`；redacted update export 不替代附件双向对账。 |
| `scripts/ops/release-closeout-audit.ts`、`scripts/quality/release-closeout-audit-validate.ts`、`scripts/quality/release-closeout-audit.selftest.ts`、Release/supply-chain/operational evidence/post-release observation/residual 跨记录一致性 | `pnpm release:closeout:audit:selftest`、`pnpm release:closeout:audit -- --version <X.Y.Z> > <audit.json>`、`pnpm release:closeout:audit:validate <audit.json>`、`pnpm release:post-observation:validate <record>`、`pnpm ops:readonly-side-effect:selftest`、`pnpm ops:status:selftest`、`pnpm ops:handoff:selftest`、`pnpm ops:readiness`、`pnpm enterprise:operability:preflight`、`pnpm maintenance:cadence:preflight`、`pnpm docs:readiness`、`git diff --check`；audit 必须将真实阻塞、过期缺证据和合法等待精确投影到 `blockedBy`、`attentionBy`、`pendingBy`，且只能诊断 identity/hash/residual/rollback/observation 不一致，不得修改历史记录或关闭 residual。 |
| `.env.example`、配置解析 | 配置 schema 覆盖检查，敏感字段不入库检查 |
| 高风险包确认前准备 | `pnpm risk:preflight`，确认只读护栏、配置键、文档引用和危险默认值 |
| `scripts/ops/operational-evidence-bundle.ts`、`scripts/quality/operational-evidence-source.ts`、`scripts/quality/operational-evidence-bundle-validate.ts`、`scripts/quality/operational-evidence-bundle-validate.selftest.ts`、运营证据 bundle current binding | `pnpm ops:evidence:bundle:selftest`，`pnpm ops:evidence:bundle > <bundle.json>`，`pnpm ops:evidence:bundle:validate <bundle.json>`，`pnpm quality:operability:typecheck`，`pnpm ops:readonly-side-effect:selftest`，`pnpm docs:readiness`，`git diff --check`；schema v2 默认 validator 必须输出 `bindingStatus: current`，修改、删除、symlink 替换任一显式证据输入，或 package/实现/readiness 配置漂移时必须失败；历史 schema v1/v2 只允许显式 `--shape-only`，current binding 不证明生产健康 |

## Web 共享能力与解耦治理专项验证

五个 gate 分别锁定不同边界，不能互相替代：

- `web:shared-boundary`：清单 schema、路径存在性/重叠、UI/contract/study 依赖方向，以及已移除 facade 不得恢复或导入。
- `web:api-parser-boundary`：浏览器组件和 client adapter 不直接 `fetch` 或解析 response body，统一使用 typed API adapter 和共享 parser。
- `web:ui-primitives-boundary`：非豁免 raw `input/select/textarea/button` 不得出现在业务 TSX；精确 legacy budget 保持为空。
- `web:client-boundary`：组件和 client 不直接访问浏览器 storage global，也不显式比较 HTTP `401/409`；两类精确 legacy budget 保持为空。
- `web:component-complexity`：非测试 TSX 不得超过 500 行，component legacy budget 保持为空；单函数超过 50 行只输出 observation/warning，不能被当作硬失败或完成阻断。

每个 gate 都必须有对应 `*:selftest`，治理脚本必须通过 `pnpm web:governance:typecheck`。`pnpm check` 聚合五个实际 gate，但不替代 selftest、当前 checkout 浏览器证据、Release 或 production apply。`apps/web/lib/contracts/study.ts`、`apps/web/lib/study/service.ts`、`apps/web/lib/study/types.ts` 已从架构契约中移除；任何重新创建或导入都必须失败。

客户端异步一致性改动还必须运行 `pnpm --filter @areaforge/web test` 和 typecheck。测试至少覆盖 latest-wins 乱序响应、显式 invalidate、同步互斥 acquire/release、旧批次释放隔离、revision 草稿 current/stale/legacy 三态、selection identity/fingerprint 分离及已知短哈希碰撞；UI 验收补充重复点击、pending 控件锁、context 切换、草稿恢复与 `409` 后输入保留。静态源码 selftest 拆分组件后必须跟随 canonical owner，不能继续只扫描拆分前主文件。

## Package B Batch 0 专项验证

确认前只允许做文档和护栏准备：

- `pnpm docs:readiness`
- `pnpm risk:preflight`
- `git diff --check`

用户明确确认 Batch 0 后，才允许修改 `prisma/schema.prisma` 和生成 migration。实现后至少运行：

- `pnpm db:validate`
- 临时库显式 `DATABASE_URL=<临时库 URL> pnpm db:migrate:deploy`，不要裸跑 deploy。
- `pnpm --filter @areaforge/core test`
- `pnpm --filter @areaforge/web typecheck`
- `pnpm --filter @areaforge/web lint`
- `pnpm check`
- API 烟测：开始计时、结束计时、active session、dashboard、analytics、reports。
- 页面烟测：首页结束一次计时后刷新，仍能看到有效/低转化状态和收口文本。

注意：Batch 0 获确认后，`pnpm risk:preflight` 已调整为允许 Batch 0 字段存在，继续阻止 Batch 1-6 未确认模型越界。

## Package B Batch 1 专项验证

确认前只允许做文档和护栏准备：

- `pnpm docs:readiness`
- `pnpm risk:preflight`
- `git diff --check`

用户明确确认 Batch 1 后，才允许新增 `CheckIn` 模型、生成 migration 和改写快照读写路径。实现后至少运行：

- `pnpm db:generate`
- `pnpm db:validate`
- 临时库显式 `DATABASE_URL=<临时库 URL> pnpm db:migrate:deploy`，不要裸跑 deploy。
- `pnpm --filter @areaforge/core test`
- `pnpm --filter @areaforge/web typecheck`
- `pnpm --filter @areaforge/web lint`
- `pnpm check`
- API 烟测：结束计时、保存复盘、任务 `create/update/complete/defer/drop/recover/split/convert-review` 后当日 `CheckIn` 被 upsert；计划日变化必须刷新旧学习日和新学习日；dashboard、analytics、reports 优先读快照，缺失日期 fallback 正常。
- active session 烟测：无关联任务开始计时但未结束时，首页可以实时展示正在运行的时长，但不得创建或改写 `CheckIn`；若关联任务从 `TODO` 改为 `IN_PROGRESS`，只允许刷新任务计划日的任务状态口径，不得写入未结束 session 时长；结束计时后才固化到日快照。
- 页面烟测：首页、`/roadmap/stages/trend`、`/roadmap/reviews` 刷新后连续性、低效天和低转化提示保持一致。

注意：Batch 1 获确认并完成前，`pnpm risk:preflight` 必须继续阻止 `model CheckIn` 在 schema 中出现，也必须阻止 `prisma.checkIn` / `tx.checkIn` 读写路径提前出现；Batch 1 完成并更新台账后，门禁应要求 `model CheckIn` 存在，并继续阻止 Batch 2-6 未确认模型越界。

## Package B Batch 2 专项验证

确认前只允许做文档和护栏准备：

- `pnpm docs:readiness`
- `pnpm risk:preflight`
- `git diff --check`

用户明确确认 Batch 2 后，才允许新增 `StudyTask.parentTaskId`、`TaskDebtEvent`、生成 migration 和改写债务事件写路径。实现后至少运行：

- `pnpm db:generate`
- `pnpm db:validate`
- 临时库显式 `DATABASE_URL=<临时库 URL> pnpm db:migrate:deploy`，不要裸跑 deploy。
- `pnpm --filter @areaforge/core test`
- `pnpm --filter @areaforge/web typecheck`
- `pnpm --filter @areaforge/web lint`
- `pnpm check`
- API 烟测：complete、defer、drop、recover、split、convert-review、end-session 自动完成路径和模拟考试完成路径同时写入 `AuditEvent` 与 `TaskDebtEvent`；拆小任务写入 `parentTaskId`；旧任务仍按 `StudyTask.status/debtStatus/plannedDate` fallback。
- 页面烟测：首页任务区、欠账预览和 `/roadmap/reviews` 对旧数据与新事件账本展示一致。

注意：Batch 2 获确认并完成前，`pnpm risk:preflight` 必须继续阻止 `parentTaskId` 和 `model TaskDebtEvent` 在 schema 中出现；Batch 2 完成并更新台账后，门禁应要求 Batch 2 字段/模型存在。Batch 6 完成前，门禁继续阻止 Batch 6 未确认模型越界。

## Package B Batch 3 专项验证

确认前只允许做文档和护栏准备：

- `pnpm docs:readiness`
- `pnpm risk:preflight`
- `git diff --check`

用户明确确认 Batch 3 后，才允许新增 `RecoveryState`、生成 migration 和改写恢复状态读写路径。实现后至少运行：

- `pnpm db:generate`
- `pnpm db:validate`
- 临时库显式 `DATABASE_URL=<临时库 URL> pnpm db:migrate:deploy`，不要裸跑 deploy。
- `pnpm --filter @areaforge/core test`
- `pnpm --filter @areaforge/web typecheck`
- `pnpm --filter @areaforge/web lint`
- `pnpm check`
- API 烟测：无 active 状态时 dashboard fallback 实时规则且读取不创建 `RecoveryState`；显式规则命令和手动命令创建 active `RecoveryState`；完成或取消只更新 `RecoveryState.status/endedAt/exitCondition`；`StudyTask` 不被批量改写。
- 页面烟测：首页恢复模式刷新后持久，计时器聚焦恢复候选但任务面板保留完整任务列表；退出后恢复正常任务展示和实时 fallback。

注意：Batch 3 获确认并完成前，`pnpm risk:preflight` 必须继续阻止 `model RecoveryState` 在 schema 中出现；Batch 3 完成并更新台账后，门禁应要求 `RecoveryState` 存在。Batch 6 完成前，门禁继续阻止 Batch 6 未确认模型越界。

## Package B Batch 4 专项验证

确认前只允许做文档和护栏准备：

- `pnpm docs:readiness`
- `pnpm risk:preflight`
- `git diff --check`

用户明确确认 Batch 4 后，才允许新增 `MasteryConditionRecord`、`MasteryEvidence`、`MasteryRetest`、生成 migration 和改写考纲掌握证明读写路径。实现后至少运行：

- `pnpm db:generate`
- `pnpm db:validate`
- 临时库显式 `DATABASE_URL=<临时库 URL> pnpm db:migrate:deploy`，不要裸跑 deploy。
- `pnpm --filter @areaforge/core test`
- `pnpm --filter @areaforge/web typecheck`
- `pnpm --filter @areaforge/web lint`
- `pnpm check`
- API 烟测：条件勾选、证据引用、复测 passed/failed/partial、标记 mastered 的 `evaluateMasteryProof` 拦截、无显式证据 fallback 到现有 `_count`。
- 页面烟测：`/knowledge/syllabi` 条件、证据、复测、刷新后节点状态和历史 fallback 展示一致。

注意：Batch 4 获确认并完成前，`pnpm risk:preflight` 必须继续阻止 `model MasteryConditionRecord`、`model MasteryEvidence` 和 `model MasteryRetest` 在 schema 中出现；Batch 4 完成并更新台账后，门禁应要求 Batch 4 模型存在。Batch 5 和 Batch 6 分别由各自批次台账解锁对应模型；复测失败或部分通过不能自动降低节点状态。

## Package B Batch 5 专项验证

确认前只允许做文档和护栏准备：

- `pnpm docs:readiness`
- `pnpm risk:preflight`
- `git diff --check`

用户明确确认 Batch 5 后，才允许新增 `SimulationExam`、`SimulationSubjectResult`、生成 migration 和改写结构化模拟考试读写路径。实现后至少运行：

- `pnpm db:generate`
- `pnpm db:validate`
- 临时库显式 `DATABASE_URL=<临时库 URL> pnpm db:migrate:deploy`，不要裸跑 deploy。
- `pnpm --filter @areaforge/core test`
- `pnpm --filter @areaforge/web typecheck`
- `pnpm --filter @areaforge/web lint`
- `pnpm check`
- API 烟测：创建结构化模拟考试、保存科目结果、同一场同一科唯一性、旧 `StudyTask.type = "simulation_exam"` 只读兼容。
- 页面烟测：`/test/simulations` 列表、结果保存、刷新和第一次同步自测标记保持一致。

注意：Batch 5 获确认并完成前，`pnpm risk:preflight` 必须继续阻止 `model SimulationExam` 和 `model SimulationSubjectResult` 在 schema 中出现；Batch 5 完成并更新台账后，门禁应要求这些模型存在，并在 Batch 6 完成前继续阻止 Batch 6 未确认模型越界；本批不自动迁移旧任务型模拟，也不自动调整阶段计划。

## Package B Batch 6 专项验证

确认前只允许做文档和护栏准备：

- `pnpm docs:readiness`
- `pnpm risk:preflight`
- `git diff --check`

用户明确确认 Batch 6 后，才允许新增 `StagePlan`、`StageAdjustmentDraft`、生成 migration 和改写阶段计划/阶段调整草稿读写路径。实现后至少运行：

- `pnpm db:generate`
- `pnpm db:validate`
- 临时库显式 `DATABASE_URL=<临时库 URL> pnpm db:migrate:deploy`，不要裸跑 deploy。
- `pnpm --filter @areaforge/core test`
- `pnpm --filter @areaforge/web typecheck`
- `pnpm --filter @areaforge/web lint`
- `pnpm check`
- API 烟测：阶段计划创建/更新、草稿生成、驳回、确认应用、重复提交、审计记录、`canAutoApply=false`、`requiresUserConfirmation=true`、Batch 6 范围内不触发长期阶段 AI 外呼。
- 页面烟测：`/test/simulations` 和 `/roadmap/reviews` 中阶段计划、草稿边界和确认状态展示一致。

注意：Batch 6 获确认并完成前，`pnpm risk:preflight` 必须继续阻止 `model StagePlan` 和 `model StageAdjustmentDraft` 在 schema 中出现；Batch 6 完成并更新台账后，门禁应要求这些模型、migration、service、API、DTO、UI 和确认边界证据存在。Batch 6 只狭窄允许阶段草稿 `confirm/reject` 写路由，用于用户显式确认后更新关联 `StagePlan` 和写审计；任何自动任务重排、批量修改任务、报告决策应用、长期 AI 外呼或生产 migration deploy 都不属于本批。

## Package A 专项验证

确认前只允许做文档、storage 纯规则和护栏准备：

- `pnpm --filter @areaforge/storage test`
- `pnpm docs:readiness`
- `pnpm risk:preflight`
- `git diff --check`
- 人工扫描：`rg --files apps/web/app | rg 'attachments|upload'` 不应出现上传/下载 route。
- 人工扫描：`find apps/web/public -name uploads -o -name attachments -o -name files` 不应出现公开上传目录。
- 人工扫描：`rg 'attachment\.uri|upload://attachment' apps/web/app apps/web/components` 不应出现 UI 直链内部 metadata。
- 人工扫描：`rg 'type=\"file\"|multipart/form-data|FormData|downloadUrl|/api/attachments' apps/web/app apps/web/components apps/web/lib` 不应出现附件上传 UI、提前下载 URL 或上传调用。

用户明确确认 Package A 后，才允许新增上传/下载 route、附件服务、`/knowledge/cards` 上传 UI 和真实 `UPLOAD_DIR` 写入。实现后至少运行：

- `pnpm --filter @areaforge/storage test`
- `pnpm --filter @areaforge/web typecheck`
- `pnpm --filter @areaforge/web lint`
- `pnpm check`
- API 烟测：未登录上传/下载 `401`；允许类型成功；超大、伪造 MIME、路径穿越、软链接逃逸失败；DB 写入失败补偿删除本次文件；文件写入失败不创建 metadata。
- API 状态码矩阵：多个 `file` 字段 `400`；空文件 `400`；畸形 multipart `400`；非法 `disposition` `400`；未登录 `401`；笔记不存在或文件缺失 `404`；metadata/hash 不一致 `409`；超大文件 `413`；不安全上传目录、文件写入失败或 metadata 写入失败 `500`，且响应不包含内部路径。
- 页面烟测：`/knowledge/cards` 上传、刷新后附件列表、鉴权下载和响应头。
- 对账烟测：metadata hash/size 与文件 hash/size 一致；只读对账报告 `action=report_only`。

注意：Package A 完成后，`pnpm risk:preflight` 必须改为要求上传/下载 route、`attachments-service.ts`、`/knowledge/cards` 上传 UI、鉴权 `downloadApiPath` 和附件专项证据存在，同时继续阻止 public 暴露、内部 `uri` / `storedName` / 上传绝对路径泄露，以及 Package A 范围外的删除、跨对象附件、AI 解析和生产发布。

## Package C 专项验证

确认前只允许做文档、mock/fallback 测试和护栏准备：

- `pnpm --filter @areaforge/ai test`
- `pnpm docs:readiness`
- `pnpm risk:preflight`
- `git diff --check`

用户明确确认 Package C 后，才允许接入真实 OpenAI-compatible provider、读取真实 AI env/key 和发起外呼。实现后至少运行：

- `pnpm --filter @areaforge/ai test`
- `pnpm --filter @areaforge/ai typecheck`
- `pnpm --filter @areaforge/web typecheck`
- `pnpm --filter @areaforge/web lint`
- `pnpm check`
- Provider 测试：`AI_ENABLED=false` fallback；配置缺失 fallback；mock 成功；超时、429、401、5xx、invalid JSON 和 schema invalid fallback；敏感字段拦截时 provider 不被调用。
- 安全扫描：客户端 bundle 搜不到 `AI_API_KEY`、`AI_CREDENTIALS_ENCRYPTION_KEY`；日志不包含完整 prompt、完整模型响应、API Key、密文、动机档案、完整复盘正文、完整情绪正文或附件内容。Provider API 需覆盖当前账户隔离、密钥不回显、更新保留旧密钥、删除和 `AI_ENABLED=false` 测试阻断。
- 标题隐私烟测：构造任务标题为 `task title may contain private content`，确认 mock provider 请求体不包含该原文；真实 provider 第一版只允许发送任务类型、科目、风险类别或脱敏占位标签。
- 成本边界烟测：首页普通 SSR 不触发真实 provider；真实外呼只能来自明确允许的 AI API 或用户显式触发入口。

注意：Package C 完成后，`pnpm risk:preflight` 必须改为要求 provider、Web 服务端 env、显式 route 触发、fallback、标题脱敏和专项测试证据存在，同时继续阻止客户端公开 AI env、首页普通 SSR 外呼、敏感上下文发送、完整 prompt/raw response 持久化、长期阶段 AI 外呼和自动覆盖记录。

## Package D 专项验证

确认前只允许做只读规则、只读 API/UI 标签和护栏准备：

- `pnpm --filter @areaforge/core test`
- `pnpm --filter @areaforge/web typecheck`
- `pnpm package-d:preflight`
- `pnpm risk:preflight`
- `git diff --check`
- 人工扫描：`rg --files apps/web/app/api | rg 'debt-reorder|reports|simulation/stage|simulation/exams' | rg 'apply|confirm|reject|ai'` 不应出现未确认的长期闭环写路由；Package D Batch D1 完成后，仅 `/api/reports/periodic/decisions` 属于已确认报告决策入口；Package D Batch D2 完成后，仅 `/api/tasks/debt-reorder/decisions` 和 `/api/tasks/debt-reorder/applications` 属于已确认债务重排所选项写入口；Package D Batch D3 完成后，仅 `/api/simulation/stage-adjustment-drafts/ai` 属于已确认长期 AI 草稿显式触发入口。
- 人工扫描：`rg 'ReportSnapshot|ReportDecision|TaskReorderApplication|StagePlanApplication|AiStageAdjustment|AiCall|AiUsage|promptHash|tokenUsage|rawResponse' prisma apps/web/lib/study packages/ai/src` 不应出现未确认的应用或长期 AI 持久化面；Package D Batch D1 完成后，仅 `PeriodicReportDecision` 与 `periodicReportDecision` 属于已确认报告决策账本；Package D Batch D3 完成后，仅 `aiStageAdjustmentDraftSchema` 这类草稿 schema 命名和 `StageAdjustmentDraft.source="ai"` 写入属于已确认范围，不允许新增长期 AI 调用历史或费用账本。
- 只读回归：`GET /api/tasks/debt-reorder`、`GET /api/reports/periodic`、`GET /api/simulation/stage` 只能暴露只读建议或草稿，返回体里的建议必须保留 `canAutoApply=false` / `requiresUserConfirmation=true`；对应 GET 路径不得出现 `POST`、`PATCH`、`PUT` 或 `DELETE` 应用语义。D2 的债务重排写入只允许在 `decisions` 和 `applications` 子路由中处理用户所选项。

用户明确确认对应 Package D 批次后，才允许新增该批次范围内的任务重排应用、阶段计划应用、报告决策写入、报告快照持久化或长期 AI 阶段调整外呼。D3 已完成的长期 AI 只限显式草稿入口；D3 范围外能力仍需后续确认。实现后至少运行：

- `pnpm --filter @areaforge/core test`
- `pnpm --filter @areaforge/web typecheck`
- `pnpm --filter @areaforge/web lint`
- `pnpm check`
- API 烟测：债务重排确认/驳回/应用、重复提交、部分失败摘要和审计记录；阶段草稿确认/驳回/应用；报告策略确认/驳回。
- 页面烟测：首页、`/roadmap/reviews`、`/roadmap/stages/trend`、`/knowledge/syllabi`、`/test/simulations` 展示确认边界和应用结果。
- 边界烟测：用户确认前不应用；D3 显式入口之外长期阶段 AI 外呼关闭；Package B 结构化模型缺失时仍有只读 fallback。

推荐批次验证：

| 批次 | 验证重点 |
|---|---|
| Batch D1 报告决策入口 | `pnpm db:generate`、`pnpm db:validate`、临时库 `pnpm db:migrate:deploy`；周/月报告确认、驳回、重复提交、审计摘要、冻结 `reportSnapshot`、下一周期草稿和只读回放；确认/驳回前后 `StudyTask`、`TaskDebtEvent`、`StagePlan`、`StageAdjustmentDraft` 不变 |
| Batch D2 债务重排确认流 | 不新增 migration；建议确认/驳回/应用、只处理所选项、`TaskDebtEvent` 和 `AuditEvent` 双证据、部分失败停止或返回跳过摘要、重复提交幂等、不自动延期/删除全部欠账 |
| Batch D3 长期阶段 AI 草稿 | 已完成：鉴权 POST-only `/api/simulation/stage-adjustment-drafts/ai`；长期 AI 最小字段清单和阶段目标摘要；禁止字段扫描；`AI_ENABLED=false` 本地规则；配置缺失 fallback；mock provider 成功写 `source="ai"`；schema invalid fallback；敏感字段拦截；客户端密钥扫描；草稿不自动应用；前后 `StudyTask`、`TaskDebtEvent` 和 `StagePlan` 不变 |
| Batch D4 长期风险和主题闭环 | 已完成：`GET /api/analytics/long-term-risks` 鉴权 GET-only；`long-term-risk-service` 调用 `summarizeLongTermRisks` 并保留 `evidenceFreshness`、`nextAction`、`canAutoApply=false`、`requiresUserConfirmation=true`；`/roadmap/reviews`、`/roadmap/stages/trend`、`/knowledge/syllabi`、`/knowledge/cards`、`/test/simulations` 和首页状态主题共用同一长期风险 DTO；service/route smoke 证明业务表不变 |
| Batch D5 收口 | 已完成：`pnpm check`、`pnpm package-d:preflight`、`pnpm risk:preflight`、`pnpm docs:readiness` 通过；`pnpm docs:completion` 在 Package E E1-E4 收口后一并通过 |

注意：Package D 全部完成前，`pnpm risk:preflight` 必须继续阻止未确认批次的长期 AI 外呼和跨模块应用路径越界。Package B Batch 6 完成后，仅 `/api/simulation/stage-adjustment-drafts/:id/confirm|reject` 属于已确认的阶段草稿状态写入；Package D Batch D1 完成后，仅 `/api/reports/periodic/decisions` 属于已确认报告决策入口；Package D Batch D2 完成后，仅 `/api/tasks/debt-reorder/decisions` 和 `/api/tasks/debt-reorder/applications` 属于已确认债务重排所选项写入口；Package D Batch D3 完成后，仅 `/api/simulation/stage-adjustment-drafts/ai` 属于已确认长期 AI 草稿显式触发入口。其他 `apply/confirm/reject` 写路由、自动阶段应用、长期 AI 历史持久化和费用账本仍必须拦截。

`pnpm package-d:preflight` 采用批次感知门禁：D3 完成后只狭窄放行长期 AI 草稿 route/service 和 `source="ai"` 草稿写入；D4 完成后只狭窄放行长期风险 GET-only API、只读 service 和页面同源展示；D5 完成后要求 Package D 主状态和 `feature-traceability` 收口证据同时存在，并继续阻止 Package E 生产部署动作混入 Package D。

## Package E 专项验证

确认前只允许做文档、compose config 和护栏准备：

- `docker compose config`
- `docker compose --env-file .env.example -f docker-compose.prod.yml config`
- `pnpm package-e:preflight`
- `pnpm attachment:reconciliation:summary:selftest`
- `pnpm release:evidence:validate <release-record.md|txt> <attachment-reconciliation.csv> <attachment-reconciliation-summary.json>`
- `pnpm docs:readiness`
- `pnpm risk:preflight`
- `git diff --check`

注意：裸跑 `docker compose -f docker-compose.prod.yml config` 若没有生产 env，预期会因 `AUTH_SESSION_SECRET is required` 等 required production env 缺失而失败；确认前用 `.env.example` 的占位值验证 compose 结构，不代表生产密钥已准备。

用户明确确认 Package E 后，才允许生产部署、生产 migration deploy、真实备份恢复演练或服务器命令。完成后至少保留：

- 发布记录：git commit、release tag、`AREAFORGE_IMAGE`、镜像 digest、compose hash、Nginx 配置 hash、操作者和时间。
- 备份证据：PostgreSQL dump、上传目录归档、生产 `.env` 权限收紧备份、当前 compose/Nginx 配置副本。
- 恢复演练：临时库导入、临时上传目录恢复、登录、首页、任务、计时、复盘、附件 metadata/hash 对账。
- 发布后烟测：`GET /api/health`、登录、首页、任务、计时、复盘、`/knowledge/syllabi`、`/knowledge/cards`、`/roadmap/stages/trend`、`/roadmap/reviews`；附件和真实 AI 若启用，只用小测试文件和最小测试数据。
- 回滚记录：上一镜像 tag、是否恢复数据库/上传目录、恢复耗时、失败原因、残余风险和后续修复任务。
- 发布证据记录校验：`pnpm release:evidence:validate <release-record.md|txt> <attachment-reconciliation.csv> <attachment-reconciliation-summary.json>` 通过；该命令只读发布记录、CSV 和双向 summary。CSV `action` 必须全部为 `report_only`，summary 必须覆盖 `fileOnlyCount`、`unsafeEntryCount`、非法 URI、重复引用和 hash/size mismatch，并由发布记录中的 CSV SHA256、summary canonical hash、路径和状态绑定。
- 对账三态：`yes` 要求至少一条附件且全匹配；`no` 要求 summary=`mismatch`；`not-applicable` 要求仅表头 CSV、`databaseRecordCount=0`、`uploadFileCount=0`。任何状态都不能省略 CSV 或 summary。
- 安全边界：报告必须写在 `UPLOAD_DIR` 外，不跟随输出 symlink，附件读取使用 `O_NOFOLLOW`；只保存孤儿/unsafe 文件名 SHA256，不删除、不移动、不修复 metadata。对账应运行在静止恢复副本或快照上，不证明并发写入不存在。
- 发布证据硬门禁：发布记录必须包含 `migrationRunner`、`envBackupSha256`、compose/Nginx 副本路径、回滚计划、回滚演练结果、恢复耗时、是否需要数据库/上传目录恢复和失败原因；`migrationApplied=yes` 时 `migrationRunner` 只能是 `controlled_release_workdir` 或 `one_off_migration_job`，`migrationApplied=no` 时只能是 `not-applicable`。

推荐批次验证：

| 批次 | 验证重点 |
|---|---|
| Batch E1 生产配置与发布工件预检 | 已完成：`pnpm check`、`pnpm package-e:preflight`、compose config、生产 env 清单、镜像 tag、Nginx 配置、migration deploy 执行载体草案、发布记录草案和中止条件；不执行生产部署、不运行生产 migration、不触碰生产数据库或上传目录 |
| Batch E2 发布前备份与恢复演练 | 已完成：PostgreSQL dump、上传目录归档、生产 `.env` 本地替代备份权限收紧、compose/Nginx 副本、临时库导入、临时上传目录恢复、附件 metadata/hash 对账只读 `report_only`；记录见 `docs/development/package-e-e2-restore-drill-record.md`，当前无附件记录所以 `attachmentHashMatched=not-applicable` |
| Batch E3 生产发布与 migration deploy | 已完成本机单机生产目标发布：备份点、生产 env 私有备份、一次性 migration job、10 条 migration deploy、compose 启动、`GET /api/health`、登录、首页、任务、计时、复盘、附件和 AI fallback/provider 烟测，记录见 `docs/development/package-e-e3-prod-local-release-record.md`；本地 production-mode 演练记录仍保留在 `docs/development/package-e-e3-local-release-record.md`；E3 本机批次不单独代表远端切换，远端域名 HTTPS / Nginx / GHCR Release 先由 `v0.1.5` 历史记录补齐，当前生产状态由 `v0.1.7` 发布记录补齐 |
| Batch E4 回滚演练与 Package E 收口 | 已完成本机生产目标回滚收口：上一镜像 tag、回滚步骤、回滚后 health/登录/页面/API smoke、任务/计时/复盘、附件 `report_only` 对账、是否恢复数据库/上传目录、失败原因、恢复耗时、roll-forward 和 `pnpm release:evidence:validate`，记录见 `docs/development/package-e-e4-prod-local-rollback-record.md`；早期本地机制演练记录保留在 `docs/development/package-e-e4-local-rollback-record.md` |

注意：Package E 已按本机单机生产目标完成，并已补充真实远端 `https://forge.areasong.top/` 的 GitHub Release `v0.1.5` 历史签名更新证据和当前 `v0.1.7` 生产更新证据。当前远端 AreaForge 运行在服务器 `127.0.0.1:3020`，`127.0.0.1:3000` 在该服务器上属于 Grafana；后续域名、Nginx、端口或服务器迁移仍需另列外部部署验收。

`pnpm package-e:preflight`、`pnpm risk:preflight` 和 `pnpm docs:completion` 均采用 Package E 批次感知门禁：历史 E1-E4 收口时，Package E 主状态必须在所有批次证据齐全后才能标为完成；后续发布仍必须包含明确确认、`pnpm` 验证、烟测/备份/恢复/发布/回滚证据、文档同步和残余风险。Package E 最终完成行还必须包含发布、备份、恢复、回滚、`release:evidence:validate`、`report_only`、migration deploy 执行载体、镜像 digest 和 Nginx 证据。根 `package.json` 不允许新增生产 deploy、backup、restore、`docker compose up/down` 或服务器命令脚本；现有 `db:migrate:deploy` 只能作为高风险确认后的受控执行参考。

## GitHub Release 自动更新专项验证

服务器侧 GitHub Release updater 改动至少运行：

- `pnpm audit:prod`
- `pnpm github-release-updater:preflight`
- `pnpm shellcheck:updater`
- `pnpm check`
- 如改动 Web Docker dependency context 或 patched dependency：`docker build --target deps --file infra/docker/web.Dockerfile .`
- 如改动 migration image：`docker build --file infra/docker/migration.Dockerfile .`

CI/Release workflow 还必须通过 `pnpm governance:preflight` 的 GitHub Actions pinning 检查：所有外部 `uses:` 应 pin 到 40 位 commit SHA，并保留行内版本注释以便升级审查。

验证重点：

- Release manifest 必须包含 `webImageDigest`、`migrationImageDigest`、`sbomAsset`、`provenanceAsset`、`SHA256SUMS`、`SHA256SUMS.sig` 和 `autoApply` 策略；`SHA256SUMS` 必须覆盖 manifest、SBOM、provenance 和 compose。
- updater 必须校验签名/hash、拒绝 `latest`、使用锁、发布前备份、一次性 migration image、健康 smoke 和应用镜像回滚。
- updater 日志不得打印数据库 URL、生产 `.env` 内容、密码、AI key、完整 prompt、附件内容或上传绝对路径。
- Web runtime 不得新增 updater route、Docker/backup/restore/migration 命令入口或 `docker.sock` 访问。
- `AREAFORGE_AUTO_APPLY=none` 是默认策略；patch 自动应用必须同时满足服务器配置和 manifest `autoApply.patch=true`。

当前远端 `v0.1.7` 已验证：Release asset 包含 `areaforge-release-manifest.json`、`areaforge-sbom.spdx.json`、`areaforge-provenance.json`、`docker-compose.prod.yml`、`SHA256SUMS` 和 `SHA256SUMS.sig`；服务器侧 updater 签名校验通过，Web image digest 为 `ghcr.io/areasong/areaforge-web:v0.1.7@sha256:3a54995ca3776456c197e60f4a179ea0e6e30cf763ccb6ea372c5cbf555d48fd`；migration image digest 为 `ghcr.io/areasong/areaforge-migration:v0.1.7@sha256:c2c27da7ed85be0796d4f6535557d3759bc14975a0238b725b99c1c0e232e654`；`GET https://forge.areasong.top/api/health` 返回 `0.1.7`；服务器 updater 记录 `smokeHealth=PASS`、`extraSmoke=PASS`、`rollbackAttempted=no`。`v0.1.5` 远端签名发布记录仍作为历史基线保留；`AF-RISK-SC-001` 和 `AF-RISK-OPS-001` 台账关闭仍需维护者人工复核和 post-update redacted 证据。当前生产基线已前进到 `v0.1.9`；学习行动中心阶段验证见下方专项，不得用旧 `v0.1.7` 叙述覆盖当前 production health。

## 学习行动中心（v1.1）专项验证

### Batch 0（文档同步）

确认前 / 文档阶段至少运行：

- `pnpm tasks:doctor`
- `pnpm docs:readiness`
- `pnpm docs:evergreen`
- `pnpm docs:completion`（允许因规划「未实现」行保持既有 docs 100% 语义；不得把规划能力标成已完成）
- `pnpm risk:preflight`
- `pnpm residuals:validate`
- `pnpm governance:preflight`
- `git diff --check`

验证重点：Exact docs 区分规划/已实现；`AF-RISK-DATA-001` 已登记；确认包骨架未冒充已授权；tasks 0025–0035 可追踪。

### Batch 1–2（门禁复核）

- 复核记录：`docs/development/v11-s2-ops006-007-gate-review.md`
- 对照 OPS-006/007 四级 gate 与 `v0.1.9` production evidence；不重复实施。

### Batch 3–11（实现阶段，确认后）

确认前仅 docs/risk；确认后按改动范围叠加 `pnpm db:validate`、临时 PostgreSQL、core/Web/storage 测试、隔离 smoke；生产入口仅 Batch 11。细节见 `docs/development/v11-phase-packages.md` 与版本计划第十六节。

#### Batch 3（Migration 1–3 / workspace-inbox core）专项

- `pnpm db:generate`、`pnpm db:validate`
- 临时库：`DATABASE_URL=<临时库> pnpm db:migrate:deploy`（库名含 `v11m1m3`）
- `AREAFORGE_V11_M1M3_ISOLATED_DB=1 pnpm ops:v11:m1m3:runtime:selftest`
- `pnpm --filter @areaforge/core test`、Web typecheck/lint
- 不跑生产 migration deploy；不关闭 residual

#### Batch 4（Migration 4 / 学习树 preview）专项

- 依赖准入：`pnpm governance:preflight`、`pnpm audit:prod`（仅 unified/remark/yaml 栈，不含 `@xyflow/react`）
- `pnpm db:generate`、`pnpm db:validate`
- 临时库：`DATABASE_URL=<临时库> pnpm db:migrate:deploy`（库名含 `v11m4`）
- `AREAFORGE_V11_M4_ISOLATED_DB=1 pnpm ops:v11:m4:runtime:selftest`
- `pnpm --filter @areaforge/core test`（含 learning-tree parser/diff/token）
- 隔离 API 仅 templates/export/preview；不开放 confirm；不跑生产 migration；不关闭 `AF-RISK-DATA-001`

#### Batch 5（Migration 5 / 资料 + 导入 confirm）专项

- 生命周期确认包已接受；`AF-RISK-DATA-001` **登记**关闭/重开条件，**不**自动关 residual
- `pnpm db:generate`、`pnpm db:validate`
- 临时库：`DATABASE_URL=<临时库> pnpm db:migrate:deploy`（库名含 `v11m5`）
- `AREAFORGE_V11_M5_ISOLATED_DB=1 pnpm ops:v11:m5:runtime:selftest`
- `pnpm --filter @areaforge/storage test`、`pnpm --filter @areaforge/core test`
- 覆盖：ZIP/MD policy、FILE/LINK、confirm 原子/幂等/409、history owner、一次性导出；页面入口为 `/knowledge/imports` 与 `/knowledge/resources`；不跑生产 migration

#### Batch 6（Migration 6 / 统一复习 + CheckIn v2 + 桥接 + Inbox convert）专项

- 复用完整产品数据 migration 确认包（1→8）；本批只实施并临时库验证 Migration 6
- `pnpm db:generate`、`pnpm db:validate`
- 临时库：`DATABASE_URL=<临时库> pnpm db:migrate:deploy`（库名含 `v11m6`）
- `AREAFORGE_V11_M6_ISOLATED_DB=1 pnpm ops:v11:m6:runtime:selftest`
- `pnpm --filter @areaforge/core test`（含间隔 / CheckIn v2 / Recovery 三阶规则）
- 覆盖：exactly-one Schedule、confirm 幂等/fingerprint 409、correction 单 successor、CheckIn v2 升级、Recovery 三阶、桥接 partial unique、Inbox convert；硬验收 fixture：零时长拒绝、Event 不可变、correction CAS、sourceVersion 1→2、桥接完成须有 ReviewEvent.result；页面入口为 `/knowledge/reviews`、`/knowledge/reviews/[scheduleId]/run` 与 `/roadmap/allocation/drafts`；不跑生产 migration；不关闭 residual
- 错题 v2 在同一隔离门禁追加验证：独立 `MistakeAttempt` 幂等重放与 fingerprint 409、归档拒写、统一复习 `ReviewEvent`/`MistakeAttempt` 一对一事务双写、笔记/资料关系 CAS 和 owner isolation；additive migration 只在全新临时库执行。
- 注意：勿与 Package B Batch 6（`StagePlan` / `StageAdjustmentDraft`，已完成）混淆

#### Batch 7（App Shell + 今日行动中心）专项

- `pnpm check`、`pnpm smoke:local-ux`（含 App Shell nav isolation 与科目快捷计时）
- 开放 `/today*` `/focus` `/quick-review` `/settings*`；知识/动机/通知/AI/阶段入口隐藏
- 不跑生产 migration；不关闭 residual

#### Batch 8（Migration 7 + 知识工作台 / 画布）专项

- `@xyflow/react` 依赖准入：`pnpm governance:preflight`、`pnpm audit:prod`；禁 telemetry SaaS / 远程上传 / 服务端 URL 抓取
- `pnpm db:generate`、`pnpm db:validate`
- 临时库：`DATABASE_URL=<临时库> pnpm db:migrate:deploy`（库名含 `v11m7`）
- `pnpm --filter @areaforge/core test`（画布 depth/cursor/布局字段拒绝）
- `pnpm check`、`pnpm smoke:local-ux`（知识入口可见；动机/通知/阶段 href 仍禁止；canvas API）
- 覆盖：分层派生、布局 CAS、等价列表、桌面可拖/移动只读、`/knowledge/*`、legacy 重定向；动机/通知/AI API 不开放；不跑生产 migration；不关闭 residual

#### v1.3 科目合并与限定撤销专项

- 完整集合最多200个来源，前端/schema/服务端共享上限；专项覆盖51及200来源的13类引用图与额外任务、精确撤销、201来源写前拒绝、超限传递关系以及既有事务超时下的实际耗时。禁止用子集切批规避完整快照校验；4 MiB引用映射和权限/幂等规则保持。

- `pnpm ops:v13:subject-merge:typecheck`、`pnpm --filter @areaforge/web test`、`pnpm --filter @areaforge/web typecheck`、`pnpm check`、`git diff --check`。
- 全新临时 PostgreSQL 应在精确批准后执行 `DATABASE_URL=<临时库> pnpm db:migrate:deploy`；专属库名须匹配 `areaforge_(test_)?v13subjectmerge_[a-z0-9_]+`，只接受 loopback URL。由获准的 fixture 准备步骤把该库的 PostgreSQL database comment 设为 `subjectMergeFixtureMarker(realpath(repository))`（`scripts/quality/v13-subject-merge-isolation.ts`），禁止给共享库补标记来绕过归属检查。
- 执行 `DATABASE_URL=<临时库> AREAFORGE_V13_SUBJECT_MERGE_ISOLATED_DB=1 AREAFORGE_V13_SUBJECT_MERGE_DATABASE_NAME=<精确库名> pnpm ops:v13:subject-merge:runtime:selftest`。入口及每次 reset 均重验实际库名和仓库归属标记；运行器会清空专属 fixture 表、创建故障触发器并删除去重关联，不能描述为只读或无物理删除。补跑 `pnpm exec tsx --test scripts/quality/v13-subject-merge-isolation.test.ts`，并对专属库验证缺失/错误 marker 在清空前拒绝。
- runtime fixture 覆盖全部 13 类引用、知识点关系确定性去重、模拟补救来源重建、来源软归档、24 小时精确撤销、其他字段保留、幂等 replay/fingerprint conflict、跨 Workspace、活动 session、stale snapshot/revision、四类 preview 阻断、故障注入 rollback、撤销映射漂移/过期/唯一冲突 rollback 和损坏审计显式阻断。
- 撤销关系专项还覆盖合并后新增笔记/已完成 session、主/关联考纲、不同来源交叉关联、里程碑、复习排期、失分来源、归档证据与知识点科目集合；同时验证无关字段、无科目里程碑与跨科目弱关联仍可保留。真实“新笔记与撤销”双提交顺序不得留下不一致引用；合成 completed fixture 不替代真实计时旅程。
- UI 变更必须复用 `pnpm dev:test:latest -- --json` 返回的共享测试池地址，验证桌面/移动 preview、确认、成功反馈、最近操作四种状态和撤销二次确认；既有旧截图不能证明当前源码。
- 该专项不新增 Prisma migration，不接触生产或真实用户数据，也不证明受保护 PR/CI、Release 或 production apply。

#### Batch 11（完整 Migration Gate / compatibility floor）专项

- 先运行 `pnpm ops:v11:browser-evidence:selftest`、`pnpm experience:review:selftest`、`pnpm release:v11:admission:selftest` 和 `pnpm release:closeout:binding:selftest`，证明旅程/无障碍 schema、嵌套 hash、source binding、篡改拒绝与 evidence-only 精确白名单本身有效；selftest 不产生真实浏览器证据。
- 真实 production-mode 浏览器证据使用 `pnpm ops:v11:browser-evidence`：固定 9 个 journey × desktop/mobile 共 18 个独立账号、1 个独立无障碍账号、18 次页面 UI mutation、GET-only 前后 oracle、18 张截图，以及 24 项键盘/焦点/语义/live/color/zoom/canvas observation。输出目录使用 `output/playwright/v11-browser-evidence-<id>/`，两份顶层 JSON 分别运行 `pnpm ops:v11:browser-evidence:validate`。
- runner 会在本地 PostgreSQL 创建 19 个不会自动删除的合成账号；若目标库尚未升级，还需先执行仓库现有 24 条 migration。migration 与合成写入不属于只读 validator 授权，必须在精确确认后仅对隔离库运行，禁止默认开发库、生产库和非 loopback runtime。
- Product Experience 记录必须直接绑定 `v11-browser-journey-evidence-v1` 路径/hash；独立无障碍记录必须直接绑定 `v11-accessibility-evidence-v1` 路径/hash。`pnpm release:v11:admission` 会以同一 `sourceGitCommit / releaseTag 派生的精确 1.1.patch / productExperienceSourceHash` 再次调用正式 validator，并在最终阶段重读所有嵌套证据。
- 先运行 `pnpm ops:v11:compatibility-floor:manifest:selftest`，精确核对生产 legacy commit 的 12 条、compatibility floor commit 的 15 条和当前候选的 24 条 migration 名称、顺序与 SQL SHA-256。
- 使用 Node.js 24 和一次性 PostgreSQL 16；显式提供精确数据库名 `AREAFORGE_V11_COMPATIBILITY_EXPECTED_DATABASE_NAME`，名称必须含 `v11compat`，查询到的 `current_database()` 必须完全相等。禁止指向默认开发库或生产库。
- 推荐唯一编排入口为 `pnpm ops:v11:compatibility-floor:orchestrate`。它依次执行当前 24 条 migration deploy、candidate seed、detached floor frozen install / Prisma generate / production build、floor probe、repeat deploy 和 final ledger validation。
- `_prisma_migrations` 必须精确为 24 行：名称及实际应用顺序与 manifest 相同、checksum 与 SQL SHA-256 相同、`finished_at` 非空、`rolled_back_at` 为空、`logs` 为空、`applied_steps_count=1`；额外、重复、失败或回滚记录全部拒绝。
- candidate fixture 必须包含 legacy Subject、两个 `legacyCode=null` 自定义科目、第二工作区，以及不同 workspace 可共存的 DailyReview / CheckIn / PeriodicReportDecision；同一 workspace 的三个复合唯一重复写必须分别失败。
- seed、probe、repeat deploy 前后必须绑定同一 candidate dirty-worktree 内容 fingerprint；detached floor 必须绑定精确 commit 且保持 clean。floor probe 从同一已升级数据库读回 legacy/custom/workspace fixture；不 restore、不 DROP additive schema、不把 `v0.1.7` 当 floor。
- 当前 24 条证据记录使用 `docs/development/v11-compatibility-floor-evidence-20260727.md`。`docs/development/v11-compatibility-floor-evidence-20260722.md` 仅为 20 条 migration 的历史记录，不可复用为当前候选证据；本地 PASS 不替代 floor image digest、SC-002/SC-004、签名 Release 或生产 apply。

## docs 100% 最终门禁

- `pnpm docs:readiness` 只证明治理结构、入口和追踪关系存在。
- `pnpm risk:preflight` 只证明 Package A-E 的护栏存在，不执行上传、后续 migration、AI 外呼、部署或备份恢复；其中 Package B 检查 Batch 0-6 字段/模型和运行时证据已存在，并继续确认没有越过已确认范围；Package C 完成后检查真实 provider、Web 服务端 env 和显式 route 触发证据已存在，同时继续检查客户端密钥禁区、AI 上下文最小化、首页普通 SSR 成本边界和 prompt/raw response 持久化禁区；Package D 还检查只读重排 API、D1 报告决策证据门禁、D2-D5 批次解锁门禁、报告/任务应用禁区、Batch 6 阶段草稿确认边界、confirm-only DTO、UI 标签和文档边界；Package E 还检查 E1-E4 批次 ledger、root scripts 运维禁区、Web ops route 禁区和生产发布 runbook 边界。
- `pnpm docs:completion` 用于最终完成验收；在 `feature-traceability` 仍有“基础版 / 待确认 / 未实现”、Package A-E 完成行缺少验证/烟测/文档同步/残余风险证据、Package B Batch 0-6 / Package D D1-D5 / Package E E1-E4 未全部完成，或缺少高风险完成记录时，预期应失败。
- 日常文档同步不要求 `pnpm docs:completion` 通过；声称 AreaForge docs 100% 完成前必须通过。

## 风险升级

以下情况必须扩大验证：

- 改动跨 `apps/web`、`packages/db`、`prisma`。
- 改动认证、会话、上传、AI、备份、部署。
- 改动会影响已有数据。
- 文档和代码出现不一致。
- 上一次验证失败或被阻塞。

## 验证报告格式

```text
改动范围:
- <scope>

改了什么:
- <summary>

为什么这样改:
- <reason>

已运行:
- <command>: <result>

未运行:
- <command>: <reason>

证据新鲜度:
- 本次运行 / CI 运行 / 历史 release 记录 / 未提供

阻断状态:
- 工程质量:
- 安全/隐私:
- 依赖/供应链:
- CI/release:
- Git checkpoint:

结果:
- PASS / FAIL / BLOCKED / NOT-READY

残余风险:
- <residual-risk-ids-or-none>
```

## 持久后台任务执行内核专项

涉及 `packages/core/src/data-job-queue*`、`packages/db/src/data-job-queue*`、`scripts/workers/data-job-*`、`scripts/workers/ranking-notification-handler.ts`、
`DataJob` 队列字段或旧预览协议隔离时，运行 Core/DB/Web 对应测试与类型检查、`pnpm worker:data-jobs:typecheck`、
`pnpm worker:data-jobs:selftest`、`pnpm db:generate`、`pnpm db:validate`、`pnpm check`、文档/风险/治理/secret 门禁及 `git diff --check`。
通知处理器还须通过 `pnpm --filter @areaforge/db test` 中的 payload/allowlist selftest；域级隔离写入需独立确认，并显式设置 `AREAFORGE_RANKING_NOTIFICATION_ISOLATED_DB=1`。仅运行内核回归不证明通知处理器。
涉及 `packages/core/src/ranking-notification-job*`、`packages/db/src/ranking-notification-*`、排名通知调用者或
`scripts/quality/ranking-notification-*` 时，另运行 `pnpm worker:notifications:runtime:selftest`，同时保留内核与通知两项隔离 guard。
通知专项须覆盖事务回滚/并发去重、全部受控事件、source/scope 伪造、撤销后恢复、运行中开关、锁冲突退避、死信重放、
失效收件人的业务事务、独立于通知开关的所有权目标有效性，以及 prepare/事务副作用写入后但提交前两个真实进程强杀点。
运行前核验 loopback 专属合成库与完整 migration ledger/checksum；源业务与队列不得因测试而连接共享库或生产。
DB 默认 test 已包含 worker 单元测试；根 typecheck 已包含 worker typecheck。

获本批隔离授权后，以新建 loopback `areaforge_v20_worker_*` 数据库完成 migration deploy/repeat deploy，再设置
`AREAFORGE_DATA_JOB_WORKER_ISOLATED_DB=1` 运行 `pnpm worker:data-jobs:runtime:selftest`。
脚本不创建或删除数据库；会核对实际库名及完整 canonical migration 名称、完成状态和 SQL checksum。
须覆盖竞争 claim、scope/partition、持久退避/死信/重放、旧代次、暂停/取消、过期、权限撤销、事务副作用回滚、
心跳/中止、旧协议隔离、两个真实进程 kill-point、失败/控制请求竞争的返回状态、处理器伪造控制错误和长提交事务；不得把无数据库的普通 check 或 CI 当作该 runtime 的替代证据。
不执行共享/生产 migration，不生成真实归档或删除真实数据，不证明业务域处理器、浏览器或 Release/生产完成。

## 本人数据导出专项

涉及 `packages/core/src/data-export-*`、`packages/db/src/data-export-*`、`packages/storage/src/data-export-*`、
`scripts/workers/data-export-*`、数据任务 Web/API 或导出 artifact migration 时，先核对独立 DATA-EXPORT 确认，
再运行 Core/Storage/DB/Web 测试与类型检查、`pnpm worker:data-jobs:typecheck`、`pnpm worker:data-jobs:selftest`、
`pnpm db:generate`、`pnpm db:validate`、`pnpm check`、Web 共享能力相关门禁、docs/risk/governance/secrets 和 `git diff --check`。

- `pnpm worker:exports:runtime:selftest`：要求 `AREAFORGE_DATA_EXPORT_ISOLATED_DB=1`、新建 loopback `areaforge_v20_export_*` 专用合成库、`AREAFORGE_DATA_EXPORT_FIXTURE_ROOT` 私有目录；先核对完整 canonical migration ledger/SQL checksum。脚本不建库、不迁移，不读取共享 uploads。
- 覆盖 Account/Workspace、自有/历史成员上下文、所有权转移与账户暂停后恢复、学习关系/同名附件、并发请求幂等、旧协议隔离、权限版本与开关、回执上限；独立解 ZIP 并核对对象、manifest、附件和整包 SHA-256。
- 故障覆盖缺失、篡改、软链接、容量上限、暂停/取消/重试/过期、文件已就位但尚无 Package；真实子进程在 intent、首条记录、seal、Package 写入但事务未提交四处 SIGKILL，恢复后仅新代次可成功，旧 key 回收不得触及新 key 或源附件。
- 下载覆盖并发兑换、撤销/过期、session 撤销、短期 reservation 代次、打开/校验失败不消费、开始前/传输中取消与文件句柄释放；回收覆盖幂等、未登记 sentinel、失败对象轮转及关闭导出后的显式维护。
- 在同一已迁移导出合成库重跑 `worker:data-jobs:runtime:selftest` / `worker:notifications:runtime:selftest` 时，同时保留内核 guard、通知域 guard 和导出 guard；专用 export 名称只在额外导出 guard 下放行，旧共享/真实数据库不得冒充候选证据。
- `pnpm worker:exports:browser:selftest`：复用 `dev:test:latest -- --json` 返回且 source fingerprint 匹配的 EXPORT 专用槽，覆盖未登录/跨用户 API、真实 ZIP、响应丢失重试、暂停/恢复/进度、下载/撤销/过期、错误恢复、旧包拒绝及桌面/窄视口。认证材料仅存在合成进程内或 0600 临时文件，截图不得包含 token。
- 测试池隔离模式改动另跑 `dev:test:selftest` / `dev:test:typecheck` / latest / doctor / snapshot dry-run、`package-e:preflight`；marker、canonical 0700 根、0600 合成 secret、精确库名/仓库/UID 绑定、软链接、同槽所有权与只读文件挂载均需负测。

本地回归不证明生产 migration、真实用户导出、Release、DATA-DELETE、备份恢复、长期运行容量或 v2.0 综合门禁。

## 本人数据删除专项

涉及 `packages/core/src/data-delete-*`、`packages/db/src/data-delete-*`、普通 Prisma 可见性适配、`packages/storage/src/data-delete-*`、
独立删除进程、删除 API/UI 或对应 additive migration 时，先核对独立 DATA-DELETE 确认，然后运行：

- Core/DB/Storage/Web 测试与类型检查、`pnpm worker:deletions:typecheck`、`pnpm worker:deletions:isolation:selftest`、`pnpm check`。
- `pnpm worker:deletions:runtime:selftest <本批 fixture 根>`：只允许登记所有权的新建 `areaforge_v20_delete_*` 库与私有目录；核对全部 migration 名称、实际顺序、SQL checksum、完成状态及步骤数。包含五类对象、真实成员/所有权/账户权限变化、并发恢复与 claim、根对象清除、文件一致性、租约/退避/死信、五个真实强杀点、跨备份快照提交及可信账本水位重放。禁止复用 EXPORT/共享库或真实上传目录。
- `pnpm worker:deletions:browser:selftest <本批 fixture 根>`：复用 DELETE 专属测试池 latest，严格匹配产品源码指纹与 fixture；验证账户/工作区/对象确认、响应丢失幂等、普通读取隐藏、跨用户拒绝、取消/恢复/失败保留、账户退出后回执、桌面和窄视口。
- 测试池模式变化另运行 `dev:test:selftest`、`dev:test:typecheck`、latest/doctor/dry-run 及原治理门禁；不得覆盖共享槽或 EXPORT 槽。
- 新模型必须进入导出清单双向分类；内部删除意图、栅栏、文件指纹和恢复账本不得静默作为用户归档输出。
- 知识画布原生查询必须覆盖节点/边/计数/分页/focus/search 的冻结过滤与恢复；原生读适配补代次变化、旧表兼容和持续竞争负测。真实登录的 API 探针必须使用同一浏览器会话，不能因独立 HTTP 客户端漏带 Secure Cookie 而把 401 误算为越权或撤销验证。
- 最终编辑后运行 docs/readiness/links/evergreen、tasks/risk/governance/secrets 和 diff 门禁；最终 runtime 或浏览器缺失时只能报告 partial/blocked，不以中途源码证据、构建或绿色 CI 替代。

## 受控运维独立执行专项

涉及 `controlled-operation-*`、`ops/controlled-operation-agent/**` 或 OPS 专用测试池时，先核对独立 OPS 确认包，再运行：

- Core/DB/Web 规则与类型检查、`pnpm ops:controlled:typecheck`、`pnpm ops:controlled:selftest`、`pnpm check`。wire 自测必须进入原 updater 的 strict shell schema，不能只比较两个新实现。
- `pnpm ops:controlled:runtime:selftest <private-fixture-root>`：完整 canonical migration ledger/checksum、六种白名单动作、跨进程锁/子进程继承、双前态、权限变化、hold/cancel 屏障、旧代次、逐阶段真实 SIGKILL、重复回执恢复、真实数据库写回超时、journal 篡改/截断及跨请求锚。可靠零副作用拒绝不能升级为永久对账阻塞。
- `pnpm ops:controlled:browser:selftest <private-fixture-root>`：复用 OPS 专属 latest，核对 source fingerprint 与 fixtureId；覆盖真实登录/Operator/重新验证、冻结前态、丢失响应幂等、确认/审批、阶段历史、挂起/恢复/取消、未登录和非 Operator 拒绝、桌面/390px/320px、键盘及无横向溢出。
- 测试池改动补 `dev:test:selftest` / `dev:test:typecheck` / latest / doctor / snapshot dry-run；同时运行 `github-release-updater:preflight`、`shellcheck:updater`、原 OPS-005/OPS-008 selftest、governance/risk/secrets/docs、ops readiness/handoff 与 `git diff --check`。
- 只允许本批新建合成库/目录及固定测试命令，不借用 DELETE/EXPORT/共享数据。本地日志与结果必须标为 `local_fixture`，不证明生产签名/backup/apply/rollback、Release、长期运营或 residual 关闭。

## 持久排名重建专项

涉及 `ranking-rebuild-*`、排名 HTTP 重建入口、当前投影过滤或 RANKING 专用测试池时，先核对独立 RANKING 本地确认包：

- Core/DB/Web/config 测试与类型检查、`pnpm worker:data-jobs:typecheck`、`pnpm worker:data-jobs:selftest`、`pnpm worker:rankings:typecheck`、`pnpm worker:rankings:isolation:selftest`、`pnpm check`。
- `pnpm worker:rankings:runtime:selftest <private-fixture-root>`：精确 RANKING marker/UID/仓库/数据库/镜像/卷和当前 53 条 migration ledger/checksum；覆盖来源日期及 xmin、代次、身份历史、并发/锁冲突、控制、容量拒绝、空榜证据、真实权限与数据库删除联动、两个进程强杀点、事务中租约过期及标准独立 CLI。`--case=<name>` 仅用于定位，不生成完整验收记录。
- `pnpm worker:rankings:browser:selftest <private-fixture-root>`：复用 RANKING 专用 latest 并校验产品/fixture 指纹；覆盖 Owner 请求/控制、Member/Viewer/跨工作区拒绝、丢失或残缺 202 同请求重试、乱序刷新、权限/版本变化、冻结可见性及桌面/390px/320px。不得用静态合同测试替代实际页面。
- runtime 与 browser 输出绑定 `rankingRebuildSourceFingerprint`；采集期间源码变化必须失败。最终编辑后重跑受影响记录，不用相同 base commit 替代当前源码指纹。
- 测试池改动补 `dev:test:selftest`、`dev:test:typecheck`、latest/doctor/snapshot dry-run 与 package-e preflight；所有 fixture 仅挂载其私有 uploads/exports 为只读，不叠加共享上传卷。
- 同步模块/API/配置/任务/状态入口，运行 docs/links/evergreen、tasks/residual/risk/governance/secrets 和 diff 门禁。独立内核/通知旧运行结果不替代排名域；本地结果不证明 Release、共享/生产 migration、生产启用或残余风险关闭。

## 持久搜索索引专项

涉及 `workspace-search-*`、`search-index-*`、搜索 HTTP 入口、派生副本删除或 SEARCH 测试池时，先核对独立 SEARCH 确认包：

- Core/DB/Web/config 测试与类型检查、`pnpm worker:data-jobs:typecheck`、`pnpm worker:data-jobs:selftest`、`pnpm worker:search:typecheck`、`pnpm worker:search:isolation:selftest`、`pnpm check`。
- `pnpm worker:search:runtime:selftest <private-fixture-root>`：仅本批 `areaforge_v20_search_*` 库，检查完整 canonical migration ledger、SQL checksum 与重复 deploy。覆盖六类源、双用户/工作区、权限/grant/到期/源修订、旧代次、并发、控制/死信、两处真实 SIGKILL、租约过期、冻结保真、精确跨查看者删除及导出排除。
- 容量覆盖 10,000/10,001 文档、8 KiB 单标题与 16 MiB 总标题；大量 grant/fence、分区占锁与关闭索引时仍安全直查，取消已有任务不依赖索引集合未超限。直查只锁最终候选授权并在返回前重验到期。
- 提交末端复用 `written` 检查点，在有效租约内并发改源标题或等待 grant 到期；校验事务成功或回滚均无半代副作用，随后查询只返回当前授权可见源，不能交付旧索引标题、计数或时间。
- `pnpm worker:search:browser:selftest <private-fixture-root>`：复用 SEARCH 专用 latest，校验产品与本域 source fingerprint。覆盖真实登录、请求/控制、202 回执同请求重试、乱序响应、用户与工作区切换、源变化/冻结恢复和错误回退；桌面/390px/320px 必测。涉及顶部共享搜索布局时补七档宽度及真实浏览器 125% 缩放，CSS zoom 只作补充；临时浏览器 profile 不修改用户日常浏览器设置。
- `--case=<name>` 只定位单项，不保存完整验收记录；最终源码变化后重跑受影响 runtime/browser。新结构不自动升级旧域固定 53 条 migration/hash 的历史证据。
- 测试池变化运行 `dev:test:selftest`、`dev:test:typecheck`、latest/doctor/snapshot dry-run 和 package-e preflight；核对槽 1/2、旧数据库/卷未变，仅使用当前 SEARCH fixture 的只读空 uploads/exports 挂载。
- 同步模块、API、配置、体验和状态入口，执行 docs/tasks/residual/risk/governance/secrets/audit 与 diff 门禁。本地结果不证明共享/生产 migration、真实用户数据操作、Release、生产启用或 residual 关闭。

## 后台任务准入配额专项

涉及 `data-job-quota*`、`quota-*` 或三域准入接点时，先核对独立 QUOTA 确认包：

- Core/config/DB/Web 单测与类型检查、`pnpm quota:typecheck`、`pnpm quota:isolation:selftest`、`pnpm check`。配额配置错误只在新准入失败，不得使通用身份配置解析失败。
- `pnpm quota:runtime:selftest <private-fixture-root>`：仅新建 `areaforge_v20_quota_*` 合成库，54 条 canonical migration 的完整 ledger/checksum 及重复 deploy；不修改旧域固定 hash，不新增 DDL。
- 覆盖三域真实入队、本人/Workspace/ACCOUNT 分区、同键与跨 key 并发、六个独立进程、滚动窗口与时钟回拨、失败/暂停/取消的名额保留、旧快照先建立后竞争提交、非 Serializable 拒绝、事务回滚及计数后/写入后两处 SIGKILL。仅抢锁失败不能替代旧快照序列化冲突证据。
- `pnpm quota:browser:selftest <private-fixture-root>`：复用专属测试池 latest 并核对产品与本域源码指纹；实际登录/重新验证、三入口 429/中文恢复反馈、额度满时学习写入与安全直查、越权/未知字段拒绝、取消后恢复、导出不退款及回执丢失同键重试。至少桌面/390px/320px、焦点、状态播报与横向溢出检查。
- 本批只用合成状态和队列控制模拟结算，不运行 EXPORT/SEARCH/RANKING 业务消费者、ZIP/下载/回收、删除或运维执行器。uploads/exports 为空且 Web 只读挂载；断言无导出包/文件、搜索文档或排名发布副作用。
- 测试池变更运行 `dev:test:selftest`、`dev:test:typecheck`、latest/doctor/snapshot dry-run 与 package-e preflight；同步 docs/tasks/risk/governance/secrets/audit。范围内最高 R1，不证明成员/存储或全站配额、完整跨域门禁、共享/生产、Release 或 residual 关闭。

## 成员席位与活跃任务总量专项

涉及 `capacity-quotas`、`workspace-member-quota`、`data-job-total-quota`、邀请接受或 CAPACITY 隔离适配时，先核对独立 QUOTA-CAPACITY 确认：

- Core/config/DB/Web 单测和类型检查、`pnpm capacity:typecheck`、`pnpm capacity:isolation:selftest`、`pnpm capacity:fixture:selftest`、`pnpm check`；新开关或坏限额不能使通用身份/个人学习配置失效。 fixture 自测须覆盖失败请求排空、屏障提前结束/超时，以及固定迁移内容与额外文件/软链接拒绝。
- `pnpm capacity:runtime:selftest <private-fixture-root>` 仅使用新建的专属 CAPACITY 合成库；先核对 54 条 canonical migration 名称、ledger/checksum 与重复 deploy，部署前和运行态均绑定批准的 55 文件内容摘要，不只比较数量或当前工作树 checksum；无新增 DDL。覆盖 Owner 预留、停用/冻结/归档不释放、退出/移除与重新加入、所有权转移、邀请重放及失败完整回滚。
- 三维任务总量覆盖本人跨 Workspace/ACCOUNT、工作区跨请求者、实例跨域；含新旧开关四组合、同键、全部可恢复状态、到期、并发、旧快照先建立后提交、多进程及计数后/写入后强杀。真实 adapter 的 40001/55P03/57014 不得误报为成功或暴露原始异常。
- `pnpm capacity:browser:selftest <private-fixture-root>` 使用槽 3 的匹配 fixture/source identity，验证真实邀请接受/429/重试、无半账户、失败输入保留与焦点、预览恢复、三个任务入口超限/取消恢复、学习不受限、权限负向以及桌面/390px/320px。
- 测试池运行原 selftest/typecheck/latest/doctor/dry-run，并验证 CAPACITY 仅槽 3、七种模式互斥、旧 QUOTA 不接受 CAPACITY 库、只读空 uploads/exports。文件/数据库只保留本批合成写入，不清理历史资源，不运行业务消费者、物理删除或备份恢复。
- 最终同步 docs/tasks/config/security 并运行风险、治理、密钥、依赖审计和 diff 门禁；记录本域运行态/浏览器源码指纹与当前产品指纹，后续编辑导致漂移时重采。通过只证明本地包，不证明完整 v2.0、其他配额、Release、生产或 residual 关闭。

## 当前已知验证阻塞

DATA-DELETE 最终源码的本地 runtime/浏览器验证环境状态以 `tasks/backlog/0041-data-lifecycle.md` 为准；Docker 不可用时不得改用共享库、另起非测试池 Web runtime 或省略验收。

仓库使用 pnpm 11.7.0，并通过 `pnpm-workspace.yaml` 的 `onlyBuiltDependencies` 与 `allowBuilds` 允许 Prisma、Sharp 和相关解析依赖执行必要 build script。若当前机器仍提示 ignored builds，按 `docs/development/setup.md` 执行 `pnpm approve-builds --all` 后再跑 `pnpm check`。
