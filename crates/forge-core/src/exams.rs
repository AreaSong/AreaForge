use std::collections::HashMap;

use chrono::{Duration, Utc};
use rusqlite::{params, Connection};
use uuid::Uuid;

use crate::error::{ForgeError, ForgeResult};
use crate::models::{
    CreateExamInput, DailyHeatPoint, ExamRecord, ExamSubjectScore, InsightsSummary, SubjectInsight,
    WeakNodeInsight,
};
use crate::store::{append_oplog, ForgeStore};

impl ForgeStore {
    pub fn list_exams(&self, workspace_id: &str) -> ForgeResult<Vec<ExamRecord>> {
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT id, workspace_id, title, exam_date, total_score, full_score,
                    subject_scores_json, weak_node_ids_json, notes, updated_hlc, deleted
             FROM exams
             WHERE workspace_id = ?1 AND deleted = 0
             ORDER BY exam_date ASC, updated_hlc ASC",
        )?;
        let rows = stmt
            .query_map(params![workspace_id], row_to_exam)?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn create_exam(&self, input: CreateExamInput) -> ForgeResult<ExamRecord> {
        let title = input.title.trim().to_string();
        if title.is_empty() {
            return Err(ForgeError::Validation("模考名称不能为空".into()));
        }
        let mut guard = self.lock()?;
        let hlc = guard.next_hlc()?;
        let exam = ExamRecord {
            id: Uuid::new_v4().to_string(),
            workspace_id: input.workspace_id,
            title,
            exam_date: input.exam_date,
            total_score: input.total_score,
            full_score: input.full_score.max(1.0),
            subject_scores: input.subject_scores,
            weak_node_ids: input.weak_node_ids,
            notes: input.notes.filter(|s| !s.trim().is_empty()),
            updated_hlc: hlc.clone(),
            deleted: false,
        };
        save_exam_row(&guard.conn, &exam)?;
        append_oplog(&guard.conn, &hlc, "exams", &exam.id, &exam)?;
        Ok(exam)
    }

    pub fn get_insights(&self, workspace_id: &str) -> ForgeResult<InsightsSummary> {
        let subjects = self.list_subjects(workspace_id)?;
        let nodes = self.list_syllabus_nodes(workspace_id)?;
        let cards = self.list_cards(workspace_id)?;
        let exams = self.list_exams(workspace_id)?;

        let today = Utc::now().date_naive();
        let since_14 = (today - Duration::days(13)).format("%Y-%m-%d").to_string();
        let since_7 = (today - Duration::days(6)).format("%Y-%m-%d").to_string();
        let (daily_map, subject_mins, avg_understanding) =
            self.aggregate_focus_window(workspace_id, &since_14)?;

        let (daily_heat, total_7d, total_14d) = build_daily_heat(today, &since_7, &daily_map);
        let subject_insights = build_subject_insights(&subjects, &nodes, &cards, &subject_mins);
        let weak_nodes = compute_weak_nodes(&nodes, &cards, &exams);
        let mature_cards = cards.iter().filter(|c| c.stability >= 14.0).count() as i64;

        Ok(InsightsSummary {
            total_focus_minutes_7d: total_7d,
            total_focus_minutes_14d: total_14d,
            avg_understanding_14d: (avg_understanding * 10.0).round() / 10.0,
            mature_cards,
            total_cards: cards.len() as i64,
            latest_exam_score: exams.last().map(|e| e.total_score),
            daily_heat,
            subject_insights,
            weak_nodes,
        })
    }
}

fn build_daily_heat(
    today: chrono::NaiveDate,
    since_7: &str,
    daily_map: &HashMap<String, (i64, i64)>,
) -> (Vec<DailyHeatPoint>, i64, i64) {
    let mut daily_heat = Vec::with_capacity(14);
    let (mut total_7d, mut total_14d) = (0_i64, 0_i64);
    for offset in (0..14).rev() {
        let date = (today - Duration::days(offset))
            .format("%Y-%m-%d")
            .to_string();
        let (mins, sessions) = daily_map.get(&date).copied().unwrap_or((0, 0));
        total_14d += mins;
        if date.as_str() >= since_7 {
            total_7d += mins;
        }
        daily_heat.push(DailyHeatPoint {
            date,
            minutes: mins,
            sessions,
        });
    }
    (daily_heat, total_7d, total_14d)
}

fn build_subject_insights(
    subjects: &[crate::models::Subject],
    nodes: &[crate::models::SyllabusNode],
    cards: &[crate::models::KnowledgeCard],
    subject_mins: &HashMap<String, i64>,
) -> Vec<SubjectInsight> {
    let now_iso = Utc::now().to_rfc3339();
    subjects
        .iter()
        .map(|subj| {
            let subj_nodes: Vec<_> = nodes.iter().filter(|n| n.subject_id == subj.id).collect();
            let mastery_percent = if subj_nodes.is_empty() {
                0
            } else {
                subj_nodes.iter().map(|n| n.mastery_score).sum::<i64>() / subj_nodes.len() as i64
            };
            let subj_cards: Vec<_> = cards.iter().filter(|c| c.subject_id == subj.id).collect();
            let due_cards = subj_cards.iter().filter(|c| c.due_at <= now_iso).count() as i64;
            SubjectInsight {
                subject_id: subj.id.clone(),
                name: subj.name.clone(),
                color: subj.color.clone(),
                focus_minutes_14d: subject_mins.get(&subj.id).copied().unwrap_or(0),
                mastery_percent,
                due_cards,
                total_cards: subj_cards.len() as i64,
            }
        })
        .collect()
}

type FocusWindowAggregate = (HashMap<String, (i64, i64)>, HashMap<String, i64>, f64);

impl ForgeStore {
    fn aggregate_focus_window(
        &self,
        workspace_id: &str,
        since_date: &str,
    ) -> ForgeResult<FocusWindowAggregate> {
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT substr(started_at, 1, 10), subject_id, accumulated_secs, understanding
             FROM focus_sessions
             WHERE workspace_id = ?1 AND deleted = 0 AND status = 'completed'
               AND substr(started_at, 1, 10) >= ?2",
        )?;
        let mut daily: HashMap<String, (i64, i64)> = HashMap::new();
        let mut by_subject: HashMap<String, i64> = HashMap::new();
        let mut u_sum = 0_i64;
        let mut u_count = 0_i64;

        let rows = stmt.query_map(params![workspace_id, since_date], |r| {
            Ok((
                r.get::<_, String>(0)?,
                r.get::<_, String>(1)?,
                r.get::<_, i64>(2)?,
                r.get::<_, Option<i64>>(3)?,
            ))
        })?;
        for row in rows {
            let (date, subj, secs, understanding) = row?;
            let mins = secs / 60;
            let entry = daily.entry(date).or_insert((0, 0));
            entry.0 += mins;
            entry.1 += 1;
            *by_subject.entry(subj).or_insert(0) += mins;
            if let Some(u) = understanding {
                u_sum += u;
                u_count += 1;
            }
        }
        let avg = if u_count > 0 {
            u_sum as f64 / u_count as f64
        } else {
            0.0
        };
        Ok((daily, by_subject, avg))
    }
}

fn compute_weak_nodes(
    nodes: &[crate::models::SyllabusNode],
    cards: &[crate::models::KnowledgeCard],
    exams: &[ExamRecord],
) -> Vec<WeakNodeInsight> {
    let mut exam_hits: HashMap<&str, i64> = HashMap::new();
    for exam in exams {
        for nid in &exam.weak_node_ids {
            *exam_hits.entry(nid.as_str()).or_insert(0) += 1;
        }
    }
    let mut ranked: Vec<WeakNodeInsight> = nodes
        .iter()
        .map(|node| {
            let mistakes = cards
                .iter()
                .filter(|c| c.kind == "mistake" && c.syllabus_node_id.as_deref() == Some(&node.id))
                .count() as i64;
            WeakNodeInsight {
                node_id: node.id.clone(),
                subject_id: node.subject_id.clone(),
                title: node.title.clone(),
                mastery_score: node.mastery_score,
                loss_hits: exam_hits.get(node.id.as_str()).copied().unwrap_or(0),
                mistake_count: mistakes,
            }
        })
        .collect();
    ranked.sort_by(|a, b| {
        (b.loss_hits * 3 + b.mistake_count * 2)
            .cmp(&(a.loss_hits * 3 + a.mistake_count * 2))
            .then_with(|| a.mastery_score.cmp(&b.mastery_score))
    });
    ranked.truncate(6);
    ranked
}

pub(crate) fn save_exam_row(conn: &Connection, e: &ExamRecord) -> ForgeResult<()> {
    let scores_json = serde_json::to_string(&e.subject_scores)?;
    let weak_json = serde_json::to_string(&e.weak_node_ids)?;
    conn.execute(
        "INSERT INTO exams (
           id, workspace_id, title, exam_date, total_score, full_score,
           subject_scores_json, weak_node_ids_json, notes, updated_hlc, deleted
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
         ON CONFLICT(id) DO UPDATE SET
           title = excluded.title,
           exam_date = excluded.exam_date,
           total_score = excluded.total_score,
           full_score = excluded.full_score,
           subject_scores_json = excluded.subject_scores_json,
           weak_node_ids_json = excluded.weak_node_ids_json,
           notes = excluded.notes,
           updated_hlc = excluded.updated_hlc,
           deleted = excluded.deleted",
        params![
            e.id,
            e.workspace_id,
            e.title,
            e.exam_date,
            e.total_score,
            e.full_score,
            scores_json,
            weak_json,
            e.notes,
            e.updated_hlc,
            e.deleted as i64
        ],
    )?;
    Ok(())
}

fn row_to_exam(row: &rusqlite::Row<'_>) -> rusqlite::Result<ExamRecord> {
    let scores_raw: String = row.get(6)?;
    let weak_raw: String = row.get(7)?;
    let subject_scores: Vec<ExamSubjectScore> =
        serde_json::from_str(&scores_raw).unwrap_or_default();
    let weak_node_ids: Vec<String> = serde_json::from_str(&weak_raw).unwrap_or_default();
    Ok(ExamRecord {
        id: row.get(0)?,
        workspace_id: row.get(1)?,
        title: row.get(2)?,
        exam_date: row.get(3)?,
        total_score: row.get(4)?,
        full_score: row.get(5)?,
        subject_scores,
        weak_node_ids,
        notes: row.get(8)?,
        updated_hlc: row.get(9)?,
        deleted: row.get::<_, i64>(10)? != 0,
    })
}
