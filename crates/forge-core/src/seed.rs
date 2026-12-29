use chrono::{Duration, Utc};

use crate::error::ForgeResult;
use crate::focus::save_focus_row;
use crate::models::{
    CreateExamInput, ExamSubjectScore, FocusSession, SaveDailyReviewInput, UpsertCardInput,
    UpsertSubjectInput, UpsertSyllabusInput, UpsertTaskInput, UpsertWorkspaceInput,
};
use crate::store::{append_oplog, ForgeStore};

struct DemoIds {
    ws: String,
    math: String,
    cs408: String,
    eng: String,
    pol: String,
    n_limit: String,
    n_hessian: String,
    n_os: String,
    n_reading: String,
}

/// 仅当数据库尚无工作区时写入高质量考研演示空间，方便首次启动立即体验全套功能。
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
        name: "2027 考研全科冲刺".into(),
        target_exam_date: Some(target_exam),
        daily_goal_minutes: 300,
    })?;

    let ids = seed_subjects_and_nodes(store, ws.id)?;
    seed_tasks(store, &ids, &today)?;
    seed_cards_math(store, &ids)?;
    seed_cards_other(store, &ids)?;
    seed_sessions(store, &ids)?;
    seed_exams(store, &ids)?;

    store.save_daily_review(SaveDailyReviewInput {
        workspace_id: ids.ws,
        review_date: Some(today),
        energy_score: 4,
        highlight: "上午高数多元极值二阶海森矩阵判别终于理清了边界条件。".into(),
        next_focus: "明天早上第一时间二刷 408 操作系统死锁真题。".into(),
    })?;
    Ok(())
}

fn seed_subjects_and_nodes(store: &ForgeStore, ws_id: String) -> ForgeResult<DemoIds> {
    let subjects = [
        ("subj-math", "数学一", "#2dd4bf", 35, 0),
        ("subj-408", "408 专业课", "#38bdf8", 35, 1),
        ("subj-english", "英语一", "#fbbf24", 18, 2),
        ("subj-politics", "思想政治", "#f472b6", 12, 3),
    ];
    for (id, name, color, weight, order) in subjects {
        store.upsert_subject(UpsertSubjectInput {
            id: Some(id.into()),
            workspace_id: ws_id.clone(),
            name: name.into(),
            color: color.into(),
            target_weight: weight,
            sort_order: Some(order),
        })?;
    }
    let nodes = [
        (
            "node-math-limit",
            "subj-math",
            "极限、泰勒展开与洛必达法则",
            5,
            76,
        ),
        (
            "node-math-extrema",
            "subj-math",
            "多元函数极值与拉格朗日乘数法",
            5,
            48,
        ),
        (
            "node-408-os",
            "subj-408",
            "操作系统：页面置换与死锁银行家算法",
            5,
            62,
        ),
        (
            "node-eng-reading",
            "subj-english",
            "阅读理解：长难句定位与干扰项排除",
            4,
            70,
        ),
    ];
    for (id, subj, title, imp, mastery) in nodes {
        store.upsert_syllabus_node(UpsertSyllabusInput {
            id: Some(id.into()),
            subject_id: subj.into(),
            parent_id: None,
            title: title.into(),
            importance: imp,
            mastery_score: mastery,
        })?;
    }
    Ok(DemoIds {
        ws: ws_id,
        math: "subj-math".into(),
        cs408: "subj-408".into(),
        eng: "subj-english".into(),
        pol: "subj-politics".into(),
        n_limit: "node-math-limit".into(),
        n_hessian: "node-math-extrema".into(),
        n_os: "node-408-os".into(),
        n_reading: "node-eng-reading".into(),
    })
}

fn seed_tasks(store: &ForgeStore, ids: &DemoIds, today: &str) -> ForgeResult<()> {
    let tasks = [
        (
            "task-math-1",
            &ids.math,
            &ids.n_hessian,
            "精做多元函数条件极值 6 道真题并整理二阶判别错因",
            3,
            60,
        ),
        (
            "task-408-1",
            &ids.cs408,
            &ids.n_os,
            "手推 LRU / CLOCK 页面置换缺页中断次数对比",
            3,
            45,
        ),
        (
            "task-eng-1",
            &ids.eng,
            &ids.n_reading,
            "2022 英语一 Text 3 精读与生词摘录",
            2,
            35,
        ),
    ];
    for (id, subj, node, title, prio, mins) in tasks {
        store.upsert_task(UpsertTaskInput {
            id: Some(id.into()),
            workspace_id: ids.ws.clone(),
            subject_id: subj.clone(),
            syllabus_node_id: Some(node.clone()),
            title: title.into(),
            planned_date: Some(today.into()),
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
        attachments: None,
    })?;
    store.upsert_card(UpsertCardInput {
        id: Some("card-math-hessian".into()),
        workspace_id: ids.ws.clone(),
        subject_id: ids.math.clone(),
        syllabus_node_id: Some(ids.n_hessian.clone()),
        kind: "mistake".into(),
        front: "二元函数 $z=f(x,y)$ 在驻点处 $AC - B^2 = 0$ 时能否直接判定无极值？".into(),
        back: "**不能！** 当 $AC - B^2 = 0$ 时二阶判别法失效，必须回到极值定义（比较 $f(x,y) - f(x_0,y_0)$ 在邻域内是否保号）。\n\n反例：$f(x,y)=x^4+y^4$ 在 $(0,0)$ 有极小值，而 $g(x,y)=x^3+y^3$ 无极值。".into(),
        error_tag: Some("概念边界混淆".into()),
        attachments: None,
    })?;
    Ok(())
}

fn seed_cards_other(store: &ForgeStore, ids: &DemoIds) -> ForgeResult<()> {
    store.upsert_card(UpsertCardInput {
        id: Some("card-408-belady".into()),
        workspace_id: ids.ws.clone(),
        subject_id: ids.cs408.clone(),
        syllabus_node_id: Some(ids.n_os.clone()),
        kind: "mistake".into(),
        front: "哪些页面置换算法会出现 Belady 异常？为什么 LRU 不会？".into(),
        back: "**FIFO** 会出现 Belady 异常（分配物理块增多反而缺页率上升）。\n\n**LRU 与 OPT** 满足堆栈算法性质（$B(m) \\subseteq B(m+1)$），因此绝不会出现 Belady 异常。".into(),
        error_tag: Some("易混定理".into()),
        attachments: None,
    })?;
    store.upsert_card(UpsertCardInput {
        id: Some("card-eng-clause".into()),
        workspace_id: ids.ws.clone(),
        subject_id: ids.eng.clone(),
        syllabus_node_id: Some(ids.n_reading.clone()),
        kind: "flashcard".into(),
        front: "考研阅读中遇到「强转折词 + 细节举例」时，主旨句通常位于何处？".into(),
        back: "优先锁定 `however / yet / nonetheless` 之后的观点句；例子（for instance / quotes）本身只是论据，选项中照搬例子细节往往是**以偏概全**干扰项。".into(),
        error_tag: None,
        attachments: None,
    })?;
    Ok(())
}

fn seed_sessions(store: &ForgeStore, ids: &DemoIds) -> ForgeResult<()> {
    let now = Utc::now();
    let samples = [
        (0, &ids.math, 55 * 60, 4, "完成多元极值专题例题"),
        (0, &ids.cs408, 45 * 60, 5, "手推银行家算法安全序列"),
        (1, &ids.math, 90 * 60, 4, "泰勒展开真题刷题"),
        (1, &ids.eng, 45 * 60, 4, "精读 2021 Text 2"),
        (2, &ids.cs408, 80 * 60, 3, "虚拟内存分页地址转换"),
        (3, &ids.math, 75 * 60, 4, "中值定理构造辅助函数"),
        (4, &ids.pol, 40 * 60, 4, "马原辩证法选择题复盘"),
        (5, &ids.cs408, 65 * 60, 5, "红黑树与 B+ 树阶数计算"),
    ];
    let mut guard = store.lock()?;
    for (idx, (days_ago, subj, secs, u, summary)) in samples.iter().enumerate() {
        let start = now - Duration::days(*days_ago) - Duration::hours(2);
        let hlc = guard.next_hlc()?;
        let session = FocusSession {
            id: format!("demo-session-{idx}"),
            workspace_id: ids.ws.clone(),
            subject_id: (*subj).clone(),
            task_id: None,
            status: "completed".into(),
            goal_minutes: secs / 60,
            accumulated_secs: *secs,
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

fn seed_exams(store: &ForgeStore, ids: &DemoIds) -> ForgeResult<()> {
    let now = Utc::now();
    let specs = [
        (
            "阶段摸底模考 #1（全科）",
            21,
            356.0,
            [102.0, 106.0, 76.0, 72.0],
            vec![ids.n_hessian.clone(), ids.n_os.clone()],
            "数学大题计算耗时偏长，408 操作系统 PV 题漏判边界。",
        ),
        (
            "强化全真模考 #2（全科）",
            7,
            382.0,
            [118.0, 114.0, 79.0, 71.0],
            vec![ids.n_hessian.clone()],
            "选填正确率明显提升，多元条件极值大题仍需加强速度。",
        ),
    ];
    for (title, days_ago, total, scores, weak_nodes, note) in specs {
        store.create_exam(CreateExamInput {
            workspace_id: ids.ws.clone(),
            title: title.into(),
            exam_date: (now - Duration::days(days_ago))
                .format("%Y-%m-%d")
                .to_string(),
            total_score: total,
            full_score: 500.0,
            subject_scores: vec![
                ExamSubjectScore {
                    subject_id: ids.math.clone(),
                    score: scores[0],
                    full_score: 150.0,
                },
                ExamSubjectScore {
                    subject_id: ids.cs408.clone(),
                    score: scores[1],
                    full_score: 150.0,
                },
                ExamSubjectScore {
                    subject_id: ids.eng.clone(),
                    score: scores[2],
                    full_score: 100.0,
                },
                ExamSubjectScore {
                    subject_id: ids.pol.clone(),
                    score: scores[3],
                    full_score: 100.0,
                },
            ],
            weak_node_ids: weak_nodes,
            notes: Some(note.into()),
        })?;
    }
    Ok(())
}
