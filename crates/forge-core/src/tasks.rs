use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};
use uuid::Uuid;

use crate::error::{ForgeError, ForgeResult};
use crate::models::{
    DailyReview, FocusSession, NextActionSuggestion, SaveDailyReviewInput, StudyTask, Subject,
    UpsertTaskInput,
};
use crate::store::{append_oplog, ForgeStore};

impl ForgeStore {
    pub fn list_tasks(&self, workspace_id: &str) -> ForgeResult<Vec<StudyTask>> {
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT id, workspace_id, subject_id, syllabus_node_id, title, planned_date,
                    priority, estimated_minutes, completed, completed_at, updated_hlc, deleted
             FROM tasks
             WHERE workspace_id = ?1 AND deleted = 0
             ORDER BY completed ASC, priority DESC, planned_date ASC, updated_hlc DESC",
        )?;
        let rows = stmt
            .query_map(params![workspace_id], row_to_task)?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn upsert_task(&self, input: UpsertTaskInput) -> ForgeResult<StudyTask> {
        let title = input.title.trim().to_string();
        if title.is_empty() {
            return Err(ForgeError::Validation("任务标题不能为空".into()));
        }
        let mut guard = self.lock()?;
        let hlc = guard.next_hlc()?;
        let planned_date = input
            .planned_date
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| Utc::now().format("%Y-%m-%d").to_string());
        let task = StudyTask {
            id: input.id.unwrap_or_else(|| Uuid::new_v4().to_string()),
            workspace_id: input.workspace_id,
            subject_id: input.subject_id,
            syllabus_node_id: input.syllabus_node_id,
            title,
            planned_date,
            priority: input.priority.unwrap_or(2).clamp(1, 3),
            estimated_minutes: input.estimated_minutes.unwrap_or(45).clamp(10, 360),
            completed: false,
            completed_at: None,
            updated_hlc: hlc.clone(),
            deleted: false,
        };
        save_task_row(&guard.conn, &task)?;
        append_oplog(&guard.conn, &hlc, "tasks", &task.id, &task)?;
        Ok(task)
    }

    pub fn set_task_completed(&self, task_id: &str, completed: bool) -> ForgeResult<StudyTask> {
        let mut guard = self.lock()?;
        let mut task = load_task_by_id(&guard.conn, task_id)?;
        task.completed = completed;
        task.completed_at = if completed {
            Some(Utc::now().to_rfc3339())
        } else {
            None
        };
        let hlc = guard.next_hlc()?;
        task.updated_hlc = hlc.clone();
        save_task_row(&guard.conn, &task)?;
        append_oplog(&guard.conn, &hlc, "tasks", &task.id, &task)?;
        Ok(task)
    }

    pub fn delete_task(&self, task_id: &str) -> ForgeResult<()> {
        let mut guard = self.lock()?;
        let mut task = load_task_by_id(&guard.conn, task_id)?;
        task.deleted = true;
        let hlc = guard.next_hlc()?;
        task.updated_hlc = hlc.clone();
        save_task_row(&guard.conn, &task)?;
        append_oplog(&guard.conn, &hlc, "tasks", &task.id, &task)?;
        Ok(())
    }

    pub fn get_daily_review(
        &self,
        workspace_id: &str,
        review_date: &str,
    ) -> ForgeResult<Option<DailyReview>> {
        let guard = self.lock()?;
        guard
            .conn
            .query_row(
                "SELECT id, workspace_id, review_date, energy_score, highlight, next_focus, updated_hlc, deleted
                 FROM daily_reviews
                 WHERE workspace_id = ?1 AND review_date = ?2 AND deleted = 0
                 ORDER BY updated_hlc DESC LIMIT 1",
                params![workspace_id, review_date],
                row_to_review,
            )
            .optional()
            .map_err(ForgeError::from)
    }

    pub fn save_daily_review(&self, input: SaveDailyReviewInput) -> ForgeResult<DailyReview> {
        let review_date = input
            .review_date
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| Utc::now().format("%Y-%m-%d").to_string());
        let id = format!("rev-{}-{}", input.workspace_id, review_date);
        let mut guard = self.lock()?;
        let hlc = guard.next_hlc()?;
        let review = DailyReview {
            id,
            workspace_id: input.workspace_id,
            review_date,
            energy_score: input.energy_score.clamp(1, 5),
            highlight: input.highlight.trim().to_string(),
            next_focus: input.next_focus.trim().to_string(),
            updated_hlc: hlc.clone(),
            deleted: false,
        };
        save_review_row(&guard.conn, &review)?;
        append_oplog(&guard.conn, &hlc, "daily_reviews", &review.id, &review)?;
        Ok(review)
    }
}

pub(crate) fn compute_next_action(
    active_focus: Option<&FocusSession>,
    tasks: &[StudyTask],
    due_cards_count: usize,
    subjects: &[Subject],
) -> NextActionSuggestion {
    if let Some(focus) = active_focus {
        return suggest_resume_focus(focus, subjects, due_cards_count);
    }
    if due_cards_count >= 3 {
        return NextActionSuggestion {
            kind: "review_due_cards".into(),
            title: format!("清空 {due_cards_count} 张到期 FSRS 错题/闪卡"),
            reason: "趁遗忘临界点前完成间隔复习，记忆巩固收益最高。".into(),
            subject_id: None,
            task_id: None,
            due_cards_count,
        };
    }
    if let Some(task) = tasks.iter().find(|t| !t.completed) {
        return NextActionSuggestion {
            kind: "start_task".into(),
            title: task.title.clone(),
            reason: format!(
                "今日最高优先级行动，预计投入 {} 分钟。",
                task.estimated_minutes
            ),
            subject_id: Some(task.subject_id.clone()),
            task_id: Some(task.id.clone()),
            due_cards_count,
        };
    }
    NextActionSuggestion {
        kind: "free_focus".into(),
        title: "开启一轮 45 分钟自由专注".into(),
        reason: "今日清单已清空，可直接挑选核心科目深化薄弱章节。".into(),
        subject_id: subjects.first().map(|s| s.id.clone()),
        task_id: None,
        due_cards_count,
    }
}

fn suggest_resume_focus(
    focus: &FocusSession,
    subjects: &[Subject],
    due_cards_count: usize,
) -> NextActionSuggestion {
    let subj_name = subjects
        .iter()
        .find(|s| s.id == focus.subject_id)
        .map(|s| s.name.as_str())
        .unwrap_or("当前科目");
    NextActionSuggestion {
        kind: "resume_focus".into(),
        title: format!("继续「{subj_name}」专注计时"),
        reason: if focus.status == "paused" {
            "已有暂停中的专注会话，继续完成收口避免中断。".into()
        } else {
            "当前专注秒表正在运行，保持心流直到本轮收口。".into()
        },
        subject_id: Some(focus.subject_id.clone()),
        task_id: focus.task_id.clone(),
        due_cards_count,
    }
}

pub(crate) fn save_task_row(conn: &Connection, t: &StudyTask) -> ForgeResult<()> {
    conn.execute(
        "INSERT INTO tasks (
           id, workspace_id, subject_id, syllabus_node_id, title, planned_date,
           priority, estimated_minutes, completed, completed_at, updated_hlc, deleted
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
         ON CONFLICT(id) DO UPDATE SET
           subject_id = excluded.subject_id,
           syllabus_node_id = excluded.syllabus_node_id,
           title = excluded.title,
           planned_date = excluded.planned_date,
           priority = excluded.priority,
           estimated_minutes = excluded.estimated_minutes,
           completed = excluded.completed,
           completed_at = excluded.completed_at,
           updated_hlc = excluded.updated_hlc,
           deleted = excluded.deleted",
        params![
            t.id,
            t.workspace_id,
            t.subject_id,
            t.syllabus_node_id,
            t.title,
            t.planned_date,
            t.priority,
            t.estimated_minutes,
            t.completed as i64,
            t.completed_at,
            t.updated_hlc,
            t.deleted as i64
        ],
    )?;
    Ok(())
}

pub(crate) fn save_review_row(conn: &Connection, r: &DailyReview) -> ForgeResult<()> {
    conn.execute(
        "INSERT INTO daily_reviews (
           id, workspace_id, review_date, energy_score, highlight, next_focus, updated_hlc, deleted
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
         ON CONFLICT(id) DO UPDATE SET
           energy_score = excluded.energy_score,
           highlight = excluded.highlight,
           next_focus = excluded.next_focus,
           updated_hlc = excluded.updated_hlc,
           deleted = excluded.deleted",
        params![
            r.id,
            r.workspace_id,
            r.review_date,
            r.energy_score,
            r.highlight,
            r.next_focus,
            r.updated_hlc,
            r.deleted as i64
        ],
    )?;
    Ok(())
}

fn load_task_by_id(conn: &Connection, task_id: &str) -> ForgeResult<StudyTask> {
    conn.query_row(
        "SELECT id, workspace_id, subject_id, syllabus_node_id, title, planned_date,
                priority, estimated_minutes, completed, completed_at, updated_hlc, deleted
         FROM tasks WHERE id = ?1",
        params![task_id],
        row_to_task,
    )
    .optional()?
    .ok_or_else(|| ForgeError::NotFound("任务不存在".into()))
}

fn row_to_task(row: &rusqlite::Row<'_>) -> rusqlite::Result<StudyTask> {
    Ok(StudyTask {
        id: row.get(0)?,
        workspace_id: row.get(1)?,
        subject_id: row.get(2)?,
        syllabus_node_id: row.get(3)?,
        title: row.get(4)?,
        planned_date: row.get(5)?,
        priority: row.get(6)?,
        estimated_minutes: row.get(7)?,
        completed: row.get::<_, i64>(8)? != 0,
        completed_at: row.get(9)?,
        updated_hlc: row.get(10)?,
        deleted: row.get::<_, i64>(11)? != 0,
    })
}

fn row_to_review(row: &rusqlite::Row<'_>) -> rusqlite::Result<DailyReview> {
    Ok(DailyReview {
        id: row.get(0)?,
        workspace_id: row.get(1)?,
        review_date: row.get(2)?,
        energy_score: row.get(3)?,
        highlight: row.get(4)?,
        next_focus: row.get(5)?,
        updated_hlc: row.get(6)?,
        deleted: row.get::<_, i64>(7)? != 0,
    })
}
