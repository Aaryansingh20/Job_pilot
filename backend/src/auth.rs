use axum::{
    extract::State,
    http::{header::AUTHORIZATION, HeaderMap, StatusCode},
    Json,
};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use argon2::password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString};
use argon2::Argon2;
use sha2::{Digest, Sha256};
use uuid::Uuid;

use crate::db::{api_error, now_iso, ApiError, AppState};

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

fn hash_password(password: &str) -> String {
    let salt_bytes = Uuid::new_v4();
    let Ok(salt) = SaltString::encode_b64(salt_bytes.as_bytes()) else {
        let fallback_salt = Uuid::new_v4().simple().to_string();
        return format!(
            "{fallback_salt}${}",
            compute_salted_sha256(&fallback_salt, password)
        );
    };
    Argon2::default()
        .hash_password(password.as_bytes(), &salt)
        .map(|hash| hash.to_string())
        .unwrap_or_else(|_| {
            // Extremely unlikely fallback: keep signup functional.
            let legacy_salt = Uuid::new_v4().simple().to_string();
            format!("{legacy_salt}${}", compute_salted_sha256(&legacy_salt, password))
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

pub fn extract_bearer_token(headers: &HeaderMap) -> Option<String> {
    let raw = headers.get(AUTHORIZATION)?.to_str().ok()?.trim();
    if raw.len() > 7 && raw[..7].eq_ignore_ascii_case("bearer ") {
        let token = raw[7..].trim();
        if !token.is_empty() {
            return Some(token.to_string());
        }
    }
    None
}

pub fn lookup_user_by_token(
    conn: &Connection,
    token: &str,
) -> Result<Option<UserPublic>, rusqlite::Error> {
    conn.query_row(
        "SELECT u.id, u.name, u.email, u.target_role, u.created_at
         FROM sessions s
         INNER JOIN users u ON u.id = s.user_id
         WHERE s.token = ?1",
        params![token],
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
}

pub fn require_user_id(conn: &Connection, headers: &HeaderMap) -> Result<String, ApiError> {
    let Some(token) = extract_bearer_token(headers) else {
        return Err(api_error(
            StatusCode::UNAUTHORIZED,
            "Sign in to access your saved data.",
        ));
    };
    match lookup_user_by_token(conn, &token) {
        Ok(Some(user)) => Ok(user.id),
        Ok(None) => Err(api_error(
            StatusCode::UNAUTHORIZED,
            "Session expired. Sign in again.",
        )),
        Err(err) => Err(api_error(
            StatusCode::INTERNAL_SERVER_ERROR,
            err.to_string(),
        )),
    }
}

pub fn create_session(conn: &Connection, user_id: &str) -> Result<String, rusqlite::Error> {
    let token = Uuid::new_v4().to_string();
    let created_at = now_iso();
    conn.execute(
        "INSERT INTO sessions (token, user_id, created_at) VALUES (?1, ?2, ?3)",
        params![token, user_id, created_at],
    )?;
    Ok(token)
}

pub fn upsert_oauth_user(
    conn: &Connection,
    name: &str,
    email: &str,
) -> Result<UserPublic, rusqlite::Error> {
    let existing: Option<UserPublic> = conn
        .query_row(
            "SELECT id, name, email, target_role, created_at FROM users WHERE email = ?1",
            params![email],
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
        .optional()?;
    if let Some(user) = existing {
        return Ok(user);
    }
    let user_id = Uuid::new_v4().to_string();
    let created_at = now_iso();
    let random_password = Uuid::new_v4().to_string();
    conn.execute(
        "INSERT INTO users (id, name, email, password_hash, target_role, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![user_id, name, email, hash_password(&random_password), "", created_at],
    )?;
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
    Json(payload): Json<SignupRequest>,
) -> Result<(StatusCode, Json<AuthResponse>), ApiError> {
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
    if password.len() < 6 {
        return Err(api_error(
            StatusCode::BAD_REQUEST,
            "Password must be at least 6 characters.",
        ));
    }

    let user_id = Uuid::new_v4().to_string();
    let created_at = now_iso();
    let password_hash = hash_password(&password);

    let conn = state
        .db
        .lock()
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Database lock poisoned."))?;

    let existing: Option<String> = conn
        .query_row(
            "SELECT id FROM users WHERE email = ?1",
            params![email],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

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
    .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let token = create_session(&conn, &user_id)
        .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok((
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
    ))
}

pub async fn login(
    State(state): State<AppState>,
    Json(payload): Json<LoginRequest>,
) -> Result<Json<AuthResponse>, ApiError> {
    let email = payload.email.trim().to_lowercase();
    let password = payload.password;

    if email.is_empty() || password.is_empty() {
        return Err(api_error(
            StatusCode::BAD_REQUEST,
            "Email and password are required.",
        ));
    }

    let conn = state
        .db
        .lock()
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Database lock poisoned."))?;

    let found: Option<(UserPublic, String)> = conn
        .query_row(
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
        .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let Some((user, stored_hash)) = found else {
        return Err(api_error(
            StatusCode::UNAUTHORIZED,
            "Invalid email or password.",
        ));
    };

    if !verify_password(&password, &stored_hash) {
        return Err(api_error(
            StatusCode::UNAUTHORIZED,
            "Invalid email or password.",
        ));
    }

    let token = create_session(&conn, &user.id)
        .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(AuthResponse { token, user }))
}

pub async fn me(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<MeResponse>, ApiError> {
    let Some(token) = extract_bearer_token(&headers) else {
        return Err(api_error(
            StatusCode::UNAUTHORIZED,
            "Missing or invalid Bearer token.",
        ));
    };

    let conn = state
        .db
        .lock()
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Database lock poisoned."))?;

    let user = lookup_user_by_token(&conn, &token)
        .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .ok_or_else(|| api_error(StatusCode::UNAUTHORIZED, "Invalid or expired session."))?;

    Ok(Json(MeResponse { user }))
}

pub async fn logout(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<Value>, ApiError> {
    if let Some(token) = extract_bearer_token(&headers) {
        let conn = state
            .db
            .lock()
            .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Database lock poisoned."))?;

        conn.execute("DELETE FROM sessions WHERE token = ?1", params![token])
            .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    }

    Ok(Json(json!({ "ok": true })))
}
