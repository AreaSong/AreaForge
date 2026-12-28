# AreaForge v1.3 本地功能验收 — 2026-10-07

**结论：已检范围存在 3 个真实浏览器复现的产品缺陷；不能通过 v1.3 完整本地功能验收。** 核心自定义学习旅程、模板、目录、科目合并及精确撤销已经贯通。还有跨上海零点、少数边界组合及故障模型未验证，不把已检主路径扩大为所有场景通过。

本轮为验收与诊断，产品业务逻辑未修改，没有提交、推送、发布或生产操作。仅新增本目录测试脚本、合成 fixture 和脱敏证据。版本规划来源是 `workflow/versions/v1.3-v2.0-platform-evolution.md:127-155` 的范围和验收条款；历史完成记录和旧图片均未用作本轮通过证据。

## 当前代码与环境

- 分支：`codex/v13-learning-loop-hardening`；HEAD `3df1cdd6acb5c017623c2e41388c28e54a8b6db3`，初始 ahead 2。暂存/未暂存改动详见 [source-baseline.json](/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-full-acceptance-20261007/source-baseline.json)；最终复核这些已有修改内容均未改变。
- 当前产品源码指纹：`sha256:95112032c44171be3828398622aaa0876b2b075105d26c02740e1fe85bb9a421`。验收全过程未发生产品源码漂移。完整工作树含其他历史证据，不把 HEAD 单独当成脏工作树的版本身份。
- 本次已成功 refresh **槽 1**：`areaforge-dev-test-1`，端口 `43171`，[本地入口](http://127.0.0.1:43171)。实际浏览器使用 `dev:test:latest -- --json` 返回的这个 URL。
- 构建 ID：`sha256:07f98ced3da292dcf6a9e7cdc56c0f88b3a8007e272cbeb2c046dfd3b733b782`；health 的 commit/source/build ID 全部匹配。运行容器时区 UTC，业务日期按上海自然日处理；页面语言 `zh-CN`。
- Docker 29.4.0、Node v25.1.0、pnpm 11.7.0、既有缓存 Playwright CLI/真实 Chromium 可用，未安装系统工具或升级依赖。
- 经本会话精确确认，新建 `areaforge_test_v13journey_20261007_full`、`areaforge_test_v13subjectmerge_20261007_full`，运行在归属已核验的 `areaforge-v13-local-20261005-db` 本机 PostgreSQL 17 容器。既有 55 条 migration 全部部署成功，逐条核对名称、SQL checksum、完成状态、无 rollback/logs、applied_steps=1。
- migration 集合摘要 `2355f724a2db7c5429fef438fffe87076b42e05441289236fef3d1cbe8bcaa26`，执行前脚本重验。不是使用旧文档的迁移数量。
- 旅程库初始工作区/科目/分组相关业务/任务/阶段/计时为空；随后仅创建 5 个合成个人账号。`journey` 账号的数据全由实际页面旅程产生；`templates` 同时承载明确标注的合并/历史分类 fixture，不能用其合成 session 证明真实学习。
- 登录模式：个人 Owner，`AUTH_MULTI_USER_ENABLED=false`、`AUTH_RBAC_ENABLED=false`；AI=false，SMTP 未配置，其余 v2 外部/worker 能力关闭。没有改变认证权限边界。
- 普通池的 uploads 是共享卷。本轮只创建 HTTPS 外链资料，未打开目标外链、未上传文件、未修改共享文件。槽 2/3 属于 EXPORT/STORAGE，保持原停止状态，没有替换。

详细环境证据：[environment-verified.json](/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-full-acceptance-20261007/environment-verified.json)、[runtime-identity.json](/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-full-acceptance-20261007/runtime-identity.json)、[final-binding.json](/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-full-acceptance-20261007/final-binding.json)。

## V13-01 至 V13-10

“通过”仅涵盖本行列出的本次实测范围。失败行中的正常子路径仍分别列明，不把局部恢复缺陷写成整项未实现。

| 检验项 | 状态 | 实际操作步骤 | 本次自动化检查 | 预期与实际 | 源码/运行证据 | 剩余缺口 |
|---|---|---|---|---|---|---|
| V13-01 空白首次设置 | 通过 | 空库 journey 不选模板，添加2组3科目，改名和所属组；空/重复/121字输入；刷新恢复草稿；服务器201后主动丢回执，用原设置重试；离开并刷新 | `setup.js`、`setup-submit.js`；Core/first-use/Web测试；数据库计数断言 | 空/重复/过长禁止继续；失败留输入；重试201返回同一工作区；实际只有1工作区、2组、3科目，无408数据，初始统计为零 | `workspace-settings-client.tsx:193`→`api/exam-workspaces/route.ts:39`→`exam-workspace-service.ts:206`→`workspace-create-recovery.ts:42`；JSONL setup-submit；empty-baseline/journey-database | 未复现所有畸形payload、登录失效组合；旧数据接管分组只做静态追踪 |
| V13-02 科目和分组 | 失败（恢复子项） | 390px创建、长名称编辑、改分组、相邻排序、归档/恢复；分组双击新增；双页面改名冲突；有真实学习引用科目归档/恢复；最后活跃科目归档 | management、group-conflict、group-archive-conflict、archive-history、empty-single 脚本；Web测试 | 正常CRUD/顺序持久化通过；双击只1请求；409后保留输入并显式核对；最后科目409保护合理；分组归档取消关联且已事前披露；**编辑组被另一页归档后，缺少保留输入的本页恢复路径（F02）** | `workspace-subject-manager-sections.tsx:145-188`；`exam-workspace-service.ts:1055/1189/1214`；JSONL及 group-archive-conflict.png | 有非零复习排期时暂停/恢复未做本轮浏览器覆盖；不要求物理删除；“全部科目归档”被规则禁止，属于保护通过 |
| V13-03 408 去特殊化 | 通过（已检链路） | 自定义科学推理完成25分钟真实任务学习；模板网络科目完成2分钟真实学习并保存卡片；选择408后改内容；空账号模板预览前后查询 | template-preview、empty-template-preview、template-close-save；Core模板/运行事实测试与源码追踪 | 两类科目使用同一学习/收口链；无模板可用；确认前工作区仍空；新模板科目 legacyCode=null；未见学习统计按408分支 | `exam-templates.ts:40`、`exam-workspace-service.ts:305`、`session-command-service.ts`；JSONL及数据库 | 旧编码接管兼容与所有学习方式不做全组合；关键词检索不能证明全仓无特判 |
| V13-04 通用模板 | 通过（已检范围） | 页面显示两考试模板和版本；选择/取消/切换、编辑复制行；六阶段模板逐一载入，更改名称/目标后真实创建，刷新读回 | templates-preview、template-confirm、stage-template、empty-template-preview；dynamic-catalogs/first-use测试 | 取消勾选保留已复制可编辑行，与“复制为普通科目”文案一致；显式删除行后刷新为空；阶段6种周期正确，创建201且仅普通阶段，无预览任务写入 | `workspace-setup-section.tsx:250`、`stage-plan-create-form.tsx:220`、`stage-service.ts:84`；JSONL stage-template | 未覆盖模板升级/版本迁移；阶段模板来源版本不单独存入业务行，不据此声称来源审计已实现 |
| V13-05 任务类型/资料分类 | 失败（筛选竞态） | 5任务类型分别创建及编辑；8资料分类分别创建及编辑；历史focus保存，未知类型重选；未知资料草稿保留；科目/状态筛选及快速交叉筛选 | task-catalog、legacy-types、resource-types/edits/unknown/filters、task-filters、task-filter-race；Core/Web schema及契约测试 | 创建201、编辑200且持久化一致；新focus/未知分类400；历史focus兼容；未知值有解释；顺序筛选正确；**加载中再选另一个条件会丢先选科目（F03）** | `task-types.ts:3`、`study-resource-categories.ts:3`、`schemas.ts:30`、`plan-rolling-client.tsx:168/302/309` | 任务类型/资料分类专用筛选未提供：UI无控件，`?category=TEXTBOOK`不参与查询；v1.3规划只明确共享目录/闭集，单独列作能力缺口，不能混称已开放 |
| V13-06 重复识别/预览 | 通过（已检范围） | 界面新增同名科目；获准fixture给来源建立13类引用；打开真实预览及分页明细；查看推荐和去重；新增引用令快照过期；延迟刷新后再次提交 | merge-preview、preview-late-response、merge-assert preview；55项运行器的活动session/4类冲突/snapshot检查 | 显示全部引用分类和必要来源；预览后原归属不变；同计数/引用变化需新快照；实测两次过期提交409，刷新期间按钮禁用；无半迁移 | `subject-duplicate-query-service.ts:51/118`、`subject-merge-preview-references.ts:13`；JSONL、merge-preview-assert.log | 尚未执行两个独立RSC刷新完全倒序返回；四类结构冲突与活动session主要由真实DB运行器覆盖，未都做浏览器逐项 |
| V13-07 合并/精确撤销 | 通过（已检范围） | 页面确认→API→事务→软归档→回显；丢合并成功回执重试、同请求再POST；经任务详情改标题；丢撤销回执重试；DB逐类断言 | 本轮55项：54真实DB场景+1隔离门禁；11真实并发场景、4容量场景、29关系场景等；merge-loss/retry、undo-loss/retry、merge-assert | 13类引用、知识关联去重/重建、模拟来源重建通过；重复命令同operationId；撤销保留无关标题；期限/漂移/唯一冲突/rollback负向通过；200来源真实专项通过，201写前拒绝 | `subject-merge-service.ts:75`、`subject-merge-undo-service.ts:171`、migration/undo-migration；merge-runtime.log、merge-merged-assert.json、merge-undone-assert.json | 不含事务进程SIGKILL、4MiB精确临界值、同时撤销同一操作；“故障触发器rollback”不等同进程强杀。历史4状态未逐一浏览器操作 |
| V13-08 硬编码/示例隔离 | 通过（已检范围） | 空账户零统计；自定义目标日往返；25分钟真实计时与1任务2卡1复盘交叉核对；归档科目后仍核对历史统计；追踪408/日期/样例生产者消费者 | date/calendar-boundaries/activity-metrics/runtime-facts测试；journey-evidence/relations；archive-history | 当前学习结果来自持久化；空账号没有固定成绩；考试日2027-12-18正确；UTC存储/上海显示一致；归档不抹历史分钟；showcase限登录，学习树样例只供模板下载 | `date.ts:16`、`dashboard-query-service.ts:225`、`study-query-service.ts:47`、`action-center-learning-metrics.ts:4`；journey JSON | 未穷尽所有报表/默认值；跨上海零点复盘日期存在静态候选S01，未做真实后端跨日实验；不宣称全仓去硬编码完成 |
| V13-09 完整个人旅程 | 通过（主路径） | 真空库→无模板2组3科目→阶段→任务→开始计时→真实25m43s含暂停/取消收口/刷新→冻结收口→两卡→刷新/离开再进入→复盘回执丢失重试→今日 | 全部journey脚本、journey-evidence、journey-relations；相关Core/Web测试 | session200、有效25分钟；task DONE/actualMinutes25；2 Note同task/subject且2证据receipt；1 Closeout、1 DailyReview、1明日投入草稿；CheckIn最低行动true/复盘true/完成率1；今日显示已闭环 | `session-command-service.ts:165/228`→证据→`daily-review-service.ts:119`→`action-center-service.ts:522`；journey-database/relations、today-journey.png | 创建/更新复盘的“保存中继续输入”失败归F01/V13-10；卡片未设置复习时间，因此不据此声称后续复习排期已贯通 |
| V13-10 桌面/手机/恢复 | 失败 | 1440/390/320，标准深色/纯黑高对比；8入口24组合；长名称；键盘Tab/Escape/关闭/重开；网络回执丢失、版本冲突、加载中交叉操作 | layout、keyboard-drawer、各loss/conflict/race脚本；实际图片检查 | 无页面横向溢出；任务抽屉焦点在内且草稿恢复；正常网络重试保持身份；**F01复盘新增输入被覆盖、F02组恢复缺入口、F03筛选条件丢失** | JSONL、review-race.js、group-archive-conflict.js、task-filter-race.js、截图 | 无第二语言（当前仅zh-CN）；未覆盖所有密度/文字比例排列、辅助技术读屏、触屏真机和所有加载失败组合 |

## 已确认产品缺陷

### F01 [P2] 每日复盘保存期间继续输入，成功回执覆盖新增内容

- 账号/配置：`templates` 合成个人Owner；个人模式，AI/SMTP关闭；390px。首次POST201及更新PATCH200均复现。
- 最小步骤：在 `/roadmap/reviews/daily` 填写判断A与必填明日动作→点击保存→服务端真实保存成功、成功回执暂缓交付→在仍启用的摘要输入框追加B→放行原回执。
- 预期：保留A+B为待保存新草稿，或保存期间明确禁止编辑。实际：放行后、尚未刷新时输入已变回A，无冲突提示；刷新后观察到A。
- 根因：[review-form.tsx:179](/Users/as/Ai-Project/project/AreaForge/apps/web/components/review-form.tsx:179) 无条件用响应重置字段，下一行删除草稿；`:124` 冻结的是A，`:204`起的输入仍可编辑。
- 影响：创建和更新共用成功分支中的未提交新输入丢失。服务端保存A正确，不是已提交数据被删除或事务部分成功。
- 建议修复范围：ReviewForm 提交后的输入所有权/响应合并；或明确保存期间不可编辑。回归需覆盖POST/PATCH、各字段、草稿恢复与迟到回执；不改DB/业务权限。
- 证据：[review-race.js](/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-full-acceptance-20261007/review-race.js)、[browser-results.jsonl](/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-full-acceptance-20261007/browser-results.jsonl) 对应两条返回 `newInputLost=true`；独立只读复核确认实验未篡改请求/响应内容。

### F02 [P3] 分组归档冲突缺少保留编辑输入的恢复路径

- 账号/配置：`journey` 合成个人Owner，同一账号两个浏览器页，390px；方法研究库为空组。
- 最小步骤：A页编辑组名为新值→B页归档该组200→A保存获409→页面提示“输入仍保留，请先恢复”→当前编辑态没有恢复按钮→取消编辑后恢复200→再次编辑。
- 预期：在冲突提示中可保留输入恢复该组，然后显式核对版本。实际：恢复按钮数量0；本页可见路径必须经过取消，重开为旧名称。
- 根因：[workspace-subject-manager-sections.tsx:145](/Users/as/Ai-Project/project/AreaForge/apps/web/components/workspace-subject-manager-sections.tsx:145) 给出恢复提示，但`:167-188`将编辑控件与恢复按钮互斥。
- 影响：一份未提交组名的恢复体验；CAS、归档数据正确。普通“取消改名后重置”本身是合理语义，不把它单独当缺陷。可在另页恢复或复制输入绕行。
- 建议修复范围：仅在归档编辑冲突区给显式恢复入口，保留editingName和旧baseRevision，恢复后沿既有“已核对”流程继续；不改变归档关联规则。
- 证据：[group-archive-conflict.js](/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-full-acceptance-20261007/group-archive-conflict.js)、[截图](/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-full-acceptance-20261007/group-archive-conflict.png)，JSONL中 `restoreAvailableWhileEditing=0`、`inputLost=true`。经独立只读复核。

### F03 [P2] 连续筛选时后一次导航丢弃先前筛选

- 账号/配置：`templates` 合成个人Owner，390px；有网络科目任务及其他科目任务。
- 最小步骤：`/roadmap/allocation` 选择科目“计算机网络”→该次真实RSC响应尚未返回时选择状态“已完成”→放行响应。
- 预期：URL/控件同时保留subjectId及status=done。实际：最终只有`?status=done`，科目回到全部；刷新仍如此。顺序等待每次完成时5条/0条结果正确。
- 根因：[plan-rolling-client.tsx:170](/Users/as/Ai-Project/project/AreaForge/apps/web/components/plan-rolling-client.tsx:170) 以旧`props.query`合并新条件；`:302`、`:309`两个选择器在前次导航中仍可操作。
- 影响：筛选条件和用户意图丢失，任务列表范围被意外放宽到本人工作区其他科目；没有任务数据写入或越权证据。
- 建议修复范围：前端统一维护最新筛选意图并合并导航，或pending时明确禁用；回归科目→状态、反序、清除、搜索/日期、后退。搜索/日期共用函数，但同类缺陷尚未单独复现。
- 证据：[task-filter-race.js](/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-full-acceptance-20261007/task-filter-race.js)、[task-filters.js](/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-full-acceptance-20261007/task-filters.js)，JSONL `chosenSubjectLost=true`；独立只读复核确认。

## 未实现能力与静态候选

- **类型/分类专用筛选尚未提供**：任务只有搜索/科目/状态；资料只有科目/文本查询，UI无category控件，GET `?category=TEXTBOOK`实际仍返回多类。链路见 `plan-rolling-client.tsx:280`、`plan-rolling-service.ts:15`、`study-resource-workbench-view.tsx:51`、`study-resource-service.ts:186`、`api/study-resources/route.ts:11`。规划明确的是共享分类闭集，未明确要求这些专用筛选，因此是本次问到的能力缺口，不单独夸大为规划违约。
- **S01 静态代码发现，未浏览器复现**：跨上海零点提交未创建的每日复盘，UI `studyDayKey` 和服务端默认保存日期可能不一致。`review-form.tsx:141` 创建payload不带日期，`daily-review-service.ts:90` 默认`targetDate=new Date()`。需控制服务端时间或真实跨日验证；只改浏览器时间不足以证明。
- 模板取消勾选保留已复制行属于当前“复制为普通科目”的可解释行为；已确认没有预览期写库。未将其计作隐藏模板数据。
- 没有确认新的合并事务半迁移、越权或DB数据完整性缺陷。此结论不覆盖v1.4-v2全域。

## 自动化检查及证据等级

| 命令/运行器 | 本次结果 | 证明范围 |
|---|---|---|
| `pnpm check` | 通过；workspace测试1433通过/0失败/0跳过；其中Core190、Web1099；另capacity fixture3通过 | 架构/各专项静态门禁、全包typecheck/test、lint、Prisma validate、production build。测试混合纯规则、静态HTML/源码契约、mock，不能替代浏览器或DB |
| Web lint（check内） | 0 error，197 warning | 保留既有工程warning，不等于无技术债 |
| `pnpm ops:v13:subject-merge:runtime:selftest` | 55项通过/0失败/0跳过 | 54真实PostgreSQL场景＋1隔离检查；内含11真实并发；故障触发器回滚，不是进程强杀 |
| `pnpm ops:v13:subject-merge:typecheck` | 通过 | 专项类型检查 |
| `pnpm exec tsx --test scripts/quality/v13-subject-merge-isolation.test.ts` | 1通过/0失败/0跳过 | 环境/库名规则纯测试 |
| `node .../guard-probe.cjs` | 缺失/错误marker两项预期拒绝通过，数据库计数未变化，marker恢复 | 真实库reset前拒绝，两个被调用运行器按预期非零退出 |
| 两库 `pnpm exec prisma migrate deploy` | 各55迁移通过 | 新库DDL，精确授权范围；ledger/checksum另行逐条核验 |
| `pnpm dev:test:refresh -- --slot 1 ... --json` | 构建/交换/health成功 | 本次确实更新槽1 |
| `pnpm dev:test:selftest`、`dev:test:typecheck`、`dev:test:doctor -- --json`、`dev:test:latest -- --json` | 通过 | 固定槽位/配置/运行投影；不是产品功能证明 |
| `pnpm dev:test:snapshot -- --dry-run --json` | **非零：DATA_EXPORT_TEST_FIXTURE_SLOT_MISMATCH** | FIFO将选到他任务专属fixture，护栏拒绝；没有实际替换。不是v1.3产品失败，也不能写成命令PASS |
| `pnpm dev:test:refresh -- --slot 1 --dry-run --json` | 通过 | 已获准槽1的选择计划 |
| preview/merged/undone三个 `merge-assert.ts` | 全通过 | 浏览器操作前后13类真实数据库引用断言，撤销保留标题 |
| `journey-evidence.cjs`、`journey-relations.cjs` | 最终通过 | 实际25分钟、task/session/note/stage/review/receipt/CheckIn/明日草稿一致 |
| `pnpm db:validate`、`git diff --check` | 最终通过 | schema/差异检查 |
| Playwright CLI 本轮浏览器脚本 | 67次调用，56次返回观察结果、11次工具执行错误；**返回结果不代表产品PASS**，其中已确认3种产品缺陷 | 逐步动作和网络/页面原文在JSONL/actions log。包含多次重跑；不是67独立测试用例 |

实际登记的pnpm执行为20次，19个exit=0、1个exit=1（上述snapshot dry-run护栏）。其他节点脚本、浏览器命令、查询与read-only检查另列日志/脚本，不能把此20次当全部shell调用数。独立`guard-probe`的两个预期非零与浏览器工具错误也未藏入PASS。

相关文件：[commands.jsonl](/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-full-acceptance-20261007/commands.jsonl)、[check.log](/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-full-acceptance-20261007/check.log)、[merge-runtime.log](/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-full-acceptance-20261007/merge-runtime.log)、[browser-actions.log](/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-full-acceptance-20261007/browser-actions.log)、[browser-run-index.json](/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-full-acceptance-20261007/browser-run-index.json)。

测试内容区分：`dynamic-catalogs.test.ts`/date/activity-metrics为纯函数；`dynamic-catalog-contract.test.ts`及runtime-facts部分为schema/源码结构；组件测试多为静态渲染；`subject-merge-revision.test.ts`含mock。真实数据库和真实浏览器证据单独来自本轮运行器及页面脚本。

## 工具/环境错误归因

本轮没有把工具失败直接算成产品缺陷：

- 旧脚本等待已改名的“路线”heading；实际入口为“投入安排/阶段总览”。已通过新鲜页面快照继续。
- template脚本在导航后才读response.json，Chromium响应body已失效。提交实际成功，已回读；修正时序后使用另一个空白账号真实重跑六模板创建。
- 归档恢复控件在折叠“已归档科目”中，旧脚本未展开；展开后恢复200。
- 排序后立刻编辑触发版本核对，保存按钮禁用；按可见“已核对”恢复后成功。这是保护性拒绝。
- 手机按钮不含桌面“Space”后缀，旧精确定位超时；底层真实session已开始。改为可见控件操作完成2分钟模板旅程。
- 自定义radio的原生input被label覆盖，`.check()`超时；点击可见“🎯达成”标签成功。未使用force点击绕过界面。
- 首版延迟筛选脚本unroute早于handler结束，出现“Route already handled”；等待handler结束后重跑仍复现F03，已剔除工具干扰。
- 只读SQL使用过错误字段名；已按当前schema修正。CheckIn taskCompletionRate是0..1比例，初版断言误用100，最终按1验证；没有改变产品数据。
- node-postgres将无时区timestamp解析到宿主时区，直接JSON序列化会偏移；证据改为SQL `::text`并和产品API的ISO时间对照。没有据此判产品日期错误。
- 服务端有 `The destination stream closed early` 日志，发生在快速导航/刷新取消流附近；已保存原文。稳定今日页面5秒观测无新增日志、health200；不能据此推导长期无错误。

## 测试覆盖缺口与授权状态

- 核心空库旅程、真实合并/撤销、常见回执丢失及实际并发均已有新鲜证据；仍不能替代所有组合。
- 未验证：上海午夜后端真实跨日、4MiB映射精确边界、事务进程强杀、同一操作并发撤销、权限撤销与合并同时竞争、旧编辑器在merge/undo后的全部CAS组合、搜索开启时投影失效联动。
- 未做真实AI、SMTP、生产、备份恢复、共享库migration或文件上传/下载。它们超出本轮必要v1.3范围或明确被禁止，不写成产品缺失。
- 没有等待中的授权阻塞。本轮高风险资源包已确认并仅消费在两新库/指定槽位；不能复用于其他数据库、生产、发布或清理。
- 本轮未要求额外生产/Release验证；后续v1.4-v2功能只检查影响当前v1.3的默认路径，不作全域再审计。

## 测试资源与收尾

- 保留槽1、两新库、私有合成访问文件和本目录失败现场；两个库用途分离，专用merge运行器会TRUNCATE/CASCADE其自身fixture表，最后仅断开连接，没有清空旅程库。
- 5个合成账号场景：journey、templates、empty、longname、merge。后两者未登录；其中longname仅有明确的历史科目归属fixture。原请求授权5账号，未扩展真实账号。
- PostgreSQL容器/旧数据库/所有卷保留；槽2/3保持原状态。普通uploads卷未写入。
- 临时迁移/专项执行器均已退出；没有创建一次性Web runtime容器。Playwright主旅程窗口保留便于查看，其余本轮测试窗口关闭；不关闭用户原有浏览器。
- 凭据只在0700私有目录/0600访问文件中保留，不写入报告。已对本目录文本证据逐项检查本轮密码/会话密钥/哈希值无泄漏。没有记录会话cookie/token。
- 最终源码与构建绑定见final-binding；已有修改hash复核无变化。只新增本目录，不改业务/仓库任务状态/残余台账。

## v1.3 仍需处理清单

1. **数据一致性/越权风险**：本轮未确认新增此类缺陷；优先补S01跨上海零点实验，并补列出的并发/极限边界，不能以55项通过外推这些场景。
2. **阻断学习闭环**：主路径可完成，未发现必然阻断；优先修F01，防止复盘保存期间的新增判断丢失。
3. **普通功能**：修F03筛选意图合并；确认是否把任务类型/资料分类专用筛选纳入产品范围，当前确实未开放。
4. **交互体验**：修F02，在不改变“取消”语义的前提下提供保留输入的分组恢复路径。
5. **工程验证**：给F01/F02/F03增加真实交互回归；保留既有197 lint warning的独立处理范围；補齐跨日/进程强杀/映射边界等未覆盖项。新修复后需重建测试池并重新绑定指纹再验，不能沿用本轮结果认领已修复。

本轮结论不改变稳定Release、生产版本或v2.0整体状态。
