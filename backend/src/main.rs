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
    extract::{DefaultBodyLimit, Path, RawQuery, State},
    http::{header, HeaderMap, HeaderValue, Method, StatusCode},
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
use tower_http::cors::{AllowOrigin, CorsLayer};
use uuid::Uuid;

use crate::{
    auth::require_user_id,
    db::{
        api_error, get_platform_stats, init_db, internal_db_error, now_iso, ApiError, AppState,
        PlatformStats,
    },
};

const MAX_PROFILE_JSON_BYTES: usize = 4 * 1024 * 1024;
const MAX_USER_DOCUMENTS: i64 = 100;
const MAX_USER_APPLIED_JOBS: i64 = 500;
const MAX_USER_HISTORY_ITEMS: i64 = 500;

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
    notes: String,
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
    notes: Option<String>,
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
    #[serde(default)]
    notes: Option<String>,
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

    let cors = build_cors_layer();

    let multipart_routes = Router::new()
        .route("/api/pdf-links", post(ai_handlers::pdf_links))
        .route("/api/ai/analyze", post(ai_handlers::analyze))
        .route("/api/gemini/analyze", post(ai_handlers::analyze))
        .route("/api/ai/create-resume", post(ai_handlers::create_resume))
        .route("/api/gemini/create-resume", post(ai_handlers::create_resume))
        .route("/api/ai/extract-profile", post(ai_handlers::extract_profile))
        .layer(DefaultBodyLimit::max(10 * 1024 * 1024));

    let profile_routes = Router::new()
        .route("/api/profile", get(get_profile).put(put_profile))
        .layer(DefaultBodyLimit::max(MAX_PROFILE_JSON_BYTES));

    let app = Router::new()
        .route("/", get(health))
        .route("/health", get(health))
        .route("/api/health", get(health))
        .route("/api/providers", get(get_providers))
        .route("/api/documents", get(get_documents).post(create_document))
        .route("/api/documents/{id}", delete(delete_document))
        .route("/api/auth/signup", post(auth::signup))
        .route("/api/auth/login", post(auth::login))
        .route("/api/auth/me", get(auth::me))
        .route("/api/auth/logout", post(auth::logout))
        .route("/api/auth/google", get(oauth::google_start))
        .route("/api/auth/google/callback", get(oauth::google_callback))
        .route("/api/jobs", get(scraper::get_jobs))
        .route("/api/jobs/detail", get(get_job_detail))
        .route("/api/locations", get(locations::get_locations))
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
        .merge(profile_routes)
        .merge(multipart_routes)
        .layer(cors)
        .with_state(state);

    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    println!("Job Pilot Rust backend listening on http://127.0.0.1:{port} (db: {db_path})");

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("Failed to bind TCP listener");

    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await
        .expect("Axum server exited unexpectedly");
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };

    #[cfg(unix)]
    let terminate = async {
        if let Ok(mut sig) =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        {
            sig.recv().await;
        }
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
    println!("Shutdown signal received; draining connections...");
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

fn build_cors_layer() -> CorsLayer {
    let mut origins: Vec<HeaderValue> = vec![
        HeaderValue::from_static("http://localhost:3000"),
        HeaderValue::from_static("http://127.0.0.1:3000"),
        HeaderValue::from_static("https://job-pilot-sand.vercel.app"),
    ];
    if let Ok(app_url) = std::env::var("NEXT_PUBLIC_APP_URL") {
        let trimmed = app_url.trim().trim_end_matches('/');
        if !trimmed.is_empty() {
            if let Ok(val) = HeaderValue::from_str(trimmed) {
                if !origins.contains(&val) {
                    origins.push(val);
                }
            }
        }
    }
    if let Ok(extra) = std::env::var("ALLOWED_ORIGINS") {
        for raw in extra.split(',') {
            let trimmed = raw.trim().trim_end_matches('/');
            if !trimmed.is_empty() {
                if let Ok(val) = HeaderValue::from_str(trimmed) {
                    if !origins.contains(&val) {
                        origins.push(val);
                    }
                }
            }
        }
    }
    CorsLayer::new()
        .allow_origin(AllowOrigin::list(origins))
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PUT,
            Method::PATCH,
            Method::DELETE,
            Method::OPTIONS,
        ])
        .allow_headers([
            header::AUTHORIZATION,
            header::CONTENT_TYPE,
            header::ACCEPT,
            header::COOKIE,
        ])
        .allow_credentials(true)
}

async fn get_job_detail(
    State(state): State<AppState>,
    headers: HeaderMap,
    RawQuery(raw_query): RawQuery,
) -> Response {
    let (_limit, is_authenticated) = match ai_handlers::rate_guard(&state, &headers) {
        Ok(l) => l,
        Err(resp) => return resp,
    };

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
    let result =
        details::hydrate_live_job_detail(&state.http, &raw_url, None, is_authenticated).await;
    let mut resp = Json(result).into_response();
    resp.headers_mut()
        .insert("cache-control", "no-store".parse().unwrap());
    resp
}

async fn health() -> Json<HealthResponse> {
    let mut providers = Vec::new();
    if ai::gemini_key().is_some() {
        providers.push("gemini");
    }
    if ai::groq_key().is_some() {
        providers.push("groq");
    }
    Json(HealthResponse {
        status: "ok",
        db: "sqlite",
        providers,
    })
}

async fn get_providers() -> Json<Vec<ProviderInfo>> {
    Json(vec![
        ProviderInfo {
            id: "gemini",
            name: "Gemini",
            model: "gemini-3.8-flash",
            available: ai::gemini_key().is_some(),
        },
        ProviderInfo {
            id: "groq",
            name: "Groq",
            model: "qwen/qwen3.8-27b",
            available: ai::groq_key().is_some(),
        },
    ])
}

async fn get_profile(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<Value>, ApiError> {
    let conn = state
        .db
        .lock()
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error."))?;
    let user_id = require_user_id(&conn, &headers)?;

    let row: Option<(String, String)> = conn
        .query_row(
            "SELECT profile_json, updated_at FROM user_profiles WHERE user_id = ?1",
            params![user_id],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()
        .map_err(|e| internal_db_error("get_profile", e))?;

    match row {
        Some((profile_json, updated_at)) => {
            let profile: Value = serde_json::from_str(&profile_json).unwrap_or(Value::Null);
            Ok(Json(json!({ "profile": profile, "updated_at": updated_at })))
        }
        None => Ok(Json(json!({ "profile": Value::Null, "updated_at": Value::Null }))),
    }
}

async fn put_profile(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(payload): Json<Value>,
) -> Result<Json<Value>, ApiError> {
    let conn = state
        .db
        .lock()
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error."))?;
    let user_id = require_user_id(&conn, &headers)?;

    let profile_val = match payload.get("profile") {
        Some(inner) if inner.is_object() => inner.clone(),
        _ if payload.is_object() => payload,
        _ => {
            return Err(api_error(
                StatusCode::BAD_REQUEST,
                "Profile payload must be a JSON object.",
            ));
        }
    };
    let profile_json = serde_json::to_string(&profile_val)
        .map_err(|e| internal_db_error("put_profile_serialize", e))?;
    if profile_json.len() > MAX_PROFILE_JSON_BYTES {
        return Err(api_error(
            StatusCode::BAD_REQUEST,
            "Profile payload exceeds the 4 MB maximum size.",
        ));
    }
    let updated_at = now_iso();

    conn.execute(
        "INSERT INTO user_profiles (user_id, profile_json, updated_at)
         VALUES (?1, ?2, ?3)
         ON CONFLICT(user_id) DO UPDATE SET profile_json = excluded.profile_json, updated_at = excluded.updated_at",
        params![user_id, profile_json, updated_at],
    )
    .map_err(|e| internal_db_error("put_profile_upsert", e))?;

    Ok(Json(json!({ "profile": profile_val, "updated_at": updated_at })))
}

async fn get_documents(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<Vec<Value>>, ApiError> {
    let conn = state
        .db
        .lock()
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error."))?;
    let user_id = require_user_id(&conn, &headers)?;

    let mut stmt = conn
        .prepare(
            "SELECT id, doc_json, created_at
             FROM user_documents
             WHERE user_id = ?1
             ORDER BY created_at DESC",
        )
        .map_err(|e| internal_db_error("get_documents_prepare", e))?;

    let rows = stmt
        .query_map(params![user_id], |row| {
            let id: String = row.get(0)?;
            let doc_json: String = row.get(1)?;
            let created_at: String = row.get(2)?;
            let mut val: Value = serde_json::from_str(&doc_json).unwrap_or_else(|_| json!({}));
            if let Some(obj) = val.as_object_mut() {
                obj.entry("id".to_string()).or_insert_with(|| json!(id));
                obj.entry("created_at".to_string())
                    .or_insert_with(|| json!(created_at));
            }
            Ok(val)
        })
        .map_err(|e| internal_db_error("get_documents_query", e))?;

    let mut docs = Vec::new();
    for row in rows {
        docs.push(row.map_err(|e| internal_db_error("get_documents_row", e))?);
    }
    Ok(Json(docs))
}

async fn create_document(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(mut payload): Json<Value>,
) -> Result<(StatusCode, Json<Value>), ApiError> {
    if !payload.is_object() {
        return Err(api_error(
            StatusCode::BAD_REQUEST,
            "Document payload must be a JSON object.",
        ));
    }

    let conn = state
        .db
        .lock()
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error."))?;
    let user_id = require_user_id(&conn, &headers)?;

    let requested_id = payload
        .get("id")
        .and_then(|v| v.as_str())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    let (id, is_update) = match requested_id {
        Some(candidate) => {
            let owner: Option<String> = conn
                .query_row(
                    "SELECT user_id FROM user_documents WHERE id = ?1",
                    params![candidate],
                    |row| row.get(0),
                )
                .optional()
                .map_err(|e| internal_db_error("create_document_owner", e))?;
            match owner {
                Some(existing_owner) if existing_owner == user_id => (candidate, true),
                Some(_) => (Uuid::new_v4().to_string(), false),
                None => (candidate, false),
            }
        }
        None => (Uuid::new_v4().to_string(), false),
    };

    if !is_update {
        let count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM user_documents WHERE user_id = ?1",
                params![user_id],
                |row| row.get(0),
            )
            .map_err(|e| internal_db_error("create_document_count", e))?;
        if count >= MAX_USER_DOCUMENTS {
            return Err(api_error(
                StatusCode::BAD_REQUEST,
                format!("Document limit reached ({MAX_USER_DOCUMENTS} max per account). Delete an older document first."),
            ));
        }
    }

    let created_at = payload
        .get("created_at")
        .and_then(|v| v.as_str())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(now_iso);

    if let Some(obj) = payload.as_object_mut() {
        obj.insert("id".to_string(), json!(id));
        obj.insert("created_at".to_string(), json!(created_at));
    }

    let doc_json = serde_json::to_string(&payload)
        .map_err(|e| internal_db_error("create_document_serialize", e))?;

    conn.execute(
        "INSERT OR REPLACE INTO user_documents (id, user_id, doc_json, created_at)
         VALUES (?1, ?2, ?3, ?4)",
        params![id, user_id, doc_json, created_at],
    )
    .map_err(|e| internal_db_error("create_document_insert", e))?;

    Ok((StatusCode::CREATED, Json(payload)))
}

async fn delete_document(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<Json<Value>, ApiError> {
    let conn = state
        .db
        .lock()
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error."))?;
    let user_id = require_user_id(&conn, &headers)?;

    let affected = conn
        .execute(
            "DELETE FROM user_documents WHERE id = ?1 AND user_id = ?2",
            params![id, user_id],
        )
        .map_err(|e| internal_db_error("delete_document", e))?;

    if affected == 0 {
        return Err(api_error(
            StatusCode::NOT_FOUND,
            "Document not found for current user.",
        ));
    }

    Ok(Json(json!({ "deleted": true, "id": id })))
}

async fn stats(State(state): State<AppState>) -> Result<Json<PlatformStats>, ApiError> {
    let conn = state
        .db
        .lock()
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error."))?;

    let platform_stats =
        get_platform_stats(&conn).map_err(|e| internal_db_error("stats", e))?;

    Ok(Json(platform_stats))
}

async fn list_applied(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<Vec<AppliedJobItem>>, ApiError> {
    let conn = state
        .db
        .lock()
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error."))?;

    let user_id = require_user_id(&conn, &headers)?;

    let mut stmt = conn
        .prepare(
            "SELECT id, user_id, role, company, location, salary_range, source_url,
                    status, fit_verdict, resume_quality_score, job_match_score,
                    matched_skills_json, missing_skills_json, tailored_resume,
                    cover_letter, job_description, notes, saved_at, updated_at
             FROM applied_jobs
             WHERE user_id = ?1
             ORDER BY updated_at DESC",
        )
        .map_err(|e| internal_db_error("list_applied_prepare", e))?;

    let rows = stmt
        .query_map(params![user_id], row_to_applied_job)
        .map_err(|e| internal_db_error("list_applied_query", e))?;

    let mut items = Vec::new();
    for row in rows {
        items.push(row.map_err(|e| internal_db_error("list_applied_row", e))?);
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
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error."))?;

    let user_id = require_user_id(&conn, &headers)?;
    let now = now_iso();

    let requested_id = payload
        .id
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    let (id, is_update) = match requested_id {
        Some(candidate) => {
            let owner: Option<String> = conn
                .query_row(
                    "SELECT user_id FROM applied_jobs WHERE id = ?1",
                    params![candidate],
                    |row| row.get(0),
                )
                .optional()
                .map_err(|e| internal_db_error("create_applied_owner", e))?;
            match owner {
                Some(existing_owner) if existing_owner == user_id => (candidate, true),
                Some(_) => (Uuid::new_v4().to_string(), false),
                None => (candidate, false),
            }
        }
        None => (Uuid::new_v4().to_string(), false),
    };

    if !is_update {
        let count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM applied_jobs WHERE user_id = ?1",
                params![user_id],
                |row| row.get(0),
            )
            .map_err(|e| internal_db_error("create_applied_count", e))?;
        if count >= MAX_USER_APPLIED_JOBS {
            return Err(api_error(
                StatusCode::BAD_REQUEST,
                format!("Applied jobs limit reached ({MAX_USER_APPLIED_JOBS} max per account). Remove an older entry first."),
            ));
        }
    }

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
        notes: payload.notes.unwrap_or_default(),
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
            cover_letter, job_description, notes, saved_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19)",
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
            item.notes,
            item.saved_at,
            item.updated_at,
        ],
    )
    .map_err(|e| internal_db_error("create_applied_insert", e))?;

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
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error."))?;

    let user_id = require_user_id(&conn, &headers)?;

    let existing: Option<AppliedJobItem> = conn
        .query_row(
            "SELECT id, user_id, role, company, location, salary_range, source_url,
                    status, fit_verdict, resume_quality_score, job_match_score,
                    matched_skills_json, missing_skills_json, tailored_resume,
                    cover_letter, job_description, notes, saved_at, updated_at
             FROM applied_jobs
             WHERE id = ?1 AND user_id = ?2",
            params![id, user_id],
            row_to_applied_job,
        )
        .optional()
        .map_err(|e| internal_db_error("update_applied_lookup", e))?;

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
    if let Some(notes) = payload.notes {
        item.notes = notes;
    }
    item.updated_at = now_iso();

    conn.execute(
        "UPDATE applied_jobs
         SET status = ?1, fit_verdict = ?2, source_url = ?3,
             tailored_resume = ?4, cover_letter = ?5, notes = ?6, updated_at = ?7
         WHERE id = ?8 AND user_id = ?9",
        params![
            item.status,
            item.fit_verdict,
            item.source_url,
            item.tailored_resume,
            item.cover_letter,
            item.notes,
            item.updated_at,
            item.id,
            item.user_id,
        ],
    )
    .map_err(|e| internal_db_error("update_applied_exec", e))?;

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
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error."))?;

    let user_id = require_user_id(&conn, &headers)?;

    let affected = conn
        .execute(
            "DELETE FROM applied_jobs WHERE id = ?1 AND user_id = ?2",
            params![id, user_id],
        )
        .map_err(|e| internal_db_error("delete_applied", e))?;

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
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error."))?;

    let user_id = require_user_id(&conn, &headers)?;

    let mut stmt = conn
        .prepare(
            "SELECT id, user_id, role, company, provider, model,
                    resume_text, job_description, result_json, created_at
             FROM run_history
             WHERE user_id = ?1
             ORDER BY created_at DESC",
        )
        .map_err(|e| internal_db_error("list_history_prepare", e))?;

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
        .map_err(|e| internal_db_error("list_history_query", e))?;

    let mut items = Vec::new();
    for row in rows {
        items.push(row.map_err(|e| internal_db_error("list_history_row", e))?);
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
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error."))?;

    let user_id = require_user_id(&conn, &headers)?;

    let requested_id = payload
        .id
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    let (id, is_update) = match requested_id {
        Some(candidate) => {
            let owner: Option<String> = conn
                .query_row(
                    "SELECT user_id FROM run_history WHERE id = ?1",
                    params![candidate],
                    |row| row.get(0),
                )
                .optional()
                .map_err(|e| internal_db_error("create_history_owner", e))?;
            match owner {
                Some(existing_owner) if existing_owner == user_id => (candidate, true),
                Some(_) => (Uuid::new_v4().to_string(), false),
                None => (candidate, false),
            }
        }
        None => (Uuid::new_v4().to_string(), false),
    };

    if !is_update {
        let count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM run_history WHERE user_id = ?1",
                params![user_id],
                |row| row.get(0),
            )
            .map_err(|e| internal_db_error("create_history_count", e))?;
        if count >= MAX_USER_HISTORY_ITEMS {
            return Err(api_error(
                StatusCode::BAD_REQUEST,
                format!("Run history limit reached ({MAX_USER_HISTORY_ITEMS} max per account). Delete an older run first."),
            ));
        }
    }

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
    .map_err(|e| internal_db_error("create_history_insert", e))?;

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
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error."))?;

    let user_id = require_user_id(&conn, &headers)?;

    let affected = conn
        .execute(
            "DELETE FROM run_history WHERE id = ?1 AND user_id = ?2",
            params![id, user_id],
        )
        .map_err(|e| internal_db_error("delete_history", e))?;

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
        notes: row.get(16)?,
        saved_at: row.get(17)?,
        updated_at: row.get(18)?,
    })
}
