use rusqlite::Connection;

use crate::error::ForgeResult;

const SCHEMA_SQL: &str = r#"
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA synchronous = NORMAL;

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  target_exam_date TEXT,
  daily_goal_minutes INTEGER NOT NULL DEFAULT 240,
  updated_hlc TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS subjects (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  target_weight INTEGER NOT NULL DEFAULT 25,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_hlc TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS syllabus_nodes (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL,
  parent_id TEXT,
  title TEXT NOT NULL,
  importance INTEGER NOT NULL DEFAULT 3,
  mastery_score INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_hlc TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  syllabus_node_id TEXT,
  title TEXT NOT NULL,
  planned_date TEXT NOT NULL,
  priority INTEGER NOT NULL DEFAULT 2,
  estimated_minutes INTEGER NOT NULL DEFAULT 45,
  completed INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT,
  updated_hlc TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS focus_sessions (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  task_id TEXT,
  status TEXT NOT NULL,
  goal_minutes INTEGER NOT NULL DEFAULT 45,
  accumulated_secs INTEGER NOT NULL DEFAULT 0,
  started_at TEXT NOT NULL,
  last_resumed_at TEXT,
  ended_at TEXT,
  understanding INTEGER,
  summary TEXT,
  updated_hlc TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  syllabus_node_id TEXT,
  kind TEXT NOT NULL,
  front TEXT NOT NULL,
  back TEXT NOT NULL,
  error_tag TEXT,
  attachments_json TEXT NOT NULL DEFAULT '[]',
  stability REAL NOT NULL DEFAULT 0.0,
  difficulty REAL NOT NULL DEFAULT 5.0,
  reps INTEGER NOT NULL DEFAULT 0,
  lapses INTEGER NOT NULL DEFAULT 0,
  due_at TEXT NOT NULL,
  updated_hlc TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS card_reviews (
  id TEXT PRIMARY KEY,
  card_id TEXT NOT NULL,
  rating TEXT NOT NULL,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  reviewed_at TEXT NOT NULL,
  updated_hlc TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exams (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  title TEXT NOT NULL,
  exam_date TEXT NOT NULL,
  total_score REAL NOT NULL,
  full_score REAL NOT NULL,
  subject_scores_json TEXT NOT NULL DEFAULT '[]',
  weak_node_ids_json TEXT NOT NULL DEFAULT '[]',
  notes TEXT,
  updated_hlc TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS daily_reviews (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  review_date TEXT NOT NULL,
  energy_score INTEGER NOT NULL DEFAULT 3,
  highlight TEXT NOT NULL,
  next_focus TEXT NOT NULL,
  updated_hlc TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS attachments (
  sha256 TEXT PRIMARY KEY,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_hlc TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_oplog (
  hlc TEXT PRIMARY KEY,
  entity_table TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  payload_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tasks_workspace_date ON tasks(workspace_id, planned_date);
CREATE INDEX IF NOT EXISTS idx_focus_status ON focus_sessions(status, started_at);
CREATE INDEX IF NOT EXISTS idx_cards_due ON cards(workspace_id, due_at);
CREATE INDEX IF NOT EXISTS idx_oplog_table_entity ON sync_oplog(entity_table, entity_id);
"#;

pub fn init_schema(conn: &Connection) -> ForgeResult<()> {
    conn.execute_batch(SCHEMA_SQL)?;
    Ok(())
}
