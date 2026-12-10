import { NextResponse } from "next/server";
import { getDefaultModelForProvider } from "@/lib/ai-providers";
import {
  clampInputText,
  generateStructuredJsonWithProvider,
} from "@/lib/ai-server";
import { runMultiSourceJobPipeline } from "@/lib/job-pipeline";
import {
  checkAndConsumeRateLimit,
  getClientIdentifier,
} from "@/lib/rate-limit";
import type { ProviderId } from "@/types/job-pilot";

type AssistantIntent =
  | "find_jobs"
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
};

type RawAssistantPayload = {
  reply?: unknown;
  intent?: unknown;
  suggestedActions?: unknown;
  followUpPrompts?: unknown;
  profileSuggestions?: unknown;
  jobSearch?: unknown;
  showUploadResumeCta?: unknown;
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
  "fill_profile",
  "interview_prep",
  "resume_builder",
  "ats_scan",
  "career_advice",
  "general_chat",
];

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

function formatProfileSummary(
  profile: Record<string, unknown> | null,
  stats: AssistantStats | null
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
      /\b(please|can you|could you|help me|find me|find|search for|search|show me|show|looking for|look for|get me|i want|i need|any|some|open|live|available|jobs?|roles?|positions?|openings?|opportunities|near me|in|for|me|a|an|the)\b/gi,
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

  const rawQuery = rec ? sanitizeLine(rec.query, 120) : "";
  const location = rec ? sanitizeLine(rec.location, 80) : "";
  const remoteOnly =
    rec?.remoteOnly === true || (!rec && /\bremote\b/i.test(message));

  const query = rawQuery || deriveJobQueryFromContext(message, profile);

  return {
    query,
    ...(location ? { location } : {}),
    remoteOnly,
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

    const mapped: InlineJobCard[] = result.jobs.slice(0, 5).map((job) => ({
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
    }));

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

  const profileSummary = formatProfileSummary(profileObj, statsObj);
  const historyBlock = formatHistory(body.history);

  const rateLimitHeaders = {
    "X-RateLimit-Remaining-Minute": String(rate.remainingMinute),
    "X-RateLimit-Remaining-Day": String(rate.remainingDay),
  };

  const prompt = `You are **Job Pilot AI Copilot**, a versatile, friendly, and capable AI assistant built into Job Pilot.
The user can ask you about ANYTHING (general questions, coding, writing, math, ideas, tech, casual chat) OR about Job Pilot career tasks (finding jobs, filling/editing their user profile, interview prep, resume tailoring, ATS scanning).

USER'S CURRENT PROFILE & WORKSPACE SUMMARY (use ONLY when relevant to a career or profile request; do NOT steer general conversations back to jobs or career tools):
${profileSummary}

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
1. Pick the single best "intent" from: "general_chat" | "find_jobs" | "fill_profile" | "interview_prep" | "resume_builder" | "ats_scan" | "career_advice".
2. GENERAL CONVERSATION ("intent": "general_chat"):
   - Use "general_chat" whenever the user asks about a general topic unrelated to jobs, their profile, interviews, resumes, ATS scanning, or career strategy (including coding, debugging, writing, math, explanations, learning, brainstorming, productivity, ideas, tech, or casual chat).
   - Give a crisp, concise, genuinely helpful, natural answer in "reply" matched to the user's question (use clear formatting, examples, or concise code snippets when helpful; do not add forced career advice).
   - Return "suggestedActions": [], "profileSuggestions": null, "jobSearch": null, "showUploadResumeCta": false.
   - Return 2-3 short, clickable "followUpPrompts" matching the user's topic.
3. FINDING JOBS ("intent": "find_jobs"):
   - Use "find_jobs" whenever the user asks for job openings, roles, or opportunities (e.g. "help me find software developer jobs", "remote react roles", "AI jobs in Germany").
   - Populate "jobSearch": { "query": "<clean role/stack keywords>", "location": "<city/country or empty string>", "remoteOnly": <boolean> }.
   - Write a short, direct "reply" introducing the live matching openings shown right here in chat. NEVER deflect the user or say "Click the button below to search jobs" or "Go to the Find Jobs page".
   - Set "showUploadResumeCta": false and "profileSuggestions": null (unless they also shared new profile info).
   - Return 2-3 short, clickable "followUpPrompts" (e.g. refining by remote, salary, or stack).
4. FILLING OR UPDATING PROFILE ("intent": "fill_profile"):
   - Use "fill_profile" whenever the user asks to fill, build, or update their profile.
   - NEVER just say "go to the profile page". Instead tell them clearly and concisely: "You can upload your PDF, image, or text resume right here and I'll extract and auto-fill your profile details for you — or you can tell me your details in chat, or open the User Profile page to fill the form yourself."
   - Set "showUploadResumeCta": true and "jobSearch": null.
   - Return 1 relevant action pointing to "/profile" and 2-3 short "followUpPrompts".
5. OTHER CAREER WORKFLOWS ("interview_prep" | "resume_builder" | "ats_scan" | "career_advice"):
   - Give a warm, clear, actionable "reply" tailored directly to the user's message and profile.
   - Return 1-3 relevant "suggestedActions" pointing ONLY to valid internal Job Pilot routes starting with "/" (never external http(s) URLs). Mark the single best action with "primary": true.
   - Set "jobSearch": null and "showUploadResumeCta": false.
   - Return 2-3 short, clickable "followUpPrompts" the user might want to ask next.
6. "profileSuggestions": ONLY return a non-null object when the user explicitly shared new personal/career details in this conversation OR explicitly asked to update/fill their profile with specific details. NEVER invent fake personal information (no made-up names, locations, URLs, or skills). If the user did not share profile info, set "profileSuggestions" to null. When non-null, ONLY include relevant keys from: { "fullName"?, "headline"?, "location"?, "targetRole"?, "experienceLevel"?: "Junior" | "Mid-level" | "Senior" | "Lead / Staff", "workPreference"?: "Remote" | "Hybrid" | "On-site" | "Any", "summary"?, "skillsToAdd"?: string[], "portfolioUrl"?, "githubUrl"?, "linkedinUrl"? }.

Return ONLY valid JSON matching this exact schema:
{
  "reply": "Clear, concise, helpful response tailored to the user's message",
  "intent": "general_chat" | "find_jobs" | "fill_profile" | "interview_prep" | "resume_builder" | "ats_scan" | "career_advice",
  "jobSearch": null,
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
    const { data, modelUsed } =
      await generateStructuredJsonWithProvider<RawAssistantPayload>({
        provider,
        model: requestedModel,
        prompt,
        validate: isValidAssistantPayload,
      });

    const intent = normalizeIntent(data.intent);
    const reply = sanitizeMultiline(data.reply, 6000);

    let jobs: InlineJobCard[] = [];
    let totalJobsFound = 0;
    let jobSearchQuery = "";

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

    const showUploadResumeCta =
      intent === "fill_profile"
        ? true
        : intent === "general_chat"
          ? false
          : data.showUploadResumeCta === true;

    const rawFollowUps = sanitizeStringArray(data.followUpPrompts, 3, 120);
    const fallbackFollowUps =
      intent === "general_chat"
        ? [
            "Explain this in more detail",
            "Give me a practical example",
            "What should I try next?",
          ]
        : [
            "Find roles matching my skills",
            "Help me prep for an interview",
            "Review my profile completeness",
          ];
    const followUpPrompts =
      rawFollowUps.length >= 2
        ? rawFollowUps
        : sanitizeStringArray([...rawFollowUps, ...fallbackFollowUps], 3, 120);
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
