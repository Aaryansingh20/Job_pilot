use axum::{
    extract::{Query, State},
    http::StatusCode,
    Json,
};
use chrono::{DateTime, Duration as ChronoDuration, NaiveDate, NaiveDateTime, Utc};
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{
    cmp::Ordering,
    collections::HashSet,
    time::Duration,
};

use crate::db::{api_error, now_iso, ApiError, AppState};

pub const USER_AGENT: &str = "JobPilot/1.0 (+https://github.com/job-pilot)";
pub const FETCH_TIMEOUT_SECS: u64 = 8;
const MAX_JOBS_PER_SOURCE: usize = 30;
const MAX_FRESHNESS_DAYS: i64 = 45;
const MIN_FRESH_MATCHES_THRESHOLD: usize = 3;
const MAX_DESCRIPTION_CHARS: usize = 8000;

pub fn build_http_client() -> reqwest::Client {
    reqwest::Client::builder()
        .user_agent(USER_AGENT)
        .timeout(Duration::from_secs(FETCH_TIMEOUT_SECS))
        .build()
        .expect("Failed to build HTTP client")
}

#[derive(Debug, Deserialize)]
pub struct JobsQuery {
    #[serde(default)]
    pub q: Option<String>,
    #[serde(default)]
    pub work_mode: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct JobHighlight {
    pub label: String,
    pub value: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JobItem {
    pub id: String,
    pub title: String,
    pub company: String,
    pub location: String,
    pub work_mode: String,
    pub employment_type: String,
    pub experience_level: String,
    pub team: String,
    pub salary_range: String,
    pub posted_at: String,
    pub posted_ago: String,
    pub source: String,
    pub source_url: String,
    pub tags: Vec<String>,
    pub summary: String,
    pub highlights: Vec<JobHighlight>,
    pub responsibilities: Vec<String>,
    pub requirements: Vec<String>,
    pub benefits: Vec<String>,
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
    let now = Utc::now();

    let encoded_q = percent_encode_query(&q);
    let remotive_url = if encoded_q.is_empty() {
        "https://remotive.com/api/remote-jobs?limit=30".to_string()
    } else {
        format!("https://remotive.com/api/remote-jobs?search={encoded_q}")
    };
    let arbeitnow_url = "https://www.arbeitnow.com/api/job-board-api".to_string();
    let jobicy_url = "https://jobicy.com/api/v2/remote-jobs?count=30".to_string();
    let himalayas_url = "https://himalayas.app/jobs/api?limit=30".to_string();
    let remoteok_url = "https://remoteok.com/api".to_string();

    let (remotive_res, arbeitnow_res, jobicy_res, himalayas_res, remoteok_res) = tokio::join!(
        fetch_remotive(&state.http, &remotive_url),
        fetch_arbeitnow(&state.http, &arbeitnow_url),
        fetch_jobicy(&state.http, &jobicy_url),
        fetch_himalayas(&state.http, &himalayas_url),
        fetch_remoteok(&state.http, &remoteok_url),
    );

    let mut live_jobs: Vec<JobItem> = Vec::new();
    let mut sources_queried: Vec<String> = Vec::new();

    for (name, res) in [
        ("Remotive", remotive_res),
        ("Arbeitnow", arbeitnow_res),
        ("Jobicy", jobicy_res),
        ("Himalayas", himalayas_res),
        ("RemoteOK", remoteok_res),
    ] {
        match res {
            Ok(jobs) if !jobs.is_empty() => {
                sources_queried.push(name.to_string());
                live_jobs.extend(jobs);
            }
            Ok(_) => {}
            Err(err) => {
                eprintln!("Scraper source {name} failed: {err}");
            }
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
        let cached = load_cached_jobs(&conn, now)
            .map_err(|e| api_error(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
        (cached, true)
    };

    let filtered = filter_and_rank_jobs(pool_jobs, &q, &work_mode, now);
    let total = filtered.len();

    Ok(Json(JobsResponse {
        jobs: filtered,
        total,
        cached_fallback,
        sources_queried,
    }))
}

async fn fetch_json(client: &reqwest::Client, source: &str, url: &str) -> Result<Value, String> {
    let resp = client
        .get(url)
        .timeout(Duration::from_secs(FETCH_TIMEOUT_SECS))
        .header("User-Agent", USER_AGENT)
        .header("Accept", "application/json")
        .send()
        .await
        .map_err(|e| format!("{source} request failed: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("{source} HTTP {}", resp.status()));
    }

    resp.json::<Value>()
        .await
        .map_err(|e| format!("{source} invalid JSON: {e}"))
}

async fn fetch_remotive(client: &reqwest::Client, url: &str) -> Result<Vec<JobItem>, String> {
    let body = fetch_json(client, "Remotive", url).await?;
    Ok(parse_remotive_body(&body, Utc::now()))
}

async fn fetch_arbeitnow(client: &reqwest::Client, url: &str) -> Result<Vec<JobItem>, String> {
    let body = fetch_json(client, "Arbeitnow", url).await?;
    Ok(parse_arbeitnow_body(&body, Utc::now()))
}

async fn fetch_jobicy(client: &reqwest::Client, url: &str) -> Result<Vec<JobItem>, String> {
    let body = fetch_json(client, "Jobicy", url).await?;
    Ok(parse_jobicy_body(&body, Utc::now()))
}

async fn fetch_himalayas(client: &reqwest::Client, url: &str) -> Result<Vec<JobItem>, String> {
    let body = fetch_json(client, "Himalayas", url).await?;
    Ok(parse_himalayas_body(&body, Utc::now()))
}

async fn fetch_remoteok(client: &reqwest::Client, url: &str) -> Result<Vec<JobItem>, String> {
    let body = fetch_json(client, "RemoteOK", url).await?;
    Ok(parse_remoteok_body(&body, Utc::now()))
}

pub fn parse_remotive_body(body: &Value, now: DateTime<Utc>) -> Vec<JobItem> {
    let Some(arr) = body.get("jobs").and_then(|v| v.as_array()) else {
        return Vec::new();
    };

    let cached_at = now_iso();
    let mut out = Vec::new();

    for item in arr.iter().take(MAX_JOBS_PER_SOURCE) {
        let Some(source_url) = normalize_https_url(&str_field(item, "url")) else {
            continue;
        };
        let raw_id = value_id(item.get("id"));
        let title = strip_html_to_text(&str_field(item, "title"));
        let company = strip_html_to_text(&str_field(item, "company_name"));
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
        let posted_dt = parse_timestamp_utc(item.get("publication_date"));
        let mut tags = string_array_field(item, "tags");
        let category = str_field(item, "category");
        if !category.is_empty() && !tags.iter().any(|t| t.eq_ignore_ascii_case(&category)) {
            tags.insert(0, category.clone());
        }
        tags.truncate(8);

        let employment_raw = str_field(item, "job_type");
        let full_description = clean_description(&str_field(item, "description"));
        let summary = make_summary(&full_description, &title, &company);

        out.push(build_job_item(JobDraft {
            id: format!("remotive-{raw_id}"),
            title,
            company,
            location,
            work_mode,
            employment_hint: employment_raw,
            experience_hint: String::new(),
            team_hint: category,
            salary_range,
            posted_dt,
            source: "Remotive".to_string(),
            source_url,
            tags,
            summary,
            full_description,
            cached_at: cached_at.clone(),
            now,
        }));
    }

    out
}

pub fn parse_arbeitnow_body(body: &Value, now: DateTime<Utc>) -> Vec<JobItem> {
    let Some(arr) = body.get("data").and_then(|v| v.as_array()) else {
        return Vec::new();
    };

    let cached_at = now_iso();
    let mut out = Vec::new();

    for item in arr.iter().take(MAX_JOBS_PER_SOURCE) {
        let Some(source_url) = normalize_https_url(&str_field(item, "url")) else {
            continue;
        };
        let slug = str_field(item, "slug");
        let title = strip_html_to_text(&str_field(item, "title"));
        let company = strip_html_to_text(&str_field(item, "company_name"));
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
        let posted_dt = parse_timestamp_utc(item.get("created_at"));

        let job_types = string_array_field(item, "job_types");
        let employment_hint = job_types.first().cloned().unwrap_or_default();

        let mut tags = string_array_field(item, "tags");
        for jt in job_types {
            if !tags.iter().any(|t| t.eq_ignore_ascii_case(&jt)) {
                tags.push(jt);
            }
        }
        tags.truncate(8);

        let full_description = clean_description(&str_field(item, "description"));
        let summary = make_summary(&full_description, &title, &company);

        let id_part = if slug.is_empty() {
            format!("{}", out.len())
        } else {
            slug
        };

        out.push(build_job_item(JobDraft {
            id: format!("arbeitnow-{id_part}"),
            title,
            company,
            location,
            work_mode,
            employment_hint,
            experience_hint: String::new(),
            team_hint: String::new(),
            salary_range: "Competitive / Not disclosed".to_string(),
            posted_dt,
            source: "Arbeitnow".to_string(),
            source_url,
            tags,
            summary,
            full_description,
            cached_at: cached_at.clone(),
            now,
        }));
    }

    out
}

pub fn parse_jobicy_body(body: &Value, now: DateTime<Utc>) -> Vec<JobItem> {
    let Some(arr) = body.get("jobs").and_then(|v| v.as_array()) else {
        return Vec::new();
    };

    let cached_at = now_iso();
    let mut out = Vec::new();

    for item in arr.iter().take(MAX_JOBS_PER_SOURCE) {
        let Some(source_url) = normalize_https_url(&str_field(item, "url")) else {
            continue;
        };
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
        let salary_range = format_salary_range(
            &str_field(item, "salaryCurrency"),
            item.get("annualSalaryMin").or_else(|| item.get("salaryMin")),
            item.get("annualSalaryMax").or_else(|| item.get("salaryMax")),
            "",
        );
        let posted_dt = parse_timestamp_utc(item.get("pubDate"));

        let job_types = string_array_field(item, "jobType");
        let employment_hint = job_types.first().cloned().unwrap_or_default();

        let mut tags = job_types;
        let mut team_hint = String::new();
        for ind in string_array_field(item, "jobIndustry") {
            let clean_ind = strip_html_to_text(&ind);
            if !clean_ind.is_empty() {
                if team_hint.is_empty() {
                    team_hint = clean_ind.clone();
                }
                if !tags.iter().any(|t| t.eq_ignore_ascii_case(&clean_ind)) {
                    tags.push(clean_ind);
                }
            }
        }
        let job_level = str_field(item, "jobLevel");
        if !job_level.is_empty() && !job_level.eq_ignore_ascii_case("any") {
            tags.push(job_level.clone());
        }
        tags.truncate(8);

        let desc_raw = str_field(item, "jobDescription");
        let excerpt_raw = str_field(item, "jobExcerpt");
        let full_description = if !desc_raw.is_empty() {
            clean_description(&desc_raw)
        } else {
            clean_description(&excerpt_raw)
        };
        let summary = if !excerpt_raw.is_empty() {
            let clean_excerpt = clean_description(&excerpt_raw);
            make_summary(&clean_excerpt, &title, &company)
        } else {
            make_summary(&full_description, &title, &company)
        };

        out.push(build_job_item(JobDraft {
            id: format!("jobicy-{raw_id}"),
            title,
            company,
            location,
            work_mode,
            employment_hint,
            experience_hint: job_level,
            team_hint,
            salary_range,
            posted_dt,
            source: "Jobicy".to_string(),
            source_url,
            tags,
            summary,
            full_description,
            cached_at: cached_at.clone(),
            now,
        }));
    }

    out
}

pub fn parse_himalayas_body(body: &Value, now: DateTime<Utc>) -> Vec<JobItem> {
    let Some(arr) = body.get("jobs").and_then(|v| v.as_array()) else {
        return Vec::new();
    };

    let cached_at = now_iso();
    let mut out = Vec::new();

    for item in arr.iter().take(MAX_JOBS_PER_SOURCE) {
        let Some(source_url) = first_valid_https_url(&[
            str_field(item, "applicationLink"),
            str_field(item, "guid"),
            str_field(item, "url"),
        ]) else {
            continue;
        };

        let title = strip_html_to_text(&str_field(item, "title"));
        let company = strip_html_to_text(&str_field(item, "companyName"));
        if title.is_empty() || company.is_empty() {
            continue;
        }

        let guid = str_field(item, "guid");
        let raw_id = guid
            .trim_end_matches('/')
            .rsplit('/')
            .next()
            .filter(|s| !s.is_empty())
            .map(|s| s.to_string())
            .unwrap_or_else(|| value_id(item.get("id")));

        let locations = string_array_field(item, "locationRestrictions");
        let location = if locations.is_empty() {
            "Remote · Worldwide".to_string()
        } else {
            locations.join(", ")
        };
        let work_mode = infer_work_mode(&title, &location, true);

        let salary_range = format_salary_range(
            &str_field(item, "currency"),
            item.get("minSalary"),
            item.get("maxSalary"),
            &str_field(item, "salaryPeriod"),
        );

        let posted_dt = parse_timestamp_utc(item.get("pubDate"));
        let employment_hint = str_field(item, "employmentType");
        let seniority = string_array_field(item, "seniority");
        let experience_hint = seniority.first().cloned().unwrap_or_default();

        let parent_categories = string_array_field(item, "parentCategories");
        let categories = string_array_field(item, "categories");
        let team_hint = parent_categories
            .first()
            .or_else(|| categories.first())
            .cloned()
            .unwrap_or_default();

        let mut tags: Vec<String> = Vec::new();
        for cat in parent_categories.into_iter().chain(categories.into_iter()) {
            let pretty = cat.replace('-', " ");
            if !pretty.is_empty() && !tags.iter().any(|t| t.eq_ignore_ascii_case(&pretty)) {
                tags.push(pretty);
            }
        }
        for sen in seniority {
            if !tags.iter().any(|t| t.eq_ignore_ascii_case(&sen)) {
                tags.push(sen);
            }
        }
        tags.truncate(8);

        let desc_raw = str_field(item, "description");
        let excerpt_raw = str_field(item, "excerpt");
        let full_description = if !desc_raw.is_empty() {
            clean_description(&desc_raw)
        } else {
            clean_description(&excerpt_raw)
        };
        let summary = if !excerpt_raw.is_empty() && excerpt_raw.len() > 40 {
            make_summary(&clean_description(&excerpt_raw), &title, &company)
        } else {
            make_summary(&full_description, &title, &company)
        };

        out.push(build_job_item(JobDraft {
            id: format!("himalayas-{raw_id}"),
            title,
            company,
            location,
            work_mode,
            employment_hint,
            experience_hint,
            team_hint,
            salary_range,
            posted_dt,
            source: "Himalayas".to_string(),
            source_url,
            tags,
            summary,
            full_description,
            cached_at: cached_at.clone(),
            now,
        }));
    }

    out
}

pub fn parse_remoteok_body(body: &Value, now: DateTime<Utc>) -> Vec<JobItem> {
    let Some(arr) = body.as_array() else {
        return Vec::new();
    };

    let cached_at = now_iso();
    let mut out = Vec::new();

    for item in arr.iter() {
        if out.len() >= MAX_JOBS_PER_SOURCE {
            break;
        }
        // RemoteOK's first array element is a legal/metadata object without position/company.
        let raw_title = {
            let pos = str_field(item, "position");
            if pos.is_empty() {
                str_field(item, "title")
            } else {
                pos
            }
        };
        let company = strip_html_to_text(&str_field(item, "company"));
        let title = strip_html_to_text(&raw_title);
        if title.is_empty() || company.is_empty() {
            continue;
        }

        let Some(source_url) = first_valid_https_url(&[
            str_field(item, "url"),
            str_field(item, "apply_url"),
        ]) else {
            continue;
        };

        let raw_id = {
            let id = value_id(item.get("id"));
            if id.is_empty() {
                str_field(item, "slug")
            } else {
                id
            }
        };

        let location = {
            let loc = str_field(item, "location");
            if loc.is_empty() {
                "Remote · Worldwide".to_string()
            } else {
                loc
            }
        };
        let work_mode = infer_work_mode(&title, &location, true);
        let salary_range = format_salary_range(
            "USD",
            item.get("salary_min").filter(|v| v.as_i64().unwrap_or(0) > 0),
            item.get("salary_max").filter(|v| v.as_i64().unwrap_or(0) > 0),
            "annual",
        );

        let posted_dt = parse_timestamp_utc(item.get("epoch"))
            .or_else(|| parse_timestamp_utc(item.get("date")));

        let mut tags = string_array_field(item, "tags");
        tags.truncate(8);

        let full_description = clean_description(&str_field(item, "description"));
        let summary = make_summary(&full_description, &title, &company);

        out.push(build_job_item(JobDraft {
            id: format!("remoteok-{raw_id}"),
            title,
            company,
            location,
            work_mode,
            employment_hint: String::new(),
            experience_hint: String::new(),
            team_hint: String::new(),
            salary_range,
            posted_dt,
            source: "RemoteOK".to_string(),
            source_url,
            tags,
            summary,
            full_description,
            cached_at: cached_at.clone(),
            now,
        }));
    }

    out
}

struct JobDraft {
    id: String,
    title: String,
    company: String,
    location: String,
    work_mode: String,
    employment_hint: String,
    experience_hint: String,
    team_hint: String,
    salary_range: String,
    posted_dt: Option<DateTime<Utc>>,
    source: String,
    source_url: String,
    tags: Vec<String>,
    summary: String,
    full_description: String,
    cached_at: String,
    now: DateTime<Utc>,
}

fn build_job_item(draft: JobDraft) -> JobItem {
    let posted_at = draft
        .posted_dt
        .map(|dt| dt.to_rfc3339())
        .unwrap_or_default();
    let posted_ago = format_posted_ago(draft.posted_dt, draft.now);
    let employment_type = infer_employment_type(&draft.employment_hint, &draft.title);
    let experience_level =
        infer_experience_level(&draft.experience_hint, &draft.title, &draft.tags);
    let team = infer_team(&draft.team_hint, &draft.title, &draft.tags);
    let (responsibilities, requirements, benefits) =
        extract_job_sections(&draft.full_description);
    let highlights = build_highlights(
        &draft.salary_range,
        &draft.work_mode,
        &draft.location,
        &posted_ago,
        &draft.source,
    );

    JobItem {
        id: draft.id,
        title: draft.title,
        company: draft.company,
        location: draft.location,
        work_mode: draft.work_mode,
        employment_type,
        experience_level,
        team,
        salary_range: draft.salary_range,
        posted_at,
        posted_ago,
        source: draft.source,
        source_url: draft.source_url,
        tags: draft.tags,
        summary: draft.summary,
        highlights,
        responsibilities,
        requirements,
        benefits,
        full_description: draft.full_description,
        cached_at: draft.cached_at,
    }
}

fn build_highlights(
    salary_range: &str,
    work_mode: &str,
    location: &str,
    posted_ago: &str,
    source: &str,
) -> Vec<JobHighlight> {
    vec![
        JobHighlight {
            label: "Compensation".to_string(),
            value: salary_range.to_string(),
        },
        JobHighlight {
            label: "Work Setup".to_string(),
            value: work_mode.to_string(),
        },
        JobHighlight {
            label: "Location".to_string(),
            value: location.to_string(),
        },
        JobHighlight {
            label: "Posted".to_string(),
            value: format!("{posted_ago} · {source}"),
        },
    ]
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

fn load_cached_jobs(conn: &Connection, now: DateTime<Utc>) -> Result<Vec<JobItem>, rusqlite::Error> {
    let mut stmt = conn.prepare(
        "SELECT id, title, company, location, work_mode, salary_range,
                posted_at, source, source_url, tags_json, summary, full_description, cached_at
         FROM jobs_cache
         ORDER BY cached_at DESC
         LIMIT 200",
    )?;

    let rows = stmt.query_map([], |row| {
        let id: String = row.get(0)?;
        let title: String = row.get(1)?;
        let company: String = row.get(2)?;
        let location: String = row.get(3)?;
        let work_mode: String = row.get(4)?;
        let salary_range: String = row.get(5)?;
        let posted_at_raw: String = row.get(6)?;
        let source: String = row.get(7)?;
        let source_url_raw: String = row.get(8)?;
        let tags_json: String = row.get(9)?;
        let summary_raw: String = row.get(10)?;
        let full_desc_raw: String = row.get(11)?;
        let cached_at: String = row.get(12)?;

        let tags: Vec<String> = serde_json::from_str(&tags_json).unwrap_or_default();
        Ok((
            id,
            title,
            company,
            location,
            work_mode,
            salary_range,
            posted_at_raw,
            source,
            source_url_raw,
            tags,
            summary_raw,
            full_desc_raw,
            cached_at,
        ))
    })?;

    let mut out = Vec::new();
    for row in rows {
        let (
            id,
            title,
            company,
            location,
            work_mode,
            salary_range,
            posted_at_raw,
            source,
            source_url_raw,
            tags,
            summary_raw,
            full_desc_raw,
            cached_at,
        ) = row?;

        let Some(source_url) = normalize_https_url(&source_url_raw) else {
            continue;
        };
        let posted_dt = parse_timestamp_str(&posted_at_raw);
        let full_description = clean_description(&full_desc_raw);
        let summary = if summary_raw.trim().is_empty() {
            make_summary(&full_description, &title, &company)
        } else {
            summary_raw
        };

        out.push(build_job_item(JobDraft {
            id,
            title,
            company,
            location,
            work_mode,
            employment_hint: String::new(),
            experience_hint: String::new(),
            team_hint: String::new(),
            salary_range,
            posted_dt,
            source,
            source_url,
            tags,
            summary,
            full_description,
            cached_at,
            now,
        }));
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

pub fn filter_and_rank_jobs(
    jobs: Vec<JobItem>,
    query: &str,
    work_mode: &str,
    now: DateTime<Utc>,
) -> Vec<JobItem> {
    let mode_filter = work_mode.trim().to_ascii_lowercase();
    let filter_by_mode = !mode_filter.is_empty() && mode_filter != "all";

    let q_lower = query.trim().to_ascii_lowercase();
    let terms: Vec<&str> = q_lower
        .split_whitespace()
        .filter(|t| !t.is_empty())
        .collect();

    struct MatchedJob {
        score: i32,
        posted_dt: Option<DateTime<Utc>>,
        is_fresh: bool,
        job: JobItem,
    }

    let max_age = ChronoDuration::days(MAX_FRESHNESS_DAYS);
    let mut matched: Vec<MatchedJob> = Vec::new();

    for mut job in jobs {
        if filter_by_mode && job.work_mode.to_ascii_lowercase() != mode_filter {
            continue;
        }

        let score = if terms.is_empty() {
            0
        } else {
            let title_l = job.title.to_ascii_lowercase();
            let company_l = job.company.to_ascii_lowercase();
            let location_l = job.location.to_ascii_lowercase();
            let tags_l = job.tags.join(" ").to_ascii_lowercase();
            let summary_l = job.summary.to_ascii_lowercase();
            let desc_l = job.full_description.to_ascii_lowercase();

            let mut s = 0i32;
            if title_l.contains(&q_lower) {
                s += 12;
            }
            if company_l.contains(&q_lower) {
                s += 8;
            }
            if summary_l.contains(&q_lower) || desc_l.contains(&q_lower) {
                s += 5;
            }
            for term in &terms {
                if title_l.contains(term) {
                    s += 6;
                }
                if tags_l.contains(term) {
                    s += 5;
                }
                if company_l.contains(term) {
                    s += 4;
                }
                if location_l.contains(term) {
                    s += 3;
                }
                if summary_l.contains(term) {
                    s += 2;
                }
                if desc_l.contains(term) {
                    s += 1;
                }
            }
            if s == 0 {
                continue;
            }
            s
        };

        let posted_dt = parse_timestamp_str(&job.posted_at);
        job.posted_ago = format_posted_ago(posted_dt, now);
        if let Some(h) = job.highlights.iter_mut().find(|h| h.label == "Posted") {
            h.value = format!("{} · {}", job.posted_ago, job.source);
        }
        let is_fresh = posted_dt.is_some_and(|dt| (now - dt) <= max_age);

        matched.push(MatchedJob {
            score,
            posted_dt,
            is_fresh,
            job,
        });
    }

    let fresh_count = matched.iter().filter(|m| m.is_fresh).count();
    let mut selected: Vec<MatchedJob> = if fresh_count >= MIN_FRESH_MATCHES_THRESHOLD {
        matched.into_iter().filter(|m| m.is_fresh).collect()
    } else {
        matched
    };

    // Sort ALL returned jobs strictly newest-first, using relevance score only as a tie-breaker.
    selected.sort_by(|a, b| {
        compare_opt_datetime_desc(a.posted_dt, b.posted_dt)
            .then_with(|| b.score.cmp(&a.score))
            .then_with(|| a.job.title.cmp(&b.job.title))
    });

    selected.into_iter().map(|m| m.job).collect()
}

fn compare_opt_datetime_desc(a: Option<DateTime<Utc>>, b: Option<DateTime<Utc>>) -> Ordering {
    match (a, b) {
        (Some(ta), Some(tb)) => tb.cmp(&ta),
        (Some(_), None) => Ordering::Less,
        (None, Some(_)) => Ordering::Greater,
        (None, None) => Ordering::Equal,
    }
}

pub fn parse_timestamp_utc(val: Option<&Value>) -> Option<DateTime<Utc>> {
    match val {
        Some(Value::Number(n)) => {
            if let Some(ts) = n.as_i64() {
                return unix_epoch_to_utc(ts);
            }
            if let Some(ts_f) = n.as_f64() {
                return unix_epoch_to_utc(ts_f.round() as i64);
            }
            None
        }
        Some(Value::String(s)) => parse_timestamp_str(s),
        _ => None,
    }
}

pub fn parse_timestamp_str(raw: &str) -> Option<DateTime<Utc>> {
    let s = raw.trim();
    if s.is_empty() {
        return None;
    }

    if s.bytes().all(|b| b.is_ascii_digit()) {
        if let Ok(ts) = s.parse::<i64>() {
            return unix_epoch_to_utc(ts);
        }
    }

    if let Ok(dt) = DateTime::parse_from_rfc3339(s) {
        return Some(dt.with_timezone(&Utc));
    }

    if let Ok(dt) = DateTime::parse_from_rfc2822(s) {
        return Some(dt.with_timezone(&Utc));
    }

    for fmt in [
        "%Y-%m-%d %H:%M:%S%.f",
        "%Y-%m-%dT%H:%M:%S%.f",
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%dT%H:%M:%S",
        "%Y-%m-%d %H:%M",
    ] {
        if let Ok(naive) = NaiveDateTime::parse_from_str(s, fmt) {
            return Some(naive.and_utc());
        }
    }

    if let Ok(date) = NaiveDate::parse_from_str(s, "%Y-%m-%d") {
        return date
            .and_hms_opt(12, 0, 0)
            .map(|naive| naive.and_utc());
    }

    None
}

fn unix_epoch_to_utc(ts: i64) -> Option<DateTime<Utc>> {
    if ts <= 0 {
        return None;
    }
    let secs = if ts > 10_000_000_000 {
        ts / 1000
    } else {
        ts
    };
    DateTime::from_timestamp(secs, 0)
}

pub fn format_posted_ago(posted: Option<DateTime<Utc>>, now: DateTime<Utc>) -> String {
    let Some(dt) = posted else {
        return "Recently".to_string();
    };
    let secs = (now - dt).num_seconds().max(0);
    if secs < 60 {
        return "Just now".to_string();
    }
    if secs < 3600 {
        return format!("{}m ago", secs / 60);
    }
    if secs < 86_400 {
        return format!("{}h ago", secs / 3600);
    }
    let days = secs / 86_400;
    if days < 60 {
        return format!("{days}d ago");
    }
    format!("{}mo ago", days / 30)
}

fn infer_work_mode(title: &str, location: &str, remote_flag: bool) -> String {
    let combined = format!("{title} {location}").to_ascii_lowercase();
    if combined.contains("hybrid") {
        "Hybrid".to_string()
    } else if remote_flag
        || combined.contains("remote")
        || combined.contains("anywhere")
        || combined.contains("worldwide")
    {
        "Remote".to_string()
    } else {
        "On-site".to_string()
    }
}

fn infer_employment_type(hint: &str, title: &str) -> String {
    let combined = format!("{hint} {title}").to_ascii_lowercase();
    if combined.contains("part-time") || combined.contains("part time") || combined.contains("part_time") {
        "Part-time".to_string()
    } else if combined.contains("contract") || combined.contains("freelance") || combined.contains("temp") {
        "Contract".to_string()
    } else if combined.contains("intern") {
        "Internship".to_string()
    } else {
        "Full-time".to_string()
    }
}

fn infer_experience_level(hint: &str, title: &str, tags: &[String]) -> String {
    let hint_clean = hint.trim();
    if !hint_clean.is_empty() && !hint_clean.eq_ignore_ascii_case("any") {
        return hint_clean.to_string();
    }
    let combined = format!("{} {}", title, tags.join(" ")).to_ascii_lowercase();
    if combined.contains("principal") || combined.contains("staff") {
        "Staff / Principal".to_string()
    } else if combined.contains("lead") || combined.contains("manager") || combined.contains("head of") || combined.contains("director") {
        "Lead / Management".to_string()
    } else if combined.contains("senior") || combined.contains("sr.") || combined.contains("sr ") {
        "Senior".to_string()
    } else if combined.contains("junior") || combined.contains("jr.") || combined.contains("entry") || combined.contains("intern") {
        "Entry / Junior".to_string()
    } else {
        "Mid–Senior".to_string()
    }
}

fn infer_team(hint: &str, title: &str, tags: &[String]) -> String {
    let hint_clean = hint.trim();
    if !hint_clean.is_empty() {
        return hint_clean.to_string();
    }
    let combined = format!("{} {}", title, tags.join(" ")).to_ascii_lowercase();
    if combined.contains("design") || combined.contains("ux") || combined.contains("ui") {
        "Design".to_string()
    } else if combined.contains("product manager") || combined.contains("product owner") {
        "Product".to_string()
    } else if combined.contains("data") || combined.contains("machine learning") || combined.contains("ai ") {
        "Data & AI".to_string()
    } else if combined.contains("sales") || combined.contains("account executive") || combined.contains("marketing") {
        "Go-To-Market".to_string()
    } else if combined.contains("security") || combined.contains("devops") || combined.contains("sre") {
        "Infrastructure & Security".to_string()
    } else {
        "Engineering".to_string()
    }
}

pub fn normalize_https_url(url: &str) -> Option<String> {
    let trimmed = url.trim();
    let rest = trimmed.strip_prefix("https://")?;
    let host = rest.split(['/', '?', '#']).next().unwrap_or("");
    if host.is_empty() || !host.contains('.') || host.contains(char::is_whitespace) {
        return None;
    }
    Some(trimmed.to_string())
}

fn first_valid_https_url(candidates: &[String]) -> Option<String> {
    candidates.iter().find_map(|c| normalize_https_url(c))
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
        Some(Value::String(s)) if !s.trim().is_empty() => s.trim().to_string(),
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

fn format_salary_range(
    currency: &str,
    min_val: Option<&Value>,
    max_val: Option<&Value>,
    period: &str,
) -> String {
    let parse_amount = |val: Option<&Value>| -> Option<i64> {
        val.and_then(|v| match v {
            Value::Number(n) => n.as_i64().or_else(|| n.as_f64().map(|f| f.round() as i64)),
            Value::String(s) => s.trim().replace(',', "").parse::<i64>().ok(),
            _ => None,
        })
        .filter(|&n| n > 0)
    };

    let min = parse_amount(min_val);
    let max = parse_amount(max_val);

    let prefix = if currency.trim().is_empty() || currency.eq_ignore_ascii_case("USD") {
        "$".to_string()
    } else if currency.eq_ignore_ascii_case("EUR") {
        "€".to_string()
    } else if currency.eq_ignore_ascii_case("GBP") {
        "£".to_string()
    } else {
        format!("{} ", currency.trim().to_ascii_uppercase())
    };

    let suffix = match period.trim().to_ascii_lowercase().as_str() {
        "hourly" | "hour" => "/hr",
        "monthly" | "month" => "/mo",
        _ => "",
    };

    match (min, max) {
        (Some(lo), Some(hi)) if hi > lo => {
            format!("{prefix}{} – {prefix}{}{suffix}", format_num(lo), format_num(hi))
        }
        (Some(lo), _) => format!("From {prefix}{}{suffix}", format_num(lo)),
        (None, Some(hi)) => format!("Up to {prefix}{}{suffix}", format_num(hi)),
        (None, None) => "Competitive / Not disclosed".to_string(),
    }
}

fn format_num(n: i64) -> String {
    let s = n.to_string();
    let bytes = s.as_bytes();
    let mut out = String::with_capacity(s.len() + s.len() / 3);
    for (idx, &b) in bytes.iter().enumerate() {
        if idx > 0 && (bytes.len() - idx) % 3 == 0 {
            out.push(',');
        }
        out.push(b as char);
    }
    out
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
    let first_pass = strip_html_pass(html);
    // Some feeds (like RemoteOK / Jobicy) occasionally double-escape HTML tags (`&lt;p&gt;`).
    if looks_like_escaped_markup(&first_pass) {
        strip_html_pass(&first_pass)
    } else {
        first_pass
    }
}

fn looks_like_escaped_markup(text: &str) -> bool {
    let lower = text.to_ascii_lowercase();
    ["<p>", "</p>", "<br", "<li>", "<ul>", "<div>", "<h2", "<h3", "<strong"]
        .iter()
        .any(|tag| lower.contains(tag))
}

fn strip_html_pass(html: &str) -> String {
    let mut out = String::with_capacity(html.len());
    let mut in_tag = false;
    let mut in_comment = false;
    let mut skip_depth_tag: Option<&'static str> = None;
    let mut tag_buf = String::new();

    let mut chars = html.chars().peekable();
    while let Some(c) = chars.next() {
        if in_comment {
            tag_buf.push(c);
            if tag_buf.ends_with("-->") {
                in_comment = false;
                tag_buf.clear();
            } else if tag_buf.len() > 8192 {
                tag_buf.drain(..4096);
            }
            continue;
        }

        if in_tag {
            if c == '>' {
                in_tag = false;
                let trimmed = tag_buf.trim().to_ascii_lowercase();
                let tag_name = trimmed
                    .split(|ch: char| ch.is_whitespace() || ch == '>')
                    .next()
                    .unwrap_or("")
                    .trim_end_matches('/');

                if let Some(skip_tag) = skip_depth_tag {
                    let closing = format!("/{skip_tag}");
                    if tag_name == closing {
                        skip_depth_tag = None;
                    }
                } else {
                    match tag_name {
                        "script" => skip_depth_tag = Some("script"),
                        "style" => skip_depth_tag = Some("style"),
                        "noscript" => skip_depth_tag = Some("noscript"),
                        "svg" => skip_depth_tag = Some("svg"),
                        "br" | "hr" | "p" | "/p" | "div" | "/div" | "h1" | "/h1" | "h2"
                        | "/h2" | "h3" | "/h3" | "h4" | "/h4" | "h5" | "/h5" | "h6" | "/h6"
                        | "tr" | "/tr" | "blockquote" | "/blockquote" | "section" | "/section"
                        | "article" | "/article" | "header" | "/header" | "footer" | "/footer"
                        | "ul" | "/ul" | "ol" | "/ol" => {
                            out.push('\n');
                        }
                        "li" => {
                            out.push_str("\n• ");
                        }
                        "/li" => {
                            out.push('\n');
                        }
                        "/td" | "/th" => {
                            out.push(' ');
                        }
                        _ => {}
                    }
                }
                tag_buf.clear();
            } else if tag_buf == "!--" {
                in_tag = false;
                in_comment = true;
                tag_buf.push(c);
            } else if tag_buf.len() < 4096 {
                tag_buf.push(c);
            }
            continue;
        }

        if c == '<' {
            if chars
                .peek()
                .is_some_and(|next| next.is_ascii_alphabetic() || matches!(next, '/' | '!' | '?'))
            {
                in_tag = true;
                tag_buf.clear();
                continue;
            }
        }

        if skip_depth_tag.is_some() {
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
        "nbsp" | "ensp" | "emsp" | "thinsp" => Some(' '),
        "ndash" => Some('–'),
        "mdash" => Some('—'),
        "bull" | "middot" => Some('•'),
        "rsquo" | "lsquo" => Some('’'),
        "rdquo" | "ldquo" => Some('”'),
        "hellip" => Some('…'),
        "copy" => Some('©'),
        "reg" => Some('®'),
        "trade" => Some('™'),
        "euro" => Some('€'),
        "pound" => Some('£'),
        "yen" => Some('¥'),
        "rarr" => Some('→'),
        "larr" => Some('←'),
        "check" => Some('✓'),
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
            continue;
        }
        if is_noise_line(&collapsed) {
            continue;
        }
        let normalized_line = normalize_bullet_prefix(&collapsed);
        lines.push(normalized_line);
        last_was_empty = false;
    }

    while lines.last().is_some_and(|l| l.is_empty()) {
        lines.pop();
    }

    lines.join("\n")
}

fn is_noise_line(line: &str) -> bool {
    let lower = line.to_ascii_lowercase();
    lower.contains("please mention the word")
        || lower.contains("when applying to show you read the job post")
        || lower.contains("this is to avoid spam")
        || lower.starts_with("originally posted on himalayas")
        || lower.starts_with("apply now on ")
}

fn normalize_bullet_prefix(line: &str) -> String {
    for prefix in ["- ", "* ", "· ", "– ", "— "] {
        if let Some(rest) = line.strip_prefix(prefix) {
            let trimmed = rest.trim();
            if !trimmed.is_empty() {
                return format!("• {trimmed}");
            }
        }
    }
    line.to_string()
}

pub fn clean_description(raw: &str) -> String {
    let stripped = strip_html_to_text(raw);
    truncate_at_word_boundary(&stripped, MAX_DESCRIPTION_CHARS)
}

fn truncate_at_word_boundary(text: &str, max_chars: usize) -> String {
    let mut iter = text.char_indices();
    if let Some((idx, _)) = iter.nth(max_chars) {
        let slice = &text[..idx];
        let cut = slice
            .rfind('\n')
            .or_else(|| slice.rfind(". "))
            .or_else(|| slice.rfind(' '))
            .filter(|&p| p > max_chars / 2)
            .unwrap_or(idx);
        format!("{}...", text[..cut].trim_end())
    } else {
        text.to_string()
    }
}

fn make_summary(plain: &str, title: &str, company: &str) -> String {
    let mut meaningful_parts: Vec<&str> = Vec::new();
    for line in plain.lines() {
        let t = line.trim().trim_start_matches('•').trim();
        if t.is_empty() {
            continue;
        }
        // Skip short section headers at the very start
        if meaningful_parts.is_empty() && t.len() < 36 && !t.contains('.') {
            continue;
        }
        meaningful_parts.push(t);
        if meaningful_parts.iter().map(|p| p.len()).sum::<usize>() >= 260 {
            break;
        }
    }

    let flattened = if meaningful_parts.is_empty() {
        plain.split_whitespace().collect::<Vec<_>>().join(" ")
    } else {
        meaningful_parts
            .join(" ")
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ")
    };

    if flattened.is_empty() {
        return format!("{title} role at {company}.");
    }

    let mut chars = flattened.chars();
    let prefix: String = chars.by_ref().take(240).collect();
    if chars.next().is_none() {
        return prefix;
    }
    if let Some(idx) = prefix.rfind(' ') {
        if idx > 110 {
            return format!("{}...", &prefix[..idx]);
        }
    }
    format!("{prefix}...")
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum SectionKind {
    Responsibilities,
    Requirements,
    Benefits,
}

pub fn extract_job_sections(plain_text: &str) -> (Vec<String>, Vec<String>, Vec<String>) {
    let mut responsibilities: Vec<String> = Vec::new();
    let mut requirements: Vec<String> = Vec::new();
    let mut benefits: Vec<String> = Vec::new();
    let mut uncategorized_bullets: Vec<String> = Vec::new();

    let mut current: Option<SectionKind> = None;

    for raw_line in plain_text.lines() {
        let line = raw_line.trim();
        if line.is_empty() {
            continue;
        }

        if let Some(kind) = detect_section_heading(line) {
            current = Some(kind);
            continue;
        }

        // A new unrelated short heading ends the previous section
        if is_generic_heading(line) {
            current = None;
            continue;
        }

        let is_bullet = line.starts_with("• ")
            || line.starts_with("- ")
            || line.starts_with("* ")
            || starts_with_numbered_bullet(line);

        let cleaned = clean_bullet_text(line);
        if cleaned.len() < 14 {
            continue;
        }

        match current {
            Some(SectionKind::Responsibilities) => {
                if is_bullet || responsibilities.len() < 6 {
                    push_unique_item(&mut responsibilities, &cleaned, 6);
                }
            }
            Some(SectionKind::Requirements) => {
                if is_bullet || requirements.len() < 6 {
                    push_unique_item(&mut requirements, &cleaned, 6);
                }
            }
            Some(SectionKind::Benefits) => {
                if is_bullet || benefits.len() < 5 {
                    push_unique_item(&mut benefits, &cleaned, 5);
                }
            }
            None => {
                if is_bullet {
                    uncategorized_bullets.push(cleaned);
                }
            }
        }
    }

    // Fallback: classify uncategorized bullets if explicit sections were absent
    if responsibilities.is_empty() || requirements.is_empty() {
        for bullet in uncategorized_bullets {
            let lower = bullet.to_ascii_lowercase();
            if requirements.is_empty() || is_requirement_like(&lower) {
                if is_requirement_like(&lower) {
                    push_unique_item(&mut requirements, &bullet, 6);
                    continue;
                }
            }
            if is_benefit_like(&lower) {
                push_unique_item(&mut benefits, &bullet, 5);
            } else {
                push_unique_item(&mut responsibilities, &bullet, 6);
            }
        }
    }

    // Second fallback: extract concise sentences from prose if still empty
    if responsibilities.is_empty() || requirements.is_empty() {
        for sentence in split_concise_sentences(plain_text) {
            let lower = sentence.to_ascii_lowercase();
            if is_requirement_like(&lower) {
                push_unique_item(&mut requirements, &sentence, 5);
            } else if is_responsibility_like(&lower) {
                push_unique_item(&mut responsibilities, &sentence, 5);
            }
        }
    }

    (responsibilities, requirements, benefits)
}

fn detect_section_heading(line: &str) -> Option<SectionKind> {
    if line.len() > 75 || line.starts_with('•') {
        return None;
    }
    let lower = line
        .trim_end_matches([':', '-', '—'])
        .trim()
        .to_ascii_lowercase();
    if lower.is_empty() {
        return None;
    }

    if [
        "responsibilities",
        "key responsibilities",
        "your responsibilities",
        "what you'll do",
        "what you will do",
        "what you'll be doing",
        "in this role",
        "the role",
        "your role",
        "your mission",
        "day-to-day",
        "duties",
        "tareas principales",
    ]
    .iter()
    .any(|kw| lower.contains(kw))
    {
        return Some(SectionKind::Responsibilities);
    }

    if [
        "requirements",
        "minimum qualifications",
        "qualifications",
        "what you bring",
        "what we're looking for",
        "what we are looking for",
        "who you are",
        "required skills",
        "skills & experience",
        "experience & skills",
        "must have",
        "nice to have",
        "preferred qualifications",
        "requisitos",
    ]
    .iter()
    .any(|kw| lower.contains(kw))
    {
        return Some(SectionKind::Requirements);
    }

    if [
        "benefits",
        "perks",
        "what we offer",
        "compensation & benefits",
        "why join",
        "we offer",
        "que te brindamos",
    ]
    .iter()
    .any(|kw| lower.contains(kw))
    {
        return Some(SectionKind::Benefits);
    }

    None
}

fn is_generic_heading(line: &str) -> bool {
    line.len() <= 45
        && !line.starts_with('•')
        && (line.ends_with(':')
            || (!line.contains('.') && line.split_whitespace().count() <= 5))
}

fn starts_with_numbered_bullet(line: &str) -> bool {
    let mut digits = 0;
    for ch in line.chars() {
        if ch.is_ascii_digit() {
            digits += 1;
        } else {
            return digits > 0 && digits <= 2 && (ch == '.' || ch == ')');
        }
    }
    false
}

fn clean_bullet_text(line: &str) -> String {
    let mut s = line.trim();
    s = s
        .trim_start_matches(['•', '-', '*', '·', '–', '—'])
        .trim();
    if starts_with_numbered_bullet(s) {
        if let Some(pos) = s.find(['.', ')']) {
            s = s[pos + 1..].trim();
        }
    }
    let collapsed: String = s.split_whitespace().collect::<Vec<_>>().join(" ");
    truncate_at_word_boundary(&collapsed, 210)
}

fn push_unique_item(target: &mut Vec<String>, item: &str, max_items: usize) {
    if target.len() >= max_items {
        return;
    }
    let trimmed = item.trim();
    if trimmed.len() < 14 {
        return;
    }
    if target.iter().any(|existing| existing.eq_ignore_ascii_case(trimmed)) {
        return;
    }
    target.push(trimmed.to_string());
}

fn is_requirement_like(lower: &str) -> bool {
    [
        "experience",
        "years",
        "proficient",
        "proficiency",
        "knowledge of",
        "familiarity with",
        "degree",
        "bachelor",
        "master",
        "strong background",
        "expertise",
        "fluent",
        "hands-on",
        "track record",
        "must have",
    ]
    .iter()
    .any(|kw| lower.contains(kw))
}

fn is_responsibility_like(lower: &str) -> bool {
    [
        "you will",
        "you'll",
        "design and build",
        "architect",
        "collaborate with",
        "own the",
        "lead the",
        "develop and maintain",
        "build and scale",
        "work closely with",
    ]
    .iter()
    .any(|kw| lower.contains(kw))
}

fn is_benefit_like(lower: &str) -> bool {
    [
        "health insurance",
        "dental",
        "vision",
        "401k",
        "pto",
        "paid time off",
        "unlimited vacation",
        "equity",
        "stock options",
        "learning budget",
        "stipend",
        "parental leave",
    ]
    .iter()
    .any(|kw| lower.contains(kw))
}

fn split_concise_sentences(plain_text: &str) -> Vec<String> {
    let flat = plain_text.split_whitespace().collect::<Vec<_>>().join(" ");
    flat.split(". ")
        .map(|s| s.trim().trim_end_matches('.'))
        .filter(|s| s.len() >= 30 && s.len() <= 210)
        .map(|s| format!("{s}."))
        .take(20)
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn parses_multiple_timestamp_formats_and_formats_posted_ago() {
        let now = DateTime::parse_from_rfc3339("2026-12-02T22:00:00Z")
            .unwrap()
            .with_timezone(&Utc);

        let rfc3339 = parse_timestamp_str("2026-12-02T21:45:00Z");
        assert_eq!(format_posted_ago(rfc3339, now), "15m ago");

        let space_dt = parse_timestamp_str("2026-12-02 18:00:00");
        assert_eq!(format_posted_ago(space_dt, now), "4h ago");

        let epoch_two_days_ago = now.timestamp() - 2 * 86_400;
        let parsed_epoch = parse_timestamp_utc(Some(&json!(epoch_two_days_ago)));
        assert_eq!(format_posted_ago(parsed_epoch, now), "2d ago");

        let just_now = parse_timestamp_utc(Some(&json!(now.timestamp() - 20)));
        assert_eq!(format_posted_ago(just_now, now), "Just now");
    }

    #[test]
    fn sorts_strictly_newest_first_and_drops_stale_over_45_days() {
        let now = DateTime::parse_from_rfc3339("2026-12-02T22:00:00Z")
            .unwrap()
            .with_timezone(&Utc);

        let make_job = |id: &str, title: &str, days_ago: i64| -> JobItem {
            let dt = now - ChronoDuration::days(days_ago);
            build_job_item(JobDraft {
                id: id.to_string(),
                title: title.to_string(),
                company: "Acme".to_string(),
                location: "Remote".to_string(),
                work_mode: "Remote".to_string(),
                employment_hint: String::new(),
                experience_hint: String::new(),
                team_hint: String::new(),
                salary_range: "$140,000 – $180,000".to_string(),
                posted_dt: Some(dt),
                source: "Test".to_string(),
                source_url: format!("https://example.com/jobs/{id}"),
                tags: vec!["Rust".to_string()],
                summary: "Build Rust systems.".to_string(),
                full_description: "Build Rust systems.".to_string(),
                cached_at: now.to_rfc3339(),
                now,
            })
        };

        let jobs = vec![
            make_job("stale", "Senior Rust Engineer", 60),
            make_job("d10", "Rust Backend Developer", 10),
            make_job("d1", "Platform Engineer (Rust)", 1),
            make_job("d5", "Rust Engineer", 5),
        ];

        // Even though "Senior Rust Engineer" or "Rust Engineer" might score differently on query "Rust",
        // stale > 45 days is dropped (3 fresh matches exist) and order is strictly newest-first.
        let ranked = filter_and_rank_jobs(jobs, "Rust", "All", now);
        let ids: Vec<&str> = ranked.iter().map(|j| j.id.as_str()).collect();
        assert_eq!(ids, vec!["d1", "d5", "d10"]);
        assert_eq!(ranked[0].posted_ago, "1d ago");
    }

    #[test]
    fn keeps_stale_matches_when_fewer_than_three_fresh_exist() {
        let now = DateTime::parse_from_rfc3339("2026-12-02T22:00:00Z")
            .unwrap()
            .with_timezone(&Utc);

        let make_job = |id: &str, days_ago: i64| -> JobItem {
            let dt = now - ChronoDuration::days(days_ago);
            build_job_item(JobDraft {
                id: id.to_string(),
                title: "Rust Engineer".to_string(),
                company: "Acme".to_string(),
                location: "Remote".to_string(),
                work_mode: "Remote".to_string(),
                employment_hint: String::new(),
                experience_hint: String::new(),
                team_hint: String::new(),
                salary_range: "Competitive".to_string(),
                posted_dt: Some(dt),
                source: "Test".to_string(),
                source_url: format!("https://example.com/jobs/{id}"),
                tags: vec![],
                summary: "Rust".to_string(),
                full_description: "Rust".to_string(),
                cached_at: now.to_rfc3339(),
                now,
            })
        };

        let ranked = filter_and_rank_jobs(
            vec![make_job("old", 70), make_job("fresh1", 2)],
            "Rust",
            "All",
            now,
        );
        let ids: Vec<&str> = ranked.iter().map(|j| j.id.as_str()).collect();
        assert_eq!(ids, vec!["fresh1", "old"]);
    }

    #[test]
    fn strips_html_scripts_entities_and_extracts_sections() {
        let html = r#"
            <!-- tracking comment -->
            <script>alert('xss')</script>
            <style>.hidden { display: none; }</style>
            <p>We are building a next-gen cloud platform &amp; developer tools.</p>
            <h3>Responsibilities</h3>
            <ul>
                <li>Design and operate distributed Rust microservices at scale</li>
                <li>Collaborate with product and infrastructure engineers</li>
            </ul>
            <h3>Requirements</h3>
            <ul>
                <li>4+ years of production systems experience in Rust or Go</li>
                <li>Strong knowledge of PostgreSQL, SQLite, and Linux networking</li>
            </ul>
            <h3>Benefits</h3>
            <ul>
                <li>Comprehensive health insurance and annual learning stipend</li>
            </ul>
            <p>Please mention the word PINEAPPLE when applying to show you read the job post.</p>
        "#;

        let cleaned = clean_description(html);
        assert!(!cleaned.contains("alert"));
        assert!(!cleaned.contains("display: none"));
        assert!(!cleaned.contains("tracking comment"));
        assert!(!cleaned.contains("PINEAPPLE"));
        assert!(cleaned.contains("platform & developer tools"));

        let (resp, reqs, bens) = extract_job_sections(&cleaned);
        assert_eq!(resp.len(), 2);
        assert_eq!(reqs.len(), 2);
        assert_eq!(bens.len(), 1);
        assert!(resp[0].contains("distributed Rust microservices"));
        assert!(reqs[0].contains("4+ years"));
    }

    #[test]
    fn parses_himalayas_and_remoteok_feeds_with_https_urls() {
        let now = DateTime::parse_from_rfc3339("2026-12-02T22:00:00Z")
            .unwrap()
            .with_timezone(&Utc);

        let himalayas_json = json!({
            "jobs": [
                {
                    "title": "Senior Backend Engineer",
                    "companyName": "CloudScale",
                    "excerpt": "Build resilient APIs.",
                    "description": "<p>Build resilient APIs.</p><h3>Requirements</h3><ul><li>5+ years Rust experience</li></ul>",
                    "employmentType": "Full Time",
                    "minSalary": 150000,
                    "maxSalary": 190000,
                    "currency": "USD",
                    "salaryPeriod": "annual",
                    "seniority": ["Senior"],
                    "locationRestrictions": ["United States", "Canada"],
                    "categories": ["Backend-Engineering"],
                    "parentCategories": ["Engineering"],
                    "pubDate": now.timestamp() - 3600,
                    "applicationLink": "https://himalayas.app/companies/cloudscale/jobs/senior-backend-engineer",
                    "guid": "https://himalayas.app/companies/cloudscale/jobs/senior-backend-engineer"
                }
            ]
        });

        let h_jobs = parse_himalayas_body(&himalayas_json, now);
        assert_eq!(h_jobs.len(), 1);
        assert_eq!(h_jobs[0].source, "Himalayas");
        assert_eq!(h_jobs[0].posted_ago, "1h ago");
        assert_eq!(h_jobs[0].salary_range, "$150,000 – $190,000");
        assert!(h_jobs[0].source_url.starts_with("https://"));

        let remoteok_json = json!([
            { "legal": "RemoteOK API legal notice", "last_updated": 1796240000 },
            {
                "id": "10999",
                "slug": "remote-staff-rust-engineer",
                "position": "Staff Rust Engineer",
                "company": "RocketLabs",
                "location": "Worldwide",
                "tags": ["rust", "backend"],
                "salary_min": 160000,
                "salary_max": 210000,
                "epoch": now.timestamp() - 1800,
                "url": "https://remoteok.com/remote-jobs/remote-staff-rust-engineer",
                "description": "&lt;p&gt;Lead our core Rust platform.&lt;/p&gt;"
            },
            {
                "id": "10998",
                "position": "Insecure Link Role",
                "company": "HttpOnlyCo",
                "url": "http://example.com/insecure",
                "description": "Should be skipped because not https"
            }
        ]);

        let r_jobs = parse_remoteok_body(&remoteok_json, now);
        assert_eq!(r_jobs.len(), 1);
        assert_eq!(r_jobs[0].title, "Staff Rust Engineer");
        assert_eq!(r_jobs[0].posted_ago, "30m ago");
        assert_eq!(r_jobs[0].full_description, "Lead our core Rust platform.");
    }

    #[tokio::test]
    #[ignore = "hits live external job APIs; run with --ignored"]
    async fn live_scrape_smoke() {
        let client = build_http_client();
        let now = Utc::now();
        let (remotive, arbeitnow, jobicy, himalayas, remoteok) = tokio::join!(
            fetch_remotive(&client, "https://remotive.com/api/remote-jobs?limit=15"),
            fetch_arbeitnow(&client, "https://www.arbeitnow.com/api/job-board-api"),
            fetch_jobicy(&client, "https://jobicy.com/api/v2/remote-jobs?count=15"),
            fetch_himalayas(&client, "https://himalayas.app/jobs/api?limit=15"),
            fetch_remoteok(&client, "https://remoteok.com/api"),
        );

        let mut all = Vec::new();
        for (name, res) in [
            ("Remotive", remotive),
            ("Arbeitnow", arbeitnow),
            ("Jobicy", jobicy),
            ("Himalayas", himalayas),
            ("RemoteOK", remoteok),
        ] {
            match res {
                Ok(jobs) => {
                    println!("{name}: {} jobs", jobs.len());
                    all.extend(jobs);
                }
                Err(err) => println!("{name} error: {err}"),
            }
        }

        let ranked = filter_and_rank_jobs(dedupe_jobs(all), "", "All", now);
        println!("Total ranked live jobs: {}", ranked.len());
        assert!(!ranked.is_empty(), "expected at least one live job");
        for job in ranked.iter().take(5) {
            println!(
                " - [{} | {} | {}] {} @ {} -> {}",
                job.source, job.posted_ago, job.posted_at, job.title, job.company, job.source_url
            );
            assert!(job.source_url.starts_with("https://"));
        }
        // Verify strict newest-first order for dated entries
        let mut prev_ts: Option<DateTime<Utc>> = None;
        for job in &ranked {
            if let Some(ts) = parse_timestamp_str(&job.posted_at) {
                if let Some(prev) = prev_ts {
                    assert!(ts <= prev, "jobs not sorted newest-first");
                }
                prev_ts = Some(ts);
            }
        }
    }
}
