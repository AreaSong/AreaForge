use serde::Deserialize;

use crate::fsrs::ReviewRating;
use crate::models::{ExamLossItem, ExamSubjectScore};

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertWorkspaceInput {
    pub id: Option<String>,
    pub name: String,
    pub target_exam_date: Option<String>,
    pub daily_goal_minutes: i64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertSubjectInput {
    pub id: Option<String>,
    pub workspace_id: String,
    pub name: String,
    pub color: String,
    pub group_name: Option<String>,
    pub weekly_budget_minutes: Option<i64>,
    pub target_weight: i64,
    pub sort_order: Option<i64>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertSyllabusInput {
    pub id: Option<String>,
    pub subject_id: String,
    pub parent_id: Option<String>,
    pub title: String,
    pub status: Option<String>,
    pub importance: i64,
    pub mastery_score: i64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportTreeInput {
    pub subject_id: String,
    pub markdown_outline: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertTaskInput {
    pub id: Option<String>,
    pub workspace_id: String,
    pub subject_id: String,
    pub syllabus_node_id: Option<String>,
    pub title: String,
    pub planned_date: Option<String>,
    pub priority: Option<i64>,
    pub estimated_minutes: Option<i64>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StartFocusInput {
    pub workspace_id: String,
    pub subject_id: String,
    pub task_id: Option<String>,
    pub mode: Option<String>,
    pub goal_minutes: i64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ManualFocusInput {
    pub workspace_id: String,
    pub subject_id: String,
    pub minutes: i64,
    pub effective_minutes: Option<i64>,
    pub understanding: i64,
    pub summary: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompleteFocusInput {
    pub session_id: String,
    pub understanding: i64,
    pub effective_minutes: Option<i64>,
    pub summary: Option<String>,
    pub mark_task_done: Option<bool>,
    pub quick_card: Option<QuickCardInput>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QuickCardInput {
    pub kind: String,
    pub front: String,
    pub back: String,
    pub syllabus_node_id: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertCardInput {
    pub id: Option<String>,
    pub workspace_id: String,
    pub subject_id: String,
    pub syllabus_node_id: Option<String>,
    pub kind: String,
    pub front: String,
    pub back: String,
    pub error_tag: Option<String>,
    pub mastery_state: Option<String>,
    pub attachments: Option<Vec<String>>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewCardInput {
    pub card_id: String,
    pub rating: ReviewRating,
    pub duration_ms: Option<i64>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PracticeMistakeInput {
    pub card_id: String,
    pub passed: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateExamInput {
    pub id: Option<String>,
    pub workspace_id: String,
    pub title: String,
    pub exam_date: String,
    pub total_score: f64,
    pub full_score: f64,
    pub target_score: Option<f64>,
    pub status: Option<String>,
    pub duration_minutes: Option<i64>,
    pub subject_scores: Vec<ExamSubjectScore>,
    pub weak_node_ids: Vec<String>,
    pub loss_items: Option<Vec<ExamLossItem>>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveDailyReviewInput {
    pub workspace_id: String,
    pub review_date: Option<String>,
    pub energy_score: i64,
    pub highlight: String,
    pub next_focus: String,
    pub deviation_note: Option<String>,
    pub effective_action: Option<String>,
    pub mood_tags: Option<Vec<String>>,
    pub create_tomorrow_draft: Option<bool>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateSettingsInput {
    pub sync_server_url: Option<String>,
    pub sync_token: Option<String>,
    pub last_synced_hlc: Option<String>,
    pub ai_base_url: Option<String>,
    pub ai_api_key: Option<String>,
    pub ai_model: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertPointInput {
    pub id: Option<String>,
    pub workspace_id: String,
    pub subject_id: String,
    pub syllabus_node_id: Option<String>,
    pub title: String,
    pub boundary_note: Option<String>,
    pub status: Option<String>,
    pub mastery_score: Option<i64>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertResourceInput {
    pub id: Option<String>,
    pub workspace_id: String,
    pub subject_id: String,
    pub syllabus_node_id: Option<String>,
    pub kind: Option<String>,
    pub title: String,
    pub content_markdown: String,
    pub external_url: Option<String>,
    pub attachments: Option<Vec<String>>,
    pub progress_percent: Option<i64>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertRetestInput {
    pub id: Option<String>,
    pub workspace_id: String,
    pub title: String,
    pub method: String,
    pub point_ids: Vec<String>,
    pub node_ids: Vec<String>,
    pub scheduled_date: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SubmitRetestInput {
    pub retest_id: String,
    pub status: String,
    pub score: i64,
    pub reflection: Option<String>,
    pub create_remedy_draft: Option<bool>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertStageInput {
    pub id: Option<String>,
    pub workspace_id: String,
    pub name: String,
    pub mode: String,
    pub start_date: String,
    pub end_date: String,
    pub target_hours: i64,
    pub milestone_goal: Option<String>,
    pub sort_order: Option<i64>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertPlanDraftInput {
    pub id: Option<String>,
    pub workspace_id: String,
    pub source: Option<String>,
    pub category: Option<String>,
    pub subject_id: Option<String>,
    pub syllabus_node_id: Option<String>,
    pub title: String,
    pub rationale: Option<String>,
    pub suggested_date: Option<String>,
    pub estimated_minutes: Option<i64>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResolveDraftInput {
    pub draft_id: String,
    pub action: String,
    pub target_date: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertPeriodReviewInput {
    pub id: Option<String>,
    pub workspace_id: String,
    pub period_kind: String,
    pub period_label: String,
    pub start_date: String,
    pub end_date: String,
    pub biggest_shortcoming: String,
    pub single_next_focus: String,
    pub facts: Option<serde_json::Value>,
    pub status: Option<String>,
    pub send_to_draft: Option<bool>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertMotivationInput {
    pub id: Option<String>,
    pub workspace_id: String,
    pub kind: String,
    pub title: String,
    pub content: String,
    pub media_url: Option<String>,
    pub pinned: Option<bool>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveCanvasLayoutInput {
    pub entity_key: String,
    pub workspace_id: String,
    pub x: f64,
    pub y: f64,
    pub pinned: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SetRecoveryInput {
    pub workspace_id: String,
    pub stage: i64,
}

// --- V2.2 Parity Inputs ---

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SwitchWorkspaceInput {
    pub workspace_id: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MergeSubjectsInput {
    pub workspace_id: String,
    pub source_subject_id: String,
    pub target_subject_id: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RestoreArchivedInput {
    pub table: String,
    pub entity_id: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveTaskMetaInput {
    pub workspace_id: String,
    pub task_id: String,
    pub prerequisite_ids: Vec<String>,
    pub note: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeferTaskInput {
    pub workspace_id: String,
    pub task_id: String,
    pub action: String,
    pub target_date: Option<String>,
    pub reason: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DebtReorderInput {
    pub workspace_id: String,
    pub spread_days: i64,
    pub dry_run: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RestoreCardSnapshotInput {
    pub card_id: String,
    pub stability: f64,
    pub difficulty: f64,
    pub reps: i64,
    pub lapses: i64,
    pub due_at: String,
    pub mastery_state: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CommitTreeImportInput {
    pub workspace_id: String,
    pub subject_id: String,
    pub label: Option<String>,
    pub markdown_outline: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RollbackTreeBatchInput {
    pub workspace_id: String,
    pub batch_id: String,
}
