use serde::{Deserialize, Serialize};

pub use crate::models_inputs::*;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KnowledgePoint {
    pub id: String,
    pub workspace_id: String,
    pub subject_id: String,
    pub syllabus_node_id: Option<String>,
    pub title: String,
    pub boundary_note: String,
    pub status: String,
    pub mastery_score: i64,
    pub updated_hlc: String,
    pub deleted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StudyResource {
    pub id: String,
    pub workspace_id: String,
    pub subject_id: String,
    pub syllabus_node_id: Option<String>,
    pub kind: String,
    pub title: String,
    pub content_markdown: String,
    pub external_url: Option<String>,
    pub attachments: Vec<String>,
    pub progress_percent: i64,
    pub updated_hlc: String,
    pub deleted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KnowledgeRetest {
    pub id: String,
    pub workspace_id: String,
    pub title: String,
    pub method: String,
    pub point_ids: Vec<String>,
    pub node_ids: Vec<String>,
    pub status: String,
    pub score: Option<i64>,
    pub reflection: String,
    pub scheduled_date: String,
    pub completed_at: Option<String>,
    pub updated_hlc: String,
    pub deleted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RoadmapStage {
    pub id: String,
    pub workspace_id: String,
    pub name: String,
    pub mode: String,
    pub start_date: String,
    pub end_date: String,
    pub target_hours: i64,
    pub milestone_goal: String,
    pub sort_order: i64,
    pub updated_hlc: String,
    pub deleted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlanDraft {
    pub id: String,
    pub workspace_id: String,
    pub source: String,
    pub category: String,
    pub subject_id: Option<String>,
    pub syllabus_node_id: Option<String>,
    pub title: String,
    pub rationale: String,
    pub suggested_date: Option<String>,
    pub estimated_minutes: i64,
    pub status: String,
    pub updated_hlc: String,
    pub deleted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PeriodReview {
    pub id: String,
    pub workspace_id: String,
    pub period_kind: String,
    pub period_label: String,
    pub start_date: String,
    pub end_date: String,
    pub biggest_shortcoming: String,
    pub single_next_focus: String,
    pub facts: serde_json::Value,
    pub status: String,
    pub updated_hlc: String,
    pub deleted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MotivationEntry {
    pub id: String,
    pub workspace_id: String,
    pub kind: String,
    pub title: String,
    pub content: String,
    pub media_url: Option<String>,
    pub pinned: bool,
    pub updated_hlc: String,
    pub deleted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CanvasLayoutNode {
    pub entity_key: String,
    pub workspace_id: String,
    pub x: f64,
    pub y: f64,
    pub pinned: bool,
    pub updated_hlc: String,
}

// --- Analytics DTOs ---

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DailyHeatPoint {
    pub date: String,
    pub minutes: i64,
    pub effective_minutes: i64,
    pub sessions: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SubjectInsight {
    pub subject_id: String,
    pub name: String,
    pub color: String,
    pub group_name: Option<String>,
    pub weekly_budget_minutes: i64,
    pub focus_minutes_7d: i64,
    pub effective_minutes_7d: i64,
    pub focus_minutes_14d: i64,
    pub conversion_percent: i64,
    pub mastery_percent: i64,
    pub due_cards: i64,
    pub total_cards: i64,
    pub sparkline_7d: Vec<i64>,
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
pub struct EbbinghausBuckets {
    pub overdue: i64,
    pub d1_2: i64,
    pub d3_7: i64,
    pub d8_14: i64,
    pub d15_30: i64,
    pub stable_30p: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RadarMetrics {
    pub coverage: i64,
    pub proficiency: i64,
    pub retention: i64,
    pub verification: i64,
    pub depth: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LossReasonStat {
    pub category: String,
    pub total_lost: f64,
    pub count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InsightsSummary {
    pub total_focus_minutes_7d: i64,
    pub total_effective_minutes_7d: i64,
    pub total_focus_minutes_14d: i64,
    pub avg_understanding_14d: f64,
    pub streak_days: i64,
    pub today_valid_sessions: i64,
    pub today_low_conversion_sessions: i64,
    pub hourly_minutes: Vec<i64>,
    pub mature_cards: i64,
    pub total_cards: i64,
    pub latest_exam_score: Option<f64>,
    pub retest_pass_rate: i64,
    pub ebbinghaus: EbbinghausBuckets,
    pub radar: RadarMetrics,
    pub loss_reasons: Vec<LossReasonStat>,
    pub daily_heat: Vec<DailyHeatPoint>,
    pub subject_insights: Vec<SubjectInsight>,
    pub weak_nodes: Vec<WeakNodeInsight>,
}

// --- V2.2 Full Parity DTOs ---

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SubjectMergeReport {
    pub source_id: String,
    pub target_id: String,
    pub moved_count: usize,
    pub can_undo: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ArchivedItemsPayload {
    pub syllabus_nodes: Vec<crate::models::SyllabusNode>,
    pub tasks: Vec<crate::models::StudyTask>,
    pub cards: Vec<crate::models::KnowledgeCard>,
    pub knowledge_points: Vec<KnowledgePoint>,
    pub resources: Vec<StudyResource>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskRelationMeta {
    #[serde(default)]
    pub prerequisite_ids: Vec<String>,
    #[serde(default)]
    pub note: String,
    #[serde(default)]
    pub defer_count: i64,
    #[serde(default)]
    pub last_deferred_reason: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CardReviewLog {
    pub id: String,
    pub card_id: String,
    pub rating: String,
    pub duration_ms: i64,
    pub reviewed_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TreePreviewNode {
    pub title: String,
    pub parent_title: Option<String>,
    pub depth: usize,
    pub action: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TreeImportPreview {
    pub subject_id: String,
    pub create_count: usize,
    pub skip_count: usize,
    pub nodes: Vec<TreePreviewNode>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TreeImportBatch {
    pub id: String,
    pub subject_id: String,
    pub label: String,
    pub imported_at: String,
    pub created_ids: Vec<String>,
    pub skipped_count: usize,
    pub rolled_back: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LearningTreeExport {
    pub subject_id: Option<String>,
    pub markdown: String,
    pub json_tree: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TableCountStat {
    pub table: String,
    pub label: String,
    pub active: i64,
    pub archived: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemDiagnostics {
    pub version: String,
    pub journal_mode: String,
    pub db_size_bytes: i64,
    pub oplog_count: i64,
    pub attachment_count: i64,
    pub attachment_bytes: i64,
    pub node_id: String,
    pub last_hlc: String,
    pub last_synced_hlc: String,
    pub tables: Vec<TableCountStat>,
}
