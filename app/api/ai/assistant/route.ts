import { NextResponse } from "next/server";
import { getDefaultModelForProvider } from "@/lib/ai-providers";
import {
  clampInputText,
  generateStructuredJsonWithProvider,
} from "@/lib/ai-server";
import { hydrateLiveJobDetail } from "@/lib/job-detail-hydrator";
import { runMultiSourceJobPipeline } from "@/lib/job-pipeline";
import {
  checkAndConsumeRateLimit,
  getClientIdentifier,
} from "@/lib/rate-limit";
import type { ProviderId } from "@/types/job-pilot";

type AssistantIntent =
  | "find_jobs"
  | "job_detail"
  | "tailor_resume"
  | "fill_profile"
  | "interview_prep"
  | "resume_builder"
  | "ats_scan"
  | "career_advice"
  | "general_chat";

type AssistantActionIcon =
  | "search"
  | "user"
  | "mic"
  | "file"
  | "scan"
  | "briefcase"
  | "sparkles";

type ExperienceLevel = "Junior" | "Mid-level" | "Senior" | "Lead / Staff";
type WorkPreference = "Remote" | "Hybrid" | "On-site" | "Any";

type SuggestedAction = {
  label: string;
  description: string;
  href: string;
  icon: AssistantActionIcon;
  primary?: boolean;
};

type ProfileSuggestions = {
  fullName?: string;
  headline?: string;
  location?: string;
  targetRole?: string;
  experienceLevel?: ExperienceLevel;
  workPreference?: WorkPreference;
  summary?: string;
  skillsToAdd?: string[];
  portfolioUrl?: string;
  githubUrl?: string;
  linkedinUrl?: string;
};

type JobSearchParams = {
  query: string;
  location?: string;
  remoteOnly?: boolean;
};

type InlineJobCard = {
  id: string;
  title: string;
  company: string;
  location: string;
  workMode: string;
  salaryRange: string;
  postedAgo: string;
  source: string;
  sourceUrl?: string;
  tags: string[];
  summary?: string;
};

type ActiveJobInput = {
  id?: string;
  title: string;
  company: string;
  location?: string;
  workMode?: string;
  salaryRange?: string;
  postedAgo?: string;
  source?: string;
  sourceUrl?: string;
  tags?: string[];
  summary?: string;
  fullDescription?: string;
  responsibilities?: string[];
  requirements?: string[];
  benefits?: string[];
  translatedFrom?: string;
};

type JobDetailCard = {
  id: string;
  title: string;
  company: string;
  location: string;
  workMode: string;
  salaryRange: string;
  postedAgo: string;
  source: string;
  sourceUrl?: string;
  tags: string[];
  fullDescription: string;
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
  translatedFrom?: string;
};

type GeneratedResumeResult = {
  templateName: string;
  templateReason: string;
  tailoredResume: string;
  coverLetter: string;
  targetRole: string;
  targetCompany: string;
};

type RawAssistantPayload = {
  reply?: unknown;
  intent?: unknown;
  suggestedActions?: unknown;
  followUpPrompts?: unknown;
  profileSuggestions?: unknown;
  jobSearch?: unknown;
  selectedJobIndex?: unknown;
  showUploadResumeCta?: unknown;
};

type RawGeneratedResumePayload = {
  templateName?: unknown;
  templateReason?: unknown;
  tailoredResume?: unknown;
  coverLetter?: unknown;
};

type AssistantHistoryEntry = {
  role?: unknown;
  content?: unknown;
};

type AssistantStats = {
  appliedCount?: unknown;
  historyCount?: unknown;
  profileCompleteness?: unknown;
};

const ALLOWED_INTENTS: readonly AssistantIntent[] = [
  "find_jobs",
  "job_detail",
  "tailor_resume",
  "fill_profile",
  "interview_prep",
  "resume_builder",
  "ats_scan",
  "career_advice",
  "general_chat",
];

const ATS_TEMPLATES = [
  "Classic Chronological ATS",
  "Modern Tech ATS",
  "Graduate / Entry ATS",
  "FAANG Single-Column",
  "Executive Impact",
  "Remote-First Async",
] as const;

const VALID_ICONS: readonly AssistantActionIcon[] = [
  "search",
  "user",
  "mic",
  "file",
  "scan",
  "briefcase",
  "sparkles",
];

const ALLOWED_INTERNAL_PATHS = new Set([
  "/",
  "/ai",
  "/jobs",
  "/profile",
  "/interview-prep",
  "/resume-builder",
  "/ats-scanner",
  "/applied",
  "/history",
  "/settings",
]);

function resolveProviderUsed(
  modelUsed: string,
  fallbackProvider: ProviderId
): ProviderId {
  if (modelUsed.startsWith("groq")) return "groq";
  if (modelUsed.startsWith("gemini")) return "gemini";
  return fallbackProvider;
}

function sanitizeLine(value: unknown, maxChars = 200): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\r\n]+/g, " ").trim().slice(0, maxChars).trim();
}

function sanitizeMultiline(value: unknown, maxChars = 2500): string {
  if (typeof value !== "string") return "";
  return value.replace(/\r\n?/g, "\n").trim().slice(0, maxChars).trim();
}

function sanitizeStringArray(
  value: unknown,
  maxItems = 10,
  maxItemChars = 140
): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const entry of value) {
    const cleaned = sanitizeLine(entry, maxItemChars);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= maxItems) break;
  }
  return out;
}

function sanitizeExternalUrl(value: unknown, maxChars = 300): string | undefined {
  const raw = sanitizeLine(value, maxChars);
  if (!raw || /\s/.test(raw)) return undefined;
  const lower = raw.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("vbscript:")
  ) {
    return undefined;
  }
  const withScheme = /^https?:\/\//i.test(raw)
    ? raw
    : /^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(raw)
      ? `https://${raw}`
      : "";
  if (!withScheme) return undefined;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

function sanitizeInternalHref(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 300) return null;
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
  if (/[\u0000-\u001f\u007f\\]/.test(trimmed)) return null;

  const lower = trimmed.toLowerCase();
  if (
    lower.includes("javascript:") ||
    lower.includes("data:") ||
    lower.includes("vbscript:") ||
    lower.includes("http:") ||
    lower.includes("https:")
  ) {
    return null;
  }

  try {
    const parsed = new URL(trimmed, "https://jobpilot.local");
    if (parsed.origin !== "https://jobpilot.local") return null;
    if (!ALLOWED_INTERNAL_PATHS.has(parsed.pathname)) return null;

    if (parsed.pathname === "/jobs") {
      const q = parsed.searchParams.get("q")?.trim();
      if (q) {
        const cleanParams = new URLSearchParams();
        cleanParams.set("q", q.slice(0, 120));
        return `/jobs?${cleanParams.toString()}`;
      }
      return "/jobs";
    }

    return parsed.pathname;
  } catch {
    return null;
  }
}

function inferIconForHref(href: string): AssistantActionIcon {
  if (href.startsWith("/jobs")) return "search";
  if (href.startsWith("/profile")) return "user";
  if (href.startsWith("/interview-prep")) return "mic";
  if (href.startsWith("/resume-builder")) return "file";
  if (href.startsWith("/ats-scanner")) return "scan";
  if (href.startsWith("/applied")) return "briefcase";
  return "sparkles";
}

function normalizeIntent(value: unknown): AssistantIntent {
  if (
    typeof value === "string" &&
    ALLOWED_INTENTS.includes(value as AssistantIntent)
  ) {
    return value as AssistantIntent;
  }
  return "general_chat";
}

function normalizeIcon(
  value: unknown,
  href: string
): AssistantActionIcon {
  if (
    typeof value === "string" &&
    VALID_ICONS.includes(value as AssistantActionIcon)
  ) {
    return value as AssistantActionIcon;
  }
  return inferIconForHref(href);
}

function normalizeOptionalExperienceLevel(
  value: unknown
): ExperienceLevel | undefined {
  const raw = sanitizeLine(value, 60).toLowerCase();
  if (!raw) return undefined;
  if (
    raw === "lead / staff" ||
    raw.includes("lead") ||
    raw.includes("staff") ||
    raw.includes("principal")
  ) {
    return "Lead / Staff";
  }
  if (raw === "senior" || raw.includes("senior")) return "Senior";
  if (raw === "mid-level" || raw === "mid" || raw.includes("mid")) {
    return "Mid-level";
  }
  if (
    raw === "junior" ||
    raw.includes("junior") ||
    raw.includes("entry") ||
    raw.includes("intern")
  ) {
    return "Junior";
  }
  return undefined;
}

function normalizeOptionalWorkPreference(
  value: unknown
): WorkPreference | undefined {
  const raw = sanitizeLine(value, 60).toLowerCase();
  if (!raw) return undefined;
  if (raw === "remote" || raw.includes("remote")) return "Remote";
  if (raw === "hybrid" || raw.includes("hybrid")) return "Hybrid";
  if (
    raw === "on-site" ||
    raw === "onsite" ||
    raw.includes("on-site") ||
    raw.includes("onsite")
  ) {
    return "On-site";
  }
  if (raw === "any") return "Any";
  return undefined;
}

function sanitizeSuggestedActions(
  raw: unknown,
  intent: AssistantIntent
): SuggestedAction[] {
  if (intent === "general_chat") {
    return [];
  }

  const out: SuggestedAction[] = [];
  const seenHrefs = new Set<string>();

  let hasPrimary = false;
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const rec = item as Record<string, unknown>;
      const href = sanitizeInternalHref(rec.href);
      const label = sanitizeLine(rec.label, 80);
      const description = sanitizeLine(rec.description, 160);
      if (!href || !label) continue;
      if (seenHrefs.has(href)) continue;
      seenHrefs.add(href);

      const action: SuggestedAction = {
        label,
        description: description || `Open ${label}`,
        href,
        icon: normalizeIcon(rec.icon, href),
      };
      if (rec.primary === true && !hasPrimary) {
        action.primary = true;
        hasPrimary = true;
      }
      out.push(action);
      if (out.length >= 4) break;
    }
  }

  if (out.length === 0) {
    const fallbackByIntent: Record<
      Exclude<AssistantIntent, "general_chat">,
      SuggestedAction
    > = {
      find_jobs: {
        label: "Browse Matching Jobs",
        description: "Search live listings matched to your target role",
        href: "/jobs",
        icon: "search",
        primary: true,
      },
      job_detail: {
        label: "Open Resume Builder",
        description: "Tailor your ATS resume and cover letter for this role",
        href: "/resume-builder",
        icon: "file",
        primary: true,
      },
      tailor_resume: {
        label: "Open Resume Builder",
        description: "Edit and export your tailored resume in the studio",
        href: "/resume-builder",
        icon: "file",
        primary: true,
      },
      fill_profile: {
        label: "Complete Your Profile",
        description: "Import a resume or edit your career details",
        href: "/profile",
        icon: "user",
        primary: true,
      },
      interview_prep: {
        label: "Start Interview Prep",
        description: "Practice with the AI mock interviewer & MCQ quiz",
        href: "/interview-prep",
        icon: "mic",
        primary: true,
      },
      resume_builder: {
        label: "Open Resume Builder",
        description: "Generate a tailored ATS resume and cover letter",
        href: "/resume-builder",
        icon: "file",
        primary: true,
      },
      ats_scan: {
        label: "Run ATS Scanner",
        description: "Check resume keyword coverage against a job description",
        href: "/ats-scanner",
        icon: "scan",
        primary: true,
      },
      career_advice: {
        label: "Explore Open Roles",
        description: "Discover jobs aligned with your skills",
        href: "/jobs",
        icon: "sparkles",
        primary: true,
      },
    };
    out.push(fallbackByIntent[intent]);
  }

  return out;
}

function sanitizeProfileSuggestions(raw: unknown): ProfileSuggestions | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  const out: ProfileSuggestions = {};

  const fullName = sanitizeLine(rec.fullName, 140);
  if (fullName) out.fullName = fullName;

  const headline = sanitizeLine(rec.headline, 180);
  if (headline) out.headline = headline;

  const location = sanitizeLine(rec.location, 140);
  if (location) out.location = location;

  const targetRole = sanitizeLine(rec.targetRole, 140);
  if (targetRole) out.targetRole = targetRole;

  const experienceLevel = normalizeOptionalExperienceLevel(rec.experienceLevel);
  if (experienceLevel) out.experienceLevel = experienceLevel;

  const workPreference = normalizeOptionalWorkPreference(rec.workPreference);
  if (workPreference) out.workPreference = workPreference;

  const summary = sanitizeMultiline(rec.summary, 1500);
  if (summary) out.summary = summary;

  const skillsToAdd = sanitizeStringArray(rec.skillsToAdd, 20, 80);
  if (skillsToAdd.length > 0) out.skillsToAdd = skillsToAdd;

  const portfolioUrl = sanitizeExternalUrl(rec.portfolioUrl);
  if (portfolioUrl) out.portfolioUrl = portfolioUrl;

  const githubUrl = sanitizeExternalUrl(rec.githubUrl);
  if (githubUrl) out.githubUrl = githubUrl;

  const linkedinUrl = sanitizeExternalUrl(rec.linkedinUrl);
  if (linkedinUrl) out.linkedinUrl = linkedinUrl;

  return Object.keys(out).length > 0 ? out : null;
}

function sanitizeRecentJobs(raw: unknown): InlineJobCard[] {
  if (!Array.isArray(raw)) return [];
  const out: InlineJobCard[] = [];
  for (let i = 0; i < raw.length && out.length < 10; i++) {
    const item = raw[i];
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const title = sanitizeLine(rec.title, 180);
    const company = sanitizeLine(rec.company, 140);
    if (!title || !company) continue;
    const sourceUrl = sanitizeExternalUrl(rec.sourceUrl, 600);
    const summary = sanitizeMultiline(rec.summary, 1200);
    out.push({
      id: sanitizeLine(rec.id, 120) || `job-${out.length + 1}`,
      title,
      company,
      location: sanitizeLine(rec.location, 140) || "Location not specified",
      workMode: sanitizeLine(rec.workMode, 40) || "On-site",
      salaryRange: sanitizeLine(rec.salaryRange, 80) || "Not listed",
      postedAgo: sanitizeLine(rec.postedAgo, 60) || "Recently",
      source: sanitizeLine(rec.source, 60) || "Live Board",
      ...(sourceUrl ? { sourceUrl } : {}),
      tags: sanitizeStringArray(rec.tags, 8, 50),
      ...(summary ? { summary } : {}),
    });
  }
  return out;
}

function sanitizeActiveJob(raw: unknown): ActiveJobInput | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  const title = sanitizeLine(rec.title, 180);
  const company = sanitizeLine(rec.company, 140);
  if (!title || !company) return null;

  const id = sanitizeLine(rec.id, 120);
  const location = sanitizeLine(rec.location, 140);
  const workMode = sanitizeLine(rec.workMode, 40);
  const salaryRange = sanitizeLine(rec.salaryRange, 80);
  const postedAgo = sanitizeLine(rec.postedAgo, 60);
  const source = sanitizeLine(rec.source, 60);
  const sourceUrl = sanitizeExternalUrl(rec.sourceUrl, 600);
  const tags = sanitizeStringArray(rec.tags, 10, 50);
  const summary = sanitizeMultiline(rec.summary, 1200);
  const fullDescription = sanitizeMultiline(rec.fullDescription, 12_000);
  const responsibilities = sanitizeStringArray(rec.responsibilities, 15, 240);
  const requirements = sanitizeStringArray(rec.requirements, 15, 240);
  const benefits = sanitizeStringArray(rec.benefits, 15, 240);
  const translatedFrom = sanitizeLine(rec.translatedFrom, 40);

  return {
    ...(id ? { id } : {}),
    title,
    company,
    ...(location ? { location } : {}),
    ...(workMode ? { workMode } : {}),
    ...(salaryRange ? { salaryRange } : {}),
    ...(postedAgo ? { postedAgo } : {}),
    ...(source ? { source } : {}),
    ...(sourceUrl ? { sourceUrl } : {}),
    ...(tags.length > 0 ? { tags } : {}),
    ...(summary ? { summary } : {}),
    ...(fullDescription ? { fullDescription } : {}),
    ...(responsibilities.length > 0 ? { responsibilities } : {}),
    ...(requirements.length > 0 ? { requirements } : {}),
    ...(benefits.length > 0 ? { benefits } : {}),
    ...(translatedFrom ? { translatedFrom } : {}),
  };
}

function formatRecentJobsForPrompt(recentJobs: InlineJobCard[]): string {
  if (recentJobs.length === 0) {
    return "None yet.";
  }
  return recentJobs
    .map((job, idx) => {
      const tagsStr =
        job.tags.length > 0 ? ` | Tags: ${job.tags.slice(0, 4).join(", ")}` : "";
      const salaryStr =
        job.salaryRange && job.salaryRange !== "Not listed"
          ? ` | ${job.salaryRange}`
          : "";
      return `#${idx + 1} ${job.title} at ${job.company} (${job.location}) [${job.workMode}]${salaryStr}${tagsStr}`;
    })
    .join("\n");
}

function formatActiveJobForPrompt(activeJob: ActiveJobInput | null): string {
  if (!activeJob) return "None.";
  return [
    `- Title: ${activeJob.title}`,
    `- Company: ${activeJob.company}`,
    `- Location: ${activeJob.location || "Not specified"}`,
    `- Work Mode: ${activeJob.workMode || "Not specified"}`,
    `- Salary: ${activeJob.salaryRange || "Not listed"}`,
    `- Full Description Loaded: ${activeJob.fullDescription ? "Yes" : "No"}`,
  ].join("\n");
}

function formatProfileSummary(
  profile: Record<string, unknown> | null,
  stats: AssistantStats | null,
  resumeText: string
): string {
  const fullName = sanitizeLine(profile?.fullName ?? profile?.name, 120);
  const headline = sanitizeLine(profile?.headline, 160);
  const targetRole = sanitizeLine(profile?.targetRole, 140);
  const experienceLevel = sanitizeLine(profile?.experienceLevel, 60);
  const workPreference = sanitizeLine(profile?.workPreference, 60);
  const location = sanitizeLine(profile?.location, 120);
  const skills = sanitizeStringArray(profile?.skills, 25, 60);
  const experiencesCount = Array.isArray(profile?.experiences)
    ? profile.experiences.length
    : 0;
  const projectsCount = Array.isArray(profile?.projects)
    ? profile.projects.length
    : 0;
  const educationCount = Array.isArray(profile?.education)
    ? profile.education.length
    : 0;

  const completenessNum = Number(stats?.profileCompleteness);
  const completenessStr = Number.isFinite(completenessNum)
    ? `${Math.max(0, Math.min(100, Math.round(completenessNum)))}%`
    : "Unknown";
  const appliedCountNum = Number(stats?.appliedCount);
  const appliedCountStr = Number.isFinite(appliedCountNum)
    ? String(Math.max(0, Math.round(appliedCountNum)))
    : "0";
  const historyCountNum = Number(stats?.historyCount);
  const historyCountStr = Number.isFinite(historyCountNum)
    ? String(Math.max(0, Math.round(historyCountNum)))
    : "0";

  return [
    `- Name: ${fullName || "Not set"}`,
    `- Headline: ${headline || "Not set"}`,
    `- Target Role: ${targetRole || "Not set"}`,
    `- Experience Level: ${experienceLevel || "Not set"}`,
    `- Work Preference: ${workPreference || "Not set"}`,
    `- Location: ${location || "Not set"}`,
    `- Skills (${skills.length}): ${skills.length > 0 ? skills.join(", ") : "None listed"}`,
    `- Experiences Count: ${experiencesCount}`,
    `- Projects Count: ${projectsCount}`,
    `- Education Count: ${educationCount}`,
    `- Resume Text Available: ${resumeText.trim().length >= 80 ? `Yes (${resumeText.trim().length} chars)` : "No"}`,
    `- Profile Completeness: ${completenessStr}`,
    `- Applications Tracked: ${appliedCountStr}`,
    `- Past AI Runs: ${historyCountStr}`,
  ].join("\n");
}

function formatHistory(rawHistory: unknown): string {
  if (!Array.isArray(rawHistory) || rawHistory.length === 0) {
    return "No prior conversation turns.";
  }

  const lines: string[] = [];
  for (const item of rawHistory.slice(-10)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const entry = item as AssistantHistoryEntry;
    const content = sanitizeMultiline(entry.content, 1200);
    if (!content) continue;
    const speaker = entry.role === "assistant" ? "Copilot" : "User";
    lines.push(`${speaker}: ${content}`);
  }

  return lines.length > 0 ? lines.join("\n") : "No prior conversation turns.";
}

const JOB_PIPELINE_TIMEOUT_MS = 10_000;

function deriveJobQueryFromContext(
  message: string,
  profile: Record<string, unknown> | null
): string {
  const cleaned = message
    .replace(
      /\b(please|can you|could you|help me|find me|find|search for|search|show me|show|looking for|look for|get me|i want|i need|any|some|open|live|available|jobs?|roles?|positions?|openings?|opportunities|near me|all over|anywhere|global|globally|worldwide|no filter|in|for|me|a|an|the)\b/gi,
      " "
    )
    .replace(/[^a-zA-Z0-9+#.\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80)
    .trim();

  if (cleaned.length >= 2) return cleaned;

  const targetRole = sanitizeLine(profile?.targetRole, 80);
  if (targetRole) return targetRole;

  const skills = sanitizeStringArray(profile?.skills, 3, 40);
  if (skills.length > 0) return skills.join(" ");

  return "software engineer";
}

function sanitizeJobSearch(
  raw: unknown,
  message: string,
  profile: Record<string, unknown> | null
): JobSearchParams {
  const rec =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : null;

  const wantsGlobal =
    /\b(all over|anywhere|global|globally|worldwide|no filter|any location|everywhere)\b/i.test(
      message
    );

  const rawQuery = rec ? sanitizeLine(rec.query, 120) : "";
  const location = wantsGlobal ? "" : rec ? sanitizeLine(rec.location, 80) : "";
  const remoteOnly = wantsGlobal
    ? false
    : rec?.remoteOnly === true || (!rec && /\bremote\b/i.test(message));

  const query = rawQuery || deriveJobQueryFromContext(message, profile);

  return {
    query,
    ...(location ? { location } : {}),
    remoteOnly,
  };
}

function parseExplicitJobIndexFromMessage(message: string): number | null {
  const hashMatch = message.match(/#\s*(\d{1,2})\b/);
  if (hashMatch) {
    const n = Number(hashMatch[1]);
    if (Number.isInteger(n) && n >= 1 && n <= 10) return n;
  }

  const numMatch = message.match(
    /\b(?:job|role|listing|option|number|no\.?)\s*(\d{1,2})\b/i
  );
  if (numMatch) {
    const n = Number(numMatch[1]);
    if (Number.isInteger(n) && n >= 1 && n <= 10) return n;
  }

  const ordinals: Array<[RegExp, number]> = [
    [/\b(first|1st)\b/i, 1],
    [/\b(second|2nd)\b/i, 2],
    [/\b(third|3rd)\b/i, 3],
    [/\b(fourth|4th)\b/i, 4],
    [/\b(fifth|5th)\b/i, 5],
  ];
  for (const [pattern, idx] of ordinals) {
    if (pattern.test(message)) return idx;
  }
  return null;
}

function resolveSelectedJobIndex(
  rawIndex: unknown,
  message: string
): number | null {
  if (typeof rawIndex === "number" && Number.isInteger(rawIndex) && rawIndex >= 1) {
    return Math.min(rawIndex, 10);
  }
  if (typeof rawIndex === "string" && /^\d{1,2}$/.test(rawIndex.trim())) {
    const parsed = Number(rawIndex.trim());
    if (parsed >= 1 && parsed <= 10) return parsed;
  }
  return parseExplicitJobIndexFromMessage(message);
}

function hasRealUserResumeInfo(
  resumeText: string,
  profile: Record<string, unknown> | null
): boolean {
  if (resumeText.trim().length >= 80) return true;
  if (!profile) return false;

  const skills = sanitizeStringArray(profile.skills, 25, 60);
  if (skills.length > 0) return true;

  if (Array.isArray(profile.experiences) && profile.experiences.length > 0) {
    return true;
  }
  if (Array.isArray(profile.projects) && profile.projects.length > 0) {
    return true;
  }

  const summary = sanitizeMultiline(profile.summary, 1500);
  if (summary.length >= 60) return true;

  return false;
}

function normalizeAtsTemplateName(raw: unknown): string {
  const cleaned = sanitizeLine(raw, 80);
  if (!cleaned) return "Modern Tech ATS";
  const exact = ATS_TEMPLATES.find(
    (name) => name.toLowerCase() === cleaned.toLowerCase()
  );
  if (exact) return exact;
  const lower = cleaned.toLowerCase();
  if (lower.includes("faang") || lower.includes("single")) {
    return "FAANG Single-Column";
  }
  if (lower.includes("executive") || lower.includes("impact")) {
    return "Executive Impact";
  }
  if (lower.includes("graduate") || lower.includes("entry")) {
    return "Graduate / Entry ATS";
  }
  if (lower.includes("remote") || lower.includes("async")) {
    return "Remote-First Async";
  }
  if (lower.includes("classic") || lower.includes("chronological")) {
    return "Classic Chronological ATS";
  }
  return "Modern Tech ATS";
}

function recommendTemplateForJob(
  targetJob: ActiveJobInput | null,
  profile: Record<string, unknown> | null
): { templateName: string; templateReason: string } {
  const title = (targetJob?.title ?? "").toLowerCase();
  const workMode = (targetJob?.workMode ?? "").toLowerCase();
  const level = sanitizeLine(profile?.experienceLevel, 60).toLowerCase();

  if (
    /\b(vp|vice president|director|head of|chief|cto|ceo|principal|staff|executive)\b/i.test(
      title
    ) ||
    level.includes("lead") ||
    level.includes("staff")
  ) {
    return {
      templateName: "Executive Impact",
      templateReason:
        "It highlights leadership scope, strategic outcomes, and high-level impact cleanly for senior and leadership roles.",
    };
  }

  if (
    /\b(intern|junior|entry|graduate|new grad|trainee|working student)\b/i.test(
      title
    ) ||
    level.includes("junior")
  ) {
    return {
      templateName: "Graduate / Entry ATS",
      templateReason:
        "It puts education, technical projects, and core skills front and center so ATS parsers score early-career profiles strongly.",
    };
  }

  if (workMode.includes("remote") || /\bremote\b/i.test(title)) {
    return {
      templateName: "Remote-First Async",
      templateReason:
        "It emphasizes distributed collaboration, ownership, and measurable deliverables tailored for remote-first teams.",
    };
  }

  if (
    /\b(distributed|systems|machine learning|ml|ai|backend|infrastructure|platform|algorithms|compiler)\b/i.test(
      title
    )
  ) {
    return {
      templateName: "FAANG Single-Column",
      templateReason:
        "Its dense, single-column technical layout maximizes ATS keyword parsing and keeps engineering achievements scannable.",
    };
  }

  if (
    /\b(software|engineer|developer|frontend|full[- ]?stack|devops|cloud|data|mobile|qa|sre|security)\b/i.test(
      title
    )
  ) {
    return {
      templateName: "Modern Tech ATS",
      templateReason:
        "It pairs a crisp ATS-safe single-column hierarchy with dedicated skills and engineering impact sections.",
    };
  }

  return {
    templateName: "Classic Chronological ATS",
    templateReason:
      "Its clean reverse-chronological layout parses reliably across every major ATS and highlights career progression clearly.",
  };
}

function buildCandidateProfileBlock(
  resumeText: string,
  profile: Record<string, unknown> | null
): string {
  const parts: string[] = [];

  if (resumeText.trim()) {
    parts.push(`USER'S RESUME TEXT:\n${resumeText.trim().slice(0, 8000)}`);
  }

  if (profile) {
    const profileLines: string[] = [];
    const fullName = sanitizeLine(profile.fullName ?? profile.name, 140);
    const email = sanitizeLine(profile.email, 140);
    const phone = sanitizeLine(profile.phone, 60);
    const headline = sanitizeLine(profile.headline, 180);
    const location = sanitizeLine(profile.location, 140);
    const targetRole = sanitizeLine(profile.targetRole, 140);
    const experienceLevel = sanitizeLine(profile.experienceLevel, 60);
    const summary = sanitizeMultiline(profile.summary, 1500);
    const skills = sanitizeStringArray(profile.skills, 40, 60);
    const portfolioUrl = sanitizeExternalUrl(profile.portfolioUrl);
    const githubUrl = sanitizeExternalUrl(profile.githubUrl);
    const linkedinUrl = sanitizeExternalUrl(profile.linkedinUrl);

    if (fullName) profileLines.push(`Name: ${fullName}`);
    if (email) profileLines.push(`Email: ${email}`);
    if (phone) profileLines.push(`Phone: ${phone}`);
    if (location) profileLines.push(`Location: ${location}`);
    if (headline) profileLines.push(`Headline: ${headline}`);
    if (targetRole) profileLines.push(`Target Role: ${targetRole}`);
    if (experienceLevel) profileLines.push(`Experience Level: ${experienceLevel}`);
    if (portfolioUrl) profileLines.push(`Portfolio: ${portfolioUrl}`);
    if (githubUrl) profileLines.push(`GitHub: ${githubUrl}`);
    if (linkedinUrl) profileLines.push(`LinkedIn: ${linkedinUrl}`);
    if (summary) profileLines.push(`Summary: ${summary}`);
    if (skills.length > 0) profileLines.push(`Skills: ${skills.join(", ")}`);

    if (Array.isArray(profile.experiences) && profile.experiences.length > 0) {
      profileLines.push(
        `Experiences:\n${JSON.stringify(profile.experiences.slice(0, 8), null, 2)}`
      );
    }
    if (Array.isArray(profile.projects) && profile.projects.length > 0) {
      profileLines.push(
        `Projects:\n${JSON.stringify(profile.projects.slice(0, 8), null, 2)}`
      );
    }
    if (Array.isArray(profile.education) && profile.education.length > 0) {
      profileLines.push(
        `Education:\n${JSON.stringify(profile.education.slice(0, 5), null, 2)}`
      );
    }

    if (profileLines.length > 0) {
      parts.push(`USER'S STRUCTURED PROFILE:\n${profileLines.join("\n")}`);
    }
  }

  return parts.join("\n\n");
}

async function generateTailoredResumeAndCoverLetter(params: {
  provider: ProviderId;
  model: string;
  targetJob: ActiveJobInput | null;
  resumeText: string;
  profile: Record<string, unknown> | null;
  userMessage: string;
}): Promise<{ result: GeneratedResumeResult; modelUsed: string }> {
  const targetRole = params.targetJob?.title || "Target Role";
  const targetCompany = params.targetJob?.company || "Target Company";

  const jobDetailsLines: string[] = [
    `Role: ${targetRole}`,
    `Company: ${targetCompany}`,
  ];
  if (params.targetJob?.location) {
    jobDetailsLines.push(`Location: ${params.targetJob.location}`);
  }
  if (params.targetJob?.workMode) {
    jobDetailsLines.push(`Work Mode: ${params.targetJob.workMode}`);
  }
  if (params.targetJob?.salaryRange) {
    jobDetailsLines.push(`Salary Range: ${params.targetJob.salaryRange}`);
  }
  if (params.targetJob?.tags && params.targetJob.tags.length > 0) {
    jobDetailsLines.push(`Tags: ${params.targetJob.tags.join(", ")}`);
  }
  if (
    params.targetJob?.responsibilities &&
    params.targetJob.responsibilities.length > 0
  ) {
    jobDetailsLines.push(
      `Responsibilities:\n${params.targetJob.responsibilities.map((r) => `- ${r}`).join("\n")}`
    );
  }
  if (
    params.targetJob?.requirements &&
    params.targetJob.requirements.length > 0
  ) {
    jobDetailsLines.push(
      `Requirements:\n${params.targetJob.requirements.map((r) => `- ${r}`).join("\n")}`
    );
  }
  const descriptionBody =
    params.targetJob?.fullDescription || params.targetJob?.summary || "";
  if (descriptionBody) {
    jobDetailsLines.push(
      `Job Description:\n${descriptionBody.slice(0, 6000)}`
    );
  }

  const candidateBlock = buildCandidateProfileBlock(
    params.resumeText,
    params.profile
  );

  const prompt = `You are an expert ATS resume strategist and career writer.
Select the SINGLE BEST ATS template from this exact list:
- "Classic Chronological ATS"
- "Modern Tech ATS"
- "Graduate / Entry ATS"
- "FAANG Single-Column"
- "Executive Impact"
- "Remote-First Async"

Then write a tailored, clean, ATS-ready plain-text resume AND a tailored cover letter for the exact target job using ONLY the candidate's real background provided below.

STRICT GROUNDING RULES:
- NEVER invent companies, job titles, degrees, dates, certifications, skills, or fake metrics/percentages not present in the candidate's real data.
- Reorder, emphasize, and phrase the candidate's real experience, projects, and skills to align naturally with the target job's real keywords and requirements.
- If a contact detail (like email or phone) is missing from the candidate data, omit it cleanly rather than inventing fake values.
- Return ONLY valid JSON matching the exact schema below.

TARGET JOB:
${jobDetailsLines.join("\n")}

CANDIDATE'S REAL BACKGROUND:
${candidateBlock}

USER'S REQUEST:
${params.userMessage}

Return ONLY valid JSON:
{
  "templateName": "Classic Chronological ATS" | "Modern Tech ATS" | "Graduate / Entry ATS" | "FAANG Single-Column" | "Executive Impact" | "Remote-First Async",
  "templateReason": "1-2 sentences explaining why this template fits the target role and candidate best",
  "tailoredResume": "Complete, clean, ATS-ready plain-text resume with clear section headings and bullet points",
  "coverLetter": "Complete, tailored, natural cover letter addressed to the hiring team at the exact target company for the exact target role"
}`;

  const { data, modelUsed } =
    await generateStructuredJsonWithProvider<RawGeneratedResumePayload>({
      provider: params.provider,
      model: params.model,
      prompt,
      validate: (parsed) =>
        Boolean(
          parsed &&
            typeof parsed.tailoredResume === "string" &&
            parsed.tailoredResume.trim().length >= 80 &&
            typeof parsed.coverLetter === "string" &&
            parsed.coverLetter.trim().length >= 80
        ),
    });

  const fallbackRec = recommendTemplateForJob(params.targetJob, params.profile);
  const templateName = normalizeAtsTemplateName(
    data.templateName || fallbackRec.templateName
  );
  const templateReason =
    sanitizeLine(data.templateReason, 320) || fallbackRec.templateReason;
  const tailoredResume = sanitizeMultiline(data.tailoredResume, 14_000);
  const coverLetter = sanitizeMultiline(data.coverLetter, 6_000);

  return {
    result: {
      templateName,
      templateReason,
      tailoredResume,
      coverLetter,
      targetRole,
      targetCompany,
    },
    modelUsed,
  };
}

async function fetchInlineJobs(params: JobSearchParams): Promise<{
  jobs: InlineJobCard[];
  totalJobsFound: number;
}> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    const location = params.location ?? "";
    const remoteOnly = Boolean(params.remoteOnly);

    const pipelinePromise = runMultiSourceJobPipeline({
      q: params.query,
      location,
      includeRemote: remoteOnly || !location,
      workMode: remoteOnly ? "Remote" : "All",
      sort: "relevance",
      limit: 6,
    }).catch(() => null);

    const timeoutPromise = new Promise<null>((resolve) => {
      timeoutId = setTimeout(() => resolve(null), JOB_PIPELINE_TIMEOUT_MS);
    });

    const result = await Promise.race([pipelinePromise, timeoutPromise]);
    if (!result) {
      return { jobs: [], totalJobsFound: 0 };
    }

    const mapped: InlineJobCard[] = result.jobs.slice(0, 5).map((job) => {
      const summary = sanitizeLine(job.summary || job.fullDescription, 420);
      return {
        id: job.id,
        title: job.title,
        company: job.company,
        location: job.location,
        workMode: job.workMode,
        salaryRange: job.salaryRange,
        postedAgo: job.postedAgo,
        source: job.source,
        ...(job.sourceUrl ? { sourceUrl: job.sourceUrl } : {}),
        tags: Array.isArray(job.tags) ? job.tags.slice(0, 5) : [],
        ...(summary ? { summary } : {}),
      };
    });

    return {
      jobs: mapped,
      totalJobsFound:
        typeof result.total === "number" && Number.isFinite(result.total)
          ? result.total
          : mapped.length,
    };
  } catch {
    return { jobs: [], totalJobsFound: 0 };
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
  }
}

function isValidAssistantPayload(data: RawAssistantPayload): boolean {
  if (!data || typeof data !== "object" || Array.isArray(data)) return false;
  if (typeof data.reply !== "string" || data.reply.trim().length === 0) {
    return false;
  }
  if (
    data.suggestedActions !== undefined &&
    data.suggestedActions !== null &&
    !Array.isArray(data.suggestedActions)
  ) {
    return false;
  }
  return true;
}

export async function POST(request: Request) {
  const clientId = getClientIdentifier(request);
  const rate = checkAndConsumeRateLimit(clientId);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: rate.reason ?? "Rate limit exceeded",
        retryAfterSeconds: rate.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSeconds ?? 60),
          "X-RateLimit-Remaining-Minute": "0",
          "X-RateLimit-Remaining-Day": String(rate.remainingDay),
        },
      }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const message = clampInputText(
    typeof body.message === "string" ? body.message : ""
  ).slice(0, 4000);

  if (!message) {
    return NextResponse.json(
      { error: "message is required." },
      { status: 400 }
    );
  }

  const provider: ProviderId = body.provider === "groq" ? "groq" : "gemini";
  const requestedModel =
    typeof body.model === "string" && body.model.trim()
      ? body.model.trim()
      : getDefaultModelForProvider(provider);

  const profileObj =
    body.profile &&
    typeof body.profile === "object" &&
    !Array.isArray(body.profile)
      ? (body.profile as Record<string, unknown>)
      : null;

  const statsObj =
    body.stats && typeof body.stats === "object" && !Array.isArray(body.stats)
      ? (body.stats as AssistantStats)
      : null;

  const recentJobs = sanitizeRecentJobs(body.recentJobs);
  const activeJob = sanitizeActiveJob(body.activeJob);
  const resumeText =
    typeof body.resumeText === "string"
      ? clampInputText(body.resumeText).slice(0, 12_000)
      : "";

  const profileSummary = formatProfileSummary(profileObj, statsObj, resumeText);
  const historyBlock = formatHistory(body.history);
  const recentJobsBlock = formatRecentJobsForPrompt(recentJobs);
  const activeJobBlock = formatActiveJobForPrompt(activeJob);

  const rateLimitHeaders = {
    "X-RateLimit-Remaining-Minute": String(rate.remainingMinute),
    "X-RateLimit-Remaining-Day": String(rate.remainingDay),
  };

  const prompt = `You are **Job Pilot AI Copilot**, a versatile, friendly, and capable AI assistant built into Job Pilot.
The user can ask you about ANYTHING (general questions, coding, writing, math, ideas, tech, casual chat) OR about Job Pilot career tasks (finding jobs, viewing real job details, tailoring resumes & cover letters with the best ATS template, filling/editing their user profile, interview prep, ATS scanning).

USER'S CURRENT PROFILE & WORKSPACE SUMMARY (use ONLY when relevant to a career or profile request; do NOT steer general conversations back to jobs or career tools):
${profileSummary}

RECENT REAL JOBS SHOWN IN CHAT (ground ALL job references ONLY in this real list — NEVER invent fake companies like "XYZ GmbH" or placeholder postings):
${recentJobsBlock}

CURRENTLY ACTIVE JOB IN CHAT:
${activeJobBlock}

AVAILABLE JOB PILOT WORKSPACE TOOLS (ONLY link to these internal routes when the user's request is about jobs, profile, interviews, resumes, ATS, or career advice):
- /jobs — Find Jobs (supports ?q=<query> search query parameter, e.g. /jobs?q=frontend+react)
- /profile — User Profile (import resume or edit career details)
- /interview-prep — Interview Prep (AI mock interview tutor & 5-question MCQ quiz)
- /resume-builder — Resume Builder (ATS resume & cover letter studio)
- /ats-scanner — ATS Scanner (keyword coverage scan)
- /applied — Applied To (application tracker)

RECENT CONVERSATION:
${historyBlock}

USER'S LATEST MESSAGE:
${message}

INSTRUCTIONS:
1. Pick the single best "intent" from: "general_chat" | "find_jobs" | "job_detail" | "tailor_resume" | "fill_profile" | "interview_prep" | "resume_builder" | "ats_scan" | "career_advice".
2. GENERAL CONVERSATION ("intent": "general_chat"):
   - Use "general_chat" whenever the user asks about a general topic unrelated to jobs, their profile, interviews, resumes, ATS scanning, or career strategy (including coding, debugging, writing, math, explanations, learning, brainstorming, productivity, ideas, tech, or casual chat).
   - Give a crisp, concise, genuinely helpful, natural answer in "reply" matched to the user's question (use clear formatting, examples, or concise code snippets when helpful; do not add forced career advice).
   - Return "suggestedActions": [], "profileSuggestions": null, "jobSearch": null, "selectedJobIndex": null, "showUploadResumeCta": false.
   - Return 2-3 short, clickable "followUpPrompts" matching the user's topic.
3. FINDING JOBS & INTERACTIVE FILTERING ("intent": "find_jobs"):
   - Use "find_jobs" whenever the user asks for job openings, roles, or opportunities (e.g. "look for a software job", "remote react roles", "AI jobs in Germany", "show jobs all over").
   - Populate "jobSearch": { "query": "<clean role/stack keywords>", "location": "<city/country or empty string>", "remoteOnly": <boolean> }.
   - If the user explicitly says "all over", "anywhere", "global", or "no filter", set "location": "" and "remoteOnly": false.
   - Write a short, direct "reply" introducing the live matching listings shown right here in chat, AND ask if they want any specific filter (e.g. city/country, Remote-only, or seniority — or say "all over" for global results), AND mention they can ask "more about #1" (or click More Details on any card). NEVER deflect the user to /jobs.
   - Set "selectedJobIndex": null, "showUploadResumeCta": false, and "profileSuggestions": null (unless they also shared new profile info).
   - Return 2-3 short, clickable "followUpPrompts" (e.g. "More about #1", "Filter by Remote only", "Show jobs all over").
4. FULL REAL JOB DETAILS ("intent": "job_detail"):
   - Use "job_detail" whenever the user asks for full details, description, requirements, responsibilities, or more info about one of the jobs in RECENT REAL JOBS SHOWN IN CHAT or CURRENTLY ACTIVE JOB IN CHAT (e.g. "more about this job", "all the info for the first one", "tell me more about #2").
   - Set "selectedJobIndex" to the 1-based integer index into RECENT REAL JOBS SHOWN IN CHAT (default 1 if omitted).
   - Ground "reply" strictly in the exact real job title and company from RECENT REAL JOBS SHOWN IN CHAT / CURRENTLY ACTIVE JOB IN CHAT — NEVER invent fake companies or placeholder job descriptions. Mention that the full live posting details are loaded right below.
   - Set "jobSearch": null, "showUploadResumeCta": false.
   - Include "Make a tailored resume & cover letter for this job" in "followUpPrompts".
5. TAILORED RESUME & COVER LETTER WITH BEST TEMPLATE ("intent": "tailor_resume"):
   - Use "tailor_resume" whenever the user asks to create, generate, or tailor a resume and/or cover letter for a job or asks to pick the best resume template for a job (e.g. "make a resume and choose the best template for this", "tailor my resume for #1", "write a cover letter for this role").
   - If the user referenced a specific numbered job from RECENT REAL JOBS SHOWN IN CHAT, set "selectedJobIndex" to that 1-based integer; otherwise null.
   - Set "jobSearch": null.
   - Write a concise "reply" grounded in the exact real target role and company (the server will check whether the user has resume/profile info and either generate the tailored resume & cover letter or prompt them to upload/share their details).
6. FILLING OR UPDATING PROFILE ("intent": "fill_profile"):
   - Use "fill_profile" whenever the user asks to fill, build, or update their profile.
   - NEVER just say "go to the profile page". Instead tell them clearly and concisely: "You can upload your PDF, image, or text resume right here and I'll extract and auto-fill your profile details for you — or you can tell me your details in chat, or open the User Profile page to fill the form yourself."
   - Set "showUploadResumeCta": true, "jobSearch": null, "selectedJobIndex": null.
   - Return 1 relevant action pointing to "/profile" and 2-3 short "followUpPrompts".
7. OTHER CAREER WORKFLOWS ("interview_prep" | "resume_builder" | "ats_scan" | "career_advice"):
   - Give a warm, clear, actionable "reply" tailored directly to the user's message and profile.
   - Return 1-3 relevant "suggestedActions" pointing ONLY to valid internal Job Pilot routes starting with "/" (never external http(s) URLs). Mark the single best action with "primary": true.
   - Set "jobSearch": null, "selectedJobIndex": null, and "showUploadResumeCta": false.
   - Return 2-3 short, clickable "followUpPrompts" the user might want to ask next.
8. "profileSuggestions": ONLY return a non-null object when the user explicitly shared new personal/career details in this conversation OR explicitly asked to update/fill their profile with specific details. NEVER invent fake personal information (no made-up names, locations, URLs, or skills). If the user did not share profile info, set "profileSuggestions" to null. When non-null, ONLY include relevant keys from: { "fullName"?, "headline"?, "location"?, "targetRole"?, "experienceLevel"?: "Junior" | "Mid-level" | "Senior" | "Lead / Staff", "workPreference"?: "Remote" | "Hybrid" | "On-site" | "Any", "summary"?, "skillsToAdd"?: string[], "portfolioUrl"?, "githubUrl"?, "linkedinUrl"? }.

Return ONLY valid JSON matching this exact schema:
{
  "reply": "Clear, concise, helpful response tailored to the user's message",
  "intent": "general_chat" | "find_jobs" | "job_detail" | "tailor_resume" | "fill_profile" | "interview_prep" | "resume_builder" | "ats_scan" | "career_advice",
  "jobSearch": null,
  "selectedJobIndex": null,
  "showUploadResumeCta": false,
  "suggestedActions": [
    {
      "label": "Short action label (return [] for general_chat)",
      "description": "One-line explanation of what this opens",
      "href": "/jobs",
      "icon": "search" | "user" | "mic" | "file" | "scan" | "briefcase" | "sparkles",
      "primary": true
    }
  ],
  "followUpPrompts": ["Short prompt 1", "Short prompt 2", "Short prompt 3"],
  "profileSuggestions": null
}`;

  try {
    const { data, modelUsed: initialModelUsed } =
      await generateStructuredJsonWithProvider<RawAssistantPayload>({
        provider,
        model: requestedModel,
        prompt,
        validate: isValidAssistantPayload,
      });

    let modelUsed = initialModelUsed;
    const intent = normalizeIntent(data.intent);
    let reply = sanitizeMultiline(data.reply, 6000);

    let jobs: InlineJobCard[] = [];
    let totalJobsFound = 0;
    let jobSearchQuery = "";
    let jobDetail: JobDetailCard | null = null;
    let generatedResume: GeneratedResumeResult | null = null;
    let needsResumeInfo = false;
    let showUploadResumeCta =
      intent === "fill_profile"
        ? true
        : intent === "general_chat"
          ? false
          : data.showUploadResumeCta === true;

    const explicitSelectedIndex = resolveSelectedJobIndex(
      data.selectedJobIndex,
      message
    );

    if (intent === "find_jobs") {
      const searchParams = sanitizeJobSearch(
        data.jobSearch,
        message,
        profileObj
      );
      jobSearchQuery = searchParams.query;
      const liveResult = await fetchInlineJobs(searchParams);
      jobs = liveResult.jobs;
      totalJobsFound = liveResult.totalJobsFound;
    } else if (intent === "job_detail") {
      const chosenFromRecent =
        recentJobs.length > 0
          ? recentJobs[
              Math.min(Math.max(explicitSelectedIndex ?? 1, 1), recentJobs.length) - 1
            ]
          : null;

      const chosen: ActiveJobInput | null = chosenFromRecent ?? activeJob;

      if (chosen) {
        const hydrated = await hydrateLiveJobDetail({
          url: chosen.sourceUrl ?? "",
          title: chosen.title,
          company: chosen.company,
          fallbackDescription: chosen.summary ?? chosen.fullDescription ?? "",
        });

        const fullDescription =
          hydrated.fullDescription ||
          chosen.fullDescription ||
          chosen.summary ||
          "";
        const responsibilities =
          hydrated.responsibilities.length > 0
            ? hydrated.responsibilities
            : chosen.responsibilities ?? [];
        const requirements =
          hydrated.requirements.length > 0
            ? hydrated.requirements
            : chosen.requirements ?? [];
        const benefits =
          hydrated.benefits.length > 0
            ? hydrated.benefits
            : chosen.benefits ?? [];
        const translatedFrom = hydrated.translatedFrom ?? chosen.translatedFrom;

        jobDetail = {
          id: chosen.id || "active-job",
          title: chosen.title,
          company: chosen.company,
          location: chosen.location || "Location not specified",
          workMode: chosen.workMode || "On-site",
          salaryRange: chosen.salaryRange || "Not listed",
          postedAgo: chosen.postedAgo || "Recently",
          source: chosen.source || "Live Board",
          ...(chosen.sourceUrl ? { sourceUrl: chosen.sourceUrl } : {}),
          tags: chosen.tags ?? [],
          fullDescription,
          responsibilities,
          requirements,
          benefits,
          ...(translatedFrom ? { translatedFrom } : {}),
        };

        const mentionsRealJob =
          reply.toLowerCase().includes(chosen.company.toLowerCase()) ||
          reply.toLowerCase().includes(chosen.title.toLowerCase());

        if (!mentionsRealJob) {
          const translatedNote = translatedFrom
            ? ` (auto-translated from ${translatedFrom} to English)`
            : "";
          reply = `Here are the full details for **${chosen.title}** at **${chosen.company}** (${jobDetail.location} · ${jobDetail.workMode})${translatedNote}. Let me know if you'd like me to choose the best ATS template and generate a tailored resume and cover letter for this role!`;
        }
      } else {
        reply =
          "I don't see a job selected in our chat yet. Tell me what role you're looking for (for example, *\"find software engineer jobs\"*) and I'll pull live listings you can inspect in full detail.";
      }
    } else if (intent === "tailor_resume") {
      const explicitRecentJob =
        explicitSelectedIndex && recentJobs.length >= explicitSelectedIndex
          ? recentJobs[explicitSelectedIndex - 1]
          : null;
      let targetJob: ActiveJobInput | null =
        explicitRecentJob ?? activeJob ?? recentJobs[0] ?? null;

      if (!hasRealUserResumeInfo(resumeText, profileObj)) {
        const rec = recommendTemplateForJob(targetJob, profileObj);
        showUploadResumeCta = true;
        needsResumeInfo = true;
        generatedResume = null;

        const roleLabel = targetJob
          ? `**${targetJob.title}** at **${targetJob.company}**`
          : "this role";
        reply = `For ${roleLabel}, I recommend the **${rec.templateName}** template — ${rec.templateReason}\n\nTo tailor your resume and cover letter accurately without making anything up, would you like to **upload your existing resume PDF right here** (I'll extract your details automatically) or **share your details from scratch in chat** (name, skills, experience/projects, and education)?`;
      } else {
        if (
          targetJob &&
          (!targetJob.fullDescription || targetJob.fullDescription.length < 80) &&
          targetJob.sourceUrl
        ) {
          const hydrated = await hydrateLiveJobDetail({
            url: targetJob.sourceUrl,
            title: targetJob.title,
            company: targetJob.company,
            fallbackDescription: targetJob.summary ?? "",
          });
          targetJob = {
            ...targetJob,
            fullDescription:
              hydrated.fullDescription ||
              targetJob.fullDescription ||
              targetJob.summary,
            responsibilities:
              hydrated.responsibilities.length > 0
                ? hydrated.responsibilities
                : targetJob.responsibilities,
            requirements:
              hydrated.requirements.length > 0
                ? hydrated.requirements
                : targetJob.requirements,
            benefits:
              hydrated.benefits.length > 0
                ? hydrated.benefits
                : targetJob.benefits,
          };
        }

        const generated = await generateTailoredResumeAndCoverLetter({
          provider,
          model: requestedModel,
          targetJob,
          resumeText,
          profile: profileObj,
          userMessage: message,
        });

        generatedResume = generated.result;
        modelUsed = generated.modelUsed;
        needsResumeInfo = false;
        showUploadResumeCta = false;

        reply = `I chose the **${generatedResume.templateName}** template for **${generatedResume.targetRole}** at **${generatedResume.targetCompany}** — ${generatedResume.templateReason}\n\nYour tailored ATS resume and cover letter are ready below. You can copy them, fine-tune them in the Resume Builder, or ask me to adjust the focus or prep you for interviews.`;
      }
    }

    let suggestedActions: SuggestedAction[];
    if (intent === "general_chat") {
      suggestedActions = [];
    } else if (intent === "find_jobs" && jobs.length > 0) {
      const queryParams = new URLSearchParams();
      if (jobSearchQuery) {
        queryParams.set("q", jobSearchQuery.slice(0, 120));
      }
      const browseHref = queryParams.toString()
        ? `/jobs?${queryParams.toString()}`
        : "/jobs";
      suggestedActions = [
        {
          label: "Browse all in Find Jobs",
          description: `View all ${totalJobsFound} matching listings with filters`,
          href: browseHref,
          icon: "search",
        },
      ];
    } else {
      suggestedActions = sanitizeSuggestedActions(
        data.suggestedActions,
        intent
      );
    }

    const rawFollowUps = sanitizeStringArray(data.followUpPrompts, 3, 120);
    let followUpPrompts: string[];
    if (intent === "job_detail" && jobDetail) {
      followUpPrompts = sanitizeStringArray(
        [
          "Make a tailored resume & cover letter for this job",
          ...rawFollowUps,
          "Prep me for an interview for this role",
          "Show more similar jobs",
        ],
        3,
        120
      );
    } else if (intent === "tailor_resume" && needsResumeInfo) {
      followUpPrompts = [
        "I'll share my skills and experience in chat",
        "What details do you need from me?",
        "Show me other matching jobs",
      ];
    } else if (intent === "tailor_resume" && generatedResume) {
      followUpPrompts = [
        "Prep me for an interview for this role",
        "Run an ATS keyword check on this resume",
        "Find more similar jobs",
      ];
    } else {
      const fallbackFollowUps =
        intent === "general_chat"
          ? [
              "Explain this in more detail",
              "Give me a practical example",
              "What should I try next?",
            ]
          : intent === "find_jobs"
            ? [
                "More about #1",
                "Filter by Remote only",
                "Show jobs all over",
              ]
            : [
                "Find roles matching my skills",
                "Help me prep for an interview",
                "Review my profile completeness",
              ];
      followUpPrompts =
        rawFollowUps.length >= 2
          ? rawFollowUps
          : sanitizeStringArray([...rawFollowUps, ...fallbackFollowUps], 3, 120);
    }

    const profileSuggestions =
      intent === "general_chat"
        ? null
        : sanitizeProfileSuggestions(data.profileSuggestions);

    return NextResponse.json(
      {
        reply,
        intent,
        suggestedActions,
        followUpPrompts,
        profileSuggestions,
        jobs,
        totalJobsFound,
        jobSearchQuery,
        jobDetail,
        generatedResume,
        needsResumeInfo,
        showUploadResumeCta,
        providerUsed: resolveProviderUsed(modelUsed, provider),
        modelUsed,
        rateLimit: { remainingDay: rate.remainingDay },
      },
      { headers: rateLimitHeaders }
    );
  } catch (err) {
    const status =
      typeof (err as { status?: number })?.status === "number"
        ? (err as { status: number }).status
        : 500;
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "AI assistant request failed.",
      },
      { status }
    );
  }
}
