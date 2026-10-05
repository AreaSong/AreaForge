# 坑点库（Gotchas）

泛化、可复用的高价值坑点：记录「什么场景会踩、为什么、怎么避开」，供后续任务开工前扫读，让坑点在任务路径上被激活。

## 与相邻文档的分工

- `residual-risk-ledger.md`：管风险条目的生命周期（owner、关闭条件、schema V2 校验）。本文只记坑的机理，用 residual ID 回链，不复制状态。
- `docs/guide/faq.md`：面向使用者/操作者的「症状 → 操作」问答。本文面向开发者的「触发 → 根因 → 规避」，重叠主题交叉链接，不重复答案。
- `error-recovery-matrix.md`：失败路径的恢复动作登记（带 validator）。本文只记「为什么会走到这条失败路径」，不登记恢复步骤。
- `ops-006/007/008` 设计文档与 `high-risk-confirmation-packets.md`：确认包上下文的源事实。本文摘录机理并指向原文，不抽离执行边界。

## 录入门槛

满足以下三项中至少两项才录入：可复现、代价高、代码里看不出来。一次性变通、看代码就懂、纯风格偏好、官方文档已覆盖的不录入。设计期识别但尚未实际触发的条目，标注「设计期识别」。

## 条目格式

```markdown
### <一句话坑点>
- 触发：什么场景会踩到
- 根因：为什么
- 规避：怎么做
- 关联：相关路径 / residual ID / 记录
```

## 并发与事务

### Serializable 在等待 advisory 锁之前可能已经取得旧快照

- 触发：合并引用使用 Serializable，普通引用创建使用 ReadCommitted；两者即使按同一 actor advisory 锁排队，合并仍可能漏读先提交的新引用。
- 根因：事务锁只控制执行顺序，不刷新已建立的 MVCC 快照；不同成员的 actor 锁还不能互相排斥。
- 规避：共同 Workspace 行写屏障以同值 UPDATE 产生行版本，让旧 Serializable 快照整体冲突。屏障后重读状态，工作区身份变化则拒绝；用真实锁等待固定两个执行顺序，核对完整迁移映射和精确撤销。
- 关联：`apps/web/lib/study/workspace-reference-lock.ts`、`scripts/quality/v13-subject-merge-concurrency.ts`、`tasks/active/0039-personal-dynamic-foundation.md`。修复后的数据库运行证据以任务记录为准。

### 对象递归排序序列化会悄悄丢失 Date，恢复原值还可能绕过内容指纹

- 触发：把数据库 session 的 Date 直接交给 `stableStringify` 构造来源指纹；或修改学习时长后又恢复原值。
- 根因：递归按对象键序列化的实现不调用 `Date.toJSON`，无可枚举键的日期变成空对象；仅比较最终内容也识别不了“改过再改回”的 ABA 历史。
- 规避：日期先显式转换 ISO 字符串，来源快照同时绑定可信行修订；排名使用 session `xmin`，并在准备和提交时重读比较。保持摘要内部可见，不把修订当作学习指标或 DTO 字段。
- 关联：`packages/db/src/ranking-rebuild-snapshot.ts`、`scripts/quality/ranking-rebuild-runtime.selftest.ts`、`docs/modules/ranking-rebuild.md`。

### 删除事务的记录时间不能当作备份快照水位

- 触发：删除已写入 `completedAt` 但事务未提交时启动数据库备份；按备份时间筛选恢复账本。
- 根因：备份仍能看到旧记录，而账本中的时间早于备份开始；时间过滤会跳过这次后来提交的删除。
- 规避：从恢复库取得账本序号/head 快照，绑定 dump hash 并核对外部可信源链，重放缺失后缀；保持恢复目标未发布。用提交前屏障与真实 dump/restore 验证该竞争窗口。
- 关联：`packages/core/src/data-delete-ledger.ts`、`scripts/quality/data-delete-restore-runtime.ts`、`docs/modules/data-deletion.md`。

### ORM 的回收站过滤不会自动覆盖原生 SQL 聚合

- 触发：普通详情已隐藏回收站对象，知识画布搜索仍返回其标题或图关系。
- 根因：Prisma `$allModels` 扩展不处理 `$queryRaw`；聚合、计数和分页已在数据库中执行，事后删 DTO 不够。
- 规避：原生读显式在节点/边/计数/分页之前接入冻结谓词，并在查询后重验可见性代次；补 focus/search 的真实 API 验收。
- 关联：`packages/db/src/data-delete-visibility.ts`、`apps/web/lib/study/knowledge-canvas-query.ts`。

### 把失效收件人的通知失败传播回源事务，会让挑战无法结束或清退参与者

- 触发：参与者离开或被移除工作区、账户被暂停后，Owner 结束/解散挑战、移除参与者或处理申诉返回通知授权冲突。
- 根因：Membership 生命周期与挑战参与记录独立，通知仍遍历既有参与者；收件人校验抛错会回滚整个业务事务。
- 规避：生产阶段先锁定并验证请求者、工作区和事件来源，仅跳过已失效收件人；已排队事件在消费阶段仍严格拒绝。不能吞掉请求者失效、跨工作区 source 或锁冲突；所有权转移目标的有效性必须在源事务独立检查，不能依赖通知开关。
- 关联：`packages/db/src/ranking-notification-authorization.ts`、`scripts/quality/ranking-notification-source-runtime.ts`、`docs/modules/background-jobs.md`。

### Prisma pg adapter 在同一 transaction client 上并发发查询会触发 deprecation 并有排队风险

- 触发：事务回调里用 `Promise.all` 或未 await 的查询共享同一个 transaction client；本地 UX smoke 曾真实复现 `pg` 的 query queue deprecation 告警。
- 根因：`pg` 的同一连接不支持并发查询，Prisma adapter 把并发请求排队，行为依赖 `pg` 版本的容忍度。
- 规避：`packages/db` 已对 transaction 内查询串行化；升级 `pg` / `@prisma/adapter-pg` 前先运行 `pnpm pg:trace-deprecation` 复核。
- 关联：`packages/db`、residual `AF-RISK-SC-003`（closed-evidence）。

### 原生 SQL 的序列化冲突不一定直接返回 P2034

- 触发：并发/旧快照测试只判断 Prisma 顶层错误码，把正常中止误判为未知失败。
- 根因：pg adapter 可用 `P2010` 包装原生 SQL 错误，真实 SQLSTATE 位于 metadata 或 driver cause；ORM 冲突与 raw query 的外层代码不同。
- 规避：只识别受控的 `40001`、`40P01`、`55P03` 和相应 ORM 冲突；重试必须开启新事务并保留原幂等键，不能把所有 `P2010` 当成可重试错误，也不打印原始驱动消息。
- 关联：`packages/db/src/data-job-derived-guard.ts`、`scripts/quality/quota-runtime-support.ts`、`quota-concurrency-runtime.ts` 的旧快照专项。

### Prisma schema 无法表达「仅活跃行唯一」，伪造 `@@unique([status])` 会约束全部历史状态

- 触发：想约束「每用户最多一条 RUNNING/PAUSED session」时直接在 schema 加唯一索引。
- 根因：Prisma 不支持 partial unique index；`@@unique` 会把 ENDED 等历史状态也纳入唯一性，历史数据立即违约。
- 规避：用 raw SQL migration 建 partial unique index（`WHERE status IN (...)`），schema 里不声明；设计见 `ops-006-business-state-concurrency-design.md`。
- 关联：`docs/development/ops-006-business-state-concurrency-design.md`、residual `AF-RISK-OPS-006`。

### check-then-act 写路径在并发下双开活跃计时、复活已结束 session、重复累加结束副作用

- 触发：事务外检查「无活跃 session」再在事务内创建；读到 `PAUSED` 后按 id 无条件 update；结束计时接口被重复请求。
- 根因：检查与写入之间存在竞态窗口；无条件 update 不校验当前状态；结束副作用未绑定单次赢家。
- 规避：写路径统一带状态条件的 CAS（compare-and-swap）更新，结束副作用只在 CAS 赢家分支执行一次，配合 partial unique index 与 CheckIn 锁串行化。设计期识别，已完成隔离 PostgreSQL 本地验证。
- 关联：`docs/development/ops-006-business-state-concurrency-design.md`、`apps/web/lib/study/concurrency.ts`、residual `AF-RISK-OPS-006`。

## 安全与 HTTP 边界

### 浏览器真实登录成功，独立 HTTP 测试客户端仍可能漏带 loopback Secure Cookie

- 触发：production-build 测试池使用 HTTP `127.0.0.1`，浏览器操作成功而 Playwright `context.request` 返回 401。
- 根因：浏览器允许可信 loopback 上的 Secure Cookie；独立 HTTP 客户端的本地域名例外不一定覆盖 IP。直接把 401 计为撤销成功会形成假阳性。
- 规避：鉴权探针复用已登录页面的同源请求，并先断言正常会话成功，再测试撤销；不要关闭产品 Secure Cookie 或注入非 Secure 替代凭据。
- 关联：`scripts/quality/data-delete-browser.selftest.ts`、`apps/web/lib/auth/cookies.ts`。

### 下载流尚未首次读取就取消，生成器 finally 不会关闭外部已打开的句柄

- 触发：先打开并校验文件，再用异步生成器包装为 Web 响应；客户端在首次 pull 前取消。
- 根因：未启动的生成器不执行函数体或 finally，外部文件句柄可能泄漏；换成文件流后若沿用按 chunk 计数的 Web highWaterMark，还可能预取整包。
- 规避：让 FileHandle 的原生流管理关闭与 abort，并显式按字节设置 Web 背压；同时测试首次读取前取消、中途取消、abort 和无消费者的预取上限，不能只测完整下载。
- 关联：`packages/storage/src/data-export-files.ts`、`packages/storage/src/data-export.test.ts`、`docs/modules/data-export.md`。

### 直接取 X-Forwarded-For 第一跳做限速键，登录限速可被伪造头绕过

- 触发：`getClientIp` 信任请求自带的 XFF 头。
- 根因：XFF 前面的跳数由客户端任意填写，只有反代覆写的头可信。
- 规避：只信任 Nginx 覆写的 `X-Real-IP`，XFF 只取最后一跳；新增依赖客户端 IP 的逻辑时先确认取值链路。
- 关联：优化轮修复记录 `workflow/versions/optimization-20260720-long-term-operations.md`。

### 上传接口在业务校验前就把整个请求体读进内存，Content-Length 也不能替代实际字节数

- 触发：`request.formData()` / `file.arrayBuffer()` 在 size 校验之前调用；或用 Content-Length 判断大小后不再数实际字节。
- 根因：formData 解析即全量缓冲；Content-Length 可以谎报。
- 规避：先做 Content-Length 预检拒绝明显超限请求，落盘时按实际字节计数硬限制；崩溃窗口边界见 `ops-007-attachment-crash-window-design.md`。
- 关联：`docs/development/ops-007-attachment-crash-window-design.md`、residual `AF-RISK-OPS-007`。

### 未鉴权端点暴露的运行时身份字段可能已被内部链路消费，最小化不是删字段那么简单

- 触发：`/api/health` 返回 `gitCommit`/`sourceHash`，想直接删掉。
- 根因：该字段被 `experience:runtime:probe` 与 update-center 健康链路消费；单方面删除会破坏体验证据绑定和更新中心。
- 规避：收紧公开面前先盘点消费方，连动观测契约一起改；此项登记不修复，留待独立提案。
- 关联：`apps/web/lib/system/runtime-identity.ts`、优化轮「登记不修复」清单。

## 性能与数据层

### 同一请求内多个区块各自调用同一聚合查询，SSR 一次渲染产生重复查询编排

- 触发：首页多个 Server Component 区块独立调用 `getTodayDashboard` 等聚合服务。
- 根因：服务端组件树里每次调用都独立执行，Prisma 不会自动去重。
- 规避：聚合服务用 React `cache()` 包一层请求级共享副本；注意共享副本内部不要既取当前时间又允许外部传时间点（表面积不一致会导致同请求两份结果）。
- 关联：`apps/web/lib/study/dashboard-query-service.ts`、优化轮修复记录。

### 选择器场景复用全量证据树查询，页面数据获取过度

- 触发：考纲节点选择器直接复用作战地图的全证据树查询。
- 根因：选择器只需要 id/标题/层级，全树查询带出掌握证据、复测记录等重负载关联。
- 规避：为选择器建轻量查询（`listSyllabusOptions`）；报表类查询按消费字段 `select`，计数场景用 `count` 不取行。
- 关联：`apps/web/lib/study/syllabus-service.ts`。

### 每个请求都写会话 lastSeenAt，产生无价值高频写

- 触发：会话校验中间层每次请求都 update 会话表。
- 根因：lastSeenAt 精度需求远低于请求频率。
- 规避：节流写（当前 5 分钟一次）；新增「顺手更新」类写路径时先问精度需求。
- 关联：`apps/web/lib/auth/session.ts`。

## 单一事实源

### 规则、文案映射、常量的双副本必然漂移

- 触发：反假学习规则曾在 core 与 web 各一份；版本中心 UI 文案两处副本导致弹窗缺失 `AUTO_APPLY_POLICY_UNSUPPORTED` 映射；固定考试日期曾散落多处并覆盖用户工作区配置。
- 根因：双副本没有强制同步机制，改一处忘另一处。
- 规避：规则进 `packages/core` 单实现（`evaluateAntiFakeStudy`）；序列化与状态映射提取共享模块（`task-serializer.ts`）；UI 文案工具单文件（`update-center-ui.ts`）；考试日读取 `ExamWorkspace.targetExamDate`，模拟窗口读取当前工作区真实 `SimulationExam.examDate`，缺失时保持未知。新增跨层规则时先找归属层，不复制。
- 关联：`packages/core/src/anti-fake-study.ts`、优化轮修复记录。

## 发布与 CI

### 发布链路的脚本引用、资产生成、签名一致性问题只在真实 Release 时暴露

- 触发：CI 里 pnpm 未初始化就执行依赖它的步骤；私有仓库 Release 资产下载未带鉴权；checksum 签名脚本生成的 `SHA256SUMS.sig` 与实际资产不一致。
- 根因：发布 workflow 的执行环境与本地差异大，且只有打真 tag 才完整跑通。
- 规避：改发布 workflow 后运行 `pnpm release:workflow:policy` 与 `pnpm github-release-updater:preflight`；资产/签名变更对照 `release-supply-chain-record-template.md` 的校验清单。教训细节以对应版本 release record 为准。
- 关联：`CHANGELOG.md` 的 Fixed 系列、`docs/development/release-v0.1.7-record.md`。

### Gitleaks 误报只能按单条 fingerprint 放行

- 触发：扫描误报后想按文件或规则整体忽略。
- 根因：按文件/目录/规则放行会把未来真实泄漏一并放过。
- 规避：`.gitleaksignore` 只加已人工核验的单条 fingerprint；策略见 `dependency-policy.md`。
- 关联：`docs/development/dependency-policy.md`、`pnpm secrets:scan`。

## 环境与工具链

### pnpm 提示 ignored builds 时 Prisma/Sharp 未执行构建脚本，后续命令连锁失败

- 触发：新机器或 pnpm 升级后 `pnpm check` 报错。
- 根因：pnpm 默认拦截依赖 build script，白名单机制随版本变化。
- 规避：按 `setup.md` 执行 `pnpm approve-builds --all` 后重跑；FAQ 侧排障见 `docs/guide/faq.md`。
- 关联：`docs/development/setup.md`、`docs/development/validation-matrix.md` 已知验证阻塞节。

### 临时烟测库默认连接池会被并发页面渲染打满（P2037）

- 触发：本地临时 PostgreSQL 上跑全量 UX smoke，重页面并发渲染时报 `P2037` too many connections；已发生两次。
- 根因：临时库默认 max_connections 低，SSR 并发查询叠加连接池不复用。
- 规避：烟测时控制并发或调高临时库连接数；对失败页面重试一次再判定；不要把 P2037 误判为业务回归。
- 关联：`docs/development/docs-100-completion-record.md`。

### 生产主机没有 node/pnpm/corepack，证据导出脚本不能假设主机有仓库工具链

- 触发：SSH 到生产机想直接跑仓库里的 evidence export 脚本。
- 根因：生产主机是最小化环境，只有 Docker 与 systemd。
- 规避：生产侧证据采集只依赖 shell/系统命令或容器内执行；脚本设计时显式声明宿主依赖。
- 关联：`docs/development/ops-001-production-readonly-attempt-20260711.md`、residual `AF-RISK-OPS-001`。

## 流程与证据方法论

### current-bound 证据采集期间并行会话推进 HEAD，两轮证据作废

- 触发：Playwright/UX 证据采集时另一会话 commit 推进了 HEAD，或工作区出现指纹范围内的中间态文件。
- 根因：`ux-source-v2` 指纹绑定源提交与工作区内容，任何漂移都使记录 stale。
- 规避：采集 current-bound 证据前冻结工作区（不并行推进 HEAD），证据绑定收口前的最终源提交；采集完立刻 validate。
- 关联：`workflow/versions/optimization-20260720-long-term-operations.md` 过程噪音节、`pnpm experience:review:validate`。

### 复审发现必须先对照基线行为再定性，否则把等价改写误判为回归

- 触发：Bugbot 复审判「欠账重排合并查询截断到 12 条」为回归。
- 根因：基线 `978af8e` 的原查询本就 `take: 12`，合并后行为完全等价；复审只看了改动后的代码。
- 规避：对「行为变化」类发现，先取基线提交核对原行为再定性；误报案例留档避免重复争论。
- 关联：优化轮 Bugbot 复审记录。

### doctor 的 warn/partial 语义被误读为失败

- 触发：数据完整性 doctor 缺附件 reconciliation summary 时输出 warn/partial，被当成 OPS-006 检查失败。
- 根因：warn 表示证据缺口，不是断言失败；语义区分只写在文档里。
- 规避：消费 doctor 输出时按 `data-integrity-doctor.md` 的状态语义解释；缺证据走补采，不走回归处理。
- 关联：`docs/development/data-integrity-doctor.md`。

## 业务口径

### 任务计划日期变化必须同时刷新新旧两个学习日的快照

- 触发：`updateStudyTask` 修改 `plannedDate` 时只刷新新日期的 CheckIn 快照。
- 根因：旧学习日的任务口径也变了，只刷新单侧会留下矛盾快照；反过来仅改标题等字段时不应触碰任何日期快照。
- 规避：日期变更双侧刷新，非日期字段变更零刷新；设计期识别。
- 关联：`tasks/backlog/0015-structured-state-migration.md`。

### 连续打卡的天数口径存在两套实现，接入前必须先统一

- 触发：想接入 core 的 `summarizeCheckInHistory` 展示连续天数。
- 根因：它与 `getEffectiveStudyStreak` 的连续性口径分叉，同时启用会出现两个不同的「连续天数」。
- 规避：接入或删除前先做产品口径决策；此分叉已登记在优化轮「登记不修复」清单。
- 关联：`packages/core`、优化轮记录。

### 表单控件内容会污染嵌套 label 的精确名称

- 触发：受控运维选择器能看到但精确 `getByLabel` 不匹配；文本框第一次可填写，填入内容后不能再次按同一名称定位。
- 根因：嵌套 option/textarea 的文本进入 label 文本，名称随选项或已填写正文变化。
- 规避：保留可见 label，并为关键控件设置稳定、同义的 `aria-label` 或独立 `htmlFor/id`；浏览器验收必须包含填入后的再次编辑。
- 关联：`apps/web/components/controlled-operations-client.tsx`、`scripts/quality/controlled-operation-browser.selftest.ts`。

### 静态命令禁区不能用任意 exec 子串判定

- 触发：只读 `executionStatus` / `readOperationExecutionContext` 被判为 Web 执行命令。
- 根因：正则没有调用/标识符边界，把元数据名当成 process capability。
- 规避：检查具体调用与能力 import，保留 `exec/execFile/spawn/child_process` 等危险反例；不能通过删掉整个 guard 解决误报。
- 关联：`apps/web/lib/system/operator-route-contract.test.ts`。

### Linux Node 子进程的标准输入不能一律作为路径重开

- 触发：macOS 通过的协议自测在 Linux CI 中读取 `/dev/stdin` 退出 2，错误被库内重定向隐藏。
- 根因：Node 子进程的管道可由 Unix socket 实现，Linux 对 `/dev/stdin` 再次 open 会返回 `ENXIO`；直接读 fd 0 正常。
- 规避：命令支持标准输入时使用 `-` 或直接读取 fd 0，不重开 `/dev/stdin`；用无网络 Linux Node 进程补跨平台负向复现。
- 关联：`scripts/quality/controlled-operation-wire.selftest.ts`。

## 维护

1. 新任务开工前扫读本文相关分组。
2. 收尾时自问：本次是否踩到新坑、是否有缺规则或过时规则？命中录入门槛（2/3）就追加一条。
3. 条目机理过时（根因已被架构消除）时删除条目，不保留僵尸经验。
