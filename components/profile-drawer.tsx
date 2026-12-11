"use client";

import * as React from "react";
import {
  AlertCircle,
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  FileText,
  FolderGit2,
  GraduationCap,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import { AI_PROVIDERS, getDefaultModelForProvider } from "@/lib/ai-providers";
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

const EXPERIENCE_LEVELS: readonly ProfileExperienceLevel[] = [
  "Junior",
  "Mid-level",
  "Senior",
  "Lead / Staff",
];

const WORK_PREFERENCES: readonly ProfileWorkPreference[] = [
  "Remote",
  "Hybrid",
  "On-site",
  "Any",
];

type DrawerTabId = "basics" | "skills" | "experience" | "projects";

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
      summary: string;
      providerUsed: string;
    }
  | {
      ok: false;
      error: string;
      isRateLimited: boolean;
    };

function cloneProfile(profile: UserProfile): UserProfile {
  return {
    ...profile,
    skills: [...profile.skills],
    languages: [...profile.languages],
    certifications: [...profile.certifications],
    experiences: profile.experiences.map((exp) => ({
      ...exp,
      highlights: [...exp.highlights],
    })),
    projects: profile.projects.map((proj) => ({ ...proj })),
    education: profile.education.map((edu) => ({ ...edu })),
  };
}

function isProfileEmpty(profile: UserProfile): boolean {
  return (
    !profile.fullName.trim() &&
    profile.skills.length === 0 &&
    profile.experiences.length === 0
  );
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

function computeProfileCompleteness(profile: UserProfile): number {
  let score = 0;
  if (profile.fullName.trim()) score += 12;
  if (profile.headline.trim() || profile.targetRole.trim()) score += 10;
  if (profile.email.trim()) score += 10;
  if (profile.location.trim()) score += 6;
  if (profile.summary.trim()) score += 12;
  if (profile.skills.length > 0) score += 15;
  if (profile.experiences.length > 0) score += 15;
  if (profile.projects.length > 0) score += 10;
  if (profile.education.length > 0) score += 10;
  return Math.min(100, score);
}

function makeClientId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

function buildImportSummary(profile: {
  skills: string[];
  experiences: ProfileExperienceItem[];
  projects: ProfileProjectItem[];
  education: ProfileEducationItem[];
}): string {
  const parts: string[] = [];
  if (profile.skills.length > 0) {
    parts.push(
      `${profile.skills.length} ${profile.skills.length === 1 ? "skill" : "skills"}`
    );
  }
  if (profile.experiences.length > 0) {
    parts.push(
      `${profile.experiences.length} ${profile.experiences.length === 1 ? "role" : "roles"}`
    );
  }
  if (profile.projects.length > 0) {
    parts.push(
      `${profile.projects.length} ${profile.projects.length === 1 ? "project" : "projects"}`
    );
  }
  if (profile.education.length > 0) {
    parts.push(
      `${profile.education.length} ${profile.education.length === 1 ? "degree" : "degrees"}`
    );
  }
  return parts.length > 0
    ? `Imported ${parts.join(", ")}`
    : "Imported profile details from resume";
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
          "Could not extract profile from this resume. Try another file or paste the text.",
      };
    }

    const extracted = payload.profile;
    const nextSkills =
      Array.isArray(extracted.skills) && extracted.skills.length > 0
        ? extracted.skills
        : baseProfile.skills;
    const nextExperiences =
      Array.isArray(extracted.experiences) && extracted.experiences.length > 0
        ? extracted.experiences
        : baseProfile.experiences;
    const nextProjects =
      Array.isArray(extracted.projects) && extracted.projects.length > 0
        ? extracted.projects
        : baseProfile.projects;
    const nextEducation =
      Array.isArray(extracted.education) && extracted.education.length > 0
        ? extracted.education
        : baseProfile.education;
    const nextLanguages =
      Array.isArray(extracted.languages) && extracted.languages.length > 0
        ? extracted.languages
        : baseProfile.languages;
    const nextCertifications =
      Array.isArray(extracted.certifications) &&
      extracted.certifications.length > 0
        ? extracted.certifications
        : baseProfile.certifications;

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
      skills: nextSkills,
      experiences: nextExperiences,
      projects: nextProjects,
      education: nextEducation,
      languages: nextLanguages,
      certifications: nextCertifications,
      rawResumeText:
        payload.rawResumeText?.trim() ||
        extracted.extractedResumeText?.trim() ||
        resumeText?.trim() ||
        baseProfile.rawResumeText,
      updatedAt: new Date().toISOString(),
    };

    const summary = buildImportSummary({
      skills: extracted.skills ?? [],
      experiences: extracted.experiences ?? [],
      projects: extracted.projects ?? [],
      education: extracted.education ?? [],
    });

    return {
      ok: true,
      mergedProfile,
      summary,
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

const INPUT_CLASS =
  "w-full rounded-xl border border-black/[0.09] bg-black/[0.015] px-3 py-2 text-[13px] text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-black/30 focus:bg-white focus:outline-none dark:border-white/[0.10] dark:bg-white/[0.03] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/30 dark:focus:bg-[#151822]";

const LABEL_CLASS =
  "mb-1.5 block text-[11px] font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400";

function ChipEditor({
  label,
  placeholder,
  items,
  onChange,
  helperText,
}: {
  label: string;
  placeholder: string;
  items: string[];
  onChange: (next: string[]) => void;
  helperText?: string;
}) {
  const [inputValue, setInputValue] = React.useState("");

  const commitTokens = React.useCallback(
    (raw: string) => {
      const tokens = raw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      if (tokens.length === 0) return;
      const existing = new Set(items.map((item) => item.toLowerCase()));
      const next = [...items];
      for (const token of tokens) {
        const key = token.toLowerCase();
        if (!existing.has(key)) {
          existing.add(key);
          next.push(token);
        }
      }
      onChange(next);
      setInputValue("");
    },
    [items, onChange]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      commitTokens(inputValue);
    } else if (e.key === "Backspace" && !inputValue && items.length > 0) {
      onChange(items.slice(0, -1));
    }
  };

  const removeItem = (idx: number) => {
    onChange(items.filter((_, i) => i !== idx));
  };

  return (
    <div className="rounded-2xl border border-black/[0.07] bg-black/[0.015] p-3.5 dark:border-white/[0.08] dark:bg-white/[0.02]">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[12px] font-semibold text-zinc-900 dark:text-zinc-100">
          {label}
        </span>
        <span className="text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
          {items.length} {items.length === 1 ? "item" : "items"}
        </span>
      </div>

      {items.length > 0 && (
        <div className="mb-2.5 flex flex-wrap gap-1.5">
          {items.map((item, idx) => (
            <span
              key={`${item}-${idx}`}
              className="inline-flex items-center gap-1 rounded-lg border border-black/[0.08] bg-white px-2.5 py-1 text-[12px] font-medium text-zinc-800 dark:border-white/[0.10] dark:bg-[#171a24] dark:text-zinc-200"
            >
              <span>{item}</span>
              <button
                type="button"
                onClick={() => removeItem(idx)}
                aria-label={`Remove ${item}`}
                className="ml-0.5 rounded p-0.5 text-zinc-400 transition-colors hover:bg-black/[0.06] hover:text-zinc-700 dark:text-zinc-500 dark:hover:bg-white/[0.08] dark:hover:text-zinc-200"
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (inputValue.trim()) commitTokens(inputValue);
          }}
          placeholder={placeholder}
          className={INPUT_CLASS}
        />
        <button
          type="button"
          onClick={() => commitTokens(inputValue)}
          disabled={!inputValue.trim()}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-black/[0.09] bg-white px-3 py-2 text-[12px] font-medium text-zinc-700 transition-colors hover:bg-black/[0.03] disabled:cursor-not-allowed disabled:opacity-45 dark:border-white/[0.10] dark:bg-[#171a24] dark:text-zinc-200 dark:hover:bg-white/[0.06]"
        >
          <Plus className="size-3.5" />
          Add
        </button>
      </div>
      {helperText && (
        <p className="mt-1.5 text-[11px] text-zinc-400 dark:text-zinc-500">
          {helperText}
        </p>
      )}
    </div>
  );
}

function ProfileDrawerContent({ onClose }: { onClose: () => void }) {
  const {
    userProfile,
    updateUserProfile,
    profileToResumeText,
    settings,
    updateSettings,
    setWorkspaceDraft,
  } = useJobPilot();

  const [draft, setDraft] = React.useState<UserProfile>(() =>
    cloneProfile(userProfile)
  );
  const [activeTab, setActiveTab] = React.useState<DrawerTabId>("basics");
  const [aiStripOpen, setAiStripOpen] = React.useState<boolean>(() =>
    isProfileEmpty(userProfile)
  );
  const [inputMode, setInputMode] = React.useState<"file" | "paste">("file");
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [pastedText, setPastedText] = React.useState("");
  const [isDragging, setIsDragging] = React.useState(false);
  const [provider, setProvider] = React.useState<ProviderId>(
    settings.defaultProvider || "gemini"
  );
  const [isExtracting, setIsExtracting] = React.useState(false);
  const [extractSuccess, setExtractSuccess] = React.useState<string | null>(
    null
  );
  const [extractError, setExtractError] = React.useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = React.useState(false);
  const [syncedFeedback, setSyncedFeedback] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const savedTimerRef = React.useRef<number | null>(null);
  const syncedTimerRef = React.useRef<number | null>(null);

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
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
      if (syncedTimerRef.current !== null) {
        window.clearTimeout(syncedTimerRef.current);
      }
    };
  }, [onClose]);

  const completeness = React.useMemo(
    () => computeProfileCompleteness(draft),
    [draft]
  );
  const initials = React.useMemo(
    () => getInitials(draft.fullName),
    [draft.fullName]
  );

  const handleFileSelected = (file: File | null) => {
    if (!file) return;
    setSelectedFile(file);
    setExtractError(null);
    setExtractSuccess(null);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setInputMode("file");
      handleFileSelected(file);
    }
  };

  const handleExtractWithAi = async () => {
    const hasFile = inputMode === "file" && Boolean(selectedFile);
    const hasText = inputMode === "paste" && Boolean(pastedText.trim());
    if (!hasFile && !hasText) {
      setExtractError(
        inputMode === "file"
          ? "Drop or choose a resume file first."
          : "Paste your resume text first."
      );
      return;
    }

    setIsExtracting(true);
    setExtractError(null);
    setExtractSuccess(null);

    const outcome = await extractProfileFromResume({
      file: hasFile ? selectedFile : null,
      resumeText: hasText ? pastedText : undefined,
      provider,
      model: getDefaultModelForProvider(provider),
      baseProfile: draft,
    });

    setIsExtracting(false);

    if (!outcome.ok) {
      setExtractError(outcome.error);
      return;
    }

    setDraft(cloneProfile(outcome.mergedProfile));
    updateUserProfile(outcome.mergedProfile);
    setExtractSuccess(outcome.summary);
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSaveChanges = () => {
    updateUserProfile(draft);
    setSavedFeedback(true);
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = window.setTimeout(() => {
      setSavedFeedback(false);
    }, 2200);
  };

  const handleSyncToResumeBuilder = () => {
    const formatted = profileToResumeText(draft);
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

  const addExperience = () => {
    setDraft((prev) => ({
      ...prev,
      experiences: [
        {
          id: makeClientId("exp"),
          role: "",
          company: "",
          location: "",
          duration: "",
          highlights: [""],
        },
        ...prev.experiences,
      ],
    }));
  };

  const updateExperience = (
    id: string,
    patch: Partial<ProfileExperienceItem>
  ) => {
    setDraft((prev) => ({
      ...prev,
      experiences: prev.experiences.map((exp) =>
        exp.id === id ? { ...exp, ...patch } : exp
      ),
    }));
  };

  const removeExperience = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      experiences: prev.experiences.filter((exp) => exp.id !== id),
    }));
  };

  const updateExperienceHighlight = (
    expId: string,
    index: number,
    value: string
  ) => {
    setDraft((prev) => ({
      ...prev,
      experiences: prev.experiences.map((exp) => {
        if (exp.id !== expId) return exp;
        const nextHighlights = [...exp.highlights];
        nextHighlights[index] = value;
        return { ...exp, highlights: nextHighlights };
      }),
    }));
  };

  const addExperienceHighlight = (expId: string) => {
    setDraft((prev) => ({
      ...prev,
      experiences: prev.experiences.map((exp) =>
        exp.id === expId
          ? { ...exp, highlights: [...exp.highlights, ""] }
          : exp
      ),
    }));
  };

  const removeExperienceHighlight = (expId: string, index: number) => {
    setDraft((prev) => ({
      ...prev,
      experiences: prev.experiences.map((exp) =>
        exp.id === expId
          ? {
              ...exp,
              highlights: exp.highlights.filter((_, idx) => idx !== index),
            }
          : exp
      ),
    }));
  };

  const addProject = () => {
    setDraft((prev) => ({
      ...prev,
      projects: [
        {
          id: makeClientId("proj"),
          name: "",
          techStack: "",
          link: "",
          description: "",
        },
        ...prev.projects,
      ],
    }));
  };

  const updateProject = (id: string, patch: Partial<ProfileProjectItem>) => {
    setDraft((prev) => ({
      ...prev,
      projects: prev.projects.map((proj) =>
        proj.id === id ? { ...proj, ...patch } : proj
      ),
    }));
  };

  const removeProject = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      projects: prev.projects.filter((proj) => proj.id !== id),
    }));
  };

  const addEducation = () => {
    setDraft((prev) => ({
      ...prev,
      education: [
        {
          id: makeClientId("edu"),
          degree: "",
          institution: "",
          year: "",
          details: "",
        },
        ...prev.education,
      ],
    }));
  };

  const updateEducation = (
    id: string,
    patch: Partial<ProfileEducationItem>
  ) => {
    setDraft((prev) => ({
      ...prev,
      education: prev.education.map((edu) =>
        edu.id === id ? { ...edu, ...patch } : edu
      ),
    }));
  };

  const removeEducation = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      education: prev.education.filter((edu) => edu.id !== id),
    }));
  };

  const tabs: { id: DrawerTabId; label: string; count?: number }[] = [
    { id: "basics", label: "Basics" },
    { id: "skills", label: "Skills", count: draft.skills.length },
    { id: "experience", label: "Experience", count: draft.experiences.length },
    {
      id: "projects",
      label: "Projects & Edu",
      count: draft.projects.length + draft.education.length,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex bg-black/45 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label="Career Profile Drawer"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="ml-auto flex h-full w-full max-w-[560px] flex-col border-l border-black/[0.08] bg-white shadow-2xl animate-in slide-in-from-right duration-200 dark:border-white/[0.10] dark:bg-[#0f1118]">
        {/* Drawer Header */}
        <div className="shrink-0 border-b border-black/[0.07] px-5 pt-5 pb-4 dark:border-white/[0.08]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3.5">
              <div
                className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-black/[0.08] bg-black/[0.03] text-[14px] font-semibold tracking-tight text-zinc-900 dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-zinc-100"
                style={{
                  boxShadow: "0 0 0 2px color-mix(in srgb, var(--accent) 42%, transparent)",
                }}
              >
                {initials || <User className="size-4.5 text-zinc-500 dark:text-zinc-400" />}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-[16px] font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                  {draft.fullName.trim() || "Your Career Profile"}
                </h2>
                <p className="truncate text-[12.5px] text-zinc-500 dark:text-zinc-400">
                  {draft.headline.trim() ||
                    draft.targetRole.trim() ||
                    "Add your headline, skills, and career history"}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close profile drawer"
              className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-transparent text-zinc-500 transition-colors hover:border-black/[0.08] hover:bg-black/[0.04] hover:text-zinc-900 dark:text-zinc-400 dark:hover:border-white/[0.10] dark:hover:bg-white/[0.06] dark:hover:text-zinc-100"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Profile Completeness Bar + AI Auto-Fill Toggle */}
          <div className="mt-4 flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/[0.08]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${completeness}%`,
                    backgroundColor: "var(--accent)",
                  }}
                />
              </div>
              <span className="inline-flex shrink-0 items-center rounded-full border border-black/[0.08] bg-black/[0.025] px-2 py-0.5 text-[11px] font-medium tabular-nums text-zinc-700 dark:border-white/[0.10] dark:bg-white/[0.05] dark:text-zinc-300">
                {completeness}% complete
              </span>
            </div>

            <button
              type="button"
              onClick={() => setAiStripOpen((prev) => !prev)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-black/[0.09] bg-black/[0.025] px-2.5 py-1.5 text-[11.5px] font-medium text-zinc-800 transition-colors hover:bg-black/[0.05] dark:border-white/[0.10] dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:bg-white/[0.08]"
            >
              <Sparkles className="size-3.5" />
              <span>Import from Resume (AI)</span>
              {aiStripOpen ? (
                <ChevronUp className="size-3.5 text-zinc-400" />
              ) : (
                <ChevronDown className="size-3.5 text-zinc-400" />
              )}
            </button>
          </div>

          {/* Collapsible AI Resume Auto-Fill Strip */}
          {aiStripOpen && (
            <div className="mt-3.5 rounded-2xl border border-black/[0.08] bg-black/[0.02] p-3.5 dark:border-white/[0.09] dark:bg-white/[0.025]">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-xl border border-black/[0.08] bg-white p-0.5 dark:border-white/[0.09] dark:bg-[#151822]">
                  <button
                    type="button"
                    onClick={() => {
                      setInputMode("file");
                      setExtractError(null);
                    }}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                      inputMode === "file"
                        ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950"
                        : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                    )}
                  >
                    Upload File
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInputMode("paste");
                      setExtractError(null);
                    }}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                      inputMode === "paste"
                        ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950"
                        : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                    )}
                  >
                    Paste Resume Text
                  </button>
                </div>

                {/* Compact Gemini / Groq switcher */}
                <div className="inline-flex items-center rounded-xl border border-black/[0.08] bg-white p-0.5 dark:border-white/[0.09] dark:bg-[#151822]">
                  {AI_PROVIDERS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setProvider(p.id)}
                      className={cn(
                        "rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors",
                        provider === p.id
                          ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950"
                          : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                      )}
                    >
                      {p.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              {inputMode === "file" ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed px-3.5 py-3 transition-colors",
                    isDragging
                      ? "border-zinc-900 bg-black/[0.04] dark:border-white dark:bg-white/[0.06]"
                      : "border-black/[0.15] bg-white hover:border-black/30 dark:border-white/[0.16] dark:bg-[#141722] dark:hover:border-white/30"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-black/[0.04] text-zinc-700 dark:bg-white/[0.07] dark:text-zinc-200">
                      {selectedFile ? (
                        <FileText className="size-4" />
                      ) : (
                        <Upload className="size-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-medium text-zinc-900 dark:text-zinc-100">
                        {selectedFile
                          ? selectedFile.name
                          : "Drop resume or click to browse"}
                      </p>
                      <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
                        PDF, PNG, JPG, WEBP, TXT, or MD
                      </p>
                    </div>
                  </div>
                  {selectedFile && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedFile(null);
                        if (fileInputRef.current) {
                          fileInputRef.current.value = "";
                        }
                      }}
                      aria-label="Clear selected file"
                      className="rounded-lg p-1 text-zinc-400 hover:bg-black/[0.05] hover:text-zinc-700 dark:hover:bg-white/[0.08] dark:hover:text-zinc-200"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={ACCEPTED_RESUME_TYPES}
                    onChange={(e) =>
                      handleFileSelected(e.target.files?.[0] ?? null)
                    }
                    className="hidden"
                  />
                </div>
              ) : (
                <textarea
                  value={pastedText}
                  onChange={(e) => {
                    setPastedText(e.target.value);
                    setExtractError(null);
                  }}
                  rows={4}
                  placeholder="Paste your full resume text here..."
                  className={cn(
                    INPUT_CLASS,
                    "resize-none leading-relaxed [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                  )}
                />
              )}

              <div className="mt-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  {extractError && (
                    <p className="flex items-center gap-1.5 text-[11.5px] text-red-600 dark:text-red-400">
                      <AlertCircle className="size-3.5 shrink-0" />
                      <span className="truncate">{extractError}</span>
                    </p>
                  )}
                  {!extractError && extractSuccess && (
                    <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-emerald-700 dark:text-emerald-400">
                      <Check className="size-3.5 shrink-0" />
                      <span className="truncate">{extractSuccess}</span>
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleExtractWithAi}
                  disabled={
                    isExtracting ||
                    (inputMode === "file"
                      ? !selectedFile
                      : !pastedText.trim())
                  }
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12px] font-semibold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                  style={{
                    backgroundColor: "var(--accent)",
                    color: "var(--accent-ink)",
                  }}
                >
                  {isExtracting ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      Extracting...
                    </>
                  ) : (
                    <>
                      <Sparkles className="size-3.5" />
                      Extract &amp; Fill with AI
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Segmented Tabs */}
          <div className="mt-4 grid grid-cols-4 gap-1 rounded-2xl border border-black/[0.07] bg-black/[0.025] p-1 dark:border-white/[0.08] dark:bg-white/[0.03]">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-[12px] font-medium transition-all",
                    active
                      ? "bg-white text-zinc-950 shadow-xs dark:bg-[#191d29] dark:text-zinc-50"
                      : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                  )}
                >
                  <span className="truncate">{tab.label}</span>
                  {typeof tab.count === "number" && tab.count > 0 && (
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.2 text-[10px] tabular-nums",
                        active
                          ? "bg-black/[0.06] text-zinc-700 dark:bg-white/[0.10] dark:text-zinc-200"
                          : "bg-black/[0.04] text-zinc-400 dark:bg-white/[0.05] dark:text-zinc-500"
                      )}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Drawer Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {activeTab === "basics" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLASS} htmlFor="profile-full-name">
                    Full Name
                  </label>
                  <input
                    id="profile-full-name"
                    type="text"
                    value={draft.fullName}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, fullName: e.target.value }))
                    }
                    placeholder="Alex Rivera"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS} htmlFor="profile-target-role">
                    Target Role
                  </label>
                  <input
                    id="profile-target-role"
                    type="text"
                    value={draft.targetRole}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        targetRole: e.target.value,
                      }))
                    }
                    placeholder="Senior Frontend Engineer"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div>
                <label className={LABEL_CLASS} htmlFor="profile-headline">
                  Headline
                </label>
                <input
                  id="profile-headline"
                  type="text"
                  value={draft.headline}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, headline: e.target.value }))
                  }
                  placeholder="Design-minded Full-Stack Engineer · TypeScript, React & AI Systems"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div>
                  <label className={LABEL_CLASS} htmlFor="profile-email">
                    Email
                  </label>
                  <input
                    id="profile-email"
                    type="email"
                    value={draft.email}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, email: e.target.value }))
                    }
                    placeholder="alex@domain.com"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS} htmlFor="profile-phone">
                    Phone
                  </label>
                  <input
                    id="profile-phone"
                    type="tel"
                    value={draft.phone}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, phone: e.target.value }))
                    }
                    placeholder="+1 (555) 234-5678"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS} htmlFor="profile-location">
                    Location
                  </label>
                  <input
                    id="profile-location"
                    type="text"
                    value={draft.location}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        location: e.target.value,
                      }))
                    }
                    placeholder="San Francisco, CA"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {/* Experience Level Pills */}
              <div>
                <span className={LABEL_CLASS}>Experience Level</span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {EXPERIENCE_LEVELS.map((level) => {
                    const selected = draft.experienceLevel === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            experienceLevel: level,
                          }))
                        }
                        className={cn(
                          "rounded-xl border px-3 py-2 text-[12px] font-medium transition-colors",
                          selected
                            ? "border-transparent shadow-xs"
                            : "border-black/[0.08] bg-black/[0.015] text-zinc-600 hover:border-black/20 hover:text-zinc-900 dark:border-white/[0.09] dark:bg-white/[0.02] dark:text-zinc-400 dark:hover:border-white/20 dark:hover:text-zinc-100"
                        )}
                        style={
                          selected
                            ? {
                                backgroundColor: "var(--accent)",
                                color: "var(--accent-ink)",
                              }
                            : undefined
                        }
                      >
                        {level}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Work Preference Pills */}
              <div>
                <span className={LABEL_CLASS}>Work Preference</span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {WORK_PREFERENCES.map((pref) => {
                    const selected = draft.workPreference === pref;
                    return (
                      <button
                        key={pref}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            workPreference: pref,
                          }))
                        }
                        className={cn(
                          "rounded-xl border px-3 py-2 text-[12px] font-medium transition-colors",
                          selected
                            ? "border-transparent shadow-xs"
                            : "border-black/[0.08] bg-black/[0.015] text-zinc-600 hover:border-black/20 hover:text-zinc-900 dark:border-white/[0.09] dark:bg-white/[0.02] dark:text-zinc-400 dark:hover:border-white/20 dark:hover:text-zinc-100"
                        )}
                        style={
                          selected
                            ? {
                                backgroundColor: "var(--accent)",
                                color: "var(--accent-ink)",
                              }
                            : undefined
                        }
                      >
                        {pref}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Links */}
              <div className="rounded-2xl border border-black/[0.07] bg-black/[0.015] p-3.5 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <div className="mb-2.5 flex items-center gap-1.5 text-[12px] font-semibold text-zinc-900 dark:text-zinc-100">
                  <Link2 className="size-3.5 text-zinc-400" />
                  <span>Links &amp; Profiles</span>
                </div>
                <div className="space-y-2.5">
                  <div>
                    <label className={LABEL_CLASS} htmlFor="profile-linkedin">
                      LinkedIn URL
                    </label>
                    <input
                      id="profile-linkedin"
                      type="url"
                      value={draft.linkedinUrl}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          linkedinUrl: e.target.value,
                        }))
                      }
                      placeholder="https://linkedin.com/in/username"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className={LABEL_CLASS} htmlFor="profile-github">
                        GitHub URL
                      </label>
                      <input
                        id="profile-github"
                        type="url"
                        value={draft.githubUrl}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            githubUrl: e.target.value,
                          }))
                        }
                        placeholder="https://github.com/username"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS} htmlFor="profile-portfolio">
                        Portfolio URL
                      </label>
                      <input
                        id="profile-portfolio"
                        type="url"
                        value={draft.portfolioUrl}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            portfolioUrl: e.target.value,
                          }))
                        }
                        placeholder="https://yoursite.dev"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Professional Summary */}
              <div>
                <label className={LABEL_CLASS} htmlFor="profile-summary">
                  Professional Summary
                </label>
                <textarea
                  id="profile-summary"
                  rows={4}
                  value={draft.summary}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, summary: e.target.value }))
                  }
                  placeholder="Concise 2-3 sentence summary highlighting your core impact, domain expertise, and strengths..."
                  className={cn(
                    INPUT_CLASS,
                    "resize-none leading-relaxed [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                  )}
                />
              </div>
            </div>
          )}

          {activeTab === "skills" && (
            <div className="space-y-4">
              <ChipEditor
                label="Skills & Tech Stack"
                placeholder="Type a skill (e.g. TypeScript, Next.js, Python) and press Enter"
                items={draft.skills}
                onChange={(skills) => setDraft((prev) => ({ ...prev, skills }))}
                helperText="Press Enter or comma to add. Paste a comma-separated list to add multiple at once."
              />

              <ChipEditor
                label="Languages"
                placeholder="e.g. English (Native), Spanish (Conversational)"
                items={draft.languages}
                onChange={(languages) =>
                  setDraft((prev) => ({ ...prev, languages }))
                }
              />

              <ChipEditor
                label="Certifications"
                placeholder="e.g. AWS Solutions Architect, Google Cloud Professional"
                items={draft.certifications}
                onChange={(certifications) =>
                  setDraft((prev) => ({ ...prev, certifications }))
                }
              />
            </div>
          )}

          {activeTab === "experience" && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Briefcase className="size-4 text-zinc-400" />
                  <h3 className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">
                    Work Experience
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={addExperience}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-black/[0.09] bg-white px-3 py-1.5 text-[12px] font-medium text-zinc-800 transition-colors hover:bg-black/[0.03] dark:border-white/[0.10] dark:bg-[#171a24] dark:text-zinc-200 dark:hover:bg-white/[0.06]"
                >
                  <Plus className="size-3.5" />
                  Add Role
                </button>
              </div>

              {draft.experiences.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-black/[0.12] px-5 py-10 text-center dark:border-white/[0.12]">
                  <Briefcase className="mb-2.5 size-6 text-zinc-400" />
                  <p className="text-[13px] font-medium text-zinc-800 dark:text-zinc-200">
                    No work experience added yet
                  </p>
                  <p className="mt-1 max-w-[300px] text-[12px] text-zinc-500 dark:text-zinc-400">
                    Add roles manually or import from your resume above to auto-fill your career history.
                  </p>
                  <button
                    type="button"
                    onClick={addExperience}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12px] font-semibold transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: "var(--accent)",
                      color: "var(--accent-ink)",
                    }}
                  >
                    <Plus className="size-3.5" />
                    Add Experience
                  </button>
                </div>
              ) : (
                draft.experiences.map((exp, expIdx) => (
                  <div
                    key={exp.id}
                    className="rounded-2xl border border-black/[0.08] bg-black/[0.015] p-4 dark:border-white/[0.09] dark:bg-white/[0.02]"
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
                        Role #{expIdx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeExperience(exp.id)}
                        aria-label={`Delete experience ${exp.role || expIdx + 1}`}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11.5px] font-medium text-zinc-400 transition-colors hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
                      >
                        <Trash2 className="size-3.5" />
                        Remove
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div>
                        <label className={LABEL_CLASS}>Role / Title</label>
                        <input
                          type="text"
                          value={exp.role}
                          onChange={(e) =>
                            updateExperience(exp.id, { role: e.target.value })
                          }
                          placeholder="Senior Software Engineer"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Company</label>
                        <input
                          type="text"
                          value={exp.company}
                          onChange={(e) =>
                            updateExperience(exp.id, {
                              company: e.target.value,
                            })
                          }
                          placeholder="Linear"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Location</label>
                        <input
                          type="text"
                          value={exp.location}
                          onChange={(e) =>
                            updateExperience(exp.id, {
                              location: e.target.value,
                            })
                          }
                          placeholder="Remote / New York, NY"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Duration</label>
                        <input
                          type="text"
                          value={exp.duration}
                          onChange={(e) =>
                            updateExperience(exp.id, {
                              duration: e.target.value,
                            })
                          }
                          placeholder="Jan 2023 – Present"
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>

                    {/* Bullet Highlights */}
                    <div className="mt-3.5">
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="text-[11px] font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                          Key Highlights
                        </span>
                        <button
                          type="button"
                          onClick={() => addExperienceHighlight(exp.id)}
                          className="inline-flex items-center gap-1 text-[11.5px] font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
                        >
                          <Plus className="size-3" />
                          Add bullet
                        </button>
                      </div>

                      <div className="space-y-2">
                        {exp.highlights.map((bullet, bIdx) => (
                          <div
                            key={`${exp.id}-b-${bIdx}`}
                            className="flex items-center gap-2"
                          >
                            <span className="text-[12px] text-zinc-400">•</span>
                            <input
                              type="text"
                              value={bullet}
                              onChange={(e) =>
                                updateExperienceHighlight(
                                  exp.id,
                                  bIdx,
                                  e.target.value
                                )
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  addExperienceHighlight(exp.id);
                                }
                              }}
                              placeholder="Shipped feature X reducing latency by 40%..."
                              className={INPUT_CLASS}
                            />
                            <button
                              type="button"
                              onClick={() =>
                                removeExperienceHighlight(exp.id, bIdx)
                              }
                              aria-label="Remove highlight"
                              className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-black/[0.05] hover:text-zinc-700 dark:hover:bg-white/[0.08] dark:hover:text-zinc-200"
                            >
                              <X className="size-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "projects" && (
            <div className="space-y-6">
              {/* Projects Section */}
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FolderGit2 className="size-4 text-zinc-400" />
                    <h3 className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">
                      Projects
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={addProject}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-black/[0.09] bg-white px-3 py-1.5 text-[12px] font-medium text-zinc-800 transition-colors hover:bg-black/[0.03] dark:border-white/[0.10] dark:bg-[#171a24] dark:text-zinc-200 dark:hover:bg-white/[0.06]"
                  >
                    <Plus className="size-3.5" />
                    Add Project
                  </button>
                </div>

                {draft.projects.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-black/[0.12] px-4 py-6 text-center dark:border-white/[0.12]">
                    <Code2 className="mx-auto mb-1.5 size-5 text-zinc-400" />
                    <p className="text-[12.5px] text-zinc-500 dark:text-zinc-400">
                      Highlight notable shipped products, open-source work, or side projects.
                    </p>
                  </div>
                ) : (
                  draft.projects.map((proj, idx) => (
                    <div
                      key={proj.id}
                      className="rounded-2xl border border-black/[0.08] bg-black/[0.015] p-4 dark:border-white/[0.09] dark:bg-white/[0.02]"
                    >
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
                          Project #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeProject(proj.id)}
                          aria-label={`Delete project ${proj.name || idx + 1}`}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11.5px] font-medium text-zinc-400 transition-colors hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
                        >
                          <Trash2 className="size-3.5" />
                          Remove
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div>
                          <label className={LABEL_CLASS}>Project Name</label>
                          <input
                            type="text"
                            value={proj.name}
                            onChange={(e) =>
                              updateProject(proj.id, { name: e.target.value })
                            }
                            placeholder="Job Pilot"
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>Tech Stack</label>
                          <input
                            type="text"
                            value={proj.techStack}
                            onChange={(e) =>
                              updateProject(proj.id, {
                                techStack: e.target.value,
                              })
                            }
                            placeholder="Next.js, TypeScript, Tailwind"
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>

                      <div className="mt-2.5">
                        <label className={LABEL_CLASS}>Link (Optional)</label>
                        <input
                          type="url"
                          value={proj.link ?? ""}
                          onChange={(e) =>
                            updateProject(proj.id, { link: e.target.value })
                          }
                          placeholder="https://github.com/username/project"
                          className={INPUT_CLASS}
                        />
                      </div>

                      <div className="mt-2.5">
                        <label className={LABEL_CLASS}>Description</label>
                        <textarea
                          rows={2}
                          value={proj.description}
                          onChange={(e) =>
                            updateProject(proj.id, {
                              description: e.target.value,
                            })
                          }
                          placeholder="What you built, technical challenges solved, and measurable impact..."
                          className={cn(
                            INPUT_CLASS,
                            "resize-none leading-relaxed [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                          )}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Education Section */}
              <div className="space-y-3.5 border-t border-black/[0.07] pt-5 dark:border-white/[0.08]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <GraduationCap className="size-4 text-zinc-400" />
                    <h3 className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">
                      Education
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={addEducation}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-black/[0.09] bg-white px-3 py-1.5 text-[12px] font-medium text-zinc-800 transition-colors hover:bg-black/[0.03] dark:border-white/[0.10] dark:bg-[#171a24] dark:text-zinc-200 dark:hover:bg-white/[0.06]"
                  >
                    <Plus className="size-3.5" />
                    Add Education
                  </button>
                </div>

                {draft.education.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-black/[0.12] px-4 py-6 text-center dark:border-white/[0.12]">
                    <GraduationCap className="mx-auto mb-1.5 size-5 text-zinc-400" />
                    <p className="text-[12.5px] text-zinc-500 dark:text-zinc-400">
                      Add your degrees, bootcamps, or academic credentials.
                    </p>
                  </div>
                ) : (
                  draft.education.map((edu, idx) => (
                    <div
                      key={edu.id}
                      className="rounded-2xl border border-black/[0.08] bg-black/[0.015] p-4 dark:border-white/[0.09] dark:bg-white/[0.02]"
                    >
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
                          Education #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeEducation(edu.id)}
                          aria-label={`Delete education ${edu.degree || idx + 1}`}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11.5px] font-medium text-zinc-400 transition-colors hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
                        >
                          <Trash2 className="size-3.5" />
                          Remove
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div>
                          <label className={LABEL_CLASS}>Degree</label>
                          <input
                            type="text"
                            value={edu.degree}
                            onChange={(e) =>
                              updateEducation(edu.id, {
                                degree: e.target.value,
                              })
                            }
                            placeholder="B.S. Computer Science"
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>Institution</label>
                          <input
                            type="text"
                            value={edu.institution}
                            onChange={(e) =>
                              updateEducation(edu.id, {
                                institution: e.target.value,
                              })
                            }
                            placeholder="University of California, Berkeley"
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>

                      <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        <div>
                          <label className={LABEL_CLASS}>Year</label>
                          <input
                            type="text"
                            value={edu.year}
                            onChange={(e) =>
                              updateEducation(edu.id, { year: e.target.value })
                            }
                            placeholder="2020 – 2024"
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className={LABEL_CLASS}>
                            Details (Optional)
                          </label>
                          <input
                            type="text"
                            value={edu.details ?? ""}
                            onChange={(e) =>
                              updateEducation(edu.id, {
                                details: e.target.value,
                              })
                            }
                            placeholder="GPA 3.9, Honors, Relevant Coursework..."
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Drawer Footer */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-black/[0.08] bg-white px-5 py-3.5 dark:border-white/[0.09] dark:bg-[#0f1118]">
          <button
            type="button"
            onClick={handleSyncToResumeBuilder}
            className="inline-flex items-center gap-1.5 rounded-xl border border-black/[0.10] bg-black/[0.02] px-3.5 py-2 text-[12.5px] font-medium text-zinc-800 transition-colors hover:bg-black/[0.05] dark:border-white/[0.11] dark:bg-white/[0.03] dark:text-zinc-200 dark:hover:bg-white/[0.07]"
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
            onClick={handleSaveChanges}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[12.5px] font-semibold shadow-xs transition-opacity hover:opacity-90"
            style={{
              backgroundColor: "var(--accent)",
              color: "var(--accent-ink)",
            }}
          >
            {savedFeedback ? (
              <>
                <Check className="size-3.5" />
                <span>Saved ✓</span>
              </>
            ) : (
              <>
                <Save className="size-3.5" />
                <span>Save Changes</span>
              </>
            )}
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
  const { userProfile, updateUserProfile, settings } = useJobPilot();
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
    onOpenDrawer();
  }, [isExtracting, markDismissed, onOpenDrawer]);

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
      <div className="w-full max-w-[500px] rounded-3xl border border-black/[0.09] bg-white p-6 shadow-2xl animate-in zoom-in-95 duration-200 dark:border-white/[0.10] dark:bg-[#11131a]">
        <div className="flex items-start justify-between gap-3">
          <div
            className="flex size-11 items-center justify-center rounded-2xl border border-black/[0.08] bg-black/[0.03] dark:border-white/[0.10] dark:bg-white/[0.05]"
            style={{
              boxShadow:
                "0 0 0 2px color-mix(in srgb, var(--accent) 35%, transparent)",
            }}
          >
            <Sparkles className="size-5 text-zinc-900 dark:text-zinc-100" />
          </div>

          <button
            type="button"
            onClick={handleSkip}
            disabled={isExtracting}
            aria-label="Close onboarding modal"
            className="flex size-8 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-black/[0.05] hover:text-zinc-800 disabled:opacity-40 dark:hover:bg-white/[0.07] dark:hover:text-zinc-100"
          >
            <X className="size-4" />
          </button>
        </div>

        <h2
          id="profile-onboarding-title"
          className="mt-4 text-[20px] font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
        >
          Set up your Job Pilot profile
        </h2>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
          Upload your resume to auto-fill everything in seconds, or fill it
          manually — you can edit anytime from the top-right profile icon.
        </p>

        {/* Option 1 (Primary): Interactive Dropzone / Button */}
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
            "mt-5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-5 py-6 text-center transition-colors",
            isExtracting
              ? "cursor-wait border-black/[0.14] bg-black/[0.025] dark:border-white/[0.14] dark:bg-white/[0.03]"
              : isDragging
                ? "border-zinc-900 bg-black/[0.04] dark:border-white dark:bg-white/[0.06]"
                : "border-black/[0.16] bg-black/[0.015] hover:border-black/35 hover:bg-black/[0.03] dark:border-white/[0.16] dark:bg-white/[0.02] dark:hover:border-white/35 dark:hover:bg-white/[0.04]"
          )}
        >
          {isExtracting ? (
            <>
              <Loader2 className="mb-2.5 size-6 animate-spin text-zinc-700 dark:text-zinc-200" />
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
                className="mb-3 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[13px] font-semibold shadow-xs"
                style={{
                  backgroundColor: "var(--accent)",
                  color: "var(--accent-ink)",
                }}
              >
                <Upload className="size-4" />
                <span>Upload Resume (PDF, Image, or TXT)</span>
              </div>
              <p className="text-[12px] text-zinc-500 dark:text-zinc-400">
                Drag and drop here or click to select · PDF, PNG, JPG, WEBP, TXT, MD
              </p>
            </>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_RESUME_TYPES}
            onChange={(e) => void handleResumeUpload(e.target.files?.[0] ?? null)}
            className="hidden"
          />
        </div>

        {error && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/[0.07] px-3 py-2 text-[12px] text-red-700 dark:text-red-300">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Option 2: Fill Manually */}
        <button
          type="button"
          onClick={handleFillManually}
          disabled={isExtracting}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-black/[0.10] bg-white px-4 py-2.5 text-[13px] font-medium text-zinc-800 transition-colors hover:bg-black/[0.03] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[0.11] dark:bg-[#171a24] dark:text-zinc-100 dark:hover:bg-white/[0.06]"
        >
          <User className="size-4 text-zinc-500 dark:text-zinc-400" />
          <span>Fill Manually</span>
        </button>

        {/* Option 3: Subtle Skip for now */}
        <div className="mt-3.5 text-center">
          <button
            type="button"
            onClick={handleSkip}
            disabled={isExtracting}
            className="text-[12px] font-medium text-zinc-400 transition-colors hover:text-zinc-700 disabled:opacity-40 dark:text-zinc-500 dark:hover:text-zinc-300"
          >
            Skip for now
          </button>
        </div>
      </div>
    </div>
  );
}
