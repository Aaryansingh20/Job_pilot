"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Lightbulb,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
  XCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

type StudioTab = "chat" | "quiz";

type RateLimitInfo = {
  remainingDay: number;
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

type QuizQuestion = {
  id: string;
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};

type GenerateQuizResponse = {
  questions: QuizQuestion[];
  modelUsed: string;
  providerUsed: string;
  rateLimit?: RateLimitInfo;
};

type ApiErrorState = {
  message: string;
  isRateLimit: boolean;
  retryAfterSeconds?: number;
};

type ThreadItem =
  | {
      id: string;
      kind: "question";
      questionNumber: number;
      question: string;
      hint: string;
      keyPoints?: string[];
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
      verdict: string;
      strengths: string[];
      improvements: string[];
      idealTakeaway: string;
    };

type ChatHistoryEntry = {
  role: "interviewer" | "candidate";
  content: string;
};

const OPTION_LABELS = ["A", "B", "C", "D"] as const;

const SCROLL_AREA_CLASS =
  "overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

const GLASS_SURFACE_CLASS =
  "rounded-2xl border border-black/[0.09] bg-white/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_42px_-20px_rgba(11,14,13,0.10)] dark:border-white/[0.08] dark:bg-[#111216] dark:shadow-[0_18px_42px_-20px_rgba(0,0,0,0.65)]";

const SELECT_CLASS =
  "h-10 w-full rounded-xl border border-border bg-card px-3 text-sm text-foreground outline-none transition-colors focus:border-[var(--accent,var(--primary))] dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b] dark:[color-scheme:dark]";

const PRIMARY_PILL_CLASS =
  "rounded-full bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-sm transition-colors hover:opacity-90";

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

function getScoreBadgeClass(score: number): string {
  if (score >= 80) {
    return "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
  }
  if (score >= 60) {
    return "border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-300";
  }
  return "border-rose-500/35 bg-rose-500/15 text-rose-700 dark:text-rose-300";
}

function ErrorBanner({ error }: { error: ApiErrorState }) {
  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-xl border p-3.5 text-sm ${
        error.isRateLimit
          ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
          : "border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200"
      }`}
    >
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
  );
}

export default function InterviewPrepPage() {
  const { settings, workspaceDraft } = useJobPilot();

  // Setup Bar state
  const [role, setRole] = React.useState(
    workspaceDraft.role || settings.targetRole || "Full-Stack Engineer"
  );
  const [company, setCompany] = React.useState(workspaceDraft.company || "");
  const [level, setLevel] = React.useState<ExperienceLevel>("Mid-level");
  const [topic, setTopic] = React.useState<FocusTopic>("Full-Stack Mix");
  const [provider, setProvider] = React.useState<ProviderId>(
    settings.defaultProvider || DEFAULT_PROVIDER_ID
  );
  const [model, setModel] = React.useState<string>(
    getDefaultModelForProvider(settings.defaultProvider || DEFAULT_PROVIDER_ID) ||
      DEFAULT_MODEL_ID
  );
  const [remainingDay, setRemainingDay] = React.useState<number | null>(null);
  const [lastModelUsed, setLastModelUsed] = React.useState<string | null>(null);

  // Active tab
  const [activeTab, setActiveTab] = React.useState<StudioTab>("chat");

  // AI Tutor Chat state
  const [thread, setThread] = React.useState<ThreadItem[]>([]);
  const [chatHistory, setChatHistory] = React.useState<ChatHistoryEntry[]>([]);
  const [currentQuestion, setCurrentQuestion] = React.useState<string | null>(
    null
  );
  const [questionCount, setQuestionCount] = React.useState(0);
  const [expandedHints, setExpandedHints] = React.useState<
    Record<string, boolean>
  >({});
  const [draftAnswer, setDraftAnswer] = React.useState("");
  const [isStartingChat, setIsStartingChat] = React.useState(false);
  const [isSubmittingTurn, setIsSubmittingTurn] = React.useState(false);
  const [chatError, setChatError] = React.useState<ApiErrorState | null>(null);

  // Practice Quiz state
  const [quizQuestions, setQuizQuestions] = React.useState<QuizQuestion[]>([]);
  const [selectedOptions, setSelectedOptions] = React.useState<
    Record<string, number>
  >({});
  const [quizSubmitted, setQuizSubmitted] = React.useState(false);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = React.useState(false);
  const [quizError, setQuizError] = React.useState<ApiErrorState | null>(null);

  const threadEndRef = React.useRef<HTMLDivElement | null>(null);

  const activeProviderConfig = React.useMemo(
    () => getProviderConfig(provider),
    [provider]
  );

  React.useEffect(() => {
    if (thread.length > 0) {
      threadEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [thread.length]);

  const handleProviderChange = (nextProvider: ProviderId) => {
    setProvider(nextProvider);
    setModel(getDefaultModelForProvider(nextProvider));
  };

  const toggleHint = (itemId: string) => {
    setExpandedHints((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  };

  const handleStartMockInterview = async () => {
    const trimmedRole = role.trim() || "Software Engineer";
    setIsStartingChat(true);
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
        setChatError(parseApiError(response.status, data));
        return;
      }

      if (typeof data.rateLimit?.remainingDay === "number") {
        setRemainingDay(data.rateLimit.remainingDay);
      }
      if (data.modelUsed) {
        setLastModelUsed(`${data.providerUsed ?? provider} · ${data.modelUsed}`);
      }

      const qId = `q-${Date.now()}`;
      setThread([
        {
          id: qId,
          kind: "question",
          questionNumber: 1,
          question: data.question,
          hint: data.hint,
          keyPoints: Array.isArray(data.keyPoints) ? data.keyPoints : [],
        },
      ]);
      setChatHistory([{ role: "interviewer", content: data.question }]);
      setCurrentQuestion(data.question);
      setQuestionCount(1);
      setExpandedHints({});
      setDraftAnswer("");
    } catch {
      setChatError({
        message: "Network error while starting mock interview. Please retry.",
        isRateLimit: false,
      });
    } finally {
      setIsStartingChat(false);
    }
  };

  const handleSubmitAnswer = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const answerText = draftAnswer.trim();
    if (!answerText || !currentQuestion || isSubmittingTurn) return;

    const trimmedRole = role.trim() || "Software Engineer";
    setIsSubmittingTurn(true);
    setChatError(null);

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
      if (data.modelUsed) {
        setLastModelUsed(`${data.providerUsed ?? provider} · ${data.modelUsed}`);
      }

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
          verdict: data.verdict,
          strengths: Array.isArray(data.strengths) ? data.strengths : [],
          improvements: Array.isArray(data.improvements)
            ? data.improvements
            : [],
          idealTakeaway: data.idealTakeaway,
        },
        {
          id: `q-${now}`,
          kind: "question",
          questionNumber: nextNum,
          question: data.nextQuestion,
          hint: data.nextHint,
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

  const handleGenerateQuiz = async () => {
    const trimmedRole = role.trim() || "Software Engineer";
    setIsGeneratingQuiz(true);
    setQuizError(null);

    try {
      const response = await fetch("/api/ai/interview-prep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "generate-quiz",
          role: trimmedRole,
          company: company.trim() || undefined,
          level,
          topic,
          count: 5,
          provider,
          model,
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | (GenerateQuizResponse & Record<string, unknown>)
        | null;

      if (!response.ok || !data) {
        setQuizError(parseApiError(response.status, data));
        return;
      }

      if (typeof data.rateLimit?.remainingDay === "number") {
        setRemainingDay(data.rateLimit.remainingDay);
      }
      if (data.modelUsed) {
        setLastModelUsed(`${data.providerUsed ?? provider} · ${data.modelUsed}`);
      }

      setQuizQuestions(Array.isArray(data.questions) ? data.questions : []);
      setSelectedOptions({});
      setQuizSubmitted(false);
    } catch {
      setQuizError({
        message: "Network error while generating quiz. Please retry.",
        isRateLimit: false,
      });
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  const answeredQuizCount = quizQuestions.filter(
    (q) => typeof selectedOptions[q.id] === "number"
  ).length;

  const quizCorrectCount = quizSubmitted
    ? quizQuestions.filter((q) => selectedOptions[q.id] === q.correctIndex)
        .length
    : 0;

  const quizPercentage =
    quizSubmitted && quizQuestions.length > 0
      ? Math.round((quizCorrectCount / quizQuestions.length) * 100)
      : 0;

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className={`${GLASS_SURFACE_CLASS} flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6`}>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
              AI Interview Tutor &amp; Quiz Studio
            </h1>
            {remainingDay !== null && (
              <Badge
                variant="outline"
                className="rounded-full border-emerald-500/35 bg-emerald-500/10 px-3 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
              >
                {remainingDay} AI calls left today
              </Badge>
            )}
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Run a live mock interview with instant rubric scoring or test your
            readiness with tailored 5-question quizzes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {lastModelUsed && (
            <Badge
              variant="secondary"
              className="rounded-full px-3 py-1 text-xs font-normal"
            >
              {lastModelUsed}
            </Badge>
          )}
          <Button
            variant="outline"
            size="sm"
            className="h-9 rounded-full px-4 dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]"
            nativeButton={false}
            render={<Link href="/jobs" />}
          >
            Find Jobs
          </Button>
        </div>
      </div>

      {/* Setup Bar */}
      <Card className={`${GLASS_SURFACE_CLASS} p-5 [--card-spacing:--spacing(4)]`}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1.5">
            <Label htmlFor="setup-role" className="text-xs font-medium">
              Target Role
            </Label>
            <Input
              id="setup-role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g. Full-Stack Engineer"
              className="h-10 rounded-xl bg-card text-sm dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="setup-company" className="text-xs font-medium">
              Company (Optional)
            </Label>
            <Input
              id="setup-company"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="e.g. Stripe, Vercel"
              className="h-10 rounded-xl bg-card text-sm dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="setup-level" className="text-xs font-medium">
              Experience Level
            </Label>
            <select
              id="setup-level"
              value={level}
              onChange={(e) => setLevel(e.target.value as ExperienceLevel)}
              className={SELECT_CLASS}
            >
              {EXPERIENCE_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="setup-provider" className="text-xs font-medium">
              AI Provider
            </Label>
            <select
              id="setup-provider"
              value={provider}
              onChange={(e) =>
                handleProviderChange(e.target.value as ProviderId)
              }
              className={SELECT_CLASS}
            >
              {AI_PROVIDERS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.shortLabel} ({p.name})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="setup-model" className="text-xs font-medium">
              Model
            </Label>
            <select
              id="setup-model"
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

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/60 pt-4">
          <span className="mr-1 text-xs font-medium text-muted-foreground">
            Focus Topic:
          </span>
          {FOCUS_TOPICS.map((t) => {
            const isActive = topic === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTopic(t)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? "bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))]"
                    : "border border-border bg-card text-foreground hover:border-foreground/30 dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]"
                }`}
              >
                {t}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Two Interactive Modes */}
      <Tabs
        value={activeTab}
        onValueChange={(value) => setActiveTab(value as StudioTab)}
        className="w-full"
      >
        <TabsList className="h-auto rounded-full border border-border bg-card p-1 dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none">
          <TabsTrigger
            value="chat"
            className="gap-2 rounded-full px-4 py-2 text-xs sm:text-sm"
          >
            <MessageSquare className="size-4" />
            AI Tutor Chat (Mock Interview)
          </TabsTrigger>
          <TabsTrigger
            value="quiz"
            className="gap-2 rounded-full px-4 py-2 text-xs sm:text-sm"
          >
            <HelpCircle className="size-4" />
            Practice Quiz (5 MCQs)
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: AI TUTOR CHAT */}
        <TabsContent value="chat" className="mt-4">
          <Card className={`${GLASS_SURFACE_CLASS} [--card-spacing:--spacing(5)]`}>
            <CardHeader className="flex flex-col gap-3 border-b border-border/60 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <CardTitle className="text-lg">
                  Live Mock Interview Session
                </CardTitle>
                <CardDescription className="text-xs sm:text-sm">
                  {role.trim() || "Software Engineer"}
                  {company.trim() ? ` at ${company.trim()}` : ""} · {level} ·{" "}
                  {topic}
                </CardDescription>
              </div>
              <Button
                type="button"
                onClick={handleStartMockInterview}
                disabled={isStartingChat || isSubmittingTurn}
                className={`h-10 px-5 ${PRIMARY_PILL_CLASS}`}
              >
                {isStartingChat ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : thread.length > 0 ? (
                  <RotateCcw className="size-4" />
                ) : (
                  <Sparkles className="size-4" />
                )}
                {isStartingChat
                  ? "Starting Interview..."
                  : thread.length > 0
                    ? "Restart Mock Interview"
                    : "Start AI Mock Interview"}
              </Button>
            </CardHeader>

            <CardContent className="flex flex-col gap-4 pt-5">
              {chatError && <ErrorBanner error={chatError} />}

              {thread.length === 0 && !isStartingChat ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 px-6 py-12 text-center dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none">
                  <div className="mb-3 flex size-11 items-center justify-center rounded-full border border-border bg-card dark:border-white/[0.08] dark:bg-[#111216]">
                    <MessageSquare className="size-5 text-muted-foreground" />
                  </div>
                  <h3 className="text-base font-medium">
                    Ready when you are
                  </h3>
                  <p className="mt-1 max-w-md text-sm text-muted-foreground">
                    Click{" "}
                    <span className="font-medium text-foreground">
                      Start AI Mock Interview
                    </span>{" "}
                    to get your first tailored question. Each answer is scored
                    on a 100-point rubric with strengths, improvements, and a
                    follow-up question.
                  </p>
                </div>
              ) : (
                <div
                  className={`flex max-h-[540px] flex-col gap-4 pr-1 ${SCROLL_AREA_CLASS}`}
                >
                  {thread.map((item) => {
                    if (item.kind === "question") {
                      const isHintOpen = !!expandedHints[item.id];
                      return (
                        <div
                          key={item.id}
                          className="rounded-2xl border border-border bg-card p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none"
                        >
                          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Badge
                                variant="secondary"
                                className="rounded-full text-xs"
                              >
                                Question {item.questionNumber}
                              </Badge>
                              <span className="text-xs text-muted-foreground">
                                {topic}
                              </span>
                            </div>
                            {item.hint && (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => toggleHint(item.id)}
                                className="h-7 gap-1 rounded-full px-2.5 text-xs text-muted-foreground hover:text-foreground"
                              >
                                <Lightbulb className="size-3.5" />
                                {isHintOpen ? "Hide Hint" : "Show Hint"}
                                {isHintOpen ? (
                                  <ChevronUp className="size-3.5" />
                                ) : (
                                  <ChevronDown className="size-3.5" />
                                )}
                              </Button>
                            )}
                          </div>

                          <p className="text-sm font-medium leading-relaxed text-foreground sm:text-base">
                            {item.question}
                          </p>

                          {isHintOpen && item.hint && (
                            <div className="mt-3 rounded-xl border border-border bg-muted/35 p-3.5 text-xs leading-relaxed text-muted-foreground sm:text-sm dark:border-white/[0.08] dark:bg-[#111216]">
                              <p>
                                <span className="font-semibold text-foreground">
                                  Interviewer Hint:{" "}
                                </span>
                                {item.hint}
                              </p>
                              {item.keyPoints && item.keyPoints.length > 0 && (
                                <ul className="mt-2 list-disc space-y-1 pl-4">
                                  {item.keyPoints.map((kp, idx) => (
                                    <li key={idx}>{kp}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    }

                    if (item.kind === "answer") {
                      return (
                        <div
                          key={item.id}
                          className="ml-4 rounded-2xl border border-border bg-muted/40 p-4 sm:ml-10 sm:p-5 dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none"
                        >
                          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Your Answer
                          </p>
                          <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                            {item.answer}
                          </p>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={item.id}
                        className="rounded-2xl border border-border bg-card p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none"
                      >
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                          <div className="flex items-center gap-2">
                            <Badge
                              variant="outline"
                              className={`rounded-full px-3 py-0.5 text-xs font-semibold ${getScoreBadgeClass(
                                item.score
                              )}`}
                            >
                              {item.score}/100
                            </Badge>
                            <span className="text-sm font-semibold text-foreground">
                              {item.verdict}
                            </span>
                          </div>
                          <span className="text-xs text-muted-foreground">
                            AI Evaluation
                          </span>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5">
                            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                              <CheckCircle2 className="size-3.5" />
                              Strengths
                            </p>
                            <ul className="space-y-1.5 text-xs leading-relaxed text-foreground/90 sm:text-sm">
                              {item.strengths.map((s, idx) => (
                                <li key={idx} className="flex gap-2">
                                  <span className="text-emerald-500">•</span>
                                  <span>{s}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3.5">
                            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                              <Lightbulb className="size-3.5" />
                              Improvements
                            </p>
                            <ul className="space-y-1.5 text-xs leading-relaxed text-foreground/90 sm:text-sm">
                              {item.improvements.map((imp, idx) => (
                                <li key={idx} className="flex gap-2">
                                  <span className="text-amber-500">•</span>
                                  <span>{imp}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        {item.idealTakeaway && (
                          <div className="mt-3 rounded-xl border border-border bg-muted/35 p-3.5 text-xs leading-relaxed sm:text-sm dark:border-white/[0.08] dark:bg-[#111216]">
                            <span className="font-semibold text-foreground">
                              Ideal Takeaway:{" "}
                            </span>
                            <span className="text-muted-foreground">
                              {item.idealTakeaway}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {isSubmittingTurn && (
                    <div className="flex items-center gap-2.5 rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none">
                      <Loader2 className="size-4 animate-spin" />
                      Evaluating your answer and preparing the next question...
                    </div>
                  )}

                  <div ref={threadEndRef} />
                </div>
              )}

              {/* Answer Input Form */}
              {currentQuestion && (
                <form
                  onSubmit={handleSubmitAnswer}
                  className="mt-1 space-y-3 border-t border-border/60 pt-4"
                >
                  <div className="flex items-center justify-between">
                    <Label
                      htmlFor="mock-answer-input"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      Your Response to Question {questionCount}
                    </Label>
                    <span className="text-xs text-muted-foreground">
                      {
                        draftAnswer
                          .trim()
                          .split(/\s+/)
                          .filter(Boolean).length
                      }{" "}
                      words
                    </span>
                  </div>
                  <Textarea
                    id="mock-answer-input"
                    rows={4}
                    value={draftAnswer}
                    onChange={(e) => setDraftAnswer(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                        e.preventDefault();
                        void handleSubmitAnswer();
                      }
                    }}
                    disabled={isSubmittingTurn || isStartingChat}
                    placeholder="Type your structured answer here... (Ctrl/Cmd + Enter to submit)"
                    className="rounded-xl bg-card p-3.5 text-sm leading-relaxed dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">
                      Tip: Press Ctrl+Enter (or Cmd+Enter) to submit
                    </span>
                    <Button
                      type="submit"
                      disabled={
                        !draftAnswer.trim() ||
                        isSubmittingTurn ||
                        isStartingChat
                      }
                      className={`h-10 px-5 ${PRIMARY_PILL_CLASS}`}
                    >
                      {isSubmittingTurn ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Send className="size-4" />
                      )}
                      {isSubmittingTurn ? "Evaluating..." : "Submit Answer"}
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: PRACTICE QUIZ */}
        <TabsContent value="quiz" className="mt-4">
          <Card className={`${GLASS_SURFACE_CLASS} [--card-spacing:--spacing(5)]`}>
            <CardHeader className="flex flex-col gap-3 border-b border-border/60 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <CardTitle className="text-lg">
                  5-Question Practice Quiz
                </CardTitle>
                <CardDescription className="text-xs sm:text-sm">
                  Multiple-choice questions calibrated for{" "}
                  {role.trim() || "Software Engineer"} ({level} · {topic})
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {quizSubmitted && quizQuestions.length > 0 && (
                  <Badge
                    variant="outline"
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold ${getScoreBadgeClass(
                      quizPercentage
                    )}`}
                  >
                    <Trophy className="mr-1.5 size-3.5" />
                    {quizCorrectCount}/{quizQuestions.length} · {quizPercentage}%
                  </Badge>
                )}
                <Button
                  type="button"
                  onClick={handleGenerateQuiz}
                  disabled={isGeneratingQuiz}
                  className={`h-10 px-5 ${PRIMARY_PILL_CLASS}`}
                >
                  {isGeneratingQuiz ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Sparkles className="size-4" />
                  )}
                  {isGeneratingQuiz
                    ? "Generating Quiz..."
                    : "Generate 5-Question Quiz"}
                </Button>
              </div>
            </CardHeader>

            <CardContent className="flex flex-col gap-4 pt-5">
              {quizError && <ErrorBanner error={quizError} />}

              {isGeneratingQuiz && (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card/60 px-6 py-12 text-center dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none">
                  <Loader2 className="mb-3 size-6 animate-spin text-muted-foreground" />
                  <p className="text-sm font-medium">
                    Generating 5 {topic} questions for {level}{" "}
                    {role.trim() || "Engineer"}...
                  </p>
                </div>
              )}

              {!isGeneratingQuiz && quizQuestions.length === 0 && (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 px-6 py-12 text-center dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none">
                  <div className="mb-3 flex size-11 items-center justify-center rounded-full border border-border bg-card dark:border-white/[0.08] dark:bg-[#111216]">
                    <HelpCircle className="size-5 text-muted-foreground" />
                  </div>
                  <h3 className="text-base font-medium">
                    No quiz generated yet
                  </h3>
                  <p className="mt-1 max-w-md text-sm text-muted-foreground">
                    Click{" "}
                    <span className="font-medium text-foreground">
                      Generate 5-Question Quiz
                    </span>{" "}
                    to create 5 multiple-choice questions with instant grading
                    and detailed explanations.
                  </p>
                </div>
              )}

              {!isGeneratingQuiz && quizQuestions.length > 0 && (
                <div
                  className={`flex max-h-[600px] flex-col gap-4 pr-1 ${SCROLL_AREA_CLASS}`}
                >
                  {quizQuestions.map((q, qIdx) => {
                    const userChoice = selectedOptions[q.id];
                    const isCorrect =
                      quizSubmitted && userChoice === q.correctIndex;

                    return (
                      <div
                        key={q.id}
                        className="rounded-2xl border border-border bg-card p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none"
                      >
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Badge
                              variant="secondary"
                              className="rounded-full text-xs"
                            >
                              Q{qIdx + 1}
                            </Badge>
                            {q.topic && (
                              <span className="text-xs text-muted-foreground">
                                {q.topic}
                              </span>
                            )}
                          </div>

                          {quizSubmitted && (
                            <Badge
                              variant="outline"
                              className={`rounded-full text-xs font-medium ${
                                isCorrect
                                  ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                  : "border-rose-500/35 bg-rose-500/15 text-rose-700 dark:text-rose-300"
                              }`}
                            >
                              {isCorrect ? (
                                <>
                                  <CheckCircle2 className="mr-1 size-3.5" />
                                  Correct
                                </>
                              ) : (
                                <>
                                  <XCircle className="mr-1 size-3.5" />
                                  Incorrect
                                </>
                              )}
                            </Badge>
                          )}
                        </div>

                        <p className="mb-3.5 text-sm font-medium leading-relaxed text-foreground sm:text-base">
                          {q.question}
                        </p>

                        <div className="grid gap-2">
                          {q.options.slice(0, 4).map((opt, optIdx) => {
                            const isSelected = userChoice === optIdx;
                            const isRightOption = optIdx === q.correctIndex;

                            let optionStyle =
                              "border-border bg-background/60 hover:border-foreground/30 dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]";
                            if (!quizSubmitted && isSelected) {
                              optionStyle =
                                "border-[var(--accent,var(--primary))] bg-[var(--accent,var(--primary))]/10 ring-1 ring-[var(--accent,var(--primary))]";
                            } else if (quizSubmitted) {
                              if (isRightOption) {
                                optionStyle =
                                  "border-emerald-500/50 bg-emerald-500/10 text-foreground";
                              } else if (isSelected && !isRightOption) {
                                optionStyle =
                                  "border-rose-500/50 bg-rose-500/10 text-foreground";
                              } else {
                                optionStyle =
                                  "border-border/60 bg-background/30 opacity-70 dark:border-white/[0.08] dark:bg-[#171920]";
                              }
                            }

                            return (
                              <button
                                key={optIdx}
                                type="button"
                                disabled={quizSubmitted}
                                onClick={() =>
                                  setSelectedOptions((prev) => ({
                                    ...prev,
                                    [q.id]: optIdx,
                                  }))
                                }
                                className={`flex w-full cursor-pointer items-start gap-3 rounded-xl border p-3 text-left text-sm transition-colors disabled:cursor-default ${optionStyle}`}
                              >
                                <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-border bg-card text-xs font-semibold dark:border-white/[0.08] dark:bg-[#111216]">
                                  {OPTION_LABELS[optIdx] ?? optIdx + 1}
                                </span>
                                <span className="pt-0.5 leading-relaxed">
                                  {opt}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {quizSubmitted && q.explanation && (
                          <div className="mt-3.5 rounded-xl border border-border bg-muted/35 p-3.5 text-xs leading-relaxed text-muted-foreground sm:text-sm dark:border-white/[0.08] dark:bg-[#111216]">
                            <span className="font-semibold text-foreground">
                              Explanation:{" "}
                            </span>
                            {q.explanation}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>

            {!isGeneratingQuiz && quizQuestions.length > 0 && (
              <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
                <span className="text-xs text-muted-foreground sm:text-sm">
                  {quizSubmitted
                    ? `Final Score: ${quizCorrectCount}/${quizQuestions.length} · ${quizPercentage}%`
                    : `${answeredQuizCount} of ${quizQuestions.length} answered`}
                </span>
                {!quizSubmitted ? (
                  <Button
                    type="button"
                    disabled={answeredQuizCount < quizQuestions.length}
                    onClick={() => setQuizSubmitted(true)}
                    className={`h-10 px-5 ${PRIMARY_PILL_CLASS}`}
                  >
                    <CheckCircle2 className="size-4" />
                    Submit Quiz
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleGenerateQuiz}
                    className="h-10 rounded-full px-5 dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]"
                  >
                    <RotateCcw className="size-4" />
                    Try Another Quiz
                  </Button>
                )}
              </CardFooter>
            )}
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
