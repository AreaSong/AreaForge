use axum::extract::{Request, State};
use axum::http::{header, StatusCode};
use axum::middleware::Next;
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde_json::json;

use crate::AppState;

/// 严格 fail-closed 的 Bearer 鉴权中间件（仅放行 `/health` 探活端点）。
/// 未配置 `FORGE_SYNC_TOKEN` 时，除非显式开启 `FORGE_ALLOW_UNAUTHENTICATED=true`，否则一律拒绝访问。
pub async fn require_sync_token(
    State(state): State<AppState>,
    request: Request,
    next: Next,
) -> Response {
    let path = request.uri().path();
    if path == "/health" || path == "/api/health" {
        return next.run(request).await;
    }

    let Some(expected) = state.sync_token.as_deref().filter(|s| !s.is_empty()) else {
        if state.allow_unauthenticated {
            return next.run(request).await;
        }
        return (
            StatusCode::UNAUTHORIZED,
            Json(json!({ "error": "服务端未配置 FORGE_SYNC_TOKEN，已按安全策略拒绝未鉴权访问" })),
        )
            .into_response();
    };

    let header_val = request
        .headers()
        .get(header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("");
    let provided = header_val.strip_prefix("Bearer ").unwrap_or("").trim();
    if provided != expected {
        return (
            StatusCode::UNAUTHORIZED,
            Json(json!({ "error": "缺少或无效的同步认证令牌 (Bearer Token)" })),
        )
            .into_response();
    }
    next.run(request).await
}
