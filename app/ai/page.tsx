"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AppIcon, type AppIconName } from "@/components/app-icon";
import { JobPilotMark } from "@/components/job-pilot-logo";

import {
  AI_PROVIDERS,
  DEFAULT_MODEL_ID,
  DEFAULT_PROVIDER_ID,
  getDefaultModelForProvider,
  getProviderConfig,
  isAllowedProviderAndModel,
} from "@/lib/ai-providers";
import { apiFetch } from "@/lib/backend-client";
import { useJobPilot } from "@/lib/job-pilot-store";
import {
  getDarkPreset,
  normalizeHex,
  type DarkPresetId,
} from "@/lib/themes";
import type {
  ProfileEducationItem,
  ProfileExperienceItem,
  ProfileExperienceLevel,
  ProfileProjectItem,
  ProfileWorkPreference,
  ProviderId,
  UserProfile,
} from "@/types/job-pilot";

const CHAT_SESSION_KEY = "job_pilot_ai_copilot_chat_v1";

type AssistantIntent =
  | "find_jobs"
  | "job_detail"
  | "tailor_resume"
  | "fill_profile"
  | "interview_prep"
  | "resume_builder"
  | "ats_scan"
  | "career_advice"
  | "general"
  | "general_chat";

type AssistantActionIcon =
  | "search"
  | "user"
  | "mic"
  | "file"
  | "scan"
  | "briefcase"
  | "sparkles";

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
  experienceLevel?: ProfileExperienceLevel;
  workPreference?: ProfileWorkPreference;
  summary?: string;
  skillsToAdd?: string[];
  portfolioUrl?: string;
  githubUrl?: string;
  linkedinUrl?: string;
};

type ExtractedProfileSummary = {
  fileName: string;
  fullName: string;
  headline: string;
  targetRole: string;
  location: string;
  email: string;
  skillsCount: number;
  topSkills: string[];
  experiencesCount: number;
  projectsCount: number;
  educationCount: number;
  activeJobFollowUp?: {
    title: string;
    company: string;
  };
};

type InlineJobCardItem = {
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

type InlineJobDetail = {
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
  fullDescription?: string;
  responsibilities?: string[];
  requirements?: string[];
  benefits?: string[];
  translatedFrom?: string;
};

type GeneratedResumePayload = {
  templateName: string;
  templateReason: string;
  tailoredResume: string;
  coverLetter: string;
  targetRole: string;
  targetCompany: string;
};

type CopilotMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  intent?: AssistantIntent | string;
  suggestedActions?: SuggestedAction[];
  followUpPrompts?: string[];
  profileSuggestions?: ProfileSuggestions | null;
  profileApplied?: boolean;
  providerUsed?: ProviderId;
  modelUsed?: string;
  uploadedFileName?: string;
  uploadedFileSize?: string;
  extractedSummary?: ExtractedProfileSummary;
  jobs?: InlineJobCardItem[];
  totalJobsFound?: number;
  jobSearchQuery?: string;
  showUploadResumeCta?: boolean;
  jobDetail?: InlineJobDetail | null;
  generatedResume?: GeneratedResumePayload | null;
  needsResumeInfo?: boolean;
};

type PersistedCopilotSession = {
  messages: CopilotMessage[];
  remainingDay: number | null;
};

type AssistantApiResponse = {
  reply: string;
  intent?: AssistantIntent | string;
  suggestedActions?: SuggestedAction[];
  followUpPrompts?: string[];
  profileSuggestions?: ProfileSuggestions | null;
  providerUsed?: ProviderId;
  modelUsed?: string;
  jobs?: InlineJobCardItem[];
  totalJobsFound?: number;
  jobSearchQuery?: string;
  showUploadResumeCta?: boolean;
  jobDetail?: InlineJobDetail | null;
  generatedResume?: GeneratedResumePayload | null;
  needsResumeInfo?: boolean;
  rateLimit?: { remainingDay: number };
  error?: string;
  retryAfterSeconds?: number;
};

type ExtractProfileApiResponse = {
  profile: {
    fullName: string;
    headline: string;
    email: string;
    phone: string;
    location: string;
    targetRole: string;
    experienceLevel: ProfileExperienceLevel;
    workPreference: ProfileWorkPreference;
    portfolioUrl: string;
    githubUrl: string;
    linkedinUrl: string;
    summary: string;
    skills: string[];
    experiences: ProfileExperienceItem[];
    projects: ProfileProjectItem[];
    education: ProfileEducationItem[];
    languages: string[];
    certifications: string[];
    extractedResumeText: string;
  };
  rawResumeText: string;
  providerUsed?: ProviderId;
  modelUsed?: string;
  rateLimit?: { remainingDay: number };
  error?: string;
  retryAfterSeconds?: number;
};

type ApiErrorState = {
  message: string;
  isRateLimit: boolean;
  retryAfterSeconds?: number;
};

type QuickPillId = "find-job" | "fill-profile" | "interview-prep" | "tailor-resume";

type QuickPillConfig = {
  id: QuickPillId;
  label: string;
  icon: AppIconName;
  triggersUploadHint?: boolean;
  showInDocked?: boolean;
};

const QUICK_PILLS: QuickPillConfig[] = [
  {
    id: "find-job",
    label: "Find Jobs",
    icon: "search",
    showInDocked: true,
  },
  {
    id: "fill-profile",
    label: "Fill Profile",
    icon: "user",
    triggersUploadHint: true,
    showInDocked: true,
  },
  {
    id: "tailor-resume",
    label: "ATS Resume",
    icon: "resume",
    showInDocked: true,
  },
];

const PROMPT_PILL_CLASS =
  "inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--surface-border)] bg-[var(--surface-pill)] px-3 py-1.5 text-xs font-medium text-[#1e293b] transition-colors hover:border-[var(--accent,var(--primary))]/40 hover:bg-[var(--surface-pill-hover)] hover:text-[#0f172a] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[0.06] dark:bg-[#282A2C] dark:text-[#E3E3E3] dark:hover:border-white/[0.12] dark:hover:bg-[#323438] dark:hover:text-white";

const PROMPT_PILL_COMPACT_CLASS =
  "inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-[var(--surface-border)] bg-[var(--surface-pill)] px-2.5 py-1 text-[11px] font-medium text-[#1e293b] transition-colors hover:border-[var(--accent,var(--primary))]/40 hover:bg-[var(--surface-pill-hover)] hover:text-[#0f172a] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[0.06] dark:bg-[#282A2C] dark:text-[#E3E3E3] dark:hover:border-white/[0.12] dark:hover:bg-[#323438] dark:hover:text-white";

const THINKING_STATUS_LABELS = [
  "Thinking...",
  "Understanding your request...",
  "Drafting response...",
] as const;

const UPLOADING_STATUS_LABELS = [
  "Reading your resume...",
  "Extracting profile details...",
  "Organizing skills & experience...",
] as const;

function computeProfileCompleteness(profile: UserProfile): number {
  let score = 0;
  if (profile.fullName.trim()) score += 10;
  if (profile.headline.trim() || profile.targetRole.trim()) score += 10;
  if (profile.email.trim() || profile.phone.trim() || profile.location.trim()) {
    score += 10;
  }
  if (profile.summary.trim().length >= 20) {
    score += 15;
  } else if (profile.summary.trim().length > 0) {
    score += 7;
  }
  if (profile.skills.length >= 4) {
    score += 15;
  } else if (profile.skills.length > 0) {
    score += 8;
  }
  if (profile.experiences.length >= 1) score += 20;
  if (profile.projects.length >= 1 || profile.education.length >= 1) {
    score += 10;
  }
  if (
    profile.linkedinUrl.trim() ||
    profile.githubUrl.trim() ||
    profile.portfolioUrl.trim()
  ) {
    score += 5;
  }
  if (profile.rawResumeText.trim()) score += 5;
  return Math.max(0, Math.min(100, Math.round(score)));
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatTimeLabel(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function dedupeMergeStrings(existing: string[], incoming: string[]): string[] {
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const item of [...existing, ...incoming]) {
    const clean = item.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(clean);
  }
  return merged;
}

function parseRemainingDayHeader(response: Response): number | null {
  const raw = response.headers.get("X-RateLimit-Remaining-Day");
  if (!raw) return null;
  const num = Number(raw);
  return Number.isFinite(num) ? Math.max(0, Math.round(num)) : null;
}

function parseApiError(
  status: number,
  data: Record<string, unknown> | null,
  fallbackMessage: string
): ApiErrorState {
  const message =
    typeof data?.error === "string" && data.error.trim()
      ? data.error.trim()
      : status === 429
        ? "You've reached the AI request limit for now. Please wait a moment and try again."
        : fallbackMessage;
  const retryAfterSeconds =
    typeof data?.retryAfterSeconds === "number" &&
    Number.isFinite(data.retryAfterSeconds)
      ? Math.max(1, Math.round(data.retryAfterSeconds))
      : undefined;
  return {
    message,
    isRateLimit: status === 429,
    retryAfterSeconds,
  };
}

function hasProfileSuggestionFields(
  suggestions: ProfileSuggestions | null | undefined
): suggestions is ProfileSuggestions {
  if (!suggestions) return false;
  return Boolean(
    suggestions.fullName ||
      suggestions.headline ||
      suggestions.targetRole ||
      suggestions.location ||
      suggestions.experienceLevel ||
      suggestions.workPreference ||
      suggestions.summary ||
      suggestions.portfolioUrl ||
      suggestions.githubUrl ||
      suggestions.linkedinUrl ||
      (suggestions.skillsToAdd && suggestions.skillsToAdd.length > 0)
  );
}

function countSuggestionFields(suggestions: ProfileSuggestions): number {
  let count = 0;
  if (suggestions.fullName) count += 1;
  if (suggestions.headline) count += 1;
  if (suggestions.targetRole) count += 1;
  if (suggestions.location) count += 1;
  if (suggestions.experienceLevel) count += 1;
  if (suggestions.workPreference) count += 1;
  if (suggestions.summary) count += 1;
  if (suggestions.portfolioUrl) count += 1;
  if (suggestions.githubUrl) count += 1;
  if (suggestions.linkedinUrl) count += 1;
  if (suggestions.skillsToAdd && suggestions.skillsToAdd.length > 0) count += 1;
  return count;
}

function ActionIcon({
  icon,
  size = 22,
  className,
}: {
  icon: AssistantActionIcon;
  size?: number;
  className?: string;
}) {
  const iconName: AppIconName = (() => {
    switch (icon) {
      case "search":
        return "search";
      case "user":
        return "user";
      case "mic":
        return "interview";
      case "file":
        return "resume";
      case "scan":
        return "scanner";
      case "briefcase":
        return "briefcase";
      case "sparkles":
      default:
        return "sparkles";
    }
  })();
  return <AppIcon name={iconName} size={size} className={className} />;
}

function renderInlineFormatted(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded-md bg-black/[0.06] px-1.5 py-0.5 font-mono text-[12.5px] text-foreground dark:bg-white/[0.10]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function sanitizeExternalJobUrl(url?: string): string | null {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function isValidJobDetail(value: unknown): value is InlineJobDetail {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.title === "string" &&
    obj.title.trim().length > 0 &&
    typeof obj.company === "string" &&
    obj.company.trim().length > 0
  );
}

function isValidGeneratedResume(
  value: unknown
): value is GeneratedResumePayload {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.templateName === "string" &&
    obj.templateName.trim().length > 0 &&
    typeof obj.tailoredResume === "string" &&
    obj.tailoredResume.trim().length > 0
  );
}

function buildJobDescriptionText(
  job: InlineJobDetail | null | undefined
): string {
  if (!job) return "";
  if (job.fullDescription && job.fullDescription.trim()) {
    return job.fullDescription.trim();
  }
  const sections: string[] = [];
  const header = [job.title, job.company, job.location, job.workMode]
    .filter(Boolean)
    .join(" · ");
  if (header) sections.push(header);
  if (job.responsibilities && job.responsibilities.length > 0) {
    sections.push(
      `KEY RESPONSIBILITIES\n${job.responsibilities.map((r) => `- ${r}`).join("\n")}`
    );
  }
  if (job.requirements && job.requirements.length > 0) {
    sections.push(
      `REQUIREMENTS\n${job.requirements.map((r) => `- ${r}`).join("\n")}`
    );
  }
  if (job.benefits && job.benefits.length > 0) {
    sections.push(`BENEFITS\n${job.benefits.map((b) => `- ${b}`).join("\n")}`);
  }
  return sections.join("\n\n");
}

function InlineJobDetailCard({
  jobDetail,
  isBusy,
  isAlreadySaved,
  onBuildTailored,
  onSaveApplied,
}: {
  jobDetail: InlineJobDetail;
  isBusy: boolean;
  isAlreadySaved: boolean;
  onBuildTailored: () => void;
  onSaveApplied: () => void;
}) {
  const responsibilities = Array.isArray(jobDetail.responsibilities)
    ? jobDetail.responsibilities.filter((item) => Boolean(item?.trim()))
    : [];
  const requirements = Array.isArray(jobDetail.requirements)
    ? jobDetail.requirements.filter((item) => Boolean(item?.trim()))
    : [];
  const benefits = Array.isArray(jobDetail.benefits)
    ? jobDetail.benefits.filter((item) => Boolean(item?.trim()))
    : [];
  const hasFullDescription = Boolean(jobDetail.fullDescription?.trim());
  const isSparse = responsibilities.length === 0 && requirements.length === 0;

  const [showFullDescription, setShowFullDescription] =
    React.useState<boolean>(isSparse);
  const [justSaved, setJustSaved] = React.useState(false);

  const safeUrl = sanitizeExternalJobUrl(jobDetail.sourceUrl);
  const showSalary =
    Boolean(jobDetail.salaryRange?.trim()) &&
    jobDetail.salaryRange!.trim().toLowerCase() !== "salary not provided";
  const workModeLower = (jobDetail.workMode || "").toLowerCase();
  const workModeBadgeClass =
    workModeLower === "remote"
      ? "border-[var(--accent,var(--primary))]/25 bg-[var(--accent,var(--primary))]/12 text-[var(--accent,var(--primary))]"
      : workModeLower === "hybrid"
        ? "border-sky-500/25 bg-sky-500/10 text-sky-700 dark:border-sky-400/25 dark:bg-sky-400/10 dark:text-sky-300"
        : "border-black/[0.08] bg-black/[0.04] text-slate-700 dark:border-white/[0.10] dark:bg-white/[0.06] dark:text-white/75";

  const isSaved = isAlreadySaved || justSaved;

  const handleSave = () => {
    if (isSaved) return;
    onSaveApplied();
    setJustSaved(true);
  };

  return (
    <div className="mt-4 rounded-xl border border-[var(--surface-border)] bg-white/90 p-4 shadow-2xs dark:bg-[var(--surface-card)]">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold leading-snug text-[#0f172a] dark:text-[#eef1f8]">
            {jobDetail.title}
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-white/65">
            <span className="font-semibold text-[#1e293b] dark:text-white/90">
              {jobDetail.company}
            </span>
            {jobDetail.location && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <AppIcon name="location" size={15} />
                  {jobDetail.location}
                </span>
              </>
            )}
            {jobDetail.postedAgo && (
              <>
                <span aria-hidden="true">·</span>
                <span>{jobDetail.postedAgo}</span>
              </>
            )}
          </div>
        </div>

        {safeUrl && (
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--surface-border)] bg-[var(--surface-pill)] px-3 py-1.5 text-xs font-medium text-[#0f172a] transition-colors hover:bg-[var(--surface-pill-hover)] dark:text-white/90"
          >
            <span>Verify Posting</span>
            <span aria-hidden="true" className="text-xs leading-none">
              ↗
            </span>
          </a>
        )}
      </div>

      {/* Metadata Badges */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {jobDetail.workMode && (
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${workModeBadgeClass}`}
          >
            {jobDetail.workMode}
          </span>
        )}
        {showSalary && (
          <span className="inline-flex items-center rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-200">
            {jobDetail.salaryRange}
          </span>
        )}
        {jobDetail.source && (
          <span className="inline-flex items-center rounded-full border border-[var(--surface-border)] bg-[var(--surface-pill)] px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:text-white/70">
            Source: {jobDetail.source}
          </span>
        )}
      </div>

      {/* Auto-Translation Attribution Banner */}
      {jobDetail.translatedFrom && jobDetail.translatedFrom.trim() && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-sky-500/25 bg-sky-500/[0.07] px-3 py-2 text-xs text-sky-900 dark:border-sky-400/25 dark:bg-sky-400/[0.09] dark:text-sky-200">
          <AppIcon name="globe" size={16} className="mt-0.5 shrink-0" />
          <span>
            Translated from <strong>{jobDetail.translatedFrom}</strong> to
            English — click Verify Posting to view the original listing.
          </span>
        </div>
      )}

      {/* Structured Sections */}
      <div className="mt-4 space-y-3.5">
        {responsibilities.length > 0 && (
          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-white/55">
              Key Responsibilities
            </h4>
            <ul className="mt-1.5 space-y-1.5 text-[13px] leading-relaxed text-[#1e293b] dark:text-white/85">
              {responsibilities.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--accent,var(--primary))]"
                  />
                  <span className="min-w-0 flex-1">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {requirements.length > 0 && (
          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-white/55">
              Requirements
            </h4>
            <ul className="mt-1.5 space-y-1.5 text-[13px] leading-relaxed text-[#1e293b] dark:text-white/85">
              {requirements.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--accent,var(--primary))]"
                  />
                  <span className="min-w-0 flex-1">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {benefits.length > 0 && (
          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-white/55">
              Benefits
            </h4>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {benefits.map((benefit, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center rounded-full border border-[var(--surface-border)] bg-[var(--surface-pill)] px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:text-white/80"
                >
                  {benefit}
                </span>
              ))}
            </div>
          </div>
        )}

        {hasFullDescription && (
          <div>
            <button
              type="button"
              onClick={() => setShowFullDescription((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-slate-600 transition-colors hover:text-[#0f172a] dark:text-white/70 dark:hover:text-white"
            >
              {showFullDescription ? (
                <>
                  <span aria-hidden="true" className="text-xs leading-none">
                    ↑
                  </span>
                  <span>Hide Full Description</span>
                </>
              ) : (
                <>
                  <span aria-hidden="true" className="text-xs leading-none">
                    ↓
                  </span>
                  <span>Show Full Description</span>
                </>
              )}
            </button>

            {showFullDescription && (
              <div className="mt-2 max-h-[280px] overflow-y-auto rounded-lg border border-[var(--surface-border)] bg-[var(--surface-field)] p-3 text-xs leading-relaxed whitespace-pre-wrap text-slate-700 [scrollbar-width:none] dark:bg-[var(--surface-subcard,#101115)] dark:text-white/80 [&::-webkit-scrollbar]:hidden">
                {jobDetail.fullDescription}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Prominent Bottom CTA Bar */}
      <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-[var(--surface-border)] pt-3.5">
        <button
          type="button"
          disabled={isBusy}
          onClick={onBuildTailored}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--accent,var(--primary))] px-4 py-2 text-xs font-semibold text-[var(--accent-ink,var(--primary-foreground))] shadow-xs transition-all hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <AppIcon name="sparkles" size={16} />
          <span>Build Tailored Resume &amp; Cover Letter</span>
        </button>

        <button
          type="button"
          onClick={handleSave}
          disabled={isSaved}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
            isSaved
              ? "cursor-default border-[var(--accent,var(--primary))]/25 bg-[var(--accent,var(--primary))]/12 text-[var(--accent,var(--primary))]"
              : "cursor-pointer border-[var(--surface-border)] bg-[var(--surface-pill)] text-[#0f172a] hover:bg-[var(--surface-pill-hover)] dark:text-white/90"
          }`}
        >
          {isSaved ? (
            <>
              <AppIcon name="check" size={16} />
              <span>Saved ✓</span>
            </>
          ) : (
            <>
              <AppIcon name="bookmark" size={16} />
              <span>Save to Applied To</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

function InlineGeneratedResumeCard({
  generatedResume,
  isAlreadySaved,
  onOpenInBuilder,
  onSaveApplied,
}: {
  generatedResume: GeneratedResumePayload;
  isAlreadySaved: boolean;
  onOpenInBuilder: () => void;
  onSaveApplied: () => void;
}) {
  const [activeTab, setActiveTab] = React.useState<"resume" | "cover">(
    "resume"
  );
  const [copied, setCopied] = React.useState(false);
  const [justSaved, setJustSaved] = React.useState(false);
  const copyTimeoutRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (copyTimeoutRef.current !== null) {
        window.clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  const activeContent =
    activeTab === "resume"
      ? generatedResume.tailoredResume
      : generatedResume.coverLetter ||
        "No cover letter was generated for this run.";

  const handleCopy = async () => {
    if (!activeContent.trim()) return;
    try {
      await navigator.clipboard.writeText(activeContent);
      setCopied(true);
      if (copyTimeoutRef.current !== null) {
        window.clearTimeout(copyTimeoutRef.current);
      }
      copyTimeoutRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  const isSaved = isAlreadySaved || justSaved;

  const handleSave = () => {
    if (isSaved) return;
    onSaveApplied();
    setJustSaved(true);
  };

  return (
    <div className="mt-4 rounded-xl border border-[var(--surface-border)] bg-white/90 p-4 shadow-2xs dark:bg-[var(--surface-card)]">
      {/* Header: Best Template Pill + Reason */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent,var(--primary))]/35 bg-[var(--accent,var(--primary))]/15 px-3 py-1 text-xs font-semibold text-foreground">
          <AppIcon name="sparkles" size={16} />
          <span>Best Template: {generatedResume.templateName}</span>
        </span>

        {(generatedResume.targetRole || generatedResume.targetCompany) && (
          <span className="text-[11px] font-medium text-slate-500 dark:text-white/60">
            {[generatedResume.targetRole, generatedResume.targetCompany]
              .filter(Boolean)
              .join(" · ")}
          </span>
        )}
      </div>

      {generatedResume.templateReason && (
        <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-white/70">
          {generatedResume.templateReason}
        </p>
      )}

      {/* Tab Switcher */}
      <div className="mt-3.5 flex items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Tailored application documents"
          className="inline-flex rounded-lg border border-[var(--surface-border)] bg-[var(--surface-field)] p-0.5 dark:bg-[var(--surface-subcard,#101115)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "resume"}
            onClick={() => setActiveTab("resume")}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === "resume"
                ? "bg-white text-[#0f172a] shadow-2xs dark:bg-[var(--surface-pill)] dark:text-white"
                : "text-slate-600 hover:text-[#0f172a] dark:text-white/65 dark:hover:text-white"
            }`}
          >
            Tailored Resume
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "cover"}
            onClick={() => setActiveTab("cover")}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === "cover"
                ? "bg-white text-[#0f172a] shadow-2xs dark:bg-[var(--surface-pill)] dark:text-white"
                : "text-slate-600 hover:text-[#0f172a] dark:text-white/65 dark:hover:text-white"
            }`}
          >
            Cover Letter
          </button>
        </div>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--surface-border)] bg-[var(--surface-pill)] px-3 py-1 text-xs font-medium text-[#0f172a] transition-colors hover:bg-[var(--surface-pill-hover)] dark:text-white/90"
        >
          {copied ? (
            <>
              <AppIcon name="check" size={16} />
              <span>Copied ✓</span>
            </>
          ) : (
            <>
              <AppIcon name="copy" size={16} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      {/* Document Viewer */}
      <pre className="mt-3 max-h-[380px] overflow-y-auto rounded-lg border border-[var(--surface-border)] bg-[var(--surface-field)] p-3.5 font-mono text-xs leading-relaxed whitespace-pre-wrap text-[#0f172a] [scrollbar-width:none] dark:bg-[var(--surface-subcard,#101115)] dark:text-[#eef1f8] [&::-webkit-scrollbar]:hidden">
        {activeContent}
      </pre>

      {/* Action Buttons */}
      <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[var(--surface-border)] pt-3.5">
        <button
          type="button"
          onClick={onOpenInBuilder}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--accent,var(--primary))] px-4 py-2 text-xs font-semibold text-[var(--accent-ink,var(--primary-foreground))] shadow-xs transition-all hover:brightness-105 active:scale-[0.98]"
        >
          <span>Open in Resume Builder</span>
          <span aria-hidden="true" className="text-sm leading-none">
            ›
          </span>
        </button>

        <button
          type="button"
          onClick={handleSave}
          disabled={isSaved}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
            isSaved
              ? "cursor-default border-[var(--accent,var(--primary))]/25 bg-[var(--accent,var(--primary))]/12 text-[var(--accent,var(--primary))]"
              : "cursor-pointer border-[var(--surface-border)] bg-[var(--surface-pill)] text-[#0f172a] hover:bg-[var(--surface-pill-hover)] dark:text-white/90"
          }`}
        >
          {isSaved ? (
            <>
              <AppIcon name="check" size={16} />
              <span>Saved ✓</span>
            </>
          ) : (
            <>
              <AppIcon name="bookmark" size={16} />
              <span>Save to Applied To</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

function getProviderModelTooltip(
  providerId?: ProviderId,
  modelId?: string
): string {
  const resolvedProvider: ProviderId =
    providerId === "groq" ? "groq" : "gemini";
  const cfg = getProviderConfig(resolvedProvider);
  const foundModel = modelId
    ? cfg.models.find((m) => m.id === modelId)
    : cfg.models[0];
  const modelDisplay = foundModel?.label ?? modelId ?? cfg.models[0]?.label;
  return modelDisplay ? `${cfg.shortLabel} · ${modelDisplay}` : cfg.shortLabel;
}

function GeminiBrandIcon({ className }: { className?: string }) {
  const gradientId = React.useId();
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient
          id={gradientId}
          x1="1.5"
          y1="1.5"
          x2="22.5"
          y2="22.5"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#1BA1E3" />
          <stop offset="35%" stopColor="#5489D6" />
          <stop offset="70%" stopColor="#9B72CB" />
          <stop offset="100%" stopColor="#D96570" />
        </linearGradient>
      </defs>
      <path
        d="M12 1.5C12 7.3 7.3 12 1.5 12C7.3 12 12 16.7 12 22.5C12 16.7 16.7 12 22.5 12C16.7 12 12 7.3 12 1.5Z"
        fill={`url(#${gradientId})`}
      />
    </svg>
  );
}

function GroqBrandIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Sleek black-hole ring + diagonal forward slash */}
      <path
        d="M17.2 7.2A6.9 6.9 0 0 0 6.8 16.8M8.3 18.1A6.9 6.9 0 0 0 18.6 10.2"
        stroke="currentColor"
        strokeWidth="2.15"
        strokeLinecap="round"
      />
      <path
        d="M5 19L19.5 4.5"
        stroke="currentColor"
        strokeWidth="2.15"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ProviderBrandAvatar({
  providerId,
  modelId,
  pulsing = false,
}: {
  providerId?: ProviderId;
  modelId?: string;
  pulsing?: boolean;
}) {
  const isGroq = providerId === "groq";
  const tooltip = getProviderModelTooltip(providerId, modelId);

  return (
    <div className="group/provider relative mt-0.5 shrink-0">
      <span
        title={tooltip}
        aria-label={tooltip}
        className={`relative flex size-8 items-center justify-center rounded-full border shadow-2xs transition-transform duration-150 group-hover/provider:scale-105 ${
          isGroq
            ? "border-black/15 bg-[#0b0d12] text-white dark:border-white/[0.14] dark:bg-[#1E1F20] dark:text-white"
            : "border-[#9B72CB]/30 bg-[#4285F4]/[0.08] text-[#4285F4] dark:border-[#9B72CB]/35 dark:bg-[#4285F4]/[0.14]"
        }`}
      >
        {pulsing && (
          <span
            aria-hidden="true"
            className="absolute inset-0 animate-ping rounded-full bg-current opacity-20"
          />
        )}
        {isGroq ? (
          <GroqBrandIcon className="relative size-4" />
        ) : (
          <GeminiBrandIcon className="relative size-4" />
        )}
      </span>

      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-0 z-30 mb-1.5 whitespace-nowrap rounded-full border border-[var(--surface-border)] bg-[#0f172a] px-2.5 py-1 text-[11px] font-medium text-white opacity-0 shadow-md transition-opacity duration-150 group-hover/provider:opacity-100 dark:bg-[var(--surface-card)] dark:text-white/95"
      >
        {tooltip}
      </span>
    </div>
  );
}

function StreamingCursor() {
  return (
    <span
      aria-hidden="true"
      className="ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-[1px] bg-[var(--accent,var(--primary))] align-middle"
    />
  );
}

const HERO_HEADLINE_LEAD = "How can I help you ";
const HERO_HEADLINE_ACCENT = "today?";
const HERO_HEADLINE_TEXT = `${HERO_HEADLINE_LEAD}${HERO_HEADLINE_ACCENT}`;
let lastAnimatedHeroUserKey: string | null = null;

function HeroTypewriterHeading({
  userKey,
  darkPreset,
  customAccentHex,
}: {
  userKey: string;
  darkPreset?: DarkPresetId;
  customAccentHex?: string;
}) {
  const [visibleChars, setVisibleChars] = React.useState<number>(() =>
    lastAnimatedHeroUserKey === userKey ? HERO_HEADLINE_TEXT.length : 0
  );
  const [isTyping, setIsTyping] = React.useState<boolean>(
    () => lastAnimatedHeroUserKey !== userKey
  );

  React.useEffect(() => {
    if (lastAnimatedHeroUserKey === userKey) {
      return;
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      const immediateId = window.setTimeout(() => {
        lastAnimatedHeroUserKey = userKey;
        setVisibleChars(HERO_HEADLINE_TEXT.length);
        setIsTyping(false);
      }, 0);
      return () => window.clearTimeout(immediateId);
    }

    let count = 0;
    const intervalId = window.setInterval(() => {
      count += 1;
      setVisibleChars(count);
      if (count >= HERO_HEADLINE_TEXT.length) {
        lastAnimatedHeroUserKey = userKey;
        window.clearInterval(intervalId);
        setIsTyping(false);
      }
    }, 34);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [userKey]);

  const preset = getDarkPreset(darkPreset);
  const normalizedCustomAccent = normalizeHex(
    customAccentHex,
    preset.accentHex
  );
  const hasCustomAccent =
    normalizedCustomAccent !== normalizeHex(preset.accentHex, "#FFFFFF");
  const isMonoNeutral = preset.id === "mono" && !hasCustomAccent;

  const hue1 = hasCustomAccent ? normalizedCustomAccent : preset.glow1;
  const hueMid = hasCustomAccent ? normalizedCustomAccent : preset.accentHex;
  const hue2 = hasCustomAccent
    ? mixHex(normalizedCustomAccent, "#0f172a", 0.28)
    : preset.glow2;
  const hue3 = preset.glow3;

  const darkAccentGradient = isMonoNeutral
    ? "linear-gradient(105deg, #FFFFFF 0%, #D4D4D8 55%, #94A3B8 100%)"
    : `linear-gradient(105deg, ${mixHex(hue1, "#ffffff", 0.32)} 0%, ${hue1} 36%, ${hueMid} 76%, ${hue2} 100%)`;

  const lightAccentGradient = isMonoNeutral
    ? "linear-gradient(105deg, #0F172A 0%, #475569 100%)"
    : `linear-gradient(105deg, ${hueMid} 0%, ${hue2} 62%, ${hue3} 100%)`;

  const leadVisible = HERO_HEADLINE_LEAD.slice(
    0,
    Math.min(visibleChars, HERO_HEADLINE_LEAD.length)
  );
  const accentVisible =
    visibleChars > HERO_HEADLINE_LEAD.length
      ? HERO_HEADLINE_ACCENT.slice(0, visibleChars - HERO_HEADLINE_LEAD.length)
      : "";

  return (
    <div className="flex flex-col items-center">
      <h1
        aria-label={HERO_HEADLINE_TEXT}
        className="font-heading relative inline-block text-3xl font-semibold tracking-[-0.035em] leading-[1.12] sm:text-[52px]"
      >
        {/* Invisible ghost reserves exact final width so centered text never jitters */}
        <span aria-hidden="true" className="invisible select-none">
          {HERO_HEADLINE_TEXT}
        </span>

        {/* Light-mode editorial two-tone headline */}
        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center whitespace-nowrap dark:hidden"
        >
          <span
            className="whitespace-pre bg-clip-text text-transparent"
            style={{
              backgroundImage:
                "linear-gradient(180deg, #0B0E14 15%, #334155 100%)",
            }}
          >
            {leadVisible}
          </span>
          {accentVisible && (
            <span
              className="bg-clip-text text-transparent"
              style={{ backgroundImage: lightAccentGradient }}
            >
              {accentVisible}
            </span>
          )}
          {isTyping && (
            <span
              className="ml-1 inline-block h-[0.82em] w-[2.5px] animate-pulse rounded-full align-middle"
              style={{
                backgroundColor: isMonoNeutral ? "#0f172a" : hueMid,
              }}
            />
          )}
        </span>

        {/* Dark-mode luminous platinum + softly glowing theme accent headline */}
        <span
          aria-hidden="true"
          className="absolute inset-0 hidden items-center justify-center whitespace-nowrap dark:flex"
        >
          <span
            className="whitespace-pre bg-clip-text text-transparent"
            style={{
              backgroundImage:
                "linear-gradient(180deg, #FFFFFF 22%, rgba(226, 232, 240, 0.82) 100%)",
            }}
          >
            {leadVisible}
          </span>
          {accentVisible && (
            <span
              className="bg-clip-text text-transparent"
              style={{
                backgroundImage: darkAccentGradient,
                filter: isMonoNeutral
                  ? undefined
                  : `drop-shadow(0 0 22px color-mix(in srgb, ${hue1} 38%, transparent))`,
              }}
            >
              {accentVisible}
            </span>
          )}
          {isTyping && (
            <span
              className="ml-1 inline-block h-[0.82em] w-[2.5px] animate-pulse rounded-full align-middle"
              style={{ backgroundColor: isMonoNeutral ? "#FFFFFF" : hue1 }}
            />
          )}
        </span>
      </h1>
    </div>
  );
}

function AiThinkingCard({
  mode,
  providerId,
  modelId,
}: {
  mode: "thinking" | "uploading";
  providerId: ProviderId;
  modelId: string;
}) {
  const [stepIndex, setStepIndex] = React.useState(0);
  const labels =
    mode === "uploading" ? UPLOADING_STATUS_LABELS : THINKING_STATUS_LABELS;

  React.useEffect(() => {
    const intervalId = window.setInterval(() => {
      setStepIndex((prev) => (prev + 1) % labels.length);
    }, 1600);
    return () => {
      window.clearInterval(intervalId);
    };
  }, [labels.length]);

  const activeLabel = labels[stepIndex % labels.length];

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex shrink-0 items-start gap-3.5 sm:gap-4"
    >
      <ProviderBrandAvatar
        providerId={providerId}
        modelId={modelId}
        pulsing
      />

      <div className="min-w-0 flex-1 rounded-2xl border border-[var(--surface-border)] bg-white/90 px-4 py-3 sm:px-5 dark:bg-[var(--surface-card)]">
        <div className="flex items-center gap-2">
          <span className="text-[13px] font-medium text-[#0f172a] dark:text-[#eef1f8]">
            {activeLabel}
          </span>
          <span
            aria-hidden="true"
            className="inline-flex items-center gap-1 pt-0.5"
          >
            <span
              className="size-1.5 animate-bounce rounded-full bg-[var(--accent,var(--primary))]"
              style={{ animationDelay: "0ms" }}
            />
            <span
              className="size-1.5 animate-bounce rounded-full bg-[var(--accent,var(--primary))]"
              style={{ animationDelay: "150ms" }}
            />
            <span
              className="size-1.5 animate-bounce rounded-full bg-[var(--accent,var(--primary))]"
              style={{ animationDelay: "300ms" }}
            />
          </span>
        </div>

        <div className="mt-3 space-y-2" aria-hidden="true">
          <div className="h-2.5 w-3/4 animate-pulse rounded-full bg-black/[0.07] dark:bg-white/[0.09]" />
          <div
            className="h-2.5 w-1/2 animate-pulse rounded-full bg-black/[0.07] dark:bg-white/[0.09]"
            style={{ animationDelay: "200ms" }}
          />
        </div>
      </div>
    </div>
  );
}

function FormattedReplyContent({
  content,
  isStreaming = false,
}: {
  content: string;
  isStreaming?: boolean;
}) {
  const blocks = content
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  if (blocks.length === 0 && isStreaming) {
    return (
      <div className="min-h-[1.5rem] text-[15px] leading-relaxed text-[#0f172a] dark:text-[#eef1f8]">
        <StreamingCursor />
      </div>
    );
  }

  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-[#0f172a] dark:text-[#eef1f8]">
      {blocks.map((block, blockIdx) => {
        const isLastBlock = blockIdx === blocks.length - 1;
        const lines = block
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean);

        const isBulletList =
          lines.length > 0 &&
          lines.every((line) => /^([-•*]|\d+[.)])\s+/.test(line));

        if (isBulletList) {
          return (
            <ul key={blockIdx} className="space-y-1.5 pl-1">
              {lines.map((line, lineIdx) => {
                const cleaned = line.replace(/^([-•*]|\d+[.)])\s+/, "");
                const isLastLine = isLastBlock && lineIdx === lines.length - 1;
                return (
                  <li key={lineIdx} className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--accent,var(--primary))]"
                    />
                    <span className="min-w-0 flex-1">
                      {renderInlineFormatted(cleaned)}
                      {isStreaming && isLastLine && <StreamingCursor />}
                    </span>
                  </li>
                );
              })}
            </ul>
          );
        }

        const hasMixedBullets = lines.some((line) =>
          /^([-•*]|\d+[.)])\s+/.test(line)
        );
        if (hasMixedBullets) {
          return (
            <div key={blockIdx} className="space-y-1.5">
              {lines.map((line, lineIdx) => {
                const isBullet = /^([-•*]|\d+[.)])\s+/.test(line);
                const isLastLine = isLastBlock && lineIdx === lines.length - 1;
                if (isBullet) {
                  const cleaned = line.replace(/^([-•*]|\d+[.)])\s+/, "");
                  return (
                    <div
                      key={lineIdx}
                      className="flex items-start gap-2.5 pl-1"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--accent,var(--primary))]"
                      />
                      <span className="min-w-0 flex-1">
                        {renderInlineFormatted(cleaned)}
                        {isStreaming && isLastLine && <StreamingCursor />}
                      </span>
                    </div>
                  );
                }
                return (
                  <p key={lineIdx} className="leading-relaxed">
                    {renderInlineFormatted(line)}
                    {isStreaming && isLastLine && <StreamingCursor />}
                  </p>
                );
              })}
            </div>
          );
        }

        return (
          <p key={blockIdx} className="whitespace-pre-line leading-relaxed">
            {renderInlineFormatted(block)}
            {isStreaming && isLastBlock && <StreamingCursor />}
          </p>
        );
      })}
    </div>
  );
}

function mixHex(hexA: string, hexB: string, weightA: number): string {
  const a = normalizeHex(hexA, "#0F172A").slice(1);
  const b = normalizeHex(hexB, "#0F172A").slice(1);
  const w = Math.max(0, Math.min(1, weightA));
  const inv = 1 - w;
  const r = Math.round(
    parseInt(a.slice(0, 2), 16) * w + parseInt(b.slice(0, 2), 16) * inv
  );
  const g = Math.round(
    parseInt(a.slice(2, 4), 16) * w + parseInt(b.slice(2, 4), 16) * inv
  );
  const bl = Math.round(
    parseInt(a.slice(4, 6), 16) * w + parseInt(b.slice(4, 6), 16) * inv
  );
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${bl.toString(16).padStart(2, "0")}`;
}

/**
 * Pure CSS + SVG luminous horizon backdrop that adapts dynamically to every
 * active Job Pilot theme preset (Mono, Aurora, Sunset, Ocean, Orchid, Ember),
 * custom theme colors, and light/dark mode with zero backdrop-filter cost.
 */
function HorizonBackdrop({
  darkPreset,
  customAccentHex,
}: {
  darkPreset?: DarkPresetId;
  customAccentHex?: string;
}) {
  const preset = getDarkPreset(darkPreset);
  const normalizedCustomAccent = normalizeHex(customAccentHex, preset.accentHex);
  const hasCustomAccent =
    normalizedCustomAccent !== normalizeHex(preset.accentHex, "#FFFFFF");
  const isMonoNeutral = preset.id === "mono" && !hasCustomAccent;

  const hue1 = isMonoNeutral
    ? "#94A3B8"
    : hasCustomAccent
      ? normalizedCustomAccent
      : preset.glow1;
  const hue2 = isMonoNeutral ? "#334155" : preset.glow2;
  const hue3 = isMonoNeutral ? "#1E293B" : preset.glow3;

  // Light-mode SVG wave colors: unified silky formula across ALL themes (including Mono)
  const lightWaveStrokePrimaryMid = mixHex(hue1, "#0f172a", 0.52);
  const lightWaveStrokePrimaryEdge = mixHex(hue2, "#0f172a", 0.45);
  const lightWaveStrokeSecondaryMid = mixHex(hue2, "#0f172a", 0.45);
  const lightWaveStrokeSecondaryEdge = mixHex(hue3, "#0f172a", 0.45);
  const lightWaveFill1 = mixHex(hue1, "#0f172a", 0.45);
  const lightWaveFill2 = mixHex(hue2, "#0f172a", 0.42);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      style={{ transform: "translateZ(0)" }}
    >
      {/* DARK MODE: Deep obsidian top fading into a radiant bottom-up aurora horizon */}
      <div className="absolute inset-0 hidden dark:block">
        {/* Deep dark sky canvas */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, #000000 0%, #000000 50%, color-mix(in srgb, var(--bg, #000000) 86%, var(--glow-2, #6366f1) 14%) 100%)",
          }}
        />

        {/* Primary bottom-up sweeping aurora horizon glow */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 95% 68% at 50% 105%, color-mix(in srgb, var(--glow-1) 72%, #ffffff 18%) 0%, color-mix(in srgb, var(--glow-1) 52%, var(--glow-2)) 34%, color-mix(in srgb, var(--glow-2) 28%, transparent) 64%, transparent 86%)",
          }}
        />

        {/* Secondary left horizon bloom */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 62% 52% at 14% 102%, color-mix(in srgb, var(--glow-2) 52%, transparent) 0%, color-mix(in srgb, var(--glow-3) 32%, transparent) 44%, transparent 78%)",
          }}
        />

        {/* Secondary right horizon bloom */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 62% 52% at 86% 102%, color-mix(in srgb, var(--glow-3) 50%, transparent) 0%, color-mix(in srgb, var(--glow-1) 28%, transparent) 46%, transparent 78%)",
          }}
        />

        {/* Crisp luminous horizon core glow right at the base */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 68% 24% at 50% 102%, color-mix(in srgb, var(--glow-1) 46%, #ffffff 28%) 0%, color-mix(in srgb, var(--glow-1) 18%, transparent) 55%, transparent 84%)",
          }}
        />

        {/* Subtle upper dark vignette for crisp display typography contrast */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(0, 0, 0, 0.96) 0%, rgba(0, 0, 0, 0.64) 28%, rgba(0, 0, 0, 0.12) 56%, transparent 78%)",
          }}
        />

        {/* Subtle vertical architectural light columns */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "repeating-linear-gradient(90deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 1px, transparent 1px, transparent 72px)",
            maskImage:
              "linear-gradient(to top, black 0%, rgba(0,0,0,0.45) 45%, transparent 82%)",
            WebkitMaskImage:
              "linear-gradient(to top, black 0%, rgba(0,0,0,0.45) 45%, transparent 82%)",
          }}
        />
      </div>

      {/* LIGHT MODE: Crisp bright white top blooming into a theme-reactive dark horizon */}
      <div className="absolute inset-0 block dark:hidden">
        {/* Clean crisp bright white upper canvas */}
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(180deg, #ffffff 0%, #ffffff 42%, color-mix(in srgb, ${hue2} 10%, #f1f5f9) 100%)`,
          }}
        />

        {/* Primary dramatic bottom-up dark horizon glow tinted with active theme hues */}
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(ellipse 96% 66% at 50% 106%, color-mix(in srgb, ${hue1} 42%, #0c1018) 0%, color-mix(in srgb, ${hue1} 58%, #161d2b) 28%, color-mix(in srgb, ${hue2} 44%, #1e293b) 52%, color-mix(in srgb, ${hue2} 18%, transparent) 72%, transparent 86%)`,
          }}
        />

        {/* Left & right dark horizon blooms tinted with hue2 & hue3 */}
        <div
          className="absolute inset-0"
          style={{
            opacity: 0.78,
            background: [
              `radial-gradient(ellipse 62% 52% at 14% 100%, color-mix(in srgb, ${hue2} 46%, #111827) 0%, color-mix(in srgb, ${hue2} 28%, #1e293b) 38%, color-mix(in srgb, ${hue2} 12%, transparent) 62%, transparent 78%)`,
              `radial-gradient(ellipse 62% 52% at 86% 102%, color-mix(in srgb, ${hue3} 46%, #111827) 0%, color-mix(in srgb, ${hue3} 28%, #1e293b) 40%, color-mix(in srgb, ${hue3} 12%, transparent) 64%, transparent 78%)`,
            ].join(", "),
          }}
        />

        {/* Deep anchored bottom horizon core */}
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(ellipse 72% 28% at 50% 103%, color-mix(in srgb, ${hue1} 36%, #0b0f19) 0%, color-mix(in srgb, ${hue1} 22%, rgba(15, 20, 34, 0.42)) 50%, transparent 82%)`,
          }}
        />

        {/* Crisp upper white clarity veil so black display typography stays razor-sharp */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(255, 255, 255, 0.98) 0%, rgba(255, 255, 255, 0.72) 26%, transparent 56%)",
          }}
        />

        {/* Visible dark vertical architectural light columns */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "repeating-linear-gradient(90deg, rgba(15,23,42,0.085) 0px, rgba(15,23,42,0.085) 1px, transparent 1px, transparent 72px)",
            maskImage:
              "linear-gradient(to top, black 0%, rgba(0,0,0,0.48) 45%, transparent 82%)",
            WebkitMaskImage:
              "linear-gradient(to top, black 0%, rgba(0,0,0,0.48) 45%, transparent 82%)",
          }}
        />

        {/* Crisp theme-reactive dark sweeping SVG wave ribbons in light mode */}
        <svg
          viewBox="0 0 1440 190"
          preserveAspectRatio="none"
          className="absolute inset-x-0 bottom-0 h-28 w-full sm:h-40"
        >
          <defs>
            <linearGradient
              id="horizon-light-wave-stroke-1"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="0%"
            >
              <stop offset="0%" stopColor={lightWaveStrokePrimaryEdge} stopOpacity="0" />
              <stop offset="22%" stopColor={lightWaveStrokePrimaryEdge} stopOpacity="0.52" />
              <stop offset="50%" stopColor={lightWaveStrokePrimaryMid} stopOpacity="0.68" />
              <stop offset="78%" stopColor={lightWaveStrokePrimaryEdge} stopOpacity="0.52" />
              <stop offset="100%" stopColor={lightWaveStrokePrimaryEdge} stopOpacity="0" />
            </linearGradient>
            <linearGradient
              id="horizon-light-wave-stroke-2"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="0%"
            >
              <stop offset="0%" stopColor={lightWaveStrokeSecondaryEdge} stopOpacity="0" />
              <stop offset="26%" stopColor={lightWaveStrokeSecondaryMid} stopOpacity="0.34" />
              <stop offset="54%" stopColor={lightWaveStrokePrimaryMid} stopOpacity="0.46" />
              <stop offset="82%" stopColor={lightWaveStrokeSecondaryEdge} stopOpacity="0.34" />
              <stop offset="100%" stopColor={lightWaveStrokeSecondaryEdge} stopOpacity="0" />
            </linearGradient>
            <linearGradient
              id="horizon-light-wave-fill-1"
              x1="0%"
              y1="0%"
              x2="0%"
              y2="100%"
            >
              <stop offset="0%" stopColor={lightWaveFill1} stopOpacity="0.24" />
              <stop offset="100%" stopColor={lightWaveFill1} stopOpacity="0.08" />
            </linearGradient>
            <linearGradient
              id="horizon-light-wave-fill-2"
              x1="0%"
              y1="0%"
              x2="0%"
              y2="100%"
            >
              <stop offset="0%" stopColor={lightWaveFill2} stopOpacity="0.38" />
              <stop offset="100%" stopColor={lightWaveFill2} stopOpacity="0.16" />
            </linearGradient>
          </defs>

          {/* Soft translucent dark wave fill under primary curve */}
          <path
            d="M-40,126 C240,52 460,164 760,104 C1040,48 1240,128 1480,84 L1480,190 L-40,190 Z"
            fill="url(#horizon-light-wave-fill-1)"
          />

          {/* Deeper translucent dark wave fill under lower curve */}
          <path
            d="M-40,154 C280,108 510,182 820,126 C1090,78 1280,152 1480,118 L1480,190 L-40,190 Z"
            fill="url(#horizon-light-wave-fill-2)"
          />

          {/* Primary dark sweeping wave ribbon */}
          <path
            d="M-40,126 C240,52 460,164 760,104 C1040,48 1240,128 1480,84"
            fill="none"
            stroke="url(#horizon-light-wave-stroke-1)"
            strokeWidth="1.75"
          />

          {/* Secondary dark sweeping wave ribbon */}
          <path
            d="M-40,154 C280,108 510,182 820,126 C1090,78 1280,152 1480,118"
            fill="none"
            stroke="url(#horizon-light-wave-stroke-2)"
            strokeWidth="1.35"
          />
        </svg>
      </div>

      {/* Dual flowing translucent luminous wave ribbons at the bottom edge (dark mode) */}
      <svg
        viewBox="0 0 1440 190"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 hidden h-28 w-full sm:h-40 dark:block"
      >
        <defs>
          <linearGradient
            id="horizon-wave-stroke-1"
            x1="0%"
            y1="0%"
            x2="100%"
            y2="0%"
          >
            <stop offset="0%" stopColor="var(--glow-2, #818cf8)" stopOpacity="0" />
            <stop offset="28%" stopColor="#ffffff" stopOpacity="0.42" />
            <stop offset="52%" stopColor="var(--glow-1, #ffffff)" stopOpacity="0.62" />
            <stop offset="76%" stopColor="#ffffff" stopOpacity="0.38" />
            <stop offset="100%" stopColor="var(--glow-3, #6366f1)" stopOpacity="0" />
          </linearGradient>
          <linearGradient
            id="horizon-wave-stroke-2"
            x1="0%"
            y1="0%"
            x2="100%"
            y2="0%"
          >
            <stop offset="0%" stopColor="var(--glow-3, #6366f1)" stopOpacity="0" />
            <stop offset="30%" stopColor="var(--glow-1, #ffffff)" stopOpacity="0.35" />
            <stop offset="55%" stopColor="#ffffff" stopOpacity="0.52" />
            <stop offset="82%" stopColor="var(--glow-2, #818cf8)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <linearGradient
            id="horizon-wave-fill"
            x1="0%"
            y1="0%"
            x2="0%"
            y2="100%"
          >
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Soft ribbon wash under primary wave */}
        <path
          d="M-40,126 C240,52 460,164 760,104 C1040,48 1240,128 1480,84 L1480,190 L-40,190 Z"
          fill="url(#horizon-wave-fill)"
          className="opacity-70 dark:opacity-55"
        />

        {/* Sweeping translucent wave ribbon 1 */}
        <path
          d="M-40,126 C240,52 460,164 760,104 C1040,48 1240,128 1480,84"
          fill="none"
          stroke="url(#horizon-wave-stroke-1)"
          strokeWidth="1.75"
          className="opacity-75 dark:opacity-85"
        />

        {/* Sweeping translucent wave ribbon 2 */}
        <path
          d="M-40,154 C280,108 510,182 820,126 C1090,78 1280,152 1480,118"
          fill="none"
          stroke="url(#horizon-wave-stroke-2)"
          strokeWidth="1.4"
          className="opacity-65 dark:opacity-75"
        />
      </svg>
    </div>
  );
}

function AiOrbEmblem({ size = "md" }: { size?: "md" | "sm" }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center"
    >
      <JobPilotMark size={size === "sm" ? 20 : 24} />
    </span>
  );
}

function AiQueryPrefill({ onQuery }: { onQuery: (q: string) => void }) {
  const searchParams = useSearchParams();
  const appliedQueryRef = React.useRef<string | null>(null);
  const query = searchParams.get("q");

  React.useEffect(() => {
    const cleaned = query?.trim() ?? "";
    if (!cleaned || appliedQueryRef.current === cleaned) return;
    appliedQueryRef.current = cleaned;
    onQuery(cleaned);
  }, [onQuery, query]);

  return null;
}

export default function AiCopilotPage() {
  const router = useRouter();
  const {
    settings,
    updateSettings,
    user,
    userProfile,
    updateUserProfile,
    profileToResumeText,
    appliedJobs,
    saveToApplied,
    setWorkspaceDraft,
    setSelectedJob,
    history,
  } = useJobPilot();

  const [provider, setProvider] = React.useState<ProviderId>(
    DEFAULT_PROVIDER_ID
  );
  const [model, setModel] = React.useState<string>(DEFAULT_MODEL_ID);
  const userPickedModelRef = React.useRef(false);

  const [messages, setMessages] = React.useState<CopilotMessage[]>([]);
  const [remainingDay, setRemainingDay] = React.useState<number | null>(null);
  const [sessionHydrated, setSessionHydrated] = React.useState(false);

  const [draft, setDraft] = React.useState("");
  const [isSending, setIsSending] = React.useState(false);
  const [isUploadingResume, setIsUploadingResume] = React.useState(false);
  const [streamingMessageId, setStreamingMessageId] = React.useState<
    string | null
  >(null);
  const [streamingVisibleChars, setStreamingVisibleChars] = React.useState(0);
  const [errorState, setErrorState] = React.useState<ApiErrorState | null>(
    null
  );
  const [highlightUpload, setHighlightUpload] = React.useState(false);
  const [showScrollToBottom, setShowScrollToBottom] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const scrollContainerRef = React.useRef<HTMLDivElement | null>(null);
  const latestAssistantRef = React.useRef<HTMLDivElement | null>(null);
  const scrolledToTopMessageIdRef = React.useRef<string | null>(null);
  const forceScrollRef = React.useRef(false);
  const userScrolledAwayRef = React.useRef(false);
  const isProgrammaticScrollRef = React.useRef(false);
  const programmaticScrollTimeoutRef = React.useRef<number | null>(null);
  const lastScrollTopRef = React.useRef(0);
  const touchStartYRef = React.useRef<number | null>(null);
  const highlightTimeoutRef = React.useRef<number | null>(null);

  const isBusy = isSending || isUploadingResume;
  const isHeroMode = messages.length === 0;

  const profileCompleteness = React.useMemo(
    () => computeProfileCompleteness(userProfile),
    [userProfile]
  );

  const resumeText = React.useMemo(
    () => profileToResumeText(userProfile),
    [profileToResumeText, userProfile]
  );

  const recentJobs = React.useMemo<InlineJobCardItem[]>(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const candidate = messages[i];
      if (
        candidate?.role === "assistant" &&
        Array.isArray(candidate.jobs) &&
        candidate.jobs.length > 0
      ) {
        return candidate.jobs;
      }
    }
    return [];
  }, [messages]);

  const activeJob = React.useMemo<InlineJobDetail | null>(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const candidate = messages[i];
      if (candidate?.role === "assistant" && candidate.jobDetail) {
        return candidate.jobDetail;
      }
    }
    return null;
  }, [messages]);

  const activeProviderConfig = React.useMemo(
    () => getProviderConfig(provider),
    [provider]
  );

  const activeModelOption = React.useMemo(
    () =>
      activeProviderConfig.models.find((m) => m.id === model) ??
      activeProviderConfig.models[0],
    [activeProviderConfig, model]
  );

  // Sync initial provider/model from saved settings before user makes a manual change
  React.useEffect(() => {
    if (userPickedModelRef.current) return;
    let cancelled = false;
    async function syncDefaults() {
      await Promise.resolve();
      if (cancelled || userPickedModelRef.current) return;
      const nextProvider: ProviderId =
        settings.defaultProvider === "groq" ? "groq" : "gemini";
      const candidateModel =
        settings.defaultModel ||
        settings.defaultGeminiModel ||
        getDefaultModelForProvider(nextProvider);
      const safeModel = isAllowedProviderAndModel(nextProvider, candidateModel)
        ? candidateModel
        : getDefaultModelForProvider(nextProvider);
      setProvider(nextProvider);
      setModel(safeModel);
    }
    void syncDefaults();
    return () => {
      cancelled = true;
    };
  }, [
    settings.defaultProvider,
    settings.defaultModel,
    settings.defaultGeminiModel,
  ]);

  // Hydrate persisted conversation from sessionStorage
  React.useEffect(() => {
    let cancelled = false;
    async function hydrateSession() {
      await Promise.resolve();
      if (cancelled || typeof window === "undefined") return;
      try {
        const raw = window.sessionStorage.getItem(CHAT_SESSION_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedCopilotSession>;
          if (Array.isArray(parsed.messages)) {
            const safeMessages = parsed.messages.filter(
              (item): item is CopilotMessage =>
                Boolean(
                  item &&
                    typeof item === "object" &&
                    typeof item.id === "string" &&
                    (item.role === "user" || item.role === "assistant") &&
                    typeof item.content === "string"
                )
            );
            setMessages(safeMessages);
          }
          if (
            typeof parsed.remainingDay === "number" &&
            Number.isFinite(parsed.remainingDay)
          ) {
            setRemainingDay(parsed.remainingDay);
          }
        }
      } catch {
        // Ignore corrupt or inaccessible sessionStorage
      } finally {
        if (!cancelled) {
          setSessionHydrated(true);
        }
      }
    }
    void hydrateSession();
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist conversation to sessionStorage
  React.useEffect(() => {
    if (!sessionHydrated || typeof window === "undefined") return;
    try {
      const payload: PersistedCopilotSession = {
        messages: messages.slice(-40),
        remainingDay,
      };
      window.sessionStorage.setItem(CHAT_SESSION_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota issues
    }
  }, [messages, remainingDay, sessionHydrated]);

  const streamingMessage = React.useMemo(
    () =>
      streamingMessageId
        ? (messages.find((m) => m.id === streamingMessageId) ?? null)
        : null,
    [messages, streamingMessageId]
  );

  // Progressive streaming reveal for newly arrived assistant replies
  React.useEffect(() => {
    if (!streamingMessage) return;

    const totalLength = streamingMessage.content.length;
    let rafId = 0;
    let lastTick = performance.now();
    let visible = 0;

    if (totalLength === 0) {
      rafId = window.requestAnimationFrame(() => {
        setStreamingVisibleChars(0);
        setStreamingMessageId(null);
      });
      return () => window.cancelAnimationFrame(rafId);
    }

    const step = (now: number) => {
      const elapsed = now - lastTick;
      if (elapsed >= 16) {
        const charsToAdd = Math.max(
          24,
          Math.round((elapsed / 16) * 24)
        );
        visible = Math.min(totalLength, visible + charsToAdd);
        lastTick = now;
        setStreamingVisibleChars(visible);

        if (visible >= totalLength) {
          setStreamingMessageId(null);
          return;
        }
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [streamingMessage]);

  const scrollContainerTo = React.useCallback(
    (top: number, behavior: ScrollBehavior) => {
      const target = scrollContainerRef.current;
      if (!target) return;
      isProgrammaticScrollRef.current = true;
      if (programmaticScrollTimeoutRef.current !== null) {
        window.clearTimeout(programmaticScrollTimeoutRef.current);
      }
      target.scrollTo({ top, behavior });
      programmaticScrollTimeoutRef.current = window.setTimeout(
        () => {
          isProgrammaticScrollRef.current = false;
          programmaticScrollTimeoutRef.current = null;
        },
        behavior === "smooth" ? 650 : 80
      );
    },
    []
  );

  const handleThreadWheel = React.useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      if (e.deltaY < 0) {
        isProgrammaticScrollRef.current = false;
        userScrolledAwayRef.current = true;
        const el = scrollContainerRef.current;
        if (el) {
          const distanceFromBottom =
            el.scrollHeight - el.scrollTop - el.clientHeight;
          setShowScrollToBottom(distanceFromBottom > 180);
        }
      }
    },
    []
  );

  const handleThreadTouchStart = React.useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      touchStartYRef.current = e.touches[0]?.clientY ?? null;
    },
    []
  );

  const handleThreadTouchMove = React.useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const startY = touchStartYRef.current;
      const currentY = e.touches[0]?.clientY;
      if (startY !== null && typeof currentY === "number") {
        if (currentY - startY > 8) {
          isProgrammaticScrollRef.current = false;
          userScrolledAwayRef.current = true;
          const el = scrollContainerRef.current;
          if (el) {
            const distanceFromBottom =
              el.scrollHeight - el.scrollTop - el.clientHeight;
            setShowScrollToBottom(distanceFromBottom > 180);
          }
        }
      }
    },
    []
  );

  const handleThreadScroll = React.useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight;

    if (distanceFromBottom <= 80) {
      userScrolledAwayRef.current = false;
      setShowScrollToBottom(false);
    } else if (!isProgrammaticScrollRef.current) {
      if (el.scrollTop < lastScrollTopRef.current - 4) {
        userScrolledAwayRef.current = true;
      }
      setShowScrollToBottom(
        userScrolledAwayRef.current && distanceFromBottom > 180
      );
    } else {
      setShowScrollToBottom(
        userScrolledAwayRef.current && distanceFromBottom > 180
      );
    }

    lastScrollTopRef.current = el.scrollTop;
  }, []);

  const handleJumpToLatest = React.useCallback(() => {
    userScrolledAwayRef.current = false;
    setShowScrollToBottom(false);
    const target = scrollContainerRef.current;
    if (!target) return;
    scrollContainerTo(target.scrollHeight, "smooth");
  }, [scrollContainerTo]);

  // Smart auto-scroll directly on scrollContainerRef:
  // - While sending/uploading (and user hasn't scrolled away): scroll smoothly to bottom.
  // - When an assistant message renders (after first visible chars or non-streaming):
  //   - If it has structured cards (jobs/jobDetail/generatedResume) or is taller than 62% of the viewport,
  //     scroll smoothly ONCE to the top of that assistant reply inside scrollContainer.
  //   - Otherwise (text reply / follow-up), follow the bottom smoothly throughout streaming and on completion.
  React.useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const shouldForce = forceScrollRef.current;
    if (shouldForce) {
      forceScrollRef.current = false;
      userScrolledAwayRef.current = false;
    }

    const rafId = window.requestAnimationFrame(() => {
      const target = scrollContainerRef.current;
      if (!target) return;

      if (isSending || isUploadingResume) {
        scrolledToTopMessageIdRef.current = null;
        if (!userScrolledAwayRef.current) {
          scrollContainerTo(target.scrollHeight, "smooth");
        }
        return;
      }

      const newestMsg = messages[messages.length - 1];
      if (newestMsg && newestMsg.role === "assistant") {
        const isStreamingThisMsg = newestMsg.id === streamingMessageId;
        if (isStreamingThisMsg && streamingVisibleChars === 0) {
          return;
        }
        if (userScrolledAwayRef.current) {
          return;
        }

        const assistantEl = latestAssistantRef.current;
        const hasStructuredCard = Boolean(
          (newestMsg.jobs && newestMsg.jobs.length > 0) ||
            newestMsg.jobDetail ||
            newestMsg.generatedResume
        );
        const isTallReply =
          assistantEl !== null &&
          assistantEl.offsetHeight > target.clientHeight * 0.62;

        if (hasStructuredCard || isTallReply) {
          if (
            scrolledToTopMessageIdRef.current !== newestMsg.id &&
            assistantEl
          ) {
            scrolledToTopMessageIdRef.current = newestMsg.id;
            const containerRect = target.getBoundingClientRect();
            const msgRect = assistantEl.getBoundingClientRect();
            const msgTopInScroll = Math.max(
              0,
              target.scrollTop + (msgRect.top - containerRect.top) - 16
            );
            scrollContainerTo(msgTopInScroll, "smooth");
          }
          return;
        }

        if (scrolledToTopMessageIdRef.current === newestMsg.id) {
          return;
        }

        const shouldSmooth = shouldForce || !isStreamingThisMsg;
        scrollContainerTo(
          target.scrollHeight,
          shouldSmooth ? "smooth" : "auto"
        );
        return;
      }

      if (!shouldForce && userScrolledAwayRef.current) return;

      scrollContainerTo(target.scrollHeight, shouldForce ? "smooth" : "auto");
    });

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [
    messages,
    isSending,
    isUploadingResume,
    streamingVisibleChars,
    streamingMessageId,
    scrollContainerTo,
  ]);

  // Auto-resize active textarea
  React.useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const maxHeight = isHeroMode ? 180 : 132;
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
  }, [draft, isHeroMode]);

  // Clean up timers on unmount
  React.useEffect(() => {
    return () => {
      if (highlightTimeoutRef.current !== null) {
        window.clearTimeout(highlightTimeoutRef.current);
      }
      if (programmaticScrollTimeoutRef.current !== null) {
        window.clearTimeout(programmaticScrollTimeoutRef.current);
      }
    };
  }, []);

  const triggerUploadHighlight = React.useCallback(() => {
    setHighlightUpload(true);
    if (highlightTimeoutRef.current !== null) {
      window.clearTimeout(highlightTimeoutRef.current);
    }
    highlightTimeoutRef.current = window.setTimeout(() => {
      setHighlightUpload(false);
    }, 8000);
  }, []);

  const handleProviderChange = (nextProvider: ProviderId) => {
    userPickedModelRef.current = true;
    setProvider(nextProvider);
    setModel(getDefaultModelForProvider(nextProvider));
  };

  const handleModelChange = (nextModel: string) => {
    userPickedModelRef.current = true;
    setModel(nextModel);
  };

  const handleNewChat = () => {
    scrolledToTopMessageIdRef.current = null;
    userScrolledAwayRef.current = false;
    setShowScrollToBottom(false);
    setMessages([]);
    setStreamingMessageId(null);
    setStreamingVisibleChars(0);
    setErrorState(null);
    setHighlightUpload(false);
    setDraft("");
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(CHAT_SESSION_KEY);
      } catch {
        // Ignore storage errors
      }
    }
  };

  const buildSmartPrompt = React.useCallback(
    (pillId: QuickPillId): string => {
      const role = userProfile.targetRole.trim();
      const topSkills = userProfile.skills
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6);
      const workPref =
        userProfile.workPreference && userProfile.workPreference !== "Any"
          ? `${userProfile.workPreference} `
          : "";

      switch (pillId) {
        case "find-job":
          if (role && topSkills.length > 0) {
            return `Help me find ${workPref}${role} jobs matching my skills (${topSkills.join(", ")}). Suggest the strongest job searches I should run right now.`;
          }
          if (role) {
            return `Help me find ${workPref}${role} openings right now and suggest the best search terms to use on Find Jobs.`;
          }
          return "I want to look for a job. Ask what target role and work style I'm aiming for, or suggest how I should start searching live openings.";
        case "fill-profile":
          return "Help me fill out and complete my Job Pilot User Profile. Tell me what key fields are missing right now and what details I can share (or I can upload my resume directly here).";
        case "interview-prep":
          return `Help me prepare for ${role ? `${role} (${userProfile.experienceLevel})` : "upcoming technical and behavioral"} interviews. Should I start with an AI mock interview or a 5-question technical quiz? Give me a quick warm-up prompt too.`;
        case "tailor-resume":
        default:
          return `Help me tailor my ATS resume and cover letter${role ? ` for ${role} roles` : ""}. What high-impact improvements should I focus on first?`;
      }
    },
    [
      userProfile.experienceLevel,
      userProfile.skills,
      userProfile.targetRole,
      userProfile.workPreference,
    ]
  );

  const sendMessage = React.useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || isBusy) return;

      setErrorState(null);
      setStreamingMessageId(null);
      setStreamingVisibleChars(0);
      setDraft("");

      const nowIso = new Date().toISOString();
      const userMsg: CopilotMessage = {
        id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: "user",
        content: text,
        timestamp: nowIso,
      };

      const historyPayload = messages.slice(-10).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      forceScrollRef.current = true;
      userScrolledAwayRef.current = false;
      setShowScrollToBottom(false);
      setMessages((prev) => [...prev, userMsg]);
      setIsSending(true);

      try {
        const response = await apiFetch("/api/ai/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            history: historyPayload,
            profile: userProfile,
            resumeText,
            recentJobs,
            activeJob,
            stats: {
              appliedCount: appliedJobs.length,
              historyCount: history.length,
              profileCompleteness,
            },
            provider,
            model,
          }),
        });

        const headerRemaining = parseRemainingDayHeader(response);
        const data = (await response.json().catch(() => null)) as
          | (AssistantApiResponse & Record<string, unknown>)
          | null;

        if (typeof data?.rateLimit?.remainingDay === "number") {
          setRemainingDay(data.rateLimit.remainingDay);
        } else if (headerRemaining !== null) {
          setRemainingDay(headerRemaining);
        }

        if (!response.ok || !data || typeof data.reply !== "string") {
          setErrorState(
            parseApiError(
              response.status,
              data,
              "Unable to reach Job Pilot AI right now. Please try again."
            )
          );
          return;
        }

        const assistantMsg: CopilotMessage = {
          id: `assistant-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          role: "assistant",
          content: data.reply,
          timestamp: new Date().toISOString(),
          intent: data.intent,
          suggestedActions: Array.isArray(data.suggestedActions)
            ? data.suggestedActions
            : [],
          followUpPrompts: Array.isArray(data.followUpPrompts)
            ? data.followUpPrompts
            : [],
          profileSuggestions: hasProfileSuggestionFields(
            data.profileSuggestions
          )
            ? data.profileSuggestions
            : null,
          profileApplied: false,
          providerUsed: data.providerUsed ?? provider,
          modelUsed: data.modelUsed ?? model,
          jobs: Array.isArray(data.jobs) ? data.jobs : undefined,
          totalJobsFound:
            typeof data.totalJobsFound === "number"
              ? data.totalJobsFound
              : undefined,
          jobSearchQuery:
            typeof data.jobSearchQuery === "string"
              ? data.jobSearchQuery
              : undefined,
          showUploadResumeCta: Boolean(data.showUploadResumeCta),
          jobDetail: isValidJobDetail(data.jobDetail) ? data.jobDetail : null,
          generatedResume: isValidGeneratedResume(data.generatedResume)
            ? data.generatedResume
            : null,
          needsResumeInfo: Boolean(data.needsResumeInfo),
        };

        setStreamingMessageId(assistantMsg.id);
        setStreamingVisibleChars(0);
        setMessages((prev) => [...prev, assistantMsg]);
      } catch {
        setErrorState({
          message:
            "Network error while contacting AI. Check your connection and try again.",
          isRateLimit: false,
        });
      } finally {
        setIsSending(false);
      }
    },
    [
      activeJob,
      appliedJobs.length,
      history.length,
      isBusy,
      messages,
      model,
      profileCompleteness,
      provider,
      recentJobs,
      resumeText,
      userProfile,
    ]
  );

  const handleQuickPillClick = (pill: QuickPillConfig) => {
    if (pill.triggersUploadHint) {
      triggerUploadHighlight();
    }
    const prompt = buildSmartPrompt(pill.id);
    void sendMessage(prompt);
  };

  const handleApplyProfileSuggestions = (
    messageId: string,
    suggestions: ProfileSuggestions
  ) => {
    updateUserProfile((prev) => ({
      ...prev,
      ...(suggestions.fullName ? { fullName: suggestions.fullName } : {}),
      ...(suggestions.headline ? { headline: suggestions.headline } : {}),
      ...(suggestions.targetRole ? { targetRole: suggestions.targetRole } : {}),
      ...(suggestions.location ? { location: suggestions.location } : {}),
      ...(suggestions.experienceLevel
        ? { experienceLevel: suggestions.experienceLevel }
        : {}),
      ...(suggestions.workPreference
        ? { workPreference: suggestions.workPreference }
        : {}),
      ...(suggestions.summary ? { summary: suggestions.summary } : {}),
      ...(suggestions.portfolioUrl
        ? { portfolioUrl: suggestions.portfolioUrl }
        : {}),
      ...(suggestions.githubUrl ? { githubUrl: suggestions.githubUrl } : {}),
      ...(suggestions.linkedinUrl
        ? { linkedinUrl: suggestions.linkedinUrl }
        : {}),
      skills: suggestions.skillsToAdd?.length
        ? dedupeMergeStrings(prev.skills, suggestions.skillsToAdd)
        : prev.skills,
    }));

    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === messageId ? { ...msg, profileApplied: true } : msg
      )
    );
  };

  const handleResumeUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || isBusy) return;

    setErrorState(null);
    setStreamingMessageId(null);
    setStreamingVisibleChars(0);
    setHighlightUpload(false);

    const userMsg: CopilotMessage = {
      id: `upload-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      role: "user",
      content: "Extract my resume and auto-fill my Job Pilot profile.",
      timestamp: new Date().toISOString(),
      uploadedFileName: file.name,
      uploadedFileSize: formatFileSize(file.size),
    };

    forceScrollRef.current = true;
    userScrolledAwayRef.current = false;
    setShowScrollToBottom(false);
    setMessages((prev) => [...prev, userMsg]);
    setIsUploadingResume(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("provider", provider);
      formData.append("model", model);

      const response = await apiFetch("/api/ai/extract-profile", {
        method: "POST",
        body: formData,
      });

      const headerRemaining = parseRemainingDayHeader(response);
      const data = (await response.json().catch(() => null)) as
        | (ExtractProfileApiResponse & Record<string, unknown>)
        | null;

      if (typeof data?.rateLimit?.remainingDay === "number") {
        setRemainingDay(data.rateLimit.remainingDay);
      } else if (headerRemaining !== null) {
        setRemainingDay(headerRemaining);
      }

      if (!response.ok || !data || !data.profile) {
        setErrorState(
          parseApiError(
            response.status,
            data,
            "Failed to extract profile details from that resume file."
          )
        );
        return;
      }

      const extracted = data.profile;
      const mergedRawText =
        data.rawResumeText || extracted.extractedResumeText || "";

      updateUserProfile((prev) => ({
        ...prev,
        fullName: extracted.fullName || prev.fullName,
        headline: extracted.headline || prev.headline,
        email: extracted.email || prev.email,
        phone: extracted.phone || prev.phone,
        location: extracted.location || prev.location,
        targetRole: extracted.targetRole || prev.targetRole,
        experienceLevel: extracted.experienceLevel || prev.experienceLevel,
        workPreference:
          extracted.workPreference && extracted.workPreference !== "Any"
            ? extracted.workPreference
            : prev.workPreference,
        portfolioUrl: extracted.portfolioUrl || prev.portfolioUrl,
        githubUrl: extracted.githubUrl || prev.githubUrl,
        linkedinUrl: extracted.linkedinUrl || prev.linkedinUrl,
        summary: extracted.summary || prev.summary,
        skills: dedupeMergeStrings(prev.skills, extracted.skills || []),
        experiences:
          extracted.experiences && extracted.experiences.length > 0
            ? extracted.experiences
            : prev.experiences,
        projects:
          extracted.projects && extracted.projects.length > 0
            ? extracted.projects
            : prev.projects,
        education:
          extracted.education && extracted.education.length > 0
            ? extracted.education
            : prev.education,
        languages: dedupeMergeStrings(
          prev.languages,
          extracted.languages || []
        ),
        certifications: dedupeMergeStrings(
          prev.certifications,
          extracted.certifications || []
        ),
        rawResumeText: mergedRawText || prev.rawResumeText,
      }));

      if (mergedRawText.trim()) {
        updateSettings({ defaultResumeText: mergedRawText });
      }

      const jobsHref = extracted.targetRole.trim()
        ? `/jobs?q=${encodeURIComponent(extracted.targetRole.trim())}`
        : "/jobs";

      const displayName = extracted.fullName || "your profile";
      const confirmationReply = `I read **${file.name}** and auto-filled **${displayName}** in your Job Pilot User Profile. You can review or fine-tune every section on your profile page, or jump straight into matching jobs.`;
      const activeJobFollowUpPrompt = activeJob
        ? `Now build a tailored resume & cover letter for ${activeJob.title} at ${activeJob.company}`
        : null;

      const assistantMsg: CopilotMessage = {
        id: `extract-ok-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: "assistant",
        content: confirmationReply,
        timestamp: new Date().toISOString(),
        intent: "fill_profile",
        providerUsed: data.providerUsed ?? provider,
        modelUsed: data.modelUsed ?? model,
        extractedSummary: {
          fileName: file.name,
          fullName: extracted.fullName,
          headline: extracted.headline,
          targetRole: extracted.targetRole,
          location: extracted.location,
          email: extracted.email,
          skillsCount: extracted.skills?.length ?? 0,
          topSkills: (extracted.skills ?? []).slice(0, 8),
          experiencesCount: extracted.experiences?.length ?? 0,
          projectsCount: extracted.projects?.length ?? 0,
          educationCount: extracted.education?.length ?? 0,
          ...(activeJob
            ? {
                activeJobFollowUp: {
                  title: activeJob.title,
                  company: activeJob.company,
                },
              }
            : {}),
        },
        suggestedActions: [
          {
            label: "Review & Edit User Profile",
            description:
              "Inspect extracted skills, experience, projects & contact links",
            href: "/profile",
            icon: "user",
            primary: true,
          },
          {
            label: "Find Matching Jobs",
            description: extracted.targetRole
              ? `Search live ${extracted.targetRole} roles matched to your resume`
              : "Browse live openings aligned with your extracted background",
            href: jobsHref,
            icon: "search",
          },
        ],
        followUpPrompts: [
          ...(activeJobFollowUpPrompt ? [activeJobFollowUpPrompt] : []),
          "What stands out or is missing in my profile?",
          "Find live jobs that best match my skills",
          "Start an interview prep session for my target role",
        ],
      };

      setStreamingMessageId(assistantMsg.id);
      setStreamingVisibleChars(0);
      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setErrorState({
        message:
          "Network error while uploading your resume. Please try again.",
        isRateLimit: false,
      });
    } finally {
      setIsUploadingResume(false);
    }
  };

  const handleComposerKeyDown = (
    event: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessage(draft);
    }
  };

  const isJobSavedToApplied = React.useCallback(
    (role: string, company: string) => {
      const r = role.trim().toLowerCase();
      const c = company.trim().toLowerCase();
      if (!r || !c) return false;
      return appliedJobs.some(
        (item) =>
          item.role.trim().toLowerCase() === r &&
          item.company.trim().toLowerCase() === c
      );
    },
    [appliedJobs]
  );

  const handleSaveJobDetailToApplied = React.useCallback(
    (jobDetail: InlineJobDetail) => {
      const safeUrl = sanitizeExternalJobUrl(jobDetail.sourceUrl);
      const showSalary =
        Boolean(jobDetail.salaryRange?.trim()) &&
        jobDetail.salaryRange!.trim().toLowerCase() !== "salary not provided";
      saveToApplied({
        role: jobDetail.title,
        company: jobDetail.company,
        location: jobDetail.location,
        salary_range: showSalary ? jobDetail.salaryRange : undefined,
        source_url: safeUrl ?? undefined,
        status: "Applied",
        fit_verdict: "Good Fit",
        matched_skills: jobDetail.tags ?? [],
        missing_skills: [],
        tailored_resume: "",
        cover_letter: "",
        job_description: buildJobDescriptionText(jobDetail),
      });
    },
    [saveToApplied]
  );

  const handleSaveGeneratedResumeToApplied = React.useCallback(
    (
      generatedResume: GeneratedResumePayload,
      relatedJob: InlineJobDetail | null
    ) => {
      const role =
        generatedResume.targetRole?.trim() ||
        relatedJob?.title ||
        "Target Role";
      const company =
        generatedResume.targetCompany?.trim() ||
        relatedJob?.company ||
        "Target Company";
      const safeUrl = sanitizeExternalJobUrl(relatedJob?.sourceUrl);
      const showSalary =
        Boolean(relatedJob?.salaryRange?.trim()) &&
        relatedJob!.salaryRange!.trim().toLowerCase() !== "salary not provided";
      saveToApplied({
        role,
        company,
        location: relatedJob?.location,
        salary_range: showSalary ? relatedJob?.salaryRange : undefined,
        source_url: safeUrl ?? undefined,
        status: "Applied",
        fit_verdict: "Good Fit",
        matched_skills: relatedJob?.tags ?? [],
        missing_skills: [],
        tailored_resume: generatedResume.tailoredResume,
        cover_letter: generatedResume.coverLetter || "",
        job_description: buildJobDescriptionText(relatedJob),
      });
    },
    [saveToApplied]
  );

  const handleOpenGeneratedInBuilder = React.useCallback(
    (
      generatedResume: GeneratedResumePayload,
      relatedJob: InlineJobDetail | null
    ) => {
      const role =
        generatedResume.targetRole?.trim() || relatedJob?.title || "";
      const company =
        generatedResume.targetCompany?.trim() || relatedJob?.company || "";
      const jobDescriptionText = buildJobDescriptionText(relatedJob);
      const sourceResumeText =
        resumeText.trim() || generatedResume.tailoredResume;

      setSelectedJob(null);
      setWorkspaceDraft((prev) => ({
        ...prev,
        role: role || prev.role,
        company: company || prev.company,
        provider,
        geminiModel: model,
        resumeText: sourceResumeText || prev.resumeText,
        jobDescription: jobDescriptionText || prev.jobDescription,
        result: {
          provider_used: provider,
          reply: generatedResume.templateReason || "",
          fit_verdict: "Good Fit",
          fit_reasoning: generatedResume.templateReason || "",
          matched_skills: relatedJob?.tags ?? [],
          missing_skills: [],
          tailored_resume: generatedResume.tailoredResume,
          cover_letter: generatedResume.coverLetter || "",
        },
      }));
      router.push("/resume-builder?tailor=1");
    },
    [model, provider, resumeText, router, setSelectedJob, setWorkspaceDraft]
  );

  const latestAssistantId = React.useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i]?.role === "assistant") {
        return messages[i].id;
      }
    }
    return null;
  }, [messages]);

  const dockedPills = React.useMemo(
    () => QUICK_PILLS.filter((pill) => pill.showInDocked),
    []
  );

  const handlePrefillQuery = React.useCallback((q: string) => {
    setDraft(q);
    window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 0);
  }, []);

  return (
    <div
      className={`relative flex w-full flex-col overflow-hidden bg-[var(--bg)] ${
        isHeroMode
          ? "min-h-[calc(100dvh-3.5rem)] flex-1"
          : "h-[calc(100dvh-3.5rem)] overflow-hidden"
      }`}
    >
      <React.Suspense fallback={null}>
        <AiQueryPrefill onQuery={handlePrefillQuery} />
      </React.Suspense>
      {/* Hidden resume upload input shared across hero and active chat states */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,application/pdf,image/png,image/jpeg,image/webp,text/plain,text/markdown"
        onChange={(e) => void handleResumeUpload(e)}
        className="hidden"
        aria-hidden="true"
      />

      {/* Theme-Adaptive Luminous Horizon Background */}
      <HorizonBackdrop
        darkPreset={settings.darkPreset}
        customAccentHex={settings.customAccentHex}
      />

      {/* Minimal Uncluttered Top Bar */}
      <header
        aria-label="AI workspace controls"
        className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-2.5 px-4 pt-4 pb-2 sm:px-6 sm:pt-5"
      >
        {/* Left: Job Pilot Compass logo badge + Gemini/Groq switcher + model selector + remaining calls */}
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 pr-1">
            <AiOrbEmblem />
            <span className="hidden text-xs font-semibold tracking-tight text-[#0b0e14] sm:inline dark:text-white/95">
              Job Pilot AI
            </span>
          </div>

          <div
            role="group"
            aria-label="AI provider"
            className="inline-flex items-center gap-0.5 rounded-full border border-[var(--surface-border)] bg-[var(--surface-pill)] p-0.5 shadow-2xs"
          >
            {AI_PROVIDERS.map((item) => {
              const isActive = item.id === provider;
              const isGroq = item.id === "groq";
              const providerTooltip = getProviderModelTooltip(
                item.id,
                isActive ? model : getDefaultModelForProvider(item.id)
              );
              return (
                <div key={item.id} className="group/btn relative">
                  <button
                    type="button"
                    onClick={() => handleProviderChange(item.id)}
                    disabled={isBusy}
                    title={providerTooltip}
                    aria-label={providerTooltip}
                    aria-pressed={isActive}
                    className={`flex size-6.5 cursor-pointer items-center justify-center rounded-full transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
                      isActive
                        ? isGroq
                          ? "bg-[#0b0d12] text-white ring-1 ring-black/20 shadow-2xs dark:bg-white/[0.14] dark:text-white dark:ring-white/30"
                          : "bg-[#4285F4]/12 ring-1 ring-[#9B72CB]/45 shadow-2xs dark:bg-[#4285F4]/20 dark:ring-[#9B72CB]/55"
                        : "text-[#0f172a] opacity-75 hover:bg-black/[0.05] hover:opacity-100 dark:text-white dark:hover:bg-white/[0.08]"
                    }`}
                  >
                    {isGroq ? (
                      <GroqBrandIcon className="size-3.5" />
                    ) : (
                      <GeminiBrandIcon className="size-3.5" />
                    )}
                  </button>
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute top-full left-1/2 z-30 mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-full border border-[var(--surface-border)] bg-[#0f172a] px-2.5 py-1 text-[11px] font-medium text-white opacity-0 shadow-md transition-opacity duration-150 group-hover/btn:opacity-100 dark:bg-[var(--surface-card)] dark:text-white/95"
                  >
                    {providerTooltip}
                  </span>
                </div>
              );
            })}
          </div>

          <label className="sr-only" htmlFor="horizon-model-select">
            AI Model
          </label>
          <div className="relative inline-flex items-center">
            <select
              id="horizon-model-select"
              value={model}
              onChange={(e) => handleModelChange(e.target.value)}
              disabled={isBusy}
              title={
                activeModelOption?.description ||
                getProviderModelTooltip(provider, model)
              }
              className="h-7 max-w-[164px] cursor-pointer appearance-none rounded-full border border-[var(--surface-border)] bg-[var(--surface-field)] py-0 pr-6.5 pl-2.5 text-[11px] font-medium text-[#111420] outline-none transition-colors hover:bg-[var(--surface-pill-hover)] focus-visible:border-[var(--accent,var(--primary))]/55 focus-visible:bg-[var(--surface-card)] focus-visible:ring-2 focus-visible:ring-[var(--accent,var(--primary))]/20 disabled:cursor-not-allowed disabled:opacity-60 dark:text-zinc-100 dark:[color-scheme:dark]"
            >
              {activeProviderConfig.models.map((opt) => (
                <option
                  key={opt.id}
                  value={opt.id}
                  className="bg-white text-[#101420] dark:bg-[var(--bg)] dark:text-white"
                >
                  {opt.label}
                </option>
              ))}
            </select>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-2 text-[10px] leading-none text-slate-500 dark:text-white/60"
            >
              ↓
            </span>
          </div>

          {remainingDay !== null && (
            <div
              className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium ${
                remainingDay <= 5
                  ? "border-amber-500/35 bg-amber-500/12 text-amber-800 dark:border-amber-400/35 dark:bg-amber-400/12 dark:text-amber-200"
                  : "border-[var(--surface-border)] bg-[var(--surface-pill)] text-slate-600 dark:text-white/65"
              }`}
            >
              <AppIcon name="lightning" size={15} />
              <span>
                {remainingDay} {remainingDay === 1 ? "call" : "calls"} left
              </span>
            </div>
          )}
        </div>

        {/* Right: New Chat button */}
        <div className="flex items-center gap-2">
          {!isHeroMode && (
            <button
              type="button"
              onClick={handleNewChat}
              disabled={isBusy}
              className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--surface-border)] bg-[var(--surface-pill)] px-3 text-[11px] font-medium text-[#111420] transition-colors hover:bg-[var(--surface-pill-hover)] disabled:cursor-not-allowed disabled:opacity-50 dark:text-white/85 dark:hover:text-white"
            >
              <AppIcon name="refresh" size={15} />
              <span>New Chat</span>
            </button>
          )}
        </div>
      </header>

      {/* HERO MODE (messages.length === 0) */}
      {isHeroMode ? (
        <div className="relative z-10 flex flex-1 flex-col items-center justify-between px-4 pt-4 pb-6 sm:px-6 sm:pb-8">
          <div className="my-auto flex w-full max-w-[820px] flex-col items-center py-4 text-center sm:py-6">
            <HeroTypewriterHeading
              key={user?.id ?? "guest"}
              userKey={user?.id ?? "guest"}
              darkPreset={settings.darkPreset}
              customAccentHex={settings.customAccentHex}
            />

            <p className="mt-3.5 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-[15px] dark:text-white/65">
              Ask anything — look for live jobs, auto-fill your user profile
              from a resume, tailor an ATS resume, or chat about any topic.
            </p>

            {/* Theme-Harmonized Floating Prompt Card */}
            <div className="mt-8 w-full max-w-[820px] rounded-[28px] border border-[var(--surface-border)] bg-white p-4 text-left text-[#0f172a] shadow-[0_24px_64px_-18px_rgba(15,23,42,0.14)] transition-[border-color,box-shadow,background-color] duration-200 focus-within:border-[var(--accent,var(--primary))]/55 focus-within:bg-white focus-within:ring-2 focus-within:ring-[var(--accent,var(--primary))]/20 sm:p-5 dark:border-transparent dark:bg-[#1E1F20] dark:text-zinc-100 dark:shadow-[0_16px_44px_-16px_rgba(0,0,0,0.85)] dark:focus-within:border-white/[0.12] dark:focus-within:bg-[#222325]">
              <textarea
                ref={textareaRef}
                rows={3}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleComposerKeyDown}
                disabled={isBusy}
                placeholder="Type something to ask — find jobs, fill my profile, tailor a resume, or anything else..."
                aria-label="Ask Job Pilot AI"
                className="min-h-[96px] max-h-[180px] w-full resize-none bg-transparent px-1 py-0.5 text-[15px] leading-relaxed text-[#0f172a] outline-none placeholder:text-slate-400 disabled:opacity-60 dark:text-zinc-100 dark:placeholder:text-zinc-500"
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 sm:flex-nowrap">
                {/* Left suggestion pills + Upload Resume */}
                <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:flex-nowrap sm:overflow-x-auto sm:[scrollbar-width:none] sm:[&::-webkit-scrollbar]:hidden">
                  {QUICK_PILLS.map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleQuickPillClick(pill)}
                      className={PROMPT_PILL_CLASS}
                    >
                      <AppIcon name={pill.icon} size={16} />
                      <span>{pill.label}</span>
                    </button>
                  ))}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => fileInputRef.current?.click()}
                    title="Upload PDF, PNG, JPG, WEBP, TXT, or MD resume to auto-fill your profile"
                    className={PROMPT_PILL_CLASS}
                  >
                    {isUploadingResume ? (
                      <span className="inline-block size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" />
                    ) : (
                      <AppIcon name="upload" size={16} />
                    )}
                    <span>
                      {isUploadingResume ? "Extracting..." : "Upload Resume"}
                    </span>
                  </button>
                </div>

                {/* Right vibrant theme-accented Ask AI button */}
                <button
                  type="button"
                  onClick={() => void sendMessage(draft)}
                  disabled={isBusy || !draft.trim()}
                  className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--accent,var(--primary))] px-5 text-sm font-semibold text-[var(--accent-ink,var(--primary-foreground))] shadow-sm transition-all hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-75"
                >
                  {isSending ? (
                    <span className="inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
                  ) : (
                    <AppIcon name="sparkles" size={18} />
                  )}
                  <span>Ask AI</span>
                </button>
              </div>
            </div>

            {/* Inline error banner in hero mode if needed */}
            {errorState && (
              <div
                role="alert"
                className={`mt-4 flex w-full max-w-[820px] items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-left text-xs shadow-sm ${
                  errorState.isRateLimit
                    ? "border-amber-500/40 bg-amber-50 text-amber-900 dark:border-amber-400/35 dark:bg-[#1e170a]/95 dark:text-amber-200"
                    : "border-rose-500/40 bg-rose-50 text-rose-900 dark:border-rose-400/35 dark:bg-[#1e0d12]/95 dark:text-rose-200"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  {errorState.isRateLimit ? (
                    <AppIcon name="clock" size={18} />
                  ) : (
                    <AppIcon name="warning" size={18} />
                  )}
                  <p className="leading-snug">
                    {errorState.message}
                    {errorState.isRateLimit && errorState.retryAfterSeconds
                      ? ` Try again in ~${errorState.retryAfterSeconds}s.`
                      : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setErrorState(null)}
                  aria-label="Dismiss error"
                  className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full opacity-75 transition-opacity hover:opacity-100"
                >
                  <span aria-hidden="true" className="text-base leading-none">
                    ×
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Subtle bottom caption right above the flowing wave ribbons */}
          <p className="mt-4 flex flex-wrap items-center justify-center gap-2 text-center text-xs font-medium text-white/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] dark:text-white/65 dark:drop-shadow-none">
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-white/90 dark:bg-[var(--accent,var(--primary))]"
            />
            <span>
              Ask about anything · Auto-fill profile · Live jobs · ATS resumes
            </span>
          </p>
        </div>
      ) : (
        /* ACTIVE CHAT MODE (messages.length > 0) */
        <>
          {/* Scrollable Chat Thread */}
          <div
            ref={scrollContainerRef}
            onScroll={handleThreadScroll}
            onWheel={handleThreadWheel}
            onTouchStart={handleThreadTouchStart}
            onTouchMove={handleThreadTouchMove}
            className="relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden"
          >
            <div className="mx-auto flex w-full max-w-[980px] flex-col gap-5 pb-10 sm:pb-12">
              {messages.map((msg, idx) => {
                if (msg.role === "user") {
                  return (
                    <div
                      key={msg.id}
                      className="flex shrink-0 flex-col items-end gap-1"
                    >
                      <div className="max-w-[88%] rounded-2xl rounded-br-md border border-black/[0.06] bg-[var(--accent,var(--primary))] px-4 py-2.5 text-[15px] leading-relaxed text-[var(--accent-ink,var(--primary-foreground))] shadow-sm sm:max-w-[76%] dark:border-white/[0.12]">
                        {msg.uploadedFileName && (
                          <div className="mb-2 inline-flex items-center gap-2 rounded-lg bg-black/15 px-2.5 py-1 text-xs font-medium dark:bg-black/20">
                            <AppIcon name="upload" size={16} />
                            <span className="max-w-[220px] truncate">
                              {msg.uploadedFileName}
                            </span>
                            {msg.uploadedFileSize && (
                              <span className="opacity-75">
                                ({msg.uploadedFileSize})
                              </span>
                            )}
                          </div>
                        )}
                        <p className="whitespace-pre-wrap break-words">
                          {msg.content}
                        </p>
                      </div>
                      {msg.timestamp && (
                        <span className="pr-1 text-[11px] text-slate-500 dark:text-white/50">
                          {formatTimeLabel(msg.timestamp)}
                        </span>
                      )}
                    </div>
                  );
                }

                const isNewestAssistant =
                  idx === messages.length - 1 && msg.role === "assistant";
                const isLatestAssistant = msg.id === latestAssistantId;
                const isStreamingThisMsg = msg.id === streamingMessageId;
                const displayedContent = isStreamingThisMsg
                  ? msg.content.slice(0, streamingVisibleChars)
                  : msg.content;
                const showProfileCard =
                  !isStreamingThisMsg &&
                  hasProfileSuggestionFields(msg.profileSuggestions);
                const inlineJobs =
                  !isStreamingThisMsg && msg.jobs && msg.jobs.length > 0
                    ? msg.jobs
                    : null;

                return (
                  <div
                    key={msg.id}
                    ref={isNewestAssistant ? latestAssistantRef : undefined}
                    className="flex shrink-0 scroll-mt-4 items-start gap-3.5 sm:gap-4"
                  >
                    <ProviderBrandAvatar
                      providerId={msg.providerUsed}
                      modelId={msg.modelUsed}
                    />

                    <div className="min-w-0 flex-1 space-y-3">
                      <article className="rounded-2xl border border-[var(--surface-border)] bg-white px-4 py-3 sm:px-5 sm:py-3.5 dark:bg-[var(--surface-card)]">
                        {/* Clean Editorial Reply Content */}
                        <FormattedReplyContent
                          content={displayedContent}
                          isStreaming={isStreamingThisMsg}
                        />

                        {/* Inline Live Job Cards Inside Chat */}
                        {inlineJobs && (
                          <div className="mt-4 space-y-3">
                            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                              {inlineJobs.map((job, jobIndex) => {
                                const safeUrl = sanitizeExternalJobUrl(
                                  job.sourceUrl
                                );
                                const rawSalary = (job.salaryRange || "").trim();
                                const showSalary =
                                  rawSalary.length > 0 &&
                                  !/not provided|n\/a|unspecified|competitive/i.test(
                                    rawSalary
                                  );
                                const workModeLower = (
                                  job.workMode || ""
                                ).toLowerCase();
                                const workModeDotClass =
                                  workModeLower === "remote"
                                    ? "bg-[var(--accent,var(--primary))]"
                                    : workModeLower === "hybrid"
                                      ? "bg-sky-500 dark:bg-sky-400"
                                      : "bg-slate-400 dark:bg-white/40";
                                const topTags = Array.isArray(job.tags)
                                  ? job.tags.filter(Boolean).slice(0, 3)
                                  : [];
                                const companyInitials = (job.company || "JP")
                                  .trim()
                                  .split(/\s+/)
                                  .slice(0, 2)
                                  .map((w) => w[0]?.toUpperCase() ?? "")
                                  .join("")
                                  .slice(0, 2);

                                return (
                                  <article
                                    key={job.id}
                                    className="group/job relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--surface-border)] bg-white p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--accent,var(--primary))_48%,var(--surface-border))] hover:shadow-[0_14px_34px_-16px_rgba(15,23,42,0.16)] dark:bg-[var(--surface-subcard,#101115)] dark:hover:bg-[var(--surface-field)]/70 dark:hover:shadow-[0_18px_40px_-16px_color-mix(in_srgb,var(--accent,var(--primary))_24%,rgba(0,0,0,0.88))]"
                                  >
                                    {/* Subtle top hairline accent highlight on hover */}
                                    <span
                                      aria-hidden="true"
                                      className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] opacity-0 transition-opacity duration-200 group-hover/job:opacity-100"
                                      style={{
                                        background:
                                          "linear-gradient(90deg, transparent, var(--accent, var(--primary)), transparent)",
                                      }}
                                    />

                                    <div>
                                      {/* Top row: Company monogram + Name/Time + Salary */}
                                      <div className="flex items-start justify-between gap-3">
                                        <div className="flex min-w-0 items-center gap-2.5">
                                          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-[var(--surface-border)] bg-[var(--surface-pill)] font-heading text-xs font-bold tracking-tight text-[#0f172a] dark:text-white/90">
                                            {companyInitials}
                                          </div>
                                          <div className="min-w-0">
                                            <div className="flex items-center gap-1.5">
                                              <span className="truncate text-xs font-semibold text-[#1e293b] dark:text-white/90">
                                                {job.company}
                                              </span>
                                              <span className="shrink-0 font-mono text-[10px] text-slate-400 dark:text-white/35">
                                                #{jobIndex + 1}
                                              </span>
                                            </div>
                                            {job.postedAgo && (
                                              <div className="text-[11px] text-slate-500 dark:text-white/45">
                                                {job.postedAgo}
                                              </div>
                                            )}
                                          </div>
                                        </div>

                                        {showSalary && (
                                          <span className="shrink-0 text-right font-mono text-xs font-semibold tabular-nums text-[#0f172a] dark:text-white/95">
                                            {rawSalary}
                                          </span>
                                        )}
                                      </div>

                                      {/* Editorial Role Title */}
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          void sendMessage(
                                            `Tell me all the details about #${jobIndex + 1} (${job.title} at ${job.company})`
                                          )
                                        }
                                        className="mt-3 block w-full cursor-pointer text-left font-heading text-[15px] font-semibold leading-snug tracking-[-0.015em] text-[#0b0e14] transition-colors group-hover/job:text-[var(--accent,var(--primary))] disabled:cursor-not-allowed dark:text-white"
                                      >
                                        {job.title}
                                      </button>

                                      {/* Quiet single-line location & work mode metadata */}
                                      <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-white/55">
                                        {job.workMode && (
                                          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-white/75">
                                            <span
                                              aria-hidden="true"
                                              className={`size-1.5 rounded-full ${workModeDotClass}`}
                                            />
                                            {job.workMode}
                                          </span>
                                        )}
                                        {job.location && (
                                          <span className="inline-flex min-w-0 items-center gap-1 truncate">
                                            <AppIcon name="location" size={15} />
                                            <span className="truncate">
                                              {job.location}
                                            </span>
                                          </span>
                                        )}
                                      </div>

                                      {/* Clean flat micro-tags (zero pill soup) */}
                                      {topTags.length > 0 && (
                                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                                          {topTags.map((tag) => (
                                            <span
                                              key={tag}
                                              className="rounded-md border border-transparent bg-black/[0.04] px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:border-white/[0.08] dark:bg-[var(--surface-pill)] dark:text-[#D4D4D8]"
                                            >
                                              {tag}
                                            </span>
                                          ))}
                                        </div>
                                      )}
                                    </div>

                                    {/* Clean editorial footer bar */}
                                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--surface-border)] pt-3">
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          void sendMessage(
                                            `Tell me all the details about #${jobIndex + 1} (${job.title} at ${job.company})`
                                          )
                                        }
                                        className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-slate-700 transition-colors hover:text-[var(--accent,var(--primary))] group-hover/job:text-[var(--accent,var(--primary))] disabled:cursor-not-allowed disabled:opacity-50 dark:text-white/80"
                                      >
                                        <span>More Details</span>
                                        <span
                                          aria-hidden="true"
                                          className="text-sm leading-none transition-transform duration-150 group-hover/job:translate-x-0.5"
                                        >
                                          ›
                                        </span>
                                      </button>

                                      {safeUrl && (
                                        <a
                                          href={safeUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition-colors hover:text-[#0f172a] dark:text-white/50 dark:hover:text-white"
                                        >
                                          <span>View Posting</span>
                                          <span
                                            aria-hidden="true"
                                            className="text-xs leading-none"
                                          >
                                            ↗
                                          </span>
                                        </a>
                                      )}
                                    </div>
                                  </article>
                                );
                              })}
                            </div>

                            <div className="pt-0.5">
                              <Link
                                href={`/jobs?q=${encodeURIComponent(msg.jobSearchQuery || "")}`}
                                className="group inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-[#0f172a] dark:text-white/70 dark:hover:text-white"
                              >
                                <span>
                                  View all{" "}
                                  {msg.totalJobsFound || inlineJobs.length}{" "}
                                  matches in Find Jobs
                                </span>
                                <span
                                  aria-hidden="true"
                                  className="text-sm leading-none transition-transform duration-150 group-hover:translate-x-0.5"
                                >
                                  ›
                                </span>
                              </Link>
                            </div>
                          </div>
                        )}

                        {/* Rich Inline Job Detail Card */}
                        {!isStreamingThisMsg && msg.jobDetail && (
                          <InlineJobDetailCard
                            jobDetail={msg.jobDetail}
                            isBusy={isBusy}
                            isAlreadySaved={isJobSavedToApplied(
                              msg.jobDetail.title,
                              msg.jobDetail.company
                            )}
                            onBuildTailored={() =>
                              void sendMessage(
                                `Make a tailored resume and cover letter for ${msg.jobDetail!.title} at ${msg.jobDetail!.company} and choose the best ATS template for it`
                              )
                            }
                            onSaveApplied={() =>
                              handleSaveJobDetailToApplied(msg.jobDetail!)
                            }
                          />
                        )}

                        {/* Rich Inline Tailored Resume & Cover Letter Card */}
                        {!isStreamingThisMsg && msg.generatedResume && (
                          <InlineGeneratedResumeCard
                            generatedResume={msg.generatedResume}
                            isAlreadySaved={isJobSavedToApplied(
                              msg.generatedResume.targetRole ||
                                activeJob?.title ||
                                "",
                              msg.generatedResume.targetCompany ||
                                activeJob?.company ||
                                ""
                            )}
                            onOpenInBuilder={() =>
                              handleOpenGeneratedInBuilder(
                                msg.generatedResume!,
                                activeJob
                              )
                            }
                            onSaveApplied={() =>
                              handleSaveGeneratedResumeToApplied(
                                msg.generatedResume!,
                                activeJob
                              )
                            }
                          />
                        )}

                        {/* Inline "Upload Resume PDF Here" Action Row */}
                        {!isStreamingThisMsg && msg.showUploadResumeCta && (
                          <div className="mt-4 flex flex-wrap items-center gap-3">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => fileInputRef.current?.click()}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--accent,var(--primary))] px-4 py-2 text-xs font-semibold text-[var(--accent-ink,var(--primary-foreground))] shadow-xs transition-all hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {isUploadingResume ? (
                                <span className="inline-block size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" />
                              ) : (
                                <AppIcon name="upload" size={16} />
                              )}
                              <span>
                                {isUploadingResume
                                  ? "Extracting Resume..."
                                  : "Upload Resume PDF Here"}
                              </span>
                            </button>

                            <Link
                              href="/profile"
                              className="group inline-flex items-center gap-1 text-xs font-medium text-slate-600 transition-colors hover:text-[#0f172a] dark:text-white/70 dark:hover:text-white"
                            >
                              <span>Fill Form Manually</span>
                              <span
                                aria-hidden="true"
                                className="text-sm leading-none transition-transform duration-150 group-hover:translate-x-0.5"
                              >
                                ›
                              </span>
                            </Link>
                          </div>
                        )}

                      {/* Resume Extraction Confirmation Summary Card */}
                      {!isStreamingThisMsg && msg.extractedSummary && (
                        <div className="mt-4 rounded-xl border border-[var(--accent,var(--primary))]/25 bg-[var(--accent,var(--primary))]/[0.04] p-3.5 dark:bg-[var(--surface-card)]">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <AppIcon name="party" size={24} />
                              <div>
                                <p className="text-xs font-semibold text-foreground">
                                  Profile Auto-Filled from{" "}
                                  {msg.extractedSummary.fileName}
                                </p>
                                <p className="text-[11px] text-muted-foreground">
                                  Saved directly to your Job Pilot User Profile
                                </p>
                              </div>
                            </div>
                            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent,var(--primary))]/25 bg-[var(--accent,var(--primary))]/12 px-2.5 py-0.5 text-[11px] font-medium text-[var(--accent,var(--primary))]">
                              <span aria-hidden="true">✓</span>
                              Synced
                            </span>
                          </div>

                          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                            <div className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-field)] px-3 py-2 dark:bg-[var(--surface-subcard,#101115)]">
                              <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                Name
                              </span>
                              <span className="mt-0.5 block truncate text-xs font-semibold text-foreground">
                                {msg.extractedSummary.fullName || "Detected"}
                              </span>
                            </div>
                            <div className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-field)] px-3 py-2 dark:bg-[var(--surface-subcard,#101115)]">
                              <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                Skills
                              </span>
                              <span className="mt-0.5 block text-xs font-semibold text-foreground">
                                {msg.extractedSummary.skillsCount} extracted
                              </span>
                            </div>
                            <div className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-field)] px-3 py-2 dark:bg-[var(--surface-subcard,#101115)]">
                              <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                Experience
                              </span>
                              <span className="mt-0.5 block text-xs font-semibold text-foreground">
                                {msg.extractedSummary.experiencesCount}{" "}
                                {msg.extractedSummary.experiencesCount === 1
                                  ? "role"
                                  : "roles"}
                              </span>
                            </div>
                            <div className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-field)] px-3 py-2 dark:bg-[var(--surface-subcard,#101115)]">
                              <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                Projects
                              </span>
                              <span className="mt-0.5 block text-xs font-semibold text-foreground">
                                {msg.extractedSummary.projectsCount}{" "}
                                {msg.extractedSummary.projectsCount === 1
                                  ? "project"
                                  : "projects"}
                              </span>
                            </div>
                          </div>

                          {(msg.extractedSummary.headline ||
                            msg.extractedSummary.targetRole) && (
                            <p className="mt-2.5 text-xs text-muted-foreground">
                              <span className="font-medium text-foreground">
                                Headline:{" "}
                              </span>
                              {msg.extractedSummary.headline ||
                                msg.extractedSummary.targetRole}
                            </p>
                          )}

                          {msg.extractedSummary.topSkills.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {msg.extractedSummary.topSkills.map((skill) => (
                                <span
                                  key={skill}
                                  className="rounded-full border border-[var(--surface-border)] bg-[var(--surface-pill)] px-2.5 py-0.5 text-[11px] font-medium text-foreground"
                                >
                                  {skill}
                                </span>
                              ))}
                              {msg.extractedSummary.skillsCount >
                                msg.extractedSummary.topSkills.length && (
                                <span className="rounded-full px-2 py-0.5 text-[11px] text-muted-foreground">
                                  +
                                  {msg.extractedSummary.skillsCount -
                                    msg.extractedSummary.topSkills.length}{" "}
                                  more
                                </span>
                              )}
                            </div>
                          )}

                          {msg.extractedSummary.activeJobFollowUp && (
                            <div className="mt-3 border-t border-[var(--surface-border)] pt-3">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void sendMessage(
                                    `Now build a tailored resume & cover letter for ${msg.extractedSummary!.activeJobFollowUp!.title} at ${msg.extractedSummary!.activeJobFollowUp!.company}`
                                  )
                                }
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--accent,var(--primary))] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-ink,var(--primary-foreground))] shadow-xs transition-all hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                <AppIcon name="sparkles" size={16} />
                                <span>
                                  Now build a tailored resume &amp; cover letter
                                  for{" "}
                                  {msg.extractedSummary.activeJobFollowUp.title}{" "}
                                  at{" "}
                                  {
                                    msg.extractedSummary.activeJobFollowUp
                                      .company
                                  }
                                </span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* 1-Click Apply Suggested Profile Updates Card */}
                      {showProfileCard && msg.profileSuggestions && (
                        <div className="mt-4 rounded-xl border border-[var(--surface-border)] bg-white/90 p-3.5 dark:bg-[var(--surface-card)]">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <AppIcon name="user" size={24} />
                              <div>
                                <h3 className="text-xs font-semibold text-foreground">
                                  Suggested Profile Updates
                                </h3>
                                <p className="text-[11px] text-muted-foreground">
                                  {countSuggestionFields(
                                    msg.profileSuggestions
                                  )}{" "}
                                  proposed{" "}
                                  {countSuggestionFields(
                                    msg.profileSuggestions
                                  ) === 1
                                    ? "update"
                                    : "updates"}{" "}
                                  ready to save
                                </p>
                              </div>
                            </div>

                            {msg.profileApplied ? (
                              <div className="flex items-center gap-2">
                                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent,var(--primary))]/25 bg-[var(--accent,var(--primary))]/12 px-2.5 py-1 text-xs font-medium text-[var(--accent,var(--primary))]">
                                  <span aria-hidden="true">✓</span>
                                  Applied to Profile
                                </span>
                                <Link
                                  href="/profile"
                                  className="inline-flex items-center gap-1 rounded-full border border-[var(--surface-border)] bg-[var(--surface-pill)] px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-[var(--surface-pill-hover)]"
                                >
                                  <span>View Profile</span>
                                  <span aria-hidden="true" className="text-xs leading-none">
                                    ›
                                  </span>
                                </Link>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  handleApplyProfileSuggestions(
                                    msg.id,
                                    msg.profileSuggestions!
                                  )
                                }
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--accent,var(--primary))] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-ink,var(--primary-foreground))] shadow-xs transition-transform duration-150 hover:-translate-y-0.5"
                              >
                                <span aria-hidden="true">✓</span>
                                <span>Apply to User Profile</span>
                              </button>
                            )}
                          </div>

                          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {msg.profileSuggestions.fullName && (
                              <div className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-field)] px-3 py-2 dark:bg-[var(--surface-subcard,#101115)]">
                                <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                  Full Name
                                </span>
                                <span className="mt-0.5 block text-xs font-medium text-foreground">
                                  {msg.profileSuggestions.fullName}
                                </span>
                              </div>
                            )}
                            {msg.profileSuggestions.headline && (
                              <div className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-field)] px-3 py-2 dark:bg-[var(--surface-subcard,#101115)]">
                                <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                  Headline
                                </span>
                                <span className="mt-0.5 block text-xs font-medium text-foreground">
                                  {msg.profileSuggestions.headline}
                                </span>
                              </div>
                            )}
                            {msg.profileSuggestions.targetRole && (
                              <div className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-field)] px-3 py-2 dark:bg-[var(--surface-subcard,#101115)]">
                                <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                  Target Role
                                </span>
                                <span className="mt-0.5 block text-xs font-medium text-foreground">
                                  {msg.profileSuggestions.targetRole}
                                </span>
                              </div>
                            )}
                            {msg.profileSuggestions.location && (
                              <div className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-field)] px-3 py-2 dark:bg-[var(--surface-subcard,#101115)]">
                                <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                  Location
                                </span>
                                <span className="mt-0.5 block text-xs font-medium text-foreground">
                                  {msg.profileSuggestions.location}
                                </span>
                              </div>
                            )}
                            {msg.profileSuggestions.experienceLevel && (
                              <div className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-field)] px-3 py-2 dark:bg-[var(--surface-subcard,#101115)]">
                                <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                  Experience Level
                                </span>
                                <span className="mt-0.5 block text-xs font-medium text-foreground">
                                  {msg.profileSuggestions.experienceLevel}
                                </span>
                              </div>
                            )}
                            {msg.profileSuggestions.workPreference && (
                              <div className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-field)] px-3 py-2 dark:bg-[var(--surface-subcard,#101115)]">
                                <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                  Work Preference
                                </span>
                                <span className="mt-0.5 block text-xs font-medium text-foreground">
                                  {msg.profileSuggestions.workPreference}
                                </span>
                              </div>
                            )}
                            {msg.profileSuggestions.linkedinUrl && (
                              <div className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-field)] px-3 py-2 dark:bg-[var(--surface-subcard,#101115)]">
                                <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                  LinkedIn
                                </span>
                                <span className="mt-0.5 block truncate text-xs font-medium text-foreground">
                                  {msg.profileSuggestions.linkedinUrl}
                                </span>
                              </div>
                            )}
                            {msg.profileSuggestions.githubUrl && (
                              <div className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-field)] px-3 py-2 dark:bg-[var(--surface-subcard,#101115)]">
                                <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                  GitHub
                                </span>
                                <span className="mt-0.5 block truncate text-xs font-medium text-foreground">
                                  {msg.profileSuggestions.githubUrl}
                                </span>
                              </div>
                            )}
                            {msg.profileSuggestions.portfolioUrl && (
                              <div className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-field)] px-3 py-2 dark:bg-[var(--surface-subcard,#101115)]">
                                <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                  Portfolio
                                </span>
                                <span className="mt-0.5 block truncate text-xs font-medium text-foreground">
                                  {msg.profileSuggestions.portfolioUrl}
                                </span>
                              </div>
                            )}
                          </div>

                          {msg.profileSuggestions.summary && (
                            <div className="mt-2 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-field)] px-3 py-2 dark:bg-[var(--surface-subcard,#101115)]">
                              <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                Summary
                              </span>
                              <p className="mt-0.5 text-xs leading-relaxed text-foreground">
                                {msg.profileSuggestions.summary}
                              </p>
                            </div>
                          )}

                          {msg.profileSuggestions.skillsToAdd &&
                            msg.profileSuggestions.skillsToAdd.length > 0 && (
                              <div className="mt-2.5">
                                <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                  Skills to Add
                                </span>
                                <div className="mt-1.5 flex flex-wrap gap-1.5">
                                  {msg.profileSuggestions.skillsToAdd.map(
                                    (skill) => (
                                      <span
                                        key={skill}
                                        className="rounded-full border border-[var(--surface-border)] bg-[var(--surface-pill)] px-2.5 py-0.5 text-[11px] font-medium text-foreground"
                                      >
                                        + {skill}
                                      </span>
                                    )
                                  )}
                                </div>
                              </div>
                            )}
                        </div>
                      )}

                      {/* Optional Clickable Workspace Action Cards (only rendered when non-empty) */}
                      {!isStreamingThisMsg &&
                        msg.suggestedActions &&
                        msg.suggestedActions.length > 0 && (
                          <div
                            className={`mt-4 grid gap-2.5 ${
                              msg.suggestedActions.length === 1
                                ? "grid-cols-1"
                                : "grid-cols-1 sm:grid-cols-2"
                            }`}
                          >
                            {msg.suggestedActions.map((action) => {
                              const isPrimary = Boolean(action.primary);
                              return (
                                <Link
                                  key={`${action.href}-${action.label}`}
                                  href={action.href}
                                  className={`group flex items-center gap-3 rounded-xl border p-3 transition-[background-color,border-color,transform] duration-200 hover:-translate-y-0.5 ${
                                    isPrimary
                                      ? "border-[var(--accent,var(--primary))]/45 bg-[var(--surface-pill)] hover:border-[var(--accent,var(--primary))]/75 hover:bg-[var(--surface-pill-hover)]"
                                      : "border-[var(--surface-border)] bg-[var(--surface-pill)] hover:bg-[var(--surface-pill-hover)]"
                                  }`}
                                >
                                  <span className="flex size-9 shrink-0 items-center justify-center">
                                    <ActionIcon icon={action.icon} size={26} />
                                  </span>

                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      <span className="truncate text-xs font-semibold text-foreground">
                                        {action.label}
                                      </span>
                                      {isPrimary && (
                                        <span className="shrink-0 rounded-full bg-[var(--accent,var(--primary))]/15 px-1.5 py-0.5 text-[10px] font-medium text-foreground">
                                          Next step
                                        </span>
                                      )}
                                    </div>
                                    <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                                      {action.description}
                                    </p>
                                  </div>

                                  {isPrimary ? (
                                    <span
                                      aria-hidden="true"
                                      className="shrink-0 text-base leading-none text-foreground transition-transform duration-150 group-hover:translate-x-0.5"
                                    >
                                      ›
                                    </span>
                                  ) : (
                                    <span
                                      aria-hidden="true"
                                      className="shrink-0 text-sm leading-none text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
                                    >
                                      ↗
                                    </span>
                                  )}
                                </Link>
                              );
                            })}
                          </div>
                        )}
                      </article>

                      {/* Clickable Follow-Up Prompt Chips on Latest Assistant Response */}
                      {isLatestAssistant &&
                        !isBusy &&
                        !isStreamingThisMsg &&
                        msg.followUpPrompts &&
                        msg.followUpPrompts.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2">
                            {msg.followUpPrompts.map((promptText) => (
                              <button
                                key={promptText}
                                type="button"
                                onClick={() => void sendMessage(promptText)}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--surface-border)] bg-[var(--surface-pill)] px-3 py-1.5 text-left text-xs font-medium text-[#2c3242] shadow-2xs transition-colors hover:border-[var(--accent,var(--primary))]/40 hover:bg-[var(--surface-pill-hover)] hover:text-[#0b0e14] dark:text-white/85 dark:hover:text-white"
                              >
                                <span
                                  aria-hidden="true"
                                  className="shrink-0 text-xs leading-none opacity-70"
                                >
                                  ›
                                </span>
                                <span>{promptText}</span>
                              </button>
                            ))}
                          </div>
                        )}
                    </div>
                  </div>
                );
              })}

              {/* ChatGPT / Gemini-Style Live Thinking / Resume Extraction Indicator */}
              {isBusy && (
                <AiThinkingCard
                  key={isUploadingResume ? "uploading" : "thinking"}
                  mode={isUploadingResume ? "uploading" : "thinking"}
                  providerId={provider}
                  modelId={model}
                />
              )}
            </div>
          </div>

          {/* Inline Error / 429 Rate-Limit Notice Banner */}
          {errorState && (
            <div className="relative z-10 shrink-0 px-4 pb-1 sm:px-6">
              <div
                role="alert"
                className={`mx-auto flex max-w-[980px] items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-xs shadow-sm ${
                  errorState.isRateLimit
                    ? "border-amber-500/40 bg-amber-50 text-amber-900 dark:border-amber-400/35 dark:bg-[#1e170a]/95 dark:text-amber-200"
                    : "border-rose-500/40 bg-rose-50 text-rose-900 dark:border-rose-400/35 dark:bg-[#1e0d12]/95 dark:text-rose-200"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  {errorState.isRateLimit ? (
                    <AppIcon name="clock" size={18} />
                  ) : (
                    <AppIcon name="warning" size={18} />
                  )}
                  <p className="leading-snug">
                    {errorState.message}
                    {errorState.isRateLimit && errorState.retryAfterSeconds
                      ? ` Try again in ~${errorState.retryAfterSeconds}s.`
                      : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setErrorState(null)}
                  aria-label="Dismiss error"
                  className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full opacity-75 transition-opacity hover:opacity-100"
                >
                  <span aria-hidden="true" className="text-base leading-none">
                    ×
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Sleek, Compact Docked Bottom Composer */}
          <div className="relative z-10 shrink-0 px-4 pt-1.5 pb-3 sm:px-6 sm:pb-4">
            {showScrollToBottom && (
              <div className="pointer-events-none absolute inset-x-0 -top-11 z-20 flex justify-center px-4">
                <button
                  type="button"
                  onClick={handleJumpToLatest}
                  className="pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--surface-border)] bg-[var(--surface-pill)] px-3.5 py-1.5 text-xs font-medium text-foreground shadow-md transition-all hover:border-[var(--accent,var(--primary))]/40 hover:bg-[var(--surface-pill-hover)] active:scale-[0.98]"
                >
                  <span>Jump to latest</span>
                  <span aria-hidden="true" className="text-xs leading-none">
                    ↓
                  </span>
                </button>
              </div>
            )}

            {highlightUpload && (
              <div className="mx-auto mb-1.5 flex max-w-[980px] items-center justify-between gap-2 rounded-xl border border-sky-500/35 bg-sky-50 px-3 py-1.5 text-xs text-sky-900 shadow-xs dark:border-sky-400/35 dark:bg-[#0d1826]/95 dark:text-sky-200">
                <div className="flex items-center gap-2">
                  <AppIcon name="upload" size={16} />
                  <span>
                    Have a resume handy? Click the <strong>upload</strong>{" "}
                    button below to auto-fill your entire User Profile in one step.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setHighlightUpload(false)}
                  aria-label="Dismiss upload tip"
                  className="cursor-pointer opacity-75 hover:opacity-100"
                >
                  <span aria-hidden="true" className="text-base leading-none">
                    ×
                  </span>
                </button>
              </div>
            )}

            <div className="mx-auto w-full max-w-[980px] rounded-[26px] border border-[var(--surface-border)] bg-white px-3 py-2 text-[#0f172a] shadow-[0_18px_48px_-16px_rgba(15,23,42,0.14)] transition-[border-color,box-shadow,background-color] duration-200 focus-within:border-[var(--accent,var(--primary))]/55 focus-within:ring-2 focus-within:ring-[var(--accent,var(--primary))]/20 sm:px-3.5 sm:py-2.5 dark:border-transparent dark:bg-[#1E1F20] dark:text-zinc-100 dark:shadow-[0_14px_40px_-14px_rgba(0,0,0,0.85)] dark:focus-within:border-white/[0.12] dark:focus-within:bg-[#222325]">
              <textarea
                ref={textareaRef}
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleComposerKeyDown}
                disabled={isBusy}
                placeholder="Ask a follow-up, search live jobs, or paste details to update your profile..."
                aria-label="Reply to Job Pilot AI"
                className="min-h-[42px] max-h-[132px] w-full resize-none bg-transparent px-1 py-1 text-sm leading-relaxed text-[#0f172a] outline-none placeholder:text-slate-400 disabled:opacity-60 dark:text-zinc-100 dark:placeholder:text-zinc-500"
              />

              <div className="mt-1.5 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => fileInputRef.current?.click()}
                    title="Upload PDF, PNG, JPG, WEBP, TXT, or MD resume to auto-fill your profile"
                    aria-label="Upload resume"
                    className={`inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                      highlightUpload
                        ? "border-[var(--accent,var(--primary))]/60 bg-[var(--surface-pill-hover)] text-foreground ring-2 ring-[var(--accent,var(--primary))]/25"
                        : "border-[var(--surface-border)] bg-[var(--surface-pill)] text-slate-600 hover:border-[var(--accent,var(--primary))]/40 hover:bg-[var(--surface-pill-hover)] hover:text-[#0f172a] dark:border-white/[0.06] dark:bg-[#282A2C] dark:text-[#E3E3E3] dark:hover:border-white/[0.12] dark:hover:bg-[#323438] dark:hover:text-white"
                    }`}
                  >
                    {isUploadingResume ? (
                      <span className="inline-block size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" />
                    ) : (
                      <AppIcon name="upload" size={16} />
                    )}
                  </button>

                  {dockedPills.map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleQuickPillClick(pill)}
                      className={PROMPT_PILL_COMPACT_CLASS}
                    >
                      <AppIcon name={pill.icon} size={15} />
                      <span>{pill.label}</span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => void sendMessage(draft)}
                  disabled={isBusy || !draft.trim()}
                  className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--accent,var(--primary))] px-4 text-xs font-semibold text-[var(--accent-ink,var(--primary-foreground))] shadow-sm transition-all hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {isSending ? (
                    <span className="inline-block size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" />
                  ) : (
                    <AppIcon name="sparkles" size={16} />
                  )}
                  <span>Ask AI</span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
