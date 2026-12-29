use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};
use uuid::Uuid;

use crate::error::{ForgeError, ForgeResult};
use crate::fsrs::{schedule_review, FsrsState};
use crate::models::{
    KnowledgeCard, ReviewCardInput, SyllabusNode, UpsertCardInput, UpsertSyllabusInput,
};
use crate::store::{append_oplog, ForgeStore};

impl ForgeStore {
    pub fn list_syllabus_nodes(&self, workspace_id: &str) -> ForgeResult<Vec<SyllabusNode>> {
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT n.id, n.subject_id, n.parent_id, n.title, n.importance, n.mastery_score,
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

    pub fn list_cards(&self, workspace_id: &str) -> ForgeResult<Vec<KnowledgeCard>> {
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT id, workspace_id, subject_id, syllabus_node_id, kind, front, back, error_tag,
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
        let hlc = guard.next_hlc()?;
        card.updated_hlc = hlc.clone();
        save_card_row(&guard.conn, &card)?;
        append_oplog(&guard.conn, &hlc, "cards", &card.id, &card)?;

        let review_id = Uuid::new_v4().to_string();
        let rating_str = format!("{:?}", input.rating).to_lowercase();
        guard.conn.execute(
            "INSERT INTO card_reviews (id, card_id, rating, duration_ms, reviewed_at, updated_hlc)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                review_id,
                card.id,
                rating_str,
                input.duration_ms.unwrap_or(0),
                now.to_rfc3339(),
                hlc
            ],
        )?;

        if let Some(node_id) = card.syllabus_node_id.as_deref() {
            refresh_node_mastery(&guard.conn, node_id, &hlc)?;
        }
        Ok(card)
    }
}

fn refresh_node_mastery(conn: &Connection, node_id: &str, hlc: &str) -> ForgeResult<()> {
    let avg_stability: Option<f64> = conn
        .query_row(
            "SELECT AVG(stability) FROM cards WHERE syllabus_node_id = ?1 AND deleted = 0",
            params![node_id],
            |r| r.get(0),
        )
        .optional()?
        .flatten();
    if let Some(stab) = avg_stability {
        // 稳定度 21 天以上视为 100% 稳固掌握
        let mastery = ((stab / 21.0).clamp(0.0, 1.0) * 100.0).round() as i64;
        conn.execute(
            "UPDATE syllabus_nodes SET mastery_score = ?1, updated_hlc = ?2 WHERE id = ?3",
            params![mastery, hlc, node_id],
        )?;
    }
    Ok(())
}

pub(crate) fn save_syllabus_row(conn: &Connection, n: &SyllabusNode) -> ForgeResult<()> {
    conn.execute(
        "INSERT INTO syllabus_nodes (
           id, subject_id, parent_id, title, importance, mastery_score, sort_order, updated_hlc, deleted
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
         ON CONFLICT(id) DO UPDATE SET
           parent_id = excluded.parent_id,
           title = excluded.title,
           importance = excluded.importance,
           mastery_score = excluded.mastery_score,
           sort_order = excluded.sort_order,
           updated_hlc = excluded.updated_hlc,
           deleted = excluded.deleted",
        params![
            n.id, n.subject_id, n.parent_id, n.title, n.importance, n.mastery_score,
            n.sort_order, n.updated_hlc, n.deleted as i64
        ],
    )?;
    Ok(())
}

pub(crate) fn save_card_row(conn: &Connection, c: &KnowledgeCard) -> ForgeResult<()> {
    let att_json = serde_json::to_string(&c.attachments)?;
    conn.execute(
        "INSERT INTO cards (
           id, workspace_id, subject_id, syllabus_node_id, kind, front, back, error_tag,
           attachments_json, stability, difficulty, reps, lapses, due_at, updated_hlc, deleted
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)
         ON CONFLICT(id) DO UPDATE SET
           subject_id = excluded.subject_id,
           syllabus_node_id = excluded.syllabus_node_id,
           kind = excluded.kind,
           front = excluded.front,
           back = excluded.back,
           error_tag = excluded.error_tag,
           attachments_json = excluded.attachments_json,
           stability = excluded.stability,
           difficulty = excluded.difficulty,
           reps = excluded.reps,
           lapses = excluded.lapses,
           due_at = excluded.due_at,
           updated_hlc = excluded.updated_hlc,
           deleted = excluded.deleted",
        params![
            c.id,
            c.workspace_id,
            c.subject_id,
            c.syllabus_node_id,
            c.kind,
            c.front,
            c.back,
            c.error_tag,
            att_json,
            c.stability,
            c.difficulty,
            c.reps,
            c.lapses,
            c.due_at,
            c.updated_hlc,
            c.deleted as i64
        ],
    )?;
    Ok(())
}

fn load_card_opt(conn: &Connection, card_id: &str) -> ForgeResult<Option<KnowledgeCard>> {
    conn.query_row(
        "SELECT id, workspace_id, subject_id, syllabus_node_id, kind, front, back, error_tag,
                attachments_json, stability, difficulty, reps, lapses, due_at, updated_hlc, deleted
         FROM cards WHERE id = ?1",
        params![card_id],
        row_to_card,
    )
    .optional()
    .map_err(ForgeError::from)
}

fn row_to_syllabus(row: &rusqlite::Row<'_>) -> rusqlite::Result<SyllabusNode> {
    Ok(SyllabusNode {
        id: row.get(0)?,
        subject_id: row.get(1)?,
        parent_id: row.get(2)?,
        title: row.get(3)?,
        importance: row.get(4)?,
        mastery_score: row.get(5)?,
        sort_order: row.get(6)?,
        updated_hlc: row.get(7)?,
        deleted: row.get::<_, i64>(8)? != 0,
    })
}

fn row_to_card(row: &rusqlite::Row<'_>) -> rusqlite::Result<KnowledgeCard> {
    let raw_att: String = row.get(8)?;
    let attachments: Vec<String> = serde_json::from_str(&raw_att).unwrap_or_default();
    Ok(KnowledgeCard {
        id: row.get(0)?,
        workspace_id: row.get(1)?,
        subject_id: row.get(2)?,
        syllabus_node_id: row.get(3)?,
        kind: row.get(4)?,
        front: row.get(5)?,
        back: row.get(6)?,
        error_tag: row.get(7)?,
        attachments,
        stability: row.get(9)?,
        difficulty: row.get(10)?,
        reps: row.get(11)?,
        lapses: row.get(12)?,
        due_at: row.get(13)?,
        updated_hlc: row.get(14)?,
        deleted: row.get::<_, i64>(15)? != 0,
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
    match existing {
        Some(mut prev) => {
            prev.subject_id = input.subject_id;
            prev.syllabus_node_id = input.syllabus_node_id;
            prev.kind = kind;
            prev.front = front;
            prev.back = back;
            prev.error_tag = error_tag;
            if let Some(att) = input.attachments {
                prev.attachments = att;
            }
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
