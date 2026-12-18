use axum::{http::StatusCode, Json};
use chrono::Utc;
use rusqlite::Connection;
use serde::Serialize;
use serde_json::{json, Value};
use std::{
    path::Path,
    sync::{Arc, Mutex},
};

pub type ApiError = (StatusCode, Json<Value>);

#[derive(Clone)]
pub struct AppState {
    pub db: Arc<Mutex<Connection>>,
    pub http: reqwest::Client,
}

#[derive(Debug, Serialize)]
pub struct PlatformStats {
    pub total_users: i64,
    pub total_jobs_cached: i64,
    pub total_applied: i64,
    pub total_runs: i64,
}

pub fn now_iso() -> String {
    Utc::now().to_rfc3339()
}

pub fn api_error(status: StatusCode, message: impl Into<String>) -> ApiError {
    (status, Json(json!({ "error": message.into() })))
}

pub fn internal_db_error(context: &str, err: impl std::fmt::Display) -> ApiError {
    eprintln!("Database error ({context}): {err}");
    api_error(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error.")
}

fn ensure_column(conn: &Connection, table: &str, column_def: &str) {
    let sql = format!("ALTER TABLE {table} ADD COLUMN {column_def}");
    if let Err(err) = conn.execute(&sql, []) {
        let msg = err.to_string().to_lowercase();
        if !msg.contains("duplicate column") {
            eprintln!("Warning: migration `{sql}` failed: {err}");
        }
    }
}

pub fn init_db(db_path: &str) -> Result<Connection, rusqlite::Error> {
    if let Some(parent) = Path::new(db_path).parent() {
        if !parent.as_os_str().is_empty() {
            if let Err(err) = std::fs::create_dir_all(parent) {
                eprintln!("Warning: failed to create database directory {:?}: {err}", parent);
            }
        }
    }

    let conn = Connection::open(db_path)?;

    conn.execute_batch(
        "
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = NORMAL;
        PRAGMA busy_timeout = 5000;
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            target_role TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            google_sub TEXT
        );

        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            created_at TEXT NOT NULL,
            expires_at TEXT,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS applied_jobs (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            role TEXT NOT NULL,
            company TEXT NOT NULL,
            location TEXT NOT NULL DEFAULT '',
            salary_range TEXT NOT NULL DEFAULT '',
            source_url TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'Applied',
            fit_verdict TEXT NOT NULL DEFAULT 'Good Fit',
            resume_quality_score REAL,
            job_match_score REAL,
            matched_skills_json TEXT NOT NULL DEFAULT '[]',
            missing_skills_json TEXT NOT NULL DEFAULT '[]',
            tailored_resume TEXT NOT NULL DEFAULT '',
            cover_letter TEXT NOT NULL DEFAULT '',
            job_description TEXT NOT NULL DEFAULT '',
            notes TEXT NOT NULL DEFAULT '',
            saved_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS run_history (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            role TEXT NOT NULL,
            company TEXT NOT NULL,
            provider TEXT NOT NULL,
            model TEXT NOT NULL DEFAULT '',
            resume_text TEXT NOT NULL DEFAULT '',
            job_description TEXT NOT NULL DEFAULT '',
            result_json TEXT NOT NULL DEFAULT '{}',
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS user_profiles (
            user_id TEXT PRIMARY KEY,
            profile_json TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS user_documents (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            doc_json TEXT NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS jobs_cache (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            company TEXT NOT NULL,
            location TEXT NOT NULL DEFAULT '',
            work_mode TEXT NOT NULL DEFAULT 'Remote',
            salary_range TEXT NOT NULL DEFAULT '',
            posted_at TEXT NOT NULL DEFAULT '',
            source TEXT NOT NULL DEFAULT '',
            source_url TEXT NOT NULL DEFAULT '',
            tags_json TEXT NOT NULL DEFAULT '[]',
            summary TEXT NOT NULL DEFAULT '',
            full_description TEXT NOT NULL DEFAULT '',
            cached_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_applied_jobs_user_updated
            ON applied_jobs (user_id, updated_at DESC);

        CREATE INDEX IF NOT EXISTS idx_run_history_user_created
            ON run_history (user_id, created_at DESC);

        CREATE INDEX IF NOT EXISTS idx_user_documents_user_created
            ON user_documents (user_id, created_at DESC);

        CREATE INDEX IF NOT EXISTS idx_jobs_cache_cached_at
            ON jobs_cache (cached_at DESC);

        CREATE INDEX IF NOT EXISTS idx_jobs_cache_source_cached_at
            ON jobs_cache (source, cached_at DESC);
        ",
    )?;

    // Safe forward migrations for existing SQLite databases.
    ensure_column(&conn, "users", "google_sub TEXT");
    ensure_column(&conn, "sessions", "expires_at TEXT");
    ensure_column(&conn, "applied_jobs", "notes TEXT NOT NULL DEFAULT ''");

    // Index for OAuth lookups (created after migration ensures column exists).
    let _ = conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_users_google_sub ON users (google_sub)",
        [],
    );

    // Prune expired sessions on startup.
    let now = now_iso();
    let _ = conn.execute(
        "DELETE FROM sessions WHERE expires_at IS NOT NULL AND expires_at != '' AND expires_at <= ?1",
        rusqlite::params![now],
    );

    Ok(conn)
}

pub fn get_platform_stats(conn: &Connection) -> Result<PlatformStats, rusqlite::Error> {
    let total_users: i64 =
        conn.query_row("SELECT COUNT(*) FROM users", [], |row| row.get(0))?;
    let total_jobs_cached: i64 =
        conn.query_row("SELECT COUNT(*) FROM jobs_cache", [], |row| row.get(0))?;
    let total_applied: i64 =
        conn.query_row("SELECT COUNT(*) FROM applied_jobs", [], |row| row.get(0))?;
    let total_runs: i64 =
        conn.query_row("SELECT COUNT(*) FROM run_history", [], |row| row.get(0))?;

    Ok(PlatformStats {
        total_users,
        total_jobs_cached,
        total_applied,
        total_runs,
    })
}
