use thiserror::Error;

#[derive(Debug, Error)]
pub enum ForgeError {
    #[error("database error: {0}")]
    Database(#[from] rusqlite::Error),

    #[error("serialization error: {0}")]
    Serde(#[from] serde_json::Error),

    #[error("validation error: {0}")]
    Validation(String),

    #[error("conflict: {0}")]
    Conflict(String),

    #[error("not found: {0}")]
    NotFound(String),

    #[error("internal lock error")]
    LockPoisoned,
}

pub type ForgeResult<T> = Result<T, ForgeError>;
