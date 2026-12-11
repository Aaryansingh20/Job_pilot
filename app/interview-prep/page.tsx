"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  Heart,
  Lightbulb,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
  X,
  XCircle,
  Zap,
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
import type { ProviderId } from "@/types/job-pilot";

const EXPERIENCE_LEVELS = [
  "Junior",
  "Mid-level",
  "Senior",
  "Lead / Staff",
] as const;

type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];

const FOCUS_TOPICS = [
  "Full-Stack Mix",
  "Frontend / React",
  "Backend / APIs",
  "System Design",
  "DSA",
  "Behavioral",
] as const;

type FocusTopic = (typeof FOCUS_TOPICS)[number];

type SessionMode = "interactive-lesson" | "mock-chat" | "quiz-sprint";
type ActiveView = "lobby" | "lesson" | "chat";

type RateLimitInfo = {
  remainingDay: number;
};

type LessonRoundType = "mcq" | "open" | "boolean";

type LessonRound = {
  id: string;
  type: LessonRoundType;
  topic: string;
  coachPrompt: string;
  hint: string;
  xpReward: number;
  options?: string[];
  correctIndex?: number;
  explanation?: string;
  keyPoints?: string[];
};

type GenerateLessonResponse = {
  lessonTitle: string;
  coachGreeting: string;
  rounds: LessonRound[];
  modelUsed: string;
  providerUsed: string;
  rateLimit?: RateLimitInfo;
};

type GradeOpenResponse = {
  passed: boolean;
  score: number;
  xpEarned: number;
  coachReaction: string;
  strengths: string[];
  tip: string;
  idealTakeaway: string;
  modelUsed: string;
  providerUsed: string;
  rateLimit?: RateLimitInfo;
};

type StartChatResponse = {
  question: string;
  hint: string;
  keyPoints: string[];
  modelUsed: string;
  providerUsed: string;
  rateLimit?: RateLimitInfo;
};

type ChatTurnResponse = {
  score: number;
  verdict: string;
  strengths: string[];
  improvements: string[];
  idealTakeaway: string;
  nextQuestion: string;
  nextHint: string;
  modelUsed: string;
  providerUsed: string;
  rateLimit?: RateLimitInfo;
};

type ApiErrorState = {
  message: string;
  isRateLimit: boolean;
  retryAfterSeconds?: number;
};

type RoundFeedback = {
  passed: boolean;
  xpEarned: number;
  streakBonus: number;
  score?: number;
  headline: string;
  coachText: string;
  strengths?: string[];
  tip?: string;
  idealTakeaway?: string;
};

type RoundOutcome = "pending" | "passed" | "failed";

type PersistedInterviewStats = {
  totalXp: number;
  streak: number;
  lessonsCompleted: number;
};

type ThreadItem =
  | {
      id: string;
      kind: "question";
      questionNumber: number;
      question: string;
      hint: string;
      keyPoints?: string[];
      providerUsed: ProviderId;
      modelUsed: string;
    }
  | {
      id: string;
      kind: "answer";
      answer: string;
    }
  | {
      id: string;
      kind: "evaluation";
      score: number;
      xpEarned: number;
      verdict: string;
      strengths: string[];
      improvements: string[];
      idealTakeaway: string;
      providerUsed: ProviderId;
      modelUsed: string;
    };

type ChatHistoryEntry = {
  role: "interviewer" | "candidate";
  content: string;
};

const XP_STORAGE_KEY = "job_pilot_interview_xp_v1";
const MAX_HEARTS = 3;

const DEFAULT_STATS: PersistedInterviewStats = {
  totalXp: 0,
  streak: 0,
  lessonsCompleted: 0,
};

const SCROLL_AREA_CLASS =
  "overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

const OUTER_SURFACE_CLASS =
  "rounded-2xl border border-black/[0.09] bg-white shadow-sm dark:border-white/[0.08] dark:bg-[#111216] dark:shadow-none";

const INNER_CARD_CLASS =
  "rounded-xl border border-black/[0.09] bg-white dark:border-white/[0.08] dark:bg-[#171920]";

const SELECT_CLASS =
  "h-9 rounded-xl border border-black/[0.09] bg-white px-2.5 text-xs font-medium text-foreground outline-none transition-colors focus:border-[var(--accent,var(--primary))] dark:border-white/[0.08] dark:bg-[#171920] dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b] dark:[color-scheme:dark]";

const PRIMARY_BTN_CLASS =
  "rounded-full bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-sm transition-all hover:opacity-95 active:scale-[0.99]";

let cachedStatsRaw: string | null = null;
let cachedStatsSnapshot: PersistedInterviewStats = DEFAULT_STATS;
const statsListeners = new Set<() => void>();

function subscribeStats(listener: () => void): () => void {
  statsListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === XP_STORAGE_KEY) {
      cachedStatsRaw = null;
      listener();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    statsListeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function getStatsSnapshot(): PersistedInterviewStats {
  if (typeof window === "undefined") return DEFAULT_STATS;
  try {
    const raw = window.localStorage.getItem(XP_STORAGE_KEY);
    if (raw === cachedStatsRaw) {
      return cachedStatsSnapshot;
    }
    cachedStatsRaw = raw;
    if (!raw) {
      cachedStatsSnapshot = DEFAULT_STATS;
      return cachedStatsSnapshot;
    }
    const parsed = JSON.parse(raw) as Partial<PersistedInterviewStats>;
    cachedStatsSnapshot = {
      totalXp:
        typeof parsed.totalXp === "number" && Number.isFinite(parsed.totalXp)
          ? Math.max(0, Math.round(parsed.totalXp))
          : 0,
      streak:
        typeof parsed.streak === "number" && Number.isFinite(parsed.streak)
          ? Math.max(0, Math.round(parsed.streak))
          : 0,
      lessonsCompleted:
        typeof parsed.lessonsCompleted === "number" &&
        Number.isFinite(parsed.lessonsCompleted)
          ? Math.max(0, Math.round(parsed.lessonsCompleted))
          : 0,
    };
    return cachedStatsSnapshot;
  } catch {
    return DEFAULT_STATS;
  }
}

function getServerStatsSnapshot(): PersistedInterviewStats {
  return DEFAULT_STATS;
}

function writePersistedStats(stats: PersistedInterviewStats): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(stats);
    window.localStorage.setItem(XP_STORAGE_KEY, serialized);
    cachedStatsRaw = serialized;
    cachedStatsSnapshot = stats;
    for (const listener of statsListeners) {
      listener();
    }
  } catch {
    // Ignore private browsing quota errors
  }
}

function parseApiError(
  status: number,
  data: Record<string, unknown> | null
): ApiErrorState {
  const retryAfterSeconds =
    typeof data?.retryAfterSeconds === "number"
      ? data.retryAfterSeconds
      : undefined;
  const serverMessage =
    typeof data?.error === "string" && data.error.trim()
      ? data.error.trim()
      : status === 429
        ? "Daily or per-minute AI rate limit reached. Please wait a moment and try again."
        : `Request failed with status ${status}. Please try again.`;

  return {
    message: serverMessage,
    isRateLimit: status === 429,
    retryAfterSeconds,
  };
}

function resolveProviderId(value: string | undefined, fallback: ProviderId): ProviderId {
  if (value === "groq" || value === "gemini") return value;
  return fallback;
}

function getScoreBadgeClass(score: number): string {
  if (score >= 80) {
    return "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
  }
  if (score >= 60) {
    return "border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-300";
  }
  return "border-rose-500/35 bg-rose-500/15 text-rose-700 dark:text-rose-300";
}

function getRoundTypeLabel(type: LessonRoundType): string {
  if (type === "open") return "Talk to Coach";
  if (type === "boolean") return "True or False";
  return "Multiple Choice";
}

function computeChatXp(score: number): number {
  if (score >= 85) return 40;
  if (score >= 60) return 25;
  return 15;
}

function GeminiBrandIcon({ className = "size-4" }: { className?: string }) {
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

function GroqBrandIcon({ className = "size-4" }: { className?: string }) {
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

function ProviderSymbolBadge({
  providerId,
  modelName,
}: {
  providerId: ProviderId;
  modelName: string;
}) {
  const isGroq = providerId === "groq";
  const label = `${isGroq ? "Groq" : "Gemini"} · ${modelName}`;
  return (
    <span
      title={label}
      className="group relative inline-flex size-6 items-center justify-center rounded-full border border-black/[0.09] bg-white text-foreground transition-colors dark:border-white/[0.08] dark:bg-[#171920]"
    >
      {isGroq ? (
        <GroqBrandIcon className="size-3.5" />
      ) : (
        <GeminiBrandIcon className="size-3.5" />
      )}
      <span className="pointer-events-none absolute -top-8 left-1/2 z-20 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-black/[0.09] bg-white px-2 py-0.5 text-[11px] font-medium text-foreground shadow-sm group-hover:block dark:border-white/[0.08] dark:bg-[#171920]">
        {label}
      </span>
    </span>
  );
}

function CoachAvatar({ size = "md" }: { size?: "sm" | "md" }) {
  const dims = size === "sm" ? "size-8" : "size-11";
  const iconDims = size === "sm" ? "size-4" : "size-5";
  return (
    <div
      className={`${dims} flex shrink-0 items-center justify-center rounded-full bg-[var(--accent,var(--primary))]/15 text-[var(--accent,var(--primary))] ring-2 ring-[var(--accent,var(--primary))]`}
      aria-hidden="true"
    >
      <Sparkles className={iconDims} />
    </div>
  );
}

function ErrorBanner({
  error,
  onDismiss,
}: {
  error: ApiErrorState;
  onDismiss?: () => void;
}) {
  return (
    <div
      role="alert"
      className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 text-sm ${
        error.isRateLimit
          ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
          : "border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200"
      }`}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 size-4 shrink-0" />
        <div className="space-y-0.5">
          <p className="font-medium">
            {error.isRateLimit ? "Rate Limit Reached (429)" : "Request Error"}
          </p>
          <p className="text-xs opacity-90 sm:text-sm">
            {error.message}
            {error.retryAfterSeconds
              ? ` Retry in ~${error.retryAfterSeconds}s.`
              : ""}
          </p>
        </div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss error"
          className="cursor-pointer rounded-md p-1 opacity-70 transition-opacity hover:opacity-100"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

export default function InterviewPrepPage() {
  const { settings, userProfile, workspaceDraft } = useJobPilot();

  // Persisted Gamification Stats (SSR-safe via useSyncExternalStore)
  const stats = React.useSyncExternalStore(
    subscribeStats,
    getStatsSnapshot,
    getServerStatsSnapshot
  );

  // Lobby Setup state
  const [roleOverride, setRoleOverride] = React.useState<string | null>(null);
  const [companyOverride, setCompanyOverride] = React.useState<string | null>(
    null
  );
  const role =
    roleOverride ??
    (userProfile.targetRole.trim() ||
      workspaceDraft.role.trim() ||
      settings.targetRole.trim() ||
      "Full-Stack Engineer");
  const company = companyOverride ?? workspaceDraft.company.trim();
  const [level, setLevel] = React.useState<ExperienceLevel>("Mid-level");
  const [topic, setTopic] = React.useState<FocusTopic>("Full-Stack Mix");
  const [selectedMode, setSelectedMode] =
    React.useState<SessionMode>("interactive-lesson");
  const [provider, setProvider] = React.useState<ProviderId>(
    settings.defaultProvider || DEFAULT_PROVIDER_ID
  );
  const [model, setModel] = React.useState<string>(
    getDefaultModelForProvider(settings.defaultProvider || DEFAULT_PROVIDER_ID) ||
      DEFAULT_MODEL_ID
  );
  const [remainingDay, setRemainingDay] = React.useState<number | null>(null);

  // Navigation view
  const [activeView, setActiveView] = React.useState<ActiveView>("lobby");
  const [isLaunching, setIsLaunching] = React.useState(false);
  const [lobbyError, setLobbyError] = React.useState<ApiErrorState | null>(null);

  // Active Interactive Lesson state
  const [lessonStyle, setLessonStyle] = React.useState<"mixed" | "quiz">("mixed");
  const [lessonTitle, setLessonTitle] = React.useState("");
  const [coachGreeting, setCoachGreeting] = React.useState("");
  const [rounds, setRounds] = React.useState<LessonRound[]>([]);
  const [currentRoundIndex, setCurrentRoundIndex] = React.useState(0);
  const [outcomes, setOutcomes] = React.useState<RoundOutcome[]>([]);
  const [hearts, setHearts] = React.useState(MAX_HEARTS);
  const [heartPulse, setHeartPulse] = React.useState(false);
  const [sessionXp, setSessionXp] = React.useState(0);
  const [sessionStreak, setSessionStreak] = React.useState(0);
  const [bestSessionStreak, setBestSessionStreak] = React.useState(0);
  const [showRoundHint, setShowRoundHint] = React.useState(false);
  const [selectedOptionIndex, setSelectedOptionIndex] = React.useState<
    number | null
  >(null);
  const [openAnswerDraft, setOpenAnswerDraft] = React.useState("");
  const [isGradingOpen, setIsGradingOpen] = React.useState(false);
  const [roundFeedback, setRoundFeedback] = React.useState<RoundFeedback | null>(
    null
  );
  const [lessonError, setLessonError] = React.useState<ApiErrorState | null>(null);
  const [lessonComplete, setLessonComplete] = React.useState(false);
  const [lessonModelInfo, setLessonModelInfo] = React.useState<{
    provider: ProviderId;
    model: string;
  }>({ provider: DEFAULT_PROVIDER_ID, model: DEFAULT_MODEL_ID });

  // Active Live AI Mock Chat state
  const [thread, setThread] = React.useState<ThreadItem[]>([]);
  const [chatHistory, setChatHistory] = React.useState<ChatHistoryEntry[]>([]);
  const [currentQuestion, setCurrentQuestion] = React.useState<string | null>(
    null
  );
  const [questionCount, setQuestionCount] = React.useState(0);
  const [chatSessionXp, setChatSessionXp] = React.useState(0);
  const [expandedHints, setExpandedHints] = React.useState<
    Record<string, boolean>
  >({});
  const [draftAnswer, setDraftAnswer] = React.useState("");
  const [isSubmittingTurn, setIsSubmittingTurn] = React.useState(false);
  const [chatError, setChatError] = React.useState<ApiErrorState | null>(null);

  const chatScrollRef = React.useRef<HTMLDivElement | null>(null);
  const isUserNearBottomRef = React.useRef(true);

  const activeProviderConfig = React.useMemo(
    () => getProviderConfig(provider),
    [provider]
  );

  // Reliable near-bottom auto-scroll for Live Mock Chat
  React.useEffect(() => {
    if (activeView !== "chat") return;
    const el = chatScrollRef.current;
    if (!el || !isUserNearBottomRef.current) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [activeView, thread.length, isSubmittingTurn]);

  const handleChatScroll = () => {
    const el = chatScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    isUserNearBottomRef.current = distanceFromBottom < 120;
  };

  const persistStatsDelta = React.useCallback(
    (delta: { xp?: number; incrementLesson?: boolean; incrementStreak?: boolean }) => {
      const prev = getStatsSnapshot();
      const next: PersistedInterviewStats = {
        totalXp: prev.totalXp + (delta.xp ?? 0),
        streak: delta.incrementStreak ? prev.streak + 1 : prev.streak,
        lessonsCompleted: delta.incrementLesson
          ? prev.lessonsCompleted + 1
          : prev.lessonsCompleted,
      };
      writePersistedStats(next);
    },
    []
  );

  const handleProviderChange = (nextProvider: ProviderId) => {
    setProvider(nextProvider);
    setModel(getDefaultModelForProvider(nextProvider));
  };

  const triggerHeartPulse = React.useCallback(() => {
    setHeartPulse(true);
    window.setTimeout(() => setHeartPulse(false), 450);
  }, []);

  const currentRound: LessonRound | undefined = rounds[currentRoundIndex];

  const launchLesson = React.useCallback(
    async (style: "mixed" | "quiz") => {
      const trimmedRole = role.trim() || "Full-Stack Engineer";
      setIsLaunching(true);
      setLobbyError(null);
      setLessonError(null);

      try {
        const response = await fetch("/api/ai/interview-prep", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "generate-lesson",
            role: trimmedRole,
            company: company.trim() || undefined,
            level,
            topic,
            style,
            provider,
            model,
          }),
        });

        const data = (await response.json().catch(() => null)) as
          | (GenerateLessonResponse & Record<string, unknown>)
          | null;

        if (!response.ok || !data || !Array.isArray(data.rounds) || data.rounds.length === 0) {
          const errState = parseApiError(response.status, data);
          if (activeView === "lesson") {
            setLessonError(errState);
          } else {
            setLobbyError(errState);
          }
          return;
        }

        if (typeof data.rateLimit?.remainingDay === "number") {
          setRemainingDay(data.rateLimit.remainingDay);
        }

        const usedProvider = resolveProviderId(data.providerUsed, provider);
        const usedModel = data.modelUsed || model;

        setLessonStyle(style);
        setLessonTitle(data.lessonTitle || `${topic} Interview Lesson`);
        setCoachGreeting(
          data.coachGreeting ||
            "Let's warm up! Take each round one step at a time."
        );
        setRounds(data.rounds);
        setCurrentRoundIndex(0);
        setOutcomes(data.rounds.map(() => "pending"));
        setHearts(MAX_HEARTS);
        setSessionXp(0);
        setSessionStreak(0);
        setBestSessionStreak(0);
        setShowRoundHint(false);
        setSelectedOptionIndex(null);
        setOpenAnswerDraft("");
        setRoundFeedback(null);
        setLessonComplete(false);
        setLessonModelInfo({ provider: usedProvider, model: usedModel });
        setActiveView("lesson");
      } catch {
        const errState: ApiErrorState = {
          message: "Network error while generating lesson. Please retry.",
          isRateLimit: false,
        };
        if (activeView === "lesson") {
          setLessonError(errState);
        } else {
          setLobbyError(errState);
        }
      } finally {
        setIsLaunching(false);
      }
    },
    [activeView, company, level, model, provider, role, topic]
  );

  const launchMockChat = React.useCallback(async () => {
    const trimmedRole = role.trim() || "Full-Stack Engineer";
    setIsLaunching(true);
    setLobbyError(null);
    setChatError(null);

    try {
      const response = await fetch("/api/ai/interview-prep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "start-chat",
          role: trimmedRole,
          company: company.trim() || undefined,
          level,
          topic,
          provider,
          model,
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | (StartChatResponse & Record<string, unknown>)
        | null;

      if (!response.ok || !data) {
        const errState = parseApiError(response.status, data);
        if (activeView === "chat") {
          setChatError(errState);
        } else {
          setLobbyError(errState);
        }
        return;
      }

      if (typeof data.rateLimit?.remainingDay === "number") {
        setRemainingDay(data.rateLimit.remainingDay);
      }

      const usedProvider = resolveProviderId(data.providerUsed, provider);
      const usedModel = data.modelUsed || model;

      setThread([
        {
          id: `q-${Date.now()}`,
          kind: "question",
          questionNumber: 1,
          question: data.question,
          hint: data.hint,
          keyPoints: Array.isArray(data.keyPoints) ? data.keyPoints : [],
          providerUsed: usedProvider,
          modelUsed: usedModel,
        },
      ]);
      setChatHistory([{ role: "interviewer", content: data.question }]);
      setCurrentQuestion(data.question);
      setQuestionCount(1);
      setChatSessionXp(0);
      setExpandedHints({});
      setDraftAnswer("");
      isUserNearBottomRef.current = true;
      setActiveView("chat");
    } catch {
      const errState: ApiErrorState = {
        message: "Network error while starting mock chat. Please retry.",
        isRateLimit: false,
      };
      if (activeView === "chat") {
        setChatError(errState);
      } else {
        setLobbyError(errState);
      }
    } finally {
      setIsLaunching(false);
    }
  }, [activeView, company, level, model, provider, role, topic]);

  const handleStartSelectedMode = () => {
    if (selectedMode === "mock-chat") {
      void launchMockChat();
    } else if (selectedMode === "quiz-sprint") {
      void launchLesson("quiz");
    } else {
      void launchLesson("mixed");
    }
  };

  // Check MCQ / Boolean round
  const handleCheckChoiceRound = React.useCallback(() => {
    if (
      !currentRound ||
      currentRound.type === "open" ||
      selectedOptionIndex === null ||
      roundFeedback !== null
    ) {
      return;
    }

    const isCorrect = selectedOptionIndex === currentRound.correctIndex;
    const baseXp = currentRound.xpReward || 25;

    if (isCorrect) {
      const nextStreak = sessionStreak + 1;
      const streakBonus = nextStreak >= 2 ? 5 : 0;
      const totalRoundXp = baseXp + streakBonus;

      setSessionStreak(nextStreak);
      setBestSessionStreak((prev) => Math.max(prev, nextStreak));
      setSessionXp((prev) => prev + totalRoundXp);
      setOutcomes((prev) =>
        prev.map((item, idx) => (idx === currentRoundIndex ? "passed" : item))
      );
      setRoundFeedback({
        passed: true,
        xpEarned: totalRoundXp,
        streakBonus,
        headline:
          streakBonus > 0
            ? `Awesome! +${totalRoundXp} XP (+${streakBonus} streak)`
            : `Awesome! +${totalRoundXp} XP`,
        coachText:
          currentRound.explanation ||
          "Spot on! You nailed the core interview concept.",
      });
    } else {
      setSessionStreak(0);
      setHearts((prev) => Math.max(0, prev - 1));
      triggerHeartPulse();
      setOutcomes((prev) =>
        prev.map((item, idx) => (idx === currentRoundIndex ? "failed" : item))
      );
      setRoundFeedback({
        passed: false,
        xpEarned: 0,
        streakBonus: 0,
        headline: "Not quite — here's the key",
        coachText:
          currentRound.explanation ||
          "Good try! Review the highlighted answer above and keep going.",
      });
    }
  }, [
    currentRound,
    currentRoundIndex,
    roundFeedback,
    selectedOptionIndex,
    sessionStreak,
    triggerHeartPulse,
  ]);

  // Grade Open (Talk to Coach) round
  const handleSubmitOpenRound = React.useCallback(async () => {
    const answerText = openAnswerDraft.trim();
    if (
      !currentRound ||
      currentRound.type !== "open" ||
      !answerText ||
      isGradingOpen ||
      roundFeedback !== null
    ) {
      return;
    }

    const trimmedRole = role.trim() || "Full-Stack Engineer";
    setIsGradingOpen(true);
    setLessonError(null);

    try {
      const response = await fetch("/api/ai/interview-prep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "grade-open",
          role: trimmedRole,
          company: company.trim() || undefined,
          level,
          topic: currentRound.topic || topic,
          question: currentRound.coachPrompt,
          answer: answerText,
          keyPoints: currentRound.keyPoints,
          provider,
          model,
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | (GradeOpenResponse & Record<string, unknown>)
        | null;

      if (!response.ok || !data) {
        setLessonError(parseApiError(response.status, data));
        return;
      }

      if (typeof data.rateLimit?.remainingDay === "number") {
        setRemainingDay(data.rateLimit.remainingDay);
      }

      const usedProvider = resolveProviderId(data.providerUsed, provider);
      const usedModel = data.modelUsed || model;
      setLessonModelInfo({ provider: usedProvider, model: usedModel });

      const earnedXp =
        typeof data.xpEarned === "number" && Number.isFinite(data.xpEarned)
          ? Math.max(0, Math.round(data.xpEarned))
          : data.passed
            ? 35
            : 15;
      const score =
        typeof data.score === "number" && Number.isFinite(data.score)
          ? Math.max(0, Math.min(100, Math.round(data.score)))
          : data.passed
            ? 75
            : 45;

      if (data.passed) {
        const nextStreak = sessionStreak + 1;
        setSessionStreak(nextStreak);
        setBestSessionStreak((prev) => Math.max(prev, nextStreak));
        setSessionXp((prev) => prev + earnedXp);
        setOutcomes((prev) =>
          prev.map((item, idx) => (idx === currentRoundIndex ? "passed" : item))
        );
        setRoundFeedback({
          passed: true,
          xpEarned: earnedXp,
          streakBonus: 0,
          score,
          headline: `Great answer! +${earnedXp} XP · ${score}/100`,
          coachText: data.coachReaction,
          strengths: Array.isArray(data.strengths) ? data.strengths : [],
          tip: data.tip,
          idealTakeaway: data.idealTakeaway,
        });
      } else {
        setSessionStreak(0);
        setHearts((prev) => Math.max(0, prev - 1));
        triggerHeartPulse();
        setSessionXp((prev) => prev + earnedXp);
        setOutcomes((prev) =>
          prev.map((item, idx) => (idx === currentRoundIndex ? "failed" : item))
        );
        setRoundFeedback({
          passed: false,
          xpEarned: earnedXp,
          streakBonus: 0,
          score,
          headline: `Keep going! +${earnedXp} XP · ${score}/100`,
          coachText: data.coachReaction,
          strengths: Array.isArray(data.strengths) ? data.strengths : [],
          tip: data.tip,
          idealTakeaway: data.idealTakeaway,
        });
      }
    } catch {
      setLessonError({
        message: "Network error while grading your answer. Please retry.",
        isRateLimit: false,
      });
    } finally {
      setIsGradingOpen(false);
    }
  }, [
    company,
    currentRound,
    currentRoundIndex,
    isGradingOpen,
    level,
    model,
    openAnswerDraft,
    provider,
    role,
    roundFeedback,
    sessionStreak,
    topic,
    triggerHeartPulse,
  ]);

  // Continue to next round or finish lesson
  const handleContinueLesson = React.useCallback(() => {
    if (!roundFeedback) return;

    const isLastRound = currentRoundIndex + 1 >= rounds.length;
    const outOfHearts = hearts <= 0;

    if (isLastRound || outOfHearts) {
      setLessonComplete(true);
      persistStatsDelta({
        xp: sessionXp,
        incrementLesson: true,
        incrementStreak: !outOfHearts,
      });
      return;
    }

    setCurrentRoundIndex((prev) => prev + 1);
    setSelectedOptionIndex(null);
    setOpenAnswerDraft("");
    setShowRoundHint(false);
    setRoundFeedback(null);
    setLessonError(null);
  }, [
    currentRoundIndex,
    hearts,
    persistStatsDelta,
    roundFeedback,
    rounds.length,
    sessionXp,
  ]);

  // Keyboard shortcuts for Interactive Lesson (1-4 to select, Enter to Check/Continue)
  React.useEffect(() => {
    if (activeView !== "lesson" || lessonComplete || !currentRound) return;

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTypingField =
        target &&
        (target.tagName === "TEXTAREA" ||
          target.tagName === "INPUT" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (isTypingField) return;

      if (
        (currentRound.type === "mcq" || currentRound.type === "boolean") &&
        roundFeedback === null
      ) {
        const optionCount = currentRound.options?.length ?? 0;
        const digit = Number(event.key);
        if (digit >= 1 && digit <= optionCount) {
          event.preventDefault();
          setSelectedOptionIndex(digit - 1);
          return;
        }
      }

      if (event.key === "Enter") {
        if (roundFeedback !== null) {
          event.preventDefault();
          handleContinueLesson();
        } else if (
          currentRound.type !== "open" &&
          selectedOptionIndex !== null
        ) {
          event.preventDefault();
          handleCheckChoiceRound();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeView,
    currentRound,
    handleCheckChoiceRound,
    handleContinueLesson,
    lessonComplete,
    roundFeedback,
    selectedOptionIndex,
  ]);

  // Submit Mock Chat turn
  const handleSubmitChatTurn = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const answerText = draftAnswer.trim();
    if (!answerText || !currentQuestion || isSubmittingTurn) return;

    const trimmedRole = role.trim() || "Full-Stack Engineer";
    setIsSubmittingTurn(true);
    setChatError(null);
    isUserNearBottomRef.current = true;

    try {
      const response = await fetch("/api/ai/interview-prep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "chat-turn",
          role: trimmedRole,
          company: company.trim() || undefined,
          level,
          topic,
          question: currentQuestion,
          answer: answerText,
          history: chatHistory,
          provider,
          model,
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | (ChatTurnResponse & Record<string, unknown>)
        | null;

      if (!response.ok || !data) {
        setChatError(parseApiError(response.status, data));
        return;
      }

      if (typeof data.rateLimit?.remainingDay === "number") {
        setRemainingDay(data.rateLimit.remainingDay);
      }

      const usedProvider = resolveProviderId(data.providerUsed, provider);
      const usedModel = data.modelUsed || model;
      const earnedXp = computeChatXp(data.score);

      setChatSessionXp((prev) => prev + earnedXp);
      persistStatsDelta({ xp: earnedXp });

      const nextNum = questionCount + 1;
      const now = Date.now();
      const newItems: ThreadItem[] = [
        {
          id: `ans-${now}`,
          kind: "answer",
          answer: answerText,
        },
        {
          id: `eval-${now}`,
          kind: "evaluation",
          score: data.score,
          xpEarned: earnedXp,
          verdict: data.verdict,
          strengths: Array.isArray(data.strengths) ? data.strengths : [],
          improvements: Array.isArray(data.improvements)
            ? data.improvements
            : [],
          idealTakeaway: data.idealTakeaway,
          providerUsed: usedProvider,
          modelUsed: usedModel,
        },
        {
          id: `q-${now}`,
          kind: "question",
          questionNumber: nextNum,
          question: data.nextQuestion,
          hint: data.nextHint,
          providerUsed: usedProvider,
          modelUsed: usedModel,
        },
      ];

      setThread((prev) => [...prev, ...newItems]);
      setChatHistory((prev) => [
        ...prev,
        { role: "candidate", content: answerText },
        { role: "interviewer", content: data.nextQuestion },
      ]);
      setCurrentQuestion(data.nextQuestion);
      setQuestionCount(nextNum);
      setDraftAnswer("");
    } catch {
      setChatError({
        message: "Network error while evaluating your answer. Please retry.",
        isRateLimit: false,
      });
    } finally {
      setIsSubmittingTurn(false);
    }
  };

  const toggleChatHint = (itemId: string) => {
    setExpandedHints((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  };

  const passedRoundsCount = outcomes.filter((o) => o === "passed").length;
  const completedRoundsCount = outcomes.filter((o) => o !== "pending").length;
  const lessonAccuracy =
    completedRoundsCount > 0
      ? Math.round((passedRoundsCount / completedRoundsCount) * 100)
      : 0;

  // =========================================================================
  // VIEW 1: SETUP LOBBY
  // =========================================================================
  if (activeView === "lobby") {
    const startButtonLabel =
      selectedMode === "mock-chat"
        ? "Start Mock Chat"
        : selectedMode === "quiz-sprint"
          ? "Start Quiz Sprint"
          : "Start Lesson";

    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
        {/* Top Gamified Stats Strip + Compact Provider/Model Bar */}
        <div
          className={`${OUTER_SURFACE_CLASS} flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5`}
        >
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
              <Zap className="size-3.5 fill-current" />
              <span>{stats.totalXp} XP</span>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-orange-500/30 bg-orange-500/10 px-3 py-1 text-xs font-semibold text-orange-700 dark:text-orange-300">
              <Flame className="size-3.5 fill-current" />
              <span>{stats.streak} Streak</span>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <Trophy className="size-3.5" />
              <span>
                {stats.lessonsCompleted}{" "}
                {stats.lessonsCompleted === 1 ? "Lesson" : "Lessons"}
              </span>
            </div>
            {remainingDay !== null && (
              <Badge
                variant="outline"
                className="rounded-full border-black/[0.09] px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground dark:border-white/[0.08]"
              >
                {remainingDay} AI calls left today
              </Badge>
            )}
          </div>

          {/* Compact Gemini / Groq Symbol Switcher + Model Dropdown */}
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-full border border-black/[0.09] bg-white p-0.5 dark:border-white/[0.08] dark:bg-[#171920]">
              {AI_PROVIDERS.map((p) => {
                const isActive = provider === p.id;
                const tooltipModel = isActive
                  ? model
                  : getDefaultModelForProvider(p.id);
                const tooltipText = `${p.shortLabel} · ${tooltipModel}`;
                return (
                  <button
                    key={p.id}
                    type="button"
                    title={tooltipText}
                    aria-label={tooltipText}
                    onClick={() => handleProviderChange(p.id)}
                    className={`group relative flex size-8 cursor-pointer items-center justify-center rounded-full transition-all ${
                      isActive
                        ? p.id === "groq"
                          ? "bg-[#0b0d12] text-white ring-1 ring-black/20 shadow-xs dark:bg-white/[0.14] dark:text-white dark:ring-white/30"
                          : "bg-[#4285F4]/12 ring-1 ring-[#9B72CB]/45 shadow-xs dark:bg-[#4285F4]/20 dark:ring-[#9B72CB]/55"
                        : "opacity-60 hover:bg-black/[0.04] hover:opacity-100 dark:hover:bg-[#1e212b]"
                    }`}
                  >
                    {p.id === "groq" ? (
                      <GroqBrandIcon className="size-4" />
                    ) : (
                      <GeminiBrandIcon className="size-4" />
                    )}
                    <span className="pointer-events-none absolute -top-9 left-1/2 z-20 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-black/[0.09] bg-white px-2 py-0.5 text-[11px] font-medium text-foreground shadow-sm group-hover:block dark:border-white/[0.08] dark:bg-[#171920]">
                      {tooltipText}
                    </span>
                  </button>
                );
              })}
            </div>

            <select
              aria-label="AI Model"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className={SELECT_CLASS}
            >
              {activeProviderConfig.models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Hero Title + Role & Topic Picker */}
        <div className={`${OUTER_SURFACE_CLASS} space-y-5 p-5 sm:p-6`}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5">
              <CoachAvatar />
              <div>
                <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                  Coach Pilot · Interview Studio
                </h1>
                <p className="text-xs text-muted-foreground sm:text-sm">
                  Bite-sized interactive lessons, rapid myth-busters, and live AI
                  mock interviews.
                </p>
              </div>
            </div>
          </div>

          {lobbyError && (
            <ErrorBanner
              error={lobbyError}
              onDismiss={() => setLobbyError(null)}
            />
          )}

          {/* Role & Company Inputs */}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="duo-role" className="text-xs font-medium">
                Target Role
              </Label>
              <Input
                id="duo-role"
                value={role}
                onChange={(e) => setRoleOverride(e.target.value)}
                placeholder="e.g. Full-Stack Engineer"
                className="h-10 rounded-xl border-black/[0.09] bg-white text-sm dark:border-white/[0.08] dark:bg-[#171920] dark:hover:bg-[#1e212b]"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="duo-company" className="text-xs font-medium">
                Company (Optional)
              </Label>
              <Input
                id="duo-company"
                value={company}
                onChange={(e) => setCompanyOverride(e.target.value)}
                placeholder="e.g. Stripe, Vercel, Google"
                className="h-10 rounded-xl border-black/[0.09] bg-white text-sm dark:border-white/[0.08] dark:bg-[#171920] dark:hover:bg-[#1e212b]"
              />
            </div>
          </div>

          {/* Experience Level Pill Row */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              Experience Level
            </p>
            <div className="flex flex-wrap gap-2">
              {EXPERIENCE_LEVELS.map((lvl) => {
                const isActive = level === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLevel(lvl)}
                    className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                        ? "bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-xs"
                        : "border border-black/[0.09] bg-white text-foreground hover:bg-black/[0.03] dark:border-white/[0.08] dark:bg-[#171920] dark:hover:bg-[#1e212b]"
                    }`}
                  >
                    {lvl}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Focus Topic Pill Row */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              Focus Topic
            </p>
            <div className="flex flex-wrap gap-2">
              {FOCUS_TOPICS.map((t) => {
                const isActive = topic === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTopic(t)}
                    className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                        ? "bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-xs"
                        : "border border-black/[0.09] bg-white text-foreground hover:bg-black/[0.03] dark:border-white/[0.08] dark:bg-[#171920] dark:hover:bg-[#1e212b]"
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 3 Interactive Session Mode Cards */}
        <div className="space-y-4">
          <div className="grid gap-3.5 md:grid-cols-3">
            {/* Mode 1: Interactive Lesson (Default) */}
            <button
              type="button"
              onClick={() => setSelectedMode("interactive-lesson")}
              className={`group flex cursor-pointer flex-col justify-between rounded-2xl border p-5 text-left transition-all ${
                selectedMode === "interactive-lesson"
                  ? "border-[var(--accent,var(--primary))] bg-white ring-2 ring-[var(--accent,var(--primary))]/25 dark:bg-[#171920]"
                  : "border-black/[0.09] bg-white hover:border-black/20 dark:border-white/[0.08] dark:bg-[#111216] dark:hover:bg-[#171920]"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-[var(--accent,var(--primary))]/15 text-[var(--accent,var(--primary))]">
                    <Sparkles className="size-5" />
                  </div>
                  <Badge
                    variant="secondary"
                    className="rounded-full text-[11px] font-medium"
                  >
                    Recommended
                  </Badge>
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-semibold tracking-tight">
                    Interactive Lesson (AI Chat + Quiz)
                  </h2>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    5-round mixed session: talk with Coach Pilot, answer MCQs
                    &amp; True/False myth-busters, earn XP &amp; keep your
                    hearts!
                  </p>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                  <Zap className="size-3" /> Up to 170 XP
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 text-rose-500">
                  <Heart className="size-3 fill-current" /> 3 Hearts
                </span>
              </div>
            </button>

            {/* Mode 2: Live AI Mock Chat */}
            <button
              type="button"
              onClick={() => setSelectedMode("mock-chat")}
              className={`group flex cursor-pointer flex-col justify-between rounded-2xl border p-5 text-left transition-all ${
                selectedMode === "mock-chat"
                  ? "border-[var(--accent,var(--primary))] bg-white ring-2 ring-[var(--accent,var(--primary))]/25 dark:bg-[#171920]"
                  : "border-black/[0.09] bg-white hover:border-black/20 dark:border-white/[0.08] dark:bg-[#111216] dark:hover:bg-[#171920]"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
                    <MessageSquare className="size-5" />
                  </div>
                  <Badge
                    variant="outline"
                    className="rounded-full border-black/[0.09] text-[11px] font-medium dark:border-white/[0.08]"
                  >
                    1-on-1 Live
                  </Badge>
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-semibold tracking-tight">
                    Live AI Mock Chat
                  </h2>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Free-flowing 1-on-1 conversation with your AI interviewer,
                    live feedback &amp; XP every turn.
                  </p>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                  <Zap className="size-3" /> +15–40 XP / turn
                </span>
                <span>·</span>
                <span>100-pt rubric</span>
              </div>
            </button>

            {/* Mode 3: Rapid Quiz Sprint */}
            <button
              type="button"
              onClick={() => setSelectedMode("quiz-sprint")}
              className={`group flex cursor-pointer flex-col justify-between rounded-2xl border p-5 text-left transition-all ${
                selectedMode === "quiz-sprint"
                  ? "border-[var(--accent,var(--primary))] bg-white ring-2 ring-[var(--accent,var(--primary))]/25 dark:bg-[#171920]"
                  : "border-black/[0.09] bg-white hover:border-black/20 dark:border-white/[0.08] dark:bg-[#111216] dark:hover:bg-[#171920]"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    <Zap className="size-5" />
                  </div>
                  <Badge
                    variant="outline"
                    className="rounded-full border-black/[0.09] text-[11px] font-medium dark:border-white/[0.08]"
                  >
                    Fast Drill
                  </Badge>
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-semibold tracking-tight">
                    Rapid Quiz Sprint
                  </h2>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    5 fast MCQ &amp; True/False challenges with instant check
                    banners &amp; streak bonuses.
                  </p>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
                <span className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400">
                  <Flame className="size-3" /> Streak bonuses
                </span>
                <span>·</span>
                <span>Keys 1–4</span>
              </div>
            </button>
          </div>

          {/* Primary Start CTA */}
          <div className="flex items-center justify-end">
            <Button
              type="button"
              onClick={handleStartSelectedMode}
              disabled={isLaunching}
              className={`h-11 px-7 text-sm font-semibold ${PRIMARY_BTN_CLASS}`}
            >
              {isLaunching ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Preparing your session...
                </>
              ) : (
                <>
                  {startButtonLabel}
                  <ArrowRight className="size-4" />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: ACTIVE INTERACTIVE LESSON STAGE (Mixed Lesson & Quiz Sprint)
  // =========================================================================
  if (activeView === "lesson") {
    const totalRounds = rounds.length || 5;

    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
        {/* Top Gamified HUD Bar */}
        <div
          className={`${OUTER_SURFACE_CLASS} flex items-center gap-3 px-4 py-3 sm:gap-4 sm:px-5`}
        >
          <button
            type="button"
            onClick={() => setActiveView("lobby")}
            aria-label="Exit lesson"
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-black/[0.09] bg-white text-muted-foreground transition-colors hover:text-foreground dark:border-white/[0.08] dark:bg-[#171920] dark:hover:bg-[#1e212b]"
          >
            <X className="size-4" />
          </button>

          {/* Segmented Progress Bar */}
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
              <span className="truncate">
                {lessonTitle || `${topic} Lesson`}
              </span>
              <span className="shrink-0 tabular-nums">
                Round {Math.min(currentRoundIndex + 1, totalRounds)} /{" "}
                {totalRounds}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {Array.from({ length: totalRounds }).map((_, idx) => {
                const state = outcomes[idx] ?? "pending";
                const isCurrent = !lessonComplete && idx === currentRoundIndex;
                const isFilled = state !== "pending" || lessonComplete;
                return (
                  <div
                    key={idx}
                    className="h-2.5 overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/[0.08]"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        state === "failed"
                          ? "w-full bg-rose-500"
                          : isFilled
                            ? "w-full bg-[var(--accent,var(--primary))]"
                            : isCurrent
                              ? "w-1/2 bg-[var(--accent,var(--primary))]/60"
                              : "w-0"
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Streak, Session XP & Hearts */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div
              className="hidden items-center gap-1 rounded-full border border-orange-500/30 bg-orange-500/10 px-2.5 py-1 text-xs font-semibold text-orange-600 sm:inline-flex dark:text-orange-300"
              title="Current streak"
            >
              <Flame className="size-3.5 fill-current" />
              <span className="tabular-nums">{sessionStreak}</span>
            </div>

            <div
              className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300"
              title="Session XP"
            >
              <Zap className="size-3.5 fill-current" />
              <span className="tabular-nums">+{sessionXp} XP</span>
            </div>

            <div
              className={`flex items-center gap-0.5 transition-transform duration-200 ${
                heartPulse ? "scale-110 -rotate-3" : ""
              }`}
              aria-label={`${hearts} of ${MAX_HEARTS} hearts remaining`}
            >
              {Array.from({ length: MAX_HEARTS }).map((_, idx) => {
                const filled = idx < hearts;
                return (
                  <Heart
                    key={idx}
                    className={`size-4 transition-all duration-200 ${
                      filled
                        ? "fill-rose-500 text-rose-500"
                        : "text-muted-foreground/35"
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Celebratory Lesson Complete Card */}
        {lessonComplete ? (
          <div
            className={`${OUTER_SURFACE_CLASS} flex flex-col items-center gap-6 px-6 py-8 text-center sm:px-8 sm:py-10`}
          >
            <div className="flex size-16 items-center justify-center rounded-full bg-[var(--accent,var(--primary))]/15 text-[var(--accent,var(--primary))] ring-4 ring-[var(--accent,var(--primary))]/20">
              {hearts > 0 ? (
                <Trophy className="size-8" />
              ) : (
                <Sparkles className="size-8" />
              )}
            </div>

            <div className="space-y-1.5">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                {hearts > 0 ? "Lesson Complete!" : "Out of Hearts — Nice Try!"}
              </h2>
              <p className="text-sm text-muted-foreground">
                {hearts > 0
                  ? `Awesome work on ${topic} for ${role.trim() || "your target role"}. Your XP and streak are saved!`
                  : `You still earned +${sessionXp} XP and sharpened your instincts. Ready for another round?`}
              </p>
            </div>

            {/* Big Metric Tiles */}
            <div className="grid w-full max-w-lg grid-cols-3 gap-3">
              <div className={`${INNER_CARD_CLASS} flex flex-col items-center p-4`}>
                <span className="text-[11px] font-medium text-muted-foreground">
                  XP Earned
                </span>
                <span className="mt-1 inline-flex items-center gap-1 text-xl font-bold text-amber-600 dark:text-amber-300">
                  <Zap className="size-4 fill-current" />+{sessionXp}
                </span>
              </div>
              <div className={`${INNER_CARD_CLASS} flex flex-col items-center p-4`}>
                <span className="text-[11px] font-medium text-muted-foreground">
                  Accuracy
                </span>
                <span className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-300">
                  {lessonAccuracy}%
                </span>
              </div>
              <div className={`${INNER_CARD_CLASS} flex flex-col items-center p-4`}>
                <span className="text-[11px] font-medium text-muted-foreground">
                  Best Streak
                </span>
                <span className="mt-1 inline-flex items-center gap-1 text-xl font-bold text-orange-600 dark:text-orange-300">
                  <Flame className="size-4 fill-current" />
                  {bestSessionStreak}
                </span>
              </div>
            </div>

            {/* Round-by-Round Pass/Fail Dots */}
            <div className="flex flex-col items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                Round Breakdown
              </span>
              <div className="flex items-center gap-2.5">
                {outcomes.map((outcome, idx) => (
                  <div
                    key={idx}
                    title={`Round ${idx + 1}: ${outcome}`}
                    className={`flex size-9 items-center justify-center rounded-full border text-xs font-semibold ${
                      outcome === "passed"
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : outcome === "failed"
                          ? "border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300"
                          : "border-black/[0.09] bg-white text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920]"
                    }`}
                  >
                    {outcome === "passed" ? (
                      <Check className="size-4" />
                    ) : outcome === "failed" ? (
                      <X className="size-4" />
                    ) : (
                      idx + 1
                    )}
                  </div>
                ))}
              </div>
            </div>

            {lessonError && (
              <div className="w-full max-w-lg text-left">
                <ErrorBanner
                  error={lessonError}
                  onDismiss={() => setLessonError(null)}
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveView("lobby")}
                className="h-10 rounded-full border-black/[0.09] bg-white px-5 dark:border-white/[0.08] dark:bg-[#171920] dark:hover:bg-[#1e212b]"
              >
                Back to Lobby
              </Button>
              <Button
                type="button"
                onClick={() => void launchLesson(lessonStyle)}
                disabled={isLaunching}
                className={`h-10 px-6 font-semibold ${PRIMARY_BTN_CLASS}`}
              >
                {isLaunching ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    Start Next Lesson
                    <ArrowRight className="size-4" />
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : currentRound ? (
          <div className={`${OUTER_SURFACE_CLASS} flex flex-col gap-5 p-5 sm:p-6`}>
            {/* Optional Coach Greeting on Round 1 */}
            {currentRoundIndex === 0 && coachGreeting && (
              <div className="flex items-center justify-between gap-2 border-b border-black/[0.07] pb-3 dark:border-white/[0.07]">
                <p className="text-xs text-muted-foreground">{coachGreeting}</p>
                <ProviderSymbolBadge
                  providerId={lessonModelInfo.provider}
                  modelName={lessonModelInfo.model}
                />
              </div>
            )}

            {/* Conversational Coach Speech Bubble */}
            <div className="flex items-start gap-3.5">
              <CoachAvatar />
              <div className={`${INNER_CARD_CLASS} flex-1 space-y-3 p-4 sm:p-5`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant="secondary"
                      className="rounded-full text-[11px] font-semibold"
                    >
                      {getRoundTypeLabel(currentRound.type)}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {currentRound.topic}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-300">
                      +{currentRound.xpReward || (currentRound.type === "open" ? 40 : 25)}{" "}
                      XP
                    </span>
                    {currentRound.hint && (
                      <button
                        type="button"
                        onClick={() => setShowRoundHint((prev) => !prev)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-black/[0.09] bg-white px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground dark:border-white/[0.08] dark:bg-[#111216] dark:hover:bg-[#1e212b]"
                      >
                        <Lightbulb className="size-3 text-amber-500" />
                        {showRoundHint ? "Hide hint" : "Need a hint?"}
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-base font-medium leading-relaxed text-foreground sm:text-[17px]">
                  {currentRound.coachPrompt}
                </p>

                {showRoundHint && currentRound.hint && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                    <span className="font-semibold">Coach Hint: </span>
                    {currentRound.hint}
                  </div>
                )}
              </div>
            </div>

            {lessonError && (
              <ErrorBanner
                error={lessonError}
                onDismiss={() => setLessonError(null)}
              />
            )}

            {/* Interactive Challenge Area */}
            {currentRound.type === "mcq" || currentRound.type === "boolean" ? (
              <div className="space-y-4">
                <div
                  className={`grid gap-2.5 ${
                    currentRound.type === "boolean"
                      ? "sm:grid-cols-2"
                      : "grid-cols-1"
                  }`}
                >
                  {(currentRound.options ?? []).map((optionText, idx) => {
                    const isSelected = selectedOptionIndex === idx;
                    const isChecked = roundFeedback !== null;
                    const isCorrectOption = idx === currentRound.correctIndex;

                    let cardStyle =
                      "border-black/[0.09] bg-white hover:border-black/25 dark:border-white/[0.08] dark:bg-[#171920] dark:hover:bg-[#1e212b]";
                    let keyBadgeStyle =
                      "border-black/[0.12] bg-white text-muted-foreground dark:border-white/[0.12] dark:bg-[#111216]";

                    if (!isChecked && isSelected) {
                      cardStyle =
                        "border-[var(--accent,var(--primary))] bg-[var(--accent,var(--primary))]/[0.07] ring-2 ring-[var(--accent,var(--primary))]/25 dark:bg-[#1e212b]";
                      keyBadgeStyle =
                        "border-[var(--accent,var(--primary))] bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))]";
                    } else if (isChecked && isCorrectOption) {
                      cardStyle =
                        "border-emerald-500 bg-emerald-500/12 text-emerald-950 dark:text-emerald-100";
                      keyBadgeStyle =
                        "border-emerald-500 bg-emerald-500 text-white";
                    } else if (isChecked && isSelected && !isCorrectOption) {
                      cardStyle =
                        "border-rose-500 bg-rose-500/12 text-rose-950 dark:text-rose-100";
                      keyBadgeStyle = "border-rose-500 bg-rose-500 text-white";
                    } else if (isChecked) {
                      cardStyle =
                        "border-black/[0.07] bg-white opacity-60 dark:border-white/[0.06] dark:bg-[#171920]";
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isChecked}
                        onClick={() => setSelectedOptionIndex(idx)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border-2 px-4 py-3.5 text-left transition-all disabled:cursor-default ${cardStyle}`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex size-7 shrink-0 items-center justify-center rounded-lg border text-xs font-bold transition-colors ${keyBadgeStyle}`}
                          >
                            {idx + 1}
                          </span>
                          <span className="text-sm font-medium leading-snug">
                            {optionText}
                          </span>
                        </div>

                        {isChecked && isCorrectOption && (
                          <CheckCircle2 className="size-5 shrink-0 text-emerald-500" />
                        )}
                        {isChecked && isSelected && !isCorrectOption && (
                          <XCircle className="size-5 shrink-0 text-rose-500" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {roundFeedback === null && (
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span className="hidden text-xs text-muted-foreground sm:inline">
                      Tip: Press{" "}
                      <kbd className="rounded border border-black/[0.12] px-1.5 py-0.5 text-[11px] dark:border-white/[0.14]">
                        1
                      </kbd>
                      –
                      <kbd className="rounded border border-black/[0.12] px-1.5 py-0.5 text-[11px] dark:border-white/[0.14]">
                        {currentRound.options?.length ?? 4}
                      </kbd>{" "}
                      to pick,{" "}
                      <kbd className="rounded border border-black/[0.12] px-1.5 py-0.5 text-[11px] dark:border-white/[0.14]">
                        Enter
                      </kbd>{" "}
                      to check.
                    </span>
                    <Button
                      type="button"
                      onClick={handleCheckChoiceRound}
                      disabled={selectedOptionIndex === null}
                      className={`ml-auto h-10 px-6 font-semibold ${PRIMARY_BTN_CLASS}`}
                    >
                      Check Answer
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              /* Open (Talk to Coach) Challenge */
              <div className="space-y-3">
                <Textarea
                  value={openAnswerDraft}
                  onChange={(e) => setOpenAnswerDraft(e.target.value)}
                  disabled={isGradingOpen || roundFeedback !== null}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                      e.preventDefault();
                      void handleSubmitOpenRound();
                    }
                  }}
                  placeholder="Reply to Coach Pilot in your own words..."
                  rows={4}
                  className="min-h-[116px] resize-none rounded-xl border-black/[0.09] bg-white p-3.5 text-sm leading-relaxed dark:border-white/[0.08] dark:bg-[#171920]"
                />

                {isGradingOpen ? (
                  <div className="flex items-center gap-3 rounded-xl border border-[var(--accent,var(--primary))]/30 bg-[var(--accent,var(--primary))]/10 px-4 py-3 text-sm font-medium text-foreground">
                    <Loader2 className="size-4 animate-spin text-[var(--accent,var(--primary))]" />
                    <span className="animate-pulse">
                      Coach is listening &amp; grading...
                    </span>
                  </div>
                ) : (
                  roundFeedback === null && (
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs text-muted-foreground">
                        Press Ctrl/Cmd + Enter to send
                      </span>
                      <Button
                        type="button"
                        onClick={() => void handleSubmitOpenRound()}
                        disabled={!openAnswerDraft.trim()}
                        className={`h-10 px-6 font-semibold ${PRIMARY_BTN_CLASS}`}
                      >
                        <Send className="size-4" />
                        Send Answer
                      </Button>
                    </div>
                  )
                )}
              </div>
            )}

            {/* Feedback Banner */}
            {roundFeedback && (
              <div
                className={`space-y-3 rounded-2xl border-2 p-4 sm:p-5 ${
                  roundFeedback.passed
                    ? "border-emerald-500/45 bg-emerald-500/10"
                    : "border-rose-500/45 bg-rose-500/10"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {roundFeedback.passed ? (
                      <CheckCircle2 className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <XCircle className="size-5 shrink-0 text-rose-600 dark:text-rose-400" />
                    )}
                    <h3
                      className={`text-base font-bold ${
                        roundFeedback.passed
                          ? "text-emerald-800 dark:text-emerald-200"
                          : "text-rose-800 dark:text-rose-200"
                      }`}
                    >
                      {roundFeedback.headline}
                    </h3>
                  </div>

                  {typeof roundFeedback.score === "number" && (
                    <Badge
                      variant="outline"
                      className={`rounded-full font-semibold ${getScoreBadgeClass(
                        roundFeedback.score
                      )}`}
                    >
                      {roundFeedback.score}/100
                    </Badge>
                  )}
                </div>

                <p className="text-sm leading-relaxed text-foreground">
                  {roundFeedback.coachText}
                </p>

                {roundFeedback.strengths &&
                  roundFeedback.strengths.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        What worked well
                      </p>
                      <ul className="list-disc space-y-0.5 pl-4 text-xs text-foreground/90">
                        {roundFeedback.strengths.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                {roundFeedback.tip && (
                  <p className="text-xs leading-relaxed text-foreground/90">
                    <span className="font-semibold">Coach Tip: </span>
                    {roundFeedback.tip}
                  </p>
                )}

                {roundFeedback.idealTakeaway && (
                  <div className="rounded-xl border border-black/[0.08] bg-white px-3.5 py-2.5 text-xs leading-relaxed text-foreground dark:border-white/[0.08] dark:bg-[#111216]">
                    <span className="font-semibold">Ideal Takeaway: </span>
                    {roundFeedback.idealTakeaway}
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <Button
                    type="button"
                    onClick={handleContinueLesson}
                    className={`h-10 rounded-full px-6 font-semibold shadow-sm ${
                      roundFeedback.passed
                        ? "bg-emerald-600 text-white hover:bg-emerald-700"
                        : "bg-rose-600 text-white hover:bg-rose-700"
                    }`}
                  >
                    {roundFeedback.passed ? "Continue" : "Got it, Continue"}
                    <ArrowRight className="size-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: ACTIVE LIVE AI MOCK CHAT STAGE
  // =========================================================================
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col">
      <div
        className={`${OUTER_SURFACE_CLASS} flex h-[calc(100dvh-9rem)] min-h-[520px] flex-col overflow-hidden`}
      >
        {/* Top Compact Chat Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-black/[0.08] px-4 py-3 dark:border-white/[0.08]">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setActiveView("lobby")}
              aria-label="Back to lobby"
              className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-black/[0.09] bg-white text-muted-foreground transition-colors hover:text-foreground dark:border-white/[0.08] dark:bg-[#171920] dark:hover:bg-[#1e212b]"
            >
              <X className="size-4" />
            </button>
            <CoachAvatar size="sm" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-semibold">
                  Live AI Mock Chat
                </h1>
                <ProviderSymbolBadge providerId={provider} modelName={model} />
              </div>
              <p className="truncate text-xs text-muted-foreground">
                {role.trim() || "Full-Stack Engineer"}
                {company.trim() ? ` · ${company.trim()}` : ""} · {level} ·{" "}
                {topic}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
              <Zap className="size-3.5 fill-current" />
              <span className="tabular-nums">+{chatSessionXp} XP</span>
            </div>

            {remainingDay !== null && (
              <Badge
                variant="outline"
                className="hidden rounded-full border-black/[0.09] text-[11px] font-medium text-muted-foreground sm:inline-flex dark:border-white/[0.08]"
              >
                {remainingDay} left
              </Badge>
            )}

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isLaunching || isSubmittingTurn}
              onClick={() => void launchMockChat()}
              className="h-8 gap-1.5 rounded-full border-black/[0.09] bg-white px-3 text-xs dark:border-white/[0.08] dark:bg-[#171920] dark:hover:bg-[#1e212b]"
            >
              <RotateCcw className="size-3.5" />
              Restart
            </Button>
          </div>
        </div>

        {/* Scrollable Conversation Stream */}
        <div
          ref={chatScrollRef}
          onScroll={handleChatScroll}
          className={`flex min-h-0 flex-1 flex-col gap-4 p-4 sm:p-5 ${SCROLL_AREA_CLASS}`}
        >
          {chatError && (
            <div className="shrink-0">
              <ErrorBanner
                error={chatError}
                onDismiss={() => setChatError(null)}
              />
            </div>
          )}

          {thread.map((item) => {
            if (item.kind === "question") {
              const isHintOpen = !!expandedHints[item.id];
              return (
                <div key={item.id} className="flex shrink-0 items-start gap-3">
                  <CoachAvatar size="sm" />
                  <div
                    className={`${INNER_CARD_CLASS} max-w-[88%] flex-1 space-y-2.5 p-4`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant="secondary"
                          className="rounded-full text-[11px]"
                        >
                          Question {item.questionNumber}
                        </Badge>
                        <ProviderSymbolBadge
                          providerId={item.providerUsed}
                          modelName={item.modelUsed}
                        />
                      </div>

                      {item.hint && (
                        <button
                          type="button"
                          onClick={() => toggleChatHint(item.id)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-black/[0.09] bg-white px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground dark:border-white/[0.08] dark:bg-[#111216] dark:hover:bg-[#1e212b]"
                        >
                          <Lightbulb className="size-3 text-amber-500" />
                          {isHintOpen ? "Hide hint" : "Need a hint?"}
                          {isHintOpen ? (
                            <ChevronUp className="size-3" />
                          ) : (
                            <ChevronDown className="size-3" />
                          )}
                        </button>
                      )}
                    </div>

                    <p className="text-sm font-medium leading-relaxed text-foreground sm:text-[15px]">
                      {item.question}
                    </p>

                    {isHintOpen && item.hint && (
                      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                        <p>
                          <span className="font-semibold">Coach Hint: </span>
                          {item.hint}
                        </p>
                        {item.keyPoints && item.keyPoints.length > 0 && (
                          <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
                            {item.keyPoints.map((kp, idx) => (
                              <li key={idx}>{kp}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            }

            if (item.kind === "answer") {
              return (
                <div key={item.id} className="flex shrink-0 justify-end">
                  <div className="max-w-[82%] rounded-2xl rounded-br-md bg-[var(--accent,var(--primary))] px-4 py-3 text-sm leading-relaxed text-[var(--accent-ink,var(--primary-foreground))] shadow-xs">
                    <p className="whitespace-pre-wrap">{item.answer}</p>
                  </div>
                </div>
              );
            }

            // Evaluation Card
            return (
              <div key={item.id} className="flex shrink-0 items-start gap-3">
                <div className="size-8 shrink-0" aria-hidden="true" />
                <div
                  className={`${INNER_CARD_CLASS} max-w-[88%] flex-1 space-y-3 p-4`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className={`rounded-full font-semibold ${getScoreBadgeClass(
                          item.score
                        )}`}
                      >
                        {item.score}/100 · {item.verdict}
                      </Badge>
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        <Zap className="size-3 fill-current" />+{item.xpEarned}{" "}
                        XP
                      </span>
                    </div>
                    <ProviderSymbolBadge
                      providerId={item.providerUsed}
                      modelName={item.modelUsed}
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {item.strengths.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          Strengths
                        </p>
                        <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-foreground/90">
                          {item.strengths.map((s, idx) => (
                            <li key={idx}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {item.improvements.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                          To Improve
                        </p>
                        <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-foreground/90">
                          {item.improvements.map((imp, idx) => (
                            <li key={idx}>{imp}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {item.idealTakeaway && (
                    <div className="rounded-xl border border-black/[0.08] bg-white px-3 py-2.5 text-xs leading-relaxed text-foreground dark:border-white/[0.08] dark:bg-[#111216]">
                      <span className="font-semibold">Ideal Takeaway: </span>
                      {item.idealTakeaway}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {(isSubmittingTurn || isLaunching) && (
            <div className="flex shrink-0 items-start gap-3">
              <CoachAvatar size="sm" />
              <div
                className={`${INNER_CARD_CLASS} inline-flex items-center gap-2.5 px-4 py-3 text-xs font-medium text-muted-foreground`}
              >
                <Loader2 className="size-3.5 animate-spin text-[var(--accent,var(--primary))]" />
                <span className="animate-pulse">Coach is thinking...</span>
              </div>
            </div>
          )}
        </div>

        {/* Compact Bottom Reply Composer */}
        <form
          onSubmit={handleSubmitChatTurn}
          className="flex shrink-0 items-end gap-2.5 border-t border-black/[0.08] bg-white p-3 sm:p-4 dark:border-white/[0.08] dark:bg-[#111216]"
        >
          <Textarea
            value={draftAnswer}
            onChange={(e) => setDraftAnswer(e.target.value)}
            disabled={isSubmittingTurn || isLaunching || !currentQuestion}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                void handleSubmitChatTurn();
              }
            }}
            placeholder="Type your answer to Coach Pilot... (Ctrl/Cmd + Enter to send)"
            rows={2}
            className="min-h-[48px] max-h-36 flex-1 resize-none rounded-xl border-black/[0.09] bg-white px-3.5 py-2.5 text-sm dark:border-white/[0.08] dark:bg-[#171920]"
          />
          <Button
            type="submit"
            disabled={
              isSubmittingTurn ||
              isLaunching ||
              !currentQuestion ||
              !draftAnswer.trim()
            }
            className={`h-11 shrink-0 px-5 font-semibold ${PRIMARY_BTN_CLASS}`}
          >
            {isSubmittingTurn ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Send className="size-4" />
            )}
            <span className="hidden sm:inline">Send</span>
          </Button>
        </form>
      </div>
    </div>
  );
}
