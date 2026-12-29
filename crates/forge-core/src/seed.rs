use chrono::{Duration, Utc};

use crate::error::ForgeResult;
use crate::focus::save_focus_row;
use crate::models::{
    FocusSession, SaveDailyReviewInput, UpsertCardInput, UpsertSubjectInput, UpsertSyllabusInput,
    UpsertTaskInput, UpsertWorkspaceInput,
};
use crate::seed_cockpit::seed_cockpit_entities;
use crate::store::{append_oplog, ForgeStore};

pub(crate) struct DemoIds {
    pub ws: String,
    pub math: String,
    pub ds: String,
    pub co: String,
    pub os: String,
    pub net: String,
    pub eng: String,
    pub pol: String,
    pub n_limit: String,
    pub n_hessian: String,
    pub n_ds: String,
    pub n_os: String,
    pub n_reading: String,
}

/// 仅当数据库尚无工作区时写入 7 科目考研驾驶舱全景演示空间。
pub fn seed_demo_if_empty(store: &ForgeStore) -> ForgeResult<bool> {
    let has_ws: i64 = {
        let guard = store.lock()?;
        guard.conn.query_row(
            "SELECT COUNT(*) FROM workspaces WHERE deleted = 0",
            [],
            |r| r.get(0),
        )?
    };
    if has_ws > 0 {
        return Ok(false);
    }
    seed_demo_dataset(store)?;
    Ok(true)
}

pub fn seed_demo_dataset(store: &ForgeStore) -> ForgeResult<()> {
    let today = Utc::now().format("%Y-%m-%d").to_string();
    let target_exam = (Utc::now() + Duration::days(180))
        .format("%Y-%m-%d")
        .to_string();
    let ws = store.upsert_workspace(UpsertWorkspaceInput {
        id: Some("ws-2027-kaoyan".into()),
        name: "2027 计算机 408 全科冲刺".into(),
        target_exam_date: Some(target_exam),
        daily_goal_minutes: 300,
    })?;

    let ids = seed_subjects_and_nodes(store, ws.id)?;
    seed_tasks(store, &ids, &today)?;
    seed_cards_math(store, &ids)?;
    seed_cards_other(store, &ids)?;
    seed_sessions(store, &ids)?;
    seed_cockpit_entities(store, &ids)?;

    store.save_daily_review(SaveDailyReviewInput {
        workspace_id: ids.ws,
        review_date: Some(today),
        energy_score: 4,
        highlight: "上午高数多元极值二阶海森矩阵判别终于理清了边界条件。".into(),
        next_focus: "明天早上第一时间二刷 408 操作系统死锁与银行家算法真题。".into(),
        deviation_note: Some("下午刷计组 Cache 映射耗时偏长，略有畏难情绪。".into()),
        effective_action: Some("先用 25 分钟番茄开钟，立刻降低启动阻力。".into()),
        mood_tags: Some(vec!["有斗志".into(), "平静".into()]),
        create_tomorrow_draft: Some(false),
    })?;
    Ok(())
}

fn seed_subjects_and_nodes(store: &ForgeStore, ws_id: String) -> ForgeResult<DemoIds> {
    let subjects = [
        (
            "subj-math",
            "高等数学",
            "#2dd4bf",
            Some("公共课"),
            480,
            30,
            0,
        ),
        (
            "subj-ds",
            "数据结构",
            "#34d399",
            Some("408 统考"),
            300,
            14,
            1,
        ),
        (
            "subj-co",
            "计算机组成原理",
            "#fbbf24",
            Some("408 统考"),
            260,
            13,
            2,
        ),
        (
            "subj-os",
            "操作系统",
            "#38bdf8",
            Some("408 统考"),
            240,
            12,
            3,
        ),
        (
            "subj-net",
            "计算机网络",
            "#f87171",
            Some("408 统考"),
            180,
            9,
            4,
        ),
        (
            "subj-english",
            "英语一",
            "#10b981",
            Some("公共课"),
            240,
            13,
            5,
        ),
        (
            "subj-politics",
            "思想政治",
            "#f472b6",
            Some("公共课"),
            150,
            9,
            6,
        ),
    ];
    for (id, name, color, grp, budget, weight, order) in subjects {
        store.upsert_subject(UpsertSubjectInput {
            id: Some(id.into()),
            workspace_id: ws_id.clone(),
            name: name.into(),
            color: color.into(),
            group_name: grp.map(String::from),
            weekly_budget_minutes: Some(budget),
            target_weight: weight,
            sort_order: Some(order),
        })?;
    }
    let nodes = [
        (
            "node-math-limit",
            "subj-math",
            "极限、泰勒展开与洛必达法则",
            "verified",
            5,
            82,
        ),
        (
            "node-math-extrema",
            "subj-math",
            "多元函数极值与拉格朗日乘数法",
            "learning",
            5,
            48,
        ),
        (
            "node-ds-tree",
            "subj-ds",
            "二叉树遍历、线索化与 B+ 树阶数",
            "covered",
            5,
            74,
        ),
        (
            "node-os-mem",
            "subj-os",
            "页面置换算法与死锁银行家算法",
            "learning",
            5,
            58,
        ),
        (
            "node-eng-reading",
            "subj-english",
            "阅读理解：长难句定位与干扰项排除",
            "covered",
            4,
            72,
        ),
    ];
    for (id, subj, title, status, imp, mastery) in nodes {
        store.upsert_syllabus_node(UpsertSyllabusInput {
            id: Some(id.into()),
            subject_id: subj.into(),
            parent_id: None,
            title: title.into(),
            status: Some(status.into()),
            importance: imp,
            mastery_score: mastery,
        })?;
    }
    Ok(DemoIds {
        ws: ws_id,
        math: "subj-math".into(),
        ds: "subj-ds".into(),
        co: "subj-co".into(),
        os: "subj-os".into(),
        net: "subj-net".into(),
        eng: "subj-english".into(),
        pol: "subj-politics".into(),
        n_limit: "node-math-limit".into(),
        n_hessian: "node-math-extrema".into(),
        n_ds: "node-ds-tree".into(),
        n_os: "node-os-mem".into(),
        n_reading: "node-eng-reading".into(),
    })
}

fn seed_tasks(store: &ForgeStore, ids: &DemoIds, today: &str) -> ForgeResult<()> {
    let yesterday = (Utc::now() - Duration::days(1))
        .format("%Y-%m-%d")
        .to_string();
    let tomorrow = (Utc::now() + Duration::days(1))
        .format("%Y-%m-%d")
        .to_string();
    let tasks = [
        (
            "task-math-1",
            &ids.math,
            &ids.n_hessian,
            "精做多元函数条件极值 6 道真题并整理二阶判别错因",
            today,
            3,
            60,
        ),
        (
            "task-os-1",
            &ids.os,
            &ids.n_os,
            "手推 LRU / CLOCK 页面置换缺页中断次数对比",
            today,
            3,
            45,
        ),
        (
            "task-eng-1",
            &ids.eng,
            &ids.n_reading,
            "2022 英语一 Text 3 精读与生词摘录",
            today,
            2,
            35,
        ),
        (
            "task-debt-1",
            &ids.ds,
            &ids.n_ds,
            "昨日欠账：补写红黑树旋转插入边界推导",
            &yesterday,
            3,
            30,
        ),
        (
            "task-plan-2",
            &ids.co,
            &ids.n_os,
            "Cache 组相联映射主存地址划分专项 10 题",
            &tomorrow,
            2,
            45,
        ),
    ];
    for (id, subj, node, title, date, prio, mins) in tasks {
        store.upsert_task(UpsertTaskInput {
            id: Some(id.into()),
            workspace_id: ids.ws.clone(),
            subject_id: subj.clone(),
            syllabus_node_id: Some(node.clone()),
            title: title.into(),
            planned_date: Some(date.into()),
            priority: Some(prio),
            estimated_minutes: Some(mins),
        })?;
    }
    Ok(())
}

fn seed_cards_math(store: &ForgeStore, ids: &DemoIds) -> ForgeResult<()> {
    store.upsert_card(UpsertCardInput {
        id: Some("card-math-taylor".into()),
        workspace_id: ids.ws.clone(),
        subject_id: ids.math.clone(),
        syllabus_node_id: Some(ids.n_limit.clone()),
        kind: "flashcard".into(),
        front: "写出 $\\ln(1+x)$ 与 $\\tan x$ 在 $x=0$ 处的三阶麦克劳林展开式".into(),
        back: "$$\\ln(1+x) = x - \\frac{x^2}{2} + \\frac{x^3}{3} + o(x^3)$$\n$$\\tan x = x + \\frac{x^3}{3} + o(x^3)$$\n提示：做分式极限时先对齐分子分母的最低阶数，再展开。".into(),
        error_tag: None,
        mastery_state: Some("understood".into()),
        attachments: None,
    })?;
    store.upsert_card(UpsertCardInput {
        id: Some("card-math-hessian".into()),
        workspace_id: ids.ws.clone(),
        subject_id: ids.math.clone(),
        syllabus_node_id: Some(ids.n_hessian.clone()),
        kind: "mistake".into(),
        front: "二元函数 $z=f(x,y)$ 在驻点处 $AC - B^2 = 0$ 时能否直接判定无极值？".into(),
        back: "不能！当 $AC - B^2 = 0$ 时二阶判别法失效，必须回到极值定义（比较 $f(x,y) - f(x_0,y_0)$ 在邻域内是否保号）。\n反例：$f(x,y)=x^4+y^4$ 在 $(0,0)$ 有极小值，而 $g(x,y)=x^3+y^3$ 无极值。".into(),
        error_tag: Some("概念混淆".into()),
        mastery_state: Some("relearn".into()),
        attachments: None,
    })?;
    Ok(())
}

fn seed_cards_other(store: &ForgeStore, ids: &DemoIds) -> ForgeResult<()> {
    store.upsert_card(UpsertCardInput {
        id: Some("card-408-belady".into()),
        workspace_id: ids.ws.clone(),
        subject_id: ids.os.clone(),
        syllabus_node_id: Some(ids.n_os.clone()),
        kind: "mistake".into(),
        front: "哪些页面置换算法会出现 Belady 异常？为什么 LRU 不会？".into(),
        back: "FIFO 会出现 Belady 异常（分配物理块增多反而缺页率上升）。LRU 与 OPT 满足堆栈算法性质 $B(m) \\subseteq B(m+1)$，因此绝不会出现 Belady 异常。".into(),
        error_tag: Some("概念混淆".into()),
        mastery_state: Some("fuzzy".into()),
        attachments: None,
    })?;
    store.upsert_card(UpsertCardInput {
        id: Some("card-eng-clause".into()),
        workspace_id: ids.ws.clone(),
        subject_id: ids.eng.clone(),
        syllabus_node_id: Some(ids.n_reading.clone()),
        kind: "flashcard".into(),
        front: "考研阅读中遇到「强转折词 + 细节举例」时，主旨句通常位于何处？".into(),
        back: "优先锁定 however / yet / nonetheless 之后的观点句；例子本身只是论据，选项中照搬例子细节往往是以偏概全干扰项。".into(),
        error_tag: None,
        mastery_state: Some("understood".into()),
        attachments: None,
    })?;
    Ok(())
}

fn seed_sessions(store: &ForgeStore, ids: &DemoIds) -> ForgeResult<()> {
    let now = Utc::now();
    let samples = [
        (
            0,
            &ids.math,
            "spec45",
            55 * 60,
            50 * 60,
            4,
            "完成多元极值专题例题",
        ),
        (
            0,
            &ids.os,
            "spec45",
            45 * 60,
            45 * 60,
            5,
            "手推银行家算法安全序列",
        ),
        (
            1,
            &ids.math,
            "deep90",
            90 * 60,
            80 * 60,
            4,
            "泰勒展开真题刷题",
        ),
        (
            1,
            &ids.eng,
            "spec45",
            45 * 60,
            40 * 60,
            4,
            "精读 2021 Text 2",
        ),
        (
            2,
            &ids.ds,
            "deep60",
            80 * 60,
            60 * 60,
            3,
            "红黑树与 B+ 树阶数计算",
        ),
        (
            3,
            &ids.co,
            "deep60",
            75 * 60,
            65 * 60,
            4,
            "Cache 组相联与虚存映射",
        ),
        (
            4,
            &ids.pol,
            "pomo25",
            40 * 60,
            35 * 60,
            4,
            "马原辩证法选择题复盘",
        ),
        (
            5,
            &ids.net,
            "spec45",
            65 * 60,
            55 * 60,
            5,
            "TCP 拥塞控制与慢启动",
        ),
    ];
    let mut guard = store.lock()?;
    for (idx, (days_ago, subj, mode, secs, eff, u, summary)) in samples.iter().enumerate() {
        let start = now - Duration::days(*days_ago) - Duration::hours(2);
        let hlc = guard.next_hlc()?;
        let session = FocusSession {
            id: format!("demo-session-{idx}"),
            workspace_id: ids.ws.clone(),
            subject_id: (*subj).clone(),
            task_id: None,
            status: "completed".into(),
            mode: (*mode).into(),
            goal_minutes: secs / 60,
            accumulated_secs: *secs,
            effective_secs: *eff,
            started_at: start.to_rfc3339(),
            last_resumed_at: None,
            ended_at: Some((start + Duration::seconds(*secs)).to_rfc3339()),
            understanding: Some(*u),
            summary: Some((*summary).into()),
            updated_hlc: hlc.clone(),
            deleted: false,
        };
        save_focus_row(&guard.conn, &session)?;
        append_oplog(&guard.conn, &hlc, "focus_sessions", &session.id, &session)?;
    }
    Ok(())
}
