use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};

use crate::error::{ForgeError, ForgeResult};
use crate::focus::{row_to_focus, save_focus_row};
use crate::knowledge_ext::{load_point_opt, load_resource_opt, save_point_row, save_resource_row};
use crate::models::{MergeSubjectsInput, Subject, SubjectMergeReport};
use crate::roadmap::{row_to_draft, save_draft_row};
use crate::store::{
    append_oplog, get_meta, row_to_subject, save_subject_row, set_meta, ForgeStore, StoreInner,
};
use crate::tasks::{load_task_by_id, save_task_row};
use crate::vault::{load_card_opt, load_syllabus_opt, save_card_row, save_syllabus_row};

const MERGE_SNAPSHOT_KEY: &str = "last_subject_merge_snapshot";

#[derive(Debug, Serialize, Deserialize)]
struct SubjectMergeSnapshot {
    source_id: String,
    target_id: String,
    syllabus_ids: Vec<String>,
    task_ids: Vec<String>,
    session_ids: Vec<String>,
    card_ids: Vec<String>,
    point_ids: Vec<String>,
    resource_ids: Vec<String>,
    draft_ids: Vec<String>,
}

impl ForgeStore {
    pub fn has_undoable_subject_merge(&self) -> ForgeResult<bool> {
        let guard = self.lock()?;
        Ok(get_meta(&guard.conn, MERGE_SNAPSHOT_KEY)?
            .map(|v| !v.trim().is_empty())
            .unwrap_or(false))
    }

    pub fn merge_subjects(&self, input: MergeSubjectsInput) -> ForgeResult<SubjectMergeReport> {
        if input.source_subject_id == input.target_subject_id {
            return Err(ForgeError::Validation("来源科目与目标科目不能相同".into()));
        }
        let mut guard = self.lock()?;
        let mut src = load_subject_req(&guard.conn, &input.source_subject_id)?;
        let dst = load_subject_req(&guard.conn, &input.target_subject_id)?;
        if src.workspace_id != dst.workspace_id || src.workspace_id != input.workspace_id {
            return Err(ForgeError::Validation(
                "仅支持合并同一工作区下的科目".into(),
            ));
        }
        let snap = SubjectMergeSnapshot {
            source_id: src.id.clone(),
            target_id: dst.id.clone(),
            syllabus_ids: query_ids(&guard.conn, "syllabus_nodes", &src.id)?,
            task_ids: query_ids(&guard.conn, "tasks", &src.id)?,
            session_ids: query_ids(&guard.conn, "focus_sessions", &src.id)?,
            card_ids: query_ids(&guard.conn, "cards", &src.id)?,
            point_ids: query_ids(&guard.conn, "knowledge_points", &src.id)?,
            resource_ids: query_ids(&guard.conn, "study_resources", &src.id)?,
            draft_ids: query_ids(&guard.conn, "plan_drafts", &src.id)?,
        };
        let moved_count = reassign_subject_entities(&mut guard, &snap, &dst.id)?;
        src.deleted = true;
        let hlc = guard.next_hlc()?;
        src.updated_hlc = hlc.clone();
        save_subject_row(&guard.conn, &src)?;
        append_oplog(&guard.conn, &hlc, "subjects", &src.id, &src)?;
        set_meta(
            &guard.conn,
            MERGE_SNAPSHOT_KEY,
            &serde_json::to_string(&snap)?,
        )?;
        Ok(SubjectMergeReport {
            source_id: snap.source_id,
            target_id: snap.target_id,
            moved_count,
            can_undo: true,
        })
    }

    pub fn undo_subject_merge(&self) -> ForgeResult<SubjectMergeReport> {
        let mut guard = self.lock()?;
        let raw = get_meta(&guard.conn, MERGE_SNAPSHOT_KEY)?.unwrap_or_default();
        if raw.trim().is_empty() {
            return Err(ForgeError::NotFound("没有可撤销的科目合并记录".into()));
        }
        let snap: SubjectMergeSnapshot = serde_json::from_str(&raw)?;
        let mut src = load_subject_req(&guard.conn, &snap.source_id)?;
        src.deleted = false;
        let hlc = guard.next_hlc()?;
        src.updated_hlc = hlc.clone();
        save_subject_row(&guard.conn, &src)?;
        append_oplog(&guard.conn, &hlc, "subjects", &src.id, &src)?;
        let moved_count = reassign_subject_entities(&mut guard, &snap, &snap.source_id)?;
        set_meta(&guard.conn, MERGE_SNAPSHOT_KEY, "")?;
        Ok(SubjectMergeReport {
            source_id: snap.source_id,
            target_id: snap.target_id,
            moved_count,
            can_undo: false,
        })
    }
}

fn load_subject_req(conn: &Connection, id: &str) -> ForgeResult<Subject> {
    conn.query_row(
        "SELECT id, workspace_id, name, color, group_name, weekly_budget_minutes, target_weight, sort_order, updated_hlc, deleted FROM subjects WHERE id = ?1",
        params![id],
        row_to_subject,
    )
    .optional()?
    .ok_or_else(|| ForgeError::NotFound("科目不存在".into()))
}

fn query_ids(conn: &Connection, table: &str, subject_id: &str) -> ForgeResult<Vec<String>> {
    let sql = format!("SELECT id FROM {table} WHERE subject_id = ?1 AND deleted = 0");
    let mut stmt = conn.prepare(&sql)?;
    let ids = stmt
        .query_map(params![subject_id], |r| r.get(0))?
        .collect::<Result<Vec<String>, _>>()?;
    Ok(ids)
}

fn reassign_subject_entities(
    guard: &mut StoreInner,
    snap: &SubjectMergeSnapshot,
    dest_subject_id: &str,
) -> ForgeResult<usize> {
    let mut moved = 0_usize;
    moved += move_syllabi(guard, &snap.syllabus_ids, dest_subject_id)?;
    moved += move_tasks(guard, &snap.task_ids, dest_subject_id)?;
    moved += move_sessions(guard, &snap.session_ids, dest_subject_id)?;
    moved += move_cards(guard, &snap.card_ids, dest_subject_id)?;
    moved += move_points(guard, &snap.point_ids, dest_subject_id)?;
    moved += move_resources(guard, &snap.resource_ids, dest_subject_id)?;
    moved += move_drafts(guard, &snap.draft_ids, dest_subject_id)?;
    Ok(moved)
}

fn move_syllabi(guard: &mut StoreInner, ids: &[String], dest: &str) -> ForgeResult<usize> {
    let mut n = 0;
    for id in ids {
        if let Some(mut row) = load_syllabus_opt(&guard.conn, id)? {
            let hlc = guard.next_hlc()?;
            row.subject_id = dest.into();
            row.updated_hlc = hlc.clone();
            save_syllabus_row(&guard.conn, &row)?;
            append_oplog(&guard.conn, &hlc, "syllabus_nodes", &row.id, &row)?;
            n += 1;
        }
    }
    Ok(n)
}

fn move_tasks(guard: &mut StoreInner, ids: &[String], dest: &str) -> ForgeResult<usize> {
    let mut n = 0;
    for id in ids {
        if let Ok(mut row) = load_task_by_id(&guard.conn, id) {
            let hlc = guard.next_hlc()?;
            row.subject_id = dest.into();
            row.updated_hlc = hlc.clone();
            save_task_row(&guard.conn, &row)?;
            append_oplog(&guard.conn, &hlc, "tasks", &row.id, &row)?;
            n += 1;
        }
    }
    Ok(n)
}

fn move_sessions(guard: &mut StoreInner, ids: &[String], dest: &str) -> ForgeResult<usize> {
    let mut n = 0;
    for id in ids {
        let opt = guard.conn.query_row(
            "SELECT id, workspace_id, subject_id, task_id, status, mode, goal_minutes, accumulated_secs, effective_secs, started_at, last_resumed_at, ended_at, understanding, summary, updated_hlc, deleted FROM focus_sessions WHERE id = ?1",
            params![id],
            row_to_focus,
        ).optional()?;
        if let Some(mut row) = opt {
            let hlc = guard.next_hlc()?;
            row.subject_id = dest.into();
            row.updated_hlc = hlc.clone();
            save_focus_row(&guard.conn, &row)?;
            append_oplog(&guard.conn, &hlc, "focus_sessions", &row.id, &row)?;
            n += 1;
        }
    }
    Ok(n)
}

fn move_cards(guard: &mut StoreInner, ids: &[String], dest: &str) -> ForgeResult<usize> {
    let mut n = 0;
    for id in ids {
        if let Some(mut row) = load_card_opt(&guard.conn, id)? {
            let hlc = guard.next_hlc()?;
            row.subject_id = dest.into();
            row.updated_hlc = hlc.clone();
            save_card_row(&guard.conn, &row)?;
            append_oplog(&guard.conn, &hlc, "cards", &row.id, &row)?;
            n += 1;
        }
    }
    Ok(n)
}

fn move_points(guard: &mut StoreInner, ids: &[String], dest: &str) -> ForgeResult<usize> {
    let mut n = 0;
    for id in ids {
        if let Some(mut row) = load_point_opt(&guard.conn, id)? {
            let hlc = guard.next_hlc()?;
            row.subject_id = dest.into();
            row.updated_hlc = hlc.clone();
            save_point_row(&guard.conn, &row)?;
            append_oplog(&guard.conn, &hlc, "knowledge_points", &row.id, &row)?;
            n += 1;
        }
    }
    Ok(n)
}

fn move_resources(guard: &mut StoreInner, ids: &[String], dest: &str) -> ForgeResult<usize> {
    let mut n = 0;
    for id in ids {
        if let Some(mut row) = load_resource_opt(&guard.conn, id)? {
            let hlc = guard.next_hlc()?;
            row.subject_id = dest.into();
            row.updated_hlc = hlc.clone();
            save_resource_row(&guard.conn, &row)?;
            append_oplog(&guard.conn, &hlc, "study_resources", &row.id, &row)?;
            n += 1;
        }
    }
    Ok(n)
}

fn move_drafts(guard: &mut StoreInner, ids: &[String], dest: &str) -> ForgeResult<usize> {
    let mut n = 0;
    for id in ids {
        let opt = guard.conn.query_row(
            "SELECT id, workspace_id, source, category, subject_id, syllabus_node_id, title, rationale, suggested_date, estimated_minutes, status, updated_hlc, deleted FROM plan_drafts WHERE id = ?1",
            params![id],
            row_to_draft,
        ).optional()?;
        if let Some(mut row) = opt {
            let hlc = guard.next_hlc()?;
            row.subject_id = Some(dest.into());
            row.updated_hlc = hlc.clone();
            save_draft_row(&guard.conn, &row)?;
            append_oplog(&guard.conn, &hlc, "plan_drafts", &row.id, &row)?;
            n += 1;
        }
    }
    Ok(n)
}
