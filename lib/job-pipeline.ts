import { City, Country, State } from "country-state-city";
import type { JobListing } from "@/types/job-pilot";

export interface LocationFacet {
  label: string;
  count: number;
}

export interface RelaxedSuggestion {
  label: string;
  filterKey: string;
  filterValue: string;
  count: number;
}

export interface JobPipelineFilters {
  q?: string;
  workMode?: string | string[];
  location?: string;
  includeRemote?: boolean;
  datePosted?: string;
  experience?: string | string[];
  employmentType?: string | string[];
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
  relaxed_suggestions?: RelaxedSuggestion[];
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
const MAX_TARGETED_CACHE_ENTRIES = 24;
const SOURCE_TIMEOUT_MS = 5000;
const ARBEITSAGENTUR_TIMEOUT_MS = 15_000;
const ARBEITSAGENTUR_MAX_RETRIES = 3;
const ARBEITSAGENTUR_BASE_BACKOFF_MS = 1000;
const MAX_JOBS_PER_SOURCE = 250;
const MAX_ATS_BOARD_JOBS = 120;
const MAX_RETURNED_JOBS = 500;
const MAX_DESCRIPTION_CHARS = 8000;
const USER_AGENT = "JobPilot/1.0 (+https://github.com/job-pilot)";
const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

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
  "okta",
  "twitch",
  "dropbox",
  "pinterest",
  "reddit",
  "lyft",
  "instacart",
  "chime",
  "airtable",
  "webflow",
  "mixpanel",
  "hashicorp",
  "elastic",
  "postman",
  "checkr",
  // German / EU tech companies
  "staffbase",
  "personio",
  "celonis",
  "n26",
  "getyourguide",
  "sennder",
  "adjust",
  "contentful",
  "sumup",
] as const;

const ASHBY_BOARDS = [
  "linear",
  "notion",
  "vercel",
  "openai",
  "perplexity",
  "ramp",
  "vanta",
  "retool",
  "cursor",
  "cohere",
  "posthog",
  "supabase",
  // German / EU tech companies
  "deepl",
  "traderepublic",
  "n8n",
  "raycast",
] as const;

const LEVER_BOARDS = ["linear", "netlify", "plaid", "mistral", "framer"] as const;

interface TargetedCacheEntry {
  expiresAt: number;
  finalized: FinalizedJob[];
  sources_queried: string[];
}

const corpusCache = new Map<string, CorpusCacheEntry>();
const targetedCache = new Map<string, TargetedCacheEntry>();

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

function parseTimestampMs(raw: unknown, nowMs = Date.now()): number | null {
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    const ms = raw > 10_000_000_000 ? raw : raw * 1000;
    return Math.min(ms, nowMs);
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (/^\d+$/.test(trimmed)) {
      const n = Number(trimmed);
      if (Number.isFinite(n) && n > 0) {
        const ms = n > 10_000_000_000 ? n : n * 1000;
        return Math.min(ms, nowMs);
      }
    }

    let normalized = trimmed;
    const naiveIsoMatch = trimmed.match(
      /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?))?$/
    );
    if (naiveIsoMatch) {
      normalized = naiveIsoMatch[2]
        ? `${naiveIsoMatch[1]}T${naiveIsoMatch[2]}Z`
        : `${naiveIsoMatch[1]}T00:00:00Z`;
    } else if (
      /^(?:[A-Za-z]{3},\s*)?\d{1,2}\s+[A-Za-z]{3}\s+\d{4}\s+\d{2}:\d{2}(?::\d{2})?$/.test(
        trimmed
      )
    ) {
      normalized = `${trimmed} UTC`;
    }

    const parsed = Date.parse(normalized);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.min(parsed, nowMs);
    }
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
  source: string,
  timeoutMs = SOURCE_TIMEOUT_MS,
  extraHeaders: Record<string, string> = {}
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
        ...extraHeaders,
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

async function fetchTextWithTimeout(
  url: string,
  source: string,
  timeoutMs = SOURCE_TIMEOUT_MS,
  extraHeaders: Record<string, string> = {}
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        ...extraHeaders,
      },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`${source} HTTP ${res.status}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchRemotive(search = ""): Promise<RawParsedJob[]> {
  const params = new URLSearchParams({ limit: String(MAX_JOBS_PER_SOURCE) });
  if (search.trim()) {
    params.set("search", search.trim());
  }
  const url = `https://remotive.com/api/remote-jobs?${params.toString()}`;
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
  const pages = [1, 2, 3, 4, 5];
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
  const offsets = [0, 50, 100, 150, 200];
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

async function fetchTheMusePage(
  page: number,
  locationFilter = ""
): Promise<RawParsedJob[]> {
  const params = new URLSearchParams({ page: String(page) });
  if (locationFilter.trim()) {
    params.set("location", locationFilter.trim());
  }
  const url = `https://www.themuse.com/api/public/jobs?${params.toString()}`;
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

async function fetchTheMuse(locationFilter = ""): Promise<RawParsedJob[]> {
  const pages = locationFilter.trim() ? [0, 1, 2] : [0, 1, 2, 3, 4];
  const settled = await Promise.allSettled(
    pages.map((page) => fetchTheMusePage(page, locationFilter))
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

async function fetchAshbyBoard(boardSlug: string): Promise<RawParsedJob[]> {
  const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(boardSlug)}`;
  const body = (await fetchJsonWithTimeout(url, `Ashby:${boardSlug}`)) as {
    jobs?: Record<string, unknown>[];
  };
  const items = Array.isArray(body?.jobs) ? body.jobs : [];
  const companyName = boardSlug.charAt(0).toUpperCase() + boardSlug.slice(1);
  const out: RawParsedJob[] = [];

  for (const item of items.slice(0, MAX_ATS_BOARD_JOBS)) {
    const sourceUrl = firstValidHttpsUrl([item.jobUrl, item.applyUrl]);
    const title = stripHtmlToText(String(item.title ?? ""));
    if (!sourceUrl || !title) continue;

    const isRemote = Boolean(item.isRemote);
    const location =
      String(item.location ?? "").trim() ||
      (isRemote ? "Remote" : "Location not specified");
    const dept = String(item.department ?? item.team ?? "").trim();
    const empHint = String(item.employmentType ?? "").trim();
    const tags = [dept, empHint].filter(Boolean);
    const rawDesc = String(
      item.descriptionHtml ?? item.descriptionPlain ?? ""
    );

    const compObj = (item.compensation ?? {}) as Record<string, unknown>;
    const compSummary = String(
      compObj.compensationTierSummary ??
        compObj.scrapeableCompensationSalarySummary ??
        ""
    ).trim();

    out.push({
      id: `ashby-${boardSlug}-${String(item.id ?? out.length)}`,
      title,
      company: companyName,
      location,
      workMode: inferWorkMode(title, location, isRemote, rawDesc),
      employmentType: inferEmploymentType(empHint, title),
      experienceLevel: inferExperienceLevel("", title, tags),
      team: inferTeam(dept, title, tags),
      salaryRange: compSummary || "Not provided by company",
      postedAtMs: parseTimestampMs(item.publishedAt),
      source: "Ashby",
      sourceUrl,
      tags,
      rawDescription: rawDesc,
    });
  }
  return out;
}

function extractXmlTag(block: string, tag: string): string {
  const match = block.match(
    new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i")
  );
  if (!match) return "";
  return match[1]
    .replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, "$1")
    .trim();
}

async function fetchWeWorkRemotely(): Promise<RawParsedJob[]> {
  const xml = await fetchTextWithTimeout(
    "https://weworkremotely.com/remote-jobs.rss",
    "WeWorkRemotely"
  );
  const items = xml.match(/<item\b[^>]*>[\s\S]*?<\/item>/gi) ?? [];
  const out: RawParsedJob[] = [];

  for (const block of items.slice(0, MAX_JOBS_PER_SOURCE)) {
    const rawTitle = stripHtmlToText(extractXmlTag(block, "title"));
    const sourceUrl = normalizeHttpsUrl(extractXmlTag(block, "link"));
    if (!rawTitle || !sourceUrl) continue;

    const colonIdx = rawTitle.indexOf(":");
    const company =
      colonIdx > 0 ? rawTitle.slice(0, colonIdx).trim() : "Company not listed";
    const title =
      colonIdx > 0 ? rawTitle.slice(colonIdx + 1).trim() : rawTitle;
    if (!title) continue;

    const region = stripHtmlToText(
      extractXmlTag(block, "region") || extractXmlTag(block, "location")
    );
    const category = stripHtmlToText(extractXmlTag(block, "category"));
    const pubDate = extractXmlTag(block, "pubDate");
    const description = extractXmlTag(block, "description");
    const location = region || "Remote · Worldwide";
    const tags = category ? [category] : [];

    out.push({
      id: `wwr-${out.length}-${sourceUrl.split("/").pop() ?? out.length}`,
      title,
      company,
      location,
      workMode: inferWorkMode(title, location, true, description),
      employmentType: inferEmploymentType("", title),
      experienceLevel: inferExperienceLevel("", title, tags),
      team: inferTeam(category, title, tags),
      salaryRange: "Not provided by company",
      postedAtMs: parseTimestampMs(pubDate),
      source: "We Work Remotely",
      sourceUrl,
      tags,
      rawDescription: description,
    });
  }
  return out;
}

async function fetchWorkingNomads(): Promise<RawParsedJob[]> {
  const body = await fetchJsonWithTimeout(
    "https://www.workingnomads.com/api/exposed_jobs/",
    "WorkingNomads"
  );
  if (!Array.isArray(body)) return [];
  const out: RawParsedJob[] = [];

  for (const raw of body.slice(0, MAX_JOBS_PER_SOURCE)) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const sourceUrl = normalizeHttpsUrl(item.url);
    const title = stripHtmlToText(String(item.title ?? ""));
    const company = stripHtmlToText(String(item.company_name ?? ""));
    if (!sourceUrl || !title || !company) continue;

    const location = String(item.location ?? "").trim() || "Remote · Worldwide";
    const category = String(item.category_name ?? "").trim();
    const rawTags = Array.isArray(item.tags)
      ? item.tags.map(String).filter(Boolean)
      : typeof item.tags === "string"
        ? item.tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
        : [];
    const tags = category
      ? Array.from(new Set([category, ...rawTags]))
      : rawTags;

    out.push({
      id: `workingnomads-${out.length}-${sourceUrl.split("/").pop() ?? out.length}`,
      title,
      company,
      location,
      workMode: inferWorkMode(title, location, true),
      employmentType: inferEmploymentType("", title),
      experienceLevel: inferExperienceLevel("", title, tags),
      team: inferTeam(category, title, tags),
      salaryRange: "Not provided by company",
      postedAtMs: parseTimestampMs(item.pub_date),
      source: "Working Nomads",
      sourceUrl,
      tags,
      rawDescription: String(item.description ?? ""),
    });
  }
  return out;
}

interface JobsLightConfig {
  url: string;
  baseJobUrl: string;
  source: string;
  idPrefix: string;
  defaultCurrency: string;
  defaultCountry?: string;
}

/**
 * Fetch and normalize a `jobsLight` JSON array feed (GermanTechJobs / DevITjobs).
 */
async function fetchJobsLightFeed(config: JobsLightConfig): Promise<RawParsedJob[]> {
  const body = await fetchJsonWithTimeout(
    config.url,
    config.source,
    SOURCE_TIMEOUT_MS
  );
  if (!Array.isArray(body)) return [];
  const out: RawParsedJob[] = [];

  for (const raw of body.slice(0, MAX_JOBS_PER_SOURCE)) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;

    const rawJobUrl = typeof item.jobUrl === "string" ? item.jobUrl.trim() : "";
    const constructedJobUrl = rawJobUrl
      ? rawJobUrl.startsWith("https://")
        ? rawJobUrl
        : `${config.baseJobUrl}/${encodeURIComponent(rawJobUrl.replace(/^\/+/, ""))}`
      : null;
    const sourceUrl = firstValidHttpsUrl([
      item.url,
      item.redirectUrl,
      item.applyUrl,
      constructedJobUrl,
    ]);
    const title = stripHtmlToText(String(item.name ?? item.title ?? ""));
    const company = stripHtmlToText(String(item.company ?? item.companyName ?? ""));
    if (!sourceUrl || !title || !company) continue;

    const city = String(item.actualCity ?? item.city ?? "").trim();
    const country = String(item.country ?? config.defaultCountry ?? "").trim();
    const locationParts = [city, country].filter(Boolean);
    const location =
      locationParts.length > 0 ? locationParts.join(", ") : "Remote · Europe";

    const workplace = String(item.workplace ?? "").toLowerCase();
    const isRemote =
      item.remote === true ||
      item.isRemote === true ||
      item.remoteOnly === true ||
      workplace === "remote";
    const workModeHint =
      workplace === "hybrid" ? `${title} hybrid` : title;

    const rawTechs = Array.isArray(item.technologies)
      ? item.technologies.map(String)
      : Array.isArray(item.techStack)
        ? item.techStack.map(String)
        : [];
    const rawFilterTags = Array.isArray(item.filterTags)
      ? item.filterTags.map(String)
      : [];
    const rawTags = Array.isArray(item.tags) ? item.tags.map(String) : [];
    const tags = Array.from(
      new Set([...rawTechs, ...rawFilterTags, ...rawTags].map((t) => t.trim()).filter(Boolean))
    );

    const expHint = String(item.expLevel ?? item.experienceLevel ?? "").trim();
    const salaryRange =
      formatSalaryRange(
        String(item.salaryCurrency ?? item.currency ?? config.defaultCurrency),
        item.annualSalaryFrom ?? item.salaryFrom ?? item.minSalary,
        item.annualSalaryTo ?? item.salaryTo ?? item.maxSalary,
        "yearly"
      ) ?? "Not provided by company";

    const rawDesc = String(item.description ?? "").trim();
    const fallbackExcerpt = [
      company,
      location,
      expHint,
      tags.slice(0, 8).join(", "),
    ]
      .filter(Boolean)
      .join(" · ");

    out.push({
      id: `${config.idPrefix}-${String(item._id ?? item.id ?? out.length)}`,
      title,
      company,
      location,
      workMode: inferWorkMode(workModeHint, location, isRemote, rawDesc),
      employmentType: inferEmploymentType(
        String(item.jobType ?? item.employmentType ?? ""),
        title
      ),
      experienceLevel: inferExperienceLevel(expHint, title, tags),
      team: inferTeam(String(item.category ?? ""), title, tags),
      salaryRange,
      postedAtMs: parseTimestampMs(
        item.activeFrom ?? item.publishedAt ?? item.createdAt ?? item.updatedAt
      ),
      source: config.source,
      sourceUrl,
      tags,
      rawDescription: rawDesc || fallbackExcerpt,
    });
  }

  return out;
}

async function fetchGermanTechJobs(): Promise<RawParsedJob[]> {
  return fetchJobsLightFeed({
    url: "https://germantechjobs.de/api/jobsLight",
    baseJobUrl: "https://germantechjobs.de/jobs",
    source: "GermanTechJobs",
    idPrefix: "germantechjobs",
    defaultCurrency: "EUR",
    defaultCountry: "Germany",
  });
}

async function fetchDevITJobs(): Promise<RawParsedJob[]> {
  return fetchJobsLightFeed({
    url: "https://devitjobs.com/api/jobsLight",
    baseJobUrl: "https://devitjobs.com/jobs",
    source: "DevITjobs",
    idPrefix: "devitjobs",
    defaultCurrency: "USD",
  });
}

function extractArbeitsagenturPlace(location: string): string {
  const trimmed = location.trim();
  if (!trimmed) return "";

  const rawSegments = trimmed
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const nonRemoteSegments = rawSegments.filter(
    (s) => !/^(remote|hybrid|onsite|on-site|anywhere|worldwide)$/i.test(s)
  );
  const cleanedLocation = nonRemoteSegments.join(", ");
  if (!cleanedLocation) return "";

  const parts = resolveLocationParts(cleanedLocation);
  if (parts.cities.length > 0) {
    const cityLower = parts.cities[0];
    const matchedSegment = nonRemoteSegments.find(
      (seg) => seg.toLowerCase() === cityLower
    );
    return matchedSegment ?? cityLower;
  }
  if (parts.unknownTokens.length > 0) {
    const tokLower = parts.unknownTokens[0];
    const matchedSegment = nonRemoteSegments.find(
      (seg) => seg.toLowerCase() === tokLower
    );
    return matchedSegment ?? tokLower;
  }
  if (parts.states.length > 0) {
    const stateLower = parts.states[0];
    const matchedSegment = nonRemoteSegments.find(
      (seg) => seg.toLowerCase() === stateLower
    );
    return matchedSegment ?? stateLower;
  }
  const nonGermanyCountry = parts.countries.find(
    (c) => c !== "germany" && c !== "de" && c !== "deutschland"
  );
  return nonGermanyCountry ?? "";
}

function isGermanLocation(location: string): boolean {
  const trimmed = location.trim();
  if (!trimmed) return false;
  const parts = resolveLocationParts(trimmed);
  if (
    parts.countries.some(
      (c) => c === "germany" || c === "de" || c === "deutschland"
    )
  ) {
    return true;
  }
  const geo = getGeoLookupIndex();
  for (const city of parts.cities) {
    const entries = geo.citiesByLower.get(city) ?? [];
    if (entries.some((e) => e.countryCode === "DE")) {
      return true;
    }
  }
  for (const state of parts.states) {
    const entries = geo.statesByLower.get(state) ?? [];
    if (entries.some((e) => e.countryCode === "DE")) {
      return true;
    }
  }
  return false;
}

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseArbeitsagenturItems(
  items: Record<string, unknown>[]
): RawParsedJob[] {
  const out: RawParsedJob[] = [];

  for (const item of items.slice(0, MAX_JOBS_PER_SOURCE)) {
    const title = stripHtmlToText(String(item.titel ?? item.beruf ?? ""));
    const company = stripHtmlToText(String(item.arbeitgeber ?? ""));
    const refnr = String(item.refnr ?? "").trim();
    const fallbackUrl = refnr
      ? `https://www.arbeitsagentur.de/jobsuche/jobdetail/${encodeURIComponent(refnr)}`
      : null;
    const sourceUrl = firstValidHttpsUrl([item.externeUrl, fallbackUrl]);
    if (!sourceUrl || !title || !company) continue;

    const arbeitsort = (item.arbeitsort ?? {}) as Record<string, unknown>;
    const ort = String(arbeitsort.ort ?? "").trim();
    const region = String(arbeitsort.region ?? "").trim();
    const rawLand = String(arbeitsort.land ?? "").trim();
    const land =
      !rawLand || rawLand.toLowerCase() === "deutschland" ? "Germany" : rawLand;
    const jobLocation =
      [ort || region, land].filter(Boolean).join(", ") || "Germany";

    const beruf = stripHtmlToText(String(item.beruf ?? ""));
    const tags =
      beruf && beruf.toLowerCase() !== title.toLowerCase() ? [beruf] : [];

    out.push({
      id: `arbeitsagentur-${refnr || out.length}`,
      title,
      company,
      location: jobLocation,
      workMode: inferWorkMode(title, jobLocation, Boolean(item.homeoffice)),
      employmentType: inferEmploymentType("", title),
      experienceLevel: inferExperienceLevel("", title, tags),
      team: inferTeam("", title, tags),
      salaryRange: "Not provided by company",
      postedAtMs: parseTimestampMs(
        item.aktuelleVeroeffentlichungsdatum ?? item.modifikationsTimestamp
      ),
      source: "Arbeitsagentur",
      sourceUrl,
      tags,
      rawDescription: beruf ? `${title} — ${beruf}` : "",
    });
  }
  return out;
}

async function fetchArbeitsagenturQuery(
  was: string,
  wo: string
): Promise<RawParsedJob[]> {
  const params = new URLSearchParams({
    size: "50",
    page: "1",
    umkreis: "25",
  });
  if (was.trim()) {
    params.set("was", was.trim());
  }
  if (wo.trim()) {
    params.set("wo", wo.trim());
  }

  const url = `https://rest.arbeitsagentur.de/jobboerse/jobsuche-service/pc/v4/jobs?${params.toString()}`;

  for (let attempt = 0; attempt <= ARBEITSAGENTUR_MAX_RETRIES; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ARBEITSAGENTUR_TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        method: "GET",
        headers: {
          "X-API-Key": "jobboerse-jobsuche",
          "User-Agent": BROWSER_USER_AGENT,
          Accept: "application/json",
        },
        signal: controller.signal,
        cache: "no-store",
      });

      console.info(
        `[Arbeitsagentur] GET ${url} -> HTTP ${res.status} (attempt ${attempt + 1})`
      );

      if (res.status === 429 && attempt < ARBEITSAGENTUR_MAX_RETRIES) {
        const retryAfterSec = Number(res.headers.get("retry-after"));
        const backoffMs =
          Number.isFinite(retryAfterSec) && retryAfterSec > 0
            ? Math.min(retryAfterSec * 1000, 10_000)
            : ARBEITSAGENTUR_BASE_BACKOFF_MS * Math.pow(2, attempt);
        console.warn(
          `[Arbeitsagentur] HTTP 429 rate-limited; backing off ${backoffMs}ms`
        );
        await delayMs(backoffMs);
        continue;
      }

      if (!res.ok) {
        throw new Error(`Arbeitsagentur HTTP ${res.status}`);
      }

      const body = (await res.json()) as {
        stellenangebote?: Record<string, unknown>[];
      };
      const items = Array.isArray(body?.stellenangebote)
        ? body.stellenangebote
        : [];
      return parseArbeitsagenturItems(items);
    } finally {
      clearTimeout(timer);
    }
  }

  return [];
}

async function fetchArbeitsagentur(
  q = "",
  location = ""
): Promise<RawParsedJob[]> {
  const trimmedQ = q.trim();
  const place = extractArbeitsagenturPlace(location);
  const queries: string[] = [trimmedQ];

  const isDeveloperOrEmpty =
    trimmedQ === "" || trimmedQ.toLowerCase() === "developer";
  if (isDeveloperOrEmpty && place && isGermanLocation(location)) {
    for (const term of [
      "Entwickler",
      "Softwareentwickler",
      "Softwareentwicklung",
    ]) {
      if (!queries.some((existing) => existing.toLowerCase() === term.toLowerCase())) {
        queries.push(term);
      }
    }
  }

  if (queries.length === 1) {
    return fetchArbeitsagenturQuery(queries[0], place);
  }

  const settled = await Promise.allSettled(
    queries.map((term) => fetchArbeitsagenturQuery(term, place))
  );
  const combined: RawParsedJob[] = [];
  for (const res of settled) {
    if (res.status === "fulfilled") {
      combined.push(...res.value);
    }
  }
  return dedupeRawJobs(combined);
}

function formatAdzunaSalary(minRaw: unknown, maxRaw: unknown): string {
  const min = typeof minRaw === "number" && Number.isFinite(minRaw) && minRaw > 0 ? Math.round(minRaw) : 0;
  const max = typeof maxRaw === "number" && Number.isFinite(maxRaw) && maxRaw > 0 ? Math.round(maxRaw) : 0;
  if (min > 0 && max > 0 && max !== min) {
    return `€${min.toLocaleString("en-US")} - €${max.toLocaleString("en-US")}`;
  }
  if (min > 0) return `€${min.toLocaleString("en-US")}`;
  if (max > 0) return `€${max.toLocaleString("en-US")}`;
  return "Not provided by company";
}

async function fetchAdzuna(q = "", location = ""): Promise<RawParsedJob[]> {
  const appId = process.env.ADZUNA_APP_ID?.trim();
  const appKey = process.env.ADZUNA_APP_KEY?.trim();
  if (!appId || !appKey) {
    return [];
  }

  const params = new URLSearchParams({
    app_id: appId,
    app_key: appKey,
    results_per_page: "50",
  });
  if (q.trim()) {
    params.set("what", q.trim());
  }
  const place = extractArbeitsagenturPlace(location);
  if (place) {
    params.set("where", place);
  }

  const url = `https://api.adzuna.com/v1/api/jobs/de/search/1?${params.toString()}`;
  const body = (await fetchJsonWithTimeout(url, "Adzuna")) as {
    results?: Record<string, unknown>[];
  };
  const items = Array.isArray(body?.results) ? body.results : [];
  const out: RawParsedJob[] = [];

  for (const item of items.slice(0, MAX_JOBS_PER_SOURCE)) {
    const title = stripHtmlToText(String(item.title ?? ""));
    const companyObj = (item.company ?? {}) as Record<string, unknown>;
    const company = stripHtmlToText(String(companyObj.display_name ?? ""));
    const sourceUrl = firstValidHttpsUrl([item.redirect_url]);
    if (!sourceUrl || !title || !company) continue;

    const locObj = (item.location ?? {}) as Record<string, unknown>;
    const jobLocation =
      stripHtmlToText(String(locObj.display_name ?? "")) || "Germany";
    const categoryObj = (item.category ?? {}) as Record<string, unknown>;
    const categoryLabel = stripHtmlToText(String(categoryObj.label ?? ""));
    const tags = categoryLabel ? [categoryLabel] : [];
    const contractInfo = [item.contract_time, item.contract_type]
      .map((v) => String(v ?? "").trim())
      .filter(Boolean)
      .join(" ");

    out.push({
      id: `adzuna-${String(item.id ?? out.length)}`,
      title,
      company,
      location: jobLocation,
      workMode: inferWorkMode(title, jobLocation, false),
      employmentType: inferEmploymentType(contractInfo, title),
      experienceLevel: inferExperienceLevel("", title, tags),
      team: inferTeam(categoryLabel, title, tags),
      salaryRange: formatAdzunaSalary(item.salary_min, item.salary_max),
      postedAtMs: parseTimestampMs(item.created),
      source: "Adzuna",
      sourceUrl,
      tags,
      rawDescription: stripHtmlToText(String(item.description ?? "")),
    });
  }
  return out;
}

async function fetchJooble(q = "", location = ""): Promise<RawParsedJob[]> {
  const joobleKey = process.env.JOOBLE_KEY?.trim();
  if (!joobleKey) {
    return [];
  }

  const place = extractArbeitsagenturPlace(location);
  const url = `https://jooble.org/api/${encodeURIComponent(joobleKey)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SOURCE_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": USER_AGENT,
      },
      body: JSON.stringify({
        keywords: q.trim() || "software developer",
        location: place || location.trim() || "Germany",
        page: "1",
        resultonpage: "50",
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`Jooble HTTP ${res.status}`);
    }

    const body = (await res.json()) as {
      jobs?: Record<string, unknown>[];
    };
    const items = Array.isArray(body?.jobs) ? body.jobs : [];
    const out: RawParsedJob[] = [];

    for (const item of items.slice(0, MAX_JOBS_PER_SOURCE)) {
      const title = stripHtmlToText(String(item.title ?? ""));
      const company =
        stripHtmlToText(String(item.company ?? "")) ||
        stripHtmlToText(String(item.source ?? ""));
      const sourceUrl = firstValidHttpsUrl([item.link]);
      if (!sourceUrl || !title || !company) continue;

      const jobLocation =
        stripHtmlToText(String(item.location ?? "")) || "Germany";
      const salary = stripHtmlToText(String(item.salary ?? ""));

      out.push({
        id: `jooble-${String(item.id ?? out.length)}`,
        title,
        company,
        location: jobLocation,
        workMode: inferWorkMode(title, jobLocation, false),
        employmentType: inferEmploymentType(String(item.type ?? ""), title),
        experienceLevel: inferExperienceLevel("", title, []),
        team: inferTeam("", title, []),
        salaryRange: salary || "Not provided by company",
        postedAtMs: parseTimestampMs(item.updated),
        source: "Jooble",
        sourceUrl,
        tags: [],
        rawDescription: stripHtmlToText(String(item.snippet ?? "")),
      });
    }
    return out;
  } finally {
    clearTimeout(timer);
  }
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

function matchesWordBoundaryTerm(haystackLower: string, term: string): boolean {
  const clean = term.trim();
  if (!clean) return false;
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const startBoundary = /^[a-z0-9]/i.test(clean) ? "\\b" : "(?<![a-z0-9])";
  const endBoundary = /[a-z0-9]$/i.test(clean) ? "\\b" : "(?![a-z0-9])";
  return new RegExp(`${startBoundary}${escaped}${endBoundary}`, "i").test(
    haystackLower
  );
}

function matchesLocationToken(haystackLower: string, token: string): boolean {
  const cleanToken = token.trim();
  if (!cleanToken) return false;
  if (
    cleanToken === "india" &&
    /\b(indianapolis|indiana)\b/i.test(haystackLower) &&
    !/\bindia\b/i.test(haystackLower)
  ) {
    return false;
  }
  return matchesWordBoundaryTerm(haystackLower, cleanToken);
}

interface GeoLookupIndex {
  countryByLower: Map<string, { name: string; isoCode: string }>;
  countryNameByCode: Map<string, string>;
  stateByCodeKey: Map<string, { name: string; isoCode: string }>;
  statesByLower: Map<string, { name: string; isoCode: string; countryCode: string }[]>;
  citiesByLower: Map<string, { name: string; stateCode: string; countryCode: string }[]>;
}

let geoLookupCache: GeoLookupIndex | null = null;

function getGeoLookupIndex(): GeoLookupIndex {
  if (geoLookupCache) return geoLookupCache;

  const countryByLower = new Map<string, { name: string; isoCode: string }>();
  const countryNameByCode = new Map<string, string>();
  for (const c of Country.getAllCountries()) {
    countryNameByCode.set(c.isoCode, c.name);
    countryByLower.set(c.name.toLowerCase(), { name: c.name, isoCode: c.isoCode });
    countryByLower.set(c.isoCode.toLowerCase(), { name: c.name, isoCode: c.isoCode });
  }

  const stateByCodeKey = new Map<string, { name: string; isoCode: string }>();
  const statesByLower = new Map<
    string,
    { name: string; isoCode: string; countryCode: string }[]
  >();
  for (const s of State.getAllStates()) {
    stateByCodeKey.set(`${s.countryCode}:${s.isoCode}`, {
      name: s.name,
      isoCode: s.isoCode,
    });
    const key = s.name.toLowerCase();
    const list = statesByLower.get(key) ?? [];
    list.push({ name: s.name, isoCode: s.isoCode, countryCode: s.countryCode });
    statesByLower.set(key, list);
  }

  const citiesByLower = new Map<
    string,
    { name: string; stateCode: string; countryCode: string }[]
  >();
  for (const city of City.getAllCities()) {
    const key = city.name.toLowerCase();
    const list = citiesByLower.get(key) ?? [];
    list.push({
      name: city.name,
      stateCode: city.stateCode,
      countryCode: city.countryCode,
    });
    citiesByLower.set(key, list);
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

function addAreaGroupAliases(target: Set<string>, token: string): void {
  const direct = LOCATION_ALIAS_TO_GROUP.get(token);
  if (direct) {
    for (const a of direct) target.add(a);
    return;
  }
  for (const [key, group] of Object.entries(LOCATION_AREA_GROUPS)) {
    if (
      token.includes(key) ||
      group.some((g) => g.length > 3 && token.includes(g))
    ) {
      for (const a of group) target.add(a);
    }
  }
}

const STATE_COUNTRY_ALIASES: Record<
  string,
  { kind: "state" | "country"; aliases: string[] }
> = {
  saxony: { kind: "state", aliases: ["saxony", "sachsen"] },
  sachsen: { kind: "state", aliases: ["sachsen", "saxony"] },
  bavaria: { kind: "state", aliases: ["bavaria", "bayern"] },
  bayern: { kind: "state", aliases: ["bayern", "bavaria"] },
  hesse: { kind: "state", aliases: ["hesse", "hessen"] },
  hessen: { kind: "state", aliases: ["hessen", "hesse"] },
  thuringia: { kind: "state", aliases: ["thuringia", "thüringen"] },
  "lower saxony": {
    kind: "state",
    aliases: ["lower saxony", "niedersachsen"],
  },
  "north rhine-westphalia": {
    kind: "state",
    aliases: ["north rhine-westphalia", "nordrhein-westfalen"],
  },
  deutschland: {
    kind: "country",
    aliases: ["deutschland", "germany", "de"],
  },
  germany: {
    kind: "country",
    aliases: ["germany", "deutschland", "de"],
  },
};

interface ResolvedLocationParts {
  rawQuery: string;
  cities: string[];
  states: string[];
  countries: string[];
  unknownTokens: string[];
  areaAliases: string[];
}

function resolveLocationParts(locationQuery: string): ResolvedLocationParts {
  const qLower = locationQuery.trim().toLowerCase();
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

    const aliasEntry = STATE_COUNTRY_ALIASES[clean];
    if (aliasEntry) {
      matchedGeo = true;
      const target = aliasEntry.kind === "country" ? countries : states;
      for (const a of aliasEntry.aliases) target.add(a);
    }

    if (geo.citiesByLower.has(clean)) {
      matchedGeo = true;
      cities.add(clean);
    }

    const stateMatches = geo.statesByLower.get(clean);
    if (stateMatches && stateMatches.length > 0) {
      matchedGeo = true;
      states.add(clean);
      for (const st of stateMatches) {
        states.add(st.name.toLowerCase());
        if (st.isoCode.length >= 2) states.add(st.isoCode.toLowerCase());
      }
    }

    const countryMatch = geo.countryByLower.get(clean);
    if (countryMatch) {
      matchedGeo = true;
      countries.add(clean);
      countries.add(countryMatch.name.toLowerCase());
      const isoLower = countryMatch.isoCode.toLowerCase();
      if (isoLower !== "in") {
        countries.add(isoLower);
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

  for (const city of cities) {
    addAreaGroupAliases(areaAliases, city);
    const cityEntries = geo.citiesByLower.get(city) ?? [];
    const countryFiltered =
      countries.size > 0
        ? cityEntries.filter((entry) => {
            const codeLower = entry.countryCode.toLowerCase();
            const nameLower =
              geo.countryNameByCode.get(entry.countryCode)?.toLowerCase() ?? "";
            return countries.has(codeLower) || (nameLower && countries.has(nameLower));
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
      const aliasEntry = STATE_COUNTRY_ALIASES[stateLower];
      if (aliasEntry && aliasEntry.kind === "state") {
        for (const a of aliasEntry.aliases) states.add(a);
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
  parts: ResolvedLocationParts,
  includeRemote: boolean
): number | null {
  if (!parts.rawQuery) return 0;
  const locLower = job.location.toLowerCase();

  if (matchesLocationToken(locLower, parts.rawQuery)) {
    return 10;
  }

  for (const city of parts.cities) {
    if (locLower.includes(`greater ${city} area`)) {
      return 9;
    }
    if (matchesLocationToken(locLower, city)) {
      return 10;
    }
  }

  for (const tok of parts.unknownTokens) {
    if (matchesLocationToken(locLower, tok)) {
      return 9;
    }
  }

  for (const state of parts.states) {
    if (matchesLocationToken(locLower, state)) {
      return 8;
    }
  }

  for (const alias of parts.areaAliases) {
    if (alias !== parts.rawQuery && matchesLocationToken(locLower, alias)) {
      return 6;
    }
  }

  if (
    parts.cities.length === 0 &&
    parts.states.length === 0 &&
    parts.unknownTokens.length === 0
  ) {
    for (const country of parts.countries) {
      if (matchesLocationToken(locLower, country)) {
        return 5;
      }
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

function parseMultiFilterValues(raw: string | string[] | undefined): string[] {
  if (!raw) return [];
  const items = Array.isArray(raw) ? raw : raw.split(",");
  return Array.from(
    new Set(
      items
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s.length > 0 && s !== "all" && s !== "any")
    )
  );
}

function matchesSingleExperience(combined: string, exp: string): boolean {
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

function matchesExperience(job: JobListing, experience: string): boolean {
  const values = parseMultiFilterValues(experience);
  if (values.length === 0) return true;
  const combined = `${job.experienceLevel} ${job.title}`.toLowerCase();
  return values.some((exp) => matchesSingleExperience(combined, exp));
}

function matchesSingleEmploymentType(val: string, emp: string): boolean {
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

function matchesEmploymentType(job: JobListing, employmentType: string): boolean {
  const values = parseMultiFilterValues(employmentType);
  if (values.length === 0) return true;
  const val = job.employmentType.toLowerCase();
  return values.some((emp) => matchesSingleEmploymentType(val, emp));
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

function withFreshPostedAgo(
  job: JobListing,
  postedAtMs: number | null,
  nowMs: number
): JobListing {
  const postedAgo = formatPostedAgo(postedAtMs, nowMs);
  if (postedAgo === job.postedAgo) return job;
  return {
    ...job,
    postedAgo,
    highlights: job.highlights.map((h) =>
      h.label === "Posted"
        ? { label: "Posted", value: `${postedAgo} · ${job.source}` }
        : h
    ),
  };
}

const GENERIC_ROLE_TOKENS = new Set([
  "engineer",
  "engineering",
  "developer",
  "developing",
  "programmer",
  "designer",
  "manager",
  "lead",
  "architect",
  "specialist",
  "analyst",
  "consultant",
  "coordinator",
  "intern",
  "internship",
  "senior",
  "junior",
  "staff",
  "principal",
  "mid",
]);

const QUERY_SYNONYMS: Record<string, string[]> = {
  developer: ["engineer", "swe", "programmer", "entwickler", "software engineer"],
  dev: ["developer", "engineer", "swe", "entwickler"],
  engineer: ["developer", "swe", "programmer", "entwickler"],
  swe: ["software engineer", "software developer", "developer", "engineer"],
  programmer: ["developer", "engineer", "coder"],
  frontend: ["front-end", "front end", "ui engineer", "react", "ui"],
  "front-end": ["frontend", "front end", "ui engineer", "react"],
  backend: ["back-end", "back end", "server-side"],
  "back-end": ["backend", "back end"],
  fullstack: ["full-stack", "full stack"],
  "full-stack": ["fullstack", "full stack"],
  devops: ["sre", "site reliability", "platform engineer", "infrastructure"],
  sre: ["devops", "site reliability", "platform engineer"],
  ml: ["machine learning", "ai", "data scientist"],
  ai: ["artificial intelligence", "machine learning", "ml"],
  qa: ["quality assurance", "test engineer", "sdet", "testing"],
  pm: ["product manager", "project manager"],
  ux: ["user experience", "product designer", "ui/ux"],
  ui: ["user interface", "frontend", "ui/ux"],
  ios: ["swift", "mobile"],
  android: ["kotlin", "mobile"],
  mobile: ["ios", "android", "react native", "flutter"],
  intern: ["internship", "working student", "werkstudent", "trainee"],
  internship: ["intern", "working student", "werkstudent"],
};

function expandQuerySynonyms(
  queryTokens: string[],
  qLower: string
): { synonym: string; sourceToken: string }[] {
  const exactSet = new Set(queryTokens);
  const seen = new Set<string>();
  const out: { synonym: string; sourceToken: string }[] = [];

  for (const token of queryTokens) {
    const syns = QUERY_SYNONYMS[token];
    if (!syns) continue;
    for (const syn of syns) {
      if (exactSet.has(syn) || seen.has(syn)) continue;
      seen.add(syn);
      out.push({ synonym: syn, sourceToken: token });
    }
  }

  if (qLower.includes("front end") && !exactSet.has("frontend") && !seen.has("frontend")) {
    seen.add("frontend");
    out.push({ synonym: "frontend", sourceToken: "front" });
    if (!seen.has("front-end")) {
      seen.add("front-end");
      out.push({ synonym: "front-end", sourceToken: "front" });
    }
  }
  if (qLower.includes("full stack") && !exactSet.has("fullstack") && !seen.has("fullstack")) {
    seen.add("fullstack");
    out.push({ synonym: "fullstack", sourceToken: "full" });
    if (!seen.has("full-stack")) {
      seen.add("full-stack");
      out.push({ synonym: "full-stack", sourceToken: "full" });
    }
  }

  return out;
}

function matchesQueryTerm(haystackLower: string, term: string): boolean {
  return matchesWordBoundaryTerm(haystackLower, term);
}

function rankAndFilterJobs(
  finalized: FinalizedJob[],
  filters: NormalizedPipelineFilters,
  nowMs: number
): { jobs: JobListing[]; total: number } {
  const modeValues = parseMultiFilterValues(filters.workMode);
  const locLower = filters.location.trim().toLowerCase();
  const locParts = resolveLocationParts(locLower);
  const sourceLower = filters.source.trim().toLowerCase();
  const filterBySource = sourceLower !== "" && sourceLower !== "all";

  const filtered: { item: FinalizedJob; locationBoost: number }[] = [];
  for (const item of finalized) {
    const { job, postedAtMs, salaryNumeric } = item;
    if (
      modeValues.length > 0 &&
      !modeValues.includes(job.workMode.toLowerCase())
    ) {
      continue;
    }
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
      locParts,
      filters.includeRemote
    );
    if (locBoost === null) continue;
    filtered.push({ item, locationBoost: locBoost });
  }

  const qLower = filters.q.trim().toLowerCase();
  const queryTokens = Array.from(new Set(tokenize(qLower)));
  const sortMode = filters.sort.trim().toLowerCase() || "newest";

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
        if (b.item.postedAtMs !== a.item.postedAtMs) {
          return b.item.postedAtMs - a.item.postedAtMs;
        }
        if (b.locationBoost !== a.locationBoost) {
          return b.locationBoost - a.locationBoost;
        }
      }
      if (a.item.postedAtMs) return -1;
      if (b.item.postedAtMs) return 1;
      if (b.locationBoost !== a.locationBoost) {
        return b.locationBoost - a.locationBoost;
      }
      return a.item.job.title.localeCompare(b.item.job.title);
    });
    return {
      jobs: sorted
        .slice(0, filters.limit)
        .map((s) => withFreshPostedAgo(s.item.job, s.item.postedAtMs, nowMs)),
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
  const synonymTerms = expandQuerySynonyms(queryTokens, qLower);
  const specialtyTokens = queryTokens.filter(
    (t) => !GENERIC_ROLE_TOKENS.has(t)
  );
  const specialtySet = new Set(specialtyTokens);
  const specialtyCheckTerms =
    specialtyTokens.length > 0
      ? [
          ...specialtyTokens,
          ...synonymTerms
            .filter((s) => specialtySet.has(s.sourceToken))
            .map((s) => s.synonym),
        ]
      : [];
  const genericCheckTerms =
    specialtyTokens.length === 0
      ? [...queryTokens, ...synonymTerms.map((s) => s.synonym)]
      : [];

  const scored: ScoredJob[] = [];
  for (let i = 0; i < filtered.length; i += 1) {
    const { item, locationBoost } = filtered[i];
    const { job, postedAtMs, salaryNumeric } = item;
    const fields = docTexts[i];

    if (specialtyCheckTerms.length > 0) {
      const matchesSpecialty = specialtyCheckTerms.some(
        (term) =>
          matchesQueryTerm(fields.title, term) ||
          matchesQueryTerm(fields.tags, term) ||
          matchesQueryTerm(fields.summary, term)
      );
      if (!matchesSpecialty) continue;
    } else if (genericCheckTerms.length > 0) {
      const matchesGenericInTitleOrTags = genericCheckTerms.some(
        (term) =>
          matchesQueryTerm(fields.title, term) ||
          matchesQueryTerm(fields.tags, term)
      );
      if (!matchesGenericInTitleOrTags) continue;
    }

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

    for (const { synonym, sourceToken } of synonymTerms) {
      const weight = (idf.get(sourceToken) ?? 1) * 0.6;
      if (matchesQueryTerm(fields.title, synonym)) relevance += 4.0 * weight;
      if (matchesQueryTerm(fields.tags, synonym)) relevance += 3.0 * weight;
      if (matchesQueryTerm(fields.summary, synonym)) relevance += 1.2 * weight;
      if (matchesQueryTerm(fields.desc, synonym)) relevance += 1.0 * weight;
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
    jobs: scored
      .slice(0, filters.limit)
      .map((s) => withFreshPostedAgo(s.job, s.postedAtMs, nowMs)),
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
    { name: "We Work Remotely", promise: fetchWeWorkRemotely() },
    { name: "Working Nomads", promise: fetchWorkingNomads() },
    { name: "GermanTechJobs", promise: fetchGermanTechJobs() },
    { name: "DevITjobs", promise: fetchDevITJobs() },
    { name: "Arbeitsagentur", promise: fetchArbeitsagentur("", "") },
    ...(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY
      ? [{ name: "Adzuna", promise: fetchAdzuna("", "") }]
      : []),
    ...(process.env.JOOBLE_KEY
      ? [{ name: "Jooble", promise: fetchJooble("", "") }]
      : []),
    ...GREENHOUSE_BOARDS.map((slug) => ({
      name: `Greenhouse (${slug})`,
      promise: fetchGreenhouseBoard(slug),
    })),
    ...ASHBY_BOARDS.map((slug) => ({
      name: `Ashby (${slug})`,
      promise: fetchAshbyBoard(slug),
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

async function getOrFetchTargetedJobs(
  q: string,
  location: string,
  nowMs: number
): Promise<TargetedCacheEntry> {
  const key = `${q.toLowerCase()}::${location.toLowerCase()}`;
  const cached = targetedCache.get(key);
  if (cached && cached.expiresAt > nowMs) {
    return cached;
  }

  const tasks: { name: string; promise: Promise<RawParsedJob[]> }[] = [];
  if (q) {
    tasks.push({ name: "Remotive (search)", promise: fetchRemotive(q) });
  }
  if (location) {
    tasks.push({ name: "The Muse (location)", promise: fetchTheMuse(location) });
  }
  if (q || location) {
    tasks.push({
      name: "Arbeitsagentur (targeted)",
      promise: fetchArbeitsagentur(q, location),
    });
    if (process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY) {
      tasks.push({
        name: "Adzuna (targeted)",
        promise: fetchAdzuna(q, location),
      });
    }
    if (process.env.JOOBLE_KEY) {
      tasks.push({
        name: "Jooble (targeted)",
        promise: fetchJooble(q, location),
      });
    }
  }

  const settled = await Promise.allSettled(tasks.map((t) => t.promise));
  const sourcesQueried: string[] = [];
  const rawJobs: RawParsedJob[] = [];

  settled.forEach((res, idx) => {
    if (res.status === "fulfilled" && res.value.length > 0) {
      sourcesQueried.push(tasks[idx].name);
      rawJobs.push(...res.value);
    }
  });

  const deduped = dedupeRawJobs(rawJobs);
  const finalized = deduped.map((raw) => finalizeJob(raw, nowMs));
  const entry: TargetedCacheEntry = {
    expiresAt: nowMs + CORPUS_CACHE_TTL_MS,
    finalized,
    sources_queried: sourcesQueried,
  };

  if (targetedCache.size >= MAX_TARGETED_CACHE_ENTRIES) {
    const oldestKey = targetedCache.keys().next().value;
    if (oldestKey) targetedCache.delete(oldestKey);
  }
  targetedCache.set(key, entry);

  return entry;
}

function mergeFinalizedJobs(
  base: FinalizedJob[],
  extra: FinalizedJob[]
): FinalizedJob[] {
  if (extra.length === 0) return base;
  const seenUrls = new Set<string>();
  const seenKeys = new Set<string>();
  const out: FinalizedJob[] = [];

  for (const item of [...extra, ...base]) {
    const urlKey = (item.job.sourceUrl ?? "").trim().toLowerCase();
    const titleCompanyKey = `${item.job.title.trim().toLowerCase()}::${item.job.company
      .trim()
      .toLowerCase()}`;
    if ((urlKey && seenUrls.has(urlKey)) || seenKeys.has(titleCompanyKey)) {
      continue;
    }
    if (urlKey) seenUrls.add(urlKey);
    seenKeys.add(titleCompanyKey);
    out.push(item);
  }
  return out;
}

type NormalizedPipelineFilters = {
  q: string;
  workMode: string;
  location: string;
  includeRemote: boolean;
  datePosted: string;
  experience: string;
  employmentType: string;
  salaryOnly: boolean;
  source: string;
  sort: string;
  limit: number;
};

function normalizePipelineMultiFilter(
  raw: string | string[] | undefined,
  fallback: string
): string {
  const values = parseMultiFilterValues(raw);
  return values.length > 0 ? values.join(",") : fallback;
}

function computeRelaxedSuggestions(
  finalized: FinalizedJob[],
  filters: NormalizedPipelineFilters,
  nowMs: number
): RelaxedSuggestion[] {
  const candidates: {
    label: string;
    filterKey: string;
    filterValue: string;
    patch: Partial<NormalizedPipelineFilters>;
  }[] = [];

  if (parseMultiFilterValues(filters.employmentType).length > 0) {
    candidates.push({
      label: "Include All Job Types",
      filterKey: "employment_type",
      filterValue: "all",
      patch: { employmentType: "all" },
    });
  }

  const dateLower = filters.datePosted.toLowerCase();
  if (dateLower !== "any" && dateLower !== "all") {
    if (dateLower === "24h" || dateLower === "1d") {
      candidates.push({
        label: "Expand to Past 7 days",
        filterKey: "date_posted",
        filterValue: "7d",
        patch: { datePosted: "7d" },
      });
    } else if (dateLower === "7d" || dateLower === "week") {
      candidates.push({
        label: "Expand to Past 30 days",
        filterKey: "date_posted",
        filterValue: "30d",
        patch: { datePosted: "30d" },
      });
    }
    candidates.push({
      label: "Include All Dates",
      filterKey: "date_posted",
      filterValue: "any",
      patch: { datePosted: "any" },
    });
  }

  if (parseMultiFilterValues(filters.experience).length > 0) {
    candidates.push({
      label: "Include All Experience Levels",
      filterKey: "experience",
      filterValue: "all",
      patch: { experience: "all" },
    });
  }

  if (parseMultiFilterValues(filters.workMode).length > 0) {
    candidates.push({
      label: "Include All Work Modes",
      filterKey: "work_mode",
      filterValue: "All",
      patch: { workMode: "All" },
    });
  }

  if (!filters.includeRemote) {
    candidates.push({
      label: "Include Worldwide Remote",
      filterKey: "include_remote",
      filterValue: "true",
      patch: { includeRemote: true },
    });
  }

  if (filters.salaryOnly) {
    candidates.push({
      label: "Include Unlisted Salaries",
      filterKey: "salary_only",
      filterValue: "false",
      patch: { salaryOnly: false },
    });
  }

  if (filters.source.toLowerCase() !== "all") {
    candidates.push({
      label: "Include All Sources",
      filterKey: "source",
      filterValue: "all",
      patch: { source: "all" },
    });
  }

  const suggestions: RelaxedSuggestion[] = [];
  for (const cand of candidates) {
    const relaxed = rankAndFilterJobs(
      finalized,
      { ...filters, ...cand.patch, limit: 1 },
      nowMs
    );
    if (relaxed.total > 0) {
      suggestions.push({
        label: cand.label,
        filterKey: cand.filterKey,
        filterValue: cand.filterValue,
        count: relaxed.total,
      });
    }
  }

  return suggestions.sort((a, b) => b.count - a.count).slice(0, 5);
}

export async function runMultiSourceJobPipeline(
  filtersOrQ?: JobPipelineFilters | string,
  workModeArg?: string
): Promise<JobPipelineResult> {
  const rawFilters: JobPipelineFilters =
    typeof filtersOrQ === "string"
      ? { q: filtersOrQ, workMode: workModeArg }
      : filtersOrQ ?? {};

  const locationTrimmed = (rawFilters.location ?? "").trim();
  const locationLower = locationTrimmed.toLowerCase();
  const isRemoteLocationQuery =
    locationLower === "remote" ||
    locationLower === "anywhere" ||
    locationLower === "worldwide";
  const defaultIncludeRemote = !locationTrimmed || isRemoteLocationQuery;

  const normalizedFilters: NormalizedPipelineFilters = {
    q: (rawFilters.q ?? "").trim(),
    workMode: normalizePipelineMultiFilter(rawFilters.workMode, "All"),
    location: locationTrimmed,
    includeRemote: rawFilters.includeRemote ?? defaultIncludeRemote,
    datePosted: (rawFilters.datePosted ?? "any").trim() || "any",
    experience: normalizePipelineMultiFilter(rawFilters.experience, "all"),
    employmentType: normalizePipelineMultiFilter(
      rawFilters.employmentType,
      "all"
    ),
    salaryOnly: Boolean(rawFilters.salaryOnly),
    source: (rawFilters.source ?? "all").trim() || "all",
    sort: (rawFilters.sort ?? "newest").trim() || "newest",
    limit: Math.min(
      MAX_RETURNED_JOBS,
      Math.max(1, Number(rawFilters.limit) || MAX_RETURNED_JOBS)
    ),
  };

  const nowMs = Date.now();
  const [corpus, targeted] = await Promise.all([
    getOrBuildCorpus(nowMs),
    normalizedFilters.q || normalizedFilters.location
      ? getOrFetchTargetedJobs(
          normalizedFilters.q,
          normalizedFilters.location,
          nowMs
        )
      : Promise.resolve(null),
  ]);

  const combinedFinalized = targeted
    ? mergeFinalizedJobs(corpus.finalized, targeted.finalized)
    : corpus.finalized;
  const combinedSources = targeted
    ? Array.from(
        new Set([...corpus.sources_queried, ...targeted.sources_queried])
      )
    : corpus.sources_queried;
  const combinedLocations =
    targeted && targeted.finalized.length > 0
      ? computeLocationFacets(combinedFinalized)
      : corpus.locations;

  const ranked = rankAndFilterJobs(combinedFinalized, normalizedFilters, nowMs);
  const relaxedSuggestions =
    ranked.total === 0
      ? computeRelaxedSuggestions(combinedFinalized, normalizedFilters, nowMs)
      : undefined;

  return {
    jobs: ranked.jobs,
    total: ranked.total,
    total_corpus: combinedFinalized.length,
    locations: combinedLocations,
    sources_queried: combinedSources,
    pipeline: "multi-source-nlp",
    fetched_at: corpus.fetched_at,
    ...(relaxedSuggestions && relaxedSuggestions.length > 0
      ? { relaxed_suggestions: relaxedSuggestions }
      : {}),
  };
}
