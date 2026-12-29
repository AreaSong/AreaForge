use rusqlite::{params, Connection, OptionalExtension};

use crate::error::ForgeResult;
use crate::exams::save_exam_row;
use crate::focus::save_focus_row;
use crate::models::{
    DailyReview, ExamRecord, FocusSession, KnowledgeCard, StudyTask, Subject, SyllabusNode,
    SyncApplyReport, SyncBatch, SyncRecord, Workspace,
};
use crate::store::{
    append_oplog, get_meta, save_subject_row, save_workspace_row, set_meta, ForgeStore,
};
use crate::tasks::{save_review_row, save_task_row};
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
        let mut applied = 0_usize;
        let mut skipped = 0_usize;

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
    // 严格 LWW（最后写入胜出）：仅当远端 HLC 严格大于本地时覆盖，实现幂等同步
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
        _ => return Ok(None),
    };
    let val = conn
        .query_row(sql, params![entity_id], |r| r.get(0))
        .optional()?;
    Ok(val)
}

fn persist_record_by_table(conn: &Connection, record: &SyncRecord) -> ForgeResult<bool> {
    match record.table.as_str() {
        "workspaces" => {
            let v: Workspace = serde_json::from_value(record.payload.clone())?;
            save_workspace_row(conn, &v)?;
            append_oplog(conn, &record.hlc, "workspaces", &v.id, &v)?;
        }
        "subjects" => {
            let v: Subject = serde_json::from_value(record.payload.clone())?;
            save_subject_row(conn, &v)?;
            append_oplog(conn, &record.hlc, "subjects", &v.id, &v)?;
        }
        "syllabus_nodes" => {
            let v: SyllabusNode = serde_json::from_value(record.payload.clone())?;
            save_syllabus_row(conn, &v)?;
            append_oplog(conn, &record.hlc, "syllabus_nodes", &v.id, &v)?;
        }
        "tasks" => {
            let v: StudyTask = serde_json::from_value(record.payload.clone())?;
            save_task_row(conn, &v)?;
            append_oplog(conn, &record.hlc, "tasks", &v.id, &v)?;
        }
        "focus_sessions" => {
            let v: FocusSession = serde_json::from_value(record.payload.clone())?;
            save_focus_row(conn, &v)?;
            append_oplog(conn, &record.hlc, "focus_sessions", &v.id, &v)?;
        }
        "cards" => {
            let v: KnowledgeCard = serde_json::from_value(record.payload.clone())?;
            save_card_row(conn, &v)?;
            append_oplog(conn, &record.hlc, "cards", &v.id, &v)?;
        }
        "exams" => {
            let v: ExamRecord = serde_json::from_value(record.payload.clone())?;
            save_exam_row(conn, &v)?;
            append_oplog(conn, &record.hlc, "exams", &v.id, &v)?;
        }
        "daily_reviews" => {
            let v: DailyReview = serde_json::from_value(record.payload.clone())?;
            save_review_row(conn, &v)?;
            append_oplog(conn, &record.hlc, "daily_reviews", &v.id, &v)?;
        }
        _ => return Ok(false),
    }
    Ok(true)
}
