use axum::{
    extract::{RawQuery, State},
    http::StatusCode,
    Json,
};
use std::collections::HashMap;
use chrono::{DateTime, Duration as ChronoDuration, NaiveDate, NaiveDateTime, Utc};
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{
    cmp::Ordering,
    collections::HashSet,
    sync::{Arc, Mutex, OnceLock},
    time::{Duration, Instant},
};

use crate::db::{api_error, internal_db_error, now_iso, ApiError, AppState};

pub const USER_AGENT: &str = "JobPilot/1.0 (+https://github.com/job-pilot)";
pub const LINKEDIN_UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
mod corpus;
pub use corpus::fetch_jobs_for_filters;
pub use corpus::warm_corpus;

pub const FETCH_TIMEOUT_SECS: u64 = 8;
pub(crate) const MAX_FEED_BYTES: usize = 10 * 1024 * 1024;
const MAX_JOBS_PER_SOURCE: usize = 250;
const MAX_ATS_BOARD_JOBS: usize = 200;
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

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct LocationFacet {
    pub label: String,
    pub count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct RelaxedSuggestion {
    pub label: String,
    #[serde(rename = "filterKey")]
    pub filter_key: String,
    #[serde(rename = "filterValue")]
    pub filter_value: String,
    pub count: usize,
}

#[derive(Debug, Clone)]
pub struct PipelineFilters {
    pub q: String,
    pub work_mode: Vec<String>,
    pub location: String,
    pub radius: u32,
    pub include_remote: bool,
    pub date_posted: String,
    pub experience: Vec<String>,
    pub employment_type: Vec<String>,
    pub salary_only: bool,
    pub source: String,
    pub sort: String,
    pub limit: usize,
}

impl Default for PipelineFilters {
    fn default() -> Self {
        Self {
            q: String::new(),
            work_mode: Vec::new(),
            location: String::new(),
            radius: 25,
            include_remote: true,
            date_posted: "any".to_string(),
            experience: Vec::new(),
            employment_type: Vec::new(),
            salary_only: false,
            source: "all".to_string(),
            sort: "relevance".to_string(),
            limit: 500,
        }
    }
}

#[allow(dead_code)]
pub struct PipelineResult {
    pub jobs: Vec<JobItem>,
    pub total: usize,
    pub total_corpus: usize,
    pub locations: Vec<LocationFacet>,
    pub sources_queried: Vec<String>,
    pub fetched_at: String,
    pub relaxed_suggestions: Vec<RelaxedSuggestion>,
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
    pub total_corpus: usize,
    pub locations: Vec<LocationFacet>,
    pub cached_fallback: bool,
    pub sources_queried: Vec<String>,
    pub pipeline: &'static str,
    pub fetched_at: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub relaxed_suggestions: Option<Vec<RelaxedSuggestion>>,
}

fn parse_multi(values: &[String]) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for raw in values {
        for part in raw.split(',') {
            let v = part.trim().to_lowercase();
            if v.is_empty() || v == "all" || v == "any" {
                continue;
            }
            if !out.contains(&v) {
                out.push(v);
            }
        }
    }
    out
}

pub fn filters_from_query(raw_query: Option<String>) -> PipelineFilters {
    let mut params: HashMap<String, Vec<String>> = HashMap::new();
    if let Some(raw) = raw_query {
        for (k, v) in url::form_urlencoded::parse(raw.as_bytes()) {
            params.entry(k.to_string()).or_default().push(v.to_string());
        }
    }
    let first = |key: &str| -> String {
        params
            .get(key)
            .and_then(|v| v.first())
            .map(|s| s.trim().to_string())
            .unwrap_or_default()
    };
    let all = |key: &str| -> Vec<String> { params.get(key).cloned().unwrap_or_default() };

    let q = first("q");
    let location = first("location");
    let loc_lower = location.to_lowercase();
    let is_remote_location = loc_lower == "remote" || loc_lower == "anywhere" || loc_lower == "worldwide";
    let default_include_remote = location.is_empty() || is_remote_location;
    let include_remote = match first("include_remote").to_lowercase().as_str() {
        "true" => true,
        "false" => false,
        _ => default_include_remote,
    };
    let limit = first("limit")
        .parse::<usize>()
        .ok()
        .map(|n| n.clamp(1, 500))
        .unwrap_or(500);
    let source = first("source");
    let sort = first("sort");
    let date_posted = first("date_posted");
    PipelineFilters {
        q,
        work_mode: parse_multi(&all("work_mode")),
        location: if is_remote_location { String::new() } else { location },
        radius: first("radius")
            .parse::<u32>()
            .ok()
            .map(|n| n.min(100))
            .unwrap_or(25),
        include_remote,
        date_posted: if date_posted.is_empty() { "any".to_string() } else { date_posted },
        experience: parse_multi(&all("experience")),
        employment_type: parse_multi(&all("employment_type")),
        salary_only: first("salary_only") == "true",
        source: if source.is_empty() { "all".to_string() } else { source },
        sort: if sort.is_empty() { "newest".to_string() } else { sort },
        limit,
    }
}

#[allow(dead_code)]
async fn fetch_direct_sources(
    client: &reqwest::Client,
    filters: &PipelineFilters,
) -> (Vec<JobItem>, Vec<String>) {
    let q = filters.q.trim();
    let encoded_q = percent_encode_query(q);
    let remotive_url = if encoded_q.is_empty() {
        "https://remotive.com/api/remote-jobs?limit=30".to_string()
    } else {
        format!("https://remotive.com/api/remote-jobs?search={encoded_q}")
    };
    let arbeitnow_url = "https://www.arbeitnow.com/api/job-board-api".to_string();
    let jobicy_url = "https://jobicy.com/api/v2/remote-jobs?count=30".to_string();
    let himalayas_url = "https://himalayas.app/jobs/api?limit=30".to_string();
    let remoteok_url = "https://remoteok.com/api".to_string();

    let (
        remotive_res,
        arbeitnow_res,
        jobicy_res,
        himalayas_res,
        remoteok_res,
        arbeitsagentur_res,
        linkedin_res,
    ) = tokio::join!(
        fetch_remotive(client, &remotive_url),
        fetch_arbeitnow(client, &arbeitnow_url),
        fetch_jobicy(client, &jobicy_url),
        fetch_himalayas(client, &himalayas_url),
        fetch_remoteok(client, &remoteok_url),
        fetch_arbeitsagentur(client, filters),
        fetch_linkedin(client, filters),
    );

    let mut live_jobs: Vec<JobItem> = Vec::new();
    let mut sources_queried: Vec<String> = Vec::new();
    for (name, res) in [
        ("Remotive", remotive_res),
        ("Arbeitnow", arbeitnow_res),
        ("Jobicy", jobicy_res),
        ("Himalayas", himalayas_res),
        ("RemoteOK", remoteok_res),
        ("Arbeitsagentur", arbeitsagentur_res),
        ("LinkedIn", linkedin_res),
    ] {
        match res {
            Ok(jobs) if !jobs.is_empty() => {
                sources_queried.push(name.to_string());
                live_jobs.extend(jobs);
            }
            Ok(_) => {}
            Err(err) => eprintln!("Scraper source {name} failed: {err}"),
        }
    }
    (dedupe_jobs(live_jobs), sources_queried)
}

pub async fn fetch_all_live_jobs(client: &reqwest::Client, q: &str) -> (Arc<Vec<JobItem>>, Vec<String>) {
    let filters = PipelineFilters {
        q: q.to_string(),
        ..PipelineFilters::default()
    };
    fetch_jobs_for_filters(client, &filters).await
}

pub async fn get_jobs(
    State(state): State<AppState>,
    RawQuery(raw_query): RawQuery,
) -> Result<Json<JobsResponse>, ApiError> {
    let filters = filters_from_query(raw_query);
    let now = Utc::now();

    let fetched = corpus::fetch_jobs_for_filters_with_delta(&state.http, &filters).await;
    let mut sources_queried = fetched.sources_queried;

    // Persist newly refreshed corpus or query-specific jobs asynchronously off the Tokio worker
    // thread and prune stale rows older than 7 days.
    if !fetched.to_cache.is_empty() {
        let batches = fetched.to_cache;
        let db = Arc::clone(&state.db);
        let cutoff = (now - ChronoDuration::days(7)).to_rfc3339();
        tokio::task::spawn_blocking(move || {
            if let Ok(conn) = db.lock() {
                for batch in batches {
                    if let Err(err) = cache_jobs(&conn, &batch) {
                        eprintln!("Warning: failed to cache scraped jobs: {err}");
                    }
                }
                let _ = conn.execute(
                    "DELETE FROM jobs_cache WHERE cached_at < ?1",
                    params![cutoff],
                );
            }
        });
    }

    let has_live = !fetched.base.is_empty() || !fetched.extra.is_empty();
    let (cached_li, fallback_cached, cached_fallback) = if has_live {
        let has_live_linkedin = sources_queried.iter().any(|s| s == "LinkedIn");
        let li = if !has_live_linkedin {
            let loaded = {
                let conn = state
                    .db
                    .lock()
                    .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error."))?;
                load_cached_jobs_by_source(&conn, "LinkedIn", now, 500).unwrap_or_default()
            };
            if !loaded.is_empty() {
                let existing_ids: HashSet<&str> = fetched
                    .base
                    .iter()
                    .chain(fetched.extra.iter())
                    .map(|j| j.id.as_str())
                    .collect();
                let unique: Vec<JobItem> = loaded
                    .into_iter()
                    .filter(|j| !existing_ids.contains(j.id.as_str()))
                    .collect();
                if !unique.is_empty() {
                    sources_queried.push("LinkedIn".to_string());
                }
                unique
            } else {
                Vec::new()
            }
        } else {
            Vec::new()
        };
        (li, Vec::new(), false)
    } else {
        let conn = state
            .db
            .lock()
            .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error."))?;
        let cached = load_cached_jobs(&conn, now)
            .map_err(|e| internal_db_error("get_jobs_load_cached", e))?;
        (Vec::new(), cached, true)
    };

    let slices: Vec<&[JobItem]> = if cached_fallback {
        vec![&fallback_cached]
    } else {
        vec![&fetched.base, &fetched.extra, &cached_li]
    };

    let total_corpus: usize = slices.iter().map(|s| s.len()).sum();
    let locations = compute_location_facets_slices(&slices);
    let ranked = rank_and_filter_slices(&slices, &filters, now);
    let relaxed = if ranked.0.is_empty() {
        compute_relaxed_suggestions_slices(&slices, &filters, now)
    } else {
        Vec::new()
    };

    Ok(Json(JobsResponse {
        jobs: ranked.0,
        total: ranked.1,
        total_corpus,
        locations,
        cached_fallback,
        sources_queried,
        pipeline: "multi-source-nlp",
        fetched_at: now_iso(),
        relaxed_suggestions: if relaxed.is_empty() { None } else { Some(relaxed) },
    }))
}

#[allow(dead_code)]
pub fn run_pipeline(
    pool_jobs: Vec<JobItem>,
    filters: &PipelineFilters,
    now: DateTime<Utc>,
) -> PipelineResult {
    let total_corpus = pool_jobs.len();
    let locations = compute_location_facets(&pool_jobs);
    let ranked = rank_and_filter_jobs(&pool_jobs, filters, now);
    let relaxed = if ranked.0.is_empty() {
        compute_relaxed_suggestions(&pool_jobs, filters, now)
    } else {
        Vec::new()
    };
    PipelineResult {
        jobs: ranked.0,
        total: ranked.1,
        total_corpus,
        locations,
        sources_queried: Vec::new(),
        fetched_at: now_iso(),
        relaxed_suggestions: relaxed,
    }
}

fn compute_location_facets_slices(slices: &[&[JobItem]]) -> Vec<LocationFacet> {
    let mut counts: HashMap<String, usize> = HashMap::new();
    for job in slices.iter().flat_map(|s| s.iter()) {
        let raw = job.location.trim();
        if raw.is_empty() || raw.eq_ignore_ascii_case("location not specified") {
            continue;
        }
        let lower = raw.to_lowercase();
        let normalized = if lower == "remote · worldwide"
            || lower == "anywhere"
            || lower == "worldwide"
            || lower == "remote"
        {
            "Remote".to_string()
        } else {
            raw.split(';').next().unwrap_or(raw).trim().to_string()
        };
        if normalized.is_empty() {
            continue;
        }
        *counts.entry(normalized).or_insert(0) += 1;
    }
    let mut list: Vec<LocationFacet> = counts
        .into_iter()
        .map(|(label, count)| LocationFacet { label, count })
        .collect();
    list.sort_by(|a, b| b.count.cmp(&a.count).then_with(|| a.label.cmp(&b.label)));
    list.truncate(20);
    list
}

#[allow(dead_code)]
fn compute_location_facets(jobs: &[JobItem]) -> Vec<LocationFacet> {
    compute_location_facets_slices(&[jobs])
}

pub(crate) async fn read_response_bytes_limited(
    mut resp: reqwest::Response,
    max_bytes: usize,
    source: &str,
) -> Result<Vec<u8>, String> {
    let mut buf: Vec<u8> = Vec::new();
    while let Some(chunk) = resp
        .chunk()
        .await
        .map_err(|e| format!("{source} stream read failed: {}", e.without_url()))?
    {
        if buf.len().saturating_add(chunk.len()) > max_bytes {
            return Err(format!("{source} response exceeded {} MB limit", max_bytes / (1024 * 1024)));
        }
        buf.extend_from_slice(&chunk);
    }
    Ok(buf)
}

async fn fetch_json(client: &reqwest::Client, source: &str, url: &str) -> Result<Value, String> {
    let resp = client
        .get(url)
        .timeout(Duration::from_secs(FETCH_TIMEOUT_SECS))
        .header("User-Agent", USER_AGENT)
        .header("Accept", "application/json")
        .send()
        .await
        .map_err(|e| format!("{source} request failed: {}", e.without_url()))?;

    if !resp.status().is_success() {
        return Err(format!("{source} HTTP {}", resp.status()));
    }

    let bytes = read_response_bytes_limited(resp, MAX_FEED_BYTES, source).await?;
    serde_json::from_slice::<Value>(&bytes)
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

async fn fetch_html(client: &reqwest::Client, source: &str, url: &str, user_agent: &str) -> Result<String, String> {
    let resp = client
        .get(url)
        .timeout(Duration::from_secs(12))
        .header("User-Agent", user_agent)
        .header("Accept", "text/html,application/xhtml+xml")
        .header("Accept-Language", "en-US,en;q=0.9,de;q=0.8")
        .send()
        .await
        .map_err(|e| format!("{source} request failed: {}", e.without_url()))?;

    if !resp.status().is_success() {
        return Err(format!("{source} HTTP {}", resp.status()));
    }
    let bytes = read_response_bytes_limited(resp, MAX_FEED_BYTES, source).await?;
    Ok(String::from_utf8_lossy(&bytes).into_owned())
}

fn verify_date_utc(raw: &str) -> Option<DateTime<Utc>> {
    let trimmed = raw.trim();
    let prefix = trimmed.get(..10)?;
    let date = NaiveDate::parse_from_str(prefix, "%Y-%m-%d").ok()?;
    let naive = date.and_hms_opt(0, 0, 0)?;
    Some(DateTime::from_naive_utc_and_offset(naive, Utc))
}

fn aa_published_days(date_posted: &str) -> u32 {
    match date_posted.trim().to_lowercase().as_str() {
        "24h" | "1d" => 1,
        "7d" | "week" => 7,
        "30d" | "month" => 30,
        _ => 100,
    }
}

fn linkedin_tpr(date_posted: &str) -> &'static str {
    match date_posted.trim().to_lowercase().as_str() {
        "24h" | "1d" => "r86400",
        "7d" | "week" => "r604800",
        _ => "r2592000",
    }
}

fn location_primary_part(location: &str) -> String {
    location
        .split(',')
        .next()
        .unwrap_or("")
        .trim()
        .to_string()
}

fn arbeitsagentur_url(filters: &PipelineFilters, angebotsart: u32, page: u32) -> String {
    let mut params: Vec<String> = Vec::new();
    let q = filters.q.trim();
    if !q.is_empty() {
        params.push(format!("was={}", percent_encode_query(q)));
    }
    let wo = location_primary_part(&filters.location);
    if !wo.is_empty() {
        params.push(format!("wo={}", percent_encode_query(&wo)));
        params.push(format!("umkreis={}", filters.radius.min(100)));
    }
    params.push(format!("angebotsart={angebotsart}"));
    params.push(format!(
        "veroeffentlichtseit={}",
        aa_published_days(&filters.date_posted)
    ));
    let mut arbeitszeit: Vec<&str> = Vec::new();
    if filters
        .employment_type
        .iter()
        .any(|e| e == "full-time" || e == "full time")
    {
        arbeitszeit.push("vz");
    }
    if filters
        .employment_type
        .iter()
        .any(|e| e == "part-time" || e == "part time")
    {
        arbeitszeit.push("tz");
    }
    if !arbeitszeit.is_empty() {
        params.push(format!("arbeitszeit={}", arbeitszeit.join(";")));
    }
    params.push("size=50".to_string());
    params.push(format!("page={page}"));
    format!(
        "https://rest.arbeitsagentur.de/jobboerse/jobsuche-service/pc/v6/jobs?{}",
        params.join("&")
    )
}

async fn fetch_arbeitsagentur_page(
    client: &reqwest::Client,
    filters: &PipelineFilters,
    angebotsart: u32,
    page: u32,
) -> Result<Vec<JobItem>, String> {
    let url = arbeitsagentur_url(filters, angebotsart, page);
    let resp = client
        .get(&url)
        .timeout(Duration::from_secs(12))
        .header("X-API-Key", "jobboerse-jobsuche")
        .header("Accept", "application/json")
        .header("User-Agent", USER_AGENT)
        .send()
        .await
        .map_err(|e| format!("Arbeitsagentur request failed: {}", e.without_url()))?;
    if !resp.status().is_success() {
        return Err(format!("Arbeitsagentur HTTP {}", resp.status()));
    }
    let bytes = read_response_bytes_limited(resp, MAX_FEED_BYTES, "Arbeitsagentur").await?;
    let body = serde_json::from_slice::<Value>(&bytes)
        .map_err(|e| format!("Arbeitsagentur invalid JSON: {e}"))?;
    Ok(parse_arbeitsagentur_body(&body, Utc::now()))
}

async fn fetch_arbeitsagentur(
    client: &reqwest::Client,
    filters: &PipelineFilters,
) -> Result<Vec<JobItem>, String> {
    // Angebotsart 1 = regular jobs, 4 = vocational training, 34 = internship / trainee (Werkstudent).
    let (regular_1, regular_2, training_1, training_2, intern_1, intern_2) = tokio::join!(
        fetch_arbeitsagentur_page(client, filters, 1, 1),
        fetch_arbeitsagentur_page(client, filters, 1, 2),
        fetch_arbeitsagentur_page(client, filters, 4, 1),
        fetch_arbeitsagentur_page(client, filters, 4, 2),
        fetch_arbeitsagentur_page(client, filters, 34, 1),
        fetch_arbeitsagentur_page(client, filters, 34, 2),
    );
    let mut jobs: Vec<JobItem> = Vec::new();
    let mut last_err: Option<String> = None;
    let mut any_ok = false;
    for res in [regular_1, regular_2, training_1, training_2, intern_1, intern_2] {
        match res {
            Ok(found) => {
                any_ok = true;
                jobs.extend(found);
            }
            Err(err) => last_err = Some(err),
        }
    }
    if !any_ok {
        return Err(last_err.unwrap_or_else(|| "Arbeitsagentur request failed".to_string()));
    }
    Ok(jobs)
}

const LINKEDIN_CACHE_TTL_SECS: u64 = 2400;
const LINKEDIN_COOLDOWN_SECS: u64 = 180;
const LINKEDIN_MIN_GAP_MS: u64 = 1500;
const LINKEDIN_MAX_CACHE_ENTRIES: usize = 120;

fn linkedin_cache() -> &'static Mutex<HashMap<String, (Instant, Vec<JobItem>)>> {
    static CACHE: OnceLock<Mutex<HashMap<String, (Instant, Vec<JobItem>)>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

struct LinkedInRateState {
    last_request: Option<Instant>,
    cooldown_until: Option<Instant>,
}

fn linkedin_rate_gate() -> &'static tokio::sync::Mutex<LinkedInRateState> {
    static GATE: OnceLock<tokio::sync::Mutex<LinkedInRateState>> = OnceLock::new();
    GATE.get_or_init(|| {
        tokio::sync::Mutex::new(LinkedInRateState {
            last_request: None,
            cooldown_until: None,
        })
    })
}

fn is_linkedin_rate_limited(err: &str) -> bool {
    err.contains("HTTP 429") || err.contains("HTTP 999") || err.contains("Too Many Requests")
}

async fn fetch_linkedin(
    client: &reqwest::Client,
    filters: &PipelineFilters,
) -> Result<Vec<JobItem>, String> {
    let q = filters.q.trim();
    let mut loc = filters.location.trim().to_string();
    // LinkedIn guest search needs a keyword or a location. Use Germany when the
    // user filtered by the LinkedIn source without typing a query.
    if q.is_empty() && loc.is_empty() {
        loc = "Germany".to_string();
    }
    let loc = loc.as_str();
    let work_mode_key = if filters.work_mode.len() == 1 {
        filters.work_mode[0].to_lowercase()
    } else {
        String::new()
    };
    // Cache by (query, location, single work_mode) and fetch a 30-day window so
    // toggling date_posted filters reuses cached results instead of re-hitting LinkedIn.
    let cache_key = format!(
        "{}|{}|{}",
        q.to_lowercase(),
        loc.to_lowercase(),
        work_mode_key
    );
    if let Ok(guard) = linkedin_cache().lock() {
        if let Some((at, cached)) = guard.get(&cache_key) {
            if at.elapsed() < Duration::from_secs(LINKEDIN_CACHE_TTL_SECS) {
                return Ok(cached.clone());
            }
        }
    }

    let mut params: Vec<String> = Vec::new();
    if !q.is_empty() {
        params.push(format!("keywords={}", percent_encode_query(q)));
    }
    if !loc.is_empty() {
        params.push(format!("location={}", percent_encode_query(loc)));
    }
    params.push(format!("f_TPR={}", linkedin_tpr("30d")));
    if filters.work_mode.len() == 1 {
        let code = match filters.work_mode[0].as_str() {
            "remote" => Some("2"),
            "hybrid" => Some("3"),
            "on-site" | "onsite" | "on site" => Some("1"),
            _ => None,
        };
        if let Some(code) = code {
            params.push(format!("f_WT={code}"));
        }
    }
    params.push("start=0".to_string());
    let url = format!(
        "https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?{}",
        params.join("&")
    );

    // Serialize outgoing LinkedIn calls, respect active 429 cooldowns, and pace requests
    // politely so bursty traffic doesn't trip LinkedIn's IP rate limiter.
    let html_result: Result<String, String> = {
        let mut gate = linkedin_rate_gate().lock().await;

        // Another concurrent caller may have populated the cache while we waited for the gate.
        if let Ok(guard) = linkedin_cache().lock() {
            if let Some((at, cached)) = guard.get(&cache_key) {
                if at.elapsed() < Duration::from_secs(LINKEDIN_CACHE_TTL_SECS) {
                    return Ok(cached.clone());
                }
            }
        }

        let in_cooldown = match gate.cooldown_until {
            Some(until) if Instant::now() < until => true,
            Some(_) => {
                gate.cooldown_until = None;
                false
            }
            None => false,
        };

        if in_cooldown {
            Err("LinkedIn in rate-limit cooldown".to_string())
        } else {
            if let Some(last) = gate.last_request {
                let min_gap = Duration::from_millis(LINKEDIN_MIN_GAP_MS);
                if last.elapsed() < min_gap {
                    tokio::time::sleep(min_gap - last.elapsed()).await;
                }
            }

            let mut out_res: Result<String, String> = Err("LinkedIn fetch skipped".to_string());
            for attempt in 0..2 {
                gate.last_request = Some(Instant::now());
                match fetch_html(client, "LinkedIn", &url, LINKEDIN_UA).await {
                    Ok(html) => {
                        out_res = Ok(html);
                        break;
                    }
                    Err(err) => {
                        if is_linkedin_rate_limited(&err) {
                            gate.cooldown_until =
                                Some(Instant::now() + Duration::from_secs(LINKEDIN_COOLDOWN_SECS));
                            out_res = Err(err);
                            break;
                        }
                        out_res = Err(err);
                        if attempt == 0 {
                            tokio::time::sleep(Duration::from_millis(600)).await;
                        }
                    }
                }
            }
            out_res
        }
    };

    let html = match html_result {
        Ok(html) => html,
        Err(last_err) => {
            // Serve stale in-memory results if available for this query.
            if let Ok(guard) = linkedin_cache().lock() {
                if let Some((_, cached)) = guard.get(&cache_key) {
                    eprintln!("LinkedIn fetch failed ({last_err}); using cached results");
                    return Ok(cached.clone());
                }
            }
            return Err(last_err);
        }
    };
    let mut jobs = parse_linkedin_html(&html, Utc::now());
    // The search already used LinkedIn's workplace filter (f_WT), so the
    // returned jobs match the selected work mode even when the card has no label.
    if filters.work_mode.len() == 1 {
        let label = match filters.work_mode[0].as_str() {
            "remote" => Some("Remote"),
            "hybrid" => Some("Hybrid"),
            "on-site" | "onsite" | "on site" => Some("On-site"),
            _ => None,
        };
        if let Some(label) = label {
            for job in &mut jobs {
                job.work_mode = label.to_string();
                for h in &mut job.highlights {
                    if h.label == "Work Setup" {
                        h.value = label.to_string();
                    }
                }
            }
        }
    }
    if !jobs.is_empty() {
        if let Ok(mut guard) = linkedin_cache().lock() {
            if guard.len() >= LINKEDIN_MAX_CACHE_ENTRIES {
                // Evict oldest 20 entries instead of wiping the whole cache.
                let mut by_age: Vec<(String, Instant)> =
                    guard.iter().map(|(k, (at, _))| (k.clone(), *at)).collect();
                by_age.sort_by_key(|(_, at)| *at);
                for (k, _) in by_age.into_iter().take(20) {
                    guard.remove(&k);
                }
            }
            guard.insert(cache_key, (Instant::now(), jobs.clone()));
        }
    }
    Ok(jobs)
}

pub fn parse_arbeitsagentur_body(body: &Value, now: DateTime<Utc>) -> Vec<JobItem> {
    let Some(arr) = body.get("ergebnisliste").and_then(|v| v.as_array()) else {
        return Vec::new();
    };
    let cached_at = now_iso();
    let mut out = Vec::new();
    for item in arr {
        let title = strip_html_to_text(&str_field(item, "stellenangebotsTitel"));
        let company = strip_html_to_text(&str_field(item, "firma"));
        let title = collapse_ws(&title);
        let company = collapse_ws(&company);
        if title.is_empty() || company.is_empty() {
            continue;
        }
        let mut city = String::new();
        if let Some(locs) = item.get("stellenlokationen").and_then(|v| v.as_array()) {
            for loc in locs {
                let ort = loc
                    .get("adresse")
                    .and_then(|a| a.get("ort"))
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .trim();
                if !ort.is_empty() {
                    city = ort.to_string();
                    break;
                }
            }
        }
        let location = if city.is_empty() {
            "Germany".to_string()
        } else {
            format!("{city}, Germany")
        };
        let reference = str_field(item, "referenznummer");
        let external = str_field(item, "externeURL");
        let source_url = normalize_https_url(&external).unwrap_or_else(|| {
            format!(
                "https://www.arbeitsagentur.de/jobsuche/jobdetail/{}",
                percent_encode_query(reference.trim())
            )
        });
        let posted_dt = item
            .get("datumErsteVeroeffentlichung")
            .and_then(|v| v.as_str())
            .and_then(verify_date_utc)
            .or_else(|| {
                item.get("veroeffentlichungszeitraum")
                    .and_then(|v| v.get("von"))
                    .and_then(|v| v.as_str())
                    .and_then(verify_date_utc)
            });
        let homeoffice = item
            .get("homeofficemoeglich")
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        let work_mode = if homeoffice { "Remote" } else { "On-site" }.to_string();
        let art = str_field(item, "stellenangebotsart").to_uppercase();
        let full_time = item
            .get("arbeitszeitVollzeit")
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        let part_time = [
            "arbeitszeitTeilzeitAbend",
            "arbeitszeitTeilzeitNachmittag",
            "arbeitszeitTeilzeitVormittag",
            "arbeitszeitTeilzeitFlexibel",
        ]
        .iter()
        .any(|k| item.get(*k).and_then(|v| v.as_bool()).unwrap_or(false))
            || item
                .get("istGeringfuegigeBeschaeftigung")
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
        let mut employment_hint = String::new();
        if art.contains("PRAKTIKUM") || art.contains("AUSBILDUNG") {
            employment_hint.push_str("intern ");
        }
        if full_time && !part_time {
            employment_hint.push_str("full-time ");
        } else if part_time {
            employment_hint.push_str("part-time ");
        }
        let mut tags: Vec<String> = Vec::new();
        let hauptberuf = str_field(item, "hauptberuf");
        if !hauptberuf.trim().is_empty() {
            tags.push(hauptberuf.trim().to_string());
        }
        for beruf in string_array_field(item, "alleBerufe") {
            if !tags.iter().any(|t| t.eq_ignore_ascii_case(&beruf)) {
                tags.push(beruf);
            }
        }
        tags.truncate(8);
        let description = if tags.is_empty() {
            format!("{title} at {company} in {location}.")
        } else {
            format!(
                "{title} at {company} in {location}. Beruf: {}.",
                tags.join(", ")
            )
        };
        let summary = make_summary(&description, &title, &company);
        let id_part = if reference.trim().is_empty() {
            format!("{}-{}", out.len(), title.len())
        } else {
            reference.trim().to_string()
        };
        out.push(build_job_item(JobDraft {
            id: format!("arbeitsagentur-{id_part}"),
            title,
            company,
            location,
            work_mode,
            employment_hint,
            experience_hint: String::new(),
            team_hint: String::new(),
            salary_range: "Not provided by company".to_string(),
            posted_dt,
            source: "Arbeitsagentur".to_string(),
            source_url,
            tags,
            summary,
            full_description: description,
            cached_at: cached_at.clone(),
            now,
        }));
    }
    out
}

fn collapse_ws(input: &str) -> String {
    input.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn html_after_class(html: &str, marker: &str, closing: &str) -> Option<String> {
    let pos = html.find(marker)?;
    let rest = &html[pos + marker.len()..];
    let open_end = rest.find('>')? + 1;
    let rest = &rest[open_end..];
    let end = rest.find(closing)?;
    Some(collapse_ws(&strip_html_to_text(&rest[..end])))
}

pub fn parse_linkedin_html(html: &str, now: DateTime<Utc>) -> Vec<JobItem> {
    let cached_at = now_iso();
    let mut out = Vec::new();
    static URN_RE: OnceLock<regex::Regex> = OnceLock::new();
    static TIME_RE: OnceLock<regex::Regex> = OnceLock::new();
    let urn_re = URN_RE.get_or_init(|| regex::Regex::new(r#"urn:li:jobPosting:(\d+)"#).unwrap());
    let time_re = TIME_RE.get_or_init(|| regex::Regex::new(r#"datetime="(\d{4}-\d{2}-\d{2})""#).unwrap());
    for chunk in html.split("<li").skip(1).take(30) {
        let Some(caps) = urn_re.captures(chunk) else {
            continue;
        };
        let job_id = caps
            .get(1)
            .map(|m| m.as_str().to_string())
            .unwrap_or_default();
        if job_id.is_empty() {
            continue;
        }
        let title = html_after_class(chunk, "base-search-card__title", "</h3>").unwrap_or_default();
        let company = html_after_class(chunk, "base-search-card__subtitle", "</h4>").unwrap_or_default();
        let location = html_after_class(chunk, "job-search-card__location", "</span>")
            .unwrap_or_default();
        if title.is_empty() || company.is_empty() {
            continue;
        }
        let location = if location.is_empty() {
            "Not specified".to_string()
        } else {
            location
        };
        let posted_dt = time_re
            .captures(chunk)
            .and_then(|c| c.get(1))
            .and_then(|m| verify_date_utc(m.as_str()));
        let source_url = format!("https://www.linkedin.com/jobs/view/{job_id}/");
        let employment_hint = if title.to_lowercase().contains("werkstudent") {
            "intern".to_string()
        } else {
            String::new()
        };
        let description = format!(
            "{title} at {company} in {location}. See the full job description on LinkedIn."
        );
        let summary = make_summary(&description, &title, &company);
        out.push(build_job_item(JobDraft {
            id: format!("linkedin-{job_id}"),
            title,
            company,
            location: location.clone(),
            work_mode: infer_work_mode("", &location, false),
            employment_hint,
            experience_hint: String::new(),
            team_hint: String::new(),
            salary_range: "Not provided by company".to_string(),
            posted_dt,
            source: "LinkedIn".to_string(),
            source_url,
            tags: vec![],
            summary,
            full_description: description,
            cached_at: cached_at.clone(),
            now,
        }));
    }
    out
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
                "Not provided by company".to_string()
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

    for item in arr.iter().take(1500) {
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
            salary_range: "Not provided by company".to_string(),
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
    let tx = conn.unchecked_transaction()?;
    {
        let mut stmt = tx.prepare(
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
    }
    tx.commit()
}

fn load_cached_jobs_by_source(
    conn: &Connection,
    source_filter: &str,
    now: DateTime<Utc>,
    limit: usize,
) -> Result<Vec<JobItem>, rusqlite::Error> {
    let mut stmt = conn.prepare(
        "SELECT id, title, company, location, work_mode, salary_range,
                posted_at, source, source_url, tags_json, summary, full_description, cached_at
         FROM jobs_cache
         WHERE source = ?1
         ORDER BY cached_at DESC
         LIMIT ?2",
    )?;

    let rows = stmt.query_map(params![source_filter, limit as i64], |row| {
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

fn load_cached_jobs(conn: &Connection, now: DateTime<Utc>) -> Result<Vec<JobItem>, rusqlite::Error> {
    let mut stmt = conn.prepare(
        "SELECT id, title, company, location, work_mode, salary_range,
                posted_at, source, source_url, tags_json, summary, full_description, cached_at
         FROM jobs_cache
         ORDER BY cached_at DESC
         LIMIT 20000",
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
            "{}::{}::{}",
            job.title.trim().to_ascii_lowercase(),
            job.company.trim().to_ascii_lowercase(),
            job.location.trim().to_ascii_lowercase()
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

#[allow(dead_code)]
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

#[allow(dead_code)]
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
    if combined.contains("werkstudent")
        || combined.contains("working student")
        || combined.contains("studentische")
    {
        "Internship".to_string()
    } else if combined.contains("part-time")
        || combined.contains("part time")
        || combined.contains("part_time")
        || combined.contains("parttime")
    {
        "Part-time".to_string()
    } else if combined.contains("contract") || combined.contains("freelance") || combined.contains("temp") {
        "Contract".to_string()
    } else if combined.contains("intern") {
        "Internship".to_string()
    } else if combined.contains("full-time")
        || combined.contains("full time")
        || combined.contains("full_time")
        || combined.contains("fulltime")
    {
        "Full-time".to_string()
    } else {
        "Not specified".to_string()
    }
}

fn infer_experience_level(hint: &str, title: &str, tags: &[String]) -> String {
    let hint_clean = hint.trim();
    if !hint_clean.is_empty() && !hint_clean.eq_ignore_ascii_case("any") {
        return hint_clean.to_string();
    }
    let combined = format!("{} {}", title, tags.join(" ")).to_ascii_lowercase();
    if combined.contains("werkstudent") || combined.contains("working student") {
        return "Entry / Junior".to_string();
    }
    if combined.contains("principal") || combined.contains("staff") {
        "Staff / Principal".to_string()
    } else if combined.contains("lead") || combined.contains("manager") || combined.contains("head of") || combined.contains("director") {
        "Lead / Management".to_string()
    } else if combined.contains("senior") || combined.contains("sr.") || combined.contains("sr ") {
        "Senior".to_string()
    } else if combined.contains("junior") || combined.contains("jr.") || combined.contains("entry") || combined.contains("intern") {
        "Entry / Junior".to_string()
    } else {
        "Not specified".to_string()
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
        "Not specified".to_string()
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
        (None, None) => "Not provided by company".to_string(),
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

fn make_summary(plain: &str, _title: &str, _company: &str) -> String {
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
        return String::new();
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

    // Fallback: classify uncategorized bullets only when they clearly match real patterns
    if responsibilities.is_empty() || requirements.is_empty() {
        for bullet in uncategorized_bullets {
            let lower = bullet.to_ascii_lowercase();
            if is_requirement_like(&lower) {
                push_unique_item(&mut requirements, &bullet, 6);
            } else if is_benefit_like(&lower) {
                push_unique_item(&mut benefits, &bullet, 5);
            } else if is_responsibility_like(&lower) {
                push_unique_item(&mut responsibilities, &bullet, 6);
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

const GENERIC_ROLE_TOKENS: [&str; 21] = [
    "engineer", "engineering", "developer", "developing", "programmer", "designer",
    "manager", "lead", "architect", "specialist", "analyst", "consultant", "coordinator",
    "intern", "internship", "senior", "junior", "staff", "principal", "mid", "software",
];

fn contains_word_boundary(haystack: &str, term: &str) -> bool {
    if term.is_empty() {
        return false;
    }
    let bytes = haystack.as_bytes();
    let mut start = 0usize;
    while let Some(pos) = haystack[start..].find(term) {
        let idx = start + pos;
        let end = idx + term.len();
        let before_ok = idx == 0 || !(bytes[idx - 1].is_ascii_alphanumeric() || bytes[idx - 1] == b'_');
        let after_ok = end >= bytes.len() || !(bytes[end].is_ascii_alphanumeric() || bytes[end] == b'_');
        if before_ok && after_ok {
            return true;
        }
        start = idx + term.chars().next().map(|c| c.len_utf8()).unwrap_or(1);
        if start >= haystack.len() {
            break;
        }
    }
    false
}

fn extract_salary_numeric(salary_range: &str) -> f64 {
    let lower = salary_range.to_lowercase();
    if lower.trim().is_empty() || lower.contains("not provided") {
        return 0.0;
    }
    let mut best = 0.0f64;
    let mut current = String::new();
    for ch in salary_range.chars() {
        if ch.is_ascii_digit() || ch == ',' || ch == '.' {
            current.push(ch);
        } else {
            if let Ok(v) = current.replace(',', "").parse::<f64>() {
                if v > best {
                    best = v;
                }
            }
            current.clear();
        }
    }
    if let Ok(v) = current.replace(',', "").parse::<f64>() {
        if v > best {
            best = v;
        }
    }
    best
}

fn matches_single_experience(combined: &str, exp: &str) -> bool {
    match exp {
        "entry" => ["entry", "junior", "intern", "jr.", "graduate"].iter().any(|t| combined.contains(t)),
        "mid" => combined.contains("mid") || combined.contains("intermediate") || contains_word_boundary(combined, "ii"),
        "senior" => ["senior", "sr.", "sr ", "staff", "principal"].iter().any(|t| combined.contains(t)),
        "lead" => ["lead", "manager", "management", "head of", "director", "vp", "principal"].iter().any(|t| combined.contains(t)),
        other => combined.contains(other),
    }
}

fn matches_single_employment_type(val: &str, emp: &str) -> bool {
    match emp {
        "full-time" | "full time" => val.contains("full-time") || val.contains("full time"),
        "part-time" | "part time" => val.contains("part-time") || val.contains("part time"),
        "contract" => val.contains("contract") || val.contains("freelance"),
        "internship" | "intern" => val.contains("intern"),
        other => val.contains(other),
    }
}

fn matches_date_posted(posted: Option<DateTime<Utc>>, date_posted: &str, now: DateTime<Utc>) -> bool {
    let d = date_posted.trim().to_lowercase();
    if d.is_empty() || d == "any" || d == "all" {
        return true;
    }
    let Some(dt) = posted else {
        return false;
    };
    let age_secs = (now - dt).num_seconds().max(0);
    match d.as_str() {
        "24h" | "1d" => age_secs <= 86_400,
        "7d" | "week" => age_secs <= 7 * 86_400,
        "30d" | "month" => age_secs <= 30 * 86_400,
        _ => true,
    }
}

fn fold_location(input: &str) -> String {
    let lowered = input.to_lowercase();
    let mut out = String::with_capacity(lowered.len());
    for ch in lowered.chars() {
        match ch {
            'ä' => out.push('a'),
            'ö' => out.push('o'),
            'ü' => out.push('u'),
            'ß' => out.push_str("ss"),
            'é' | 'è' | 'ê' | 'ë' => out.push('e'),
            'á' | 'à' | 'â' | 'ã' => out.push('a'),
            'í' | 'ì' | 'î' | 'ï' => out.push('i'),
            'ó' | 'ò' | 'ô' | 'õ' => out.push('o'),
            'ú' | 'ù' | 'û' => out.push('u'),
            'ç' => out.push('c'),
            'ñ' => out.push('n'),
            _ => out.push(ch),
        }
    }
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn contains_location_term(haystack_folded: &str, term_folded: &str) -> bool {
    let term = term_folded.trim();
    if term.is_empty() || haystack_folded.is_empty() {
        return false;
    }
    let hay = haystack_folded;
    let mut start = 0usize;
    while start < hay.len() {
        let Some(pos) = hay[start..].find(term) else {
            break;
        };
        let idx = start + pos;
        let before_ok = {
            let mut chars = hay[..idx].chars().rev();
            match chars.next() {
                None => true,
                Some('-') => !chars.next().map(|c| c.is_alphanumeric()).unwrap_or(false),
                Some(c) => !c.is_alphanumeric(),
            }
        };
        let after_idx = idx + term.len();
        let after_ok = {
            let mut chars = hay[after_idx..].chars();
            match chars.next() {
                None => true,
                Some('-') => !chars.next().map(|c| c.is_alphanumeric()).unwrap_or(false),
                Some(c) => !c.is_alphanumeric(),
            }
        };
        if before_ok && after_ok {
            return true;
        }
        start = idx + term.chars().next().map(|c| c.len_utf8()).unwrap_or(1);
    }
    false
}

const LOCATION_ALIAS_GROUPS: &[&[&str]] = &[
    &["germany", "deutschland", "de"],
    &["saxony", "sachsen"],
    &["bavaria", "bayern"],
    &["hesse", "hessen"],
    &["thuringia", "thuringen"],
    &["lower saxony", "niedersachsen"],
    &["north rhine-westphalia", "nordrhein-westfalen"],
    &["baden-wurttemberg", "baden-wuerttemberg"],
    &["munich", "munchen", "muenchen"],
    &["cologne", "koln", "koeln"],
    &["dusseldorf", "duesseldorf"],
    &["nuremberg", "nurnberg", "nuernberg"],
    &["vienna", "wien"],
    &["zurich", "zuerich"],
    &["frankfurt", "frankfurt am main"],
    &["uk", "united kingdom", "england", "great britain", "britain", "gb"],
    &["usa", "united states", "u.s.", "u.s.a.", "us", "america"],
    &["netherlands", "holland", "nederland", "nl"],
    &["uae", "united arab emirates", "ae"],
    &["czech republic", "czechia", "cz"],
    &["south korea", "korea", "republic of korea", "kr"],
    &["switzerland", "schweiz", "suisse", "ch"],
    &["austria", "osterreich", "at"],
    &["prague", "praha"],
    &["warsaw", "warszawa"],
    &["copenhagen", "kobenhavn"],
    &["brussels", "brussel", "bruxelles"],
    &["rome", "roma"],
    &["milan", "milano"],
    &["geneva", "geneve"],
];

fn location_aliases(term: &str) -> Vec<String> {
    let folded = fold_location(term);
    if folded.is_empty() {
        return Vec::new();
    }
    let mut out = vec![folded.clone()];
    for group in LOCATION_ALIAS_GROUPS {
        if group.iter().any(|alias| *alias == folded) {
            for alias in group.iter() {
                let alias_s = alias.to_string();
                if !out.contains(&alias_s) {
                    out.push(alias_s);
                }
            }
        }
    }
    out
}

fn term_matches_location(haystack_folded: &str, term: &str) -> bool {
    location_aliases(term)
        .iter()
        .any(|alias| contains_location_term(haystack_folded, alias))
}

fn is_country_like(term: &str) -> bool {
    let folded = fold_location(term);
    matches!(
        folded.as_str(),
        "germany"
            | "deutschland"
            | "de"
            | "usa"
            | "united states"
            | "u.s."
            | "u.s.a."
            | "us"
            | "america"
            | "uk"
            | "united kingdom"
            | "england"
            | "great britain"
            | "britain"
            | "gb"
            | "netherlands"
            | "holland"
            | "nederland"
            | "nl"
            | "uae"
            | "united arab emirates"
            | "ae"
            | "switzerland"
            | "schweiz"
            | "suisse"
            | "ch"
            | "austria"
            | "osterreich"
            | "at"
            | "czech republic"
            | "czechia"
            | "cz"
            | "south korea"
            | "korea"
            | "republic of korea"
            | "kr"
            | "india"
            | "japan"
            | "china"
            | "france"
            | "canada"
            | "australia"
            | "ireland"
            | "spain"
            | "italy"
            | "poland"
            | "sweden"
            | "denmark"
            | "norway"
            | "finland"
            | "belgium"
            | "brazil"
            | "mexico"
            | "turkey"
    )
}

fn is_worldwide_remote_location(job: &JobItem) -> bool {
    if job.work_mode.to_lowercase() != "remote" {
        return false;
    }
    let loc = fold_location(&job.location);
    if loc.is_empty() || loc == "location not specified" {
        return true;
    }
    let trimmed = loc.trim_matches(|c: char| {
        c.is_whitespace() || matches!(c, ',' | '·' | '-' | '—' | '|' | '/')
    });
    if trimmed == "remote" {
        return true;
    }
    ["worldwide", "anywhere", "global", "work from anywhere", "international"]
        .iter()
        .any(|term| contains_location_term(&loc, term))
}

fn location_boost(job: &JobItem, parts: &[String], include_remote: bool) -> Option<f64> {
    if parts.is_empty() {
        return Some(0.0);
    }
    let jloc = fold_location(&job.location);
    let primary = parts.first().map(|s| s.as_str()).unwrap_or("");
    if primary.is_empty() {
        return Some(0.0);
    }
    if term_matches_location(&jloc, primary) {
        return Some(1.0);
    }
    // A region or state in the query can match even when the city name is not in
    // the job location (for example "Dresden, Saxony" and a job in Leipzig).
    for part in parts.iter().skip(1) {
        if is_country_like(part) {
            continue;
        }
        if term_matches_location(&jloc, part) {
            return Some(0.7);
        }
    }
    if include_remote && is_worldwide_remote_location(job) {
        return Some(0.6);
    }
    None
}

struct RankedJob<'a> {
    job: &'a JobItem,
    posted: Option<DateTime<Utc>>,
    salary: f64,
    relevance: f64,
    loc_boost: f64,
    freshness: f64,
}

fn tokenize_query(text: &str) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    let mut cur = String::new();
    for ch in text.to_lowercase().chars() {
        if ch.is_alphanumeric() || ch == '+' || ch == '#' || ch == '.' {
            cur.push(ch);
        } else if !cur.is_empty() {
            out.push(std::mem::take(&mut cur));
        }
    }
    if !cur.is_empty() {
        out.push(cur);
    }
    let mut seen = HashSet::new();
    out.into_iter().filter(|t| seen.insert(t.clone())).collect()
}

fn synonyms_for(token: &str) -> &'static [&'static str] {
    match token {
        "developer" | "dev" => &["engineer", "swe", "programmer", "entwickler"],
        "engineer" => &["developer", "swe", "programmer", "entwickler"],
        "swe" => &["software engineer", "software developer", "developer", "engineer"],
        "frontend" | "front-end" => &["front end", "react", "ui"],
        "backend" | "back-end" => &["back end", "server-side"],
        "fullstack" | "full-stack" => &["full stack"],
        "devops" => &["sre", "site reliability", "platform engineer", "infrastructure"],
        "ml" | "ai" => &["machine learning", "artificial intelligence", "data scientist"],
        "qa" => &["quality assurance", "test engineer", "sdet", "testing"],
        "pm" => &["product manager", "project manager"],
        "ux" => &["user experience", "product designer", "ui/ux"],
        _ => &[],
    }
}

fn refresh_posted_ago(job: &mut JobItem, posted: Option<DateTime<Utc>>, now: DateTime<Utc>) {
    let posted_ago = format_posted_ago(posted, now);
    job.posted_ago = posted_ago.clone();
    if let Some(h) = job.highlights.iter_mut().find(|h| h.label == "Posted") {
        h.value = format!("{} · {}", posted_ago, job.source);
    }
}

pub fn rank_and_filter_jobs(
    jobs: &[JobItem],
    filters: &PipelineFilters,
    now: DateTime<Utc>,
) -> (Vec<JobItem>, usize) {
    rank_and_filter_slices(&[jobs], filters, now)
}

pub fn rank_and_filter_slices(
    slices: &[&[JobItem]],
    filters: &PipelineFilters,
    now: DateTime<Utc>,
) -> (Vec<JobItem>, usize) {
    let mode_values = &filters.work_mode;
    let loc_lower = filters.location.trim().to_lowercase();
    let loc_parts: Vec<String> = loc_lower
        .split(',')
        .map(|p| fold_location(p))
        .filter(|p| !p.is_empty())
        .collect();
    let source_lower = filters.source.trim().to_lowercase();
    let filter_by_source = !source_lower.is_empty() && source_lower != "all";

    let mut filtered: Vec<RankedJob<'_>> = Vec::new();
    for job in slices.iter().flat_map(|s| s.iter()) {
        if !mode_values.is_empty() && !mode_values.contains(&job.work_mode.to_lowercase()) {
            continue;
        }
        let posted = parse_timestamp_str(&job.posted_at);
        if !matches_date_posted(posted, &filters.date_posted, now) {
            continue;
        }
        if !filters.experience.is_empty() {
            let combined = format!("{} {}", job.experience_level, job.title).to_lowercase();
            if !filters.experience.iter().any(|e| matches_single_experience(&combined, e)) {
                continue;
            }
        }
        if !filters.employment_type.is_empty() {
            let val = job.employment_type.to_lowercase();
            if !filters.employment_type.iter().any(|e| matches_single_employment_type(&val, e)) {
                continue;
            }
        }
        let salary = extract_salary_numeric(&job.salary_range);
        if filters.salary_only && salary <= 0.0 && job.salary_range == "Not provided by company" {
            continue;
        }
        if filter_by_source {
            let src = job.source.to_lowercase();
            if src != source_lower && !src.contains(&source_lower) {
                continue;
            }
        }
        let Some(loc_boost) = location_boost(&job, &loc_parts, filters.include_remote) else {
            continue;
        };
        let age_days = posted
            .map(|dt| ((now - dt).num_seconds().max(0) as f64) / 86_400.0)
            .unwrap_or(30.0);
        let freshness = 1.0 / (1.0 + age_days / 7.0);
        filtered.push(RankedJob {
            job,
            posted,
            salary,
            relevance: 0.0,
            loc_boost,
            freshness,
        });
    }

    let q_lower = filters.q.trim().to_lowercase();
    let query_tokens = tokenize_query(&q_lower);
    let sort_mode = filters.sort.trim().to_lowercase();

    if query_tokens.is_empty() {
        filtered.sort_by(|a, b| {
            if sort_mode == "salary" {
                let ord = b.salary.partial_cmp(&a.salary).unwrap_or(Ordering::Equal);
                if ord != Ordering::Equal {
                    return ord;
                }
            }
            if sort_mode != "newest" {
                let ord = b.loc_boost.partial_cmp(&a.loc_boost).unwrap_or(Ordering::Equal);
                if ord != Ordering::Equal {
                    return ord;
                }
            }
            match (a.posted, b.posted) {
                (Some(ta), Some(tb)) if ta != tb => return tb.cmp(&ta),
                (Some(_), None) => return Ordering::Less,
                (None, Some(_)) => return Ordering::Greater,
                _ => {}
            }
            let ord = b.loc_boost.partial_cmp(&a.loc_boost).unwrap_or(Ordering::Equal);
            if ord != Ordering::Equal {
                return ord;
            }
            a.job.title.cmp(&b.job.title)
        });
        let total = filtered.len();
        let jobs = filtered
            .into_iter()
            .take(filters.limit)
            .map(|r| {
                let mut cloned = r.job.clone();
                refresh_posted_ago(&mut cloned, r.posted, now);
                cloned
            })
            .collect();
        return (jobs, total);
    }

    let specialty_tokens: Vec<&String> = query_tokens
        .iter()
        .filter(|t| !GENERIC_ROLE_TOKENS.contains(&t.as_str()))
        .collect();
    let synonym_terms: Vec<(String, String)> = query_tokens
        .iter()
        .flat_map(|t| synonyms_for(t).iter().map(move |s| (s.to_string(), t.clone())))
        .filter(|(s, _)| !query_tokens.contains(s))
        .collect();

    let mut scored: Vec<RankedJob<'_>> = Vec::new();
    for mut item in filtered {
        let title_l = item.job.title.to_lowercase();
        let tags_l = item.job.tags.join(" ").to_lowercase();
        let company_l = item.job.company.to_lowercase();
        let location_l = item.job.location.to_lowercase();
        let summary_l = item.job.summary.to_lowercase();
        let desc_l = item.job.full_description.to_lowercase();

        if !specialty_tokens.is_empty() {
            let check_terms: Vec<String> = specialty_tokens
                .iter()
                .map(|s| (*s).clone())
                .chain(
                    synonym_terms
                        .iter()
                        .filter(|(_, src)| specialty_tokens.iter().any(|s| *s == src))
                        .map(|(syn, _)| syn.clone()),
                )
                .collect();
            let matches = check_terms.iter().any(|term| {
                contains_word_boundary(&title_l, term)
                    || contains_word_boundary(&tags_l, term)
                    || contains_word_boundary(&summary_l, term)
                    || summary_l.contains(term.as_str())
                    || desc_l.contains(term.as_str())
            });
            if !matches {
                continue;
            }
        } else {
            let check_terms: Vec<String> = query_tokens
                .iter()
                .cloned()
                .chain(synonym_terms.iter().map(|(s, _)| s.clone()))
                .collect();
            let matches = check_terms.iter().any(|term| {
                contains_word_boundary(&title_l, term) || contains_word_boundary(&tags_l, term)
            });
            if !matches {
                continue;
            }
        }

        let mut relevance = 0.0f64;
        if title_l.contains(&q_lower) {
            relevance += 8.0;
        }
        if company_l.contains(&q_lower) {
            relevance += 5.0;
        }
        if summary_l.contains(&q_lower) || desc_l.contains(&q_lower) {
            relevance += 3.0;
        }
        for token in &query_tokens {
            if title_l.contains(token) {
                relevance += 4.0;
            }
            if tags_l.contains(token) {
                relevance += 3.0;
            }
            if company_l.contains(token) {
                relevance += 2.5;
            }
            if location_l.contains(token) {
                relevance += 1.5;
            }
            if summary_l.contains(token) {
                relevance += 1.2;
            }
            if desc_l.contains(token) {
                relevance += 1.0;
            }
        }
        for (syn, _) in &synonym_terms {
            if contains_word_boundary(&title_l, syn) {
                relevance += 2.4;
            }
            if contains_word_boundary(&tags_l, syn) {
                relevance += 1.8;
            }
            if summary_l.contains(syn.as_str()) {
                relevance += 0.7;
            }
            if desc_l.contains(syn.as_str()) {
                relevance += 0.6;
            }
        }
        if relevance <= 0.0 {
            continue;
        }
        item.relevance = relevance;
        scored.push(item);
    }

    let max_rel = scored.iter().map(|s| s.relevance).fold(1.0f64, f64::max);
    let max_loc = scored.iter().map(|s| s.loc_boost).fold(1.0f64, f64::max);
    scored.sort_by(|a, b| {
        if sort_mode == "newest" {
            match (a.posted, b.posted) {
                (Some(ta), Some(tb)) if ta != tb => return tb.cmp(&ta),
                (Some(_), None) => return Ordering::Less,
                (None, Some(_)) => return Ordering::Greater,
                _ => {}
            }
        } else if sort_mode == "salary" {
            let ord = b.salary.partial_cmp(&a.salary).unwrap_or(Ordering::Equal);
            if ord != Ordering::Equal {
                return ord;
            }
        }
        let has_loc = !loc_lower.is_empty();
        let loc_weight = if has_loc { 0.2 } else { 0.0 };
        let rel_weight = if has_loc { 0.6 } else { 0.75 };
        let fresh_weight = if has_loc { 0.2 } else { 0.25 };
        let score_a = (a.relevance / max_rel) * rel_weight
            + (a.loc_boost / max_loc) * loc_weight
            + a.freshness * fresh_weight;
        let score_b = (b.relevance / max_rel) * rel_weight
            + (b.loc_boost / max_loc) * loc_weight
            + b.freshness * fresh_weight;
        if (score_b - score_a).abs() > 0.001 {
            return score_b.partial_cmp(&score_a).unwrap_or(Ordering::Equal);
        }
        match (a.posted, b.posted) {
            (Some(ta), Some(tb)) => tb.cmp(&ta),
            _ => a.job.title.cmp(&b.job.title),
        }
    });

    let total = scored.len();
    let jobs = scored
        .into_iter()
        .take(filters.limit)
        .map(|r| {
            let mut cloned = r.job.clone();
            refresh_posted_ago(&mut cloned, r.posted, now);
            cloned
        })
        .collect();
    (jobs, total)
}

#[allow(dead_code)]
fn compute_relaxed_suggestions(
    pool: &[JobItem],
    filters: &PipelineFilters,
    now: DateTime<Utc>,
) -> Vec<RelaxedSuggestion> {
    compute_relaxed_suggestions_slices(&[pool], filters, now)
}

fn compute_relaxed_suggestions_slices(
    slices: &[&[JobItem]],
    filters: &PipelineFilters,
    now: DateTime<Utc>,
) -> Vec<RelaxedSuggestion> {
    let mut candidates: Vec<(String, &'static str, String, PipelineFilters)> = Vec::new();
    if !filters.employment_type.is_empty() {
        let mut f = filters.clone();
        f.employment_type.clear();
        candidates.push(("Include All Job Types".to_string(), "employment_type", "all".to_string(), f));
    }
    let dl = filters.date_posted.to_lowercase();
    if dl != "any" && dl != "all" {
        if dl == "24h" || dl == "1d" {
            let mut f = filters.clone();
            f.date_posted = "7d".to_string();
            candidates.push(("Expand to Past 7 days".to_string(), "date_posted", "7d".to_string(), f));
        } else if dl == "7d" || dl == "week" {
            let mut f = filters.clone();
            f.date_posted = "30d".to_string();
            candidates.push(("Expand to Past 30 days".to_string(), "date_posted", "30d".to_string(), f));
        }
        let mut f = filters.clone();
        f.date_posted = "any".to_string();
        candidates.push(("Include All Dates".to_string(), "date_posted", "any".to_string(), f));
    }
    if !filters.experience.is_empty() {
        let mut f = filters.clone();
        f.experience.clear();
        candidates.push(("Include All Experience Levels".to_string(), "experience", "all".to_string(), f));
    }
    if !filters.work_mode.is_empty() {
        let mut f = filters.clone();
        f.work_mode.clear();
        candidates.push(("Include All Work Modes".to_string(), "work_mode", "All".to_string(), f));
    }
    if !filters.include_remote {
        let mut f = filters.clone();
        f.include_remote = true;
        candidates.push(("Include Worldwide Remote".to_string(), "include_remote", "true".to_string(), f));
    }
    if filters.salary_only {
        let mut f = filters.clone();
        f.salary_only = false;
        candidates.push(("Include Unlisted Salaries".to_string(), "salary_only", "false".to_string(), f));
    }
    if filters.source.to_lowercase() != "all" {
        let mut f = filters.clone();
        f.source = "all".to_string();
        candidates.push(("Include All Sources".to_string(), "source", "all".to_string(), f));
    }

    let mut suggestions: Vec<RelaxedSuggestion> = Vec::new();
    for (label, key, value, mut relaxed) in candidates {
        relaxed.limit = 1;
        let ranked = rank_and_filter_slices(slices, &relaxed, now);
        if ranked.1 > 0 {
            suggestions.push(RelaxedSuggestion {
                label,
                filter_key: key.to_string(),
                filter_value: value,
                count: ranked.1,
            });
        }
    }
    suggestions.sort_by(|a, b| b.count.cmp(&a.count));
    suggestions.truncate(5);
    suggestions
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

    #[test]
    fn parses_arbeitsagentur_jobs_with_location_and_employment() {
        let now = DateTime::parse_from_rfc3339("2026-12-17T12:00:00Z")
            .unwrap()
            .with_timezone(&Utc);
        let body = json!({
            "maxErgebnisse": 2,
            "ergebnisliste": [
                {
                    "stellenangebotsart": "ARBEIT",
                    "stellenangebotsTitel": "Reinigungskraft",
                    "firma": "CleanCo GmbH",
                    "stellenlokationen": [{ "adresse": { "ort": "Berlin", "land": "DEUTSCHLAND" } }],
                    "arbeitszeitVollzeit": true,
                    "arbeitszeitTeilzeitVormittag": false,
                    "homeofficemoeglich": false,
                    "veroeffentlichtseits": 1,
                    "datumErsteVeroeffentlichung": "2026-12-15",
                    "hauptberuf": "Helfer/in - Reinigung",
                    "referenznummer": "12345-abc-S"
                },
                {
                    "stellenangebotsart": "PRAKTIKUM_TRAINEE",
                    "stellenangebotsTitel": "Werkstudent Marketing (m/w/d)",
                    "firma": "AdCo SE",
                    "stellenlokationen": [{ "adresse": { "ort": "München" } }],
                    "arbeitszeitVollzeit": true,
                    "arbeitszeitTeilzeitNachmittag": true,
                    "externeURL": "https://jobs.example.com/werkstudent-marketing",
                    "datumErsteVeroeffentlichung": "2026-12-16",
                    "hauptberuf": "Marketing",
                    "referenznummer": "99999-xyz-S"
                }
            ]
        });
        let jobs = parse_arbeitsagentur_body(&body, now);
        assert_eq!(jobs.len(), 2);
        assert_eq!(jobs[0].source, "Arbeitsagentur");
        assert_eq!(jobs[0].title, "Reinigungskraft");
        assert_eq!(jobs[0].company, "CleanCo GmbH");
        assert_eq!(jobs[0].location, "Berlin, Germany");
        assert_eq!(jobs[0].employment_type, "Full-time");
        assert!(jobs[0]
            .source_url
            .starts_with("https://www.arbeitsagentur.de/jobsuche/jobdetail/"));
        assert_eq!(jobs[1].location, "München, Germany");
        assert_eq!(jobs[1].employment_type, "Internship");
        assert_eq!(jobs[1].experience_level, "Entry / Junior");
        assert_eq!(
            jobs[1].source_url,
            "https://jobs.example.com/werkstudent-marketing"
        );
    }

    #[test]
    fn parses_linkedin_guest_job_cards() {
        let now = DateTime::parse_from_rfc3339("2026-12-17T12:00:00Z")
            .unwrap()
            .with_timezone(&Utc);
        let html = r##"
        <ul>
          <li>
            <div class="base-card job-search-card" data-entity-urn="urn:li:jobPosting:4501678193">
              <a class="base-card__full-link" href="https://de.linkedin.com/jobs/view/x-4501678193?position=1">
                <span class="sr-only">Reinigungskraft (m/w/d)</span>
              </a>
              <div class="base-search-card__info">
                <h3 class="base-search-card__title">
                  Reinigungskraft (m/w/d)
                </h3>
                <h4 class="base-search-card__subtitle">
                  <a class="hidden-nested-link" href="https://de.linkedin.com/company/mirabelle">Mirabelle Care GmbH</a>
                </h4>
                <div class="base-search-card__metadata">
                  <span class="job-search-card__location">
                    Berlin, Berlin, Germany
                  </span>
                  <time class="job-search-card__listdate" datetime="2026-12-17">17 hours ago</time>
                </div>
              </div>
            </div>
          </li>
          <li>
            <div data-entity-urn="urn:li:jobPosting:4509999999">
              <h3 class="base-search-card__title">Werkstudent Data (m/w/d)</h3>
              <h4 class="base-search-card__subtitle"><a href="#">DataCo</a></h4>
              <span class="job-search-card__location">München, Bayern, Germany</span>
              <time datetime="2026-12-10">last week</time>
            </div>
          </li>
        </ul>
        "##;
        let jobs = parse_linkedin_html(html, now);
        assert_eq!(jobs.len(), 2);
        assert_eq!(jobs[0].source, "LinkedIn");
        assert_eq!(jobs[0].title, "Reinigungskraft (m/w/d)");
        assert_eq!(jobs[0].company, "Mirabelle Care GmbH");
        assert_eq!(jobs[0].location, "Berlin, Berlin, Germany");
        assert_eq!(jobs[0].source_url, "https://www.linkedin.com/jobs/view/4501678193/");
        assert_eq!(jobs[0].posted_at, "2026-12-17T00:00:00+00:00");
        assert_eq!(jobs[1].employment_type, "Internship");
    }

    #[test]
    fn parses_radius_and_location_aliases() {
        let filters = filters_from_query(Some("q=cleaner&location=Berlin%2C%20Germany&radius=40".to_string()));
        assert_eq!(filters.radius, 40);
        assert_eq!(filters.location, "Berlin, Germany");
        let default_filters = filters_from_query(Some("q=cleaner".to_string()));
        assert_eq!(default_filters.radius, 25);
        assert!(term_matches_location(&fold_location("london, england, united kingdom"), "uk"));
        assert!(term_matches_location(&fold_location("berlin, deutschland"), "germany"));
        assert!(!term_matches_location(&fold_location("berlin, germany"), "france"));
        assert!(term_matches_location(&fold_location("München, Bayern, Germany"), "munich"));
        assert!(!term_matches_location(&fold_location("Magdeburg, Saxony-Anhalt, Germany"), "saxony"));
    }

    #[test]
    fn location_filter_keeps_only_requested_city_or_region() {
        let now = DateTime::parse_from_rfc3339("2026-12-17T12:00:00Z")
            .unwrap()
            .with_timezone(&Utc);
        let make_job = |id: &str, location: &str, work_mode: &str| -> JobItem {
            build_job_item(JobDraft {
                id: id.to_string(),
                title: "Werkstudent (m/w/d)".to_string(),
                company: "Acme".to_string(),
                location: location.to_string(),
                work_mode: work_mode.to_string(),
                employment_hint: String::new(),
                experience_hint: String::new(),
                team_hint: String::new(),
                salary_range: "Not provided by company".to_string(),
                posted_dt: Some(now - ChronoDuration::hours(5)),
                source: "Arbeitsagentur".to_string(),
                source_url: format!("https://example.com/jobs/{id}"),
                tags: vec![],
                summary: "Werkstudent role.".to_string(),
                full_description: "Werkstudent role.".to_string(),
                cached_at: now.to_rfc3339(),
                now,
            })
        };
        let jobs = vec![
            make_job("dresden", "Dresden, Germany", "On-site"),
            make_job("leipzig", "Leipzig, Saxony, Germany", "On-site"),
            make_job("bonn", "Bonn, Germany", "Remote"),
            make_job("worldwide", "Worldwide", "Remote"),
        ];
        let mut filters = PipelineFilters::default();
        filters.q = "werkstudent".to_string();
        filters.location = "Dresden, Saxony, Germany".to_string();
        filters.include_remote = false;
        let (ranked, total) = rank_and_filter_jobs(&jobs, &filters, now);
        let ids: Vec<&str> = ranked.iter().map(|j| j.id.as_str()).collect();
        assert_eq!(total, 2);
        assert!(ids.contains(&"dresden"));
        assert!(ids.contains(&"leipzig"));
        assert!(!ids.contains(&"bonn"));
        assert!(!ids.contains(&"worldwide"));

        filters.include_remote = true;
        let (ranked, total) = rank_and_filter_jobs(&jobs, &filters, now);
        assert_eq!(total, 3);
        assert!(ranked.iter().any(|j| j.id == "worldwide"));
        assert!(!ranked.iter().any(|j| j.id == "bonn"));
    }

    #[test]
    fn handles_non_ascii_utf8_boundaries_without_panicking() {
        assert!(!contains_word_boundary("fachärztin", "ärztin"));
        assert!(contains_word_boundary("stelle als ärztin (m/w/d)", "ärztin"));
        assert!(verify_date_utc("Veröffentlicht").is_none());
        assert!(verify_date_utc("2026-12-17T00:00:00Z").is_some());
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
