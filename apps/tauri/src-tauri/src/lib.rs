mod commands;
mod commands_cockpit;
#[cfg(desktop)]
mod tray;

use std::sync::Arc;

use forge_core::seed::seed_demo_if_empty;
use forge_core::ForgeStore;
use tauri::Manager;

pub struct NativeState {
    pub store: Arc<ForgeStore>,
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
            let db_path = data_dir.join("areaforge.db");
            let store = Arc::new(ForgeStore::open(&db_path)?);
            seed_demo_if_empty(&store)?;

            app.manage(NativeState {
                store: Arc::clone(&store),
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
        ])
        .run(tauri::generate_context!())
        .expect("运行 AreaForge 原生宿主失败");
}
