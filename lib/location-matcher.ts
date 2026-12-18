export interface ParsedLocationQuery {
  rawQuery: string;
  cities: string[];
  states: string[];
  countries: string[];
  unknownTokens: string[];
  areaAliases: string[];
}

export interface GeoLookupIndex {
  countryByLower: Map<string, { name: string; isoCode: string }>;
  countryNameByCode: Map<string, string>;
  stateByCodeKey: Map<string, { name: string; isoCode: string }>;
  statesByLower: Map<
    string,
    { name: string; isoCode: string; countryCode: string }[]
  >;
  citiesByLower: Map<
    string,
    { name: string; stateCode: string; countryCode: string }[]
  >;
}

const COUNTRY_ALIAS_GROUPS: string[][] = [
  ["usa", "united states", "u.s.", "u.s.a.", "us", "america"],
  [
    "uk",
    "united kingdom",
    "england",
    "great britain",
    "britain",
    "gb",
    "scotland",
    "wales",
    "northern ireland",
  ],
  ["germany", "deutschland", "de"],
  ["uae", "united arab emirates", "ae"],
  ["switzerland", "schweiz", "suisse", "svizzera", "ch"],
  ["netherlands", "holland", "the netherlands", "nederland", "nl"],
  ["south korea", "korea", "republic of korea", "kr"],
  ["austria", "österreich", "osterreich", "at"],
  ["spain", "españa", "espana", "es"],
  ["italy", "italia", "it"],
  ["poland", "polska", "pl"],
  ["czech republic", "czechia", "česko", "cesko", "cz"],
  ["brazil", "brasil", "br"],
  ["mexico", "méxico", "mx"],
  ["turkey", "türkiye", "turkiye", "tr"],
  ["sweden", "sverige", "se"],
  ["denmark", "danmark", "dk"],
  ["norway", "norge", "no"],
  ["finland", "suomi", "fi"],
  ["belgium", "belgië", "belgie", "belgique", "be"],
  ["india", "bharat", "in"],
  ["japan", "jp"],
  ["china", "cn"],
  ["france", "fr"],
  ["canada", "ca"],
  ["australia", "au"],
  ["ireland", "ie"],
];

const CITY_EXONYM_GROUPS: string[][] = [
  ["bengaluru", "bangalore"],
  ["münchen", "munich", "muenchen"],
  ["köln", "cologne", "koeln"],
  ["zürich", "zurich", "zuerich"],
  ["wien", "vienna"],
  ["praha", "prague"],
  ["warszawa", "warsaw"],
  ["roma", "rome"],
  ["milano", "milan"],
  ["firenze", "florence"],
  ["venezia", "venice"],
  ["napoli", "naples"],
  ["torino", "turin"],
  ["nürnberg", "nuremberg", "nuernberg"],
  ["düsseldorf", "dusseldorf", "duesseldorf"],
  ["frankfurt", "frankfurt am main"],
  ["genève", "geneva", "geneve"],
  ["brussels", "brussel", "bruxelles"],
  ["antwerp", "antwerpen", "anvers"],
  ["copenhagen", "københavn", "kobenhavn"],
  ["gothenburg", "göteborg", "goteborg"],
  ["krakow", "kraków"],
  ["bucharest", "bucurești", "bucuresti"],
  ["lisbon", "lisboa"],
  ["seville", "sevilla"],
  ["moscow", "moskva"],
  ["kyiv", "kiev"],
  ["gurugram", "gurgaon"],
  ["mumbai", "bombay"],
  ["chennai", "madras"],
  ["kolkata", "calcutta"],
  ["new delhi", "delhi"],
  ["montreal", "montréal"],
  ["sao paulo", "são paulo"],
];

const STATE_ALIAS_GROUPS: string[][] = [
  ["saxony", "sachsen"],
  ["bavaria", "bayern"],
  ["hesse", "hessen"],
  ["thuringia", "thüringen", "thueringen"],
  ["lower saxony", "niedersachsen"],
  ["north rhine-westphalia", "nordrhein-westfalen"],
  ["baden-wuerttemberg", "baden-württemberg"],
];

const LOCATION_AREA_GROUPS: Record<string, string[]> = {
  "san francisco": [
    "san francisco",
    "sf",
    "bay area",
    "palo alto",
    "mountain view",
    "san jose",
    "sunnyvale",
    "menlo park",
    "redwood city",
    "oakland",
    "berkeley",
    "santa clara",
    "cupertino",
    "fremont",
    "san mateo",
    "ca",
  ],
  "new york": [
    "new york",
    "nyc",
    "manhattan",
    "brooklyn",
    "queens",
    "jersey city",
    "hoboken",
    "ny",
  ],
  seattle: ["seattle", "bellevue", "redmond", "kirkland", "washington", "wa"],
  austin: ["austin", "dallas", "houston", "san antonio", "texas", "tx"],
  boston: ["boston", "cambridge", "somerville", "massachusetts", "ma"],
  "los angeles": [
    "los angeles",
    "la",
    "santa monica",
    "venice",
    "pasadena",
    "irvine",
    "san diego",
    "socal",
  ],
  chicago: ["chicago", "evanston", "illinois", "il"],
  london: [
    "london",
    "uk",
    "united kingdom",
    "manchester",
    "edinburgh",
    "bristol",
    "oxford",
    "birmingham",
    "england",
    "britain",
    "great britain",
  ],
  berlin: [
    "berlin",
    "germany",
    "deutschland",
    "munich",
    "münchen",
    "hamburg",
    "frankfurt",
    "cologne",
    "köln",
    "stuttgart",
  ],
  paris: ["paris", "france", "lyon", "marseille", "toulouse"],
  amsterdam: ["amsterdam", "netherlands", "rotterdam", "utrecht", "holland"],
  dublin: ["dublin", "ireland", "cork", "galway"],
  toronto: [
    "toronto",
    "canada",
    "vancouver",
    "montreal",
    "ottawa",
    "waterloo",
    "ontario",
  ],
  india: [
    "india",
    "bangalore",
    "bengaluru",
    "mumbai",
    "hyderabad",
    "pune",
    "delhi",
    "new delhi",
    "gurgaon",
    "gurugram",
    "noida",
    "chennai",
    "kolkata",
  ],
  singapore: [
    "singapore",
    "apac",
    "tokyo",
    "japan",
    "sydney",
    "melbourne",
    "australia",
    "seoul",
    "hong kong",
  ],
  europe: [
    "europe",
    "emea",
    "eu",
    "germany",
    "deutschland",
    "berlin",
    "munich",
    "hamburg",
    "uk",
    "united kingdom",
    "london",
    "france",
    "paris",
    "netherlands",
    "amsterdam",
    "spain",
    "madrid",
    "barcelona",
    "italy",
    "milan",
    "rome",
    "poland",
    "warsaw",
    "krakow",
    "portugal",
    "lisbon",
    "sweden",
    "stockholm",
    "switzerland",
    "zurich",
    "ireland",
    "dublin",
    "austria",
    "vienna",
    "belgium",
    "brussels",
    "denmark",
    "copenhagen",
    "norway",
    "oslo",
    "finland",
    "helsinki",
    "czech",
    "prague",
  ],
  usa: [
    "usa",
    "us",
    "united states",
    "san francisco",
    "bay area",
    "new york",
    "nyc",
    "seattle",
    "austin",
    "boston",
    "los angeles",
    "chicago",
    "denver",
    "atlanta",
    "miami",
    "california",
    "texas",
    "washington",
    "massachusetts",
    "illinois",
    "colorado",
    "palo alto",
    "mountain view",
    "san jose",
    "brooklyn",
    "manhattan",
  ],
};

function stripDiacritics(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildAliasMap(groups: string[][]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const group of groups) {
    const expanded = Array.from(
      new Set(
        group.flatMap((item) => {
          const lower = item.toLowerCase();
          const folded = stripDiacritics(lower);
          return folded !== lower ? [lower, folded] : [lower];
        })
      )
    );
    for (const alias of expanded) {
      const existing = map.get(alias) ?? [];
      for (const item of expanded) {
        if (!existing.includes(item)) existing.push(item);
      }
      map.set(alias, existing);
    }
  }
  return map;
}

const COUNTRY_ALIAS_MAP = buildAliasMap(COUNTRY_ALIAS_GROUPS);
const CITY_EXONYM_MAP = buildAliasMap(CITY_EXONYM_GROUPS);
const STATE_ALIAS_MAP = buildAliasMap(STATE_ALIAS_GROUPS);

const LOCATION_ALIAS_TO_GROUP = new Map<string, string[]>();
for (const [canonical, aliases] of Object.entries(LOCATION_AREA_GROUPS)) {
  LOCATION_ALIAS_TO_GROUP.set(canonical, aliases);
  for (const alias of aliases) {
    if (alias.length >= 2) {
      const existing = LOCATION_ALIAS_TO_GROUP.get(alias) ?? [];
      for (const item of aliases) {
        if (!existing.includes(item)) existing.push(item);
      }
      LOCATION_ALIAS_TO_GROUP.set(alias, existing);
    }
  }
}

let geoLookupCache: GeoLookupIndex | null = null;

/**
 * Lazily builds and caches a lightweight Country/State/City lookup index
 * from built-in alias/exonym groups for instant client-side filtering.
 * Full global geo resolution & autocomplete run server-side via `/api/jobs` and `/api/locations`.
 */
export function getGeoLookupIndex(): GeoLookupIndex {
  if (geoLookupCache) return geoLookupCache;

  const countryByLower = new Map<string, { name: string; isoCode: string }>();
  const countryNameByCode = new Map<string, string>();
  for (const group of COUNTRY_ALIAS_GROUPS) {
    const canonical = group[0] ?? "";
    const iso = group.find((item) => /^[a-z]{2}$/i.test(item))?.toUpperCase() ?? canonical.slice(0, 2).toUpperCase();
    const entry = { name: canonical, isoCode: iso };
    countryNameByCode.set(iso, canonical);
    for (const alias of group) {
      const lower = alias.toLowerCase();
      countryByLower.set(lower, entry);
      const folded = stripDiacritics(lower);
      if (folded !== lower && !countryByLower.has(folded)) {
        countryByLower.set(folded, entry);
      }
    }
  }

  const stateByCodeKey = new Map<string, { name: string; isoCode: string }>();
  const statesByLower = new Map<
    string,
    { name: string; isoCode: string; countryCode: string }[]
  >();
  for (const group of STATE_ALIAS_GROUPS) {
    const canonical = group[0] ?? "";
    const entry = { name: canonical, isoCode: canonical.slice(0, 2).toUpperCase(), countryCode: "DE" };
    for (const alias of group) {
      const key = alias.toLowerCase();
      const list = statesByLower.get(key) ?? [];
      list.push(entry);
      statesByLower.set(key, list);
      const folded = stripDiacritics(key);
      if (folded !== key) {
        const foldedList = statesByLower.get(folded) ?? [];
        foldedList.push(entry);
        statesByLower.set(folded, foldedList);
      }
    }
  }

  const citiesByLower = new Map<
    string,
    { name: string; stateCode: string; countryCode: string }[]
  >();
  for (const group of CITY_EXONYM_GROUPS) {
    const canonical = group[0] ?? "";
    const entry = { name: canonical, stateCode: "", countryCode: "" };
    for (const alias of group) {
      const key = alias.toLowerCase();
      const list = citiesByLower.get(key) ?? [];
      list.push(entry);
      citiesByLower.set(key, list);
      const folded = stripDiacritics(key);
      if (folded !== key) {
        const foldedList = citiesByLower.get(folded) ?? [];
        foldedList.push(entry);
        citiesByLower.set(folded, foldedList);
      }
    }
  }

  geoLookupCache = {
    countryByLower,
    countryNameByCode,
    stateByCodeKey,
    statesByLower,
    citiesByLower,
  };
  return geoLookupCache;
}

/**
 * Matches a location term using strict word boundaries and 2-letter ISO code safety.
 * 2-letter codes only match when uppercase (e.g. `US`, `DE`) or preceded by
 * comma, parenthesis, or dash (e.g. `, de`, `(us)`, `- uk`).
 */
export function matchesWordBoundaryTerm(
  haystack: string,
  term: string
): boolean {
  const clean = term.trim();
  if (!clean || !haystack) return false;

  if (/^[a-z]{2}$/i.test(clean)) {
    const upper = clean.toUpperCase();
    const upperRe = new RegExp(
      `(^|[^A-Za-z0-9])${escapeRegExp(upper)}([^A-Za-z0-9]|$)`
    );
    if (upperRe.test(haystack)) return true;

    const delimitedRe = new RegExp(
      `(?:,|\\(|-)\\s*${escapeRegExp(clean)}(?=[^A-Za-z0-9]|$)`,
      "i"
    );
    return delimitedRe.test(haystack);
  }

  const escaped = escapeRegExp(clean);
  const directRe = new RegExp(
    `(^|[^a-z0-9\\u00c0-\\u024f])${escaped}([^a-z0-9\\u00c0-\\u024f]|$)`,
    "i"
  );
  if (directRe.test(haystack)) return true;

  const foldedTerm = stripDiacritics(clean);
  const foldedHaystack = stripDiacritics(haystack);
  if (foldedTerm !== clean || foldedHaystack !== haystack) {
    const foldedRe = new RegExp(
      `(^|[^a-z0-9])${escapeRegExp(foldedTerm)}([^a-z0-9]|$)`,
      "i"
    );
    return foldedRe.test(foldedHaystack);
  }

  return false;
}

function addAreaGroupAliases(target: Set<string>, token: string): void {
  const direct = LOCATION_ALIAS_TO_GROUP.get(token);
  if (direct) {
    for (const a of direct) target.add(a);
    return;
  }
  for (const [key, group] of Object.entries(LOCATION_AREA_GROUPS)) {
    if (
      matchesWordBoundaryTerm(token, key) ||
      group.some((g) => g.length > 3 && matchesWordBoundaryTerm(token, g))
    ) {
      for (const a of group) target.add(a);
    }
  }
}

/**
 * Parses a raw location filter string into structured cities, states, countries,
 * regional area aliases, and unknown tokens using `country-state-city` + exonyms.
 */
export function parseLocationQuery(raw: string): ParsedLocationQuery {
  const qLower = raw.trim().toLowerCase();
  if (!qLower) {
    return {
      rawQuery: "",
      cities: [],
      states: [],
      countries: [],
      unknownTokens: [],
      areaAliases: [],
    };
  }

  const geo = getGeoLookupIndex();
  const cities = new Set<string>();
  const states = new Set<string>();
  const countries = new Set<string>();
  const unknownTokens = new Set<string>();
  const areaAliases = new Set<string>();

  const classifyToken = (tok: string): boolean => {
    const clean = tok.trim();
    if (clean.length < 2) return false;

    let matchedGeo = false;

    const countryAliases = COUNTRY_ALIAS_MAP.get(clean);
    if (countryAliases) {
      matchedGeo = true;
      for (const a of countryAliases) countries.add(a);
    }

    const stateAliases = STATE_ALIAS_MAP.get(clean);
    if (stateAliases) {
      matchedGeo = true;
      for (const a of stateAliases) states.add(a);
    }

    const cityExonyms = CITY_EXONYM_MAP.get(clean);
    if (cityExonyms) {
      matchedGeo = true;
      for (const ex of cityExonyms) cities.add(ex);
    }

    if (geo.citiesByLower.has(clean)) {
      matchedGeo = true;
      cities.add(clean);
      const exonyms = CITY_EXONYM_MAP.get(clean);
      if (exonyms) {
        for (const ex of exonyms) cities.add(ex);
      }
    }

    const stateMatches = geo.statesByLower.get(clean);
    if (stateMatches && stateMatches.length > 0) {
      matchedGeo = true;
      states.add(clean);
      for (const st of stateMatches) {
        const stLower = st.name.toLowerCase();
        states.add(stLower);
        if (st.isoCode.length >= 2) states.add(st.isoCode.toLowerCase());
        const stAliases = STATE_ALIAS_MAP.get(stLower);
        if (stAliases) {
          for (const a of stAliases) states.add(a);
        }
      }
    }

    const countryMatch = geo.countryByLower.get(clean);
    if (countryMatch) {
      matchedGeo = true;
      countries.add(clean);
      const canonicalLower = countryMatch.name.toLowerCase();
      countries.add(canonicalLower);
      countries.add(countryMatch.isoCode.toLowerCase());
      const canonicalAliases = COUNTRY_ALIAS_MAP.get(canonicalLower);
      if (canonicalAliases) {
        for (const a of canonicalAliases) countries.add(a);
      }
    }

    return matchedGeo;
  };

  const commaParts = qLower
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p.length >= 2);

  for (const part of commaParts) {
    const matchedDirect = classifyToken(part);
    const isKnownAreaGroup = LOCATION_ALIAS_TO_GROUP.has(part);

    if (!matchedDirect && !isKnownAreaGroup && /\s+/.test(part)) {
      const subTokens = part.split(/\s+/).filter((t) => t.length >= 2);
      for (const sub of subTokens) {
        if (!classifyToken(sub)) {
          unknownTokens.add(sub);
        }
      }
    } else if (!matchedDirect) {
      unknownTokens.add(part);
    }
  }

  for (const city of Array.from(cities)) {
    addAreaGroupAliases(areaAliases, city);
    const cityEntries = geo.citiesByLower.get(city) ?? [];
    const countryFiltered =
      countries.size > 0
        ? cityEntries.filter((entry) => {
            const codeLower = entry.countryCode.toLowerCase();
            const nameLower =
              geo.countryNameByCode.get(entry.countryCode)?.toLowerCase() ?? "";
            return (
              countries.has(codeLower) ||
              (nameLower !== "" && countries.has(nameLower))
            );
          })
        : cityEntries;
    const entriesToUse =
      countryFiltered.length > 0 ? countryFiltered : cityEntries;
    for (const entry of entriesToUse) {
      const stateInfo = geo.stateByCodeKey.get(
        `${entry.countryCode}:${entry.stateCode}`
      );
      if (!stateInfo) continue;
      const stateLower = stateInfo.name.toLowerCase();
      states.add(stateLower);
      const stAliases = STATE_ALIAS_MAP.get(stateLower);
      if (stAliases) {
        for (const a of stAliases) states.add(a);
      }
    }
  }

  for (const tok of unknownTokens) {
    addAreaGroupAliases(areaAliases, tok);
  }
  if (cities.size === 0 && unknownTokens.size === 0) {
    addAreaGroupAliases(areaAliases, qLower);
  }

  return {
    rawQuery: qLower,
    cities: Array.from(cities),
    states: Array.from(states),
    countries: Array.from(countries),
    unknownTokens: Array.from(unknownTokens),
    areaAliases: Array.from(areaAliases),
  };
}

/**
 * Returns true when a job represents an unrestricted/worldwide remote role.
 */
export function isWorldwideRemoteLocation(
  jobLocation: string,
  workMode?: string
): boolean {
  if (workMode !== undefined && workMode.trim().toLowerCase() !== "remote") {
    return false;
  }
  const trimmed = jobLocation.trim();
  const lower = trimmed.toLowerCase();
  if (!trimmed || lower === "location not specified") {
    return workMode?.trim().toLowerCase() === "remote";
  }
  if (
    matchesWordBoundaryTerm(trimmed, "worldwide") ||
    matchesWordBoundaryTerm(trimmed, "anywhere") ||
    matchesWordBoundaryTerm(trimmed, "global") ||
    matchesWordBoundaryTerm(trimmed, "work from anywhere")
  ) {
    return true;
  }
  if (/^remote$/i.test(trimmed)) {
    return true;
  }
  if (
    /^remote\s*[-–—|/,(\[]\s*(worldwide|anywhere|global|international|all)\b/i.test(
      trimmed
    )
  ) {
    return true;
  }
  return false;
}

/**
 * Scores how well a job's location matches a parsed location query.
 * Returns null if the job does not match.
 */
export function scoreLocationMatch(
  jobLocation: string,
  workMode: string | undefined,
  parsedQuery: ParsedLocationQuery,
  includeRemote: boolean
): number | null {
  if (!parsedQuery.rawQuery) return 0;

  if (matchesWordBoundaryTerm(jobLocation, parsedQuery.rawQuery)) {
    return 10;
  }

  for (const city of parsedQuery.cities) {
    if (matchesWordBoundaryTerm(jobLocation, `greater ${city} area`)) {
      return 9;
    }
    if (matchesWordBoundaryTerm(jobLocation, city)) {
      return 10;
    }
  }

  for (const tok of parsedQuery.unknownTokens) {
    if (matchesWordBoundaryTerm(jobLocation, tok)) {
      return 9;
    }
  }

  for (const state of parsedQuery.states) {
    if (matchesWordBoundaryTerm(jobLocation, state)) {
      return 8;
    }
  }

  for (const alias of parsedQuery.areaAliases) {
    if (
      alias !== parsedQuery.rawQuery &&
      matchesWordBoundaryTerm(jobLocation, alias)
    ) {
      return 6;
    }
  }

  if (
    parsedQuery.cities.length === 0 &&
    parsedQuery.states.length === 0 &&
    parsedQuery.unknownTokens.length === 0
  ) {
    for (const country of parsedQuery.countries) {
      if (matchesWordBoundaryTerm(jobLocation, country)) {
        return 5;
      }
    }
  }

  if (includeRemote && isWorldwideRemoteLocation(jobLocation, workMode)) {
    return 1;
  }

  return null;
}

/**
 * Convenience predicate for filtering a job by a raw location query string.
 */
export function matchesLocationFilter(
  jobLocation: string,
  workMode: string | undefined,
  locationQuery: string,
  includeRemote: boolean
): boolean {
  const parsed = parseLocationQuery(locationQuery);
  return (
    scoreLocationMatch(jobLocation, workMode, parsed, includeRemote) !== null
  );
}
