use std::sync::OnceLock;

use axum::{
    extract::Query,
    http::StatusCode,
    Json,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use crate::db::{api_error, ApiError};

const RAW_LOCATIONS: &str = include_str!("../data/locations.json");
const MAX_RESULTS: usize = 12;

#[derive(Debug, Clone, Serialize)]
pub struct LocationSuggestion {
    pub label: String,
    #[serde(rename = "type")]
    pub kind: &'static str,
    #[serde(rename = "countryCode")]
    pub country_code: String,
}

struct CountryEntry {
    name: String,
    lower: String,
    iso: String,
}

struct StateEntry {
    _name: String,
    lower: String,
    country_code: String,
    country_lower: String,
    label: String,
}

struct CityEntry {
    name_lower: String,
    country_code: String,
    label: String,
    label_lower: String,
}

struct LocationIndex {
    countries: Vec<CountryEntry>,
    states: Vec<StateEntry>,
    cities: Vec<CityEntry>,
}

#[derive(Deserialize)]
struct RawLocations {
    countries: Vec<(String, String)>,
    states: Vec<(String, String, String)>,
    cities: Vec<(String, String, String)>,
}

fn get_location_index() -> &'static LocationIndex {
    static INDEX: OnceLock<LocationIndex> = OnceLock::new();
    INDEX.get_or_init(|| {
        let raw: RawLocations = serde_json::from_str(RAW_LOCATIONS).unwrap_or(RawLocations {
            countries: Vec::new(),
            states: Vec::new(),
            cities: Vec::new(),
        });

        let countries: Vec<CountryEntry> = raw
            .countries
            .iter()
            .map(|(name, iso)| CountryEntry {
                name: name.clone(),
                lower: name.to_lowercase(),
                iso: iso.clone(),
            })
            .collect();

        let mut country_name_by_code: std::collections::HashMap<String, String> =
            std::collections::HashMap::new();
        for c in &countries {
            country_name_by_code.insert(c.iso.clone(), c.name.clone());
        }

        let mut state_name_by_key: std::collections::HashMap<String, String> =
            std::collections::HashMap::new();
        let states: Vec<StateEntry> = raw
            .states
            .iter()
            .map(|(name, iso, country_code)| {
                let country_name = country_name_by_code
                    .get(country_code)
                    .cloned()
                    .unwrap_or_else(|| country_code.clone());
                state_name_by_key.insert(format!("{country_code}:{iso}"), name.clone());
                StateEntry {
                    _name: name.clone(),
                    lower: name.to_lowercase(),
                    country_code: country_code.clone(),
                    country_lower: country_name.to_lowercase(),
                    label: format!("{name}, {country_name}"),
                }
            })
            .collect();

        let cities: Vec<CityEntry> = raw
            .cities
            .iter()
            .map(|(name, state_code, country_code)| {
                let state_name = state_name_by_key
                    .get(&format!("{country_code}:{state_code}"))
                    .cloned()
                    .unwrap_or_default();
                let country_name = country_name_by_code
                    .get(country_code)
                    .cloned()
                    .unwrap_or_else(|| country_code.clone());
                let parts: Vec<&str> = [name.as_str(), state_name.as_str(), country_name.as_str()]
                    .into_iter()
                    .filter(|p| !p.is_empty())
                    .collect();
                let label = parts.join(", ");
                CityEntry {
                    name_lower: name.to_lowercase(),
                    country_code: country_code.clone(),
                    label_lower: label.to_lowercase(),
                    label,
                }
            })
            .collect();

        LocationIndex {
            countries,
            states,
            cities,
        }
    })
}

pub fn search_locations(raw_q: &str) -> Vec<LocationSuggestion> {
    let trimmed = raw_q.trim();
    if trimmed.is_empty() {
        return Vec::new();
    }
    let index = get_location_index();
    let parts: Vec<String> = trimmed
        .to_lowercase()
        .split(',')
        .map(|p| p.trim().to_string())
        .filter(|p| !p.is_empty())
        .collect();
    let primary = parts.first().cloned().unwrap_or_else(|| trimmed.to_lowercase());
    let secondary = parts.get(1).cloned().unwrap_or_default();

    let mut prefix_matches: Vec<LocationSuggestion> = Vec::new();
    let mut contains_matches: Vec<LocationSuggestion> = Vec::new();
    let mut seen: std::collections::HashSet<String> = std::collections::HashSet::new();

    fn push_unique(
        prefix: &mut Vec<LocationSuggestion>,
        contains: &mut Vec<LocationSuggestion>,
        seen: &mut std::collections::HashSet<String>,
        is_prefix: bool,
        item: LocationSuggestion,
    ) {
        let key = item.label.to_lowercase();
        if !seen.insert(key) {
            return;
        }
        if is_prefix {
            prefix.push(item);
        } else if contains.len() < MAX_RESULTS {
            contains.push(item);
        }
    }

    for c in &index.countries {
        if prefix_matches.len() >= MAX_RESULTS {
            break;
        }
        if c.lower.starts_with(&primary) {
            push_unique(
                &mut prefix_matches,
                &mut contains_matches,
                &mut seen,
                true,
                LocationSuggestion {
                    label: c.name.clone(),
                    kind: "country",
                    country_code: c.iso.clone(),
                },
            );
        } else if c.lower.contains(&primary) && contains_matches.len() < MAX_RESULTS {
            push_unique(
                &mut prefix_matches,
                &mut contains_matches,
                &mut seen,
                false,
                LocationSuggestion {
                    label: c.name.clone(),
                    kind: "country",
                    country_code: c.iso.clone(),
                },
            );
        }
    }

    for s in &index.states {
        if prefix_matches.len() >= MAX_RESULTS {
            break;
        }
        if !secondary.is_empty() && !s.country_lower.contains(&secondary) {
            continue;
        }
        if s.lower.starts_with(&primary) {
            push_unique(
                &mut prefix_matches,
                &mut contains_matches,
                &mut seen,
                true,
                LocationSuggestion {
                    label: s.label.clone(),
                    kind: "state",
                    country_code: s.country_code.clone(),
                },
            );
        } else if s.lower.contains(&primary) && contains_matches.len() < MAX_RESULTS {
            push_unique(
                &mut prefix_matches,
                &mut contains_matches,
                &mut seen,
                false,
                LocationSuggestion {
                    label: s.label.clone(),
                    kind: "state",
                    country_code: s.country_code.clone(),
                },
            );
        }
    }

    for city in &index.cities {
        if prefix_matches.len() >= MAX_RESULTS {
            break;
        }
        if !secondary.is_empty() && !city.label_lower.contains(&secondary) {
            continue;
        }
        if city.name_lower.starts_with(&primary) {
            push_unique(
                &mut prefix_matches,
                &mut contains_matches,
                &mut seen,
                true,
                LocationSuggestion {
                    label: city.label.clone(),
                    kind: "city",
                    country_code: city.country_code.clone(),
                },
            );
        } else if city.name_lower.contains(&primary) && contains_matches.len() < MAX_RESULTS {
            push_unique(
                &mut prefix_matches,
                &mut contains_matches,
                &mut seen,
                false,
                LocationSuggestion {
                    label: city.label.clone(),
                    kind: "city",
                    country_code: city.country_code.clone(),
                },
            );
        }
    }

    let mut locations = prefix_matches;
    locations.extend(contains_matches);
    locations.truncate(MAX_RESULTS);
    locations
}

#[derive(Deserialize)]
pub struct LocationsQuery {
    #[serde(default)]
    q: Option<String>,
}

pub async fn get_locations(Query(query): Query<LocationsQuery>) -> Result<Json<Value>, ApiError> {
    let raw_q = query.q.unwrap_or_default();
    let locations = search_locations(&raw_q);
    Ok(Json(json!({ "locations": locations })))
}

#[allow(dead_code)]
fn _error_helper() -> ApiError {
    api_error(StatusCode::INTERNAL_SERVER_ERROR, "Failed to search locations")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_berlin() {
        let results = search_locations("berlin");
        let berlin = results
            .iter()
            .find(|r| r.kind == "city" && r.label.starts_with("Berlin"))
            .expect("Berlin city should be suggested");
        assert_eq!(berlin.country_code, "DE");
        assert!(results.iter().any(|r| r.kind == "state" && r.label == "Berlin, Germany"));
    }

    #[test]
    fn filters_by_country_secondary_part() {
        let results = search_locations("ber, de");
        assert!(results.iter().all(|r| r.label.to_lowercase().contains("de") || r.label.to_lowercase().starts_with("ber")));
        assert!(results.iter().any(|r| r.label.contains("Berlin")));
    }

    #[test]
    fn empty_query_returns_nothing() {
        assert!(search_locations("   ").is_empty());
    }
}
