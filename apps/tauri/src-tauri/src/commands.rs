use forge_core::models::{
    AppSettings, BootstrapPayload, CompleteFocusInput, CreateExamInput, DailyReview, ExamRecord,
    FocusSession, InsightsSummary, KnowledgeCard, ReviewCardInput, SaveDailyReviewInput,
    StartFocusInput, StudyTask, Subject, SyllabusNode, SyncApplyReport, SyncBatch,
    UpdateSettingsInput, UpsertCardInput, UpsertSubjectInput, UpsertSyllabusInput, UpsertTaskInput,
    UpsertWorkspaceInput, Workspace,
};
use tauri::{AppHandle, State};

use crate::NativeState;

fn map_err<E: std::fmt::Display>(err: E) -> String {
    err.to_string()
}

#[tauri::command]
pub fn bootstrap(state: State<'_, NativeState>) -> Result<BootstrapPayload, String> {
    state.store.bootstrap().map_err(map_err)
}

#[tauri::command]
pub fn get_insights(
    state: State<'_, NativeState>,
    workspace_id: String,
) -> Result<InsightsSummary, String> {
    state.store.get_insights(&workspace_id).map_err(map_err)
}

#[tauri::command]
pub fn upsert_workspace(
    state: State<'_, NativeState>,
    input: UpsertWorkspaceInput,
) -> Result<Workspace, String> {
    state.store.upsert_workspace(input).map_err(map_err)
}

#[tauri::command]
pub fn upsert_subject(
    state: State<'_, NativeState>,
    input: UpsertSubjectInput,
) -> Result<Subject, String> {
    state.store.upsert_subject(input).map_err(map_err)
}

#[tauri::command]
pub fn delete_subject(state: State<'_, NativeState>, subject_id: String) -> Result<(), String> {
    state.store.delete_subject(&subject_id).map_err(map_err)
}

#[tauri::command]
pub fn upsert_syllabus(
    state: State<'_, NativeState>,
    input: UpsertSyllabusInput,
) -> Result<SyllabusNode, String> {
    state.store.upsert_syllabus_node(input).map_err(map_err)
}

#[tauri::command]
pub fn upsert_task(
    state: State<'_, NativeState>,
    input: UpsertTaskInput,
) -> Result<StudyTask, String> {
    state.store.upsert_task(input).map_err(map_err)
}

#[tauri::command]
pub fn toggle_task(
    state: State<'_, NativeState>,
    task_id: String,
    completed: bool,
) -> Result<StudyTask, String> {
    state
        .store
        .set_task_completed(&task_id, completed)
        .map_err(map_err)
}

#[tauri::command]
pub fn delete_task(state: State<'_, NativeState>, task_id: String) -> Result<(), String> {
    state.store.delete_task(&task_id).map_err(map_err)
}

#[tauri::command]
pub fn start_focus(
    state: State<'_, NativeState>,
    input: StartFocusInput,
) -> Result<FocusSession, String> {
    state.store.start_focus(input).map_err(map_err)
}

#[tauri::command]
pub fn pause_focus(
    state: State<'_, NativeState>,
    session_id: String,
) -> Result<FocusSession, String> {
    state.store.pause_focus(&session_id).map_err(map_err)
}

#[tauri::command]
pub fn resume_focus(
    state: State<'_, NativeState>,
    session_id: String,
) -> Result<FocusSession, String> {
    state.store.resume_focus(&session_id).map_err(map_err)
}

#[tauri::command]
pub fn complete_focus(
    state: State<'_, NativeState>,
    input: CompleteFocusInput,
) -> Result<FocusSession, String> {
    state.store.complete_focus(input).map_err(map_err)
}

#[tauri::command]
pub fn cancel_focus(
    state: State<'_, NativeState>,
    session_id: String,
) -> Result<FocusSession, String> {
    state.store.cancel_focus(&session_id).map_err(map_err)
}

#[tauri::command]
pub fn save_daily_review(
    state: State<'_, NativeState>,
    input: SaveDailyReviewInput,
) -> Result<DailyReview, String> {
    state.store.save_daily_review(input).map_err(map_err)
}

#[tauri::command]
pub fn upsert_card(
    state: State<'_, NativeState>,
    input: UpsertCardInput,
) -> Result<KnowledgeCard, String> {
    state.store.upsert_card(input).map_err(map_err)
}

#[tauri::command]
pub fn delete_card(state: State<'_, NativeState>, card_id: String) -> Result<(), String> {
    state.store.delete_card(&card_id).map_err(map_err)
}

#[tauri::command]
pub fn review_card(
    state: State<'_, NativeState>,
    input: ReviewCardInput,
) -> Result<KnowledgeCard, String> {
    state.store.submit_card_review(input).map_err(map_err)
}

#[tauri::command]
pub fn create_exam(
    state: State<'_, NativeState>,
    input: CreateExamInput,
) -> Result<ExamRecord, String> {
    state.store.create_exam(input).map_err(map_err)
}

#[tauri::command]
pub fn update_settings(
    state: State<'_, NativeState>,
    input: UpdateSettingsInput,
) -> Result<AppSettings, String> {
    state.store.update_settings(input).map_err(map_err)
}

#[tauri::command]
pub fn export_sync_changes(
    state: State<'_, NativeState>,
    since_hlc: String,
) -> Result<SyncBatch, String> {
    state
        .store
        .export_changes(&since_hlc, 1000)
        .map_err(map_err)
}

#[tauri::command]
pub fn apply_sync_changes(
    state: State<'_, NativeState>,
    batch: SyncBatch,
) -> Result<SyncApplyReport, String> {
    state.store.apply_changes(&batch).map_err(map_err)
}

#[tauri::command]
pub fn toggle_mini_window(app: AppHandle, mini: bool) -> Result<(), String> {
    #[cfg(desktop)]
    {
        use tauri::{LogicalSize, Manager, Size};
        if let Some(window) = app.get_webview_window("main") {
            let size = if mini {
                LogicalSize::new(320.0, 196.0)
            } else {
                LogicalSize::new(1280.0, 820.0)
            };
            window.set_always_on_top(mini).map_err(map_err)?;
            window.set_size(Size::Logical(size)).map_err(map_err)?;
        }
    }
    #[cfg(not(desktop))]
    {
        let _ = (app, mini);
    }
    Ok(())
}
