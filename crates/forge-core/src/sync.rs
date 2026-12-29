use rusqlite::{params, Connection, OptionalExtension};

use crate::error::ForgeResult;
use crate::focus::save_focus_row;
use crate::knowledge_ext::{save_canvas_layout_row, save_point_row, save_resource_row};
use crate::models::{
    CanvasLayoutNode, DailyReview, ExamRecord, FocusSession, KnowledgeCard, KnowledgePoint,
    KnowledgeRetest, MotivationEntry, PeriodReview, PlanDraft, RoadmapStage, StudyResource,
    StudyTask, Subject, SyllabusNode, SyncApplyReport, SyncBatch, SyncRecord, Workspace,
};
use crate::roadmap::{save_draft_row, save_motivation_row, save_period_review_row, save_stage_row};
use crate::store::{
    append_oplog, get_meta, save_subject_row, save_workspace_row, set_meta, ForgeStore,
};
use crate::tasks::{save_review_row, save_task_row};
use crate::testing::{save_exam_row, save_retest_row};
use crate::vault::{save_card_row, save_syllabus_row};

impl ForgeStore {
    pub fn export_changes(&self, since_hlc: &str, limit: usize) -> ForgeResult<SyncBatch> {
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT hlc, entity_table, entity_id, payload_json
             FROM sync_oplog
             WHERE hlc > ?1
             ORDER BY hlc ASC
             LIMIT ?2",
        )?;
        let cap = limit.clamp(1, 2000) as i64;
        let records = stmt
            .query_map(params![since_hlc, cap], |row| {
                let raw: String = row.get(3)?;
                let payload = serde_json::from_str(&raw).unwrap_or(serde_json::Value::Null);
                Ok(SyncRecord {
                    hlc: row.get(0)?,
                    table: row.get(1)?,
                    entity_id: row.get(2)?,
                    payload,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;

        let latest_hlc = records
            .last()
            .map(|r| r.hlc.clone())
            .or_else(|| get_meta(&guard.conn, "last_hlc").ok().flatten())
            .unwrap_or_else(|| since_hlc.to_string());

        Ok(SyncBatch {
            source_node_id: guard.clock.node_id().to_string(),
            since_hlc: since_hlc.to_string(),
            latest_hlc,
            records,
        })
    }

    pub fn apply_changes(&self, batch: &SyncBatch) -> ForgeResult<SyncApplyReport> {
        let mut guard = self.lock()?;
        let (mut applied, mut skipped) = (0_usize, 0_usize);
        for record in &batch.records {
            if apply_single_record(&guard.conn, record)? {
                applied += 1;
            } else {
                skipped += 1;
            }
            guard.observe_hlc(&record.hlc)?;
        }
        let latest_hlc = get_meta(&guard.conn, "last_hlc")?.unwrap_or_default();
        if !batch.latest_hlc.is_empty() {
            set_meta(&guard.conn, "last_synced_hlc", &batch.latest_hlc)?;
        }
        Ok(SyncApplyReport {
            applied,
            skipped,
            latest_hlc,
        })
    }
}

fn apply_single_record(conn: &Connection, record: &SyncRecord) -> ForgeResult<bool> {
    let Some(local_hlc) = lookup_entity_hlc(conn, &record.table, &record.entity_id)? else {
        return persist_record_by_table(conn, record);
    };
    if record.hlc <= local_hlc {
        return Ok(false);
    }
    persist_record_by_table(conn, record)
}

fn lookup_entity_hlc(
    conn: &Connection,
    table: &str,
    entity_id: &str,
) -> ForgeResult<Option<String>> {
    let sql = match table {
        "workspaces" => "SELECT updated_hlc FROM workspaces WHERE id = ?1",
        "subjects" => "SELECT updated_hlc FROM subjects WHERE id = ?1",
        "syllabus_nodes" => "SELECT updated_hlc FROM syllabus_nodes WHERE id = ?1",
        "tasks" => "SELECT updated_hlc FROM tasks WHERE id = ?1",
        "focus_sessions" => "SELECT updated_hlc FROM focus_sessions WHERE id = ?1",
        "cards" => "SELECT updated_hlc FROM cards WHERE id = ?1",
        "exams" => "SELECT updated_hlc FROM exams WHERE id = ?1",
        "daily_reviews" => "SELECT updated_hlc FROM daily_reviews WHERE id = ?1",
        "knowledge_points" => "SELECT updated_hlc FROM knowledge_points WHERE id = ?1",
        "study_resources" => "SELECT updated_hlc FROM study_resources WHERE id = ?1",
        "knowledge_retests" => "SELECT updated_hlc FROM knowledge_retests WHERE id = ?1",
        "roadmap_stages" => "SELECT updated_hlc FROM roadmap_stages WHERE id = ?1",
        "plan_drafts" => "SELECT updated_hlc FROM plan_drafts WHERE id = ?1",
        "period_reviews" => "SELECT updated_hlc FROM period_reviews WHERE id = ?1",
        "motivation_entries" => "SELECT updated_hlc FROM motivation_entries WHERE id = ?1",
        "canvas_layouts" => "SELECT updated_hlc FROM canvas_layouts WHERE entity_key = ?1",
        _ => return Ok(None),
    };
    Ok(conn
        .query_row(sql, params![entity_id], |r| r.get(0))
        .optional()?)
}

fn persist_record_by_table(conn: &Connection, rec: &SyncRecord) -> ForgeResult<bool> {
    let p = rec.payload.clone();
    match rec.table.as_str() {
        "workspaces" => save_and_log(
            conn,
            &rec.hlc,
            "workspaces",
            p,
            |c, v: &Workspace| save_workspace_row(c, v),
            |v| &v.id,
        ),
        "subjects" => save_and_log(
            conn,
            &rec.hlc,
            "subjects",
            p,
            |c, v: &Subject| save_subject_row(c, v),
            |v| &v.id,
        ),
        "syllabus_nodes" => save_and_log(
            conn,
            &rec.hlc,
            "syllabus_nodes",
            p,
            |c, v: &SyllabusNode| save_syllabus_row(c, v),
            |v| &v.id,
        ),
        "tasks" => save_and_log(
            conn,
            &rec.hlc,
            "tasks",
            p,
            |c, v: &StudyTask| save_task_row(c, v),
            |v| &v.id,
        ),
        "focus_sessions" => save_and_log(
            conn,
            &rec.hlc,
            "focus_sessions",
            p,
            |c, v: &FocusSession| save_focus_row(c, v),
            |v| &v.id,
        ),
        "cards" => save_and_log(
            conn,
            &rec.hlc,
            "cards",
            p,
            |c, v: &KnowledgeCard| save_card_row(c, v),
            |v| &v.id,
        ),
        "exams" => save_and_log(
            conn,
            &rec.hlc,
            "exams",
            p,
            |c, v: &ExamRecord| save_exam_row(c, v),
            |v| &v.id,
        ),
        "daily_reviews" => save_and_log(
            conn,
            &rec.hlc,
            "daily_reviews",
            p,
            |c, v: &DailyReview| save_review_row(c, v),
            |v| &v.id,
        ),
        "knowledge_points" => save_and_log(
            conn,
            &rec.hlc,
            "knowledge_points",
            p,
            |c, v: &KnowledgePoint| save_point_row(c, v),
            |v| &v.id,
        ),
        "study_resources" => save_and_log(
            conn,
            &rec.hlc,
            "study_resources",
            p,
            |c, v: &StudyResource| save_resource_row(c, v),
            |v| &v.id,
        ),
        "knowledge_retests" => save_and_log(
            conn,
            &rec.hlc,
            "knowledge_retests",
            p,
            |c, v: &KnowledgeRetest| save_retest_row(c, v),
            |v| &v.id,
        ),
        "roadmap_stages" => save_and_log(
            conn,
            &rec.hlc,
            "roadmap_stages",
            p,
            |c, v: &RoadmapStage| save_stage_row(c, v),
            |v| &v.id,
        ),
        "plan_drafts" => save_and_log(
            conn,
            &rec.hlc,
            "plan_drafts",
            p,
            |c, v: &PlanDraft| save_draft_row(c, v),
            |v| &v.id,
        ),
        "period_reviews" => save_and_log(
            conn,
            &rec.hlc,
            "period_reviews",
            p,
            |c, v: &PeriodReview| save_period_review_row(c, v),
            |v| &v.id,
        ),
        "motivation_entries" => save_and_log(
            conn,
            &rec.hlc,
            "motivation_entries",
            p,
            |c, v: &MotivationEntry| save_motivation_row(c, v),
            |v| &v.id,
        ),
        "canvas_layouts" => save_and_log(
            conn,
            &rec.hlc,
            "canvas_layouts",
            p,
            |c, v: &CanvasLayoutNode| save_canvas_layout_row(c, v),
            |v| &v.entity_key,
        ),
        _ => Ok(false),
    }
}

fn save_and_log<T, FSave, FId>(
    conn: &Connection,
    hlc: &str,
    table: &str,
    payload: serde_json::Value,
    save_fn: FSave,
    id_fn: FId,
) -> ForgeResult<bool>
where
    T: serde::de::DeserializeOwned + serde::Serialize,
    FSave: Fn(&Connection, &T) -> ForgeResult<()>,
    FId: Fn(&T) -> &str,
{
    let val: T = serde_json::from_value(payload)?;
    save_fn(conn, &val)?;
    append_oplog(conn, hlc, table, id_fn(&val), &val)?;
    Ok(true)
}
