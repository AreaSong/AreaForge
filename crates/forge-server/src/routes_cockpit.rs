use axum::extract::{Path, State};
use axum::response::Response;
use axum::routing::{delete, get, post};
use axum::{Json, Router};
use forge_core::models::{
    ImportTreeInput, ManualFocusInput, PracticeMistakeInput, ResolveDraftInput,
    SaveCanvasLayoutInput, SetRecoveryInput, SubmitRetestInput, SyncBatch, UpsertMotivationInput,
    UpsertPeriodReviewInput, UpsertPlanDraftInput, UpsertPointInput, UpsertResourceInput,
    UpsertRetestInput, UpsertStageInput,
};
use serde_json::json;

use crate::routes::to_json;
use crate::{ai, AppState};

pub fn cockpit_router() -> Router<AppState> {
    Router::new()
        .route("/points", post(upsert_point))
        .route("/points/:id", delete(delete_point))
        .route("/resources", post(upsert_resource))
        .route("/resources/:id", delete(delete_resource))
        .route("/syllabi/import", post(import_learning_tree))
        .route("/cards/practice", post(practice_mistake))
        .route("/retests", post(upsert_retest))
        .route("/retests/submit", post(submit_retest))
        .route("/retests/:id", delete(delete_retest))
        .route("/stages", post(upsert_stage))
        .route("/stages/:id", delete(delete_stage))
        .route("/drafts", post(upsert_draft))
        .route("/drafts/resolve", post(resolve_draft))
        .route("/reviews/period", post(upsert_period_review))
        .route("/motivations", post(upsert_motivation))
        .route("/motivations/:id", delete(delete_motivation))
        .route("/recovery", post(set_recovery_stage))
        .route("/focus/manual", post(log_manual_focus))
        .route("/canvas/layout", post(save_canvas_layout))
        .route("/bundle/export", get(export_bundle))
        .route("/bundle/import", post(import_bundle))
        .route("/ai/draft", post(ai::generate_universal_draft))
}

async fn upsert_point(
    State(state): State<AppState>,
    Json(input): Json<UpsertPointInput>,
) -> Response {
    to_json(state.store.upsert_knowledge_point(input))
}

async fn delete_point(State(state): State<AppState>, Path(id): Path<String>) -> Response {
    to_json(
        state
            .store
            .delete_knowledge_point(&id)
            .map(|_| json!({ "ok": true })),
    )
}

async fn upsert_resource(
    State(state): State<AppState>,
    Json(input): Json<UpsertResourceInput>,
) -> Response {
    to_json(state.store.upsert_resource(input))
}

async fn delete_resource(State(state): State<AppState>, Path(id): Path<String>) -> Response {
    to_json(
        state
            .store
            .delete_resource(&id)
            .map(|_| json!({ "ok": true })),
    )
}

async fn import_learning_tree(
    State(state): State<AppState>,
    Json(input): Json<ImportTreeInput>,
) -> Response {
    to_json(state.store.import_learning_tree(input))
}

async fn practice_mistake(
    State(state): State<AppState>,
    Json(input): Json<PracticeMistakeInput>,
) -> Response {
    to_json(state.store.record_mistake_practice(input))
}

async fn upsert_retest(
    State(state): State<AppState>,
    Json(input): Json<UpsertRetestInput>,
) -> Response {
    to_json(state.store.upsert_retest(input))
}

async fn submit_retest(
    State(state): State<AppState>,
    Json(input): Json<SubmitRetestInput>,
) -> Response {
    to_json(state.store.submit_retest(input))
}

async fn delete_retest(State(state): State<AppState>, Path(id): Path<String>) -> Response {
    to_json(
        state
            .store
            .delete_retest(&id)
            .map(|_| json!({ "ok": true })),
    )
}

async fn upsert_stage(
    State(state): State<AppState>,
    Json(input): Json<UpsertStageInput>,
) -> Response {
    to_json(state.store.upsert_stage(input))
}

async fn delete_stage(State(state): State<AppState>, Path(id): Path<String>) -> Response {
    to_json(state.store.delete_stage(&id).map(|_| json!({ "ok": true })))
}

async fn upsert_draft(
    State(state): State<AppState>,
    Json(input): Json<UpsertPlanDraftInput>,
) -> Response {
    to_json(state.store.upsert_plan_draft(input))
}

async fn resolve_draft(
    State(state): State<AppState>,
    Json(input): Json<ResolveDraftInput>,
) -> Response {
    to_json(state.store.resolve_plan_draft(input))
}

async fn upsert_period_review(
    State(state): State<AppState>,
    Json(input): Json<UpsertPeriodReviewInput>,
) -> Response {
    to_json(state.store.upsert_period_review(input))
}

async fn upsert_motivation(
    State(state): State<AppState>,
    Json(input): Json<UpsertMotivationInput>,
) -> Response {
    to_json(state.store.upsert_motivation(input))
}

async fn delete_motivation(State(state): State<AppState>, Path(id): Path<String>) -> Response {
    to_json(
        state
            .store
            .delete_motivation(&id)
            .map(|_| json!({ "ok": true })),
    )
}

async fn set_recovery_stage(
    State(state): State<AppState>,
    Json(input): Json<SetRecoveryInput>,
) -> Response {
    to_json(
        state
            .store
            .set_recovery_stage(&input.workspace_id, input.stage),
    )
}

async fn log_manual_focus(
    State(state): State<AppState>,
    Json(input): Json<ManualFocusInput>,
) -> Response {
    to_json(state.store.log_manual_focus(input))
}

async fn save_canvas_layout(
    State(state): State<AppState>,
    Json(input): Json<SaveCanvasLayoutInput>,
) -> Response {
    to_json(state.store.save_canvas_layout(input))
}

async fn export_bundle(State(state): State<AppState>) -> Response {
    to_json(state.store.export_full_bundle())
}

async fn import_bundle(State(state): State<AppState>, Json(batch): Json<SyncBatch>) -> Response {
    to_json(state.store.import_full_bundle(&batch))
}
