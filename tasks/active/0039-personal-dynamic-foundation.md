# 0039 v1.3 个人版完全动态化

```yaml
status: in-progress
phase: implementation
blockers:
  - full v1.3 acceptance edge-case coverage remains separate from targeted fixes
  - signed Release and production apply remain separate stages
risk: medium
ownerSkill: areaforge-product-experience
validation:
  - pnpm --filter @areaforge/core test
  - pnpm --filter @areaforge/web test
  - pnpm --filter @areaforge/web typecheck
  - pnpm ops:v13:subject-merge:typecheck
  - AREAFORGE_V13_SUBJECT_MERGE_ISOLATED_DB=1 pnpm ops:v13:subject-merge:runtime:selftest
  - pnpm check
  - pnpm dev:test:latest -- --json
residualRiskIds: []
releaseRequired: true
```

## 目标

完成多科目/分组首次设置、通用模板目录、408 去特殊化、重复科目处理和科目工作台，使个人版不依赖运行时写死业务数据。

## 范围与验收

- 范围和批次以 `workflow/versions/v1.3-v2.0-platform-evolution.md` 的 v1.3 为准。
- 空库、模板、自定义、多科目、归档恢复、重复处理和桌面/移动路径均需真实验证。
- 科目合并先做预览和安全转换，不在本任务物理删除历史对象。

## 当前进度

- 已实现多自定义科目/分组首次设置、版本化通用模板、408 去特殊化、科目/分组 CRUD、排序、归档和恢复。
- 已增加六个版本化阶段模板；选择只填充可编辑表单字段，提交前不写库。任务类型与八类资料分类已收敛到 Core 共享目录，API、服务和多处 UI 不再各自复制。
- 已实现重复科目规则、业务引用统计、活动 session 阻断提示、考纲/模拟/模拟补救冲突预览、知识点确定性去重、主知识点重分配统计和推荐保留科目。
- 已实现严格 preview/confirm/undo API、执行前 snapshot/revision/幂等校验、单事务全引用迁移、范围 hash/精确 preimage、来源科目软归档和 24 小时撤销；撤销遇到后续引用漂移、过期或唯一冲突时 fail closed。
- 2026-09-05 使用全新临时 PostgreSQL 17 应用当前 36 个 migration 后，v1.3 runtime selftest 的 10 组检查通过，覆盖完整引用、跨 Workspace、活动 session、四类预览冲突、故障注入 rollback、幂等重放、模拟来源漂移、撤销过期和唯一冲突 rollback；最终新建隔离库 `areaforge_v13subjectmerge_final_20260905_01` 重跑仍为 PASS。Core 109/109、Web 914/914、Core/Web/专项 typecheck 通过，Web lint 为 0 error / 200 个既有 warning。
- 2026-09-05 共享测试池已由本任务刷新到 slot 1 / `http://127.0.0.1:43171`，最终 source fingerprint `sha256:32da0af477aa89a57255d8129836bb260fabf37530afc0460b6e8a687e0565c3`；阶段模板、任务类型、资料分类、科目管理以及重复 preview/confirm/undo 已真实浏览器验收，任务详情阶段名称修复后已重建并复核。
- 2026-09-05 在隔离空库且未选择考试模板的条件下，完成自定义工作区、分组、唯一科目、阶段模板编辑/创建、关联任务、专注收口、知识卡片、每日复盘与今日闭环。模板提交前 `StagePlan=0`；今日页最终显示“1 段有效学习 / 1 条证据 / 今日已闭环”。目标考试日编辑保存后按上海日期 `2027-12-20` 读回。
- 空库旅程发现任务编辑能读回阶段关联、任务详情却显示“未关联”；已让详情查询加载阶段名称，重建后浏览器确认显示“系统强化期（空库验收）”，并补充回归契约测试。
- 390×844 移动端与 1440×900 桌面端的今日/考试科目页面均完成截图检查，`documentElement.scrollWidth === innerWidth`，未发现页面级横向溢出。
- `pnpm check` 已通过架构/Web 治理、全包 typecheck/test、Prisma validate 和 production build；docs/readiness/completion、risk、governance、tasks、residual 与 `git diff --check` 收口门禁均通过。
- PR #56 的 push 与 pull_request 两个 `ci/verify` 均通过，并于 2026-09-05 squash 合并到 `main` commit `40f1b36780418bbd544aaaadcd29c385aa2154e8`；随后 main push CI run `33906942919` 也成功。
- M0 已完成并合并到 `main`。本任务本地总门禁与受保护 PR/CI 已完成，仍缺 v1.3 独立签名 Release 和 production apply；本地/CI 验证不替代后续层级。

## 2026-10-05 验收修复

- 后续真实验收发现并发新任务可能留在已归档来源科目、50 条历史遮挡当前草稿、冲突刷新期间旧预览可重复提交，以及活动计时阻断错误未中文化；历史本地/CI通过不覆盖这些失败。
- 本轮已接入共同 Workspace 行写屏障，保留 Serializable 与精确撤销；阶段查询分开读取当前项和最多 50 条历史；冲突回执立即失效预览，并补充活动计时恢复说明及入口。
- 已补个人/成员双顺序、计时与合并/撤销、双合并和阶段历史的 PostgreSQL 回归脚本；真实执行与浏览器复验仍待本轮专用合成库批准及最终验证。当前为 partial，不代表新 Release、生产或 v1.3 整体通过。
- 代码门禁已通过：`pnpm check`（Web 1070/Core 190 测试，类型、lint、schema 与构建；lint 0 error/197 个既有 warning）、合并专项 typecheck、16 个定向测试、docs:readiness/links/evergreen、tasks:doctor、risk/governance 预检和差异检查。独立只读复核指出的工作区锁绑定与旧预览身份问题已修正；数据库运行态与真实 RSC/浏览器刷新仍未验证。
- 测试池未刷新，槽 1 / `http://127.0.0.1:43171` 仍为旧指纹 `sha256:7e39dd285828b187fcc0278bfb0998c11c805b21e29b17d6ad0cb41218533643`，不能作为本轮修复后的体验证据。旧合成库、失败记录和卷保留；本轮未执行 migration、真实数据库写入、提交推送或发布。

## 2026-10-05 后续七项验收修复

- 对本次真实验收确认的七组问题完成修补：证据阶段刷新/重入恢复、损坏撤销映射的范围 hash 重验、任务/资料创建意图同步、上海日期展示、今日/复盘有效回执统一、首次设置长度反馈、分组编辑版本核对。原验收报告与失败记录保留在 `output/playwright/v13-local-acceptance-20261005/`，没有将历史失败改写成通过。
- 恢复路径复用当前用户和工作区的既有查询；本机快照只定位 ID。离线提交的待证据意图先随 local→server 身份转移，收到真实完成回执后才开放。明确完成后不重开，历史产出标记不被当前计数改写。
- 17 组定向检查、22 组专用 PostgreSQL 运行态已通过。真实浏览器已验证卡片/错题标签与草稿刷新、离开重入、回执重读、明确完成、其他账户拒绝、完整离线收口后联网恢复；两处新建及重开、提交中关闭保护、保留详情上下文、日期/计数、首次设置越界和分组冲突也有对应证据。
- 本轮最终检查与源码绑定保存在 `output/playwright/v13-local-fixes-20261005/`。仅复用已批准的本地合成库和槽 1，不增加 migration、权限或外呼；完整版本边界、签名 Release 和生产 apply 未由本次定向修复关闭。

## 2026-10-05 关联一致性与统计修复

- 本轮按用户“修复，然后验证”的指令，在此前展示的两个独立合成库中应用当前 55 条迁移，修复设置总览上海日期、撤销后的强关联完整性、归档科目的历史统计、证据身份去重和 `focus` 历史类型边界；未新增 migration SQL，也未修改生产。
- 撤销按原来源逐对象投影，新增关联或跨来源改连会造成不一致时整体拒绝；可恢复的归档证据同样受保护。无关字段、无科目里程碑及合法跨科目弱关联保留。专项 reset 要求精确 loopback 库名、仓库归属 marker，每次清空前重验，报告如实列出 fixture 清空和去重关联删除。
- 51 项独立 PostgreSQL 合并/关系/并发检查、7 项统计/类型/证据回归、2 项真实 marker 负向检查及 `pnpm check`、合并专项 typecheck 已通过。归档证据漏检经独立只读复核发现后已补测；大型数据执行计划尚未测量。
- 真实页面完成无模板两组/三科、阶段任务、38 分钟有效学习、两张卡片、每日复盘与今日闭环；设置和复盘的丢失回执重试、科目归档/恢复后的历史统计、五类任务、八类链接资料、历史 focus/未知分类恢复均有本轮证据。合并/撤销/幂等回放以及新增关联后禁用撤销也已实际执行；直接准备的合成引用图不冒充页面创建成功。
- 证据归口 `output/playwright/v13-consistency-fixes-20261005/`。槽 1 已刷新到 `sha256:a2035531bc7fcc2d89cd233836dfc25a7b9d36ea1803ba561f4f95b690c1b2a2`，旧库与槽 2/3 保留。此次定向修复验证不替代完整 v1.3 极端/乱序/规模矩阵、混合复习/模拟统计口径、Release 或生产交付。

## 2026-10-06 混合活动统计专项

- 针对上一轮留下的混合活动口径问题，今日无快照派生、七日科目投入、时段图、每日复盘事实及三个保存入口统一到现有学习分类；已确认复习与证据仍单独保留，不改变最低行动规则或批量重写历史复盘。
- 同一统计路径补正相邻学习日快照误用与宿主机时区影响。验证覆盖混合、仅复习、仅模拟、仅学习、空日及上海日界，有/无快照、归档历史、其他用户/工作区排除和保存幂等；具体运行与页面证据归口 `output/playwright/v13-mixed-activity-20261006/`。
- 独立复核发现的共享状态栏、旧 Dashboard API 和 Analytics 历史派生遗漏已一并补齐；其独立复习/检验活动分布保留。七组主场景及七组扩展数据库检查通过，包含相邻日状态栏、历史冻结读取/回放与显式重算，以及非学习活动证据保留。
- 本专项学习指标分账已通过数据库和桌面/390px页面核验：样本学习总量29分钟、有效24分钟/2段，复习300秒/1次独立保留，页面更新复盘200并刷新持久化。`pnpm check`通过（Core190、Web1080，lint 0 error/197个既有warning）；旧API最低行动解释也与复习贡献对齐。该混合活动统计缺口已闭环，其余完整版本验收仍按原范围保留。
- 本地复用此前批准的合成库与槽1，无新migration/清库；原失败夹具、旧库与槽2/3保留。该专项不代替v1.3其余页面乱序、分组全矩阵、规模验证或Release/生产门禁。

## 2026-10-06 三项功能验收问题修复

- 今日占比的调用方对齐共享组件的 `title` / `colorClass`，真实科目名称、悬浮提示和可见色条已在桌面/390px验证；分钟计算不变，原失败组合回归保留并纳入组件测试。
- 旧科目接管维持既有兼容写入，在确认页明确列出额外创建的分组或本次已配置的组名。两种路径均从本次专用合成库的空工作区账户经真实页面确认，预览前无工作区、确认后归属一致。
- 资料详情与创建共用分类选择器，未知值明确显示重选提示并保留其他输入；重选后真实编辑/创建通过。独立只读复核发现的未完成上传入口遗漏也已补齐：继续处理先回到分类重选，上传与决策提交均有前置保护，错误在重复处理列表可见。此恢复路径用真实浏览器及模拟接口响应验证，没有写入文件本体。
- 定向规则/组件测试21项通过；浏览器、数据库回读、最终总检查及源码绑定归口 `output/playwright/v13-repair-20261006/`。原验收失败记录保留在 `output/playwright/v13-acceptance-20261006/`，不改写为历史通过。
- 本轮只复用已批准的本地合成库与槽1，没有新migration、权限边界、文件删除或外呼变化；不代表完整版本扩展矩阵、Release或production apply完成。

## 高风险边界

- 若新增 Prisma migration，先提交精确 migration 确认包。
- 不触碰生产、不删除历史数据、不扩大 AI 或运维能力。
