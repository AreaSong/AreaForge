mod ai;
mod attachments;
mod auth;
mod routes;
mod routes_cockpit;
mod routes_parity;

use std::net::SocketAddr;
use std::path::PathBuf;

use axum::{middleware, Router};
use forge_core::seed::seed_demo_if_empty;
use forge_core::ForgeStore;
use tower_http::cors::{Any, CorsLayer};
use tower_http::services::{ServeDir, ServeFile};

#[derive(Clone, Default)]
pub struct AiEnvConfig {
    pub base_url: String,
    pub api_key: String,
    pub model: String,
}

#[derive(Clone)]
pub struct AppState {
    pub store: ForgeStore,
    pub uploads_dir: PathBuf,
    pub sync_token: Option<String>,
    pub allow_unauthenticated: bool,
    pub ai_env: AiEnvConfig,
}

pub fn build_app(state: AppState, ui_dist: Option<PathBuf>) -> Router {
    let api = routes::api_router().layer(middleware::from_fn_with_state(
        state.clone(),
        auth::require_sync_token,
    ));

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    let mut router = Router::new()
        .nest("/api", api)
        .with_state(state)
        .layer(cors);
    if let Some(dist_dir) = ui_dist.filter(|d| d.exists()) {
        let index = dist_dir.join("index.html");
        let serve = ServeDir::new(dist_dir).not_found_service(ServeFile::new(index));
        router = router.fallback_service(serve);
    }
    router
}

fn resolve_bind_addr() -> SocketAddr {
    if let Ok(raw) = std::env::var("FORGE_BIND") {
        if let Ok(addr) = raw.trim().parse::<SocketAddr>() {
            return addr;
        }
    }
    let port: u16 = std::env::var("FORGE_PORT")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(3000);
    SocketAddr::from(([0, 0, 0, 0], port))
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(std::env::var("RUST_LOG").unwrap_or_else(|_| "info".into()))
        .init();

    let data_dir =
        PathBuf::from(std::env::var("FORGE_DATA_DIR").unwrap_or_else(|_| "./data".into()));
    let ui_dist =
        PathBuf::from(std::env::var("FORGE_UI_DIST").unwrap_or_else(|_| "./apps/ui/dist".into()));
    let sync_token = std::env::var("FORGE_SYNC_TOKEN")
        .ok()
        .filter(|s| !s.trim().is_empty());
    let allow_unauthenticated = std::env::var("FORGE_ALLOW_UNAUTHENTICATED")
        .map(|v| v.eq_ignore_ascii_case("true"))
        .unwrap_or(false);
    let ai_env = AiEnvConfig {
        base_url: std::env::var("FORGE_AI_BASE_URL").unwrap_or_default(),
        api_key: std::env::var("FORGE_AI_API_KEY").unwrap_or_default(),
        model: std::env::var("FORGE_AI_MODEL").unwrap_or_default(),
    };

    let db_path = data_dir.join("areaforge.db");
    let store = ForgeStore::open(&db_path).expect("failed to open SQLite WAL database");
    if std::env::var("FORGE_SEED_DEMO").as_deref() != Ok("false") {
        let _ = seed_demo_if_empty(&store);
    }

    let state = AppState {
        store,
        uploads_dir: data_dir.join("uploads"),
        sync_token,
        allow_unauthenticated,
        ai_env,
    };
    let app = build_app(state, Some(ui_dist));
    let addr = resolve_bind_addr();
    tracing::info!("AreaForge V2 server listening on http://{addr}");
    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("failed to bind TCP listener");
    axum::serve(listener, app).await.expect("server failed");
}

#[cfg(test)]
mod tests {
    use axum::body::Body;
    use axum::http::{Request, StatusCode};
    use forge_core::models::UpsertTaskInput;
    use forge_core::seed::seed_demo_if_empty;
    use forge_core::ForgeStore;
    use tower::ServiceExt;

    use super::{build_app, AiEnvConfig, AppState};

    fn test_state(store: ForgeStore, sync_token: Option<&str>, allow_unauth: bool) -> AppState {
        AppState {
            store,
            uploads_dir: std::env::temp_dir().join("areaforge-test-uploads"),
            sync_token: sync_token.map(String::from),
            allow_unauthenticated: allow_unauth,
            ai_env: AiEnvConfig::default(),
        }
    }

    #[tokio::test]
    async fn unconfigured_token_is_fail_closed_except_health() {
        let store = ForgeStore::open_in_memory().unwrap();
        let app = build_app(test_state(store, None, false), None);

        let health = app
            .clone()
            .oneshot(
                Request::builder()
                    .uri("/api/health")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(health.status(), StatusCode::OK);

        let blocked = app
            .oneshot(
                Request::builder()
                    .uri("/api/bootstrap")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(blocked.status(), StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn health_and_bidirectional_sync_endpoint_work_end_to_end() {
        let server_store = ForgeStore::open_in_memory().unwrap();
        seed_demo_if_empty(&server_store).unwrap();
        let app = build_app(
            test_state(server_store.clone(), Some("secret-sync-token"), false),
            None,
        );

        let unauth = app
            .clone()
            .oneshot(
                Request::builder()
                    .uri("/api/bootstrap")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(unauth.status(), StatusCode::UNAUTHORIZED);

        let client_store = ForgeStore::open_in_memory().unwrap();
        let boot = server_store.bootstrap().unwrap();
        let initial = server_store.export_changes("", 500).unwrap();
        client_store.apply_changes(&initial).unwrap();
        client_store
            .upsert_task(UpsertTaskInput {
                id: None,
                workspace_id: boot.workspace.id.clone(),
                subject_id: boot.subjects[0].id.clone(),
                syllabus_node_id: None,
                title: "iPhone 离线录入：刷完线性代数特征值 5 道".into(),
                planned_date: None,
                priority: Some(3),
                estimated_minutes: Some(30),
            })
            .unwrap();

        let delta = client_store
            .export_changes(&initial.latest_hlc, 500)
            .unwrap();
        let req = Request::builder()
            .method("POST")
            .uri("/api/sync")
            .header("authorization", "Bearer secret-sync-token")
            .header("content-type", "application/json")
            .body(Body::from(serde_json::to_vec(&delta).unwrap()))
            .unwrap();
        let sync_res = app.oneshot(req).await.unwrap();
        assert_eq!(sync_res.status(), StatusCode::OK);

        let updated = server_store.bootstrap().unwrap();
        assert!(updated
            .tasks
            .iter()
            .any(|t| t.title.contains("特征值 5 道")));
    }
}
