use rusqlite::{params, Connection};
use sha2::{Digest, Sha256};

use crate::error::{ForgeError, ForgeResult};
use crate::knowledge_ext::{
    load_point_opt, load_resource_opt, row_to_point, row_to_resource, save_point_row,
    save_resource_row,
};
use crate::models::{
    ArchivedItemsPayload, CardReviewLog, KnowledgeCard, RestoreArchivedInput,
    RestoreCardSnapshotInput, SystemDiagnostics, TableCountStat, Workspace,
};
use crate::store::{
    append_oplog, get_meta, load_workspace_opt, row_to_workspace, save_workspace_row, set_meta,
    ForgeStore,
};
use crate::tasks::{load_task_by_id, row_to_task, save_task_row};
use crate::vault::{
    load_card_opt, load_syllabus_opt, refresh_node_mastery, row_to_card, row_to_syllabus,
    save_card_row, save_syllabus_row,
};

/// 通过文件头魔数校验真实附件类型，与服务端保持一致（PNG / JPEG / WebP / PDF）。
pub fn detect_attachment_mime(bytes: &[u8]) -> Option<&'static str> {
    if bytes.starts_with(b"\x89PNG") {
        Some("image/png")
    } else if bytes.starts_with(b"\xFF\xD8\xFF") {
        Some("image/jpeg")
    } else if bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WEBP") {
        Some("image/webp")
    } else if bytes.starts_with(b"%PDF") {
        Some("application/pdf")
    } else {
        None
    }
}

pub fn sha256_hex(bytes: &[u8]) -> String {
    format!("{:x}", Sha256::digest(bytes))
}

impl ForgeStore {
    pub fn list_workspaces(&self) -> ForgeResult<Vec<Workspace>> {
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT id, name, target_exam_date, daily_goal_minutes, recovery_stage,
                    recovery_started_at, updated_hlc, deleted
             FROM workspaces WHERE deleted = 0 ORDER BY updated_hlc ASC",
        )?;
        let rows = stmt
            .query_map([], row_to_workspace)?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn switch_workspace(&self, workspace_id: &str) -> ForgeResult<Workspace> {
        let guard = self.lock()?;
        let Some(ws) = load_workspace_opt(&guard.conn, workspace_id)? else {
            return Err(ForgeError::NotFound("目标工作区不存在".into()));
        };
        if ws.deleted {
            return Err(ForgeError::Validation("该工作区已归档，无法切换".into()));
        }
        set_meta(&guard.conn, "active_workspace_id", &ws.id)?;
        Ok(ws)
    }

    pub fn delete_workspace(&self, workspace_id: &str) -> ForgeResult<()> {
        let all = self.list_workspaces()?;
        if all.len() <= 1 {
            return Err(ForgeError::Validation("至少保留一个有效备考工作区".into()));
        }
        let mut guard = self.lock()?;
        let Some(mut ws) = load_workspace_opt(&guard.conn, workspace_id)? else {
            return Err(ForgeError::NotFound("工作区不存在".into()));
        };
        ws.deleted = true;
        let hlc = guard.next_hlc()?;
        ws.updated_hlc = hlc.clone();
        save_workspace_row(&guard.conn, &ws)?;
        append_oplog(&guard.conn, &hlc, "workspaces", &ws.id, &ws)?;
        if get_meta(&guard.conn, "active_workspace_id")?.as_deref() == Some(workspace_id) {
            if let Some(next_ws) = all.iter().find(|w| w.id != workspace_id) {
                set_meta(&guard.conn, "active_workspace_id", &next_ws.id)?;
            }
        }
        Ok(())
    }

    pub fn list_archived_items(&self, workspace_id: &str) -> ForgeResult<ArchivedItemsPayload> {
        let guard = self.lock()?;
        let syllabus_nodes = query_archived_syllabi(&guard.conn, workspace_id)?;
        let tasks = query_archived_rows(
            &guard.conn,
            "SELECT id, workspace_id, subject_id, syllabus_node_id, title, planned_date, priority, estimated_minutes, completed, completed_at, updated_hlc, deleted FROM tasks WHERE workspace_id = ?1 AND deleted = 1 ORDER BY updated_hlc DESC LIMIT 60",
            workspace_id,
            row_to_task,
        )?;
        let cards = query_archived_rows(
            &guard.conn,
            "SELECT id, workspace_id, subject_id, syllabus_node_id, kind, front, back, error_tag, mastery_state, revision, last_practice_passed, practice_count, attachments_json, stability, difficulty, reps, lapses, due_at, updated_hlc, deleted FROM cards WHERE workspace_id = ?1 AND deleted = 1 ORDER BY updated_hlc DESC LIMIT 60",
            workspace_id,
            row_to_card,
        )?;
        let knowledge_points = query_archived_rows(
            &guard.conn,
            "SELECT id, workspace_id, subject_id, syllabus_node_id, title, boundary_note, status, mastery_score, updated_hlc, deleted FROM knowledge_points WHERE workspace_id = ?1 AND deleted = 1 ORDER BY updated_hlc DESC LIMIT 60",
            workspace_id,
            row_to_point,
        )?;
        let resources = query_archived_rows(
            &guard.conn,
            "SELECT id, workspace_id, subject_id, syllabus_node_id, kind, title, content_markdown, external_url, attachments_json, progress_percent, updated_hlc, deleted FROM study_resources WHERE workspace_id = ?1 AND deleted = 1 ORDER BY updated_hlc DESC LIMIT 60",
            workspace_id,
            row_to_resource,
        )?;
        Ok(ArchivedItemsPayload {
            syllabus_nodes,
            tasks,
            cards,
            knowledge_points,
            resources,
        })
    }

    pub fn restore_archived_item(&self, input: RestoreArchivedInput) -> ForgeResult<()> {
        let mut guard = self.lock()?;
        let hlc = guard.next_hlc()?;
        let id = &input.entity_id;
        match input.table.as_str() {
            "syllabus_nodes" => restore_syllabus(&guard.conn, id, &hlc),
            "tasks" => restore_task(&guard.conn, id, &hlc),
            "cards" => restore_card(&guard.conn, id, &hlc),
            "knowledge_points" => restore_point(&guard.conn, id, &hlc),
            "study_resources" => restore_resource(&guard.conn, id, &hlc),
            _ => Err(ForgeError::Validation("不支持恢复该实体类型".into())),
        }
    }

    pub fn restore_card_snapshot(
        &self,
        input: RestoreCardSnapshotInput,
    ) -> ForgeResult<KnowledgeCard> {
        let mut guard = self.lock()?;
        let mut card = load_card_opt(&guard.conn, &input.card_id)?
            .ok_or_else(|| ForgeError::NotFound("卡片不存在".into()))?;
        card.stability = input.stability;
        card.difficulty = input.difficulty;
        card.reps = input.reps;
        card.lapses = input.lapses;
        card.due_at = input.due_at;
        card.mastery_state = input.mastery_state;
        let hlc = guard.next_hlc()?;
        card.updated_hlc = hlc.clone();
        save_card_row(&guard.conn, &card)?;
        append_oplog(&guard.conn, &hlc, "cards", &card.id, &card)?;
        guard.conn.execute(
            "DELETE FROM card_reviews WHERE id = (
               SELECT id FROM card_reviews WHERE card_id = ?1 ORDER BY reviewed_at DESC LIMIT 1
             )",
            params![card.id],
        )?;
        if let Some(node_id) = card.syllabus_node_id.as_deref() {
            let node_hlc = guard.next_hlc()?;
            refresh_node_mastery(&guard.conn, node_id, &node_hlc)?;
        }
        Ok(card)
    }

    pub fn list_card_reviews(&self, card_id: &str) -> ForgeResult<Vec<CardReviewLog>> {
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT id, card_id, rating, duration_ms, reviewed_at
             FROM card_reviews WHERE card_id = ?1 ORDER BY reviewed_at DESC LIMIT 30",
        )?;
        let rows = stmt
            .query_map(params![card_id], |r| {
                Ok(CardReviewLog {
                    id: r.get(0)?,
                    card_id: r.get(1)?,
                    rating: r.get(2)?,
                    duration_ms: r.get(3)?,
                    reviewed_at: r.get(4)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn get_system_diagnostics(&self, workspace_id: &str) -> ForgeResult<SystemDiagnostics> {
        let guard = self.lock()?;
        let journal_mode: String = guard
            .conn
            .query_row("PRAGMA journal_mode", [], |r| r.get(0))
            .unwrap_or_else(|_| "wal".into());
        let page_count: i64 = guard
            .conn
            .query_row("PRAGMA page_count", [], |r| r.get(0))
            .unwrap_or(0);
        let page_size: i64 = guard
            .conn
            .query_row("PRAGMA page_size", [], |r| r.get(0))
            .unwrap_or(4096);
        let oplog_count: i64 =
            guard
                .conn
                .query_row("SELECT COUNT(*) FROM sync_oplog", [], |r| r.get(0))?;
        let (attachment_count, attachment_bytes): (i64, i64) = guard.conn.query_row(
            "SELECT COUNT(*), COALESCE(SUM(size_bytes), 0) FROM attachments",
            [],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )?;
        let tables = collect_table_stats(&guard.conn, workspace_id)?;
        Ok(SystemDiagnostics {
            version: env!("CARGO_PKG_VERSION").to_string(),
            journal_mode,
            db_size_bytes: page_count * page_size,
            oplog_count,
            attachment_count,
            attachment_bytes,
            node_id: guard.clock.node_id().to_string(),
            last_hlc: get_meta(&guard.conn, "last_hlc")?.unwrap_or_default(),
            last_synced_hlc: get_meta(&guard.conn, "last_synced_hlc")?.unwrap_or_default(),
            tables,
        })
    }
}

fn query_archived_syllabi(
    conn: &Connection,
    workspace_id: &str,
) -> ForgeResult<Vec<crate::models::SyllabusNode>> {
    let mut stmt = conn.prepare(
        "SELECT n.id, n.subject_id, n.parent_id, n.title, n.status, n.importance, n.mastery_score, n.sort_order, n.updated_hlc, n.deleted
         FROM syllabus_nodes n INNER JOIN subjects s ON s.id = n.subject_id
         WHERE s.workspace_id = ?1 AND n.deleted = 1 ORDER BY n.updated_hlc DESC LIMIT 60",
    )?;
    let rows = stmt
        .query_map(params![workspace_id], row_to_syllabus)?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}

fn query_archived_rows<T, F>(
    conn: &Connection,
    sql: &str,
    workspace_id: &str,
    mapper: F,
) -> ForgeResult<Vec<T>>
where
    F: FnMut(&rusqlite::Row<'_>) -> rusqlite::Result<T>,
{
    let mut stmt = conn.prepare(sql)?;
    let rows = stmt
        .query_map(params![workspace_id], mapper)?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}

fn collect_table_stats(conn: &Connection, workspace_id: &str) -> ForgeResult<Vec<TableCountStat>> {
    let defs = [
        ("subjects", "备考科目"),
        ("tasks", "学习任务"),
        ("focus_sessions", "专注会话"),
        ("cards", "闪卡与错题"),
        ("knowledge_points", "独立考点"),
        ("study_resources", "学习资料"),
        ("knowledge_retests", "专项复测"),
        ("exams", "模拟考试"),
        ("roadmap_stages", "路线阶段"),
        ("plan_drafts", "投入草稿"),
        ("period_reviews", "周期复盘"),
        ("daily_reviews", "每日复盘"),
        ("motivation_entries", "动机保险箱"),
    ];
    let mut stats = Vec::with_capacity(defs.len() + 1);
    for (tbl, label) in defs {
        let sql = format!(
            "SELECT SUM(CASE WHEN deleted = 0 THEN 1 ELSE 0 END), SUM(CASE WHEN deleted = 1 THEN 1 ELSE 0 END)
             FROM {tbl} WHERE workspace_id = ?1"
        );
        let (a, d): (Option<i64>, Option<i64>) =
            conn.query_row(&sql, params![workspace_id], |r| Ok((r.get(0)?, r.get(1)?)))?;
        stats.push(TableCountStat {
            table: tbl.into(),
            label: label.into(),
            active: a.unwrap_or(0),
            archived: d.unwrap_or(0),
        });
    }
    let (sa, sd): (Option<i64>, Option<i64>) = conn.query_row(
        "SELECT SUM(CASE WHEN n.deleted = 0 THEN 1 ELSE 0 END), SUM(CASE WHEN n.deleted = 1 THEN 1 ELSE 0 END)
         FROM syllabus_nodes n INNER JOIN subjects s ON s.id = n.subject_id WHERE s.workspace_id = ?1",
        params![workspace_id],
        |r| Ok((r.get(0)?, r.get(1)?)),
    )?;
    stats.insert(
        1,
        TableCountStat {
            table: "syllabus_nodes".into(),
            label: "考纲节点".into(),
            active: sa.unwrap_or(0),
            archived: sd.unwrap_or(0),
        },
    );
    Ok(stats)
}

fn restore_syllabus(conn: &Connection, id: &str, hlc: &str) -> ForgeResult<()> {
    let mut n = load_syllabus_opt(conn, id)?
        .ok_or_else(|| ForgeError::NotFound("考纲节点不存在".into()))?;
    n.deleted = false;
    n.updated_hlc = hlc.to_string();
    save_syllabus_row(conn, &n)?;
    append_oplog(conn, hlc, "syllabus_nodes", &n.id, &n)
}

fn restore_task(conn: &Connection, id: &str, hlc: &str) -> ForgeResult<()> {
    let mut t = load_task_by_id(conn, id)?;
    t.deleted = false;
    t.updated_hlc = hlc.to_string();
    save_task_row(conn, &t)?;
    append_oplog(conn, hlc, "tasks", &t.id, &t)
}

fn restore_card(conn: &Connection, id: &str, hlc: &str) -> ForgeResult<()> {
    let mut c =
        load_card_opt(conn, id)?.ok_or_else(|| ForgeError::NotFound("卡片不存在".into()))?;
    c.deleted = false;
    c.updated_hlc = hlc.to_string();
    save_card_row(conn, &c)?;
    append_oplog(conn, hlc, "cards", &c.id, &c)
}

fn restore_point(conn: &Connection, id: &str, hlc: &str) -> ForgeResult<()> {
    let mut p =
        load_point_opt(conn, id)?.ok_or_else(|| ForgeError::NotFound("考点不存在".into()))?;
    p.deleted = false;
    p.updated_hlc = hlc.to_string();
    save_point_row(conn, &p)?;
    append_oplog(conn, hlc, "knowledge_points", &p.id, &p)
}

fn restore_resource(conn: &Connection, id: &str, hlc: &str) -> ForgeResult<()> {
    let mut r = load_resource_opt(conn, id)?
        .ok_or_else(|| ForgeError::NotFound("学习资料不存在".into()))?;
    r.deleted = false;
    r.updated_hlc = hlc.to_string();
    save_resource_row(conn, &r)?;
    append_oplog(conn, hlc, "study_resources", &r.id, &r)
}
