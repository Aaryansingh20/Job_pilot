use axum::{
    extract::{Query, State},
    http::StatusCode,
    Json,
};
use chrono::DateTime;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{
    collections::HashSet,
    time::Duration,
};

use crate::db::{api_error, now_iso, ApiError, AppState};

const FETCH_TIMEOUT_SECS: u64 = 6;
const MAX_JOBS_PER_SOURCE: usize = 25;

#[derive(Debug, Deserialize)]
pub struct JobsQuery {
    #[serde(default)]
    pub q: Option<String>,
    #[serde(default)]
    pub work_mode: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JobItem {
    pub id: String,
    pub title: String,
    pub company: String,
    pub location: String,
    pub work_mode: String,
    pub salary_range: String,
    pub posted_at: String,
    pub source: String,
    pub source_url: String,
    pub tags: Vec<String>,
    pub summary: String,
    pub full_description: String,
    pub cached_at: String,
}

#[derive(Debug, Serialize)]
pub struct JobsResponse {
    pub jobs: Vec<JobItem>,
    pub total: usize,
    pub cached_fallback: bool,
    pub sources_queried: Vec<String>,
}

pub async fn get_jobs(
    State(state): State<AppState>,
    Query(query): Query<JobsQuery>,
) -> Result<Json<JobsResponse>, ApiError> {
    let q = query.q.unwrap_or_default().trim().to_string();
    let work_mode = query.work_mode.unwrap_or_else(|| "All".to_string());

    let encoded_q = percent_encode_query(&q);
    let remotive_url = if encoded_q.is_empty() {
        "https://remotive.com/api/remote-jobs?limit=25".to_string()
    } else {
        format!("https://remotive.com/api/remote-jobs?search={encoded_q}")
    };
    let arbeitnow_url = "https://www.arbeitnow.com/api/job-board-api".to_string();
    let jobicy_url = "https://jobicy.com/api/v2/remote-jobs?count=20".to_string();

    let (remotive_res, arbeitnow_res, jobicy_res) = tokio::join!(
        fetch_remotive(&state.http, &remotive_url),
        fetch_arbeitnow(&state.http, &arbeitnow_url),
        fetch_jobicy(&state.http, &jobicy_url),
    );

    let mut live_jobs: Vec<JobItem> = Vec::new();
    let mut sources_queried: Vec<String> = Vec::new();

    if let Ok(jobs) = remotive_res {
        if !jobs.is_empty() {
            sources_queried.push("Remotive".to_string());
            live_jobs.extend(jobs);
        }
    }
    if let Ok(jobs) = arbeitnow_res {
        if !jobs.is_empty() {
            sources_queried.push("Arbeitnow".to_string());
            live_jobs.extend(jobs);
        }
    }
    if let Ok(jobs) = jobicy_res {
        if !jobs.is_empty() {
            sources_queried.push("Jobicy".to_string());
            live_jobs.extend(jobs);
        }
    }

    let live_jobs = dedupe_jobs(live_jobs);

    let (pool_jobs, cached_fallback) = if !live_jobs.is_empty() {
        let conn = state
            .db
            .lock()
            .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Database lock poisoned."))?;
        if let Err(err) = cache_jobs(&conn, &live_jobs) {
            eprintln!("Warning: failed to cache scraped jobs: {err}");
        }
        (live_jobs, false)
    } else {
        let conn = state
            .db
            .lock()
            .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Database lock poisoned."))?;
        let cached = load_cached_jobs(&conn)
            .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
        (cached, true)
    };

    let filtered = filter_and_rank_jobs(pool_jobs, &q, &work_mode);
    let total = filtered.len();

    Ok(Json(JobsResponse {
        jobs: filtered,
        total,
        cached_fallback,
        sources_queried,
    }))
}

async fn fetch_remotive(client: &reqwest::Client, url: &str) -> Result<Vec<JobItem>, String> {
    let resp = client
        .get(url)
        .timeout(Duration::from_secs(FETCH_TIMEOUT_SECS))
        .header("User-Agent", "JobPilot/1.0")
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !resp.status().is_success() {
        return Err(format!("Remotive HTTP {}", resp.status()));
    }

    let body: Value = resp.json().await.map_err(|e| e.to_string())?;
    let Some(arr) = body.get("jobs").and_then(|v| v.as_array()) else {
        return Ok(Vec::new());
    };

    let cached_at = now_iso();
    let mut out = Vec::new();

    for item in arr.iter().take(MAX_JOBS_PER_SOURCE) {
        let source_url = str_field(item, "url");
        if !is_valid_http_url(&source_url) {
            continue;
        }
        let raw_id = value_id(item.get("id"));
        let title = str_field(item, "title");
        let company = str_field(item, "company_name");
        if title.is_empty() || company.is_empty() {
            continue;
        }
        let location = {
            let loc = str_field(item, "candidate_required_location");
            if loc.is_empty() {
                "Remote · Worldwide".to_string()
            } else {
                loc
            }
        };
        let work_mode = infer_work_mode(&title, &location, true);
        let salary_range = {
            let sal = str_field(item, "salary");
            if sal.is_empty() {
                "Competitive / Not disclosed".to_string()
            } else {
                sal
            }
        };
        let posted_at = str_field(item, "publication_date");
        let mut tags = string_array_field(item, "tags");
        let category = str_field(item, "category");
        if !category.is_empty() && !tags.iter().any(|t| t.eq_ignore_ascii_case(&category)) {
            tags.insert(0, category);
        }
        tags.truncate(8);

        let full_description = strip_html_to_text(&str_field(item, "description"));
        let summary = make_summary(&full_description);

        out.push(JobItem {
            id: format!("remotive-{raw_id}"),
            title,
            company,
            location,
            work_mode,
            salary_range,
            posted_at,
            source: "Remotive".to_string(),
            source_url,
            tags,
            summary,
            full_description,
            cached_at: cached_at.clone(),
        });
    }

    Ok(out)
}

async fn fetch_arbeitnow(client: &reqwest::Client, url: &str) -> Result<Vec<JobItem>, String> {
    let resp = client
        .get(url)
        .timeout(Duration::from_secs(FETCH_TIMEOUT_SECS))
        .header("User-Agent", "JobPilot/1.0")
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !resp.status().is_success() {
        return Err(format!("Arbeitnow HTTP {}", resp.status()));
    }

    let body: Value = resp.json().await.map_err(|e| e.to_string())?;
    let Some(arr) = body.get("data").and_then(|v| v.as_array()) else {
        return Ok(Vec::new());
    };

    let cached_at = now_iso();
    let mut out = Vec::new();

    for item in arr.iter().take(MAX_JOBS_PER_SOURCE) {
        let source_url = str_field(item, "url");
        if !is_valid_http_url(&source_url) {
            continue;
        }
        let slug = str_field(item, "slug");
        let title = str_field(item, "title");
        let company = str_field(item, "company_name");
        if title.is_empty() || company.is_empty() {
            continue;
        }
        let is_remote = item
            .get("remote")
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        let location = {
            let loc = str_field(item, "location");
            if loc.is_empty() {
                if is_remote {
                    "Remote".to_string()
                } else {
                    "Europe / Global".to_string()
                }
            } else {
                loc
            }
        };
        let work_mode = infer_work_mode(&title, &location, is_remote);
        let posted_at = parse_arbeitnow_timestamp(item.get("created_at"));

        let mut tags = string_array_field(item, "tags");
        for jt in string_array_field(item, "job_types") {
            if !tags.iter().any(|t| t.eq_ignore_ascii_case(&jt)) {
                tags.push(jt);
            }
        }
        tags.truncate(8);

        let full_description = strip_html_to_text(&str_field(item, "description"));
        let summary = make_summary(&full_description);

        let id_part = if slug.is_empty() {
            format!("{}", out.len())
        } else {
            slug
        };

        out.push(JobItem {
            id: format!("arbeitnow-{id_part}"),
            title,
            company,
            location,
            work_mode,
            salary_range: "Competitive / Not disclosed".to_string(),
            posted_at,
            source: "Arbeitnow".to_string(),
            source_url,
            tags,
            summary,
            full_description,
            cached_at: cached_at.clone(),
        });
    }

    Ok(out)
}

async fn fetch_jobicy(client: &reqwest::Client, url: &str) -> Result<Vec<JobItem>, String> {
    let resp = client
        .get(url)
        .timeout(Duration::from_secs(FETCH_TIMEOUT_SECS))
        .header("User-Agent", "JobPilot/1.0")
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !resp.status().is_success() {
        return Err(format!("Jobicy HTTP {}", resp.status()));
    }

    let body: Value = resp.json().await.map_err(|e| e.to_string())?;
    let Some(arr) = body.get("jobs").and_then(|v| v.as_array()) else {
        return Ok(Vec::new());
    };

    let cached_at = now_iso();
    let mut out = Vec::new();

    for item in arr.iter().take(MAX_JOBS_PER_SOURCE) {
        let source_url = str_field(item, "url");
        if !is_valid_http_url(&source_url) {
            continue;
        }
        let raw_id = value_id(item.get("id"));
        let title = strip_html_to_text(&str_field(item, "jobTitle"));
        let company = strip_html_to_text(&str_field(item, "companyName"));
        if title.is_empty() || company.is_empty() {
            continue;
        }
        let location = {
            let geo = str_field(item, "jobGeo");
            if geo.is_empty() {
                "Remote".to_string()
            } else {
                geo
            }
        };
        let work_mode = infer_work_mode(&title, &location, true);
        let salary_range = format_jobicy_salary(item);
        let posted_at = str_field(item, "pubDate");

        let mut tags = Vec::new();
        for jt in string_array_field(item, "jobType") {
            tags.push(jt);
        }
        for ind in string_array_field(item, "jobIndustry") {
            let clean_ind = strip_html_to_text(&ind);
            if !clean_ind.is_empty() && !tags.iter().any(|t| t.eq_ignore_ascii_case(&clean_ind)) {
                tags.push(clean_ind);
            }
        }
        let job_level = str_field(item, "jobLevel");
        if !job_level.is_empty() && !job_level.eq_ignore_ascii_case("any") {
            tags.push(job_level);
        }
        tags.truncate(8);

        let desc_raw = str_field(item, "jobDescription");
        let excerpt_raw = str_field(item, "jobExcerpt");
        let full_description = if !desc_raw.is_empty() {
            strip_html_to_text(&desc_raw)
        } else {
            strip_html_to_text(&excerpt_raw)
        };
        let summary = if !excerpt_raw.is_empty() {
            make_summary(&strip_html_to_text(&excerpt_raw))
        } else {
            make_summary(&full_description)
        };

        out.push(JobItem {
            id: format!("jobicy-{raw_id}"),
            title,
            company,
            location,
            work_mode,
            salary_range,
            posted_at,
            source: "Jobicy".to_string(),
            source_url,
            tags,
            summary,
            full_description,
            cached_at: cached_at.clone(),
        });
    }

    Ok(out)
}

fn cache_jobs(conn: &Connection, jobs: &[JobItem]) -> Result<(), rusqlite::Error> {
    let mut stmt = conn.prepare(
        "INSERT OR REPLACE INTO jobs_cache (
            id, title, company, location, work_mode, salary_range,
            posted_at, source, source_url, tags_json, summary, full_description, cached_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
    )?;

    for job in jobs {
        let tags_json = serde_json::to_string(&job.tags).unwrap_or_else(|_| "[]".to_string());
        stmt.execute(params![
            job.id,
            job.title,
            job.company,
            job.location,
            job.work_mode,
            job.salary_range,
            job.posted_at,
            job.source,
            job.source_url,
            tags_json,
            job.summary,
            job.full_description,
            job.cached_at,
        ])?;
    }

    Ok(())
}

fn load_cached_jobs(conn: &Connection) -> Result<Vec<JobItem>, rusqlite::Error> {
    let mut stmt = conn.prepare(
        "SELECT id, title, company, location, work_mode, salary_range,
                posted_at, source, source_url, tags_json, summary, full_description, cached_at
         FROM jobs_cache
         ORDER BY cached_at DESC
         LIMIT 200",
    )?;

    let rows = stmt.query_map([], |row| {
        let tags_json: String = row.get(9)?;
        let tags: Vec<String> = serde_json::from_str(&tags_json).unwrap_or_default();
        Ok(JobItem {
            id: row.get(0)?,
            title: row.get(1)?,
            company: row.get(2)?,
            location: row.get(3)?,
            work_mode: row.get(4)?,
            salary_range: row.get(5)?,
            posted_at: row.get(6)?,
            source: row.get(7)?,
            source_url: row.get(8)?,
            tags,
            summary: row.get(10)?,
            full_description: row.get(11)?,
            cached_at: row.get(12)?,
        })
    })?;

    let mut out = Vec::new();
    for row in rows {
        out.push(row?);
    }
    Ok(out)
}

fn dedupe_jobs(jobs: Vec<JobItem>) -> Vec<JobItem> {
    let mut seen_urls = HashSet::new();
    let mut seen_keys = HashSet::new();
    let mut out = Vec::with_capacity(jobs.len());

    for job in jobs {
        let norm_url = job.source_url.trim().to_ascii_lowercase();
        let norm_key = format!(
            "{}::{}",
            job.title.trim().to_ascii_lowercase(),
            job.company.trim().to_ascii_lowercase()
        );
        if seen_urls.contains(&norm_url) || seen_keys.contains(&norm_key) {
            continue;
        }
        seen_urls.insert(norm_url);
        seen_keys.insert(norm_key);
        out.push(job);
    }

    out
}

fn filter_and_rank_jobs(jobs: Vec<JobItem>, query: &str, work_mode: &str) -> Vec<JobItem> {
    let mode_filter = work_mode.trim().to_ascii_lowercase();
    let filter_by_mode = !mode_filter.is_empty() && mode_filter != "all";

    let q_lower = query.trim().to_ascii_lowercase();
    let terms: Vec<&str> = q_lower
        .split_whitespace()
        .filter(|t| !t.is_empty())
        .collect();

    let mut scored: Vec<(i32, JobItem)> = Vec::new();

    for job in jobs {
        if filter_by_mode && job.work_mode.to_ascii_lowercase() != mode_filter {
            continue;
        }

        if terms.is_empty() {
            scored.push((0, job));
            continue;
        }

        let title_l = job.title.to_ascii_lowercase();
        let company_l = job.company.to_ascii_lowercase();
        let location_l = job.location.to_ascii_lowercase();
        let tags_l = job.tags.join(" ").to_ascii_lowercase();
        let summary_l = job.summary.to_ascii_lowercase();
        let desc_l = job.full_description.to_ascii_lowercase();

        let mut score = 0i32;

        if title_l.contains(&q_lower) {
            score += 12;
        }
        if company_l.contains(&q_lower) {
            score += 8;
        }
        if summary_l.contains(&q_lower) || desc_l.contains(&q_lower) {
            score += 5;
        }

        for term in &terms {
            if title_l.contains(term) {
                score += 6;
            }
            if tags_l.contains(term) {
                score += 5;
            }
            if company_l.contains(term) {
                score += 4;
            }
            if location_l.contains(term) {
                score += 3;
            }
            if summary_l.contains(term) {
                score += 2;
            }
            if desc_l.contains(term) {
                score += 1;
            }
        }

        if score > 0 {
            scored.push((score, job));
        }
    }

    scored.sort_by(|a, b| {
        b.0.cmp(&a.0)
            .then_with(|| b.1.posted_at.cmp(&a.1.posted_at))
    });

    scored.into_iter().map(|(_, job)| job).collect()
}

fn infer_work_mode(title: &str, location: &str, remote_flag: bool) -> String {
    let combined = format!("{title} {location}").to_ascii_lowercase();
    if combined.contains("hybrid") {
        "Hybrid".to_string()
    } else if remote_flag || combined.contains("remote") || combined.contains("anywhere") {
        "Remote".to_string()
    } else {
        "On-site".to_string()
    }
}

fn is_valid_http_url(url: &str) -> bool {
    let trimmed = url.trim();
    trimmed.starts_with("https://") || trimmed.starts_with("http://")
}

fn str_field(val: &Value, key: &str) -> String {
    val.get(key)
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string()
}

fn value_id(val: Option<&Value>) -> String {
    match val {
        Some(Value::String(s)) => s.trim().to_string(),
        Some(Value::Number(n)) => n.to_string(),
        _ => uuid::Uuid::new_v4().simple().to_string(),
    }
}

fn string_array_field(val: &Value, key: &str) -> Vec<String> {
    match val.get(key) {
        Some(Value::Array(arr)) => arr
            .iter()
            .filter_map(|v| v.as_str())
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .collect(),
        Some(Value::String(s)) if !s.trim().is_empty() => {
            vec![s.trim().to_string()]
        }
        _ => Vec::new(),
    }
}

fn parse_arbeitnow_timestamp(val: Option<&Value>) -> String {
    match val {
        Some(Value::Number(n)) => {
            if let Some(ts) = n.as_i64() {
                if let Some(dt) = DateTime::from_timestamp(ts, 0) {
                    return dt.to_rfc3339();
                }
            }
            now_iso()
        }
        Some(Value::String(s)) if !s.trim().is_empty() => s.trim().to_string(),
        _ => now_iso(),
    }
}

fn format_jobicy_salary(item: &Value) -> String {
    let currency = str_field(item, "salaryCurrency");
    let min = item
        .get("annualSalaryMin")
        .or_else(|| item.get("salaryMin"))
        .and_then(|v| match v {
            Value::Number(n) => n.as_i64().map(|x| x.to_string()),
            Value::String(s) if !s.trim().is_empty() => Some(s.trim().to_string()),
            _ => None,
        });
    let max = item
        .get("annualSalaryMax")
        .or_else(|| item.get("salaryMax"))
        .and_then(|v| match v {
            Value::Number(n) => n.as_i64().map(|x| x.to_string()),
            Value::String(s) if !s.trim().is_empty() => Some(s.trim().to_string()),
            _ => None,
        });

    let prefix = if currency.is_empty() {
        "$".to_string()
    } else if currency.eq_ignore_ascii_case("USD") {
        "$".to_string()
    } else {
        format!("{currency} ")
    };

    match (min, max) {
        (Some(lo), Some(hi)) => format!("{prefix}{lo} – {prefix}{hi}"),
        (Some(lo), None) => format!("From {prefix}{lo}"),
        (None, Some(hi)) => format!("Up to {prefix}{hi}"),
        (None, None) => "Competitive / Not disclosed".to_string(),
    }
}

fn percent_encode_query(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for byte in input.bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(byte as char);
            }
            b' ' => out.push_str("%20"),
            other => {
                out.push('%');
                out.push_str(&format!("{other:02X}"));
            }
        }
    }
    out
}

pub fn strip_html_to_text(html: &str) -> String {
    let mut out = String::with_capacity(html.len());
    let mut in_tag = false;
    let mut in_script = false;
    let mut in_style = false;
    let mut tag_buf = String::new();

    let mut chars = html.chars().peekable();
    while let Some(c) = chars.next() {
        if in_tag {
            if c == '>' {
                in_tag = false;
                let trimmed = tag_buf.trim().to_ascii_lowercase();
                let tag_name = trimmed
                    .split(|ch: char| ch.is_whitespace() || ch == '>')
                    .next()
                    .unwrap_or("");

                if tag_name == "script" {
                    in_script = true;
                } else if tag_name == "/script" {
                    in_script = false;
                } else if tag_name == "style" {
                    in_style = true;
                } else if tag_name == "/style" {
                    in_style = false;
                } else if !in_script && !in_style {
                    let clean_name = tag_name.trim_end_matches('/');
                    match clean_name {
                        "br" | "/p" | "/div" | "/h1" | "/h2" | "/h3" | "/h4" | "/h5" | "/h6"
                        | "/tr" | "/blockquote" | "/section" | "/article" | "/ul" | "/ol" => {
                            out.push('\n');
                        }
                        "li" => {
                            out.push_str("\n• ");
                        }
                        "/li" => {
                            out.push('\n');
                        }
                        _ => {}
                    }
                }
                tag_buf.clear();
            } else if tag_buf.len() < 2048 {
                tag_buf.push(c);
            }
            continue;
        }

        if c == '<' {
            in_tag = true;
            tag_buf.clear();
            continue;
        }

        if in_script || in_style {
            continue;
        }

        if c == '&' {
            let mut entity = String::new();
            let mut found_semi = false;
            for _ in 0..12 {
                match chars.peek() {
                    Some(&';') => {
                        chars.next();
                        found_semi = true;
                        break;
                    }
                    Some(&next_c) if !next_c.is_whitespace() && next_c != '<' => {
                        entity.push(next_c);
                        chars.next();
                    }
                    _ => break,
                }
            }
            if found_semi {
                if let Some(decoded) = decode_html_entity(&entity) {
                    out.push(decoded);
                    continue;
                }
            }
            out.push('&');
            out.push_str(&entity);
            if found_semi {
                out.push(';');
            }
        } else {
            out.push(c);
        }
    }

    normalize_whitespace(&out)
}

fn decode_html_entity(entity: &str) -> Option<char> {
    if entity.starts_with("#x") || entity.starts_with("#X") {
        return u32::from_str_radix(&entity[2..], 16)
            .ok()
            .and_then(char::from_u32);
    }
    if let Some(num) = entity.strip_prefix('#') {
        return num.parse::<u32>().ok().and_then(char::from_u32);
    }

    match entity.to_ascii_lowercase().as_str() {
        "amp" => Some('&'),
        "lt" => Some('<'),
        "gt" => Some('>'),
        "quot" => Some('"'),
        "apos" => Some('\''),
        "nbsp" => Some(' '),
        "ndash" => Some('–'),
        "mdash" => Some('—'),
        "bull" => Some('•'),
        "rsquo" => Some('’'),
        "lsquo" => Some('‘'),
        "rdquo" => Some('”'),
        "ldquo" => Some('“'),
        "hellip" => Some('…'),
        _ => None,
    }
}

fn normalize_whitespace(raw: &str) -> String {
    let mut lines: Vec<String> = Vec::new();
    let mut last_was_empty = true;

    for line in raw.replace("\r\n", "\n").replace('\r', "\n").lines() {
        let collapsed: String = line.split_whitespace().collect::<Vec<_>>().join(" ");
        if collapsed.is_empty() {
            if !last_was_empty {
                lines.push(String::new());
                last_was_empty = true;
            }
        } else {
            lines.push(collapsed);
            last_was_empty = false;
        }
    }

    while lines.last().is_some_and(|l| l.is_empty()) {
        lines.pop();
    }

    lines.join("\n")
}

fn make_summary(plain: &str) -> String {
    let flattened: String = plain.split_whitespace().collect::<Vec<_>>().join(" ");
    let mut chars = flattened.chars();
    let prefix: String = chars.by_ref().take(260).collect();
    if chars.next().is_none() {
        return prefix;
    }
    if let Some(idx) = prefix.rfind(' ') {
        if idx > 120 {
            return format!("{}...", &prefix[..idx]);
        }
    }
    format!("{prefix}...")
}
