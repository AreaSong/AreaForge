use chrono::{Duration, Utc};

use crate::error::ForgeResult;
use crate::models::{
    CreateExamInput, ExamLossItem, ExamSubjectScore, UpsertMotivationInput,
    UpsertPeriodReviewInput, UpsertPlanDraftInput, UpsertPointInput, UpsertResourceInput,
    UpsertRetestInput, UpsertStageInput,
};
use crate::seed::DemoIds;
use crate::store::ForgeStore;

pub(crate) fn seed_cockpit_entities(store: &ForgeStore, ids: &DemoIds) -> ForgeResult<()> {
    seed_points_and_resources(store, ids)?;
    seed_retests_and_exams(store, ids)?;
    seed_stages_drafts_and_motivations(store, ids)?;
    Ok(())
}

fn seed_points_and_resources(store: &ForgeStore, ids: &DemoIds) -> ForgeResult<()> {
    let pts = [
        (
            "pt-hessian",
            &ids.math,
            &ids.n_hessian,
            "二元函数驻点 $AC-B^2=0$ 边界判定",
            "易错：不可直接判无极值，需回到保号定义",
            "learning",
            48,
        ),
        (
            "pt-taylor",
            &ids.math,
            &ids.n_limit,
            "泰勒公式凑阶原则与余项估计",
            "上下同阶展开，避免高阶漏项",
            "mastered",
            86,
        ),
        (
            "pt-belady",
            &ids.os,
            &ids.n_os,
            "页面置换堆栈性质与 Belady 异常",
            "仅 FIFO 出现，LRU/OPT 绝不出现",
            "applicable",
            68,
        ),
        (
            "pt-bplus",
            &ids.ds,
            &ids.n_ds,
            "B 树与 B+ 树关键字数及分裂合并",
            "区分非叶节点是否存数据记录指针",
            "applicable",
            72,
        ),
    ];
    for (id, subj, node, title, note, status, score) in pts {
        store.upsert_knowledge_point(UpsertPointInput {
            id: Some(id.into()),
            workspace_id: ids.ws.clone(),
            subject_id: subj.clone(),
            syllabus_node_id: Some(node.clone()),
            title: title.into(),
            boundary_note: Some(note.into()),
            status: Some(status.into()),
            mastery_score: Some(score),
        })?;
    }
    store.upsert_resource(UpsertResourceInput {
        id: Some("res-math-extrema".into()),
        workspace_id: ids.ws.clone(),
        subject_id: ids.math.clone(),
        syllabus_node_id: Some(ids.n_hessian.clone()),
        kind: Some("note".into()),
        title: "多元函数条件极值与边界排查清单（Markdown+LaTeX）".into(),
        content_markdown: "### 一、拉格朗日乘数法闭环步骤\n1. 构造辅助函数 $L(x,y,\\lambda) = f(x,y) + \\lambda \\varphi(x,y)$。\n2. 解驻点方程组，**同时检查约束边界与不可导点**。\n\n$$\\nabla f(x,y) + \\lambda \\nabla \\varphi(x,y) = 0$$\n\n### 二、高频失分提醒\n- 闭区域最值题绝不能只算内部驻点，必须单独比较边界极值。".into(),
        external_url: None,
        attachments: None,
        progress_percent: Some(65),
    })?;
    Ok(())
}

fn seed_retests_and_exams(store: &ForgeStore, ids: &DemoIds) -> ForgeResult<()> {
    let now = Utc::now();
    store.upsert_retest(UpsertRetestInput {
        id: Some("retest-math-os-1".into()),
        workspace_id: ids.ws.clone(),
        title: "多元极值 + 页面置换跨科专项复测".into(),
        method: "variant_apply".into(),
        point_ids: vec!["pt-hessian".into(), "pt-belady".into()],
        node_ids: vec![ids.n_hessian.clone(), ids.n_os.clone()],
        scheduled_date: Some(now.format("%Y-%m-%d").to_string()),
    })?;

    store.create_exam(CreateExamInput {
        id: Some("exam-sim-1".into()),
        workspace_id: ids.ws.clone(),
        title: "阶段摸底全真模考 #1".into(),
        exam_date: (now - Duration::days(21)).format("%Y-%m-%d").to_string(),
        total_score: 356.0,
        full_score: 500.0,
        target_score: Some(380.0),
        status: Some("confirmed".into()),
        duration_minutes: Some(180),
        subject_scores: vec![
            ExamSubjectScore {
                subject_id: ids.math.clone(),
                score: 102.0,
                full_score: 150.0,
            },
            ExamSubjectScore {
                subject_id: ids.ds.clone(),
                score: 106.0,
                full_score: 150.0,
            },
            ExamSubjectScore {
                subject_id: ids.eng.clone(),
                score: 76.0,
                full_score: 100.0,
            },
            ExamSubjectScore {
                subject_id: ids.pol.clone(),
                score: 72.0,
                full_score: 100.0,
            },
        ],
        weak_node_ids: vec![ids.n_hessian.clone(), ids.n_os.clone()],
        loss_items: Some(vec![
            ExamLossItem {
                id: "loss-1".into(),
                subject_id: Some(ids.math.clone()),
                syllabus_node_id: Some(ids.n_hessian.clone()),
                lost_score: 12.0,
                reason_category: "概念漏洞".into(),
                detail: "条件极值漏判闭区域边界点".into(),
            },
            ExamLossItem {
                id: "loss-2".into(),
                subject_id: Some(ids.os.clone()),
                syllabus_node_id: Some(ids.n_os.clone()),
                lost_score: 8.0,
                reason_category: "时间失控".into(),
                detail: "PV 同步大题草稿凌乱超时".into(),
            },
        ]),
        notes: Some("数学大题计算耗时偏长，408 操作系统 PV 题漏判边界。".into()),
    })?;

    store.create_exam(CreateExamInput {
        id: Some("exam-sim-2".into()),
        workspace_id: ids.ws.clone(),
        title: "强化全真模考 #2".into(),
        exam_date: (now - Duration::days(7)).format("%Y-%m-%d").to_string(),
        total_score: 382.0,
        full_score: 500.0,
        target_score: Some(390.0),
        status: Some("confirmed".into()),
        duration_minutes: Some(180),
        subject_scores: vec![
            ExamSubjectScore {
                subject_id: ids.math.clone(),
                score: 118.0,
                full_score: 150.0,
            },
            ExamSubjectScore {
                subject_id: ids.ds.clone(),
                score: 114.0,
                full_score: 150.0,
            },
            ExamSubjectScore {
                subject_id: ids.eng.clone(),
                score: 79.0,
                full_score: 100.0,
            },
            ExamSubjectScore {
                subject_id: ids.pol.clone(),
                score: 71.0,
                full_score: 100.0,
            },
        ],
        weak_node_ids: vec![ids.n_hessian.clone()],
        loss_items: Some(vec![ExamLossItem {
            id: "loss-3".into(),
            subject_id: Some(ids.math.clone()),
            syllabus_node_id: Some(ids.n_hessian.clone()),
            lost_score: 7.0,
            reason_category: "计算粗心".into(),
            detail: "二阶偏导混合项符号写反".into(),
        }]),
        notes: Some("选填正确率明显提升，多元条件极值大题仍需加强速度。".into()),
    })?;
    Ok(())
}

fn seed_stages_drafts_and_motivations(store: &ForgeStore, ids: &DemoIds) -> ForgeResult<()> {
    let now = Utc::now();
    let stages = [
        (
            "stage-base",
            "一轮基础夯实",
            "sustain",
            -30,
            30,
            220,
            "完成高数 + 408 全考纲首轮覆盖与核心卡片沉淀",
            0,
        ),
        (
            "stage-reinforce",
            "二轮真题强化",
            "reinforce",
            31,
            110,
            320,
            "近 15 年真题二刷 + 高频薄弱点闭卷复测全绿",
            1,
        ),
        (
            "stage-sprint",
            "三轮全真冲刺",
            "sprint",
            111,
            180,
            260,
            "每周 2 场全真限时模考 + 错题清零",
            2,
        ),
    ];
    for (id, name, mode, s_off, e_off, hrs, goal, order) in stages {
        store.upsert_stage(UpsertStageInput {
            id: Some(id.into()),
            workspace_id: ids.ws.clone(),
            name: name.into(),
            mode: mode.into(),
            start_date: (now + Duration::days(s_off)).format("%Y-%m-%d").to_string(),
            end_date: (now + Duration::days(e_off)).format("%Y-%m-%d").to_string(),
            target_hours: hrs,
            milestone_goal: Some(goal.into()),
            sort_order: Some(order),
        })?;
    }

    store.upsert_plan_draft(UpsertPlanDraftInput {
        id: Some("draft-exam-remedy".into()),
        workspace_id: ids.ws.clone(),
        source: Some("exam_remedy".into()),
        category: Some("task".into()),
        subject_id: Some(ids.math.clone()),
        syllabus_node_id: Some(ids.n_hessian.clone()),
        title: "模考补救：专项重刷 5 道多元极值与边界判别大题".into(),
        rationale: Some("强化模考 #2 在多元函数极值丢分 7 分，建议本周期优先补齐。".into()),
        suggested_date: Some(now.format("%Y-%m-%d").to_string()),
        estimated_minutes: Some(50),
    })?;
    store.upsert_plan_draft(UpsertPlanDraftInput {
        id: Some("draft-review-focus".into()),
        workspace_id: ids.ws.clone(),
        source: Some("period_review".into()),
        category: Some("task".into()),
        subject_id: Some(ids.co.clone()),
        syllabus_node_id: None,
        title: "周审纠偏：补齐计组 Cache 映射本周预算缺口 60 分钟".into(),
        rationale: Some("408 计组本周有效转化率偏低，建议拆分 2 轮 30m 番茄推进。".into()),
        suggested_date: Some((now + Duration::days(1)).format("%Y-%m-%d").to_string()),
        estimated_minutes: Some(60),
    })?;

    store.upsert_period_review(UpsertPeriodReviewInput {
        id: Some("period-week-1".into()),
        workspace_id: ids.ws.clone(),
        period_kind: "weekly".into(),
        period_label: "本周督战审判报告".into(),
        start_date: (now - Duration::days(6)).format("%Y-%m-%d").to_string(),
        end_date: now.format("%Y-%m-%d").to_string(),
        biggest_shortcoming: "408 计组与操作系统投入偏晚，集中在晚间导致有效转化率偏低。".into(),
        single_next_focus: "下周把 408 难题拆到上午第二黄金段，每天保底 1 轮 45m 深度专注。".into(),
        facts: Some(serde_json::json!({ "completionRate": 76, "effectiveRatio": 88 })),
        status: Some("confirmed".into()),
        send_to_draft: Some(false),
    })?;

    let motivations = [
        ("mot-why", "vault_why", "为什么开始这场备考", "不是为了向谁证明，而是为了亲手拿到进入更好技术平台与自主人生的入场券。"),
        ("mot-fear", "vault_fear", "最不想回到的状态", "每天刷手机到凌晨、明明焦虑却一题没动、用虚假忙碌自我安慰的无力感。"),
        ("mot-quote-1", "quote", "低阻力启动法则", "学不下去的时候不需要赢下整天，只要按下 5 分钟计时器、写下第一行公式，惯性就会站在你这边。"),
    ];
    for (id, kind, title, content) in motivations {
        store.upsert_motivation(UpsertMotivationInput {
            id: Some(id.into()),
            workspace_id: ids.ws.clone(),
            kind: kind.into(),
            title: title.into(),
            content: content.into(),
            media_url: None,
            pinned: Some(true),
        })?;
    }
    Ok(())
}
