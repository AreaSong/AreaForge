use std::path::PathBuf;

use axum::body::Body;
use axum::extract::{Multipart, Path, State};
use axum::http::{header, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Serialize;
use serde_json::json;
use sha2::{Digest, Sha256};

use crate::AppState;

const MAX_UPLOAD_BYTES: usize = 20 * 1024 * 1024;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UploadResponse {
    pub sha256: String,
    pub file_name: String,
    pub mime_type: String,
    pub size_bytes: usize,
    pub url: String,
}

pub async fn upload_attachment(
    State(state): State<AppState>,
    mut multipart: Multipart,
) -> Response {
    let Ok(Some(field)) = multipart.next_field().await else {
        return bad_request("未检测到上传文件字段");
    };
    let file_name = field.file_name().unwrap_or("capture.png").to_string();
    let Ok(bytes) = field.bytes().await else {
        return bad_request("读取上传内容失败");
    };
    if bytes.is_empty() || bytes.len() > MAX_UPLOAD_BYTES {
        return bad_request("文件为空或超过 20MB 大小限制");
    }

    // 通过文件头魔数严格校验真实类型，不信任客户端伪造的 Content-Type
    let Some(mime_type) = detect_allowed_mime(&bytes) else {
        return bad_request("仅支持 PNG / JPEG / WebP 图片或 PDF 文档");
    };

    let hash = format!("{:x}", Sha256::digest(&bytes));
    let target = state.uploads_dir.join(&hash);
    if tokio::fs::create_dir_all(&state.uploads_dir).await.is_err()
        || tokio::fs::write(&target, &bytes).await.is_err()
    {
        return internal_error("保存私有附件失败");
    }
    if state
        .store
        .record_attachment(&hash, &file_name, mime_type, bytes.len() as i64)
        .is_err()
    {
        return internal_error("写入附件元数据索引失败");
    }

    Json(UploadResponse {
        url: format!("/api/attachments/{hash}"),
        sha256: hash,
        file_name,
        mime_type: mime_type.into(),
        size_bytes: bytes.len(),
    })
    .into_response()
}

pub async fn download_attachment(
    State(state): State<AppState>,
    Path(sha256): Path<String>,
) -> Response {
    // 严格校验 64 位小写十六进制内容哈希，杜绝路径穿越
    if sha256.len() != 64
        || !sha256
            .bytes()
            .all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f'))
    {
        return bad_request("非法的附件哈希标识");
    }
    let path: PathBuf = state.uploads_dir.join(&sha256);
    let Ok(bytes) = tokio::fs::read(&path).await else {
        return (
            StatusCode::NOT_FOUND,
            Json(json!({ "error": "附件不存在" })),
        )
            .into_response();
    };
    let content_type = detect_allowed_mime(&bytes).unwrap_or("application/octet-stream");
    Response::builder()
        .status(StatusCode::OK)
        .header(header::CONTENT_TYPE, content_type)
        .header(
            header::CACHE_CONTROL,
            "private, max-age=31536000, immutable",
        )
        .body(Body::from(bytes))
        .unwrap_or_else(|_| StatusCode::INTERNAL_SERVER_ERROR.into_response())
}

fn detect_allowed_mime(bytes: &[u8]) -> Option<&'static str> {
    if bytes.starts_with(b"\x89PNG") {
        Some("image/png")
    } else if bytes.starts_with(b"\xFF\xD8\xFF") {
        Some("image/jpeg")
    } else if bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WEBP") {
        Some("image/webp")
    } else if bytes.starts_with(b"%PDF") {
        Some("application/pdf")
    } else {
        None
    }
}

fn bad_request(msg: &str) -> Response {
    (StatusCode::BAD_REQUEST, Json(json!({ "error": msg }))).into_response()
}

fn internal_error(msg: &str) -> Response {
    (
        StatusCode::INTERNAL_SERVER_ERROR,
        Json(json!({ "error": msg })),
    )
        .into_response()
}
