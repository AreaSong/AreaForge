use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};
use uuid::Uuid;

use crate::error::{ForgeError, ForgeResult};
use crate::models::{
    CreateExamInput, ExamLossItem, ExamRecord, ExamSubjectScore, KnowledgeRetest,
    SubmitRetestInput, UpsertPlanDraftInput, UpsertRetestInput,
};
use crate::store::{append_oplog, ForgeStore};

impl ForgeStore {
    pub fn list_exams(&self, workspace_id: &str) -> ForgeResult<Vec<ExamRecord>> {
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT id, workspace_id, title, exam_date, total_score, full_score, target_score,
                    status, duration_minutes, subject_scores_json, weak_node_ids_json,
                    loss_items_json, notes, updated_hlc, deleted
             FROM exams WHERE workspace_id = ?1 AND deleted = 0 ORDER BY exam_date ASC, updated_hlc ASC",
        )?;
        let rows = stmt
            .query_map(params![workspace_id], row_to_exam)?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn create_exam(&self, input: CreateExamInput) -> ForgeResult<ExamRecord> {
        let title = input.title.trim().to_string();
        if title.is_empty() {
            return Err(ForgeError::Validation("模考名称不能为空".into()));
        }
        let mut guard = self.lock()?;
        let hlc = guard.next_hlc()?;
        let exam = ExamRecord {
            id: input.id.unwrap_or_else(|| Uuid::new_v4().to_string()),
            workspace_id: input.workspace_id,
            title,
            exam_date: input.exam_date,
            total_score: input.total_score,
            full_score: input.full_score.max(1.0),
            target_score: input.target_score.unwrap_or(380.0),
            status: normalize_exam_status(input.status.as_deref()),
            duration_minutes: input.duration_minutes.unwrap_or(180).clamp(15, 360),
            subject_scores: input.subject_scores,
            weak_node_ids: input.weak_node_ids,
            loss_items: input.loss_items.unwrap_or_default(),
            notes: input.notes.filter(|s| !s.trim().is_empty()),
            updated_hlc: hlc.clone(),
            deleted: false,
        };
        save_exam_row(&guard.conn, &exam)?;
        append_oplog(&guard.conn, &hlc, "exams", &exam.id, &exam)?;
        Ok(exam)
    }

    pub fn list_retests(&self, workspace_id: &str) -> ForgeResult<Vec<KnowledgeRetest>> {
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT id, workspace_id, title, method, point_ids_json, node_ids_json, status,
                    score, reflection, scheduled_date, completed_at, updated_hlc, deleted
             FROM knowledge_retests WHERE workspace_id = ?1 AND deleted = 0
             ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, scheduled_date DESC",
        )?;
        let rows = stmt
            .query_map(params![workspace_id], row_to_retest)?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn upsert_retest(&self, input: UpsertRetestInput) -> ForgeResult<KnowledgeRetest> {
        let title = input.title.trim().to_string();
        if title.is_empty() {
            return Err(ForgeError::Validation("专项复测名称不能为空".into()));
        }
        let mut guard = self.lock()?;
        let hlc = guard.next_hlc()?;
        let scheduled_date = input
            .scheduled_date
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| Utc::now().format("%Y-%m-%d").to_string());
        let retest = KnowledgeRetest {
            id: input.id.unwrap_or_else(|| Uuid::new_v4().to_string()),
            workspace_id: input.workspace_id,
            title,
            method: normalize_retest_method(&input.method),
            point_ids: input.point_ids,
            node_ids: input.node_ids,
            status: "pending".into(),
            score: None,
            reflection: String::new(),
            scheduled_date,
            completed_at: None,
            updated_hlc: hlc.clone(),
            deleted: false,
        };
        save_retest_row(&guard.conn, &retest)?;
        append_oplog(&guard.conn, &hlc, "knowledge_retests", &retest.id, &retest)?;
        Ok(retest)
    }

    pub fn submit_retest(&self, input: SubmitRetestInput) -> ForgeResult<KnowledgeRetest> {
        let retest = {
            let mut guard = self.lock()?;
            let Some(mut item) = load_retest_opt(&guard.conn, &input.retest_id)? else {
                return Err(ForgeError::NotFound("专项复测不存在".into()));
            };
            let hlc = guard.next_hlc()?;
            item.status = normalize_retest_result(&input.status);
            item.score = Some(input.score.clamp(0, 100));
            item.reflection = input.reflection.unwrap_or_default().trim().to_string();
            item.completed_at = Some(Utc::now().to_rfc3339());
            item.updated_hlc = hlc.clone();
            save_retest_row(&guard.conn, &item)?;
            append_oplog(&guard.conn, &hlc, "knowledge_retests", &item.id, &item)?;
            apply_retest_mastery(&mut guard, &item)?;
            item
        };
        if input.create_remedy_draft.unwrap_or(false) && retest.status != "passed" {
            let _ = self.upsert_plan_draft(UpsertPlanDraftInput {
                id: None,
                workspace_id: retest.workspace_id.clone(),
                source: Some("retest".into()),
                category: Some("task".into()),
                subject_id: None,
                syllabus_node_id: retest.node_ids.first().cloned(),
                title: format!("复测补救：二刷「{}」薄弱环节", retest.title),
                rationale: Some(format!(
                    "专项复测得分 {}，需针对性回补验证。",
                    retest.score.unwrap_or(0)
                )),
                suggested_date: Some(Utc::now().format("%Y-%m-%d").to_string()),
                estimated_minutes: Some(45),
            });
        }
        Ok(retest)
    }

    pub fn delete_retest(&self, retest_id: &str) -> ForgeResult<()> {
        let mut guard = self.lock()?;
        let Some(mut item) = load_retest_opt(&guard.conn, retest_id)? else {
            return Err(ForgeError::NotFound("专项复测不存在".into()));
        };
        item.deleted = true;
        let hlc = guard.next_hlc()?;
        item.updated_hlc = hlc.clone();
        save_retest_row(&guard.conn, &item)?;
        append_oplog(&guard.conn, &hlc, "knowledge_retests", &item.id, &item)?;
        Ok(())
    }
}

fn apply_retest_mastery(
    guard: &mut crate::store::StoreInner,
    retest: &KnowledgeRetest,
) -> ForgeResult<()> {
    let score = retest.score.unwrap_or(60).clamp(0, 100);
    let (pt_status, node_status) = if retest.status == "passed" {
        ("mastered", "verified")
    } else if retest.status == "partial" {
        ("applicable", "covered")
    } else {
        ("learning", "learning")
    };
    for pid in &retest.point_ids {
        if let Some(mut pt) = crate::knowledge_ext::load_point_opt(&guard.conn, pid)? {
            let hlc = guard.next_hlc()?;
            pt.mastery_score = score;
            pt.status = pt_status.into();
            pt.updated_hlc = hlc.clone();
            crate::knowledge_ext::save_point_row(&guard.conn, &pt)?;
            append_oplog(&guard.conn, &hlc, "knowledge_points", &pt.id, &pt)?;
        }
    }
    for nid in &retest.node_ids {
        if let Some(mut node) = crate::vault::load_syllabus_opt(&guard.conn, nid)? {
            let hlc = guard.next_hlc()?;
            node.mastery_score = score;
            node.status = node_status.into();
            node.updated_hlc = hlc.clone();
            crate::vault::save_syllabus_row(&guard.conn, &node)?;
            append_oplog(&guard.conn, &hlc, "syllabus_nodes", &node.id, &node)?;
        }
    }
    Ok(())
}

fn normalize_exam_status(s: Option<&str>) -> String {
    if s == Some("draft") {
        "draft".into()
    } else {
        "confirmed".into()
    }
}

fn normalize_retest_method(m: &str) -> String {
    match m {
        "recall_explain" | "basic_quiz" | "variant_apply" | "timed_synthesis" => m.into(),
        _ => "recall_explain".into(),
    }
}

fn normalize_retest_result(s: &str) -> String {
    match s {
        "passed" | "partial" | "failed" => s.into(),
        _ => "partial".into(),
    }
}

pub(crate) fn save_exam_row(conn: &Connection, e: &ExamRecord) -> ForgeResult<()> {
    let scores_json = serde_json::to_string(&e.subject_scores)?;
    let weak_json = serde_json::to_string(&e.weak_node_ids)?;
    let loss_json = serde_json::to_string(&e.loss_items)?;
    conn.execute(
        "INSERT INTO exams (
           id, workspace_id, title, exam_date, total_score, full_score, target_score,
           status, duration_minutes, subject_scores_json, weak_node_ids_json,
           loss_items_json, notes, updated_hlc, deleted
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)
         ON CONFLICT(id) DO UPDATE SET
           title = excluded.title,
           exam_date = excluded.exam_date,
           total_score = excluded.total_score,
           full_score = excluded.full_score,
           target_score = excluded.target_score,
           status = excluded.status,
           duration_minutes = excluded.duration_minutes,
           subject_scores_json = excluded.subject_scores_json,
           weak_node_ids_json = excluded.weak_node_ids_json,
           loss_items_json = excluded.loss_items_json,
           notes = excluded.notes,
           updated_hlc = excluded.updated_hlc,
           deleted = excluded.deleted",
        params![
            e.id,
            e.workspace_id,
            e.title,
            e.exam_date,
            e.total_score,
            e.full_score,
            e.target_score,
            e.status,
            e.duration_minutes,
            scores_json,
            weak_json,
            loss_json,
            e.notes,
            e.updated_hlc,
            e.deleted as i64
        ],
    )?;
    Ok(())
}

pub(crate) fn save_retest_row(conn: &Connection, r: &KnowledgeRetest) -> ForgeResult<()> {
    let pts = serde_json::to_string(&r.point_ids)?;
    let nodes = serde_json::to_string(&r.node_ids)?;
    conn.execute(
        "INSERT INTO knowledge_retests (
           id, workspace_id, title, method, point_ids_json, node_ids_json, status,
           score, reflection, scheduled_date, completed_at, updated_hlc, deleted
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
         ON CONFLICT(id) DO UPDATE SET
           title = excluded.title,
           method = excluded.method,
           point_ids_json = excluded.point_ids_json,
           node_ids_json = excluded.node_ids_json,
           status = excluded.status,
           score = excluded.score,
           reflection = excluded.reflection,
           scheduled_date = excluded.scheduled_date,
           completed_at = excluded.completed_at,
           updated_hlc = excluded.updated_hlc,
           deleted = excluded.deleted",
        params![
            r.id,
            r.workspace_id,
            r.title,
            r.method,
            pts,
            nodes,
            r.status,
            r.score,
            r.reflection,
            r.scheduled_date,
            r.completed_at,
            r.updated_hlc,
            r.deleted as i64
        ],
    )?;
    Ok(())
}

fn load_retest_opt(conn: &Connection, id: &str) -> ForgeResult<Option<KnowledgeRetest>> {
    conn.query_row(
        "SELECT id, workspace_id, title, method, point_ids_json, node_ids_json, status,
                score, reflection, scheduled_date, completed_at, updated_hlc, deleted
         FROM knowledge_retests WHERE id = ?1",
        params![id],
        row_to_retest,
    )
    .optional()
    .map_err(ForgeError::from)
}

fn row_to_exam(row: &rusqlite::Row<'_>) -> rusqlite::Result<ExamRecord> {
    let scores_raw: String = row.get(9)?;
    let weak_raw: String = row.get(10)?;
    let loss_raw: String = row.get(11)?;
    Ok(ExamRecord {
        id: row.get(0)?,
        workspace_id: row.get(1)?,
        title: row.get(2)?,
        exam_date: row.get(3)?,
        total_score: row.get(4)?,
        full_score: row.get(5)?,
        target_score: row.get(6)?,
        status: row.get(7)?,
        duration_minutes: row.get(8)?,
        subject_scores: serde_json::from_str::<Vec<ExamSubjectScore>>(&scores_raw)
            .unwrap_or_default(),
        weak_node_ids: serde_json::from_str::<Vec<String>>(&weak_raw).unwrap_or_default(),
        loss_items: serde_json::from_str::<Vec<ExamLossItem>>(&loss_raw).unwrap_or_default(),
        notes: row.get(12)?,
        updated_hlc: row.get(13)?,
        deleted: row.get::<_, i64>(14)? != 0,
    })
}

fn row_to_retest(row: &rusqlite::Row<'_>) -> rusqlite::Result<KnowledgeRetest> {
    let pts_raw: String = row.get(4)?;
    let nodes_raw: String = row.get(5)?;
    Ok(KnowledgeRetest {
        id: row.get(0)?,
        workspace_id: row.get(1)?,
        title: row.get(2)?,
        method: row.get(3)?,
        point_ids: serde_json::from_str(&pts_raw).unwrap_or_default(),
        node_ids: serde_json::from_str(&nodes_raw).unwrap_or_default(),
        status: row.get(6)?,
        score: row.get(7)?,
        reflection: row.get(8)?,
        scheduled_date: row.get(9)?,
        completed_at: row.get(10)?,
        updated_hlc: row.get(11)?,
        deleted: row.get::<_, i64>(12)? != 0,
    })
}
