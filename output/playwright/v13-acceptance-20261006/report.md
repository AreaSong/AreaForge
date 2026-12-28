# AreaForge v1.3 本地功能验收报告

日期：2026-10-06（Asia/Shanghai）。本次为功能验收与诊断，不包含产品修复。

## 结论

**已检范围存在3项产品问题，因此 v1.3 本地功能验收不通过。** 自定义个人学习主链和真实科目合并/撤销主链已贯通。本次没有发现阻断该学习旅程的数据一致性问题，也没有据此声明整个仓库无安全问题。

已完成空白合成环境、实际浏览器提交、55条迁移核对、真实数据库事务/并发专项、失败复现与根因定位。仍有明确覆盖边界：并未穷尽所有浏览器、跨午夜时区、所有模板字段组合、所有双刷新逆序组合及25分钟最低行动达标路径；这些不能写成通过。没有生产、真实用户、AI/SMTP外呼、上传文件或发布验证。

本次不使用旧截图/旧完成记录认领通过，不估算完成百分比。下面的“通过”仅指该行实际列明的验收范围。

## 当前代码和环境身份

| 项目 | 本次事实 |
|---|---|
| 分支 / HEAD | `codex/v13-learning-loop-hardening` / `a0ea85c8dd4423bf6372de731bea523f720f8f2e` |
| 产品源码指纹 | `sha256:bffe399c2d9da35177e2845f5ed79084d0327a1044519d614048125738f0b3c6` |
| 本次刷新 | **已刷新槽1**，`areaforge-dev-test-1`，端口43171，http://127.0.0.1:43171 |
| Build identity | `sha256:385c46c80c59a01b83058e8c8f0f5275998d056d0941142663dfb15e90803d67`，health verified，与容器标签一致 |
| 旅程数据库 | `areaforge_test_v13journey_20261006_acceptance` |
| 事务专项数据库 | `areaforge_test_v13subjectmerge_20261006_acceptance`，精确库名及仓库归属marker绑定 |
| 迁移 | 两新库分别部署当前55条canonical migration；旅程库55条checksum与SQL逐条一致，无数量/内容漂移 |
| 数据起点 | 旅程库workspace/subject/task/session/stage全部为0，只准备5个合成账户；未使用预设业务seed |
| 身份 / 开关 | 本人个人Owner场景；`AUTH_MULTI_USER_ENABLED=false`、`AUTH_RBAC_ENABLED=false`；AI和SMTP关闭 |
| 文件 | 普通测试池既有uploads挂载未做文件操作；本次资料均使用不会被打开的 `example.test` 外链 |
| 工具 | Docker 29.4.0、Node 25.1.0、pnpm 11.7.0、已安装Playwright CLI；未安装系统工具或升级依赖 |
| 授权 | 用户在本对话明确“我全体授权，你进行检验”，覆盖此前展示的两库、55条迁移、槽1、合成fixture、合并/撤销和专项写入包 |

进入任务时已有大量 staged/unstaged/untracked 修改，见 `source-baseline.json`。本次检验这些实际内容，没有覆盖、撤销或提交他人修改。期间另有既有文件从unstaged变为staged；HEAD及产品源码指纹保持不变，因此没有混用不同产品源码的浏览器证据。本次自身文件均在本目录，不改产品代码。

槽2（DATA-EXPORT）、槽3（STORAGE）及所有旧数据库、卷、证据保留。新库复用已核验的本地PostgreSQL容器 `areaforge-v13-local-20261005-db`，不增加长期Web容器。

## 证据索引与分级

- `source-baseline.json`、`source-final.txt`、`latest.txt`、`health.json`：源码、池和运行身份。
- `empty-baseline.json`、`migration-0.log`、`migration-1.log`：空库与迁移。
- `browser-actions.log`：本次实际CLI交互和错误现场；`browser-results.jsonl`：34份完成的结构化浏览器脚本结果，包含成功检查、预期拒绝和真实问题复现，**不能写成34项全通过**。
- `database-evidence.json`：最终只读SQL、账户计数、任务/计时/卡片/复盘/CheckIn、分组、审计、资料和迁移回读。
- `merge-runtime.log`：51项真实PostgreSQL专项；`guard-results.json`：缺失/错误marker均在清空前拒绝。
- `merge-preview-before-assert.json`、`merge-preview-after-assert.json`、`merge-merged-assert.json`、`merge-undone-assert.json`：浏览器操作前后13类引用与关联逐项断言。
- `chart-regression.log`：真实producer→consumer的渲染回归测试，1项失败；不是mock数据库测试。
- `check.log`、`commands.jsonl`、`summary.json`：实际命令和计数。
- PNG只辅助说明视觉；提交和持久化结论由本次响应、页面反馈和数据库回读共同支持。

Core规则、schema和源码正则测试不等于事务/浏览器。`fixtures.ts` 直接创建的历史类型和13类引用图只作为测试输入，未将其当作产品创建成功。真实学习计时、阶段、任务、卡片和复盘均由页面操作产生。

## V13-01 至 V13-10 验收表

| 编号 / 项目 | 状态 | 实际操作步骤 | 本次自动化 | 预期与实际结果 | 证据 / 代码位置 | 剩余边界 |
|---|---|---|---|---|---|---|
| V13-01 空白首次设置 | **通过** | 空库Owner，不选模板；创建2组3科目，改名/改组；测试空行、重复名称、121字符名称；刷新恢复；确认时真实保存后丢弃回执，再原样重试 | first-use及Web测试；`setup.js`、`setup-submit.js`；SQL去重断言 | 空/重复/超长不能继续；草稿保留；两次201对应同一workspace；最终1工作区、2初始组、3初始科目，legacyCode均null，无408混入 | browser-results的setup-submit；`empty-baseline.json`；`exam-workspace-service.ts:206` | 未穷尽存储禁用/全部无效Unicode输入；后续CRUD额外创建第4科目，不混为首次设置结果 |
| V13-02 科目/分组管理 | **通过** | 手机创建科目、上移、长名称改名/改组、归档恢复；分组双击添加、改名、排序、带3个成员归档再恢复；双页版本冲突；有任务/计时/卡片引用的科学推理归档与恢复；最后一个使用中科目尝试归档 | manager相关Web测试；manage/subject/group/referenced-subject脚本；SQL排序与审计 | 改名排序刷新保持；版本409保留输入，核对前保存禁用，确认后200；归档分组解除成员关系，恢复不擅自重建；历史任务/卡片只读保留；最后科目409并提示至少保留一个 | `database-evidence.json`；`referenced-subject.js`；`exam-workspace-service.ts:1006`、`:1055`、`:1163` | 全部归档被当前产品规则拒绝，不能当缺陷；未用真实排期验证归档后非零schedule暂停/恢复数量，本次该计数为0 |
| V13-03 408去特殊化 | **失败：F2** | 普通自定义科目完成学习旅程；408复制后改科目/分组、取消勾选、切换公共课并确认；另用已获准的旧DATA_STRUCTURE输入执行不选模板接管 | 模板Core/静态契约；templates-preview、legacy-takeover、legacy-confirm；真实SQL | 普通路径无408特判；但旧接管0模板/0自定义分组，确认后新建408组，预览未披露 | `legacy-unselected-408-group.png`；`exam-workspace-service.ts:250`、`:295`、`:804` | 失败限旧数据接管；未生成未选择的4门408科目，无证据表明学习统计污染 |
| V13-04 通用考试/科目/阶段模板 | **通过** | 页面显示2套版本化考试模板和6个阶段选项；选择/取消/切换，修改种子并刷新；实际创建“系统强化期”派生阶段，普通任务关联该阶段 | Core模板规则、Web目录契约；templates-preview/template-submit/task-types；提交前查询stage/task为0 | 模板确认前无正式workspace/stage/task；取消勾选按说明保留已复制编辑行；确认后普通数据可继续修改；阶段实际201并在任务详情显示 | browser-results；`stage-plan-create-form.tsx:220`；`packages/core/src/exam-templates.ts:40`、`stage-templates.ts:21` | 阶段浏览器提交覆盖代表性的1/6模板，目录其余项由同路表单/规则检查覆盖，未称6种业务路径分别实测 |
| V13-05 任务类型/资料分类 | **失败：F3；合法主路径通过** | 页面创建5种任务，编辑模拟为刷题；创建8类外链资料，修改分类；历史focus仅改标题，未知任务类型提示重选；注入未知详情草稿分类并保存 | Web/Core目录；task-types/task-edit/resource-types/legacy-types/unknown-resource；真实400负测 | 5类和8类合法创建均201，编辑200，列表/详情持久化；历史focus保持focus；新focus/unknown拒绝400；未知资料草稿显示TEXTBOOK却提交LEGACY→400，仅显示INVALID_REQUEST | `unknown-resource-draft.png`；`study-resource-detail-draft.ts:78`；`study-resource-detail-client.tsx:99`、`:157`、`:374` | 未知资料仅是人工合成localStorage恢复输入，数据库enum未被改动；没有证据证明当前正常操作自然生成该值 |
| V13-06 重复识别/影响预览 | **通过** | 页面创建同名第二科目；准备13类代表引用；UI显示目标38/来源15；开关确认、刷新前后回读；修改引用使旧预览失效；延迟真实RSC预览响应后再增加引用 | 51项事务专项相关用例、预览前后13类断言、merge-stale、preview-late-response、组件版本绑定测试 | 预览不迁移/删除引用；旧snapshot409；刷新时按钮禁用；迟到预览提交再次409；源/目标和冲突解释可见 | `merge-preview-*-assert.json`、browser-results；`subject-duplicate-query-service.ts:23`；`subject-duplicate-preview.tsx:170` | 已验证“迟到预览+后续引用变更”，没有制造两个同时RSC刷新完全逆序；结构/活动session/不可判定冲突由真实DB专项覆盖，未全部重复为浏览器场景 |
| V13-07 确认合并/精确撤销 | **通过** | 手机确认→API事务→15引用迁移→成功反馈；原请求重放；13类回读；另一真实页面修改任务标题后，从最近操作确认撤销并回读 | 51/51真实DB，含故障回滚、幂等、revision/snapshot、活动session、过期、映射/唯一冲突及11组并发/阶段；merged/undone断言 | 合并200，来源软归档，1条知识关联去重；重放同operationId；撤销200恢复15引用和关联，保留新任务标题；未见半迁移 | `merge-success.png`、`undo-success.png`、`merge-runtime.log`；`subject-merge-service.ts:68`、`subject-merge-undo-service.ts:196` | 已完成session的关系专项是直接fixture，不能冒充计时旅程；不证明生产或全v2跨域安全 |
| V13-08 硬编码/示例隔离 | **失败：F1展示契约；持久化数值通过** | 空账户/首次设置零统计；真实2分钟学习后的统计与DB对照；自定义2027-12-18日期跨页面核对；检索正式408/日期/分数/fixture并追踪；实看占比图 | runtime-facts源码检查、SQL一致性、chart-ui及新增渲染回归 | 实际分钟、任务、证据、日期来自记录；图表却显示科目1，颜色条透明；不是分钟造假或示例成绩注入 | `chart-contract.png`、`chart-regression.log`；`action-center-today-support.tsx:68`；`packages/ui/src/micro-charts.tsx:138` | 搜索与抽查不是全仓穷尽证明；跨午夜、DST和任意历史样本未覆盖 |
| V13-09 完整个人学习旅程 | **通过：自由学习与复盘闭环** | 无模板设置→自定义阶段/任务→任务启动专注→真实经过2分2秒有效时间→收口任务完成→2张卡片→刷新/离开返回恢复证据→每日复盘丢回执重试→今日回读 | 真实浏览器脚本、session/CheckIn相关测试、`collect-evidence.cjs` | 任务DONE/actualMinutes2；session COMPLETED/effectiveMinutes2/producedNote；2卡片关联同任务科目；1复盘；CheckIn分钟2、段数1、完成率1、reviewSubmitted=true；无重复/遗留活动session | `today-journey.png`、`database-evidence.json`、browser-results | **最低行动25分钟未达标**：completedMinimumAction=false，未伪造为通过。自由学习收口本身无时长门槛；不等于完成25分钟最低行动/长期学习成效 |
| V13-10 桌面/手机/失败恢复 | **失败：F1/F3；已检布局与主操作通过** | 8入口×1440/390/320；标准深色及高对比，实际设置保存；长名称/空态/禁用/错误；断网/丢回执、版本冲突；桌面/手机抽屉Tab/Escape、关闭重开保留草稿；合并/归档二次确认 | layout24组合、keyboard-drawer2尺寸、34份浏览器结果；4入口稳定加载监测 | 24组合无根横溢出；主要按钮能实际触达；焦点留在弹层，Escape可关；草稿恢复；最后4路均200，无pageerror/5xx。仍有F1图表和F3误导分类显示 | `layout-*.png`、`keyboard-drawer.js`、`runtime-observe.js` | 当前只支持zh-CN，未扩语言；不是全面WCAG、系统浏览器、读屏、所有缩放/主题×全部状态排列组合验收 |

## 已确认问题及建议修复范围

### F1 · P2：今日占比图表丢失科目名称，色条透明

- 账号/配置：本次journey个人Owner；默认个人开关；真实自定义科目“科学推理”，2分钟有效学习。
- 最小复现：完成一段自定义科目学习→进入 `/today` →查看“学科投入占比”。
- 预期：图例/悬浮提示显示科学推理，色条可见。实际：显示“科目 1: 2分钟 (100%)”；色条 computed background 为 `rgba(0,0,0,0)`，class含 `#2dd4bf`。
- 根因：`apps/web/components/action-center-today-support.tsx:72` 生产`label`，`:74`生产hex颜色；共享 `packages/ui/src/micro-charts.tsx:138` 只消费`name/title`，`:140`/`:177`/`:190`把颜色当class。
- 影响：所有经过此今日占比调用的真实科目展示；分钟和占比数值仍正确。`科目 12m`是相邻文本拼接，不是12分钟。
- 修复建议：对齐producer/consumer的姓名与颜色字段，区分颜色值和CSS类；收紧公共类型并加入本次真实组合回归。不要改统计计算来掩盖展示问题。
- 证据：`chart-ui.js`、`chart-contract.png`、`chart-contract.test.ts`、`chart-regression.log`。新增自动化保留1项失败，未降低断言或修改业务代码。

### F2 · P2：旧科目接管新增408分组，确认预览未披露

- 账号/配置：longname个人Owner；合成未归属Workspace的 `DATA_STRUCTURE` 科目，经AuditEvent明确归该账号；没有模板勾选，没有填写分组。
- 最小复现：首次设置→不选模板/不加分组→沿用预览中的“旧数据结构”→完成→查看分组。
- 预期：新增分组与已确认影响一致；或明确披露迁移兼容行为。实际：预览只列1科目，确认后DB新增`name=408/stableKey=408`分组，旧科目绑定到该组。
- 根因：`exam-workspace-service.ts:250`由legacyCode推断模板组，`:295`创建；`:804`/`:810`再确保旧模板组；预览`:697`及UI `workspace-setup-section.tsx:200`没有待新建分组。
- 影响：旧编码科目接管。普通无模板空库旅程没有此问题；不是自动添加408四科、越权接管或统计污染。
- 修复建议：先明确兼容规则，在真实确认预览披露新组及关联变更，或移除未显式选择的分组推断。不能只靠搜索408字面量认定去特殊化完成。
- 证据：legacy-takeover/legacy-confirm浏览器结果、`legacy-unselected-408-group.png`、`database-evidence.json`。脚本`has408`曾检查过长名称得到false；以实际页面“408”和DB结果为准，该辅助布尔不是正确判据。

### F3 · P3：异常资料详情草稿的显示分类与提交分类不一致

- 账号/配置：templates个人Owner；DB合法分类SUMMARY；只向该合成浏览器的资料详情草稿注入`LEGACY`，没有改变数据库enum。
- 最小复现：恢复同revision、category=LEGACY的本机详情草稿→选择器显示“教材/讲义”→保存。
- 预期：显式显示不支持的分类并引导重选，保留其他输入；实际：原生select显示第一项TEXTBOOK，React状态仍LEGACY，PATCH返回400，页面仅显示`INVALID_REQUEST`。重选SUMMARY后200。
- 根因：`study-resource-detail-draft.ts:78`仅要求category为string；`:68`按revision认定current；`study-resource-detail-client.tsx:99`恢复、`:374`只列合法option、`:157`提交原值、`:178`直显通用码。API枚举拒绝是正确边界。
- 影响：异常/不受支持的本机草稿。没有证据表明当前正常操作会自然生成LEGACY，不能扩大为真实历史数据库不兼容。
- 修复建议：草稿恢复识别未知值，提供显式选项/字段错误与重选提示；不放宽服务端或数据库枚举。
- 证据：`unknown-resource.js`、`unknown-resource-draft.png`、browser-results、DB最终SUMMARY。

三项根因与影响已由独立只读代理复核，主代理抽查源码并保留原始证据。未创建或关闭residual台账，未实施修复。

## 未实现、覆盖边界与归因

- **未证实其他v1.3功能完全未实现/未接通。** 当前主链均有真实成功证据，不能把全版本不通过理解为所有功能不可用。
- 51项专项含真实数据库并发/阻塞顺序和事务故障，不能把直接fixture产生的完成session算作真实计时。
- 迟到预览试验涵盖真实响应延迟和旧snapshot拒绝；未涵盖两个并行RSC响应完整逆序。更大规模数据/并发与生产性能未验证。
- 最近操作“可撤销”列表未预检活动session，但命令层会拒绝且UI提示再次核验。未将它认定为本次数据损坏缺陷；该组合的浏览器负测未单独执行，活动session阻断由真实DB专项覆盖。
- 冻结对象读过滤与updateMany曾是静态疑点；已核对migration中冻结写触发器，不能声称冻结对象会被半迁移。全v2冻结/删除跨域测试不在本次范围。
- 25分钟最低行动达标、非零复习排期的科目归档/恢复数量、全部6种阶段模板逐一提交、全部可能历史数据样本仍未验证。不能把这些写成完成证据。
- 没有配置/授权阻塞遗留；两库与槽1均已获批并运行。生产和真实外部调用按用户范围未执行。

## 实际命令、成功/失败/跳过

| 命令/检查 | 本次结果与计数 |
|---|---|
| `pnpm check` | exit0；Core190、Web1080、DB49、Storage43、Auth20、AI25、Config7合计1414项，另capacity control3项：**1417通过/0失败/0跳过**；其他自检按日志PASS不强行折算条数；包含typecheck、lint、Prisma validate和build |
| Web lint（check内） | 0 error / 197 warning，保留现状 |
| `pnpm exec tsx --test scripts/quality/v13-subject-merge-isolation.test.ts` | 1通过/0失败/0跳过，纯隔离规则 |
| `pnpm ops:v13:subject-merge:typecheck` | exit0 |
| `pnpm exec prisma migrate deploy` | 两个精确新库各exit0，55条/库；未向旧库或生产执行 |
| `pnpm dev:test:refresh -- --slot 1 --note ... --json` | exit0；latest/health/build identity一致 |
| `pnpm ops:v13:subject-merge:runtime:selftest` | 正常marker下51通过；缺失/错误marker两次均exit1，属于**预期拒绝**，用户计数保持1，证明未清空；marker已恢复 |
| `fixtures.ts legacy` | 初次exit1：测试脚本误带StudyTask不存在的workspaceId，第一条写入前失败；修正测试fixture后exit0。不是产品创建失败 |
| `fixtures.ts merge` | exit0，只构造合成测试输入 |
| `merge-assert.ts preview-before/preview-after/merged/undone` | 4次exit0，13类引用/去重/模拟来源及无关标题保留 |
| `chart-contract.test.ts` | **0通过/1失败/0跳过**，新增真实渲染契约回归，确认F1 |
| `collect-evidence.cjs` | exit0，真实主旅程持久化一致性断言；最终活动session=0 |
| Playwright | 34份完整脚本结果，含成功、拒绝和缺陷；24视口页面组合无根横溢出；2尺寸键盘抽屉检查；不能将脚本结果数量等同全PASS用例数量 |
| `git diff --check` / `git diff --cached --check` | 最终均通过 |
| 本目录执行器 `node --check` | environment/browser/collect-evidence通过；实际运行记录另外列出，不以语法通过代替功能 |

`commands.jsonl`记录17次主要pnpm执行：13次exit0、4次exit1。其中2次为marker预期拒绝，1次为已修正的fixture错误，1次为保留的产品回归失败。只读pool/指纹/SQL及浏览器命令另见日志，不混进这个17次计数。

浏览器脚本另有7次执行错误，均保留现场并定位：页面导航后旧响应体不可读；网络失败文案与测试预期不一致；未处理beforeunload导致后续脚本在旧阶段/新阶段运行；排序后的编辑版本保护；归档后折叠区/active group计数发生变化；最后使用中科目保护被误当可归档路径。修正的是测试等待/定位/分支，未修改业务逻辑或降低应有业务断言。成功的后续操作、400/409和DB回读分别报告。

工具链还输出过tsserver bin chmod ENOENT warning，专项tsc及总门禁实际成功。运行日志保留28条同digest的`destination stream closed early`，出现在本次频繁导航/故障注入期间，未逐条建立因果，不能宣称日志零错误；收尾稳定访问4个入口均200、pageerror=0、5xx=0。日志本身未被隐藏，也未直接归为业务未实现。

## v1.3仍需处理清单（按风险优先）

1. **数据一致性或越权风险：**本次未确认新的数据破坏或越权缺陷。保留更广跨域/并发覆盖边界；不要把本地51项专项升格为生产安全结论。
2. **阻断学习闭环：**本次自由学习/复盘闭环未发现阻断；25分钟最低行动达标未测试，不能伪造通过。
3. **普通功能：**F2明确旧科目接管的分组兼容策略，并让预览准确披露真实写集。
4. **交互体验：**F1修复今日占比的名称/颜色契约；F3明确未知本机草稿分类的提示及重选恢复。
5. **工程验证缺口：**将F1组合回归纳入正式测试入口；补旧接管预览写集、未知分类恢复测试；按必要范围补双刷新逆序、非零排期生命周期与25分钟达标。修复后重跑受影响专项及浏览器，不以当前总门禁成功替代修复验证。

## 资源收尾

测试池槽1和两新库保留；槽2/3、旧数据库/卷/证据未删除。独立Playwright会话保留，方便在已登录窗口继续手动检查；测试私密配置留在权限受限的私有目录，没有输出密码/token/连接串。合并已撤销、归档测试中的科目和分组已恢复，部分合成名称和断网/迟到预览测试新增记录按证据保留；旅程账户还有一份未提交的键盘测试草稿，不算正式任务。

没有遗留一次性runtime容器，没有新增第四个Web实例，没有提交、推送、Release、production apply或residual关闭。结论是**本次验收已形成可复查结果，v1.3全项验收失败，待上述修复后复验**。
