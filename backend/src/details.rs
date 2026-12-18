use std::{
    collections::HashMap,
    net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr},
    sync::{Mutex, OnceLock},
    time::{Duration, Instant},
};

use regex::Regex;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use url::Url;

use crate::{
    ai::{generate_structured_json, sanitize_multiline},
    scraper::{extract_job_sections, strip_html_to_text},
};

const CACHE_TTL_SECS: u64 = 30 * 60;
const MAX_CACHE_ENTRIES: usize = 500;
const FETCH_TIMEOUT_SECS: u64 = 10;
const MAX_DESCRIPTION_CHARS: usize = 12_000;
const MAX_HTML_BYTES: usize = 2 * 1024 * 1024;
const MAX_REDIRECT_HOPS: usize = 4;
const BROWSER_USER_AGENT: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HydratedJobDetail {
    pub fetched: bool,
    pub full_description: String,
    pub responsibilities: Vec<String>,
    pub requirements: Vec<String>,
    pub benefits: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub translated_from: Option<String>,
}

fn empty_failure() -> HydratedJobDetail {
    HydratedJobDetail {
        fetched: false,
        full_description: String::new(),
        responsibilities: Vec::new(),
        requirements: Vec::new(),
        benefits: Vec::new(),
        translated_from: None,
    }
}

fn is_globally_routable_v4(v4: Ipv4Addr) -> bool {
    let o = v4.octets();
    let is_cgnat = o[0] == 100 && (o[1] & 0b1100_0000) == 64; // 100.64.0.0/10
    let is_this_net = o[0] == 0; // 0.0.0.0/8
    let is_benchmark = o[0] == 198 && (o[1] == 18 || o[1] == 19); // 198.18.0.0/15
    let is_reserved = o[0] >= 240; // 240.0.0.0/4
    !(v4.is_loopback()
        || v4.is_private()
        || v4.is_link_local()
        || v4.is_unspecified()
        || v4.is_broadcast()
        || v4.is_multicast()
        || v4.is_documentation()
        || is_cgnat
        || is_this_net
        || is_benchmark
        || is_reserved)
}

fn is_globally_routable_v6(v6: Ipv6Addr) -> bool {
    if let Some(mapped) = v6.to_ipv4_mapped() {
        return is_globally_routable_v4(mapped);
    }
    let segs = v6.segments();
    let is_ula = (segs[0] & 0xfe00) == 0xfc00; // fc00::/7
    let is_link_local = (segs[0] & 0xffc0) == 0xfe80; // fe80::/10
    let is_site_local = (segs[0] & 0xffc0) == 0xfec0; // fec0::/10
    let is_doc = segs[0] == 0x2001 && segs[1] == 0x0db8; // 2001:db8::/32
    !(v6.is_loopback()
        || v6.is_unspecified()
        || v6.is_multicast()
        || is_ula
        || is_link_local
        || is_site_local
        || is_doc)
}

fn is_globally_routable_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => is_globally_routable_v4(v4),
        IpAddr::V6(v6) => is_globally_routable_v6(v6),
    }
}

fn is_disallowed_hostname(raw_host: &str) -> bool {
    let normalized = raw_host.to_lowercase();
    let trimmed = normalized.trim_end_matches('.');
    let host = trimmed.trim_start_matches('[').trim_end_matches(']');
    if host.is_empty() {
        return true;
    }
    if host == "localhost"
        || host.ends_with(".localhost")
        || host.ends_with(".local")
        || host.ends_with(".internal")
    {
        return true;
    }
    if let Ok(ip) = host.parse::<IpAddr>() {
        return !is_globally_routable_ip(ip);
    }
    if !host.contains('.') && !host.contains(':') {
        return true;
    }
    false
}

async fn resolve_and_validate_url(url: &Url) -> Option<(String, SocketAddr)> {
    let host = url.host_str()?;
    if is_disallowed_hostname(host) {
        return None;
    }
    let port = url.port_or_known_default()?;
    let lookup_target = host.trim_start_matches('[').trim_end_matches(']');
    let addrs = tokio::time::timeout(
        Duration::from_secs(3),
        tokio::net::lookup_host((lookup_target, port)),
    )
    .await
    .ok()?
    .ok()?;
    let mut chosen: Option<SocketAddr> = None;
    for addr in addrs {
        if !is_globally_routable_ip(addr.ip()) {
            return None;
        }
        if chosen.is_none() {
            chosen = Some(addr);
        }
    }
    chosen.map(|addr| (lookup_target.to_string(), addr))
}

pub fn is_safe_external_url(raw_url: &str) -> Option<Url> {
    let trimmed = raw_url.trim();
    if trimmed.is_empty() {
        return None;
    }
    let parsed = Url::parse(trimmed).ok()?;
    if parsed.scheme() != "http" && parsed.scheme() != "https" {
        return None;
    }
    if !parsed.username().is_empty() || parsed.password().is_some() {
        return None;
    }
    let host = parsed.host_str()?;
    if is_disallowed_hostname(host) {
        return None;
    }
    Some(parsed)
}

struct DetailCacheEntry {
    expires_at: Instant,
    data: HydratedJobDetail,
}

fn detail_cache() -> &'static Mutex<HashMap<String, DetailCacheEntry>> {
    static CACHE: OnceLock<Mutex<HashMap<String, DetailCacheEntry>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

fn get_cached_detail(url: &str) -> Option<HydratedJobDetail> {
    let mut guard = detail_cache().lock().ok()?;
    if let Some(entry) = guard.get(url) {
        if entry.expires_at > Instant::now() {
            return Some(entry.data.clone());
        }
        guard.remove(url);
    }
    None
}

fn set_cached_detail(url: &str, data: &HydratedJobDetail) {
    if let Ok(mut guard) = detail_cache().lock() {
        let now = Instant::now();
        if guard.len() >= MAX_CACHE_ENTRIES {
            guard.retain(|_, entry| entry.expires_at > now);
        }
        if guard.len() >= MAX_CACHE_ENTRIES {
            if let Some(oldest_key) = guard
                .iter()
                .min_by_key(|(_, entry)| entry.expires_at)
                .map(|(k, _)| k.clone())
            {
                guard.remove(&oldest_key);
            }
        }
        guard.insert(
            url.to_string(),
            DetailCacheEntry {
                expires_at: now + Duration::from_secs(CACHE_TTL_SECS),
                data: data.clone(),
            },
        );
    }
}

fn is_job_posting_type(type_val: Option<&Value>) -> bool {
    match type_val {
        Some(Value::String(s)) => s == "JobPosting" || s.ends_with("/JobPosting"),
        Some(Value::Array(arr)) => arr.iter().any(|item| {
            item.as_str()
                .map(|s| s == "JobPosting" || s.ends_with("/JobPosting"))
                .unwrap_or(false)
        }),
        _ => false,
    }
}

fn find_job_posting_node(node: &Value) -> Option<&Value> {
    match node {
        Value::Array(items) => items.iter().find_map(find_job_posting_node),
        Value::Object(map) => {
            if is_job_posting_type(map.get("@type")) {
                return Some(node);
            }
            if let Some(graph) = map.get("@graph") {
                if let Some(found) = find_job_posting_node(graph) {
                    return Some(found);
                }
            }
            None
        }
        _ => None,
    }
}

fn json_ld_field_to_text(value: Option<&Value>) -> String {
    match value {
        Some(Value::String(s)) => strip_html_to_text(s),
        Some(Value::Array(items)) => items
            .iter()
            .filter_map(|item| item.as_str())
            .map(strip_html_to_text)
            .filter(|s| !s.is_empty())
            .map(|s| {
                if s.starts_with('•') {
                    s
                } else {
                    format!("• {s}")
                }
            })
            .collect::<Vec<_>>()
            .join("\n"),
        _ => String::new(),
    }
}

fn extract_json_ld_job_text(html: &str) -> String {
    static JSON_LD_RE: OnceLock<Regex> = OnceLock::new();
    let re = JSON_LD_RE.get_or_init(|| {
        Regex::new(r#"(?is)<script\b[^>]*type=["']application/ld\+json["'][^>]*>([\s\S]*?)</script>"#).unwrap()
    });
    for cap in re.captures_iter(html) {
        let raw = cap.get(1).map(|m| m.as_str().trim()).unwrap_or("");
        if raw.is_empty() {
            continue;
        }
        let Ok(parsed) = serde_json::from_str::<Value>(raw) else {
            continue;
        };
        let Some(job) = find_job_posting_node(&parsed) else {
            continue;
        };
        let mut parts: Vec<String> = Vec::new();
        let description = json_ld_field_to_text(job.get("description"));
        if !description.is_empty() {
            parts.push(description);
        }
        let responsibilities = json_ld_field_to_text(job.get("responsibilities"));
        if !responsibilities.is_empty() {
            parts.push(format!("Responsibilities:\n{responsibilities}"));
        }
        let qualifications = json_ld_field_to_text(job.get("qualifications"));
        if !qualifications.is_empty() {
            parts.push(format!("Requirements:\n{qualifications}"));
        }
        let benefits = json_ld_field_to_text(job.get("jobBenefits"));
        if !benefits.is_empty() {
            parts.push(format!("Benefits:\n{benefits}"));
        }
        let combined = parts.join("\n\n").trim().to_string();
        if combined.chars().count() > 80 {
            return combined;
        }
    }
    String::new()
}

fn find_json_string_field_value(body: &str, field_name: &str) -> Vec<String> {
    // Scans for "fieldName"\s*:\s*"<string>" and collects decoded string values >= 30 chars.
    let mut results = Vec::new();
    let needle = format!("\"{field_name}\"");
    let bytes: Vec<char> = body.chars().collect();
    let needle_chars: Vec<char> = needle.chars().collect();
    let mut idx = 0usize;
    while idx + needle_chars.len() <= bytes.len() {
        if bytes[idx..idx + needle_chars.len()] == needle_chars[..] {
            let mut j = idx + needle_chars.len();
            while j < bytes.len() && bytes[j].is_whitespace() {
                j += 1;
            }
            if bytes.get(j) == Some(&':') {
                j += 1;
                while j < bytes.len() && bytes[j].is_whitespace() {
                    j += 1;
                }
                if bytes.get(j) == Some(&'"') {
                    let start = j;
                    j += 1;
                    let mut escaped = false;
                    while j < bytes.len() {
                        let c = bytes[j];
                        if escaped {
                            escaped = false;
                        } else if c == '\\' {
                            escaped = true;
                        } else if c == '"' {
                            break;
                        }
                        j += 1;
                    }
                    if j < bytes.len() && bytes[j] == '"' {
                        let quoted: String = bytes[start..=j].iter().collect();
                        if quoted.len() >= 32 {
                            if let Ok(decoded) = serde_json::from_str::<String>(&quoted) {
                                if !decoded.contains("Almost ready") {
                                    results.push(decoded);
                                }
                            }
                        }
                        idx = j + 1;
                        continue;
                    }
                }
            }
        }
        idx += 1;
    }
    results
}

fn extract_longest_json_string_field(script_bodies: &[String], field_names: &[&str]) -> String {
    let mut best = String::new();
    for field in field_names {
        for body in script_bodies {
            if !body.contains(&format!("\"{field}\"")) {
                continue;
            }
            for decoded in find_json_string_field_value(body, field) {
                let normalized = strip_html_to_text(
                    &decoded.replace("\\n", "\n").replace("\r\n", "\n"),
                );
                if normalized.chars().count() > best.chars().count() {
                    best = normalized;
                }
            }
        }
    }
    best
}

fn extract_embedded_script_job_text(html: &str) -> String {
    static SCRIPT_RE: OnceLock<Regex> = OnceLock::new();
    let re = SCRIPT_RE.get_or_init(|| Regex::new(r"(?is)<script\b[^>]*>([\s\S]*?)</script>").unwrap());
    let mut script_bodies: Vec<String> = Vec::new();
    for cap in re.captures_iter(html) {
        let body = cap.get(1).map(|m| m.as_str()).unwrap_or("");
        if body.contains("\"description\"")
            || body.contains("\"responsibilitiesTextArea\"")
            || body.contains("\"requirementsMustTextArea\"")
        {
            script_bodies.push(body.to_string());
        }
    }
    if script_bodies.is_empty() {
        return String::new();
    }
    let description = extract_longest_json_string_field(&script_bodies, &["description"]);
    let responsibilities = extract_longest_json_string_field(
        &script_bodies,
        &["responsibilitiesTextArea", "responsibilities"],
    );
    let must_have = extract_longest_json_string_field(
        &script_bodies,
        &["requirementsMustTextArea", "requirements", "qualifications"],
    );
    let nice_to_have =
        extract_longest_json_string_field(&script_bodies, &["requirementsNiceTextArea"]);

    let mut parts: Vec<String> = Vec::new();
    if !description.is_empty() {
        parts.push(description);
    }
    if !responsibilities.is_empty() {
        parts.push(format!("Responsibilities:\n{responsibilities}"));
    }
    if !must_have.is_empty() || !nice_to_have.is_empty() {
        let req_text = [must_have, nice_to_have]
            .into_iter()
            .filter(|s| !s.is_empty())
            .collect::<Vec<_>>()
            .join("\n");
        parts.push(format!("Requirements:\n{req_text}"));
    }
    let combined = parts.join("\n\n").trim().to_string();
    if combined.chars().count() >= 160 {
        combined
    } else {
        String::new()
    }
}

fn extract_html_job_text(html: &str) -> String {
    static TAG_REGEXES: OnceLock<Vec<Regex>> = OnceLock::new();
    let regexes = TAG_REGEXES.get_or_init(|| {
        ["script", "style", "noscript", "svg", "nav", "header", "footer", "dialog"]
            .iter()
            .filter_map(|tag| Regex::new(&format!(r"(?is)<{tag}\b[^>]*>[\s\S]*?</{tag}>")).ok())
            .collect()
    });
    let mut cleaned = html.to_string();
    for re in regexes {
        cleaned = re.replace_all(&cleaned, " ").to_string();
    }
    strip_html_to_text(&cleaned)
}

fn detect_non_english_language(text: &str) -> Option<&'static str> {
    let sample: String = text.chars().take(4000).collect();
    if sample.trim().is_empty() {
        return None;
    }
    static WORD_SPLIT_RE: OnceLock<Regex> = OnceLock::new();
    let split_re = WORD_SPLIT_RE.get_or_init(|| Regex::new(r"[^\p{L}]+").unwrap());
    let words: Vec<String> = split_re
        .split(&sample.to_lowercase())
        .filter(|w| !w.is_empty())
        .map(|w| w.to_string())
        .collect();

    let languages: [(&str, &[&str]); 4] = [
        (
            "German",
            &["und", "mit", "für", "der", "die", "das", "wir", "sie", "über", "erfahrung", "kenntnisse", "aufgaben", "qualifikationen", "unser", "bereich", "zusammenarbeit"],
        ),
        (
            "French",
            &["avec", "pour", "dans", "les", "des", "nous", "vous", "expérience", "compétences"],
        ),
        (
            "Spanish",
            &["para", "con", "los", "las", "experiencia", "requisitos", "habilidades"],
        ),
        ("Dutch", &["het", "een", "van", "met", "voor", "ervaring"]),
    ];

    let mut best: Option<&'static str> = None;
    let mut best_count = 0usize;
    for (language, indicators) in languages {
        let count = words
            .iter()
            .filter(|w| indicators.contains(&w.as_str()))
            .count();
        if count >= 3 && count > best_count {
            best_count = count;
            best = Some(language);
        }
    }
    best
}

async fn translate_job_detail_to_english(
    http: &reqwest::Client,
    source_language: &str,
    full_description: &str,
    responsibilities: &[String],
    requirements: &[String],
    benefits: &[String],
) -> Result<HydratedJobDetail, String> {
    let input_payload = json!({
        "fullDescription": full_description,
        "responsibilities": responsibilities,
        "requirements": requirements,
        "benefits": benefits,
    });
    let prompt = format!(
        "Translate the following {source_language} job posting JSON into natural, accurate English.\n\nRules:\n- Return ONLY a valid JSON object with keys: \"fullDescription\" (string), \"responsibilities\" (string[]), \"requirements\" (string[]), \"benefits\" (string[]).\n- Translate all non-English text into clear, professional English while strictly preserving all facts, numbers, tools, technologies, company names, and meaning.\n- Never invent, add, or extrapolate extra bullets or details. Keep the same items in \"responsibilities\", \"requirements\", and \"benefits\" (if an array is empty, return []).\n- Preserve paragraph structure in \"fullDescription\".\n\nInput JSON:\n{input_payload}"
    );
    let validate = |v: &Value| -> bool {
        v.get("fullDescription").and_then(|x| x.as_str()).map(|s| !s.trim().is_empty()).unwrap_or(false)
            && v.get("responsibilities").map(|x| x.is_array()).unwrap_or(false)
            && v.get("requirements").map(|x| x.is_array()).unwrap_or(false)
            && v.get("benefits").map(|x| x.is_array()).unwrap_or(false)
    };
    let res = generate_structured_json(
        http,
        "groq",
        "qwen/qwen3.8-27b",
        &prompt,
        None,
        Some(&validate),
    )
    .await
    .map_err(|e| e.message)?;

    let description = sanitize_multiline(res.data.get("fullDescription"), MAX_DESCRIPTION_CHARS);
    if description.is_empty() {
        return Err("Translated description was empty.".to_string());
    }
    let normalize_list = |key: &str, fallback: &[String]| -> Vec<String> {
        match res.data.get(key) {
            Some(Value::Array(items)) => items
                .iter()
                .filter_map(|i| i.as_str())
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .collect(),
            _ => fallback.to_vec(),
        }
    };
    Ok(HydratedJobDetail {
        fetched: true,
        full_description: description,
        responsibilities: normalize_list("responsibilities", responsibilities),
        requirements: normalize_list("requirements", requirements),
        benefits: normalize_list("benefits", benefits),
        translated_from: Some(source_language.to_string()),
    })
}

async fn build_structured_and_translated_detail(
    http: &reqwest::Client,
    raw_text: &str,
    fetched: bool,
    allow_translation: bool,
) -> HydratedJobDetail {
    let full_description: String = raw_text.chars().take(MAX_DESCRIPTION_CHARS).collect::<String>().trim().to_string();
    if full_description.is_empty() {
        return empty_failure();
    }
    let (responsibilities, requirements, benefits) = extract_job_sections(&full_description);
    let mut result = HydratedJobDetail {
        fetched,
        full_description: full_description.clone(),
        responsibilities,
        requirements,
        benefits,
        translated_from: None,
    };

    if allow_translation {
        if let Some(lang) = detect_non_english_language(&full_description) {
            if let Ok(mut translated) = translate_job_detail_to_english(
                http,
                lang,
                &result.full_description,
                &result.responsibilities,
                &result.requirements,
                &result.benefits,
            )
            .await
            {
                let (tr_resp, tr_req, tr_ben) = extract_job_sections(&translated.full_description);
                if translated.responsibilities.is_empty() {
                    translated.responsibilities = tr_resp;
                }
                if translated.requirements.is_empty() {
                    translated.requirements = tr_req;
                }
                if translated.benefits.is_empty() {
                    translated.benefits = tr_ben;
                }
                translated.fetched = fetched;
                translated.translated_from = Some(lang.to_string());
                result = translated;
            }
        }
    }
    result
}

async fn hydrate_from_fallback(
    http: &reqwest::Client,
    fallback_description: Option<&str>,
    allow_translation: bool,
) -> HydratedJobDetail {
    let cleaned = fallback_description.unwrap_or("").trim().to_string();
    if cleaned.is_empty() {
        return empty_failure();
    }
    let mut detail =
        build_structured_and_translated_detail(http, &cleaned, false, allow_translation).await;
    detail.fetched = false;
    detail
}

async fn fetch_safe_html_with_redirects(initial_url: Url) -> Option<String> {
    let mut current_url = initial_url;
    for _hop in 0..=MAX_REDIRECT_HOPS {
        let (host, pinned_addr) = resolve_and_validate_url(&current_url).await?;
        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(FETCH_TIMEOUT_SECS))
            .redirect(reqwest::redirect::Policy::none())
            .resolve(&host, pinned_addr)
            .build()
            .ok()?;

        let mut resp = client
            .get(current_url.as_str())
            .header("User-Agent", BROWSER_USER_AGENT)
            .header(
                "Accept",
                "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            )
            .header("Accept-Language", "en,de")
            .send()
            .await
            .ok()?;

        let status = resp.status();
        if status.is_redirection() {
            let loc = resp.headers().get(reqwest::header::LOCATION)?.to_str().ok()?;
            let next_url = current_url.join(loc).ok()?;
            current_url = is_safe_external_url(next_url.as_str())?;
            continue;
        }

        if !status.is_success() {
            return None;
        }

        let mut buf: Vec<u8> = Vec::new();
        while let Some(chunk) = resp.chunk().await.ok()? {
            if buf.len().saturating_add(chunk.len()) > MAX_HTML_BYTES {
                buf.extend_from_slice(&chunk[..MAX_HTML_BYTES.saturating_sub(buf.len())]);
                break;
            }
            buf.extend_from_slice(&chunk);
        }
        return Some(String::from_utf8_lossy(&buf).into_owned());
    }
    None
}

pub async fn hydrate_live_job_detail(
    http: &reqwest::Client,
    url: &str,
    fallback_description: Option<&str>,
    allow_translation: bool,
) -> HydratedJobDetail {
    let Some(safe_url) = is_safe_external_url(url) else {
        return hydrate_from_fallback(http, fallback_description, allow_translation).await;
    };
    let cache_key = format!("{}|tr={}", safe_url, allow_translation);
    if let Some(cached) = get_cached_detail(&cache_key) {
        return cached;
    }

    let Some(html) = fetch_safe_html_with_redirects(safe_url).await else {
        return hydrate_from_fallback(http, fallback_description, allow_translation).await;
    };

    let mut extracted = extract_json_ld_job_text(&html);
    if extracted.is_empty() {
        extracted = extract_embedded_script_job_text(&html);
    }
    if extracted.is_empty() {
        extracted = extract_html_job_text(&html);
    }
    let full_description: String = extracted.chars().take(MAX_DESCRIPTION_CHARS).collect::<String>().trim().to_string();
    static ALMOST_READY_RE: OnceLock<Regex> = OnceLock::new();
    let almost_ready = ALMOST_READY_RE
        .get_or_init(|| Regex::new(r"(?is)almost ready[\s\S]{0,60}please refresh").unwrap());
    if full_description.is_empty() || almost_ready.is_match(&full_description) {
        return hydrate_from_fallback(http, fallback_description, allow_translation).await;
    }

    let result =
        build_structured_and_translated_detail(http, &full_description, true, allow_translation)
            .await;
    set_cached_detail(&cache_key, &result);
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blocks_private_urls() {
        assert!(is_safe_external_url("http://127.0.0.1:8080/x").is_none());
        assert!(is_safe_external_url("http://localhost/x").is_none());
        assert!(is_safe_external_url("http://10.0.0.5/x").is_none());
        assert!(is_safe_external_url("ftp://example.com/x").is_none());
        assert!(is_safe_external_url("https://boards.greenhouse.io/acme/jobs/1").is_some());
    }

    #[test]
    fn extracts_json_ld_job_posting() {
        let html = r#"<html><script type="application/ld+json">{"@context":"https://schema.org","@type":"JobPosting","description":"<p>We build great developer tools and payment platforms for global customers every day.</p>","qualifications":"<ul><li>Rust and TypeScript experience</li></ul>"}</script></html>"#;
        let text = extract_json_ld_job_text(html);
        assert!(text.contains("developer tools"));
        assert!(text.contains("Requirements:"));
        assert!(text.contains("Rust and TypeScript"));
    }

    #[test]
    fn detects_german_text() {
        let text = "Wir suchen einen Entwickler mit Erfahrung und Kenntnissen in Rust. Die Aufgaben und Qualifikationen für unser Team.";
        assert_eq!(detect_non_english_language(text), Some("German"));
        assert_eq!(detect_non_english_language("We are looking for a motivated engineer with experience and great skills."), None);
    }
}
