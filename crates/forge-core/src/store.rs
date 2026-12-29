use std::path::Path;
use std::sync::{Arc, Mutex, MutexGuard};

use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;
use uuid::Uuid;

use crate::error::{ForgeError, ForgeResult};
use crate::hlc::HlcClock;
use crate::models::{
    AppSettings, BootstrapPayload, Subject, SyncApplyReport, SyncBatch, UpdateSettingsInput,
    UpsertSubjectInput, UpsertWorkspaceInput, Workspace,
};
use crate::schema::init_schema;

#[derive(Clone)]
pub struct ForgeStore {
    inner: Arc<Mutex<StoreInner>>,
}

pub(crate) struct StoreInner {
    pub conn: Connection,
    pub clock: HlcClock,
}

impl ForgeStore {
    pub fn open<P: AsRef<Path>>(path: P) -> ForgeResult<Self> {
        if let Some(parent) = path.as_ref().parent() {
            if !parent.as_os_str().is_empty() {
                std::fs::create_dir_all(parent).map_err(|e| {
                    ForgeError::Validation(format!("failed to create data directory: {e}"))
                })?;
            }
        }
        let conn = Connection::open(path)?;
        Self::from_connection(conn)
    }

    pub fn open_in_memory() -> ForgeResult<Self> {
        let conn = Connection::open_in_memory()?;
        Self::from_connection(conn)
    }

    fn from_connection(conn: Connection) -> ForgeResult<Self> {
        init_schema(&conn)?;
        let node_id = match get_meta(&conn, "node_id")? {
            Some(existing) => existing,
            None => {
                let generated = format!("dev-{}", &Uuid::new_v4().simple().to_string()[..8]);
                set_meta(&conn, "node_id", &generated)?;
                generated
            }
        };
        let last_hlc = get_meta(&conn, "last_hlc")?;
        let clock = HlcClock::new(node_id, last_hlc.as_deref());
        Ok(Self {
            inner: Arc::new(Mutex::new(StoreInner { conn, clock })),
        })
    }

    pub(crate) fn lock(&self) -> ForgeResult<MutexGuard<'_, StoreInner>> {
        self.inner.lock().map_err(|_| ForgeError::LockPoisoned)
    }

    pub fn get_settings(&self) -> ForgeResult<AppSettings> {
        let guard = self.lock()?;
        read_settings(&guard)
    }

    pub fn update_settings(&self, input: UpdateSettingsInput) -> ForgeResult<AppSettings> {
        let guard = self.lock()?;
        let pairs = [
            ("sync_server_url", input.sync_server_url),
            ("sync_token", input.sync_token),
            ("last_synced_hlc", input.last_synced_hlc),
            ("ai_base_url", input.ai_base_url),
            ("ai_api_key", input.ai_api_key),
            ("ai_model", input.ai_model),
        ];
        for (key, value) in pairs {
            if let Some(v) = value {
                set_meta(&guard.conn, key, v.trim())?;
            }
        }
        read_settings(&guard)
    }

    pub fn upsert_workspace(&self, input: UpsertWorkspaceInput) -> ForgeResult<Workspace> {
        let name = input.name.trim().to_string();
        if name.is_empty() {
            return Err(ForgeError::Validation("工作区名称不能为空".into()));
        }
        let mut guard = self.lock()?;
        let existing = input
            .id
            .as_deref()
            .and_then(|id| load_workspace_opt(&guard.conn, id).ok().flatten());
        let hlc = guard.next_hlc()?;
        let ws = Workspace {
            id: input.id.unwrap_or_else(|| Uuid::new_v4().to_string()),
            name,
            target_exam_date: input.target_exam_date.filter(|s| !s.trim().is_empty()),
            daily_goal_minutes: input.daily_goal_minutes.clamp(30, 960),
            recovery_stage: existing.as_ref().map(|w| w.recovery_stage).unwrap_or(0),
            recovery_started_at: existing.and_then(|w| w.recovery_started_at),
            updated_hlc: hlc.clone(),
            deleted: false,
        };
        save_workspace_row(&guard.conn, &ws)?;
        append_oplog(&guard.conn, &hlc, "workspaces", &ws.id, &ws)?;
        Ok(ws)
    }

    pub fn set_recovery_stage(&self, workspace_id: &str, stage: i64) -> ForgeResult<Workspace> {
        let mut guard = self.lock()?;
        let Some(mut ws) = load_workspace_opt(&guard.conn, workspace_id)? else {
            return Err(ForgeError::NotFound("工作区不存在".into()));
        };
        let clamped = stage.clamp(0, 3);
        ws.recovery_stage = clamped;
        ws.recovery_started_at = if clamped > 0 {
            Some(Utc::now().to_rfc3339())
        } else {
            None
        };
        let hlc = guard.next_hlc()?;
        ws.updated_hlc = hlc.clone();
        save_workspace_row(&guard.conn, &ws)?;
        append_oplog(&guard.conn, &hlc, "workspaces", &ws.id, &ws)?;
        Ok(ws)
    }

    pub fn upsert_subject(&self, input: UpsertSubjectInput) -> ForgeResult<Subject> {
        let name = input.name.trim().to_string();
        if name.is_empty() {
            return Err(ForgeError::Validation("科目名称不能为空".into()));
        }
        let mut guard = self.lock()?;
        let hlc = guard.next_hlc()?;
        let sort_order = input.sort_order.unwrap_or_else(|| {
            guard
                .conn
                .query_row(
                    "SELECT COALESCE(MAX(sort_order), -1) + 1 FROM subjects WHERE workspace_id = ?1",
                    params![input.workspace_id],
                    |r| r.get(0),
                )
                .unwrap_or(0)
        });
        let subject = Subject {
            id: input.id.unwrap_or_else(|| Uuid::new_v4().to_string()),
            workspace_id: input.workspace_id,
            name,
            color: input.color,
            group_name: input.group_name.filter(|s| !s.trim().is_empty()),
            weekly_budget_minutes: input.weekly_budget_minutes.unwrap_or(300).clamp(30, 3000),
            target_weight: input.target_weight.clamp(1, 100),
            sort_order,
            updated_hlc: hlc.clone(),
            deleted: false,
        };
        save_subject_row(&guard.conn, &subject)?;
        append_oplog(&guard.conn, &hlc, "subjects", &subject.id, &subject)?;
        Ok(subject)
    }

    pub fn delete_subject(&self, subject_id: &str) -> ForgeResult<()> {
        let mut guard = self.lock()?;
        let hlc = guard.next_hlc()?;
        let existing: Option<Subject> = guard
            .conn
            .query_row(
                "SELECT id, workspace_id, name, color, group_name, weekly_budget_minutes, target_weight, sort_order, updated_hlc, deleted FROM subjects WHERE id = ?1",
                params![subject_id],
                row_to_subject,
            )
            .optional()?;
        let Some(mut subject) = existing else {
            return Err(ForgeError::NotFound("科目不存在".into()));
        };
        subject.deleted = true;
        subject.updated_hlc = hlc.clone();
        save_subject_row(&guard.conn, &subject)?;
        append_oplog(&guard.conn, &hlc, "subjects", &subject.id, &subject)?;
        Ok(())
    }

    pub fn bootstrap(&self) -> ForgeResult<BootstrapPayload> {
        let workspace = self.ensure_active_workspace()?;
        let today = Utc::now().format("%Y-%m-%d").to_string();
        let subjects = self.list_subjects(&workspace.id)?;
        let syllabus_nodes = self.list_syllabus_nodes(&workspace.id)?;
        let tasks = self.list_tasks(&workspace.id)?;
        let active_focus = self.get_active_focus(&workspace.id)?;
        let recent_sessions = self.list_recent_sessions(&workspace.id, 60)?;
        let (today_focus_minutes, today_effective_minutes) =
            self.today_focus_totals(&workspace.id, &today)?;
        let cards = self.list_cards(&workspace.id)?;
        let now_iso = Utc::now().to_rfc3339();
        let due_card_ids: Vec<String> = cards
            .iter()
            .filter(|c| c.mastery_state != "suspended" && c.due_at <= now_iso)
            .map(|c| c.id.clone())
            .collect();
        let next_action = crate::tasks::compute_next_action(
            active_focus.as_ref(),
            &tasks,
            due_card_ids.len(),
            &subjects,
        );
        let workspaces = self.list_workspaces()?;
        let task_meta = self.get_task_meta_map(&workspace.id)?;
        let tree_import_batches = self.list_tree_import_batches(&workspace.id)?;
        let can_undo_subject_merge = self.has_undoable_subject_merge()?;
        Ok(BootstrapPayload {
            knowledge_points: self.list_knowledge_points(&workspace.id)?,
            resources: self.list_resources(&workspace.id)?,
            retests: self.list_retests(&workspace.id)?,
            exams: self.list_exams(&workspace.id)?,
            stages: self.list_stages(&workspace.id)?,
            plan_drafts: self.list_plan_drafts(&workspace.id)?,
            period_reviews: self.list_period_reviews(&workspace.id)?,
            motivations: self.list_motivations(&workspace.id)?,
            canvas_layouts: self.list_canvas_layouts(&workspace.id)?,
            today_review: self.get_daily_review(&workspace.id, &today)?,
            settings: self.get_settings()?,
            workspace,
            workspaces,
            subjects,
            syllabus_nodes,
            tasks,
            task_meta,
            active_focus,
            recent_sessions,
            today_focus_minutes,
            today_effective_minutes,
            cards,
            due_card_ids,
            tree_import_batches,
            can_undo_subject_merge,
            next_action,
        })
    }

    pub fn export_full_bundle(&self) -> ForgeResult<SyncBatch> {
        self.export_changes("", 2000)
    }

    pub fn import_full_bundle(&self, batch: &SyncBatch) -> ForgeResult<SyncApplyReport> {
        self.apply_changes(batch)
    }

    pub(crate) fn ensure_active_workspace(&self) -> ForgeResult<Workspace> {
        let existing = {
            let guard = self.lock()?;
            let preferred = get_meta(&guard.conn, "active_workspace_id")?
                .and_then(|id| load_workspace_opt(&guard.conn, &id).ok().flatten())
                .filter(|w| !w.deleted);
            if preferred.is_some() {
                preferred
            } else {
                guard
                    .conn
                    .query_row(
                        "SELECT id, name, target_exam_date, daily_goal_minutes, recovery_stage, recovery_started_at, updated_hlc, deleted FROM workspaces WHERE deleted = 0 ORDER BY updated_hlc ASC LIMIT 1",
                        [],
                        row_to_workspace,
                    )
                    .optional()?
            }
        };
        if let Some(ws) = existing {
            return Ok(ws);
        }
        let ws = self.upsert_workspace(UpsertWorkspaceInput {
            id: None,
            name: "我的备考空间".into(),
            target_exam_date: None,
            daily_goal_minutes: 240,
        })?;
        let guard = self.lock()?;
        set_meta(&guard.conn, "active_workspace_id", &ws.id)?;
        Ok(ws)
    }

    pub fn list_subjects(&self, workspace_id: &str) -> ForgeResult<Vec<Subject>> {
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT id, workspace_id, name, color, group_name, weekly_budget_minutes, target_weight, sort_order, updated_hlc, deleted
             FROM subjects WHERE workspace_id = ?1 AND deleted = 0 ORDER BY sort_order ASC, name ASC",
        )?;
        let rows = stmt
            .query_map(params![workspace_id], row_to_subject)?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn record_attachment(
        &self,
        sha256: &str,
        file_name: &str,
        mime_type: &str,
        size_bytes: i64,
    ) -> ForgeResult<()> {
        let mut guard = self.lock()?;
        let hlc = guard.next_hlc()?;
        let now = Utc::now().to_rfc3339();
        guard.conn.execute(
            "INSERT INTO attachments (sha256, file_name, mime_type, size_bytes, created_at, updated_hlc)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(sha256) DO UPDATE SET file_name = excluded.file_name, updated_hlc = excluded.updated_hlc",
            params![sha256, file_name, mime_type, size_bytes, now, hlc],
        )?;
        Ok(())
    }
}

impl StoreInner {
    pub(crate) fn next_hlc(&mut self) -> ForgeResult<String> {
        let hlc = self.clock.tick();
        set_meta(&self.conn, "last_hlc", &hlc)?;
        Ok(hlc)
    }

    pub(crate) fn observe_hlc(&mut self, remote: &str) -> ForgeResult<()> {
        self.clock.observe(remote);
        let cur = self.clock.current_string();
        if !cur.is_empty() {
            set_meta(&self.conn, "last_hlc", &cur)?;
        }
        Ok(())
    }
}

pub(crate) fn get_meta(conn: &Connection, key: &str) -> ForgeResult<Option<String>> {
    let val = conn
        .query_row("SELECT value FROM meta WHERE key = ?1", params![key], |r| {
            r.get(0)
        })
        .optional()?;
    Ok(val)
}

pub(crate) fn set_meta(conn: &Connection, key: &str, value: &str) -> ForgeResult<()> {
    conn.execute(
        "INSERT INTO meta (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![key, value],
    )?;
    Ok(())
}

pub(crate) fn append_oplog<T: Serialize>(
    conn: &Connection,
    hlc: &str,
    table: &str,
    entity_id: &str,
    payload: &T,
) -> ForgeResult<()> {
    let json = serde_json::to_string(payload)?;
    conn.execute(
        "INSERT OR REPLACE INTO sync_oplog (hlc, entity_table, entity_id, payload_json) VALUES (?1, ?2, ?3, ?4)",
        params![hlc, table, entity_id, json],
    )?;
    Ok(())
}

pub(crate) fn save_workspace_row(conn: &Connection, ws: &Workspace) -> ForgeResult<()> {
    conn.execute(
        "INSERT INTO workspaces (id, name, target_exam_date, daily_goal_minutes, recovery_stage, recovery_started_at, updated_hlc, deleted)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           target_exam_date = excluded.target_exam_date,
           daily_goal_minutes = excluded.daily_goal_minutes,
           recovery_stage = excluded.recovery_stage,
           recovery_started_at = excluded.recovery_started_at,
           updated_hlc = excluded.updated_hlc,
           deleted = excluded.deleted",
        params![ws.id, ws.name, ws.target_exam_date, ws.daily_goal_minutes, ws.recovery_stage, ws.recovery_started_at, ws.updated_hlc, ws.deleted as i64],
    )?;
    Ok(())
}

pub(crate) fn save_subject_row(conn: &Connection, s: &Subject) -> ForgeResult<()> {
    conn.execute(
        "INSERT INTO subjects (id, workspace_id, name, color, group_name, weekly_budget_minutes, target_weight, sort_order, updated_hlc, deleted)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           color = excluded.color,
           group_name = excluded.group_name,
           weekly_budget_minutes = excluded.weekly_budget_minutes,
           target_weight = excluded.target_weight,
           sort_order = excluded.sort_order,
           updated_hlc = excluded.updated_hlc,
           deleted = excluded.deleted",
        params![s.id, s.workspace_id, s.name, s.color, s.group_name, s.weekly_budget_minutes, s.target_weight, s.sort_order, s.updated_hlc, s.deleted as i64],
    )?;
    Ok(())
}

pub(crate) fn load_workspace_opt(conn: &Connection, id: &str) -> ForgeResult<Option<Workspace>> {
    conn.query_row(
        "SELECT id, name, target_exam_date, daily_goal_minutes, recovery_stage, recovery_started_at, updated_hlc, deleted FROM workspaces WHERE id = ?1",
        params![id],
        row_to_workspace,
    )
    .optional()
    .map_err(ForgeError::from)
}

fn read_settings(guard: &StoreInner) -> ForgeResult<AppSettings> {
    Ok(AppSettings {
        node_id: guard.clock.node_id().to_string(),
        last_hlc: get_meta(&guard.conn, "last_hlc")?.unwrap_or_default(),
        sync_server_url: get_meta(&guard.conn, "sync_server_url")?.unwrap_or_default(),
        sync_token: get_meta(&guard.conn, "sync_token")?.unwrap_or_default(),
        last_synced_hlc: get_meta(&guard.conn, "last_synced_hlc")?.unwrap_or_default(),
        ai_base_url: get_meta(&guard.conn, "ai_base_url")?.unwrap_or_default(),
        ai_api_key: get_meta(&guard.conn, "ai_api_key")?.unwrap_or_default(),
        ai_model: get_meta(&guard.conn, "ai_model")?.unwrap_or_else(|| "gpt-4o-mini".into()),
    })
}

pub(crate) fn row_to_workspace(row: &rusqlite::Row<'_>) -> rusqlite::Result<Workspace> {
    Ok(Workspace {
        id: row.get(0)?,
        name: row.get(1)?,
        target_exam_date: row.get(2)?,
        daily_goal_minutes: row.get(3)?,
        recovery_stage: row.get(4)?,
        recovery_started_at: row.get(5)?,
        updated_hlc: row.get(6)?,
        deleted: row.get::<_, i64>(7)? != 0,
    })
}

pub(crate) fn row_to_subject(row: &rusqlite::Row<'_>) -> rusqlite::Result<Subject> {
    Ok(Subject {
        id: row.get(0)?,
        workspace_id: row.get(1)?,
        name: row.get(2)?,
        color: row.get(3)?,
        group_name: row.get(4)?,
        weekly_budget_minutes: row.get(5)?,
        target_weight: row.get(6)?,
        sort_order: row.get(7)?,
        updated_hlc: row.get(8)?,
        deleted: row.get::<_, i64>(9)? != 0,
    })
}
