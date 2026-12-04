import type { JobListing } from "@/types/job-pilot";

export interface LocationFacet {
  label: string;
  count: number;
}

export interface JobPipelineFilters {
  q?: string;
  workMode?: string;
  location?: string;
  includeRemote?: boolean;
  datePosted?: string;
  experience?: string;
  employmentType?: string;
  salaryOnly?: boolean;
  source?: string;
  sort?: string;
  limit?: number;
}

export interface JobPipelineResult {
  jobs: JobListing[];
  total: number;
  total_corpus: number;
  locations: LocationFacet[];
  sources_queried: string[];
  pipeline: "multi-source-nlp";
  fetched_at: string;
}

interface RawParsedJob {
  id: string;
  title: string;
  company: string;
  location: string;
  workMode: JobListing["workMode"];
  employmentType: string;
  experienceLevel: string;
  team: string;
  salaryRange: string;
  postedAtMs: number | null;
  source: string;
  sourceUrl: string;
  tags: string[];
  rawDescription: string;
  rawExcerpt?: string;
}

interface FinalizedJob {
  job: JobListing;
  postedAtMs: number | null;
  salaryNumeric: number;
}

interface ScoredJob {
  job: JobListing;
  postedAtMs: number | null;
  salaryNumeric: number;
  relevance: number;
  locationBoost: number;
  freshness: number;
}

interface CorpusCacheEntry {
  expiresAt: number;
  finalized: FinalizedJob[];
  sources_queried: string[];
  locations: LocationFacet[];
  fetched_at: string;
}

const CORPUS_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CORPUS_CACHE_ENTRIES = 12;
const SOURCE_TIMEOUT_MS = 5000;
const MAX_JOBS_PER_SOURCE = 250;
const MAX_ATS_BOARD_JOBS = 120;
const MAX_RETURNED_JOBS = 500;
const MAX_DESCRIPTION_CHARS = 8000;
const USER_AGENT = "JobPilot/1.0 (+https://github.com/job-pilot)";

const GREENHOUSE_BOARDS = [
  "figma",
  "vercel",
  "stripe",
  "supabase",
  "databricks",
  "anthropic",
  "airbnb",
  "cloudflare",
  "coinbase",
  "discord",
  "notion",
  "gitlab",
  "datadog",
  "robinhood",
  "brex",
  "scaleai",
  "duolingo",
  "gusto",
] as const;
const LEVER_BOARDS = ["linear", "netlify", "plaid", "mistral"] as const;

const corpusCache = new Map<string, CorpusCacheEntry>();

const ACCENT_PALETTE = [
  "from-indigo-500 to-blue-600",
  "from-sky-500 to-cyan-600",
  "from-emerald-500 to-teal-600",
  "from-violet-500 to-purple-600",
  "from-amber-500 to-orange-600",
  "from-rose-500 to-pink-600",
];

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

function normalizeHttpsUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("https://")) return null;
  try {
    const parsed = new URL(trimmed);
    if (!parsed.hostname || !parsed.hostname.includes(".")) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function firstValidHttpsUrl(candidates: unknown[]): string | null {
  for (const c of candidates) {
    const valid = normalizeHttpsUrl(c);
    if (valid) return valid;
  }
  return null;
}

function decodeHtmlEntity(entity: string): string | null {
  if (entity.startsWith("#x") || entity.startsWith("#X")) {
    const code = Number.parseInt(entity.slice(2), 16);
    return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : null;
  }
  if (entity.startsWith("#")) {
    const code = Number.parseInt(entity.slice(1), 10);
    return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : null;
  }
  switch (entity.toLowerCase()) {
    case "amp":
      return "&";
    case "lt":
      return "<";
    case "gt":
      return ">";
    case "quot":
      return '"';
    case "apos":
      return "'";
    case "nbsp":
    case "ensp":
    case "emsp":
    case "thinsp":
      return " ";
    case "ndash":
      return "–";
    case "mdash":
      return "—";
    case "bull":
    case "middot":
      return "•";
    case "rsquo":
    case "lsquo":
      return "’";
    case "rdquo":
    case "ldquo":
      return "”";
    case "hellip":
      return "…";
    case "copy":
      return "©";
    case "reg":
      return "®";
    case "trade":
      return "™";
    case "euro":
      return "€";
    case "pound":
      return "£";
    case "yen":
      return "¥";
    case "rarr":
      return "→";
    case "larr":
      return "←";
    case "check":
      return "✓";
    default:
      return null;
  }
}

function decodeEntities(text: string): string {
  return text.replace(/&([a-zA-Z0-9#]+);/g, (full, entity: string) => {
    const decoded = decodeHtmlEntity(entity);
    return decoded ?? full;
  });
}

function isNoiseLine(line: string): boolean {
  const lower = line.toLowerCase();
  return (
    lower.includes("please mention the word") ||
    lower.includes("when applying to show you read the job post") ||
    lower.includes("this is to avoid spam") ||
    lower.startsWith("originally posted on himalayas") ||
    lower.startsWith("apply now on ")
  );
}

function normalizeBulletPrefix(line: string): string {
  for (const prefix of ["- ", "* ", "· ", "– ", "— "]) {
    if (line.startsWith(prefix)) {
      const rest = line.slice(prefix.length).trim();
      if (rest) return `• ${rest}`;
    }
  }
  return line;
}

function stripHtmlPass(html: string): string {
  let text = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<li\b[^>]*>/gi, "\n• ")
    .replace(/<\/li>/gi, "\n")
    .replace(
      /<\/?(br|hr|p|div|h[1-6]|tr|blockquote|section|article|header|footer|ul|ol)\b[^>]*>/gi,
      "\n"
    )
    .replace(/<\/(td|th)>/gi, " ")
    .replace(/<[^>]+>/g, " ");

  text = decodeEntities(text);

  const lines: string[] = [];
  let lastWasEmpty = true;
  for (const rawLine of text.replace(/\r\n?/g, "\n").split("\n")) {
    const collapsed = rawLine.replace(/\s+/g, " ").trim();
    if (!collapsed) {
      if (!lastWasEmpty) {
        lines.push("");
        lastWasEmpty = true;
      }
      continue;
    }
    if (isNoiseLine(collapsed)) continue;
    lines.push(normalizeBulletPrefix(collapsed));
    lastWasEmpty = false;
  }

  while (lines.length > 0 && lines[lines.length - 1] === "") {
    lines.pop();
  }
  return lines.join("\n");
}

export function stripHtmlToText(html: string): string {
  if (!html) return "";
  const firstPass = stripHtmlPass(html);
  if (/<(p|br|li|ul|div|h[1-6]|strong)\b/i.test(firstPass)) {
    return stripHtmlPass(firstPass);
  }
  return firstPass;
}

function truncateAtWordBoundary(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const slice = text.slice(0, maxChars);
  const cut = Math.max(
    slice.lastIndexOf("\n"),
    slice.lastIndexOf(". "),
    slice.lastIndexOf(" ")
  );
  const idx = cut > maxChars / 2 ? cut : maxChars;
  return `${text.slice(0, idx).trimEnd()}...`;
}

function cleanDescription(raw: string): string {
  return truncateAtWordBoundary(stripHtmlToText(raw), MAX_DESCRIPTION_CHARS);
}

function makeSummary(plain: string): string {
  if (!plain.trim()) return "";
  const parts: string[] = [];
  let charCount = 0;

  for (const rawLine of plain.split("\n")) {
    const t = rawLine.trim().replace(/^•\s*/, "").trim();
    if (!t) continue;
    if (parts.length === 0 && t.length < 36 && !t.includes(".")) continue;
    parts.push(t);
    charCount += t.length;
    if (charCount >= 260) break;
  }

  const flattened = (parts.length > 0 ? parts.join(" ") : plain)
    .replace(/\s+/g, " ")
    .trim();

  if (!flattened) return "";
  if (flattened.length <= 240) return flattened;
  const prefix = flattened.slice(0, 240);
  const lastSpace = prefix.lastIndexOf(" ");
  if (lastSpace > 110) {
    return `${prefix.slice(0, lastSpace)}...`;
  }
  return `${prefix}...`;
}

type SectionKind = "responsibilities" | "requirements" | "benefits";

function detectSectionHeading(line: string): SectionKind | null {
  if (line.length > 75 || line.startsWith("•")) return null;
  const lower = line
    .replace(/[:\-—]+$/g, "")
    .trim()
    .toLowerCase();
  if (!lower) return null;

  const respKeywords = [
    "responsibilities",
    "key responsibilities",
    "your responsibilities",
    "what you'll do",
    "what you will do",
    "what you'll be doing",
    "in this role",
    "the role",
    "your role",
    "your mission",
    "day-to-day",
    "duties",
    "tareas principales",
  ];
  if (respKeywords.some((kw) => lower.includes(kw))) return "responsibilities";

  const reqKeywords = [
    "requirements",
    "minimum qualifications",
    "qualifications",
    "what you bring",
    "what we're looking for",
    "what we are looking for",
    "who you are",
    "required skills",
    "skills & experience",
    "experience & skills",
    "must have",
    "nice to have",
    "preferred qualifications",
    "requisitos",
  ];
  if (reqKeywords.some((kw) => lower.includes(kw))) return "requirements";

  const benefitKeywords = [
    "benefits",
    "perks",
    "what we offer",
    "compensation & benefits",
    "why join",
    "we offer",
    "que te brindamos",
  ];
  if (benefitKeywords.some((kw) => lower.includes(kw))) return "benefits";

  return null;
}

function isGenericHeading(line: string): boolean {
  return (
    line.length <= 45 &&
    !line.startsWith("•") &&
    (line.endsWith(":") || (!line.includes(".") && line.split(/\s+/).length <= 5))
  );
}

function startsWithNumberedBullet(line: string): boolean {
  return /^\d{1,2}[.)]\s+/.test(line);
}

function cleanBulletText(line: string): string {
  const stripped = line
    .trim()
    .replace(/^[•\-*·–—]+\s*/, "")
    .replace(/^\d{1,2}[.)]\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
  return truncateAtWordBoundary(stripped, 210);
}

function pushUniqueItem(target: string[], item: string, maxItems: number): void {
  if (target.length >= maxItems) return;
  const trimmed = item.trim();
  if (trimmed.length < 14) return;
  const lower = trimmed.toLowerCase();
  if (target.some((existing) => existing.toLowerCase() === lower)) return;
  target.push(trimmed);
}

function isRequirementLike(lower: string): boolean {
  return [
    "experience",
    "years",
    "proficient",
    "proficiency",
    "knowledge of",
    "familiarity with",
    "degree",
    "bachelor",
    "master",
    "strong background",
    "expertise",
    "fluent",
    "hands-on",
    "track record",
    "must have",
  ].some((kw) => lower.includes(kw));
}

function isResponsibilityLike(lower: string): boolean {
  return [
    "you will",
    "you'll",
    "design and build",
    "architect",
    "collaborate with",
    "own the",
    "lead the",
    "develop and maintain",
    "build and scale",
    "work closely with",
  ].some((kw) => lower.includes(kw));
}

function isBenefitLike(lower: string): boolean {
  return [
    "health insurance",
    "dental",
    "vision",
    "401k",
    "pto",
    "paid time off",
    "unlimited vacation",
    "equity",
    "stock options",
    "learning budget",
    "stipend",
    "parental leave",
  ].some((kw) => lower.includes(kw));
}

export function extractJobSections(plainText: string): {
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
} {
  const responsibilities: string[] = [];
  const requirements: string[] = [];
  const benefits: string[] = [];
  const uncategorizedBullets: string[] = [];
  let current: SectionKind | null = null;

  for (const rawLine of plainText.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;

    const heading = detectSectionHeading(line);
    if (heading) {
      current = heading;
      continue;
    }

    if (isGenericHeading(line)) {
      current = null;
      continue;
    }

    const isBullet =
      line.startsWith("• ") ||
      line.startsWith("- ") ||
      line.startsWith("* ") ||
      startsWithNumberedBullet(line);

    const cleaned = cleanBulletText(line);
    if (cleaned.length < 14) continue;

    if (current === "responsibilities") {
      if (isBullet || responsibilities.length < 6) {
        pushUniqueItem(responsibilities, cleaned, 6);
      }
    } else if (current === "requirements") {
      if (isBullet || requirements.length < 6) {
        pushUniqueItem(requirements, cleaned, 6);
      }
    } else if (current === "benefits") {
      if (isBullet || benefits.length < 5) {
        pushUniqueItem(benefits, cleaned, 5);
      }
    } else if (isBullet) {
      uncategorizedBullets.push(cleaned);
    }
  }

  if (
    (responsibilities.length === 0 || requirements.length === 0) &&
    uncategorizedBullets.length > 0
  ) {
    for (const bullet of uncategorizedBullets) {
      const lower = bullet.toLowerCase();
      if (isRequirementLike(lower)) {
        pushUniqueItem(requirements, bullet, 6);
      } else if (isBenefitLike(lower)) {
        pushUniqueItem(benefits, bullet, 5);
      } else if (isResponsibilityLike(lower)) {
        pushUniqueItem(responsibilities, bullet, 6);
      }
    }
  }

  return { responsibilities, requirements, benefits };
}

function extractSalaryFromText(plainText: string): string | null {
  if (!plainText) return null;
  const rangeMatch = plainText.match(
    /(?:USD|EUR|GBP|CAD|AUD)?\s*([$€£])\s?(\d{2,3}(?:,\d{3})+|\d{2,3}k)\s*(?:-|–|—|to)\s*\1?\s?(\d{2,3}(?:,\d{3})+|\d{2,3}k)(?:\s*(?:\/|\s*per\s*)(?:year|yr|annum|month|mo|hour|hr))?/i
  );
  if (rangeMatch) {
    const [, sym, lo, hi] = rangeMatch;
    return `${sym}${lo} – ${sym}${hi}`;
  }
  return null;
}

function formatSalaryRange(
  currency: string,
  minVal: unknown,
  maxVal: unknown,
  period: string
): string | null {
  const parseAmt = (v: unknown): number | null => {
    if (typeof v === "number" && Number.isFinite(v) && v > 0) return Math.round(v);
    if (typeof v === "string") {
      const n = Number(v.replace(/,/g, "").trim());
      if (Number.isFinite(n) && n > 0) return Math.round(n);
    }
    return null;
  };
  const lo = parseAmt(minVal);
  const hi = parseAmt(maxVal);
  if (!lo && !hi) return null;

  const curr = currency.trim().toUpperCase();
  const prefix =
    !curr || curr === "USD"
      ? "$"
      : curr === "EUR"
        ? "€"
        : curr === "GBP"
          ? "£"
          : `${curr} `;
  const p = period.trim().toLowerCase();
  const suffix =
    p === "hourly" || p === "hour"
      ? "/hr"
      : p === "monthly" || p === "month"
        ? "/mo"
        : "";

  if (lo && hi && hi > lo) {
    return `${prefix}${lo.toLocaleString("en-US")} – ${prefix}${hi.toLocaleString("en-US")}${suffix}`;
  }
  if (lo) return `From ${prefix}${lo.toLocaleString("en-US")}${suffix}`;
  if (hi) return `Up to ${prefix}${hi.toLocaleString("en-US")}${suffix}`;
  return null;
}

function inferWorkMode(
  title: string,
  location: string,
  remoteFlag: boolean,
  desc = ""
): JobListing["workMode"] {
  const combined = `${title} ${location}`.toLowerCase();
  if (combined.includes("hybrid")) return "Hybrid";
  if (
    remoteFlag ||
    combined.includes("remote") ||
    combined.includes("anywhere") ||
    combined.includes("worldwide")
  ) {
    return "Remote";
  }
  const descLower = desc.slice(0, 600).toLowerCase();
  if (descLower.includes("hybrid")) return "Hybrid";
  if (descLower.includes("fully remote") || descLower.includes("100% remote")) {
    return "Remote";
  }
  return "On-site";
}

function inferEmploymentType(hint: string, title: string): string {
  const combined = `${hint} ${title}`.toLowerCase();
  if (
    combined.includes("part-time") ||
    combined.includes("part time") ||
    combined.includes("part_time")
  ) {
    return "Part-time";
  }
  if (
    combined.includes("contract") ||
    combined.includes("freelance") ||
    combined.includes("temp")
  ) {
    return "Contract";
  }
  if (combined.includes("intern")) return "Internship";
  if (
    combined.includes("full-time") ||
    combined.includes("full time") ||
    combined.includes("full_time")
  ) {
    return "Full-time";
  }
  return "Not specified";
}

function inferExperienceLevel(
  hint: string,
  title: string,
  tags: string[]
): string {
  const cleanHint = hint.trim();
  if (cleanHint && cleanHint.toLowerCase() !== "any") {
    return cleanHint;
  }
  const combined = `${title} ${tags.join(" ")}`.toLowerCase();
  if (combined.includes("principal") || combined.includes("staff")) {
    return "Staff / Principal";
  }
  if (
    combined.includes("lead") ||
    combined.includes("manager") ||
    combined.includes("head of") ||
    combined.includes("director")
  ) {
    return "Lead / Management";
  }
  if (
    combined.includes("senior") ||
    combined.includes("sr.") ||
    combined.includes("sr ")
  ) {
    return "Senior";
  }
  if (
    combined.includes("junior") ||
    combined.includes("jr.") ||
    combined.includes("entry") ||
    combined.includes("intern")
  ) {
    return "Entry / Junior";
  }
  return "Not specified";
}

function inferTeam(hint: string, title: string, tags: string[]): string {
  const cleanHint = hint.trim();
  if (cleanHint) return cleanHint;
  const combined = `${title} ${tags.join(" ")}`.toLowerCase();
  if (combined.includes("design") || combined.includes("ux") || combined.includes("ui")) {
    return "Design";
  }
  if (combined.includes("product manager") || combined.includes("product owner")) {
    return "Product";
  }
  if (
    combined.includes("data") ||
    combined.includes("machine learning") ||
    combined.includes("ai ")
  ) {
    return "Data & AI";
  }
  if (
    combined.includes("sales") ||
    combined.includes("account executive") ||
    combined.includes("marketing")
  ) {
    return "Go-To-Market";
  }
  if (
    combined.includes("security") ||
    combined.includes("devops") ||
    combined.includes("sre")
  ) {
    return "Infrastructure & Security";
  }
  return "Not specified";
}

function parseTimestampMs(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    return raw > 10_000_000_000 ? raw : raw * 1000;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (/^\d+$/.test(trimmed)) {
      const n = Number(trimmed);
      if (Number.isFinite(n) && n > 0) {
        return n > 10_000_000_000 ? n : n * 1000;
      }
    }
    const parsed = Date.parse(trimmed);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function formatPostedAgo(postedAtMs: number | null, nowMs: number): string {
  if (!postedAtMs) return "Recently";
  const secs = Math.max(0, Math.floor((nowMs - postedAtMs) / 1000));
  if (secs < 60) return "Just now";
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`;
  if (secs < 86400) return `${Math.floor(secs / 3600)}h ago`;
  const days = Math.floor(secs / 86400);
  if (days < 60) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

const KNOWN_SKILLS = [
  "TypeScript",
  "JavaScript",
  "Python",
  "Rust",
  "Go",
  "React",
  "Next.js",
  "Node.js",
  "PostgreSQL",
  "GraphQL",
  "Kubernetes",
  "Docker",
  "AWS",
  "GCP",
  "Terraform",
  "Java",
  "C++",
  "SQL",
];

function extractTagsFromText(
  existingTags: string[],
  title: string,
  plainDesc: string
): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  const addTag = (t: string) => {
    const clean = t.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(clean);
  };

  for (const tag of existingTags) addTag(tag);
  if (result.length < 6) {
    const haystack = `${title}\n${plainDesc.slice(0, 2000)}`.toLowerCase();
    for (const skill of KNOWN_SKILLS) {
      if (result.length >= 8) break;
      const needle = skill.toLowerCase();
      if (needle.length <= 3) {
        const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        if (new RegExp(`\\b${escaped}\\b`, "i").test(haystack)) {
          addTag(skill);
        }
      } else if (haystack.includes(needle)) {
        addTag(skill);
      }
    }
  }
  return result.slice(0, 8);
}

async function fetchJsonWithTimeout(
  url: string,
  source: string
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SOURCE_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
      },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`${source} HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchRemotive(): Promise<RawParsedJob[]> {
  const url = `https://remotive.com/api/remote-jobs?limit=${MAX_JOBS_PER_SOURCE}`;
  const body = (await fetchJsonWithTimeout(url, "Remotive")) as {
    jobs?: Record<string, unknown>[];
  };
  const items = Array.isArray(body?.jobs) ? body.jobs : [];
  const out: RawParsedJob[] = [];

  for (const item of items.slice(0, MAX_JOBS_PER_SOURCE)) {
    const sourceUrl = normalizeHttpsUrl(item.url);
    const title = stripHtmlToText(String(item.title ?? ""));
    const company = stripHtmlToText(String(item.company_name ?? ""));
    if (!sourceUrl || !title || !company) continue;

    const location =
      String(item.candidate_required_location ?? "").trim() || "Remote · Worldwide";
    const salary = String(item.salary ?? "").trim();
    const tags = Array.isArray(item.tags)
      ? item.tags.map(String).filter(Boolean)
      : [];
    const category = String(item.category ?? "").trim();
    if (category && !tags.some((t) => t.toLowerCase() === category.toLowerCase())) {
      tags.unshift(category);
    }

    out.push({
      id: `remotive-${String(item.id ?? out.length)}`,
      title,
      company,
      location,
      workMode: inferWorkMode(title, location, true),
      employmentType: inferEmploymentType(String(item.job_type ?? ""), title),
      experienceLevel: inferExperienceLevel("", title, tags),
      team: inferTeam(category, title, tags),
      salaryRange: salary || "Not provided by company",
      postedAtMs: parseTimestampMs(item.publication_date),
      source: "Remotive",
      sourceUrl,
      tags,
      rawDescription: String(item.description ?? ""),
    });
  }
  return out;
}

async function fetchArbeitnowPage(page: number): Promise<RawParsedJob[]> {
  const body = (await fetchJsonWithTimeout(
    `https://www.arbeitnow.com/api/job-board-api?page=${page}`,
    `Arbeitnow:p${page}`
  )) as { data?: Record<string, unknown>[] };
  const items = Array.isArray(body?.data) ? body.data : [];
  const out: RawParsedJob[] = [];

  for (const item of items) {
    const sourceUrl = normalizeHttpsUrl(item.url);
    const title = stripHtmlToText(String(item.title ?? ""));
    const company = stripHtmlToText(String(item.company_name ?? ""));
    if (!sourceUrl || !title || !company) continue;

    const isRemote = Boolean(item.remote);
    const location =
      String(item.location ?? "").trim() ||
      (isRemote ? "Remote" : "Location not specified");
    const jobTypes = Array.isArray(item.job_types)
      ? item.job_types.map(String).filter(Boolean)
      : [];
    const tags = Array.isArray(item.tags)
      ? item.tags.map(String).filter(Boolean)
      : [];
    for (const jt of jobTypes) {
      if (!tags.some((t) => t.toLowerCase() === jt.toLowerCase())) tags.push(jt);
    }

    out.push({
      id: `arbeitnow-${String(item.slug ?? `${page}-${out.length}`)}`,
      title,
      company,
      location,
      workMode: inferWorkMode(title, location, isRemote),
      employmentType: inferEmploymentType(jobTypes[0] ?? "", title),
      experienceLevel: inferExperienceLevel("", title, tags),
      team: inferTeam("", title, tags),
      salaryRange: "Not provided by company",
      postedAtMs: parseTimestampMs(item.created_at),
      source: "Arbeitnow",
      sourceUrl,
      tags,
      rawDescription: String(item.description ?? ""),
    });
  }
  return out;
}

async function fetchArbeitnow(): Promise<RawParsedJob[]> {
  const pages = [1, 2, 3, 4];
  const settled = await Promise.allSettled(
    pages.map((p) => fetchArbeitnowPage(p))
  );
  const out: RawParsedJob[] = [];
  for (const res of settled) {
    if (res.status === "fulfilled") {
      out.push(...res.value);
    }
  }
  return out.slice(0, MAX_JOBS_PER_SOURCE);
}

async function fetchJobicy(): Promise<RawParsedJob[]> {
  const body = (await fetchJsonWithTimeout(
    "https://jobicy.com/api/v2/remote-jobs?count=50",
    "Jobicy"
  )) as { jobs?: Record<string, unknown>[] };
  const items = Array.isArray(body?.jobs) ? body.jobs : [];
  const out: RawParsedJob[] = [];

  for (const item of items.slice(0, MAX_JOBS_PER_SOURCE)) {
    const sourceUrl = normalizeHttpsUrl(item.url);
    const title = stripHtmlToText(String(item.jobTitle ?? ""));
    const company = stripHtmlToText(String(item.companyName ?? ""));
    if (!sourceUrl || !title || !company) continue;

    const location = String(item.jobGeo ?? "").trim() || "Remote";
    const salaryRange =
      formatSalaryRange(
        String(item.salaryCurrency ?? ""),
        item.annualSalaryMin ?? item.salaryMin,
        item.annualSalaryMax ?? item.salaryMax,
        ""
      ) ?? "Not provided by company";

    const jobTypes = Array.isArray(item.jobType)
      ? item.jobType.map(String).filter(Boolean)
      : item.jobType
        ? [String(item.jobType)]
        : [];
    const industries = Array.isArray(item.jobIndustry)
      ? item.jobIndustry.map((v) => stripHtmlToText(String(v))).filter(Boolean)
      : [];
    const jobLevel = String(item.jobLevel ?? "").trim();
    const tags = [...jobTypes, ...industries];
    if (jobLevel && jobLevel.toLowerCase() !== "any") tags.push(jobLevel);

    out.push({
      id: `jobicy-${String(item.id ?? out.length)}`,
      title,
      company,
      location,
      workMode: inferWorkMode(title, location, true),
      employmentType: inferEmploymentType(jobTypes[0] ?? "", title),
      experienceLevel: inferExperienceLevel(jobLevel, title, tags),
      team: inferTeam(industries[0] ?? "", title, tags),
      salaryRange,
      postedAtMs: parseTimestampMs(item.pubDate),
      source: "Jobicy",
      sourceUrl,
      tags,
      rawDescription: String(item.jobDescription ?? item.jobExcerpt ?? ""),
      rawExcerpt: String(item.jobExcerpt ?? ""),
    });
  }
  return out;
}

async function fetchHimalayasOffset(offset: number): Promise<RawParsedJob[]> {
  const body = (await fetchJsonWithTimeout(
    `https://himalayas.app/jobs/api?limit=50&offset=${offset}`,
    `Himalayas:${offset}`
  )) as { jobs?: Record<string, unknown>[] };
  const items = Array.isArray(body?.jobs) ? body.jobs : [];
  const out: RawParsedJob[] = [];

  for (const item of items) {
    const sourceUrl = firstValidHttpsUrl([
      item.applicationLink,
      item.guid,
      item.url,
    ]);
    const title = stripHtmlToText(String(item.title ?? ""));
    const company = stripHtmlToText(String(item.companyName ?? ""));
    if (!sourceUrl || !title || !company) continue;

    const locations = Array.isArray(item.locationRestrictions)
      ? item.locationRestrictions.map(String).filter(Boolean)
      : [];
    const location =
      locations.length > 0 ? locations.join(", ") : "Remote · Worldwide";
    const salaryRange =
      formatSalaryRange(
        String(item.currency ?? ""),
        item.minSalary,
        item.maxSalary,
        String(item.salaryPeriod ?? "")
      ) ?? "Not provided by company";

    const seniority = Array.isArray(item.seniority)
      ? item.seniority.map(String).filter(Boolean)
      : [];
    const parentCats = Array.isArray(item.parentCategories)
      ? item.parentCategories.map(String).filter(Boolean)
      : [];
    const cats = Array.isArray(item.categories)
      ? item.categories.map(String).filter(Boolean)
      : [];

    const tags: string[] = [];
    for (const c of [...parentCats, ...cats]) {
      const pretty = c.replace(/-/g, " ").trim();
      if (pretty && !tags.some((t) => t.toLowerCase() === pretty.toLowerCase())) {
        tags.push(pretty);
      }
    }
    for (const s of seniority) {
      if (!tags.some((t) => t.toLowerCase() === s.toLowerCase())) tags.push(s);
    }

    const guid = String(item.guid ?? "");
    const rawId =
      guid.replace(/\/+$/, "").split("/").pop() ||
      String(item.id ?? `${offset}-${out.length}`);

    out.push({
      id: `himalayas-${rawId}`,
      title,
      company,
      location,
      workMode: inferWorkMode(title, location, true),
      employmentType: inferEmploymentType(
        String(item.employmentType ?? ""),
        title
      ),
      experienceLevel: inferExperienceLevel(seniority[0] ?? "", title, tags),
      team: inferTeam(parentCats[0] ?? cats[0] ?? "", title, tags),
      salaryRange,
      postedAtMs: parseTimestampMs(item.pubDate),
      source: "Himalayas",
      sourceUrl,
      tags,
      rawDescription: String(item.description ?? item.excerpt ?? ""),
      rawExcerpt: String(item.excerpt ?? ""),
    });
  }
  return out;
}

async function fetchHimalayas(): Promise<RawParsedJob[]> {
  const offsets = [0, 50, 100, 150];
  const settled = await Promise.allSettled(
    offsets.map((offset) => fetchHimalayasOffset(offset))
  );
  const out: RawParsedJob[] = [];
  for (const res of settled) {
    if (res.status === "fulfilled") {
      out.push(...res.value);
    }
  }
  return out.slice(0, MAX_JOBS_PER_SOURCE);
}

async function fetchRemoteOK(): Promise<RawParsedJob[]> {
  const body = await fetchJsonWithTimeout("https://remoteok.com/api", "RemoteOK");
  if (!Array.isArray(body)) return [];
  const out: RawParsedJob[] = [];

  for (const raw of body) {
    if (out.length >= MAX_JOBS_PER_SOURCE) break;
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const title = stripHtmlToText(String(item.position ?? item.title ?? ""));
    const company = stripHtmlToText(String(item.company ?? ""));
    const sourceUrl = firstValidHttpsUrl([item.url, item.apply_url]);
    if (!title || !company || !sourceUrl) continue;

    const location = String(item.location ?? "").trim() || "Remote · Worldwide";
    const salMin =
      typeof item.salary_min === "number" && item.salary_min > 0
        ? item.salary_min
        : null;
    const salMax =
      typeof item.salary_max === "number" && item.salary_max > 0
        ? item.salary_max
        : null;
    const salaryRange =
      formatSalaryRange("USD", salMin, salMax, "annual") ??
      "Not provided by company";
    const tags = Array.isArray(item.tags)
      ? item.tags.map(String).filter(Boolean)
      : [];

    out.push({
      id: `remoteok-${String(item.id ?? item.slug ?? out.length)}`,
      title,
      company,
      location,
      workMode: inferWorkMode(title, location, true),
      employmentType: inferEmploymentType("", title),
      experienceLevel: inferExperienceLevel("", title, tags),
      team: inferTeam("", title, tags),
      salaryRange,
      postedAtMs: parseTimestampMs(item.epoch ?? item.date),
      source: "RemoteOK",
      sourceUrl,
      tags,
      rawDescription: String(item.description ?? ""),
    });
  }
  return out;
}

async function fetchTheMusePage(page: number): Promise<RawParsedJob[]> {
  const url = `https://www.themuse.com/api/public/jobs?page=${page}`;
  const body = (await fetchJsonWithTimeout(url, `TheMuse:p${page}`)) as {
    results?: Record<string, unknown>[];
  };
  const items = Array.isArray(body?.results) ? body.results : [];
  const out: RawParsedJob[] = [];

  for (const item of items) {
    const refs = (item.refs ?? {}) as Record<string, unknown>;
    const sourceUrl = normalizeHttpsUrl(refs.landing_page);
    const title = stripHtmlToText(String(item.name ?? ""));
    const companyObj = (item.company ?? {}) as Record<string, unknown>;
    const company = stripHtmlToText(String(companyObj.name ?? ""));
    if (!sourceUrl || !title || !company) continue;

    const locList = Array.isArray(item.locations)
      ? (item.locations as { name?: string }[])
          .map((l) => String(l?.name ?? "").trim())
          .filter(Boolean)
      : [];
    const location =
      locList.length > 0 ? locList.join(", ") : "Location not specified";

    const levels = Array.isArray(item.levels)
      ? (item.levels as { name?: string }[])
          .map((l) => String(l?.name ?? "").trim())
          .filter(Boolean)
      : [];
    const categories = Array.isArray(item.categories)
      ? (item.categories as { name?: string }[])
          .map((c) => String(c?.name ?? "").trim())
          .filter(Boolean)
      : [];
    const rawTags = Array.isArray(item.tags)
      ? (item.tags as { name?: string }[])
          .map((t) => String(t?.name ?? "").trim())
          .filter(Boolean)
      : [];
    const tags = Array.from(new Set([...categories, ...rawTags])).filter(Boolean);
    const contents = String(item.contents ?? "");
    const isRemoteLoc =
      location.toLowerCase().includes("remote") ||
      location.toLowerCase().includes("flexible");

    out.push({
      id: `themuse-${String(item.id ?? `${page}-${out.length}`)}`,
      title,
      company,
      location,
      workMode: inferWorkMode(title, location, isRemoteLoc, contents),
      employmentType: inferEmploymentType("", title),
      experienceLevel: inferExperienceLevel(levels[0] ?? "", title, tags),
      team: inferTeam(categories[0] ?? "", title, tags),
      salaryRange: "Not provided by company",
      postedAtMs: parseTimestampMs(item.publication_date),
      source: "The Muse",
      sourceUrl,
      tags,
      rawDescription: contents,
    });
  }
  return out;
}

async function fetchTheMuse(): Promise<RawParsedJob[]> {
  const pages = [0, 1, 2, 3];
  const settled = await Promise.allSettled(
    pages.map((page) => fetchTheMusePage(page))
  );
  const out: RawParsedJob[] = [];
  for (const res of settled) {
    if (res.status === "fulfilled") {
      out.push(...res.value);
    }
  }
  return out.slice(0, MAX_JOBS_PER_SOURCE);
}

async function fetchGreenhouseBoard(boardSlug: string): Promise<RawParsedJob[]> {
  const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(boardSlug)}/jobs?content=true`;
  const body = (await fetchJsonWithTimeout(url, `Greenhouse:${boardSlug}`)) as {
    jobs?: Record<string, unknown>[];
  };
  const items = Array.isArray(body?.jobs) ? body.jobs : [];
  const companyName = boardSlug.charAt(0).toUpperCase() + boardSlug.slice(1);
  const out: RawParsedJob[] = [];

  for (const item of items.slice(0, MAX_ATS_BOARD_JOBS)) {
    const sourceUrl = normalizeHttpsUrl(item.absolute_url);
    const title = stripHtmlToText(String(item.title ?? ""));
    if (!sourceUrl || !title) continue;

    const locObj = item.location as { name?: string } | undefined;
    const location = String(locObj?.name ?? "").trim() || "Location not specified";
    const depts = Array.isArray(item.departments)
      ? (item.departments as { name?: string }[])
          .map((d) => String(d?.name ?? "").trim())
          .filter(Boolean)
      : [];
    const content = String(item.content ?? "");

    out.push({
      id: `greenhouse-${boardSlug}-${String(item.id ?? out.length)}`,
      title,
      company: companyName,
      location,
      workMode: inferWorkMode(title, location, false, content),
      employmentType: inferEmploymentType("", title),
      experienceLevel: inferExperienceLevel("", title, depts),
      team: inferTeam(depts[0] ?? "", title, depts),
      salaryRange: "Not provided by company",
      postedAtMs: parseTimestampMs(item.updated_at ?? item.first_published),
      source: "Greenhouse",
      sourceUrl,
      tags: depts,
      rawDescription: content,
    });
  }
  return out;
}

async function fetchLeverBoard(boardSlug: string): Promise<RawParsedJob[]> {
  const url = `https://api.lever.co/v0/postings/${encodeURIComponent(boardSlug)}?mode=json`;
  const body = await fetchJsonWithTimeout(url, `Lever:${boardSlug}`);
  if (!Array.isArray(body)) return [];
  const companyName = boardSlug.charAt(0).toUpperCase() + boardSlug.slice(1);
  const out: RawParsedJob[] = [];

  for (const raw of body.slice(0, MAX_ATS_BOARD_JOBS)) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const sourceUrl = normalizeHttpsUrl(item.hostedUrl ?? item.applyUrl);
    const title = stripHtmlToText(String(item.text ?? ""));
    if (!sourceUrl || !title) continue;

    const cats = (item.categories ?? {}) as Record<string, unknown>;
    const location = String(cats.location ?? "").trim() || "Location not specified";
    const teamHint = String(cats.team ?? cats.department ?? "").trim();
    const commitment = String(cats.commitment ?? "").trim();
    const workplaceType = String(item.workplaceType ?? "").trim();

    const tags = [teamHint, commitment].filter(Boolean);
    const rawDesc = [
      String(item.description ?? ""),
      String(item.descriptionPlain ?? ""),
      String(item.additional ?? ""),
    ]
      .filter(Boolean)
      .join("\n");

    out.push({
      id: `lever-${boardSlug}-${String(item.id ?? out.length)}`,
      title,
      company: companyName,
      location,
      workMode: inferWorkMode(
        title,
        `${location} ${workplaceType}`,
        workplaceType.toLowerCase() === "remote",
        rawDesc
      ),
      employmentType: inferEmploymentType(commitment, title),
      experienceLevel: inferExperienceLevel("", title, tags),
      team: inferTeam(teamHint, title, tags),
      salaryRange: "Not provided by company",
      postedAtMs: parseTimestampMs(item.createdAt),
      source: "Lever",
      sourceUrl,
      tags,
      rawDescription: rawDesc,
    });
  }
  return out;
}

function extractSalaryNumeric(salaryRange: string): number {
  if (!salaryRange || salaryRange === "Not provided by company") return 0;
  const matches = Array.from(
    salaryRange.matchAll(/(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(k)?/gi)
  );
  const values: number[] = [];
  for (const m of matches) {
    const num = Number(m[1].replace(/,/g, ""));
    if (!Number.isFinite(num) || num <= 0) continue;
    const scaled = m[2] ? num * 1000 : num;
    values.push(scaled);
  }
  if (values.length === 0) return 0;
  let peak = Math.max(...values);
  const lower = salaryRange.toLowerCase();
  if (lower.includes("/hr") || lower.includes("per hour")) {
    peak *= 2080;
  } else if (lower.includes("/mo") || lower.includes("per month")) {
    peak *= 12;
  }
  return Math.round(peak);
}

function finalizeJob(raw: RawParsedJob, nowMs: number): FinalizedJob {
  const fullDescription = cleanDescription(raw.rawDescription);
  const excerptClean = raw.rawExcerpt ? cleanDescription(raw.rawExcerpt) : "";
  const summary =
    excerptClean.length > 40
      ? makeSummary(excerptClean)
      : makeSummary(fullDescription);

  const sections = extractJobSections(fullDescription);
  const salaryRange =
    raw.salaryRange !== "Not provided by company"
      ? raw.salaryRange
      : extractSalaryFromText(fullDescription) ?? "Not provided by company";

  const tags = extractTagsFromText(raw.tags, raw.title, fullDescription);
  const postedAgo = formatPostedAgo(raw.postedAtMs, nowMs);

  const job: JobListing = {
    id: raw.id,
    title: raw.title,
    company: raw.company,
    companyInitials: companyInitials(raw.company),
    accentColor: pickAccent(raw.company),
    location: raw.location,
    workMode: raw.workMode,
    employmentType: raw.employmentType,
    experienceLevel: raw.experienceLevel,
    team: raw.team,
    salaryRange,
    postedAgo,
    source: raw.source,
    sourceUrl: raw.sourceUrl,
    tags,
    summary,
    highlights: [
      { label: "Compensation", value: salaryRange },
      { label: "Work Setup", value: raw.workMode },
      { label: "Location", value: raw.location },
      { label: "Posted", value: `${postedAgo} · ${raw.source}` },
    ],
    responsibilities: sections.responsibilities,
    requirements: sections.requirements,
    benefits: sections.benefits,
    fullDescription,
  };

  return {
    job,
    postedAtMs: raw.postedAtMs,
    salaryNumeric: extractSalaryNumeric(salaryRange),
  };
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .filter((t) => t.length >= 2);
}

function dedupeRawJobs(jobs: RawParsedJob[]): RawParsedJob[] {
  const seenUrls = new Set<string>();
  const seenKeys = new Set<string>();
  const out: RawParsedJob[] = [];

  for (const job of jobs) {
    const urlKey = job.sourceUrl.trim().toLowerCase();
    const titleCompanyKey = `${job.title.trim().toLowerCase()}::${job.company
      .trim()
      .toLowerCase()}`;
    if (seenUrls.has(urlKey) || seenKeys.has(titleCompanyKey)) continue;
    seenUrls.add(urlKey);
    seenKeys.add(titleCompanyKey);
    out.push(job);
  }
  return out;
}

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

function matchesLocationToken(haystackLower: string, token: string): boolean {
  if (token.length <= 3) {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\b${escaped}\\b`, "i").test(haystackLower);
  }
  return haystackLower.includes(token);
}

function resolveLocationAliases(locationQuery: string): string[] {
  const qLower = locationQuery.trim().toLowerCase();
  if (!qLower) return [];
  const aliases = new Set<string>([qLower]);
  const direct = LOCATION_ALIAS_TO_GROUP.get(qLower);
  if (direct) {
    for (const a of direct) aliases.add(a);
  } else {
    for (const [key, group] of Object.entries(LOCATION_AREA_GROUPS)) {
      if (qLower.includes(key) || group.some((g) => g.length > 3 && qLower.includes(g))) {
        for (const a of group) aliases.add(a);
      }
    }
  }
  return Array.from(aliases);
}

function isGlobalRemoteLocation(job: JobListing): boolean {
  if (job.workMode !== "Remote") return false;
  const locLower = job.location.toLowerCase();
  return (
    locLower.includes("remote") ||
    locLower.includes("worldwide") ||
    locLower.includes("anywhere") ||
    locLower.includes("global") ||
    locLower === "location not specified"
  );
}

function scoreLocationMatch(
  job: JobListing,
  locationQuery: string,
  aliases: string[],
  includeRemote: boolean
): number | null {
  if (!locationQuery) return 0;
  const locLower = job.location.toLowerCase();

  if (matchesLocationToken(locLower, locationQuery)) {
    return 10;
  }

  for (const alias of aliases) {
    if (alias !== locationQuery && matchesLocationToken(locLower, alias)) {
      return 6;
    }
  }

  if (includeRemote && isGlobalRemoteLocation(job)) {
    return 1;
  }

  return null;
}

function matchesDatePosted(
  postedAtMs: number | null,
  datePosted: string,
  nowMs: number
): boolean {
  const d = datePosted.trim().toLowerCase();
  if (!d || d === "any" || d === "all") return true;
  if (!postedAtMs) return false;
  const ageMs = nowMs - postedAtMs;
  if (d === "24h" || d === "1d") return ageMs <= 86_400_000;
  if (d === "7d" || d === "week") return ageMs <= 7 * 86_400_000;
  if (d === "30d" || d === "month") return ageMs <= 30 * 86_400_000;
  return true;
}

function matchesExperience(job: JobListing, experience: string): boolean {
  const exp = experience.trim().toLowerCase();
  if (!exp || exp === "all" || exp === "any") return true;
  const combined = `${job.experienceLevel} ${job.title}`.toLowerCase();
  if (exp === "entry") {
    return (
      combined.includes("entry") ||
      combined.includes("junior") ||
      combined.includes("intern") ||
      combined.includes("jr.") ||
      combined.includes("graduate")
    );
  }
  if (exp === "mid") {
    return (
      combined.includes("mid") ||
      combined.includes("intermediate") ||
      /\bii\b/.test(combined)
    );
  }
  if (exp === "senior") {
    return (
      combined.includes("senior") ||
      combined.includes("sr.") ||
      combined.includes("sr ") ||
      combined.includes("staff") ||
      combined.includes("principal")
    );
  }
  if (exp === "lead") {
    return (
      combined.includes("lead") ||
      combined.includes("manager") ||
      combined.includes("management") ||
      combined.includes("head of") ||
      combined.includes("director") ||
      combined.includes("vp") ||
      combined.includes("principal")
    );
  }
  return combined.includes(exp);
}

function matchesEmploymentType(job: JobListing, employmentType: string): boolean {
  const emp = employmentType.trim().toLowerCase();
  if (!emp || emp === "all" || emp === "any") return true;
  const val = job.employmentType.toLowerCase();
  if (emp === "full-time" || emp === "full time") {
    return val.includes("full-time") || val.includes("full time");
  }
  if (emp === "part-time" || emp === "part time") {
    return val.includes("part-time") || val.includes("part time");
  }
  if (emp === "contract") {
    return val.includes("contract") || val.includes("freelance");
  }
  if (emp === "internship" || emp === "intern") {
    return val.includes("intern");
  }
  return val.includes(emp);
}

function computeLocationFacets(finalized: FinalizedJob[]): LocationFacet[] {
  const counts = new Map<string, number>();
  for (const { job } of finalized) {
    const rawLoc = job.location.trim();
    if (!rawLoc || rawLoc.toLowerCase() === "location not specified") continue;
    const lower = rawLoc.toLowerCase();
    const normalized =
      lower === "remote · worldwide" ||
      lower === "anywhere" ||
      lower === "worldwide" ||
      lower === "remote"
        ? "Remote"
        : rawLoc.split(";")[0].trim();
    if (!normalized) continue;
    counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 20);
}

function rankAndFilterJobs(
  finalized: FinalizedJob[],
  filters: Required<Omit<JobPipelineFilters, "limit">> & { limit: number },
  nowMs: number
): { jobs: JobListing[]; total: number } {
  const modeLower = filters.workMode.trim().toLowerCase();
  const filterByMode = modeLower !== "" && modeLower !== "all";
  const locLower = filters.location.trim().toLowerCase();
  const locAliases = resolveLocationAliases(locLower);
  const sourceLower = filters.source.trim().toLowerCase();
  const filterBySource = sourceLower !== "" && sourceLower !== "all";

  const filtered: { item: FinalizedJob; locationBoost: number }[] = [];
  for (const item of finalized) {
    const { job, postedAtMs, salaryNumeric } = item;
    if (filterByMode && job.workMode.toLowerCase() !== modeLower) continue;
    if (!matchesDatePosted(postedAtMs, filters.datePosted, nowMs)) continue;
    if (!matchesExperience(job, filters.experience)) continue;
    if (!matchesEmploymentType(job, filters.employmentType)) continue;
    if (
      filters.salaryOnly &&
      salaryNumeric <= 0 &&
      job.salaryRange === "Not provided by company"
    ) {
      continue;
    }
    if (
      filterBySource &&
      job.source.toLowerCase() !== sourceLower &&
      !job.source.toLowerCase().includes(sourceLower)
    ) {
      continue;
    }
    const locBoost = scoreLocationMatch(
      job,
      locLower,
      locAliases,
      filters.includeRemote
    );
    if (locBoost === null) continue;
    filtered.push({ item, locationBoost: locBoost });
  }

  const qLower = filters.q.trim().toLowerCase();
  const queryTokens = Array.from(new Set(tokenize(qLower)));
  const sortMode = filters.sort.trim().toLowerCase() || "relevance";

  if (queryTokens.length === 0) {
    const sorted = filtered.slice().sort((a, b) => {
      if (sortMode === "salary") {
        if (b.item.salaryNumeric !== a.item.salaryNumeric) {
          return b.item.salaryNumeric - a.item.salaryNumeric;
        }
      }
      if (sortMode !== "newest" && b.locationBoost !== a.locationBoost) {
        return b.locationBoost - a.locationBoost;
      }
      if (a.item.postedAtMs && b.item.postedAtMs) {
        return b.item.postedAtMs - a.item.postedAtMs;
      }
      if (a.item.postedAtMs) return -1;
      if (b.item.postedAtMs) return 1;
      return a.item.job.title.localeCompare(b.item.job.title);
    });
    return {
      jobs: sorted.slice(0, filters.limit).map((s) => s.item.job),
      total: sorted.length,
    };
  }

  // Compute document frequency across filtered corpus for TF-IDF weighting
  const totalDocs = Math.max(1, filtered.length);
  const docFreq = new Map<string, number>();
  const docTexts = filtered.map(({ item }) => {
    const { job } = item;
    const title = job.title.toLowerCase();
    const tags = job.tags.join(" ").toLowerCase();
    const company = job.company.toLowerCase();
    const location = job.location.toLowerCase();
    const summary = job.summary.toLowerCase();
    const desc = job.fullDescription.toLowerCase();
    const combined = `${title} ${tags} ${company} ${location} ${summary} ${desc}`;

    for (const token of queryTokens) {
      if (combined.includes(token)) {
        docFreq.set(token, (docFreq.get(token) ?? 0) + 1);
      }
    }
    return { title, tags, company, location, summary, desc };
  });

  const idf = new Map<string, number>();
  for (const token of queryTokens) {
    const df = docFreq.get(token) ?? 0;
    idf.set(token, Math.log(1 + (totalDocs - df + 0.5) / (df + 0.5)));
  }

  const scored: ScoredJob[] = [];
  for (let i = 0; i < filtered.length; i += 1) {
    const { item, locationBoost } = filtered[i];
    const { job, postedAtMs, salaryNumeric } = item;
    const fields = docTexts[i];

    let relevance = 0;
    if (fields.title.includes(qLower)) relevance += 8;
    if (fields.company.includes(qLower)) relevance += 5;
    if (fields.summary.includes(qLower) || fields.desc.includes(qLower)) {
      relevance += 3;
    }

    for (const token of queryTokens) {
      const weight = idf.get(token) ?? 1;
      if (fields.title.includes(token)) relevance += 4.0 * weight;
      if (fields.tags.includes(token)) relevance += 3.0 * weight;
      if (fields.company.includes(token)) relevance += 2.5 * weight;
      if (fields.location.includes(token)) relevance += 1.5 * weight;
      if (fields.summary.includes(token)) relevance += 1.2 * weight;
      if (fields.desc.includes(token)) relevance += 1.0 * weight;
    }

    if (relevance <= 0) continue;

    const ageDays = postedAtMs
      ? Math.max(0, (nowMs - postedAtMs) / 86_400_000)
      : 30;
    const freshness = 1 / (1 + ageDays / 7);

    scored.push({
      job,
      postedAtMs,
      salaryNumeric,
      relevance,
      locationBoost,
      freshness,
    });
  }

  const maxRel = Math.max(1, ...scored.map((s) => s.relevance));
  const maxLoc = Math.max(1, ...scored.map((s) => s.locationBoost));
  scored.sort((a, b) => {
    if (sortMode === "newest") {
      if (a.postedAtMs && b.postedAtMs && a.postedAtMs !== b.postedAtMs) {
        return b.postedAtMs - a.postedAtMs;
      }
      if (a.postedAtMs && !b.postedAtMs) return -1;
      if (!a.postedAtMs && b.postedAtMs) return 1;
    } else if (sortMode === "salary") {
      if (b.salaryNumeric !== a.salaryNumeric) {
        return b.salaryNumeric - a.salaryNumeric;
      }
    }
    const locWeight = locLower ? 0.2 : 0;
    const relWeight = locLower ? 0.6 : 0.75;
    const freshWeight = locLower ? 0.2 : 0.25;
    const scoreA =
      (a.relevance / maxRel) * relWeight +
      (a.locationBoost / maxLoc) * locWeight +
      a.freshness * freshWeight;
    const scoreB =
      (b.relevance / maxRel) * relWeight +
      (b.locationBoost / maxLoc) * locWeight +
      b.freshness * freshWeight;
    if (Math.abs(scoreB - scoreA) > 0.001) return scoreB - scoreA;
    if (a.postedAtMs && b.postedAtMs) return b.postedAtMs - a.postedAtMs;
    return a.job.title.localeCompare(b.job.title);
  });

  return {
    jobs: scored.slice(0, filters.limit).map((s) => s.job),
    total: scored.length,
  };
}

async function getOrBuildCorpus(nowMs: number): Promise<CorpusCacheEntry> {
  const cacheKey = "global";
  const cached = corpusCache.get(cacheKey);
  if (cached && cached.expiresAt > nowMs) {
    return cached;
  }

  const sourceTasks: { name: string; promise: Promise<RawParsedJob[]> }[] = [
    { name: "Remotive", promise: fetchRemotive() },
    { name: "Arbeitnow", promise: fetchArbeitnow() },
    { name: "Jobicy", promise: fetchJobicy() },
    { name: "Himalayas", promise: fetchHimalayas() },
    { name: "RemoteOK", promise: fetchRemoteOK() },
    { name: "The Muse", promise: fetchTheMuse() },
    ...GREENHOUSE_BOARDS.map((slug) => ({
      name: `Greenhouse (${slug})`,
      promise: fetchGreenhouseBoard(slug),
    })),
    ...LEVER_BOARDS.map((slug) => ({
      name: `Lever (${slug})`,
      promise: fetchLeverBoard(slug),
    })),
  ];

  const settled = await Promise.allSettled(sourceTasks.map((t) => t.promise));
  const sourcesQueried: string[] = [];
  const rawJobs: RawParsedJob[] = [];

  settled.forEach((res, idx) => {
    if (res.status === "fulfilled" && res.value.length > 0) {
      sourcesQueried.push(sourceTasks[idx].name);
      rawJobs.push(...res.value);
    }
  });

  const deduped = dedupeRawJobs(rawJobs);
  const finalized = deduped.map((raw) => finalizeJob(raw, nowMs));
  const locations = computeLocationFacets(finalized);

  const entry: CorpusCacheEntry = {
    expiresAt: nowMs + CORPUS_CACHE_TTL_MS,
    finalized,
    sources_queried: sourcesQueried,
    locations,
    fetched_at: new Date(nowMs).toISOString(),
  };

  if (corpusCache.size >= MAX_CORPUS_CACHE_ENTRIES) {
    const oldestKey = corpusCache.keys().next().value;
    if (oldestKey) corpusCache.delete(oldestKey);
  }
  corpusCache.set(cacheKey, entry);

  return entry;
}

export async function runMultiSourceJobPipeline(
  filtersOrQ?: JobPipelineFilters | string,
  workModeArg?: string
): Promise<JobPipelineResult> {
  const rawFilters: JobPipelineFilters =
    typeof filtersOrQ === "string"
      ? { q: filtersOrQ, workMode: workModeArg }
      : filtersOrQ ?? {};

  const normalizedFilters = {
    q: (rawFilters.q ?? "").trim(),
    workMode: (rawFilters.workMode ?? "All").trim() || "All",
    location: (rawFilters.location ?? "").trim(),
    includeRemote: rawFilters.includeRemote ?? true,
    datePosted: (rawFilters.datePosted ?? "any").trim() || "any",
    experience: (rawFilters.experience ?? "all").trim() || "all",
    employmentType: (rawFilters.employmentType ?? "all").trim() || "all",
    salaryOnly: Boolean(rawFilters.salaryOnly),
    source: (rawFilters.source ?? "all").trim() || "all",
    sort: (rawFilters.sort ?? "relevance").trim() || "relevance",
    limit: Math.min(
      MAX_RETURNED_JOBS,
      Math.max(1, Number(rawFilters.limit) || MAX_RETURNED_JOBS)
    ),
  };

  const nowMs = Date.now();
  const corpus = await getOrBuildCorpus(nowMs);
  const ranked = rankAndFilterJobs(corpus.finalized, normalizedFilters, nowMs);

  return {
    jobs: ranked.jobs,
    total: ranked.total,
    total_corpus: corpus.finalized.length,
    locations: corpus.locations,
    sources_queried: corpus.sources_queried,
    pipeline: "multi-source-nlp",
    fetched_at: corpus.fetched_at,
  };
}
