use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};
use uuid::Uuid;

use crate::error::{ForgeError, ForgeResult};
use crate::fsrs::{schedule_review, FsrsState};
use crate::models::{
    ImportTreeInput, KnowledgeCard, PracticeMistakeInput, ReviewCardInput, SyllabusNode,
    UpsertCardInput, UpsertSyllabusInput,
};
use crate::store::{append_oplog, ForgeStore};

impl ForgeStore {
    pub fn list_syllabus_nodes(&self, workspace_id: &str) -> ForgeResult<Vec<SyllabusNode>> {
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT n.id, n.subject_id, n.parent_id, n.title, n.status, n.importance, n.mastery_score,
                    n.sort_order, n.updated_hlc, n.deleted
             FROM syllabus_nodes n
             INNER JOIN subjects s ON s.id = n.subject_id
             WHERE s.workspace_id = ?1 AND s.deleted = 0 AND n.deleted = 0
             ORDER BY n.sort_order ASC, n.title ASC",
        )?;
        let rows = stmt
            .query_map(params![workspace_id], row_to_syllabus)?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn upsert_syllabus_node(&self, input: UpsertSyllabusInput) -> ForgeResult<SyllabusNode> {
        let title = input.title.trim().to_string();
        if title.is_empty() {
            return Err(ForgeError::Validation("考纲节点标题不能为空".into()));
        }
        let mut guard = self.lock()?;
        let hlc = guard.next_hlc()?;
        let sort_order: i64 = guard
            .conn
            .query_row(
                "SELECT COALESCE(MAX(sort_order), -1) + 1 FROM syllabus_nodes WHERE subject_id = ?1",
                params![input.subject_id],
                |r| r.get(0),
            )
            .unwrap_or(0);
        let node = SyllabusNode {
            id: input.id.unwrap_or_else(|| Uuid::new_v4().to_string()),
            subject_id: input.subject_id,
            parent_id: input.parent_id,
            title,
            status: normalize_syllabus_status(input.status.as_deref()),
            importance: input.importance.clamp(1, 5),
            mastery_score: input.mastery_score.clamp(0, 100),
            sort_order,
            updated_hlc: hlc.clone(),
            deleted: false,
        };
        save_syllabus_row(&guard.conn, &node)?;
        append_oplog(&guard.conn, &hlc, "syllabus_nodes", &node.id, &node)?;
        Ok(node)
    }

    /// 批量解析缩进 Markdown 大纲（如 `- 第一章 /   - 1.1 节`）生成多级考纲节点树。
    pub fn import_learning_tree(&self, input: ImportTreeInput) -> ForgeResult<Vec<SyllabusNode>> {
        let mut created = Vec::new();
        let mut stack: Vec<(usize, String)> = Vec::new();
        for raw_line in input.markdown_outline.lines() {
            let trimmed_end = raw_line.trim_end();
            if trimmed_end.trim().is_empty() {
                continue;
            }
            let indent = trimmed_end.len() - trimmed_end.trim_start().len();
            let title = trimmed_end
                .trim_start()
                .trim_start_matches(['-', '*', '+', '#'])
                .trim()
                .to_string();
            if title.is_empty() {
                continue;
            }
            while stack.last().is_some_and(|(lv, _)| *lv >= indent) {
                stack.pop();
            }
            let parent_id = stack.last().map(|(_, id)| id.clone());
            let node = self.upsert_syllabus_node(UpsertSyllabusInput {
                id: None,
                subject_id: input.subject_id.clone(),
                parent_id,
                title,
                status: Some("unstarted".into()),
                importance: 4,
                mastery_score: 0,
            })?;
            stack.push((indent, node.id.clone()));
            created.push(node);
        }
        Ok(created)
    }

    pub fn list_cards(&self, workspace_id: &str) -> ForgeResult<Vec<KnowledgeCard>> {
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT id, workspace_id, subject_id, syllabus_node_id, kind, front, back, error_tag,
                    mastery_state, revision, last_practice_passed, practice_count,
                    attachments_json, stability, difficulty, reps, lapses, due_at, updated_hlc, deleted
             FROM cards
             WHERE workspace_id = ?1 AND deleted = 0
             ORDER BY due_at ASC, updated_hlc DESC",
        )?;
        let rows = stmt
            .query_map(params![workspace_id], row_to_card)?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn upsert_card(&self, input: UpsertCardInput) -> ForgeResult<KnowledgeCard> {
        let front = input.front.trim().to_string();
        let back = input.back.trim().to_string();
        if front.is_empty() || back.is_empty() {
            return Err(ForgeError::Validation(
                "卡片正面与解析内容均不能为空".into(),
            ));
        }
        let mut guard = self.lock()?;
        let existing = match input.id.as_deref() {
            Some(id) => load_card_opt(&guard.conn, id)?,
            None => None,
        };
        let hlc = guard.next_hlc()?;
        let card = build_card_model(existing, input, front, back, hlc.clone());
        save_card_row(&guard.conn, &card)?;
        append_oplog(&guard.conn, &hlc, "cards", &card.id, &card)?;
        Ok(card)
    }

    pub fn delete_card(&self, card_id: &str) -> ForgeResult<()> {
        let mut guard = self.lock()?;
        let Some(mut card) = load_card_opt(&guard.conn, card_id)? else {
            return Err(ForgeError::NotFound("卡片不存在".into()));
        };
        card.deleted = true;
        let hlc = guard.next_hlc()?;
        card.updated_hlc = hlc.clone();
        save_card_row(&guard.conn, &card)?;
        append_oplog(&guard.conn, &hlc, "cards", &card.id, &card)?;
        Ok(())
    }

    /// 错题专项练习独立记录作答结果，绝不篡改 FSRS `due_at` 复习排期，防止污染遗忘曲线。
    pub fn record_mistake_practice(
        &self,
        input: PracticeMistakeInput,
    ) -> ForgeResult<KnowledgeCard> {
        let mut guard = self.lock()?;
        let Some(mut card) = load_card_opt(&guard.conn, &input.card_id)? else {
            return Err(ForgeError::NotFound("错题不存在".into()));
        };
        card.last_practice_passed = Some(input.passed);
        card.practice_count += 1;
        if input.passed && card.mastery_state == "unknown" {
            card.mastery_state = "fuzzy".into();
        }
        let hlc = guard.next_hlc()?;
        card.updated_hlc = hlc.clone();
        save_card_row(&guard.conn, &card)?;
        append_oplog(&guard.conn, &hlc, "cards", &card.id, &card)?;
        Ok(card)
    }

    pub fn submit_card_review(&self, input: ReviewCardInput) -> ForgeResult<KnowledgeCard> {
        let mut guard = self.lock()?;
        let Some(mut card) = load_card_opt(&guard.conn, &input.card_id)? else {
            return Err(ForgeError::NotFound("卡片不存在".into()));
        };
        let now = Utc::now();
        let next = schedule_review(
            FsrsState {
                stability: card.stability,
                difficulty: card.difficulty,
                reps: card.reps,
                lapses: card.lapses,
            },
            input.rating,
            now,
        );
        card.stability = next.state.stability;
        card.difficulty = next.state.difficulty;
        card.reps = next.state.reps;
        card.lapses = next.state.lapses;
        card.due_at = next.due_at;
        card.mastery_state = rating_to_mastery_state(input.rating).into();
        let hlc = guard.next_hlc()?;
        card.updated_hlc = hlc.clone();
        save_card_row(&guard.conn, &card)?;
        append_oplog(&guard.conn, &hlc, "cards", &card.id, &card)?;
        record_review_log(
            &guard.conn,
            &card.id,
            input.rating,
            input.duration_ms,
            &now,
            &hlc,
        )?;
        if let Some(node_id) = card.syllabus_node_id.as_deref() {
            let node_hlc = guard.next_hlc()?;
            refresh_node_mastery(&guard.conn, node_id, &node_hlc)?;
        }
        Ok(card)
    }
}

fn record_review_log(
    conn: &Connection,
    card_id: &str,
    rating: crate::fsrs::ReviewRating,
    duration_ms: Option<i64>,
    now: &chrono::DateTime<Utc>,
    hlc: &str,
) -> ForgeResult<()> {
    let review_id = Uuid::new_v4().to_string();
    let rating_str = format!("{rating:?}").to_lowercase();
    conn.execute(
        "INSERT INTO card_reviews (id, card_id, rating, duration_ms, reviewed_at, updated_hlc)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![
            review_id,
            card_id,
            rating_str,
            duration_ms.unwrap_or(0),
            now.to_rfc3339(),
            hlc
        ],
    )?;
    Ok(())
}

fn rating_to_mastery_state(r: crate::fsrs::ReviewRating) -> &'static str {
    match r {
        crate::fsrs::ReviewRating::Again => "relearn",
        crate::fsrs::ReviewRating::Hard => "fuzzy",
        crate::fsrs::ReviewRating::Good | crate::fsrs::ReviewRating::Easy => "understood",
    }
}

fn normalize_syllabus_status(status: Option<&str>) -> String {
    match status.unwrap_or("learning") {
        "unstarted" | "learning" | "covered" | "verified" | "deferred" => status.unwrap().into(),
        _ => "learning".into(),
    }
}

pub(crate) fn refresh_node_mastery(conn: &Connection, node_id: &str, hlc: &str) -> ForgeResult<()> {
    let avg_stability: Option<f64> = conn
        .query_row(
            "SELECT AVG(stability) FROM cards WHERE syllabus_node_id = ?1 AND deleted = 0",
            params![node_id],
            |r| r.get(0),
        )
        .optional()?
        .flatten();
    if let Some(stab) = avg_stability {
        let mastery = ((stab / 21.0).clamp(0.0, 1.0) * 100.0).round() as i64;
        if let Some(mut node) = load_syllabus_opt(conn, node_id)? {
            node.mastery_score = mastery;
            node.updated_hlc = hlc.to_string();
            save_syllabus_row(conn, &node)?;
            append_oplog(conn, hlc, "syllabus_nodes", &node.id, &node)?;
        }
    }
    Ok(())
}

pub(crate) fn load_syllabus_opt(
    conn: &Connection,
    node_id: &str,
) -> ForgeResult<Option<SyllabusNode>> {
    conn.query_row(
        "SELECT id, subject_id, parent_id, title, status, importance, mastery_score, sort_order, updated_hlc, deleted
         FROM syllabus_nodes WHERE id = ?1",
        params![node_id],
        row_to_syllabus,
    )
    .optional()
    .map_err(ForgeError::from)
}

pub(crate) fn save_syllabus_row(conn: &Connection, n: &SyllabusNode) -> ForgeResult<()> {
    conn.execute(
        "INSERT INTO syllabus_nodes (
           id, subject_id, parent_id, title, status, importance, mastery_score, sort_order, updated_hlc, deleted
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
         ON CONFLICT(id) DO UPDATE SET
           subject_id = excluded.subject_id,
           parent_id = excluded.parent_id,
           title = excluded.title,
           status = excluded.status,
           importance = excluded.importance,
           mastery_score = excluded.mastery_score,
           sort_order = excluded.sort_order,
           updated_hlc = excluded.updated_hlc,
           deleted = excluded.deleted",
        params![
            n.id, n.subject_id, n.parent_id, n.title, n.status, n.importance,
            n.mastery_score, n.sort_order, n.updated_hlc, n.deleted as i64
        ],
    )?;
    Ok(())
}

pub(crate) fn save_card_row(conn: &Connection, c: &KnowledgeCard) -> ForgeResult<()> {
    let att_json = serde_json::to_string(&c.attachments)?;
    let practice_flag = c.last_practice_passed.map(|b| b as i64);
    conn.execute(
        "INSERT INTO cards (
           id, workspace_id, subject_id, syllabus_node_id, kind, front, back, error_tag,
           mastery_state, revision, last_practice_passed, practice_count,
           attachments_json, stability, difficulty, reps, lapses, due_at, updated_hlc, deleted
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20)
         ON CONFLICT(id) DO UPDATE SET
           subject_id = excluded.subject_id,
           syllabus_node_id = excluded.syllabus_node_id,
           kind = excluded.kind,
           front = excluded.front,
           back = excluded.back,
           error_tag = excluded.error_tag,
           mastery_state = excluded.mastery_state,
           revision = excluded.revision,
           last_practice_passed = excluded.last_practice_passed,
           practice_count = excluded.practice_count,
           attachments_json = excluded.attachments_json,
           stability = excluded.stability,
           difficulty = excluded.difficulty,
           reps = excluded.reps,
           lapses = excluded.lapses,
           due_at = excluded.due_at,
           updated_hlc = excluded.updated_hlc,
           deleted = excluded.deleted",
        params![
            c.id, c.workspace_id, c.subject_id, c.syllabus_node_id, c.kind, c.front, c.back,
            c.error_tag, c.mastery_state, c.revision, practice_flag, c.practice_count,
            att_json, c.stability, c.difficulty, c.reps, c.lapses, c.due_at,
            c.updated_hlc, c.deleted as i64
        ],
    )?;
    Ok(())
}

pub(crate) fn load_card_opt(
    conn: &Connection,
    card_id: &str,
) -> ForgeResult<Option<KnowledgeCard>> {
    conn.query_row(
        "SELECT id, workspace_id, subject_id, syllabus_node_id, kind, front, back, error_tag,
                mastery_state, revision, last_practice_passed, practice_count,
                attachments_json, stability, difficulty, reps, lapses, due_at, updated_hlc, deleted
         FROM cards WHERE id = ?1",
        params![card_id],
        row_to_card,
    )
    .optional()
    .map_err(ForgeError::from)
}

pub(crate) fn row_to_syllabus(row: &rusqlite::Row<'_>) -> rusqlite::Result<SyllabusNode> {
    Ok(SyllabusNode {
        id: row.get(0)?,
        subject_id: row.get(1)?,
        parent_id: row.get(2)?,
        title: row.get(3)?,
        status: row.get(4)?,
        importance: row.get(5)?,
        mastery_score: row.get(6)?,
        sort_order: row.get(7)?,
        updated_hlc: row.get(8)?,
        deleted: row.get::<_, i64>(9)? != 0,
    })
}

pub(crate) fn row_to_card(row: &rusqlite::Row<'_>) -> rusqlite::Result<KnowledgeCard> {
    let raw_att: String = row.get(12)?;
    let attachments: Vec<String> = serde_json::from_str(&raw_att).unwrap_or_default();
    let passed: Option<i64> = row.get(10)?;
    Ok(KnowledgeCard {
        id: row.get(0)?,
        workspace_id: row.get(1)?,
        subject_id: row.get(2)?,
        syllabus_node_id: row.get(3)?,
        kind: row.get(4)?,
        front: row.get(5)?,
        back: row.get(6)?,
        error_tag: row.get(7)?,
        mastery_state: row.get(8)?,
        revision: row.get(9)?,
        last_practice_passed: passed.map(|v| v != 0),
        practice_count: row.get(11)?,
        attachments,
        stability: row.get(13)?,
        difficulty: row.get(14)?,
        reps: row.get(15)?,
        lapses: row.get(16)?,
        due_at: row.get(17)?,
        updated_hlc: row.get(18)?,
        deleted: row.get::<_, i64>(19)? != 0,
    })
}

fn build_card_model(
    existing: Option<KnowledgeCard>,
    input: UpsertCardInput,
    front: String,
    back: String,
    hlc: String,
) -> KnowledgeCard {
    let kind = if input.kind == "mistake" {
        "mistake".to_string()
    } else {
        "flashcard".to_string()
    };
    let error_tag = input.error_tag.filter(|s| !s.trim().is_empty());
    let mastery = input.mastery_state.filter(|s| !s.trim().is_empty());
    match existing {
        Some(mut prev) => {
            prev.subject_id = input.subject_id;
            prev.syllabus_node_id = input.syllabus_node_id;
            prev.kind = kind;
            prev.front = front;
            prev.back = back;
            prev.error_tag = error_tag;
            if let Some(m) = mastery {
                prev.mastery_state = m;
            }
            if let Some(att) = input.attachments {
                prev.attachments = att;
            }
            prev.revision += 1;
            prev.updated_hlc = hlc;
            prev.deleted = false;
            prev
        }
        None => KnowledgeCard {
            id: input.id.unwrap_or_else(|| Uuid::new_v4().to_string()),
            workspace_id: input.workspace_id,
            subject_id: input.subject_id,
            syllabus_node_id: input.syllabus_node_id,
            kind,
            front,
            back,
            error_tag,
            mastery_state: mastery.unwrap_or_else(|| "fuzzy".into()),
            revision: 1,
            last_practice_passed: None,
            practice_count: 0,
            attachments: input.attachments.unwrap_or_default(),
            stability: 0.0,
            difficulty: 5.0,
            reps: 0,
            lapses: 0,
            due_at: Utc::now().to_rfc3339(),
            updated_hlc: hlc,
            deleted: false,
        },
    }
}
