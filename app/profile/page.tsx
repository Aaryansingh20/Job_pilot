"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Award,
  Bot,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  ExternalLink,
  FileCheck2,
  FileText,
  FolderGit2,
  Globe,
  GraduationCap,
  Languages,
  Loader2,
  Mail,
  MapPin,
  MessageSquareQuote,
  Phone,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Target,
  Trash2,
  Upload,
  UserRound,
  Wand2,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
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
// Design System Tokens (solid dark-mode palette, zero backdrop-blur)
// ---------------------------------------------------------------------------
const OUTER_PANEL_CLASS =
  "rounded-2xl border border-black/[0.09] bg-white/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_42px_-20px_rgba(11,14,13,0.10)] dark:border-white/[0.08] dark:bg-[#111216] dark:shadow-[0_18px_42px_-20px_rgba(0,0,0,0.65)]";

const INNER_CARD_CLASS =
  "rounded-xl border border-black/[0.08] bg-white transition-colors duration-200 hover:border-black/[0.15] dark:border-white/[0.08] dark:bg-[#171920] dark:hover:border-white/[0.18]";

const SOLID_INPUT_CLASS =
  "h-10 rounded-xl border border-black/[0.09] bg-white px-3 text-sm text-foreground shadow-none transition-colors duration-200 placeholder:text-muted-foreground/75 hover:border-black/[0.18] focus-visible:border-[var(--accent,var(--primary))]/60 focus-visible:ring-2 focus-visible:ring-[var(--accent,var(--primary))]/25 dark:border-white/[0.08] dark:bg-[#171920] dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]";

const SOLID_TEXTAREA_CLASS =
  "rounded-xl border border-black/[0.09] bg-white px-3 py-2.5 text-sm text-foreground shadow-none transition-colors duration-200 placeholder:text-muted-foreground/75 hover:border-black/[0.18] focus-visible:border-[var(--accent,var(--primary))]/60 focus-visible:ring-2 focus-visible:ring-[var(--accent,var(--primary))]/25 dark:border-white/[0.08] dark:bg-[#171920] dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]";

const SOLID_SELECT_CLASS =
  "h-10 w-full cursor-pointer rounded-xl border border-black/[0.09] bg-white px-3 text-sm text-foreground outline-none transition-colors duration-200 hover:border-black/[0.18] focus-visible:border-[var(--accent,var(--primary))]/60 focus-visible:ring-2 focus-visible:ring-[var(--accent,var(--primary))]/25 dark:border-white/[0.08] dark:bg-[#171920] dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b] dark:[color-scheme:dark]";

const SOLID_CONTROL_BTN_CLASS =
  "rounded-full border border-black/[0.09] bg-white text-foreground transition-[background-color,border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-black/[0.18] hover:bg-neutral-50 dark:border-white/[0.08] dark:bg-[#171920] dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]";

const SOLID_CHIP_CLASS =
  "inline-flex items-center gap-1.5 rounded-full border border-black/[0.09] bg-white px-3 py-1 text-xs font-medium text-foreground transition-colors duration-200 hover:border-black/[0.18] dark:border-white/[0.08] dark:bg-[#171920] dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]";

const PRIMARY_SHIMMER_BTN_CLASS =
  "group relative overflow-hidden rounded-full bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_24px_-6px_color-mix(in_srgb,var(--accent,var(--primary))_60%,transparent)] transition-[background-color,border-color,box-shadow,transform,opacity] duration-200 hover:-translate-y-0.5 hover:bg-[var(--accent,var(--primary))] hover:shadow-[0_0_32px_-4px_color-mix(in_srgb,var(--accent,var(--primary))_80%,transparent)]";

const SCROLL_CONTAINER_CLASS =
  "overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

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

const ACCEPTED_FILE_EXTENSIONS = ".pdf,.png,.jpg,.jpeg,.webp,.txt,.md";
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
  | "summary-skills"
  | "experience"
  | "projects"
  | "education-extras";

type PillarId =
  | "basics"
  | "summary"
  | "skills"
  | "experience"
  | "projects"
  | "education";

type PillarStatus = {
  id: PillarId;
  label: string;
  sectionId: Exclude<EditorSectionId, "all">;
  points: number;
  maxPoints: number;
  complete: boolean;
  hint: string;
};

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
// Inline Brand Icons (lucide-react v1 removed brand icons)
// ---------------------------------------------------------------------------
function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65S8.93 17.38 9 18v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  );
}

function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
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

// ---------------------------------------------------------------------------
// Pure Helpers
// ---------------------------------------------------------------------------
function makeClientId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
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

function formatShortUrlLabel(raw: string): string {
  const safe = safeExternalUrl(raw);
  if (!safe) return raw;
  try {
    const u = new URL(safe);
    const host = u.hostname.replace(/^www\./, "");
    const path = u.pathname === "/" ? "" : u.pathname.replace(/\/$/, "");
    return `${host}${path}`.slice(0, 32);
  } catch {
    return raw;
  }
}

function formatUpdatedTimestamp(iso: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function computeCompleteness(profile: UserProfile): {
  score: number;
  pillars: PillarStatus[];
} {
  let basicsPoints = 0;
  if (profile.fullName.trim()) basicsPoints += 6;
  if (profile.email.trim()) basicsPoints += 4;
  if (profile.headline.trim() || profile.targetRole.trim()) basicsPoints += 6;
  if (
    profile.location.trim() ||
    profile.linkedinUrl.trim() ||
    profile.githubUrl.trim() ||
    profile.portfolioUrl.trim()
  ) {
    basicsPoints += 4;
  }

  const summaryLen = profile.summary.trim().length;
  const summaryPoints = summaryLen >= 30 ? 15 : summaryLen > 0 ? 8 : 0;

  const cleanSkillsCount = profile.skills.filter((s) => s.trim()).length;
  const skillsPoints = Math.min(20, Math.round((cleanSkillsCount / 5) * 20));

  const validExpCount = profile.experiences.filter(
    (e) => e.role.trim() || e.company.trim()
  ).length;
  const expPoints = validExpCount > 0 ? 20 : 0;

  const validProjCount = profile.projects.filter(
    (p) => p.name.trim() || p.description.trim()
  ).length;
  const projPoints = validProjCount > 0 ? 15 : 0;

  const validEduCount = profile.education.filter(
    (e) => e.degree.trim() || e.institution.trim()
  ).length;
  const eduPoints = validEduCount > 0 ? 10 : 0;

  const pillars: PillarStatus[] = [
    {
      id: "basics",
      label: "Basics",
      sectionId: "basics",
      points: basicsPoints,
      maxPoints: 20,
      complete: basicsPoints >= 16,
      hint: "Add name, email, headline & target role",
    },
    {
      id: "summary",
      label: "Summary",
      sectionId: "summary-skills",
      points: summaryPoints,
      maxPoints: 15,
      complete: summaryPoints === 15,
      hint: "Write a 2–3 sentence career summary",
    },
    {
      id: "skills",
      label: "Skills",
      sectionId: "summary-skills",
      points: skillsPoints,
      maxPoints: 20,
      complete: cleanSkillsCount >= 5,
      hint:
        cleanSkillsCount === 0
          ? "Add at least 5 core skills"
          : `Add ${Math.max(1, 5 - cleanSkillsCount)} more skill${5 - cleanSkillsCount === 1 ? "" : "s"}`,
    },
    {
      id: "experience",
      label: "Experience",
      sectionId: "experience",
      points: expPoints,
      maxPoints: 20,
      complete: validExpCount > 0,
      hint: "Add at least 1 work experience role",
    },
    {
      id: "projects",
      label: "Projects",
      sectionId: "projects",
      points: projPoints,
      maxPoints: 15,
      complete: validProjCount > 0,
      hint: "Showcase a notable project & stack",
    },
    {
      id: "education",
      label: "Education",
      sectionId: "education-extras",
      points: eduPoints,
      maxPoints: 10,
      complete: validEduCount > 0,
      hint: "Add your degree or academic background",
    },
  ];

  const score = Math.min(
    100,
    pillars.reduce((acc, item) => acc + item.points, 0)
  );
  return { score, pillars };
}

function serializeComparableProfile(profile: UserProfile): string {
  const { updatedAt: _ignore, ...comparable } = profile;
  void _ignore;
  return JSON.stringify(comparable);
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
  icon,
}: {
  id: string;
  label: string;
  placeholder: string;
  items: string[];
  onChange: (next: string[]) => void;
  suggestions?: string[];
  emptyLabel?: string;
  icon?: React.ReactNode;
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
    } else if (
      e.key === "Backspace" &&
      !inputValue &&
      items.length > 0
    ) {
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
          {icon}
          <span>{label}</span>
          <span className="rounded-full border border-black/[0.08] bg-white px-2 py-0.5 text-[11px] font-medium text-foreground dark:border-white/[0.08] dark:bg-[#171920]">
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
          className={SOLID_INPUT_CLASS}
        />
        <Button
          type="button"
          onClick={handleAddClick}
          disabled={!inputValue.trim()}
          className={`h-10 shrink-0 px-4 text-xs font-semibold ${SOLID_CONTROL_BTN_CLASS}`}
          variant="ghost"
        >
          <Plus className="size-3.5" />
          Add
        </Button>
      </div>

      {items.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {items.map((item, index) => (
            <span key={`${item}-${index}`} className={SOLID_CHIP_CLASS}>
              <span>{item}</span>
              <button
                type="button"
                onClick={() => handleRemove(index)}
                aria-label={`Remove ${item}`}
                className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-black/10 hover:text-foreground dark:hover:bg-white/15"
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      ) : (
        emptyLabel && (
          <p className="text-xs text-muted-foreground">{emptyLabel}</p>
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
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-black/[0.15] bg-white px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors duration-200 hover:border-[var(--accent,var(--primary))]/60 hover:text-foreground dark:border-white/[0.14] dark:bg-[#171920] dark:hover:border-white/[0.28] dark:hover:bg-[#1e212b]"
              >
                <Plus className="size-3" />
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
// Main Page Component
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
  const [editedDraft, setEditedDraft] = React.useState<UserProfile | null>(null);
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

  // Section navigation & highlight pulse
  const [activeSection, setActiveSection] =
    React.useState<EditorSectionId>("all");
  const [highlightedSection, setHighlightedSection] = React.useState<
    Exclude<EditorSectionId, "all"> | null
  >(null);

  // AI Resume Auto-Fill Studio state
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

  // Section refs for smooth jump-to-section
  const importerCardRef = React.useRef<HTMLDivElement | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const sectionRefs = React.useRef<
    Record<Exclude<EditorSectionId, "all">, HTMLElement | null>
  >({
    basics: null,
    "summary-skills": null,
    experience: null,
    projects: null,
    "education-extras": null,
  });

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

  // Derived completeness across 6 pillars
  const { score: completenessScore, pillars } = React.useMemo(
    () => computeCompleteness(draft),
    [draft]
  );

  // Keep importer expanded by default when profile is still mostly empty
  const isImporterOpen = importerOpenOverride ?? completenessScore < 50;

  const missingPillars = React.useMemo(
    () => pillars.filter((p) => !p.complete),
    [pillars]
  );

  const initials = React.useMemo(
    () => getInitials(draft.fullName),
    [draft.fullName]
  );

  const summaryWordCount = React.useMemo(
    () => countWords(draft.summary),
    [draft.summary]
  );

  // Clean draft mutator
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
  const handleSyncToResumeBuilder = React.useCallback(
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

  // Jump / focus to section
  const focusSection = React.useCallback(
    (target: Exclude<EditorSectionId, "all">) => {
      if (activeSection !== "all" && activeSection !== target) {
        setActiveSection(target);
      }
      setHighlightedSection(target);
      window.setTimeout(() => {
        sectionRefs.current[target]?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 40);
      window.setTimeout(() => {
        setHighlightedSection((curr) => (curr === target ? null : curr));
      }, 1500);
    },
    [activeSection]
  );

  const handleJumpToImporter = () => {
    setImporterOpenOverride(true);
    window.setTimeout(() => {
      importerCardRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 50);
  };

  // File validation & selection
  const acceptFile = (file: File | null | undefined) => {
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
    acceptFile(dropped);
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

      // Persist immediately & sync local editable state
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

  // Safe external profile links for Preview Card
  const githubHref = safeExternalUrl(draft.githubUrl);
  const linkedinHref = safeExternalUrl(draft.linkedinUrl);
  const portfolioHref = safeExternalUrl(draft.portfolioUrl);

  const jobsSearchHref = draft.targetRole.trim()
    ? `/jobs?q=${encodeURIComponent(draft.targetRole.trim())}`
    : "/jobs";

  const showSection = (id: Exclude<EditorSectionId, "all">) =>
    activeSection === "all" || activeSection === id;

  const sectionTabs: Array<{
    id: EditorSectionId;
    label: string;
    count?: number;
  }> = [
    { id: "all", label: "All Sections" },
    { id: "basics", label: "Basics" },
    {
      id: "summary-skills",
      label: "Summary & Skills",
      count: draft.skills.length || undefined,
    },
    {
      id: "experience",
      label: "Experience",
      count: draft.experiences.length || undefined,
    },
    {
      id: "projects",
      label: "Projects",
      count: draft.projects.length || undefined,
    },
    {
      id: "education-extras",
      label: "Education & Extras",
      count:
        draft.education.length +
          draft.certifications.length +
          draft.languages.length || undefined,
    },
  ];

  const lastSavedText = formatUpdatedTimestamp(userProfile.updatedAt);

  return (
    <div className="flex w-full min-w-0 flex-col gap-5 pb-12">
      {/* ================================================================= */}
      {/* 1. PROFILE HERO BANNER & COMPLETENESS METER                       */}
      {/* ================================================================= */}
      <section className={`${OUTER_PANEL_CLASS} relative overflow-hidden p-5 sm:p-6`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full opacity-25"
          style={{
            background:
              "radial-gradient(circle, color-mix(in srgb, var(--accent, var(--primary)) 45%, transparent) 0%, transparent 70%)",
          }}
        />

        <div className="relative flex flex-col gap-5">
          {/* Top Row: Avatar + Identity + Quick Actions */}
          <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex min-w-0 items-start gap-4 sm:items-center">
              {/* Large initials avatar with subtle --accent glow ring */}
              <div
                className="flex size-16 shrink-0 items-center justify-center rounded-2xl border border-black/[0.09] bg-white text-xl font-bold tracking-tight text-foreground ring-2 ring-[var(--accent,var(--primary))]/35 sm:size-20 sm:text-2xl dark:border-white/[0.12] dark:bg-[#171920]"
                style={{
                  boxShadow:
                    "0 0 28px -6px color-mix(in srgb, var(--accent, var(--primary)) 65%, transparent)",
                }}
              >
                {initials ? (
                  <span>{initials}</span>
                ) : (
                  <UserRound className="size-8 text-muted-foreground" />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                    {draft.fullName.trim() || "Your Career Profile"}
                  </h1>
                  {completenessScore === 100 && (
                    <Badge
                      variant="outline"
                      className="rounded-full border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400"
                    >
                      <CheckCircle2 className="mr-1 size-3" />
                      Recruiter Ready
                    </Badge>
                  )}
                </div>

                <p className="line-clamp-2 text-sm text-muted-foreground">
                  {draft.headline.trim() ||
                    "Import your resume with AI or fill in your details below to power Resume Builder, Job Fit, and Interview Prep."}
                </p>

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {draft.targetRole.trim() && (
                    <span className={SOLID_CHIP_CLASS}>
                      <Target className="size-3 text-muted-foreground" />
                      {draft.targetRole.trim()}
                    </span>
                  )}
                  <span className={SOLID_CHIP_CLASS}>
                    <BriefcaseBusiness className="size-3 text-muted-foreground" />
                    {draft.experienceLevel}
                  </span>
                  <span className={SOLID_CHIP_CLASS}>
                    <Globe className="size-3 text-muted-foreground" />
                    {draft.workPreference}
                  </span>
                  {draft.location.trim() && (
                    <span className={SOLID_CHIP_CLASS}>
                      <MapPin className="size-3 text-muted-foreground" />
                      {draft.location.trim()}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Hero Quick Actions */}
            <div className="flex flex-wrap items-center gap-2.5 xl:shrink-0 xl:justify-end">
              <Button
                type="button"
                onClick={handleJumpToImporter}
                className={`h-9 px-4 text-xs font-semibold ${PRIMARY_SHIMMER_BTN_CLASS}`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[340%] motion-reduce:hidden"
                />
                <Wand2 className="relative z-10 size-3.5" />
                <span className="relative z-10">Import from Resume (AI)</span>
              </Button>

              <Button
                type="button"
                variant="ghost"
                onClick={() => handleSyncToResumeBuilder(false)}
                className={`h-9 px-4 text-xs font-semibold ${SOLID_CONTROL_BTN_CLASS}`}
              >
                <FileCheck2 className="size-3.5 text-muted-foreground" />
                Sync to Resume Builder
              </Button>

              <Button
                variant="ghost"
                nativeButton={false}
                render={<Link href="/ai" />}
                className={`h-9 px-4 text-xs font-semibold ${SOLID_CONTROL_BTN_CLASS}`}
              >
                <Bot className="size-3.5 text-muted-foreground" />
                Ask AI Copilot
              </Button>
            </div>
          </div>

          {/* Sync Feedback Banner */}
          {syncNotice && (
            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm ${
                syncNotice.type === "success"
                  ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
              }`}
            >
              <div className="flex items-center gap-2">
                {syncNotice.type === "success" ? (
                  <CheckCircle2 className="size-4 shrink-0" />
                ) : (
                  <AlertCircle className="size-4 shrink-0" />
                )}
                <span className="font-medium">{syncNotice.message}</span>
              </div>
              <div className="flex items-center gap-2">
                {syncNotice.type === "success" && (
                  <Link
                    href="/resume-builder"
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-white px-3 py-1 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 dark:bg-[#171920] dark:text-emerald-300 dark:hover:bg-[#1e212b]"
                  >
                    Open Resume Builder
                    <ArrowRight className="size-3" />
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setSyncNotice(null)}
                  aria-label="Dismiss notification"
                  className="rounded-full p-1 opacity-75 transition-opacity hover:opacity-100"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Profile Completeness Meter across 6 pillars */}
          <div className={`${INNER_CARD_CLASS} p-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-muted-foreground" />
                <span className="text-xs font-semibold tracking-wide text-foreground uppercase">
                  Profile Completeness
                </span>
                <span className="text-xs text-muted-foreground">
                  ({pillars.filter((p) => p.complete).length} of {pillars.length}{" "}
                  pillars complete)
                </span>
              </div>
              <span className="font-mono text-sm font-bold text-foreground">
                {completenessScore}%
              </span>
            </div>

            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.08]">
              <div
                className="h-full rounded-full bg-[var(--accent,var(--primary))] transition-[width] duration-500 ease-out"
                style={{ width: `${completenessScore}%` }}
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {pillars.map((pillar) => (
                <button
                  key={pillar.id}
                  type="button"
                  onClick={() => focusSection(pillar.sectionId)}
                  title={pillar.complete ? `${pillar.label} complete` : pillar.hint}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-200 ${
                    pillar.complete
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:border-emerald-500/50 dark:text-emerald-300"
                      : "border-black/[0.09] bg-white text-muted-foreground hover:border-black/[0.18] hover:text-foreground dark:border-white/[0.08] dark:bg-[#111216] dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]"
                  }`}
                >
                  {pillar.complete ? (
                    <CheckCircle2 className="size-3 text-emerald-500" />
                  ) : (
                    <span className="size-1.5 rounded-full bg-muted-foreground/60" />
                  )}
                  <span>{pillar.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 2. AI RESUME AUTO-FILL STUDIO CARD                                */}
      {/* ================================================================= */}
      <section
        ref={importerCardRef}
        className={`${OUTER_PANEL_CLASS} scroll-mt-20 overflow-hidden`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-black/[0.08] bg-white dark:border-white/[0.08] dark:bg-[#171920]">
              <Wand2 className="size-4 text-foreground" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-foreground sm:text-base">
                  AI Resume Auto-Fill Studio
                </h2>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920]">
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  {remainingDay !== null
                    ? `${remainingDay} AI calls left today`
                    : `${activeProviderConfig.shortLabel} Free Tier`}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Upload a PDF, image, or text resume — or paste raw text — to
                extract and fill every profile section automatically.
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setImporterOpenOverride(!isImporterOpen)}
            className={`h-8 px-3 text-xs font-medium ${SOLID_CONTROL_BTN_CLASS}`}
          >
            {isImporterOpen ? (
              <>
                Collapse
                <ChevronUp className="size-3.5" />
              </>
            ) : (
              <>
                Expand Importer
                <ChevronDown className="size-3.5" />
              </>
            )}
          </Button>
        </div>

        {isImporterOpen && (
          <div className="space-y-4 border-t border-black/[0.07] px-5 py-5 sm:px-6 dark:border-white/[0.07]">
            {/* Mode Switcher + Provider & Model Selectors */}
            <div className="grid gap-3 lg:grid-cols-12">
              {/* Upload vs Paste toggle */}
              <div className="flex items-center gap-1.5 rounded-xl border border-black/[0.08] bg-white p-1 lg:col-span-5 dark:border-white/[0.08] dark:bg-[#171920]">
                <button
                  type="button"
                  onClick={() => {
                    setImportMode("file");
                    setImportError(null);
                  }}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                    importMode === "file"
                      ? "bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))]"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Upload className="size-3.5" />
                  Upload File
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImportMode("paste");
                    setImportError(null);
                  }}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                    importMode === "paste"
                      ? "bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))]"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <ClipboardPaste className="size-3.5" />
                  Paste Resume Text
                </button>
              </div>

              {/* Provider Selector */}
              <div className="lg:col-span-3">
                <label htmlFor="profile-ai-provider" className="sr-only">
                  AI Provider
                </label>
                <select
                  id="profile-ai-provider"
                  value={activeProvider}
                  onChange={(e) => {
                    const nextProvider = e.target.value as ProviderId;
                    setProviderOverride(nextProvider);
                    setModelOverride(getDefaultModelForProvider(nextProvider));
                  }}
                  className={SOLID_SELECT_CLASS}
                >
                  {AI_PROVIDERS.map((provider) => (
                    <option key={provider.id} value={provider.id}>
                      {provider.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Model Selector */}
              <div className="lg:col-span-4">
                <label htmlFor="profile-ai-model" className="sr-only">
                  AI Model
                </label>
                <select
                  id="profile-ai-model"
                  value={activeModel}
                  onChange={(e) => setModelOverride(e.target.value)}
                  className={SOLID_SELECT_CLASS}
                >
                  {activeProviderConfig.models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label} ({m.tier})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* File Dropzone OR Paste Textarea */}
            {importMode === "file" ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                }}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-4 py-7 text-center transition-colors duration-200 ${
                  isDragging
                    ? "border-[var(--accent,var(--primary))] bg-neutral-50 dark:bg-[#1e212b]"
                    : "border-black/[0.12] bg-white hover:border-black/[0.24] dark:border-white/[0.12] dark:bg-[#171920] dark:hover:border-white/[0.24] dark:hover:bg-[#1e212b]"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_FILE_EXTENSIONS}
                  className="hidden"
                  onChange={(e) => {
                    acceptFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />

                {selectedFile ? (
                  <div className="flex w-full max-w-lg items-center justify-between gap-3 rounded-xl border border-black/[0.09] bg-white px-4 py-3 text-left dark:border-white/[0.10] dark:bg-[#111216]">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] bg-neutral-50 dark:border-white/[0.08] dark:bg-[#171920]">
                        <FileText className="size-4 text-foreground" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {selectedFile.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatFileSize(selectedFile.size)} · Ready to extract
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedFile(null);
                      }}
                      aria-label="Remove selected file"
                      className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-black/5 hover:text-foreground dark:hover:bg-white/10"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex size-11 items-center justify-center rounded-xl border border-black/[0.08] bg-neutral-50 dark:border-white/[0.08] dark:bg-[#111216]">
                      <Upload className="size-5 text-muted-foreground" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-foreground">
                        Drop your resume here, or click to browse
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Supports PDF, PNG, JPG, WEBP, TXT, MD · Up to 8 MB ·
                        Extracts embedded PDF links automatically
                      </p>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor="paste-resume-textarea"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Paste your resume or LinkedIn profile text
                  </Label>
                  <div className="flex items-center gap-3">
                    {!pasteText.trim() && draft.rawResumeText.trim() && (
                      <button
                        type="button"
                        onClick={() => setPasteText(draft.rawResumeText)}
                        className="text-xs font-medium text-foreground underline underline-offset-4 hover:opacity-80"
                      >
                        Load saved raw resume
                      </button>
                    )}
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {pasteText.length.toLocaleString()} /{" "}
                      {MAX_PASTE_CHARS.toLocaleString()}
                    </span>
                  </div>
                </div>
                <Textarea
                  id="paste-resume-textarea"
                  value={pasteText}
                  onChange={(e) =>
                    setPasteText(e.target.value.slice(0, MAX_PASTE_CHARS))
                  }
                  placeholder="Paste full resume text (contact details, summary, skills, work experience, projects, education)..."
                  className={`min-h-[150px] resize-y ${SOLID_TEXTAREA_CLASS}`}
                />
              </div>
            )}

            {/* Action Bar & Inline Status */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                Grounded AI extraction — never fabricates roles, dates, or
                credentials not in your resume.
              </p>

              <Button
                type="button"
                onClick={handleExtractWithAI}
                disabled={
                  isExtracting ||
                  (importMode === "file" ? !selectedFile : !pasteText.trim())
                }
                className={`h-10 px-5 text-xs font-semibold ${PRIMARY_SHIMMER_BTN_CLASS}`}
              >
                {isExtracting ? (
                  <>
                    <Loader2 className="relative z-10 size-4 animate-spin" />
                    <span className="relative z-10">
                      Extracting Profile with AI...
                    </span>
                  </>
                ) : (
                  <>
                    <Sparkles className="relative z-10 size-4" />
                    <span className="relative z-10">
                      Extract &amp; Fill Profile with AI
                    </span>
                  </>
                )}
              </Button>
            </div>

            {/* Inline Success Banner */}
            {importSuccess && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700 sm:text-sm dark:text-emerald-300">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="size-4 shrink-0" />
                  <span className="font-semibold">{importSuccess.summary}</span>
                </div>
                <span className="rounded-full border border-emerald-500/25 bg-white px-2.5 py-0.5 font-mono text-[11px] dark:bg-[#171920]">
                  {importSuccess.providerUsed} · {importSuccess.modelUsed}
                </span>
              </div>
            )}

            {/* Inline Error / 429 Rate Limit Banner */}
            {importError && (
              <div
                className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs sm:text-sm ${
                  importError.isRateLimit
                    ? "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                    : "border-destructive/35 bg-destructive/10 text-destructive"
                }`}
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <div className="space-y-0.5">
                  <p className="font-semibold">
                    {importError.isRateLimit
                      ? "AI Rate Limit Reached (429)"
                      : "Extraction Failed"}
                  </p>
                  <p className="opacity-90">
                    {importError.message}
                    {importError.retryAfterSeconds
                      ? ` Try again in ~${importError.retryAfterSeconds}s.`
                      : ""}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* ================================================================= */}
      {/* 3. 2-COLUMN STUDIO LAYOUT (8 COLS EDITOR + 4 COLS STICKY PREVIEW) */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN: 8 COLS EDITOR */}
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-8">
          {/* Sticky Save Bar + Section Navigation Pills */}
          <div
            className={`${OUTER_PANEL_CLASS} sticky top-16 z-20 flex flex-col gap-3 p-3.5 sm:p-4`}
          >
            {/* Save Status & Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                {hasUnsavedChanges ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                    <span className="size-1.5 rounded-full bg-amber-500" />
                    Unsaved changes
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <Check className="size-3.5" />
                    {saveFlash
                      ? "Saved just now"
                      : lastSavedText
                        ? `Saved · ${lastSavedText}`
                        : "Saved"}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {hasUnsavedChanges && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleDiscardChanges}
                    className={`h-8 px-3 text-xs font-medium ${SOLID_CONTROL_BTN_CLASS}`}
                  >
                    Discard
                  </Button>
                )}

                {confirmingReset ? (
                  <div className="flex items-center gap-1.5 rounded-full border border-destructive/40 bg-destructive/10 px-2 py-1">
                    <span className="px-1.5 text-xs font-semibold text-destructive">
                      Clear entire profile?
                    </span>
                    <button
                      type="button"
                      onClick={handleConfirmReset}
                      className="rounded-full bg-destructive px-2.5 py-0.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                    >
                      Yes, Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingReset(false)}
                      className="rounded-full px-2 py-0.5 text-xs font-medium text-foreground hover:bg-black/10 dark:hover:bg-white/10"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmingReset(true)}
                    className="h-8 rounded-full border border-black/[0.09] bg-white px-3 text-xs font-medium text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive dark:border-white/[0.08] dark:bg-[#171920] dark:hover:border-destructive/40 dark:hover:bg-[#1e212b]"
                  >
                    <RotateCcw className="size-3.5" />
                    Reset Profile
                  </Button>
                )}

                <Button
                  type="button"
                  size="sm"
                  onClick={handleSaveProfile}
                  className={`h-8 px-4 text-xs font-semibold ${PRIMARY_SHIMMER_BTN_CLASS}`}
                >
                  <Save className="relative z-10 size-3.5" />
                  <span className="relative z-10">
                    {hasUnsavedChanges ? "Save Profile" : "Saved"}
                  </span>
                </Button>
              </div>
            </div>

            {/* Section Navigation Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto overscroll-contain pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {sectionTabs.map((tab) => {
                const isActive = activeSection === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveSection(tab.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors duration-200 ${
                      isActive
                        ? "border-transparent bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))]"
                        : "border-black/[0.08] bg-white text-muted-foreground hover:border-black/[0.18] hover:text-foreground dark:border-white/[0.08] dark:bg-[#171920] dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    {typeof tab.count === "number" && (
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                          isActive
                            ? "bg-black/15 text-current dark:bg-black/25"
                            : "bg-black/[0.06] text-foreground dark:bg-white/[0.10]"
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* --------------------------------------------------------------- */}
          {/* SECTION A: PERSONAL & TARGET ROLE (BASICS)                      */}
          {/* --------------------------------------------------------------- */}
          {showSection("basics") && (
            <section
              ref={(el) => {
                sectionRefs.current.basics = el;
              }}
              className={`${OUTER_PANEL_CLASS} scroll-mt-44 p-5 transition-shadow duration-300 sm:p-6 ${
                highlightedSection === "basics"
                  ? "ring-2 ring-[var(--accent,var(--primary))]"
                  : ""
              }`}
            >
              <div className="mb-5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-9 items-center justify-center rounded-xl border border-black/[0.08] bg-white dark:border-white/[0.08] dark:bg-[#171920]">
                    <UserRound className="size-4 text-foreground" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-foreground">
                      Personal &amp; Target Role
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Core identity, contact details, seniority, and career links
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="profile-fullname" className="text-xs font-medium text-muted-foreground">
                    Full Name
                  </Label>
                  <Input
                    id="profile-fullname"
                    value={draft.fullName}
                    onChange={(e) => updateField("fullName", e.target.value)}
                    placeholder="e.g. Alex Rivera"
                    className={SOLID_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="profile-headline" className="text-xs font-medium text-muted-foreground">
                    Professional Headline
                  </Label>
                  <Input
                    id="profile-headline"
                    value={draft.headline}
                    onChange={(e) => updateField("headline", e.target.value)}
                    placeholder="e.g. Full-Stack Engineer · React, TypeScript & AI"
                    className={SOLID_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="profile-email" className="text-xs font-medium text-muted-foreground">
                    Email Address
                  </Label>
                  <Input
                    id="profile-email"
                    type="email"
                    value={draft.email}
                    onChange={(e) => updateField("email", e.target.value)}
                    placeholder="alex@example.com"
                    className={SOLID_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="profile-phone" className="text-xs font-medium text-muted-foreground">
                    Phone Number
                  </Label>
                  <Input
                    id="profile-phone"
                    type="tel"
                    value={draft.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                    placeholder="+1 (555) 123-4567"
                    className={SOLID_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="profile-location" className="text-xs font-medium text-muted-foreground">
                    Location
                  </Label>
                  <Input
                    id="profile-location"
                    value={draft.location}
                    onChange={(e) => updateField("location", e.target.value)}
                    placeholder="San Francisco, CA / Berlin, Germany"
                    className={SOLID_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="profile-target-role" className="text-xs font-medium text-muted-foreground">
                    Target Role
                  </Label>
                  <Input
                    id="profile-target-role"
                    value={draft.targetRole}
                    onChange={(e) => updateField("targetRole", e.target.value)}
                    placeholder="e.g. Senior Frontend Engineer"
                    className={SOLID_INPUT_CLASS}
                  />
                </div>

                {/* Experience Level Pills */}
                <div className="space-y-2 sm:col-span-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Experience Level
                  </span>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {EXPERIENCE_LEVELS.map((level) => {
                      const selected = draft.experienceLevel === level;
                      return (
                        <button
                          key={level}
                          type="button"
                          onClick={() => updateField("experienceLevel", level)}
                          className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors duration-200 ${
                            selected
                              ? "border-transparent bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))]"
                              : "border-black/[0.09] bg-white text-muted-foreground hover:border-black/[0.18] hover:text-foreground dark:border-white/[0.08] dark:bg-[#171920] dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]"
                          }`}
                        >
                          {level}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Work Preference Pills */}
                <div className="space-y-2 sm:col-span-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Work Preference
                  </span>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {WORK_PREFERENCES.map((pref) => {
                      const selected = draft.workPreference === pref;
                      return (
                        <button
                          key={pref}
                          type="button"
                          onClick={() => updateField("workPreference", pref)}
                          className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors duration-200 ${
                            selected
                              ? "border-transparent bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))]"
                              : "border-black/[0.09] bg-white text-muted-foreground hover:border-black/[0.18] hover:text-foreground dark:border-white/[0.08] dark:bg-[#171920] dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]"
                          }`}
                        >
                          {pref}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Links Sub-Grid */}
              <div className="mt-5 border-t border-black/[0.07] pt-5 dark:border-white/[0.07]">
                <p className="mb-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Online Presence
                </p>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="profile-linkedin"
                      className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
                    >
                      <LinkedInIcon className="size-3.5" />
                      LinkedIn URL
                    </Label>
                    <Input
                      id="profile-linkedin"
                      type="url"
                      value={draft.linkedinUrl}
                      onChange={(e) =>
                        updateField("linkedinUrl", e.target.value)
                      }
                      placeholder="https://linkedin.com/in/..."
                      className={SOLID_INPUT_CLASS}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="profile-github"
                      className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
                    >
                      <GitHubIcon className="size-3.5" />
                      GitHub URL
                    </Label>
                    <Input
                      id="profile-github"
                      type="url"
                      value={draft.githubUrl}
                      onChange={(e) => updateField("githubUrl", e.target.value)}
                      placeholder="https://github.com/..."
                      className={SOLID_INPUT_CLASS}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="profile-portfolio"
                      className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
                    >
                      <Globe className="size-3.5" />
                      Portfolio URL
                    </Label>
                    <Input
                      id="profile-portfolio"
                      type="url"
                      value={draft.portfolioUrl}
                      onChange={(e) =>
                        updateField("portfolioUrl", e.target.value)
                      }
                      placeholder="https://yourportfolio.dev"
                      className={SOLID_INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* --------------------------------------------------------------- */}
          {/* SECTION B: PROFESSIONAL SUMMARY & SKILLS                        */}
          {/* --------------------------------------------------------------- */}
          {showSection("summary-skills") && (
            <section
              ref={(el) => {
                sectionRefs.current["summary-skills"] = el;
              }}
              className={`${OUTER_PANEL_CLASS} scroll-mt-44 space-y-6 p-5 transition-shadow duration-300 sm:p-6 ${
                highlightedSection === "summary-skills"
                  ? "ring-2 ring-[var(--accent,var(--primary))]"
                  : ""
              }`}
            >
              {/* Summary */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-9 items-center justify-center rounded-xl border border-black/[0.08] bg-white dark:border-white/[0.08] dark:bg-[#171920]">
                      <FileText className="size-4 text-foreground" />
                    </div>
                    <div>
                      <h2 className="text-base font-semibold text-foreground">
                        Professional Summary
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        A crisp 2–3 sentence overview of your strengths and
                        impact
                      </p>
                    </div>
                  </div>

                  <span className="rounded-full border border-black/[0.08] bg-white px-2.5 py-1 font-mono text-[11px] text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920]">
                    {summaryWordCount}{" "}
                    {summaryWordCount === 1 ? "word" : "words"}
                  </span>
                </div>

                <Textarea
                  id="profile-summary"
                  value={draft.summary}
                  onChange={(e) => updateField("summary", e.target.value)}
                  placeholder="Product-minded software engineer with 5+ years building resilient web applications, scalable APIs, and delightful user experiences..."
                  className={`min-h-[120px] resize-y ${SOLID_TEXTAREA_CLASS}`}
                />
              </div>

              {/* Skills & Tech Stack */}
              <div className="border-t border-black/[0.07] pt-5 dark:border-white/[0.07]">
                <ChipEditor
                  id="profile-skills-input"
                  label="Skills & Tech Stack"
                  placeholder="Type a skill and press Enter or comma (e.g. React, TypeScript, AWS)"
                  items={draft.skills}
                  onChange={(next) => updateField("skills", next)}
                  suggestions={SUGGESTED_SKILLS}
                  emptyLabel="No skills added yet. Type above or pick from suggestions below."
                  icon={<Sparkles className="size-3.5" />}
                />
              </div>
            </section>
          )}

          {/* --------------------------------------------------------------- */}
          {/* SECTION C: WORK EXPERIENCE                                      */}
          {/* --------------------------------------------------------------- */}
          {showSection("experience") && (
            <section
              ref={(el) => {
                sectionRefs.current.experience = el;
              }}
              className={`${OUTER_PANEL_CLASS} scroll-mt-44 p-5 transition-shadow duration-300 sm:p-6 ${
                highlightedSection === "experience"
                  ? "ring-2 ring-[var(--accent,var(--primary))]"
                  : ""
              }`}
            >
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-9 items-center justify-center rounded-xl border border-black/[0.08] bg-white dark:border-white/[0.08] dark:bg-[#171920]">
                    <BriefcaseBusiness className="size-4 text-foreground" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold text-foreground">
                        Work Experience
                      </h2>
                      <span className="rounded-full border border-black/[0.08] bg-white px-2 py-0.5 text-[11px] font-semibold text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920]">
                        {draft.experiences.length}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Highlight roles, companies, timelines, and measurable
                      achievements
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={addExperience}
                  className={`h-8 px-3.5 text-xs font-semibold ${SOLID_CONTROL_BTN_CLASS}`}
                >
                  <Plus className="size-3.5" />
                  Add Role
                </Button>
              </div>

              {draft.experiences.length === 0 ? (
                <div className={`${INNER_CARD_CLASS} flex flex-col items-center justify-center gap-3 px-4 py-8 text-center`}>
                  <BriefcaseBusiness className="size-7 text-muted-foreground/70" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-foreground">
                      No work experience added yet
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Add your roles manually or extract them automatically from
                      your resume.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      onClick={addExperience}
                      className={`h-8 px-4 text-xs font-semibold ${PRIMARY_SHIMMER_BTN_CLASS}`}
                    >
                      <Plus className="relative z-10 size-3.5" />
                      <span className="relative z-10">Add First Role</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={handleJumpToImporter}
                      className={`h-8 px-3.5 text-xs font-medium ${SOLID_CONTROL_BTN_CLASS}`}
                    >
                      <Wand2 className="size-3.5" />
                      Import from Resume
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {draft.experiences.map((exp, index) => (
                    <div
                      key={exp.id}
                      className={`${INNER_CARD_CLASS} shrink-0 space-y-4 p-4`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                          Role #{index + 1}
                          {exp.company.trim() ? ` · ${exp.company.trim()}` : ""}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => moveExperience(index, -1)}
                            aria-label="Move role up"
                            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-black/5 hover:text-foreground disabled:opacity-30 dark:hover:bg-white/10"
                          >
                            <ArrowUp className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={index === draft.experiences.length - 1}
                            onClick={() => moveExperience(index, 1)}
                            aria-label="Move role down"
                            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-black/5 hover:text-foreground disabled:opacity-30 dark:hover:bg-white/10"
                          >
                            <ArrowDown className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeExperience(exp.id)}
                            aria-label="Remove role"
                            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label
                            htmlFor={`exp-role-${exp.id}`}
                            className="text-xs text-muted-foreground"
                          >
                            Role / Title
                          </Label>
                          <Input
                            id={`exp-role-${exp.id}`}
                            value={exp.role}
                            onChange={(e) =>
                              updateExperience(exp.id, { role: e.target.value })
                            }
                            placeholder="e.g. Senior Frontend Engineer"
                            className="h-9 rounded-lg border border-black/[0.09] bg-white px-3 text-sm dark:border-white/[0.08] dark:bg-[#111216] dark:hover:border-white/[0.18]"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label
                            htmlFor={`exp-company-${exp.id}`}
                            className="text-xs text-muted-foreground"
                          >
                            Company
                          </Label>
                          <Input
                            id={`exp-company-${exp.id}`}
                            value={exp.company}
                            onChange={(e) =>
                              updateExperience(exp.id, {
                                company: e.target.value,
                              })
                            }
                            placeholder="e.g. Acme Corp"
                            className="h-9 rounded-lg border border-black/[0.09] bg-white px-3 text-sm dark:border-white/[0.08] dark:bg-[#111216] dark:hover:border-white/[0.18]"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label
                            htmlFor={`exp-location-${exp.id}`}
                            className="text-xs text-muted-foreground"
                          >
                            Location
                          </Label>
                          <Input
                            id={`exp-location-${exp.id}`}
                            value={exp.location}
                            onChange={(e) =>
                              updateExperience(exp.id, {
                                location: e.target.value,
                              })
                            }
                            placeholder="e.g. Remote · New York, NY"
                            className="h-9 rounded-lg border border-black/[0.09] bg-white px-3 text-sm dark:border-white/[0.08] dark:bg-[#111216] dark:hover:border-white/[0.18]"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label
                            htmlFor={`exp-duration-${exp.id}`}
                            className="text-xs text-muted-foreground"
                          >
                            Duration
                          </Label>
                          <Input
                            id={`exp-duration-${exp.id}`}
                            value={exp.duration}
                            onChange={(e) =>
                              updateExperience(exp.id, {
                                duration: e.target.value,
                              })
                            }
                            placeholder="e.g. Jan 2023 – Present"
                            className="h-9 rounded-lg border border-black/[0.09] bg-white px-3 text-sm dark:border-white/[0.08] dark:bg-[#111216] dark:hover:border-white/[0.18]"
                          />
                        </div>
                      </div>

                      {/* Bullet Highlights */}
                      <div className="space-y-2 border-t border-black/[0.06] pt-3 dark:border-white/[0.06]">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-muted-foreground">
                            Key Highlights &amp; Achievements
                          </span>
                          <button
                            type="button"
                            onClick={() => appendExperienceBullet(exp.id, "")}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-foreground transition-opacity hover:opacity-80"
                          >
                            <Plus className="size-3" />
                            Add Bullet
                          </button>
                        </div>

                        <div className="space-y-2">
                          {exp.highlights.map((bullet, bIdx) => (
                            <div
                              key={`${exp.id}-bullet-${bIdx}`}
                              className="flex items-center gap-2"
                            >
                              <span
                                aria-hidden="true"
                                className="size-1.5 shrink-0 rounded-full bg-muted-foreground/70"
                              />
                              <Input
                                value={bullet}
                                onChange={(e) =>
                                  updateExperienceBullet(
                                    exp.id,
                                    bIdx,
                                    e.target.value
                                  )
                                }
                                placeholder="Led redesign of checkout flow, improving conversion by 18%..."
                                aria-label={`Highlight ${bIdx + 1}`}
                                className="h-9 rounded-lg border border-black/[0.09] bg-white px-3 text-sm dark:border-white/[0.08] dark:bg-[#111216] dark:hover:border-white/[0.18]"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  removeExperienceBullet(exp.id, bIdx)
                                }
                                aria-label="Remove bullet"
                                className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                              >
                                <X className="size-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>

                        {/* Quick-add bullet input */}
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
                              if (
                                e.key === "Enter" &&
                                (newBulletDrafts[exp.id] ?? "").trim()
                              ) {
                                e.preventDefault();
                                appendExperienceBullet(exp.id);
                              }
                            }}
                            placeholder="Type a new achievement bullet and press Enter..."
                            className="h-9 rounded-lg border border-dashed border-black/[0.14] bg-white px-3 text-xs dark:border-white/[0.12] dark:bg-[#111216]"
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={!(newBulletDrafts[exp.id] ?? "").trim()}
                            onClick={() => appendExperienceBullet(exp.id)}
                            className="h-9 shrink-0 rounded-lg border border-black/[0.09] bg-white px-3 text-xs font-medium dark:border-white/[0.08] dark:bg-[#111216] dark:hover:bg-[#1e212b]"
                          >
                            <Plus className="size-3.5" />
                            Add
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* --------------------------------------------------------------- */}
          {/* SECTION D: PROJECTS                                             */}
          {/* --------------------------------------------------------------- */}
          {showSection("projects") && (
            <section
              ref={(el) => {
                sectionRefs.current.projects = el;
              }}
              className={`${OUTER_PANEL_CLASS} scroll-mt-44 p-5 transition-shadow duration-300 sm:p-6 ${
                highlightedSection === "projects"
                  ? "ring-2 ring-[var(--accent,var(--primary))]"
                  : ""
              }`}
            >
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-9 items-center justify-center rounded-xl border border-black/[0.08] bg-white dark:border-white/[0.08] dark:bg-[#171920]">
                    <FolderGit2 className="size-4 text-foreground" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold text-foreground">
                        Projects
                      </h2>
                      <span className="rounded-full border border-black/[0.08] bg-white px-2 py-0.5 text-[11px] font-semibold text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920]">
                        {draft.projects.length}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Personal, open-source, or academic projects that showcase
                      your craft
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={addProject}
                  className={`h-8 px-3.5 text-xs font-semibold ${SOLID_CONTROL_BTN_CLASS}`}
                >
                  <Plus className="size-3.5" />
                  Add Project
                </Button>
              </div>

              {draft.projects.length === 0 ? (
                <div className={`${INNER_CARD_CLASS} flex flex-col items-center justify-center gap-3 px-4 py-8 text-center`}>
                  <FolderGit2 className="size-7 text-muted-foreground/70" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-foreground">
                      No projects added yet
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Showcase 1–3 projects with tech stack, live links, and
                      outcomes.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={addProject}
                    className={`h-8 px-4 text-xs font-semibold ${PRIMARY_SHIMMER_BTN_CLASS}`}
                  >
                    <Plus className="relative z-10 size-3.5" />
                    <span className="relative z-10">Add First Project</span>
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {draft.projects.map((proj, index) => (
                    <div
                      key={proj.id}
                      className={`${INNER_CARD_CLASS} shrink-0 space-y-3.5 p-4`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                          Project #{index + 1}
                          {proj.name.trim() ? ` · ${proj.name.trim()}` : ""}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => moveProject(index, -1)}
                            aria-label="Move project up"
                            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-black/5 hover:text-foreground disabled:opacity-30 dark:hover:bg-white/10"
                          >
                            <ArrowUp className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={index === draft.projects.length - 1}
                            onClick={() => moveProject(index, 1)}
                            aria-label="Move project down"
                            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-black/5 hover:text-foreground disabled:opacity-30 dark:hover:bg-white/10"
                          >
                            <ArrowDown className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeProject(proj.id)}
                            aria-label="Remove project"
                            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label
                            htmlFor={`proj-name-${proj.id}`}
                            className="text-xs text-muted-foreground"
                          >
                            Project Name
                          </Label>
                          <Input
                            id={`proj-name-${proj.id}`}
                            value={proj.name}
                            onChange={(e) =>
                              updateProject(proj.id, { name: e.target.value })
                            }
                            placeholder="e.g. Realtime Design Canvas"
                            className="h-9 rounded-lg border border-black/[0.09] bg-white px-3 text-sm dark:border-white/[0.08] dark:bg-[#111216] dark:hover:border-white/[0.18]"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label
                            htmlFor={`proj-stack-${proj.id}`}
                            className="text-xs text-muted-foreground"
                          >
                            Tech Stack
                          </Label>
                          <Input
                            id={`proj-stack-${proj.id}`}
                            value={proj.techStack}
                            onChange={(e) =>
                              updateProject(proj.id, {
                                techStack: e.target.value,
                              })
                            }
                            placeholder="e.g. Next.js, TypeScript, WebSockets, Redis"
                            className="h-9 rounded-lg border border-black/[0.09] bg-white px-3 text-sm dark:border-white/[0.08] dark:bg-[#111216] dark:hover:border-white/[0.18]"
                          />
                        </div>

                        <div className="space-y-1 sm:col-span-2">
                          <Label
                            htmlFor={`proj-link-${proj.id}`}
                            className="text-xs text-muted-foreground"
                          >
                            Project Link (Optional)
                          </Label>
                          <Input
                            id={`proj-link-${proj.id}`}
                            type="url"
                            value={proj.link ?? ""}
                            onChange={(e) =>
                              updateProject(proj.id, { link: e.target.value })
                            }
                            placeholder="https://github.com/username/project"
                            className="h-9 rounded-lg border border-black/[0.09] bg-white px-3 text-sm dark:border-white/[0.08] dark:bg-[#111216] dark:hover:border-white/[0.18]"
                          />
                        </div>

                        <div className="space-y-1 sm:col-span-2">
                          <Label
                            htmlFor={`proj-desc-${proj.id}`}
                            className="text-xs text-muted-foreground"
                          >
                            Description &amp; Impact
                          </Label>
                          <Textarea
                            id={`proj-desc-${proj.id}`}
                            value={proj.description}
                            onChange={(e) =>
                              updateProject(proj.id, {
                                description: e.target.value,
                              })
                            }
                            placeholder="Describe what you built, architecture decisions, and measurable results..."
                            className="min-h-[84px] resize-y rounded-lg border border-black/[0.09] bg-white px-3 py-2 text-sm dark:border-white/[0.08] dark:bg-[#111216] dark:hover:border-white/[0.18]"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* --------------------------------------------------------------- */}
          {/* SECTION E: EDUCATION, LANGUAGES & CERTIFICATIONS                */}
          {/* --------------------------------------------------------------- */}
          {showSection("education-extras") && (
            <section
              ref={(el) => {
                sectionRefs.current["education-extras"] = el;
              }}
              className={`${OUTER_PANEL_CLASS} scroll-mt-44 space-y-6 p-5 transition-shadow duration-300 sm:p-6 ${
                highlightedSection === "education-extras"
                  ? "ring-2 ring-[var(--accent,var(--primary))]"
                  : ""
              }`}
            >
              {/* Education */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-9 items-center justify-center rounded-xl border border-black/[0.08] bg-white dark:border-white/[0.08] dark:bg-[#171920]">
                      <GraduationCap className="size-4 text-foreground" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-semibold text-foreground">
                          Education
                        </h2>
                        <span className="rounded-full border border-black/[0.08] bg-white px-2 py-0.5 text-[11px] font-semibold text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920]">
                          {draft.education.length}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Degrees, bootcamps, honors, and relevant coursework
                      </p>
                    </div>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={addEducation}
                    className={`h-8 px-3.5 text-xs font-semibold ${SOLID_CONTROL_BTN_CLASS}`}
                  >
                    <Plus className="size-3.5" />
                    Add Education
                  </Button>
                </div>

                {draft.education.length === 0 ? (
                  <div className={`${INNER_CARD_CLASS} flex flex-col items-center justify-center gap-2.5 px-4 py-6 text-center`}>
                    <GraduationCap className="size-6 text-muted-foreground/70" />
                    <p className="text-xs text-muted-foreground">
                      No education entries yet. Add your degree or relevant
                      training.
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={addEducation}
                      className={`h-8 px-3.5 text-xs font-semibold ${SOLID_CONTROL_BTN_CLASS}`}
                    >
                      <Plus className="size-3.5" />
                      Add Education
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3.5">
                    {draft.education.map((edu, index) => (
                      <div
                        key={edu.id}
                        className={`${INNER_CARD_CLASS} shrink-0 space-y-3 p-4`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                            Education #{index + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeEducation(edu.id)}
                            aria-label="Remove education entry"
                            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="space-y-1">
                            <Label
                              htmlFor={`edu-degree-${edu.id}`}
                              className="text-xs text-muted-foreground"
                            >
                              Degree / Program
                            </Label>
                            <Input
                              id={`edu-degree-${edu.id}`}
                              value={edu.degree}
                              onChange={(e) =>
                                updateEducation(edu.id, {
                                  degree: e.target.value,
                                })
                              }
                              placeholder="e.g. B.S. in Computer Science"
                              className="h-9 rounded-lg border border-black/[0.09] bg-white px-3 text-sm dark:border-white/[0.08] dark:bg-[#111216] dark:hover:border-white/[0.18]"
                            />
                          </div>

                          <div className="space-y-1">
                            <Label
                              htmlFor={`edu-inst-${edu.id}`}
                              className="text-xs text-muted-foreground"
                            >
                              Institution
                            </Label>
                            <Input
                              id={`edu-inst-${edu.id}`}
                              value={edu.institution}
                              onChange={(e) =>
                                updateEducation(edu.id, {
                                  institution: e.target.value,
                                })
                              }
                              placeholder="e.g. Stanford University"
                              className="h-9 rounded-lg border border-black/[0.09] bg-white px-3 text-sm dark:border-white/[0.08] dark:bg-[#111216] dark:hover:border-white/[0.18]"
                            />
                          </div>

                          <div className="space-y-1">
                            <Label
                              htmlFor={`edu-year-${edu.id}`}
                              className="text-xs text-muted-foreground"
                            >
                              Graduation Year / Range
                            </Label>
                            <Input
                              id={`edu-year-${edu.id}`}
                              value={edu.year}
                              onChange={(e) =>
                                updateEducation(edu.id, {
                                  year: e.target.value,
                                })
                              }
                              placeholder="e.g. 2019 – 2023"
                              className="h-9 rounded-lg border border-black/[0.09] bg-white px-3 text-sm dark:border-white/[0.08] dark:bg-[#111216] dark:hover:border-white/[0.18]"
                            />
                          </div>

                          <div className="space-y-1">
                            <Label
                              htmlFor={`edu-details-${edu.id}`}
                              className="text-xs text-muted-foreground"
                            >
                              Details / GPA (Optional)
                            </Label>
                            <Input
                              id={`edu-details-${edu.id}`}
                              value={edu.details ?? ""}
                              onChange={(e) =>
                                updateEducation(edu.id, {
                                  details: e.target.value,
                                })
                              }
                              placeholder="e.g. 3.9 GPA · Dean's List"
                              className="h-9 rounded-lg border border-black/[0.09] bg-white px-3 text-sm dark:border-white/[0.08] dark:bg-[#111216] dark:hover:border-white/[0.18]"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Languages & Certifications */}
              <div className="grid grid-cols-1 gap-6 border-t border-black/[0.07] pt-5 md:grid-cols-2 dark:border-white/[0.07]">
                <ChipEditor
                  id="profile-languages-input"
                  label="Languages"
                  placeholder="e.g. English (Native), German..."
                  items={draft.languages}
                  onChange={(next) => updateField("languages", next)}
                  suggestions={SUGGESTED_LANGUAGES}
                  emptyLabel="Add spoken languages if relevant."
                  icon={<Languages className="size-3.5" />}
                />

                <ChipEditor
                  id="profile-certifications-input"
                  label="Certifications"
                  placeholder="e.g. AWS Solutions Architect, CKA..."
                  items={draft.certifications}
                  onChange={(next) => updateField("certifications", next)}
                  emptyLabel="Add industry credentials or licenses."
                  icon={<Award className="size-3.5" />}
                />
              </div>
            </section>
          )}
        </div>

        {/* ================================================================= */}
        {/* RIGHT COLUMN: 4 COLS STICKY LIVE RECRUITER PREVIEW CARD           */}
        {/* ================================================================= */}
        <aside className="min-w-0 lg:sticky lg:top-20 lg:col-span-4 lg:self-start">
          <div
            className={`${OUTER_PANEL_CLASS} ${SCROLL_CONTAINER_CLASS} flex flex-col gap-4 p-5 lg:max-h-[calc(100vh-6.25rem)]`}
          >
            {/* Preview Header */}
            <div className="flex shrink-0 items-center justify-between gap-2">
              <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                Live Recruiter Preview
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-foreground dark:border-white/[0.08] dark:bg-[#171920]">
                {completenessScore}% complete
              </span>
            </div>

            {/* Candidate Identity Card */}
            <div className={`${INNER_CARD_CLASS} shrink-0 space-y-3.5 p-4`}>
              <div className="flex items-start gap-3">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-black/[0.09] bg-neutral-50 text-sm font-bold text-foreground ring-1 ring-[var(--accent,var(--primary))]/35 dark:border-white/[0.10] dark:bg-[#111216]">
                  {initials || <UserRound className="size-5 text-muted-foreground" />}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-base font-bold text-foreground">
                    {draft.fullName.trim() || "Unnamed Candidate"}
                  </h3>
                  <p className="line-clamp-2 text-xs text-muted-foreground">
                    {draft.headline.trim() ||
                      draft.targetRole.trim() ||
                      "Add a professional headline"}
                  </p>
                </div>
              </div>

              {/* Contact & Location Row */}
              <div className="flex flex-col gap-1.5 text-xs text-muted-foreground">
                {draft.location.trim() && (
                  <div className="flex items-center gap-2">
                    <MapPin className="size-3.5 shrink-0" />
                    <span className="truncate">{draft.location.trim()}</span>
                  </div>
                )}
                {draft.email.trim() && (
                  <div className="flex items-center gap-2">
                    <Mail className="size-3.5 shrink-0" />
                    <span className="truncate">{draft.email.trim()}</span>
                  </div>
                )}
                {draft.phone.trim() && (
                  <div className="flex items-center gap-2">
                    <Phone className="size-3.5 shrink-0" />
                    <span className="truncate">{draft.phone.trim()}</span>
                  </div>
                )}
                {!draft.location.trim() &&
                  !draft.email.trim() &&
                  !draft.phone.trim() && (
                    <p className="text-xs italic text-muted-foreground/75">
                      Add location &amp; contact details in Basics
                    </p>
                  )}
              </div>

              {/* Target Role & Preference Pills */}
              <div className="flex flex-wrap gap-1.5">
                {draft.targetRole.trim() && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-black/[0.08] bg-neutral-50 px-2.5 py-0.5 text-[11px] font-semibold text-foreground dark:border-white/[0.08] dark:bg-[#111216]">
                    {draft.targetRole.trim()}
                  </span>
                )}
                <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-neutral-50 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground dark:border-white/[0.08] dark:bg-[#111216]">
                  {draft.experienceLevel}
                </span>
                <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-neutral-50 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground dark:border-white/[0.08] dark:bg-[#111216]">
                  {draft.workPreference}
                </span>
              </div>

              {/* Clickable External Links */}
              {(githubHref || linkedinHref || portfolioHref) && (
                <div className="flex flex-wrap gap-1.5 border-t border-black/[0.06] pt-3 dark:border-white/[0.06]">
                  {linkedinHref && (
                    <a
                      href={linkedinHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-black/[0.2] dark:border-white/[0.08] dark:bg-[#111216] dark:hover:border-white/[0.22] dark:hover:bg-[#1e212b]"
                    >
                      <LinkedInIcon className="size-3" />
                      LinkedIn
                      <ExternalLink className="size-2.5 opacity-60" />
                    </a>
                  )}
                  {githubHref && (
                    <a
                      href={githubHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-black/[0.2] dark:border-white/[0.08] dark:bg-[#111216] dark:hover:border-white/[0.22] dark:hover:bg-[#1e212b]"
                    >
                      <GitHubIcon className="size-3" />
                      GitHub
                      <ExternalLink className="size-2.5 opacity-60" />
                    </a>
                  )}
                  {portfolioHref && (
                    <a
                      href={portfolioHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={formatShortUrlLabel(portfolioHref)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-black/[0.2] dark:border-white/[0.08] dark:bg-[#111216] dark:hover:border-white/[0.22] dark:hover:bg-[#1e212b]"
                    >
                      <Globe className="size-3" />
                      Portfolio
                      <ExternalLink className="size-2.5 opacity-60" />
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* Summary Preview */}
            {draft.summary.trim() && (
              <div className={`${INNER_CARD_CLASS} shrink-0 space-y-1.5 p-3.5`}>
                <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Summary
                </p>
                <p className="line-clamp-3 text-xs leading-relaxed text-foreground/90">
                  {draft.summary.trim()}
                </p>
              </div>
            )}

            {/* Stats Tiles: Roles, Projects, Education */}
            <div className="grid shrink-0 grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => focusSection("experience")}
                className={`${INNER_CARD_CLASS} flex flex-col items-center justify-center gap-0.5 py-3 text-center dark:hover:bg-[#1e212b]`}
              >
                <span className="font-mono text-lg font-bold text-foreground">
                  {draft.experiences.length}
                </span>
                <span className="text-[11px] font-medium text-muted-foreground">
                  {draft.experiences.length === 1 ? "Role" : "Roles"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => focusSection("projects")}
                className={`${INNER_CARD_CLASS} flex flex-col items-center justify-center gap-0.5 py-3 text-center dark:hover:bg-[#1e212b]`}
              >
                <span className="font-mono text-lg font-bold text-foreground">
                  {draft.projects.length}
                </span>
                <span className="text-[11px] font-medium text-muted-foreground">
                  {draft.projects.length === 1 ? "Project" : "Projects"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => focusSection("education-extras")}
                className={`${INNER_CARD_CLASS} flex flex-col items-center justify-center gap-0.5 py-3 text-center dark:hover:bg-[#1e212b]`}
              >
                <span className="font-mono text-lg font-bold text-foreground">
                  {draft.education.length}
                </span>
                <span className="text-[11px] font-medium text-muted-foreground">
                  {draft.education.length === 1 ? "Degree" : "Degrees"}
                </span>
              </button>
            </div>

            {/* Top Skills Pills */}
            <div className={`${INNER_CARD_CLASS} shrink-0 space-y-2.5 p-3.5`}>
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Top Skills
                </p>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {draft.skills.length}
                </span>
              </div>
              {draft.skills.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {draft.skills.slice(0, 12).map((skill, idx) => (
                    <span
                      key={`${skill}-${idx}`}
                      className="rounded-full border border-black/[0.08] bg-neutral-50 px-2.5 py-0.5 text-[11px] font-medium text-foreground dark:border-white/[0.08] dark:bg-[#111216]"
                    >
                      {skill}
                    </span>
                  ))}
                  {draft.skills.length > 12 && (
                    <span className="rounded-full border border-black/[0.08] bg-neutral-50 px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground dark:border-white/[0.08] dark:bg-[#111216]">
                      +{draft.skills.length - 12} more
                    </span>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => focusSection("summary-skills")}
                  className="text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
                >
                  + Add skills to stand out
                </button>
              )}
            </div>

            {/* Missing Sections Checklist */}
            <div className={`${INNER_CARD_CLASS} shrink-0 space-y-2.5 p-3.5`}>
              <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                {missingPillars.length > 0
                  ? `Next Steps (${missingPillars.length})`
                  : "Profile Checklist"}
              </p>

              {missingPillars.length === 0 ? (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="size-4 shrink-0" />
                  <span>All 6 pillars complete! You&apos;re ready to apply.</span>
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {missingPillars.map((pillar) => (
                    <button
                      key={pillar.id}
                      type="button"
                      onClick={() => focusSection(pillar.sectionId)}
                      className="group flex items-center justify-between gap-2 rounded-lg border border-black/[0.07] bg-white px-3 py-2 text-left transition-colors hover:border-black/[0.18] dark:border-white/[0.07] dark:bg-[#111216] dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground">
                          {pillar.label}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {pillar.hint}
                        </p>
                      </div>
                      <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 1-Click Workspace Launch Buttons */}
            <div className="flex shrink-0 flex-col gap-2 pt-1">
              <Button
                type="button"
                onClick={() => handleSyncToResumeBuilder(true)}
                className={`h-10 w-full justify-between px-4 text-xs font-semibold ${PRIMARY_SHIMMER_BTN_CLASS}`}
              >
                <span className="relative z-10 flex items-center gap-2">
                  <FileCheck2 className="size-4" />
                  Use in Resume Builder
                </span>
                <ArrowRight className="relative z-10 size-4 transition-transform group-hover:translate-x-0.5" />
              </Button>

              <Button
                variant="ghost"
                nativeButton={false}
                render={<Link href="/interview-prep" />}
                className={`h-10 w-full justify-between px-4 text-xs font-semibold ${SOLID_CONTROL_BTN_CLASS}`}
              >
                <span className="flex items-center gap-2">
                  <MessageSquareQuote className="size-4 text-muted-foreground" />
                  Practice Interview for this Role
                </span>
                <ArrowRight className="size-3.5 text-muted-foreground" />
              </Button>

              <Button
                variant="ghost"
                nativeButton={false}
                render={<Link href={jobsSearchHref} />}
                className={`h-9 w-full justify-between px-4 text-xs font-medium text-muted-foreground hover:text-foreground ${SOLID_CONTROL_BTN_CLASS}`}
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="size-3.5" />
                  Find Matching Jobs
                </span>
                <ArrowRight className="size-3.5" />
              </Button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
