use rusqlite::{params, Connection, OptionalExtension};
use uuid::Uuid;

use crate::error::{ForgeError, ForgeResult};
use crate::models::{
    CanvasLayoutNode, KnowledgePoint, SaveCanvasLayoutInput, StudyResource, UpsertPointInput,
    UpsertResourceInput,
};
use crate::store::{append_oplog, ForgeStore};

impl ForgeStore {
    pub fn list_knowledge_points(&self, workspace_id: &str) -> ForgeResult<Vec<KnowledgePoint>> {
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT id, workspace_id, subject_id, syllabus_node_id, title, boundary_note, status, mastery_score, updated_hlc, deleted
             FROM knowledge_points WHERE workspace_id = ?1 AND deleted = 0 ORDER BY mastery_score ASC, title ASC",
        )?;
        let rows = stmt
            .query_map(params![workspace_id], row_to_point)?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn upsert_knowledge_point(&self, input: UpsertPointInput) -> ForgeResult<KnowledgePoint> {
        let title = input.title.trim().to_string();
        if title.is_empty() {
            return Err(ForgeError::Validation("考点名称不能为空".into()));
        }
        let mut guard = self.lock()?;
        let hlc = guard.next_hlc()?;
        let point = KnowledgePoint {
            id: input.id.unwrap_or_else(|| Uuid::new_v4().to_string()),
            workspace_id: input.workspace_id,
            subject_id: input.subject_id,
            syllabus_node_id: input.syllabus_node_id,
            title,
            boundary_note: input.boundary_note.unwrap_or_default().trim().to_string(),
            status: normalize_point_status(input.status.as_deref()),
            mastery_score: input.mastery_score.unwrap_or(40).clamp(0, 100),
            updated_hlc: hlc.clone(),
            deleted: false,
        };
        save_point_row(&guard.conn, &point)?;
        append_oplog(&guard.conn, &hlc, "knowledge_points", &point.id, &point)?;
        Ok(point)
    }

    pub fn delete_knowledge_point(&self, point_id: &str) -> ForgeResult<()> {
        let mut guard = self.lock()?;
        let Some(mut point) = load_point_opt(&guard.conn, point_id)? else {
            return Err(ForgeError::NotFound("考点不存在".into()));
        };
        point.deleted = true;
        let hlc = guard.next_hlc()?;
        point.updated_hlc = hlc.clone();
        save_point_row(&guard.conn, &point)?;
        append_oplog(&guard.conn, &hlc, "knowledge_points", &point.id, &point)?;
        Ok(())
    }

    pub fn list_resources(&self, workspace_id: &str) -> ForgeResult<Vec<StudyResource>> {
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT id, workspace_id, subject_id, syllabus_node_id, kind, title, content_markdown,
                    external_url, attachments_json, progress_percent, updated_hlc, deleted
             FROM study_resources WHERE workspace_id = ?1 AND deleted = 0 ORDER BY updated_hlc DESC",
        )?;
        let rows = stmt
            .query_map(params![workspace_id], row_to_resource)?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn upsert_resource(&self, input: UpsertResourceInput) -> ForgeResult<StudyResource> {
        let title = input.title.trim().to_string();
        if title.is_empty() {
            return Err(ForgeError::Validation("资料/笔记标题不能为空".into()));
        }
        let mut guard = self.lock()?;
        let hlc = guard.next_hlc()?;
        let res = StudyResource {
            id: input.id.unwrap_or_else(|| Uuid::new_v4().to_string()),
            workspace_id: input.workspace_id,
            subject_id: input.subject_id,
            syllabus_node_id: input.syllabus_node_id,
            kind: normalize_resource_kind(input.kind.as_deref()),
            title,
            content_markdown: input.content_markdown,
            external_url: input.external_url.filter(|s| !s.trim().is_empty()),
            attachments: input.attachments.unwrap_or_default(),
            progress_percent: input.progress_percent.unwrap_or(0).clamp(0, 100),
            updated_hlc: hlc.clone(),
            deleted: false,
        };
        save_resource_row(&guard.conn, &res)?;
        append_oplog(&guard.conn, &hlc, "study_resources", &res.id, &res)?;
        Ok(res)
    }

    pub fn delete_resource(&self, resource_id: &str) -> ForgeResult<()> {
        let mut guard = self.lock()?;
        let Some(mut res) = load_resource_opt(&guard.conn, resource_id)? else {
            return Err(ForgeError::NotFound("学习资料不存在".into()));
        };
        res.deleted = true;
        let hlc = guard.next_hlc()?;
        res.updated_hlc = hlc.clone();
        save_resource_row(&guard.conn, &res)?;
        append_oplog(&guard.conn, &hlc, "study_resources", &res.id, &res)?;
        Ok(())
    }

    pub fn list_canvas_layouts(&self, workspace_id: &str) -> ForgeResult<Vec<CanvasLayoutNode>> {
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT entity_key, workspace_id, x, y, pinned, updated_hlc
             FROM canvas_layouts WHERE workspace_id = ?1",
        )?;
        let rows = stmt
            .query_map(params![workspace_id], row_to_canvas_layout)?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn save_canvas_layout(
        &self,
        input: SaveCanvasLayoutInput,
    ) -> ForgeResult<CanvasLayoutNode> {
        let mut guard = self.lock()?;
        let hlc = guard.next_hlc()?;
        let node = CanvasLayoutNode {
            entity_key: input.entity_key,
            workspace_id: input.workspace_id,
            x: input.x,
            y: input.y,
            pinned: input.pinned,
            updated_hlc: hlc.clone(),
        };
        save_canvas_layout_row(&guard.conn, &node)?;
        append_oplog(&guard.conn, &hlc, "canvas_layouts", &node.entity_key, &node)?;
        Ok(node)
    }
}

fn normalize_point_status(s: Option<&str>) -> String {
    match s.unwrap_or("learning") {
        "untouched" | "learning" | "applicable" | "mastered" => s.unwrap().into(),
        _ => "learning".into(),
    }
}

fn normalize_resource_kind(k: Option<&str>) -> String {
    match k.unwrap_or("note") {
        "note" | "book" | "paper" | "video" => k.unwrap().into(),
        _ => "note".into(),
    }
}

pub(crate) fn save_point_row(conn: &Connection, p: &KnowledgePoint) -> ForgeResult<()> {
    conn.execute(
        "INSERT INTO knowledge_points (
           id, workspace_id, subject_id, syllabus_node_id, title, boundary_note, status, mastery_score, updated_hlc, deleted
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
         ON CONFLICT(id) DO UPDATE SET
           subject_id = excluded.subject_id,
           syllabus_node_id = excluded.syllabus_node_id,
           title = excluded.title,
           boundary_note = excluded.boundary_note,
           status = excluded.status,
           mastery_score = excluded.mastery_score,
           updated_hlc = excluded.updated_hlc,
           deleted = excluded.deleted",
        params![
            p.id, p.workspace_id, p.subject_id, p.syllabus_node_id, p.title, p.boundary_note,
            p.status, p.mastery_score, p.updated_hlc, p.deleted as i64
        ],
    )?;
    Ok(())
}

pub(crate) fn save_resource_row(conn: &Connection, r: &StudyResource) -> ForgeResult<()> {
    let att = serde_json::to_string(&r.attachments)?;
    conn.execute(
        "INSERT INTO study_resources (
           id, workspace_id, subject_id, syllabus_node_id, kind, title, content_markdown,
           external_url, attachments_json, progress_percent, updated_hlc, deleted
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
         ON CONFLICT(id) DO UPDATE SET
           subject_id = excluded.subject_id,
           syllabus_node_id = excluded.syllabus_node_id,
           kind = excluded.kind,
           title = excluded.title,
           content_markdown = excluded.content_markdown,
           external_url = excluded.external_url,
           attachments_json = excluded.attachments_json,
           progress_percent = excluded.progress_percent,
           updated_hlc = excluded.updated_hlc,
           deleted = excluded.deleted",
        params![
            r.id,
            r.workspace_id,
            r.subject_id,
            r.syllabus_node_id,
            r.kind,
            r.title,
            r.content_markdown,
            r.external_url,
            att,
            r.progress_percent,
            r.updated_hlc,
            r.deleted as i64
        ],
    )?;
    Ok(())
}

pub(crate) fn save_canvas_layout_row(conn: &Connection, n: &CanvasLayoutNode) -> ForgeResult<()> {
    conn.execute(
        "INSERT INTO canvas_layouts (entity_key, workspace_id, x, y, pinned, updated_hlc)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT(entity_key) DO UPDATE SET
           x = excluded.x, y = excluded.y, pinned = excluded.pinned, updated_hlc = excluded.updated_hlc",
        params![n.entity_key, n.workspace_id, n.x, n.y, n.pinned as i64, n.updated_hlc],
    )?;
    Ok(())
}

pub(crate) fn load_point_opt(conn: &Connection, id: &str) -> ForgeResult<Option<KnowledgePoint>> {
    conn.query_row(
        "SELECT id, workspace_id, subject_id, syllabus_node_id, title, boundary_note, status, mastery_score, updated_hlc, deleted
         FROM knowledge_points WHERE id = ?1",
        params![id],
        row_to_point,
    )
    .optional()
    .map_err(ForgeError::from)
}

pub(crate) fn load_resource_opt(conn: &Connection, id: &str) -> ForgeResult<Option<StudyResource>> {
    conn.query_row(
        "SELECT id, workspace_id, subject_id, syllabus_node_id, kind, title, content_markdown,
                external_url, attachments_json, progress_percent, updated_hlc, deleted
         FROM study_resources WHERE id = ?1",
        params![id],
        row_to_resource,
    )
    .optional()
    .map_err(ForgeError::from)
}

pub(crate) fn row_to_point(row: &rusqlite::Row<'_>) -> rusqlite::Result<KnowledgePoint> {
    Ok(KnowledgePoint {
        id: row.get(0)?,
        workspace_id: row.get(1)?,
        subject_id: row.get(2)?,
        syllabus_node_id: row.get(3)?,
        title: row.get(4)?,
        boundary_note: row.get(5)?,
        status: row.get(6)?,
        mastery_score: row.get(7)?,
        updated_hlc: row.get(8)?,
        deleted: row.get::<_, i64>(9)? != 0,
    })
}

pub(crate) fn row_to_resource(row: &rusqlite::Row<'_>) -> rusqlite::Result<StudyResource> {
    let raw_att: String = row.get(8)?;
    let attachments: Vec<String> = serde_json::from_str(&raw_att).unwrap_or_default();
    Ok(StudyResource {
        id: row.get(0)?,
        workspace_id: row.get(1)?,
        subject_id: row.get(2)?,
        syllabus_node_id: row.get(3)?,
        kind: row.get(4)?,
        title: row.get(5)?,
        content_markdown: row.get(6)?,
        external_url: row.get(7)?,
        attachments,
        progress_percent: row.get(9)?,
        updated_hlc: row.get(10)?,
        deleted: row.get::<_, i64>(11)? != 0,
    })
}

fn row_to_canvas_layout(row: &rusqlite::Row<'_>) -> rusqlite::Result<CanvasLayoutNode> {
    Ok(CanvasLayoutNode {
        entity_key: row.get(0)?,
        workspace_id: row.get(1)?,
        x: row.get(2)?,
        y: row.get(3)?,
        pinned: row.get::<_, i64>(4)? != 0,
        updated_hlc: row.get(5)?,
    })
}
