# AreaForge v1.3 当前源码本地功能验收

结论：**存在已复现产品问题，不足以通过 v1.3 本地功能验收。** 不选模板的完整学习旅程已贯通；科目管理、历史统计、合并失败反馈、大重复集合和日期边界仍有问题。以下“通过”只覆盖列明操作，不代表所有数据规模、并发顺序或上传方式均已穷尽。

本轮没有修复产品逻辑，没有提交、推送或生产操作。新增内容仅为本目录的验收脚本、脱敏日志、截图和报告。旧完成记录和截图没有计为本次通过证据。

## 源码、环境与账号

- 分支：`codex/v13-learning-loop-hardening`；HEAD：`a0ea85c8dd4423bf6372de731bea523f720f8f2e`。
- 工作区原有大量 staged/unstaged/untracked 修改，原始状态见 `source-baseline.json`。验收期间部分文件被暂存；本代理未执行 Git 写命令。最终 HEAD 与产品源码指纹未变，因此无需因索引状态变化重建产品环境；不声称完整 Git 索引未变。
- 产品指纹：`sha256:c6b1aebf9fdebb0df6cbcb6802ac6e63e88e6b8ffc608353f36fe2703c1df67b`。
- 本次实际刷新槽 **1**，URL **http://127.0.0.1:43171**，容器 `areaforge-dev-test-1`，build ID `sha256:08e268dbccd31283d68ca3fda7b074c25154d5d94e853174b7569b31ba9c8bea`。`fixtureId=null`：使用正式普通测试池入口加精确数据库覆盖，不冒称专项 fixture 模式。
- Docker 29.4.0，Node 25.1.0，pnpm 11.7.0；复用既有锁定依赖和 PostgreSQL 17 合成容器。Web 容器时区 UTC，浏览器 Asia/Shanghai，页面语言 `zh-CN`。
- 用户明确批准后，仅新建 `areaforge_test_v13journey_20261006_full` 和 `areaforge_test_v13subjectmerge_20261006_full`；部署当前 **55** 条 migration。名称、SQL checksum、finished/rollback/logs/steps 均逐条核对。迁移内容集合摘要 `be95426385403334c1acb7d6c430cab2d0d22c5abd726f7abbb3377e05593c2b`。
- 学习库最初业务记录为零，只预置五个合成 User；首次设置、阶段、任务、真实计时、两张知识卡片、每日复盘全部由页面提交。没有改数据库伪造经过时间或完成状态。
- 账号为 `v13-full-20261006-{journey,templates,empty,longname,merge}@example.test`，个人 owner，`AUTH_MULTI_USER_ENABLED=false`、`AUTH_RBAC_ENABLED=false`；未把该模式写成完整 RBAC 验收。journey 用于空库旅程/管理/布局；templates 用于模板、分类、合并与撤销；empty 用于单科空态；merge 用于 52 科目边界；longname 只作为历史归属夹具输入，未完成其浏览器接管旅程。
- `AI_ENABLED=false`，AI 日志/敏感上下文关闭，SMTP 未配置。外链只保存 `example.test` 合成 URL，未打开外部站点。共享 uploads volume 没有文件写入。
- 凭据仅在本批 `/tmp/areaforge-v13-full-acceptance-20261006` 的 0600 私有文件中；报告不包含密码、连接串或会话 token。

`browser-results.jsonl` 是原始结果，`browser-actions.log` 包含所有调用及错误，`scenario-index.json` 给出场景行号。部分原执行器结果的 `role` 字段取参数默认值，不能统一当作实际登录身份；实际账号按上面的浏览器会话/场景绑定判断。没有改写原始结果来掩盖这一记录限制。

## V13-01 至 V13-10

| 项目 | 状态 | 本次实际操作 | 自动化检查及证据 | 预期与实际 | 剩余边界 |
|---|---|---|---|---|---|
| V13-01 空白首次设置 | 通过 | 不选模板，建两组三科，改名改归属，刷新草稿；空输入、重复名、121 字名称；提交成功后丢弃回执，再重试；离开重进 | `setup.js`、`setup-submit.js`；初始空库基线、只读查询、`journey-database.json`；check 内 first-use 测试 | 空/重复/超长输入阻止继续；草稿保留；两次 201 返回同一工作区；最初恰为两组三科且 legacyCode 为空，无隐藏 408；未重复创建工作区 | 未穷举所有 Unicode/组合输入及浏览器进程崩溃 |
| V13-02 科目与分组 | 失败 | 手机创建/改名/改组/排序/归档/恢复；分组双击仅一请求；分组归档释放三科；双页版本冲突；真实卡片排期暂停/恢复；最后活动科目归档保护 | `group-management.js`、`group-conflict.js`、`review-lifecycle.js`、`stale-group.js`、`archive-history.js`、`empty-single.js`；API/刷新/DB | 普通操作与版本保护通过；排期真实暂停 1/恢复 1；最后科目 409 合理。**归档已选分组后创建发旧 ID；归档历史学习科目使统计缩水**，见 F01/F02 | 未测大规模排序性能；全部归档被规则禁止，未强行造为成功 |
| V13-03 408 去特殊化 | 通过 | 自定义科目完成全旅程；408 预览改名改组，切换/取消后确认；模板生成“计算机网络”真实计时 2 分钟并写知识卡片 | `templates-preview.js`、`template-save.js`；Core 目录、first-use 与运行时契约测试；新旧编码调用链审阅 | 模板未确认时该账号工作区为 0；确认后普通记录可修改、学习。模板/登录演示/历史接管与真实业务特判已区分 | 旧编码接管的全部浏览器排列未重跑；不声称全仓关键词零命中 |
| V13-04 通用模板 | 通过 | 两套考试模板展示版本，选择/切换/取消，草稿改名改组；阶段选择器逐项载入六种种子，最终编辑冲刺种子并创建、刷新 | `templates-preview.js`、`template-confirm.js`、`stage-template.js`，随后真实页面 readback；`database-final.json`；Core dynamic-catalog 与 Web 结构测试 | 取消只取消标记、保留已复制行，页面明确解释；确认前无正式数据。阶段确实创建，名称/目标/周期来自编辑后的种子 | 两脚本在成功导航后读取旧 Response body 遭工具拒绝；以本次后续页面/DB readback 确认成功。未逐模板各建一个阶段；目录版本不等于用户记录保存来源版本 |
| V13-05 类型与资料分类 | 通过 | 五种任务分别创建、单个任务遍历五类型编辑；八类外链分别创建、单个资料遍历八分类编辑并刷新；历史 focus 编辑、未知任务重选；未知资料本地草稿恢复；资料科目筛选与断网保存恢复；非法创建 API 负测 | `task-catalog.js`、`resource-types.js`、`resource-edits.js`、`legacy-types.js`、`resource-unknown.js`、`resource-recovery-save.js`、`resource-filter-settled.js`；Core/Web 目录/schema/渲染测试 | 5×201、5×200；8×201、8×200；科目筛选9/0/10条符合真实归属；focus 保留，未知值有说明、不静默变成首项；非法任务/分类返回400 | 资料没有分类筛选，仅科目筛选；规划只要求共享分类目录，未将缺分类筛选单独判为违约。未执行文件上传分类落盘路径 |
| V13-06 重复识别与预览 | 失败 | 页面创建同名科目；准备明确标记的13类引用夹具；展开38条明细；前后只读核对；延迟刷新并两次改变引用；52科目边界 | `merge-preview.js`、预览前后 graph assertions、`preview-late-response.js`、`merge-capacity.js`；51项数据库专项 | 预览不迁移数据；过期快照两次409，刷新中确认禁用。**52科目集合显示可确认但51个来源超API上限**，见F04 | 已测迟到旧预览与后续变更，未执行两份独立RSC响应严格反序完成 |
| V13-07 确认合并/精确撤销 | 失败 | 页面确认、真实事务、丢失回执、同命令重试与API重放；合并后通过另一页面改任务标题；页面撤销并再次丢回执、重试；13类引用逐项核对 | `merge-loss.js`、`merge-retry.js`、`undo-loss.js`、`undo-retry.js`、`merge-assert.ts`；`merge-runtime.log` 51项 | 引用迁移、去重、软归档、精确撤销、标题保留、幂等通过。事务/并发专项通过；**提交后丢响应被错误描述为未写入**，见F03 | 未穷举所有并发排列和所有后续编辑器；唯一冲突“AVAILABLE”列表准确性为静态发现 |
| V13-08 硬编码/示例隔离 | 失败 | 空账户统计0；自定义目标日期持久化；今日/复盘按真实2分钟与证据计数；核对路线悬浮日期；UTC/上海进程日期边界回归 | `roadmap-tooltip.js`、`date-regressions.test.ts`、`date-utc-typed.log`/`date-shanghai-typed.log`；来源审阅 | 未发现作者成绩或示例自动进入已检统计；**路线日期前移一天、检验到期归类及带时刻倒计时存在边界问题**，F05–F07 | 考纲证据UTC标签与旧接管影响日期仅静态检查，未穷尽所有日期消费者 |
| V13-09 完整个人学习旅程 | 通过 | 空库首次设置→自定义阶段/任务→开始专注→真实等待、暂停/继续/取消结束/刷新→收口→两张卡片→复盘→今日 | `closeout.js`、`evidence-cards.js`、`evidence-recovery.js`、`daily-review.js`、`journey-evidence.cjs`；`journey-database.json` | 1工作区、1任务DONE且实际2分钟、1有效session、2卡片、1复盘；两条证据回执；今日1段/2分钟/2证据/已闭环。复盘回执丢失重试未重复 | 本旅程是 FREE_STUDY；未重审v1.4–v2.0完整平台 |
| V13-10 桌面/手机/恢复 | 失败 | 1440/390 标准深色、320纯黑高对比；8入口共24次布局检查；Tab/Escape/抽屉关闭与返回草稿；重复点击、版本冲突、网络失败和丢回执 | `layout.js`、`keyboard-drawer.js`、`resource-unknown.js`、恢复场景与截图；实际查看截图 | 24处无文档横向溢出；主要提交/弹层可操作；抽屉键盘及草稿保留。**F01/F03错误恢复体验不满足要求** | 资料断网后重载触发beforeunload，独立恢复步骤保存成功；未做完整屏幕阅读器、所有输入法或每种主题×尺寸全排列；布局测量与截图不代表全部可访问性通过 |

## 已确认问题与修复建议（未实施）

### F01：归档分组后新建科目仍提交旧 groupId

- 账号/配置：journey，个人模式，390px；同页新建区选“方法研究库”。
- 最小复现：选该组→填写科目名→在管理区归档该组→等待归档完成→添加科目。
- 预期：清除失效选择或明确阻止提交。实际下拉框显示“不分组”、DOM value为空，但请求 groupId 仍为已归档组，返回404 `SUBJECT_GROUP_NOT_FOUND`；输入保留。
- 根因：`apps/web/components/workspace-subject-manager.tsx:76` 的状态未随组失效清空；`:102` 仍提交，`:415`/`:420` 的选项已只剩活动组；服务 `apps/web/lib/study/exam-workspace-service.ts:977` 正确拒绝。
- 影响：同页归档后继续创建或更改分组的用户；未发现越权或错误归属落库。
- 建议：同步失效选择并核对提交快照；增加“选组→归档→新增”浏览器回归。证据 `stale-group.js` 对应本次结果。

### F02：归档保留历史，却从部分历史统计中排除

- 账号/配置：journey，真实2分钟学习完成并复盘。
- 最小复现：打开/focus记2m、1次→归档科学推理→重新进/focus、今日、复盘。
- 实际：/focus变0m、0次；今日总投入仍2分、有效1段，但占比图变“共0科/今日尚无有效学习记录”；复盘正确保留2分钟与2证据。恢复后记录仍在。
- 根因：`apps/web/lib/study/study-query-service.ts:50`/`:60` 给历史session加活动科目过滤；今日 `action-center-service.ts:119`、`:235`、`:257` 用活动科目生成计时选择摘要，`apps/web/components/action-center-today-support.tsx:71` 又复用其绘制历史占比图。
- 影响：归档当日或近周学过的科目后，历史指标与页面相互矛盾。
- 建议：历史统计与可启动科目列表分开；继续禁止启动归档科目，不直接放开选择器的过滤。契约见 `docs/modules/exam-workspace.md:28`。证据 `archive-history.js`；真实非零排期另在 `review-lifecycle.js` 验证1次暂停/1次恢复。

### F03：提交成功但响应丢失，被页面判断为未写入或输入错误

- 账号/配置：templates的合并/撤销，journey的新建科目；真实本地HTTP，Playwright在 `route.fetch()` 完成后 `route.abort()`。
- 最小复现：确认合并或撤销→等服务事务完成→只丢弃响应；或同法新增科目。
- 实际：合并/撤销页面显示“未写入任何部分结果”，数据库13类引用证明已经完成；新科目返回201后页面提示“添加科目失败，请检查名称和内部标识”，刷新记录存在。合并/撤销同key重试保持同operationId、同结果，未重复迁移。
- 根因：`apps/web/lib/api/client.ts:72` 吞网络异常为status0；组件走普通失败分支，`workspace-subject-manager-sections.tsx:293`/`:303` 给出确定性无写入结论；新建路径 `workspace-subject-manager.tsx:109` 回落输入错误文案。
- 影响：网络不稳定时误导用户对持久化事实和重试方式的判断；本次未见事务损坏。
- 建议：区分结果未知与确定拒绝，保留原命令并提供核对/重试；普通新增也须正确说明结果不确定。证据 `merged-after-loss.log`、`merge-retry.js`、`undo-loss.js`、`undone-assert.log`、`add-response-loss.js`。

### F04：52个重复科目无法走完现有合并流程

- 账号/配置：merge；本批专属库内52个同名普通科目的合成边界夹具，未把直接造夹具计为页面创建成功。
- 最小复现：/settings/exams→一个52科目重复集合→可用的合并按钮→确认。
- 实际：提交51个来源，400 `INVALID_REQUEST` / `sourceSubjectIds <=50`。确认按钮未说明容量限制。
- 根因：`packages/core/src/subject-duplicates.ts:44` 集合不限制数量；`workspace-subject-manager.tsx:250` 提交全部来源；`subject-merge-command.ts:5` 上限50，而 `subject-merge-service.ts:254` 要求完整集合，无法拆小批次。
- 影响：大同名集合的重复处理入口不可用；本次拒绝发生在schema层，没有迁移。
- 建议：明确产品上限及超限处理策略，统一预览、按钮、schema和事务集合规则；不要只提高API上限而不评估事务规模。证据 `capacity-fixture.json`、`merge-capacity.js`。

### F05：路线甘特悬浮标签前移一天

- 账号/配置：journey；Web UTC，浏览器上海；通过表单创建2026-10-06至2026-11-05阶段。
- 复现：阶段页显示10/6–11/5→路线页悬浮同阶段。
- 实际 title 为“自定义研究阶段 (10/05 ~ 11/04, 进度: 5%)”。
- 根因：`apps/web/components/roadmap/roadmap-gantt-utils.ts:45` 使用宿主 getMonth/getDate；SSR消费者 `roadmap-timeline-gantt.tsx:133`。里程碑同族还有 `:205` 直接截ISO日期的问题，本轮未单独建里程碑复现。
- 影响：UTC部署下日期标签与用户表单不一致；浏览器改为上海并不能修复服务器已生成的字符串。
- 建议：使用统一上海日期格式化器，增加跨进程时区测试。证据 `roadmap-tooltip.js` 与 UTC typed 回归失败。

### F06：检验队列日期边界归类错误（函数执行复现，非浏览器复现）

- 输入/配置：完整、合法的 DRAFT 合成复测DTO（已通过专用tsc）；now=`2026-10-06T06:00Z`，UTC及上海两个独立进程。
- 复现：把scheduledAt设为上海今日零点和次日零点，调用真实 `buildPendingTestQueue`。
- 实际：UTC将今日零点判逾期；UTC和上海都把次日零点判今日到期。
- 根因：`apps/web/components/test/test-support.ts:533` 使用宿主自然日，`:551` 使用闭区间 `<= todayEnd`；实际 `/test` 页面调用该函数。
- 建议：使用上海学习日半开区间。证据 `date-regressions.test.ts` / `date-utc-typed.log` / `date-shanghai-typed.log`；未声称浏览器中创建复测复现。

### F07：带非零时刻的考试自然日倒计时多一天（函数执行复现）

- 输入/配置：当日上海09:00考试、当日14:00观察；UTC/上海均得到1，按剩余自然日预期0。
- 根因：`apps/web/lib/study/date.ts:47` 从今日零点对原始target差值ceil，未归一目标自然日。`schemas.ts:324`允许ISO时刻；模拟API/历史记录可进入该路径。
- 影响边界：当前日期表单生成上海零点，不能称该表单必现；应先统一API/历史带时刻记录的产品语义。
- 建议：确认字段按自然日还是时刻计量，再统一算法与契约。证据为真实函数测试，不是浏览器或模拟考试API写入验收。

## 静态发现、未提供能力与覆盖缺口

- 静态发现：`apps/web/lib/study/syllabus-service.ts:1721` 的UTC日期标签会影响上海凌晨证据来源；`exam-workspace-service.ts:668` 接管影响日期计数也用UTC。没有在本轮浏览器重现，留待定向验证。
- 静态发现：`subject-merge-undo-service.ts:104` 的可撤销列表没有执行路径才检查的全部活动计时/唯一冲突条件，可能先显示AVAILABLE再拒绝。事务拒绝已有专项验证，列表准确性未运行验证。
- 未提供：资料分类筛选和用户数据模板来源版本追踪。v1.3规划要求的是共享分类目录及版本化模板目录，未证明这两项属于必需新功能，故单独列出而不扩大失败范围。
- 未执行：真实文件上传/附件落盘、两份独立RSC响应严格反序、所有并发交错、全部历史接管排列、完整屏幕阅读器和输入法矩阵。前者受本批“共享uploads不写入”边界限制；没有用外链分类通过代替文件路径通过。
- 生产、Release、v1.4–v2.0全量RBAC/数据生命周期/后台消费者均不在本轮验收声明内。

## 执行命令与证据层次

| 命令/运行 | 结果及数量 | 证明边界 |
|---|---|---|
| `pnpm check` | 通过；包测试1422/1422，失败0/跳过0；Core190、Web1088、DB49、Storage43、Auth20、AI25、Config7；根额外selftest及类型/lint/Prisma/build均完成 | 含纯规则、schema、mock、源码正则和静态渲染；不是1422次数据库/浏览器测试。构建不等于功能通过 |
| `pnpm ops:v13:subject-merge:typecheck` | 通过 | 专项类型检查 |
| `pnpm exec tsx --test scripts/quality/v13-subject-merge-isolation.test.ts` | 1通过/0失败/0跳过 | 隔离输入规则 |
| 两个新库 `pnpm exec prisma migrate deploy` | 两次成功，各55条；ledger/checksum逐条匹配 | 仅新合成库 |
| 精确库环境下 `pnpm ops:v13:subject-merge:runtime:selftest` | 51通过/0失败 | 真PostgreSQL事务、13类引用、回滚/幂等/过期/漂移/真实锁等待并发/关系矩阵；每组reset有物理清空，不是只读 |
| `node guard-probe.cjs` | 2个负向通过，子运行器各退出1且清空前拒绝，记录数未变；marker已恢复 | 新专属库缺失/错误归属标记 |
| `merge-assert.ts preview-before / preview-after / merged / undone` | 4次通过 | 预览无迁移；真实迁移/撤销13类图与去重；保留合并后标题 |
| `node journey-evidence.cjs` | 最终通过 | 实际页面创建结果的只读一致性断言；早期字段名错误是检查脚本问题，修正为当前schema；证据账本由 `final-evidence.cjs` 查询，保存在 `database-final.json`另见 `final-evidence.cjs` / `database-final.json` |
| UTC、上海分别执行 `date-regressions.test.ts` | UTC 0通过/4失败；上海2通过/2失败；合计2通过/6失败/0跳过 | 最终 typed 日志记录TZ和Intl实际时区；完整合法DTO通过专用类型检查后，4个场景在2个进程下重跑；不改产品以迎合断言。初次不完整PLANNED夹具的旧日志保留但不作为最终证据 |
| `pnpm dev:test:refresh -- --slot 1 ... --json`；latest/doctor/dry-run | 刷新及健康身份核验成功 | 本次槽1，非旧实例证明当前代码 |
| `pnpm dev:test:selftest`、`pnpm dev:test:typecheck` | 均通过 | 管理器规则与类型；不重复计作产品功能 |
| Playwright CLI `browser.cjs <场景脚本>` | browser.cjs共80次调用，66次返回结果、13次工具错误、1次因beforeunload中断未返回结果；均保留原始日志与后续恢复，不能把返回结果条数当功能通过数量 | 真实Chromium页面填写、点击、提交；明确标出的page.evaluate为API负测/重放，localStorage为合成历史草稿注入 |
| `git diff --check` | 通过 | 差异格式，不证明产品正确 |

完整命令日志见 `commands.jsonl`、`check.log`、`merge-runtime.log`；UI步骤见 `browser-actions.log` 和 `scenario-index.json`。日期初次夹具使用未定义的PLANNED状态且缺少字段；独立复核后改为完整DRAFT DTO，专用tsc通过，并保留旧日志、生成带实际TZ元数据的新日志重跑，失败结论不变。成功执行器结果也可能记录产品失败（如404/400），因此没有把“脚本退出0”统一计为通过。

资料筛选初次只等待networkidle，读取了旧列表；最终改为等待URL和SSR结果数量，9/0/10条全部匹配，证据为 `resource-filter-settled.js`。前一份9/9/9不能当作筛选正确或错误的证据。工具问题包括：把页面标题当精确标题、未展开归档/分组折叠区、移动端快捷键文案不同、sr-only radio 应点击可见标签、成功导航后读取旧Response、登录状态下/login重定向、排序刷新触发正确的版本冲突。均检查当前UI后恢复，没有force点击、跳过断言或修改产品规则。`merge-loss.js` 在成功采集错误提示后等待已关闭弹窗超时，随后本次页面readback、图断言和幂等重试补齐了结果。

服务器在频繁切页/丢回执测试期间记录 `The destination stream closed early`；没有将此直接判为数据写失败。正常进入今日并等待networkidle的补充检查返回200、浏览器pageerror为空，随后服务器日志为空。该补充不证明所有流关闭日志的独立根因已穷尽。

## 保留与收尾

- 保留本次槽1、两个新库、数据库容器/卷、合成账号、私有凭据与失败现场；未清空旅程库。专项库仅由获准运行器重置其自身夹具，末态保留，归属marker恢复。
- 槽2/3和旧数据库/卷未修改；没有创建额外长期Web容器或运行临时worker。普通测试池刷新按其正式流程替换槽1旧Web实例。
- 本次脚本仍可进行高风险测试，不能因保留在目录中自动获得下一轮执行授权。重新运行fixture会拒绝已有资源；不要把旅程库交给TRUNCATE专项。
- 保留journey验收浏览器在今日页；其余本批浏览器会话已关闭，实例仍可继续手工检查。账号密码不写入报告；若需要本机登录，使用已登录的验收浏览器。

## v1.3仍需处理清单

1. **数据一致性/事实判断：**修正合并、撤销及普通保存“结果未知”的提示与核对流程；统一归档历史统计。专项未发现引用半迁移、撤销覆盖无关标题或重复命令重复迁移，但不将其外推到全部并发。
2. **学习闭环阻断：**本次主旅程无阻断；保留真实空库与网络恢复回归作为后续验收。
3. **普通功能：**处理52科目集合上限矛盾；修复归档分组后的残留选择；统一路线/检验/考试日期语义与算法。
4. **交互体验：**补充相应手机/键盘失败恢复回归，避免UI显示“不分组”却提交旧ID；审核AVAILABLE撤销预览的准确性。
5. **工程验证缺口：**把本次失败场景纳入真正的跨层回归；区分现有源码正则测试与真实数据库/浏览器；补验证考纲凌晨标签、严格乱序、历史接管和文件上传分类路径。

没有给出完成百分比；本轮测试通过的流程、已确认失败、静态发现及未验证范围按上述证据分别成立。
