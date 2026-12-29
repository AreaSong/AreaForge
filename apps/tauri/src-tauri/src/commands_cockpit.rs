use forge_core::models::{
    CanvasLayoutNode, FocusSession, ImportTreeInput, KnowledgeCard, KnowledgePoint,
    KnowledgeRetest, ManualFocusInput, MotivationEntry, PeriodReview, PlanDraft,
    PracticeMistakeInput, ResolveDraftInput, RoadmapStage, SaveCanvasLayoutInput, StudyResource,
    SubmitRetestInput, SyllabusNode, SyncApplyReport, SyncBatch, UpsertMotivationInput,
    UpsertPeriodReviewInput, UpsertPlanDraftInput, UpsertPointInput, UpsertResourceInput,
    UpsertRetestInput, UpsertStageInput, Workspace,
};
use tauri::State;

use crate::NativeState;

fn map_err<E: std::fmt::Display>(err: E) -> String {
    err.to_string()
}

#[tauri::command]
pub fn upsert_knowledge_point(
    state: State<'_, NativeState>,
    input: UpsertPointInput,
) -> Result<KnowledgePoint, String> {
    state.store.upsert_knowledge_point(input).map_err(map_err)
}

#[tauri::command]
pub fn delete_knowledge_point(
    state: State<'_, NativeState>,
    point_id: String,
) -> Result<(), String> {
    state
        .store
        .delete_knowledge_point(&point_id)
        .map_err(map_err)
}

#[tauri::command]
pub fn upsert_resource(
    state: State<'_, NativeState>,
    input: UpsertResourceInput,
) -> Result<StudyResource, String> {
    state.store.upsert_resource(input).map_err(map_err)
}

#[tauri::command]
pub fn delete_resource(state: State<'_, NativeState>, resource_id: String) -> Result<(), String> {
    state.store.delete_resource(&resource_id).map_err(map_err)
}

#[tauri::command]
pub fn import_learning_tree(
    state: State<'_, NativeState>,
    input: ImportTreeInput,
) -> Result<Vec<SyllabusNode>, String> {
    state.store.import_learning_tree(input).map_err(map_err)
}

#[tauri::command]
pub fn record_mistake_practice(
    state: State<'_, NativeState>,
    input: PracticeMistakeInput,
) -> Result<KnowledgeCard, String> {
    state.store.record_mistake_practice(input).map_err(map_err)
}

#[tauri::command]
pub fn upsert_retest(
    state: State<'_, NativeState>,
    input: UpsertRetestInput,
) -> Result<KnowledgeRetest, String> {
    state.store.upsert_retest(input).map_err(map_err)
}

#[tauri::command]
pub fn submit_retest(
    state: State<'_, NativeState>,
    input: SubmitRetestInput,
) -> Result<KnowledgeRetest, String> {
    state.store.submit_retest(input).map_err(map_err)
}

#[tauri::command]
pub fn delete_retest(state: State<'_, NativeState>, retest_id: String) -> Result<(), String> {
    state.store.delete_retest(&retest_id).map_err(map_err)
}

#[tauri::command]
pub fn upsert_stage(
    state: State<'_, NativeState>,
    input: UpsertStageInput,
) -> Result<RoadmapStage, String> {
    state.store.upsert_stage(input).map_err(map_err)
}

#[tauri::command]
pub fn delete_stage(state: State<'_, NativeState>, stage_id: String) -> Result<(), String> {
    state.store.delete_stage(&stage_id).map_err(map_err)
}

#[tauri::command]
pub fn upsert_plan_draft(
    state: State<'_, NativeState>,
    input: UpsertPlanDraftInput,
) -> Result<PlanDraft, String> {
    state.store.upsert_plan_draft(input).map_err(map_err)
}

#[tauri::command]
pub fn resolve_plan_draft(
    state: State<'_, NativeState>,
    input: ResolveDraftInput,
) -> Result<PlanDraft, String> {
    state.store.resolve_plan_draft(input).map_err(map_err)
}

#[tauri::command]
pub fn upsert_period_review(
    state: State<'_, NativeState>,
    input: UpsertPeriodReviewInput,
) -> Result<PeriodReview, String> {
    state.store.upsert_period_review(input).map_err(map_err)
}

#[tauri::command]
pub fn upsert_motivation(
    state: State<'_, NativeState>,
    input: UpsertMotivationInput,
) -> Result<MotivationEntry, String> {
    state.store.upsert_motivation(input).map_err(map_err)
}

#[tauri::command]
pub fn delete_motivation(state: State<'_, NativeState>, id: String) -> Result<(), String> {
    state.store.delete_motivation(&id).map_err(map_err)
}

#[tauri::command]
pub fn set_recovery_stage(
    state: State<'_, NativeState>,
    workspace_id: String,
    stage: i64,
) -> Result<Workspace, String> {
    state
        .store
        .set_recovery_stage(&workspace_id, stage)
        .map_err(map_err)
}

#[tauri::command]
pub fn log_manual_focus(
    state: State<'_, NativeState>,
    input: ManualFocusInput,
) -> Result<FocusSession, String> {
    state.store.log_manual_focus(input).map_err(map_err)
}

#[tauri::command]
pub fn save_canvas_layout(
    state: State<'_, NativeState>,
    input: SaveCanvasLayoutInput,
) -> Result<CanvasLayoutNode, String> {
    state.store.save_canvas_layout(input).map_err(map_err)
}

#[tauri::command]
pub fn export_full_bundle(state: State<'_, NativeState>) -> Result<SyncBatch, String> {
    state.store.export_full_bundle().map_err(map_err)
}

#[tauri::command]
pub fn import_full_bundle(
    state: State<'_, NativeState>,
    batch: SyncBatch,
) -> Result<SyncApplyReport, String> {
    state.store.import_full_bundle(&batch).map_err(map_err)
}
