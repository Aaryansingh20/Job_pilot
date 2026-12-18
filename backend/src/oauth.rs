use axum::{
    extract::{RawQuery, State},
    http::{header, HeaderMap, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use serde_json::{json, Value};

use crate::auth::{create_session, session_cookie_header, upsert_oauth_user, OAuthUpsertError};
use crate::db::AppState;

fn is_missing_or_placeholder(value: &str) -> bool {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        return true;
    }
    let lower = trimmed.to_lowercase();
    lower.starts_with("your_")
        || lower.starts_with("your-")
        || lower.starts_with("placeholder")
        || lower.starts_with("replace_me")
        || lower.starts_with("replace-me")
        || lower.starts_with('<')
}

fn query_params(raw: Option<String>) -> std::collections::HashMap<String, String> {
    let mut map = std::collections::HashMap::new();
    if let Some(raw) = raw {
        for (k, v) in url::form_urlencoded::parse(raw.as_bytes()) {
            map.insert(k.to_string(), v.to_string());
        }
    }
    map
}

fn header_str<'a>(headers: &'a HeaderMap, key: &str) -> Option<&'a str> {
    headers.get(key).and_then(|v| v.to_str().ok())
}

fn is_allowed_host(host: &str) -> bool {
    let lower = host.trim().to_lowercase();
    let host_only = lower.split(':').next().unwrap_or("");
    if matches!(
        host_only,
        "localhost" | "127.0.0.1" | "[::1]" | "job-pilot-sand.vercel.app"
    ) {
        return true;
    }
    if let Ok(extra) = std::env::var("ALLOWED_ORIGINS") {
        for raw in extra.split(',') {
            if let Ok(parsed) = url::Url::parse(raw.trim()) {
                if let Some(allowed_host) = parsed.host_str() {
                    if allowed_host.eq_ignore_ascii_case(host_only) {
                        return true;
                    }
                }
            }
        }
    }
    false
}

fn resolve_origin(headers: &HeaderMap) -> String {
    for key in ["APP_URL", "NEXT_PUBLIC_APP_URL"] {
        if let Some(configured) = std::env::var(key)
            .ok()
            .map(|s| s.trim().trim_end_matches('/').to_string())
            .filter(|s| !s.is_empty())
        {
            return configured;
        }
    }
    // Only accept Host / X-Forwarded-Host when it matches our explicit allowlist.
    let host = header_str(headers, "x-forwarded-host")
        .and_then(|v| v.rsplit(',').next())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty() && is_allowed_host(s))
        .or_else(|| {
            header_str(headers, "host")
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty() && is_allowed_host(s))
        });
    if let Some(host) = host {
        let is_local = host.starts_with("localhost")
            || host.starts_with("127.0.0.1")
            || host.starts_with("[::1]");
        let proto = header_str(headers, "x-forwarded-proto")
            .map(|p| p.split(',').next().unwrap_or("http").trim().to_lowercase())
            .filter(|p| p == "http" || p == "https")
            .map(|p| if is_local { "http".to_string() } else { p })
            .unwrap_or_else(|| if is_local { "http".to_string() } else { "https".to_string() });
        return format!("{proto}://{host}");
    }
    "http://localhost:3000".to_string()
}

fn cookie_value(headers: &HeaderMap, name: &str) -> Option<String> {
    let raw = headers.get(header::COOKIE)?.to_str().ok()?;
    for part in raw.split(';') {
        let trimmed = part.trim();
        if let Some((k, v)) = trimmed.split_once('=') {
            if k.trim() == name {
                return Some(v.trim().to_string());
            }
        }
    }
    None
}

fn redirect_response(location: &str, cookies: Vec<String>) -> Response {
    let mut resp = (StatusCode::FOUND, "").into_response();
    if let Ok(value) = HeaderValue::from_str(location) {
        resp.headers_mut().insert(header::LOCATION, value);
    }
    for cookie in cookies {
        if let Ok(value) = HeaderValue::from_str(&cookie) {
            resp.headers_mut().append(header::SET_COOKIE, value);
        }
    }
    resp
}

fn clear_oauth_cookies(secure: bool) -> Vec<String> {
    let sec = if secure { "; Secure" } else { "" };
    vec![
        format!("jp_google_oauth_state=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0{sec}"),
        format!("jp_google_oauth_meta=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0{sec}"),
    ]
}

pub async fn google_start(headers: HeaderMap, RawQuery(raw): RawQuery) -> Response {
    let params = query_params(raw);
    let origin = resolve_origin(&headers);
    let from = if params.get("from").map(|s| s.as_str()) == Some("/signup") {
        "/signup"
    } else {
        "/login"
    };
    let next_path = params
        .get("next")
        .filter(|n| n.starts_with('/') && !n.starts_with("//"))
        .cloned()
        .unwrap_or_else(|| "/jobs".to_string());

    let client_id = std::env::var("GOOGLE_CLIENT_ID")
        .ok()
        .filter(|s| !s.trim().is_empty())
        .or_else(|| std::env::var("NEXT_PUBLIC_GOOGLE_CLIENT_ID").ok())
        .unwrap_or_default();
    let client_secret = std::env::var("GOOGLE_CLIENT_SECRET").ok().unwrap_or_default();

    if is_missing_or_placeholder(&client_id) || is_missing_or_placeholder(&client_secret) {
        return redirect_response(
            &format!("{origin}{from}?google_error=missing_env"),
            vec![],
        );
    }

    let state = uuid::Uuid::new_v4().simple().to_string();
    let redirect_uri = format!("{origin}/api/auth/google/callback");
    let mut auth_url = url::Url::parse("https://accounts.google.com/o/oauth2/v2/auth").unwrap();
    {
        let mut pairs = auth_url.query_pairs_mut();
        pairs.append_pair("client_id", client_id.trim());
        pairs.append_pair("redirect_uri", &redirect_uri);
        pairs.append_pair("response_type", "code");
        pairs.append_pair("scope", "openid email profile");
        pairs.append_pair("prompt", "select_account");
        pairs.append_pair("state", &state);
    }
    let meta = json!({ "from": from, "next": next_path }).to_string();
    let secure = origin.starts_with("https://");
    let sec = if secure { "; Secure" } else { "" };
    let cookies = vec![
        format!("jp_google_oauth_state={state}; HttpOnly; SameSite=Lax; Path=/; Max-Age=600{sec}"),
        format!(
            "jp_google_oauth_meta={}; HttpOnly; SameSite=Lax; Path=/; Max-Age=600{sec}",
            url::form_urlencoded::byte_serialize(meta.as_bytes()).collect::<String>()
        ),
    ];
    redirect_response(auth_url.as_str(), cookies)
}

#[derive(serde::Deserialize)]
struct GoogleTokenResponse {
    access_token: Option<String>,
}

#[derive(serde::Deserialize)]
struct GoogleUserInfo {
    sub: Option<String>,
    name: Option<String>,
    email: Option<String>,
    email_verified: Option<bool>,
}

pub async fn google_callback(
    State(app_state): State<AppState>,
    headers: HeaderMap,
    RawQuery(raw): RawQuery,
) -> Response {
    let params = query_params(raw);
    let origin = resolve_origin(&headers);
    let secure = origin.starts_with("https://");

    let mut from_path = "/login".to_string();
    let mut next_path = "/jobs".to_string();
    if let Some(meta_raw) = cookie_value(&headers, "jp_google_oauth_meta") {
        let decoded: String = url::form_urlencoded::parse(meta_raw.as_bytes())
            .map(|(k, _)| k)
            .collect();
        let candidate = if decoded.trim_start().starts_with('{') {
            decoded
        } else {
            meta_raw.clone()
        };
        if let Ok(meta) = serde_json::from_str::<Value>(&candidate) {
            if meta.get("from").and_then(|v| v.as_str()) == Some("/signup") {
                from_path = "/signup".to_string();
            }
            if let Some(next) = meta.get("next").and_then(|v| v.as_str()) {
                if next.starts_with('/') && !next.starts_with("//") {
                    next_path = next.to_string();
                }
            }
        }
    }

    let redirect_error = |code: &str, target: &str| -> Response {
        let cookies = clear_oauth_cookies(secure);
        redirect_response(&format!("{origin}{target}?google_error={code}"), cookies)
    };

    let client_id = std::env::var("GOOGLE_CLIENT_ID")
        .ok()
        .filter(|s| !s.trim().is_empty())
        .or_else(|| std::env::var("NEXT_PUBLIC_GOOGLE_CLIENT_ID").ok())
        .unwrap_or_default();
    let client_secret = std::env::var("GOOGLE_CLIENT_SECRET").ok().unwrap_or_default();

    if is_missing_or_placeholder(&client_id) || is_missing_or_placeholder(&client_secret) {
        return redirect_error("missing_env", &from_path);
    }

    let oauth_error = params.get("error").cloned().unwrap_or_default();
    let code = params.get("code").cloned().unwrap_or_default();
    let state = params.get("state").cloned().unwrap_or_default();
    let stored_state = cookie_value(&headers, "jp_google_oauth_state").unwrap_or_default();
    if !oauth_error.is_empty()
        || code.is_empty()
        || state.is_empty()
        || stored_state.is_empty()
        || state != stored_state
    {
        return redirect_error("oauth_failed", "/login");
    }

    let redirect_uri = format!("{origin}/api/auth/google/callback");
    // Reuse shared HTTP client (with timeouts and connection pool).
    let client = &app_state.http;
    let token_resp = client
        .post("https://oauth2.googleapis.com/token")
        .form(&[
            ("code", code.as_str()),
            ("client_id", client_id.trim()),
            ("client_secret", client_secret.trim()),
            ("redirect_uri", redirect_uri.as_str()),
            ("grant_type", "authorization_code"),
        ])
        .send()
        .await;
    let Ok(token_resp) = token_resp else {
        return redirect_error("oauth_failed", "/login");
    };
    if !token_resp.status().is_success() {
        return redirect_error("oauth_failed", "/login");
    }
    let Ok(token_data) = token_resp.json::<GoogleTokenResponse>().await else {
        return redirect_error("oauth_failed", "/login");
    };
    let Some(access_token) = token_data.access_token else {
        return redirect_error("oauth_failed", "/login");
    };
    let user_info_resp = client
        .get("https://www.googleapis.com/oauth2/v3/userinfo")
        .bearer_auth(&access_token)
        .send()
        .await;
    let Ok(user_info_resp) = user_info_resp else {
        return redirect_error("oauth_failed", "/login");
    };
    if !user_info_resp.status().is_success() {
        return redirect_error("oauth_failed", "/login");
    }
    let Ok(profile) = user_info_resp.json::<GoogleUserInfo>().await else {
        return redirect_error("oauth_failed", "/login");
    };
    if profile.email_verified != Some(true) {
        return redirect_error("oauth_failed", "/login");
    }
    let (Some(sub), Some(email_raw)) = (profile.sub, profile.email) else {
        return redirect_error("oauth_failed", "/login");
    };
    let sub = sub.trim().to_string();
    let email = email_raw.trim().to_lowercase();
    if sub.is_empty() || email.is_empty() {
        return redirect_error("oauth_failed", "/login");
    }
    let display_name = profile
        .name
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| email.split('@').next().unwrap_or("Google User").to_string());

    let (token, user) = {
        let Ok(conn) = app_state.db.lock() else {
            return redirect_error("server_error", "/login");
        };
        let user = match upsert_oauth_user(&conn, &display_name, &email, &sub) {
            Ok(u) => u,
            Err(OAuthUpsertError::AccountExistsWithPassword) => {
                return redirect_error("account_exists", "/login");
            }
            Err(OAuthUpsertError::Db(err)) => {
                eprintln!("OAuth user upsert DB error: {err}");
                return redirect_error("server_error", "/login");
            }
        };
        let Ok(token) = create_session(&conn, &user.id) else {
            return redirect_error("server_error", "/login");
        };
        (token, user)
    };

    // Pass only non-sensitive display info + sentinel in the JS-readable handoff cookie;
    // the real session token is strictly stored in the HttpOnly `jp_session` cookie.
    let session_payload = json!({
        "token": "cookie-session",
        "user": user,
    });

    let mut success_url = format!("{origin}/login?google_success=1");
    if !next_path.is_empty() && next_path != "/jobs" {
        let encoded: String = url::form_urlencoded::byte_serialize(next_path.as_bytes()).collect();
        success_url.push_str(&format!("&next={encoded}"));
    }
    let sec = if secure { "; Secure" } else { "" };
    let encoded_payload: String = url::form_urlencoded::byte_serialize(
        serde_json::to_string(&session_payload)
            .unwrap_or_else(|_| "{}".to_string())
            .as_bytes(),
    )
    .collect();
    let mut cookies = vec![
        session_cookie_header(&token, secure),
        format!(
            "jp_google_session={}; Path=/; Max-Age=120; SameSite=Lax{sec}",
            encoded_payload
        ),
    ];
    cookies.extend(clear_oauth_cookies(secure));
    redirect_response(&success_url, cookies)
}

#[allow(dead_code)]
pub async fn _unused() -> Json<Value> {
    Json(json!({}))
}
