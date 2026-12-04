/**
 * Server-only free job aggregator.
 *
 * Fetches job postings from free / optional-key public APIs:
 * 1. Arbeitsagentur Jobsuche API (no key required)
 * 2. Arbeitnow Job Board API (no key required)
 * 3. GermanTechJobs jobsLight API (no key required)
 * 4. DevITjobs jobsLight API (no key required)
 * 5. Himalayas Jobs API (no key required)
 * 6. Remotive Remote Jobs API (no key required)
 * 7. Greenhouse German/EU Company Boards (no key required)
 * 8. Ashby German/EU Company Boards (no key required)
 * 9. Lever EU Company Boards (no key required)
 * 10. Adzuna Germany API (optional: ADZUNA_APP_ID + ADZUNA_APP_KEY)
 * 11. Jooble API (optional: JOOBLE_KEY)
 *
 * No scraping of LinkedIn, Indeed, Glassdoor, or StepStone is performed.
 */

if (typeof window !== "undefined") {
  throw new Error(
    "lib/free-job-aggregator.ts must only be imported and executed on the server."
  );
}

export type GreenhouseBoardSlug =
  | "staffbase"
  | "personio"
  | "celonis"
  | "n26"
  | "getyourguide"
  | "sennder"
  | "adjust"
  | "contentful"
  | "sumup";

export type AshbyBoardSlug = "deepl" | "traderepublic" | "n8n" | "raycast";

export type LeverBoardSlug = "mistral" | "framer";

export type JobSourceId =
  | "arbeitsagentur"
  | "arbeitnow"
  | "germantechjobs"
  | "devitjobs"
  | "himalayas"
  | "remotive"
  | `greenhouse:${GreenhouseBoardSlug}`
  | `ashby:${AshbyBoardSlug}`
  | `lever:${LeverBoardSlug}`
  | "adzuna"
  | "jooble";

export interface NormalizedJob {
  title: string;
  company: string;
  location: string;
  url: string;
  source: JobSourceId | string;
  postedDate: string;
}

export interface SourceStatus {
  source: JobSourceId;
  ok: boolean;
  status: "ok" | "error" | "skipped";
  count: number;
  error: string | null;
}

export interface AggregatedJobSearchResult {
  query: string;
  city: string;
  counts: {
    raw: number;
    deduplicated: number;
  };
  sources: SourceStatus[];
  jobs: NormalizedJob[];
}

/**
 * Placeholder interface for future LinkedIn / Indeed job-alert email ingestion.
 *
 * Instead of scraping gated portals, users can forward job-alert emails to an
 * inbound webhook or paste raw email content into a parser implementing this
 * contract.
 */
export interface JobAlertEmailParser {
  provider: "linkedin-email" | "indeed-email" | "generic-email";
  parse(rawEmail: string): NormalizedJob[];
}

/**
 * Stub function for parsing LinkedIn or Indeed job-alert emails into
 * NormalizedJob[] without scraping.
 *
 * Plug in an email MIME/HTML parser (e.g. postal-mime + cheerio) here later.
 */
export function parseJobAlertEmail(rawEmail: string): NormalizedJob[] {
  if (!rawEmail || !rawEmail.trim()) {
    return [];
  }

  // Placeholder: return empty array until an email parser implementation is plugged in.
  return [];
}

const DEFAULT_QUERY = "developer";
const DEFAULT_CITY = "Dresden";
const DEVELOPER_KEYWORDS = [
  "developer",
  "Entwickler",
  "Softwareentwickler",
  "Softwareentwicklung",
] as const;

const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const REQUEST_TIMEOUT_MS = 15_000; // 15 seconds per request
const BACKOFF_DELAYS_MS = [1000, 2000, 4000] as const;
const USER_AGENT = "JobPilot-FreeAggregator/1.0 (+http://localhost:3000)";

interface CacheEntry {
  expiresAt: number;
  data: AggregatedJobSearchResult;
}

const searchCache = new Map<string, CacheEntry>();

const COUNTRY_AND_STATE_TOKENS = new Set([
  "germany",
  "deutschland",
  "de",
  "austria",
  "österreich",
  "oesterreich",
  "at",
  "switzerland",
  "schweiz",
  "ch",
  "saxony",
  "sachsen",
  "bavaria",
  "bayern",
  "baden-württemberg",
  "baden-wuerttemberg",
  "north rhine-westphalia",
  "nordrhein-westfalen",
  "nrw",
  "hesse",
  "hessen",
  "lower saxony",
  "niedersachsen",
  "brandenburg",
  "thuringia",
  "thüringen",
  "thueringen",
  "saxony-anhalt",
  "sachsen-anhalt",
  "mecklenburg-vorpommern",
  "schleswig-holstein",
  "rhineland-palatinate",
  "rheinland-pfalz",
  "saarland",
  "uk",
  "united kingdom",
  "usa",
  "united states",
]);

function capitalizeCity(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const lower = word.toLowerCase();
      if (lower === "am" || lower === "an" || lower === "im" || lower === "in" || lower === "der" || lower === "bei") {
        return lower;
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

/**
 * Normalizes a location string to city-only form (e.g. "Dresden, Saxony, Germany" -> "Dresden",
 * "germany, dresden" -> "Dresden").
 */
export function normalizeCityOnly(rawCity?: string | null): string {
  const trimmed = (rawCity ?? "").trim();
  if (!trimmed) {
    return DEFAULT_CITY;
  }

  const parts = trimmed
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  const cityCandidates = parts.filter(
    (part) => !COUNTRY_AND_STATE_TOKENS.has(part.toLowerCase())
  );

  const chosen = cityCandidates[0] ?? parts[0] ?? DEFAULT_CITY;
  if (COUNTRY_AND_STATE_TOKENS.has(chosen.toLowerCase())) {
    return DEFAULT_CITY;
  }

  return capitalizeCity(chosen);
}

/**
 * Expands "developer" (or empty query) to all 4 German/English developer keywords.
 */
export function resolveSearchKeywords(rawQuery?: string | null): {
  query: string;
  keywords: string[];
} {
  const trimmed = (rawQuery ?? "").trim();
  if (!trimmed || trimmed.toLowerCase() === DEFAULT_QUERY) {
    return {
      query: DEFAULT_QUERY,
      keywords: [...DEVELOPER_KEYWORDS],
    };
  }

  return {
    query: trimmed,
    keywords: [trimmed],
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getCityMatchTerms(city: string): string[] {
  const lower = city.trim().toLowerCase();
  if (!lower) {
    return [];
  }
  if (lower === "dresden") {
    return ["dresden", "saxony", "sachsen"];
  }
  return [lower];
}

function matchesCityLocation(locationText: string, city: string): boolean {
  const normalized = locationText.trim().toLowerCase();
  if (!normalized) {
    return false;
  }
  return getCityMatchTerms(city).some((term) => normalized.includes(term));
}

function matchesStrictCity(locationText: string, city: string): boolean {
  const normalized = locationText.trim().toLowerCase();
  const cityLower = city.trim().toLowerCase();
  if (!normalized || !cityLower) {
    return false;
  }
  return normalized.includes(cityLower);
}

function formatEpochOrIsoDate(value?: number | string): string {
  if (typeof value === "number" && Number.isFinite(value)) {
    const ms = value > 1e12 ? value : value * 1000;
    return new Date(ms).toISOString();
  }
  if (typeof value === "string") {
    return value.trim();
  }
  return "";
}

function redactUrlForLog(rawUrl: string): string {
  return rawUrl
    .replace(/(app_key=)[^&]+/gi, "$1***")
    .replace(/(app_id=)[^&]+/gi, "$1***")
    .replace(/(jooble\.org\/api\/)[^/?]+/gi, "$1***");
}

/**
 * Performs fetch with a 15-second timeout and exponential backoff (1s, 2s, 4s) on HTTP 429.
 */
async function fetchWithTimeoutAndBackoff(
  source: JobSourceId,
  url: string,
  init: RequestInit
): Promise<Response> {
  const safeUrl = redactUrlForLog(url);
  const method = (init.method ?? "GET").toUpperCase();

  for (let attempt = 0; attempt <= BACKOFF_DELAYS_MS.length; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
      });

      console.log(
        `[free-aggregator] ${source} ${method} ${safeUrl} -> HTTP ${response.status}`
      );

      if (response.status === 429 && attempt < BACKOFF_DELAYS_MS.length) {
        const delayMs = BACKOFF_DELAYS_MS[attempt];
        console.error(
          `[free-aggregator] ${source} rate-limited (HTTP 429); retrying in ${delayMs}ms (attempt ${attempt + 1}/${BACKOFF_DELAYS_MS.length})`
        );
        await sleep(delayMs);
        continue;
      }

      if (!response.ok) {
        console.error(
          `[free-aggregator] ${source} ${method} ${safeUrl} failed with HTTP ${response.status} ${response.statusText}`
        );
      }

      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(
        `[free-aggregator] ${source} ${method} ${safeUrl} request error: ${message}`
      );
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw new Error(`${source}: exceeded HTTP 429 retry attempts`);
}

interface ArbeitsagenturJobItem {
  titel?: string;
  beruf?: string;
  arbeitgeber?: string;
  arbeitsort?: {
    ort?: string;
    region?: string;
  };
  refnr?: string;
  externeUrl?: string;
  aktuelleVeroeffentlichungsdatum?: string;
  modifikationsTimestamp?: string;
}

interface ArbeitsagenturResponse {
  stellenangebote?: ArbeitsagenturJobItem[];
}

async function fetchArbeitsagentur(
  keywords: string[],
  city: string
): Promise<{ jobs: NormalizedJob[]; status: SourceStatus }> {
  const jobs: NormalizedJob[] = [];
  const errors: string[] = [];
  let succeededRequests = 0;

  for (const keyword of keywords) {
    const url = `https://rest.arbeitsagentur.de/jobboerse/jobsuche-service/pc/v4/jobs?was=${encodeURIComponent(
      keyword
    )}&wo=${encodeURIComponent(city)}&umkreis=25&size=50`;

    try {
      const res = await fetchWithTimeoutAndBackoff("arbeitsagentur", url, {
        method: "GET",
        headers: {
          "X-API-Key": "jobboerse-jobsuche",
          "User-Agent": USER_AGENT,
          Accept: "application/json",
        },
        cache: "no-store",
      });

      if (!res.ok) {
        errors.push(`HTTP ${res.status} for "${keyword}"`);
        continue;
      }

      const data = (await res.json()) as ArbeitsagenturResponse;
      succeededRequests += 1;

      const items = Array.isArray(data.stellenangebote)
        ? data.stellenangebote
        : [];

      for (const item of items) {
        const refnr = (item.refnr ?? "").trim();
        const detailUrl = refnr
          ? `https://www.arbeitsagentur.de/jobsuche/jobdetail/${encodeURIComponent(refnr)}`
          : (item.externeUrl ?? "").trim();

        jobs.push({
          title: (item.titel ?? item.beruf ?? "").trim(),
          company: (item.arbeitgeber ?? "").trim(),
          location: (item.arbeitsort?.ort ?? item.arbeitsort?.region ?? city).trim(),
          url: detailUrl,
          source: "arbeitsagentur",
          postedDate: (
            item.aktuelleVeroeffentlichungsdatum ??
            item.modifikationsTimestamp ??
            ""
          ).trim(),
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`${keyword}: ${message}`);
    }
  }

  if (succeededRequests === 0 && errors.length > 0) {
    return {
      jobs: [],
      status: {
        source: "arbeitsagentur",
        ok: false,
        status: "error",
        count: 0,
        error: errors.join("; "),
      },
    };
  }

  return {
    jobs,
    status: {
      source: "arbeitsagentur",
      ok: true,
      status: "ok",
      count: jobs.length,
      error: errors.length > 0 ? errors.join("; ") : null,
    },
  };
}

interface ArbeitnowJobItem {
  title?: string;
  company_name?: string;
  location?: string;
  url?: string;
  created_at?: number | string;
}

interface ArbeitnowResponse {
  data?: ArbeitnowJobItem[];
}

function formatArbeitnowDate(createdAt?: number | string): string {
  if (typeof createdAt === "number" && Number.isFinite(createdAt)) {
    const ms = createdAt > 1e12 ? createdAt : createdAt * 1000;
    return new Date(ms).toISOString();
  }
  if (typeof createdAt === "string") {
    return createdAt.trim();
  }
  return "";
}

async function fetchArbeitnow(
  city: string
): Promise<{ jobs: NormalizedJob[]; status: SourceStatus }> {
  const jobs: NormalizedJob[] = [];
  const errors: string[] = [];
  let succeededPages = 0;
  const cityLower = city.toLowerCase();

  for (let page = 1; page <= 4; page++) {
    const url = `https://www.arbeitnow.com/api/job-board-api?page=${page}`;
    try {
      const res = await fetchWithTimeoutAndBackoff("arbeitnow", url, {
        method: "GET",
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "application/json",
        },
        cache: "no-store",
      });

      if (!res.ok) {
        errors.push(`HTTP ${res.status} on page ${page}`);
        continue;
      }

      const payload = (await res.json()) as ArbeitnowResponse;
      succeededPages += 1;

      const items = Array.isArray(payload.data) ? payload.data : [];
      for (const item of items) {
        const location = (item.location ?? "").trim();
        if (!location.toLowerCase().includes(cityLower)) {
          continue;
        }

        jobs.push({
          title: (item.title ?? "").trim(),
          company: (item.company_name ?? "").trim(),
          location,
          url: (item.url ?? "").trim(),
          source: "arbeitnow",
          postedDate: formatArbeitnowDate(item.created_at),
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`page ${page}: ${message}`);
    }
  }

  if (succeededPages === 0 && errors.length > 0) {
    return {
      jobs: [],
      status: {
        source: "arbeitnow",
        ok: false,
        status: "error",
        count: 0,
        error: errors.join("; "),
      },
    };
  }

  return {
    jobs,
    status: {
      source: "arbeitnow",
      ok: true,
      status: "ok",
      count: jobs.length,
      error: errors.length > 0 ? errors.join("; ") : null,
    },
  };
}

interface AdzunaJobItem {
  title?: string;
  company?: {
    display_name?: string;
  };
  location?: {
    display_name?: string;
  };
  redirect_url?: string;
  created?: string;
}

interface AdzunaResponse {
  results?: AdzunaJobItem[];
}

async function fetchAdzuna(
  keywords: string[],
  city: string
): Promise<{ jobs: NormalizedJob[]; status: SourceStatus }> {
  const appId = process.env.ADZUNA_APP_ID?.trim();
  const appKey = process.env.ADZUNA_APP_KEY?.trim();

  if (!appId || !appKey) {
    return {
      jobs: [],
      status: {
        source: "adzuna",
        ok: true,
        status: "skipped",
        count: 0,
        error: "Skipped: missing env key ADZUNA_APP_ID or ADZUNA_APP_KEY",
      },
    };
  }

  const jobs: NormalizedJob[] = [];
  const errors: string[] = [];
  let succeededRequests = 0;

  for (const keyword of keywords) {
    const url = `https://api.adzuna.com/v1/api/jobs/de/search/1?app_id=${encodeURIComponent(
      appId
    )}&app_key=${encodeURIComponent(appKey)}&what=${encodeURIComponent(
      keyword
    )}&where=${encodeURIComponent(city)}&results_per_page=50`;

    try {
      const res = await fetchWithTimeoutAndBackoff("adzuna", url, {
        method: "GET",
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "application/json",
        },
        cache: "no-store",
      });

      if (!res.ok) {
        errors.push(`HTTP ${res.status} for "${keyword}"`);
        continue;
      }

      const data = (await res.json()) as AdzunaResponse;
      succeededRequests += 1;

      const items = Array.isArray(data.results) ? data.results : [];
      for (const item of items) {
        jobs.push({
          title: (item.title ?? "").trim(),
          company: (item.company?.display_name ?? "").trim(),
          location: (item.location?.display_name ?? city).trim(),
          url: (item.redirect_url ?? "").trim(),
          source: "adzuna",
          postedDate: (item.created ?? "").trim(),
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`${keyword}: ${message}`);
    }
  }

  if (succeededRequests === 0 && errors.length > 0) {
    return {
      jobs: [],
      status: {
        source: "adzuna",
        ok: false,
        status: "error",
        count: 0,
        error: errors.join("; "),
      },
    };
  }

  return {
    jobs,
    status: {
      source: "adzuna",
      ok: true,
      status: "ok",
      count: jobs.length,
      error: errors.length > 0 ? errors.join("; ") : null,
    },
  };
}

interface JoobleJobItem {
  title?: string;
  company?: string;
  location?: string;
  link?: string;
  updated?: string;
}

interface JoobleResponse {
  jobs?: JoobleJobItem[];
}

async function fetchJooble(
  keywords: string[],
  city: string
): Promise<{ jobs: NormalizedJob[]; status: SourceStatus }> {
  const joobleKey = process.env.JOOBLE_KEY?.trim();

  if (!joobleKey) {
    return {
      jobs: [],
      status: {
        source: "jooble",
        ok: true,
        status: "skipped",
        count: 0,
        error: "Skipped: missing env key JOOBLE_KEY",
      },
    };
  }

  const jobs: NormalizedJob[] = [];
  const errors: string[] = [];
  let succeededRequests = 0;

  for (const keyword of keywords) {
    const url = `https://jooble.org/api/${encodeURIComponent(joobleKey)}`;
    try {
      const res = await fetchWithTimeoutAndBackoff("jooble", url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": USER_AGENT,
          Accept: "application/json",
        },
        body: JSON.stringify({
          keywords: keyword,
          location: city,
        }),
        cache: "no-store",
      });

      if (!res.ok) {
        errors.push(`HTTP ${res.status} for "${keyword}"`);
        continue;
      }

      const data = (await res.json()) as JoobleResponse;
      succeededRequests += 1;

      const items = Array.isArray(data.jobs) ? data.jobs : [];
      for (const item of items) {
        jobs.push({
          title: (item.title ?? "").trim(),
          company: (item.company ?? "").trim(),
          location: (item.location ?? city).trim(),
          url: (item.link ?? "").trim(),
          source: "jooble",
          postedDate: (item.updated ?? "").trim(),
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`${keyword}: ${message}`);
    }
  }

  if (succeededRequests === 0 && errors.length > 0) {
    return {
      jobs: [],
      status: {
        source: "jooble",
        ok: false,
        status: "error",
        count: 0,
        error: errors.join("; "),
      },
    };
  }

  return {
    jobs,
    status: {
      source: "jooble",
      ok: true,
      status: "ok",
      count: jobs.length,
      error: errors.length > 0 ? errors.join("; ") : null,
    },
  };
}

function deduplicateJobs(jobs: NormalizedJob[]): NormalizedJob[] {
  const seen = new Set<string>();
  const result: NormalizedJob[] = [];

  for (const job of jobs) {
    const key = [
      job.title.trim().toLowerCase(),
      job.company.trim().toLowerCase(),
      job.location.trim().toLowerCase(),
    ].join("|");

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    result.push(job);
  }

  return result;
}

interface SourceFetchResult {
  jobs: NormalizedJob[];
  status: SourceStatus;
}

/**
 * Fetches a single JSON endpoint with timeout/429-backoff and standardized error reporting.
 */
async function fetchSingleJsonSource<T>(
  source: JobSourceId,
  url: string,
  mapJobs: (payload: T) => NormalizedJob[]
): Promise<SourceFetchResult> {
  try {
    const res = await fetchWithTimeoutAndBackoff(source, url, {
      method: "GET",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!res.ok) {
      return {
        jobs: [],
        status: {
          source,
          ok: false,
          status: "error",
          count: 0,
          error: `HTTP ${res.status}`,
        },
      };
    }

    const payload = (await res.json()) as T;
    const jobs = mapJobs(payload);
    return {
      jobs,
      status: {
        source,
        ok: true,
        status: "ok",
        count: jobs.length,
        error: null,
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      jobs: [],
      status: {
        source,
        ok: false,
        status: "error",
        count: 0,
        error: message,
      },
    };
  }
}

interface JobsLightItem {
  name?: string;
  title?: string;
  company?: string;
  actualCity?: string;
  city?: string;
  location?: string;
  state?: string;
  address?: string;
  jobUrl?: string;
  url?: string;
  slug?: string;
  publishedAt?: string;
  activeFrom?: string;
  createdAt?: string;
}

type JobsLightResponse = JobsLightItem[] | { jobs?: JobsLightItem[] };

function resolveJobsLightUrl(item: JobsLightItem, baseUrl: string): string {
  const raw = (item.jobUrl ?? item.url ?? "").trim();
  if (raw.startsWith("http://") || raw.startsWith("https://")) {
    return raw;
  }
  if (raw) {
    return `${baseUrl}${raw.startsWith("/") ? "" : "/"}${raw}`;
  }
  const slug = (item.slug ?? "").trim();
  return slug ? `${baseUrl}/jobs/${encodeURIComponent(slug)}` : "";
}

async function fetchJobsLightBoard(
  source: "germantechjobs" | "devitjobs",
  apiUrl: string,
  baseUrl: string,
  city: string
): Promise<SourceFetchResult> {
  return fetchSingleJsonSource<JobsLightResponse>(source, apiUrl, (payload) => {
    const items = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.jobs)
        ? payload.jobs
        : [];

    const jobs: NormalizedJob[] = [];
    for (const item of items) {
      const locationParts = [
        item.actualCity,
        item.city,
        item.location,
        item.state,
        item.address,
      ]
        .map((part) => (part ?? "").trim())
        .filter(Boolean);

      const locationText = locationParts.join(", ");
      if (!matchesCityLocation(locationText, city)) {
        continue;
      }

      const displayLocation =
        (item.actualCity ?? item.city ?? item.location ?? "").trim() ||
        locationText;

      jobs.push({
        title: (item.name ?? item.title ?? "").trim(),
        company: (item.company ?? "").trim(),
        location: displayLocation,
        url: resolveJobsLightUrl(item, baseUrl),
        source,
        postedDate: (
          item.publishedAt ??
          item.activeFrom ??
          item.createdAt ??
          ""
        ).trim(),
      });
    }
    return jobs;
  });
}

interface HimalayasJobItem {
  title?: string;
  companyName?: string;
  company?: string;
  location?: string;
  locationRestrictions?: string[];
  applicationLink?: string;
  guid?: string;
  url?: string;
  pubDate?: number | string;
}

interface HimalayasResponse {
  jobs?: HimalayasJobItem[];
}

async function fetchHimalayas(city: string): Promise<SourceFetchResult> {
  return fetchSingleJsonSource<HimalayasResponse>(
    "himalayas",
    "https://himalayas.app/jobs/api?limit=50",
    (payload) => {
      const items = Array.isArray(payload?.jobs) ? payload.jobs : [];
      const jobs: NormalizedJob[] = [];

      for (const item of items) {
        const restrictions = Array.isArray(item.locationRestrictions)
          ? item.locationRestrictions.map((loc) => loc.trim()).filter(Boolean)
          : [];
        const locationText = [item.location ?? "", ...restrictions]
          .filter(Boolean)
          .join(", ");

        if (!matchesCityLocation(locationText, city)) {
          continue;
        }

        jobs.push({
          title: (item.title ?? "").trim(),
          company: (item.companyName ?? item.company ?? "").trim(),
          location: locationText || city,
          url: (item.applicationLink ?? item.url ?? item.guid ?? "").trim(),
          source: "himalayas",
          postedDate: formatEpochOrIsoDate(item.pubDate),
        });
      }

      return jobs;
    }
  );
}

interface RemotiveJobItem {
  title?: string;
  company_name?: string;
  candidate_required_location?: string;
  url?: string;
  publication_date?: string;
}

interface RemotiveResponse {
  jobs?: RemotiveJobItem[];
}

async function fetchRemotive(
  query: string,
  city: string
): Promise<SourceFetchResult> {
  const url = `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(
    query
  )}`;
  return fetchSingleJsonSource<RemotiveResponse>("remotive", url, (payload) => {
    const items = Array.isArray(payload?.jobs) ? payload.jobs : [];
    const jobs: NormalizedJob[] = [];

    for (const item of items) {
      const location = (item.candidate_required_location ?? "").trim();
      if (!matchesStrictCity(location, city)) {
        continue;
      }

      jobs.push({
        title: (item.title ?? "").trim(),
        company: (item.company_name ?? "").trim(),
        location,
        url: (item.url ?? "").trim(),
        source: "remotive",
        postedDate: (item.publication_date ?? "").trim(),
      });
    }

    return jobs;
  });
}

const GREENHOUSE_BOARDS: ReadonlyArray<{
  slug: GreenhouseBoardSlug;
  company: string;
}> = [
  { slug: "staffbase", company: "Staffbase" },
  { slug: "personio", company: "Personio" },
  { slug: "celonis", company: "Celonis" },
  { slug: "n26", company: "N26" },
  { slug: "getyourguide", company: "GetYourGuide" },
  { slug: "sennder", company: "sennder" },
  { slug: "adjust", company: "Adjust" },
  { slug: "contentful", company: "Contentful" },
  { slug: "sumup", company: "SumUp" },
];

interface GreenhouseJobItem {
  title?: string;
  location?: { name?: string };
  absolute_url?: string;
  updated_at?: string;
  first_published?: string;
}

interface GreenhouseResponse {
  jobs?: GreenhouseJobItem[];
}

async function fetchGreenhouseBoard(
  slug: GreenhouseBoardSlug,
  company: string,
  city: string
): Promise<SourceFetchResult> {
  const source: JobSourceId = `greenhouse:${slug}`;
  const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(
    slug
  )}/jobs`;

  return fetchSingleJsonSource<GreenhouseResponse>(source, url, (payload) => {
    const items = Array.isArray(payload?.jobs) ? payload.jobs : [];
    const jobs: NormalizedJob[] = [];

    for (const item of items) {
      const location = (item.location?.name ?? "").trim();
      if (!matchesCityLocation(location, city)) {
        continue;
      }

      jobs.push({
        title: (item.title ?? "").trim(),
        company,
        location,
        url: (item.absolute_url ?? "").trim(),
        source,
        postedDate: (item.updated_at ?? item.first_published ?? "").trim(),
      });
    }

    return jobs;
  });
}

const ASHBY_BOARDS: ReadonlyArray<{
  slug: AshbyBoardSlug;
  company: string;
}> = [
  { slug: "deepl", company: "DeepL" },
  { slug: "traderepublic", company: "Trade Republic" },
  { slug: "n8n", company: "n8n" },
  { slug: "raycast", company: "Raycast" },
];

interface AshbyJobItem {
  title?: string;
  location?: string;
  secondaryLocations?: Array<{ location?: string }>;
  jobUrl?: string;
  applyUrl?: string;
  publishedAt?: string;
}

interface AshbyResponse {
  jobs?: AshbyJobItem[];
}

async function fetchAshbyBoard(
  slug: AshbyBoardSlug,
  company: string,
  city: string
): Promise<SourceFetchResult> {
  const source: JobSourceId = `ashby:${slug}`;
  const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(
    slug
  )}`;

  return fetchSingleJsonSource<AshbyResponse>(source, url, (payload) => {
    const items = Array.isArray(payload?.jobs) ? payload.jobs : [];
    const jobs: NormalizedJob[] = [];

    for (const item of items) {
      const secondary = Array.isArray(item.secondaryLocations)
        ? item.secondaryLocations
            .map((entry) => (entry.location ?? "").trim())
            .filter(Boolean)
        : [];
      const allLocations = [(item.location ?? "").trim(), ...secondary]
        .filter(Boolean)
        .join(", ");

      if (!matchesCityLocation(allLocations, city)) {
        continue;
      }

      jobs.push({
        title: (item.title ?? "").trim(),
        company,
        location: (item.location ?? "").trim() || allLocations,
        url: (item.jobUrl ?? item.applyUrl ?? "").trim(),
        source,
        postedDate: (item.publishedAt ?? "").trim(),
      });
    }

    return jobs;
  });
}

const LEVER_BOARDS: ReadonlyArray<{
  slug: LeverBoardSlug;
  company: string;
}> = [
  { slug: "mistral", company: "Mistral AI" },
  { slug: "framer", company: "Framer" },
];

interface LeverJobItem {
  text?: string;
  categories?: {
    location?: string;
    allLocations?: string[];
  };
  hostedUrl?: string;
  applyUrl?: string;
  createdAt?: number | string;
}

async function fetchLeverBoard(
  slug: LeverBoardSlug,
  company: string,
  city: string
): Promise<SourceFetchResult> {
  const source: JobSourceId = `lever:${slug}`;
  const url = `https://api.lever.co/v0/postings/${encodeURIComponent(
    slug
  )}?mode=json`;

  return fetchSingleJsonSource<LeverJobItem[]>(source, url, (payload) => {
    const items = Array.isArray(payload) ? payload : [];
    const jobs: NormalizedJob[] = [];

    for (const item of items) {
      const allLocs = Array.isArray(item.categories?.allLocations)
        ? item.categories.allLocations.map((loc) => loc.trim()).filter(Boolean)
        : [];
      const primaryLoc = (item.categories?.location ?? "").trim();
      const locationText = [primaryLoc, ...allLocs].filter(Boolean).join(", ");

      if (!matchesCityLocation(locationText, city)) {
        continue;
      }

      jobs.push({
        title: (item.text ?? "").trim(),
        company,
        location: primaryLoc || locationText,
        url: (item.hostedUrl ?? item.applyUrl ?? "").trim(),
        source,
        postedDate: formatEpochOrIsoDate(item.createdAt),
      });
    }

    return jobs;
  });
}

/**
 * Aggregates jobs across all free/optional-key sources and ATS boards with 30-minute caching.
 */
export async function searchFreeJobs(params?: {
  q?: string | null;
  city?: string | null;
}): Promise<AggregatedJobSearchResult> {
  const { query, keywords } = resolveSearchKeywords(params?.q);
  const city = normalizeCityOnly(params?.city);

  const cacheKey = `${query.toLowerCase()}::${city.toLowerCase()}`;
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const results = await Promise.all([
    fetchArbeitsagentur(keywords, city),
    fetchArbeitnow(city),
    fetchJobsLightBoard(
      "germantechjobs",
      "https://germantechjobs.de/api/jobsLight",
      "https://germantechjobs.de",
      city
    ),
    fetchJobsLightBoard(
      "devitjobs",
      "https://devitjobs.com/api/jobsLight",
      "https://devitjobs.com",
      city
    ),
    fetchHimalayas(city),
    fetchRemotive(query, city),
    ...GREENHOUSE_BOARDS.map((board) =>
      fetchGreenhouseBoard(board.slug, board.company, city)
    ),
    ...ASHBY_BOARDS.map((board) =>
      fetchAshbyBoard(board.slug, board.company, city)
    ),
    ...LEVER_BOARDS.map((board) =>
      fetchLeverBoard(board.slug, board.company, city)
    ),
    fetchAdzuna(keywords, city),
    fetchJooble(keywords, city),
  ]);

  const rawJobs = results.flatMap((entry) => entry.jobs);
  const deduplicated = deduplicateJobs(rawJobs);

  const result: AggregatedJobSearchResult = {
    query,
    city,
    counts: {
      raw: rawJobs.length,
      deduplicated: deduplicated.length,
    },
    sources: results.map((entry) => entry.status),
    jobs: deduplicated,
  };

  searchCache.set(cacheKey, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    data: result,
  });

  return result;
}
