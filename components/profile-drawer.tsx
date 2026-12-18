/* eslint-disable @next/next/no-img-element */
"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import {
  DEFAULT_AVATAR_PRESET,
  DEFAULT_COVER_PRESET,
  DOODLE_AVATARS,
  ProfileAvatar,
  ProfileCoverBanner,
} from "@/components/profile-media";
import { getDefaultModelForProvider } from "@/lib/ai-providers";
import { apiFetch } from "@/lib/backend-client";
import { useJobPilot } from "@/lib/job-pilot-store";
import { storage } from "@/lib/storage";
import { cn } from "@/lib/utils";
import type {
  ProfileEducationItem,
  ProfileExperienceItem,
  ProfileExperienceLevel,
  ProfileProjectItem,
  ProfileWorkPreference,
  ProviderId,
  UserProfile,
} from "@/types/job-pilot";

const ONBOARDING_DISMISSED_KEY = "job_pilot_profile_onboarding_dismissed_v1";
const ACCEPTED_RESUME_TYPES = ".pdf,.png,.jpg,.jpeg,.webp,.txt,.md";

const SKILL_CHIP_PALETTES = [
  {
    chip: "border-sky-500/20 bg-sky-500/[0.07] text-sky-900 dark:border-white/[0.08] dark:bg-[var(--surface-pill)] dark:text-[#E4E4E7] dark:hover:bg-[var(--surface-pill-hover)]",
    dot: "bg-sky-500 dark:bg-white/45",
  },
  {
    chip: "border-violet-500/20 bg-violet-500/[0.07] text-violet-900 dark:border-white/[0.08] dark:bg-[var(--surface-pill)] dark:text-[#E4E4E7] dark:hover:bg-[var(--surface-pill-hover)]",
    dot: "bg-violet-500 dark:bg-white/45",
  },
  {
    chip: "border-indigo-500/20 bg-indigo-500/[0.07] text-indigo-900 dark:border-white/[0.08] dark:bg-[var(--surface-pill)] dark:text-[#E4E4E7] dark:hover:bg-[var(--surface-pill-hover)]",
    dot: "bg-indigo-500 dark:bg-white/45",
  },
  {
    chip: "border-amber-500/20 bg-amber-500/[0.08] text-amber-900 dark:border-white/[0.08] dark:bg-[var(--surface-pill)] dark:text-[#E4E4E7] dark:hover:bg-[var(--surface-pill-hover)]",
    dot: "bg-amber-500 dark:bg-white/45",
  },
  {
    chip: "border-rose-500/20 bg-rose-500/[0.07] text-rose-900 dark:border-white/[0.08] dark:bg-[var(--surface-pill)] dark:text-[#E4E4E7] dark:hover:bg-[var(--surface-pill-hover)]",
    dot: "bg-rose-500 dark:bg-white/45",
  },
  {
    chip: "border-cyan-500/20 bg-cyan-500/[0.07] text-cyan-900 dark:border-white/[0.08] dark:bg-[var(--surface-pill)] dark:text-[#E4E4E7] dark:hover:bg-[var(--surface-pill-hover)]",
    dot: "bg-cyan-500 dark:bg-white/45",
  },
] as const;

type ExtractProfileApiResponse = {
  profile?: {
    fullName?: string;
    headline?: string;
    email?: string;
    phone?: string;
    location?: string;
    targetRole?: string;
    experienceLevel?: ProfileExperienceLevel;
    workPreference?: ProfileWorkPreference;
    portfolioUrl?: string;
    githubUrl?: string;
    linkedinUrl?: string;
    summary?: string;
    skills?: string[];
    experiences?: ProfileExperienceItem[];
    projects?: ProfileProjectItem[];
    education?: ProfileEducationItem[];
    languages?: string[];
    certifications?: string[];
    extractedResumeText?: string;
  };
  rawResumeText?: string;
  providerUsed?: ProviderId;
  modelUsed?: string;
  error?: string;
  retryAfterSeconds?: number;
};

type ExtractOutcome =
  | {
      ok: true;
      mergedProfile: UserProfile;
      providerUsed: string;
    }
  | {
      ok: false;
      error: string;
      isRateLimited: boolean;
    };

function isProfileEmpty(profile: UserProfile): boolean {
  return (
    !profile.fullName.trim() &&
    !profile.headline.trim() &&
    !profile.summary.trim() &&
    profile.skills.length === 0 &&
    profile.experiences.length === 0 &&
    !profile.rawResumeText.trim()
  );
}

function hasCareerShowcaseContent(profile: UserProfile): boolean {
  return Boolean(
    profile.summary.trim() ||
      profile.skills.length > 0 ||
      profile.experiences.length > 0 ||
      profile.projects.length > 0 ||
      profile.education.length > 0 ||
      profile.languages.length > 0 ||
      profile.certifications.length > 0
  );
}

function normalizeExternalUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return "";
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("vbscript:") ||
    lower.startsWith("mailto:")
  ) {
    return "";
  }
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(trimmed)
      ? `https://${trimmed}`
      : "";
  if (!candidate) return "";
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "";
    }
    return parsed.toString();
  } catch {
    return "";
  }
}

function formatTooltipUrl(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");
}

async function extractProfileFromResume(params: {
  file?: File | null;
  resumeText?: string;
  provider: ProviderId;
  model?: string;
  baseProfile: UserProfile;
}): Promise<ExtractOutcome> {
  const { file, resumeText, provider, model, baseProfile } = params;
  const targetModel = model || getDefaultModelForProvider(provider);

  try {
    let response: Response;
    if (file) {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("provider", provider);
      formData.append("model", targetModel);
      if (resumeText?.trim()) {
        formData.append("resumeText", resumeText.trim());
      }
      response = await apiFetch("/api/ai/extract-profile", {
        method: "POST",
        body: formData,
      });
    } else {
      response = await apiFetch("/api/ai/extract-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          model: targetModel,
          resumeText: resumeText?.trim() ?? "",
        }),
      });
    }

    const payload = (await response
      .json()
      .catch(() => ({}))) as ExtractProfileApiResponse;

    if (response.status === 429) {
      const retry = payload.retryAfterSeconds
        ? ` Please wait ~${payload.retryAfterSeconds}s and try again.`
        : " Please wait a moment and try again.";
      return {
        ok: false,
        isRateLimited: true,
        error: `${payload.error || "AI rate limit reached."}${retry}`,
      };
    }

    if (!response.ok || !payload.profile) {
      return {
        ok: false,
        isRateLimited: false,
        error:
          payload.error ||
          "Could not extract profile from this resume. Try another file or edit manually.",
      };
    }

    const extracted = payload.profile;
    const mergedProfile: UserProfile = {
      ...baseProfile,
      fullName: extracted.fullName?.trim() || baseProfile.fullName,
      headline: extracted.headline?.trim() || baseProfile.headline,
      email: extracted.email?.trim() || baseProfile.email,
      phone: extracted.phone?.trim() || baseProfile.phone,
      location: extracted.location?.trim() || baseProfile.location,
      targetRole: extracted.targetRole?.trim() || baseProfile.targetRole,
      experienceLevel:
        extracted.experienceLevel || baseProfile.experienceLevel || "Mid-level",
      workPreference:
        extracted.workPreference || baseProfile.workPreference || "Any",
      portfolioUrl: extracted.portfolioUrl?.trim() || baseProfile.portfolioUrl,
      githubUrl: extracted.githubUrl?.trim() || baseProfile.githubUrl,
      linkedinUrl: extracted.linkedinUrl?.trim() || baseProfile.linkedinUrl,
      summary: extracted.summary?.trim() || baseProfile.summary,
      skills:
        Array.isArray(extracted.skills) && extracted.skills.length > 0
          ? extracted.skills
          : baseProfile.skills,
      experiences:
        Array.isArray(extracted.experiences) && extracted.experiences.length > 0
          ? extracted.experiences
          : baseProfile.experiences,
      projects:
        Array.isArray(extracted.projects) && extracted.projects.length > 0
          ? extracted.projects
          : baseProfile.projects,
      education:
        Array.isArray(extracted.education) && extracted.education.length > 0
          ? extracted.education
          : baseProfile.education,
      languages:
        Array.isArray(extracted.languages) && extracted.languages.length > 0
          ? extracted.languages
          : baseProfile.languages,
      certifications:
        Array.isArray(extracted.certifications) &&
        extracted.certifications.length > 0
          ? extracted.certifications
          : baseProfile.certifications,
      rawResumeText:
        payload.rawResumeText?.trim() ||
        extracted.extractedResumeText?.trim() ||
        resumeText?.trim() ||
        baseProfile.rawResumeText,
      updatedAt: new Date().toISOString(),
    };

    return {
      ok: true,
      mergedProfile,
      providerUsed: payload.providerUsed || provider,
    };
  } catch (err) {
    return {
      ok: false,
      isRateLimited: false,
      error:
        err instanceof Error
          ? err.message
          : "Network error while extracting resume.",
    };
  }
}

function HoverTooltipPill({
  text,
  align = "left",
}: {
  text: string;
  align?: "left" | "right" | "center";
}) {
  const alignClass =
    align === "right"
      ? "right-0"
      : align === "center"
        ? "left-1/2 -translate-x-1/2"
        : "left-0";

  return (
    <span
      role="tooltip"
      className={cn(
        "pointer-events-none absolute bottom-full z-30 mb-2 max-w-[260px] truncate rounded-lg bg-zinc-900 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap text-white opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 dark:bg-zinc-100 dark:text-zinc-950",
        alignClass
      )}
    >
      {text}
    </span>
  );
}

function ProfileDrawerContent({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const {
    userProfile,
    user,
    settings,
    profileToResumeText,
    updateSettings,
    setWorkspaceDraft,
  } = useJobPilot();

  const [syncedFeedback, setSyncedFeedback] = React.useState(false);
  const [copiedKey, setCopiedKey] = React.useState<"email" | "phone" | null>(
    null
  );

  const syncedTimerRef = React.useRef<number | null>(null);
  const copiedTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      if (syncedTimerRef.current !== null) {
        window.clearTimeout(syncedTimerRef.current);
      }
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, [onClose]);

  const displayName =
    userProfile.fullName.trim() ||
    user?.name?.trim() ||
    settings.name?.trim() ||
    "Your Name";
  const headline =
    userProfile.headline.trim() || userProfile.targetRole.trim() || "";
  const location = userProfile.location.trim();
  const emailValue =
    userProfile.email.trim() ||
    user?.email?.trim() ||
    settings.email?.trim() ||
    "";
  const phoneValue = userProfile.phone.trim();
  const linkedinUrl = userProfile.linkedinUrl.trim();
  const githubUrl = userProfile.githubUrl.trim();
  const portfolioUrl = userProfile.portfolioUrl.trim();
  const safeLinkedinUrl = normalizeExternalUrl(linkedinUrl);
  const safeGithubUrl = normalizeExternalUrl(githubUrl);
  const safePortfolioUrl = normalizeExternalUrl(portfolioUrl);

  const profilePopulated = !isProfileEmpty(userProfile);
  const hasCareerDetails = hasCareerShowcaseContent(userProfile);
  const hasAnyContact = Boolean(
    safeLinkedinUrl || safeGithubUrl || safePortfolioUrl || emailValue || phoneValue
  );

  const metadataItems = React.useMemo(() => {
    const items: Array<{
      key: "location" | "level" | "work";
      label: string;
    }> = [];
    if (location) {
      items.push({ key: "location", label: location });
    }
    if (profilePopulated && userProfile.experienceLevel) {
      items.push({ key: "level", label: userProfile.experienceLevel });
    }
    if (profilePopulated && userProfile.workPreference) {
      items.push({ key: "work", label: userProfile.workPreference });
    }
    return items;
  }, [
    location,
    profilePopulated,
    userProfile.experienceLevel,
    userProfile.workPreference,
  ]);

  const handleNavigate = (href: string) => {
    onClose();
    router.push(href);
  };

  const handleCopyContact = async (key: "email" | "phone", value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        setCopiedKey(null);
      }, 1800);
    } catch {
      // Fallback for clipboard-restricted contexts
      if (key === "email") {
        window.location.href = `mailto:${value}`;
      }
    }
  };

  const handleSyncToResumeBuilder = () => {
    const formatted = profileToResumeText(userProfile);
    if (!formatted.trim()) return;
    updateSettings({ defaultResumeText: formatted });
    setWorkspaceDraft((prev) => ({
      ...prev,
      resumeText: formatted,
    }));
    setSyncedFeedback(true);
    if (syncedTimerRef.current !== null) {
      window.clearTimeout(syncedTimerRef.current);
    }
    syncedTimerRef.current = window.setTimeout(() => {
      setSyncedFeedback(false);
    }, 2200);
  };

  const canSyncResume = Boolean(profileToResumeText(userProfile).trim());

  const iconButtonBase =
    "flex size-10 cursor-pointer items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent,var(--primary))]/35";

  return (
    <div
      className="fixed inset-0 z-50 flex bg-black/45 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label="Career Profile"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="ml-auto flex h-full w-full flex-col border-l border-[var(--surface-border)] bg-[var(--surface-card)] shadow-2xl animate-in slide-in-from-right duration-200 sm:w-[82vw] md:w-1/2 md:min-w-[540px]">
        {/* Scrollable View Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-6 pt-6 pb-8 [scrollbar-width:none] sm:px-8 [&::-webkit-scrollbar]:hidden">
          {/* Hero Cover Banner */}
          <div className="relative">
            <ProfileCoverBanner
              coverPreset={userProfile.coverPreset || DEFAULT_COVER_PRESET}
              coverUrl={userProfile.coverUrl}
              className="h-40 w-full rounded-2xl sm:h-44"
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close profile drawer"
              className="absolute top-3 right-3 flex size-8 cursor-pointer items-center justify-center rounded-full border border-[var(--surface-border)] bg-[var(--surface-pill)] text-muted-foreground shadow-sm transition-colors hover:bg-[var(--surface-pill-hover)] hover:text-foreground"
            >
              <span aria-hidden="true" className="text-base leading-none">
                ×
              </span>
            </button>
          </div>

          {/* Overlapping Circular Avatar + Edit Profile Action */}
          <div className="flex items-end justify-between gap-3">
            <div className="relative z-10 -mt-12 ml-5 rounded-full ring-4 ring-white dark:ring-[#11131a]">
              <ProfileAvatar
                avatarPreset={userProfile.avatarPreset || DEFAULT_AVATAR_PRESET}
                avatarUrl={userProfile.avatarUrl}
                name={displayName}
                size="xl"
                className="size-24"
              />
            </div>

            <div className="pt-3.5">
              <button
                type="button"
                onClick={() => handleNavigate("/profile")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-pill)] px-4 py-2 text-[12.5px] font-medium text-foreground transition-colors hover:bg-[var(--surface-pill-hover)]"
              >
                <AppIcon name="edit" size={16} />
                <span>Edit Profile</span>
              </button>
            </div>
          </div>

          {/* Identity Header */}
          <div className="mt-4 px-1">
            <h2 className="text-[22px] font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              {displayName}
            </h2>
            {headline && (
              <p className="mt-1 text-[14px] leading-snug text-zinc-600 dark:text-zinc-400">
                {headline}
              </p>
            )}

            {metadataItems.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px] font-medium text-zinc-600 dark:text-zinc-300">
                {metadataItems.map((item) => (
                  <span
                    key={item.key}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--surface-border)] bg-[var(--surface-pill)] px-2.5 py-1"
                  >
                    {item.key === "location" && (
                      <AppIcon name="location" size={15} />
                    )}
                    {item.key === "level" && (
                      <AppIcon name="star" size={15} />
                    )}
                    {item.key === "work" && (
                      <AppIcon name="globe" size={15} />
                    )}
                    <span>{item.label}</span>
                  </span>
                ))}
              </div>
            )}

            {/* Icon-Only OG Brand Image Social & Contact Bar */}
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              {hasAnyContact ? (
                <>
                  {safeLinkedinUrl && (
                    <div className="group relative">
                      <a
                        href={safeLinkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={linkedinUrl}
                        aria-label={`LinkedIn: ${linkedinUrl}`}
                        className={cn(
                          iconButtonBase,
                          "border-[var(--surface-border)] bg-[var(--surface-pill)] hover:scale-105 hover:border-[#0A66C2]/50 hover:bg-[var(--surface-pill-hover)]"
                        )}
                      >
                        <img
                          src="/profile-media/icons/linkedin.png"
                          alt="LinkedIn"
                          draggable={false}
                          className="size-6 object-contain"
                        />
                      </a>
                      <HoverTooltipPill
                        text={formatTooltipUrl(linkedinUrl)}
                        align="left"
                      />
                    </div>
                  )}

                  {safeGithubUrl && (
                    <div className="group relative">
                      <a
                        href={safeGithubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={githubUrl}
                        aria-label={`GitHub: ${githubUrl}`}
                        className={cn(
                          iconButtonBase,
                          "border-[var(--surface-border)] bg-[var(--surface-pill)] hover:scale-105 hover:border-foreground/30 hover:bg-[var(--surface-pill-hover)]"
                        )}
                      >
                        <img
                          src="/profile-media/icons/github.png"
                          alt="GitHub"
                          draggable={false}
                          className="size-6 object-contain dark:hidden"
                        />
                        <img
                          src="/profile-media/icons/github-dark.png"
                          alt="GitHub"
                          draggable={false}
                          className="hidden size-6 object-contain dark:block"
                        />
                      </a>
                      <HoverTooltipPill
                        text={formatTooltipUrl(githubUrl)}
                        align="left"
                      />
                    </div>
                  )}

                  {safePortfolioUrl && (
                    <div className="group relative">
                      <a
                        href={safePortfolioUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={portfolioUrl}
                        aria-label={`Portfolio: ${portfolioUrl}`}
                        className={cn(
                          iconButtonBase,
                          "border-[var(--surface-border)] bg-[var(--surface-pill)] hover:scale-105 hover:border-sky-400/50 hover:bg-[var(--surface-pill-hover)]"
                        )}
                      >
                        <img
                          src="/profile-media/icons/website.png"
                          alt="Website"
                          draggable={false}
                          className="size-6 object-contain"
                        />
                      </a>
                      <HoverTooltipPill
                        text={formatTooltipUrl(portfolioUrl)}
                        align="left"
                      />
                    </div>
                  )}

                  {emailValue && (
                    <div className="group relative">
                      <button
                        type="button"
                        onClick={() => void handleCopyContact("email", emailValue)}
                        title={emailValue}
                        aria-label={`Copy email: ${emailValue}`}
                        className={cn(
                          iconButtonBase,
                          "border-[var(--surface-border)] bg-[var(--surface-pill)] hover:scale-105 hover:border-rose-400/50 hover:bg-[var(--surface-pill-hover)]"
                        )}
                      >
                        {copiedKey === "email" ? (
                          <span
                            aria-hidden="true"
                            className="text-base font-bold leading-none text-[var(--accent,var(--primary))]"
                          >
                            ✓
                          </span>
                        ) : (
                          <img
                            src="/profile-media/icons/gmail.png"
                            alt="Email"
                            draggable={false}
                            className="size-6 object-contain"
                          />
                        )}
                      </button>
                      <HoverTooltipPill
                        text={copiedKey === "email" ? "Copied" : emailValue}
                        align="left"
                      />
                    </div>
                  )}

                  {phoneValue && (
                    <div className="group relative">
                      <button
                        type="button"
                        onClick={() => void handleCopyContact("phone", phoneValue)}
                        title={phoneValue}
                        aria-label={`Copy phone: ${phoneValue}`}
                        className={cn(
                          iconButtonBase,
                          "border-[var(--surface-border)] bg-[var(--surface-pill)] hover:scale-105 hover:border-[var(--accent,var(--primary))]/50 hover:bg-[var(--surface-pill-hover)]"
                        )}
                      >
                        {copiedKey === "phone" ? (
                          <span
                            aria-hidden="true"
                            className="text-base font-bold leading-none text-[var(--accent,var(--primary))]"
                          >
                            ✓
                          </span>
                        ) : (
                          <img
                            src="/profile-media/icons/phone.png"
                            alt="Phone"
                            draggable={false}
                            className="size-6 object-contain"
                          />
                        )}
                      </button>
                      <HoverTooltipPill
                        text={copiedKey === "phone" ? "Copied" : phoneValue}
                        align="left"
                      />
                    </div>
                  )}

                  {copiedKey && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent,var(--primary))]/25 bg-[var(--accent,var(--primary))]/12 px-2.5 py-1 text-[11px] font-medium text-[var(--accent,var(--primary))]">
                      <span aria-hidden="true" className="font-bold leading-none">
                        ✓
                      </span>
                      Copied
                    </span>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => handleNavigate("/profile")}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-dashed border-black/[0.12] px-3 py-1.5 text-[12px] font-medium text-zinc-500 transition-colors hover:border-black/[0.24] hover:text-zinc-900 dark:border-white/[0.12] dark:text-zinc-400 dark:hover:border-white/[0.24] dark:hover:text-zinc-100"
                >
                  <AppIcon name="globe" size={16} />
                  <span>Add links in Edit Profile</span>
                </button>
              )}
            </div>
          </div>

          <div className="my-6 h-px w-full bg-black/[0.07] dark:bg-white/[0.08]" />

          {/* Clean Read-Only Showcase Sections or Empty State */}
          {!hasCareerDetails ? (
            <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-field)] p-8 text-center dark:bg-[var(--surface-subcard,#101115)]">
              <div className="mx-auto flex size-12 items-center justify-center">
                <AppIcon name="sparkles" size={38} />
              </div>
              <h3 className="mt-4 text-[16px] font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                Bring your career profile to life
              </h3>
              <p className="mx-auto mt-1.5 max-w-[360px] text-[13px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                Add your experience, skills, and projects manually or import
                your resume with AI in seconds.
              </p>
              <div className="mt-5 flex flex-col justify-center gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => handleNavigate("/profile")}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-pill)] px-4 py-2 text-[12.5px] font-medium text-foreground transition-colors hover:bg-[var(--surface-pill-hover)]"
                >
                  <AppIcon name="edit" size={16} />
                  <span>Edit Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate("/profile?import=1")}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-[12.5px] font-semibold transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: "var(--accent)",
                    color: "var(--accent-ink)",
                  }}
                >
                  <AppIcon name="sparkles" size={16} />
                  <span>Import Resume with AI</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-7 px-1">
              {/* About */}
              {userProfile.summary.trim() && (
                <section>
                  <div className="flex items-center gap-2.5">
                    <AppIcon name="user" size={22} />
                    <h3 className="text-[12px] font-semibold tracking-wider text-zinc-700 uppercase dark:text-zinc-300">
                      About
                    </h3>
                  </div>
                  <p className="mt-3 whitespace-pre-line text-[13.5px] leading-relaxed text-zinc-700 dark:text-zinc-300">
                    {userProfile.summary.trim()}
                  </p>
                </section>
              )}

              {/* Skills & Tech (+ Optional Languages & Certifications) */}
              {(userProfile.skills.length > 0 ||
                userProfile.languages.length > 0 ||
                userProfile.certifications.length > 0) && (
                <section className="space-y-4">
                  {userProfile.skills.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <AppIcon name="skills" size={22} />
                          <h3 className="text-[12px] font-semibold tracking-wider text-zinc-700 uppercase dark:text-zinc-300">
                            Skills & Tech
                          </h3>
                        </div>
                        <span className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
                          {userProfile.skills.length}
                        </span>
                      </div>
                      <div className="mt-3 rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-field)] p-3.5 dark:bg-[var(--surface-subcard,#101115)]">
                        <div className="flex flex-wrap gap-1.5">
                          {userProfile.skills.map((skill, idx) => {
                            const palette =
                              SKILL_CHIP_PALETTES[
                                idx % SKILL_CHIP_PALETTES.length
                              ];
                            return (
                              <span
                                key={`${skill}-${idx}`}
                                className={cn(
                                  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[12px] font-medium transition-colors",
                                  palette.chip
                                )}
                              >
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    "size-1.5 shrink-0 rounded-full",
                                    palette.dot
                                  )}
                                />
                                {skill}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {(userProfile.languages.length > 0 ||
                    userProfile.certifications.length > 0) && (
                    <div
                      className={cn(
                        "grid grid-cols-1 gap-3",
                        userProfile.languages.length > 0 &&
                          userProfile.certifications.length > 0 &&
                          "sm:grid-cols-2"
                      )}
                    >
                      {userProfile.languages.length > 0 && (
                        <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-field)] p-4 dark:bg-[var(--surface-subcard,#101115)]">
                          <div className="flex items-center gap-2">
                            <AppIcon name="languages" size={20} />
                            <span className="text-[11.5px] font-semibold tracking-wider text-zinc-600 uppercase dark:text-zinc-300">
                              Languages
                            </span>
                          </div>
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {userProfile.languages.map((lang, idx) => (
                              <span
                                key={`${lang}-${idx}`}
                                className="inline-flex items-center rounded-lg border border-[var(--surface-border)] bg-[var(--surface-pill)] px-2.5 py-1 text-[11.5px] font-medium text-foreground"
                              >
                                {lang}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {userProfile.certifications.length > 0 && (
                        <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-field)] p-4 dark:bg-[var(--surface-subcard,#101115)]">
                          <div className="flex items-center gap-2">
                            <AppIcon name="certificate" size={20} />
                            <span className="text-[11.5px] font-semibold tracking-wider text-zinc-600 uppercase dark:text-zinc-300">
                              Certifications
                            </span>
                          </div>
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {userProfile.certifications.map((cert, idx) => (
                              <span
                                key={`${cert}-${idx}`}
                                className="inline-flex items-center rounded-lg border border-[var(--surface-border)] bg-[var(--surface-pill)] px-2.5 py-1 text-[11.5px] font-medium text-foreground"
                              >
                                {cert}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )}

              {/* Experience */}
              {userProfile.experiences.length > 0 && (
                <section>
                  <div className="flex items-center gap-2.5">
                    <AppIcon name="briefcase" size={22} />
                    <h3 className="text-[12px] font-semibold tracking-wider text-zinc-700 uppercase dark:text-zinc-300">
                      Experience
                    </h3>
                  </div>
                  <div className="mt-3.5 ml-3 space-y-5 border-l-2 border-amber-500/20 pl-5 dark:border-amber-400/20">
                    {userProfile.experiences.map((exp) => {
                      const cleanHighlights = exp.highlights
                        .map((h) => h.trim())
                        .filter(Boolean);
                      return (
                        <div key={exp.id} className="relative">
                          <span
                            aria-hidden="true"
                            className="absolute top-1.5 -left-[25px] size-2.5 rounded-full border-2 border-[var(--surface-card)] bg-amber-500 ring-2 ring-amber-500/20 dark:bg-amber-400 dark:ring-amber-400/25"
                          />
                          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                            <h4 className="text-[14px] font-semibold text-zinc-950 dark:text-zinc-100">
                              {exp.role.trim() || "Role"}
                            </h4>
                            {exp.duration.trim() && (
                              <span className="text-[11.5px] font-medium text-zinc-400 dark:text-zinc-500">
                                {exp.duration.trim()}
                              </span>
                            )}
                          </div>
                          {(exp.company.trim() || exp.location.trim()) && (
                            <p className="mt-0.5 text-[12.5px] font-medium text-zinc-500 dark:text-zinc-400">
                              {[exp.company.trim(), exp.location.trim()]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          )}
                          {cleanHighlights.length > 0 && (
                            <ul className="mt-2 space-y-1.5 text-[12.5px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                              {cleanHighlights.map((bullet, idx) => (
                                <li
                                  key={`${exp.id}-h-${idx}`}
                                  className="flex items-start gap-2"
                                >
                                  <span
                                    aria-hidden="true"
                                    className="mt-2 size-1.5 shrink-0 rounded-full bg-amber-500/60 dark:bg-amber-400/60"
                                  />
                                  <span>{bullet}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Projects */}
              {userProfile.projects.length > 0 && (
                <section>
                  <div className="flex items-center gap-2.5">
                    <AppIcon name="projects" size={22} />
                    <h3 className="text-[12px] font-semibold tracking-wider text-zinc-700 uppercase dark:text-zinc-300">
                      Projects
                    </h3>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {userProfile.projects.map((proj) => {
                      const link = proj.link?.trim() || "";
                      const safeLink = normalizeExternalUrl(link);
                      return (
                        <div
                          key={proj.id}
                          className="flex flex-col rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-field)] p-4 dark:bg-[var(--surface-subcard,#101115)]"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h4 className="text-[13.5px] font-semibold text-zinc-950 dark:text-zinc-100">
                                {proj.name.trim() || "Project"}
                              </h4>
                              {proj.techStack.trim() && (
                                <span className="mt-1.5 inline-flex rounded-md border border-[var(--surface-border)] bg-[var(--surface-pill)] px-2 py-0.5 text-[11px] font-medium text-foreground">
                                  {proj.techStack.trim()}
                                </span>
                              )}
                            </div>

                            {safeLink && (
                              <div className="group relative shrink-0">
                                <a
                                  href={safeLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={link}
                                  aria-label={`Open ${proj.name || "project"} link`}
                                  className="flex size-8 items-center justify-center rounded-lg border border-[var(--accent,var(--primary))]/25 bg-[var(--accent,var(--primary))]/12 text-[var(--accent,var(--primary))] transition-colors hover:bg-[var(--accent,var(--primary))]/20"
                                >
                                  <span
                                    aria-hidden="true"
                                    className="text-sm font-semibold leading-none"
                                  >
                                    ↗
                                  </span>
                                </a>
                                <HoverTooltipPill
                                  text={formatTooltipUrl(link)}
                                  align="right"
                                />
                              </div>
                            )}
                          </div>

                          {proj.description.trim() && (
                            <p className="mt-2.5 text-[12.5px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                              {proj.description.trim()}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Education */}
              {userProfile.education.length > 0 && (
                <section>
                  <div className="flex items-center gap-2.5">
                    <AppIcon name="education" size={22} />
                    <h3 className="text-[12px] font-semibold tracking-wider text-zinc-700 uppercase dark:text-zinc-300">
                      Education
                    </h3>
                  </div>
                  <div
                    className={cn(
                      "mt-3 grid grid-cols-1 gap-3",
                      userProfile.education.length > 1 && "sm:grid-cols-2"
                    )}
                  >
                    {userProfile.education.map((edu) => (
                      <div
                        key={edu.id}
                        className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-field)] px-4 py-3.5 dark:bg-[var(--surface-subcard,#101115)]"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                          <h4 className="text-[13.5px] font-semibold text-zinc-950 dark:text-zinc-100">
                            {edu.degree.trim() || "Degree"}
                          </h4>
                          {edu.year.trim() && (
                            <span className="text-[11.5px] font-medium text-zinc-400 dark:text-zinc-500">
                              {edu.year.trim()}
                            </span>
                          )}
                        </div>
                        {edu.institution.trim() && (
                          <p className="mt-0.5 text-[12.5px] text-zinc-500 dark:text-zinc-400">
                            {edu.institution.trim()}
                          </p>
                        )}
                        {edu.details?.trim() && (
                          <p className="mt-1 text-[12px] text-zinc-500 dark:text-zinc-400">
                            {edu.details.trim()}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>

        {/* Minimal Sticky Footer */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[var(--surface-border)] bg-[var(--surface-card)] px-6 py-3.5 sm:px-8">
          <button
            type="button"
            onClick={handleSyncToResumeBuilder}
            disabled={!canSyncResume}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-pill)] px-3.5 py-2 text-[12.5px] font-medium text-foreground transition-colors hover:bg-[var(--surface-pill-hover)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {syncedFeedback ? (
              <>
                <AppIcon name="check" size={16} />
                <span>Synced ✓</span>
              </>
            ) : (
              <>
                <AppIcon name="refresh" size={16} />
                <span>Sync to Resume Builder</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleNavigate("/profile")}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-[12.5px] font-semibold shadow-2xs transition-opacity hover:opacity-90"
            style={{
              backgroundColor: "var(--accent)",
              color: "var(--accent-ink)",
            }}
          >
            <AppIcon name="edit" size={16} />
            <span>Edit Profile</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function ProfileDrawer({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (!open) return null;
  return <ProfileDrawerContent onClose={() => onOpenChange(false)} />;
}

export function ProfileOnboardingModal({
  onOpenDrawer,
}: {
  onOpenDrawer: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { userProfile, updateUserProfile, settings, user } = useJobPilot();
  const [visible, setVisible] = React.useState(false);
  const [isDragging, setIsDragging] = React.useState(false);
  const [isExtracting, setIsExtracting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const latestProfileRef = React.useRef<UserProfile>(userProfile);
  React.useEffect(() => {
    latestProfileRef.current = userProfile;
  }, [userProfile]);

  React.useEffect(() => {
    if (pathname === "/jobs") {
      return;
    }
    const timer = window.setTimeout(() => {
      try {
        if (window.localStorage.getItem(ONBOARDING_DISMISSED_KEY) === "true") {
          return;
        }
      } catch {
        return;
      }
      const storedProfile = storage.getProfile();
      if (
        isProfileEmpty(storedProfile) &&
        isProfileEmpty(latestProfileRef.current)
      ) {
        setVisible(true);
      }
    }, 150);

    return () => window.clearTimeout(timer);
  }, [pathname]);

  const markDismissed = React.useCallback(() => {
    try {
      window.localStorage.setItem(ONBOARDING_DISMISSED_KEY, "true");
    } catch {
      // Ignore storage quota / private mode errors
    }
  }, []);

  const handleSkip = React.useCallback(() => {
    if (isExtracting) return;
    markDismissed();
    setVisible(false);
  }, [isExtracting, markDismissed]);

  const handleFillManually = React.useCallback(() => {
    if (isExtracting) return;
    markDismissed();
    setVisible(false);
    router.push("/profile");
  }, [isExtracting, markDismissed, router]);

  const handleSelectDoodle = React.useCallback(
    (presetId: string) => {
      if (isExtracting) return;
      updateUserProfile({
        ...latestProfileRef.current,
        avatarPreset: presetId,
        avatarUrl: "",
        updatedAt: new Date().toISOString(),
      });
    },
    [isExtracting, updateUserProfile]
  );

  const handleResumeUpload = React.useCallback(
    async (file: File | null) => {
      if (!file || isExtracting) return;
      setIsExtracting(true);
      setError(null);

      const activeProvider: ProviderId = settings.defaultProvider || "gemini";
      const outcome = await extractProfileFromResume({
        file,
        provider: activeProvider,
        model: getDefaultModelForProvider(activeProvider),
        baseProfile: latestProfileRef.current,
      });

      setIsExtracting(false);

      if (!outcome.ok) {
        setError(outcome.error);
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
        return;
      }

      updateUserProfile(outcome.mergedProfile);
      markDismissed();
      setVisible(false);
      onOpenDrawer();
    },
    [
      isExtracting,
      markDismissed,
      onOpenDrawer,
      settings.defaultProvider,
      updateUserProfile,
    ]
  );

  React.useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isExtracting) {
        handleSkip();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible, isExtracting, handleSkip]);

  if (!visible) return null;

  const activePreset = userProfile.avatarPreset || DEFAULT_AVATAR_PRESET;
  const previewName =
    userProfile.fullName.trim() || user?.name?.trim() || settings.name || "You";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-onboarding-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isExtracting) {
          handleSkip();
        }
      }}
    >
      <div className="w-full max-w-[520px] rounded-3xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-6 shadow-2xl animate-in zoom-in-95 duration-200">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <ProfileAvatar
              avatarPreset={activePreset}
              avatarUrl={userProfile.avatarUrl}
              name={previewName}
              size="lg"
              className="ring-2 ring-black/[0.08] dark:ring-white/[0.12]"
            />
            <div>
              <h2
                id="profile-onboarding-title"
                className="text-[19px] font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
              >
                Set up your Job Pilot profile
              </h2>
              <p className="mt-0.5 text-[13px] text-zinc-500 dark:text-zinc-400">
                Pick a doodle avatar and import your resume or fill it manually.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSkip}
            disabled={isExtracting}
            aria-label="Close onboarding modal"
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-black/[0.05] hover:text-zinc-800 disabled:opacity-40 dark:hover:bg-white/[0.07] dark:hover:text-zinc-100"
          >
            <span
              aria-hidden="true"
              className="text-base leading-none font-medium"
            >
              ×
            </span>
          </button>
        </div>

        {/* Quick Doodle Avatar Picker */}
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase dark:text-zinc-500">
              Choose your avatar
            </span>
            <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
              Saves instantly
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
            {DOODLE_AVATARS.map((preset) => {
              const isSelected =
                !userProfile.avatarUrl && activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectDoodle(preset.id)}
                  disabled={isExtracting}
                  title={preset.label}
                  aria-label={`Select ${preset.label} avatar`}
                  aria-pressed={isSelected}
                  className={cn(
                    "flex cursor-pointer items-center justify-center rounded-full p-0.5 transition-transform hover:scale-105 focus-visible:outline-none",
                    isSelected
                      ? "ring-2 ring-[var(--accent,var(--primary))] ring-offset-2 ring-offset-white dark:ring-offset-[#11131a]"
                      : "opacity-85 hover:opacity-100"
                  )}
                >
                  <ProfileAvatar avatarPreset={preset.id} size="sm" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Option 1 (Primary): AI Resume Upload Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!isExtracting) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const file = e.dataTransfer.files?.[0] ?? null;
            if (file) void handleResumeUpload(file);
          }}
          onClick={() => {
            if (!isExtracting) fileInputRef.current?.click();
          }}
          className={cn(
            "mt-5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-5 py-5 text-center transition-colors",
            isExtracting
              ? "cursor-wait border-black/[0.14] bg-black/[0.025] dark:border-white/[0.14] dark:bg-[var(--surface-subcard,#101115)]"
              : isDragging
                ? "border-zinc-900 bg-black/[0.04] dark:border-white dark:bg-white/[0.06]"
                : "border-black/[0.16] bg-black/[0.015] hover:border-black/35 hover:bg-black/[0.03] dark:border-white/[0.16] dark:bg-[var(--surface-subcard,#101115)] dark:hover:border-white/35 dark:hover:bg-[var(--surface-pill)]"
          )}
        >
          {isExtracting ? (
            <>
              <span
                aria-hidden="true"
                className="mb-2 inline-block size-6 animate-spin rounded-full border-2 border-zinc-700 border-r-transparent dark:border-zinc-200 dark:border-r-transparent"
              />
              <p className="text-[13.5px] font-semibold text-zinc-900 dark:text-zinc-100">
                Extracting your career profile...
              </p>
              <p className="mt-1 text-[12px] text-zinc-500 dark:text-zinc-400">
                Parsing skills, experience, projects, and links with AI
              </p>
            </>
          ) : (
            <>
              <div
                className="mb-2.5 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[13px] font-semibold shadow-2xs"
                style={{
                  backgroundColor: "var(--accent)",
                  color: "var(--accent-ink)",
                }}
              >
                <AppIcon name="upload" size={18} />
                <span>Upload Resume with AI</span>
              </div>
              <p className="text-[12px] text-zinc-500 dark:text-zinc-400">
                Drag and drop or click · PDF, PNG, JPG, WEBP, TXT, MD
              </p>
            </>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_RESUME_TYPES}
            onChange={(e) =>
              void handleResumeUpload(e.target.files?.[0] ?? null)
            }
            className="hidden"
          />
        </div>

        {error && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/[0.07] px-3 py-2 text-[12px] text-red-700 dark:text-red-300">
            <AppIcon name="warning" size={16} className="mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Option 2: Fill Manually -> navigates to /profile */}
        <button
          type="button"
          onClick={handleFillManually}
          disabled={isExtracting}
          className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-pill)] px-4 py-2.5 text-[13px] font-medium text-foreground transition-colors hover:bg-[var(--surface-pill-hover)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <AppIcon name="user" size={17} />
          <span>Fill Manually</span>
        </button>

        {/* Option 3: Skip for now */}
        <div className="mt-3.5 text-center">
          <button
            type="button"
            onClick={handleSkip}
            disabled={isExtracting}
            className="cursor-pointer text-[12px] font-medium text-zinc-400 transition-colors hover:text-zinc-700 disabled:opacity-40 dark:text-zinc-500 dark:hover:text-zinc-300"
          >
            Skip for now
          </button>
        </div>
      </div>
    </div>
  );
}
