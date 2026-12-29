use std::collections::{BTreeMap, HashSet};

use chrono::{Duration, Utc};

use crate::error::{ForgeError, ForgeResult};
use crate::models::{
    DebtReorderInput, DeferTaskInput, SaveTaskMetaInput, StudyTask, TaskRelationMeta,
    UpsertCardInput,
};
use crate::store::{append_oplog, get_meta, load_workspace_opt, set_meta, ForgeStore};
use crate::tasks::{load_task_by_id, save_task_row};

fn meta_key(workspace_id: &str) -> String {
    format!("task_relations:{workspace_id}")
}

impl ForgeStore {
    pub fn get_task_meta_map(
        &self,
        workspace_id: &str,
    ) -> ForgeResult<BTreeMap<String, TaskRelationMeta>> {
        let guard = self.lock()?;
        let raw = get_meta(&guard.conn, &meta_key(workspace_id))?.unwrap_or_default();
        if raw.trim().is_empty() {
            return Ok(BTreeMap::new());
        }
        Ok(serde_json::from_str(&raw).unwrap_or_default())
    }

    pub fn save_task_meta(&self, input: SaveTaskMetaInput) -> ForgeResult<TaskRelationMeta> {
        let mut map = self.get_task_meta_map(&input.workspace_id)?;
        let clean_deps: Vec<String> = input
            .prerequisite_ids
            .into_iter()
            .filter(|id| !id.trim().is_empty())
            .collect();
        if clean_deps.iter().any(|id| id == &input.task_id) {
            return Err(ForgeError::Validation("任务不能将自身设为前置依赖".into()));
        }
        let mut entry = map.get(&input.task_id).cloned().unwrap_or_default();
        entry.prerequisite_ids = clean_deps;
        entry.note = input.note.trim().to_string();
        map.insert(input.task_id.clone(), entry.clone());
        if has_dependency_cycle(&map, &input.task_id) {
            return Err(ForgeError::Validation(
                "检测到循环前置依赖，请重新选择".into(),
            ));
        }
        let guard = self.lock()?;
        set_meta(
            &guard.conn,
            &meta_key(&input.workspace_id),
            &serde_json::to_string(&map)?,
        )?;
        Ok(entry)
    }

    pub fn defer_or_drop_task(&self, input: DeferTaskInput) -> ForgeResult<()> {
        let reason = input.reason.unwrap_or_default().trim().to_string();
        let mut map = self.get_task_meta_map(&input.workspace_id)?;
        let entry = map.entry(input.task_id.clone()).or_default();
        if !reason.is_empty() {
            entry.last_deferred_reason = Some(reason.clone());
        }
        match input.action.as_str() {
            "defer" => {
                entry.defer_count += 1;
                self.apply_task_defer(&input.workspace_id, &input.task_id, input.target_date, &map)
            }
            "drop" => self.apply_task_drop(&input.workspace_id, &input.task_id, &map),
            "convert_card" => {
                let note_copy = entry.note.clone();
                self.apply_task_convert_card(&input.task_id, &reason, &note_copy)
            }
            _ => Err(ForgeError::Validation("未知的任务处置动作".into())),
        }
    }

    fn apply_task_defer(
        &self,
        workspace_id: &str,
        task_id: &str,
        target_date: Option<String>,
        map: &BTreeMap<String, TaskRelationMeta>,
    ) -> ForgeResult<()> {
        let tomorrow = (Utc::now() + Duration::days(1))
            .format("%Y-%m-%d")
            .to_string();
        let planned = target_date
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(tomorrow);
        let mut guard = self.lock()?;
        let mut task = load_task_by_id(&guard.conn, task_id)?;
        task.planned_date = planned;
        let hlc = guard.next_hlc()?;
        task.updated_hlc = hlc.clone();
        save_task_row(&guard.conn, &task)?;
        append_oplog(&guard.conn, &hlc, "tasks", &task.id, &task)?;
        set_meta(
            &guard.conn,
            &meta_key(workspace_id),
            &serde_json::to_string(map)?,
        )
    }

    fn apply_task_drop(
        &self,
        workspace_id: &str,
        task_id: &str,
        map: &BTreeMap<String, TaskRelationMeta>,
    ) -> ForgeResult<()> {
        let mut guard = self.lock()?;
        let mut task = load_task_by_id(&guard.conn, task_id)?;
        task.deleted = true;
        let hlc = guard.next_hlc()?;
        task.updated_hlc = hlc.clone();
        save_task_row(&guard.conn, &task)?;
        append_oplog(&guard.conn, &hlc, "tasks", &task.id, &task)?;
        set_meta(
            &guard.conn,
            &meta_key(workspace_id),
            &serde_json::to_string(map)?,
        )
    }

    fn apply_task_convert_card(&self, task_id: &str, reason: &str, note: &str) -> ForgeResult<()> {
        let task = {
            let guard = self.lock()?;
            load_task_by_id(&guard.conn, task_id)?
        };
        let back = if !reason.is_empty() {
            reason.to_string()
        } else if !note.is_empty() {
            note.to_string()
        } else {
            "由任务转为复习闪卡，请在复习流中检验掌握情况。".into()
        };
        self.upsert_card(UpsertCardInput {
            id: None,
            workspace_id: task.workspace_id.clone(),
            subject_id: task.subject_id.clone(),
            syllabus_node_id: task.syllabus_node_id.clone(),
            kind: "flashcard".into(),
            front: format!("【任务转复习】{}", task.title),
            back,
            error_tag: None,
            mastery_state: Some("fuzzy".into()),
            attachments: None,
        })?;
        self.set_task_completed(&task.id, true)?;
        Ok(())
    }

    pub fn reorder_overdue_tasks(&self, input: DebtReorderInput) -> ForgeResult<Vec<StudyTask>> {
        let today = Utc::now().format("%Y-%m-%d").to_string();
        let spread = input.spread_days.clamp(1, 14) as usize;
        let all_tasks = self.list_tasks(&input.workspace_id)?;
        let daily_cap = {
            let guard = self.lock()?;
            load_workspace_opt(&guard.conn, &input.workspace_id)?
                .map(|w| w.daily_goal_minutes.max(60))
                .unwrap_or(240)
        };
        let mut day_slots: Vec<(String, i64)> = (0..spread)
            .map(|offset| {
                let date = (Utc::now() + Duration::days(offset as i64))
                    .format("%Y-%m-%d")
                    .to_string();
                let existing: i64 = all_tasks
                    .iter()
                    .filter(|t| !t.completed && t.planned_date == date)
                    .map(|t| t.estimated_minutes)
                    .sum();
                (date, existing)
            })
            .collect();
        let mut overdue: Vec<StudyTask> = all_tasks
            .into_iter()
            .filter(|t| !t.completed && t.planned_date < today)
            .collect();
        assign_overdue_slots(&mut overdue, &mut day_slots, daily_cap);
        if input.dry_run {
            return Ok(overdue);
        }
        let mut guard = self.lock()?;
        for task in &mut overdue {
            let hlc = guard.next_hlc()?;
            task.updated_hlc = hlc.clone();
            save_task_row(&guard.conn, task)?;
            append_oplog(&guard.conn, &hlc, "tasks", &task.id, task)?;
        }
        Ok(overdue)
    }
}

fn assign_overdue_slots(overdue: &mut [StudyTask], slots: &mut [(String, i64)], daily_cap: i64) {
    for task in overdue.iter_mut() {
        let best_idx = slots
            .iter()
            .enumerate()
            .min_by_key(|(_, (_, load))| {
                let overflow = (*load + task.estimated_minutes).saturating_sub(daily_cap);
                (overflow, *load)
            })
            .map(|(i, _)| i)
            .unwrap_or(0);
        task.planned_date = slots[best_idx].0.clone();
        slots[best_idx].1 += task.estimated_minutes;
    }
}

fn has_dependency_cycle(map: &BTreeMap<String, TaskRelationMeta>, start: &str) -> bool {
    let mut visited = HashSet::new();
    let mut stack = vec![start.to_string()];
    while let Some(curr) = stack.pop() {
        let Some(meta) = map.get(&curr) else {
            continue;
        };
        for dep in &meta.prerequisite_ids {
            if dep == start {
                return true;
            }
            if visited.insert(dep.clone()) {
                stack.push(dep.clone());
            }
        }
    }
    false
}
