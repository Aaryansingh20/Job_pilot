mod ai;
mod ai_handlers;
mod assistant;
mod auth;
mod db;
mod details;
mod locations;
mod oauth;
mod scraper;
mod search;

use axum::{
    extract::{Path, RawQuery, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    routing::{delete, get, patch, post},
    Json, Router,
};
use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    net::SocketAddr,
    path::Path as FsPath,
    sync::{Arc, Mutex},
};
use tower_http::cors::CorsLayer;
use uuid::Uuid;

use crate::{
    auth::require_user_id,
    db::{api_error, get_platform_stats, init_db, now_iso, ApiError, AppState, PlatformStats},
};

#[derive(Debug, Serialize)]
struct HealthResponse {
    status: &'static str,
    db: &'static str,
    providers: Vec<&'static str>,
}

#[derive(Debug, Serialize)]
struct ProviderInfo {
    id: &'static str,
    name: &'static str,
    model: &'static str,
    available: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct AppliedJobItem {
    id: String,
    user_id: String,
    role: String,
    company: String,
    location: String,
    salary_range: String,
    source_url: String,
    status: String,
    fit_verdict: String,
    resume_quality_score: Option<f64>,
    job_match_score: Option<f64>,
    matched_skills: Vec<String>,
    missing_skills: Vec<String>,
    tailored_resume: String,
    cover_letter: String,
    job_description: String,
    saved_at: String,
    updated_at: String,
}

#[derive(Debug, Deserialize)]
struct CreateAppliedJobRequest {
    #[serde(default)]
    id: Option<String>,
    role: String,
    company: String,
    #[serde(default)]
    location: Option<String>,
    #[serde(default)]
    salary_range: Option<String>,
    #[serde(default)]
    source_url: Option<String>,
    #[serde(default)]
    status: Option<String>,
    #[serde(default)]
    fit_verdict: Option<String>,
    #[serde(default)]
    resume_quality_score: Option<f64>,
    #[serde(default)]
    job_match_score: Option<f64>,
    #[serde(default)]
    matched_skills: Option<Vec<String>>,
    #[serde(default)]
    missing_skills: Option<Vec<String>>,
    #[serde(default)]
    tailored_resume: Option<String>,
    #[serde(default)]
    cover_letter: Option<String>,
    #[serde(default)]
    job_description: Option<String>,
    #[serde(default)]
    saved_at: Option<String>,
    #[serde(default)]
    updated_at: Option<String>,
}

#[derive(Debug, Deserialize)]
struct UpdateAppliedJobRequest {
    #[serde(default)]
    status: Option<String>,
    #[serde(default)]
    fit_verdict: Option<String>,
    #[serde(default)]
    source_url: Option<String>,
    #[serde(default)]
    tailored_resume: Option<String>,
    #[serde(default)]
    cover_letter: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct RunHistoryItem {
    id: String,
    user_id: String,
    role: String,
    company: String,
    provider: String,
    model: String,
    resume_text: String,
    job_description: String,
    result: Value,
    created_at: String,
}

#[derive(Debug, Deserialize)]
struct CreateRunHistoryRequest {
    #[serde(default)]
    id: Option<String>,
    role: String,
    company: String,
    provider: String,
    #[serde(default, alias = "gemini_model")]
    model: Option<String>,
    #[serde(default)]
    resume_text: Option<String>,
    #[serde(default)]
    job_description: Option<String>,
    #[serde(default)]
    result: Option<Value>,
    #[serde(default)]
    result_json: Option<String>,
    #[serde(default)]
    created_at: Option<String>,
}

#[tokio::main]
async fn main() {
    load_dotenv_if_present();

    let port: u16 = std::env::var("PORT")
        .ok()
        .and_then(|v| v.trim().parse().ok())
        .unwrap_or(8080);

    let db_path = std::env::var("DATABASE_PATH")
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| {
            // Always resolve against backend/ so `cargo run` works from the repo root too.
            let default_path = FsPath::new(env!("CARGO_MANIFEST_DIR")).join("data").join("job_pilot.db");
            default_path.to_string_lossy().into_owned()
        });

    let conn = init_db(&db_path).expect("Failed to initialize SQLite database");

    let http = scraper::build_http_client();

    let state = AppState {
        db: Arc::new(Mutex::new(conn)),
        http,
    };

    // Build the job corpus in the background so the first search is fast.
    let warmup_client = state.http.clone();
    tokio::spawn(async move {
        scraper::warm_corpus(&warmup_client).await;
    });

    let app = Router::new()
        .route("/health", get(health))
        .route("/api/providers", get(get_providers))
        .route("/api/documents", get(get_documents))
        .route("/api/auth/signup", post(auth::signup))
        .route("/api/auth/login", post(auth::login))
        .route("/api/auth/me", get(auth::me))
        .route("/api/auth/logout", post(auth::logout))
        .route("/api/auth/google", get(oauth::google_start))
        .route("/api/auth/google/callback", get(oauth::google_callback))
        .route("/api/jobs", get(scraper::get_jobs))
        .route("/api/jobs/detail", get(get_job_detail))
        .route("/api/locations", get(locations::get_locations))
        .route("/api/pdf-links", post(ai_handlers::pdf_links))
        .route("/api/ai/analyze", post(ai_handlers::analyze))
        .route("/api/gemini/analyze", post(ai_handlers::analyze))
        .route("/api/ai/create-resume", post(ai_handlers::create_resume))
        .route("/api/gemini/create-resume", post(ai_handlers::create_resume))
        .route("/api/ai/extract-profile", post(ai_handlers::extract_profile))
        .route("/api/ai/interview-prep", post(ai_handlers::interview_prep))
        .route("/api/ai/assistant", post(assistant::assistant))
        .route("/search", get(search::search_free_jobs))
        .route("/api/applied", get(list_applied).post(create_applied))
        .route(
            "/api/applied/{id}",
            patch(update_applied).delete(delete_applied),
        )
        .route("/api/history", get(list_history).post(create_history))
        .route("/api/history/{id}", delete(delete_history))
        .route("/api/stats", get(stats))
        .layer(CorsLayer::permissive())
        .with_state(state);

    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    println!("Job Pilot Rust backend listening on http://127.0.0.1:{port} (db: {db_path})");

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("Failed to bind TCP listener");

    axum::serve(listener, app)
        .await
        .expect("Axum server exited unexpectedly");
}

fn load_dotenv_if_present() {
    let candidate_paths = [
        ".env",
        "backend/.env",
        ".env.local",
        "../.env.local",
        "../.env",
    ];
    for path in candidate_paths {
        if FsPath::new(path).exists() {
            if let Ok(contents) = std::fs::read_to_string(path) {
                for line in contents.lines() {
                    let trimmed = line.trim();
                    if trimmed.is_empty() || trimmed.starts_with('#') {
                        continue;
                    }
                    if let Some((key, val)) = trimmed.split_once('=') {
                        let k = key.trim();
                        let v = val.trim().trim_matches('"').trim_matches('\'');
                        if !k.is_empty() && std::env::var_os(k).is_none() {
                            std::env::set_var(k, v);
                        }
                    }
                }
            }
            break;
        }
    }
}

async fn get_job_detail(
    State(state): State<AppState>,
    RawQuery(raw_query): RawQuery,
) -> Response {
    let mut raw_url = String::new();
    if let Some(raw) = raw_query {
        for (k, v) in url::form_urlencoded::parse(raw.as_bytes()) {
            if k == "url" {
                raw_url = v.trim().to_string();
                break;
            }
        }
    }
    if details::is_safe_external_url(&raw_url).is_none() {
        let mut resp = (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "Invalid or disallowed url parameter" })),
        )
            .into_response();
        resp.headers_mut()
            .insert("cache-control", "no-store".parse().unwrap());
        return resp;
    }
    let result = details::hydrate_live_job_detail(&state.http, &raw_url, None).await;
    let mut resp = Json(result).into_response();
    resp.headers_mut()
        .insert("cache-control", "no-store".parse().unwrap());
    resp
}

async fn health() -> Json<HealthResponse> {
    Json(HealthResponse {
        status: "ok",
        db: "sqlite",
        providers: vec!["gemini", "groq"],
    })
}

async fn get_providers() -> Json<Vec<ProviderInfo>> {
    Json(vec![
        ProviderInfo {
            id: "gemini",
            name: "Gemini",
            model: "gemini-3.8-flash",
            available: true,
        },
        ProviderInfo {
            id: "groq",
            name: "Groq",
            model: "qwen/qwen3.8-27b",
            available: true,
        },
    ])
}

async fn get_documents() -> Json<Vec<Value>> {
    Json(Vec::new())
}

async fn stats(State(state): State<AppState>) -> Result<Json<PlatformStats>, ApiError> {
    let conn = state
        .db
        .lock()
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Database lock poisoned."))?;

    let platform_stats = get_platform_stats(&conn)
        .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(platform_stats))
}

async fn list_applied(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<Vec<AppliedJobItem>>, ApiError> {
    let conn = state
        .db
        .lock()
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Database lock poisoned."))?;

    let user_id = require_user_id(&conn, &headers)?;

    let mut stmt = conn
        .prepare(
            "SELECT id, user_id, role, company, location, salary_range, source_url,
                    status, fit_verdict, resume_quality_score, job_match_score,
                    matched_skills_json, missing_skills_json, tailored_resume,
                    cover_letter, job_description, saved_at, updated_at
             FROM applied_jobs
             WHERE user_id = ?1
             ORDER BY updated_at DESC",
        )
        .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let rows = stmt
        .query_map(params![user_id], row_to_applied_job)
        .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let mut items = Vec::new();
    for row in rows {
        items.push(row.map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?);
    }

    Ok(Json(items))
}

async fn create_applied(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(payload): Json<CreateAppliedJobRequest>,
) -> Result<(StatusCode, Json<AppliedJobItem>), ApiError> {
    let role = payload.role.trim().to_string();
    let company = payload.company.trim().to_string();
    if role.is_empty() || company.is_empty() {
        return Err(api_error(
            StatusCode::BAD_REQUEST,
            "Both role and company are required.",
        ));
    }

    let conn = state
        .db
        .lock()
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Database lock poisoned."))?;

    let user_id = require_user_id(&conn, &headers)?;
    let now = now_iso();

    let requested_id = payload
        .id
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    let id = match requested_id {
        Some(candidate) => {
            let owner: Option<String> = conn
                .query_row(
                    "SELECT user_id FROM applied_jobs WHERE id = ?1",
                    params![candidate],
                    |row| row.get(0),
                )
                .optional()
                .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
            match owner {
                Some(existing_owner) if existing_owner != user_id => Uuid::new_v4().to_string(),
                _ => candidate,
            }
        }
        None => Uuid::new_v4().to_string(),
    };

    let matched_skills = payload.matched_skills.unwrap_or_default();
    let missing_skills = payload.missing_skills.unwrap_or_default();
    let matched_json = serde_json::to_string(&matched_skills).unwrap_or_else(|_| "[]".to_string());
    let missing_json = serde_json::to_string(&missing_skills).unwrap_or_else(|_| "[]".to_string());

    let item = AppliedJobItem {
        id,
        user_id,
        role,
        company,
        location: payload.location.unwrap_or_default(),
        salary_range: payload.salary_range.unwrap_or_default(),
        source_url: payload.source_url.unwrap_or_default(),
        status: payload
            .status
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "Applied".to_string()),
        fit_verdict: payload
            .fit_verdict
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "Good Fit".to_string()),
        resume_quality_score: payload.resume_quality_score,
        job_match_score: payload.job_match_score,
        matched_skills,
        missing_skills,
        tailored_resume: payload.tailored_resume.unwrap_or_default(),
        cover_letter: payload.cover_letter.unwrap_or_default(),
        job_description: payload.job_description.unwrap_or_default(),
        saved_at: payload
            .saved_at
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| now.clone()),
        updated_at: payload
            .updated_at
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(now),
    };

    conn.execute(
        "INSERT OR REPLACE INTO applied_jobs (
            id, user_id, role, company, location, salary_range, source_url,
            status, fit_verdict, resume_quality_score, job_match_score,
            matched_skills_json, missing_skills_json, tailored_resume,
            cover_letter, job_description, saved_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18)",
        params![
            item.id,
            item.user_id,
            item.role,
            item.company,
            item.location,
            item.salary_range,
            item.source_url,
            item.status,
            item.fit_verdict,
            item.resume_quality_score,
            item.job_match_score,
            matched_json,
            missing_json,
            item.tailored_resume,
            item.cover_letter,
            item.job_description,
            item.saved_at,
            item.updated_at,
        ],
    )
    .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok((StatusCode::CREATED, Json(item)))
}

async fn update_applied(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<String>,
    Json(payload): Json<UpdateAppliedJobRequest>,
) -> Result<Json<AppliedJobItem>, ApiError> {
    let conn = state
        .db
        .lock()
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Database lock poisoned."))?;

    let user_id = require_user_id(&conn, &headers)?;

    let existing: Option<AppliedJobItem> = conn
        .query_row(
            "SELECT id, user_id, role, company, location, salary_range, source_url,
                    status, fit_verdict, resume_quality_score, job_match_score,
                    matched_skills_json, missing_skills_json, tailored_resume,
                    cover_letter, job_description, saved_at, updated_at
             FROM applied_jobs
             WHERE id = ?1 AND user_id = ?2",
            params![id, user_id],
            row_to_applied_job,
        )
        .optional()
        .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let mut item = existing.ok_or_else(|| {
        api_error(
            StatusCode::NOT_FOUND,
            "Applied job record not found for current user.",
        )
    })?;

    if let Some(status) = payload.status.filter(|s| !s.trim().is_empty()) {
        item.status = status;
    }
    if let Some(verdict) = payload.fit_verdict.filter(|s| !s.trim().is_empty()) {
        item.fit_verdict = verdict;
    }
    if let Some(url) = payload.source_url {
        item.source_url = url;
    }
    if let Some(resume) = payload.tailored_resume {
        item.tailored_resume = resume;
    }
    if let Some(letter) = payload.cover_letter {
        item.cover_letter = letter;
    }
    item.updated_at = now_iso();

    conn.execute(
        "UPDATE applied_jobs
         SET status = ?1, fit_verdict = ?2, source_url = ?3,
             tailored_resume = ?4, cover_letter = ?5, updated_at = ?6
         WHERE id = ?7 AND user_id = ?8",
        params![
            item.status,
            item.fit_verdict,
            item.source_url,
            item.tailored_resume,
            item.cover_letter,
            item.updated_at,
            item.id,
            item.user_id,
        ],
    )
    .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(item))
}

async fn delete_applied(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<Json<Value>, ApiError> {
    let conn = state
        .db
        .lock()
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Database lock poisoned."))?;

    let user_id = require_user_id(&conn, &headers)?;

    let affected = conn
        .execute(
            "DELETE FROM applied_jobs WHERE id = ?1 AND user_id = ?2",
            params![id, user_id],
        )
        .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    if affected == 0 {
        return Err(api_error(
            StatusCode::NOT_FOUND,
            "Applied job record not found for current user.",
        ));
    }

    Ok(Json(json!({ "deleted": true, "id": id })))
}

async fn list_history(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<Vec<RunHistoryItem>>, ApiError> {
    let conn = state
        .db
        .lock()
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Database lock poisoned."))?;

    let user_id = require_user_id(&conn, &headers)?;

    let mut stmt = conn
        .prepare(
            "SELECT id, user_id, role, company, provider, model,
                    resume_text, job_description, result_json, created_at
             FROM run_history
             WHERE user_id = ?1
             ORDER BY created_at DESC",
        )
        .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let rows = stmt
        .query_map(params![user_id], |row| {
            let result_str: String = row.get(8)?;
            let result: Value = serde_json::from_str(&result_str).unwrap_or_else(|_| json!({}));
            Ok(RunHistoryItem {
                id: row.get(0)?,
                user_id: row.get(1)?,
                role: row.get(2)?,
                company: row.get(3)?,
                provider: row.get(4)?,
                model: row.get(5)?,
                resume_text: row.get(6)?,
                job_description: row.get(7)?,
                result,
                created_at: row.get(9)?,
            })
        })
        .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let mut items = Vec::new();
    for row in rows {
        items.push(row.map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?);
    }

    Ok(Json(items))
}

async fn create_history(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(payload): Json<CreateRunHistoryRequest>,
) -> Result<(StatusCode, Json<RunHistoryItem>), ApiError> {
    let conn = state
        .db
        .lock()
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Database lock poisoned."))?;

    let user_id = require_user_id(&conn, &headers)?;

    let requested_id = payload
        .id
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    let id = match requested_id {
        Some(candidate) => {
            let owner: Option<String> = conn
                .query_row(
                    "SELECT user_id FROM run_history WHERE id = ?1",
                    params![candidate],
                    |row| row.get(0),
                )
                .optional()
                .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
            match owner {
                Some(existing_owner) if existing_owner != user_id => Uuid::new_v4().to_string(),
                _ => candidate,
            }
        }
        None => Uuid::new_v4().to_string(),
    };

    let result_val = if let Some(val) = payload.result {
        val
    } else if let Some(raw) = payload.result_json {
        serde_json::from_str(&raw).unwrap_or_else(|_| json!({}))
    } else {
        json!({})
    };
    let result_json = serde_json::to_string(&result_val).unwrap_or_else(|_| "{}".to_string());

    let item = RunHistoryItem {
        id,
        user_id,
        role: payload.role.trim().to_string(),
        company: payload.company.trim().to_string(),
        provider: payload.provider.trim().to_string(),
        model: payload.model.unwrap_or_default().trim().to_string(),
        resume_text: payload.resume_text.unwrap_or_default(),
        job_description: payload.job_description.unwrap_or_default(),
        result: result_val,
        created_at: payload
            .created_at
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(now_iso),
    };

    conn.execute(
        "INSERT OR REPLACE INTO run_history (
            id, user_id, role, company, provider, model,
            resume_text, job_description, result_json, created_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        params![
            item.id,
            item.user_id,
            item.role,
            item.company,
            item.provider,
            item.model,
            item.resume_text,
            item.job_description,
            result_json,
            item.created_at,
        ],
    )
    .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok((StatusCode::CREATED, Json(item)))
}

async fn delete_history(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<Json<Value>, ApiError> {
    let conn = state
        .db
        .lock()
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Database lock poisoned."))?;

    let user_id = require_user_id(&conn, &headers)?;

    let affected = conn
        .execute(
            "DELETE FROM run_history WHERE id = ?1 AND user_id = ?2",
            params![id, user_id],
        )
        .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    if affected == 0 {
        return Err(api_error(
            StatusCode::NOT_FOUND,
            "Run history entry not found for current user.",
        ));
    }

    Ok(Json(json!({ "deleted": true, "id": id })))
}

fn row_to_applied_job(row: &rusqlite::Row<'_>) -> Result<AppliedJobItem, rusqlite::Error> {
    let matched_json: String = row.get(11)?;
    let missing_json: String = row.get(12)?;
    let matched_skills: Vec<String> = serde_json::from_str(&matched_json).unwrap_or_default();
    let missing_skills: Vec<String> = serde_json::from_str(&missing_json).unwrap_or_default();

    Ok(AppliedJobItem {
        id: row.get(0)?,
        user_id: row.get(1)?,
        role: row.get(2)?,
        company: row.get(3)?,
        location: row.get(4)?,
        salary_range: row.get(5)?,
        source_url: row.get(6)?,
        status: row.get(7)?,
        fit_verdict: row.get(8)?,
        resume_quality_score: row.get(9)?,
        job_match_score: row.get(10)?,
        matched_skills,
        missing_skills,
        tailored_resume: row.get(13)?,
        cover_letter: row.get(14)?,
        job_description: row.get(15)?,
        saved_at: row.get(16)?,
        updated_at: row.get(17)?,
    })
}
