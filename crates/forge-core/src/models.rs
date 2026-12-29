use serde::{Deserialize, Serialize};

pub use crate::models_cockpit::*;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Workspace {
    pub id: String,
    pub name: String,
    pub target_exam_date: Option<String>,
    pub daily_goal_minutes: i64,
    #[serde(default)]
    pub recovery_stage: i64,
    #[serde(default)]
    pub recovery_started_at: Option<String>,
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
    #[serde(default)]
    pub group_name: Option<String>,
    #[serde(default = "default_budget")]
    pub weekly_budget_minutes: i64,
    pub target_weight: i64,
    pub sort_order: i64,
    pub updated_hlc: String,
    pub deleted: bool,
}

fn default_budget() -> i64 {
    300
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyllabusNode {
    pub id: String,
    pub subject_id: String,
    pub parent_id: Option<String>,
    pub title: String,
    #[serde(default = "default_learning")]
    pub status: String,
    pub importance: i64,
    pub mastery_score: i64,
    pub sort_order: i64,
    pub updated_hlc: String,
    pub deleted: bool,
}

fn default_learning() -> String {
    "learning".into()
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
    pub status: String,
    #[serde(default = "default_flow")]
    pub mode: String,
    pub goal_minutes: i64,
    pub accumulated_secs: i64,
    #[serde(default)]
    pub effective_secs: i64,
    pub started_at: String,
    pub last_resumed_at: Option<String>,
    pub ended_at: Option<String>,
    pub understanding: Option<i64>,
    pub summary: Option<String>,
    pub updated_hlc: String,
    pub deleted: bool,
}

fn default_flow() -> String {
    "flow".into()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KnowledgeCard {
    pub id: String,
    pub workspace_id: String,
    pub subject_id: String,
    pub syllabus_node_id: Option<String>,
    pub kind: String,
    pub front: String,
    pub back: String,
    pub error_tag: Option<String>,
    #[serde(default = "default_fuzzy")]
    pub mastery_state: String,
    #[serde(default = "default_one")]
    pub revision: i64,
    #[serde(default)]
    pub last_practice_passed: Option<bool>,
    #[serde(default)]
    pub practice_count: i64,
    pub attachments: Vec<String>,
    pub stability: f64,
    pub difficulty: f64,
    pub reps: i64,
    pub lapses: i64,
    pub due_at: String,
    pub updated_hlc: String,
    pub deleted: bool,
}

fn default_fuzzy() -> String {
    "fuzzy".into()
}

fn default_one() -> i64 {
    1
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
pub struct ExamLossItem {
    pub id: String,
    pub subject_id: Option<String>,
    pub syllabus_node_id: Option<String>,
    pub lost_score: f64,
    pub reason_category: String,
    pub detail: String,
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
    #[serde(default = "default_target_score")]
    pub target_score: f64,
    #[serde(default = "default_confirmed")]
    pub status: String,
    #[serde(default = "default_duration")]
    pub duration_minutes: i64,
    pub subject_scores: Vec<ExamSubjectScore>,
    pub weak_node_ids: Vec<String>,
    #[serde(default)]
    pub loss_items: Vec<ExamLossItem>,
    pub notes: Option<String>,
    pub updated_hlc: String,
    pub deleted: bool,
}

fn default_target_score() -> f64 {
    380.0
}

fn default_confirmed() -> String {
    "confirmed".into()
}

fn default_duration() -> i64 {
    180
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
    #[serde(default)]
    pub deviation_note: String,
    #[serde(default)]
    pub effective_action: String,
    #[serde(default)]
    pub mood_tags: Vec<String>,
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
    pub kind: String,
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
    #[serde(default)]
    pub workspaces: Vec<Workspace>,
    pub subjects: Vec<Subject>,
    pub syllabus_nodes: Vec<SyllabusNode>,
    pub tasks: Vec<StudyTask>,
    #[serde(default)]
    pub task_meta: std::collections::BTreeMap<String, TaskRelationMeta>,
    pub active_focus: Option<FocusSession>,
    pub recent_sessions: Vec<FocusSession>,
    pub today_focus_minutes: i64,
    pub today_effective_minutes: i64,
    pub cards: Vec<KnowledgeCard>,
    pub due_card_ids: Vec<String>,
    pub knowledge_points: Vec<KnowledgePoint>,
    pub resources: Vec<StudyResource>,
    pub retests: Vec<KnowledgeRetest>,
    pub exams: Vec<ExamRecord>,
    pub stages: Vec<RoadmapStage>,
    pub plan_drafts: Vec<PlanDraft>,
    pub period_reviews: Vec<PeriodReview>,
    pub motivations: Vec<MotivationEntry>,
    pub canvas_layouts: Vec<CanvasLayoutNode>,
    #[serde(default)]
    pub tree_import_batches: Vec<TreeImportBatch>,
    #[serde(default)]
    pub can_undo_subject_merge: bool,
    pub today_review: Option<DailyReview>,
    pub next_action: NextActionSuggestion,
    pub settings: AppSettings,
}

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
