"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Award,
  Briefcase,
  Check,
  ExternalLink,
  Globe,
  GraduationCap,
  Languages,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  RefreshCw,
  Sparkles,
  Upload,
  User,
  X,
} from "lucide-react";
import {
  DEFAULT_AVATAR_PRESET,
  DEFAULT_COVER_PRESET,
  DOODLE_AVATARS,
  ProfileAvatar,
  ProfileCoverBanner,
} from "@/components/profile-media";
import { getDefaultModelForProvider } from "@/lib/ai-providers";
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
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function formatTooltipUrl(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");
}

function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect width="4" height="12" x="2" y="9" />
      <circle cx="4" cy="4" r="2" />
    </svg>
  );
}

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  );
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
      response = await fetch("/api/ai/extract-profile", {
        method: "POST",
        body: formData,
      });
    } else {
      response = await fetch("/api/ai/extract-profile", {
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

function HoverTooltipPill({ text }: { text: string }) {
  return (
    <span
      role="tooltip"
      className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 max-w-[230px] -translate-x-1/2 truncate rounded-lg bg-zinc-900 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap text-white opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 dark:bg-zinc-100 dark:text-zinc-950"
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

  const profilePopulated = !isProfileEmpty(userProfile);
  const hasCareerDetails = hasCareerShowcaseContent(userProfile);
  const hasAnyContact = Boolean(
    linkedinUrl || githubUrl || portfolioUrl || emailValue || phoneValue
  );

  const metadataItems = React.useMemo(() => {
    const items: Array<{ key: string; label: string; isLocation?: boolean }> =
      [];
    if (location) {
      items.push({ key: "location", label: location, isLocation: true });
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

  const iconButtonClass =
    "flex size-9 cursor-pointer items-center justify-center rounded-xl border border-black/[0.08] bg-black/[0.02] text-zinc-700 transition-colors hover:border-black/[0.18] hover:bg-black/[0.05] hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent,var(--primary))]/35 dark:border-white/[0.09] dark:bg-white/[0.03] dark:text-zinc-300 dark:hover:border-white/[0.20] dark:hover:bg-white/[0.07] dark:hover:text-white";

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
      <div className="ml-auto flex h-full w-full max-w-[480px] flex-col border-l border-black/[0.08] bg-white shadow-2xl animate-in slide-in-from-right duration-200 dark:border-white/[0.08] dark:bg-[#11131a]">
        {/* Scrollable View Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pt-5 pb-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {/* Hero Cover Banner */}
          <div className="relative">
            <ProfileCoverBanner
              coverPreset={userProfile.coverPreset || DEFAULT_COVER_PRESET}
              coverUrl={userProfile.coverUrl}
              className="h-32 w-full rounded-2xl"
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close profile drawer"
              className="absolute top-2.5 right-2.5 flex size-8 cursor-pointer items-center justify-center rounded-full border border-black/[0.10] bg-white text-zinc-700 shadow-sm transition-colors hover:bg-zinc-100 hover:text-zinc-950 dark:border-white/[0.12] dark:bg-[#11131a] dark:text-zinc-300 dark:hover:bg-[#1c202c] dark:hover:text-white"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Overlapping Circular Avatar + Edit Profile Action */}
          <div className="flex items-end justify-between gap-3">
            <div className="relative z-10 -mt-10 ml-4 rounded-full ring-4 ring-white dark:ring-[#11131a]">
              <ProfileAvatar
                avatarPreset={userProfile.avatarPreset || DEFAULT_AVATAR_PRESET}
                avatarUrl={userProfile.avatarUrl}
                name={displayName}
                size="xl"
              />
            </div>

            <div className="pt-3">
              <button
                type="button"
                onClick={() => handleNavigate("/profile")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-black/[0.10] bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-zinc-900 transition-colors hover:bg-black/[0.03] dark:border-white/[0.12] dark:bg-[#181b25] dark:text-zinc-100 dark:hover:bg-white/[0.06]"
              >
                <Pencil className="size-3.5 text-zinc-500 dark:text-zinc-400" />
                <span>Edit Profile</span>
              </button>
            </div>
          </div>

          {/* Identity Header */}
          <div className="mt-4 px-1">
            <h2 className="text-[20px] font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              {displayName}
            </h2>
            {headline && (
              <p className="mt-0.5 text-[13.5px] leading-snug text-zinc-600 dark:text-zinc-400">
                {headline}
              </p>
            )}

            {metadataItems.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-zinc-500 dark:text-zinc-400">
                {metadataItems.map((item, index) => (
                  <React.Fragment key={item.key}>
                    {index > 0 && (
                      <span
                        aria-hidden="true"
                        className="text-zinc-300 dark:text-zinc-600"
                      >
                        ·
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      {item.isLocation && (
                        <MapPin className="size-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" />
                      )}
                      <span>{item.label}</span>
                    </span>
                  </React.Fragment>
                ))}
              </div>
            )}

            {/* Icon-Only Social & Contact Bar */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {hasAnyContact ? (
                <>
                  {linkedinUrl && (
                    <div className="group relative">
                      <a
                        href={normalizeExternalUrl(linkedinUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={linkedinUrl}
                        aria-label={`LinkedIn: ${linkedinUrl}`}
                        className={iconButtonClass}
                      >
                        <LinkedInIcon className="size-4" />
                      </a>
                      <HoverTooltipPill text={formatTooltipUrl(linkedinUrl)} />
                    </div>
                  )}

                  {githubUrl && (
                    <div className="group relative">
                      <a
                        href={normalizeExternalUrl(githubUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={githubUrl}
                        aria-label={`GitHub: ${githubUrl}`}
                        className={iconButtonClass}
                      >
                        <GitHubIcon className="size-4" />
                      </a>
                      <HoverTooltipPill text={formatTooltipUrl(githubUrl)} />
                    </div>
                  )}

                  {portfolioUrl && (
                    <div className="group relative">
                      <a
                        href={normalizeExternalUrl(portfolioUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={portfolioUrl}
                        aria-label={`Portfolio: ${portfolioUrl}`}
                        className={iconButtonClass}
                      >
                        <Globe className="size-4" />
                      </a>
                      <HoverTooltipPill text={formatTooltipUrl(portfolioUrl)} />
                    </div>
                  )}

                  {emailValue && (
                    <div className="group relative">
                      <button
                        type="button"
                        onClick={() => void handleCopyContact("email", emailValue)}
                        title={emailValue}
                        aria-label={`Copy email: ${emailValue}`}
                        className={iconButtonClass}
                      >
                        {copiedKey === "email" ? (
                          <Check className="size-4 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Mail className="size-4" />
                        )}
                      </button>
                      <HoverTooltipPill
                        text={copiedKey === "email" ? "Copied" : emailValue}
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
                        className={iconButtonClass}
                      >
                        {copiedKey === "phone" ? (
                          <Check className="size-4 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Phone className="size-4" />
                        )}
                      </button>
                      <HoverTooltipPill
                        text={copiedKey === "phone" ? "Copied" : phoneValue}
                      />
                    </div>
                  )}

                  {copiedKey && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                      <Check className="size-3" />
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
                  <Globe className="size-3.5" />
                  <span>Add links in Edit Profile</span>
                </button>
              )}
            </div>
          </div>

          <div className="my-5 h-px w-full bg-black/[0.07] dark:bg-white/[0.08]" />

          {/* Clean Read-Only Showcase Sections or Empty State */}
          {!hasCareerDetails ? (
            <div className="rounded-2xl border border-black/[0.08] bg-black/[0.015] p-6 text-center dark:border-white/[0.08] dark:bg-white/[0.02]">
              <div className="mx-auto flex size-11 items-center justify-center rounded-2xl border border-black/[0.08] bg-white text-zinc-700 dark:border-white/[0.10] dark:bg-[#181b25] dark:text-zinc-200">
                <Sparkles className="size-5" />
              </div>
              <h3 className="mt-3.5 text-[15px] font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                Bring your career profile to life
              </h3>
              <p className="mx-auto mt-1.5 max-w-[320px] text-[12.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                Add your experience, skills, and projects manually or import
                your resume with AI in seconds.
              </p>
              <div className="mt-5 flex flex-col justify-center gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => handleNavigate("/profile")}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-black/[0.10] bg-white px-4 py-2 text-[12.5px] font-medium text-zinc-900 transition-colors hover:bg-black/[0.03] dark:border-white/[0.12] dark:bg-[#181b25] dark:text-zinc-100 dark:hover:bg-white/[0.06]"
                >
                  <Pencil className="size-3.5" />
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
                  <Sparkles className="size-3.5" />
                  <span>Import Resume with AI</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6 px-1">
              {/* About */}
              {userProfile.summary.trim() && (
                <section>
                  <h3 className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase dark:text-zinc-500">
                    About
                  </h3>
                  <p className="mt-2 whitespace-pre-line text-[13.5px] leading-relaxed text-zinc-700 dark:text-zinc-300">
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
                      <h3 className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase dark:text-zinc-500">
                        Skills & Tech
                      </h3>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {userProfile.skills.map((skill, idx) => (
                          <span
                            key={`${skill}-${idx}`}
                            className="inline-flex items-center rounded-lg border border-black/[0.08] bg-black/[0.02] px-2.5 py-1 text-[12px] font-medium text-zinc-800 dark:border-white/[0.09] dark:bg-white/[0.03] dark:text-zinc-200"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {userProfile.languages.length > 0 && (
                    <div>
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase dark:text-zinc-500">
                        <Languages className="size-3.5" />
                        <span>Languages</span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {userProfile.languages.map((lang, idx) => (
                          <span
                            key={`${lang}-${idx}`}
                            className="inline-flex items-center rounded-lg border border-black/[0.07] bg-white px-2.5 py-0.5 text-[11.5px] font-medium text-zinc-700 dark:border-white/[0.09] dark:bg-[#171a24] dark:text-zinc-300"
                          >
                            {lang}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {userProfile.certifications.length > 0 && (
                    <div>
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase dark:text-zinc-500">
                        <Award className="size-3.5" />
                        <span>Certifications</span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {userProfile.certifications.map((cert, idx) => (
                          <span
                            key={`${cert}-${idx}`}
                            className="inline-flex items-center rounded-lg border border-black/[0.07] bg-white px-2.5 py-0.5 text-[11.5px] font-medium text-zinc-700 dark:border-white/[0.09] dark:bg-[#171a24] dark:text-zinc-300"
                          >
                            {cert}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* Experience */}
              {userProfile.experiences.length > 0 && (
                <section>
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase dark:text-zinc-500">
                    <Briefcase className="size-3.5" />
                    <span>Experience</span>
                  </div>
                  <div className="mt-3 space-y-4">
                    {userProfile.experiences.map((exp) => {
                      const cleanHighlights = exp.highlights
                        .map((h) => h.trim())
                        .filter(Boolean);
                      return (
                        <div
                          key={exp.id}
                          className="relative border-l border-black/[0.09] pl-4 dark:border-white/[0.10]"
                        >
                          <span
                            aria-hidden="true"
                            className="absolute top-1.5 -left-[4.5px] size-2 rounded-full border border-white bg-zinc-400 dark:border-[#11131a] dark:bg-zinc-500"
                          />
                          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                            <h4 className="text-[13.5px] font-semibold text-zinc-950 dark:text-zinc-100">
                              {exp.role.trim() || "Role"}
                            </h4>
                            {exp.duration.trim() && (
                              <span className="text-[11.5px] font-medium text-zinc-400 dark:text-zinc-500">
                                {exp.duration.trim()}
                              </span>
                            )}
                          </div>
                          {(exp.company.trim() || exp.location.trim()) && (
                            <p className="mt-0.5 text-[12.5px] text-zinc-500 dark:text-zinc-400">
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
                                    className="mt-2 size-1 shrink-0 rounded-full bg-zinc-400 dark:bg-zinc-500"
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
                  <h3 className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase dark:text-zinc-500">
                    Projects
                  </h3>
                  <div className="mt-2.5 space-y-2.5">
                    {userProfile.projects.map((proj) => {
                      const link = proj.link?.trim() || "";
                      return (
                        <div
                          key={proj.id}
                          className="rounded-2xl border border-black/[0.07] bg-black/[0.015] p-3.5 dark:border-white/[0.08] dark:bg-white/[0.02]"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h4 className="text-[13.5px] font-semibold text-zinc-950 dark:text-zinc-100">
                                {proj.name.trim() || "Project"}
                              </h4>
                              {proj.techStack.trim() && (
                                <span className="mt-1 inline-flex rounded-md border border-black/[0.07] bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:border-white/[0.09] dark:bg-[#171a24] dark:text-zinc-300">
                                  {proj.techStack.trim()}
                                </span>
                              )}
                            </div>

                            {link && (
                              <div className="group relative shrink-0">
                                <a
                                  href={normalizeExternalUrl(link)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={link}
                                  aria-label={`Open ${proj.name || "project"} link`}
                                  className="flex size-8 items-center justify-center rounded-lg border border-black/[0.08] bg-white text-zinc-600 transition-colors hover:border-black/[0.18] hover:text-zinc-950 dark:border-white/[0.09] dark:bg-[#171a24] dark:text-zinc-300 dark:hover:border-white/[0.20] dark:hover:text-white"
                                >
                                  <ExternalLink className="size-3.5" />
                                </a>
                                <HoverTooltipPill text={formatTooltipUrl(link)} />
                              </div>
                            )}
                          </div>

                          {proj.description.trim() && (
                            <p className="mt-2 text-[12.5px] leading-relaxed text-zinc-600 dark:text-zinc-300">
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
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase dark:text-zinc-500">
                    <GraduationCap className="size-3.5" />
                    <span>Education</span>
                  </div>
                  <div className="mt-2.5 space-y-2.5">
                    {userProfile.education.map((edu) => (
                      <div
                        key={edu.id}
                        className="rounded-2xl border border-black/[0.07] bg-black/[0.015] px-3.5 py-3 dark:border-white/[0.08] dark:bg-white/[0.02]"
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
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-black/[0.08] bg-white px-5 py-3.5 dark:border-white/[0.08] dark:bg-[#11131a]">
          <button
            type="button"
            onClick={handleSyncToResumeBuilder}
            disabled={!canSyncResume}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-black/[0.10] bg-black/[0.02] px-3.5 py-2 text-[12.5px] font-medium text-zinc-800 transition-colors hover:bg-black/[0.05] disabled:cursor-not-allowed disabled:opacity-45 dark:border-white/[0.11] dark:bg-white/[0.03] dark:text-zinc-200 dark:hover:bg-white/[0.07]"
          >
            {syncedFeedback ? (
              <>
                <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Synced ✓</span>
              </>
            ) : (
              <>
                <RefreshCw className="size-3.5" />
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
            <Pencil className="size-3.5" />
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
  }, []);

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
      <div className="w-full max-w-[520px] rounded-3xl border border-black/[0.09] bg-white p-6 shadow-2xl animate-in zoom-in-95 duration-200 dark:border-white/[0.10] dark:bg-[#11131a]">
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
            <X className="size-4" />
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
              ? "cursor-wait border-black/[0.14] bg-black/[0.025] dark:border-white/[0.14] dark:bg-white/[0.03]"
              : isDragging
                ? "border-zinc-900 bg-black/[0.04] dark:border-white dark:bg-white/[0.06]"
                : "border-black/[0.16] bg-black/[0.015] hover:border-black/35 hover:bg-black/[0.03] dark:border-white/[0.16] dark:bg-white/[0.02] dark:hover:border-white/35 dark:hover:bg-white/[0.04]"
          )}
        >
          {isExtracting ? (
            <>
              <Loader2 className="mb-2 size-6 animate-spin text-zinc-700 dark:text-zinc-200" />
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
                <Upload className="size-4" />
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
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Option 2: Fill Manually -> navigates to /profile */}
        <button
          type="button"
          onClick={handleFillManually}
          disabled={isExtracting}
          className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-black/[0.10] bg-white px-4 py-2.5 text-[13px] font-medium text-zinc-800 transition-colors hover:bg-black/[0.03] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[0.11] dark:bg-[#171a24] dark:text-zinc-100 dark:hover:bg-white/[0.06]"
        >
          <User className="size-4 text-zinc-500 dark:text-zinc-400" />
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
