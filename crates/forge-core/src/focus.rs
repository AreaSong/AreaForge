use chrono::{DateTime, Utc};
use rusqlite::{params, Connection, OptionalExtension};
use uuid::Uuid;

use crate::error::{ForgeError, ForgeResult};
use crate::models::{CompleteFocusInput, FocusSession, StartFocusInput, UpsertCardInput};
use crate::store::{append_oplog, ForgeStore};

impl ForgeStore {
    pub fn get_active_focus(&self, workspace_id: &str) -> ForgeResult<Option<FocusSession>> {
        let guard = self.lock()?;
        guard
            .conn
            .query_row(
                "SELECT id, workspace_id, subject_id, task_id, status, goal_minutes, accumulated_secs,
                        started_at, last_resumed_at, ended_at, understanding, summary, updated_hlc, deleted
                 FROM focus_sessions
                 WHERE workspace_id = ?1 AND deleted = 0 AND status IN ('running', 'paused')
                 ORDER BY updated_hlc DESC LIMIT 1",
                params![workspace_id],
                row_to_focus,
            )
            .optional()
            .map_err(ForgeError::from)
    }

    pub fn start_focus(&self, input: StartFocusInput) -> ForgeResult<FocusSession> {
        if self.get_active_focus(&input.workspace_id)?.is_some() {
            return Err(ForgeError::Conflict(
                "已有进行中的专注会话，请先暂停或收口".into(),
            ));
        }
        let mut guard = self.lock()?;
        let hlc = guard.next_hlc()?;
        let now = Utc::now().to_rfc3339();
        let session = FocusSession {
            id: Uuid::new_v4().to_string(),
            workspace_id: input.workspace_id,
            subject_id: input.subject_id,
            task_id: input.task_id,
            status: "running".into(),
            goal_minutes: input.goal_minutes.clamp(5, 240),
            accumulated_secs: 0,
            started_at: now.clone(),
            last_resumed_at: Some(now),
            ended_at: None,
            understanding: None,
            summary: None,
            updated_hlc: hlc.clone(),
            deleted: false,
        };
        save_focus_row(&guard.conn, &session)?;
        append_oplog(&guard.conn, &hlc, "focus_sessions", &session.id, &session)?;
        Ok(session)
    }

    pub fn pause_focus(&self, session_id: &str) -> ForgeResult<FocusSession> {
        let mut guard = self.lock()?;
        let mut session = load_focus_by_id(&guard.conn, session_id)?;
        if session.status != "running" {
            return Ok(session);
        }
        let elapsed = elapsed_since(session.last_resumed_at.as_deref());
        session.accumulated_secs = session.accumulated_secs.saturating_add(elapsed);
        session.last_resumed_at = None;
        session.status = "paused".into();
        let hlc = guard.next_hlc()?;
        session.updated_hlc = hlc.clone();
        save_focus_row(&guard.conn, &session)?;
        append_oplog(&guard.conn, &hlc, "focus_sessions", &session.id, &session)?;
        Ok(session)
    }

    pub fn resume_focus(&self, session_id: &str) -> ForgeResult<FocusSession> {
        let mut guard = self.lock()?;
        let mut session = load_focus_by_id(&guard.conn, session_id)?;
        if session.status != "paused" {
            return Ok(session);
        }
        session.status = "running".into();
        session.last_resumed_at = Some(Utc::now().to_rfc3339());
        let hlc = guard.next_hlc()?;
        session.updated_hlc = hlc.clone();
        save_focus_row(&guard.conn, &session)?;
        append_oplog(&guard.conn, &hlc, "focus_sessions", &session.id, &session)?;
        Ok(session)
    }

    pub fn complete_focus(&self, input: CompleteFocusInput) -> ForgeResult<FocusSession> {
        let (session, linked_task_id) = {
            let mut guard = self.lock()?;
            let mut session = load_focus_by_id(&guard.conn, &input.session_id)?;
            if session.status == "running" {
                let elapsed = elapsed_since(session.last_resumed_at.as_deref());
                session.accumulated_secs = session.accumulated_secs.saturating_add(elapsed);
            }
            // 至少保留 60 秒用于演示/极速收口统计可见，真实计时按实际秒数累加
            session.accumulated_secs = session.accumulated_secs.max(60);
            session.status = "completed".into();
            session.last_resumed_at = None;
            session.ended_at = Some(Utc::now().to_rfc3339());
            session.understanding = Some(input.understanding.clamp(1, 5));
            session.summary = input.summary.filter(|s| !s.trim().is_empty());
            let hlc = guard.next_hlc()?;
            session.updated_hlc = hlc.clone();
            save_focus_row(&guard.conn, &session)?;
            append_oplog(&guard.conn, &hlc, "focus_sessions", &session.id, &session)?;
            let task_id = session.task_id.clone();
            (session, task_id)
        };

        if input.mark_task_done.unwrap_or(false) {
            if let Some(tid) = linked_task_id {
                let _ = self.set_task_completed(&tid, true);
            }
        }
        if let Some(card) = input.quick_card {
            if !card.front.trim().is_empty() && !card.back.trim().is_empty() {
                let _ = self.upsert_card(UpsertCardInput {
                    id: None,
                    workspace_id: session.workspace_id.clone(),
                    subject_id: session.subject_id.clone(),
                    syllabus_node_id: card.syllabus_node_id,
                    kind: card.kind,
                    front: card.front,
                    back: card.back,
                    error_tag: None,
                    attachments: None,
                });
            }
        }
        Ok(session)
    }

    pub fn cancel_focus(&self, session_id: &str) -> ForgeResult<FocusSession> {
        let mut guard = self.lock()?;
        let mut session = load_focus_by_id(&guard.conn, session_id)?;
        session.status = "cancelled".into();
        session.last_resumed_at = None;
        session.ended_at = Some(Utc::now().to_rfc3339());
        let hlc = guard.next_hlc()?;
        session.updated_hlc = hlc.clone();
        save_focus_row(&guard.conn, &session)?;
        append_oplog(&guard.conn, &hlc, "focus_sessions", &session.id, &session)?;
        Ok(session)
    }

    pub fn today_focus_minutes(&self, workspace_id: &str, today_prefix: &str) -> ForgeResult<i64> {
        let guard = self.lock()?;
        let secs: i64 = guard.conn.query_row(
            "SELECT COALESCE(SUM(accumulated_secs), 0)
             FROM focus_sessions
             WHERE workspace_id = ?1 AND deleted = 0 AND status = 'completed'
               AND substr(started_at, 1, 10) = ?2",
            params![workspace_id, today_prefix],
            |r| r.get(0),
        )?;
        Ok(secs / 60)
    }
}

pub(crate) fn save_focus_row(conn: &Connection, f: &FocusSession) -> ForgeResult<()> {
    conn.execute(
        "INSERT INTO focus_sessions (
           id, workspace_id, subject_id, task_id, status, goal_minutes, accumulated_secs,
           started_at, last_resumed_at, ended_at, understanding, summary, updated_hlc, deleted
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)
         ON CONFLICT(id) DO UPDATE SET
           subject_id = excluded.subject_id,
           task_id = excluded.task_id,
           status = excluded.status,
           goal_minutes = excluded.goal_minutes,
           accumulated_secs = excluded.accumulated_secs,
           last_resumed_at = excluded.last_resumed_at,
           ended_at = excluded.ended_at,
           understanding = excluded.understanding,
           summary = excluded.summary,
           updated_hlc = excluded.updated_hlc,
           deleted = excluded.deleted",
        params![
            f.id,
            f.workspace_id,
            f.subject_id,
            f.task_id,
            f.status,
            f.goal_minutes,
            f.accumulated_secs,
            f.started_at,
            f.last_resumed_at,
            f.ended_at,
            f.understanding,
            f.summary,
            f.updated_hlc,
            f.deleted as i64
        ],
    )?;
    Ok(())
}

fn load_focus_by_id(conn: &Connection, session_id: &str) -> ForgeResult<FocusSession> {
    conn.query_row(
        "SELECT id, workspace_id, subject_id, task_id, status, goal_minutes, accumulated_secs,
                started_at, last_resumed_at, ended_at, understanding, summary, updated_hlc, deleted
         FROM focus_sessions WHERE id = ?1",
        params![session_id],
        row_to_focus,
    )
    .optional()?
    .ok_or_else(|| ForgeError::NotFound("专注会话不存在".into()))
}

fn elapsed_since(iso: Option<&str>) -> i64 {
    let Some(raw) = iso else { return 0 };
    let Ok(dt) = DateTime::parse_from_rfc3339(raw) else {
        return 0;
    };
    (Utc::now() - dt.with_timezone(&Utc)).num_seconds().max(0)
}

fn row_to_focus(row: &rusqlite::Row<'_>) -> rusqlite::Result<FocusSession> {
    Ok(FocusSession {
        id: row.get(0)?,
        workspace_id: row.get(1)?,
        subject_id: row.get(2)?,
        task_id: row.get(3)?,
        status: row.get(4)?,
        goal_minutes: row.get(5)?,
        accumulated_secs: row.get(6)?,
        started_at: row.get(7)?,
        last_resumed_at: row.get(8)?,
        ended_at: row.get(9)?,
        understanding: row.get(10)?,
        summary: row.get(11)?,
        updated_hlc: row.get(12)?,
        deleted: row.get::<_, i64>(13)? != 0,
    })
}
