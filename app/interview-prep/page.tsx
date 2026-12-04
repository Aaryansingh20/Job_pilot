"use client";

import * as React from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Lightbulb,
  Plus,
  RotateCcw,
  Save,
  Shuffle,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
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
import { useJobPilot } from "@/lib/job-pilot-store";

type QuestionCategory = "behavioral" | "technical" | "system-design";

type Question = {
  id: string;
  category: QuestionCategory;
  prompt: string;
  difficulty: "Medium" | "Hard";
  starHint: string;
};

const PREP_STORAGE_KEY = "job_pilot_interview_prep_v1";

const GLASS_SURFACE_CLASS =
  "rounded-2xl border border-black/[0.09] bg-white/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_42px_-20px_rgba(11,14,13,0.10)] backdrop-blur-[12px] dark:border-white/[0.10] dark:border-t-white/[0.16] dark:border-l-white/[0.14] dark:bg-white/[0.045] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_20px_48px_-20px_rgba(0,0,0,0.55)]";

const GLASS_CARD_STATIC_CLASS =
  "rounded-2xl border border-black/[0.09] bg-white/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_30px_-18px_rgba(11,14,13,0.10)] backdrop-blur-none transition-all duration-200 dark:border-white/[0.10] dark:border-t-white/[0.16] dark:border-l-white/[0.14] dark:bg-white/[0.045] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_16px_36px_-20px_rgba(0,0,0,0.5)]";

const GLASS_PILL_BUTTON_CLASS =
  "rounded-full border border-black/[0.09] bg-white/60 text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] transition-all duration-200 hover:-translate-y-0.5 hover:border-black/[0.18] hover:bg-white/80 dark:border-white/[0.10] dark:border-t-white/[0.16] dark:bg-white/[0.045] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] dark:hover:border-white/[0.22] dark:hover:bg-white/[0.08]";

const PRIMARY_PILL_CLASS =
  "group relative overflow-hidden rounded-full bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_24px_-6px_color-mix(in_srgb,var(--accent,var(--primary))_60%,transparent)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--accent,var(--primary))] hover:shadow-[0_0_32px_-4px_color-mix(in_srgb,var(--accent,var(--primary))_80%,transparent)]";

const GLASS_INNER_PANEL_CLASS =
  "rounded-2xl border border-black/[0.08] bg-black/[0.025] dark:border-white/[0.10] dark:border-t-white/[0.14] dark:bg-white/[0.03]";

const DEFAULT_QUESTIONS: Question[] = [
  {
    id: "q-1",
    category: "behavioral",
    prompt:
      "Tell me about a time you inherited a messy frontend or API codebase and shipped a major reliability improvement under a tight deadline.",
    difficulty: "Medium",
    starHint:
      "Situation: legacy bottleneck · Task: zero-downtime upgrade · Action: incremental typed boundaries + metrics · Result: quantify latency/error reduction.",
  },
  {
    id: "q-2",
    category: "behavioral",
    prompt:
      "Describe a technical disagreement with a senior stakeholder or product lead. How did you align on the final decision?",
    difficulty: "Medium",
    starHint:
      "Focus on shared user metrics, prototyping trade-offs objectively, and documenting the agreed-upon escape hatch.",
  },
  {
    id: "q-3",
    category: "technical",
    prompt:
      "How do React Server Components and Partial Prefetching change bundle size, hydration cost, and data waterfalls in Next.js?",
    difficulty: "Medium",
    starHint:
      "Compare static shell streaming vs. client bundles, Suspense boundaries around dynamic data, and keeping interactive leaves small.",
  },
  {
    id: "q-4",
    category: "technical",
    prompt:
      "Explain how you prevent race conditions and stale closures in optimistic UI mutations.",
    difficulty: "Hard",
    starHint:
      "Cover request sequence tokens / AbortController, rollback snapshots, and idempotency keys on retries.",
  },
  {
    id: "q-5",
    category: "system-design",
    prompt:
      "Design an AI-assisted Job Application Copilot supporting real-time document generation, ATS scoring, and version history.",
    difficulty: "Hard",
    starHint:
      "Discuss streaming SSE responses, async worker queues for PDF/ATS parsing, indexed version snapshots, and rate limiting.",
  },
  {
    id: "q-6",
    category: "system-design",
    prompt:
      "Design a multi-tenant notification & digest pipeline with per-user preferences and delivery guarantees.",
    difficulty: "Hard",
    starHint:
      "Cover outbox pattern, deduplication keys, user preference evaluation, and dead-letter queues.",
  },
];

type PrepPersistedState = {
  completedIds: string[];
  answers: Record<string, string>;
  customQuestions: Question[];
};

function readPrepState(): PrepPersistedState {
  if (typeof window === "undefined") {
    return { completedIds: [], answers: {}, customQuestions: [] };
  }
  try {
    const raw = window.localStorage.getItem(PREP_STORAGE_KEY);
    if (!raw) return { completedIds: [], answers: {}, customQuestions: [] };
    const parsed = JSON.parse(raw) as Partial<PrepPersistedState>;
    return {
      completedIds: Array.isArray(parsed.completedIds) ? parsed.completedIds : [],
      answers: parsed.answers && typeof parsed.answers === "object" ? parsed.answers : {},
      customQuestions: Array.isArray(parsed.customQuestions)
        ? parsed.customQuestions
        : [],
    };
  } catch {
    return { completedIds: [], answers: {}, customQuestions: [] };
  }
}

function writePrepState(state: PrepPersistedState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREP_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}

export default function InterviewPrepPage() {
  const { settings, workspaceDraft, addRunToHistory } = useJobPilot();
  const [category, setCategory] =
    React.useState<QuestionCategory>("behavioral");
  const [selectedId, setSelectedId] = React.useState("q-1");
  const [showHint, setShowHint] = React.useState(true);
  const [company, setCompany] = React.useState(workspaceDraft.company || "");
  const [answersMap, setAnswersMap] = React.useState<Record<string, string>>(
    {}
  );
  const [completedIds, setCompletedIds] = React.useState<string[]>([]);
  const [customQuestions, setCustomQuestions] = React.useState<Question[]>([]);
  const [savedNotice, setSavedNotice] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [showNewQuestion, setShowNewQuestion] = React.useState(false);
  const [newPrompt, setNewPrompt] = React.useState("");
  const [newHint, setNewHint] = React.useState("");

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      const loaded = readPrepState();
      setCompletedIds(loaded.completedIds);
      setAnswersMap(loaded.answers);
      setCustomQuestions(loaded.customQuestions);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const allQuestions = React.useMemo(
    () => [...customQuestions, ...DEFAULT_QUESTIONS],
    [customQuestions]
  );

  const filtered = allQuestions.filter((q) => q.category === category);
  const activeQuestion =
    filtered.find((q) => q.id === selectedId) ?? filtered[0] ?? allQuestions[0];
  const answer = answersMap[activeQuestion.id] ?? "";

  const updateAnswer = (nextText: string) => {
    setSavedNotice(false);
    setAnswersMap((prev) => {
      const next = { ...prev, [activeQuestion.id]: nextText };
      writePrepState({
        completedIds,
        answers: next,
        customQuestions,
      });
      return next;
    });
  };

  const handleSaveSession = () => {
    if (!answer.trim()) return;
    addRunToHistory({
      role: `${workspaceDraft.role || settings.targetRole || "Candidate"} (Interview Prep)`,
      company: company || "Practice",
      provider: settings.defaultProvider,
      resume_text: workspaceDraft.resumeText,
      job_description: activeQuestion.prompt,
      messages: [
        { role: "user", content: activeQuestion.prompt, timestamp: "Just now" },
        { role: "assistant", content: answer, timestamp: "Just now" },
      ],
      result: {
        provider_used: "interview-prep",
        reply: answer,
        fit_verdict: "Good Fit",
        fit_reasoning: `Saved ${category} practice response (${answer.trim().split(/\s+/).length} words).`,
        matched_skills: [category, company || "Practice"],
        missing_skills: [],
        tailored_resume: `INTERVIEW PREP NOTES — ${company || "Practice"}\n\nPROMPT:\n${activeQuestion.prompt}\n\nANSWER:\n${answer}`,
        cover_letter: answer,
      },
    });
    const nextCompleted = completedIds.includes(activeQuestion.id)
      ? completedIds
      : [...completedIds, activeQuestion.id];
    setCompletedIds(nextCompleted);
    writePrepState({
      completedIds: nextCompleted,
      answers: answersMap,
      customQuestions,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleCopyAnswer = async () => {
    if (!answer.trim()) return;
    await navigator.clipboard.writeText(answer);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleRandomPrompt = () => {
    if (filtered.length <= 1) return;
    const pool = filtered.filter((q) => q.id !== activeQuestion.id);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) {
      setSelectedId(pick.id);
      setSavedNotice(false);
    }
  };

  const handleAddCustomQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPrompt.trim()) return;
    const created: Question = {
      id: `custom-${Date.now()}`,
      category,
      prompt: newPrompt.trim(),
      difficulty: "Medium",
      starHint:
        newHint.trim() ||
        "Structure your response around context, key trade-offs, your concrete actions, and measurable outcomes.",
    };
    const nextCustom = [created, ...customQuestions];
    setCustomQuestions(nextCustom);
    writePrepState({
      completedIds,
      answers: answersMap,
      customQuestions: nextCustom,
    });
    setSelectedId(created.id);
    setNewPrompt("");
    setNewHint("");
    setShowNewQuestion(false);
  };

  return (
    <div className="flex flex-col gap-6">
      <div
        className={`${GLASS_SURFACE_CLASS} flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6`}
      >
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Interview Prep
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground md:text-base">
            Rehearse behavioral, technical, and system design prompts
            {workspaceDraft.role || settings.targetRole
              ? ` for ${workspaceDraft.role || settings.targetRole}`
              : ""}
            .
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button
            variant="outline"
            className={`h-10 px-4 ${GLASS_PILL_BUTTON_CLASS}`}
            nativeButton={false}
            render={<Link href="/jobs" />}
          >
            <FileText className="size-4" />
            Open Find Jobs
          </Button>
          <Button
            variant="outline"
            className={`h-10 px-4 ${GLASS_PILL_BUTTON_CLASS}`}
            nativeButton={false}
            render={<Link href="/history" />}
          >
            Saved Sessions ({completedIds.length})
          </Button>
        </div>
      </div>

      <Tabs
        value={category}
        onValueChange={(value) => {
          const next = value as QuestionCategory;
          setCategory(next);
          const first = allQuestions.find((q) => q.category === next);
          if (first) setSelectedId(first.id);
          setSavedNotice(false);
        }}
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <TabsList className="h-auto flex-wrap rounded-full border border-black/[0.09] bg-white/60 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:border-white/[0.10] dark:border-t-white/[0.16] dark:bg-white/[0.045] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
            <TabsTrigger
              value="behavioral"
              className="rounded-full px-4 py-1.5 text-xs sm:text-sm"
            >
              Behavioral (STAR)
            </TabsTrigger>
            <TabsTrigger
              value="technical"
              className="rounded-full px-4 py-1.5 text-xs sm:text-sm"
            >
              Technical Deep Dive
            </TabsTrigger>
            <TabsTrigger
              value="system-design"
              className="rounded-full px-4 py-1.5 text-xs sm:text-sm"
            >
              System Design
            </TabsTrigger>
          </TabsList>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className={`h-9 px-3.5 ${GLASS_PILL_BUTTON_CLASS}`}
              onClick={handleRandomPrompt}
            >
              <Shuffle className="size-3.5" />
              Random Prompt
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className={`h-9 px-3.5 ${GLASS_PILL_BUTTON_CLASS}`}
              onClick={() => setShowNewQuestion((prev) => !prev)}
            >
              {showNewQuestion ? (
                <X className="size-3.5" />
              ) : (
                <Plus className="size-3.5" />
              )}
              {showNewQuestion ? "Close" : "Add Prompt"}
            </Button>
          </div>
        </div>

        {showNewQuestion && (
          <Card className={`mt-4 [--card-spacing:--spacing(5)] ${GLASS_SURFACE_CLASS}`}>
            <form onSubmit={handleAddCustomQuestion} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="custom-q-prompt">
                    New {category} prompt *
                  </Label>
                  <Input
                    id="custom-q-prompt"
                    required
                    value={newPrompt}
                    onChange={(e) => setNewPrompt(e.target.value)}
                    placeholder="e.g. Walk me through a production incident you debugged end-to-end..."
                    className="h-10 rounded-full"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="custom-q-hint">Framework Hint (optional)</Label>
                  <Input
                    id="custom-q-hint"
                    value={newHint}
                    onChange={(e) => setNewHint(e.target.value)}
                    placeholder="Key points to cover..."
                    className="h-10 rounded-full"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="submit"
                  size="sm"
                  className={`h-9 px-4 ${PRIMARY_PILL_CLASS}`}
                >
                  Save Prompt
                </Button>
              </div>
            </form>
          </Card>
        )}

        <TabsContent value={category} className="mt-5">
          <div className="grid gap-6 lg:grid-cols-5">
            <div className="flex flex-col gap-3.5 p-0.5 lg:col-span-2">
              {filtered.map((q) => {
                const isSelected = q.id === activeQuestion.id;
                const isDone = completedIds.includes(q.id);
                return (
                  <Card
                    key={q.id}
                    className={`cursor-pointer [--card-spacing:--spacing(5)] ${GLASS_CARD_STATIC_CLASS} ${
                      isSelected
                        ? "ring-2 ring-[var(--accent,var(--primary))] bg-white/80 dark:bg-white/[0.08]"
                        : "hover:border-black/[0.18] hover:bg-white/75 dark:hover:border-white/[0.22] dark:hover:bg-white/[0.07]"
                    }`}
                    onClick={() => {
                      setSelectedId(q.id);
                      setSavedNotice(false);
                    }}
                  >
                    <CardHeader className="gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <Badge
                          variant={
                            q.difficulty === "Hard" ? "secondary" : "outline"
                          }
                          className="rounded-full"
                        >
                          {q.difficulty}
                        </Badge>
                        {isDone && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="size-3.5" /> Practiced
                          </span>
                        )}
                      </div>
                      <CardTitle className="text-base font-medium leading-relaxed">
                        {q.prompt}
                      </CardTitle>
                    </CardHeader>
                  </Card>
                );
              })}
            </div>

            <Card
              className={`[--card-spacing:--spacing(6)] lg:col-span-3 ${GLASS_SURFACE_CLASS}`}
            >
              <CardHeader className="gap-2">
                <CardTitle className="text-lg">Practice Scratchpad</CardTitle>
                <CardDescription className="text-sm leading-relaxed text-foreground/85">
                  {activeQuestion.prompt}
                </CardDescription>
                <CardAction>
                  <Button
                    size="sm"
                    variant="outline"
                    className={`h-9 px-3.5 ${GLASS_PILL_BUTTON_CLASS}`}
                    onClick={() => setShowHint((prev) => !prev)}
                  >
                    <Lightbulb className="size-4" />
                    {showHint ? "Hide Hint" : "Show Hint"}
                  </Button>
                </CardAction>
              </CardHeader>

              <CardContent className="flex flex-col gap-5">
                {showHint && (
                  <div
                    className={`p-4 text-sm leading-relaxed text-muted-foreground ${GLASS_INNER_PANEL_CLASS}`}
                  >
                    <span className="font-semibold text-foreground">
                      Framework Tip:{" "}
                    </span>
                    {activeQuestion.starHint}
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="prep-company" className="text-sm font-medium">
                    Target Company
                  </Label>
                  <Input
                    id="prep-company"
                    className="h-10 rounded-full border-black/[0.09] bg-white/60 px-4 text-sm dark:border-white/[0.10] dark:bg-white/[0.045]"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="e.g. Linear, Vercel, Stripe"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="prep-answer" className="text-sm font-medium">
                    Your Structured Answer
                  </Label>
                  <Textarea
                    id="prep-answer"
                    rows={9}
                    className="rounded-2xl border-black/[0.09] bg-white/60 p-4 text-sm leading-relaxed dark:border-white/[0.10] dark:bg-white/[0.045]"
                    value={answer}
                    onChange={(e) => updateAnswer(e.target.value)}
                    placeholder="Outline Situation, Task, Action, and measurable Result..."
                  />
                </div>
              </CardContent>

              <CardFooter className="flex-wrap justify-between gap-3">
                <span className="text-sm text-muted-foreground">
                  {answer.trim().split(/\s+/).filter(Boolean).length} words
                </span>
                <div className="flex flex-wrap gap-2">
                  {answer.trim() && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className={`h-9 px-3.5 ${GLASS_PILL_BUTTON_CLASS}`}
                        onClick={() => updateAnswer("")}
                      >
                        <RotateCcw className="size-3.5" />
                        Clear
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className={`h-9 px-3.5 ${GLASS_PILL_BUTTON_CLASS}`}
                        onClick={handleCopyAnswer}
                      >
                        {copied ? (
                          <Check className="size-3.5" />
                        ) : (
                          <Copy className="size-3.5" />
                        )}
                        {copied ? "Copied" : "Copy"}
                      </Button>
                    </>
                  )}
                  <Button
                    onClick={handleSaveSession}
                    disabled={!answer.trim()}
                    className={`h-9 px-4 ${PRIMARY_PILL_CLASS}`}
                  >
                    {savedNotice ? (
                      <Check className="size-4" />
                    ) : (
                      <Save className="size-4" />
                    )}
                    {savedNotice ? "Saved to History!" : "Save Practice Note"}
                  </Button>
                </div>
              </CardFooter>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
