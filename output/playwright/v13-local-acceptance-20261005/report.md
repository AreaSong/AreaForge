# v1.3「个人版完全动态化」本地功能验收

**结论：不通过。主要功能已经接通并可实际使用，但本次确认 7 组问题；仍有明确列出的边界覆盖缺口，整体验收状态为 partial，不能宣布 v1.3 全面验收完成。**

本次包含源码调用链审阅、新建隔离数据库、55 条 migration 实际部署、production-build 测试池刷新、真实浏览器创建/编辑/确认、实际计时、针对性自动化、数据库读回、失败复现和独立只读复核。未修改产品业务逻辑，未发布或操作生产。

## 1. 当前源码与测试环境

| 项目 | 本次事实 |
|---|---|
| 需求来源 | `workflow/versions/v1.3-v2.0-platform-evolution.md` 的 v1.3 范围与验收条款；旧完成记录只作线索 |
| 分支 | `codex/v13-learning-loop-hardening` |
| 开始 HEAD | `9302ed86858dcac07d2ec6b9eeca314cfeebdf0d`，包含原有未提交修改；完整状态与逐文件哈希见 `baseline.json` |
| 最终 HEAD | `a0ea85c8dd4423bf6372de731bea523f720f8f2e`。执行期间发生外部提交，包含原有修改及部分本次证据；本代理未执行 stage/commit/push |
| 产品源码指纹 | `sha256:3338fbdd3b6b3dc7cb74370c821d178428dabe10c125ffd35a3445f921eb48d8`，开始、外部提交后和收尾一致；原有文件内容均未被本次改写，见 `final-source-state.json` |
| 本次最新槽位 | **槽 1 / 43171 / http://127.0.0.1:43171**，本次实际刷新两次：首次部署与环境重启后的重新绑定 |
| 最终 build ID | `sha256:db9e75fe32a96ba8dc6cd0063f41c64831abcb246b76628e1429f097a97697f1`；health verified，HEAD/指纹与最终实例匹配 |
| APP_VERSION | `1.2.0`，来自当前 package metadata；本次验收的是当前代码中的 v1.3 规划能力，不代表已发布 v1.3 |
| fixture / 运行配置 | 普通测试池正式入口，fixtureId=null；显式绑定本次新合成库。`AUTH_MULTI_USER_ENABLED=false`、`AUTH_RBAC_ENABLED=false`、`AI_ENABLED=false`；SMTP 未配置，未运行真实 AI/邮件或后台消费者 |
| 数据库 | 本次专属 `areaforge-v13-local-20261005-db` / 同名 `-data` 卷，PostgreSQL 17.11；旅程库 `areaforge_test_v13journey_20261005_current`；专项库 `areaforge_test_v13subjectmerge_20261005_current` |
| 数据库端口 | 初始 32769；Docker 重启后动态映射变为 32768，已重新核验同容器/卷并刷新 Web 绑定；没有重建、清空或恢复旅程库 |
| 迁移 | 两个新库各部署当前实际 **55 条**，旅程库最终再次确认 55 条完成 |
| 合成账户 | `v13-current-journey`：无模板主旅程；`v13-current-templates`：模板/分类/合并；`v13-current-emptyreview`：空态保护；`v13-current-longname`：预留未使用。均为个人 Workspace owner，不是真实用户 |
| 文件边界 | 普通池挂载共享 uploads volume；本次仅使用外链资料，没有向共享 uploads 写入、移动或删除文件 |
| 工具 | Node25.1.0 / pnpm11.7.0 / Docker29.4.0 / 已安装的 Playwright CLI；未升级依赖或安装系统工具 |

用户已明确批准本次新容器/卷、两个新库迁移、合成账号、槽 1 刷新、真实合并/撤销/并发和独立专项库 reset。专项运行器有 `TRUNCATE ... CASCADE`，只连接独立专项库；旅程库没有被该运行器清空。运行器输出的 `physicalDeleteAttempted:false` 不代表 fixture 没有清空数据，报告不采用这一宽泛表述。

## 2. V13-01 至 V13-10 验收表

下表的“通过”只对应明确操作与覆盖范围；源码、mock、数据库专项、浏览器证据分开标注。F1–F7 的复现和根因见后文。

| 项目 | 状态 | 实际操作与自动化 | 预期 / 实际 | 证据与剩余缺口 |
|---|---|---|---|---|
| **V13-01 空白首次设置** | **失败** | 新库初始业务表为零；页面不选模板，创建2分组3科目，改科目名称与分组，刷新草稿，确认创建；注入成功回执丢失并原样重试；空输入/重名/121字输入测试 | 普通设置贯通，重试201返回同一工作区，库内没有重复工作区/组/科目或408数据。超长输入进入确认后400，仅显示机器码 **F6** | `empty-baseline.json`、`setup*.js`、`templates.js`、`database-evidence.json`；新增边界测试0/5通过。未穷尽所有非法字符组合 |
| **V13-02 科目与分组管理** | **失败** | 手机390px新增、改名/分组、长名称、上移、归档/恢复；新增/排序/归档/恢复分组；真实活动session归档拒绝；320px最后科目和全部分组边界；双标签同时改分组 | 正常管理持久化；活动计时/最后科目均409保护；归档组内3科目变未分组，恢复不自动重挂符合提示。分组冲突重试缺少新值核对，覆盖另一标签名称 **F7** | `manage-*.js`、`subject-archive.js`、`group-*.js`、`empty-boundaries.js`；科目编辑发现版本变化会保留输入并要求显式核对，属正确保护 |
| **V13-03 408去特殊化** | **通过** | 无模板自定义科目完成计时/收口/卡片/复盘；另一账号选择408，改名为“可编辑算法结构”，创建任务并完成收口/证据；定向追踪408/legacyCode/模板和showcase消费者 | 自定义与模板科目使用同一业务路径，模板数据写成普通Subject且legacyCode=null；所检路径未发现408业务特判 | `exam-templates.ts`、`subject-serializer.ts`、`templates.js`、`closeout.js`、`evidence-cards.js`。非全仓所有未来消费者的形式化去特殊化证明 |
| **V13-04 通用模板** | **通过** | 页面显示两套考试目录及版本；选择/取消/切换，修改复制行；确认前查库仍无模板工作区；阶段目录六项可见，载入系统强化模板改名称/目标后创建 | 取消只清模板标记并保留已编辑行符合页面明示；模板预览不生成业务记录。阶段模板确实填表并创建，不只是卡片 | `template-submit.js`、`task-types.js`；模板阶段提交前0、提交后201。六个阶段模板未逐一重复完整创建，其他模板内容由Core目录测试覆盖 |
| **V13-05 任务类型/资料分类** | **失败（入口）** | 浏览器逐一创建5种任务、8类外链资料；编辑任务和资料类别；focus历史任务原类型编辑；未知历史类型保留输入并重选成功；非法新建类型/资料分类400 | 共享闭集、显示与保存贯通；新建入口软导航不打开抽屉 **F3**，硬刷新可继续。资料分类存储为受控枚举；系统状态未开放CRUD | `task-types.js`、`resource-types.js`、`legacy-types.js`、`legacy-negative.js`、`drawer-regression.js`。现有列表无任务类型/资料分类专用筛选，原版本范围未明确要求新增该筛选；未上传文件体 |
| **V13-06 重复识别/预览** | **通过（限定覆盖）** | UI创建重复科目，给其准备显式合成引用图；真实页面列出13类15条来源引用和54条总明细；修改引用后旧预览409；关闭重开；暂扣真实RSC刷新响应，再新增引用后提交迟到预览 | 引用类别/数量与fixture相符；刷新未完成时入口禁用，迟到快照再次409，没有执行迁移；preview前后原映射只读断言通过 | `merge-browser-fixture.ts`、`merge-stale.js`、`preview-late-response.js`；结构冲突/活动session由21组数据库专项覆盖。没有执行两个同时RSC刷新倒序完成的完整矩阵，不将“迟到响应”混称该矩阵 |
| **V13-07 确认合并/精确撤销** | **失败** | 手机页面确认→真实API→事务；同命令重放；13类引用逐ID验证；浏览器修改任务标题后UI撤销；独立库21组事务/冲突/并发；额外审计损坏注入 | 正常合并/撤销各200，重放同operation；来源软归档/恢复、去重链接恢复、任务新标题保留。合法结构但缺项的审计映射仍能撤销 **F2** | `merge-confirm.js`、`merge-undo.js`、`merge-browser-assert.log`、`merge-runtime.log`、`merge-regressions.json`。未执行双undo竞争、全消费者并发；浏览器图校验不证明全部非映射对象或所有副作用 |
| **V13-08 硬编码/示例隔离** | **失败** | 定向沿模板、showcase、兼容编码、workspace日期、学习日与统计来源；实际空账户0统计、自定义账户27分钟、模板账户记录读回 | 没有把登录showcase/未确认模板计入主旅程；发现考试侧栏日期早一天 **F4**、今日与复盘证据数口径不同 **F5** | `database-evidence.json`、`daily-review.js`、`evidence-reload.js`、日期截图；不是以关键词检索认领全仓清查通过。跨午夜复盘另列静态风险 |
| **V13-09 完整个人旅程** | **失败（恢复与显示）** | 真空无模板设置→自定义阶段任务→实际26分钟→收口任务DONE；环境中断后原证据入口不可恢复，另实际1分钟继续证据接力→2卡片→每日复盘→今日；回执丢失重试与库读回 | 所有业务步骤可提交并持久化；最终27分钟/2段/任务1/1/复盘1，日复盘最低行动仅1条。不是无故障完整通过：原证据恢复 **F1**，证据数量显示 **F5** | `closeout.js`、`evidence-cards.js`、`daily-review.js`、`database-evidence.json`。26分钟主session在环境中断前完成；没有改库/回填时间伪造计时；第二段确实经过68秒 |
| **V13-10 桌面手机/失败恢复** | **失败** | 标准深色1440/390px、高对比320px，7页面×3配置=21检查；真实手机科目/合并/撤销；空态/长文/禁用；Escape关闭确认框；网络失败、重复重试、关闭重开和刷新 | 无横向溢出；主要已检控件可操作。F1/F3/F6/F7仍影响恢复与反馈；语言实际为zh-CN，两套主题通过页面设置切换 | `layout.js`、`empty-boundaries.js`、`today-settled.png`、`contrast-settled.png`。未做全量键盘/读屏、真实手机硬件、全部页面/主题组合或双RSC倒序矩阵 |

## 3. 已确认问题与最小复现

共同配置：本机合成资源、个人Workspace owner、AUTH_MULTI_USER/RBAC=false、AI=false、无SMTP。下列建议均未实施。

### F1 — P1：证据接力刷新后不能恢复

- 账号：templates；journey在环境中断后也出现同类结果。
- 最小复现：完成一次专注并保存收口 → 创建2张卡片 → 在第三张标题中输入文本 → 刷新 `/focus`。
- 预期：恢复尚未显式结束的证据接力和表单草稿。`docs/ux/focus-timer.md:57` 明确承诺此行为。
- 实际：回到“今天先学什么？”，原已完成session的证据接力无正常UI入口。已保存两张卡片仍存在；没有证据证明草稿被物理删除，问题是流程/草稿不可达。
- 根因：[focus/page.tsx](/Users/as/Ai-Project/project/AreaForge/apps/web/app/(app)/focus/page.tsx:44)仅为active session挂载客户端；[session-query-service.ts](/Users/as/Ai-Project/project/AreaForge/apps/web/lib/study/session-query-service.ts:27)排除COMPLETED；[focus-session-effects.ts](/Users/as/Ai-Project/project/AreaForge/apps/web/components/focus-session-effects.ts:83)的恢复逻辑因此不可执行。任务历史链接也未携带sessionId。
- 影响：核心学习闭环中的刷新、重新进入及恢复路径。
- 建议范围：增加受所有权校验的“尚未结束证据流程”恢复入口，接通既有阶段标记与草稿恢复；补刷新/离开重入/登录恢复浏览器回归。
- 证据：`evidence-reload.js`、`browser-results.json`对应结果、`evidence-reload-lost.png`。

### F2 — P2：损坏审计映射仍被当作可撤销

- 账号/环境：独立专项库的合成owner，不是浏览器可直接实施的攻击场景。
- 最小复现：合法合并含任务的来源科目 → 故障注入仅把审计 `sourceMapping.studyTasks` 改成空数组，保持原scopeHash → 查询最近操作 → 撤销。
- 预期：按 `docs/modules/exam-workspace.md:23` 的审计损坏条款拒绝并整体回滚。
- 实际：列表AVAILABLE，撤销成功；来源恢复活动，但被遗漏任务仍在目标。
- 根因：[subject-merge-undo-service.ts](/Users/as/Ai-Project/project/AreaForge/apps/web/lib/study/subject-merge-undo-service.ts:272)只检查hash非空，不用[scope hash算法](/Users/as/Ai-Project/project/AreaForge/apps/web/lib/study/subject-merge-support.ts:64)重算；撤销按删减映射执行。
- 影响：审计损坏后的恢复完整性和成功回执可信度；**未证明外部越权或可远程篡改审计**。
- 建议范围：解析时验证映射与scopeHash绑定，损坏记录不可自动撤销；增加结构合法但内容缺项/变更的故障fixture。
- 证据：`merge-regressions.ts`、`merge-regressions.json`第二项、独立只读复核。

### F3 — P2：两处新建入口只改URL，不打开表单

- 账号：journey、templates，标准主题桌面。
- 最小复现：先进入 `/roadmap/allocation`，点击页头“新建投入”；或进入 `/knowledge/resources`，点击“添加学习资料”。
- 预期：打开创建抽屉。实际：query已改变，抽屉仍关；硬刷新同一URL后抽屉出现，创建API本身正常。
- 根因：[plan-rolling-client.tsx](/Users/as/Ai-Project/project/AreaForge/apps/web/components/plan-rolling-client.tsx:73)和[use-study-resource-draft.ts](/Users/as/Ai-Project/project/AreaForge/apps/web/components/use-study-resource-draft.ts:34)只在useState初始化读取创建参数，没有同步同路由query变更。
- 影响：两处明显创建入口，普通用户可能以为按钮无效；存在刷新绕行。
- 建议范围：让创建意图与客户端导航状态同步，保留已有草稿/关闭语义；补两处软导航回归，不修改业务API。
- 证据：`drawer-regression.js`两个真实复现均softNavigationOpened=false、reloadOpened=true；对应截图。

### F4 — P2：考试侧栏日期显示早一天

- 账号：journey；目标日输入 `2027-12-18`。
- 最小复现：首次设置填写该日期并保存 → 重进考试与科目。
- 预期：编辑框与侧栏都显示12月18日。实际：输入框18日、侧栏17日；数据库 `2027-12-17 16:00:00` 为正确的上海18日零点，**不是数据库日期被改错**。
- 根因：[workspace-settings-sidebar.tsx](/Users/as/Ai-Project/project/AreaForge/apps/web/components/workspace-settings-sidebar.tsx:59)直接对UTC ISO执行slice(0,10)。
- 影响：考试目标摘要及用户对保存结果的理解。
- 建议范围：复用已有上海日期格式化函数，覆盖日期字段生产者/展示消费者。
- 证据：`manage-subjects.js`、`exam-date-disagreement.png`及原始SQL文本日期。

### F5 — P2：今日与复盘的“证据”不是同一量纲

- 账号：journey与templates都复现。
- 最小复现：同一完成session创建并关联两张知识卡片 → 看证据接力、今日、每日复盘。
- 预期：同名“条证据”指标有一致含义，或明确说明不同口径。
- 实际：接力2条、复盘2项、今日1条；两张实体和关联均存在，不是数据丢失。
- 根因：[action-center-service.ts](/Users/as/Ai-Project/project/AreaForge/apps/web/lib/study/action-center-service.ts:462)汇总session的producedNote/producedMistake布尔标记，页面却标“条证据”；复盘统计实际有效回执。
- 影响：今日闭环与复盘的反馈一致性。
- 建议范围：明确指标量纲后统一展示或重命名。`docs/ux/focus-timer.md:72`要求保留历史产出标记，不能为了归档后的实体数量而清零这些标记。
- 证据：`evidence-reload.js`、`daily-review.js`及`database-evidence.json`。

### F6 — P2：首次设置越界输入仅返回机器码

- 账号：templates实际浏览器；另有无数据库纯函数测试。
- 最小复现：科目名填121字符 → 下一步 → 确认建立。
- 预期：确认前发现越界，并指出字段及恢复方法。
- 实际：允许进入确认；API400后只显示 `INVALID_REQUEST`；返回修改仍保留121字符。四种科目/分组名称或标识越界与错误映射，共5个新增断言失败。
- 根因：[first-use.ts](/Users/as/Ai-Project/project/AreaForge/apps/web/lib/workspace/first-use.ts:145)缺少API已有的120/80长度校验，[:267](/Users/as/Ai-Project/project/AreaForge/apps/web/lib/workspace/first-use.ts:267)原样返回未映射code；输入控件未限制长度。
- 影响：首次设置的输入契约与错误恢复体验；API仍正确拒绝非法写入，没有部分创建。
- 建议范围：统一共享长度约束及中文字段提示，保留草稿并补真实失败恢复检查。
- 证据：`first-use-boundary.test.ts/.log`、`templates.js`、`setup-invalid-request.png`。

### F7 — P2：分组改名冲突恢复缺少新值核对

- 账号：journey，同一owner两个真实标签页。
- 最小复现：A、B同时编辑“科学方法” → B保存名称B → A保存名称A收到409 → A再保存。
- 预期：展示新值并显式核对后，才允许用旧草稿覆盖；同页面科目编辑已有此保护。
- 实际：B200、A409、A重试200，最终名称A；A仍保留旧输入，没有科目编辑那样的“已核对”环节。
- 根因：[workspace-subject-manager-sections.tsx](/Users/as/Ai-Project/project/AreaForge/apps/web/components/workspace-subject-manager-sections.tsx:126)只保存编辑文字，未保存起始revision；[workspace-subject-manager.tsx](/Users/as/Ai-Project/project/AreaForge/apps/web/components/workspace-subject-manager.tsx:215)重试采用已吸收的新revision。
- 影响：并发编辑下用户不能充分辨识即将覆盖的修改；不是越权，也不是没有409保护。
- 建议范围：给分组编辑绑定基线与新值比较，复用科目冲突恢复交互。
- 证据：`group-conflict.js`、`browser-actions.log`的200/409/200及读回。日志中的createStatus=201曾是测试脚本占位值，已专门更正并排除，不用它证明分组创建HTTP状态；创建本身由页面与数据库确认。

## 4. 不应算作产品缺陷的结果

- **已撤回的一项错误断言**：合并后新建并完成的session不在原迁移映射内，撤销后仍保留目标科目符合“只恢复本次迁移”的契约。普通任务改科目也不迁移历史session。`merge-regressions.json`第一项确实观察到task/session科目不同，但原测试把未经确认的永久等式当作不变量；保留原日志，**不计入缺陷或数据损坏**。
- 最后一个活动科目归档409、活动计时科目归档409、未知新建类型400、group恢复不自动重挂科目，均为合理保护/明示契约。
- 无学习的账号可以保存每日复盘，今日同时显示“行动等待开始”和复盘“今日已闭环”。已实际观察，但未把“已完成复盘”认定为伪造学习；文案范围可后续澄清。
- 旧实例源码不匹配、测试执行器缺AUTH_SESSION_SECRET、错误字段/定位器、page.request未带当前浏览器会话、Fetch Response.status误当函数，均为工具/fixture问题。已定位后使用正确契约继续，不作为功能缺失。
- 初始截图捕获到入场动画，文字偏暗；已在动画结束态重新截图并视觉检查，见 `today-settled.png`、`contrast-settled.png`，不把过渡帧当主题缺陷。

## 5. 自动化命令、数量与证据类型

以下均为本次执行，日志在本目录；历史验收结果没有替代本次运行。

| 命令/执行入口 | 实际结果 | 证明范围 |
|---|---|---|
| `CI=true pnpm check` | **PASS**；Core190、Web1070、config7、storage43、auth20、ai25、db49，共1404包级测试，0失败/0跳过；另capacity fixture3/3；lint0 error/197 warning；类型、Prisma validate及production build通过 | 纯规则、mock、结构断言、工程门禁。Web测试中有源码正则/HTML断言，不等于浏览器 |
| `pnpm dev:test:selftest`、`pnpm dev:test:typecheck` | PASS；selftest未输出数字总数 | 池选择、锁与护栏、类型 |
| `pnpm ops:v13:subject-merge:typecheck` | PASS | 专项类型检查 |
| `pnpm exec tsx --test .../first-use-boundary.test.ts` | **FAIL：0通过/5失败/0跳过** | 首次设置真实纯函数边界，不是mock浏览器 |
| `node .../environment.cjs provision` 内两次 `pnpm exec prisma migrate deploy` | 两个新库各55条PASS | 实际PostgreSQL迁移；不覆盖真实历史生产数据升级 |
| `node .../environment.cjs refresh` → `pnpm dev:test:refresh -- --slot 1 ... --json` | 两次成功 | 真实production-build容器及运行身份 |
| `pnpm dev:test:refresh -- --slot 1 --dry-run --json`、doctor、latest | PASS；最终latest已更新 | dry-run不冒充部署，最终身份见latest/health |
| `node .../environment.cjs merge-runtime` | 首次配置缺失失败；补齐合成配置后 **21/21 PASS** | 实库guard、完整图/精确undo、活动session、权限/快照、唯一冲突、事务故障、过期/映射漂移及11组并发/阶段边界 |
| `node .../environment.cjs merge-extra` | 原始2个候选断言均FAIL；独立复核后 **1个确认产品缺陷、1个错误判据撤回** | 实库故障注入与65秒真实计时；原失败日志保留，不改成虚假全绿 |
| `merge-browser-assert before / merged / undone` | **3阶段PASS** | fixture13类映射逐ID、去重关系删除/恢复、来源归档、撤销标题保留。不是全数据库非干扰或全部副作用证明 |
| `browser.cjs <scenario.js>` 与 Playwright CLI实际操作 | 结构化日志43次调用：33次返回结果、10次工具/环境中断；另有直接CLI交互。这不是独立产品用例通过率 | 真实点击/填写/提交/回读、故障注入；逐场景结果见browser-results.json |
| `layout.js` | **21/21 无横向溢出** | 7页×标准1440/标准390/高对比320。另有静态帧视觉核验 |
| `drawer-regression.js` | **2/2 复现失败** | 两个软导航入口；硬刷新打开作为对照 |
| `preview-late-response.js` | PASS，刷新期禁用，前后两次旧快照均409 | 实际网络迟到响应；不是完整双RSC倒序矩阵 |
| 执行器语法、JSON解析、`git diff --check` | PASS | 证据/测试脚本静态完整性，不能替代功能测试 |

数据库审计读回：旅程workspace仅1、DailyReview仅1、DAILY_REVIEW_MINIMUM仅1；浏览器合并完成审计1、撤销审计1；旅程库活跃session最终0。专项fixture清空及直接准备的历史数据与UI成功路径分开记录。

## 6. 环境事件与未验证项

### 已处理的环境事件

发生过宿主机ENOSPC，随后Docker后端退出。未删除其他任务缓存、容器或卷；只读诊断后空间恢复，启动既有OrbStack并恢复本次DB/槽1。PostgreSQL从同卷完成WAL恢复，动态端口变化导致Web一度DatabaseNotReachable；查明端口变化后按正式refresh重建绑定。health、数据库记录及后续浏览器再次通过。health单独曾不能发现业务DB不可达，因此没有用health替代登录/提交验证。

外部提交改变了HEAD，但产品指纹未变；最终实例已绑定新HEAD。原有源码与旧证据文件字节均保留。本代理只新增/修改当前证据目录和标准命令生成产物，未修改产品代码。

### 仍未覆盖，不能列为通过

1. 两个并发RSC刷新真正倒序完成、所有页面/弹层的全部网络乱序组合；已做单响应迟到与二次快照拒绝。
2. 双undo、merge与undo相互竞争、全部业务消费者并发、真实进程强杀下的科目合并；现有专项使用事务故障注入和真实排队并发，不能称为进程强杀矩阵。
3. 上海午夜前打开新复盘、午夜后提交：静态候选为页面绑定显示日而POST使用提交时new Date，见 `daily-review-page.tsx:37`、`review-form.tsx:118,141`、`daily-review-service.ts:86`。未实际跨午夜或注入时钟验证，**不是已复现缺陷**。
4. 全量硬编码清查、所有六个阶段模板分别创建、实际手机硬件/完整读屏和键盘矩阵、全部页面/主题/文字比例组合。
5. 上传文件体、真实AI/SMTP、生产、Release及v1.4–v2.0全域能力均未验证；这些不由本次局部结果推导通过。

没有需要新权限才能继续的当前阻塞；用户本次资源包已执行。以上是覆盖边界，不是借用“阻塞”来认领完整完成。

## 7. 资源与交付

- 保留本次槽1、专用PostgreSQL容器/卷、两个数据库、合成记录及失败现场，便于继续检查。主旅程浏览器已回到标准深色桌面今日页，其他具名验收浏览器仍可查看合成资料。
- 槽2/3和旧库/卷均未删除。外部Docker退出影响过旧容器运行状态，本次只恢复自有DB和槽1，没有借此启动/清理其他专项。
- 临时执行器没有后台持续worker；专项命令已结束。私有合成登录材料保持私有权限，不打印密码、token或数据库连接串。没有遗留新增长期Web容器。
- 日志主入口：`browser-actions.log`、`browser-results.json`、`database-evidence.json`、`merge-runtime.log`、`merge-regressions.json`、`merge-browser-assert.log`、`check.log`、`latest.txt`、`health.json`。
- 静态代码审阅由三个限定只读子代理完成，合并语义与学习恢复又做了独立复核。复核纠正了一个错误断言，没有替代真实测试。

## 8. v1.3仍需处理清单

1. **数据一致性/恢复可信度**：F2 审计映射完整性；补结构合法但内容损坏的拒绝。未发现已证实越权路径。
2. **阻断学习闭环恢复**：F1 证据接力刷新/重新进入恢复；覆盖真实草稿和已保存证据回执。
3. **普通功能**：F3 两处新建入口；F4 日期显示；F5 证据指标量纲；F7 分组并发编辑的新值核对。
4. **交互体验**：F6 首次设置字段边界与中文错误提示；继续补键盘/读屏及异常恢复覆盖。
5. **工程验证缺口**：跨午夜复盘、完整响应倒序、双undo/跨消费者并发与真实强杀；修复后按受影响范围重跑，再申请完整本地验收。

本次没有修复业务、提交、发布或生产操作。主要能力“可以用”与“通过完整v1.3验收”是不同结论：前者已有大量实操证据，后者目前不成立。
