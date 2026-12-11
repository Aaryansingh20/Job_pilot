/* eslint-disable @next/next/no-img-element */
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { AppIcon, type AppIconName } from "@/components/app-icon";
import {
  COVER_PRESETS,
  DEFAULT_AVATAR_PRESET,
  DEFAULT_COVER_PRESET,
  DOODLE_AVATARS,
  ProfileAvatar,
  ProfileCoverBanner,
  compressImageToDataUrl,
} from "@/components/profile-media";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AI_PROVIDERS,
  DEFAULT_MODEL_ID,
  DEFAULT_PROVIDER_ID,
  getDefaultModelForProvider,
  getProviderConfig,
} from "@/lib/ai-providers";
import { useJobPilot } from "@/lib/job-pilot-store";
import type {
  ProfileEducationItem,
  ProfileExperienceItem,
  ProfileExperienceLevel,
  ProfileProjectItem,
  ProfileWorkPreference,
  ProviderId,
  UserProfile,
} from "@/types/job-pilot";

// ---------------------------------------------------------------------------
// Solid Matte Studio Design Tokens
// ---------------------------------------------------------------------------
const SURFACE_CARD_CLASS =
  "rounded-2xl border border-black/[0.08] bg-white shadow-[0_14px_34px_-22px_rgba(15,23,42,0.12)] dark:border-white/[0.07] dark:bg-[#12141c] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_18px_42px_-24px_rgba(0,0,0,0.65)]";

const SUB_CARD_CLASS =
  "rounded-xl border border-black/[0.08] bg-neutral-50/75 transition-colors duration-200 hover:border-black/[0.14] dark:border-white/[0.08] dark:bg-[#161922] dark:hover:border-white/[0.16]";

const STUDIO_INPUT_CLASS =
  "h-10 rounded-xl border border-black/[0.09] bg-white px-3.5 text-sm text-foreground shadow-none transition-[color,background-color,border-color,box-shadow] duration-200 placeholder:text-muted-foreground/70 hover:border-black/[0.18] focus-visible:border-[var(--accent,var(--primary))] focus-visible:ring-2 focus-visible:ring-[var(--accent,var(--primary))]/20 dark:border-white/[0.10] dark:bg-[#0b0d14] dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:hover:border-white/[0.18] dark:focus-visible:border-[var(--accent,var(--primary))] dark:focus-visible:bg-[#0e121d] dark:focus-visible:ring-2 dark:focus-visible:ring-[var(--accent,var(--primary))]/25";

const STUDIO_TEXTAREA_CLASS =
  "rounded-xl border border-black/[0.09] bg-white px-3.5 py-2.5 text-sm text-foreground shadow-none transition-[color,background-color,border-color,box-shadow] duration-200 placeholder:text-muted-foreground/70 hover:border-black/[0.18] focus-visible:border-[var(--accent,var(--primary))] focus-visible:ring-2 focus-visible:ring-[var(--accent,var(--primary))]/20 dark:border-white/[0.10] dark:bg-[#0b0d14] dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:hover:border-white/[0.18] dark:focus-visible:border-[var(--accent,var(--primary))] dark:focus-visible:bg-[#0e121d] dark:focus-visible:ring-2 dark:focus-visible:ring-[var(--accent,var(--primary))]/25";

const STUDIO_SELECT_CLASS =
  "h-10 w-full cursor-pointer rounded-xl border border-black/[0.09] bg-white px-3 text-sm text-foreground outline-none transition-[color,background-color,border-color,box-shadow] duration-200 hover:border-black/[0.18] focus-visible:border-[var(--accent,var(--primary))] focus-visible:ring-2 focus-visible:ring-[var(--accent,var(--primary))]/20 dark:border-white/[0.10] dark:bg-[#0b0d14] dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] dark:text-zinc-100 dark:hover:border-white/[0.18] dark:focus-visible:border-[var(--accent,var(--primary))] dark:focus-visible:bg-[#0e121d] dark:focus-visible:ring-2 dark:focus-visible:ring-[var(--accent,var(--primary))]/25 dark:[color-scheme:dark]";

const SECONDARY_BTN_CLASS =
  "rounded-xl border border-black/[0.09] bg-white text-foreground transition-colors duration-200 hover:border-black/[0.18] hover:bg-neutral-50 dark:border-white/10 dark:bg-[#1a1d28] dark:text-zinc-100 dark:hover:border-white/[0.18] dark:hover:bg-[#20242f]";

const PRIMARY_BTN_CLASS =
  "rounded-xl bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-sm transition-opacity duration-200 hover:opacity-90";

const CHIP_TONES = [
  {
    chip: "bg-sky-50 border-sky-200/90 text-sky-700 hover:border-sky-300 dark:bg-sky-500/12 dark:border-sky-400/25 dark:text-sky-200 dark:hover:border-sky-400/45 dark:hover:bg-sky-500/18",
    dot: "bg-sky-500 dark:bg-sky-400",
  },
  {
    chip: "bg-violet-50 border-violet-200/90 text-violet-700 hover:border-violet-300 dark:bg-violet-500/12 dark:border-violet-400/25 dark:text-violet-200 dark:hover:border-violet-400/45 dark:hover:bg-violet-500/18",
    dot: "bg-violet-500 dark:bg-violet-400",
  },
  {
    chip: "bg-emerald-50 border-emerald-200/90 text-emerald-700 hover:border-emerald-300 dark:bg-emerald-500/12 dark:border-emerald-400/25 dark:text-emerald-200 dark:hover:border-emerald-400/45 dark:hover:bg-emerald-500/18",
    dot: "bg-emerald-500 dark:bg-emerald-400",
  },
  {
    chip: "bg-amber-50 border-amber-200/90 text-amber-700 hover:border-amber-300 dark:bg-amber-500/12 dark:border-amber-400/25 dark:text-amber-200 dark:hover:border-amber-400/45 dark:hover:bg-amber-500/18",
    dot: "bg-amber-500 dark:bg-amber-400",
  },
  {
    chip: "bg-rose-50 border-rose-200/90 text-rose-700 hover:border-rose-300 dark:bg-rose-500/12 dark:border-rose-400/25 dark:text-rose-200 dark:hover:border-rose-400/45 dark:hover:bg-rose-500/18",
    dot: "bg-rose-500 dark:bg-rose-400",
  },
  {
    chip: "bg-cyan-50 border-cyan-200/90 text-cyan-700 hover:border-cyan-300 dark:bg-cyan-500/12 dark:border-cyan-400/25 dark:text-cyan-200 dark:hover:border-cyan-400/45 dark:hover:bg-cyan-500/18",
    dot: "bg-cyan-500 dark:bg-cyan-400",
  },
] as const;

const HIDDEN_SCROLL_CLASS =
  "overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

// ---------------------------------------------------------------------------
// Constants & Types
// ---------------------------------------------------------------------------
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

const ACCEPTED_RESUME_EXTENSIONS = ".pdf,.png,.jpg,.jpeg,.webp,.txt,.md";
const ACCEPTED_IMAGE_TYPES = "image/png,image/jpeg,image/webp";
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const MAX_PASTE_CHARS = 18_000;

const SUGGESTED_SKILLS = [
  "TypeScript",
  "React",
  "Next.js",
  "Node.js",
  "Python",
  "PostgreSQL",
  "Tailwind CSS",
  "AWS",
  "Docker",
  "System Design",
  "GraphQL",
  "Git",
];

const SUGGESTED_LANGUAGES = ["English", "Spanish", "German", "French", "Hindi"];

type EditorSectionId =
  | "all"
  | "basics"
  | "skills"
  | "experience"
  | "projects-education";

type MediaPickerTab = "avatar" | "cover";

type ExtractProfileApiResponse = {
  profile: Omit<UserProfile, "rawResumeText" | "updatedAt"> & {
    extractedResumeText?: string;
  };
  rawResumeText?: string;
  providerUsed?: string;
  modelUsed?: string;
  rateLimit?: { remainingDay: number };
  error?: string;
  retryAfterSeconds?: number;
};

type ImportErrorState = {
  message: string;
  isRateLimit: boolean;
  retryAfterSeconds?: number;
};

type ImportSuccessState = {
  summary: string;
  providerUsed: string;
  modelUsed: string;
};

// ---------------------------------------------------------------------------
// Pure Helpers
// ---------------------------------------------------------------------------
function makeClientId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function safeExternalUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("vbscript:") ||
    lower.startsWith("mailto:")
  ) {
    return null;
  }
  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(trimmed)
      ? `https://${trimmed}`
      : "";
  if (!withScheme) return null;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function formatUpdatedTimestamp(iso: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function serializeComparableProfile(profile: UserProfile): string {
  const { updatedAt: _ignore, ...comparable } = profile;
  void _ignore;
  return JSON.stringify(comparable);
}

function isProfileMostlyEmpty(profile: UserProfile): boolean {
  return (
    !profile.fullName.trim() &&
    profile.skills.length === 0 &&
    profile.experiences.length === 0
  );
}

function mergeImportedProfile(
  current: UserProfile,
  extracted: ExtractProfileApiResponse["profile"],
  rawResumeText: string
): UserProfile {
  return {
    ...current,
    fullName: extracted.fullName?.trim() || current.fullName,
    headline: extracted.headline?.trim() || current.headline,
    email: extracted.email?.trim() || current.email,
    phone: extracted.phone?.trim() || current.phone,
    location: extracted.location?.trim() || current.location,
    targetRole: extracted.targetRole?.trim() || current.targetRole,
    experienceLevel: extracted.experienceLevel || current.experienceLevel,
    workPreference: extracted.workPreference || current.workPreference,
    portfolioUrl: extracted.portfolioUrl?.trim() || current.portfolioUrl,
    githubUrl: extracted.githubUrl?.trim() || current.githubUrl,
    linkedinUrl: extracted.linkedinUrl?.trim() || current.linkedinUrl,
    summary: extracted.summary?.trim() || current.summary,
    skills:
      Array.isArray(extracted.skills) && extracted.skills.length > 0
        ? extracted.skills
        : current.skills,
    experiences:
      Array.isArray(extracted.experiences) && extracted.experiences.length > 0
        ? extracted.experiences
        : current.experiences,
    projects:
      Array.isArray(extracted.projects) && extracted.projects.length > 0
        ? extracted.projects
        : current.projects,
    education:
      Array.isArray(extracted.education) && extracted.education.length > 0
        ? extracted.education
        : current.education,
    languages:
      Array.isArray(extracted.languages) && extracted.languages.length > 0
        ? extracted.languages
        : current.languages,
    certifications:
      Array.isArray(extracted.certifications) &&
      extracted.certifications.length > 0
        ? extracted.certifications
        : current.certifications,
    rawResumeText:
      rawResumeText.trim() ||
      extracted.extractedResumeText?.trim() ||
      current.rawResumeText,
  };
}

function buildImportSummaryMessage(
  extracted: ExtractProfileApiResponse["profile"]
): string {
  const parts: string[] = [];
  const skillsCount = extracted.skills?.length ?? 0;
  const rolesCount = extracted.experiences?.length ?? 0;
  const projectsCount = extracted.projects?.length ?? 0;
  const eduCount = extracted.education?.length ?? 0;
  const certsCount = extracted.certifications?.length ?? 0;

  if (skillsCount > 0) {
    parts.push(`${skillsCount} ${skillsCount === 1 ? "skill" : "skills"}`);
  }
  if (rolesCount > 0) {
    parts.push(`${rolesCount} ${rolesCount === 1 ? "role" : "roles"}`);
  }
  if (projectsCount > 0) {
    parts.push(
      `${projectsCount} ${projectsCount === 1 ? "project" : "projects"}`
    );
  }
  if (eduCount > 0) {
    parts.push(`${eduCount} ${eduCount === 1 ? "degree" : "degrees"}`);
  }
  if (certsCount > 0) {
    parts.push(
      `${certsCount} ${certsCount === 1 ? "certification" : "certifications"}`
    );
  }

  if (parts.length === 0) {
    return "Profile details extracted & saved from your resume.";
  }
  return `Imported ${parts.join(", ")}`;
}

// ---------------------------------------------------------------------------
// Reusable Section Header
// ---------------------------------------------------------------------------
function SectionHeader({
  iconName,
  title,
  description,
  action,
}: {
  iconName: AppIconName;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <AppIcon name={iconName} size={26} className="mt-0.5" />
        <div>
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            {title}
          </h2>
          {description && (
            <p className="mt-0.5 text-xs text-muted-foreground">
              {description}
            </p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Reusable Chip Editor Component
// ---------------------------------------------------------------------------
function ChipEditor({
  id,
  label,
  placeholder,
  items,
  onChange,
  suggestions,
  emptyLabel,
  iconName,
}: {
  id: string;
  label: string;
  placeholder: string;
  items: string[];
  onChange: (next: string[]) => void;
  suggestions?: string[];
  emptyLabel?: string;
  iconName?: AppIconName;
}) {
  const [inputValue, setInputValue] = React.useState("");

  const addTokens = React.useCallback(
    (raw: string) => {
      const tokens = raw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      if (tokens.length === 0) return;

      const seen = new Set(items.map((item) => item.toLowerCase()));
      const next = [...items];
      for (const token of tokens) {
        const key = token.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          next.push(token);
        }
      }
      if (next.length !== items.length) {
        onChange(next);
      }
    },
    [items, onChange]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      if (inputValue.trim()) {
        addTokens(inputValue);
        setInputValue("");
      }
    } else if (e.key === "Backspace" && !inputValue && items.length > 0) {
      onChange(items.slice(0, -1));
    }
  };

  const handleAddClick = () => {
    if (!inputValue.trim()) return;
    addTokens(inputValue);
    setInputValue("");
  };

  const handleRemove = (index: number) => {
    onChange(items.filter((_, idx) => idx !== index));
  };

  const unusedSuggestions = React.useMemo(() => {
    if (!suggestions || suggestions.length === 0) return [];
    const existing = new Set(items.map((s) => s.toLowerCase()));
    return suggestions.filter((s) => !existing.has(s.toLowerCase()));
  }, [items, suggestions]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <Label
          htmlFor={id}
          className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
        >
          {iconName && <AppIcon name={iconName} size={18} />}
          <span>{label}</span>
          <span className="rounded-full border border-black/[0.08] bg-neutral-50 px-2 py-0.5 text-[11px] font-medium text-foreground dark:border-white/10 dark:bg-[#161922] dark:text-zinc-300">
            {items.length}
          </span>
        </Label>
        {items.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-xs font-medium text-muted-foreground transition-colors hover:text-destructive"
          >
            Clear all
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Input
          id={id}
          value={inputValue}
          onChange={(e) => {
            const val = e.target.value;
            if (val.includes(",")) {
              addTokens(val);
              setInputValue("");
            } else {
              setInputValue(val);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={STUDIO_INPUT_CLASS}
        />
        <Button
          type="button"
          onClick={handleAddClick}
          disabled={!inputValue.trim()}
          variant="ghost"
          className={`h-10 shrink-0 px-4 text-xs font-semibold ${SECONDARY_BTN_CLASS}`}
        >
          <AppIcon name="plus" size={14} />
          Add
        </Button>
      </div>

      {items.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {items.map((item, index) => {
            const tone = CHIP_TONES[index % CHIP_TONES.length];
            return (
              <span
                key={`${item}-${index}`}
                className={`group inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors duration-200 ${tone.chip}`}
              >
                <span
                  aria-hidden="true"
                  className={`size-1.5 shrink-0 rounded-full ${tone.dot}`}
                />
                <span>{item}</span>
                <button
                  type="button"
                  onClick={() => handleRemove(index)}
                  aria-label={`Remove ${item}`}
                  className="ml-0.5 inline-flex size-4 items-center justify-center rounded-full text-sm leading-none opacity-50 transition-all group-hover:opacity-100 hover:bg-black/10 dark:hover:bg-white/15"
                >
                  <span aria-hidden="true">×</span>
                </button>
              </span>
            );
          })}
        </div>
      ) : (
        emptyLabel && (
          <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-black/[0.12] bg-white/70 px-3.5 py-3 text-xs text-muted-foreground dark:border-white/[0.10] dark:bg-[#12141c]/70 dark:text-zinc-400">
            {iconName && <AppIcon name={iconName} size={20} />}
            <span>{emptyLabel}</span>
          </div>
        )
      )}

      {items.length === 0 && unusedSuggestions.length > 0 && (
        <div className="space-y-2 pt-1">
          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
            Quick-add suggestions
          </p>
          <div className="flex flex-wrap gap-1.5">
            {unusedSuggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => addTokens(suggestion)}
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-black/[0.15] bg-white px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors duration-200 hover:border-[var(--accent,var(--primary))] hover:text-foreground dark:border-white/[0.12] dark:bg-[#161922] dark:text-zinc-300 dark:hover:border-white/[0.24] dark:hover:text-zinc-100"
              >
                <span aria-hidden="true">+</span>
                {suggestion}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Profile Studio Page Component
// ---------------------------------------------------------------------------
export default function UserProfilePage() {
  const router = useRouter();
  const {
    settings,
    updateSettings,
    userProfile,
    updateUserProfile,
    resetUserProfile,
    profileToResumeText,
    setWorkspaceDraft,
  } = useJobPilot();

  // Local editable draft: `null` means cleanly synced to hydrated `userProfile`
  const [editedDraft, setEditedDraft] = React.useState<UserProfile | null>(
    null
  );
  const draft = editedDraft ?? userProfile;

  const hasUnsavedChanges = React.useMemo(() => {
    if (!editedDraft) return false;
    return (
      serializeComparableProfile(editedDraft) !==
      serializeComparableProfile(userProfile)
    );
  }, [editedDraft, userProfile]);

  // Save / Sync / Reset feedback states
  const [saveFlash, setSaveFlash] = React.useState(false);
  const [confirmingReset, setConfirmingReset] = React.useState(false);
  const [syncNotice, setSyncNotice] = React.useState<{
    type: "success" | "warning";
    message: string;
  } | null>(null);

  // Avatar & Cover Studio Picker Panel state
  const [mediaPickerOpen, setMediaPickerOpen] = React.useState(false);
  const [mediaPickerTab, setMediaPickerTab] =
    React.useState<MediaPickerTab>("avatar");
  const [isUploadingAvatar, setIsUploadingAvatar] = React.useState(false);
  const [isUploadingCover, setIsUploadingCover] = React.useState(false);
  const [mediaError, setMediaError] = React.useState<string | null>(null);

  // Section filter state
  const [activeSection, setActiveSection] =
    React.useState<EditorSectionId>("all");

  // AI Resume Auto-Fill state
  const [importerOpenOverride, setImporterOpenOverride] = React.useState<
    boolean | null
  >(null);
  const [importMode, setImportMode] = React.useState<"file" | "paste">("file");
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const [pasteText, setPasteText] = React.useState("");
  const [providerOverride, setProviderOverride] =
    React.useState<ProviderId | null>(null);
  const [modelOverride, setModelOverride] = React.useState<string | null>(null);
  const [remainingDay, setRemainingDay] = React.useState<number | null>(null);
  const [isExtracting, setIsExtracting] = React.useState(false);
  const [importSuccess, setImportSuccess] =
    React.useState<ImportSuccessState | null>(null);
  const [importError, setImportError] =
    React.useState<ImportErrorState | null>(null);

  // Inline "add bullet" inputs keyed by experience item id
  const [newBulletDrafts, setNewBulletDrafts] = React.useState<
    Record<string, string>
  >({});

  // File input refs
  const resumeFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const avatarFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const coverFileInputRef = React.useRef<HTMLInputElement | null>(null);

  // Derived AI provider + model
  const activeProvider: ProviderId =
    providerOverride ?? settings.defaultProvider ?? DEFAULT_PROVIDER_ID;
  const activeProviderConfig = React.useMemo(
    () => getProviderConfig(activeProvider),
    [activeProvider]
  );
  const activeModel = React.useMemo(() => {
    const candidate =
      modelOverride ??
      settings.defaultModel ??
      getDefaultModelForProvider(activeProvider);
    if (activeProviderConfig.models.some((m) => m.id === candidate)) {
      return candidate;
    }
    return activeProviderConfig.models[0]?.id ?? DEFAULT_MODEL_ID;
  }, [activeProvider, activeProviderConfig, modelOverride, settings.defaultModel]);

  const isImporterOpen = importerOpenOverride ?? isProfileMostlyEmpty(draft);
  const summaryWordCount = React.useMemo(
    () => countWords(draft.summary),
    [draft.summary]
  );

  // Draft mutators
  const updateDraft = React.useCallback(
    (updater: (prev: UserProfile) => UserProfile) => {
      setEditedDraft((prev) => updater(prev ?? userProfile));
      setSaveFlash(false);
    },
    [userProfile]
  );

  const updateField = React.useCallback(
    <K extends keyof UserProfile>(field: K, value: UserProfile[K]) => {
      updateDraft((prev) => ({ ...prev, [field]: value }));
    },
    [updateDraft]
  );

  // Persist avatar/cover changes immediately so top-right header & drawer sync live
  const applyMediaPatch = React.useCallback(
    (
      patch: Partial<
        Pick<
          UserProfile,
          "avatarPreset" | "avatarUrl" | "coverPreset" | "coverUrl"
        >
      >
    ) => {
      setMediaError(null);
      updateUserProfile(patch);
      setEditedDraft((prev) => (prev ? { ...prev, ...patch } : null));
    },
    [updateUserProfile]
  );

  const openMediaPicker = (tab: MediaPickerTab) => {
    setMediaError(null);
    if (mediaPickerOpen && mediaPickerTab === tab) {
      setMediaPickerOpen(false);
    } else {
      setMediaPickerTab(tab);
      setMediaPickerOpen(true);
    }
  };

  const handleAvatarUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setIsUploadingAvatar(true);
    setMediaError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file, 360, 360, 0.85);
      applyMediaPatch({ avatarUrl: dataUrl });
    } catch (err) {
      setMediaError(
        err instanceof Error
          ? err.message
          : "Could not process avatar image. Please try a PNG, JPG, or WEBP file."
      );
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setIsUploadingCover(true);
    setMediaError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file, 1400, 520, 0.84);
      applyMediaPatch({ coverUrl: dataUrl });
    } catch (err) {
      setMediaError(
        err instanceof Error
          ? err.message
          : "Could not process cover image. Please try a PNG, JPG, or WEBP file."
      );
    } finally {
      setIsUploadingCover(false);
    }
  };

  // Save / Discard / Reset handlers
  const handleSaveProfile = React.useCallback(() => {
    updateUserProfile(draft);
    setEditedDraft(null);
    setConfirmingReset(false);
    setSaveFlash(true);
  }, [draft, updateUserProfile]);

  React.useEffect(() => {
    if (!saveFlash) return;
    const timer = window.setTimeout(() => setSaveFlash(false), 2600);
    return () => window.clearTimeout(timer);
  }, [saveFlash]);

  // Expand AI Resume Auto-Fill automatically when navigated via /profile?import=1
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("import") !== "1") return;
    const rafId = window.requestAnimationFrame(() => {
      setImporterOpenOverride(true);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Ctrl/Cmd + S shortcut
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSaveProfile();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSaveProfile]);

  const handleDiscardChanges = () => {
    setEditedDraft(null);
    setConfirmingReset(false);
  };

  const handleConfirmReset = () => {
    resetUserProfile();
    setEditedDraft(null);
    setConfirmingReset(false);
    setImportSuccess(null);
    setSyncNotice(null);
  };

  // Sync to Resume Builder
  const syncProfileToResume = React.useCallback(
    (navigateAfter = false) => {
      if (hasUnsavedChanges) {
        updateUserProfile(draft);
        setEditedDraft(null);
      }
      const resumeText = profileToResumeText(draft).trim();
      if (!resumeText) {
        setSyncNotice({
          type: "warning",
          message:
            "Add your basics, skills, or experience (or import a resume) before syncing to Resume Builder.",
        });
        return;
      }

      updateSettings({ defaultResumeText: resumeText });
      setWorkspaceDraft((prev) => ({
        ...prev,
        resumeText,
        role: prev.role || draft.targetRole.trim(),
      }));

      setSyncNotice({
        type: "success",
        message: "Profile synced to Resume Builder & workspace defaults.",
      });

      if (navigateAfter) {
        router.push("/resume-builder");
      }
    },
    [
      draft,
      hasUnsavedChanges,
      profileToResumeText,
      router,
      setWorkspaceDraft,
      updateSettings,
      updateUserProfile,
    ]
  );

  // Resume file validation & selection
  const acceptResumeFile = (file: File | null | undefined) => {
    if (!file) return;
    setImportError(null);
    setImportSuccess(null);

    if (file.size > MAX_UPLOAD_BYTES) {
      setImportError({
        message: `File is too large (${formatFileSize(file.size)}). Maximum allowed size is 8 MB.`,
        isRateLimit: false,
      });
      return;
    }

    const nameLower = file.name.toLowerCase();
    const allowedExt = [
      ".pdf",
      ".png",
      ".jpg",
      ".jpeg",
      ".webp",
      ".txt",
      ".md",
    ];
    if (!allowedExt.some((ext) => nameLower.endsWith(ext))) {
      setImportError({
        message:
          "Unsupported file format. Please upload a PDF, PNG, JPG, WEBP, TXT, or MD resume.",
        isRateLimit: false,
      });
      return;
    }

    setSelectedFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    acceptResumeFile(dropped);
  };

  // Extract profile via POST /api/ai/extract-profile
  const handleExtractWithAI = async () => {
    if (importMode === "file" && !selectedFile) {
      setImportError({
        message: "Please select or drop a resume file first.",
        isRateLimit: false,
      });
      return;
    }
    if (importMode === "paste" && !pasteText.trim()) {
      setImportError({
        message: "Please paste your resume text before extracting.",
        isRateLimit: false,
      });
      return;
    }

    setIsExtracting(true);
    setImportError(null);
    setImportSuccess(null);

    try {
      let response: Response;
      if (importMode === "file" && selectedFile) {
        const formData = new FormData();
        formData.append("file", selectedFile);
        formData.append("provider", activeProvider);
        formData.append("model", activeModel);
        response = await fetch("/api/ai/extract-profile", {
          method: "POST",
          body: formData,
        });
      } else {
        response = await fetch("/api/ai/extract-profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            resumeText: pasteText.trim(),
            provider: activeProvider,
            model: activeModel,
          }),
        });
      }

      const headerRemaining = response.headers.get(
        "X-RateLimit-Remaining-Day"
      );
      if (headerRemaining !== null && !Number.isNaN(Number(headerRemaining))) {
        setRemainingDay(Number(headerRemaining));
      }

      const data = (await response.json().catch(() => null)) as
        | ExtractProfileApiResponse
        | null;

      if (data?.rateLimit && typeof data.rateLimit.remainingDay === "number") {
        setRemainingDay(data.rateLimit.remainingDay);
      }

      if (!response.ok || !data || !data.profile) {
        const retryHeader = response.headers.get("Retry-After");
        const retryAfterSeconds =
          typeof data?.retryAfterSeconds === "number"
            ? data.retryAfterSeconds
            : retryHeader && !Number.isNaN(Number(retryHeader))
              ? Number(retryHeader)
              : undefined;

        setImportError({
          message:
            data?.error ||
            (response.status === 429
              ? "Rate limit reached. Please wait a moment and try again."
              : "Could not extract profile from resume. Try another file or provider."),
          isRateLimit: response.status === 429,
          retryAfterSeconds,
        });
        return;
      }

      const merged = mergeImportedProfile(
        draft,
        data.profile,
        data.rawResumeText ?? ""
      );

      updateUserProfile(merged);
      setEditedDraft(null);
      setSaveFlash(true);

      setImportSuccess({
        summary: buildImportSummaryMessage(data.profile),
        providerUsed: data.providerUsed ?? activeProvider,
        modelUsed: data.modelUsed ?? activeModel,
      });
    } catch (err) {
      setImportError({
        message:
          err instanceof Error
            ? err.message
            : "Network error while extracting profile.",
        isRateLimit: false,
      });
    } finally {
      setIsExtracting(false);
    }
  };

  // Experience CRUD helpers
  const addExperience = () => {
    const fresh: ProfileExperienceItem = {
      id: makeClientId("exp"),
      role: "",
      company: "",
      location: "",
      duration: "",
      highlights: [""],
    };
    updateDraft((prev) => ({
      ...prev,
      experiences: [fresh, ...prev.experiences],
    }));
  };

  const updateExperience = (
    id: string,
    patch: Partial<ProfileExperienceItem>
  ) => {
    updateDraft((prev) => ({
      ...prev,
      experiences: prev.experiences.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    }));
  };

  const removeExperience = (id: string) => {
    updateDraft((prev) => ({
      ...prev,
      experiences: prev.experiences.filter((item) => item.id !== id),
    }));
  };

  const moveExperience = (index: number, direction: -1 | 1) => {
    updateDraft((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.experiences.length) return prev;
      const next = [...prev.experiences];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, experiences: next };
    });
  };

  const updateExperienceBullet = (
    expId: string,
    bulletIdx: number,
    value: string
  ) => {
    updateDraft((prev) => ({
      ...prev,
      experiences: prev.experiences.map((item) => {
        if (item.id !== expId) return item;
        const highlights = item.highlights.map((h, idx) =>
          idx === bulletIdx ? value : h
        );
        return { ...item, highlights };
      }),
    }));
  };

  const removeExperienceBullet = (expId: string, bulletIdx: number) => {
    updateDraft((prev) => ({
      ...prev,
      experiences: prev.experiences.map((item) => {
        if (item.id !== expId) return item;
        return {
          ...item,
          highlights: item.highlights.filter((_, idx) => idx !== bulletIdx),
        };
      }),
    }));
  };

  const appendExperienceBullet = (expId: string, text?: string) => {
    const bulletText = (text ?? newBulletDrafts[expId] ?? "").trim();
    updateDraft((prev) => ({
      ...prev,
      experiences: prev.experiences.map((item) =>
        item.id === expId
          ? { ...item, highlights: [...item.highlights, bulletText] }
          : item
      ),
    }));
    if (text === undefined) {
      setNewBulletDrafts((prev) => ({ ...prev, [expId]: "" }));
    }
  };

  // Project CRUD helpers
  const addProject = () => {
    const fresh: ProfileProjectItem = {
      id: makeClientId("proj"),
      name: "",
      techStack: "",
      link: "",
      description: "",
    };
    updateDraft((prev) => ({
      ...prev,
      projects: [fresh, ...prev.projects],
    }));
  };

  const updateProject = (id: string, patch: Partial<ProfileProjectItem>) => {
    updateDraft((prev) => ({
      ...prev,
      projects: prev.projects.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    }));
  };

  const removeProject = (id: string) => {
    updateDraft((prev) => ({
      ...prev,
      projects: prev.projects.filter((item) => item.id !== id),
    }));
  };

  const moveProject = (index: number, direction: -1 | 1) => {
    updateDraft((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.projects.length) return prev;
      const next = [...prev.projects];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, projects: next };
    });
  };

  // Education CRUD helpers
  const addEducation = () => {
    const fresh: ProfileEducationItem = {
      id: makeClientId("edu"),
      degree: "",
      institution: "",
      year: "",
      details: "",
    };
    updateDraft((prev) => ({
      ...prev,
      education: [fresh, ...prev.education],
    }));
  };

  const updateEducation = (
    id: string,
    patch: Partial<ProfileEducationItem>
  ) => {
    updateDraft((prev) => ({
      ...prev,
      education: prev.education.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    }));
  };

  const removeEducation = (id: string) => {
    updateDraft((prev) => ({
      ...prev,
      education: prev.education.filter((item) => item.id !== id),
    }));
  };

  // Derived link previews & section helpers
  const linkedinHref = safeExternalUrl(draft.linkedinUrl);
  const githubHref = safeExternalUrl(draft.githubUrl);
  const portfolioHref = safeExternalUrl(draft.portfolioUrl);

  const activeAvatarPreset = draft.avatarPreset || DEFAULT_AVATAR_PRESET;
  const activeCoverPreset = draft.coverPreset || DEFAULT_COVER_PRESET;
  const lastSavedText = formatUpdatedTimestamp(userProfile.updatedAt);

  const showSection = (id: Exclude<EditorSectionId, "all">) =>
    activeSection === "all" || activeSection === id;

  const sectionTabs: Array<{
    id: EditorSectionId;
    label: string;
    count?: number;
  }> = [
    { id: "all", label: "All Sections" },
    { id: "basics", label: "Basics & Links" },
    {
      id: "skills",
      label: "Skills & Languages",
      count:
        draft.skills.length +
          draft.languages.length +
          draft.certifications.length || undefined,
    },
    {
      id: "experience",
      label: "Experience",
      count: draft.experiences.length || undefined,
    },
    {
      id: "projects-education",
      label: "Projects & Education",
      count: draft.projects.length + draft.education.length || undefined,
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6 pb-16">
      {/* Hidden image inputs for Avatar & Cover uploads */}
      <input
        ref={avatarFileInputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES}
        onChange={handleAvatarUpload}
        className="hidden"
      />
      <input
        ref={coverFileInputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES}
        onChange={handleCoverUpload}
        className="hidden"
      />

      {/* ================================================================= */}
      {/* 1. HERO COVER BANNER + OVERLAPPING AVATAR STUDIO CARD             */}
      {/* ================================================================= */}
      <section className={`${SURFACE_CARD_CLASS} overflow-hidden p-3 sm:p-4`}>
        {/* Panoramic Cover Banner */}
        <div className="relative overflow-hidden rounded-2xl">
          <ProfileCoverBanner
            coverPreset={activeCoverPreset}
            coverUrl={draft.coverUrl}
            className="h-44 w-full rounded-2xl sm:h-52"
          />

          <button
            type="button"
            onClick={() => openMediaPicker("cover")}
            className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-xl border border-black/[0.12] bg-white px-3 py-1.5 text-xs font-semibold text-neutral-900 shadow-md transition-colors hover:bg-neutral-100 dark:border-white/[0.14] dark:bg-[#12141c] dark:text-white dark:hover:bg-[#1c202c]"
          >
            <AppIcon name="map" size={16} />
            <span>Change Cover</span>
          </button>
        </div>

        {/* Overlapping Avatar + Identity + Action Buttons */}
        <div className="px-2 pt-0 pb-2 sm:px-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end">
              {/* Overlapping Circular Avatar */}
              <div className="relative -mt-12 shrink-0 self-start sm:-mt-14">
                <ProfileAvatar
                  avatarPreset={activeAvatarPreset}
                  avatarUrl={draft.avatarUrl}
                  name={draft.fullName}
                  size="xl"
                  className="size-24 shadow-lg ring-4 ring-white sm:size-28 dark:ring-[#12141c]"
                />
                <button
                  type="button"
                  onClick={() => openMediaPicker("avatar")}
                  aria-label="Change Avatar"
                  title="Change Avatar"
                  className="absolute right-0 bottom-0 flex size-8 items-center justify-center rounded-full border-2 border-white bg-neutral-900 text-white shadow-md transition-transform hover:scale-105 dark:border-[#12141c] dark:bg-[#1a1d28] dark:text-white"
                >
                  <AppIcon name="theme" size={16} />
                </button>
              </div>

              {/* Live Name, Headline, Location */}
              <div className="min-w-0 flex-1 space-y-1.5 pt-1 sm:pb-1">
                <h1 className="truncate text-2xl font-bold tracking-tight text-foreground sm:text-[1.65rem]">
                  {draft.fullName.trim() || "Your Profile"}
                </h1>
                <p className="line-clamp-2 text-sm text-muted-foreground">
                  {draft.headline.trim() ||
                    "Add your headline, skills, and experience below to power your career workspace."}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs text-muted-foreground">
                  {draft.location.trim() && (
                    <span className="inline-flex items-center gap-1.5">
                      <AppIcon name="location" size={15} />
                      {draft.location.trim()}
                    </span>
                  )}
                  {draft.targetRole.trim() && (
                    <span className="inline-flex items-center gap-1.5">
                      <AppIcon name="target" size={15} />
                      {draft.targetRole.trim()}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <AppIcon name="briefcase" size={15} />
                    {draft.experienceLevel} · {draft.workPreference}
                  </span>
                </div>
              </div>
            </div>

            {/* Top-Right Studio Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:pb-1">
              <Button
                type="button"
                variant="ghost"
                onClick={() => syncProfileToResume(false)}
                className={`h-9 px-3.5 text-xs font-semibold ${SECONDARY_BTN_CLASS}`}
              >
                <AppIcon name="refresh" size={16} />
                Sync to Resume Builder
              </Button>

              <Button
                type="button"
                onClick={handleSaveProfile}
                className={`h-9 px-4 text-xs font-semibold ${PRIMARY_BTN_CLASS}`}
              >
                {saveFlash ? (
                  <>
                    <AppIcon name="check" size={16} />
                    Saved ✓
                  </>
                ) : (
                  <>
                    <AppIcon name="save" size={16} />
                    Save Changes
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Sync notice toast */}
          {syncNotice && (
            <div
              className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                syncNotice.type === "success"
                  ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300"
              }`}
            >
              <div className="flex items-center gap-2">
                {syncNotice.type === "success" ? (
                  <AppIcon name="check" size={16} />
                ) : (
                  <AppIcon name="warning" size={16} />
                )}
                <span>{syncNotice.message}</span>
              </div>
              <div className="flex items-center gap-2">
                {syncNotice.type === "success" && (
                  <button
                    type="button"
                    onClick={() => router.push("/resume-builder")}
                    className="font-semibold underline underline-offset-2"
                  >
                    Open Resume Builder
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSyncNotice(null)}
                  aria-label="Dismiss notice"
                  className="inline-flex size-5 items-center justify-center rounded-md text-sm leading-none opacity-75 hover:opacity-100"
                >
                  <span aria-hidden="true">×</span>
                </button>
              </div>
            </div>
          )}

          {/* Expandable Inline Avatar & Cover Studio Picker Panel */}
          {mediaPickerOpen && (
            <div className="mt-5 rounded-2xl border border-black/[0.08] bg-neutral-50/75 p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#161922]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.07] pb-3.5 dark:border-white/[0.08]">
                {/* Segmented Switcher: Avatar | Cover Banner */}
                <div className="inline-flex rounded-xl border border-black/[0.08] bg-white p-1 dark:border-white/[0.08] dark:bg-[#12141c]">
                  <button
                    type="button"
                    onClick={() => {
                      setMediaPickerTab("avatar");
                      setMediaError(null);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      mediaPickerTab === "avatar"
                        ? "bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))]"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <AppIcon name="theme" size={16} />
                    Avatar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMediaPickerTab("cover");
                      setMediaError(null);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      mediaPickerTab === "cover"
                        ? "bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))]"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <AppIcon name="map" size={16} />
                    Cover Banner
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {mediaPickerTab === "avatar" ? (
                    <>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={isUploadingAvatar}
                        onClick={() => avatarFileInputRef.current?.click()}
                        className={`h-8 px-3 text-xs font-semibold ${SECONDARY_BTN_CLASS}`}
                      >
                        {isUploadingAvatar ? (
                          <span className="inline-block size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" />
                        ) : (
                          <AppIcon name="upload" size={15} />
                        )}
                        Upload Photo
                      </Button>
                      {draft.avatarUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => applyMediaPatch({ avatarUrl: "" })}
                          className={`h-8 px-3 text-xs font-semibold ${SECONDARY_BTN_CLASS}`}
                        >
                          Use Doodle Instead
                        </Button>
                      )}
                    </>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={isUploadingCover}
                        onClick={() => coverFileInputRef.current?.click()}
                        className={`h-8 px-3 text-xs font-semibold ${SECONDARY_BTN_CLASS}`}
                      >
                        {isUploadingCover ? (
                          <span className="inline-block size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" />
                        ) : (
                          <AppIcon name="upload" size={15} />
                        )}
                        Upload Cover Image
                      </Button>
                      {draft.coverUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => applyMediaPatch({ coverUrl: "" })}
                          className={`h-8 px-3 text-xs font-semibold ${SECONDARY_BTN_CLASS}`}
                        >
                          Reset to Preset
                        </Button>
                      )}
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => setMediaPickerOpen(false)}
                    aria-label="Close appearance studio"
                    className="flex size-8 items-center justify-center rounded-xl border border-black/[0.08] bg-white text-base leading-none text-muted-foreground transition-colors hover:text-foreground dark:border-white/[0.08] dark:bg-[#12141c]"
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                </div>
              </div>

              {mediaError && (
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  <AppIcon name="warning" size={15} />
                  <span>{mediaError}</span>
                </div>
              )}

              {/* Avatar Picker Grid */}
              {mediaPickerTab === "avatar" ? (
                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {DOODLE_AVATARS.map((preset) => {
                    const isSelected =
                      !draft.avatarUrl && activeAvatarPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          applyMediaPatch({
                            avatarPreset: preset.id,
                            avatarUrl: "",
                          })
                        }
                        className={`group flex flex-col items-center gap-2 rounded-xl border bg-white p-3 text-center transition-all dark:bg-[#12141c] ${
                          isSelected
                            ? "border-transparent ring-2 ring-[var(--accent,var(--primary))]"
                            : "border-black/[0.08] hover:border-black/[0.18] dark:border-white/[0.08] dark:hover:border-white/[0.20]"
                        }`}
                      >
                        <ProfileAvatar avatarPreset={preset.id} size="md" />
                        <span className="text-xs font-medium text-foreground">
                          {preset.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                /* Cover Banner Picker Grid */
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {COVER_PRESETS.map((preset) => {
                    const isSelected =
                      !draft.coverUrl && activeCoverPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          applyMediaPatch({
                            coverPreset: preset.id,
                            coverUrl: "",
                          })
                        }
                        className={`group flex flex-col gap-2 rounded-xl border bg-white p-2 text-left transition-all dark:bg-[#12141c] ${
                          isSelected
                            ? "border-transparent ring-2 ring-[var(--accent,var(--primary))]"
                            : "border-black/[0.08] hover:border-black/[0.18] dark:border-white/[0.08] dark:hover:border-white/[0.20]"
                        }`}
                      >
                        <ProfileCoverBanner
                          coverPreset={preset.id}
                          className="h-16 w-full rounded-xl"
                        />
                        <div className="px-1 pb-0.5">
                          <p className="truncate text-xs font-semibold text-foreground">
                            {preset.label}
                          </p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {preset.subtitle}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ================================================================= */}
      {/* 2. COMPACT COLLAPSIBLE AI RESUME AUTO-FILL BANNER                 */}
      {/* ================================================================= */}
      <section className={`${SURFACE_CARD_CLASS} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <AppIcon name="wand" size={26} />
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                AI Resume Auto-Fill
              </h2>
              <p className="text-xs text-muted-foreground">
                Upload a PDF, image, or paste resume text to populate and save
                your profile automatically.
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            onClick={() => setImporterOpenOverride(!isImporterOpen)}
            className={`h-8 px-3 text-xs font-semibold ${SECONDARY_BTN_CLASS}`}
          >
            {isImporterOpen ? (
              <>
                Hide
                <span aria-hidden="true" className="text-xs leading-none">↑</span>
              </>
            ) : (
              <>
                <AppIcon name="sparkles" size={15} />
                Auto-Fill from Resume
                <span aria-hidden="true" className="text-xs leading-none">↓</span>
              </>
            )}
          </Button>
        </div>

        {isImporterOpen && (
          <div className="mt-4 space-y-4 border-t border-black/[0.07] pt-4 dark:border-white/[0.08]">
            {/* Mode + Provider/Model Row */}
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="inline-flex self-start rounded-xl border border-black/[0.08] bg-neutral-50 p-1 dark:border-white/[0.08] dark:bg-[#161922]">
                <button
                  type="button"
                  onClick={() => setImportMode("file")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    importMode === "file"
                      ? "bg-white text-foreground shadow-xs dark:bg-[#12141c]"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <AppIcon name="upload" size={15} />
                  Upload File
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode("paste")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    importMode === "paste"
                      ? "bg-white text-foreground shadow-xs dark:bg-[#12141c]"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <AppIcon name="clipboard" size={15} />
                  Paste Text
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl border border-black/[0.08] bg-neutral-50 p-1 dark:border-white/[0.08] dark:bg-[#161922]">
                  {AI_PROVIDERS.map((provider) => (
                    <button
                      key={provider.id}
                      type="button"
                      onClick={() => {
                        setProviderOverride(provider.id);
                        setModelOverride(
                          getDefaultModelForProvider(provider.id)
                        );
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                        activeProvider === provider.id
                          ? "bg-white text-foreground shadow-xs dark:bg-[#12141c]"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <AppIcon name="robot" size={14} />
                      {provider.shortLabel}
                    </button>
                  ))}
                </div>

                <select
                  aria-label="AI extraction model"
                  value={activeModel}
                  onChange={(e) => setModelOverride(e.target.value)}
                  className={`${STUDIO_SELECT_CLASS} h-9 w-auto min-w-[180px] text-xs`}
                >
                  {activeProviderConfig.models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>

                {remainingDay !== null && (
                  <span className="rounded-full border border-black/[0.08] bg-neutral-50 px-2.5 py-1 text-[11px] font-medium text-muted-foreground dark:border-white/[0.08] dark:bg-[#161922]">
                    {remainingDay} left today
                  </span>
                )}
              </div>
            </div>

            {/* File Dropzone or Paste Area */}
            {importMode === "file" ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => resumeFileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    resumeFileInputRef.current?.click();
                  }
                }}
                className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-6 text-center transition-colors ${
                  isDragging
                    ? "border-[var(--accent,var(--primary))] bg-neutral-50 dark:bg-[#161922]"
                    : "border-black/[0.15] bg-neutral-50/50 hover:border-black/[0.28] dark:border-white/[0.12] dark:bg-[#161922]/60 dark:hover:border-white/[0.24]"
                }`}
              >
                <input
                  ref={resumeFileInputRef}
                  type="file"
                  accept={ACCEPTED_RESUME_EXTENSIONS}
                  onChange={(e) => acceptResumeFile(e.target.files?.[0])}
                  className="hidden"
                />
                <AppIcon name="resume" size={28} />
                {selectedFile ? (
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-foreground">
                      {selectedFile.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatFileSize(selectedFile.size)} · Click to replace
                    </p>
                  </div>
                ) : (
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-foreground">
                      Drop your resume here or click to browse
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Supports PDF, PNG, JPG, WEBP, TXT, and MD (max 8 MB)
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                <Textarea
                  value={pasteText}
                  onChange={(e) =>
                    setPasteText(e.target.value.slice(0, MAX_PASTE_CHARS))
                  }
                  rows={5}
                  placeholder="Paste your plain-text resume here..."
                  className={STUDIO_TEXTAREA_CLASS}
                />
                <p className="text-right text-[11px] text-muted-foreground">
                  {pasteText.length.toLocaleString()} /{" "}
                  {MAX_PASTE_CHARS.toLocaleString()} chars
                </p>
              </div>
            )}

            {/* Extract Action + Feedback */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                {importError && (
                  <div className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    <AppIcon name="warning" size={15} />
                    <span>
                      {importError.message}
                      {importError.isRateLimit &&
                      importError.retryAfterSeconds
                        ? ` (Retry in ${importError.retryAfterSeconds}s)`
                        : ""}
                    </span>
                  </div>
                )}
                {importSuccess && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                    <AppIcon name="check" size={15} />
                    <span>
                      {importSuccess.summary} · {importSuccess.providerUsed}
                    </span>
                  </div>
                )}
              </div>

              <Button
                type="button"
                disabled={isExtracting}
                onClick={handleExtractWithAI}
                className={`h-9 px-4 text-xs font-semibold ${PRIMARY_BTN_CLASS}`}
              >
                {isExtracting ? (
                  <>
                    <span className="inline-block size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" />
                    Extracting...
                  </>
                ) : (
                  <>
                    <AppIcon name="sparkles" size={16} />
                    Extract &amp; Fill Profile
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </section>

      {/* ================================================================= */}
      {/* 3. SECTION FILTER PILLS                                           */}
      {/* ================================================================= */}
      <div className="flex items-center justify-between gap-3">
        <div className={`flex items-center gap-1.5 py-0.5 ${HIDDEN_SCROLL_CLASS}`}>
          {sectionTabs.map((tab) => {
            const active = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSection(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "border-transparent bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))]"
                    : "border-black/[0.08] bg-white text-muted-foreground hover:border-black/[0.16] hover:text-foreground dark:border-white/10 dark:bg-[#161922] dark:text-zinc-300 dark:hover:border-white/[0.18] dark:hover:text-zinc-100"
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                      active
                        ? "bg-black/15 text-current dark:bg-black/25"
                        : "bg-neutral-100 text-muted-foreground dark:bg-white/[0.08] dark:text-zinc-300"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {hasUnsavedChanges && (
          <span className="hidden shrink-0 items-center gap-1.5 text-xs font-medium text-amber-600 sm:inline-flex dark:text-amber-400">
            <span className="size-1.5 rounded-full bg-amber-500" />
            Unsaved changes
          </span>
        )}
      </div>

      {/* ================================================================= */}
      {/* 4. BASICS & BIO + SOCIAL & PORTFOLIO LINKS                        */}
      {/* ================================================================= */}
      {showSection("basics") && (
        <div className="space-y-6">
          {/* Basics & Bio */}
          <section className={`${SURFACE_CARD_CLASS} space-y-6 p-5 sm:p-6`}>
            <SectionHeader
              iconName="user"
              title="Basics & Bio"
              description="Core identity, contact details, career level, and executive summary."
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="profile-full-name" className="text-xs font-medium">
                  Full Name
                </Label>
                <Input
                  id="profile-full-name"
                  value={draft.fullName}
                  onChange={(e) => updateField("fullName", e.target.value)}
                  placeholder="Alex Rivera"
                  className={STUDIO_INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="profile-target-role" className="text-xs font-medium">
                  Target Role
                </Label>
                <Input
                  id="profile-target-role"
                  value={draft.targetRole}
                  onChange={(e) => updateField("targetRole", e.target.value)}
                  placeholder="Senior Frontend Engineer"
                  className={STUDIO_INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="profile-headline" className="text-xs font-medium">
                  Headline
                </Label>
                <Input
                  id="profile-headline"
                  value={draft.headline}
                  onChange={(e) => updateField("headline", e.target.value)}
                  placeholder="Building fast, resilient web products with TypeScript & Next.js"
                  className={STUDIO_INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="profile-email" className="text-xs font-medium">
                  Email
                </Label>
                <div className="relative">
                  <AppIcon
                    name="email"
                    size={16}
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
                  />
                  <Input
                    id="profile-email"
                    type="email"
                    value={draft.email}
                    onChange={(e) => updateField("email", e.target.value)}
                    placeholder="alex@domain.com"
                    className={`${STUDIO_INPUT_CLASS} pl-9.5`}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="profile-phone" className="text-xs font-medium">
                  Phone
                </Label>
                <div className="relative">
                  <AppIcon
                    name="phone"
                    size={16}
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
                  />
                  <Input
                    id="profile-phone"
                    value={draft.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                    placeholder="+1 (555) 234-5678"
                    className={`${STUDIO_INPUT_CLASS} pl-9.5`}
                  />
                </div>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="profile-location" className="text-xs font-medium">
                  Location
                </Label>
                <div className="relative">
                  <AppIcon
                    name="location"
                    size={16}
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
                  />
                  <Input
                    id="profile-location"
                    value={draft.location}
                    onChange={(e) => updateField("location", e.target.value)}
                    placeholder="San Francisco, CA"
                    className={`${STUDIO_INPUT_CLASS} pl-9.5`}
                  />
                </div>
              </div>
            </div>

            {/* Experience Level & Work Preference Pill Selectors */}
            <div className="grid grid-cols-1 gap-5 pt-1 sm:grid-cols-2">
              <div className="space-y-2">
                <Label className="text-xs font-medium">Experience Level</Label>
                <div className="flex flex-wrap gap-2">
                  {EXPERIENCE_LEVELS.map((level) => {
                    const active = draft.experienceLevel === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() => updateField("experienceLevel", level)}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                          active
                            ? "border-transparent bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))]"
                            : "border-black/[0.09] bg-white text-muted-foreground hover:border-black/[0.18] hover:text-foreground dark:border-white/10 dark:bg-[#161922] dark:text-zinc-300 dark:hover:border-white/[0.18] dark:hover:text-zinc-100"
                        }`}
                      >
                        {level}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-medium">Work Preference</Label>
                <div className="flex flex-wrap gap-2">
                  {WORK_PREFERENCES.map((pref) => {
                    const active = draft.workPreference === pref;
                    return (
                      <button
                        key={pref}
                        type="button"
                        onClick={() => updateField("workPreference", pref)}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                          active
                            ? "border-transparent bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))]"
                            : "border-black/[0.09] bg-white text-muted-foreground hover:border-black/[0.18] hover:text-foreground dark:border-white/10 dark:bg-[#161922] dark:text-zinc-300 dark:hover:border-white/[0.18] dark:hover:text-zinc-100"
                        }`}
                      >
                        {pref}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Summary */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="profile-summary" className="text-xs font-medium">
                  Professional Summary
                </Label>
                <span className="text-[11px] text-muted-foreground">
                  {summaryWordCount} {summaryWordCount === 1 ? "word" : "words"}
                </span>
              </div>
              <Textarea
                id="profile-summary"
                rows={4}
                value={draft.summary}
                onChange={(e) => updateField("summary", e.target.value)}
                placeholder="Write a concise 2–3 sentence overview highlighting your experience, domain focus, and standout impact."
                className={STUDIO_TEXTAREA_CLASS}
              />
            </div>
          </section>

          {/* Social & Portfolio Links */}
          <section className={`${SURFACE_CARD_CLASS} space-y-5 p-5 sm:p-6`}>
            <SectionHeader
              iconName="link"
              title="Social & Portfolio Links"
              description="Displayed as clean icon links in your Profile Drawer and included when syncing to Resume Builder."
            />

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="profile-linkedin" className="text-xs font-medium">
                  LinkedIn URL
                </Label>
                <div className="relative flex items-center">
                  <img
                    src="/profile-media/icons/linkedin.png"
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute left-2.5 size-4.5 object-contain"
                  />
                  <Input
                    id="profile-linkedin"
                    value={draft.linkedinUrl}
                    onChange={(e) => updateField("linkedinUrl", e.target.value)}
                    placeholder="linkedin.com/in/username"
                    className={`${STUDIO_INPUT_CLASS} pr-9 pl-9`}
                  />
                  {linkedinHref && (
                    <a
                      href={linkedinHref}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Open LinkedIn URL"
                      className="absolute right-2.5 rounded-md p-1 text-xs leading-none font-semibold text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <span aria-hidden="true">↗</span>
                    </a>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="profile-github" className="text-xs font-medium">
                  GitHub URL
                </Label>
                <div className="relative flex items-center">
                  <img
                    src="/profile-media/icons/github.png"
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute left-2.5 size-4.5 object-contain dark:hidden"
                  />
                  <img
                    src="/profile-media/icons/github-dark.png"
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute left-2.5 hidden size-4.5 object-contain dark:block"
                  />
                  <Input
                    id="profile-github"
                    value={draft.githubUrl}
                    onChange={(e) => updateField("githubUrl", e.target.value)}
                    placeholder="github.com/username"
                    className={`${STUDIO_INPUT_CLASS} pr-9 pl-9`}
                  />
                  {githubHref && (
                    <a
                      href={githubHref}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Open GitHub URL"
                      className="absolute right-2.5 rounded-md p-1 text-xs leading-none font-semibold text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <span aria-hidden="true">↗</span>
                    </a>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="profile-portfolio" className="text-xs font-medium">
                  Portfolio URL
                </Label>
                <div className="relative flex items-center">
                  <img
                    src="/profile-media/icons/website.png"
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute left-2.5 size-4.5 object-contain"
                  />
                  <Input
                    id="profile-portfolio"
                    value={draft.portfolioUrl}
                    onChange={(e) =>
                      updateField("portfolioUrl", e.target.value)
                    }
                    placeholder="yourportfolio.dev"
                    className={`${STUDIO_INPUT_CLASS} pr-9 pl-9`}
                  />
                  {portfolioHref && (
                    <a
                      href={portfolioHref}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Open Portfolio URL"
                      className="absolute right-2.5 rounded-md p-1 text-xs leading-none font-semibold text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <span aria-hidden="true">↗</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ================================================================= */}
      {/* 5. SKILLS, LANGUAGES & CERTIFICATIONS (BENTO STUDIO)              */}
      {/* ================================================================= */}
      {showSection("skills") && (
        <section className={`${SURFACE_CARD_CLASS} space-y-5 p-5 sm:p-6`}>
          <SectionHeader
            iconName="skills"
            title="Skills, Languages & Certifications"
            description="Press Enter or comma to add tags quickly. Click any tag's × to remove."
          />

          <div className="rounded-2xl border border-black/[0.06] bg-black/[0.015] p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#0b0d14]">
            <ChipEditor
              id="profile-skills-input"
              label="Core Skills"
              placeholder="e.g. TypeScript, React, Distributed Systems..."
              items={draft.skills}
              onChange={(next) => updateField("skills", next)}
              suggestions={SUGGESTED_SKILLS}
              emptyLabel="No skills added yet."
              iconName="skills"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-black/[0.06] bg-black/[0.015] p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#0d1018]">
              <ChipEditor
                id="profile-languages-input"
                label="Languages"
                placeholder="e.g. English, Spanish, German..."
                items={draft.languages}
                onChange={(next) => updateField("languages", next)}
                suggestions={SUGGESTED_LANGUAGES}
                emptyLabel="No languages listed yet."
                iconName="languages"
              />
            </div>

            <div className="rounded-2xl border border-black/[0.06] bg-black/[0.015] p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#0d1018]">
              <ChipEditor
                id="profile-certifications-input"
                label="Certifications"
                placeholder="e.g. AWS Solutions Architect, CKA..."
                items={draft.certifications}
                onChange={(next) => updateField("certifications", next)}
                emptyLabel="No certifications listed yet."
                iconName="certificate"
              />
            </div>
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* 6. WORK EXPERIENCE                                                */}
      {/* ================================================================= */}
      {showSection("experience") && (
        <section className={`${SURFACE_CARD_CLASS} space-y-5 p-5 sm:p-6`}>
          <SectionHeader
            iconName="briefcase"
            title="Work Experience"
            description="Add roles and measurable impact bullets."
            action={
              <Button
                type="button"
                variant="ghost"
                onClick={addExperience}
                className={`h-9 px-3.5 text-xs font-semibold ${SECONDARY_BTN_CLASS}`}
              >
                <AppIcon name="plus" size={14} />
                Add Role
              </Button>
            }
          />

          {draft.experiences.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-black/[0.12] px-4 py-10 text-center dark:border-white/[0.10] dark:bg-[#0d1018]/60">
              <AppIcon name="briefcase" size={28} />
              <p className="text-sm font-medium text-foreground">
                No work experience added yet
              </p>
              <p className="max-w-sm text-xs text-muted-foreground">
                Add your current or past roles with key achievements to
                strengthen resume generation and job matching.
              </p>
              <Button
                type="button"
                variant="ghost"
                onClick={addExperience}
                className={`h-9 px-4 text-xs font-semibold ${SECONDARY_BTN_CLASS}`}
              >
                <AppIcon name="plus" size={14} />
                Add First Role
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {draft.experiences.map((exp, index) => (
                <div
                  key={exp.id}
                  className={`${SUB_CARD_CLASS} space-y-4 p-4 sm:p-5`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-muted-foreground">
                      Role {index + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => moveExperience(index, -1)}
                        aria-label="Move role up"
                        className="inline-flex size-7 items-center justify-center rounded-lg text-xs font-semibold text-muted-foreground transition-colors hover:bg-black/5 hover:text-foreground disabled:opacity-30 dark:hover:bg-white/10"
                      >
                        <span aria-hidden="true">↑</span>
                      </button>
                      <button
                        type="button"
                        disabled={index === draft.experiences.length - 1}
                        onClick={() => moveExperience(index, 1)}
                        aria-label="Move role down"
                        className="inline-flex size-7 items-center justify-center rounded-lg text-xs font-semibold text-muted-foreground transition-colors hover:bg-black/5 hover:text-foreground disabled:opacity-30 dark:hover:bg-white/10"
                      >
                        <span aria-hidden="true">↓</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeExperience(exp.id)}
                        aria-label="Remove role"
                        className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                      >
                        <AppIcon name="trash" size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">
                        Job Title
                      </Label>
                      <Input
                        value={exp.role}
                        onChange={(e) =>
                          updateExperience(exp.id, { role: e.target.value })
                        }
                        placeholder="Senior Software Engineer"
                        className={STUDIO_INPUT_CLASS}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">
                        Company
                      </Label>
                      <Input
                        value={exp.company}
                        onChange={(e) =>
                          updateExperience(exp.id, { company: e.target.value })
                        }
                        placeholder="Acme Corp"
                        className={STUDIO_INPUT_CLASS}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">
                        Duration
                      </Label>
                      <Input
                        value={exp.duration}
                        onChange={(e) =>
                          updateExperience(exp.id, { duration: e.target.value })
                        }
                        placeholder="Jan 2023 – Present"
                        className={STUDIO_INPUT_CLASS}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">
                        Location
                      </Label>
                      <Input
                        value={exp.location}
                        onChange={(e) =>
                          updateExperience(exp.id, { location: e.target.value })
                        }
                        placeholder="Remote / New York, NY"
                        className={STUDIO_INPUT_CLASS}
                      />
                    </div>
                  </div>

                  {/* Bullet Highlights */}
                  <div className="space-y-2.5 pt-1">
                    <Label className="text-xs font-medium text-muted-foreground">
                      Key Highlights
                    </Label>
                    <div className="space-y-2">
                      {exp.highlights.map((bullet, bIdx) => (
                        <div
                          key={`${exp.id}-bullet-${bIdx}`}
                          className="flex items-center gap-2"
                        >
                          <span className="text-xs text-muted-foreground">•</span>
                          <Input
                            value={bullet}
                            onChange={(e) =>
                              updateExperienceBullet(
                                exp.id,
                                bIdx,
                                e.target.value
                              )
                            }
                            placeholder="Reduced p95 latency by 42% by redesigning the caching pipeline..."
                            className={STUDIO_INPUT_CLASS}
                          />
                          <button
                            type="button"
                            onClick={() => removeExperienceBullet(exp.id, bIdx)}
                            aria-label="Remove highlight"
                            className="inline-flex size-7 items-center justify-center rounded-lg text-sm leading-none text-muted-foreground transition-colors hover:bg-black/5 hover:text-destructive dark:hover:bg-white/10"
                          >
                            <span aria-hidden="true">×</span>
                          </button>
                        </div>
                      ))}

                      <div className="flex items-center gap-2 pt-1">
                        <Input
                          value={newBulletDrafts[exp.id] ?? ""}
                          onChange={(e) =>
                            setNewBulletDrafts((prev) => ({
                              ...prev,
                              [exp.id]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              if ((newBulletDrafts[exp.id] ?? "").trim()) {
                                appendExperienceBullet(exp.id);
                              }
                            }
                          }}
                          placeholder="Add a new achievement bullet and press Enter..."
                          className={STUDIO_INPUT_CLASS}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => appendExperienceBullet(exp.id)}
                          className={`h-10 shrink-0 px-3.5 text-xs font-semibold ${SECONDARY_BTN_CLASS}`}
                        >
                          <AppIcon name="plus" size={14} />
                          Bullet
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ================================================================= */}
      {/* 7. PROJECTS & EDUCATION                                           */}
      {/* ================================================================= */}
      {showSection("projects-education") && (
        <div className="space-y-6">
          {/* Projects */}
          <section className={`${SURFACE_CARD_CLASS} space-y-5 p-5 sm:p-6`}>
            <SectionHeader
              iconName="projects"
              title="Projects"
              description="Highlight notable shipped products, open-source work, or case studies."
              action={
                <Button
                  type="button"
                  variant="ghost"
                  onClick={addProject}
                  className={`h-9 px-3.5 text-xs font-semibold ${SECONDARY_BTN_CLASS}`}
                >
                  <AppIcon name="plus" size={14} />
                  Add Project
                </Button>
              }
            />

            {draft.projects.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-black/[0.12] px-4 py-8 text-center dark:border-white/[0.10] dark:bg-[#0d1018]/60">
                <AppIcon name="projects" size={28} />
                <p className="text-sm font-medium text-foreground">
                  No projects added yet
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={addProject}
                  className={`h-9 px-4 text-xs font-semibold ${SECONDARY_BTN_CLASS}`}
                >
                  <AppIcon name="plus" size={14} />
                  Add First Project
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {draft.projects.map((proj, index) => (
                  <div
                    key={proj.id}
                    className={`${SUB_CARD_CLASS} space-y-3.5 p-4 sm:p-5`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-muted-foreground">
                        Project {index + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => moveProject(index, -1)}
                          aria-label="Move project up"
                          className="inline-flex size-7 items-center justify-center rounded-lg text-xs font-semibold text-muted-foreground transition-colors hover:bg-black/5 hover:text-foreground disabled:opacity-30 dark:hover:bg-white/10"
                        >
                          <span aria-hidden="true">↑</span>
                        </button>
                        <button
                          type="button"
                          disabled={index === draft.projects.length - 1}
                          onClick={() => moveProject(index, 1)}
                          aria-label="Move project down"
                          className="inline-flex size-7 items-center justify-center rounded-lg text-xs font-semibold text-muted-foreground transition-colors hover:bg-black/5 hover:text-foreground disabled:opacity-30 dark:hover:bg-white/10"
                        >
                          <span aria-hidden="true">↓</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => removeProject(proj.id)}
                          aria-label="Remove project"
                          className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                        >
                          <AppIcon name="trash" size={15} />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">
                          Project Name
                        </Label>
                        <Input
                          value={proj.name}
                          onChange={(e) =>
                            updateProject(proj.id, { name: e.target.value })
                          }
                          placeholder="Realtime Design System"
                          className={STUDIO_INPUT_CLASS}
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">
                          Tech Stack
                        </Label>
                        <Input
                          value={proj.techStack}
                          onChange={(e) =>
                            updateProject(proj.id, {
                              techStack: e.target.value,
                            })
                          }
                          placeholder="Next.js, TypeScript, Postgres"
                          className={STUDIO_INPUT_CLASS}
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">
                          Link (Optional)
                        </Label>
                        <Input
                          value={proj.link ?? ""}
                          onChange={(e) =>
                            updateProject(proj.id, { link: e.target.value })
                          }
                          placeholder="https://github.com/..."
                          className={STUDIO_INPUT_CLASS}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">
                        Description
                      </Label>
                      <Textarea
                        rows={2}
                        value={proj.description}
                        onChange={(e) =>
                          updateProject(proj.id, {
                            description: e.target.value,
                          })
                        }
                        placeholder="What you built, the technical challenge, and measurable outcome..."
                        className={STUDIO_TEXTAREA_CLASS}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Education */}
          <section className={`${SURFACE_CARD_CLASS} space-y-5 p-5 sm:p-6`}>
            <SectionHeader
              iconName="education"
              title="Education"
              description="Degrees, bootcamps, or academic credentials."
              action={
                <Button
                  type="button"
                  variant="ghost"
                  onClick={addEducation}
                  className={`h-9 px-3.5 text-xs font-semibold ${SECONDARY_BTN_CLASS}`}
                >
                  <AppIcon name="plus" size={14} />
                  Add Education
                </Button>
              }
            />

            {draft.education.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-black/[0.12] px-4 py-8 text-center dark:border-white/[0.10] dark:bg-[#0d1018]/60">
                <AppIcon name="education" size={28} />
                <p className="text-sm font-medium text-foreground">
                  No education added yet
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={addEducation}
                  className={`h-9 px-4 text-xs font-semibold ${SECONDARY_BTN_CLASS}`}
                >
                  <AppIcon name="plus" size={14} />
                  Add Education
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {draft.education.map((edu, index) => (
                  <div
                    key={edu.id}
                    className={`${SUB_CARD_CLASS} space-y-3.5 p-4 sm:p-5`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-muted-foreground">
                        Education {index + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeEducation(edu.id)}
                        aria-label="Remove education"
                        className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                      >
                        <AppIcon name="trash" size={15} />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">
                          Degree / Program
                        </Label>
                        <Input
                          value={edu.degree}
                          onChange={(e) =>
                            updateEducation(edu.id, { degree: e.target.value })
                          }
                          placeholder="B.S. Computer Science"
                          className={STUDIO_INPUT_CLASS}
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">
                          Institution
                        </Label>
                        <Input
                          value={edu.institution}
                          onChange={(e) =>
                            updateEducation(edu.id, {
                              institution: e.target.value,
                            })
                          }
                          placeholder="University of California"
                          className={STUDIO_INPUT_CLASS}
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">
                          Year
                        </Label>
                        <Input
                          value={edu.year}
                          onChange={(e) =>
                            updateEducation(edu.id, { year: e.target.value })
                          }
                          placeholder="2019 – 2023"
                          className={STUDIO_INPUT_CLASS}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">
                        Honors / Relevant Coursework (Optional)
                      </Label>
                      <Input
                        value={edu.details ?? ""}
                        onChange={(e) =>
                          updateEducation(edu.id, { details: e.target.value })
                        }
                        placeholder="Magna Cum Laude, Distributed Systems, Machine Learning"
                        className={STUDIO_INPUT_CLASS}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================================================================= */}
      {/* 8. BOTTOM SAVE & RESET BAR                                        */}
      {/* ================================================================= */}
      <footer
        className={`${SURFACE_CARD_CLASS} flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5`}
      >
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          {lastSavedText ? (
            <span>Last saved at {lastSavedText}</span>
          ) : (
            <span>Changes are stored locally in your workspace</span>
          )}

          {hasUnsavedChanges && (
            <button
              type="button"
              onClick={handleDiscardChanges}
              className="font-medium text-foreground underline underline-offset-2 hover:opacity-80"
            >
              Discard edits
            </button>
          )}

          {!confirmingReset ? (
            <button
              type="button"
              onClick={() => setConfirmingReset(true)}
              className="inline-flex items-center gap-1.5 font-medium text-muted-foreground transition-colors hover:text-destructive"
            >
              <AppIcon name="refresh" size={14} />
              Reset Profile
            </button>
          ) : (
            <span className="inline-flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-2.5 py-1 text-destructive">
              <span>Clear all profile data?</span>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="font-semibold underline underline-offset-2"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="opacity-75 hover:opacity-100"
              >
                Cancel
              </button>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => syncProfileToResume(false)}
            className={`h-9 px-3.5 text-xs font-semibold ${SECONDARY_BTN_CLASS}`}
          >
            <AppIcon name="refresh" size={16} />
            Sync to Resume Builder
          </Button>

          <Button
            type="button"
            onClick={handleSaveProfile}
            className={`h-9 px-4 text-xs font-semibold ${PRIMARY_BTN_CLASS}`}
          >
            {saveFlash ? (
              <>
                <AppIcon name="check" size={16} />
                Saved ✓
              </>
            ) : (
              <>
                <AppIcon name="save" size={16} />
                Save Changes
              </>
            )}
          </Button>
        </div>
      </footer>
    </div>
  );
}
