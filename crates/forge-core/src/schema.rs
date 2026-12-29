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
  recovery_stage INTEGER NOT NULL DEFAULT 0,
  recovery_started_at TEXT,
  updated_hlc TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS subjects (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  group_name TEXT,
  weekly_budget_minutes INTEGER NOT NULL DEFAULT 300,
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
  status TEXT NOT NULL DEFAULT 'learning',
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
  mode TEXT NOT NULL DEFAULT 'flow',
  goal_minutes INTEGER NOT NULL DEFAULT 45,
  accumulated_secs INTEGER NOT NULL DEFAULT 0,
  effective_secs INTEGER NOT NULL DEFAULT 0,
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
  mastery_state TEXT NOT NULL DEFAULT 'fuzzy',
  revision INTEGER NOT NULL DEFAULT 1,
  last_practice_passed INTEGER,
  practice_count INTEGER NOT NULL DEFAULT 0,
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
  target_score REAL NOT NULL DEFAULT 380.0,
  status TEXT NOT NULL DEFAULT 'confirmed',
  duration_minutes INTEGER NOT NULL DEFAULT 180,
  subject_scores_json TEXT NOT NULL DEFAULT '[]',
  weak_node_ids_json TEXT NOT NULL DEFAULT '[]',
  loss_items_json TEXT NOT NULL DEFAULT '[]',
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
  deviation_note TEXT NOT NULL DEFAULT '',
  effective_action TEXT NOT NULL DEFAULT '',
  mood_tags_json TEXT NOT NULL DEFAULT '[]',
  updated_hlc TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS knowledge_points (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  syllabus_node_id TEXT,
  title TEXT NOT NULL,
  boundary_note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'learning',
  mastery_score INTEGER NOT NULL DEFAULT 40,
  updated_hlc TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS study_resources (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  syllabus_node_id TEXT,
  kind TEXT NOT NULL DEFAULT 'note',
  title TEXT NOT NULL,
  content_markdown TEXT NOT NULL DEFAULT '',
  external_url TEXT,
  attachments_json TEXT NOT NULL DEFAULT '[]',
  progress_percent INTEGER NOT NULL DEFAULT 0,
  updated_hlc TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS knowledge_retests (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  title TEXT NOT NULL,
  method TEXT NOT NULL DEFAULT 'recall_explain',
  point_ids_json TEXT NOT NULL DEFAULT '[]',
  node_ids_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending',
  score INTEGER,
  reflection TEXT NOT NULL DEFAULT '',
  scheduled_date TEXT NOT NULL,
  completed_at TEXT,
  updated_hlc TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS roadmap_stages (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  name TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'reinforce',
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  target_hours INTEGER NOT NULL DEFAULT 160,
  milestone_goal TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_hlc TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS plan_drafts (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual',
  category TEXT NOT NULL DEFAULT 'task',
  subject_id TEXT,
  syllabus_node_id TEXT,
  title TEXT NOT NULL,
  rationale TEXT NOT NULL DEFAULT '',
  suggested_date TEXT,
  estimated_minutes INTEGER NOT NULL DEFAULT 45,
  status TEXT NOT NULL DEFAULT 'pending',
  updated_hlc TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS period_reviews (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  period_kind TEXT NOT NULL DEFAULT 'weekly',
  period_label TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  biggest_shortcoming TEXT NOT NULL,
  single_next_focus TEXT NOT NULL,
  facts_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'draft',
  updated_hlc TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS motivation_entries (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'quote',
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  media_url TEXT,
  pinned INTEGER NOT NULL DEFAULT 1,
  updated_hlc TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS canvas_layouts (
  entity_key TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  x REAL NOT NULL,
  y REAL NOT NULL,
  pinned INTEGER NOT NULL DEFAULT 0,
  updated_hlc TEXT NOT NULL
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
CREATE INDEX IF NOT EXISTS idx_drafts_ws_status ON plan_drafts(workspace_id, status);
CREATE INDEX IF NOT EXISTS idx_points_ws ON knowledge_points(workspace_id, subject_id);
"#;

pub fn init_schema(conn: &Connection) -> ForgeResult<()> {
    conn.execute_batch(SCHEMA_SQL)?;
    migrate_columns(conn)?;
    Ok(())
}

/// 幂等补列迁移：保证从 V2.0 旧版 SQLite 库平滑升级至 V2.1 驾驶舱完整 Schema，不丢失历史数据。
fn migrate_columns(conn: &Connection) -> ForgeResult<()> {
    let additions = [
        ("workspaces", "recovery_stage", "INTEGER NOT NULL DEFAULT 0"),
        ("workspaces", "recovery_started_at", "TEXT"),
        ("subjects", "group_name", "TEXT"),
        (
            "subjects",
            "weekly_budget_minutes",
            "INTEGER NOT NULL DEFAULT 300",
        ),
        (
            "syllabus_nodes",
            "status",
            "TEXT NOT NULL DEFAULT 'learning'",
        ),
        ("focus_sessions", "mode", "TEXT NOT NULL DEFAULT 'flow'"),
        (
            "focus_sessions",
            "effective_secs",
            "INTEGER NOT NULL DEFAULT 0",
        ),
        ("cards", "mastery_state", "TEXT NOT NULL DEFAULT 'fuzzy'"),
        ("cards", "revision", "INTEGER NOT NULL DEFAULT 1"),
        ("cards", "last_practice_passed", "INTEGER"),
        ("cards", "practice_count", "INTEGER NOT NULL DEFAULT 0"),
        ("exams", "target_score", "REAL NOT NULL DEFAULT 380.0"),
        ("exams", "status", "TEXT NOT NULL DEFAULT 'confirmed'"),
        ("exams", "duration_minutes", "INTEGER NOT NULL DEFAULT 180"),
        ("exams", "loss_items_json", "TEXT NOT NULL DEFAULT '[]'"),
        (
            "daily_reviews",
            "deviation_note",
            "TEXT NOT NULL DEFAULT ''",
        ),
        (
            "daily_reviews",
            "effective_action",
            "TEXT NOT NULL DEFAULT ''",
        ),
        (
            "daily_reviews",
            "mood_tags_json",
            "TEXT NOT NULL DEFAULT '[]'",
        ),
    ];
    for (table, col, def) in additions {
        ensure_column(conn, table, col, def)?;
    }
    Ok(())
}

fn ensure_column(conn: &Connection, table: &str, col: &str, def: &str) -> ForgeResult<()> {
    let pragma = format!("PRAGMA table_info({table})");
    let mut stmt = conn.prepare(&pragma)?;
    let exists = stmt
        .query_map([], |r| r.get::<_, String>(1))?
        .filter_map(Result::ok)
        .any(|name| name == col);
    if !exists {
        let alter = format!("ALTER TABLE {table} ADD COLUMN {col} {def}");
        conn.execute(&alter, [])?;
    }
    Ok(())
}
