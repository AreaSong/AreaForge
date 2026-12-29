use std::sync::Arc;
use std::time::Duration;

use chrono::{DateTime, Utc};
use forge_core::ForgeStore;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{App, Manager};

pub fn setup_tray(app: &App, store: Arc<ForgeStore>) -> tauri::Result<()> {
    let show_item = MenuItem::with_id(app, "show", "显示主窗口", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", "退出 AreaForge", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show_item, &quit_item])?;

    let mut builder = TrayIconBuilder::with_id("areaforge-tray")
        .menu(&menu)
        .tooltip("AreaForge 专注秒表")
        .on_menu_event(|app, event| match event.id().as_ref() {
            "show" => {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.set_focus();
                }
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                if let Some(w) = tray.app_handle().get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.set_focus();
                }
            }
        });

    if let Some(icon) = app.default_window_icon().cloned() {
        builder = builder.icon(icon);
    }

    let _tray = builder.build(app)?;
    spawn_tray_poller(app.handle().clone(), store);
    Ok(())
}

fn spawn_tray_poller(handle: tauri::AppHandle, store: Arc<ForgeStore>) {
    // 后台每秒轮询本地 SQLite 中的活跃专注会话，在 macOS 菜单栏 / Windows 托盘实时展示计时
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(1));
        let Some(tray) = handle.tray_by_id("areaforge-tray") else {
            break;
        };
        let label = format_tray_status(&store);
        let _ = tray.set_tooltip(Some(&label));
        #[cfg(target_os = "macos")]
        {
            let title = if label.starts_with("⏱") {
                Some(label.as_str())
            } else {
                None
            };
            let _ = tray.set_title(title);
        }
    });
}

fn format_tray_status(store: &ForgeStore) -> String {
    let Ok(boot) = store.bootstrap() else {
        return "AreaForge".into();
    };
    let Some(active) = boot.active_focus else {
        return format!("AreaForge · 今日 {}m", boot.today_focus_minutes);
    };

    let subj = boot
        .subjects
        .iter()
        .find(|s| s.id == active.subject_id)
        .map(|s| s.name.as_str())
        .unwrap_or("专注");

    let mut total = active.accumulated_secs;
    if active.status == "running" {
        if let Some(resumed) = active
            .last_resumed_at
            .as_deref()
            .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
        {
            let diff = Utc::now().signed_duration_since(resumed.with_timezone(&Utc));
            total += diff.num_seconds().max(0);
        }
    }

    let mins = total / 60;
    let secs = total % 60;
    let state_tag = if active.status == "running" {
        ""
    } else {
        " (暂停)"
    };
    format!("⏱ {subj} {mins:02}:{secs:02}{state_tag}")
}
