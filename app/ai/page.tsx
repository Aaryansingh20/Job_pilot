"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Bot,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  CornerDownRight,
  FileText,
  FileUp,
  Gauge,
  LayoutGrid,
  Loader2,
  Mic,
  Paperclip,
  RotateCcw,
  ScanSearch,
  Search,
  Sparkles,
  UserCheck,
  UserRound,
  X,
} from "lucide-react";

import {
  AI_PROVIDERS,
  DEFAULT_MODEL_ID,
  DEFAULT_PROVIDER_ID,
  getDefaultModelForProvider,
  getProviderConfig,
  isAllowedProviderAndModel,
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

const CHAT_SESSION_KEY = "job_pilot_ai_copilot_chat_v1";

type AssistantIntent =
  | "find_jobs"
  | "fill_profile"
  | "interview_prep"
  | "resume_builder"
  | "ats_scan"
  | "career_advice";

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
};

type CopilotMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  intent?: AssistantIntent;
  suggestedActions?: SuggestedAction[];
  followUpPrompts?: string[];
  profileSuggestions?: ProfileSuggestions | null;
  profileApplied?: boolean;
  providerUsed?: ProviderId;
  modelUsed?: string;
  uploadedFileName?: string;
  uploadedFileSize?: string;
  extractedSummary?: ExtractedProfileSummary;
};

type PersistedCopilotSession = {
  messages: CopilotMessage[];
  remainingDay: number | null;
};

type AssistantApiResponse = {
  reply: string;
  intent: AssistantIntent;
  suggestedActions: SuggestedAction[];
  followUpPrompts: string[];
  profileSuggestions: ProfileSuggestions | null;
  providerUsed?: ProviderId;
  modelUsed?: string;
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

// Solid dark-mode & crisp light-mode tokens matching Job Pilot's design system (zero backdrop-blur)
const OUTER_PANEL_CLASS =
  "rounded-2xl border border-black/[0.09] bg-white/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_42px_-20px_rgba(11,14,13,0.10)] dark:border-white/[0.08] dark:bg-[#111216] dark:shadow-[0_18px_42px_-20px_rgba(0,0,0,0.65)]";

const INNER_SURFACE_CLASS =
  "border border-black/[0.08] bg-white transition-[background-color,border-color,box-shadow,transform] duration-200 hover:border-black/[0.18] dark:border-white/[0.08] dark:bg-[#171920] dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]";

const CONTROL_CHIP_CLASS =
  "inline-flex items-center gap-1.5 rounded-full border border-black/[0.09] bg-white px-3 py-1.5 text-xs font-medium text-foreground transition-[background-color,border-color,transform] duration-200 hover:border-black/[0.18] dark:border-white/[0.08] dark:bg-[#171920] dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]";

const SELECT_CLASS =
  "h-8 max-w-[190px] cursor-pointer rounded-full border border-black/[0.09] bg-white px-3 text-xs font-medium text-foreground outline-none transition-[background-color,border-color] duration-200 hover:border-black/[0.18] focus-visible:border-[var(--accent,var(--primary))]/60 focus-visible:ring-2 focus-visible:ring-[var(--accent,var(--primary))]/25 dark:border-white/[0.08] dark:bg-[#171920] dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b] dark:[color-scheme:dark]";

const INTENT_LABELS: Record<AssistantIntent, string> = {
  find_jobs: "Job Search",
  fill_profile: "Profile Setup",
  interview_prep: "Interview Prep",
  resume_builder: "ATS Resume",
  ats_scan: "ATS Scanner",
  career_advice: "Career Strategy",
};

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

function getFirstName(
  fullName?: string,
  userName?: string,
  settingsName?: string
): string {
  const candidate = (fullName || userName || settingsName || "").trim();
  if (!candidate) return "";
  return candidate.split(/\s+/)[0] ?? "";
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
  className,
}: {
  icon: AssistantActionIcon;
  className?: string;
}) {
  switch (icon) {
    case "search":
      return <Search className={className} />;
    case "user":
      return <UserRound className={className} />;
    case "mic":
      return <Mic className={className} />;
    case "file":
      return <FileText className={className} />;
    case "scan":
      return <ScanSearch className={className} />;
    case "briefcase":
      return <BriefcaseBusiness className={className} />;
    case "sparkles":
    default:
      return <Sparkles className={className} />;
  }
}

function renderInlineFormatted(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedReplyContent({ content }: { content: string }) {
  const blocks = content
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-foreground/95">
      {blocks.map((block, blockIdx) => {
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
                return (
                  <li key={lineIdx} className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--accent,var(--primary))]"
                    />
                    <span className="min-w-0 flex-1">
                      {renderInlineFormatted(cleaned)}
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
                      </span>
                    </div>
                  );
                }
                return (
                  <p key={lineIdx} className="leading-relaxed">
                    {renderInlineFormatted(line)}
                  </p>
                );
              })}
            </div>
          );
        }

        return (
          <p key={blockIdx} className="whitespace-pre-line leading-relaxed">
            {renderInlineFormatted(block)}
          </p>
        );
      })}
    </div>
  );
}

type BentoCardConfig = {
  id: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  accentBadgeClass: string;
  accentRingHoverClass: string;
  tag: string;
  triggersUploadHint?: boolean;
};

const BENTO_CARDS: BentoCardConfig[] = [
  {
    id: "find-job",
    title: "Look for a Job",
    description:
      "Search live openings tailored to your skills & target role",
    icon: Search,
    accentBadgeClass:
      "border-emerald-500/20 bg-emerald-500/12 text-emerald-600 dark:border-emerald-400/25 dark:bg-emerald-400/12 dark:text-emerald-300",
    accentRingHoverClass:
      "hover:border-emerald-500/35 dark:hover:border-emerald-400/35",
    tag: "Live Jobs",
  },
  {
    id: "fill-profile",
    title: "Fill My User Profile",
    description:
      "Upload a resume or tell me your background to auto-fill your profile",
    icon: UserRound,
    accentBadgeClass:
      "border-sky-500/20 bg-sky-500/12 text-sky-600 dark:border-sky-400/25 dark:bg-sky-400/12 dark:text-sky-300",
    accentRingHoverClass:
      "hover:border-sky-500/35 dark:hover:border-sky-400/35",
    tag: "Auto-Fill",
    triggersUploadHint: true,
  },
  {
    id: "interview-prep",
    title: "Interview Prep & Quiz",
    description: "Run a mock AI interview or 5-question technical quiz",
    icon: Mic,
    accentBadgeClass:
      "border-violet-500/20 bg-violet-500/12 text-violet-600 dark:border-violet-400/25 dark:bg-violet-400/12 dark:text-violet-300",
    accentRingHoverClass:
      "hover:border-violet-500/35 dark:hover:border-violet-400/35",
    tag: "Practice",
  },
  {
    id: "tailor-resume",
    title: "Tailor My ATS Resume",
    description: "Optimize your resume & cover letter for a specific job",
    icon: FileText,
    accentBadgeClass:
      "border-amber-500/20 bg-amber-500/12 text-amber-600 dark:border-amber-400/25 dark:bg-amber-400/12 dark:text-amber-300",
    accentRingHoverClass:
      "hover:border-amber-500/35 dark:hover:border-amber-400/35",
    tag: "Resume Studio",
  },
  {
    id: "scan-ats",
    title: "Scan ATS Keywords",
    description: "Check keyword coverage and fix missing requirements",
    icon: ScanSearch,
    accentBadgeClass:
      "border-rose-500/20 bg-rose-500/12 text-rose-600 dark:border-rose-400/25 dark:bg-rose-400/12 dark:text-rose-300",
    accentRingHoverClass:
      "hover:border-rose-500/35 dark:hover:border-rose-400/35",
    tag: "Keyword Fit",
  },
  {
    id: "career-strategy",
    title: "Career & Skill Strategy",
    description:
      "Plan your next career move, portfolio, or offer negotiation",
    icon: Compass,
    accentBadgeClass:
      "border-teal-500/20 bg-teal-500/12 text-teal-600 dark:border-teal-400/25 dark:bg-teal-400/12 dark:text-teal-300",
    accentRingHoverClass:
      "hover:border-teal-500/35 dark:hover:border-teal-400/35",
    tag: "Roadmap",
  },
];

function CopilotOrb({ size = "lg" }: { size?: "lg" | "sm" }) {
  if (size === "sm") {
    return (
      <div
        aria-hidden="true"
        className="relative flex size-8 shrink-0 items-center justify-center rounded-xl border border-black/[0.10] bg-white shadow-sm dark:border-white/[0.14] dark:bg-[#171920]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 28% 22%, color-mix(in srgb, var(--accent, var(--primary)) 26%, transparent), transparent 72%)",
        }}
      >
        <Sparkles className="size-4 text-foreground" />
      </div>
    );
  }

  return (
    <div className="relative flex size-[72px] items-center justify-center sm:size-20">
      <div
        aria-hidden="true"
        className="animate-spotlight pointer-events-none absolute -inset-2 rounded-full opacity-55"
        style={{
          background:
            "radial-gradient(circle, color-mix(in srgb, var(--accent, var(--primary)) 34%, transparent) 0%, color-mix(in srgb, var(--glow-2, var(--accent)) 16%, transparent) 48%, transparent 72%)",
        }}
      />
      <div
        aria-hidden="true"
        className="relative flex size-16 items-center justify-center rounded-full border border-black/[0.10] bg-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_12px_30px_-10px_rgba(0,0,0,0.22)] sm:size-[70px] dark:border-white/[0.16] dark:bg-[#171920] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_14px_34px_-10px_rgba(0,0,0,0.85)]"
        style={{
          backgroundImage: [
            "radial-gradient(circle at 30% 24%, color-mix(in srgb, var(--accent, var(--primary)) 36%, transparent) 0%, transparent 58%)",
            "radial-gradient(circle at 74% 78%, color-mix(in srgb, var(--glow-2, var(--accent)) 28%, transparent) 0%, transparent 62%)",
          ].join(", "),
        }}
      >
        <div className="flex size-10 items-center justify-center rounded-full bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_24px_-6px_color-mix(in_srgb,var(--accent,var(--primary))_75%,transparent)]">
          <Bot className="size-5" />
        </div>
      </div>
    </div>
  );
}

export default function AiCopilotPage() {
  const {
    settings,
    updateSettings,
    user,
    userProfile,
    updateUserProfile,
    appliedJobs,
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
  const [errorState, setErrorState] = React.useState<ApiErrorState | null>(
    null
  );
  const [highlightUpload, setHighlightUpload] = React.useState(false);
  const [showQuickDrawer, setShowQuickDrawer] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const bottomRef = React.useRef<HTMLDivElement | null>(null);
  const highlightTimeoutRef = React.useRef<number | null>(null);

  const isBusy = isSending || isUploadingResume;

  const profileCompleteness = React.useMemo(
    () => computeProfileCompleteness(userProfile),
    [userProfile]
  );

  const firstName = React.useMemo(
    () => getFirstName(userProfile.fullName, user?.name, settings.name),
    [userProfile.fullName, user?.name, settings.name]
  );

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

  // Auto-scroll when messages or loading state change
  React.useEffect(() => {
    if (messages.length > 0 || isBusy) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages.length, isBusy]);

  // Auto-resize composer textarea
  React.useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [draft]);

  // Clean up highlight timeout on unmount
  React.useEffect(() => {
    return () => {
      if (highlightTimeoutRef.current !== null) {
        window.clearTimeout(highlightTimeoutRef.current);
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
    setMessages([]);
    setErrorState(null);
    setShowQuickDrawer(false);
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
    (cardId: string): string => {
      const role = userProfile.targetRole.trim();
      const topSkills = userProfile.skills
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6);
      const workPref =
        userProfile.workPreference && userProfile.workPreference !== "Any"
          ? `${userProfile.workPreference} `
          : "";

      switch (cardId) {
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
          return `Help me tailor my ATS resume and cover letter${role ? ` for ${role} roles` : ""}. What high-impact improvements should I focus on first?`;
        case "scan-ats":
          return "I want to scan my resume for ATS keyword coverage and spot missing job requirements. Guide me on running an ATS scan and fixing keyword gaps.";
        case "career-strategy":
        default:
          return `Help me plan my next career & skill strategy${role ? ` to land a strong ${role} role` : ""}. What high-leverage skills, portfolio projects, or positioning moves should I prioritize?`;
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
      setShowQuickDrawer(false);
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

      setMessages((prev) => [...prev, userMsg]);
      setIsSending(true);

      try {
        const response = await fetch("/api/ai/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            history: historyPayload,
            provider,
            model,
            profile: userProfile,
            stats: {
              appliedCount: appliedJobs.length,
              historyCount: history.length,
              profileCompleteness,
            },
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
              "Unable to reach Job Pilot AI Copilot right now. Please try again."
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
        };

        setMessages((prev) => [...prev, assistantMsg]);
      } catch {
        setErrorState({
          message:
            "Network error while contacting AI Copilot. Check your connection and try again.",
          isRateLimit: false,
        });
      } finally {
        setIsSending(false);
      }
    },
    [
      appliedJobs.length,
      history.length,
      isBusy,
      messages,
      model,
      profileCompleteness,
      provider,
      userProfile,
    ]
  );

  const handleBentoCardClick = (card: BentoCardConfig) => {
    if (card.triggersUploadHint) {
      triggerUploadHighlight();
    }
    const prompt = buildSmartPrompt(card.id);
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
    setHighlightUpload(false);
    setShowQuickDrawer(false);

    const userMsg: CopilotMessage = {
      id: `upload-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      role: "user",
      content: `Extract my resume and auto-fill my Job Pilot profile.`,
      timestamp: new Date().toISOString(),
      uploadedFileName: file.name,
      uploadedFileSize: formatFileSize(file.size),
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsUploadingResume(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("provider", provider);
      formData.append("model", model);

      const response = await fetch("/api/ai/extract-profile", {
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
          "What stands out or is missing in my profile?",
          "Find live jobs that best match my skills",
          "Start an interview prep session for my target role",
        ],
      };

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

  const readinessDotClass =
    profileCompleteness >= 70
      ? "bg-emerald-500"
      : profileCompleteness >= 35
        ? "bg-amber-500"
        : "bg-zinc-400 dark:bg-zinc-500";

  const latestAssistantId = React.useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i]?.role === "assistant") {
        return messages[i].id;
      }
    }
    return null;
  }, [messages]);

  return (
    <div className="flex h-[calc(100dvh-5.5rem)] min-h-[560px] w-full flex-col gap-3 sm:h-[calc(100dvh-6.5rem)]">
      {/* Top Control Strip */}
      <section
        aria-label="AI Copilot controls"
        className={`${OUTER_PANEL_CLASS} flex shrink-0 flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 sm:px-4`}
      >
        {/* Left: Status Badge + Provider Toggle + Model Selector */}
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-3 py-1 text-xs font-semibold text-foreground dark:border-white/[0.08] dark:bg-[#171920]">
            <span className="size-2 rounded-full bg-emerald-500" />
            <Sparkles className="size-3.5 text-foreground" />
            <span>AI Copilot</span>
          </div>

          {/* Provider segmented control */}
          <div
            role="group"
            aria-label="AI provider"
            className="inline-flex items-center rounded-full border border-black/[0.09] bg-black/[0.03] p-0.5 dark:border-white/[0.08] dark:bg-[#171920]"
          >
            {AI_PROVIDERS.map((item) => {
              const isActive = item.id === provider;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleProviderChange(item.id)}
                  disabled={isBusy}
                  className={`cursor-pointer rounded-full px-2.5 py-1 text-xs font-medium transition-[background-color,color,box-shadow] duration-150 disabled:cursor-not-allowed disabled:opacity-60 ${
                    isActive
                      ? "bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {item.shortLabel}
                </button>
              );
            })}
          </div>

          {/* Model selector */}
          <label className="sr-only" htmlFor="copilot-model-select">
            AI Model
          </label>
          <select
            id="copilot-model-select"
            value={model}
            onChange={(e) => handleModelChange(e.target.value)}
            disabled={isBusy}
            className={SELECT_CLASS}
            title={activeModelOption?.description}
          >
            {activeProviderConfig.models.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Right: Profile Readiness + Rate Limit + Quick Actions + New Chat */}
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/profile"
            className={`${CONTROL_CHIP_CLASS} group`}
            title="Open User Profile"
          >
            <span className={`size-2 rounded-full ${readinessDotClass}`} />
            <span>Profile {profileCompleteness}% ready</span>
            <ChevronRight className="size-3.5 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5" />
          </Link>

          {remainingDay !== null && (
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${
                remainingDay <= 5
                  ? "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:border-amber-400/35 dark:bg-amber-400/10 dark:text-amber-300"
                  : "border-black/[0.09] bg-white text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920]"
              }`}
            >
              <Gauge className="size-3.5" />
              <span>
                {remainingDay} AI {remainingDay === 1 ? "call" : "calls"} left
                today
              </span>
            </div>
          )}

          {messages.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setShowQuickDrawer((prev) => !prev)}
                className={`${CONTROL_CHIP_CLASS} cursor-pointer ${
                  showQuickDrawer
                    ? "border-[var(--accent,var(--primary))]/45 text-foreground"
                    : ""
                }`}
              >
                <LayoutGrid className="size-3.5 text-muted-foreground" />
                <span className="hidden sm:inline">Quick Launch</span>
              </button>

              <button
                type="button"
                onClick={handleNewChat}
                disabled={isBusy}
                className={`${CONTROL_CHIP_CLASS} cursor-pointer disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <RotateCcw className="size-3.5 text-muted-foreground" />
                <span>New Chat</span>
              </button>
            </>
          )}
        </div>
      </section>

      {/* Main Conversational Workspace Panel */}
      <section
        className={`${OUTER_PANEL_CLASS} flex min-h-0 flex-1 flex-col overflow-hidden`}
      >
        {/* Collapsible Quick-Launch Drawer when in active conversation */}
        {messages.length > 0 && showQuickDrawer && (
          <div className="shrink-0 border-b border-black/[0.08] bg-black/[0.015] px-4 py-3.5 sm:px-6 dark:border-white/[0.08] dark:bg-[#0d0e12]">
            <div className="mx-auto max-w-4xl">
              <div className="mb-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Sparkles className="size-3.5 text-muted-foreground" />
                  <span>Quick Launch Actions</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowQuickDrawer(false)}
                  aria-label="Close quick launch drawer"
                  className="inline-flex size-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-black/[0.06] hover:text-foreground dark:hover:bg-white/[0.08]"
                >
                  <X className="size-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {BENTO_CARDS.map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleBentoCardClick(card)}
                      className={`${INNER_SURFACE_CLASS} ${card.accentRingHoverClass} group flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left disabled:cursor-not-allowed disabled:opacity-60`}
                    >
                      <span
                        className={`flex size-8 shrink-0 items-center justify-center rounded-lg border ${card.accentBadgeClass}`}
                      >
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-foreground">
                          {card.title}
                        </span>
                        <span className="block truncate text-[11px] text-muted-foreground">
                          {card.description}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Scrollable Hero / Chat Thread */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 [scrollbar-width:none] sm:px-6 sm:py-7 [&::-webkit-scrollbar]:hidden">
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
            {messages.length === 0 ? (
              <>
                {/* Hero Welcome State */}
                <div className="flex shrink-0 flex-col items-center pt-2 text-center sm:pt-5">
                  <CopilotOrb size="lg" />

                  <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3 py-1 text-[11px] font-medium text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920]">
                    <Sparkles className="size-3 text-foreground" />
                    <span>
                      Job Pilot AI Copilot · {activeProviderConfig.shortLabel}{" "}
                      {activeModelOption?.label}
                    </span>
                  </div>

                  <h1 className="mt-3.5 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl lg:text-[2.1rem]">
                    Hi {firstName || "there"}, how can I help you today?
                  </h1>

                  <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                    Tell me what you&apos;re working on — I can help you find
                    matching jobs, fill out your profile from your resume, prep
                    for interviews, or sharpen your ATS resume.
                  </p>

                  {/* Context snapshot bar */}
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    {userProfile.targetRole.trim() ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3 py-1 text-xs text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920]">
                        <BriefcaseBusiness className="size-3.5 text-foreground" />
                        Target:{" "}
                        <strong className="font-medium text-foreground">
                          {userProfile.targetRole}
                        </strong>
                      </span>
                    ) : null}

                    {userProfile.skills.length > 0 ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3 py-1 text-xs text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920]">
                        <CheckCircle2 className="size-3.5 text-emerald-500" />
                        {userProfile.skills.length} skills synced
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isBusy}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-black/[0.10] bg-white px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-black/[0.20] dark:border-white/[0.12] dark:bg-[#171920] dark:hover:border-white/[0.24] dark:hover:bg-[#1e212b]"
                      >
                        <FileUp className="size-3.5 text-sky-500 dark:text-sky-400" />
                        <span>Upload a resume to auto-fill your profile</span>
                      </button>
                    )}

                    {appliedJobs.length > 0 && (
                      <Link
                        href="/applied"
                        className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground dark:border-white/[0.08] dark:bg-[#171920] dark:hover:border-white/[0.18]"
                      >
                        {appliedJobs.length}{" "}
                        {appliedJobs.length === 1
                          ? "application"
                          : "applications"}{" "}
                        tracked
                      </Link>
                    )}
                  </div>
                </div>

                {/* 6 Interactive Bento Action Cards (2x3 desktop grid) */}
                <div className="mt-2 grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {BENTO_CARDS.map((card) => {
                    const Icon = card.icon;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleBentoCardClick(card)}
                        className={`${INNER_SURFACE_CLASS} ${card.accentRingHoverClass} group relative flex cursor-pointer flex-col justify-between gap-4 rounded-2xl p-4 text-left hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span
                            className={`flex size-10 shrink-0 items-center justify-center rounded-xl border ${card.accentBadgeClass}`}
                          >
                            <Icon className="size-5" />
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-black/[0.07] bg-black/[0.025] px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground dark:border-white/[0.08] dark:bg-[#111216]">
                            {card.tag}
                          </span>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <h2 className="text-sm font-semibold text-foreground">
                              {card.title}
                            </h2>
                            <ArrowRight className="size-4 shrink-0 text-muted-foreground opacity-60 transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-foreground group-hover:opacity-100" />
                          </div>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {card.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              /* Active Chat Thread */
              <>
                {messages.map((msg) => {
                  if (msg.role === "user") {
                    return (
                      <div
                        key={msg.id}
                        className="flex shrink-0 flex-col items-end gap-1"
                      >
                        <div className="max-w-[88%] rounded-2xl rounded-br-md bg-[var(--accent,var(--primary))] px-4 py-3 text-sm leading-relaxed text-[var(--accent-ink,var(--primary-foreground))] shadow-sm sm:max-w-[75%]">
                          {msg.uploadedFileName && (
                            <div className="mb-2 inline-flex items-center gap-2 rounded-lg bg-black/15 px-2.5 py-1 text-xs font-medium dark:bg-black/20">
                              <FileUp className="size-3.5 shrink-0" />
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
                          <span className="pr-1 text-[11px] text-muted-foreground">
                            You · {formatTimeLabel(msg.timestamp)}
                          </span>
                        )}
                      </div>
                    );
                  }

                  const isLatestAssistant = msg.id === latestAssistantId;
                  const showProfileCard = hasProfileSuggestionFields(
                    msg.profileSuggestions
                  );

                  return (
                    <div
                      key={msg.id}
                      className="flex shrink-0 items-start gap-3"
                    >
                      <CopilotOrb size="sm" />

                      <div className="min-w-0 flex-1 space-y-3">
                        {/* Assistant meta strip */}
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                          <span className="font-semibold text-foreground">
                            Job Pilot Copilot
                          </span>
                          {(msg.providerUsed || msg.modelUsed) && (
                            <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-white px-2 py-0.5 text-[10px] font-medium text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920]">
                              {msg.providerUsed === "groq" ? "Groq" : "Gemini"}
                              {msg.modelUsed ? ` · ${msg.modelUsed}` : ""}
                            </span>
                          )}
                          {msg.intent && (
                            <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-white px-2 py-0.5 text-[10px] font-medium text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920]">
                              {INTENT_LABELS[msg.intent]}
                            </span>
                          )}
                          {msg.timestamp && (
                            <span>{formatTimeLabel(msg.timestamp)}</span>
                          )}
                        </div>

                        {/* Formatted reply body */}
                        <div className="rounded-2xl rounded-tl-md border border-black/[0.08] bg-white px-4 py-3.5 dark:border-white/[0.08] dark:bg-[#171920]">
                          <FormattedReplyContent content={msg.content} />
                        </div>

                        {/* Resume Extraction Confirmation Summary Card */}
                        {msg.extractedSummary && (
                          <div className="rounded-xl border border-emerald-500/25 bg-white p-4 dark:border-emerald-400/25 dark:bg-[#171920]">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="flex size-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                                  <CheckCircle2 className="size-4" />
                                </span>
                                <div>
                                  <p className="text-xs font-semibold text-foreground">
                                    Profile Auto-Filled from{" "}
                                    {msg.extractedSummary.fileName}
                                  </p>
                                  <p className="text-[11px] text-muted-foreground">
                                    Saved directly to your Job Pilot User
                                    Profile
                                  </p>
                                </div>
                              </div>
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                                <Check className="size-3" />
                                Synced
                              </span>
                            </div>

                            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                              <div className="rounded-lg border border-black/[0.07] bg-black/[0.02] px-3 py-2 dark:border-white/[0.07] dark:bg-[#111216]">
                                <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                  Name
                                </span>
                                <span className="mt-0.5 block truncate text-xs font-semibold text-foreground">
                                  {msg.extractedSummary.fullName || "Detected"}
                                </span>
                              </div>
                              <div className="rounded-lg border border-black/[0.07] bg-black/[0.02] px-3 py-2 dark:border-white/[0.07] dark:bg-[#111216]">
                                <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                  Skills
                                </span>
                                <span className="mt-0.5 block text-xs font-semibold text-foreground">
                                  {msg.extractedSummary.skillsCount} extracted
                                </span>
                              </div>
                              <div className="rounded-lg border border-black/[0.07] bg-black/[0.02] px-3 py-2 dark:border-white/[0.07] dark:bg-[#111216]">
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
                              <div className="rounded-lg border border-black/[0.07] bg-black/[0.02] px-3 py-2 dark:border-white/[0.07] dark:bg-[#111216]">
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
                                    className="rounded-full border border-black/[0.08] bg-black/[0.025] px-2.5 py-0.5 text-[11px] font-medium text-foreground dark:border-white/[0.08] dark:bg-[#111216]"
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
                          </div>
                        )}

                        {/* 1-Click Apply Suggested Profile Updates Card */}
                        {showProfileCard && msg.profileSuggestions && (
                          <div className="rounded-xl border border-black/[0.10] bg-white p-4 dark:border-white/[0.10] dark:bg-[#171920]">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="flex size-7 items-center justify-center rounded-lg bg-[var(--accent,var(--primary))]/15 text-foreground">
                                  <UserCheck className="size-4" />
                                </span>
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
                                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                                    <Check className="size-3.5" />
                                    Applied to Profile ✓
                                  </span>
                                  <Link
                                    href="/profile"
                                    className="inline-flex items-center gap-1 rounded-full border border-black/[0.09] bg-white px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-black/[0.18] dark:border-white/[0.10] dark:bg-[#111216] dark:hover:border-white/[0.22]"
                                  >
                                    <span>View Profile</span>
                                    <ArrowRight className="size-3" />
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
                                  <Check className="size-3.5" />
                                  <span>Apply to User Profile</span>
                                </button>
                              )}
                            </div>

                            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                              {msg.profileSuggestions.fullName && (
                                <div className="rounded-lg border border-black/[0.07] bg-black/[0.02] px-3 py-2 dark:border-white/[0.07] dark:bg-[#111216]">
                                  <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                    Full Name
                                  </span>
                                  <span className="mt-0.5 block text-xs font-medium text-foreground">
                                    {msg.profileSuggestions.fullName}
                                  </span>
                                </div>
                              )}
                              {msg.profileSuggestions.headline && (
                                <div className="rounded-lg border border-black/[0.07] bg-black/[0.02] px-3 py-2 dark:border-white/[0.07] dark:bg-[#111216]">
                                  <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                    Headline
                                  </span>
                                  <span className="mt-0.5 block text-xs font-medium text-foreground">
                                    {msg.profileSuggestions.headline}
                                  </span>
                                </div>
                              )}
                              {msg.profileSuggestions.targetRole && (
                                <div className="rounded-lg border border-black/[0.07] bg-black/[0.02] px-3 py-2 dark:border-white/[0.07] dark:bg-[#111216]">
                                  <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                    Target Role
                                  </span>
                                  <span className="mt-0.5 block text-xs font-medium text-foreground">
                                    {msg.profileSuggestions.targetRole}
                                  </span>
                                </div>
                              )}
                              {msg.profileSuggestions.location && (
                                <div className="rounded-lg border border-black/[0.07] bg-black/[0.02] px-3 py-2 dark:border-white/[0.07] dark:bg-[#111216]">
                                  <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                    Location
                                  </span>
                                  <span className="mt-0.5 block text-xs font-medium text-foreground">
                                    {msg.profileSuggestions.location}
                                  </span>
                                </div>
                              )}
                              {msg.profileSuggestions.experienceLevel && (
                                <div className="rounded-lg border border-black/[0.07] bg-black/[0.02] px-3 py-2 dark:border-white/[0.07] dark:bg-[#111216]">
                                  <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                    Experience Level
                                  </span>
                                  <span className="mt-0.5 block text-xs font-medium text-foreground">
                                    {msg.profileSuggestions.experienceLevel}
                                  </span>
                                </div>
                              )}
                              {msg.profileSuggestions.workPreference && (
                                <div className="rounded-lg border border-black/[0.07] bg-black/[0.02] px-3 py-2 dark:border-white/[0.07] dark:bg-[#111216]">
                                  <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                    Work Preference
                                  </span>
                                  <span className="mt-0.5 block text-xs font-medium text-foreground">
                                    {msg.profileSuggestions.workPreference}
                                  </span>
                                </div>
                              )}
                              {msg.profileSuggestions.linkedinUrl && (
                                <div className="rounded-lg border border-black/[0.07] bg-black/[0.02] px-3 py-2 dark:border-white/[0.07] dark:bg-[#111216]">
                                  <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                    LinkedIn
                                  </span>
                                  <span className="mt-0.5 block truncate text-xs font-medium text-foreground">
                                    {msg.profileSuggestions.linkedinUrl}
                                  </span>
                                </div>
                              )}
                              {msg.profileSuggestions.githubUrl && (
                                <div className="rounded-lg border border-black/[0.07] bg-black/[0.02] px-3 py-2 dark:border-white/[0.07] dark:bg-[#111216]">
                                  <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                                    GitHub
                                  </span>
                                  <span className="mt-0.5 block truncate text-xs font-medium text-foreground">
                                    {msg.profileSuggestions.githubUrl}
                                  </span>
                                </div>
                              )}
                              {msg.profileSuggestions.portfolioUrl && (
                                <div className="rounded-lg border border-black/[0.07] bg-black/[0.02] px-3 py-2 dark:border-white/[0.07] dark:bg-[#111216]">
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
                              <div className="mt-2 rounded-lg border border-black/[0.07] bg-black/[0.02] px-3 py-2 dark:border-white/[0.07] dark:bg-[#111216]">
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
                                          className="rounded-full border border-black/[0.08] bg-black/[0.025] px-2.5 py-0.5 text-[11px] font-medium text-foreground dark:border-white/[0.08] dark:bg-[#111216]"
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

                        {/* Inline Action Launch Cards */}
                        {msg.suggestedActions &&
                          msg.suggestedActions.length > 0 && (
                            <div
                              className={`grid gap-2.5 ${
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
                                    className={`group flex items-center gap-3 rounded-xl border p-3 transition-[background-color,border-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 ${
                                      isPrimary
                                        ? "border-[var(--accent,var(--primary))]/45 bg-white shadow-xs hover:border-[var(--accent,var(--primary))]/75 dark:border-[var(--accent,var(--primary))]/40 dark:bg-[#171920] dark:hover:border-[var(--accent,var(--primary))]/70 dark:hover:bg-[#1e212b]"
                                        : "border-black/[0.08] bg-white hover:border-black/[0.18] dark:border-white/[0.08] dark:bg-[#171920] dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]"
                                    }`}
                                  >
                                    <span
                                      className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                                        isPrimary
                                          ? "bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))]"
                                          : "border border-black/[0.08] bg-black/[0.03] text-foreground dark:border-white/[0.08] dark:bg-[#111216]"
                                      }`}
                                    >
                                      <ActionIcon
                                        icon={action.icon}
                                        className="size-4"
                                      />
                                    </span>

                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center gap-1.5">
                                        <span className="truncate text-xs font-semibold text-foreground">
                                          {action.label}
                                        </span>
                                        {isPrimary && (
                                          <span className="shrink-0 rounded-full bg-[var(--accent,var(--primary))]/15 px-1.5 py-0.2 text-[10px] font-medium text-foreground">
                                            Next step
                                          </span>
                                        )}
                                      </div>
                                      <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                                        {action.description}
                                      </p>
                                    </div>

                                    {isPrimary ? (
                                      <ArrowRight className="size-4 shrink-0 text-foreground transition-transform duration-150 group-hover:translate-x-0.5" />
                                    ) : (
                                      <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground" />
                                    )}
                                  </Link>
                                );
                              })}
                            </div>
                          )}

                        {/* Follow-Up Quick-Reply Chips on Latest Assistant Response */}
                        {isLatestAssistant &&
                          !isBusy &&
                          msg.followUpPrompts &&
                          msg.followUpPrompts.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 pt-0.5">
                              {msg.followUpPrompts.map((promptText) => (
                                <button
                                  key={promptText}
                                  type="button"
                                  onClick={() => void sendMessage(promptText)}
                                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-black/[0.09] bg-white px-3 py-1.5 text-left text-xs font-medium text-muted-foreground transition-[background-color,border-color,color,transform] duration-150 hover:-translate-y-0.5 hover:border-black/[0.18] hover:text-foreground dark:border-white/[0.08] dark:bg-[#171920] dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b] dark:hover:text-foreground"
                                >
                                  <CornerDownRight className="size-3 shrink-0 opacity-70" />
                                  <span>{promptText}</span>
                                </button>
                              ))}
                            </div>
                          )}
                      </div>
                    </div>
                  );
                })}

                {/* Active Thinking / Resume Extraction Indicator */}
                {isBusy && (
                  <div className="flex shrink-0 items-start gap-3">
                    <CopilotOrb size="sm" />
                    <div className="inline-flex items-center gap-2.5 rounded-2xl rounded-tl-md border border-black/[0.08] bg-white px-4 py-3 text-xs font-medium text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920]">
                      <Loader2 className="size-3.5 animate-spin text-foreground" />
                      <span>
                        {isUploadingResume
                          ? "Reading your resume & auto-filling your profile..."
                          : `Thinking with ${activeModelOption?.label ?? model}...`}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}

            <div ref={bottomRef} className="h-1 shrink-0" />
          </div>
        </div>

        {/* Inline Error / Rate-Limit Banner */}
        {errorState && (
          <div className="shrink-0 border-t border-black/[0.08] px-4 py-2.5 sm:px-6 dark:border-white/[0.08]">
            <div
              role="alert"
              className={`mx-auto flex max-w-4xl items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                errorState.isRateLimit
                  ? "border-amber-500/35 bg-amber-500/10 text-amber-800 dark:border-amber-400/35 dark:bg-amber-400/10 dark:text-amber-200"
                  : "border-rose-500/35 bg-rose-500/10 text-rose-800 dark:border-rose-400/35 dark:bg-rose-400/10 dark:text-rose-200"
              }`}
            >
              <div className="flex min-w-0 items-center gap-2">
                {errorState.isRateLimit ? (
                  <Clock className="size-4 shrink-0" />
                ) : (
                  <AlertCircle className="size-4 shrink-0" />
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
                <X className="size-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Docked Bottom Composer */}
        <div className="shrink-0 border-t border-black/[0.08] bg-white/95 px-3.5 py-3 sm:px-6 sm:py-3.5 dark:border-white/[0.08] dark:bg-[#111216]">
          <div className="mx-auto max-w-4xl">
            {highlightUpload && (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 text-xs text-sky-700 dark:border-sky-400/30 dark:bg-sky-400/10 dark:text-sky-200">
                <div className="flex items-center gap-2">
                  <FileUp className="size-3.5 shrink-0" />
                  <span>
                    Have a resume handy? Click <strong>Upload Resume</strong>{" "}
                    below to auto-fill your entire User Profile in one step.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setHighlightUpload(false)}
                  aria-label="Dismiss upload tip"
                  className="cursor-pointer opacity-75 hover:opacity-100"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            )}

            <div className="rounded-2xl border border-black/[0.10] bg-white p-2 transition-[border-color,box-shadow] duration-200 focus-within:border-[var(--accent,var(--primary))]/60 focus-within:ring-2 focus-within:ring-[var(--accent,var(--primary))]/15 dark:border-white/[0.10] dark:bg-[#171920]">
              <textarea
                ref={textareaRef}
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleComposerKeyDown}
                disabled={isBusy}
                placeholder={
                  messages.length === 0
                    ? "Ask Job Pilot AI anything — find jobs, share your background to fill your profile, or prep for interviews..."
                    : "Reply to Job Pilot AI or paste details to update your profile..."
                }
                aria-label="Message Job Pilot AI Copilot"
                className="max-h-40 min-h-[42px] w-full resize-none bg-transparent px-2.5 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-60"
              />

              <div className="mt-1 flex flex-wrap items-center justify-between gap-2 px-1 pb-0.5">
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,application/pdf,image/png,image/jpeg,image/webp,text/plain,text/markdown"
                    onChange={(e) => void handleResumeUpload(e)}
                    className="hidden"
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isBusy}
                    className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-[background-color,border-color,box-shadow,transform] duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${
                      highlightUpload
                        ? "border-[var(--accent,var(--primary))] bg-[var(--accent,var(--primary))]/12 text-foreground ring-2 ring-[var(--accent,var(--primary))]/30"
                        : "border-black/[0.09] bg-black/[0.025] text-foreground hover:border-black/[0.18] hover:bg-black/[0.05] dark:border-white/[0.08] dark:bg-[#111216] dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]"
                    }`}
                  >
                    {isUploadingResume ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Paperclip className="size-3.5" />
                    )}
                    <span>
                      {isUploadingResume ? "Extracting..." : "Upload Resume"}
                    </span>
                  </button>

                  <span className="hidden text-[11px] text-muted-foreground sm:inline">
                    PDF, PNG, JPG, TXT, MD
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="hidden text-[11px] text-muted-foreground md:inline">
                    Enter to send · Shift+Enter for new line
                  </span>

                  <button
                    type="button"
                    onClick={() => void sendMessage(draft)}
                    disabled={isBusy || !draft.trim()}
                    aria-label="Send message"
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent,var(--primary))] px-3.5 text-xs font-semibold text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_20px_-6px_color-mix(in_srgb,var(--accent,var(--primary))_65%,transparent)] transition-[transform,box-shadow,opacity] duration-150 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0"
                  >
                    {isSending ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <ArrowUp className="size-3.5" />
                    )}
                    <span>Send</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
