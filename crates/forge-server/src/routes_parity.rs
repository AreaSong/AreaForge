use axum::extract::{Path, Query, State};
use axum::response::Response;
use axum::routing::{delete, get, post};
use axum::{Json, Router};
use forge_core::models::{
    CommitTreeImportInput, DebtReorderInput, DeferTaskInput, ImportTreeInput, MergeSubjectsInput,
    RestoreArchivedInput, RestoreCardSnapshotInput, RollbackTreeBatchInput, SaveTaskMetaInput,
    SwitchWorkspaceInput,
};
use serde::Deserialize;
use serde_json::json;

use crate::routes::to_json;
use crate::AppState;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct WorkspaceQuery {
    workspace_id: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ExportTreeQuery {
    workspace_id: Option<String>,
    subject_id: Option<String>,
}

pub fn parity_router() -> Router<AppState> {
    Router::new()
        .route("/workspaces/switch", post(switch_workspace))
        .route("/workspaces/:id", delete(delete_workspace))
        .route("/subjects/merge", post(merge_subjects))
        .route("/subjects/merge/undo", post(undo_subject_merge))
        .route("/archive", get(list_archived_items))
        .route("/archive/restore", post(restore_archived_item))
        .route("/tasks/meta", post(save_task_meta))
        .route("/tasks/defer", post(defer_or_drop_task))
        .route("/tasks/debt-reorder", post(reorder_overdue_tasks))
        .route("/cards/restore-snapshot", post(restore_card_snapshot))
        .route("/cards/:id/reviews", get(list_card_reviews))
        .route("/syllabi/import/preview", post(preview_learning_tree))
        .route("/syllabi/import/commit", post(commit_learning_tree))
        .route("/syllabi/import/rollback", post(rollback_tree_batch))
        .route("/syllabi/export", get(export_learning_tree))
        .route("/system/diagnostics", get(get_system_diagnostics))
        .route("/ai/test", post(crate::ai::test_ai_provider))
}

fn resolve_ws_id(state: &AppState, candidate: Option<String>) -> String {
    if let Some(id) = candidate.filter(|s| !s.trim().is_empty()) {
        return id;
    }
    state
        .store
        .bootstrap()
        .map(|b| b.workspace.id)
        .unwrap_or_default()
}

async fn switch_workspace(
    State(state): State<AppState>,
    Json(input): Json<SwitchWorkspaceInput>,
) -> Response {
    to_json(state.store.switch_workspace(&input.workspace_id))
}

async fn delete_workspace(State(state): State<AppState>, Path(id): Path<String>) -> Response {
    to_json(
        state
            .store
            .delete_workspace(&id)
            .map(|_| json!({ "ok": true })),
    )
}

async fn merge_subjects(
    State(state): State<AppState>,
    Json(input): Json<MergeSubjectsInput>,
) -> Response {
    to_json(state.store.merge_subjects(input))
}

async fn undo_subject_merge(State(state): State<AppState>) -> Response {
    to_json(state.store.undo_subject_merge())
}

async fn list_archived_items(
    State(state): State<AppState>,
    Query(q): Query<WorkspaceQuery>,
) -> Response {
    let ws = resolve_ws_id(&state, q.workspace_id);
    to_json(state.store.list_archived_items(&ws))
}

async fn restore_archived_item(
    State(state): State<AppState>,
    Json(input): Json<RestoreArchivedInput>,
) -> Response {
    to_json(
        state
            .store
            .restore_archived_item(input)
            .map(|_| json!({ "ok": true })),
    )
}

async fn save_task_meta(
    State(state): State<AppState>,
    Json(input): Json<SaveTaskMetaInput>,
) -> Response {
    to_json(state.store.save_task_meta(input))
}

async fn defer_or_drop_task(
    State(state): State<AppState>,
    Json(input): Json<DeferTaskInput>,
) -> Response {
    to_json(
        state
            .store
            .defer_or_drop_task(input)
            .map(|_| json!({ "ok": true })),
    )
}

async fn reorder_overdue_tasks(
    State(state): State<AppState>,
    Json(input): Json<DebtReorderInput>,
) -> Response {
    to_json(state.store.reorder_overdue_tasks(input))
}

async fn restore_card_snapshot(
    State(state): State<AppState>,
    Json(input): Json<RestoreCardSnapshotInput>,
) -> Response {
    to_json(state.store.restore_card_snapshot(input))
}

async fn list_card_reviews(State(state): State<AppState>, Path(id): Path<String>) -> Response {
    to_json(state.store.list_card_reviews(&id))
}

async fn preview_learning_tree(
    State(state): State<AppState>,
    Json(input): Json<ImportTreeInput>,
) -> Response {
    to_json(state.store.preview_learning_tree(input))
}

async fn commit_learning_tree(
    State(state): State<AppState>,
    Json(input): Json<CommitTreeImportInput>,
) -> Response {
    to_json(state.store.commit_learning_tree(input))
}

async fn rollback_tree_batch(
    State(state): State<AppState>,
    Json(input): Json<RollbackTreeBatchInput>,
) -> Response {
    to_json(
        state
            .store
            .rollback_learning_tree_batch(input)
            .map(|count| json!({ "rolledBack": count })),
    )
}

async fn export_learning_tree(
    State(state): State<AppState>,
    Query(q): Query<ExportTreeQuery>,
) -> Response {
    let ws = resolve_ws_id(&state, q.workspace_id);
    let subj = q.subject_id.filter(|s| !s.trim().is_empty());
    to_json(state.store.export_learning_tree(&ws, subj.as_deref()))
}

async fn get_system_diagnostics(
    State(state): State<AppState>,
    Query(q): Query<WorkspaceQuery>,
) -> Response {
    let ws = resolve_ws_id(&state, q.workspace_id);
    to_json(state.store.get_system_diagnostics(&ws))
}
