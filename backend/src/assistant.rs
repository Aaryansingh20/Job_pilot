use std::{collections::HashSet, sync::OnceLock};

use axum::{
    extract::{Request, State},
    http::{HeaderMap, StatusCode},
    response::Response,
};
use serde_json::{json, Value};

use crate::ai::{
    clamp_input_text, default_model_for, generate_structured_json, normalize_provider,
    provider_used_from_model, sanitize_line, sanitize_multiline, sanitize_string_array,
    truncate_chars, AiError,
};
use crate::ai_handlers::{
    ai_error_response, json_response, parse_u8_value, rate_guard, rate_headers, read_payload,
};
use crate::db::AppState;
use crate::details::hydrate_live_job_detail;
use crate::scraper::{
    fetch_all_live_jobs, rank_and_filter_jobs, PipelineFilters, FETCH_TIMEOUT_SECS,
};

const ALLOWED_INTENTS: [&str; 9] = [
    "find_jobs",
    "job_detail",
    "tailor_resume",
    "fill_profile",
    "interview_prep",
    "resume_builder",
    "ats_scan",
    "career_advice",
    "general_chat",
];

const VALID_ICONS: [&str; 7] = ["search", "user", "mic", "file", "scan", "briefcase", "sparkles"];

const ALLOWED_INTERNAL_PATHS: [&str; 9] = [
    "/",
    "/ai",
    "/jobs",
    "/profile",
    "/resume-builder",
    "/ats-scanner",
    "/applied",
    "/history",
    "/settings",
];

const ATS_TEMPLATES: [&str; 6] = [
    "Classic Chronological ATS",
    "Modern Tech ATS",
    "Graduate / Entry ATS",
    "FAANG Single-Column",
    "Executive Impact",
    "Remote-First Async",
];

const JOB_PIPELINE_TIMEOUT_SECS: u64 = 10;

fn sanitize_external_url(value: Option<&Value>, max_chars: usize) -> Option<String> {
    let raw = sanitize_line(value, max_chars);
    if raw.is_empty() || raw.chars().any(char::is_whitespace) {
        return None;
    }
    let lower = raw.to_lowercase();
    if lower.starts_with("javascript:") || lower.starts_with("data:") || lower.starts_with("vbscript:") {
        return None;
    }
    let with_scheme = if lower.starts_with("http://") || lower.starts_with("https://") {
        raw
    } else {
        let host = raw.split('/').next().unwrap_or("");
        if host.contains('.') {
            format!("https://{raw}")
        } else {
            return None;
        }
    };
    match url::Url::parse(&with_scheme) {
        Ok(u) if u.scheme() == "http" || u.scheme() == "https" => Some(u.to_string()),
        _ => None,
    }
}

fn sanitize_internal_href(value: Option<&Value>) -> Option<String> {
    let raw = value?.as_str()?.trim();
    if raw.is_empty() || raw.len() > 300 {
        return None;
    }
    if !raw.starts_with('/') || raw.starts_with("//") {
        return None;
    }
    if raw.chars().any(|c| c.is_control() || c == '\\') {
        return None;
    }
    let lower = raw.to_lowercase();
    if lower.contains("javascript:")
        || lower.contains("data:")
        || lower.contains("vbscript:")
        || lower.contains("http:")
        || lower.contains("https:")
    {
        return None;
    }
    let parsed = url::Url::parse(&format!("https://jobpilot.local{raw}")).ok()?;
    if parsed.host_str() != Some("jobpilot.local") {
        return None;
    }
    let path = parsed.path();
    if !ALLOWED_INTERNAL_PATHS.contains(&path) {
        return None;
    }
    if path == "/jobs" {
        let mut cleaned = String::from("/jobs");
        if let Some(q) = parsed
            .query_pairs()
            .find(|(k, _)| k == "q")
            .map(|(_, v)| v.trim().to_string())
        {
            if !q.is_empty() {
                cleaned.push_str("?q=");
                cleaned.push_str(&url::form_urlencoded::byte_serialize(truncate_chars(&q, 120).as_bytes()).collect::<String>());
            }
        }
        return Some(cleaned);
    }
    Some(path.to_string())
}

fn infer_icon_for_href(href: &str) -> &'static str {
    if href.starts_with("/jobs") {
        "search"
    } else if href.starts_with("/profile") {
        "user"
    } else if href.starts_with("/interview-prep") {
        "mic"
    } else if href.starts_with("/resume-builder") {
        "file"
    } else if href.starts_with("/ats-scanner") {
        "scan"
    } else if href.starts_with("/applied") {
        "briefcase"
    } else {
        "sparkles"
    }
}

fn normalize_intent(value: Option<&Value>) -> &'static str {
    let s = value.and_then(|v| v.as_str()).unwrap_or("");
    ALLOWED_INTENTS.iter().find(|i| **i == s).copied().unwrap_or("general_chat")
}

fn normalize_icon(value: Option<&Value>, href: &str) -> &'static str {
    let s = value.and_then(|v| v.as_str()).unwrap_or("");
    VALID_ICONS
        .iter()
        .find(|i| **i == s)
        .copied()
        .unwrap_or_else(|| infer_icon_for_href(href))
}

fn normalize_optional_experience_level(value: Option<&Value>) -> Option<&'static str> {
    let raw = sanitize_line(value, 60).to_lowercase();
    if raw.is_empty() {
        return None;
    }
    if raw == "lead / staff" || raw.contains("lead") || raw.contains("staff") || raw.contains("principal") {
        return Some("Lead / Staff");
    }
    if raw == "senior" || raw.contains("senior") {
        return Some("Senior");
    }
    if raw == "mid-level" || raw == "mid" || raw.contains("mid") {
        return Some("Mid-level");
    }
    if raw == "junior" || raw.contains("junior") || raw.contains("entry") || raw.contains("intern") {
        return Some("Junior");
    }
    None
}

fn normalize_optional_work_preference(value: Option<&Value>) -> Option<&'static str> {
    let raw = sanitize_line(value, 60).to_lowercase();
    if raw.is_empty() {
        return None;
    }
    if raw == "remote" || raw.contains("remote") {
        return Some("Remote");
    }
    if raw == "hybrid" || raw.contains("hybrid") {
        return Some("Hybrid");
    }
    if raw == "on-site" || raw == "onsite" || raw.contains("on-site") || raw.contains("onsite") {
        return Some("On-site");
    }
    if raw == "any" {
        return Some("Any");
    }
    None
}

fn sanitize_profile_suggestions(raw: Option<&Value>) -> Option<Value> {
    let obj = raw?.as_object()?;
    let mut out = serde_json::Map::new();
    let get = |key: &str| obj.get(key);
    let full_name = sanitize_line(get("fullName"), 140);
    if !full_name.is_empty() {
        out.insert("fullName".to_string(), json!(full_name));
    }
    let headline = sanitize_line(get("headline"), 180);
    if !headline.is_empty() {
        out.insert("headline".to_string(), json!(headline));
    }
    let location = sanitize_line(get("location"), 140);
    if !location.is_empty() {
        out.insert("location".to_string(), json!(location));
    }
    let target_role = sanitize_line(get("targetRole"), 140);
    if !target_role.is_empty() {
        out.insert("targetRole".to_string(), json!(target_role));
    }
    if let Some(level) = normalize_optional_experience_level(get("experienceLevel")) {
        out.insert("experienceLevel".to_string(), json!(level));
    }
    if let Some(pref) = normalize_optional_work_preference(get("workPreference")) {
        out.insert("workPreference".to_string(), json!(pref));
    }
    let summary = sanitize_multiline(get("summary"), 1500);
    if !summary.is_empty() {
        out.insert("summary".to_string(), json!(summary));
    }
    let skills = sanitize_string_array(get("skillsToAdd"), 20, 80);
    if !skills.is_empty() {
        out.insert("skillsToAdd".to_string(), json!(skills));
    }
    if let Some(url) = sanitize_external_url(get("portfolioUrl"), 300) {
        out.insert("portfolioUrl".to_string(), json!(url));
    }
    if let Some(url) = sanitize_external_url(get("githubUrl"), 300) {
        out.insert("githubUrl".to_string(), json!(url));
    }
    if let Some(url) = sanitize_external_url(get("linkedinUrl"), 300) {
        out.insert("linkedinUrl".to_string(), json!(url));
    }
    if out.is_empty() {
        None
    } else {
        Some(Value::Object(out))
    }
}

fn fallback_action(intent: &str) -> Value {
    let (label, description, href, icon) = match intent {
        "find_jobs" => (
            "Browse Matching Jobs",
            "Search live listings matched to your target role",
            "/jobs",
            "search",
        ),
        "job_detail" | "tailor_resume" | "resume_builder" => (
            "Open Resume Builder",
            "Generate a tailored ATS resume and cover letter",
            "/resume-builder",
            "file",
        ),
        "fill_profile" => (
            "Complete Your Profile",
            "Import a resume or edit your career details",
            "/profile",
            "user",
        ),
        "interview_prep" => (
            "Start Interview Prep",
            "Practice with the AI mock interviewer & MCQ quiz",
            "/interview-prep",
            "mic",
        ),
        "ats_scan" => (
            "Run ATS Scanner",
            "Check resume keyword coverage against a job description",
            "/ats-scanner",
            "scan",
        ),
        _ => (
            "Explore Open Roles",
            "Discover jobs aligned with your skills",
            "/jobs",
            "sparkles",
        ),
    };
    json!({
        "label": label,
        "description": description,
        "href": href,
        "icon": icon,
        "primary": true,
    })
}

fn sanitize_suggested_actions(raw: Option<&Value>, intent: &str) -> Vec<Value> {
    if intent == "general_chat" {
        return Vec::new();
    }
    let mut out: Vec<Value> = Vec::new();
    let mut seen_hrefs: HashSet<String> = HashSet::new();
    let mut has_primary = false;
    if let Some(Value::Array(items)) = raw {
        for item in items {
            if !item.is_object() {
                continue;
            }
            let Some(href) = sanitize_internal_href(item.get("href")) else {
                continue;
            };
            let label = sanitize_line(item.get("label"), 80);
            if label.is_empty() || !seen_hrefs.insert(href.clone()) {
                continue;
            }
            let description = sanitize_line(item.get("description"), 160);
            let icon = normalize_icon(item.get("icon"), &href);
            let mut action = json!({
                "label": label,
                "description": if description.is_empty() { format!("Open {label}") } else { description },
                "href": href,
                "icon": icon,
            });
            if item.get("primary").and_then(|v| v.as_bool()) == Some(true) && !has_primary {
                action["primary"] = json!(true);
                has_primary = true;
            }
            out.push(action);
            if out.len() >= 4 {
                break;
            }
        }
    }
    if out.is_empty() {
        out.push(fallback_action(intent));
    }
    out
}

fn sanitize_recent_jobs(raw: Option<&Value>) -> Vec<Value> {
    let Some(Value::Array(items)) = raw else {
        return Vec::new();
    };
    let mut out: Vec<Value> = Vec::new();
    for item in items {
        if out.len() >= 10 {
            break;
        }
        if !item.is_object() {
            continue;
        }
        let title = sanitize_line(item.get("title"), 180);
        let company = sanitize_line(item.get("company"), 140);
        if title.is_empty() || company.is_empty() {
            continue;
        }
        let len = out.len();
        let id = {
            let v = sanitize_line(item.get("id"), 120);
            if v.is_empty() { format!("job-{}", len + 1) } else { v }
        };
        let loc = sanitize_line(item.get("location"), 140);
        let work_mode = sanitize_line(item.get("workMode"), 40);
        let salary = sanitize_line(item.get("salaryRange"), 80);
        let posted = sanitize_line(item.get("postedAgo"), 60);
        let source = sanitize_line(item.get("source"), 60);
        let summary = sanitize_multiline(item.get("summary"), 1200);
        let source_url = sanitize_external_url(item.get("sourceUrl"), 600);
        let mut obj = json!({
            "id": id,
            "title": title,
            "company": company,
            "location": if loc.is_empty() { "Location not specified".to_string() } else { loc },
            "workMode": if work_mode.is_empty() { "On-site".to_string() } else { work_mode },
            "salaryRange": if salary.is_empty() { "Not listed".to_string() } else { salary },
            "postedAgo": if posted.is_empty() { "Recently".to_string() } else { posted },
            "source": if source.is_empty() { "Live Board".to_string() } else { source },
            "tags": sanitize_string_array(item.get("tags"), 8, 50),
        });
        if let Some(url) = source_url {
            obj["sourceUrl"] = json!(url);
        }
        if !summary.is_empty() {
            obj["summary"] = json!(summary);
        }
        out.push(obj);
    }
    out
}

fn sanitize_active_job(raw: Option<&Value>) -> Option<Value> {
    let obj = raw?.as_object()?;
    let title = sanitize_line(obj.get("title"), 180);
    let company = sanitize_line(obj.get("company"), 140);
    if title.is_empty() || company.is_empty() {
        return None;
    }
    let mut out = serde_json::Map::new();
    out.insert("title".to_string(), json!(title));
    out.insert("company".to_string(), json!(company));
    let optional_fields: [(&str, &str, usize); 7] = [
        ("id", "id", 120),
        ("location", "location", 140),
        ("workMode", "workMode", 40),
        ("salaryRange", "salaryRange", 80),
        ("postedAgo", "postedAgo", 60),
        ("source", "source", 60),
        ("translatedFrom", "translatedFrom", 40),
    ];
    for (key, out_key, max) in optional_fields {
        let val = sanitize_line(obj.get(key), max);
        if !val.is_empty() {
            out.insert(out_key.to_string(), json!(val));
        }
    }
    let summary = sanitize_multiline(obj.get("summary"), 1200);
    if !summary.is_empty() {
        out.insert("summary".to_string(), json!(summary));
    }
    let full_description = sanitize_multiline(obj.get("fullDescription"), 12_000);
    if !full_description.is_empty() {
        out.insert("fullDescription".to_string(), json!(full_description));
    }
    if let Some(url) = sanitize_external_url(obj.get("sourceUrl"), 600) {
        out.insert("sourceUrl".to_string(), json!(url));
    }
    let tags = sanitize_string_array(obj.get("tags"), 10, 50);
    if !tags.is_empty() {
        out.insert("tags".to_string(), json!(tags));
    }
    for (key, max) in [("responsibilities", 15usize), ("requirements", 15), ("benefits", 15)] {
        let list = sanitize_string_array(obj.get(key), max, 240);
        if !list.is_empty() {
            out.insert(key.to_string(), json!(list));
        }
    }
    Some(Value::Object(out))
}

fn format_recent_jobs_for_prompt(recent: &[Value]) -> String {
    if recent.is_empty() {
        return "None yet.".to_string();
    }
    recent
        .iter()
        .enumerate()
        .map(|(idx, job)| {
            let tags = sanitize_string_array(job.get("tags"), 4, 50);
            let tags_str = if tags.is_empty() {
                String::new()
            } else {
                format!(" | Tags: {}", tags.join(", "))
            };
            let salary = job.get("salaryRange").and_then(|v| v.as_str()).unwrap_or("");
            let salary_str = if !salary.is_empty() && salary != "Not listed" {
                format!(" | {salary}")
            } else {
                String::new()
            };
            format!(
                "#{} {} at {} ({}) [{}]{}{}",
                idx + 1,
                job.get("title").and_then(|v| v.as_str()).unwrap_or(""),
                job.get("company").and_then(|v| v.as_str()).unwrap_or(""),
                job.get("location").and_then(|v| v.as_str()).unwrap_or(""),
                job.get("workMode").and_then(|v| v.as_str()).unwrap_or(""),
                salary_str,
                tags_str
            )
        })
        .collect::<Vec<_>>()
        .join("\n")
}

fn format_active_job_for_prompt(active: Option<&Value>) -> String {
    let Some(job) = active else {
        return "None.".to_string();
    };
    let get = |k: &str| job.get(k).and_then(|v| v.as_str()).unwrap_or("");
    let loc = get("location");
    let mode = get("workMode");
    let salary = get("salaryRange");
    let has_desc = !get("fullDescription").is_empty();
    [
        format!("- Title: {}", get("title")),
        format!("- Company: {}", get("company")),
        format!("- Location: {}", if loc.is_empty() { "Not specified" } else { loc }),
        format!("- Work Mode: {}", if mode.is_empty() { "Not specified" } else { mode }),
        format!("- Salary: {}", if salary.is_empty() { "Not listed" } else { salary }),
        format!("- Full Description Loaded: {}", if has_desc { "Yes" } else { "No" }),
    ]
    .join("\n")
}

fn format_profile_summary(profile: Option<&Value>, stats: Option<&Value>, resume_text: &str) -> String {
    let p = profile.and_then(|v| v.as_object());
    let get_p = |keys: &[&str], max: usize| -> String {
        if let Some(obj) = p {
            for key in keys {
                let val = sanitize_line(obj.get(*key), max);
                if !val.is_empty() {
                    return val;
                }
            }
        }
        String::new()
    };
    let full_name = get_p(&["fullName", "name"], 120);
    let headline = get_p(&["headline"], 160);
    let target_role = get_p(&["targetRole"], 140);
    let experience_level = get_p(&["experienceLevel"], 60);
    let work_preference = get_p(&["workPreference"], 60);
    let location = get_p(&["location"], 120);
    let skills = p
        .and_then(|o| o.get("skills"))
        .map(|v| sanitize_string_array(Some(v), 25, 60))
        .unwrap_or_default();
    let count_array = |key: &str| -> usize {
        p.and_then(|o| o.get(key))
            .and_then(|v| v.as_array())
            .map(|a| a.len())
            .unwrap_or(0)
    };
    let completeness = stats
        .and_then(|s| s.get("profileCompleteness"))
        .map(|v| parse_u8_value(Some(v)))
        .filter(|n| n.is_finite())
        .map(|n| format!("{}%", n.round().clamp(0.0, 100.0) as i64))
        .unwrap_or_else(|| "Unknown".to_string());
    let applied = stats
        .and_then(|s| s.get("appliedCount"))
        .map(|v| parse_u8_value(Some(v)))
        .filter(|n| n.is_finite())
        .map(|n| format!("{}", n.round().max(0.0) as i64))
        .unwrap_or_else(|| "0".to_string());
    let history = stats
        .and_then(|s| s.get("historyCount"))
        .map(|v| parse_u8_value(Some(v)))
        .filter(|n| n.is_finite())
        .map(|n| format!("{}", n.round().max(0.0) as i64))
        .unwrap_or_else(|| "0".to_string());

    [
        format!("- Name: {}", if full_name.is_empty() { "Not set".to_string() } else { full_name }),
        format!("- Headline: {}", if headline.is_empty() { "Not set".to_string() } else { headline }),
        format!("- Target Role: {}", if target_role.is_empty() { "Not set".to_string() } else { target_role }),
        format!("- Experience Level: {}", if experience_level.is_empty() { "Not set".to_string() } else { experience_level }),
        format!("- Work Preference: {}", if work_preference.is_empty() { "Not set".to_string() } else { work_preference }),
        format!("- Location: {}", if location.is_empty() { "Not set".to_string() } else { location }),
        format!(
            "- Skills ({}): {}",
            skills.len(),
            if skills.is_empty() { "None listed".to_string() } else { skills.join(", ") }
        ),
        format!("- Experiences Count: {}", count_array("experiences")),
        format!("- Projects Count: {}", count_array("projects")),
        format!("- Education Count: {}", count_array("education")),
        format!(
            "- Resume Text Available: {}",
            if resume_text.trim().chars().count() >= 80 {
                format!("Yes ({} chars)", resume_text.trim().chars().count())
            } else {
                "No".to_string()
            }
        ),
        format!("- Profile Completeness: {completeness}"),
        format!("- Applications Tracked: {applied}"),
        format!("- Past AI Runs: {history}"),
    ]
    .join("\n")
}

fn format_history(raw: Option<&Value>) -> String {
    let Some(Value::Array(items)) = raw else {
        return "No prior conversation turns.".to_string();
    };
    let start = items.len().saturating_sub(10);
    let lines: Vec<String> = items[start..]
        .iter()
        .filter_map(|item| {
            if !item.is_object() {
                return None;
            }
            let content = sanitize_multiline(item.get("content"), 1200);
            if content.is_empty() {
                return None;
            }
            let role = item.get("role").and_then(|v| v.as_str()).unwrap_or("");
            let speaker = if role == "assistant" { "Copilot" } else { "User" };
            Some(format!("{speaker}: {content}"))
        })
        .collect();
    if lines.is_empty() {
        "No prior conversation turns.".to_string()
    } else {
        lines.join("\n")
    }
}

fn derive_job_query_from_context(message: &str, profile: Option<&Value>) -> String {
    let stop_words: HashSet<&str> = [
        "please", "can", "you", "could", "help", "me", "find", "search", "for", "show",
        "looking", "look", "get", "i", "want", "need", "any", "some", "open", "live",
        "available", "jobs", "job", "roles", "role", "positions", "position", "openings",
        "opening", "opportunities", "near", "all", "over", "anywhere", "global", "globally",
        "worldwide", "no", "filter", "in", "a", "an", "the",
    ]
    .into_iter()
    .collect();
    let cleaned: String = message
        .split_whitespace()
        .filter(|w| {
            let lower = w.trim_matches(|c: char| !c.is_alphanumeric()).to_lowercase();
            !stop_words.contains(lower.as_str())
        })
        .collect::<Vec<_>>()
        .join(" ");
    let cleaned: String = cleaned
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '+' | '#' | '.' | ' ' | '-' | '_'))
        .collect();
    let cleaned = cleaned.split_whitespace().collect::<Vec<_>>().join(" ");
    let cleaned = truncate_chars(cleaned.trim(), 80);
    if cleaned.chars().count() >= 2 {
        return cleaned;
    }
    if let Some(p) = profile.and_then(|v| v.as_object()) {
        let target_role = sanitize_line(p.get("targetRole"), 80);
        if !target_role.is_empty() {
            return target_role;
        }
        let skills = sanitize_string_array(p.get("skills"), 3, 40);
        if !skills.is_empty() {
            return skills.join(" ");
        }
    }
    "software engineer".to_string()
}

struct JobSearchParams {
    query: String,
    location: String,
    remote_only: bool,
}

fn sanitize_job_search(raw: Option<&Value>, message: &str, profile: Option<&Value>) -> JobSearchParams {
    let rec = raw.and_then(|v| v.as_object());
    let lower_msg = message.to_lowercase();
    let wants_global = ["all over", "anywhere", "global", "globally", "worldwide", "no filter", "any location", "everywhere"]
        .iter()
        .any(|p| lower_msg.contains(p));
    let raw_query = rec.map(|r| sanitize_line(r.get("query"), 120)).unwrap_or_default();
    let location = if wants_global {
        String::new()
    } else {
        rec.map(|r| sanitize_line(r.get("location"), 80)).unwrap_or_default()
    };
    let remote_only = if wants_global {
        false
    } else if let Some(r) = rec {
        r.get("remoteOnly").and_then(|v| v.as_bool()) == Some(true)
    } else {
        lower_msg.contains("remote")
    };
    let query = if raw_query.is_empty() {
        derive_job_query_from_context(message, profile)
    } else {
        raw_query
    };
    JobSearchParams {
        query,
        location,
        remote_only,
    }
}

fn parse_explicit_job_index_from_message(message: &str) -> Option<usize> {
    let re_hash = regex::Regex::new(r"#\s*(\d{1,2})\b").ok()?;
    if let Some(cap) = re_hash.captures(message) {
        if let Ok(n) = cap[1].parse::<usize>() {
            if (1..=10).contains(&n) {
                return Some(n);
            }
        }
    }
    let re_num = regex::Regex::new(r"(?i)\b(?:job|role|listing|option|number|no\.?)\s*(\d{1,2})\b").ok()?;
    if let Some(cap) = re_num.captures(message) {
        if let Ok(n) = cap[1].parse::<usize>() {
            if (1..=10).contains(&n) {
                return Some(n);
            }
        }
    }
    let ordinals = [
        (r"(?i)\b(first|1st)\b", 1usize),
        (r"(?i)\b(second|2nd)\b", 2),
        (r"(?i)\b(third|3rd)\b", 3),
        (r"(?i)\b(fourth|4th)\b", 4),
        (r"(?i)\b(fifth|5th)\b", 5),
    ];
    for (pattern, idx) in ordinals {
        if let Ok(re) = regex::Regex::new(pattern) {
            if re.is_match(message) {
                return Some(idx);
            }
        }
    }
    None
}

fn resolve_selected_job_index(raw: Option<&Value>, message: &str) -> Option<usize> {
    match raw {
        Some(Value::Number(n)) => n
            .as_i64()
            .filter(|v| *v >= 1)
            .map(|v| (v as usize).min(10)),
        Some(Value::String(s)) => s.trim().parse::<usize>().ok().filter(|n| (1..=10).contains(n)),
        _ => parse_explicit_job_index_from_message(message),
    }
}

fn has_real_user_resume_info(resume_text: &str, profile: Option<&Value>) -> bool {
    if resume_text.trim().chars().count() >= 80 {
        return true;
    }
    let Some(p) = profile.and_then(|v| v.as_object()) else {
        return false;
    };
    if !sanitize_string_array(p.get("skills"), 25, 60).is_empty() {
        return true;
    }
    if p.get("experiences").and_then(|v| v.as_array()).map(|a| !a.is_empty()).unwrap_or(false) {
        return true;
    }
    if p.get("projects").and_then(|v| v.as_array()).map(|a| !a.is_empty()).unwrap_or(false) {
        return true;
    }
    if sanitize_multiline(p.get("summary"), 1500).chars().count() >= 60 {
        return true;
    }
    false
}

fn normalize_ats_template_name(raw: &str) -> String {
    let cleaned = raw.trim();
    if cleaned.is_empty() {
        return "Modern Tech ATS".to_string();
    }
    if let Some(exact) = ATS_TEMPLATES
        .iter()
        .find(|n| n.eq_ignore_ascii_case(cleaned))
    {
        return exact.to_string();
    }
    let lower = cleaned.to_lowercase();
    if lower.contains("faang") || lower.contains("single") {
        return "FAANG Single-Column".to_string();
    }
    if lower.contains("executive") || lower.contains("impact") {
        return "Executive Impact".to_string();
    }
    if lower.contains("graduate") || lower.contains("entry") {
        return "Graduate / Entry ATS".to_string();
    }
    if lower.contains("remote") || lower.contains("async") {
        return "Remote-First Async".to_string();
    }
    if lower.contains("classic") || lower.contains("chronological") {
        return "Classic Chronological ATS".to_string();
    }
    "Modern Tech ATS".to_string()
}

fn recommend_template_for_job(target_job: Option<&Value>, profile: Option<&Value>) -> (String, String) {
    let title = target_job
        .and_then(|j| j.get("title"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_lowercase();
    let work_mode = target_job
        .and_then(|j| j.get("workMode"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_lowercase();
    let level = profile
        .and_then(|p| p.get("experienceLevel"))
        .map(|v| sanitize_line(Some(v), 60).to_lowercase())
        .unwrap_or_default();

    static RE_EXEC: OnceLock<regex::Regex> = OnceLock::new();
    let re_exec = RE_EXEC.get_or_init(|| {
        regex::Regex::new(r"(?i)\b(vp|vice president|director|head of|chief|cto|ceo|principal|staff|executive)\b").unwrap()
    });
    if re_exec.is_match(&title) || level.contains("lead") || level.contains("staff") {
        return (
            "Executive Impact".to_string(),
            "It highlights leadership scope, strategic outcomes, and high-level impact cleanly for senior and leadership roles.".to_string(),
        );
    }
    static RE_GRAD: OnceLock<regex::Regex> = OnceLock::new();
    let re_grad = RE_GRAD.get_or_init(|| {
        regex::Regex::new(r"(?i)\b(intern|junior|entry|graduate|new grad|trainee|working student)\b").unwrap()
    });
    if re_grad.is_match(&title) || level.contains("junior") {
        return (
            "Graduate / Entry ATS".to_string(),
            "It puts education, technical projects, and core skills front and center so ATS parsers score early-career profiles strongly.".to_string(),
        );
    }
    if work_mode.contains("remote") || title.contains("remote") {
        return (
            "Remote-First Async".to_string(),
            "It emphasizes distributed collaboration, ownership, and measurable deliverables tailored for remote-first teams.".to_string(),
        );
    }
    static RE_TECH: OnceLock<regex::Regex> = OnceLock::new();
    let re_tech = RE_TECH.get_or_init(|| {
        regex::Regex::new(r"(?i)\b(distributed|systems|machine learning|ml|ai|backend|infrastructure|platform|algorithms|compiler)\b").unwrap()
    });
    if re_tech.is_match(&title) {
        return (
            "FAANG Single-Column".to_string(),
            "Its dense, single-column technical layout maximizes ATS keyword parsing and keeps engineering achievements scannable.".to_string(),
        );
    }
    static RE_ENG: OnceLock<regex::Regex> = OnceLock::new();
    let re_eng = RE_ENG.get_or_init(|| {
        regex::Regex::new(r"(?i)\b(software|engineer|developer|frontend|full[- ]?stack|devops|cloud|data|mobile|qa|sre|security)\b").unwrap()
    });
    if re_eng.is_match(&title) {
        return (
            "Modern Tech ATS".to_string(),
            "It pairs a crisp ATS-safe single-column hierarchy with dedicated skills and engineering impact sections.".to_string(),
        );
    }
    (
        "Classic Chronological ATS".to_string(),
        "Its clean reverse-chronological layout parses reliably across every major ATS and highlights career progression clearly.".to_string(),
    )
}

fn build_candidate_profile_block(resume_text: &str, profile: Option<&Value>) -> String {
    let mut parts: Vec<String> = Vec::new();
    if !resume_text.trim().is_empty() {
        parts.push(format!(
            "USER'S RESUME TEXT:\n{}",
            truncate_chars(resume_text.trim(), 8000)
        ));
    }
    if let Some(p) = profile.and_then(|v| v.as_object()) {
        let mut lines: Vec<String> = Vec::new();
        let get_line = |keys: &[&str], max: usize| -> String {
            for key in keys {
                let v = sanitize_line(p.get(*key), max);
                if !v.is_empty() {
                    return v;
                }
            }
            String::new()
        };
        let full_name = get_line(&["fullName", "name"], 140);
        let email = get_line(&["email"], 140);
        let phone = get_line(&["phone"], 60);
        let headline = get_line(&["headline"], 180);
        let location = get_line(&["location"], 140);
        let target_role = get_line(&["targetRole"], 140);
        let experience_level = get_line(&["experienceLevel"], 60);
        let summary = sanitize_multiline(p.get("summary"), 1500);
        let skills = sanitize_string_array(p.get("skills"), 40, 60);
        let portfolio = sanitize_external_url(p.get("portfolioUrl"), 300);
        let github = sanitize_external_url(p.get("githubUrl"), 300);
        let linkedin = sanitize_external_url(p.get("linkedinUrl"), 300);

        if !full_name.is_empty() { lines.push(format!("Name: {full_name}")); }
        if !email.is_empty() { lines.push(format!("Email: {email}")); }
        if !phone.is_empty() { lines.push(format!("Phone: {phone}")); }
        if !location.is_empty() { lines.push(format!("Location: {location}")); }
        if !headline.is_empty() { lines.push(format!("Headline: {headline}")); }
        if !target_role.is_empty() { lines.push(format!("Target Role: {target_role}")); }
        if !experience_level.is_empty() { lines.push(format!("Experience Level: {experience_level}")); }
        if let Some(v) = portfolio { lines.push(format!("Portfolio: {v}")); }
        if let Some(v) = github { lines.push(format!("GitHub: {v}")); }
        if let Some(v) = linkedin { lines.push(format!("LinkedIn: {v}")); }
        if !summary.is_empty() { lines.push(format!("Summary: {summary}")); }
        if !skills.is_empty() { lines.push(format!("Skills: {}", skills.join(", "))); }

        for (key, label, limit) in [
            ("experiences", "Experiences", 8usize),
            ("projects", "Projects", 8),
            ("education", "Education", 5),
        ] {
            if let Some(arr) = p.get(key).and_then(|v| v.as_array()) {
                if !arr.is_empty() {
                    let slice: Vec<&Value> = arr.iter().take(limit).collect();
                    let serialized = serde_json::to_string_pretty(&slice).unwrap_or_default();
                    lines.push(format!("{label}:\n{serialized}"));
                }
            }
        }
        if !lines.is_empty() {
            parts.push(format!("USER'S STRUCTURED PROFILE:\n{}", lines.join("\n")));
        }
    }
    parts.join("\n\n")
}

async fn generate_tailored_resume_and_cover_letter(
    http: &reqwest::Client,
    provider: &str,
    model: &str,
    target_job: Option<&Value>,
    resume_text: &str,
    profile: Option<&Value>,
    user_message: &str,
) -> Result<(Value, String), AiError> {
    let target_role = target_job
        .and_then(|j| j.get("title"))
        .and_then(|v| v.as_str())
        .unwrap_or("Target Role")
        .to_string();
    let target_company = target_job
        .and_then(|j| j.get("company"))
        .and_then(|v| v.as_str())
        .unwrap_or("Target Company")
        .to_string();

    let mut job_details: Vec<String> = vec![
        format!("Role: {target_role}"),
        format!("Company: {target_company}"),
    ];
    if let Some(j) = target_job.and_then(|v| v.as_object()) {
        for (key, label) in [
            ("location", "Location"),
            ("workMode", "Work Mode"),
            ("salaryRange", "Salary Range"),
        ] {
            let val = j.get(key).and_then(|v| v.as_str()).unwrap_or("");
            if !val.is_empty() {
                job_details.push(format!("{label}: {val}"));
            }
        }
        let tags = sanitize_string_array(j.get("tags"), 10, 60);
        if !tags.is_empty() {
            job_details.push(format!("Tags: {}", tags.join(", ")));
        }
        for (key, label) in [("responsibilities", "Responsibilities"), ("requirements", "Requirements")] {
            let items = sanitize_string_array(j.get(key), 15, 240);
            if !items.is_empty() {
                job_details.push(format!(
                    "{label}:\n{}",
                    items.iter().map(|r| format!("- {r}")).collect::<Vec<_>>().join("\n")
                ));
            }
        }
        let desc = j
            .get("fullDescription")
            .and_then(|v| v.as_str())
            .filter(|s| !s.is_empty())
            .or_else(|| j.get("summary").and_then(|v| v.as_str()))
            .unwrap_or("");
        if !desc.is_empty() {
            job_details.push(format!("Job Description:\n{}", truncate_chars(desc, 6000)));
        }
    }

    let candidate_block = build_candidate_profile_block(resume_text, profile);
    let prompt = format!(
        "You are an expert ATS resume strategist and career writer.\nSelect the SINGLE BEST ATS template from this exact list:\n- \"Classic Chronological ATS\"\n- \"Modern Tech ATS\"\n- \"Graduate / Entry ATS\"\n- \"FAANG Single-Column\"\n- \"Executive Impact\"\n- \"Remote-First Async\"\n\nThen write a tailored, clean, ATS-ready plain-text resume AND a tailored cover letter for the exact target job using ONLY the candidate's real background provided below.\n\nSTRICT GROUNDING RULES:\n- NEVER invent companies, job titles, degrees, dates, certifications, skills, or fake metrics/percentages not present in the candidate's real data.\n- Reorder, emphasize, and phrase the candidate's real experience, projects, and skills to align naturally with the target job's real keywords and requirements.\n- If a contact detail (like email or phone) is missing from the candidate data, omit it cleanly rather than inventing fake values.\n- Return ONLY valid JSON matching the exact schema below.\n\nTARGET JOB:\n{}\n\nCANDIDATE'S REAL BACKGROUND:\n{candidate_block}\n\nUSER'S REQUEST:\n{user_message}\n\nReturn ONLY valid JSON:\n{{\n  \"templateName\": \"Classic Chronological ATS\" | \"Modern Tech ATS\" | \"Graduate / Entry ATS\" | \"FAANG Single-Column\" | \"Executive Impact\" | \"Remote-First Async\",\n  \"templateReason\": \"1-2 sentences explaining why this template fits the target role and candidate best\",\n  \"tailoredResume\": \"Complete, clean, ATS-ready plain-text resume with clear section headings and bullet points\",\n  \"coverLetter\": \"Complete, tailored, natural cover letter addressed to the hiring team at the exact target company for the exact target role\"\n}}",
        job_details.join("\n")
    );

    let validate = |v: &Value| -> bool {
        v.get("tailoredResume")
            .and_then(|x| x.as_str())
            .map(|s| s.trim().chars().count() >= 80)
            .unwrap_or(false)
            && v.get("coverLetter")
                .and_then(|x| x.as_str())
                .map(|s| s.trim().chars().count() >= 80)
                .unwrap_or(false)
    };
    let gen = generate_structured_json(http, provider, model, &prompt, None, Some(&validate)).await?;
    let data = &gen.data;
    let (fallback_name, fallback_reason) = recommend_template_for_job(target_job, profile);
    let raw_template = sanitize_line(data.get("templateName"), 80);
    let template_name = normalize_ats_template_name(if raw_template.is_empty() {
        &fallback_name
    } else {
        &raw_template
    });
    let template_reason = {
        let v = sanitize_line(data.get("templateReason"), 320);
        if v.is_empty() { fallback_reason } else { v }
    };
    let tailored_resume = sanitize_multiline(data.get("tailoredResume"), 14_000);
    let cover_letter = sanitize_multiline(data.get("coverLetter"), 6_000);

    Ok((
        json!({
            "templateName": template_name,
            "templateReason": template_reason,
            "tailoredResume": tailored_resume,
            "coverLetter": cover_letter,
            "targetRole": target_role,
            "targetCompany": target_company,
        }),
        gen.model_used,
    ))
}

async fn fetch_inline_jobs(
    http: &reqwest::Client,
    params: &JobSearchParams,
) -> (Vec<Value>, usize) {
    let future = async {
        let (jobs, _sources) = fetch_all_live_jobs(http, &params.query).await;
        let mut filters = PipelineFilters::default();
        filters.q = params.query.clone();
        filters.location = params.location.clone();
        filters.include_remote = true;
        filters.sort = "relevance".to_string();
        filters.limit = 6;
        if params.remote_only {
            filters.work_mode = vec!["remote".to_string()];
        }
        let now = chrono::Utc::now();
        let (ranked, total) = rank_and_filter_jobs(&jobs, &filters, now);
        let mapped: Vec<Value> = ranked
            .into_iter()
            .take(6)
            .map(|job| {
                let summary_raw = if job.summary.is_empty() {
                    job.full_description.clone()
                } else {
                    job.summary.clone()
                };
                let summary = sanitize_line(Some(&Value::String(summary_raw)), 420);
                let mut card = json!({
                    "id": job.id,
                    "title": job.title,
                    "company": job.company,
                    "location": job.location,
                    "workMode": job.work_mode,
                    "salaryRange": job.salary_range,
                    "postedAgo": job.posted_ago,
                    "source": job.source,
                    "tags": job.tags.iter().take(5).cloned().collect::<Vec<_>>(),
                });
                if !job.source_url.is_empty() {
                    card["sourceUrl"] = json!(job.source_url);
                }
                if !summary.is_empty() {
                    card["summary"] = json!(summary);
                }
                card
            })
            .collect();
        (mapped, total)
    };

    match tokio::time::timeout(std::time::Duration::from_secs(JOB_PIPELINE_TIMEOUT_SECS), future).await {
        Ok(result) => result,
        Err(_) => (Vec::new(), 0),
    }
}

fn is_valid_assistant_payload(data: &Value) -> bool {
    if !data.is_object() {
        return false;
    }
    let reply_ok = data
        .get("reply")
        .and_then(|v| v.as_str())
        .map(|s| !s.trim().is_empty())
        .unwrap_or(false);
    if !reply_ok {
        return false;
    }
    match data.get("suggestedActions") {
        Some(Value::Array(_)) | Some(Value::Null) | None => true,
        _ => false,
    }
}

fn parse_payload_value(payload: &crate::ai_handlers::Payload, key: &str) -> Option<Value> {
    let raw = payload.fields.get(key)?;
    if let Ok(v) = serde_json::from_str::<Value>(raw) {
        return Some(v);
    }
    Some(Value::String(raw.clone()))
}

pub async fn assistant(
    State(state): State<AppState>,
    headers: HeaderMap,
    request: Request,
) -> Response {
    let (limit, is_authenticated) = match rate_guard(&state, &headers) {
        Ok(l) => l,
        Err(resp) => return resp,
    };
    let headers_out = rate_headers(&limit);

    let result = async {
        let payload = read_payload(&state, &headers, request).await?;
        let message = truncate_chars(&clamp_input_text(&payload.get("message")), 4000);
        if message.trim().is_empty() {
            return Err(AiError::new(400, "message is required."));
        }
        let provider = normalize_provider(&payload.get("provider"));
        let requested_model = {
            let m = payload.get("model");
            if m.trim().is_empty() {
                default_model_for(provider).to_string()
            } else {
                m.trim().to_string()
            }
        };
        let profile_val = parse_payload_value(&payload, "profile").filter(|v| v.is_object());
        let stats_val = parse_payload_value(&payload, "stats").filter(|v| v.is_object());
        let recent_jobs = sanitize_recent_jobs(parse_payload_value(&payload, "recentJobs").as_ref());
        let active_job = sanitize_active_job(parse_payload_value(&payload, "activeJob").as_ref());
        let resume_text = truncate_chars(
            &clamp_input_text(&payload.get("resumeText")),
            12_000,
        );
        let history_val = parse_payload_value(&payload, "history");

        let profile_summary = format_profile_summary(profile_val.as_ref(), stats_val.as_ref(), &resume_text);
        let history_block = format_history(history_val.as_ref());
        let recent_jobs_block = format_recent_jobs_for_prompt(&recent_jobs);
        let active_job_block = format_active_job_for_prompt(active_job.as_ref());

        let prompt = format!(
            "You are **Job Pilot AI Copilot**, a versatile, friendly, and capable AI assistant built into Job Pilot.\nThe user can ask you about ANYTHING (general questions, coding, writing, math, ideas, tech, casual chat) OR about Job Pilot career tasks (finding jobs, viewing real job details, tailoring resumes & cover letters with the best ATS template, filling/editing their user profile, interview prep, ATS scanning).\n\nUSER'S CURRENT PROFILE & WORKSPACE SUMMARY (use ONLY when relevant to a career or profile request; do NOT steer general conversations back to jobs or career tools):\n{profile_summary}\n\nRECENT REAL JOBS SHOWN IN CHAT (ground ALL job references ONLY in this real list — NEVER invent fake companies like \"XYZ GmbH\" or placeholder postings):\n{recent_jobs_block}\n\nCURRENTLY ACTIVE JOB IN CHAT:\n{active_job_block}\n\nAVAILABLE JOB PILOT WORKSPACE TOOLS (ONLY link to these internal routes when the user's request is about jobs, profile, interviews, resumes, ATS, or career advice):\n- /jobs — Find Jobs (supports ?q=<query> search query parameter, e.g. /jobs?q=frontend+react)\n- /profile — User Profile (import resume or edit career details)\n- /resume-builder — Resume Builder (ATS resume & cover letter studio)\n- /ats-scanner — ATS Scanner (keyword coverage scan)\n- /applied — Applied To (application tracker)\n\nRECENT CONVERSATION:\n{history_block}\n\nUSER'S LATEST MESSAGE:\n{message}\n\nINSTRUCTIONS:\n1. Pick the single best \"intent\" from: \"general_chat\" | \"find_jobs\" | \"job_detail\" | \"tailor_resume\" | \"fill_profile\" | \"interview_prep\" | \"resume_builder\" | \"ats_scan\" | \"career_advice\".\n2. GENERAL CONVERSATION (\"intent\": \"general_chat\"):\n   - Use \"general_chat\" whenever the user asks about a general topic unrelated to jobs, their profile, interviews, resumes, ATS scanning, or career strategy (including coding, debugging, writing, math, explanations, learning, brainstorming, productivity, ideas, tech, or casual chat).\n   - Give a crisp, concise, genuinely helpful, natural answer in \"reply\" matched to the user's question (use clear formatting, examples, or concise code snippets when helpful; do not add forced career advice).\n   - Return \"suggestedActions\": [], \"profileSuggestions\": null, \"jobSearch\": null, \"selectedJobIndex\": null, \"showUploadResumeCta\": false.\n   - Return 2-3 short, clickable \"followUpPrompts\" matching the user's topic.\n3. FINDING JOBS & INTERACTIVE FILTERING (\"intent\": \"find_jobs\"):\n   - Use \"find_jobs\" whenever the user asks for job openings, roles, or opportunities (e.g. \"look for a software job\", \"remote react roles\", \"AI jobs in Germany\", \"show jobs all over\").\n   - Populate \"jobSearch\": {{ \"query\": \"<clean role/stack keywords>\", \"location\": \"<city/country or empty string>\", \"remoteOnly\": <boolean> }}.\n   - If the user explicitly says \"all over\", \"anywhere\", \"global\", or \"no filter\", set \"location\": \"\" and \"remoteOnly\": false.\n   - Write a short, direct \"reply\" introducing the live matching listings shown right here in chat, AND ask if they want any specific filter (e.g. city/country, Remote-only, or seniority — or say \"all over\" for global results), AND mention they can ask \"more about #1\" (or click More Details on any card). NEVER deflect the user to /jobs.\n   - Set \"selectedJobIndex\": null, \"showUploadResumeCta\": false, and \"profileSuggestions\": null (unless they also shared new profile info).\n   - Return 2-3 short, clickable \"followUpPrompts\" (e.g. \"More about #1\", \"Filter by Remote only\", \"Show jobs all over\").\n4. FULL REAL JOB DETAILS (\"intent\": \"job_detail\"):\n   - Use \"job_detail\" whenever the user asks for full details, description, requirements, responsibilities, or more info about one of the jobs in RECENT REAL JOBS SHOWN IN CHAT or CURRENTLY ACTIVE JOB IN CHAT (e.g. \"more about this job\", \"all the info for the first one\", \"tell me more about #2\").\n   - Set \"selectedJobIndex\" to the 1-based integer index into RECENT REAL JOBS SHOWN IN CHAT (default 1 if omitted).\n   - Ground \"reply\" strictly in the exact real job title and company from RECENT REAL JOBS SHOWN IN CHAT / CURRENTLY ACTIVE JOB IN CHAT — NEVER invent fake companies or placeholder job descriptions. Mention that the full live posting details are loaded right below.\n   - Set \"jobSearch\": null, \"showUploadResumeCta\": false.\n   - Include \"Make a tailored resume & cover letter for this job\" in \"followUpPrompts\".\n5. TAILORED RESUME & COVER LETTER WITH BEST TEMPLATE (\"intent\": \"tailor_resume\"):\n   - Use \"tailor_resume\" whenever the user asks to create, generate, or tailor a resume and/or cover letter for a job or asks to pick the best resume template for a job (e.g. \"make a resume and choose the best template for this\", \"tailor my resume for #1\", \"write a cover letter for this role\").\n   - If the user referenced a specific numbered job from RECENT REAL JOBS SHOWN IN CHAT, set \"selectedJobIndex\" to that 1-based integer; otherwise null.\n   - Set \"jobSearch\": null.\n   - Write a concise \"reply\" grounded in the exact real target role and company (the server will check whether the user has resume/profile info and either generate the tailored resume & cover letter or prompt them to upload/share their details).\n6. FILLING OR UPDATING PROFILE (\"intent\": \"fill_profile\"):\n   - Use \"fill_profile\" whenever the user asks to fill, build, or update their profile.\n   - NEVER just say \"go to the profile page\". Instead tell them clearly and concisely: \"You can upload your PDF, image, or text resume right here and I'll extract and auto-fill your profile details for you — or you can tell me your details in chat, or open the User Profile page to fill the form yourself.\"\n   - Set \"showUploadResumeCta\": true, \"jobSearch\": null, \"selectedJobIndex\": null.\n   - Return 1 relevant action pointing to \"/profile\" and 2-3 short \"followUpPrompts\".\n7. OTHER CAREER WORKFLOWS (\"interview_prep\" | \"resume_builder\" | \"ats_scan\" | \"career_advice\"):\n   - Give a warm, clear, actionable \"reply\" tailored directly to the user's message and profile.\n   - Return 1-3 relevant \"suggestedActions\" pointing ONLY to valid internal Job Pilot routes starting with \"/\" (never external http(s) URLs). Mark the single best action with \"primary\": true.\n   - Set \"jobSearch\": null, \"selectedJobIndex\": null, and \"showUploadResumeCta\": false.\n   - Return 2-3 short, clickable \"followUpPrompts\" the user might want to ask next.\n8. \"profileSuggestions\": ONLY return a non-null object when the user explicitly shared new personal/career details in this conversation OR explicitly asked to update/fill their profile with specific details. NEVER invent fake personal information (no made-up names, locations, URLs, or skills). If the user did not share profile info, set \"profileSuggestions\" to null. When non-null, ONLY include relevant keys from: {{ \"fullName\"?, \"headline\"?, \"location\"?, \"targetRole\"?, \"experienceLevel\"?: \"Junior\" | \"Mid-level\" | \"Senior\" | \"Lead / Staff\", \"workPreference\"?: \"Remote\" | \"Hybrid\" | \"On-site\" | \"Any\", \"summary\"?, \"skillsToAdd\"?: string[], \"portfolioUrl\"?, \"githubUrl\"?, \"linkedinUrl\"? }}.\n\nReturn ONLY valid JSON matching this exact schema:\n{{\n  \"reply\": \"Clear, concise, helpful response tailored to the user's message\",\n  \"intent\": \"general_chat\" | \"find_jobs\" | \"job_detail\" | \"tailor_resume\" | \"fill_profile\" | \"interview_prep\" | \"resume_builder\" | \"ats_scan\" | \"career_advice\",\n  \"jobSearch\": null,\n  \"selectedJobIndex\": null,\n  \"showUploadResumeCta\": false,\n  \"suggestedActions\": [\n    {{\n      \"label\": \"Short action label (return [] for general_chat)\",\n      \"description\": \"One-line explanation of what this opens\",\n      \"href\": \"/jobs\",\n      \"icon\": \"search\" | \"user\" | \"mic\" | \"file\" | \"scan\" | \"briefcase\" | \"sparkles\",\n      \"primary\": true\n    }}\n  ],\n  \"followUpPrompts\": [\"Short prompt 1\", \"Short prompt 2\", \"Short prompt 3\"],\n  \"profileSuggestions\": null\n}}"
        );

        let gen = generate_structured_json(
            &state.http,
            provider,
            &requested_model,
            &prompt,
            None,
            Some(&is_valid_assistant_payload),
        )
        .await?;
        let data = &gen.data;
        let mut model_used = gen.model_used;
        let intent = normalize_intent(data.get("intent"));
        let mut reply = sanitize_multiline(data.get("reply"), 6000);

        let mut jobs: Vec<Value> = Vec::new();
        let mut total_jobs_found = 0usize;
        let mut job_search_query = String::new();
        let mut job_detail: Option<Value> = None;
        let mut generated_resume: Option<Value> = None;
        let mut needs_resume_info = false;
        let mut show_upload_resume_cta = match intent {
            "fill_profile" => true,
            "general_chat" => false,
            _ => data.get("showUploadResumeCta").and_then(|v| v.as_bool()) == Some(true),
        };

        let explicit_selected_index = resolve_selected_job_index(data.get("selectedJobIndex"), &message);

        if intent == "find_jobs" {
            let search_params = sanitize_job_search(data.get("jobSearch"), &message, profile_val.as_ref());
            job_search_query = search_params.query.clone();
            let (found, total) = fetch_inline_jobs(&state.http, &search_params).await;
            jobs = found;
            total_jobs_found = total;
        } else if intent == "job_detail" {
            let chosen_recent = if !recent_jobs.is_empty() {
                let idx = explicit_selected_index.unwrap_or(1).clamp(1, recent_jobs.len());
                Some(recent_jobs[idx - 1].clone())
            } else {
                None
            };
            let chosen = chosen_recent.or_else(|| active_job.clone());
            if let Some(chosen) = chosen {
                let url = chosen.get("sourceUrl").and_then(|v| v.as_str()).unwrap_or("").to_string();
                let title = chosen.get("title").and_then(|v| v.as_str()).unwrap_or("").to_string();
                let company = chosen.get("company").and_then(|v| v.as_str()).unwrap_or("").to_string();
                let fallback = chosen
                    .get("summary")
                    .and_then(|v| v.as_str())
                    .filter(|s| !s.is_empty())
                    .or_else(|| chosen.get("fullDescription").and_then(|v| v.as_str()))
                    .unwrap_or("")
                    .to_string();
                let hydrated = hydrate_live_job_detail(&state.http, &url, Some(&fallback), is_authenticated).await;

                let full_description = if !hydrated.full_description.is_empty() {
                    hydrated.full_description.clone()
                } else {
                    chosen
                        .get("fullDescription")
                        .and_then(|v| v.as_str())
                        .filter(|s| !s.is_empty())
                        .or_else(|| chosen.get("summary").and_then(|v| v.as_str()))
                        .unwrap_or("")
                        .to_string()
                };
                let pick_list = |hydrated_list: Vec<String>, key: &str| -> Vec<String> {
                    if !hydrated_list.is_empty() {
                        hydrated_list
                    } else {
                        sanitize_string_array(chosen.get(key), 15, 500)
                    }
                };
                let responsibilities = pick_list(hydrated.responsibilities.clone(), "responsibilities");
                let requirements = pick_list(hydrated.requirements.clone(), "requirements");
                let benefits = pick_list(hydrated.benefits.clone(), "benefits");
                let translated_from = hydrated.translated_from.clone().or_else(|| {
                    chosen
                        .get("translatedFrom")
                        .and_then(|v| v.as_str())
                        .map(|s| s.to_string())
                });

                let loc = chosen.get("location").and_then(|v| v.as_str()).unwrap_or("");
                let mode = chosen.get("workMode").and_then(|v| v.as_str()).unwrap_or("");
                let salary = chosen.get("salaryRange").and_then(|v| v.as_str()).unwrap_or("");
                let posted = chosen.get("postedAgo").and_then(|v| v.as_str()).unwrap_or("");
                let source = chosen.get("source").and_then(|v| v.as_str()).unwrap_or("");
                let id = chosen.get("id").and_then(|v| v.as_str()).filter(|s| !s.is_empty()).unwrap_or("active-job");
                let mut detail = json!({
                    "id": id,
                    "title": title,
                    "company": company,
                    "location": if loc.is_empty() { "Location not specified".to_string() } else { loc.to_string() },
                    "workMode": if mode.is_empty() { "On-site".to_string() } else { mode.to_string() },
                    "salaryRange": if salary.is_empty() { "Not listed".to_string() } else { salary.to_string() },
                    "postedAgo": if posted.is_empty() { "Recently".to_string() } else { posted.to_string() },
                    "source": if source.is_empty() { "Live Board".to_string() } else { source.to_string() },
                    "tags": chosen.get("tags").cloned().unwrap_or_else(|| json!([])),
                    "fullDescription": full_description,
                    "responsibilities": responsibilities,
                    "requirements": requirements,
                    "benefits": benefits,
                });
                if let Some(url) = chosen.get("sourceUrl").and_then(|v| v.as_str()).filter(|s| !s.is_empty()) {
                    detail["sourceUrl"] = json!(url);
                }
                if let Some(from) = &translated_from {
                    detail["translatedFrom"] = json!(from);
                }
                let reply_lower = reply.to_lowercase();
                let mentions = (!company.is_empty() && reply_lower.contains(&company.to_lowercase()))
                    || (!title.is_empty() && reply_lower.contains(&title.to_lowercase()));
                if !mentions {
                    let translated_note = match &translated_from {
                        Some(from) => format!(" (auto-translated from {from} to English)"),
                        None => String::new(),
                    };
                    reply = format!(
                        "Here are the full details for **{title}** at **{company}** ({} · {}){translated_note}. Let me know if you'd like me to choose the best ATS template and generate a tailored resume and cover letter for this role!",
                        detail["location"].as_str().unwrap_or(""),
                        detail["workMode"].as_str().unwrap_or("")
                    );
                }
                job_detail = Some(detail);
            } else {
                reply = "I don't see a job selected in our chat yet. Tell me what role you're looking for (for example, *\"find software engineer jobs\"*) and I'll pull live listings you can inspect in full detail.".to_string();
            }
        } else if intent == "tailor_resume" {
            let explicit_recent = explicit_selected_index
                .filter(|idx| *idx >= 1 && *idx <= recent_jobs.len())
                .map(|idx| recent_jobs[idx - 1].clone());
            let mut target_job = explicit_recent
                .or_else(|| active_job.clone())
                .or_else(|| recent_jobs.first().cloned());

            if !has_real_user_resume_info(&resume_text, profile_val.as_ref()) {
                let (template_name, template_reason) =
                    recommend_template_for_job(target_job.as_ref(), profile_val.as_ref());
                show_upload_resume_cta = true;
                needs_resume_info = true;
                generated_resume = None;
                let role_label = match target_job.as_ref() {
                    Some(j) => format!(
                        "**{}** at **{}**",
                        j.get("title").and_then(|v| v.as_str()).unwrap_or("this role"),
                        j.get("company").and_then(|v| v.as_str()).unwrap_or("this company")
                    ),
                    None => "this role".to_string(),
                };
                reply = format!(
                    "For {role_label}, I recommend the **{template_name}** template — {template_reason}\n\nTo tailor your resume and cover letter accurately without making anything up, would you like to **upload your existing resume PDF right here** (I'll extract your details automatically) or **share your details from scratch in chat** (name, skills, experience/projects, and education)?"
                );
            } else {
                if let Some(job) = target_job.clone() {
                    let desc_len = job
                        .get("fullDescription")
                        .and_then(|v| v.as_str())
                        .map(|s| s.chars().count())
                        .unwrap_or(0);
                    let source_url = job.get("sourceUrl").and_then(|v| v.as_str()).unwrap_or("").to_string();
                    if desc_len < 80 && !source_url.is_empty() {
                        let title = job.get("title").and_then(|v| v.as_str()).unwrap_or("").to_string();
                        let company = job.get("company").and_then(|v| v.as_str()).unwrap_or("").to_string();
                        let fallback = job.get("summary").and_then(|v| v.as_str()).unwrap_or("").to_string();
                        let hydrated = hydrate_live_job_detail(&state.http, &source_url, Some(&fallback), is_authenticated).await;
                        let mut updated = job.clone();
                        let full = if !hydrated.full_description.is_empty() {
                            hydrated.full_description
                        } else {
                            job.get("fullDescription")
                                .and_then(|v| v.as_str())
                                .map(|s| s.to_string())
                                .unwrap_or(fallback)
                        };
                        updated["fullDescription"] = json!(full);
                        updated["title"] = json!(title);
                        updated["company"] = json!(company);
                        if !hydrated.responsibilities.is_empty() {
                            updated["responsibilities"] = json!(hydrated.responsibilities);
                        }
                        if !hydrated.requirements.is_empty() {
                            updated["requirements"] = json!(hydrated.requirements);
                        }
                        if !hydrated.benefits.is_empty() {
                            updated["benefits"] = json!(hydrated.benefits);
                        }
                        target_job = Some(updated);
                    }
                }

                let (generated, used_model) = generate_tailored_resume_and_cover_letter(
                    &state.http,
                    provider,
                    &requested_model,
                    target_job.as_ref(),
                    &resume_text,
                    profile_val.as_ref(),
                    &message,
                )
                .await?;
                model_used = used_model;
                let template_name = generated
                    .get("templateName")
                    .and_then(|v| v.as_str())
                    .unwrap_or("ATS")
                    .to_string();
                let template_reason = generated
                    .get("templateReason")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string();
                let target_role = generated
                    .get("targetRole")
                    .and_then(|v| v.as_str())
                    .unwrap_or("Target Role");
                let target_company = generated
                    .get("targetCompany")
                    .and_then(|v| v.as_str())
                    .unwrap_or("Target Company");
                reply = format!(
                    "I chose the **{template_name}** template for **{target_role}** at **{target_company}** — {template_reason}\n\nYour tailored ATS resume and cover letter are ready below. You can copy them, fine-tune them in the Resume Builder, or ask me to adjust the focus or prep you for interviews."
                );
                generated_resume = Some(generated);
                needs_resume_info = false;
                show_upload_resume_cta = false;
            }
        }

        let suggested_actions: Vec<Value> = if intent == "general_chat" {
            Vec::new()
        } else if intent == "find_jobs" && !jobs.is_empty() {
            let browse_href = if job_search_query.is_empty() {
                "/jobs".to_string()
            } else {
                let encoded: String = url::form_urlencoded::byte_serialize(truncate_chars(&job_search_query, 120).as_bytes()).collect();
                format!("/jobs?q={encoded}")
            };
            vec![json!({
                "label": "Browse all in Find Jobs",
                "description": format!("View all {total_jobs_found} matching listings with filters"),
                "href": browse_href,
                "icon": "search",
            })]
        } else {
            sanitize_suggested_actions(data.get("suggestedActions"), intent)
        };

        let raw_follow_ups = sanitize_string_array(data.get("followUpPrompts"), 3, 120);
        let follow_up_prompts: Vec<String> = if intent == "job_detail" && job_detail.is_some() {
            let mut combined: Vec<Value> = vec![json!("Make a tailored resume & cover letter for this job")];
            for item in &raw_follow_ups {
                combined.push(json!(item));
            }
            combined.push(json!("Prep me for an interview for this role"));
            combined.push(json!("Show more similar jobs"));
            sanitize_string_array(Some(&Value::Array(combined)), 3, 120)
        } else if intent == "tailor_resume" && needs_resume_info {
            vec![
                "I'll share my skills and experience in chat".to_string(),
                "What details do you need from me?".to_string(),
                "Show me other matching jobs".to_string(),
            ]
        } else if intent == "tailor_resume" && generated_resume.is_some() {
            vec![
                "Prep me for an interview for this role".to_string(),
                "Run an ATS keyword check on this resume".to_string(),
                "Find more similar jobs".to_string(),
            ]
        } else {
            let fallback_follow_ups: Vec<Value> = match intent {
                "general_chat" => vec![
                    json!("Explain this in more detail"),
                    json!("Give me a practical example"),
                    json!("What should I try next?"),
                ],
                "find_jobs" => vec![
                    json!("More about #1"),
                    json!("Filter by Remote only"),
                    json!("Show jobs all over"),
                ],
                _ => vec![
                    json!("Find roles matching my skills"),
                    json!("Help me prep for an interview"),
                    json!("Review my profile completeness"),
                ],
            };
            if raw_follow_ups.len() >= 2 {
                raw_follow_ups
            } else {
                let mut combined: Vec<Value> = raw_follow_ups.iter().map(|s| json!(s)).collect();
                combined.extend(fallback_follow_ups);
                sanitize_string_array(Some(&Value::Array(combined)), 3, 120)
            }
        };

        let profile_suggestions: Option<Value> = if intent == "general_chat" {
            None
        } else {
            sanitize_profile_suggestions(data.get("profileSuggestions"))
        };

        let provider_final = provider_used_from_model(&model_used, provider);
        Ok::<Value, AiError>(json!({
            "reply": reply,
            "intent": intent,
            "suggestedActions": suggested_actions,
            "followUpPrompts": follow_up_prompts,
            "profileSuggestions": profile_suggestions,
            "jobs": jobs,
            "totalJobsFound": total_jobs_found,
            "jobSearchQuery": job_search_query,
            "jobDetail": job_detail,
            "generatedResume": generated_resume,
            "needsResumeInfo": needs_resume_info,
            "showUploadResumeCta": show_upload_resume_cta,
            "providerUsed": provider_final,
            "modelUsed": model_used,
            "rateLimit": { "remainingDay": limit.remaining_day },
        }))
    }
    .await;

    match result {
        Ok(body) => json_response(StatusCode::OK, body, &headers_out),
        Err(err) => ai_error_response(err, &headers_out),
    }
}

#[allow(dead_code)]
fn _keep_constants_used() {
    let _ = (ALLOWED_INTENTS.len(), FETCH_TIMEOUT_SECS);
}
