"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, FileText, Lightbulb, Save } from "lucide-react";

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

type Question = {
  id: string;
  category: "behavioral" | "technical" | "system-design";
  prompt: string;
  difficulty: "Medium" | "Hard";
  starHint: string;
};

const QUESTIONS: Question[] = [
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

export default function InterviewPrepPage() {
  const { settings, workspaceDraft, addRunToHistory } = useJobPilot();
  const [category, setCategory] = React.useState<
    "behavioral" | "technical" | "system-design"
  >("behavioral");
  const [selectedId, setSelectedId] = React.useState("q-1");
  const [showHint, setShowHint] = React.useState(true);
  const [company, setCompany] = React.useState(workspaceDraft.company || "");
  const [answer, setAnswer] = React.useState("");
  const [completedIds, setCompletedIds] = React.useState<string[]>([]);
  const [savedNotice, setSavedNotice] = React.useState(false);

  const filtered = QUESTIONS.filter((q) => q.category === category);
  const activeQuestion =
    filtered.find((q) => q.id === selectedId) ?? filtered[0] ?? QUESTIONS[0];

  const handleSaveSession = () => {
    if (!answer.trim()) return;
    addRunToHistory({
      role: `${workspaceDraft.role || settings.targetRole} (Interview Prep)`,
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
        tailored_resume: `INTERVIEW PREP NOTES — ${company}\n\nPROMPT:\n${activeQuestion.prompt}\n\nANSWER:\n${answer}`,
        cover_letter: answer,
      },
    });
    if (!completedIds.includes(activeQuestion.id)) {
      setCompletedIds((prev) => [...prev, activeQuestion.id]);
    }
    setSavedNotice(true);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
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
            nativeButton={false}
            render={<Link href="/jobs" />}
          >
            <FileText />
            Open Find Jobs
          </Button>
          <Button
            variant="outline"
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
          const next = value as "behavioral" | "technical" | "system-design";
          setCategory(next);
          const first = QUESTIONS.find((q) => q.category === next);
          if (first) setSelectedId(first.id);
          setSavedNotice(false);
        }}
      >
        <TabsList>
          <TabsTrigger value="behavioral">Behavioral (STAR)</TabsTrigger>
          <TabsTrigger value="technical">Technical Deep Dive</TabsTrigger>
          <TabsTrigger value="system-design">System Design</TabsTrigger>
        </TabsList>

        <TabsContent value={category} className="mt-5">
          <div className="grid gap-6 lg:grid-cols-5">
            <div className="flex flex-col gap-3.5 p-1 lg:col-span-2">
              {filtered.map((q) => {
                const isSelected = q.id === activeQuestion.id;
                const isDone = completedIds.includes(q.id);
                return (
                  <Card
                    key={q.id}
                    className={`cursor-pointer [--card-spacing:--spacing(5)] transition-all ${
                      isSelected
                        ? "ring-2 ring-primary bg-accent/25 shadow-sm"
                        : "hover:bg-accent/40"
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

            <Card className="[--card-spacing:--spacing(6)] lg:col-span-3">
              <CardHeader className="gap-2">
                <CardTitle className="text-lg">Practice Scratchpad</CardTitle>
                <CardDescription className="text-sm leading-relaxed text-foreground/85">
                  {activeQuestion.prompt}
                </CardDescription>
                <CardAction>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowHint((prev) => !prev)}
                  >
                    <Lightbulb />
                    {showHint ? "Hide Hint" : "Show Hint"}
                  </Button>
                </CardAction>
              </CardHeader>

              <CardContent className="flex flex-col gap-5">
                {showHint && (
                  <div className="rounded-xl border bg-muted/40 p-4 text-sm leading-relaxed text-muted-foreground">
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
                    className="h-10 text-sm"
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
                    className="text-sm leading-relaxed"
                    value={answer}
                    onChange={(e) => {
                      setAnswer(e.target.value);
                      setSavedNotice(false);
                    }}
                    placeholder="Outline Situation, Task, Action, and measurable Result..."
                  />
                </div>
              </CardContent>

              <CardFooter className="flex-wrap justify-between gap-3">
                <span className="text-sm text-muted-foreground">
                  {answer.trim().split(/\s+/).filter(Boolean).length} words
                </span>
                <Button onClick={handleSaveSession} disabled={!answer.trim()}>
                  <Save />
                  {savedNotice ? "Saved to History!" : "Save Practice Note"}
                </Button>
              </CardFooter>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
