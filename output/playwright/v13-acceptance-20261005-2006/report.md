# v1.3 本地功能验收记录（本轮未完成）

结论：**已确认一项产品显示缺陷，仍有关键运行态未验证，当前不足以通过 v1.3 完整本地功能验收。** 当前状态为 partial；空库迁移、合成账号初始化和真实合并专项等待 `V13-LOCAL-2006` 的用户明确确认。没有将历史通过记录、函数存在或本轮 `pnpm check` 通过当作完整功能通过。

本轮仅编写验收执行器和脱敏证据，未修复产品逻辑，未提交 Git，未操作生产。三个只读子代理分别检查学习链、模板分类、合并撤销，主代理抽查关键出处并执行页面及数据库只读验证。

## 当前基线与环境

- 分支：`codex/v13-learning-loop-hardening`。
- HEAD：`a0ea85c8dd4423bf6372de731bea523f720f8f2e`。
- 工作区已有多项暂存/未暂存改动，包括专注证据恢复、科目管理、日期侧栏和撤销审计哈希校验；详见 `source-baseline.json` 的原始状态及 1963 个源码文件摘要。本轮末次比对 HEAD 和全部这些文件均未变化，见 `source-check.json`。
- 当前产品指纹：`sha256:72ecb14b26b0fb53f51d29b39fdd31912eed54cb02dd2a29114697ae609c191a`。
- 使用正式 `pnpm dev:test:latest -- --json` 返回的既有槽 **1**：`areaforge-dev-test-1`，端口 **43171**，URL **http://127.0.0.1:43171**。本轮**未 refresh**；这是此前的实例，源码指纹匹配，不能称本轮更新后的实例。
- buildId：`sha256:3a6f5bce52c1b16d5d209c90bc8c4735aa0267535851a9f2faaba2553778d81a`；health 为 200 / verified，与 HEAD、源码摘要一致。package/runtime 版本字符串仍是 `1.2.0`，本次以功能范围、commit 和源码摘要检验 v1.3，未据版本字符串推断发行完成。
- Docker 29.4.0、Node 25.1.0、pnpm 11.7.0、已缓存 Playwright CLI 可用；使用现有依赖，没有安装系统工具或升级依赖。
- 既有本地合成库：`areaforge_test_v13journey_20261005_current`，容器 `areaforge-v13-local-20261005-db`，loopback 端口 32768，归属标签 `com.areaforge.fixture=v13-local-20261005`。读取到 55 条已完成迁移，checksum 全部与当前 SQL 文件匹配；仓库迁移亦为 55 条。
- 账号：`v13-current-journey@example.test` 与 `v13-current-emptyreview@example.test`，个人 owner 模式；`AUTH_MULTI_USER_ENABLED=false`、`AUTH_RBAC_ENABLED=false`、`AI_ENABLED=false`，无 SMTP/AI 凭据配置进入实例。没有开启后续平台功能。
- 普通槽挂载共享 `areaforge-dev-test-uploads`，本轮没有写入它。槽 2 为 DATA-EXPORT 专属旧环境、槽 3 为 STORAGE 专属旧环境，均未启动、替换或删除。
- 浏览器视口 1440×900、390×900；阶段预览为 390×844。实际检查中文默认界面；完整主题、语言可用性与高对比矩阵尚未验收。

## V13-01 至 V13-10

表中的“无法验证”表示该完整项目尚缺本轮必需证据，并不代表功能不存在。没有使用“部分实现”来描述单纯缺测试证据。

| 检验项 | 当前状态 | 本轮实际操作 | 自动化检查 | 预期与实际 | 代码或运行证据 | 剩余缺口 |
| --- | --- | --- | --- | --- | --- | --- |
| V13-01 空白首次设置 | 无法验证；草稿部分通过 | 在既有合成账号的新工作区表单，不选模板添加 2 组、3 科，改名换组；检查空输入、重名、121 字名称；刷新，进入检查页后返回 | first-use 规则、workspace-create-recovery 等随 Web 测试；本轮 CLI draft-browser | 空/重名/超长阻止下一步；中文上限反馈；刷新保留 3 科；未勾模板；没有业务写请求 | `draft-browser.log`；`workspace-settings-client.tsx:98,224`；`first-use.ts:171`；`exam-workspace-service.ts:206,305` | 未使用全新空库提交；未验证丢失响应/重复正式提交的幂等、工作区/分组/科目持久化 |
| V13-02 科目分组管理 | 无法验证 | 打开真实考试科目管理页，检查当前数据与入口；未修改既有记录 | Web 1076 项包含管理 UI/规则测试 | 代码有 CRUD、相邻排序、最后科目及活动计时保护、revision 冲突；不把代码存在认作通过 | `exam-workspace-service.ts:1051,1187,1214,1255`；`workspace-subject-manager-sections.tsx:129` | 新建/编辑/排序/归档/恢复、长名称、消费者回读、双标签冲突、重复点击均需新合成资源运行 |
| V13-03 408 去特殊化 | 无法验证；模板草稿部分通过 | 3 个自定义科目后选择 408，观察新增 4 科；编辑一科后取消模板标记；切换公共课模板 | Core exam-templates/dynamic-catalogs；Web first-use/目录契约 | 408 可编辑；取消仅去标记且保留已编辑行，与页面说明一致；预览未发业务写请求，DB 数量不变 | `draft-browser.log`、`preview-before.json`、`preview-after.json`；`exam-templates.ts:40`；`workspace-setup-section.tsx:85,238`；service 新科目 `legacyCode:null` 在 `exam-workspace-service.ts:314` | 未通过当前空白账号完成自定义科目与模板科目同等学习操作；不以检索未命中特判证明全仓完成 |
| V13-04 通用模板 | 无法验证；表单接入部分通过 | 真实页面逐一载入六阶段模板，核对名称/目标/起止日；改名改目标、取消模板、刷新；考试两套模板也已操作 | Core 模板/日期测试；CLI stage-preview | 六模板实际填入表单，日期为开始日加时长减一；编辑后刷新保留；阶段创建前后都是 0；未出现隐藏阶段写入 | `stage-preview.log`、`readonly-db-evidence.json`；`stage-plan-create-form.tsx:220,129` → `lib/api/stage.ts:66` → `stage-service.ts:128` | 未点击正式创建并验证后续修改/消费，模板内容落为普通用户数据仍缺本轮证据 |
| V13-05 类型与分类 | 无法验证 | 当前 Core→schema→API→service→展示/选择器静态跟踪 | Core/Web 总测试；子代理 10 项目录/first-use/plan-inbox 定向测试 | 五正式任务类型和八资料分类共享目录；focus 草稿会归一到 study，普通直建 schema 不接受 focus；普通任务 PATCH 成 focus 仍需核验需求及行为 | `task-types.ts:3`；`study-resource-categories.ts:3`；`schemas.ts:20,479`；`task-command-service.ts:259`；`study-resource-service.ts:279,1374` | 五类任务/八分类的真实创建编辑筛选、历史 focus/未知值、上传解析分类链未运行 |
| V13-06 重复识别预览 | 无法验证 | 阅读真实管理入口、快照与 13 类引用查询；既有账号页面显示未发现重复，未人为制造重复 | Web 预览规则/静态渲染测试；专项 typecheck | 名称 NFKC/空白归一、目标推荐与引用统计已接线；真实引用统计一致性未认领 | `subject-duplicate-query-service.ts:51,118`；`subject-merge-preview-references.ts:13`；`subject-duplicate-preview.tsx:170` | 合成重复、结构冲突、活动 session、过期/关闭重开、双 RSC 乱序、DB 前后无写证明未运行 |
| V13-07 合并与精确撤销 | 无法验证；有重要静态疑点 | 逐层核对 API、Serializable 事务、幂等、迁移与撤销；准备新专属数据库执行器 | `pnpm ops:v13:subject-merge:typecheck` 通过；真实 DB 运行器尚未执行 | 当前存在合并后新增关联对象撤销的完整性疑点，见 F-02；当前哈希修补已在源码，但其运行态不可借旧报告认领 | `subject-merge-undo-migration.ts:18,109,144`；`notes-service.ts:320,581`；专项 runner 22 输出项静态清单 | 全链写入、13 类引用、幂等/冲突/rollback、真实并发、24h 撤销及后建记录关联均待批准后的实测 |
| V13-08 硬编码和示例隔离 | 失败（F-01）；其余覆盖不完整 | 桌面/手机依次打开考试设置和设置总览；查询存储日期文本；对照模板预览前后计数；检查 seed/showcase 调用边界 | Core/Web/seed 契约测试 | 设置目标日 2027-12-18，总览显示 2027-12-17；模板预览未改变已有工作区/科目/任务/阶段数量；未见已审链路注入示例统计 | `date-browser.log`、`readonly-db-evidence.json`、两视口截图；`settings/settings-workspace-capacity.tsx:30` | 空账户/自定义账户完整统计、所有可疑常量和日期消费者不能穷尽，保留边界 |
| V13-09 完整学习旅程 | 无法验证 | 追踪阶段→任务→真实计时→收口→证据→复盘→今日；核实最小行动所需时长 | Core 学习规则；Web 收口、恢复、证据查询等测试 | free-study 单段无最短分钟门槛；最小行动需真实有效累计≥25分钟，不能以改库或“已闭环”标签替代 | `session-command-service.ts:219,326,410`；`check-in-service.ts:228`；`daily-review-service.ts:117`；`action-center-service.ts:518` | 本轮未启动完整旅程；真实25分钟、任务完成、证据、复盘与今日数据一致性全部缺本轮证据 |
| V13-10 桌面手机失败恢复 | 无法验证；有限页面交互通过 | 桌面/390px 日期对照；390px 设置草稿重复/超长/刷新/返回；阶段草稿修改刷新 | CLI 三组页面观察；Web 客户端恢复/门禁单测 | 设置总览两尺寸 document scrollWidth=clientWidth；已测试草稿恢复有效；截图只作辅助 | `date-browser.log`、`draft-browser.log`、`stage-preview.log` | 高对比、完整语言范围、加载/错误/禁用、网络失败与回执丢失、主旅程键盘焦点、模态框和请求乱序未完成 |

以上代码短路径均位于 `apps/web/`，Core 文件位于 `packages/core/src/`；具体调用链出处保留在下一节。

## 已确认缺陷与静态发现

### F-01：设置总览目标考日少显示一天（本轮浏览器复现）

- 角色/配置：上述 `journey` 合成个人 owner；多用户/RBAC/AI 关闭，当前指纹匹配；1440px 和 390px 均复现。
- 最小复现：登录 → `/settings/exams` 读取目标考试日 `2027-12-18` → `/settings` 读取“目标考日”。本轮没有重新保存该旧合成记录。
- 预期：同一持久化目标日期均显示上海自然日 `2027-12-18`。实际：总览显示 `2027-12-17`。
- 根因：`apps/web/components/settings/settings-workspace-capacity.tsx:30` 对目标日期做 `slice(0,10)` / `toISOString().slice(0,10)`，截取 UTC 日；`:64` 输出。写入格式契约为 `apps/web/lib/formatters.ts:73` 的上海零点，考试页读取 `isoToShanghaiDateInput`。
- 数据证明：PostgreSQL `timestamp without time zone` 的文本值为 `2027-12-17 16:00:00`，Prisma 按 UTC 时间点处理，上海日期正确为 18 日。原生 pg 的 JS Date 解码会应用宿主时区，因此报告以 `::text` 查询结果为准，没有把驱动时间转换当产品存储缺陷。
- 影响：使用上海零点存储的目标考日在设置总览显示错误；尚未证实倒计时、保存值或其他页面受损。
- 建议修复：总览复用共享上海日期转换；增加设置总览与考试表单跨日一致性回归。本轮未修复。
- 证据：`date-browser.log`、`readonly-db-evidence.json`、`exam-date-1440.png`、`settings-date-1440.png`、`exam-date-390.png`、`settings-date-390.png`。

### F-02：撤销与合并后新建关联对象可能不一致（静态代码发现，未复现）

- 条件：来源 A 的任务 T 合并到 B 后，普通创建 B 下笔记 N 并关联 T，再执行允许期内撤销。
- 预期：整体拒绝会造成不一致的撤销，或按明确规则安全处理依赖；不应留下 N 科目 B、T 科目 A 的有效关联。
- 静态实际：`subject-merge-undo-migration.ts:18` 只核对原映射 ID；`:109,144` 仅把原映射迁回。新 N 不在原映射。随后 `notes-service.ts:303,320,581` 在普通改标题时验证关联任务同科目，可能返回 `TASK_SUBJECT_MISMATCH`。合并后新增并完成的 session 也需测试；活动 session 拒绝不能证明已完成记录安全。
- 影响：合法业务对象间的科目关系和后续编辑可用性；未证实越权。
- 建议：在新专属合成库复现笔记及 completed session，再确定撤销依赖冲突检查的最小修复范围，不能简单扩大迁移范围覆盖新业务字段。

其他未复现线索：归档当日学习科目后，CheckIn 包含归档历史（`check-in-service.ts:153`），每日复盘却排除归档科目（`daily-review-facts-service.ts:17`），今日优先用 CheckIn（`action-center-service.ts:518`）；同一证据换幂等键重复关联可能重复计数（`session-command-service.ts:440`、`session-evidence-contract.ts:38`）；普通任务更新接口允许传 `focus`（`schemas.ts:479`），需结合“仅历史编辑兼容”的产品解释判断。以上均未归类为已复现缺陷。

## 工程、工具、授权与覆盖缺口

- **已确认产品缺陷：** F-01 一项。
- **已确认未实现/未接通功能：** 本轮尚无足够证据宣称某完整功能不存在；缺运行证据与未实现分开。
- **工程门禁：** `pnpm check` 退出 0，包括类型、单测、lint、Prisma validate 和 build。lint 为 0 error / 197 warnings；未忽略门禁失败来宣称通过。
- **测试覆盖：** 纯规则、schema、mock、源码契约与静态渲染很多，但本轮尚缺新库真实事务、合并故障注入、全旅程提交及请求竞争证据。
- **专项运行器风险：** `scripts/quality/v13-subject-merge-runtime-fixture.ts:43` 每例 `TRUNCATE ... RESTART IDENTITY CASCADE`，运行器还建/删故障触发器、合并时删除去重关联。自身只检查 guard 和库名含 `v13subjectmerge`，不足以保证资源归属；输出 `physicalDeleteAttempted:false`（selftest `:58`）不能照抄成实际无物理删除证明。建议窄化资源 guard 并修正证据口径；本轮未修改。
- **授权阻塞：** 已提出 `V13-LOCAL-2006`，尚未收到明确确认。计划在既有本地 Postgres 内新建 `areaforge_test_v13journey_20261005_2006` 和 `areaforge_test_v13subjectmerge_20261005_2006`，当前55条迁移、5个合成账号、历史/合并fixture，真实合并撤销/并发/故障注入限定新库，TRUNCATE限定第二库；正式刷新槽1。此包未执行，历史资源批准不作本轮授权。
- **不是启动环境故障：** Docker/依赖/浏览器/既有实例均可用，当前源码匹配；没有把许可等待归因于产品未实现。
- **工具诊断：** 最初使用 `main` 定位遇到嵌套 landmark，页面切换期间出现重复日期输入；改用稳定内容定位并重试后成功。一次只读 SQL 错用 StagePlan.userId，核对 schema 改为 ownerUserId 后成功。日期查询采用文本投影排除了 pg 驱动宿主时区转换。均未计为产品缺陷。

## 本轮实际命令和数量

| 命令/组 | 结果 | 证据级别与数量 |
| --- | --- | --- |
| `pnpm check` | PASS，退出0 | package tests：Config7、Core190、Storage43、Auth20、AI25、DB49、Web1076，合计1410；另一个3项 runner通过；所有所报 tests fail0/skip0。见 `check.log`，不含真实合并DB矩阵 |
| `pnpm ops:v13:subject-merge:typecheck` | PASS，退出0 | 类型检查，`merge-typecheck.log` |
| 子代理 `pnpm exec tsx --test packages/core/src/exam-templates.test.ts packages/core/src/dynamic-catalogs.test.ts scripts/db/seed.selftest.ts` | PASS，5/5 | 纯规则/seed源码契约；子代理运行结果，不与总测试叠加为独立覆盖 |
| 子代理在 `apps/web` 执行 `pnpm exec tsx --test lib/study/dynamic-catalog-contract.test.ts lib/workspace/first-use.test.ts lib/study/plan-inbox-type.test.ts` | PASS，10/10 | schema/目录/草稿/归一化；同样有重叠 |
| `node --check` environment.cjs、browser.cjs | PASS，2/2 | 仅执行器语法，不证明 provision 或浏览器完整流程已运行 |
| `git diff --check` | PASS | 差异空白检查，不修改既有差异 |
| Docker版本/inspect、`pnpm dev:test:latest -- --json`、当前源码hash、`GET /api/health`、只读迁移checksum | 已执行并一致 | 既有运行环境证据，未更新实例 |
| Playwright CLI date-browser、draft-browser、stage-preview | 3组已执行 | 日期组发现1项缺陷；草稿/模板预览返回符合本轮有限预期。包含真实点击/填写/刷新/导航，未提交业务写入；早期2次日期定位失败另记工具诊断 |
| 新库 migration（2库）、`dev:test:refresh`、真实合并runtime、空库全旅程 | 未执行 | 等待精确确认；不是通过或失败。runtime静态清单22输出项，不能写成22通过 |

质量测试命令4组通过、0组失败；语法/差异检查3项通过。测试框架报告的通过/失败/跳过数量仅按上表来源解释，不与浏览器观察或未执行矩阵混合计算。

## 资源归属与收尾

- 本轮证据目录：`output/playwright/v13-acceptance-20261005-2006/`，没有改写之前 acceptance/fixes 证据。
- 本轮新增 Playwright 会话：`v13-2006-readonly`、`v13-2006-preview`，仅登录既有合成账号；本机草稿保留，便于继续检查。登录私有临时脚本仅存 `/tmp/areaforge-v13-local-20261005/v13-2006-*-login.js`，权限0600，不向报告写凭据。
- 新库、5账号、新私有根 `/tmp/areaforge-v13-acceptance-20261005-2006`、迁移、正式刷新均尚未创建/执行。`environment.cjs` 的 provision/runtime 只是待批准执行器。
- 槽1维持运行；槽2/3、所有旧数据库/卷/容器与旧证据保留。本轮没有一次性 Web runtime 容器，无需清理此类容器。
- 没有清库、合并、撤销、附件写入或删除、Provider/SMTP调用、发布、生产及Git写操作。

## v1.3 仍需处理清单（按风险排序）

1. **数据一致性：** 批准后优先实测 F-02 后建笔记/已完成session再撤销；复核相同证据不同幂等键、真实并发、撤销漂移及13类引用。修复范围待实证后另行安排。
2. **学习闭环：** 在真正空白合成库完成不选模板的设置→阶段任务→真实≥25分钟→收口→知识证据→复盘→今日，核对任务/段数/分钟/证据/CheckIn；补归档科目后的历史统计口径验证。
3. **普通功能：** 修复 F-01 设置总览日期转换；完成科目/分组全生命周期及真实消费者、五任务类型/八资料分类和历史兼容；确认PATCH focus边界。
4. **交互体验：** 完成主要入口双视口与实际主题矩阵、网络/回执丢失、重复点击、键盘焦点、取消/返回、迟到RSC与工作区切换。
5. **工程验证：** 执行获准的55迁移新库、22项真实合并专项及补充反例；修正专项运行器的删除事实报告及资源guard；完整证据形成后再判本地验收，当前检查不支持Release/生产结论。

确认依据：用户原请求明确将 migration、合并等列为须核对精确授权的动作；`docs/development/high-risk-confirmation-packets.md:9` 要求临时库 migration/合成账号持久化按确认包处理；`.agents/skills/areaforge-security-governance/SKILL.md` 要求在受控状态写入前“stop for the confirmation packet”。当前等待仅限相关写入；上面的独立只读和无业务写入页面检查已继续执行。


**收尾环境补充：** 写入报告后的最终检查遇到 No space left on device；df 显示剩余约115 MiB、容量100%。当前报告仍完整，基线1963个源码文件均未变。新库迁移与刷新除等待 V13-LOCAL-2006 确认外，还需先解决磁盘空间；没有清理其他任务资源，也不将此归为产品缺陷。此前环境可用只描述前半程。
