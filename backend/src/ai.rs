use std::{
    collections::{HashMap, HashSet},
    io::Read,
    sync::{Mutex, OnceLock},
    time::{Duration, SystemTime, UNIX_EPOCH},
};

use base64::Engine;
use flate2::read::{DeflateDecoder, ZlibDecoder};
use regex::Regex;
use serde_json::{json, Value};

pub const MAX_INPUT_CHARS: usize = 18_000;
pub const MAX_OUTPUT_TOKENS: u32 = 4096;
pub const MAX_FILE_BYTES: usize = 8 * 1024 * 1024;
const MAX_INFLATED_STREAM_BYTES: u64 = 4 * 1024 * 1024;
const MAX_INFLATED_PDF_TOTAL_BYTES: usize = 16 * 1024 * 1024;
const AUTH_MAX_PER_MINUTE: usize = 10;
const AUTH_MAX_PER_DAY: u32 = 80;
const GUEST_MAX_PER_MINUTE: usize = 4;
const GUEST_MAX_PER_DAY: u32 = 20;
const UPSTREAM_TIMEOUT_SECS: u64 = 20;
const TRANSCRIPTION_TIMEOUT_SECS: u64 = 15;
const MIN_LOCAL_PDF_TEXT_CHARS: usize = 120;

pub const GEMINI_MODELS: [&str; 4] = [
    "gemini-3.8-flash",
    "gemini-3.5-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
];
pub const GROQ_MODELS: [&str; 3] = ["qwen/qwen3.8-27b", "openai/gpt-oss-20b", "openai/gpt-oss-120b"];

#[derive(Debug, Clone)]
pub struct AiError {
    pub status: u16,
    pub message: String,
}

impl AiError {
    pub fn new(status: u16, message: impl Into<String>) -> Self {
        Self {
            status,
            message: message.into(),
        }
    }
}

pub fn normalize_provider(raw: &str) -> &'static str {
    if raw.trim() == "groq" {
        "groq"
    } else {
        "gemini"
    }
}

pub fn models_for(provider: &str) -> &'static [&'static str] {
    if provider == "groq" {
        &GROQ_MODELS
    } else {
        &GEMINI_MODELS
    }
}

pub fn default_model_for(provider: &str) -> &'static str {
    models_for(provider)
        .first()
        .copied()
        .unwrap_or("gemini-3.8-flash")
}

pub fn is_allowed_model(provider: &str, model: &str) -> bool {
    models_for(provider).iter().any(|m| *m == model)
}

pub fn provider_used_from_model(model_used: &str, fallback: &str) -> &'static str {
    if model_used.starts_with("groq") {
        "groq"
    } else if model_used.starts_with("gemini") {
        "gemini"
    } else if fallback == "groq" {
        "groq"
    } else {
        "gemini"
    }
}

pub fn gemini_key() -> Option<String> {
    std::env::var("GEMINI_API_KEY")
        .ok()
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty())
}

pub fn groq_key() -> Option<String> {
    std::env::var("GROQ_API_KEY")
        .ok()
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty())
}

pub fn provider_key(provider: &str) -> Option<String> {
    if provider == "groq" {
        groq_key()
    } else {
        gemini_key()
    }
}

// ---------------------------------------------------------------------------
// Rate limiting (same limits as the former Next.js lib/rate-limit.ts)
// ---------------------------------------------------------------------------

#[derive(Clone)]
pub struct RateLimitResult {
    pub allowed: bool,
    pub remaining_minute: usize,
    pub remaining_day: u32,
    pub retry_after_seconds: Option<u64>,
    pub reason: Option<String>,
}

struct Bucket {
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

fn rate_buckets() -> &'static Mutex<HashMap<String, Bucket>> {
    static BUCKETS: OnceLock<Mutex<HashMap<String, Bucket>>> = OnceLock::new();
    BUCKETS.get_or_init(|| Mutex::new(HashMap::new()))
}

pub fn check_rate_limit_tiered(client_id: &str, is_authenticated: bool) -> RateLimitResult {
    let max_per_minute = if is_authenticated {
        AUTH_MAX_PER_MINUTE
    } else {
        GUEST_MAX_PER_MINUTE
    };
    let max_per_day = if is_authenticated {
        AUTH_MAX_PER_DAY
    } else {
        GUEST_MAX_PER_DAY
    };

    let now = now_ms();
    let one_minute_ago = now - 60_000;
    let one_day_ms: i64 = 24 * 60 * 60_000;

    let mut guard = rate_buckets().lock().unwrap_or_else(|e| e.into_inner());
    if guard.len() > 2000 {
        guard.retain(|_, b| now - b.day_start < one_day_ms);
    }

    let bucket = guard.entry(client_id.to_string()).or_insert(Bucket {
        minute_timestamps: Vec::new(),
        day_count: 0,
        day_start: now,
    });

    if now - bucket.day_start >= one_day_ms {
        bucket.day_count = 0;
        bucket.day_start = now;
    }
    bucket.minute_timestamps.retain(|ts| *ts > one_minute_ago);

    if bucket.day_count >= max_per_day {
        let retry = ((bucket.day_start + one_day_ms - now) as f64 / 1000.0).ceil().max(1.0) as u64;
        return RateLimitResult {
            allowed: false,
            remaining_minute: 0,
            remaining_day: 0,
            retry_after_seconds: Some(retry),
            reason: Some(format!(
                "Daily free-tier safety limit reached ({max_per_day} requests/day) to protect API quota."
            )),
        };
    }

    if bucket.minute_timestamps.len() >= max_per_minute {
        let oldest = bucket.minute_timestamps.first().copied().unwrap_or(now);
        let retry = ((oldest + 60_000 - now) as f64 / 1000.0).ceil().max(1.0) as u64;
        return RateLimitResult {
            allowed: false,
            remaining_minute: 0,
            remaining_day: max_per_day.saturating_sub(bucket.day_count),
            retry_after_seconds: Some(retry),
            reason: Some(format!(
                "Rate limit reached ({max_per_minute} requests/minute). Please wait {retry}s."
            )),
        };
    }

    bucket.minute_timestamps.push(now);
    bucket.day_count += 1;

    RateLimitResult {
        allowed: true,
        remaining_minute: max_per_minute.saturating_sub(bucket.minute_timestamps.len()),
        remaining_day: max_per_day.saturating_sub(bucket.day_count),
        retry_after_seconds: None,
        reason: None,
    }
}

// ---------------------------------------------------------------------------
// Text helpers
// ---------------------------------------------------------------------------

pub fn clamp_input_text(text: &str) -> String {
    let trimmed = text.trim();
    if trimmed.chars().count() <= MAX_INPUT_CHARS {
        return trimmed.to_string();
    }
    trimmed.chars().take(MAX_INPUT_CHARS).collect()
}

pub fn truncate_chars(text: &str, max_chars: usize) -> String {
    if text.chars().count() <= max_chars {
        text.to_string()
    } else {
        text.chars().take(max_chars).collect()
    }
}

pub fn sanitize_line(value: Option<&Value>, max_chars: usize) -> String {
    let raw = match value {
        Some(Value::String(s)) => s,
        Some(Value::Number(n)) => {
            return truncate_chars(&n.to_string(), max_chars);
        }
        _ => return String::new(),
    };
    let cleaned = raw.replace(['\r', '\n'], " ");
    truncate_chars(cleaned.trim(), max_chars).trim().to_string()
}


pub fn sanitize_multiline(value: Option<&Value>, max_chars: usize) -> String {
    let Some(Value::String(raw)) = value else {
        return String::new();
    };
    let cleaned = raw.replace("\r\n", "\n").replace('\r', "\n");
    truncate_chars(cleaned.trim(), max_chars).trim().to_string()
}

pub fn sanitize_string_array(value: Option<&Value>, max_items: usize, max_item_chars: usize) -> Vec<String> {
    let Some(Value::Array(items)) = value else {
        return Vec::new();
    };
    let mut out = Vec::new();
    let mut seen: HashSet<String> = HashSet::new();
    for entry in items {
        let cleaned = sanitize_line(Some(entry), max_item_chars);
        if cleaned.is_empty() {
            continue;
        }
        let key = cleaned.to_lowercase();
        if !seen.insert(key) {
            continue;
        }
        out.push(cleaned);
        if out.len() >= max_items {
            break;
        }
    }
    out
}

// ---------------------------------------------------------------------------
// Uploaded files
// ---------------------------------------------------------------------------

#[derive(Debug, Clone)]
pub struct InlineFile {
    pub mime_type: String,
    pub base64_data: String,
}

#[derive(Debug, Clone)]
pub struct UploadFile {
    pub filename: String,
    pub content_type: String,
    pub bytes: Vec<u8>,
}

#[derive(Debug, Default)]
pub struct ParsedUpload {
    pub text_chunk: Option<String>,
    pub inline_file: Option<InlineFile>,
}

pub fn resolve_supported_mime(filename: &str, content_type: &str) -> Option<&'static str> {
    let name = filename.to_lowercase();
    let ty = content_type.to_lowercase();
    if ty.starts_with("video/") || ty.starts_with("audio/") {
        return None;
    }
    if ty.contains("pdf") || name.ends_with(".pdf") {
        return Some("application/pdf");
    }
    if ty == "image/png" || name.ends_with(".png") {
        return Some("image/png");
    }
    if ty == "image/jpeg" || name.ends_with(".jpg") || name.ends_with(".jpeg") {
        return Some("image/jpeg");
    }
    if ty == "image/webp" || name.ends_with(".webp") {
        return Some("image/webp");
    }
    if ty.starts_with("text/")
        || name.ends_with(".txt")
        || name.ends_with(".md")
        || name.ends_with(".rtf")
    {
        return Some("text/plain");
    }
    None
}

pub fn parse_uploaded_file(file: &UploadFile) -> Result<ParsedUpload, AiError> {
    if file.bytes.len() > MAX_FILE_BYTES {
        return Err(AiError::new(413, "File exceeds the 8 MB limit."));
    }
    let Some(mime) = resolve_supported_mime(&file.filename, &file.content_type) else {
        return Err(AiError::new(
            415,
            "415 Unsupported Media Type: upload a PDF, image (PNG/JPG/WEBP), or TXT/MD file.",
        ));
    };
    if mime == "text/plain" {
        let text = String::from_utf8_lossy(&file.bytes);
        return Ok(ParsedUpload {
            text_chunk: Some(truncate_chars(text.trim(), MAX_INPUT_CHARS)),
            inline_file: None,
        });
    }
    let b64 = base64::engine::general_purpose::STANDARD.encode(&file.bytes);
    Ok(ParsedUpload {
        text_chunk: None,
        inline_file: Some(InlineFile {
            mime_type: mime.to_string(),
            base64_data: b64,
        }),
    })
}

// ---------------------------------------------------------------------------
// PDF text + hyperlink extraction (port of lib/ai-server.ts)
// ---------------------------------------------------------------------------

fn map_winansi_byte(b: u8) -> &'static str {
    match b {
        0x80 => "€",
        0x82 => ",",
        0x83 => "ƒ",
        0x84 => "\"",
        0x85 => "...",
        0x86 => "†",
        0x87 => "‡",
        0x88 => "^",
        0x89 => "‰",
        0x8A => "Š",
        0x8B => "<",
        0x8C => "Œ",
        0x8E => "Ž",
        0x91 => "'",
        0x92 => "'",
        0x93 => "\"",
        0x94 => "\"",
        0x95 => "•",
        0x96 => "–",
        0x97 => "—",
        0x98 => "~",
        0x99 => "™",
        0x9A => "š",
        0x9B => ">",
        0x9C => "œ",
        0x9E => "ž",
        0x9F => "Ÿ",
        0xA0 => " ",
        0xB7 => "·",
        _ => "",
    }
}

fn push_winansi_code(out: &mut String, code: u32) {
    if code < 9 {
        return;
    }
    if code <= 0xFF {
        let b = code as u8;
        let mapped = map_winansi_byte(b);
        if !mapped.is_empty() {
            out.push_str(mapped);
            return;
        }
        // Skip unmapped C1 control bytes (0x80..=0x9F) rather than emitting control chars.
        if (0x80..=0x9F).contains(&b) {
            return;
        }
        if b == 9 || b == 10 || b == 13 || b >= 0x20 {
            out.push(b as char);
        }
        return;
    }
    if let Some(c) = char::from_u32(code) {
        if c != '\u{FFFD}' {
            out.push(c);
        }
    }
}

fn unescape_pdf_string(raw: &str) -> String {
    let chars: Vec<char> = raw.chars().collect();
    let mut out = String::new();
    let mut i = 0usize;
    while i < chars.len() {
        let ch = chars[i];
        if ch != '\\' {
            push_winansi_code(&mut out, ch as u32);
            i += 1;
            continue;
        }
        let Some(&next) = chars.get(i + 1) else {
            break;
        };
        i += 2;
        match next {
            'n' => out.push('\n'),
            'r' => out.push('\r'),
            't' => out.push('\t'),
            'b' => out.push('\u{0008}'),
            'f' => out.push('\u{000C}'),
            '(' | ')' | '\\' => out.push(next),
            '\r' => {
                if chars.get(i) == Some(&'\n') {
                    i += 1;
                }
            }
            '\n' => {}
            '0'..='7' => {
                let mut octal = next.to_string();
                let mut k = 0;
                while k < 2 {
                    match chars.get(i) {
                        Some(&d @ '0'..='7') => {
                            octal.push(d);
                            i += 1;
                            k += 1;
                        }
                        _ => break,
                    }
                }
                if let Ok(code) = u32::from_str_radix(&octal, 8) {
                    push_winansi_code(&mut out, code);
                }
            }
            other => push_winansi_code(&mut out, other as u32),
        }
    }
    out
}

fn decode_pdf_hex_string(raw: &str) -> String {
    let cleaned: String = raw.chars().filter(|c| !c.is_whitespace()).collect();
    if cleaned.len() < 2 {
        return String::new();
    }
    let padded = if cleaned.len() % 2 == 1 {
        format!("{cleaned}0")
    } else {
        cleaned
    };
    let mut bytes = Vec::with_capacity(padded.len() / 2);
    let chars: Vec<char> = padded.chars().collect();
    for pair in chars.chunks(2) {
        if pair.len() < 2 {
            break;
        }
        let hex_pair: String = pair.iter().collect();
        if let Ok(b) = u8::from_str_radix(&hex_pair, 16) {
            bytes.push(b);
        } else {
            bytes.push(0);
        }
    }
    if bytes.len() >= 2 && bytes[0] == 0xFE && bytes[1] == 0xFF {
        let mut out = String::new();
        let mut i = 2;
        while i + 1 < bytes.len() {
            let code = ((bytes[i] as u32) << 8) | bytes[i + 1] as u32;
            if code >= 9 {
                if let Some(c) = char::from_u32(code) {
                    if c != '\u{FFFD}' {
                        out.push(c);
                    }
                }
            }
            i += 2;
        }
        return out;
    }
    // If valid UTF-8 without C1 control bytes, preserve UTF-8; otherwise decode via WinAnsi.
    if let Ok(utf8) = std::str::from_utf8(&bytes) {
        if !utf8.chars().any(|c| (0x80..=0x9F).contains(&(c as u32))) {
            return utf8
                .chars()
                .filter(|c| {
                    let u = *c as u32;
                    *c != '\u{FFFD}' && (u == 9 || u == 10 || u == 13 || (0x20..=0x7E).contains(&u) || u >= 0xA0)
                })
                .collect();
        }
    }
    let mut out = String::with_capacity(bytes.len());
    for b in bytes {
        push_winansi_code(&mut out, b as u32);
    }
    out
}

fn read_pdf_literal(chars: &[char], mut i: usize) -> (String, usize) {
    // Assumes chars[i] == '('
    i += 1;
    let mut depth = 1usize;
    let mut buf = String::new();
    let len = chars.len();
    while i < len && depth > 0 {
        let ch = chars[i];
        if ch == '\\' {
            buf.push(ch);
            if i + 1 < len {
                buf.push(chars[i + 1]);
                i += 2;
            } else {
                i += 1;
            }
            continue;
        }
        if ch == '(' {
            depth += 1;
            buf.push(ch);
            i += 1;
            continue;
        }
        if ch == ')' {
            depth -= 1;
            if depth == 0 {
                i += 1;
                break;
            }
            buf.push(ch);
            i += 1;
            continue;
        }
        buf.push(ch);
        i += 1;
    }
    (unescape_pdf_string(&buf), i)
}

fn extract_pdf_operators_text(stream_text: &str) -> String {
    let chars: Vec<char> = stream_text.chars().collect();
    let len = chars.len();
    let mut chunks: Vec<String> = Vec::new();
    let mut i = 0usize;

    while i < len {
        let ch = chars[i];

        if ch == '(' {
            let (text, next_i) = read_pdf_literal(&chars, i);
            i = next_i;
            let mut j = i;
            while j < len && chars[j].is_whitespace() {
                j += 1;
            }
            let op: String = chars[j.min(len).saturating_add(0)..usize::min(j + 2, len)]
                .iter()
                .collect();
            let next_ch = chars.get(j).copied().unwrap_or('\0');
            if op == "Tj" || next_ch == '\'' || next_ch == '"' {
                if !text.is_empty() {
                    chunks.push(text);
                }
                if next_ch == '\'' || next_ch == '"' {
                    chunks.push("\n".to_string());
                }
            }
            continue;
        }

        if ch == '<' && chars.get(i + 1).copied() != Some('<') {
            if let Some(rel) = chars[i + 1..].iter().position(|c| *c == '>') {
                let end_idx = i + 1 + rel;
                let hex: String = chars[i + 1..end_idx].iter().collect();
                i = end_idx + 1;
                let mut j = i;
                while j < len && chars[j].is_whitespace() {
                    j += 1;
                }
                let op: String = chars[j..usize::min(j + 2, len)].iter().collect();
                if op == "Tj" {
                    let decoded = decode_pdf_hex_string(&hex);
                    if !decoded.is_empty() {
                        chunks.push(decoded);
                    }
                }
                continue;
            }
        }

        if ch == '[' {
            i += 1;
            let mut array_parts: Vec<String> = Vec::new();
            let mut num_buf = String::new();
            while i < len && chars[i] != ']' {
                let c = chars[i];
                if c == '(' {
                    if !num_buf.is_empty() {
                        if let Ok(k) = num_buf.parse::<f64>() {
                            if k <= -120.0 {
                                array_parts.push(" ".to_string());
                            }
                        }
                        num_buf.clear();
                    }
                    let (lit, next_i) = read_pdf_literal(&chars, i);
                    array_parts.push(lit);
                    i = next_i;
                } else if c == '<' && chars.get(i + 1).copied() != Some('<') {
                    if let Some(rel) = chars[i + 1..].iter().position(|x| *x == '>') {
                        let end_idx = i + 1 + rel;
                        if !num_buf.is_empty() {
                            if let Ok(k) = num_buf.parse::<f64>() {
                                if k <= -120.0 {
                                    array_parts.push(" ".to_string());
                                }
                            }
                            num_buf.clear();
                        }
                        let hex: String = chars[i + 1..end_idx].iter().collect();
                        array_parts.push(decode_pdf_hex_string(&hex));
                        i = end_idx + 1;
                    } else {
                        i += 1;
                    }
                } else if c.is_ascii_digit() || c == '.' || c == '-' || c == '+' {
                    num_buf.push(c);
                    i += 1;
                } else {
                    if !num_buf.is_empty() {
                        if let Ok(k) = num_buf.parse::<f64>() {
                            if k <= -120.0 {
                                array_parts.push(" ".to_string());
                            }
                        }
                        num_buf.clear();
                    }
                    i += 1;
                }
            }
            if i < len && chars[i] == ']' {
                i += 1;
            }
            let mut j = i;
            while j < len && chars[j].is_whitespace() {
                j += 1;
            }
            let op: String = chars[j..usize::min(j + 2, len)].iter().collect();
            if op == "TJ" {
                let joined: String = array_parts.concat();
                if !joined.is_empty() {
                    chunks.push(joined);
                }
            }
            continue;
        }

        if (ch == 'T' && matches!(chars.get(i + 1), Some('d') | Some('D') | Some('*')))
            || (ch == 'E' && chars.get(i + 1) == Some(&'T'))
        {
            let prev = if i > 0 { chars[i - 1] } else { ' ' };
            let next = chars.get(i + 2).copied().unwrap_or(' ');
            if prev.is_whitespace() && (next.is_whitespace() || i + 2 >= len) {
                let is_td = ch == 'T' && matches!(chars.get(i + 1), Some('d') | Some('D'));
                if is_td {
                    // Inspect preceding numeric operand (ty) in `tx ty Td` / `tx ty TD`.
                    // Horizontal moves on the same line (ty == 0) should not shatter words onto new lines.
                    let mut k = i;
                    while k > 0 && chars[k - 1].is_whitespace() {
                        k -= 1;
                    }
                    let num_end = k;
                    while k > 0
                        && (chars[k - 1].is_ascii_digit()
                            || matches!(chars[k - 1], '.' | '-' | '+'))
                    {
                        k -= 1;
                    }
                    let ty_str: String = chars[k..num_end].iter().collect();
                    let is_same_line = ty_str
                        .parse::<f64>()
                        .map(|ty| ty.abs() < 0.5)
                        .unwrap_or(false);
                    if is_same_line {
                        chunks.push(" ".to_string());
                    } else {
                        chunks.push("\n".to_string());
                    }
                } else {
                    chunks.push("\n".to_string());
                }
            }
        }

        i += 1;
    }

    chunks.concat()
}

fn extract_readable_text_runs(raw: &str) -> String {
    static READABLE_RE: OnceLock<Regex> = OnceLock::new();
    static JUNK_RE: OnceLock<Regex> = OnceLock::new();
    let re = READABLE_RE.get_or_init(|| Regex::new(r"[\x20-\x7e\n\r\t]{4,}").unwrap());
    let junk = JUNK_RE.get_or_init(|| {
        Regex::new(
            r"(?i)^(?:obj|endobj|stream|endstream|xref|trailer|startxref|BT|ET|Tf|Td|TD|Tm|Tj|TJ)$",
        )
        .unwrap()
    });
    re.find_iter(raw)
        .map(|m| m.as_str().trim())
        .filter(|seg| !seg.is_empty() && !junk.is_match(seg))
        .collect::<Vec<_>>()
        .join(" ")
}

const MAX_EXTRACTED_PDF_LINKS: usize = 25;
const BLOCKED_PDF_URI_HOSTS: [&str; 5] = [
    "w3.org",
    "ns.adobe.com",
    "purl.org",
    "schemas.openxmlformats.org",
    "openxmlformats.org",
];

fn is_blocked_pdf_uri_host(hostname: &str) -> bool {
    let host = hostname.to_lowercase().trim_end_matches('.').to_string();
    BLOCKED_PDF_URI_HOSTS
        .iter()
        .any(|blocked| host == *blocked || host.ends_with(&format!(".{blocked}")))
}

fn normalize_extracted_pdf_uri(raw: &str) -> Option<String> {
    let cleaned: String = raw
        .chars()
        .filter(|c| !c.is_control() || *c == '\t')
        .collect::<String>()
        .trim()
        .to_string();
    let cleaned: String = cleaned.chars().filter(|c| (*c as u32) >= 0x20).collect();
    if cleaned.is_empty() || cleaned.chars().count() > 500 || cleaned.chars().any(char::is_whitespace) {
        return None;
    }
    let lower = cleaned.to_lowercase();
    if !(lower.starts_with("http://") || lower.starts_with("https://") || lower.starts_with("mailto:")) {
        return None;
    }
    let parsed = url::Url::parse(&cleaned).ok()?;
    match parsed.scheme() {
        "http" | "https" => {
            let host = parsed.host_str().unwrap_or("");
            if host.is_empty() || is_blocked_pdf_uri_host(host) {
                None
            } else {
                Some(cleaned)
            }
        }
        "mailto" => {
            let address = parsed.path().trim();
            if address.is_empty() || !address.contains('@') {
                None
            } else {
                Some(cleaned)
            }
        }
        _ => None,
    }
}

fn collect_pdf_uri_matches(source: &str, out: &mut Vec<String>, seen: &mut HashSet<String>) {
    let bytes: Vec<char> = source.chars().collect();
    let len = bytes.len();
    let mut i = 0usize;
    while i + 4 < len && out.len() < MAX_EXTRACTED_PDF_LINKS {
        if bytes[i] == '/' && bytes[i + 1] == 'U' && bytes[i + 2] == 'R' && bytes[i + 3] == 'I' {
            let mut j = i + 4;
            while j < len && bytes[j].is_whitespace() {
                j += 1;
            }
            if j < len && bytes[j] == '(' {
                let mut end = j + 1;
                let mut depth = 1usize;
                let mut buf = String::new();
                while end < len && depth > 0 {
                    let ch = bytes[end];
                    if ch == '\\' {
                        buf.push(ch);
                        if end + 1 < len {
                            buf.push(bytes[end + 1]);
                            end += 2;
                        } else {
                            end += 1;
                        }
                        continue;
                    }
                    if ch == '(' {
                        depth += 1;
                        buf.push(ch);
                        end += 1;
                        continue;
                    }
                    if ch == ')' {
                        depth -= 1;
                        if depth == 0 {
                            end += 1;
                            break;
                        }
                        buf.push(ch);
                        end += 1;
                        continue;
                    }
                    buf.push(ch);
                    end += 1;
                }
                if depth == 0 {
                    if let Some(candidate) = normalize_extracted_pdf_uri(&unescape_pdf_string(&buf)) {
                        if seen.insert(candidate.clone()) {
                            out.push(candidate);
                        }
                    }
                }
                i = end;
                continue;
            } else if j < len && bytes[j] == '<' {
                if let Some(rel) = bytes[j + 1..].iter().position(|c| *c == '>') {
                    let end = j + 1 + rel;
                    let hex: String = bytes[j + 1..end].iter().collect();
                    if let Some(candidate) = normalize_extracted_pdf_uri(&decode_pdf_hex_string(&hex)) {
                        if seen.insert(candidate.clone()) {
                            out.push(candidate);
                        }
                    }
                    i = end + 1;
                    continue;
                }
            }
        }
        i += 1;
    }
}

fn bytes_to_latin1_string(bytes: &[u8]) -> String {
    bytes.iter().map(|&b| b as char).collect()
}

fn inflate_stream(raw: &[u8], remaining_budget: usize) -> Option<String> {
    if remaining_budget == 0 {
        return None;
    }
    let limit = (remaining_budget as u64).min(MAX_INFLATED_STREAM_BYTES);

    let mut zlib_buf = Vec::new();
    let mut zlib = ZlibDecoder::new(raw).take(limit);
    if zlib.read_to_end(&mut zlib_buf).is_ok() && !zlib_buf.is_empty() {
        return Some(bytes_to_latin1_string(&zlib_buf));
    }

    let mut deflate_buf = Vec::new();
    let mut deflate = DeflateDecoder::new(raw).take(limit);
    if deflate.read_to_end(&mut deflate_buf).is_ok() && !deflate_buf.is_empty() {
        return Some(bytes_to_latin1_string(&deflate_buf));
    }

    // Raw deflate sometimes needs a fallback windowBits; preserve WinAnsi bytes via Latin-1.
    let capped_raw = &raw[..raw.len().min(limit as usize)];
    let latin1 = bytes_to_latin1_string(capped_raw);
    if latin1.contains('(') || latin1.contains("BT") {
        Some(latin1)
    } else {
        None
    }
}

pub fn extract_pdf_text_and_links(bytes: &[u8]) -> (String, Vec<String>) {
    if bytes.is_empty() {
        return (String::new(), Vec::new());
    }
    let latin1: String = bytes.iter().map(|b| *b as char).collect();
    let mut links: Vec<String> = Vec::new();
    let mut seen_links: HashSet<String> = HashSet::new();
    collect_pdf_uri_matches(&latin1, &mut links, &mut seen_links);

    static STREAM_RE: OnceLock<Regex> = OnceLock::new();
    let stream_re = STREAM_RE.get_or_init(|| {
        Regex::new(r"stream(?:\r\n|\n|\r)([\s\S]*?)(?:\r\n|\n|\r)?endstream").unwrap()
    });
    let mut operator_texts: Vec<String> = Vec::new();
    let mut fallback_texts: Vec<String> = Vec::new();
    let mut total_inflated_bytes: usize = 0;

    for cap in stream_re.captures_iter(&latin1) {
        if total_inflated_bytes >= MAX_INFLATED_PDF_TOTAL_BYTES {
            break;
        }
        let raw_stream = cap.get(1).map(|m| m.as_str()).unwrap_or("");
        if raw_stream.is_empty() {
            continue;
        }
        let raw_bytes: Vec<u8> = raw_stream.chars().map(|c| c as u8).collect();
        let remaining = MAX_INFLATED_PDF_TOTAL_BYTES.saturating_sub(total_inflated_bytes);
        let (decoded, was_inflated) = match inflate_stream(&raw_bytes, remaining) {
            Some(text) => {
                total_inflated_bytes = total_inflated_bytes.saturating_add(text.len());
                (text, true)
            }
            None => (raw_stream.to_string(), false),
        };
        if was_inflated {
            collect_pdf_uri_matches(&decoded, &mut links, &mut seen_links);
        }
        let op_text = extract_pdf_operators_text(&decoded).trim().to_string();
        if !op_text.is_empty() {
            operator_texts.push(op_text);
        } else {
            let readable = extract_readable_text_runs(&decoded).trim().to_string();
            if !readable.is_empty() {
                fallback_texts.push(readable);
            }
        }
    }

    let combined = if !operator_texts.is_empty() {
        operator_texts.join("\n")
    } else {
        fallback_texts.join("\n")
    };
    let normalized = normalize_pdf_text(&combined);
    if !normalized.is_empty() {
        return (clamp_input_text(&normalized), links);
    }

    let direct = normalize_pdf_text(&extract_pdf_operators_text(&latin1));
    (if direct.is_empty() { String::new() } else { clamp_input_text(&direct) }, links)
}

pub fn normalize_pdf_text(input: &str) -> String {
    static RE_LINE_START_FFFD: OnceLock<Regex> = OnceLock::new();
    static RE_INLINE_FFFD: OnceLock<Regex> = OnceLock::new();
    static RE_HYPHEN_ISOLATED: OnceLock<Regex> = OnceLock::new();
    static RE_HYPHEN_TRAILING: OnceLock<Regex> = OnceLock::new();
    static RE_HYPHEN_LEADING: OnceLock<Regex> = OnceLock::new();
    static RE_DASH_ISOLATED: OnceLock<Regex> = OnceLock::new();
    static RE_DATE_SPLIT: OnceLock<Regex> = OnceLock::new();
    static RE_SPACES: OnceLock<Regex> = OnceLock::new();
    static RE_NEWLINES: OnceLock<Regex> = OnceLock::new();

    let mut out = input
        .replace("\r\n", "\n")
        .replace('\r', "\n")
        .replace('\u{00A0}', " ")
        .replace([' ', '\t'], " ");

    // Safely replace any stray Unicode replacement characters (U+FFFD).
    let re_line_start_fffd =
        RE_LINE_START_FFFD.get_or_init(|| Regex::new(r"(?m)^[ \t]*\u{FFFD}+[ \t]*").unwrap());
    out = re_line_start_fffd.replace_all(&out, "• ").into_owned();

    let re_inline_fffd =
        RE_INLINE_FFFD.get_or_init(|| Regex::new(r"[ \t]*\u{FFFD}+[ \t]*").unwrap());
    out = re_inline_fffd.replace_all(&out, " – ").into_owned();

    // Rejoin hyphenated words shattered across lines (e.g. "Gen\n-\nAI" -> "Gen-AI", "Pillow\n-\nConnect" -> "Pillow-Connect").
    let re_hyphen_isolated = RE_HYPHEN_ISOLATED
        .get_or_init(|| Regex::new(r"([A-Za-z0-9])[ \t]*\n+[ \t]*-[ \t]*\n+[ \t]*([A-Za-z0-9])").unwrap());
    out = re_hyphen_isolated.replace_all(&out, "$1-$2").into_owned();

    let re_hyphen_trailing = RE_HYPHEN_TRAILING
        .get_or_init(|| Regex::new(r"([A-Za-z0-9])-[ \t]*\n+[ \t]*([A-Za-z0-9])").unwrap());
    out = re_hyphen_trailing.replace_all(&out, "$1-$2").into_owned();

    let re_hyphen_leading = RE_HYPHEN_LEADING
        .get_or_init(|| Regex::new(r"([A-Za-z0-9])[ \t]*\n+[ \t]*-([A-Za-z0-9])").unwrap());
    out = re_hyphen_leading.replace_all(&out, "$1-$2").into_owned();

    // Rejoin isolated en/em dashes between tokens/dates.
    let re_dash_isolated = RE_DASH_ISOLATED
        .get_or_init(|| Regex::new(r"(\S)[ \t]*\n+[ \t]*([–—])[ \t]*\n+[ \t]*(\S)").unwrap());
    out = re_dash_isolated.replace_all(&out, "$1 $2 $3").into_owned();

    // Rejoin split month-year date ranges (e.g. "Aug 2024\n\nDec 2024" -> "Aug 2024 – Dec 2024").
    let re_date_split = RE_DATE_SPLIT.get_or_init(|| {
        Regex::new(r"(?i)\b((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4})[ \t]*\n{1,2}[ \t]*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|Present|Current)\b").unwrap()
    });
    out = re_date_split.replace_all(&out, "$1 – $2").into_owned();

    let re_spaces = RE_SPACES.get_or_init(|| Regex::new(r"[ \t]+").unwrap());
    out = re_spaces.replace_all(&out, " ").to_string();
    let re_newlines = RE_NEWLINES.get_or_init(|| Regex::new(r"\n{3,}").unwrap());
    out = re_newlines.replace_all(&out, "\n\n").to_string();
    out.trim().to_string()
}

#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize)]
pub struct CategorizedPdfLink {
    pub url: String,
    pub label: String,
    pub category: &'static str,
}

fn prettify_slug(raw: &str) -> String {
    let cleaned = raw
        .trim_matches('/')
        .trim_end_matches(".pdf")
        .trim_end_matches(".html")
        .replace(['_', '-'], " ");
    let words: Vec<String> = cleaned
        .split_whitespace()
        .take(5)
        .map(|w| {
            let mut chars = w.chars();
            match chars.next() {
                Some(first) => first.to_uppercase().collect::<String>() + chars.as_str(),
                None => String::new(),
            }
        })
        .collect();
    words.join(" ")
}

pub fn categorize_pdf_link(raw_url: &str) -> CategorizedPdfLink {
    let Ok(parsed) = url::Url::parse(raw_url) else {
        return CategorizedPdfLink {
            url: raw_url.to_string(),
            label: "Link".to_string(),
            category: "profile",
        };
    };

    if parsed.scheme() == "mailto" {
        return CategorizedPdfLink {
            url: raw_url.to_string(),
            label: "Email".to_string(),
            category: "profile",
        };
    }

    let host = parsed.host_str().unwrap_or("").to_lowercase();
    let bare_host = host.trim_start_matches("www.");
    let path = parsed.path();
    let path_lower = path.to_lowercase();
    let segments: Vec<&str> = path.split('/').filter(|s| !s.is_empty()).collect();

    // 1. Publications / Academic Papers
    let publication_hosts = [
        "ijsrem.com",
        "arxiv.org",
        "doi.org",
        "ieee.org",
        "ieeexplore.ieee.org",
        "springer.com",
        "link.springer.com",
        "acm.org",
        "dl.acm.org",
        "researchgate.net",
        "ssrn.com",
        "medium.com",
        "sciencedirect.com",
        "nature.com",
        "semanticscholar.org",
        "openreview.net",
        "aclanthology.org",
        "biorxiv.org",
        "medrxiv.org",
        "pubmed.ncbi.nlm.nih.gov",
    ];
    let is_pub_host = publication_hosts
        .iter()
        .any(|h| bare_host == *h || bare_host.ends_with(&format!(".{h}")))
        || bare_host.starts_with("scholar.google.");
    let is_pub_path = path_lower.contains("/paper")
        || path_lower.contains("/publication")
        || path_lower.contains("/preprint")
        || (path_lower.contains("/download/")
            && segments.last().map(|s| s.len() >= 10 && s.contains('-')).unwrap_or(false));
    if is_pub_host || is_pub_path {
        let label = if bare_host.contains("arxiv") {
            "arXiv Paper".to_string()
        } else if bare_host.contains("ieee") {
            "IEEE Publication".to_string()
        } else if bare_host.contains("scholar.google") {
            "Google Scholar".to_string()
        } else if bare_host.contains("researchgate") {
            "ResearchGate".to_string()
        } else if bare_host.contains("ijsrem") {
            "IJSREM Publication".to_string()
        } else if let Some(last) = segments.last() {
            let pretty = prettify_slug(last);
            if pretty.is_empty() {
                "Publication".to_string()
            } else {
                pretty
            }
        } else {
            "Publication".to_string()
        };
        return CategorizedPdfLink {
            url: raw_url.to_string(),
            label,
            category: "publication",
        };
    }

    // 2. GitHub / GitLab / Bitbucket (1 segment = profile, >=2 segments = project repo)
    if bare_host == "github.com" {
        if segments.len() >= 2 {
            return CategorizedPdfLink {
                url: raw_url.to_string(),
                label: format!("{} (GitHub)", segments[1]),
                category: "project",
            };
        }
        return CategorizedPdfLink {
            url: raw_url.to_string(),
            label: "GitHub".to_string(),
            category: "profile",
        };
    }
    if bare_host == "gitlab.com" || bare_host == "bitbucket.org" {
        let platform = if bare_host == "gitlab.com" { "GitLab" } else { "Bitbucket" };
        if segments.len() >= 2 {
            return CategorizedPdfLink {
                url: raw_url.to_string(),
                label: format!("{} ({platform})", segments[1]),
                category: "project",
            };
        }
        return CategorizedPdfLink {
            url: raw_url.to_string(),
            label: platform.to_string(),
            category: "profile",
        };
    }

    // 3. Project demo / hosting platforms (unless subdomain explicitly says "portfolio")
    let project_suffixes = [
        ".streamlit.app",
        ".vercel.app",
        ".netlify.app",
        ".onrender.com",
        ".herokuapp.com",
        ".fly.dev",
        ".railway.app",
        ".pages.dev",
        ".web.app",
        ".firebaseapp.com",
        ".hf.space",
    ];
    if project_suffixes.iter().any(|s| bare_host.ends_with(s)) {
        let subdomain = bare_host.split('.').next().unwrap_or("");
        if subdomain.contains("portfolio") {
            return CategorizedPdfLink {
                url: raw_url.to_string(),
                label: "Portfolio".to_string(),
                category: "profile",
            };
        }
        let name = if subdomain.is_empty() { "Project" } else { subdomain };
        return CategorizedPdfLink {
            url: raw_url.to_string(),
            label: format!("{name} (Live)"),
            category: "project",
        };
    }
    if (bare_host.ends_with(".github.io") && !segments.is_empty())
        || (bare_host == "huggingface.co" && segments.first().copied() == Some("spaces"))
    {
        let name = if bare_host.ends_with(".github.io") && !segments.is_empty() {
            segments[0]
        } else {
            segments.get(1).copied().unwrap_or("Project")
        };
        return CategorizedPdfLink {
            url: raw_url.to_string(),
            label: format!("{name} (Live)"),
            category: "project",
        };
    }

    // 4. Personal profile platforms
    if bare_host == "linkedin.com" || bare_host.ends_with(".linkedin.com") {
        if path_lower.contains("/company/") {
            return CategorizedPdfLink {
                url: raw_url.to_string(),
                label: segments
                    .get(1)
                    .map(|s| prettify_slug(s))
                    .filter(|s| !s.is_empty())
                    .unwrap_or_else(|| "Company".to_string()),
                category: "experience",
            };
        }
        return CategorizedPdfLink {
            url: raw_url.to_string(),
            label: "LinkedIn".to_string(),
            category: "profile",
        };
    }
    let profile_platforms: [(&str, &str); 9] = [
        ("leetcode.com", "LeetCode"),
        ("hackerrank.com", "HackerRank"),
        ("codeforces.com", "Codeforces"),
        ("kaggle.com", "Kaggle"),
        ("x.com", "X"),
        ("twitter.com", "Twitter"),
        ("dribbble.com", "Dribbble"),
        ("behance.net", "Behance"),
        ("stackoverflow.com", "Stack Overflow"),
    ];
    for (domain, label) in profile_platforms {
        if bare_host == domain || bare_host.ends_with(&format!(".{domain}")) {
            return CategorizedPdfLink {
                url: raw_url.to_string(),
                label: label.to_string(),
                category: "profile",
            };
        }
    }

    // 5. Personal root portfolio vs company/experience website
    if segments.is_empty() || bare_host.ends_with(".github.io") {
        return CategorizedPdfLink {
            url: raw_url.to_string(),
            label: "Portfolio".to_string(),
            category: "profile",
        };
    }

    CategorizedPdfLink {
        url: raw_url.to_string(),
        label: bare_host.to_string(),
        category: "experience",
    }
}

pub fn categorize_pdf_links(links: &[String]) -> Vec<CategorizedPdfLink> {
    links.iter().map(|u| categorize_pdf_link(u)).collect()
}

pub fn is_project_or_publication_url(raw_url: &str) -> bool {
    let trimmed = raw_url.trim();
    if trimmed.is_empty() {
        return false;
    }
    matches!(
        categorize_pdf_link(trimmed).category,
        "project" | "publication"
    )
}

pub fn extract_links_from_pdf_bytes(bytes: &[u8]) -> Vec<String> {
    extract_pdf_text_and_links(bytes).1
}

pub fn extract_text_from_pdf_base64(b64: &str) -> String {
    let Ok(bytes) = base64::engine::general_purpose::STANDARD.decode(b64) else {
        return String::new();
    };
    let (text, links) = extract_pdf_text_and_links(&bytes);
    if text.is_empty() {
        return String::new();
    }
    let missing: Vec<&String> = links.iter().filter(|l| !text.contains(l.as_str())).collect();
    if missing.is_empty() {
        return text;
    }
    let links_block: Vec<String> = missing.iter().map(|l| format!("- {l}")).collect();
    clamp_input_text(&format!("{text}\n\nEMBEDDED PDF LINKS:\n{}", links_block.join("\n")))
}

// ---------------------------------------------------------------------------
// JSON extraction / repair
// ---------------------------------------------------------------------------

pub fn parse_json_with_repair(raw: &str) -> Result<Value, AiError> {
    static THINK_RE: OnceLock<Regex> = OnceLock::new();
    static FENCE_RE: OnceLock<Regex> = OnceLock::new();
    let think_re = THINK_RE.get_or_init(|| Regex::new(r"(?is)<think>[\s\S]*?</think>").unwrap());
    let cleaned = think_re.replace_all(raw, "").trim().to_string();

    let fence_re =
        FENCE_RE.get_or_init(|| Regex::new(r"(?is)```(?:json)?\s*([\s\S]*?)```").unwrap());
    let unfenced = if let Some(cap) = fence_re.captures(&cleaned) {
        cap.get(1).map(|m| m.as_str().trim().to_string()).unwrap_or_default()
    } else {
        cleaned
            .trim_start_matches("```json")
            .trim_start_matches("```")
            .trim_end_matches("```")
            .trim()
            .to_string()
    };

    if let Ok(val) = serde_json::from_str::<Value>(&unfenced) {
        return Ok(val);
    }
    let Some(first) = unfenced.find('{') else {
        return Err(AiError::new(500, "Model did not return valid JSON."));
    };
    let Some(last) = unfenced.rfind('}') else {
        return Err(AiError::new(500, "Model did not return valid JSON."));
    };
    if last <= first {
        return Err(AiError::new(500, "Model did not return valid JSON."));
    }
    let sliced = &unfenced[first..=last];
    for candidate in [sliced.to_string(), repair_json_object_text(sliced)] {
        if let Ok(val) = serde_json::from_str::<Value>(&candidate) {
            return Ok(val);
        }
    }
    Err(AiError::new(500, "Model did not return valid JSON."))
}

fn repair_json_object_text(input: &str) -> String {
    let chars: Vec<char> = input.chars().collect();
    let mut out = String::new();
    let mut in_string = false;
    let mut escaped = false;
    let mut i = 0usize;
    while i < chars.len() {
        let ch = chars[i];
        if in_string {
            if escaped {
                out.push(ch);
                escaped = false;
                i += 1;
                continue;
            }
            if ch == '\\' {
                out.push(ch);
                escaped = true;
                i += 1;
                continue;
            }
            if ch == '"' {
                out.push(ch);
                in_string = false;
                i += 1;
                continue;
            }
            if ch == '\r' {
                if chars.get(i + 1) == Some(&'\n') {
                    i += 1;
                    continue;
                }
                out.push_str("\\r");
                i += 1;
                continue;
            }
            if ch == '\n' {
                out.push_str("\\n");
                i += 1;
                continue;
            }
            if ch == '\t' {
                out.push_str("\\t");
                i += 1;
                continue;
            }
            out.push(ch);
            i += 1;
            continue;
        }
        if ch == '"' {
            out.push(ch);
            in_string = true;
            i += 1;
            continue;
        }
        if ch == ',' {
            let mut j = i + 1;
            while j < chars.len() && chars[j].is_whitespace() {
                j += 1;
            }
            if matches!(chars.get(j), Some('}') | Some(']')) {
                i += 1;
                continue;
            }
        }
        out.push(ch);
        i += 1;
    }
    out
}

// ---------------------------------------------------------------------------
// Provider dispatch
// ---------------------------------------------------------------------------

pub struct GenResult {
    pub data: Value,
    pub model_used: String,
}

const STRICT_JSON_REMINDER: &str =
    "CRITICAL: Return ONLY a single valid JSON object with properly escaped \\n newlines inside strings and zero extra text.";

fn normalize_gemini_model(model: &str) -> String {
    model.trim().trim_start_matches("models/").to_string()
}

fn gemini_generate_content_body(prompt: &str, inline: Option<&InlineFile>, json_mode: bool) -> Value {
    let mut parts: Vec<Value> = Vec::new();
    if let Some(file) = inline {
        parts.push(json!({
            "inlineData": { "mimeType": file.mime_type, "data": file.base64_data }
        }));
    }
    parts.push(json!({ "text": prompt }));
    let mut config = json!({
        "temperature": 0.3,
        "maxOutputTokens": MAX_OUTPUT_TOKENS,
    });
    if json_mode {
        config["responseMimeType"] = json!("application/json");
        config["maxOutputTokens"] = json!(MAX_OUTPUT_TOKENS.max(4096));
    }
    json!({
        "contents": [ { "parts": parts } ],
        "generationConfig": config,
    })
}

fn extract_gemini_text(body: &Value) -> String {
    let mut out = String::new();
    if let Some(parts) = body
        .pointer("/candidates/0/content/parts")
        .and_then(|v| v.as_array())
    {
        for part in parts {
            if let Some(text) = part.get("text").and_then(|t| t.as_str()) {
                out.push_str(text);
            }
        }
    }
    out
}

fn format_gemini_error(status: Option<u16>, message: &str) -> AiError {
    let msg_lower = message.to_lowercase();
    if message.contains("503") || msg_lower.contains("unavailable") {
        return AiError::new(
            503,
            "This Gemini model is experiencing temporary high demand (503). Please pick another free model such as Gemini 3.8 Flash or Gemini 3.5 Flash-Lite.",
        );
    }
    if message.contains("429") || message.contains("RESOURCE_EXHAUSTED") {
        return AiError::new(
            429,
            "Free-tier rate limit reached (429). Wait a few seconds or switch to Gemini 3.5 Flash-Lite.",
        );
    }
    if message.contains("401") || message.contains("403") {
        return AiError::new(
            401,
            "Gemini API key was rejected (401/403). Check your key in Settings.",
        );
    }
    let status = status.filter(|s| (400..600).contains(s)).unwrap_or(500);
    AiError::new(
        status,
        if message.is_empty() {
            "Unexpected Gemini API error.".to_string()
        } else {
            message.to_string()
        },
    )
}

async fn gemini_call(
    http: &reqwest::Client,
    api_key: &str,
    model: &str,
    prompt: &str,
    inline: Option<&InlineFile>,
    json_mode: bool,
    timeout_secs: u64,
) -> Result<String, AiError> {
    let model_id = normalize_gemini_model(model);
    let url = format!(
        "https://generativelanguage.googleapis.com/v1beta/models/{model_id}:generateContent"
    );
    let body = gemini_generate_content_body(prompt, inline, json_mode);
    let fut = http
        .post(&url)
        .header("x-goog-api-key", api_key)
        .json(&body)
        .send();
    let resp = match tokio::time::timeout(Duration::from_secs(timeout_secs), fut).await {
        Ok(Ok(r)) => r,
        Ok(Err(e)) => {
            eprintln!("Gemini upstream request failed (model={model_id}): {}", e.without_url());
            return Err(AiError::new(502, "Gemini upstream request failed."));
        }
        Err(_) => {
            return Err(AiError::new(
                504,
                format!("Gemini generateContent timed out after {}ms.", timeout_secs * 1000),
            ))
        }
    };
    let status = resp.status();
    let text = resp.text().await.unwrap_or_default();
    if !status.is_success() {
        return Err(format_gemini_error(
            Some(status.as_u16()),
            &format!("{} {}", status.as_u16(), truncate_chars(&text, 300)),
        ));
    }
    let parsed: Value = serde_json::from_str(&text)
        .map_err(|e| format_gemini_error(Some(500), &format!("Gemini invalid JSON: {e}")))?;
    let content = extract_gemini_text(&parsed);
    if content.trim().is_empty() {
        return Err(AiError::new(500, "Gemini returned an empty response."));
    }
    Ok(content)
}

async fn transcribe_document_with_gemini(
    http: &reqwest::Client,
    mime_type: &str,
    base64_data: &str,
) -> Result<String, AiError> {
    let Some(key) = gemini_key() else {
        return Err(AiError::new(
            500,
            "Missing GEMINI_API_KEY. Add it to .env.local or backend/.env.",
        ));
    };
    let inline = InlineFile {
        mime_type: mime_type.to_string(),
        base64_data: base64_data.to_string(),
    };
    let prompt = "Transcribe all readable text from this resume document cleanly in plain text. Preserve sections, bullet points, dates, and skills accurately without inventing anything.";
    let mut last_err = AiError::new(500, "No Gemini models configured for transcription.");
    for model in GEMINI_MODELS {
        match gemini_call(http, &key, model, prompt, Some(&inline), false, TRANSCRIPTION_TIMEOUT_SECS).await {
            Ok(text) => {
                let clamped = clamp_input_text(&text);
                if !clamped.is_empty() {
                    return Ok(clamped);
                }
                last_err = AiError::new(500, format!("Gemini ({model}) returned empty transcription."));
            }
            Err(e) => last_err = e,
        }
    }
    Err(last_err)
}

async fn run_provider_attempt(
    http: &reqwest::Client,
    provider: &str,
    model: &str,
    prompt: &str,
    inline: Option<&InlineFile>,
    local_pdf_text: Option<&str>,
    transcribed_cache: &mut Option<String>,
    validate: Option<&(dyn Fn(&Value) -> bool + Send + Sync)>,
) -> Result<GenResult, AiError> {
    let provider = normalize_provider(provider);
    let requested_model = if model.trim().is_empty() {
        default_model_for(provider).to_string()
    } else {
        model.trim().to_string()
    };

    if !is_allowed_model(provider, &requested_model) {
        return Err(AiError::new(
            400,
            format!("Model \"{requested_model}\" is not enabled on the free tier for {provider}."),
        ));
    }

    if provider == "gemini" {
        let Some(key) = gemini_key() else {
            return Err(AiError::new(
                500,
                "Missing GEMINI_API_KEY. Add it to .env.local or backend/.env.",
            ));
        };
        let model_id = normalize_gemini_model(&requested_model);
        for attempt in 0..2 {
            let prompt_text = if attempt == 0 {
                prompt.to_string()
            } else {
                format!("{prompt}\n\n{STRICT_JSON_REMINDER}")
            };
            let raw = gemini_call(http, &key, &model_id, &prompt_text, inline, true, UPSTREAM_TIMEOUT_SECS).await?;
            match parse_json_with_repair(&raw) {
                Ok(val) => {
                    if validate.map(|v| v(&val)).unwrap_or(true) {
                        return Ok(GenResult {
                            data: val,
                            model_used: format!("gemini / {model_id}"),
                        });
                    }
                }
                Err(_) if attempt == 0 => continue,
                Err(e) if attempt == 1 => return Err(e),
                Err(_) => continue,
            }
        }
        return Err(AiError::new(500, "Model did not return valid JSON."));
    }

    // Groq free tier
    let Some(api_key) = groq_key() else {
        return Err(AiError::new(500, "GROQ_API_KEY is not configured on the server."));
    };
    let mut final_prompt = prompt.to_string();
    if let Some(file) = inline {
        let mut extracted = String::new();
        if file.mime_type == "application/pdf" {
            let local = local_pdf_text
                .map(|s| s.to_string())
                .unwrap_or_else(|| extract_text_from_pdf_base64(&file.base64_data));
            if local.chars().count() >= MIN_LOCAL_PDF_TEXT_CHARS {
                extracted = local;
            }
        }
        if extracted.is_empty() {
            if let Some(cached) = transcribed_cache.as_ref() {
                extracted = cached.clone();
            } else {
                let text = transcribe_document_with_gemini(http, &file.mime_type, &file.base64_data).await?;
                *transcribed_cache = Some(text.clone());
                extracted = text;
            }
        }
        final_prompt = format!("EXTRACTED DOCUMENT TEXT:\n{extracted}\n\n{prompt}");
    }

    for attempt in 0..2 {
        let attempt_prompt = if attempt == 0 {
            final_prompt.clone()
        } else {
            format!("{final_prompt}\n\n{STRICT_JSON_REMINDER}")
        };
        let body = json!({
            "model": requested_model,
            "temperature": 0.3,
            "max_tokens": MAX_OUTPUT_TOKENS,
            "messages": [
                {
                    "role": "system",
                    "content": "You are Job Pilot. Always respond with valid JSON only, with no markdown fences or extra commentary."
                },
                { "role": "user", "content": attempt_prompt }
            ]
        });
        let fut = http
            .post("https://api.groq.com/openai/v1/chat/completions")
            .header("Authorization", format!("Bearer {api_key}"))
            .json(&body)
            .send();
        let resp = match tokio::time::timeout(Duration::from_secs(UPSTREAM_TIMEOUT_SECS), fut).await {
            Ok(Ok(r)) => r,
            Ok(Err(e)) => {
                eprintln!("Groq upstream request failed (model={requested_model}): {}", e.without_url());
                return Err(AiError::new(502, "Groq upstream request failed."));
            }
            Err(_) => return Err(AiError::new(504, "Groq request timed out.")),
        };
        let status = resp.status();
        if !status.is_success() {
            let err_text = resp.text().await.unwrap_or_default();
            return Err(AiError::new(
                status.as_u16(),
                format!("Groq returned {}: {}", status.as_u16(), truncate_chars(&err_text, 220)),
            ));
        }
        let json_body: Value = resp
            .json()
            .await
            .map_err(|e| AiError::new(500, format!("Groq invalid JSON response: {e}")))?;
        let content = json_body
            .pointer("/choices/0/message/content")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        if content.trim().is_empty() {
            return Err(AiError::new(500, "Groq returned an empty response."));
        }
        match parse_json_with_repair(content) {
            Ok(val) => {
                if validate.map(|v| v(&val)).unwrap_or(true) {
                    return Ok(GenResult {
                        data: val,
                        model_used: format!("groq / {requested_model}"),
                    });
                }
                if attempt == 1 {
                    return Err(AiError::new(500, "Model returned an incomplete JSON payload."));
                }
            }
            Err(e) => {
                if attempt == 1 {
                    return Err(e);
                }
            }
        }
    }
    Err(AiError::new(500, "Model did not return valid JSON."))
}

pub async fn generate_structured_json(
    http: &reqwest::Client,
    provider: &str,
    model: &str,
    prompt: &str,
    inline: Option<&InlineFile>,
    validate: Option<&(dyn Fn(&Value) -> bool + Send + Sync)>,
) -> Result<GenResult, AiError> {
    let provider = normalize_provider(provider);
    let requested_model = if model.trim().is_empty() {
        default_model_for(provider).to_string()
    } else {
        model.trim().to_string()
    };
    if !is_allowed_model(provider, &requested_model) {
        return Err(AiError::new(
            400,
            format!("Model \"{requested_model}\" is not enabled on the free tier for {provider}."),
        ));
    }

    let local_pdf_text = inline
        .filter(|f| f.mime_type == "application/pdf")
        .map(|f| extract_text_from_pdf_base64(&f.base64_data));

    let mut candidates: Vec<(&'static str, String)> = vec![(provider, requested_model.clone())];
    for m in models_for(provider) {
        if *m != requested_model {
            candidates.push((provider, m.to_string()));
        }
    }
    let alt_provider = if provider == "gemini" { "groq" } else { "gemini" };
    if provider_key(alt_provider).is_some() {
        for m in models_for(alt_provider) {
            candidates.push((alt_provider, m.to_string()));
        }
    }

    let mut last_err = AiError::new(500, "No AI provider models configured.");
    let mut transcribed_cache: Option<String> = None;
    for (cand_provider, cand_model) in candidates {
        match run_provider_attempt(
            http,
            cand_provider,
            &cand_model,
            prompt,
            inline,
            local_pdf_text.as_deref(),
            &mut transcribed_cache,
            validate,
        )
        .await
        {
            Ok(res) => return Ok(res),
            Err(e) => last_err = e,
        }
    }
    Err(last_err)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_text_and_links_from_uncompressed_pdf() {
        let pdf = b"%PDF-1.4\n1 0 obj\n<< /Type /Annot /A << /S /URI /URI (https://github.com/alice) >> >>\nendobj\n2 0 obj\n<< /Length 40 >>\nstream\nBT /F1 12 Tf (Hello Alice) Tj ET\nendstream\nendobj\n%%EOF";
        let (text, links) = extract_pdf_text_and_links(pdf);
        assert!(text.contains("Hello Alice"), "text was: {text}");
        assert!(links.iter().any(|l| l == "https://github.com/alice"));
    }

    #[test]
    fn repairs_model_json() {
        let raw = "```json\n{ \"reply\": \"line1\nline2\", \"n\": [1,2,], }\n```";
        let val = parse_json_with_repair(raw).expect("should parse");
        assert_eq!(val["reply"], "line1\nline2");
    }

    #[test]
    fn rejects_unknown_model() {
        assert!(is_allowed_model("gemini", "gemini-3.8-flash"));
        assert!(!is_allowed_model("gemini", "gpt-4o"));
    }

    #[test]
    fn decodes_winansi_bullets_and_dashes_without_replacement_char() {
        // Raw WinAnsi bytes: 0x95 (bullet), 0x96 (en-dash), 0x97 (em-dash), 0x92 (right quote)
        let mut pdf = Vec::new();
        pdf.extend_from_slice(b"%PDF-1.4\n1 0 obj\nstream\nBT /F1 11 Tf (");
        pdf.push(0x95);
        pdf.extend_from_slice(b" Built Gen-AI app ");
        pdf.push(0x96);
        pdf.extend_from_slice(b" Aug 2024 ");
        pdf.push(0x97);
        pdf.extend_from_slice(b" Dec 2024) Tj ET\nendstream\nendobj\n%%EOF");

        let (text, _) = extract_pdf_text_and_links(&pdf);
        assert!(!text.contains('\u{FFFD}'), "must not contain U+FFFD: {text}");
        assert!(text.contains("• Built Gen-AI app"), "bullet missing: {text}");
        assert!(text.contains('–'), "en-dash missing: {text}");
        assert!(text.contains('—'), "em-dash missing: {text}");
    }

    #[test]
    fn rejoins_hyphenated_and_shattered_pdf_lines() {
        let raw = "\u{FFFD} reviewed publication on Gen\n-\nAI document\nPillow\n-\nConnect\nreal\n-\ntime\nAug 2024\n\nDec 2024";
        let cleaned = normalize_pdf_text(raw);
        assert!(!cleaned.contains('\u{FFFD}'), "stray U+FFFD remained: {cleaned}");
        assert!(cleaned.contains("• reviewed publication on Gen-AI document"), "got: {cleaned}");
        assert!(cleaned.contains("Pillow-Connect"), "got: {cleaned}");
        assert!(cleaned.contains("real-time"), "got: {cleaned}");
        assert!(cleaned.contains("Aug 2024 – Dec 2024"), "got: {cleaned}");
    }

    #[test]
    fn categorizes_profile_project_and_publication_links() {
        let links = vec![
            "https://linkedin.com/in/aryan".to_string(),
            "https://github.com/aryan".to_string(),
            "https://github.com/aryan/BuyME".to_string(),
            "https://rag-chat-jiris.streamlit.app".to_string(),
            "https://buyme-olive.vercel.app".to_string(),
            "https://ijsrem.com/download/gen-ai-document-analysis/".to_string(),
        ];
        let cat = categorize_pdf_links(&links);
        assert_eq!(cat[0].category, "profile");
        assert_eq!(cat[1].category, "profile");
        assert_eq!(cat[2].category, "project");
        assert_eq!(cat[2].label, "BuyME (GitHub)");
        assert_eq!(cat[3].category, "project");
        assert_eq!(cat[4].category, "project");
        assert_eq!(cat[5].category, "publication");
    }

    #[test]
    fn never_misclassifies_project_or_publication_urls_as_portfolio() {
        let project_and_pub = [
            ("https://buyme-aaryan-singhs-projects-337163f4.vercel.app/", "project"),
            ("https://github.com/Aaryansingh20/BuyME", "project"),
            ("https://rag-chat-jiris.streamlit.app/", "project"),
            ("https://i-phone-website-olive.vercel.app/", "project"),
            (
                "https://ijsrem.com/download/gen-ai-based-chatbot-on-top-of-llama-for-ssr-documents",
                "publication",
            ),
        ];
        for (url, expected_cat) in project_and_pub {
            assert_eq!(categorize_pdf_link(url).category, expected_cat, "url={url}");
            assert!(is_project_or_publication_url(url), "expected true for {url}");
        }

        assert_eq!(categorize_pdf_link("https://github.com/Aaryansingh20").category, "profile");
        assert!(!is_project_or_publication_url("https://github.com/Aaryansingh20"));
        assert_eq!(categorize_pdf_link("https://aryan-portfolio.vercel.app/").category, "profile");
        assert!(!is_project_or_publication_url("https://aryan-portfolio.vercel.app/"));
    }
}
