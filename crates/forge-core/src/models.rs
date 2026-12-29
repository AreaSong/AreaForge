use serde::{Deserialize, Serialize};

use crate::fsrs::ReviewRating;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Workspace {
    pub id: String,
    pub name: String,
    pub target_exam_date: Option<String>,
    pub daily_goal_minutes: i64,
    pub updated_hlc: String,
    pub deleted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Subject {
    pub id: String,
    pub workspace_id: String,
    pub name: String,
    pub color: String,
    pub target_weight: i64,
    pub sort_order: i64,
    pub updated_hlc: String,
    pub deleted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyllabusNode {
    pub id: String,
    pub subject_id: String,
    pub parent_id: Option<String>,
    pub title: String,
    pub importance: i64,
    pub mastery_score: i64,
    pub sort_order: i64,
    pub updated_hlc: String,
    pub deleted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StudyTask {
    pub id: String,
    pub workspace_id: String,
    pub subject_id: String,
    pub syllabus_node_id: Option<String>,
    pub title: String,
    pub planned_date: String,
    pub priority: i64,
    pub estimated_minutes: i64,
    pub completed: bool,
    pub completed_at: Option<String>,
    pub updated_hlc: String,
    pub deleted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FocusSession {
    pub id: String,
    pub workspace_id: String,
    pub subject_id: String,
    pub task_id: Option<String>,
    pub status: String, // "running" | "paused" | "completed" | "cancelled"
    pub goal_minutes: i64,
    pub accumulated_secs: i64,
    pub started_at: String,
    pub last_resumed_at: Option<String>,
    pub ended_at: Option<String>,
    pub understanding: Option<i64>,
    pub summary: Option<String>,
    pub updated_hlc: String,
    pub deleted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KnowledgeCard {
    pub id: String,
    pub workspace_id: String,
    pub subject_id: String,
    pub syllabus_node_id: Option<String>,
    pub kind: String, // "flashcard" | "mistake"
    pub front: String,
    pub back: String,
    pub error_tag: Option<String>,
    pub attachments: Vec<String>,
    pub stability: f64,
    pub difficulty: f64,
    pub reps: i64,
    pub lapses: i64,
    pub due_at: String,
    pub updated_hlc: String,
    pub deleted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExamSubjectScore {
    pub subject_id: String,
    pub score: f64,
    pub full_score: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExamRecord {
    pub id: String,
    pub workspace_id: String,
    pub title: String,
    pub exam_date: String,
    pub total_score: f64,
    pub full_score: f64,
    pub subject_scores: Vec<ExamSubjectScore>,
    pub weak_node_ids: Vec<String>,
    pub notes: Option<String>,
    pub updated_hlc: String,
    pub deleted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DailyReview {
    pub id: String,
    pub workspace_id: String,
    pub review_date: String,
    pub energy_score: i64,
    pub highlight: String,
    pub next_focus: String,
    pub updated_hlc: String,
    pub deleted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub node_id: String,
    pub last_hlc: String,
    pub sync_server_url: String,
    pub sync_token: String,
    pub last_synced_hlc: String,
    pub ai_base_url: String,
    pub ai_api_key: String,
    pub ai_model: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NextActionSuggestion {
    pub kind: String, // "resume_focus" | "review_due_cards" | "start_task" | "free_focus"
    pub title: String,
    pub reason: String,
    pub subject_id: Option<String>,
    pub task_id: Option<String>,
    pub due_cards_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BootstrapPayload {
    pub workspace: Workspace,
    pub subjects: Vec<Subject>,
    pub syllabus_nodes: Vec<SyllabusNode>,
    pub tasks: Vec<StudyTask>,
    pub active_focus: Option<FocusSession>,
    pub today_focus_minutes: i64,
    pub cards: Vec<KnowledgeCard>,
    pub due_card_ids: Vec<String>,
    pub exams: Vec<ExamRecord>,
    pub today_review: Option<DailyReview>,
    pub next_action: NextActionSuggestion,
    pub settings: AppSettings,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DailyHeatPoint {
    pub date: String,
    pub minutes: i64,
    pub sessions: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SubjectInsight {
    pub subject_id: String,
    pub name: String,
    pub color: String,
    pub focus_minutes_14d: i64,
    pub mastery_percent: i64,
    pub due_cards: i64,
    pub total_cards: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WeakNodeInsight {
    pub node_id: String,
    pub subject_id: String,
    pub title: String,
    pub mastery_score: i64,
    pub loss_hits: i64,
    pub mistake_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InsightsSummary {
    pub total_focus_minutes_7d: i64,
    pub total_focus_minutes_14d: i64,
    pub avg_understanding_14d: f64,
    pub mature_cards: i64,
    pub total_cards: i64,
    pub latest_exam_score: Option<f64>,
    pub daily_heat: Vec<DailyHeatPoint>,
    pub subject_insights: Vec<SubjectInsight>,
    pub weak_nodes: Vec<WeakNodeInsight>,
}

// --- Input Payloads ---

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
    pub importance: i64,
    pub mastery_score: i64,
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
    pub goal_minutes: i64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompleteFocusInput {
    pub session_id: String,
    pub understanding: i64,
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
pub struct CreateExamInput {
    pub workspace_id: String,
    pub title: String,
    pub exam_date: String,
    pub total_score: f64,
    pub full_score: f64,
    pub subject_scores: Vec<ExamSubjectScore>,
    pub weak_node_ids: Vec<String>,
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

// --- Multi-Device Delta Sync ---

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncRecord {
    pub hlc: String,
    pub table: String,
    pub entity_id: String,
    pub payload: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncBatch {
    pub source_node_id: String,
    pub since_hlc: String,
    pub latest_hlc: String,
    pub records: Vec<SyncRecord>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncApplyReport {
    pub applied: usize,
    pub skipped: usize,
    pub latest_hlc: String,
}
