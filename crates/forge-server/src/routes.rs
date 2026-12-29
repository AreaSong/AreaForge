use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::routing::{delete, get, post};
use axum::{Json, Router};
use forge_core::models::{
    CompleteFocusInput, CreateExamInput, ReviewCardInput, SaveDailyReviewInput, StartFocusInput,
    SyncApplyReport, SyncBatch, UpdateSettingsInput, UpsertCardInput, UpsertSubjectInput,
    UpsertSyllabusInput, UpsertTaskInput, UpsertWorkspaceInput,
};
use forge_core::seed::seed_demo_dataset;
use forge_core::ForgeError;
use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::{ai, attachments, AppState};

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ToggleTaskInput {
    pub task_id: String,
    pub completed: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionIdInput {
    pub session_id: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InsightsQuery {
    pub workspace_id: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncExchangeResponse {
    pub applied: SyncApplyReport,
    pub remote_changes: SyncBatch,
}

pub fn api_router() -> Router<AppState> {
    Router::new()
        .route("/health", get(health))
        .route("/bootstrap", get(bootstrap))
        .route("/workspaces", post(upsert_workspace))
        .route("/subjects", post(upsert_subject))
        .route("/subjects/:id", delete(delete_subject))
        .route("/syllabus", post(upsert_syllabus))
        .route("/tasks", post(upsert_task))
        .route("/tasks/toggle", post(toggle_task))
        .route("/tasks/:id", delete(delete_task))
        .route("/focus/start", post(start_focus))
        .route("/focus/pause", post(pause_focus))
        .route("/focus/resume", post(resume_focus))
        .route("/focus/complete", post(complete_focus))
        .route("/focus/cancel", post(cancel_focus))
        .route("/reviews/daily", post(save_daily_review))
        .route("/cards", post(upsert_card))
        .route("/cards/:id", delete(delete_card))
        .route("/cards/review", post(review_card))
        .route("/exams", post(create_exam))
        .route("/insights", get(get_insights))
        .route("/settings", post(update_settings))
        .route("/sync", post(sync_exchange))
        .route("/demo/seed", post(seed_demo))
        .route("/attachments", post(attachments::upload_attachment))
        .route(
            "/attachments/:sha256",
            get(attachments::download_attachment),
        )
        .route("/ai/coach", post(ai::generate_coach_brief))
        .route("/ai/card-draft", post(ai::generate_card_draft))
        .merge(crate::routes_cockpit::cockpit_router())
        .merge(crate::routes_parity::parity_router())
}

async fn health(State(state): State<AppState>) -> Json<serde_json::Value> {
    let node_id = state
        .store
        .get_settings()
        .map(|s| s.node_id)
        .unwrap_or_else(|_| "server".into());
    Json(json!({
        "ok": true,
        "service": "AreaForge",
        "version": env!("CARGO_PKG_VERSION"),
        "storage": "sqlite-wal",
        "nodeId": node_id,
    }))
}

async fn bootstrap(State(state): State<AppState>) -> Response {
    to_json(state.store.bootstrap())
}

async fn upsert_workspace(
    State(state): State<AppState>,
    Json(input): Json<UpsertWorkspaceInput>,
) -> Response {
    to_json(state.store.upsert_workspace(input))
}

async fn upsert_subject(
    State(state): State<AppState>,
    Json(input): Json<UpsertSubjectInput>,
) -> Response {
    to_json(state.store.upsert_subject(input))
}

async fn delete_subject(State(state): State<AppState>, Path(id): Path<String>) -> Response {
    to_json(
        state
            .store
            .delete_subject(&id)
            .map(|_| json!({ "ok": true })),
    )
}

async fn upsert_syllabus(
    State(state): State<AppState>,
    Json(input): Json<UpsertSyllabusInput>,
) -> Response {
    to_json(state.store.upsert_syllabus_node(input))
}

async fn upsert_task(
    State(state): State<AppState>,
    Json(input): Json<UpsertTaskInput>,
) -> Response {
    to_json(state.store.upsert_task(input))
}

async fn toggle_task(
    State(state): State<AppState>,
    Json(input): Json<ToggleTaskInput>,
) -> Response {
    to_json(
        state
            .store
            .set_task_completed(&input.task_id, input.completed),
    )
}

async fn delete_task(State(state): State<AppState>, Path(id): Path<String>) -> Response {
    to_json(state.store.delete_task(&id).map(|_| json!({ "ok": true })))
}

async fn start_focus(
    State(state): State<AppState>,
    Json(input): Json<StartFocusInput>,
) -> Response {
    to_json(state.store.start_focus(input))
}

async fn pause_focus(State(state): State<AppState>, Json(input): Json<SessionIdInput>) -> Response {
    to_json(state.store.pause_focus(&input.session_id))
}

async fn resume_focus(
    State(state): State<AppState>,
    Json(input): Json<SessionIdInput>,
) -> Response {
    to_json(state.store.resume_focus(&input.session_id))
}

async fn complete_focus(
    State(state): State<AppState>,
    Json(input): Json<CompleteFocusInput>,
) -> Response {
    to_json(state.store.complete_focus(input))
}

async fn cancel_focus(
    State(state): State<AppState>,
    Json(input): Json<SessionIdInput>,
) -> Response {
    to_json(state.store.cancel_focus(&input.session_id))
}

async fn save_daily_review(
    State(state): State<AppState>,
    Json(input): Json<SaveDailyReviewInput>,
) -> Response {
    to_json(state.store.save_daily_review(input))
}

async fn upsert_card(
    State(state): State<AppState>,
    Json(input): Json<UpsertCardInput>,
) -> Response {
    to_json(state.store.upsert_card(input))
}

async fn delete_card(State(state): State<AppState>, Path(id): Path<String>) -> Response {
    to_json(state.store.delete_card(&id).map(|_| json!({ "ok": true })))
}

async fn review_card(
    State(state): State<AppState>,
    Json(input): Json<ReviewCardInput>,
) -> Response {
    to_json(state.store.submit_card_review(input))
}

async fn create_exam(
    State(state): State<AppState>,
    Json(input): Json<CreateExamInput>,
) -> Response {
    to_json(state.store.create_exam(input))
}

async fn get_insights(
    State(state): State<AppState>,
    Query(query): Query<InsightsQuery>,
) -> Response {
    let ws_id = match query.workspace_id {
        Some(id) if !id.trim().is_empty() => id,
        _ => match state.store.bootstrap() {
            Ok(b) => b.workspace.id,
            Err(e) => return map_error(e),
        },
    };
    to_json(state.store.get_insights(&ws_id))
}

async fn update_settings(
    State(state): State<AppState>,
    Json(input): Json<UpdateSettingsInput>,
) -> Response {
    to_json(state.store.update_settings(input))
}

async fn sync_exchange(
    State(state): State<AppState>,
    Json(client_batch): Json<SyncBatch>,
) -> Response {
    let since = client_batch.since_hlc.clone();
    let applied = match state.store.apply_changes(&client_batch) {
        Ok(report) => report,
        Err(e) => return map_error(e),
    };
    match state.store.export_changes(&since, 1000) {
        Ok(remote_changes) => Json(SyncExchangeResponse {
            applied,
            remote_changes,
        })
        .into_response(),
        Err(e) => map_error(e),
    }
}

async fn seed_demo(State(state): State<AppState>) -> Response {
    to_json(seed_demo_dataset(&state.store).and_then(|_| state.store.bootstrap()))
}

pub(crate) fn to_json<T: Serialize>(result: Result<T, ForgeError>) -> Response {
    match result {
        Ok(value) => Json(value).into_response(),
        Err(err) => map_error(err),
    }
}

fn map_error(err: ForgeError) -> Response {
    let status = match err {
        ForgeError::Validation(_) => StatusCode::BAD_REQUEST,
        ForgeError::Conflict(_) => StatusCode::CONFLICT,
        ForgeError::NotFound(_) => StatusCode::NOT_FOUND,
        ForgeError::Database(_) | ForgeError::Serde(_) | ForgeError::LockPoisoned => {
            StatusCode::INTERNAL_SERVER_ERROR
        }
    };
    (status, Json(json!({ "error": err.to_string() }))).into_response()
}
