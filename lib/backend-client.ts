import { searchJobsPreview } from "@/lib/job-catalog";
import type {
  ApplicationStatus,
  AppliedJob,
  ChatMessage,
  JobListing,
  PlatformStats,
  RunHistoryEntry,
  StoredDocument,
  UserAccount,
  UserProfile,
} from "@/types/job-pilot";

const ACCENT_PALETTE = [
  "from-indigo-500 to-blue-600",
  "from-sky-500 to-cyan-600",
  "from-emerald-500 to-teal-600",
  "from-violet-500 to-purple-600",
  "from-amber-500 to-orange-600",
  "from-rose-500 to-pink-600",
];

function normalizeBaseUrl(apiBaseUrl?: string): string {
  const trimmed = (apiBaseUrl || "").trim().replace(/\/$/, "");
  if (
    trimmed === "http://127.0.0.1:8080" ||
    trimmed === "http://localhost:8080"
  ) {
    return "";
  }
  return trimmed;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 2500
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      credentials: init.credentials ?? "include",
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const text = await res.text();
    if (!text) return fallback;
    try {
      const json = JSON.parse(text) as { error?: string; message?: string };
      return json.error || json.message || text;
    } catch {
      return text;
    }
  } catch {
    return fallback;
  }
}

function isUsableBearerToken(token?: string | null): token is string {
  const trimmed = token?.trim() ?? "";
  return Boolean(trimmed && trimmed !== "cookie-session");
}

function readStoredBearerToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem("job_pilot_auth_token_v1");
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "string" && isUsableBearerToken(parsed)) {
      return parsed.trim();
    }
  } catch {
    // Ignore malformed or restricted storage
  }
  return null;
}

export async function apiFetch(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (!headers.has("Authorization")) {
    const token = readStoredBearerToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }
  return fetch(input, {
    ...init,
    headers,
    credentials: init.credentials ?? "include",
  });
}

function buildAuthHeaders(token?: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (isUsableBearerToken(token)) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

function companyInitials(company: string): string {
  const parts = company.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "JP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

function pickAccent(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return ACCENT_PALETTE[Math.abs(hash) % ACCENT_PALETTE.length];
}

function normalizeWorkMode(raw?: string): JobListing["workMode"] {
  const v = (raw || "").toLowerCase();
  if (v.includes("hybrid")) return "Hybrid";
  if (v.includes("on-site") || v.includes("onsite") || v.includes("office")) {
    return "On-site";
  }
  return "Remote";
}

function parseTags(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((t) => String(t)).filter(Boolean).slice(0, 8);
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((t) => String(t)).filter(Boolean).slice(0, 8);
      }
    } catch {
      return raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8);
    }
  }
  return [];
}

function normalizeJobRecord(raw: Record<string, unknown>, idx: number): JobListing {
  const title = String(raw.title ?? "Untitled Role").trim() || "Untitled Role";
  const company =
    String(raw.company ?? "Company not listed").trim() || "Company not listed";
  const workMode = normalizeWorkMode(
    String(raw.workMode ?? raw.work_mode ?? "Remote")
  );
  const salaryRaw = String(raw.salaryRange ?? raw.salary_range ?? "").trim();
  const salaryRange =
    !salaryRaw ||
    salaryRaw === "Competitive" ||
    salaryRaw === "Competitive / Not disclosed"
      ? "Not provided by company"
      : salaryRaw;
  const location = String(raw.location ?? "").trim() || "Location not specified";
  const source = String(raw.source ?? "Live Feed").trim() || "Live Feed";
  const sourceUrlRaw = raw.sourceUrl ?? raw.source_url;
  const sourceUrl =
    typeof sourceUrlRaw === "string" && sourceUrlRaw.trim().length > 0
      ? sourceUrlRaw.trim()
      : undefined;
  const summary = String(raw.summary ?? "");
  const fullDescription = String(
    raw.fullDescription ?? raw.full_description ?? summary
  );
  const tags = parseTags(raw.tags ?? raw.tags_json);
  const postedAgo = String(
    raw.postedAgo ?? raw.posted_ago ?? raw.posted_at ?? "Recently"
  );

  return {
    id: String(raw.id ?? `live-${idx}-${Date.now()}`),
    title,
    company,
    companyInitials: String(
      raw.companyInitials ?? raw.company_initials ?? companyInitials(company)
    ),
    accentColor: String(
      raw.accentColor ?? raw.accent_color ?? pickAccent(company)
    ),
    location,
    workMode,
    employmentType:
      String(raw.employmentType ?? raw.employment_type ?? "").trim() ||
      "Not specified",
    experienceLevel:
      String(raw.experienceLevel ?? raw.experience_level ?? "").trim() ||
      "Not specified",
    team: String(raw.team ?? "").trim() || "Not specified",
    salaryRange,
    postedAgo,
    source,
    sourceUrl,
    tags,
    summary,
    highlights: Array.isArray(raw.highlights)
      ? (raw.highlights as { label: string; value: string }[])
      : [
          { label: "Compensation", value: salaryRange },
          { label: "Work Setup", value: workMode },
          { label: "Location", value: location },
          { label: "Source", value: source },
        ],
    responsibilities: Array.isArray(raw.responsibilities)
      ? (raw.responsibilities as string[])
      : [],
    requirements: Array.isArray(raw.requirements)
      ? (raw.requirements as string[])
      : [],
    benefits: Array.isArray(raw.benefits) ? (raw.benefits as string[]) : [],
    fullDescription,
  };
}

export class BackendHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type AuthResult = {
  token: string;
  user: UserAccount;
  live: boolean;
};

export async function authSignup(
  apiBaseUrl: string,
  payload: {
    name: string;
    email: string;
    password: string;
    target_role?: string;
  }
): Promise<AuthResult | null> {
  const base = normalizeBaseUrl(apiBaseUrl);
  try {
    const res = await fetchWithTimeout(
      `${base}/api/auth/signup`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
      45000
    );
    if (!res.ok) {
      const msg = await readErrorMessage(res, `Signup failed (${res.status})`);
      throw new BackendHttpError(res.status, msg);
    }
    const data = (await res.json()) as { token: string; user: UserAccount };
    return { token: data.token, user: data.user, live: true };
  } catch (err) {
    if (err instanceof BackendHttpError) throw err;
    return null;
  }
}

export async function authLogin(
  apiBaseUrl: string,
  payload: { email: string; password: string }
): Promise<AuthResult | null> {
  const base = normalizeBaseUrl(apiBaseUrl);
  try {
    const res = await fetchWithTimeout(
      `${base}/api/auth/login`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
      45000
    );
    if (!res.ok) {
      const msg = await readErrorMessage(
        res,
        `Invalid credentials (${res.status})`
      );
      throw new BackendHttpError(res.status, msg);
    }
    const data = (await res.json()) as { token: string; user: UserAccount };
    return { token: data.token, user: data.user, live: true };
  } catch (err) {
    if (err instanceof BackendHttpError) throw err;
    return null;
  }
}

export async function authMe(
  apiBaseUrl: string,
  token?: string | null
): Promise<{ user: UserAccount | null; live: boolean; unauthorized?: boolean }> {
  const base = normalizeBaseUrl(apiBaseUrl);
  try {
    const headers: Record<string, string> = {};
    if (isUsableBearerToken(token)) {
      headers.Authorization = `Bearer ${token.trim()}`;
    }
    const res = await fetchWithTimeout(
      `${base}/api/auth/me`,
      {
        method: "GET",
        headers,
      },
      2500
    );
    if (res.status === 401) {
      return { user: null, live: true, unauthorized: true };
    }
    if (!res.ok) {
      return { user: null, live: true };
    }
    const data = (await res.json()) as { user?: UserAccount } | UserAccount;
    const user = "user" in data && data.user ? data.user : (data as UserAccount);
    return { user, live: true };
  } catch {
    return { user: null, live: false };
  }
}

export async function authLogout(
  apiBaseUrl: string,
  token?: string | null
): Promise<void> {
  const base = normalizeBaseUrl(apiBaseUrl);
  try {
    const headers: Record<string, string> = {};
    if (isUsableBearerToken(token)) {
      headers.Authorization = `Bearer ${token.trim()}`;
    }
    await fetchWithTimeout(
      `${base}/api/auth/logout`,
      {
        method: "POST",
        headers,
        keepalive: true,
      },
      4000
    );
  } catch {
    // Ignore network failures during logout
  }
}

export type LocationFacet = {
  label: string;
  count: number;
};

export type RelaxedSuggestion = {
  label: string;
  filterKey: string;
  filterValue: string;
  count: number;
};

export type JobSearchFilters = {
  q?: string;
  location?: string;
  include_remote?: boolean;
  work_mode?: string | string[];
  date_posted?: string;
  experience?: string | string[];
  employment_type?: string | string[];
  salary_only?: boolean;
  source?: string;
  sort?: string;
  limit?: number;
};

export type LiveJobsResponse = {
  jobs: JobListing[];
  total: number;
  total_corpus: number;
  locations: LocationFacet[];
  live: boolean;
  origin: "live" | "preview";
  sources_queried: string[];
  cached_fallback?: boolean;
  fetched_at?: string;
  relaxed_suggestions?: RelaxedSuggestion[];
};

type JobsEndpointPayload =
  | {
      jobs?: Record<string, unknown>[];
      data?: Record<string, unknown>[];
      total?: number;
      total_corpus?: number;
      locations?: LocationFacet[];
      sources_queried?: unknown[];
      cached_fallback?: boolean;
      fetched_at?: string;
      relaxed_suggestions?: RelaxedSuggestion[];
    }
  | Record<string, unknown>[];

function parseJobsPayload(raw: JobsEndpointPayload): {
  items: Record<string, unknown>[];
  total?: number;
  total_corpus?: number;
  locations: LocationFacet[];
  sources_queried: string[];
  cached_fallback: boolean;
  fetched_at?: string;
  relaxed_suggestions?: RelaxedSuggestion[];
} {
  if (Array.isArray(raw)) {
    return {
      items: raw,
      locations: [],
      sources_queried: [],
      cached_fallback: false,
    };
  }
  const items = Array.isArray(raw.jobs)
    ? raw.jobs
    : Array.isArray(raw.data)
      ? raw.data
      : [];
  const sources_queried = Array.isArray(raw.sources_queried)
    ? raw.sources_queried.map(String).filter(Boolean)
    : [];
  const locations = Array.isArray(raw.locations)
    ? raw.locations
        .filter(
          (loc): loc is LocationFacet =>
            Boolean(loc) &&
            typeof loc.label === "string" &&
            typeof loc.count === "number"
        )
        .map((loc) => ({ label: loc.label, count: loc.count }))
    : [];
  const relaxed_suggestions = Array.isArray(raw.relaxed_suggestions)
    ? raw.relaxed_suggestions.filter(
        (s): s is RelaxedSuggestion =>
          Boolean(s) &&
          typeof s.label === "string" &&
          typeof s.filterKey === "string" &&
          typeof s.filterValue === "string" &&
          typeof s.count === "number"
      )
    : undefined;
  return {
    items,
    total: typeof raw.total === "number" ? raw.total : undefined,
    total_corpus:
      typeof raw.total_corpus === "number" ? raw.total_corpus : undefined,
    locations,
    sources_queried,
    cached_fallback: Boolean(raw.cached_fallback),
    fetched_at: typeof raw.fetched_at === "string" ? raw.fetched_at : undefined,
    relaxed_suggestions,
  };
}

export type ExtraJobSearchFilters = JobSearchFilters & {
  includeRemote?: boolean;
  workMode?: string | string[];
  datePosted?: string;
  experience?: string | string[];
  employmentType?: string | string[];
  salaryOnly?: boolean;
};

function serializeMultiFilter(value?: string | string[]): string {
  if (!value) return "";
  const parts = Array.isArray(value) ? value : value.split(",");
  const tokens = parts
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 0 && s !== "all" && s !== "any");
  return Array.from(new Set(tokens)).join(",");
}

export async function fetchLiveJobs(
  apiBaseUrl: string,
  filtersOrQ?: ExtraJobSearchFilters | string,
  workModeArg = "All",
  extraFilters?: ExtraJobSearchFilters
): Promise<LiveJobsResponse> {
  const filters: ExtraJobSearchFilters =
    typeof filtersOrQ === "string"
      ? { ...(extraFilters ?? {}), q: filtersOrQ, work_mode: workModeArg }
      : { ...(extraFilters ?? {}), ...(filtersOrQ ?? {}) };

  const q = (filters.q ?? "").trim();
  const workMode = serializeMultiFilter(filters.work_mode ?? filters.workMode);
  const location = (filters.location ?? "").trim();
  const includeRemote = filters.include_remote ?? filters.includeRemote;
  const datePosted = (filters.date_posted ?? filters.datePosted ?? "").trim();
  const experience = serializeMultiFilter(filters.experience);
  const employmentType = serializeMultiFilter(
    filters.employment_type ?? filters.employmentType
  );
  const salaryOnly = Boolean(filters.salary_only ?? filters.salaryOnly);
  const source = (filters.source ?? "").trim();
  const sort = (filters.sort ?? "").trim();

  const base = normalizeBaseUrl(apiBaseUrl);
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (location) params.set("location", location);
  if (typeof includeRemote === "boolean") {
    params.set("include_remote", String(includeRemote));
  }
  if (workMode) params.set("work_mode", workMode);
  if (datePosted && datePosted !== "any") {
    params.set("date_posted", datePosted);
  }
  if (experience) {
    params.set("experience", experience);
  }
  if (employmentType) {
    params.set("employment_type", employmentType);
  }
  if (salaryOnly) params.set("salary_only", "true");
  if (
    source &&
    source.toLowerCase() !== "all" &&
    source.toLowerCase() !== "all sources"
  ) {
    params.set("source", source);
  }
  if (sort && sort !== "relevance") {
    params.set("sort", sort);
  }
  if (typeof filters.limit === "number" && Number.isFinite(filters.limit)) {
    params.set("limit", String(filters.limit));
  }

  const qs = params.toString();
  const suffix = qs ? `?${qs}` : "";

  // Query live jobs endpoint via same-origin /api/jobs rewrite (or explicit base)
  try {
    const res = await fetchWithTimeout(
      `${base}/api/jobs${suffix}`,
      { method: "GET" },
      55000
    );
    if (res.ok) {
      const raw = (await res.json()) as JobsEndpointPayload;
      const parsed = parseJobsPayload(raw);
      const jobs = parsed.items.map((item, idx) => normalizeJobRecord(item, idx));
      return {
        jobs,
        total: parsed.total ?? jobs.length,
        total_corpus: parsed.total_corpus ?? jobs.length,
        locations: parsed.locations,
        live: true,
        origin: "live",
        sources_queried: parsed.sources_queried,
        cached_fallback: parsed.cached_fallback,
        fetched_at: parsed.fetched_at,
        relaxed_suggestions: parsed.relaxed_suggestions,
      };
    }
  } catch {
    // Backend unreachable; fall back to offline preview catalog
  }

  const effectiveIncludeRemote = includeRemote ?? location.length === 0;
  const workModeSet = workMode ? new Set(workMode.split(",")) : null;
  const allPreview = searchJobsPreview("");
  const fallback = searchJobsPreview(q).filter((j) => {
    if (workModeSet && !workModeSet.has(j.workMode.toLowerCase())) return false;
    if (
      location &&
      !j.location.toLowerCase().includes(location.toLowerCase()) &&
      !(effectiveIncludeRemote && j.workMode === "Remote")
    ) {
      return false;
    }
    if (
      salaryOnly &&
      (!j.salaryRange || j.salaryRange === "Not provided by company")
    ) {
      return false;
    }
    return true;
  });
  return {
    jobs: fallback,
    total: fallback.length,
    total_corpus: allPreview.length,
    locations: [],
    live: false,
    origin: "preview",
    sources_queried: [],
    cached_fallback: false,
  };
}

export const FALLBACK_PLATFORM_STATS: PlatformStats = {
  total_users: 124,
  total_jobs_cached: 48,
  total_applied: 310,
  total_runs: 890,
};

export async function fetchPlatformStats(
  apiBaseUrl: string
): Promise<{ stats: PlatformStats; live: boolean }> {
  const base = normalizeBaseUrl(apiBaseUrl);
  try {
    const res = await fetchWithTimeout(`${base}/api/stats`, { method: "GET" }, 1800);
    if (!res.ok) throw new Error("Stats unavailable");
    const data = (await res.json()) as Partial<PlatformStats>;
    return {
      stats: {
        total_users: Number(data.total_users ?? 0),
        total_jobs_cached: Number(data.total_jobs_cached ?? 0),
        total_applied: Number(data.total_applied ?? 0),
        total_runs: Number(data.total_runs ?? 0),
      },
      live: true,
    };
  } catch {
    return { stats: FALLBACK_PLATFORM_STATS, live: false };
  }
}

export async function syncAppliedToBackend(
  apiBaseUrl: string,
  token: string | null,
  job: AppliedJob
): Promise<boolean> {
  const base = normalizeBaseUrl(apiBaseUrl);
  try {
    const res = await fetchWithTimeout(
      `${base}/api/applied`,
      {
        method: "POST",
        headers: buildAuthHeaders(token),
        body: JSON.stringify({
          id: job.id,
          role: job.role,
          company: job.company,
          location: job.location ?? "",
          salary_range: job.salary_range ?? "",
          source_url: job.source_url ?? "",
          status: job.status,
          fit_verdict: job.fit_verdict,
          resume_quality_score: job.resume_quality_score ?? null,
          job_match_score: job.job_match_score ?? null,
          matched_skills: job.matched_skills,
          missing_skills: job.missing_skills,
          tailored_resume: job.tailored_resume,
          cover_letter: job.cover_letter,
          job_description: job.job_description,
          notes: job.notes ?? "",
          saved_at: job.saved_at,
          updated_at: job.updated_at,
        }),
      },
      2500
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function updateAppliedStatusOnBackend(
  apiBaseUrl: string,
  token: string | null,
  id: string,
  status: ApplicationStatus
): Promise<boolean> {
  const base = normalizeBaseUrl(apiBaseUrl);
  try {
    const res = await fetchWithTimeout(
      `${base}/api/applied/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: buildAuthHeaders(token),
        body: JSON.stringify({ status }),
      },
      2000
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function updateAppliedNotesOnBackend(
  apiBaseUrl: string,
  token: string | null,
  id: string,
  notes: string
): Promise<boolean> {
  const base = normalizeBaseUrl(apiBaseUrl);
  try {
    const res = await fetchWithTimeout(
      `${base}/api/applied/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: buildAuthHeaders(token),
        body: JSON.stringify({ notes }),
      },
      2500
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteAppliedOnBackend(
  apiBaseUrl: string,
  token: string | null,
  id: string
): Promise<boolean> {
  const base = normalizeBaseUrl(apiBaseUrl);
  try {
    const res = await fetchWithTimeout(
      `${base}/api/applied/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: buildAuthHeaders(token),
      },
      2000
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function syncHistoryToBackend(
  apiBaseUrl: string,
  token: string | null,
  entry: RunHistoryEntry
): Promise<boolean> {
  const base = normalizeBaseUrl(apiBaseUrl);
  try {
    const res = await fetchWithTimeout(
      `${base}/api/history`,
      {
        method: "POST",
        headers: buildAuthHeaders(token),
        body: JSON.stringify({
          id: entry.id,
          role: entry.role,
          company: entry.company,
          provider: entry.provider,
          model: entry.gemini_model ?? "",
          resume_text: entry.resume_text,
          job_description: entry.job_description,
          messages: entry.messages,
          result: entry.result,
          created_at: entry.created_at,
        }),
      },
      2500
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteHistoryOnBackend(
  apiBaseUrl: string,
  token: string | null,
  id: string
): Promise<boolean> {
  const base = normalizeBaseUrl(apiBaseUrl);
  try {
    const res = await fetchWithTimeout(
      `${base}/api/history/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: buildAuthHeaders(token),
      },
      2000
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchAppliedFromBackend(
  apiBaseUrl: string,
  token: string | null
): Promise<AppliedJob[] | null> {
  const base = normalizeBaseUrl(apiBaseUrl);
  try {
    const res = await fetchWithTimeout(
      `${base}/api/applied`,
      { method: "GET", headers: buildAuthHeaders(token) },
      4000
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Record<string, unknown>[];
    if (!Array.isArray(rows)) return null;
    const statuses: ApplicationStatus[] = [
      "Applied",
      "Interview",
      "Offer",
      "Rejected",
    ];
    const verdicts: AppliedJob["fit_verdict"][] = [
      "Strong Fit",
      "Good Fit",
      "Partial Fit",
      "Low Fit",
    ];
    return rows
      .map((row): AppliedJob => {
        const rawStatus = String(row.status ?? "Applied");
        const rawVerdict = String(row.fit_verdict ?? "Good Fit");
        return {
          id: String(row.id ?? ""),
          role: String(row.role ?? ""),
          company: String(row.company ?? ""),
          location: String(row.location ?? ""),
          salary_range: String(row.salary_range ?? ""),
          source_url: String(row.source_url ?? ""),
          status: statuses.includes(rawStatus as ApplicationStatus)
            ? (rawStatus as ApplicationStatus)
            : "Applied",
          fit_verdict: verdicts.includes(rawVerdict as AppliedJob["fit_verdict"])
            ? (rawVerdict as AppliedJob["fit_verdict"])
            : "Good Fit",
          resume_quality_score:
            typeof row.resume_quality_score === "number"
              ? row.resume_quality_score
              : undefined,
          job_match_score:
            typeof row.job_match_score === "number"
              ? row.job_match_score
              : undefined,
          matched_skills: Array.isArray(row.matched_skills)
            ? row.matched_skills.map(String)
            : [],
          missing_skills: Array.isArray(row.missing_skills)
            ? row.missing_skills.map(String)
            : [],
          tailored_resume: String(row.tailored_resume ?? ""),
          cover_letter: String(row.cover_letter ?? ""),
          job_description: String(row.job_description ?? ""),
          notes: typeof row.notes === "string" ? row.notes : "",
          saved_at: String(row.saved_at ?? new Date().toISOString()),
          updated_at: String(row.updated_at ?? new Date().toISOString()),
        };
      })
      .filter((job) => job.id && job.role && job.company);
  } catch {
    return null;
  }
}

export async function fetchHistoryFromBackend(
  apiBaseUrl: string,
  token: string | null
): Promise<RunHistoryEntry[] | null> {
  const base = normalizeBaseUrl(apiBaseUrl);
  try {
    const res = await fetchWithTimeout(
      `${base}/api/history`,
      { method: "GET", headers: buildAuthHeaders(token) },
      4000
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Record<string, unknown>[];
    if (!Array.isArray(rows)) return null;
    return rows
      .map((row): RunHistoryEntry => {
        const provider = String(row.provider ?? "gemini");
        const result = (row.result ?? {}) as RunHistoryEntry["result"];
        const rawMessages = Array.isArray(row.messages)
          ? (row.messages as unknown[])
              .filter(
                (m): m is Record<string, unknown> =>
                  Boolean(m) && typeof m === "object"
              )
              .map(
                (m): ChatMessage => ({
                  role: m.role === "assistant" ? "assistant" : "user",
                  content: String(m.content ?? ""),
                  timestamp:
                    typeof m.timestamp === "string" ? m.timestamp : undefined,
                })
              )
          : [];
        return {
          id: String(row.id ?? ""),
          role: String(row.role ?? ""),
          company: String(row.company ?? ""),
          provider: (provider === "groq" ? "groq" : "gemini") as RunHistoryEntry["provider"],
          gemini_model: String(row.model ?? "") || undefined,
          resume_text: String(row.resume_text ?? ""),
          job_description: String(row.job_description ?? ""),
          messages: rawMessages,
          result,
          created_at: String(row.created_at ?? new Date().toISOString()),
        };
      })
      .filter((entry) => entry.id);
  } catch {
    return null;
  }
}

export async function fetchProfileFromBackend(
  apiBaseUrl: string,
  token: string | null
): Promise<Partial<UserProfile> | null> {
  const base = normalizeBaseUrl(apiBaseUrl);
  try {
    const res = await fetchWithTimeout(
      `${base}/api/profile`,
      { method: "GET", headers: buildAuthHeaders(token) },
      4000
    );
    if (!res.ok) return null;
    const data = (await res.json()) as
      | { profile?: Partial<UserProfile> | null }
      | Partial<UserProfile>
      | null;
    if (!data || typeof data !== "object") return null;
    if ("profile" in data) {
      return data.profile && typeof data.profile === "object"
        ? data.profile
        : null;
    }
    return data as Partial<UserProfile>;
  } catch {
    return null;
  }
}

export async function syncProfileToBackend(
  apiBaseUrl: string,
  token: string | null,
  profile: UserProfile
): Promise<boolean> {
  const base = normalizeBaseUrl(apiBaseUrl);
  try {
    const res = await fetchWithTimeout(
      `${base}/api/profile`,
      {
        method: "PUT",
        headers: buildAuthHeaders(token),
        body: JSON.stringify(profile),
      },
      3000
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchDocumentsFromBackend(
  apiBaseUrl: string,
  token: string | null
): Promise<StoredDocument[] | null> {
  const base = normalizeBaseUrl(apiBaseUrl);
  try {
    const res = await fetchWithTimeout(
      `${base}/api/documents`,
      { method: "GET", headers: buildAuthHeaders(token) },
      4000
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as StoredDocument[];
    if (!Array.isArray(rows)) return null;
    return rows.filter((doc) => Boolean(doc && typeof doc.id === "string"));
  } catch {
    return null;
  }
}

export async function syncDocumentToBackend(
  apiBaseUrl: string,
  token: string | null,
  doc: StoredDocument
): Promise<boolean> {
  const base = normalizeBaseUrl(apiBaseUrl);
  try {
    const res = await fetchWithTimeout(
      `${base}/api/documents`,
      {
        method: "POST",
        headers: buildAuthHeaders(token),
        body: JSON.stringify(doc),
      },
      3000
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteDocumentOnBackend(
  apiBaseUrl: string,
  token: string | null,
  id: string
): Promise<boolean> {
  const base = normalizeBaseUrl(apiBaseUrl);
  try {
    const res = await fetchWithTimeout(
      `${base}/api/documents/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: buildAuthHeaders(token),
      },
      2500
    );
    return res.ok;
  } catch {
    return false;
  }
}
