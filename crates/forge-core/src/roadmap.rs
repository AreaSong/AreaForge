use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};
use uuid::Uuid;

use crate::error::{ForgeError, ForgeResult};
use crate::models::{
    MotivationEntry, PeriodReview, PlanDraft, ResolveDraftInput, RoadmapStage,
    UpsertMotivationInput, UpsertPeriodReviewInput, UpsertPlanDraftInput, UpsertStageInput,
    UpsertTaskInput,
};
use crate::store::{append_oplog, ForgeStore};

impl ForgeStore {
    pub fn list_stages(&self, workspace_id: &str) -> ForgeResult<Vec<RoadmapStage>> {
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT id, workspace_id, name, mode, start_date, end_date, target_hours, milestone_goal, sort_order, updated_hlc, deleted
             FROM roadmap_stages WHERE workspace_id = ?1 AND deleted = 0 ORDER BY sort_order ASC, start_date ASC",
        )?;
        let rows = stmt
            .query_map(params![workspace_id], row_to_stage)?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn upsert_stage(&self, input: UpsertStageInput) -> ForgeResult<RoadmapStage> {
        let name = input.name.trim().to_string();
        if name.is_empty() {
            return Err(ForgeError::Validation("阶段名称不能为空".into()));
        }
        let mut guard = self.lock()?;
        let hlc = guard.next_hlc()?;
        let stage = RoadmapStage {
            id: input.id.unwrap_or_else(|| Uuid::new_v4().to_string()),
            workspace_id: input.workspace_id,
            name,
            mode: normalize_stage_mode(&input.mode),
            start_date: input.start_date,
            end_date: input.end_date,
            target_hours: input.target_hours.clamp(10, 2000),
            milestone_goal: input.milestone_goal.unwrap_or_default().trim().to_string(),
            sort_order: input.sort_order.unwrap_or(0),
            updated_hlc: hlc.clone(),
            deleted: false,
        };
        save_stage_row(&guard.conn, &stage)?;
        append_oplog(&guard.conn, &hlc, "roadmap_stages", &stage.id, &stage)?;
        Ok(stage)
    }

    pub fn delete_stage(&self, stage_id: &str) -> ForgeResult<()> {
        let mut guard = self.lock()?;
        let Some(mut s) = load_stage_opt(&guard.conn, stage_id)? else {
            return Err(ForgeError::NotFound("阶段不存在".into()));
        };
        s.deleted = true;
        let hlc = guard.next_hlc()?;
        s.updated_hlc = hlc.clone();
        save_stage_row(&guard.conn, &s)?;
        append_oplog(&guard.conn, &hlc, "roadmap_stages", &s.id, &s)?;
        Ok(())
    }

    pub fn list_plan_drafts(&self, workspace_id: &str) -> ForgeResult<Vec<PlanDraft>> {
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT id, workspace_id, source, category, subject_id, syllabus_node_id, title,
                    rationale, suggested_date, estimated_minutes, status, updated_hlc, deleted
             FROM plan_drafts WHERE workspace_id = ?1 AND deleted = 0
             ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, updated_hlc DESC",
        )?;
        let rows = stmt
            .query_map(params![workspace_id], row_to_draft)?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn upsert_plan_draft(&self, input: UpsertPlanDraftInput) -> ForgeResult<PlanDraft> {
        let title = input.title.trim().to_string();
        if title.is_empty() {
            return Err(ForgeError::Validation("草稿标题不能为空".into()));
        }
        let mut guard = self.lock()?;
        let hlc = guard.next_hlc()?;
        let draft = PlanDraft {
            id: input.id.unwrap_or_else(|| Uuid::new_v4().to_string()),
            workspace_id: input.workspace_id,
            source: input.source.unwrap_or_else(|| "manual".into()),
            category: input.category.unwrap_or_else(|| "task".into()),
            subject_id: input.subject_id,
            syllabus_node_id: input.syllabus_node_id,
            title,
            rationale: input.rationale.unwrap_or_default().trim().to_string(),
            suggested_date: input.suggested_date,
            estimated_minutes: input.estimated_minutes.unwrap_or(45).clamp(5, 360),
            status: "pending".into(),
            updated_hlc: hlc.clone(),
            deleted: false,
        };
        save_draft_row(&guard.conn, &draft)?;
        append_oplog(&guard.conn, &hlc, "plan_drafts", &draft.id, &draft)?;
        Ok(draft)
    }

    /// 确认中心 & 投入草稿箱统一裁决：`confirm` 转正式任务，`reopen` 放回待确认，`dismiss` 归档忽略。
    pub fn resolve_plan_draft(&self, input: ResolveDraftInput) -> ForgeResult<PlanDraft> {
        let draft = {
            let mut guard = self.lock()?;
            let Some(mut item) = load_draft_opt(&guard.conn, &input.draft_id)? else {
                return Err(ForgeError::NotFound("待确认草稿不存在".into()));
            };
            item.status = match input.action.as_str() {
                "confirm" => "confirmed".into(),
                "reopen" => "pending".into(),
                _ => "dismissed".into(),
            };
            let hlc = guard.next_hlc()?;
            item.updated_hlc = hlc.clone();
            save_draft_row(&guard.conn, &item)?;
            append_oplog(&guard.conn, &hlc, "plan_drafts", &item.id, &item)?;
            item
        };
        if draft.status == "confirmed" && draft.category == "task" {
            let subjects = self.list_subjects(&draft.workspace_id)?;
            let fallback_subj = subjects.first().map(|s| s.id.clone()).unwrap_or_default();
            let subj_id = draft.subject_id.clone().unwrap_or(fallback_subj);
            if !subj_id.is_empty() {
                let _ = self.upsert_task(UpsertTaskInput {
                    id: None,
                    workspace_id: draft.workspace_id.clone(),
                    subject_id: subj_id,
                    syllabus_node_id: draft.syllabus_node_id.clone(),
                    title: draft.title.clone(),
                    planned_date: input.target_date.or(draft.suggested_date.clone()),
                    priority: Some(3),
                    estimated_minutes: Some(draft.estimated_minutes),
                });
            }
        }
        Ok(draft)
    }

    pub fn list_period_reviews(&self, workspace_id: &str) -> ForgeResult<Vec<PeriodReview>> {
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT id, workspace_id, period_kind, period_label, start_date, end_date,
                    biggest_shortcoming, single_next_focus, facts_json, status, updated_hlc, deleted
             FROM period_reviews WHERE workspace_id = ?1 AND deleted = 0 ORDER BY start_date DESC",
        )?;
        let rows = stmt
            .query_map(params![workspace_id], row_to_period_review)?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn upsert_period_review(
        &self,
        input: UpsertPeriodReviewInput,
    ) -> ForgeResult<PeriodReview> {
        let review = {
            let mut guard = self.lock()?;
            let hlc = guard.next_hlc()?;
            let item = PeriodReview {
                id: input.id.unwrap_or_else(|| Uuid::new_v4().to_string()),
                workspace_id: input.workspace_id.clone(),
                period_kind: if input.period_kind == "monthly" {
                    "monthly".into()
                } else {
                    "weekly".into()
                },
                period_label: input.period_label.trim().to_string(),
                start_date: input.start_date,
                end_date: input.end_date,
                biggest_shortcoming: input.biggest_shortcoming.trim().to_string(),
                single_next_focus: input.single_next_focus.trim().to_string(),
                facts: input.facts.unwrap_or_else(|| serde_json::json!({})),
                status: input.status.unwrap_or_else(|| "confirmed".into()),
                updated_hlc: hlc.clone(),
                deleted: false,
            };
            save_period_review_row(&guard.conn, &item)?;
            append_oplog(&guard.conn, &hlc, "period_reviews", &item.id, &item)?;
            item
        };
        if input.send_to_draft.unwrap_or(false) && !review.single_next_focus.is_empty() {
            let _ = self.upsert_plan_draft(UpsertPlanDraftInput {
                id: None,
                workspace_id: review.workspace_id.clone(),
                source: Some("period_review".into()),
                category: Some("task".into()),
                subject_id: None,
                syllabus_node_id: None,
                title: review.single_next_focus.clone(),
                rationale: Some(format!("来自「{}」唯一聚焦纠偏策略", review.period_label)),
                suggested_date: Some(Utc::now().format("%Y-%m-%d").to_string()),
                estimated_minutes: Some(60),
            });
        }
        Ok(review)
    }

    pub fn list_motivations(&self, workspace_id: &str) -> ForgeResult<Vec<MotivationEntry>> {
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT id, workspace_id, kind, title, content, media_url, pinned, updated_hlc, deleted
             FROM motivation_entries WHERE workspace_id = ?1 AND deleted = 0
             ORDER BY pinned DESC, updated_hlc DESC",
        )?;
        let rows = stmt
            .query_map(params![workspace_id], row_to_motivation)?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn upsert_motivation(&self, input: UpsertMotivationInput) -> ForgeResult<MotivationEntry> {
        let content = input.content.trim().to_string();
        if content.is_empty() {
            return Err(ForgeError::Validation("动机内容不能为空".into()));
        }
        let mut guard = self.lock()?;
        let hlc = guard.next_hlc()?;
        let entry = MotivationEntry {
            id: input.id.unwrap_or_else(|| Uuid::new_v4().to_string()),
            workspace_id: input.workspace_id,
            kind: input.kind,
            title: input.title.trim().to_string(),
            content,
            media_url: input.media_url.filter(|s| !s.trim().is_empty()),
            pinned: input.pinned.unwrap_or(true),
            updated_hlc: hlc.clone(),
            deleted: false,
        };
        save_motivation_row(&guard.conn, &entry)?;
        append_oplog(&guard.conn, &hlc, "motivation_entries", &entry.id, &entry)?;
        Ok(entry)
    }

    pub fn delete_motivation(&self, id: &str) -> ForgeResult<()> {
        let mut guard = self.lock()?;
        let Some(mut item) = load_motivation_opt(&guard.conn, id)? else {
            return Err(ForgeError::NotFound("动机条目不存在".into()));
        };
        item.deleted = true;
        let hlc = guard.next_hlc()?;
        item.updated_hlc = hlc.clone();
        save_motivation_row(&guard.conn, &item)?;
        append_oplog(&guard.conn, &hlc, "motivation_entries", &item.id, &item)?;
        Ok(())
    }
}

fn normalize_stage_mode(m: &str) -> String {
    match m {
        "sustain" | "recover" | "reinforce" | "sprint" => m.into(),
        _ => "reinforce".into(),
    }
}

pub(crate) fn save_stage_row(conn: &Connection, s: &RoadmapStage) -> ForgeResult<()> {
    conn.execute(
        "INSERT INTO roadmap_stages (
           id, workspace_id, name, mode, start_date, end_date, target_hours, milestone_goal, sort_order, updated_hlc, deleted
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name, mode = excluded.mode, start_date = excluded.start_date,
           end_date = excluded.end_date, target_hours = excluded.target_hours,
           milestone_goal = excluded.milestone_goal, sort_order = excluded.sort_order,
           updated_hlc = excluded.updated_hlc, deleted = excluded.deleted",
        params![
            s.id, s.workspace_id, s.name, s.mode, s.start_date, s.end_date,
            s.target_hours, s.milestone_goal, s.sort_order, s.updated_hlc, s.deleted as i64
        ],
    )?;
    Ok(())
}

pub(crate) fn save_draft_row(conn: &Connection, d: &PlanDraft) -> ForgeResult<()> {
    conn.execute(
        "INSERT INTO plan_drafts (
           id, workspace_id, source, category, subject_id, syllabus_node_id, title,
           rationale, suggested_date, estimated_minutes, status, updated_hlc, deleted
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
         ON CONFLICT(id) DO UPDATE SET
           source = excluded.source, category = excluded.category, subject_id = excluded.subject_id,
           syllabus_node_id = excluded.syllabus_node_id, title = excluded.title,
           rationale = excluded.rationale, suggested_date = excluded.suggested_date,
           estimated_minutes = excluded.estimated_minutes, status = excluded.status,
           updated_hlc = excluded.updated_hlc, deleted = excluded.deleted",
        params![
            d.id,
            d.workspace_id,
            d.source,
            d.category,
            d.subject_id,
            d.syllabus_node_id,
            d.title,
            d.rationale,
            d.suggested_date,
            d.estimated_minutes,
            d.status,
            d.updated_hlc,
            d.deleted as i64
        ],
    )?;
    Ok(())
}

pub(crate) fn save_period_review_row(conn: &Connection, r: &PeriodReview) -> ForgeResult<()> {
    let facts_json = serde_json::to_string(&r.facts)?;
    conn.execute(
        "INSERT INTO period_reviews (
           id, workspace_id, period_kind, period_label, start_date, end_date,
           biggest_shortcoming, single_next_focus, facts_json, status, updated_hlc, deleted
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
         ON CONFLICT(id) DO UPDATE SET
           period_label = excluded.period_label, biggest_shortcoming = excluded.biggest_shortcoming,
           single_next_focus = excluded.single_next_focus, facts_json = excluded.facts_json,
           status = excluded.status, updated_hlc = excluded.updated_hlc, deleted = excluded.deleted",
        params![
            r.id, r.workspace_id, r.period_kind, r.period_label, r.start_date, r.end_date,
            r.biggest_shortcoming, r.single_next_focus, facts_json, r.status,
            r.updated_hlc, r.deleted as i64
        ],
    )?;
    Ok(())
}

pub(crate) fn save_motivation_row(conn: &Connection, m: &MotivationEntry) -> ForgeResult<()> {
    conn.execute(
        "INSERT INTO motivation_entries (
           id, workspace_id, kind, title, content, media_url, pinned, updated_hlc, deleted
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
         ON CONFLICT(id) DO UPDATE SET
           kind = excluded.kind, title = excluded.title, content = excluded.content,
           media_url = excluded.media_url, pinned = excluded.pinned,
           updated_hlc = excluded.updated_hlc, deleted = excluded.deleted",
        params![
            m.id,
            m.workspace_id,
            m.kind,
            m.title,
            m.content,
            m.media_url,
            m.pinned as i64,
            m.updated_hlc,
            m.deleted as i64
        ],
    )?;
    Ok(())
}

fn load_stage_opt(conn: &Connection, id: &str) -> ForgeResult<Option<RoadmapStage>> {
    conn.query_row(
        "SELECT id, workspace_id, name, mode, start_date, end_date, target_hours, milestone_goal, sort_order, updated_hlc, deleted FROM roadmap_stages WHERE id = ?1",
        params![id],
        row_to_stage,
    )
    .optional()
    .map_err(ForgeError::from)
}

fn load_draft_opt(conn: &Connection, id: &str) -> ForgeResult<Option<PlanDraft>> {
    conn.query_row(
        "SELECT id, workspace_id, source, category, subject_id, syllabus_node_id, title, rationale, suggested_date, estimated_minutes, status, updated_hlc, deleted FROM plan_drafts WHERE id = ?1",
        params![id],
        row_to_draft,
    )
    .optional()
    .map_err(ForgeError::from)
}

fn load_motivation_opt(conn: &Connection, id: &str) -> ForgeResult<Option<MotivationEntry>> {
    conn.query_row(
        "SELECT id, workspace_id, kind, title, content, media_url, pinned, updated_hlc, deleted FROM motivation_entries WHERE id = ?1",
        params![id],
        row_to_motivation,
    )
    .optional()
    .map_err(ForgeError::from)
}

fn row_to_stage(row: &rusqlite::Row<'_>) -> rusqlite::Result<RoadmapStage> {
    Ok(RoadmapStage {
        id: row.get(0)?,
        workspace_id: row.get(1)?,
        name: row.get(2)?,
        mode: row.get(3)?,
        start_date: row.get(4)?,
        end_date: row.get(5)?,
        target_hours: row.get(6)?,
        milestone_goal: row.get(7)?,
        sort_order: row.get(8)?,
        updated_hlc: row.get(9)?,
        deleted: row.get::<_, i64>(10)? != 0,
    })
}

pub(crate) fn row_to_draft(row: &rusqlite::Row<'_>) -> rusqlite::Result<PlanDraft> {
    Ok(PlanDraft {
        id: row.get(0)?,
        workspace_id: row.get(1)?,
        source: row.get(2)?,
        category: row.get(3)?,
        subject_id: row.get(4)?,
        syllabus_node_id: row.get(5)?,
        title: row.get(6)?,
        rationale: row.get(7)?,
        suggested_date: row.get(8)?,
        estimated_minutes: row.get(9)?,
        status: row.get(10)?,
        updated_hlc: row.get(11)?,
        deleted: row.get::<_, i64>(12)? != 0,
    })
}

fn row_to_period_review(row: &rusqlite::Row<'_>) -> rusqlite::Result<PeriodReview> {
    let raw: String = row.get(8)?;
    Ok(PeriodReview {
        id: row.get(0)?,
        workspace_id: row.get(1)?,
        period_kind: row.get(2)?,
        period_label: row.get(3)?,
        start_date: row.get(4)?,
        end_date: row.get(5)?,
        biggest_shortcoming: row.get(6)?,
        single_next_focus: row.get(7)?,
        facts: serde_json::from_str(&raw).unwrap_or_else(|_| serde_json::json!({})),
        status: row.get(9)?,
        updated_hlc: row.get(10)?,
        deleted: row.get::<_, i64>(11)? != 0,
    })
}

fn row_to_motivation(row: &rusqlite::Row<'_>) -> rusqlite::Result<MotivationEntry> {
    Ok(MotivationEntry {
        id: row.get(0)?,
        workspace_id: row.get(1)?,
        kind: row.get(2)?,
        title: row.get(3)?,
        content: row.get(4)?,
        media_url: row.get(5)?,
        pinned: row.get::<_, i64>(6)? != 0,
        updated_hlc: row.get(7)?,
        deleted: row.get::<_, i64>(8)? != 0,
    })
}
