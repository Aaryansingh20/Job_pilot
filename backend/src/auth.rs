use std::{
    collections::HashMap,
    sync::{Mutex, OnceLock},
    time::{SystemTime, UNIX_EPOCH},
};

use argon2::password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString};
use argon2::Argon2;
use axum::{
    extract::State,
    http::{
        header::{AUTHORIZATION, COOKIE, SET_COOKIE},
        HeaderMap, HeaderValue, StatusCode,
    },
    response::{IntoResponse, Response},
    Json,
};
use chrono::{DateTime, Duration as ChronoDuration, Utc};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::json;
use sha2::{Digest, Sha256};
use uuid::Uuid;

use crate::db::{api_error, internal_db_error, now_iso, ApiError, AppState};

pub const SESSION_COOKIE_NAME: &str = "jp_session";
const SESSION_TTL_DAYS: i64 = 30;
const SESSION_MAX_AGE_SECS: i64 = SESSION_TTL_DAYS * 24 * 60 * 60;
const AUTH_MAX_PER_MINUTE: usize = 15;
const AUTH_MAX_PER_DAY: u32 = 120;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserPublic {
    pub id: String,
    pub name: String,
    pub email: String,
    pub target_role: String,
    pub created_at: String,
}

#[derive(Debug, Deserialize)]
pub struct SignupRequest {
    pub name: String,
    pub email: String,
    pub password: String,
    #[serde(default)]
    pub target_role: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct LoginRequest {
    pub email: String,
    pub password: String,
}

#[derive(Debug, Serialize)]
pub struct AuthResponse {
    pub token: String,
    pub user: UserPublic,
}

#[derive(Debug, Serialize)]
pub struct MeResponse {
    pub user: UserPublic,
}

pub enum OAuthUpsertError {
    AccountExistsWithPassword,
    Db(rusqlite::Error),
}

struct AuthRateBucket {
    minute_timestamps: Vec<i64>,
    day_count: u32,
    day_start: i64,
}

fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

fn auth_rate_buckets() -> &'static Mutex<HashMap<String, AuthRateBucket>> {
    static BUCKETS: OnceLock<Mutex<HashMap<String, AuthRateBucket>>> = OnceLock::new();
    BUCKETS.get_or_init(|| Mutex::new(HashMap::new()))
}

pub fn trusted_client_ip(headers: &HeaderMap) -> String {
    // 1. Prefer Vercel's dedicated forwarded-for header when routed via Vercel rewrites -> Render.
    if let Some(vercel_fwd) = headers
        .get("x-vercel-forwarded-for")
        .and_then(|v| v.to_str().ok())
    {
        if let Some(ip) = vercel_fwd
            .rsplit(',')
            .map(str::trim)
            .find(|s| !s.is_empty())
        {
            return ip.to_string();
        }
    }
    // 2. Single-IP edge headers set by Cloudflare / CDN proxies.
    for key in ["cf-connecting-ip", "true-client-ip"] {
        if let Some(val) = headers.get(key).and_then(|v| v.to_str().ok()) {
            let trimmed = val.trim();
            if !trimmed.is_empty() {
                return trimmed.to_string();
            }
        }
    }
    // 3. X-Forwarded-For indexed from the right by TRUSTED_PROXY_HOPS (default 1; set 2 for Vercel->Render).
    if let Some(fwd) = headers.get("x-forwarded-for").and_then(|v| v.to_str().ok()) {
        let hops: usize = std::env::var("TRUSTED_PROXY_HOPS")
            .ok()
            .and_then(|v| v.trim().parse().ok())
            .filter(|&n| n >= 1)
            .unwrap_or(1);
        let parts: Vec<&str> = fwd
            .split(',')
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .collect();
        if !parts.is_empty() {
            let idx = parts.len().saturating_sub(hops);
            return parts[idx].to_string();
        }
    }
    if let Some(real) = headers.get("x-real-ip").and_then(|v| v.to_str().ok()) {
        let trimmed = real.trim();
        if !trimmed.is_empty() {
            return trimmed.to_string();
        }
    }
    "local".to_string()
}

fn check_auth_rate_limit(headers: &HeaderMap, action: &str) -> Result<(), ApiError> {
    let key = format!("{action}:{}", trusted_client_ip(headers));
    let now = now_ms();
    let one_minute_ago = now - 60_000;
    let one_day_ms: i64 = 24 * 60 * 60_000;

    let mut guard = auth_rate_buckets()
        .lock()
        .unwrap_or_else(|e| e.into_inner());

    if guard.len() > 2000 {
        guard.retain(|_, b| now - b.day_start < one_day_ms);
    }

    let bucket = guard.entry(key).or_insert(AuthRateBucket {
        minute_timestamps: Vec::new(),
        day_count: 0,
        day_start: now,
    });

    if now - bucket.day_start >= one_day_ms {
        bucket.day_count = 0;
        bucket.day_start = now;
    }
    bucket.minute_timestamps.retain(|ts| *ts > one_minute_ago);

    if bucket.day_count >= AUTH_MAX_PER_DAY || bucket.minute_timestamps.len() >= AUTH_MAX_PER_MINUTE
    {
        return Err(api_error(
            StatusCode::TOO_MANY_REQUESTS,
            "Too many authentication attempts. Please wait a minute and try again.",
        ));
    }

    bucket.minute_timestamps.push(now);
    bucket.day_count += 1;
    Ok(())
}

fn hash_password(password: &str) -> Result<String, String> {
    let salt_bytes = Uuid::new_v4();
    let salt = SaltString::encode_b64(salt_bytes.as_bytes())
        .map_err(|e| format!("Failed to generate password salt: {e}"))?;
    Argon2::default()
        .hash_password(password.as_bytes(), &salt)
        .map(|hash| hash.to_string())
        .map_err(|e| format!("Failed to hash password: {e}"))
}

fn dummy_argon2_hash() -> &'static str {
    static DUMMY: OnceLock<String> = OnceLock::new();
    DUMMY.get_or_init(|| {
        hash_password("job-pilot-dummy-timing-guard-password")
            .unwrap_or_else(|_| "$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA".to_string())
    })
}

fn compute_salted_sha256(salt: &str, password: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(salt.as_bytes());
    hasher.update(b":");
    hasher.update(password.as_bytes());
    hex::encode(hasher.finalize())
}

fn verify_password(password: &str, stored_hash: &str) -> bool {
    if stored_hash.starts_with("$argon2") {
        let Ok(parsed) = PasswordHash::new(stored_hash) else {
            return false;
        };
        return Argon2::default()
            .verify_password(password.as_bytes(), &parsed)
            .is_ok();
    }
    // OAuth-only accounts use a non-verifiable marker starting with '!'.
    if stored_hash.starts_with('!') {
        return false;
    }
    // Legacy salted SHA-256 hashes from older databases.
    let Some((salt, expected_hex)) = stored_hash.split_once('$') else {
        return false;
    };
    let candidate_hex = compute_salted_sha256(salt, password);
    constant_time_eq(candidate_hex.as_bytes(), expected_hex.as_bytes())
}

fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (&x, &y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

pub fn hash_session_token(token: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(token.as_bytes());
    hex::encode(hasher.finalize())
}

fn generate_session_token() -> String {
    // Combine two UUIDv4 values for 244 bits of random entropy.
    format!("{}{}", Uuid::new_v4().simple(), Uuid::new_v4().simple())
}

pub fn is_secure_request(headers: &HeaderMap) -> bool {
    if let Some(proto) = headers
        .get("x-forwarded-proto")
        .and_then(|v| v.to_str().ok())
    {
        if proto
            .rsplit(',')
            .map(str::trim)
            .find(|p| !p.is_empty())
            .map(|p| p.eq_ignore_ascii_case("https"))
            .unwrap_or(false)
        {
            return true;
        }
    }
    std::env::var("NEXT_PUBLIC_APP_URL")
        .ok()
        .map(|u| u.trim().starts_with("https://"))
        .unwrap_or(false)
}

pub fn session_cookie_header(token: &str, secure: bool) -> String {
    let sec = if secure { "; Secure" } else { "" };
    format!(
        "{SESSION_COOKIE_NAME}={token}; HttpOnly; SameSite=Lax; Path=/; Max-Age={SESSION_MAX_AGE_SECS}{sec}"
    )
}

pub fn clear_session_cookie_header(secure: bool) -> String {
    let sec = if secure { "; Secure" } else { "" };
    format!("{SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0{sec}")
}

pub fn extract_bearer_token(headers: &HeaderMap) -> Option<String> {
    let raw = headers.get(AUTHORIZATION)?.to_str().ok()?.trim();
    if raw.len() > 7 && raw[..7].eq_ignore_ascii_case("bearer ") {
        let token = raw[7..].trim();
        if !token.is_empty() && token != "cookie-session" {
            return Some(token.to_string());
        }
    }
    None
}

pub fn extract_cookie_token(headers: &HeaderMap) -> Option<String> {
    let raw = headers.get(COOKIE)?.to_str().ok()?;
    for part in raw.split(';') {
        if let Some((k, v)) = part.trim().split_once('=') {
            if k.trim() == SESSION_COOKIE_NAME {
                let token = v.trim();
                if !token.is_empty() {
                    return Some(token.to_string());
                }
            }
        }
    }
    None
}

pub fn extract_session_tokens(headers: &HeaderMap) -> Vec<String> {
    let mut tokens = Vec::new();
    if let Some(t) = extract_bearer_token(headers) {
        tokens.push(t);
    }
    if let Some(t) = extract_cookie_token(headers) {
        if !tokens.contains(&t) {
            tokens.push(t);
        }
    }
    tokens
}

pub fn lookup_user_by_token(
    conn: &Connection,
    token: &str,
) -> Result<Option<UserPublic>, rusqlite::Error> {
    let token_hash = hash_session_token(token);
    let row_opt: Option<(UserPublic, String, Option<String>)> = conn
        .query_row(
            "SELECT u.id, u.name, u.email, u.target_role, u.created_at, s.token, s.expires_at
             FROM sessions s
             INNER JOIN users u ON u.id = s.user_id
             WHERE s.token = ?1 OR s.token = ?2",
            params![token_hash, token],
            |row| {
                Ok((
                    UserPublic {
                        id: row.get(0)?,
                        name: row.get(1)?,
                        email: row.get(2)?,
                        target_role: row.get(3)?,
                        created_at: row.get(4)?,
                    },
                    row.get(5)?,
                    row.get(6)?,
                ))
            },
        )
        .optional()?;

    let Some((user, stored_token, expires_at)) = row_opt else {
        return Ok(None);
    };

    if let Some(exp_str) = expires_at.filter(|s| !s.trim().is_empty()) {
        if let Ok(exp_dt) = DateTime::parse_from_rfc3339(&exp_str) {
            if exp_dt.with_timezone(&Utc) <= Utc::now() {
                let _ = conn.execute("DELETE FROM sessions WHERE token = ?1", params![stored_token]);
                return Ok(None);
            }
        }
    }

    Ok(Some(user))
}

pub fn optional_user_id(conn: &Connection, headers: &HeaderMap) -> Option<String> {
    for token in extract_session_tokens(headers) {
        if let Ok(Some(user)) = lookup_user_by_token(conn, &token) {
            return Some(user.id);
        }
    }
    None
}

pub fn require_user_id(conn: &Connection, headers: &HeaderMap) -> Result<String, ApiError> {
    let tokens = extract_session_tokens(headers);
    if tokens.is_empty() {
        return Err(api_error(
            StatusCode::UNAUTHORIZED,
            "Sign in to access your saved data.",
        ));
    }
    for token in tokens {
        match lookup_user_by_token(conn, &token) {
            Ok(Some(user)) => return Ok(user.id),
            Ok(None) => continue,
            Err(err) => return Err(internal_db_error("require_user_id", err)),
        }
    }
    Err(api_error(
        StatusCode::UNAUTHORIZED,
        "Session expired. Sign in again.",
    ))
}

pub fn create_session(conn: &Connection, user_id: &str) -> Result<String, rusqlite::Error> {
    let token = generate_session_token();
    let token_hash = hash_session_token(&token);
    let now = Utc::now();
    let created_at = now.to_rfc3339();
    let expires_at = (now + ChronoDuration::days(SESSION_TTL_DAYS)).to_rfc3339();
    conn.execute(
        "INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?1, ?2, ?3, ?4)",
        params![token_hash, user_id, created_at, expires_at],
    )?;
    Ok(token)
}

pub fn upsert_oauth_user(
    conn: &Connection,
    name: &str,
    email: &str,
    google_sub: &str,
) -> Result<UserPublic, OAuthUpsertError> {
    // 1. Match existing user by verified Google `sub`.
    let by_sub: Option<UserPublic> = conn
        .query_row(
            "SELECT id, name, email, target_role, created_at FROM users WHERE google_sub = ?1",
            params![google_sub],
            |row| {
                Ok(UserPublic {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    email: row.get(2)?,
                    target_role: row.get(3)?,
                    created_at: row.get(4)?,
                })
            },
        )
        .optional()
        .map_err(OAuthUpsertError::Db)?;

    if let Some(user) = by_sub {
        return Ok(user);
    }

    // 2. Check if an account with this email already exists.
    // Do NOT silently merge an unverified password account to prevent pre-account hijacking.
    let by_email: Option<(UserPublic, Option<String>)> = conn
        .query_row(
            "SELECT id, name, email, target_role, created_at, google_sub FROM users WHERE email = ?1",
            params![email],
            |row| {
                Ok((
                    UserPublic {
                        id: row.get(0)?,
                        name: row.get(1)?,
                        email: row.get(2)?,
                        target_role: row.get(3)?,
                        created_at: row.get(4)?,
                    },
                    row.get(5)?,
                ))
            },
        )
        .optional()
        .map_err(OAuthUpsertError::Db)?;

    if let Some((user, existing_sub)) = by_email {
        if existing_sub.as_deref() == Some(google_sub) {
            return Ok(user);
        }
        return Err(OAuthUpsertError::AccountExistsWithPassword);
    }

    // 3. Create new Google OAuth user with non-verifiable password marker.
    let user_id = Uuid::new_v4().to_string();
    let created_at = now_iso();
    conn.execute(
        "INSERT INTO users (id, name, email, password_hash, target_role, created_at, google_sub)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![user_id, name, email, "!oauth", "", created_at, google_sub],
    )
    .map_err(OAuthUpsertError::Db)?;

    Ok(UserPublic {
        id: user_id,
        name: name.to_string(),
        email: email.to_string(),
        target_role: String::new(),
        created_at,
    })
}

pub async fn signup(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(payload): Json<SignupRequest>,
) -> Result<Response, ApiError> {
    check_auth_rate_limit(&headers, "signup")?;

    let name = payload.name.trim().to_string();
    let email = payload.email.trim().to_lowercase();
    let password = payload.password;
    let target_role = payload.target_role.unwrap_or_default().trim().to_string();

    if name.is_empty() {
        return Err(api_error(StatusCode::BAD_REQUEST, "Name is required."));
    }
    if !email.contains('@') || !email.contains('.') || email.len() < 5 {
        return Err(api_error(
            StatusCode::BAD_REQUEST,
            "A valid email address is required.",
        ));
    }
    if password.chars().count() < 8 {
        return Err(api_error(
            StatusCode::BAD_REQUEST,
            "Password must be at least 8 characters.",
        ));
    }

    // Run CPU-intensive Argon2 hashing off the async worker thread and outside the DB lock.
    let password_hash = tokio::task::spawn_blocking(move || hash_password(&password))
        .await
        .map_err(|e| internal_db_error("signup_hash_join", e))?
        .map_err(|e| internal_db_error("signup_hash", e))?;

    let user_id = Uuid::new_v4().to_string();
    let created_at = now_iso();

    let token = {
        let conn = state
            .db
            .lock()
            .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error."))?;

        let existing: Option<String> = conn
            .query_row(
                "SELECT id FROM users WHERE email = ?1",
                params![email],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| internal_db_error("signup_lookup", e))?;

        if existing.is_some() {
            return Err(api_error(
                StatusCode::CONFLICT,
                "An account with this email already exists.",
            ));
        }

        conn.execute(
            "INSERT INTO users (id, name, email, password_hash, target_role, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![user_id, name, email, password_hash, target_role, created_at],
        )
        .map_err(|e| internal_db_error("signup_insert", e))?;

        create_session(&conn, &user_id).map_err(|e| internal_db_error("signup_session", e))?
    };

    let secure = is_secure_request(&headers);
    let cookie = session_cookie_header(&token, secure);
    let mut resp = (
        StatusCode::CREATED,
        Json(AuthResponse {
            token,
            user: UserPublic {
                id: user_id,
                name,
                email,
                target_role,
                created_at,
            },
        }),
    )
        .into_response();
    if let Ok(val) = HeaderValue::from_str(&cookie) {
        resp.headers_mut().append(SET_COOKIE, val);
    }
    Ok(resp)
}

pub async fn login(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(payload): Json<LoginRequest>,
) -> Result<Response, ApiError> {
    check_auth_rate_limit(&headers, "login")?;

    let email = payload.email.trim().to_lowercase();
    let password = payload.password;

    if email.is_empty() || password.is_empty() {
        return Err(api_error(
            StatusCode::BAD_REQUEST,
            "Email and password are required.",
        ));
    }

    // 1. Fetch user & stored hash while holding DB lock briefly, then DROP lock before Argon2.
    let found: Option<(UserPublic, String)> = {
        let conn = state
            .db
            .lock()
            .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error."))?;

        conn.query_row(
            "SELECT id, name, email, target_role, created_at, password_hash
             FROM users
             WHERE email = ?1",
            params![email],
            |row| {
                Ok((
                    UserPublic {
                        id: row.get(0)?,
                        name: row.get(1)?,
                        email: row.get(2)?,
                        target_role: row.get(3)?,
                        created_at: row.get(4)?,
                    },
                    row.get(5)?,
                ))
            },
        )
        .optional()
        .map_err(|e| internal_db_error("login_lookup", e))?
    };

    // 2. Always run password verification in spawn_blocking (using dummy hash if user missing)
    // to prevent timing-based email enumeration and avoid blocking Tokio or the DB lock.
    let hash_to_check = found
        .as_ref()
        .map(|(_, h)| h.clone())
        .unwrap_or_else(|| dummy_argon2_hash().to_string());
    let is_legacy_hash = found
        .as_ref()
        .map(|(_, h)| !h.starts_with("$argon2") && !h.starts_with('!'))
        .unwrap_or(false);
    let pw_for_verify = password.clone();
    let valid = tokio::task::spawn_blocking(move || verify_password(&pw_for_verify, &hash_to_check))
        .await
        .map_err(|e| internal_db_error("login_verify_join", e))?;

    let Some((user, _)) = found.filter(|_| valid) else {
        return Err(api_error(
            StatusCode::UNAUTHORIZED,
            "Invalid email or password.",
        ));
    };

    // Opportunistically upgrade legacy SHA-256 hashes to Argon2 outside the DB lock.
    let upgraded_hash = if is_legacy_hash {
        tokio::task::spawn_blocking(move || hash_password(&password))
            .await
            .ok()
            .and_then(Result::ok)
    } else {
        None
    };

    let token = {
        let conn = state
            .db
            .lock()
            .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error."))?;
        if let Some(new_hash) = upgraded_hash {
            let _ = conn.execute(
                "UPDATE users SET password_hash = ?1 WHERE id = ?2",
                params![new_hash, user.id],
            );
        }
        create_session(&conn, &user.id).map_err(|e| internal_db_error("login_session", e))?
    };

    let secure = is_secure_request(&headers);
    let cookie = session_cookie_header(&token, secure);
    let mut resp = Json(AuthResponse { token, user }).into_response();
    if let Ok(val) = HeaderValue::from_str(&cookie) {
        resp.headers_mut().append(SET_COOKIE, val);
    }
    Ok(resp)
}

pub async fn me(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<MeResponse>, ApiError> {
    let tokens = extract_session_tokens(&headers);
    if tokens.is_empty() {
        return Err(api_error(
            StatusCode::UNAUTHORIZED,
            "Missing or invalid session.",
        ));
    }

    let conn = state
        .db
        .lock()
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error."))?;

    for token in tokens {
        match lookup_user_by_token(&conn, &token) {
            Ok(Some(user)) => return Ok(Json(MeResponse { user })),
            Ok(None) => continue,
            Err(e) => return Err(internal_db_error("me_lookup", e)),
        }
    }

    Err(api_error(
        StatusCode::UNAUTHORIZED,
        "Invalid or expired session.",
    ))
}

pub async fn logout(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Response, ApiError> {
    let tokens = extract_session_tokens(&headers);
    if !tokens.is_empty() {
        let conn = state
            .db
            .lock()
            .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error."))?;

        for token in tokens {
            let token_hash = hash_session_token(&token);
            conn.execute(
                "DELETE FROM sessions WHERE token = ?1 OR token = ?2",
                params![token_hash, token],
            )
            .map_err(|e| internal_db_error("logout_delete", e))?;
        }
    }

    let secure = is_secure_request(&headers);
    let clear_cookie = clear_session_cookie_header(secure);
    let mut resp = Json(json!({ "ok": true })).into_response();
    if let Ok(val) = HeaderValue::from_str(&clear_cookie) {
        resp.headers_mut().append(SET_COOKIE, val);
    }
    Ok(resp)
}
