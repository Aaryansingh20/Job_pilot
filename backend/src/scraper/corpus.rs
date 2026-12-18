use std::collections::HashSet;
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};

use chrono::{DateTime, Utc};
use serde_json::Value;

use crate::db::now_iso;

use super::{
    build_job_item, clean_description, dedupe_jobs, fetch_arbeitsagentur, fetch_json,
    fetch_linkedin, first_valid_https_url, format_salary_range, infer_work_mode,
    location_primary_part, make_summary, normalize_https_url, parse_arbeitnow_body,
    parse_arbeitsagentur_body, parse_himalayas_body, parse_jobicy_body, parse_remoteok_body,
    parse_remotive_body, parse_timestamp_str, parse_timestamp_utc, percent_encode_query,
    read_response_bytes_limited, str_field, string_array_field, strip_html_to_text, value_id,
    JobDraft, JobItem, PipelineFilters, FETCH_TIMEOUT_SECS, MAX_ATS_BOARD_JOBS, MAX_FEED_BYTES,
    MAX_JOBS_PER_SOURCE, USER_AGENT,
};

const MAX_JOBS_LIGHT: usize = 2500;
const MAX_HIMALAYAS: usize = 800;
const MAX_ARBEITNOW: usize = 1200;
const MAX_RECRUITEE: usize = 120;

// Verified live boards (checked Dec 2026). Dead slugs were removed so the log stays clean.
const GREENHOUSE_BOARDS: &[&str] = &[
    "affirm",
    "airbnb",
    "airtable",
    "anthropic",
    "asana",
    "assemblyai",
    "attentive",
    "betterment",
    "braze",
    "brex",
    "bugcrowd",
    "byd",
    "calendly",
    "calm",
    "carta",
    "checkr",
    "chime",
    "cloudflare",
    "cockroachlabs",
    "coinbase",
    "commercetools",
    "contentful",
    "coursera",
    "databricks",
    "datadog",
    "descript",
    "discord",
    "doximity",
    "dropbox",
    "duolingo",
    "elastic",
    "faire",
    "fastly",
    "figma",
    "fivetran",
    "flexport",
    "freenome",
    "gitlab",
    "grafanalabs",
    "gusto",
    "hellofresh",
    "hp",
    "imply",
    "instacart",
    "intercom",
    "klaviyo",
    "launchdarkly",
    "lyft",
    "mixpanel",
    "mongodb",
    "netlify",
    "nextdoor",
    "nuro",
    "okta",
    "oscar",
    "peloton",
    "pinterest",
    "planetscale",
    "qualtrics",
    "reddit",
    "robinhood",
    "samsara",
    "scaleai",
    "seatgeek",
    "staffbase",
    "starburst",
    "stockx",
    "stripe",
    "sumup",
    "tanium",
    "thrive",
    "toast",
    "trustpilot",
    "twilio",
    "twitch",
    "upstart",
    "vercel",
    "wise",
    "yugabyte",
    "zoominfo",
    "agoda",
    "betterhelp",
    "bitwarden",
    "buzzfeed",
    "dashlane",
    "disney",
    "epicgames",
    "fox",
    "neo4j",
    "newrelic",
    "riotgames",
    "roblox",
    "roku",
    "rumble",
    "squarespace",
    "sumologic",
    "tripadvisor",
    "yubico",
    "zocdoc",
    "zscaler",
];

const ASHBY_BOARDS: &[&str] = &[
    "1password",
    "abridge",
    "attio",
    "baseten",
    "cartesia",
    "character",
    "cognition",
    "cohere",
    "deepgram",
    "deepl",
    "dust",
    "elevenlabs",
    "encord",
    "exa",
    "fathom",
    "granola",
    "harvey",
    "hex",
    "langchain",
    "legora",
    "linear",
    "lovable",
    "magic",
    "mintlify",
    "modal",
    "n8n",
    "neon",
    "notion",
    "openai",
    "parloa",
    "perplexity",
    "photoroom",
    "pleo",
    "poolside",
    "posthog",
    "pylon",
    "ramp",
    "relace",
    "replit",
    "runway",
    "sardine",
    "sierra",
    "snyk",
    "speak",
    "speechmatics",
    "suno",
    "supabase",
    "synthesia",
    "tavus",
    "tractable",
    "unify",
    "vanta",
    "watershed",
    "wayve",
    "weaviate",
    "zapier",
    "airbyte",
    "clerk",
    "clickup",
    "llamaindex",
    "miro",
    "mural",
    "oyster",
    "pinecone",
    "plaid",
    "railway",
    "render",
    "snowflake",
    "webflow",
    "workos",
];

const LEVER_BOARDS: &[&str] = &["blablacar", "fly", "neon", "outreach", "ro", "swile"];

const RECRUITEE_BOARDS: &[&str] = &[
    "adjust",
    "bunq",
    "channable",
    "helloprint",
    "personio",
    "prisma",
];

const CORPUS_TTL_SECS: u64 = 600;

struct CorpusCache {
    built_at: Instant,
    jobs: Arc<Vec<JobItem>>,
    sources_queried: Vec<String>,
}

fn corpus_cache() -> &'static Mutex<Option<CorpusCache>> {
    static CACHE: OnceLock<Mutex<Option<CorpusCache>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(None))
}

fn corpus_build_lock() -> &'static tokio::sync::Mutex<()> {
    static LOCK: OnceLock<tokio::sync::Mutex<()>> = OnceLock::new();
    LOCK.get_or_init(|| tokio::sync::Mutex::new(()))
}

pub async fn warm_corpus(client: &reqwest::Client) {
    let _ = get_base_corpus(client).await;
}

pub async fn get_base_corpus(client: &reqwest::Client) -> (Arc<Vec<JobItem>>, Vec<String>, bool) {
    if let Ok(guard) = corpus_cache().lock() {
        if let Some(entry) = guard.as_ref() {
            if entry.built_at.elapsed() < Duration::from_secs(CORPUS_TTL_SECS) {
                return (Arc::clone(&entry.jobs), entry.sources_queried.clone(), false);
            }
        }
    }

    let _build_guard = corpus_build_lock().lock().await;

    if let Ok(guard) = corpus_cache().lock() {
        if let Some(entry) = guard.as_ref() {
            if entry.built_at.elapsed() < Duration::from_secs(CORPUS_TTL_SECS) {
                return (Arc::clone(&entry.jobs), entry.sources_queried.clone(), false);
            }
        }
    }

    let (jobs, sources_queried) = build_base_corpus(client).await;
    if !jobs.is_empty() {
        let jobs_arc = Arc::new(jobs);
        if let Ok(mut guard) = corpus_cache().lock() {
            *guard = Some(CorpusCache {
                built_at: Instant::now(),
                jobs: Arc::clone(&jobs_arc),
                sources_queried: sources_queried.clone(),
            });
        }
        return (jobs_arc, sources_queried, true);
    }

    if let Ok(guard) = corpus_cache().lock() {
        if let Some(entry) = guard.as_ref() {
            eprintln!(
                "Corpus refresh returned no jobs; serving cached corpus ({} jobs)",
                entry.jobs.len()
            );
            return (Arc::clone(&entry.jobs), entry.sources_queried.clone(), false);
        }
    }

    (Arc::new(Vec::new()), Vec::new(), false)
}

pub struct CorpusFetchResult {
    pub base: Arc<Vec<JobItem>>,
    pub extra: Vec<JobItem>,
    pub sources_queried: Vec<String>,
    pub to_cache: Vec<Arc<Vec<JobItem>>>,
}

pub async fn fetch_jobs_for_filters_with_delta(
    client: &reqwest::Client,
    filters: &PipelineFilters,
) -> CorpusFetchResult {
    let (base_jobs, mut sources, refreshed) = get_base_corpus(client).await;

    let source_lower = filters.source.trim().to_lowercase();
    let linkedin_requested = source_lower.contains("linkedin");
    let has_query =
        !filters.q.trim().is_empty() || !filters.location.trim().is_empty() || linkedin_requested;
    let mut extra_jobs: Vec<JobItem> = Vec::new();
    if has_query {
        let (aa_res, li_res, adzuna_res, jooble_res) = tokio::join!(
            fetch_arbeitsagentur(client, filters),
            fetch_linkedin(client, filters),
            fetch_adzuna(client, &filters.q, &filters.location),
            fetch_jooble(client, &filters.q, &filters.location),
        );

        for (name, res) in [
            ("Arbeitsagentur", aa_res),
            ("LinkedIn", li_res),
            ("Adzuna", adzuna_res),
            ("Jooble", jooble_res),
        ] {
            match res {
                Ok(found) if !found.is_empty() => {
                    if !sources.iter().any(|s| s == name) {
                        sources.push(name.to_string());
                    }
                    extra_jobs.extend(found);
                }
                Ok(_) => {}
                Err(err) => eprintln!("Scraper source {name} failed: {err}"),
            }
        }
    }

    let mut to_cache: Vec<Arc<Vec<JobItem>>> = Vec::new();
    if refreshed && !base_jobs.is_empty() {
        to_cache.push(Arc::clone(&base_jobs));
    }

    if extra_jobs.is_empty() {
        return CorpusFetchResult {
            base: base_jobs,
            extra: Vec::new(),
            sources_queried: sources,
            to_cache,
        };
    }

    // Deduplicate extra_jobs against base_jobs IDs/URLs without cloning base_jobs.
    let base_ids: HashSet<&str> = base_jobs.iter().map(|j| j.id.as_str()).collect();
    let base_urls: HashSet<&str> = base_jobs
        .iter()
        .map(|j| j.source_url.as_str())
        .filter(|u| !u.is_empty())
        .collect();
    let extra_unique: Vec<JobItem> = dedupe_jobs(extra_jobs)
        .into_iter()
        .filter(|j| {
            !base_ids.contains(j.id.as_str())
                && (j.source_url.is_empty() || !base_urls.contains(j.source_url.as_str()))
        })
        .collect();

    if !extra_unique.is_empty() {
        to_cache.push(Arc::new(extra_unique.clone()));
    }

    CorpusFetchResult {
        base: base_jobs,
        extra: extra_unique,
        sources_queried: sources,
        to_cache,
    }
}

pub async fn fetch_jobs_for_filters(
    client: &reqwest::Client,
    filters: &PipelineFilters,
) -> (Arc<Vec<JobItem>>, Vec<String>) {
    let res = fetch_jobs_for_filters_with_delta(client, filters).await;
    if res.extra.is_empty() {
        return (res.base, res.sources_queried);
    }
    let mut combined = Vec::with_capacity(res.base.len() + res.extra.len());
    combined.extend(res.base.iter().cloned());
    combined.extend(res.extra);
    (Arc::new(combined), res.sources_queried)
}

async fn build_base_corpus(client: &reqwest::Client) -> (Vec<JobItem>, Vec<String>) {
    let mut tasks: tokio::task::JoinSet<(String, Result<Vec<JobItem>, String>)> =
        tokio::task::JoinSet::new();
    // Cap concurrent upstream TLS/HTTP fetches to avoid memory/CPU spikes on 512 MB instances.
    let sem = Arc::new(tokio::sync::Semaphore::new(20));

    {
        let c = client.clone();
        let s = Arc::clone(&sem);
        tasks.spawn(async move {
            let _permit = s.acquire_owned().await;
            ("Remotive".to_string(), fetch_remotive(&c).await)
        });
    }
    {
        let c = client.clone();
        let s = Arc::clone(&sem);
        tasks.spawn(async move {
            let _permit = s.acquire_owned().await;
            ("Arbeitnow".to_string(), fetch_arbeitnow(&c).await)
        });
    }
    {
        let c = client.clone();
        let s = Arc::clone(&sem);
        tasks.spawn(async move {
            let _permit = s.acquire_owned().await;
            ("Jobicy".to_string(), fetch_jobicy(&c).await)
        });
    }
    {
        let c = client.clone();
        let s = Arc::clone(&sem);
        tasks.spawn(async move {
            let _permit = s.acquire_owned().await;
            ("Himalayas".to_string(), fetch_himalayas(&c).await)
        });
    }
    {
        let c = client.clone();
        let s = Arc::clone(&sem);
        tasks.spawn(async move {
            let _permit = s.acquire_owned().await;
            ("RemoteOK".to_string(), fetch_remoteok(&c).await)
        });
    }
    {
        let c = client.clone();
        let s = Arc::clone(&sem);
        tasks.spawn(async move {
            let _permit = s.acquire_owned().await;
            (
                "We Work Remotely".to_string(),
                fetch_we_work_remotely(&c).await,
            )
        });
    }
    {
        let c = client.clone();
        let s = Arc::clone(&sem);
        tasks.spawn(async move {
            let _permit = s.acquire_owned().await;
            ("SwissDevJobs".to_string(), fetch_swiss_dev_jobs(&c).await)
        });
    }
    {
        let c = client.clone();
        let s = Arc::clone(&sem);
        tasks.spawn(async move {
            let _permit = s.acquire_owned().await;
            (
                "Berlin Startup Jobs".to_string(),
                fetch_berlin_startup_jobs(&c).await,
            )
        });
    }
    {
        let c = client.clone();
        let s = Arc::clone(&sem);
        tasks.spawn(async move {
            let _permit = s.acquire_owned().await;
            (
                "Working Nomads".to_string(),
                fetch_working_nomads(&c).await,
            )
        });
    }
    {
        let c = client.clone();
        let s = Arc::clone(&sem);
        tasks.spawn(async move {
            let _permit = s.acquire_owned().await;
            (
                "GermanTechJobs".to_string(),
                fetch_german_tech_jobs(&c).await,
            )
        });
    }
    {
        let c = client.clone();
        let s = Arc::clone(&sem);
        tasks.spawn(async move {
            let _permit = s.acquire_owned().await;
            ("DevITjobs".to_string(), fetch_dev_it_jobs(&c).await)
        });
    }
    {
        let c = client.clone();
        let s = Arc::clone(&sem);
        tasks.spawn(async move {
            let _permit = s.acquire_owned().await;
            (
                "Arbeitsagentur".to_string(),
                fetch_arbeitsagentur_base(&c).await,
            )
        });
    }
    {
        let c = client.clone();
        let s = Arc::clone(&sem);
        tasks.spawn(async move {
            let _permit = s.acquire_owned().await;
            ("Adzuna".to_string(), fetch_adzuna(&c, "", "").await)
        });
    }
    {
        let c = client.clone();
        let s = Arc::clone(&sem);
        tasks.spawn(async move {
            let _permit = s.acquire_owned().await;
            ("Jooble".to_string(), fetch_jooble(&c, "", "").await)
        });
    }
    for slug in GREENHOUSE_BOARDS {
        let c = client.clone();
        let s = Arc::clone(&sem);
        tasks.spawn(async move {
            let _permit = s.acquire_owned().await;
            (
                "Greenhouse".to_string(),
                fetch_greenhouse_board(&c, slug).await,
            )
        });
    }
    for slug in ASHBY_BOARDS {
        let c = client.clone();
        let s = Arc::clone(&sem);
        tasks.spawn(async move {
            let _permit = s.acquire_owned().await;
            ("Ashby".to_string(), fetch_ashby_board(&c, slug).await)
        });
    }
    for slug in LEVER_BOARDS {
        let c = client.clone();
        let s = Arc::clone(&sem);
        tasks.spawn(async move {
            let _permit = s.acquire_owned().await;
            ("Lever".to_string(), fetch_lever_board(&c, slug).await)
        });
    }
    for slug in RECRUITEE_BOARDS {
        let c = client.clone();
        let s = Arc::clone(&sem);
        tasks.spawn(async move {
            let _permit = s.acquire_owned().await;
            ("Recruitee".to_string(), fetch_recruitee_board(&c, slug).await)
        });
    }

    let mut all_jobs: Vec<JobItem> = Vec::new();
    let mut sources: Vec<String> = Vec::new();
    while let Some(joined) = tasks.join_next().await {
        match joined {
            Ok((name, Ok(found))) => {
                if !found.is_empty() {
                    if !sources.iter().any(|s| s == &name) {
                        sources.push(name);
                    }
                    all_jobs.extend(found);
                }
            }
            Ok((name, Err(err))) => eprintln!("Scraper source {name} failed: {err}"),
            Err(err) => eprintln!("Scraper task failed: {err}"),
        }
    }

    let deduped = dedupe_jobs(all_jobs);
    sources.sort();
    eprintln!(
        "Corpus built: {} jobs from {} sources",
        deduped.len(),
        sources.len()
    );
    (deduped, sources)
}

async fn fetch_json_timeout(
    client: &reqwest::Client,
    source: &str,
    url: &str,
    timeout_secs: u64,
) -> Result<Value, String> {
    let resp = client
        .get(url)
        .timeout(Duration::from_secs(timeout_secs))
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

async fn fetch_text(
    client: &reqwest::Client,
    source: &str,
    url: &str,
) -> Result<String, String> {
    let resp = client
        .get(url)
        .timeout(Duration::from_secs(FETCH_TIMEOUT_SECS))
        .header("User-Agent", USER_AGENT)
        .send()
        .await
        .map_err(|e| format!("{source} request failed: {}", e.without_url()))?;
    if !resp.status().is_success() {
        return Err(format!("{source} HTTP {}", resp.status()));
    }
    let bytes = read_response_bytes_limited(resp, MAX_FEED_BYTES, source).await?;
    Ok(String::from_utf8_lossy(&bytes).into_owned())
}

async fn fetch_remotive(client: &reqwest::Client) -> Result<Vec<JobItem>, String> {
    let body = fetch_json(
        client,
        "Remotive",
        "https://remotive.com/api/remote-jobs?limit=250",
    )
    .await?;
    Ok(parse_remotive_body(&body, Utc::now()))
}

async fn fetch_arbeitnow(client: &reqwest::Client) -> Result<Vec<JobItem>, String> {
    let mut jobs = Vec::new();
    let mut last_err: Option<String> = None;
    for page in 1..=4 {
        let url = format!("https://www.arbeitnow.com/api/job-board-api?page={page}");
        match fetch_json(client, "Arbeitnow", &url).await {
            Ok(body) => {
                let parsed = parse_arbeitnow_body(&body, Utc::now());
                let count = parsed.len();
                jobs.extend(parsed);
                if count == 0 {
                    break;
                }
            }
            Err(err) => last_err = Some(err),
        }
        if jobs.len() >= MAX_ARBEITNOW {
            break;
        }
    }
    if jobs.is_empty() {
        if let Some(err) = last_err {
            return Err(err);
        }
    }
    jobs.truncate(MAX_ARBEITNOW);
    Ok(jobs)
}

async fn fetch_swiss_dev_jobs(client: &reqwest::Client) -> Result<Vec<JobItem>, String> {
    let body = fetch_json(
        client,
        "SwissDevJobs",
        "https://swissdevjobs.ch/api/jobsLight",
    )
    .await?;
    let config = JobsLightConfig {
        base_job_url: "https://swissdevjobs.ch/jobs",
        source: "SwissDevJobs",
        id_prefix: "swissdevjobs",
        default_currency: "CHF",
        default_country: "Switzerland",
    };
    Ok(parse_jobs_light_body(&body, &config, Utc::now()))
}

async fn fetch_berlin_startup_jobs(client: &reqwest::Client) -> Result<Vec<JobItem>, String> {
    let xml = fetch_text(
        client,
        "BerlinStartupJobs",
        "https://berlinstartupjobs.com/feed/",
    )
    .await?;
    Ok(parse_bsj_rss(&xml, Utc::now()))
}

async fn fetch_recruitee_board(
    client: &reqwest::Client,
    slug: &str,
) -> Result<Vec<JobItem>, String> {
    let url = format!(
        "https://{}.recruitee.com/api/offers/",
        percent_encode_query(slug)
    );
    let body = fetch_json_timeout(client, &format!("Recruitee:{slug}"), &url, 20).await?;
    Ok(parse_recruitee_body(&body, slug, Utc::now()))
}

async fn fetch_jobicy(client: &reqwest::Client) -> Result<Vec<JobItem>, String> {
    let body = fetch_json(
        client,
        "Jobicy",
        "https://jobicy.com/api/v2/remote-jobs?count=50",
    )
    .await?;
    Ok(parse_jobicy_body(&body, Utc::now()))
}

async fn fetch_himalayas(client: &reqwest::Client) -> Result<Vec<JobItem>, String> {
    let mut tasks: tokio::task::JoinSet<Result<Vec<JobItem>, String>> =
        tokio::task::JoinSet::new();
    for offset in (0..=780).step_by(20) {
        let c = client.clone();
        tasks.spawn(async move {
            let url = format!("https://himalayas.app/jobs/api?limit=20&offset={offset}");
            let body = fetch_json(&c, "Himalayas", &url).await?;
            Ok(parse_himalayas_body(&body, Utc::now()))
        });
    }
    let mut jobs = Vec::new();
    let mut last_err: Option<String> = None;
    while let Some(joined) = tasks.join_next().await {
        match joined {
            Ok(Ok(found)) => jobs.extend(found),
            Ok(Err(err)) => last_err = Some(err),
            Err(err) => last_err = Some(format!("Himalayas task failed: {err}")),
        }
        if jobs.len() >= MAX_HIMALAYAS {
            break;
        }
    }
    if jobs.is_empty() {
        if let Some(err) = last_err {
            return Err(err);
        }
    }
    jobs.truncate(MAX_HIMALAYAS);
    Ok(jobs)
}

async fn fetch_arbeitsagentur_base(
    client: &reqwest::Client,
) -> Result<Vec<JobItem>, String> {
    // Angebotsart 1 = regular jobs, 34 = internship / trainee (includes Werkstudent roles).
    let mut tasks: tokio::task::JoinSet<Result<Vec<JobItem>, String>> = tokio::task::JoinSet::new();
    for (angebotsart, max_pages) in [(1u32, 28u32), (4u32, 12u32), (34u32, 12u32)] {
        for page in 1..=max_pages {
            let c = client.clone();
            tasks.spawn(async move {
                let url = format!(
                    "https://rest.arbeitsagentur.de/jobboerse/jobsuche-service/pc/v6/jobs?angebotsart={angebotsart}&veroeffentlichtseit=100&size=50&page={page}"
                );
                let resp = c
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
            });
        }
    }
    let mut jobs = Vec::new();
    let mut last_err: Option<String> = None;
    while let Some(joined) = tasks.join_next().await {
        match joined {
            Ok(Ok(found)) => jobs.extend(found),
            Ok(Err(err)) => last_err = Some(err),
            Err(err) => last_err = Some(format!("Arbeitsagentur task failed: {err}")),
        }
    }
    if jobs.is_empty() {
        if let Some(err) = last_err {
            return Err(err);
        }
    }
    Ok(jobs)
}

async fn fetch_remoteok(client: &reqwest::Client) -> Result<Vec<JobItem>, String> {
    let body = fetch_json(client, "RemoteOK", "https://remoteok.com/api").await?;
    Ok(parse_remoteok_body(&body, Utc::now()))
}

#[allow(dead_code)]
async fn fetch_themuse(client: &reqwest::Client) -> Result<Vec<JobItem>, String> {
    let mut jobs = Vec::new();
    let mut last_err: Option<String> = None;
    for page in 0..=4 {
        let url = format!("https://www.themuse.com/api/public/jobs?page={page}");
        match fetch_json(client, "The Muse", &url).await {
            Ok(body) => jobs.extend(parse_themuse_body(&body, Utc::now())),
            Err(err) => last_err = Some(err),
        }
        if jobs.len() >= MAX_JOBS_PER_SOURCE {
            break;
        }
    }
    if jobs.is_empty() {
        if let Some(err) = last_err {
            return Err(err);
        }
    }
    jobs.truncate(MAX_JOBS_PER_SOURCE);
    Ok(jobs)
}

async fn fetch_we_work_remotely(client: &reqwest::Client) -> Result<Vec<JobItem>, String> {
    let xml = fetch_text(
        client,
        "WeWorkRemotely",
        "https://weworkremotely.com/remote-jobs.rss",
    )
    .await?;
    Ok(parse_wrr_xml(&xml, Utc::now()))
}

async fn fetch_working_nomads(client: &reqwest::Client) -> Result<Vec<JobItem>, String> {
    let body = fetch_json(
        client,
        "WorkingNomads",
        "https://www.workingnomads.com/api/exposed_jobs/",
    )
    .await?;
    Ok(parse_working_nomads_body(&body, Utc::now()))
}

struct JobsLightConfig {
    base_job_url: &'static str,
    source: &'static str,
    id_prefix: &'static str,
    default_currency: &'static str,
    default_country: &'static str,
}

async fn fetch_german_tech_jobs(client: &reqwest::Client) -> Result<Vec<JobItem>, String> {
    let body = fetch_json(
        client,
        "GermanTechJobs",
        "https://germantechjobs.de/api/jobsLight",
    )
    .await?;
    let config = JobsLightConfig {
        base_job_url: "https://germantechjobs.de/jobs",
        source: "GermanTechJobs",
        id_prefix: "germantechjobs",
        default_currency: "EUR",
        default_country: "Germany",
    };
    Ok(parse_jobs_light_body(&body, &config, Utc::now()))
}

async fn fetch_dev_it_jobs(client: &reqwest::Client) -> Result<Vec<JobItem>, String> {
    let body = fetch_json(client, "DevITjobs", "https://devitjobs.com/api/jobsLight").await?;
    let config = JobsLightConfig {
        base_job_url: "https://devitjobs.com/jobs",
        source: "DevITjobs",
        id_prefix: "devitjobs",
        default_currency: "USD",
        default_country: "",
    };
    Ok(parse_jobs_light_body(&body, &config, Utc::now()))
}

async fn fetch_greenhouse_board(
    client: &reqwest::Client,
    slug: &str,
) -> Result<Vec<JobItem>, String> {
    let url = format!(
        "https://boards-api.greenhouse.io/v1/boards/{}/jobs",
        percent_encode_query(slug)
    );
    let body = fetch_json_timeout(client, &format!("Greenhouse:{slug}"), &url, 25).await?;
    Ok(parse_greenhouse_body(&body, slug, Utc::now()))
}

async fn fetch_ashby_board(
    client: &reqwest::Client,
    slug: &str,
) -> Result<Vec<JobItem>, String> {
    let url = format!(
        "https://api.ashbyhq.com/posting-api/job-board/{}",
        percent_encode_query(slug)
    );
    let body = fetch_json_timeout(client, &format!("Ashby:{slug}"), &url, 30).await?;
    Ok(parse_ashby_body(&body, slug, Utc::now()))
}

async fn fetch_lever_board(
    client: &reqwest::Client,
    slug: &str,
) -> Result<Vec<JobItem>, String> {
    let url = format!(
        "https://api.lever.co/v0/postings/{}?mode=json",
        percent_encode_query(slug)
    );
    let body = fetch_json_timeout(client, &format!("Lever:{slug}"), &url, 15).await?;
    Ok(parse_lever_body(&body, slug, Utc::now()))
}

async fn fetch_adzuna(
    client: &reqwest::Client,
    q: &str,
    location: &str,
) -> Result<Vec<JobItem>, String> {
    let app_id = std::env::var("ADZUNA_APP_ID").unwrap_or_default();
    let app_key = std::env::var("ADZUNA_APP_KEY").unwrap_or_default();
    if app_id.trim().is_empty() || app_key.trim().is_empty() {
        return Ok(Vec::new());
    }
    let mut params = vec![
        format!("app_id={}", percent_encode_query(app_id.trim())),
        format!("app_key={}", percent_encode_query(app_key.trim())),
        "results_per_page=50".to_string(),
    ];
    if !q.trim().is_empty() {
        params.push(format!("what={}", percent_encode_query(q.trim())));
    }
    let place = location_primary_part(location);
    if !place.is_empty() {
        params.push(format!("where={}", percent_encode_query(&place)));
    }
    let url = format!(
        "https://api.adzuna.com/v1/api/jobs/de/search/1?{}",
        params.join("&")
    );
    let body = fetch_json(client, "Adzuna", &url).await?;
    Ok(parse_adzuna_body(&body, Utc::now()))
}

async fn fetch_jooble(
    client: &reqwest::Client,
    q: &str,
    location: &str,
) -> Result<Vec<JobItem>, String> {
    let key = std::env::var("JOOBLE_KEY").unwrap_or_default();
    if key.trim().is_empty() {
        return Ok(Vec::new());
    }
    let place = location_primary_part(location);
    let payload = serde_json::json!({
        "keywords": if q.trim().is_empty() { "software developer" } else { q.trim() },
        "location": if place.is_empty() { "Germany".to_string() } else { place },
        "page": "1",
        "resultonpage": "50",
    });
    let url = format!("https://jooble.org/api/{}", percent_encode_query(key.trim()));
    let resp = client
        .post(&url)
        .timeout(Duration::from_secs(FETCH_TIMEOUT_SECS))
        .header("User-Agent", USER_AGENT)
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("Jooble request failed: {}", e.without_url()))?;
    if !resp.status().is_success() {
        return Err(format!("Jooble HTTP {}", resp.status()));
    }
    let bytes = read_response_bytes_limited(resp, MAX_FEED_BYTES, "Jooble").await?;
    let body = serde_json::from_slice::<Value>(&bytes)
        .map_err(|e| format!("Jooble invalid JSON: {e}"))?;
    Ok(parse_jooble_body(&body, Utc::now()))
}

fn capitalize_first(input: &str) -> String {
    let mut chars = input.chars();
    match chars.next() {
        Some(first) => first.to_uppercase().collect::<String>() + chars.as_str(),
        None => String::new(),
    }
}

fn infer_work_mode_with_desc(
    title: &str,
    location: &str,
    remote_flag: bool,
    description: &str,
) -> String {
    let combined = format!("{title} {location}").to_ascii_lowercase();
    if combined.contains("hybrid") {
        return "Hybrid".to_string();
    }
    if remote_flag
        || combined.contains("remote")
        || combined.contains("anywhere")
        || combined.contains("worldwide")
    {
        return "Remote".to_string();
    }
    let desc_l = strip_html_to_text(description).to_ascii_lowercase();
    if desc_l.contains("hybrid") {
        return "Hybrid".to_string();
    }
    if desc_l.contains("fully remote") || desc_l.contains("100% remote") {
        return "Remote".to_string();
    }
    "On-site".to_string()
}

fn first_present(item: &Value, keys: &[&str]) -> Option<Value> {
    keys.iter().find_map(|k| item.get(*k).cloned())
}

fn extract_xml_tag(block: &str, tag: &str) -> String {
    let lower = block.to_ascii_lowercase();
    let open = format!("<{}", tag);
    let close = format!("</{}>", tag);
    let Some(start_idx) = lower.find(&open) else {
        return String::new();
    };
    let after_open = &block[start_idx + open.len()..];
    let Some(gt) = after_open.find('>') else {
        return String::new();
    };
    let rest = &after_open[gt + 1..];
    let rest_lower = rest.to_ascii_lowercase();
    let Some(end) = rest_lower.find(&close) else {
        return String::new();
    };
    let raw = rest[..end].trim();
    let unwrapped = raw
        .strip_prefix("<![CDATA[")
        .and_then(|s| s.strip_suffix("]]>"))
        .unwrap_or(raw);
    unwrapped.trim().to_string()
}

pub fn parse_greenhouse_body(body: &Value, board_slug: &str, now: DateTime<Utc>) -> Vec<JobItem> {
    let Some(arr) = body.get("jobs").and_then(|v| v.as_array()) else {
        return Vec::new();
    };
    let cached_at = now_iso();
    let company_name = capitalize_first(board_slug);
    let mut out = Vec::new();

    for item in arr.iter().take(MAX_ATS_BOARD_JOBS) {
        let Some(source_url) = normalize_https_url(&str_field(item, "absolute_url")) else {
            continue;
        };
        let title = strip_html_to_text(&str_field(item, "title"));
        if title.is_empty() {
            continue;
        }
        let loc_raw = match item.get("location") {
            Some(Value::Object(_)) => item
                .get("location")
                .map(|l| str_field(l, "name"))
                .unwrap_or_default(),
            Some(Value::String(s)) => s.trim().to_string(),
            _ => String::new(),
        };
        let location = if loc_raw.is_empty() {
            "Location not specified".to_string()
        } else {
            loc_raw
        };
        let depts: Vec<String> = item
            .get("departments")
            .and_then(|v| v.as_array())
            .map(|arr| {
                arr.iter()
                    .filter_map(|d| {
                        let n = str_field(d, "name");
                        if n.is_empty() {
                            None
                        } else {
                            Some(n)
                        }
                    })
                    .collect()
            })
            .unwrap_or_default();
        let content = str_field(item, "content");
        let full_description = clean_description(&content);
        let summary = make_summary(&full_description, &title, &company_name);
        let posted_dt = parse_timestamp_utc(item.get("updated_at"))
            .or_else(|| parse_timestamp_utc(item.get("first_published")));
        let mut tags = depts.clone();
        tags.truncate(8);
        let team_hint = depts.first().cloned().unwrap_or_default();

        out.push(build_job_item(JobDraft {
            id: format!("greenhouse-{board_slug}-{}", value_id(item.get("id"))),
            title: title.clone(),
            company: company_name.clone(),
            location: location.clone(),
            work_mode: infer_work_mode_with_desc(&title, &location, false, &content),
            employment_hint: String::new(),
            experience_hint: String::new(),
            team_hint,
            salary_range: "Not provided by company".to_string(),
            posted_dt,
            source: "Greenhouse".to_string(),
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

pub fn parse_ashby_body(body: &Value, board_slug: &str, now: DateTime<Utc>) -> Vec<JobItem> {
    let Some(arr) = body.get("jobs").and_then(|v| v.as_array()) else {
        return Vec::new();
    };
    let cached_at = now_iso();
    let company_name = capitalize_first(board_slug);
    let mut out = Vec::new();

    for item in arr.iter().take(MAX_ATS_BOARD_JOBS) {
        let Some(source_url) = first_valid_https_url(&[
            str_field(item, "jobUrl"),
            str_field(item, "applyUrl"),
        ]) else {
            continue;
        };
        let title = strip_html_to_text(&str_field(item, "title"));
        if title.is_empty() {
            continue;
        }
        let is_remote = item
            .get("isRemote")
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        let loc_raw = str_field(item, "location");
        let location = if loc_raw.is_empty() {
            if is_remote {
                "Remote".to_string()
            } else {
                "Location not specified".to_string()
            }
        } else {
            loc_raw
        };
        let dept = {
            let d = str_field(item, "department");
            if d.is_empty() {
                str_field(item, "team")
            } else {
                d
            }
        };
        let emp_hint = str_field(item, "employmentType");
        let raw_desc = {
            let html = str_field(item, "descriptionHtml");
            if html.is_empty() {
                str_field(item, "descriptionPlain")
            } else {
                html
            }
        };
        let full_description = clean_description(&raw_desc);
        let summary = make_summary(&full_description, &title, &company_name);
        let comp_summary = item
            .get("compensation")
            .map(|c| {
                let a = str_field(c, "compensationTierSummary");
                if a.is_empty() {
                    str_field(c, "scrapeableCompensationSalarySummary")
                } else {
                    a
                }
            })
            .unwrap_or_default();
        let salary_range = if comp_summary.is_empty() {
            "Not provided by company".to_string()
        } else {
            comp_summary
        };
        let mut tags = vec![dept.clone(), emp_hint.clone()];
        tags.retain(|t| !t.is_empty());
        tags.truncate(8);
        let posted_dt = parse_timestamp_utc(item.get("publishedAt"));

        out.push(build_job_item(JobDraft {
            id: format!("ashby-{board_slug}-{}", value_id(item.get("id"))),
            title: title.clone(),
            company: company_name.clone(),
            location: location.clone(),
            work_mode: infer_work_mode_with_desc(&title, &location, is_remote, &raw_desc),
            employment_hint: emp_hint,
            experience_hint: String::new(),
            team_hint: dept,
            salary_range,
            posted_dt,
            source: "Ashby".to_string(),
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

pub fn parse_lever_body(body: &Value, board_slug: &str, now: DateTime<Utc>) -> Vec<JobItem> {
    let Some(arr) = body.as_array() else {
        return Vec::new();
    };
    let cached_at = now_iso();
    let company_name = capitalize_first(board_slug);
    let mut out = Vec::new();

    for item in arr.iter().take(MAX_ATS_BOARD_JOBS) {
        let Some(source_url) = first_valid_https_url(&[
            str_field(item, "hostedUrl"),
            str_field(item, "applyUrl"),
        ]) else {
            continue;
        };
        let title = strip_html_to_text(&str_field(item, "text"));
        if title.is_empty() {
            continue;
        }
        let cats = item.get("categories").cloned().unwrap_or(Value::Null);
        let loc_raw = str_field(&cats, "location");
        let location = if loc_raw.is_empty() {
            "Location not specified".to_string()
        } else {
            loc_raw
        };
        let team_hint = {
            let t = str_field(&cats, "team");
            if t.is_empty() {
                str_field(&cats, "department")
            } else {
                t
            }
        };
        let commitment = str_field(&cats, "commitment");
        let workplace_type = str_field(item, "workplaceType");
        let raw_desc = {
            let plain = str_field(item, "descriptionPlain");
            let main = if plain.is_empty() {
                str_field(item, "description")
            } else {
                plain
            };
            let additional = str_field(item, "additional");
            if additional.is_empty() {
                main
            } else {
                format!("{main}\n{additional}")
            }
        };
        let full_description = clean_description(&raw_desc);
        let summary = make_summary(&full_description, &title, &company_name);
        let mut tags = vec![team_hint.clone(), commitment.clone()];
        tags.retain(|t| !t.is_empty());
        tags.truncate(8);
        let posted_dt = parse_timestamp_utc(item.get("createdAt"));
        let work_mode = infer_work_mode_with_desc(
            &title,
            &format!("{location} {workplace_type}"),
            workplace_type.eq_ignore_ascii_case("remote"),
            &raw_desc,
        );

        out.push(build_job_item(JobDraft {
            id: format!("lever-{board_slug}-{}", value_id(item.get("id"))),
            title,
            company: company_name.clone(),
            location,
            work_mode,
            employment_hint: commitment,
            experience_hint: String::new(),
            team_hint,
            salary_range: "Not provided by company".to_string(),
            posted_dt,
            source: "Lever".to_string(),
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

#[allow(dead_code)]
pub fn parse_themuse_body(body: &Value, now: DateTime<Utc>) -> Vec<JobItem> {
    let Some(arr) = body.get("results").and_then(|v| v.as_array()) else {
        return Vec::new();
    };
    let cached_at = now_iso();
    let mut out = Vec::new();

    for item in arr.iter().take(MAX_JOBS_PER_SOURCE) {
        let refs = item.get("refs").cloned().unwrap_or(Value::Null);
        let Some(source_url) = normalize_https_url(&str_field(&refs, "landing_page")) else {
            continue;
        };
        let title = strip_html_to_text(&str_field(item, "name"));
        let company_obj = item.get("company").cloned().unwrap_or(Value::Null);
        let company = strip_html_to_text(&str_field(&company_obj, "name"));
        if title.is_empty() || company.is_empty() {
            continue;
        }
        let locations: Vec<String> = item
            .get("locations")
            .and_then(|v| v.as_array())
            .map(|arr| {
                arr.iter()
                    .map(|l| str_field(l, "name"))
                    .filter(|s| !s.is_empty())
                    .collect()
            })
            .unwrap_or_default();
        let location = if locations.is_empty() {
            "Location not specified".to_string()
        } else {
            locations.join(", ")
        };
        let levels: Vec<String> = item
            .get("levels")
            .and_then(|v| v.as_array())
            .map(|arr| {
                arr.iter()
                    .map(|l| str_field(l, "name"))
                    .filter(|s| !s.is_empty())
                    .collect()
            })
            .unwrap_or_default();
        let categories: Vec<String> = item
            .get("categories")
            .and_then(|v| v.as_array())
            .map(|arr| {
                arr.iter()
                    .map(|c| str_field(c, "name"))
                    .filter(|s| !s.is_empty())
                    .collect()
            })
            .unwrap_or_default();
        let raw_tags: Vec<String> = item
            .get("tags")
            .and_then(|v| v.as_array())
            .map(|arr| {
                arr.iter()
                    .map(|t| str_field(t, "name"))
                    .filter(|s| !s.is_empty())
                    .collect()
            })
            .unwrap_or_default();
        let mut tags: Vec<String> = Vec::new();
        for t in categories.iter().chain(raw_tags.iter()) {
            if !tags.iter().any(|x| x.eq_ignore_ascii_case(t)) {
                tags.push(t.clone());
            }
        }
        tags.truncate(8);
        let contents = str_field(item, "contents");
        let loc_lower = location.to_lowercase();
        let is_remote_loc = loc_lower.contains("remote") || loc_lower.contains("flexible");
        let full_description = clean_description(&contents);
        let summary = make_summary(&full_description, &title, &company);
        let posted_dt = parse_timestamp_utc(item.get("publication_date"));
        let experience_hint = levels.first().cloned().unwrap_or_default();
        let team_hint = categories.first().cloned().unwrap_or_default();

        out.push(build_job_item(JobDraft {
            id: format!("themuse-{}", value_id(item.get("id"))),
            title: title.clone(),
            company,
            location: location.clone(),
            work_mode: infer_work_mode_with_desc(&title, &location, is_remote_loc, &contents),
            employment_hint: String::new(),
            experience_hint,
            team_hint,
            salary_range: "Not provided by company".to_string(),
            posted_dt,
            source: "The Muse".to_string(),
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

pub fn parse_wrr_xml(xml: &str, now: DateTime<Utc>) -> Vec<JobItem> {
    let cached_at = now_iso();
    let mut out = Vec::new();
    let mut blocks: Vec<&str> = Vec::new();
    let mut rest = xml;
    while let Some(start) = rest.find("<item") {
        let after = &rest[start..];
        let Some(end) = after.find("</item>") else {
            break;
        };
        blocks.push(&after[..end + "</item>".len()]);
        rest = &after[end + "</item>".len()..];
        if blocks.len() >= MAX_JOBS_PER_SOURCE {
            break;
        }
    }

    for block in blocks {
        let raw_title = strip_html_to_text(&extract_xml_tag(block, "title"));
        let Some(source_url) = normalize_https_url(&extract_xml_tag(block, "link")) else {
            continue;
        };
        if raw_title.is_empty() {
            continue;
        }
        let (company, title) = match raw_title.find(':') {
            Some(idx) if idx > 0 => (
                raw_title[..idx].trim().to_string(),
                raw_title[idx + 1..].trim().to_string(),
            ),
            _ => ("Company not listed".to_string(), raw_title.clone()),
        };
        if title.is_empty() {
            continue;
        }
        let mut region = strip_html_to_text(&extract_xml_tag(block, "region"));
        if region.is_empty() {
            region = strip_html_to_text(&extract_xml_tag(block, "location"));
        }
        let location = if region.is_empty() {
            "Remote · Worldwide".to_string()
        } else {
            region
        };
        let category = strip_html_to_text(&extract_xml_tag(block, "category"));
        let pub_date = extract_xml_tag(block, "pubDate");
        let description = extract_xml_tag(block, "description");
        let full_description = clean_description(&description);
        let summary = make_summary(&full_description, &title, &company);
        let posted_dt = parse_timestamp_str(&pub_date);
        let tags = if category.is_empty() {
            Vec::new()
        } else {
            vec![category.clone()]
        };
        let slug = source_url
            .trim_end_matches('/')
            .rsplit('/')
            .next()
            .unwrap_or("")
            .to_string();
        let id_part = if slug.is_empty() {
            out.len().to_string()
        } else {
            slug
        };

        out.push(build_job_item(JobDraft {
            id: format!("wwr-{id_part}"),
            title: title.clone(),
            company,
            location: location.clone(),
            work_mode: infer_work_mode_with_desc(&title, &location, true, &description),
            employment_hint: String::new(),
            experience_hint: String::new(),
            team_hint: category,
            salary_range: "Not provided by company".to_string(),
            posted_dt,
            source: "We Work Remotely".to_string(),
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

pub fn parse_working_nomads_body(body: &Value, now: DateTime<Utc>) -> Vec<JobItem> {
    let Some(arr) = body.as_array() else {
        return Vec::new();
    };
    let cached_at = now_iso();
    let mut out = Vec::new();

    for item in arr.iter().take(MAX_JOBS_PER_SOURCE) {
        let Some(source_url) = normalize_https_url(&str_field(item, "url")) else {
            continue;
        };
        let title = strip_html_to_text(&str_field(item, "title"));
        let company = strip_html_to_text(&str_field(item, "company_name"));
        if title.is_empty() || company.is_empty() {
            continue;
        }
        let loc_raw = str_field(item, "location");
        let location = if loc_raw.is_empty() {
            "Remote · Worldwide".to_string()
        } else {
            loc_raw
        };
        let category = str_field(item, "category_name");
        let mut tags: Vec<String> = Vec::new();
        if !category.is_empty() {
            tags.push(category.clone());
        }
        match item.get("tags") {
            Some(Value::Array(a)) => {
                for t in a {
                    if let Some(s) = t.as_str() {
                        let s = s.trim().to_string();
                        if !s.is_empty() && !tags.iter().any(|x| x.eq_ignore_ascii_case(&s)) {
                            tags.push(s);
                        }
                    }
                }
            }
            Some(Value::String(s)) => {
                for part in s.split(',') {
                    let t = part.trim().to_string();
                    if !t.is_empty() && !tags.iter().any(|x| x.eq_ignore_ascii_case(&t)) {
                        tags.push(t);
                    }
                }
            }
            _ => {}
        }
        tags.truncate(8);
        let raw_desc = str_field(item, "description");
        let full_description = clean_description(&raw_desc);
        let summary = make_summary(&full_description, &title, &company);
        let posted_dt = parse_timestamp_utc(item.get("pub_date"));
        let slug = source_url
            .trim_end_matches('/')
            .rsplit('/')
            .next()
            .unwrap_or("")
            .to_string();
        let id_part = if slug.is_empty() {
            out.len().to_string()
        } else {
            slug
        };

        out.push(build_job_item(JobDraft {
            id: format!("workingnomads-{id_part}"),
            title: title.clone(),
            company,
            location: location.clone(),
            work_mode: infer_work_mode_with_desc(&title, &location, true, &raw_desc),
            employment_hint: String::new(),
            experience_hint: String::new(),
            team_hint: category,
            salary_range: "Not provided by company".to_string(),
            posted_dt,
            source: "Working Nomads".to_string(),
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

pub fn parse_bsj_rss(xml: &str, now: DateTime<Utc>) -> Vec<JobItem> {
    let cached_at = now_iso();
    let mut out = Vec::new();
    let mut blocks: Vec<&str> = Vec::new();
    let mut rest = xml;
    while let Some(start) = rest.find("<item") {
        let after = &rest[start..];
        let Some(end) = after.find("</item>") else {
            break;
        };
        blocks.push(&after[..end + "</item>".len()]);
        rest = &after[end + "</item>".len()..];
        if blocks.len() >= MAX_JOBS_PER_SOURCE {
            break;
        }
    }

    for block in blocks {
        let raw_title = strip_html_to_text(&extract_xml_tag(block, "title"));
        let Some(source_url) = normalize_https_url(&extract_xml_tag(block, "link")) else {
            continue;
        };
        if raw_title.is_empty() {
            continue;
        }
        // Berlin Startup Jobs titles look like "Job Title // Company".
        let Some((title_part, company_part)) = raw_title.rsplit_once("//") else {
            continue;
        };
        let title = title_part.trim().to_string();
        let company = company_part.trim().to_string();
        if title.is_empty() || company.is_empty() {
            continue;
        }
        let location = "Berlin, Germany".to_string();
        let category = strip_html_to_text(&extract_xml_tag(block, "category"));
        let pub_date = extract_xml_tag(block, "pubDate");
        let description = extract_xml_tag(block, "description");
        let full_description = clean_description(&description);
        let summary = make_summary(&full_description, &title, &company);
        let posted_dt = parse_timestamp_str(&pub_date);
        let tags = if category.is_empty() {
            Vec::new()
        } else {
            vec![category.clone()]
        };
        let slug = source_url
            .trim_end_matches('/')
            .rsplit('/')
            .next()
            .unwrap_or("")
            .to_string();
        let id_part = if slug.is_empty() {
            out.len().to_string()
        } else {
            slug
        };

        out.push(build_job_item(JobDraft {
            id: format!("berlinstartupjobs-{id_part}"),
            title: title.clone(),
            company,
            location: location.clone(),
            work_mode: infer_work_mode_with_desc(&title, &location, false, &description),
            employment_hint: String::new(),
            experience_hint: String::new(),
            team_hint: category,
            salary_range: "Not provided by company".to_string(),
            posted_dt,
            source: "Berlin Startup Jobs".to_string(),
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

pub fn parse_recruitee_body(body: &Value, board_slug: &str, now: DateTime<Utc>) -> Vec<JobItem> {
    let Some(arr) = body.get("offers").and_then(|v| v.as_array()) else {
        return Vec::new();
    };
    let cached_at = now_iso();
    let fallback_company = capitalize_first(board_slug);
    let mut out = Vec::new();

    for item in arr.iter().take(MAX_RECRUITEE) {
        let Some(source_url) = first_valid_https_url(&[
            str_field(item, "careers_url"),
            str_field(item, "careers_apply_url"),
            str_field(item, "url"),
        ]) else {
            continue;
        };
        let title = strip_html_to_text(&str_field(item, "title"));
        if title.is_empty() {
            continue;
        }
        let company = {
            let c = strip_html_to_text(&str_field(item, "company_name"));
            if c.is_empty() {
                fallback_company.clone()
            } else {
                c
            }
        };
        let loc_raw = strip_html_to_text(&str_field(item, "location"));
        let location = if loc_raw.is_empty() {
            "Location not specified".to_string()
        } else {
            loc_raw
        };
        let remote = item.get("remote").and_then(|v| v.as_bool()).unwrap_or(false);
        let hybrid = item.get("hybrid").and_then(|v| v.as_bool()).unwrap_or(false);
        let work_mode = if remote {
            "Remote".to_string()
        } else if hybrid {
            "Hybrid".to_string()
        } else {
            infer_work_mode_with_desc(&title, &location, false, &str_field(item, "description"))
        };
        let department = strip_html_to_text(&str_field(item, "department"));
        let mut tags: Vec<String> = Vec::new();
        if !department.is_empty() {
            tags.push(department.clone());
        }
        for t in string_array_field(item, "tags") {
            if !t.is_empty() && !tags.iter().any(|x| x.eq_ignore_ascii_case(&t)) {
                tags.push(t);
            }
        }
        tags.truncate(8);
        let raw_desc = str_field(item, "description");
        let full_description = clean_description(&raw_desc);
        let summary = make_summary(&full_description, &title, &company);
        let posted_dt = parse_timestamp_utc(item.get("published_at"))
            .or_else(|| parse_timestamp_utc(item.get("created_at")));
        let employment_hint = {
            let a = str_field(item, "employment_type_code");
            if a.is_empty() {
                str_field(item, "employment_type")
            } else {
                a
            }
        };
        let exp_hint = str_field(item, "experience_code");
        let salary_raw = strip_html_to_text(&str_field(item, "salary"));
        let salary_range = if salary_raw.is_empty() {
            "Not provided by company".to_string()
        } else {
            salary_raw
        };

        out.push(build_job_item(JobDraft {
            id: format!("recruitee-{board_slug}-{}", value_id(item.get("id"))),
            title: title.clone(),
            company,
            location: location.clone(),
            work_mode,
            employment_hint,
            experience_hint: exp_hint,
            team_hint: department,
            salary_range,
            posted_dt,
            source: "Recruitee".to_string(),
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

fn parse_jobs_light_body(
    body: &Value,
    config: &JobsLightConfig,
    now: DateTime<Utc>,
) -> Vec<JobItem> {
    let Some(arr) = body.as_array() else {
        return Vec::new();
    };
    let cached_at = now_iso();
    let mut out = Vec::new();

    for item in arr.iter().take(MAX_JOBS_LIGHT) {
        let raw_job_url = str_field(item, "jobUrl");
        let constructed = if raw_job_url.is_empty() {
            String::new()
        } else if raw_job_url.starts_with("https://") {
            raw_job_url
        } else {
            format!(
                "{}/{}",
                config.base_job_url,
                percent_encode_query(raw_job_url.trim_start_matches('/'))
            )
        };
        let Some(source_url) = first_valid_https_url(&[
            str_field(item, "url"),
            str_field(item, "redirectUrl"),
            str_field(item, "applyUrl"),
            constructed,
        ]) else {
            continue;
        };
        let title = strip_html_to_text(&{
            let n = str_field(item, "name");
            if n.is_empty() {
                str_field(item, "title")
            } else {
                n
            }
        });
        let company = strip_html_to_text(&{
            let c = str_field(item, "company");
            if c.is_empty() {
                str_field(item, "companyName")
            } else {
                c
            }
        });
        if title.is_empty() || company.is_empty() {
            continue;
        }
        let city = {
            let a = str_field(item, "actualCity");
            if a.is_empty() {
                str_field(item, "city")
            } else {
                a
            }
        };
        let country = {
            let c = str_field(item, "country");
            if c.is_empty() {
                config.default_country.to_string()
            } else {
                c
            }
        };
        let location = match (city.is_empty(), country.is_empty()) {
            (false, false) => format!("{city}, {country}"),
            (false, true) => city.clone(),
            (true, false) => country.clone(),
            (true, true) => "Remote · Europe".to_string(),
        };
        let workplace = str_field(item, "workplace").to_lowercase();
        let is_remote = item.get("remote").and_then(|v| v.as_bool()) == Some(true)
            || item.get("isRemote").and_then(|v| v.as_bool()) == Some(true)
            || item.get("remoteOnly").and_then(|v| v.as_bool()) == Some(true)
            || workplace == "remote";
        let work_hint = if workplace == "hybrid" {
            format!("{title} hybrid")
        } else {
            title.clone()
        };
        let mut techs = string_array_field(item, "technologies");
        if techs.is_empty() {
            techs = string_array_field(item, "techStack");
        }
        let mut tags: Vec<String> = Vec::new();
        for t in techs
            .into_iter()
            .chain(string_array_field(item, "filterTags"))
            .chain(string_array_field(item, "tags"))
        {
            let t = t.trim().to_string();
            if !t.is_empty() && !tags.iter().any(|x| x.eq_ignore_ascii_case(&t)) {
                tags.push(t);
            }
        }
        tags.truncate(8);
        let exp_hint = {
            let e = str_field(item, "expLevel");
            if e.is_empty() {
                str_field(item, "experienceLevel")
            } else {
                e
            }
        };
        let currency = {
            let c = str_field(item, "salaryCurrency");
            if c.is_empty() {
                let c2 = str_field(item, "currency");
                if c2.is_empty() {
                    config.default_currency.to_string()
                } else {
                    c2
                }
            } else {
                c
            }
        };
        let min_val = first_present(item, &["annualSalaryFrom", "salaryFrom", "minSalary"]);
        let max_val = first_present(item, &["annualSalaryTo", "salaryTo", "maxSalary"]);
        let salary_range = format_salary_range(
            &currency,
            min_val.as_ref(),
            max_val.as_ref(),
            "yearly",
        );
        let raw_desc = str_field(item, "description");
        let fallback_excerpt = [
            company.clone(),
            location.clone(),
            exp_hint.clone(),
            tags.iter().take(8).cloned().collect::<Vec<_>>().join(", "),
        ]
        .into_iter()
        .filter(|s| !s.trim().is_empty())
        .collect::<Vec<_>>()
        .join(" · ");
        let desc_source = if raw_desc.trim().is_empty() {
            fallback_excerpt
        } else {
            raw_desc.clone()
        };
        let full_description = clean_description(&desc_source);
        let summary = make_summary(&full_description, &title, &company);
        let posted_dt = parse_timestamp_utc(item.get("activeFrom"))
            .or_else(|| parse_timestamp_utc(item.get("publishedAt")))
            .or_else(|| parse_timestamp_utc(item.get("createdAt")))
            .or_else(|| parse_timestamp_utc(item.get("updatedAt")));
        let raw_id = item
            .get("_id")
            .or_else(|| item.get("id"))
            .map(|v| value_id(Some(v)))
            .unwrap_or_else(|| out.len().to_string());
        let employment_hint = {
            let jt = str_field(item, "jobType");
            if jt.is_empty() {
                str_field(item, "employmentType")
            } else {
                jt
            }
        };

        out.push(build_job_item(JobDraft {
            id: format!("{}-{raw_id}", config.id_prefix),
            title: title.clone(),
            company,
            location: location.clone(),
            work_mode: infer_work_mode_with_desc(&work_hint, &location, is_remote, &raw_desc),
            employment_hint,
            experience_hint: exp_hint,
            team_hint: str_field(item, "category"),
            salary_range,
            posted_dt,
            source: config.source.to_string(),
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

fn format_adzuna_salary(min_raw: Option<&Value>, max_raw: Option<&Value>) -> String {
    let parse = |v: Option<&Value>| -> i64 {
        match v {
            Some(Value::Number(n)) => n
                .as_f64()
                .filter(|f| *f > 0.0)
                .map(|f| f.round() as i64)
                .unwrap_or(0),
            Some(Value::String(s)) => s
                .trim()
                .parse::<f64>()
                .ok()
                .filter(|f| *f > 0.0)
                .map(|f| f.round() as i64)
                .unwrap_or(0),
            _ => 0,
        }
    };
    let min = parse(min_raw);
    let max = parse(max_raw);
    if min > 0 && max > 0 && max != min {
        format!("€{} - €{}", super::format_num(min), super::format_num(max))
    } else if min > 0 {
        format!("€{}", super::format_num(min))
    } else if max > 0 {
        format!("€{}", super::format_num(max))
    } else {
        "Not provided by company".to_string()
    }
}

pub fn parse_adzuna_body(body: &Value, now: DateTime<Utc>) -> Vec<JobItem> {
    let Some(arr) = body.get("results").and_then(|v| v.as_array()) else {
        return Vec::new();
    };
    let cached_at = now_iso();
    let mut out = Vec::new();

    for item in arr.iter().take(MAX_JOBS_PER_SOURCE) {
        let title = strip_html_to_text(&str_field(item, "title"));
        let company_obj = item.get("company").cloned().unwrap_or(Value::Null);
        let company = strip_html_to_text(&str_field(&company_obj, "display_name"));
        let Some(source_url) = normalize_https_url(&str_field(item, "redirect_url")) else {
            continue;
        };
        if title.is_empty() || company.is_empty() {
            continue;
        }
        let loc_obj = item.get("location").cloned().unwrap_or(Value::Null);
        let loc_raw = strip_html_to_text(&str_field(&loc_obj, "display_name"));
        let location = if loc_raw.is_empty() {
            "Germany".to_string()
        } else {
            loc_raw
        };
        let cat_obj = item.get("category").cloned().unwrap_or(Value::Null);
        let cat_label = strip_html_to_text(&str_field(&cat_obj, "label"));
        let tags = if cat_label.is_empty() {
            Vec::new()
        } else {
            vec![cat_label.clone()]
        };
        let contract_info = [str_field(item, "contract_time"), str_field(item, "contract_type")]
            .into_iter()
            .filter(|s| !s.is_empty())
            .collect::<Vec<_>>()
            .join(" ");
        let salary_range = format_adzuna_salary(item.get("salary_min"), item.get("salary_max"));
        let full_description = clean_description(&str_field(item, "description"));
        let summary = make_summary(&full_description, &title, &company);
        let posted_dt = parse_timestamp_utc(item.get("created"));

        out.push(build_job_item(JobDraft {
            id: format!("adzuna-{}", value_id(item.get("id"))),
            title: title.clone(),
            company,
            location: location.clone(),
            work_mode: infer_work_mode(&title, &location, false),
            employment_hint: contract_info,
            experience_hint: String::new(),
            team_hint: cat_label,
            salary_range,
            posted_dt,
            source: "Adzuna".to_string(),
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

pub fn parse_jooble_body(body: &Value, now: DateTime<Utc>) -> Vec<JobItem> {
    let Some(arr) = body.get("jobs").and_then(|v| v.as_array()) else {
        return Vec::new();
    };
    let cached_at = now_iso();
    let mut out = Vec::new();

    for item in arr.iter().take(MAX_JOBS_PER_SOURCE) {
        let title = strip_html_to_text(&str_field(item, "title"));
        let mut company = strip_html_to_text(&str_field(item, "company"));
        if company.is_empty() {
            company = strip_html_to_text(&str_field(item, "source"));
        }
        let Some(source_url) = normalize_https_url(&str_field(item, "link")) else {
            continue;
        };
        if title.is_empty() || company.is_empty() {
            continue;
        }
        let loc_raw = strip_html_to_text(&str_field(item, "location"));
        let location = if loc_raw.is_empty() {
            "Germany".to_string()
        } else {
            loc_raw
        };
        let salary_raw = strip_html_to_text(&str_field(item, "salary"));
        let salary_range = if salary_raw.is_empty() {
            "Not provided by company".to_string()
        } else {
            salary_raw
        };
        let full_description = strip_html_to_text(&str_field(item, "snippet"));
        let summary = make_summary(&full_description, &title, &company);
        let posted_dt = parse_timestamp_utc(item.get("updated"));

        out.push(build_job_item(JobDraft {
            id: format!("jooble-{}", value_id(item.get("id"))),
            title: title.clone(),
            company,
            location: location.clone(),
            work_mode: infer_work_mode(&title, &location, false),
            employment_hint: str_field(item, "type"),
            experience_hint: String::new(),
            team_hint: String::new(),
            salary_range,
            posted_dt,
            source: "Jooble".to_string(),
            source_url,
            tags: Vec::new(),
            summary,
            full_description,
            cached_at: cached_at.clone(),
            now,
        }));
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn test_now() -> DateTime<Utc> {
        DateTime::parse_from_rfc3339("2026-12-17T12:00:00Z")
            .unwrap()
            .with_timezone(&Utc)
    }

    #[test]
    fn parses_greenhouse_board_jobs() {
        let body = json!({
            "jobs": [
                {
                    "id": 101,
                    "title": "Senior Frontend Engineer",
                    "absolute_url": "https://boards.greenhouse.io/figma/jobs/101",
                    "location": { "name": "Berlin, Germany" },
                    "departments": [{ "name": "Engineering" }],
                    "content": "<p>Build design tools.</p><h3>Requirements</h3><ul><li>5+ years React experience</li></ul>",
                    "updated_at": "2026-12-16T10:00:00-05:00"
                },
                {
                    "id": 102,
                    "title": "Missing URL",
                    "location": { "name": "Remote" }
                }
            ]
        });
        let jobs = parse_greenhouse_body(&body, "figma", test_now());
        assert_eq!(jobs.len(), 1);
        assert_eq!(jobs[0].source, "Greenhouse");
        assert_eq!(jobs[0].company, "Figma");
        assert_eq!(jobs[0].location, "Berlin, Germany");
        assert_eq!(jobs[0].team, "Engineering");
        assert!(jobs[0].source_url.starts_with("https://"));
    }

    #[test]
    fn parses_ashby_and_lever_boards() {
        let now = test_now();
        let ashby = json!({
            "jobs": [
                {
                    "id": "abc-1",
                    "title": "Product Engineer",
                    "jobUrl": "https://jobs.ashbyhq.com/linear/abc-1",
                    "isRemote": true,
                    "location": "Europe",
                    "department": "Product",
                    "employmentType": "FullTime",
                    "descriptionHtml": "<p>Ship the product.</p>",
                    "publishedAt": "2026-12-15T08:00:00Z",
                    "compensation": { "compensationTierSummary": "€90K – €120K" }
                }
            ]
        });
        let jobs = parse_ashby_body(&ashby, "linear", now);
        assert_eq!(jobs.len(), 1);
        assert_eq!(jobs[0].source, "Ashby");
        assert_eq!(jobs[0].work_mode, "Remote");
        assert_eq!(jobs[0].salary_range, "€90K – €120K");
        assert_eq!(jobs[0].employment_type, "Full-time");

        let lever = json!([
            {
                "id": "lev-1",
                "text": "Backend Engineer",
                "hostedUrl": "https://jobs.lever.co/mistral/lev-1",
                "createdAt": 1797000000000i64,
                "workplaceType": "hybrid",
                "categories": {
                    "location": "Paris, France",
                    "team": "Platform",
                    "commitment": "Full-time"
                },
                "descriptionPlain": "Build APIs.",
                "additional": "<p>Benefits</p>"
            }
        ]);
        let jobs = parse_lever_body(&lever, "mistral", now);
        assert_eq!(jobs.len(), 1);
        assert_eq!(jobs[0].source, "Lever");
        assert_eq!(jobs[0].work_mode, "Hybrid");
        assert_eq!(jobs[0].team, "Platform");
        assert!(jobs[0].full_description.contains("Build APIs."));
    }

    #[test]
    fn parses_jobs_light_and_remote_feeds() {
        let now = test_now();
        let config = JobsLightConfig {
            base_job_url: "https://germantechjobs.de/jobs",
            source: "GermanTechJobs",
            id_prefix: "germantechjobs",
            default_currency: "EUR",
            default_country: "Germany",
        };
        let body = json!([
            {
                "_id": "gtj-1",
                "jobUrl": "Acme-Rust-Entwickler",
                "name": "Rust Entwickler",
                "company": "Acme GmbH",
                "city": "München",
                "workplace": "hybrid",
                "technologies": ["Rust", "SQL"],
                "expLevel": "Senior",
                "annualSalaryFrom": 70000,
                "annualSalaryTo": 90000,
                "description": "Build fast services.",
                "activeFrom": "2026-12-10T09:00:00Z"
            }
        ]);
        let jobs = parse_jobs_light_body(&body, &config, now);
        assert_eq!(jobs.len(), 1);
        assert_eq!(jobs[0].source, "GermanTechJobs");
        assert_eq!(jobs[0].location, "München, Germany");
        assert_eq!(jobs[0].work_mode, "Hybrid");
        assert_eq!(jobs[0].salary_range, "€70,000 – €90,000");
        assert_eq!(
            jobs[0].source_url,
            "https://germantechjobs.de/jobs/Acme-Rust-Entwickler"
        );

        let xml = r#"<rss><channel><item>
            <title>Acme Corp: Senior Platform Engineer</title>
            <link>https://weworkremotely.com/remote-jobs/acme-senior-platform-engineer</link>
            <region>Anywhere in the World</region>
            <category>DevOps</category>
            <pubDate>Wed, 16 Dec 2026 10:00:00 +0000</pubDate>
            <description><![CDATA[<p>Run Kubernetes clusters.</p>]]></description>
            </item></channel></rss>"#;
        let jobs = parse_wrr_xml(xml, now);
        assert_eq!(jobs.len(), 1);
        assert_eq!(jobs[0].company, "Acme Corp");
        assert_eq!(jobs[0].title, "Senior Platform Engineer");
        assert_eq!(jobs[0].source, "We Work Remotely");
        assert_eq!(jobs[0].work_mode, "Remote");

        let wn = json!([
            {
                "url": "https://www.workingnomads.com/job/go/2104337/",
                "title": "Payments Operations Specialist",
                "company_name": "YNAB",
                "location": "Remote",
                "category_name": "Operations",
                "tags": "finance, operations",
                "pub_date": "2026-12-16T12:00:00Z",
                "description": "<p>Help customers.</p>"
            }
        ]);
        let jobs = parse_working_nomads_body(&wn, now);
        assert_eq!(jobs.len(), 1);
        assert_eq!(jobs[0].source, "Working Nomads");
        assert_eq!(jobs[0].company, "YNAB");
        assert!(jobs[0].tags.contains(&"finance".to_string()));
    }

    #[test]
    fn parses_bsj_rss_and_recruitee_offers() {
        let now = test_now();
        let xml = r#"<rss><channel><item>
            <title>Senior Rust Engineer // Acme GmbH</title>
            <link>https://berlinstartupjobs.com/engineering/senior-rust-engineer-acme/</link>
            <category><![CDATA[IT / Software Development]]></category>
            <pubDate>Wed, 16 Dec 2026 10:00:00 +0000</pubDate>
            <description><![CDATA[<p>Build backend services in Berlin.</p>]]></description>
            </item></channel></rss>"#;
        let jobs = parse_bsj_rss(xml, now);
        assert_eq!(jobs.len(), 1);
        assert_eq!(jobs[0].source, "Berlin Startup Jobs");
        assert_eq!(jobs[0].title, "Senior Rust Engineer");
        assert_eq!(jobs[0].company, "Acme GmbH");
        assert_eq!(jobs[0].location, "Berlin, Germany");

        let recruitee = json!({
            "offers": [
                {
                    "id": 42,
                    "title": "Data Engineer",
                    "company_name": "Adjust",
                    "location": "Berlin, Germany",
                    "department": "Engineering",
                    "careers_url": "https://adjust.recruitee.com/o/data-engineer",
                    "published_at": "2026-12-16 19:56:07 UTC",
                    "remote": false,
                    "hybrid": true,
                    "description": "<p>Build pipelines.</p>",
                    "tags": ["Python", "SQL"]
                }
            ]
        });
        let jobs = parse_recruitee_body(&recruitee, "adjust", now);
        assert_eq!(jobs.len(), 1);
        assert_eq!(jobs[0].source, "Recruitee");
        assert_eq!(jobs[0].work_mode, "Hybrid");
        assert!(jobs[0].tags.contains(&"Python".to_string()));
    }

    #[test]
    fn parses_themuse_adzuna_and_jooble_bodies() {
        let now = test_now();
        let muse = json!({
            "results": [
                {
                    "id": 555,
                    "name": "Data Analyst",
                    "company": { "name": "Insight Co" },
                    "locations": [{ "name": "New York, NY" }, { "name": "Remote" }],
                    "levels": [{ "name": "Entry Level" }],
                    "categories": [{ "name": "Data Analysis" }],
                    "tags": [{ "name": "SQL" }],
                    "contents": "<p>Analyze data.</p>",
                    "publication_date": "2026-12-15T12:00:00Z",
                    "refs": { "landing_page": "https://www.themuse.com/jobs/insight/data-analyst" }
                }
            ]
        });
        #[allow(unused_imports)]
        let jobs = parse_themuse_body(&muse, now);
        assert_eq!(jobs.len(), 1);
        assert_eq!(jobs[0].source, "The Muse");
        assert_eq!(jobs[0].work_mode, "Remote");
        assert_eq!(jobs[0].team, "Data Analysis");

        let adzuna = json!({
            "results": [
                {
                    "id": "adz-1",
                    "title": "Lagerhelfer",
                    "company": { "display_name": "Logistik GmbH" },
                    "redirect_url": "https://www.adzuna.de/details/adz-1",
                    "location": { "display_name": "Berlin, Deutschland" },
                    "category": { "label": "Logistik" },
                    "contract_time": "full_time",
                    "salary_min": 30000,
                    "salary_max": 36000,
                    "created": "2026-12-16T08:00:00Z",
                    "description": "Kommissionieren und verpacken."
                }
            ]
        });
        let jobs = parse_adzuna_body(&adzuna, now);
        assert_eq!(jobs.len(), 1);
        assert_eq!(jobs[0].source, "Adzuna");
        assert_eq!(jobs[0].salary_range, "€30,000 - €36,000");

        let jooble = json!({
            "jobs": [
                {
                    "id": "j-1",
                    "title": "Reinigungskraft",
                    "company": "CleanCo",
                    "link": "https://jooble.org/jdp/j-1",
                    "location": "Berlin",
                    "salary": "14 €/Stunde",
                    "type": "part-time",
                    "updated": "2026-12-16T09:00:00Z",
                    "snippet": "Reinigung von Büros."
                }
            ]
        });
        let jobs = parse_jooble_body(&jooble, now);
        assert_eq!(jobs.len(), 1);
        assert_eq!(jobs[0].source, "Jooble");
        assert_eq!(jobs[0].employment_type, "Part-time");
    }
}
