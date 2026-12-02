"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  BookmarkCheck,
  BriefcaseBusiness,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileCheck2,
  FileText,
  Gift,
  Layers,
  Loader2,
  MapPin,
  PenLine,
  Rocket,
  Search,
  Sparkles,
  Upload,
  X,
  XCircle,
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
import {
  AI_PROVIDERS,
  getDefaultModelForProvider,
  getProviderConfig,
} from "@/lib/ai-providers";
import { searchJobsPreview } from "@/lib/job-catalog";
import { useJobPilot } from "@/lib/job-pilot-store";
import type {
  ChatResponse,
  FitVerdict,
  JobListing,
  ProviderId,
} from "@/types/job-pilot";

const ROLE_CHIPS = [
  "Frontend Engineer",
  "Full-Stack",
  "AI Engineer",
  "Product Designer",
  "Rust Backend",
  "Data & Analytics",
];

const ANALYZE_STEPS = [
  "Reading resume document & extracting key experience",
  "Comparing skills against job requirements",
  "Calculating match score & drafting tailored resume + cover letter",
];

function scoreColor(score: number) {
  if (score >= 80) return "text-emerald-600 dark:text-emerald-400";
  if (score >= 60) return "text-sky-600 dark:text-sky-400";
  if (score >= 40) return "text-amber-600 dark:text-amber-400";
  return "text-rose-600 dark:text-rose-400";
}

function barColor(score: number) {
  if (score >= 80) return "bg-emerald-500";
  if (score >= 60) return "bg-sky-500";
  if (score >= 40) return "bg-amber-500";
  return "bg-rose-500";
}

function verdictClasses(verdict: FitVerdict) {
  switch (verdict) {
    case "Strong Fit":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
    case "Good Fit":
      return "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300";
    case "Partial Fit":
      return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300";
    case "Low Fit":
      return "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300";
  }
}

export default function MainPage() {
  const router = useRouter();
  const {
    documents,
    addDocument,
    addRunToHistory,
    saveToApplied,
    selectedJob,
    setSelectedJob,
    workspaceDraft,
    setWorkspaceDraft,
  } = useJobPilot();

  const [searchInput, setSearchInput] = React.useState("");
  const [activeQuery, setActiveQuery] = React.useState<string | null>(null);
  const [jobs, setJobs] = React.useState<JobListing[]>([]);
  const [searchBatchKey, setSearchBatchKey] = React.useState(0);
  const [workModeFilter, setWorkModeFilter] = React.useState<
    "All" | JobListing["workMode"]
  >("All");
  const [resumeMode, setResumeMode] = React.useState<"upload" | "paste">(
    "upload"
  );
  const [uploadedFile, setUploadedFile] = React.useState<File | null>(null);
  const [customPrompt, setCustomPrompt] = React.useState("");
  const [isAnalyzing, setIsAnalyzing] = React.useState(false);
  const [analyzeStage, setAnalyzeStage] = React.useState(0);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = React.useState<
    (ChatResponse & {
      resume_quality_score: number;
      job_match_score: number;
      resume_feedback: string[];
      extracted_resume_text: string;
    }) | null
  >(null);
  const [activeDocTab, setActiveDocTab] = React.useState<
    "resume" | "cover" | "extracted"
  >("resume");
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [savedApplied, setSavedApplied] = React.useState(false);
  const [isLaunchingBuilder, setIsLaunchingBuilder] = React.useState(false);
  const [launchStep, setLaunchStep] = React.useState(0);

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const rightPaneRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!isAnalyzing) return;
    const t1 = setTimeout(() => setAnalyzeStage(1), 850);
    const t2 = setTimeout(() => setAnalyzeStage(2), 1850);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isAnalyzing]);

  const activeProviderConfig = getProviderConfig(workspaceDraft.provider);

  const handleProviderChange = (providerId: ProviderId) => {
    setWorkspaceDraft((prev) => ({
      ...prev,
      provider: providerId,
      geminiModel: getDefaultModelForProvider(providerId),
    }));
    setErrorMsg(null);
  };

  const handleSearchJobs = (queryOverride?: string) => {
    const q = (queryOverride ?? searchInput).trim();
    const results = searchJobsPreview(q);
    if (queryOverride !== undefined) {
      setSearchInput(queryOverride);
    }
    setActiveQuery(q || "All Latest Jobs");
    setJobs(results);
    setSearchBatchKey((k) => k + 1);
    setWorkModeFilter("All");
    setAnalysisResult(null);
    setSavedApplied(false);
    setErrorMsg(null);
    if (results[0]) {
      setSelectedJob(results[0]);
      setWorkspaceDraft((prev) => ({
        ...prev,
        role: results[0].title,
        company: results[0].company,
        jobDescription: results[0].fullDescription,
      }));
      rightPaneRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      setSelectedJob(null);
    }
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setActiveQuery(null);
    setJobs([]);
    setSelectedJob(null);
    setAnalysisResult(null);
    setErrorMsg(null);
  };

  const handleSelectJob = (job: JobListing) => {
    setSelectedJob(job);
    setAnalysisResult(null);
    setSavedApplied(false);
    setErrorMsg(null);
    setWorkspaceDraft((prev) => ({
      ...prev,
      role: job.title,
      company: job.company,
      jobDescription: job.fullDescription,
    }));
    rightPaneRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleFilePick = (file: File | null) => {
    if (!file) return;
    setErrorMsg(null);
    setUploadedFile(file);
    setResumeMode("upload");
  };

  const handleAnalyzeResume = async () => {
    if (!selectedJob) return;
    if (
      resumeMode === "upload" &&
      !uploadedFile &&
      !workspaceDraft.resumeText.trim()
    ) {
      setErrorMsg("Upload any PDF/resume file or switch to Paste Resume Text.");
      return;
    }
    if (resumeMode === "paste" && !workspaceDraft.resumeText.trim()) {
      setErrorMsg("Paste your resume text before checking your match score.");
      return;
    }

    setErrorMsg(null);
    setSavedApplied(false);
    setAnalyzeStage(0);
    setIsAnalyzing(true);
    const startedAt = Date.now();

    try {
      const formData = new FormData();
      formData.append("provider", workspaceDraft.provider);
      formData.append("model", workspaceDraft.geminiModel);

      formData.append("jobTitle", selectedJob.title);
      formData.append("company", selectedJob.company);
      formData.append("jobDescription", selectedJob.fullDescription);
      formData.append(
        "prompt",
        customPrompt.trim() ||
          "Score how strong my resume is overall, score how well it matches this job description, and generate a tailored resume and cover letter."
      );

      if (resumeMode === "upload" && uploadedFile) {
        formData.append("file", uploadedFile);
      } else {
        formData.append("resumeText", workspaceDraft.resumeText);
      }

      const res = await fetch("/api/ai/analyze", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Analysis failed (${res.status})`);
      }

      // Ensure smooth minimum pacing so the scoring animation isn't jarring
      const elapsed = Date.now() - startedAt;
      if (elapsed < 1200) {
        await new Promise((resolve) => setTimeout(resolve, 1200 - elapsed));
      }

      const formatted: ChatResponse & {
        resume_quality_score: number;
        job_match_score: number;
        resume_feedback: string[];
        extracted_resume_text: string;
      } = {
        provider_used: data.model_used || workspaceDraft.geminiModel,
        reply: data.reply,
        fit_verdict: data.fit_verdict,
        fit_reasoning: data.fit_reasoning,
        resume_quality_score: data.resume_quality_score,
        job_match_score: data.job_match_score,
        resume_feedback: data.resume_feedback || [],
        extracted_resume_text: data.extracted_resume_text || "",
        matched_skills: data.matched_skills || [],
        missing_skills: data.missing_skills || [],
        tailored_resume: data.tailored_resume || "",
        cover_letter: data.cover_letter || "",
      };

      setAnalysisResult(formatted);

      if (uploadedFile && data.extracted_resume_text) {
        addDocument({
          id: `doc-${Date.now()}`,
          filename: uploadedFile.name,
          mime_type: uploadedFile.type || "application/pdf",
          size_bytes: uploadedFile.size,
          extracted_text: data.extracted_resume_text,
          provider_used: data.model_used,
          created_at: new Date().toISOString(),
        });
      }

      const resolvedResume =
        data.extracted_resume_text || workspaceDraft.resumeText;

      setWorkspaceDraft((prev) => ({
        ...prev,
        resumeText: resolvedResume,
        result: formatted,
      }));

      addRunToHistory({
        role: selectedJob.title,
        company: selectedJob.company,
        provider: workspaceDraft.provider,
        gemini_model: data.model_used || workspaceDraft.geminiModel,
        resume_text: resolvedResume,
        job_description: selectedJob.fullDescription,
        messages: [
          {
            role: "user",
            content:
              customPrompt.trim() ||
              `Analyze ${uploadedFile ? uploadedFile.name : "resume"} for ${selectedJob.title} @ ${selectedJob.company}`,
            timestamp: "Just now",
          },
          {
            role: "assistant",
            content: formatted.reply,
            timestamp: "Just now",
          },
        ],
        result: formatted,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to analyze resume."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleLaunchCreateResume = () => {
    if (!selectedJob) return;
    setWorkspaceDraft((prev) => ({
      ...prev,
      role: selectedJob.title,
      company: selectedJob.company,
      jobDescription: selectedJob.fullDescription,
    }));
    setIsLaunchingBuilder(true);
    setLaunchStep(0);

    setTimeout(() => setLaunchStep(1), 650);
    setTimeout(() => setLaunchStep(2), 1350);
    setTimeout(() => {
      router.push("/resume-builder");
    }, 2150);
  };

  const handleCopy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleDownload = (filename: string, text: string) => {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveToApplied = () => {
    if (!selectedJob || !analysisResult) return;
    saveToApplied({
      role: selectedJob.title,
      company: selectedJob.company,
      location: selectedJob.location,
      salary_range: selectedJob.salaryRange,
      status: "Applied",
      fit_verdict: analysisResult.fit_verdict,
      resume_quality_score: analysisResult.resume_quality_score,
      job_match_score: analysisResult.job_match_score,
      matched_skills: analysisResult.matched_skills,
      missing_skills: analysisResult.missing_skills,
      tailored_resume: analysisResult.tailored_resume,
      cover_letter: analysisResult.cover_letter,
      job_description: selectedJob.fullDescription,
    });
    setSavedApplied(true);
  };

  const visibleJobs = jobs.filter(
    (job) => workModeFilter === "All" || job.workMode === workModeFilter
  );

  return (
    <div className="relative flex flex-col gap-6">
      {/* Animated Transition Overlay to Resume Builder */}
      {isLaunchingBuilder && selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/85 backdrop-blur-md animate-in fade-in duration-500">
          <div className="mx-4 w-full max-w-md rounded-2xl border bg-card p-7 shadow-2xl animate-in zoom-in-95 fade-in duration-500">
            <div className="flex flex-col items-center gap-5 text-center">
              <div className="flex size-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg animate-bounce">
                <Rocket className="size-8" />
              </div>
              <div className="space-y-1.5">
                <Badge variant="secondary">Launching Resume Studio</Badge>
                <h2 className="text-xl font-semibold tracking-tight">
                  Preparing your workspace
                </h2>
                <p className="text-xs text-muted-foreground">
                  {selectedJob.title} · {selectedJob.company}
                </p>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-700 ease-out"
                  style={{
                    width:
                      launchStep === 0
                        ? "30%"
                        : launchStep === 1
                          ? "68%"
                          : "100%",
                  }}
                />
              </div>

              <div className="w-full space-y-2.5 text-left text-xs">
                {[
                  "Locking target job requirements",
                  "Importing skills & role context",
                  "Opening Resume & Cover Letter Builder",
                ].map((label, idx) => (
                  <div
                    key={label}
                    className={`flex items-center gap-2.5 transition-all duration-500 ${
                      launchStep >= idx
                        ? "translate-x-0 opacity-100"
                        : "translate-x-1 opacity-35"
                    }`}
                  >
                    <CheckCircle2
                      className={`size-4 transition-colors duration-500 ${
                        launchStep >= idx
                          ? "text-emerald-500"
                          : "text-muted-foreground"
                      }`}
                    />
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search Hero & Multi-Provider AI Selector */}
      <div className="rounded-2xl border bg-gradient-to-br from-card via-card to-muted/40 p-5 md:p-6 animate-in fade-in duration-500">
        <div className="flex flex-col gap-5">
          <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-end">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary" className="gap-1">
                  <Sparkles className="size-3" /> All Jobs in One Place
                </Badge>
                <Badge variant="outline">Gemini &amp; Groq Free Tier</Badge>
              </div>
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Find your next role &amp; check your fit
              </h1>
              <p className="text-sm text-muted-foreground">
                Search roles, inspect full job details and highlights, then upload any PDF resume for an instant match score.
              </p>
            </div>

            {/* Multi-Provider + Model Controls */}
            <div className="grid w-full gap-2.5 sm:grid-cols-2 xl:w-[440px]">
              <div className="space-y-1">
                <Label htmlFor="ai-provider-select" className="text-xs">
                  AI Provider
                </Label>
                <select
                  id="ai-provider-select"
                  value={workspaceDraft.provider}
                  onChange={(e) =>
                    handleProviderChange(e.target.value as ProviderId)
                  }
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  {AI_PROVIDERS.map((prov) => (
                    <option key={prov.id} value={prov.id}>
                      {prov.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="ai-model-select" className="text-xs">
                  Model
                </Label>
                <select
                  id="ai-model-select"
                  value={workspaceDraft.geminiModel}
                  onChange={(e) =>
                    setWorkspaceDraft((prev) => ({
                      ...prev,
                      geminiModel: e.target.value,
                    }))
                  }
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  {activeProviderConfig.models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label} · {m.tier}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSearchJobs();
            }}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search job title, skill, or role (e.g. Frontend, React, AI Engineer, Designer)..."
                className="h-10 pr-9 pl-9"
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={handleClearSearch}
                  className="absolute top-2.5 right-2.5 rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
            <Button type="submit" size="lg" className="h-10 px-5">
              <Search />
              Search Jobs
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="h-10"
              onClick={() => handleSearchJobs("")}
            >
              Browse All
            </Button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">Popular:</span>
            {ROLE_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => handleSearchJobs(chip)}
                className={`rounded-full border px-3 py-1 text-xs transition-all duration-300 ${
                  activeQuery?.toLowerCase() === chip.toLowerCase()
                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                    : "bg-background text-muted-foreground hover:bg-accent hover:text-foreground"
                }`}
              >
                {chip}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Pre-Search Ghost State */}
      {jobs.length === 0 ? (
        <div className="grid gap-4 md:grid-cols-3 animate-in fade-in slide-in-from-bottom-2 duration-500">
          <Card className="border-dashed">
            <CardHeader>
              <Badge variant="outline" className="w-fit">
                Step 1
              </Badge>
              <CardTitle className="mt-1 text-base">
                Search Latest Openings
              </CardTitle>
              <CardDescription>
                Type any role above or click &ldquo;Browse All&rdquo; to explore aggregated job postings.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card className="border-dashed">
            <CardHeader>
              <Badge variant="outline" className="w-fit">
                Step 2
              </Badge>
              <CardTitle className="mt-1 text-base">
                Read Full Details &amp; Highlights
              </CardTitle>
              <CardDescription>
                Click any job card to inspect salary, team setup, highlights, responsibilities, and requirements.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card className="border-dashed">
            <CardHeader>
              <Badge variant="outline" className="w-fit">
                Step 3
              </Badge>
              <CardTitle className="mt-1 text-base">
                Upload PDF &amp; Get Match Score
              </CardTitle>
              <CardDescription>
                Upload any PDF resume for an AI match score using Gemini, Groq, OpenRouter, xAI, or OpenAI—or create a resume from scratch.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      ) : (
        /* Split Independent Scrollable Panes */
        <div className="grid gap-6 xl:sticky xl:top-16 xl:h-[calc(100vh-5.5rem)] xl:grid-cols-12 xl:overflow-hidden">
          {/* Left Pane: Independently Scrollable Latest Jobs List */}
          <div className="flex flex-col gap-3 xl:col-span-5 xl:h-full xl:overflow-hidden">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 pb-1">
              <div>
                <h2 className="text-base font-semibold">
                  Latest Jobs ({visibleJobs.length})
                </h2>
                <p className="text-xs text-muted-foreground">
                  {activeQuery === "All Latest Jobs"
                    ? "Showing all latest openings"
                    : `Results for "${activeQuery}"`}
                </p>
              </div>
              <div className="flex gap-1">
                {(["All", "Remote", "Hybrid", "On-site"] as const).map(
                  (mode) => (
                    <Button
                      key={mode}
                      size="xs"
                      variant={workModeFilter === mode ? "default" : "outline"}
                      onClick={() => setWorkModeFilter(mode)}
                    >
                      {mode}
                    </Button>
                  )
                )}
              </div>
            </div>

            <div
              key={searchBatchKey}
              className="custom-scrollbar flex flex-1 flex-col gap-3 xl:overflow-y-auto xl:pr-2"
            >
              {visibleJobs.map((job, idx) => {
                const isSelected = selectedJob?.id === job.id;
                return (
                  <Card
                    key={job.id}
                    size="sm"
                    onClick={() => handleSelectJob(job)}
                    style={{
                      animationDelay: `${Math.min(idx * 65, 420)}ms`,
                      animationFillMode: "both",
                    }}
                    className={`cursor-pointer transition-all duration-300 animate-in fade-in slide-in-from-bottom-2 ${
                      isSelected
                        ? "ring-2 ring-primary bg-accent/25 shadow-sm"
                        : "hover:bg-accent/40"
                    }`}
                  >
                    <CardHeader>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${job.accentColor} text-xs font-bold text-white shadow-sm`}
                          >
                            {job.companyInitials}
                          </div>
                          <div>
                            <CardTitle className="text-sm font-semibold">
                              {job.title}
                            </CardTitle>
                            <CardDescription className="text-xs">
                              {job.company} · {job.location}
                            </CardDescription>
                          </div>
                        </div>
                        <Badge variant="outline" className="shrink-0 text-[11px]">
                          {job.source}
                        </Badge>
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-2.5">
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {job.summary}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="secondary">{job.workMode}</Badge>
                        <Badge variant="outline">{job.salaryRange}</Badge>
                        <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Clock className="size-3" />
                          {job.postedAgo}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>

          {/* Right Pane: Independently Scrollable Full Job Details -> Upload Resume -> Match Score */}
          <div
            ref={rightPaneRef}
            className="custom-scrollbar flex flex-col gap-6 xl:col-span-7 xl:h-full xl:overflow-y-auto xl:pr-2"
          >
            {selectedJob && (
              <div
                key={selectedJob.id}
                className="flex flex-col gap-6 animate-in fade-in slide-in-from-right-3 duration-500"
              >
                {/* 1. Full Job Posting Showcase */}
                <Card>
                  <CardHeader>
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                      <div className="flex items-start gap-3.5">
                        <div
                          className={`flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${selectedJob.accentColor} text-sm font-bold text-white shadow-md`}
                        >
                          {selectedJob.companyInitials}
                        </div>
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <CardTitle className="text-xl">
                              {selectedJob.title}
                            </CardTitle>
                            <Badge variant="secondary">
                              {selectedJob.workMode}
                            </Badge>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1 font-medium text-foreground">
                              <Building2 className="size-3.5" />
                              {selectedJob.company}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="size-3.5" />
                              {selectedJob.location}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <BriefcaseBusiness className="size-3.5" />
                              {selectedJob.employmentType}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="size-3.5" />
                              Posted {selectedJob.postedAgo}
                            </span>
                          </div>
                        </div>
                      </div>
                      <Badge variant="outline">{selectedJob.source}</Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-6">
                    {/* Job Highlights */}
                    <div>
                      <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        <Layers className="size-3.5" />
                        Job Highlights
                      </div>
                      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                        {selectedJob.highlights.map((item) => (
                          <div
                            key={item.label}
                            className="rounded-xl border bg-muted/25 p-3 transition-colors hover:bg-muted/40"
                          >
                            <div className="text-[11px] text-muted-foreground">
                              {item.label}
                            </div>
                            <div className="mt-0.5 text-xs font-semibold">
                              {item.value}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Tech & Skills */}
                    <div className="space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Core Skills &amp; Stack
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedJob.tags.map((tag) => (
                          <Badge key={tag} variant="secondary">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    {/* About the Role */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        About the Role
                      </div>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {selectedJob.summary}
                      </p>
                    </div>

                    {/* Responsibilities & Requirements */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2 rounded-xl border bg-muted/20 p-4">
                        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          What You&apos;ll Do
                        </div>
                        <ul className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                          {selectedJob.responsibilities.map((item) => (
                            <li key={item}>• {item}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="space-y-2 rounded-xl border bg-muted/20 p-4">
                        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          What We&apos;re Looking For
                        </div>
                        <ul className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                          {selectedJob.requirements.map((item) => (
                            <li key={item}>• {item}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Benefits */}
                    <div className="space-y-2 rounded-xl border p-4">
                      <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        <Gift className="size-3.5" />
                        Benefits &amp; Perks
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {selectedJob.benefits.map((b) => (
                          <Badge key={b} variant="outline" className="font-normal">
                            {b}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* 2. Upload Resume to Score Match (or Create Resume) */}
                <Card>
                  <CardHeader>
                    <CardTitle>Check Your Resume Match Score</CardTitle>
                    <CardDescription>
                      Upload any PDF resume to see how well it matches{" "}
                      <span className="font-medium text-foreground">
                        {selectedJob.title}
                      </span>{" "}
                      at {selectedJob.company}, or create a tailored resume from scratch.
                    </CardDescription>
                    <CardAction>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={handleLaunchCreateResume}
                      >
                        <PenLine />
                        Create Resume
                        <ArrowRight />
                      </Button>
                    </CardAction>
                  </CardHeader>

                  <CardContent className="flex flex-col gap-4">
                    {errorMsg && (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive animate-in fade-in duration-300">
                        <span className="flex items-center gap-2">
                          <AlertCircle className="size-4 shrink-0" />
                          {errorMsg}
                        </span>
                        <Button
                          size="xs"
                          variant="ghost"
                          onClick={() => setErrorMsg(null)}
                        >
                          Dismiss
                        </Button>
                      </div>
                    )}

                    <Tabs
                      value={resumeMode}
                      onValueChange={(v) =>
                        setResumeMode(v as "upload" | "paste")
                      }
                    >
                      <TabsList>
                        <TabsTrigger value="upload">
                          Upload PDF / File
                        </TabsTrigger>
                        <TabsTrigger value="paste">
                          Paste Resume Text
                        </TabsTrigger>
                      </TabsList>

                      <TabsContent value="upload" className="mt-3 space-y-3">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".pdf,application/pdf,.txt,.md,image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) =>
                            handleFilePick(e.target.files?.[0] ?? null)
                          }
                        />
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => fileInputRef.current?.click()}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              fileInputRef.current?.click();
                            }
                          }}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.preventDefault();
                            const dropped = e.dataTransfer.files?.[0] ?? null;
                            handleFilePick(dropped);
                          }}
                          className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/20 px-4 py-6 text-center transition-all duration-300 hover:border-primary/50 hover:bg-muted/40"
                        >
                          {uploadedFile ? (
                            <>
                              <FileCheck2 className="size-7 text-emerald-500 animate-in zoom-in-75 duration-300" />
                              <div className="text-sm font-medium">
                                {uploadedFile.name}
                              </div>
                              <p className="text-xs text-muted-foreground">
                                {(uploadedFile.size / 1024).toFixed(1)} KB ·
                                Click or drop another PDF to replace
                              </p>
                            </>
                          ) : (
                            <>
                              <Upload className="size-7 text-muted-foreground" />
                              <div className="text-sm font-medium">
                                Drop any PDF resume here, or click to browse
                              </div>
                              <p className="text-xs text-muted-foreground">
                                Accepts any PDF (scanned, multi-column, Canva), TXT, MD, or PNG/JPG up to 15 MB
                              </p>
                            </>
                          )}
                        </div>

                        {documents.length > 0 && (
                          <div className="space-y-1.5">
                            <Label className="text-xs text-muted-foreground">
                              Or reuse an uploaded resume:
                            </Label>
                            <div className="flex flex-wrap gap-1.5">
                              {documents.slice(0, 4).map((doc) => (
                                <Button
                                  key={doc.id}
                                  type="button"
                                  size="xs"
                                  variant="outline"
                                  onClick={() => {
                                    setUploadedFile(null);
                                    setResumeMode("paste");
                                    setWorkspaceDraft((prev) => ({
                                      ...prev,
                                      resumeText: doc.extracted_text,
                                    }));
                                  }}
                                >
                                  <FileText />
                                  {doc.filename}
                                </Button>
                              ))}
                            </div>
                          </div>
                        )}
                      </TabsContent>

                      <TabsContent value="paste" className="mt-3 space-y-2">
                        <Textarea
                          rows={6}
                          className="font-mono text-xs leading-relaxed"
                          value={workspaceDraft.resumeText}
                          onChange={(e) =>
                            setWorkspaceDraft((prev) => ({
                              ...prev,
                              resumeText: e.target.value,
                            }))
                          }
                          placeholder="Paste your resume text here to score it against this job description..."
                        />
                      </TabsContent>
                    </Tabs>

                    <div className="space-y-1.5">
                      <Label htmlFor="custom-focus" className="text-xs">
                        Optional AI Focus Note
                      </Label>
                      <Input
                        id="custom-focus"
                        value={customPrompt}
                        onChange={(e) => setCustomPrompt(e.target.value)}
                        placeholder="e.g. Check if my React experience fits or keep the cover letter brief..."
                      />
                    </div>

                    {/* Animated Paced Scoring Progress Card */}
                    {isAnalyzing && (
                      <div className="space-y-3 rounded-xl border bg-muted/30 p-4 animate-in fade-in slide-in-from-bottom-2 duration-400">
                        <div className="flex items-center justify-between text-xs font-medium">
                          <span className="flex items-center gap-2">
                            <Loader2 className="size-4 animate-spin text-primary" />
                            Analyzing with {activeProviderConfig.shortLabel}...
                          </span>
                          <span className="font-mono text-[11px] text-muted-foreground">
                            Step {analyzeStage + 1} of 3
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary transition-all duration-700 ease-out"
                            style={{
                              width:
                                analyzeStage === 0
                                  ? "34%"
                                  : analyzeStage === 1
                                    ? "70%"
                                    : "94%",
                            }}
                          />
                        </div>
                        <div className="space-y-1.5 text-xs">
                          {ANALYZE_STEPS.map((label, idx) => (
                            <div
                              key={label}
                              className={`flex items-center gap-2 transition-all duration-500 ${
                                analyzeStage >= idx
                                  ? "opacity-100"
                                  : "opacity-35"
                              }`}
                            >
                              <CheckCircle2
                                className={`size-3.5 ${
                                  analyzeStage > idx
                                    ? "text-emerald-500"
                                    : analyzeStage === idx
                                      ? "animate-pulse text-primary"
                                      : "text-muted-foreground"
                                }`}
                              />
                              <span>{label}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>

                  <CardFooter className="flex-wrap justify-between gap-2">
                    <span className="text-xs text-muted-foreground">
                      Using{" "}
                      <span className="font-medium text-foreground">
                        {activeProviderConfig.shortLabel}
                      </span>{" "}
                      ({workspaceDraft.geminiModel})
                    </span>
                    <Button
                      disabled={isAnalyzing}
                      onClick={handleAnalyzeResume}
                    >
                      {isAnalyzing ? (
                        <Loader2 className="animate-spin" />
                      ) : (
                        <Sparkles />
                      )}
                      {isAnalyzing ? "Scoring Match..." : "Check Match Score"}
                    </Button>
                  </CardFooter>
                </Card>

                {/* 3. Match Score & Tailored Output (Revealed Smoothly After Scoring) */}
                {analysisResult && (
                  <Card className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <CardHeader>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <CardTitle>
                            Match Score &amp; Tailored Application
                          </CardTitle>
                          <CardDescription>
                            Scored against {selectedJob.title} at{" "}
                            {selectedJob.company}
                          </CardDescription>
                        </div>
                        <Badge variant="outline" className="font-mono text-xs">
                          {analysisResult.provider_used}
                        </Badge>
                      </div>
                    </CardHeader>

                    <CardContent className="flex flex-col gap-5">
                      {/* Dual Score Gauges */}
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2 rounded-xl border p-4">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-muted-foreground">
                              Job Description Match
                            </span>
                            <span
                              className={`text-2xl font-bold tabular-nums ${scoreColor(analysisResult.job_match_score)}`}
                            >
                              {analysisResult.job_match_score}/100
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className={`h-full rounded-full transition-all duration-1000 ease-out ${barColor(analysisResult.job_match_score)}`}
                              style={{
                                width: `${analysisResult.job_match_score}%`,
                              }}
                            />
                          </div>
                          <p className="text-xs text-muted-foreground">
                            How closely your resume aligns with this role.
                          </p>
                        </div>

                        <div className="space-y-2 rounded-xl border p-4">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-muted-foreground">
                              Resume Quality Score
                            </span>
                            <span
                              className={`text-2xl font-bold tabular-nums ${scoreColor(analysisResult.resume_quality_score)}`}
                            >
                              {analysisResult.resume_quality_score}/100
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className={`h-full rounded-full transition-all duration-1000 ease-out ${barColor(analysisResult.resume_quality_score)}`}
                              style={{
                                width: `${analysisResult.resume_quality_score}%`,
                              }}
                            />
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Overall structure, clarity, and measurable impact.
                          </p>
                        </div>
                      </div>

                      {/* Fit Verdict */}
                      <div
                        className={`rounded-xl border p-4 ${verdictClasses(analysisResult.fit_verdict)}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold">
                            Verdict: {analysisResult.fit_verdict}
                          </span>
                          <span className="text-xs">
                            {analysisResult.matched_skills.length} matched ·{" "}
                            {analysisResult.missing_skills.length} missing
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed">
                          {analysisResult.fit_reasoning}
                        </p>
                      </div>

                      {/* Resume Feedback */}
                      {analysisResult.resume_feedback.length > 0 && (
                        <div className="space-y-2 rounded-xl border bg-muted/20 p-4">
                          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Resume Improvement Tips
                          </div>
                          <ul className="space-y-1.5 text-xs text-muted-foreground">
                            {analysisResult.resume_feedback.map((tip, i) => (
                              <li key={i}>• {tip}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Skills Comparison */}
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2 rounded-xl border p-3">
                          <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            Matched Skills (
                            {analysisResult.matched_skills.length})
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {analysisResult.matched_skills.map((skill) => (
                              <Badge key={skill} variant="secondary">
                                <CheckCircle2 className="text-emerald-600 dark:text-emerald-400" />
                                {skill}
                              </Badge>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-2 rounded-xl border p-3">
                          <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                            Missing Skills (
                            {analysisResult.missing_skills.length})
                          </div>
                          {analysisResult.missing_skills.length === 0 ? (
                            <p className="text-xs text-muted-foreground">
                              No major skill gaps detected.
                            </p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {analysisResult.missing_skills.map((skill) => (
                                <Badge key={skill} variant="outline">
                                  <XCircle className="text-rose-500" />
                                  {skill}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Tailored Resume / Cover Letter / Extracted Text */}
                      <Tabs
                        value={activeDocTab}
                        onValueChange={(v) =>
                          setActiveDocTab(
                            v as "resume" | "cover" | "extracted"
                          )
                        }
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <TabsList>
                            <TabsTrigger value="resume">
                              Tailored Resume
                            </TabsTrigger>
                            <TabsTrigger value="cover">Cover Letter</TabsTrigger>
                            <TabsTrigger value="extracted">
                              Extracted PDF Text
                            </TabsTrigger>
                          </TabsList>

                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                handleCopy(
                                  activeDocTab,
                                  activeDocTab === "resume"
                                    ? analysisResult.tailored_resume
                                    : activeDocTab === "cover"
                                      ? analysisResult.cover_letter
                                      : analysisResult.extracted_resume_text
                                )
                              }
                            >
                              {copiedKey === activeDocTab ? (
                                <Check />
                              ) : (
                                <Copy />
                              )}
                              {copiedKey === activeDocTab ? "Copied" : "Copy"}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                handleDownload(
                                  `${activeDocTab}-${selectedJob.company.toLowerCase().replace(/\s+/g, "-")}.txt`,
                                  activeDocTab === "resume"
                                    ? analysisResult.tailored_resume
                                    : activeDocTab === "cover"
                                      ? analysisResult.cover_letter
                                      : analysisResult.extracted_resume_text
                                )
                              }
                            >
                              <Download />
                              Export
                            </Button>
                          </div>
                        </div>

                        <TabsContent value="resume" className="mt-3">
                          <pre className="max-h-72 overflow-auto rounded-xl border bg-muted/40 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap">
                            {analysisResult.tailored_resume}
                          </pre>
                        </TabsContent>

                        <TabsContent value="cover" className="mt-3">
                          <pre className="max-h-72 overflow-auto rounded-xl border bg-muted/40 p-4 text-xs leading-relaxed whitespace-pre-wrap">
                            {analysisResult.cover_letter}
                          </pre>
                        </TabsContent>

                        <TabsContent value="extracted" className="mt-3">
                          <pre className="max-h-72 overflow-auto rounded-xl border bg-muted/40 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap">
                            {analysisResult.extracted_resume_text}
                          </pre>
                        </TabsContent>
                      </Tabs>
                    </CardContent>

                    <CardFooter className="flex-wrap justify-between gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        nativeButton={false}
                        render={<Link href="/history" />}
                      >
                        Saved in History
                      </Button>
                      <div className="flex items-center gap-2">
                        {savedApplied && (
                          <Link
                            href="/applied"
                            className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                          >
                            View in Applied To →
                          </Link>
                        )}
                        <Button size="sm" onClick={handleSaveToApplied}>
                          <BookmarkCheck />
                          {savedApplied
                            ? "Saved to Applied To!"
                            : "Save to Applied To"}
                        </Button>
                      </div>
                    </CardFooter>
                  </Card>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
