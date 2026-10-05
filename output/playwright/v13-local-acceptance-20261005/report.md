# v1.3 本地功能验收检查点（待合成资源批准）

当前结论：**不能通过 v1.3 完整本地功能验收。** 本次已执行范围内存在首次设置输入边界的自动化失败；当前源码的数据库运行态、真实产品浏览器提交、空白学习旅程与合并/撤销仍未验证。本文件是 partial 检查点，不是完整验收报告。

## 源码、环境与授权

- 日期：2026-10-05，用户时区 Asia/Shanghai。
- 分支：`codex/v13-learning-loop-hardening`；HEAD：`9302ed86858dcac07d2ec6b9eeca314cfeebdf0d`。
- 当前产品源码指纹：`sha256:3338fbdd3b6b3dc7cb74370c821d178428dabe10c125ffd35a3445f921eb48d8`。
- 已有 24 个 tracked 修改及多个 untracked 代码/旧证据文件，完整状态与逐文件哈希保存在 `baseline.json`。未提交差异是本次待验收源码的一部分，不恢复到 HEAD，也不采用旧证据证明它通过。
- Node v25.1.0、pnpm 11.7.0、Docker Server 29.4.0 可用。Playwright CLI 独立会话已打开 `about:blank`；只证明浏览器工具启动，未操作产品页面。
- 当前源码 migration 实际为 55 条，来自 `prisma/migrations/*/migration.sql`，未依赖历史文档计数。
- 现有 latest：槽 1，`http://127.0.0.1:43171`，旧提交 `3c35f917a9eb9501114627f1e5dbec8c4839c28b`，源码指纹 `sha256:7e39dd285828b187fcc0278bfb0998c11c805b21e29b17d6ad0cb41218533643`，build ID `sha256:77c685a9dcb94a8cf77657a6c5ebb3feb2b1e11672453e9626278e8d05564c04`，fixtureId=null。**本次未更新，源码不匹配，不可用作当前验收通过证据。**
- 槽 2 属 DATA-EXPORT 专项，槽 3 属 STORAGE 专项，均保留。普通槽 1 挂载共享 `areaforge-dev-test-uploads`，本次不会把共享文件作为可任意修改的合成数据。
- 已向用户提出本次资源包，尚未收到批准：新建 `areaforge-v13-local-20261005-db` 与同名 `-data` 卷；在 `areaforge_test_v13journey_20261005_current` 和 `areaforge_test_v13subjectmerge_20261005_current` 新库应用 55 条 migration、创建合成账号；仅刷新槽 1；新库内运行合并、精确撤销、并发和专项 fixture reset。旧库/卷及槽 2/3 保留，AI/SMTP 关闭。
- 原因：`docs/development/high-risk-confirmation-packets.md:7-10` 明确临时库 migration、合成账号持久化仍需具体确认，历史已执行记录不是新任务授权。用户原始请求也要求未覆盖的高风险动作先准备再确认。

## V13-01 至 V13-10

“无法验证”表示本次缺少必需运行证据，不等同于未实现。表中静态调用链和原有测试均不得替代浏览器操作。

| 检验项 | 当前状态 | 本次实际操作/检查 | 自动化 | 预期与实际 | 位置/证据 | 剩余缺口 |
|---|---|---|---|---|---|---|
| V13-01 空白首次设置 | 失败（纯函数边界）；整体无法验证 | 阅读表单→client→POST→事务/恢复；执行超长名称/标识与错误映射检查；未创建账号或工作区 | 新增 5 个边界断言全部失败；既有 first-use 检查在 check 中通过 | 前端应阻断违反 API 上限的输入并给可读提示；当前前端 valid=true、错误提示原样机器码 | `first-use-boundary.test.ts`、`first-use-boundary.log`；`first-use.ts:145`；route `:16` | 真空账户、2 分组/3 科目、重复/丢响应、刷新持久化及无模板污染 |
| V13-02 科目与分组管理 | 无法验证 | 阅读 CRUD/排序/归档恢复、revision 与消费者；静态发现分组改名冲突恢复待核验 | Core/Web 套件通过；不等同双标签操作通过 | 服务有 revision 拒绝；分组编辑草稿未绑定编辑起始版本，重试可能覆盖新名 | `workspace-subject-manager.tsx:209`；`workspace-subject-manager-sections.tsx:126` | 桌面/窄屏增改排归档恢复、真实引用影响、重复点击/版本冲突 |
| V13-03 408 去特殊化 | 无法验证 | 定向搜索 408/旧科目编码，沿模板→普通 Subject 与学习查询核验；区分 showcase/下载示例/兼容字段 | Core 模板与 runtime-facts 结构测试通过 | 检查范围内模板落库 `legacyCode:null`、消费者读用户科目；未发现对应业务特判，不能据此全仓判通过 | `packages/core/src/exam-templates.ts`；`exam-workspace-service.ts:305`；`subject-serializer.ts:15` | 自定义与模板科目的同等真实学习操作、未确认不落库 |
| V13-04 通用模板 | 无法验证 | 阅读两个考试模板及六个阶段模板、版本、填表和提交链 | Core 目录/模板、Web 结构/规则测试通过 | 模板种子接入表单，提交才创建；取消选择保留已复制可编辑行是界面明确契约 | `stage-plan-create-form.tsx:129,220`；`workspace-settings-client.tsx:224` | 实际选择/切换/取消/编辑/确认，查库证明预览无副作用 |
| V13-05 任务类型与资料分类 | 无法验证 | 阅读 Core 闭集、schema、编辑兼容与列表；确认五类新任务、legacy focus 编辑、八类资料 | Core/Web 套件和动态目录测试通过，其中部分为源码结构断言 | 目录接通；未知任务类型有重选恢复路径；当前列表未提供任务类型/资料分类专用筛选，版本原文未明确要求新增该筛选 | `task-types.ts:3`；`study-resource-categories.ts:3`；`task-detail-editor.tsx:135`；resources route `:11` | 真实创建/编辑/读回，各类型与资料分类浏览器验证；筛选能力单独记录 |
| V13-06 重复识别与预览 | 无法验证 | 阅读完整重复集合/推荐目标、13 类引用、结构冲突、分页和刷新失效逻辑 | Web 预览测试通过，部分只验证谓词/HTML；专项 typecheck 通过 | 代码中有预览与 revision/snapshot；慢网/RSC 更新是否正确尚无当前运行证据 | `subject-duplicate-query-service.ts:51`；`use-subject-preview-refresh.ts:15` | 实际引用计数对照、活动 session、乱序、关闭重开、连续冲突 |
| V13-07 合并与精确撤销 | 无法验证 | 阅读事务/锁/幂等/映射/undo 与专项 runner；识别两个静态一致性候选 | runtime runner 未执行；其 typecheck 通过 | 21 组专项存在但不能称通过；两项额外候选需独立库执行 | `subject-merge-undo-service.ts:272,341`；`subject-merge-undo-migration.ts:18,109` | 全部真实合并/撤销/事务/并发；必须先批准独立库 reset，不能使用浏览器旅程库 |
| V13-08 硬编码与示例隔离 | 无法验证 | 定向核验 workspace 日期、模板、showcase、学习日及统计数据来源；发现证据计数口径候选 | runtime-facts 源码结构断言、日期/Core 测试通过 | 静态未发现所查页面固定考试日进入真实结果；今日证据计数布尔汇总与复盘实体计数不同 | `dashboard-query-service.ts:220`；`action-center-service.ts:462`；`daily-review-facts-service.ts:49` | 真空/自定义账户实际统计、模板污染、日期/单位/归档后证据读回 |
| V13-09 完整学习旅程 | 无法验证 | 已核对页面/服务路径和实际计时门槛；未提交任一步产品操作 | Core/Web 规则及 mock 通过，非完整旅程 | 每日最小动作需要有效 session 且累计 ≥25 分钟，不能回填时间冒充实际等待 | `check-in-service.ts:228`；`session-command-service.ts:173,221` | 空白设置→阶段任务→实际专注→收口→知识证据→复盘→今日，一步不省 |
| V13-10 桌面手机与失败恢复 | 无法验证 | Playwright 独立会话启动；读取中文、主题/草稿/失败恢复实现 | 既有 mock/HTML/源码测试通过；本次没有产品浏览器截图或提交 | 工具可启动不等于产品交互通过 | `focus-session-draft.ts`；`review-form.tsx`；CLI 启动记录 | 桌面/手机主要入口真实交互、当前主题/语言、网络失败/丢回执/焦点/键盘/溢出 |

## 已复现问题：首次设置输入边界与错误提示

- 证据等级：**纯函数自动化复现；尚未浏览器复现**。未使用账号、数据库或登录配置。
- 触发：科目/分组名称为 121 字符，或内部标识为 81 字符；调用真实 `validateFirstUseRows`。另调用真实 `workspaceSetupErrorMessage("INVALID_REQUEST")`。
- 最小复现命令：`pnpm exec tsx --test output/playwright/v13-local-acceptance-20261005/first-use-boundary.test.ts`。
- 预期：前端预检查与 API 的 120/80 上限一致，并提供可读字段/恢复提示。
- 实际：四种超长值全部 `valid:true`；错误映射原样返回 `INVALID_REQUEST`，五个断言失败。
- 根因：`apps/web/lib/workspace/first-use.ts:145-190` 无长度检查，`:267` 未映射错误直接返回 code；输入控件 `workspace-setup-section.tsx:117,121,163,181` 无 maxLength；API `apps/web/app/api/exam-workspaces/route.ts:16-26` 有上限。
- 影响：非法输入可进入确认，提交后难定位原因。API 仍拒绝越界输入；未发现或证明数据被部分写入。
- 建议修复范围：只统一首次设置的共享长度校验与中文字段提示，保留草稿，再执行真实浏览器失败恢复回归。本次未修改业务逻辑。

## 静态发现，未做运行复现

1. **撤销后任务与后建完成 session 可能跨科目。** 条件为同一合成 owner/Workspace，先合并有任务的来源，再从任务开始并真实完成 session，随后撤销。原任务在映射内、后建 session 不在映射内；`subject-merge-undo-migration.ts:18,109` 只处理旧映射，`subject-merge-undo-service.ts:341` 仅阻断活动 session。需断言撤销后 task.subjectId 与关联 session.subjectId 一致。建议明确后建关联对象的拒绝或迁移契约并补专项；目前仅静态风险。
2. **审计映射损坏未校验 scopeHash。** 在独立可重置库合法合并后，只将审计 `sourceMapping.studyTasks=[]`，保留原 hash；预期拒绝，源码可能仍列 AVAILABLE 并漏恢复任务。`subject-merge-undo-service.ts:272-289` 未重新计算 `subject-merge-support.ts:64` 的 hash。仅针对损坏恢复，没有证明浏览器可篡改审计或存在越权路径。建议补完整性校验及合法结构损坏 fixture。
3. **分组名称版本冲突后重试可能覆盖另一标签改动。** 两标签同时编辑，B 保存，再 A 保存得到409，再 A 重试。`workspace-subject-manager.tsx:215,224` 吸收最新 revision，`workspace-subject-manager-sections.tsx:126` 未记录起始版本或要求核对新值。科目编辑已有显式 stale 核对。建议对齐分组编辑的版本快照与冲突恢复；尚未浏览器复现。
4. **今日证据计数可能与复盘不同。** 同一完成 session 关联两张卡片，今日按 producedNote 布尔最多计1，而复盘按实体计2；归档后今日仍可能保留1。`action-center-service.ts:462`、`session-command-service.ts:461`、`daily-review-facts-service.ts:49`。建议先定义界面指标再统一消费者，真实浏览器和数据库计数待核验。
5. **跨上海零点的新建复盘可能落到提交日。** 页面加载日固定，POST 只传 fields/idempotencyKey，服务使用 new Date。`daily-review-page.tsx:37`、`review-form.tsx:118,141`、`daily-review-service.ts:86`。建议绑定目标学习日；需时间可控服务测试和对应浏览器边界，不修改系统时间。
6. **零学习仅提交复盘也可能显示“今日已闭环”。** `action-center-today-support.tsx:78` 只看 reviewSubmitted。需先核对产品定义，再决定是文案范围还是业务缺陷。未作缺陷定论。

## 功能缺失与覆盖缺口

- 当前未发现足以直接认定整项 v1.3 规划功能未实现的证据；“未验收”不能写成“未实现”。
- 任务类型及资料分类的专用筛选当前未接入 UI/API；原 v1.3 规划要求共享目录，未明确要求独立筛选，故记录能力边界，不擅自扩大版本标准。
- 本次没有产品浏览器成功操作，没有真实数据库事务/并发证据，没有真实空库闭环，不存在可宣称“浏览器通过”的项目。
- 独立审阅覆盖上述三组范围；未重新审计整个 v1.4–v2.0，也未声称穷尽所有硬编码或并发消费者。

## 命令与结果

| 命令 | 结果 | 证据类别 |
|---|---|---|
| `CI=true pnpm check` | PASS；Core190、Web1070、config7、storage43、auth20、ai25、db49，合计1404包级测试通过、0失败、0跳过；另 capacity fixture3/3。lint0 error/197 warning；Prisma validate/typecheck/production build通过 | 纯规则、mock、结构与工程门禁；无真实业务数据库/浏览器 |
| `pnpm dev:test:selftest` | PASS，脚本未输出数字总数 | 测试池选择/锁/静态护栏 |
| `pnpm dev:test:typecheck` | PASS | 类型检查 |
| `pnpm ops:v13:subject-merge:typecheck` | PASS | 类型检查，不是21组runtime通过 |
| `pnpm dev:test:refresh -- --slot 1 --dry-run --json` | PASS，计划替换槽1、43171；未实际替换 | 只读选择计划 |
| `pnpm dev:test:doctor -- --json` | PASS | 当前池投影与Docker容量 |
| `pnpm dev:test:latest -- --json` | PASS，旧实例，不匹配当前源码 | 身份查询 |
| `node --check output/playwright/v13-local-acceptance-20261005/environment.cjs` | PASS | 新执行器语法，未执行 provision |
| `pnpm exec tsx --test output/playwright/v13-local-acceptance-20261005/first-use-boundary.test.ts` | FAIL，0通过/5失败/0跳过 | 真实纯函数输入边界复现 |
| `git diff --check` | PASS | 差异空白检查 |
| `playwright-cli ... open about:blank --headed` | PASS | 工具启动，非产品验收 |

操作准备中一次错误查询 `packages/db/prisma/migrations` 得到 ENOENT；已按 `prisma.config.ts` 纠正为 `prisma/migrations` 并得到55条。另一次假定的 auth 源文件名不存在，随后按 rg 定位到真实文件。这些是检查工具路径错误，非产品失败。pnpm dry-run 调用曾输出自动的 Already up to date；未执行升级或改变依赖版本，最终需按 baseline 核对文件。

日志：`check.log`、`test-pool.log`、`merge-typecheck.log`、`first-use-boundary.log`。未执行项：数据库 provision、migration deploy、fixture 账号、实际 refresh、21组合并 runtime、完整浏览器矩阵；原因是精确资源包待批准，不计为测试跳过。

## 资源收尾

- 本次只新增当前目录内的证据与测试脚本；不修改产品逻辑、仓库原有文档、旧证据或 Git 索引。
- `environment.cjs` 已准备，包含两个新库的独立绑定、合成密码私有存储和日志脱敏；未调用 provision，因而尚无本次新数据库/卷/账号/私有凭据文件。
- 旧槽1、槽2/3、所有旧数据库/卷和失败现场均保留。
- Playwright `v13-local-20261005` 为本次新会话，停在 about:blank，未保存产品会话凭据。
- 未触碰生产、Provider、SMTP、备份恢复、Release、commit/push、系统安装或全局配置。

## v1.3 仍需处理清单

1. 数据一致性：在批准的独立库复验上述撤销后新关联 session、审计映射完整性和真实并发；依据结果确定修复范围，不能把静态风险直接写成已复现漏洞。
2. 学习闭环：以当前55-migration新空库，从真实首次设置开始，完成实际至少25分钟有效学习、收口、知识证据、复盘和今日一致性核对。
3. 普通功能：完成科目/分组增改排归档恢复、模板确认前后、五种任务/八种资料分类和预览引用计数验收；明确专用分类筛选边界。
4. 交互体验：修复或另行安排首次设置长度/错误提示；复验分组冲突恢复，以及桌面/手机网络失败、丢回执、长文本和键盘焦点。
5. 工程验证：当前总门禁已过，但不得以此代替55条迁移实际部署、21组数据库专项、真实浏览器、时间边界和最终源码绑定。

下一步只需要对已展示的本地资源包作出批准或范围选择；收到批准后在同一份报告中续写实际结果，保留失败测试，不修改产品来让验收变绿。
