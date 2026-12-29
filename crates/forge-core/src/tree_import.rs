use std::collections::HashMap;

use chrono::Utc;
use uuid::Uuid;

use crate::error::{ForgeError, ForgeResult};
use crate::models::{
    CommitTreeImportInput, ImportTreeInput, LearningTreeExport, RollbackTreeBatchInput,
    SyllabusNode, TreeImportBatch, TreeImportPreview, TreePreviewNode, UpsertSyllabusInput,
};
use crate::store::{append_oplog, get_meta, set_meta, ForgeStore};
use crate::vault::{load_syllabus_opt, save_syllabus_row};

fn batch_meta_key(workspace_id: &str) -> String {
    format!("tree_import_batches:{workspace_id}")
}

struct ParsedLine {
    depth: usize,
    title: String,
    parent_idx: Option<usize>,
}

fn parse_markdown_outline(raw: &str) -> Vec<ParsedLine> {
    let mut out = Vec::new();
    let mut stack: Vec<(usize, usize)> = Vec::new();
    for line in raw.lines() {
        let trimmed_end = line.trim_end();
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
        let parent_idx = stack.last().map(|(_, idx)| *idx);
        let depth = stack.len();
        let my_idx = out.len();
        out.push(ParsedLine {
            depth,
            title,
            parent_idx,
        });
        stack.push((indent, my_idx));
    }
    out
}

impl ForgeStore {
    pub fn list_tree_import_batches(
        &self,
        workspace_id: &str,
    ) -> ForgeResult<Vec<TreeImportBatch>> {
        let guard = self.lock()?;
        let raw = get_meta(&guard.conn, &batch_meta_key(workspace_id))?.unwrap_or_default();
        if raw.trim().is_empty() {
            return Ok(Vec::new());
        }
        Ok(serde_json::from_str(&raw).unwrap_or_default())
    }

    pub fn preview_learning_tree(&self, input: ImportTreeInput) -> ForgeResult<TreeImportPreview> {
        let parsed = parse_markdown_outline(&input.markdown_outline);
        let existing = self.list_subject_syllabi(&input.subject_id)?;
        let by_key: HashMap<(Option<String>, String), String> = existing
            .iter()
            .map(|n| ((n.parent_id.clone(), n.title.to_lowercase()), n.id.clone()))
            .collect();
        let mut resolved_ids: Vec<Option<String>> = Vec::with_capacity(parsed.len());
        let mut preview_nodes = Vec::with_capacity(parsed.len());
        let (mut create_count, mut skip_count) = (0_usize, 0_usize);
        for item in &parsed {
            let parent_title = item.parent_idx.map(|pi| parsed[pi].title.clone());
            // 若父节点本身为待新增节点，其子节点必然属于新增节点，不可退化为匹配顶层同名节点
            let matched = match item.parent_idx {
                Some(pi) => resolved_ids[pi]
                    .as_ref()
                    .and_then(|pid| by_key.get(&(Some(pid.clone()), item.title.to_lowercase())))
                    .cloned(),
                None => by_key.get(&(None, item.title.to_lowercase())).cloned(),
            };
            let action = if matched.is_some() {
                skip_count += 1;
                "skip_existing"
            } else {
                create_count += 1;
                "create"
            };
            resolved_ids.push(matched);
            preview_nodes.push(TreePreviewNode {
                title: item.title.clone(),
                parent_title,
                depth: item.depth,
                action: action.into(),
            });
        }
        Ok(TreeImportPreview {
            subject_id: input.subject_id,
            create_count,
            skip_count,
            nodes: preview_nodes,
        })
    }

    pub fn commit_learning_tree(
        &self,
        input: CommitTreeImportInput,
    ) -> ForgeResult<TreeImportBatch> {
        let parsed = parse_markdown_outline(&input.markdown_outline);
        if parsed.is_empty() {
            return Err(ForgeError::Validation("未解析到任何有效大纲节点".into()));
        }
        let existing = self.list_subject_syllabi(&input.subject_id)?;
        let mut by_key: HashMap<(Option<String>, String), String> = existing
            .iter()
            .map(|n| ((n.parent_id.clone(), n.title.to_lowercase()), n.id.clone()))
            .collect();
        let (created_ids, skipped_count) =
            self.apply_parsed_outline(&input.subject_id, &parsed, &mut by_key)?;
        let batch = TreeImportBatch {
            id: Uuid::new_v4().to_string(),
            subject_id: input.subject_id,
            label: input
                .label
                .filter(|s| !s.trim().is_empty())
                .unwrap_or_else(|| format!("大纲导入（新增 {} 节点）", created_ids.len())),
            imported_at: Utc::now().to_rfc3339(),
            created_ids,
            skipped_count,
            rolled_back: false,
        };
        self.record_import_batch(&input.workspace_id, &batch)?;
        Ok(batch)
    }

    fn apply_parsed_outline(
        &self,
        subject_id: &str,
        parsed: &[ParsedLine],
        by_key: &mut HashMap<(Option<String>, String), String>,
    ) -> ForgeResult<(Vec<String>, usize)> {
        let mut resolved_ids: Vec<String> = Vec::with_capacity(parsed.len());
        let mut created_ids = Vec::new();
        let mut skipped_count = 0_usize;
        for item in parsed {
            let parent_id = item.parent_idx.map(|pi| resolved_ids[pi].clone());
            let key = (parent_id.clone(), item.title.to_lowercase());
            if let Some(existing_id) = by_key.get(&key).cloned() {
                skipped_count += 1;
                resolved_ids.push(existing_id);
                continue;
            }
            let node = self.upsert_syllabus_node(UpsertSyllabusInput {
                id: None,
                subject_id: subject_id.to_string(),
                parent_id,
                title: item.title.clone(),
                status: Some("unstarted".into()),
                importance: if item.depth == 0 { 5 } else { 4 },
                mastery_score: 0,
            })?;
            by_key.insert(key, node.id.clone());
            created_ids.push(node.id.clone());
            resolved_ids.push(node.id);
        }
        Ok((created_ids, skipped_count))
    }

    fn record_import_batch(&self, workspace_id: &str, batch: &TreeImportBatch) -> ForgeResult<()> {
        let mut batches = self.list_tree_import_batches(workspace_id)?;
        batches.insert(0, batch.clone());
        batches.truncate(30);
        let guard = self.lock()?;
        set_meta(
            &guard.conn,
            &batch_meta_key(workspace_id),
            &serde_json::to_string(&batches)?,
        )?;
        Ok(())
    }

    pub fn rollback_learning_tree_batch(
        &self,
        input: RollbackTreeBatchInput,
    ) -> ForgeResult<usize> {
        let mut batches = self.list_tree_import_batches(&input.workspace_id)?;
        let Some(pos) = batches.iter().position(|b| b.id == input.batch_id) else {
            return Err(ForgeError::NotFound("导入批次不存在".into()));
        };
        if batches[pos].rolled_back {
            return Ok(0);
        }
        let ids = batches[pos].created_ids.clone();
        let mut count = 0_usize;
        let mut guard = self.lock()?;
        for id in &ids {
            if let Some(mut node) = load_syllabus_opt(&guard.conn, id)? {
                let hlc = guard.next_hlc()?;
                node.deleted = true;
                node.updated_hlc = hlc.clone();
                save_syllabus_row(&guard.conn, &node)?;
                append_oplog(&guard.conn, &hlc, "syllabus_nodes", &node.id, &node)?;
                count += 1;
            }
        }
        batches[pos].rolled_back = true;
        set_meta(
            &guard.conn,
            &batch_meta_key(&input.workspace_id),
            &serde_json::to_string(&batches)?,
        )?;
        Ok(count)
    }

    pub fn export_learning_tree(
        &self,
        workspace_id: &str,
        subject_id: Option<&str>,
    ) -> ForgeResult<LearningTreeExport> {
        let subjects = self.list_subjects(workspace_id)?;
        let nodes = self.list_syllabus_nodes(workspace_id)?;
        let target_subjects: Vec<_> = subjects
            .into_iter()
            .filter(|s| subject_id.is_none_or(|sid| sid == s.id))
            .collect();
        let mut md = String::new();
        let mut json_subjects = Vec::new();
        for subj in &target_subjects {
            md.push_str(&format!("# {}\n", subj.name));
            let s_nodes: Vec<&SyllabusNode> =
                nodes.iter().filter(|n| n.subject_id == subj.id).collect();
            append_tree_md(&mut md, &s_nodes, None, 0);
            md.push('\n');
            json_subjects.push(serde_json::json!({
                "subjectId": subj.id,
                "name": subj.name,
                "groupName": subj.group_name,
                "nodes": build_json_children(&s_nodes, None),
            }));
        }
        Ok(LearningTreeExport {
            subject_id: subject_id.map(str::to_string),
            markdown: md.trim_end().to_string(),
            json_tree: serde_json::json!({
                "workspaceId": workspace_id,
                "exportedAt": Utc::now().to_rfc3339(),
                "subjects": json_subjects,
            }),
        })
    }

    fn list_subject_syllabi(&self, subject_id: &str) -> ForgeResult<Vec<SyllabusNode>> {
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT id, subject_id, parent_id, title, status, importance, mastery_score, sort_order, updated_hlc, deleted
             FROM syllabus_nodes WHERE subject_id = ?1 AND deleted = 0 ORDER BY sort_order ASC",
        )?;
        let rows = stmt
            .query_map(rusqlite::params![subject_id], crate::vault::row_to_syllabus)?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }
}

fn append_tree_md(out: &mut String, nodes: &[&SyllabusNode], parent: Option<&str>, depth: usize) {
    for n in nodes.iter().filter(|x| x.parent_id.as_deref() == parent) {
        let indent = "  ".repeat(depth);
        out.push_str(&format!(
            "{indent}- {} [{} · {}%]\n",
            n.title, n.status, n.mastery_score
        ));
        append_tree_md(out, nodes, Some(&n.id), depth + 1);
    }
}

fn build_json_children(nodes: &[&SyllabusNode], parent: Option<&str>) -> Vec<serde_json::Value> {
    nodes
        .iter()
        .filter(|x| x.parent_id.as_deref() == parent)
        .map(|n| {
            serde_json::json!({
                "id": n.id,
                "title": n.title,
                "status": n.status,
                "masteryScore": n.mastery_score,
                "importance": n.importance,
                "children": build_json_children(nodes, Some(&n.id)),
            })
        })
        .collect()
}
