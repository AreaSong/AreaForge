mod commands;
mod commands_cockpit;
mod commands_parity;
#[cfg(desktop)]
mod tray;

use std::path::PathBuf;
use std::sync::Arc;

use forge_core::seed::seed_demo_if_empty;
use forge_core::ForgeStore;
use tauri::Manager;

pub struct NativeState {
    pub store: Arc<ForgeStore>,
    pub uploads_dir: PathBuf,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let data_dir = app
                .path()
                .app_data_dir()
                .map_err(|e| format!("无法获取应用数据目录: {e}"))?;
            std::fs::create_dir_all(&data_dir)?;
            let uploads_dir = data_dir.join("uploads");
            std::fs::create_dir_all(&uploads_dir)?;
            let db_path = data_dir.join("areaforge.db");
            let store = Arc::new(ForgeStore::open(&db_path)?);
            seed_demo_if_empty(&store)?;

            app.manage(NativeState {
                store: Arc::clone(&store),
                uploads_dir,
            });

            #[cfg(desktop)]
            tray::setup_tray(app, store)?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::bootstrap,
            commands::get_insights,
            commands::upsert_workspace,
            commands::upsert_subject,
            commands::delete_subject,
            commands::upsert_syllabus,
            commands::upsert_task,
            commands::toggle_task,
            commands::delete_task,
            commands::start_focus,
            commands::pause_focus,
            commands::resume_focus,
            commands::complete_focus,
            commands::cancel_focus,
            commands::save_daily_review,
            commands::upsert_card,
            commands::delete_card,
            commands::review_card,
            commands::create_exam,
            commands::update_settings,
            commands::export_sync_changes,
            commands::apply_sync_changes,
            commands::toggle_mini_window,
            commands_cockpit::upsert_knowledge_point,
            commands_cockpit::delete_knowledge_point,
            commands_cockpit::upsert_resource,
            commands_cockpit::delete_resource,
            commands_cockpit::import_learning_tree,
            commands_cockpit::record_mistake_practice,
            commands_cockpit::upsert_retest,
            commands_cockpit::submit_retest,
            commands_cockpit::delete_retest,
            commands_cockpit::upsert_stage,
            commands_cockpit::delete_stage,
            commands_cockpit::upsert_plan_draft,
            commands_cockpit::resolve_plan_draft,
            commands_cockpit::upsert_period_review,
            commands_cockpit::upsert_motivation,
            commands_cockpit::delete_motivation,
            commands_cockpit::set_recovery_stage,
            commands_cockpit::log_manual_focus,
            commands_cockpit::save_canvas_layout,
            commands_cockpit::export_full_bundle,
            commands_cockpit::import_full_bundle,
            commands_parity::get_system_health,
            commands_parity::switch_workspace,
            commands_parity::delete_workspace,
            commands_parity::merge_subjects,
            commands_parity::undo_subject_merge,
            commands_parity::list_archived_items,
            commands_parity::restore_archived_item,
            commands_parity::save_task_meta,
            commands_parity::defer_or_drop_task,
            commands_parity::reorder_overdue_tasks,
            commands_parity::restore_card_snapshot,
            commands_parity::list_card_reviews,
            commands_parity::preview_learning_tree,
            commands_parity::commit_learning_tree,
            commands_parity::rollback_learning_tree_batch,
            commands_parity::export_learning_tree,
            commands_parity::get_system_diagnostics,
            commands_parity::upload_local_attachment,
            commands_parity::read_local_attachment,
        ])
        .run(tauri::generate_context!())
        .expect("运行 AreaForge 原生宿主失败");
}
