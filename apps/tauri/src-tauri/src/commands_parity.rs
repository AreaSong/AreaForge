use forge_core::cockpit_ext::{detect_attachment_mime, sha256_hex};
use forge_core::models::{
    ArchivedItemsPayload, CardReviewLog, CommitTreeImportInput, DebtReorderInput, DeferTaskInput,
    ImportTreeInput, KnowledgeCard, LearningTreeExport, MergeSubjectsInput, RestoreArchivedInput,
    RestoreCardSnapshotInput, RollbackTreeBatchInput, SaveTaskMetaInput, StudyTask,
    SubjectMergeReport, SystemDiagnostics, TaskRelationMeta, TreeImportBatch, TreeImportPreview,
    Workspace,
};
use serde::Serialize;
use tauri::State;

use crate::NativeState;

const MAX_LOCAL_UPLOAD_BYTES: usize = 20 * 1024 * 1024;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeUploadResponse {
    pub sha256: String,
    pub file_name: String,
    pub mime_type: String,
    pub size_bytes: usize,
    pub url: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeAttachmentBytes {
    pub mime_type: String,
    pub bytes: Vec<u8>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeSystemHealth {
    pub ok: bool,
    pub service: String,
    pub version: String,
    pub storage: String,
    pub node_id: String,
}

fn map_err<E: std::fmt::Display>(err: E) -> String {
    err.to_string()
}

#[tauri::command]
pub fn get_system_health(state: State<'_, NativeState>) -> Result<NativeSystemHealth, String> {
    let node_id = state
        .store
        .get_settings()
        .map(|s| s.node_id)
        .unwrap_or_else(|_| "native".into());
    Ok(NativeSystemHealth {
        ok: true,
        service: "AreaForge Native".into(),
        version: env!("CARGO_PKG_VERSION").into(),
        storage: "sqlite-wal".into(),
        node_id,
    })
}

#[tauri::command]
pub fn switch_workspace(
    state: State<'_, NativeState>,
    workspace_id: String,
) -> Result<Workspace, String> {
    state.store.switch_workspace(&workspace_id).map_err(map_err)
}

#[tauri::command]
pub fn delete_workspace(state: State<'_, NativeState>, workspace_id: String) -> Result<(), String> {
    state.store.delete_workspace(&workspace_id).map_err(map_err)
}

#[tauri::command]
pub fn merge_subjects(
    state: State<'_, NativeState>,
    input: MergeSubjectsInput,
) -> Result<SubjectMergeReport, String> {
    state.store.merge_subjects(input).map_err(map_err)
}

#[tauri::command]
pub fn undo_subject_merge(state: State<'_, NativeState>) -> Result<SubjectMergeReport, String> {
    state.store.undo_subject_merge().map_err(map_err)
}

#[tauri::command]
pub fn list_archived_items(
    state: State<'_, NativeState>,
    workspace_id: String,
) -> Result<ArchivedItemsPayload, String> {
    state
        .store
        .list_archived_items(&workspace_id)
        .map_err(map_err)
}

#[tauri::command]
pub fn restore_archived_item(
    state: State<'_, NativeState>,
    input: RestoreArchivedInput,
) -> Result<(), String> {
    state.store.restore_archived_item(input).map_err(map_err)
}

#[tauri::command]
pub fn save_task_meta(
    state: State<'_, NativeState>,
    input: SaveTaskMetaInput,
) -> Result<TaskRelationMeta, String> {
    state.store.save_task_meta(input).map_err(map_err)
}

#[tauri::command]
pub fn defer_or_drop_task(
    state: State<'_, NativeState>,
    input: DeferTaskInput,
) -> Result<(), String> {
    state.store.defer_or_drop_task(input).map_err(map_err)
}

#[tauri::command]
pub fn reorder_overdue_tasks(
    state: State<'_, NativeState>,
    input: DebtReorderInput,
) -> Result<Vec<StudyTask>, String> {
    state.store.reorder_overdue_tasks(input).map_err(map_err)
}

#[tauri::command]
pub fn restore_card_snapshot(
    state: State<'_, NativeState>,
    input: RestoreCardSnapshotInput,
) -> Result<KnowledgeCard, String> {
    state.store.restore_card_snapshot(input).map_err(map_err)
}

#[tauri::command]
pub fn list_card_reviews(
    state: State<'_, NativeState>,
    card_id: String,
) -> Result<Vec<CardReviewLog>, String> {
    state.store.list_card_reviews(&card_id).map_err(map_err)
}

#[tauri::command]
pub fn preview_learning_tree(
    state: State<'_, NativeState>,
    input: ImportTreeInput,
) -> Result<TreeImportPreview, String> {
    state.store.preview_learning_tree(input).map_err(map_err)
}

#[tauri::command]
pub fn commit_learning_tree(
    state: State<'_, NativeState>,
    input: CommitTreeImportInput,
) -> Result<TreeImportBatch, String> {
    state.store.commit_learning_tree(input).map_err(map_err)
}

#[tauri::command]
pub fn rollback_learning_tree_batch(
    state: State<'_, NativeState>,
    input: RollbackTreeBatchInput,
) -> Result<usize, String> {
    state
        .store
        .rollback_learning_tree_batch(input)
        .map_err(map_err)
}

#[tauri::command]
pub fn export_learning_tree(
    state: State<'_, NativeState>,
    workspace_id: String,
    subject_id: Option<String>,
) -> Result<LearningTreeExport, String> {
    state
        .store
        .export_learning_tree(&workspace_id, subject_id.as_deref())
        .map_err(map_err)
}

#[tauri::command]
pub fn get_system_diagnostics(
    state: State<'_, NativeState>,
    workspace_id: String,
) -> Result<SystemDiagnostics, String> {
    state
        .store
        .get_system_diagnostics(&workspace_id)
        .map_err(map_err)
}

#[tauri::command]
pub fn upload_local_attachment(
    state: State<'_, NativeState>,
    file_name: String,
    bytes: Vec<u8>,
) -> Result<NativeUploadResponse, String> {
    if bytes.is_empty() || bytes.len() > MAX_LOCAL_UPLOAD_BYTES {
        return Err("文件为空或超过 20MB 大小限制".into());
    }
    let Some(mime_type) = detect_attachment_mime(&bytes) else {
        return Err("仅支持 PNG / JPEG / WebP 图片或 PDF 文档".into());
    };
    let hash = sha256_hex(&bytes);
    std::fs::create_dir_all(&state.uploads_dir).map_err(map_err)?;
    std::fs::write(state.uploads_dir.join(&hash), &bytes).map_err(map_err)?;
    state
        .store
        .record_attachment(&hash, &file_name, mime_type, bytes.len() as i64)
        .map_err(map_err)?;
    Ok(NativeUploadResponse {
        url: format!("/api/attachments/{hash}"),
        sha256: hash,
        file_name,
        mime_type: mime_type.into(),
        size_bytes: bytes.len(),
    })
}

#[tauri::command]
pub fn read_local_attachment(
    state: State<'_, NativeState>,
    sha256: String,
) -> Result<NativeAttachmentBytes, String> {
    if sha256.len() != 64
        || !sha256
            .bytes()
            .all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f'))
    {
        return Err("非法的附件哈希标识".into());
    }
    let bytes = std::fs::read(state.uploads_dir.join(&sha256)).map_err(map_err)?;
    let mime_type = detect_attachment_mime(&bytes)
        .unwrap_or("application/octet-stream")
        .to_string();
    Ok(NativeAttachmentBytes { mime_type, bytes })
}
