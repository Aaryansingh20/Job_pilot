use axum::{
    extract::{RawQuery, State},
    http::StatusCode,
    Json,
};
use serde_json::{json, Value};

use crate::db::{api_error, ApiError, AppState};
use crate::scraper::{fetch_jobs_for_filters, PipelineFilters};

fn first_param(raw: Option<String>, key: &str) -> String {
    if let Some(raw) = raw {
        for (k, v) in url::form_urlencoded::parse(raw.as_bytes()) {
            if k == key {
                return v.trim().to_string();
            }
        }
    }
    String::new()
}

/// GET /search?q=&city=
/// Free job aggregator endpoint. Returns the aggregated result shape used by
/// the former Next.js route (query, city, counts, sources, jobs).
pub async fn search_free_jobs(
    State(state): State<AppState>,
    RawQuery(raw): RawQuery,
) -> Result<Json<Value>, ApiError> {
    let q = first_param(raw.clone(), "q");
    let city = first_param(raw, "city");

    let mut filters = PipelineFilters::default();
    filters.q = q.clone();
    filters.location = if city.eq_ignore_ascii_case("remote") {
        String::new()
    } else {
        city.clone()
    };
    filters.limit = 100;
    let (jobs, sources_queried) = fetch_jobs_for_filters(&state.http, &filters).await;
    if jobs.is_empty() && sources_queried.is_empty() {
        return Err(api_error(
            StatusCode::BAD_GATEWAY,
            "Failed to aggregate jobs from public sources.",
        ));
    }

    let city_lower = city.to_lowercase();
    let normalized: Vec<Value> = jobs
        .iter()
        .filter(|job| {
            if city_lower.is_empty() {
                return true;
            }
            job.location.to_lowercase().contains(&city_lower)
                || job.work_mode.eq_ignore_ascii_case("Remote")
                || job.source == "Arbeitsagentur"
        })
        .map(|job| {
            json!({
                "title": job.title,
                "company": job.company,
                "location": job.location,
                "url": job.source_url,
                "source": job.source,
                "postedDate": job.posted_at,
            })
        })
        .collect();

    let sources: Vec<Value> = sources_queried
        .iter()
        .map(|name| {
            let count = jobs.iter().filter(|j| j.source == *name).count();
            json!({
                "source": name.to_lowercase(),
                "ok": true,
                "status": "ok",
                "count": count,
                "error": Value::Null,
            })
        })
        .collect();

    Ok(Json(json!({
        "query": q,
        "city": city,
        "counts": {
            "raw": jobs.len(),
            "deduplicated": normalized.len(),
        },
        "sources": sources,
        "jobs": normalized,
    })))
}
