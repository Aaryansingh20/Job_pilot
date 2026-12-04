/**
 * Server-only free job aggregator.
 *
 * Fetches job postings from free / optional-key public APIs:
 * 1. Arbeitsagentur Jobsuche API (no key required)
 * 2. Arbeitnow Job Board API (no key required)
 * 3. Adzuna Germany API (optional: ADZUNA_APP_ID + ADZUNA_APP_KEY)
 * 4. Jooble API (optional: JOOBLE_KEY)
 *
 * No scraping of LinkedIn, Indeed, Glassdoor, or StepStone is performed.
 */

if (typeof window !== "undefined") {
  throw new Error(
    "lib/free-job-aggregator.ts must only be imported and executed on the server."
  );
}

export type JobSourceId = "arbeitsagentur" | "arbeitnow" | "adzuna" | "jooble";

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

/**
 * Aggregates jobs across all 4 free/optional-key sources with 30-minute caching.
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

  const [arbeitsagentur, arbeitnow, adzuna, jooble] = await Promise.all([
    fetchArbeitsagentur(keywords, city),
    fetchArbeitnow(city),
    fetchAdzuna(keywords, city),
    fetchJooble(keywords, city),
  ]);

  const rawJobs = [
    ...arbeitsagentur.jobs,
    ...arbeitnow.jobs,
    ...adzuna.jobs,
    ...jooble.jobs,
  ];
  const deduplicated = deduplicateJobs(rawJobs);

  const result: AggregatedJobSearchResult = {
    query,
    city,
    counts: {
      raw: rawJobs.length,
      deduplicated: deduplicated.length,
    },
    sources: [
      arbeitsagentur.status,
      arbeitnow.status,
      adzuna.status,
      jooble.status,
    ],
    jobs: deduplicated,
  };

  searchCache.set(cacheKey, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    data: result,
  });

  return result;
}
