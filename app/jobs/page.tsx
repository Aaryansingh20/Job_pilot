"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  BriefcaseBusiness,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Gift,
  Globe,
  Layers,
  Loader2,
  MapPin,
  PenLine,
  Radio,
  RefreshCw,
  Rocket,
  Search,
  Sparkles,
  Upload,
  X,
  XCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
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

type LiveJobListing = Omit<JobListing, "source"> & {
  source: string;
  sourceUrl?: string;
};

type JobsOrigin = "live" | "preview";
type MobileView = "list" | "details";

type AnalysisResult = ChatResponse & {
  resume_quality_score: number;
  job_match_score: number;
  resume_feedback: string[];
  extracted_resume_text: string;
};

const ROLE_CHIPS = [
  "Frontend Engineer",
  "Full-Stack",
  "AI Engineer",
  "Product Designer",
  "Rust Backend",
  "Data & Analytics",
];

const WORK_MODE_OPTIONS: Array<"All" | JobListing["workMode"]> = [
  "All",
  "Remote",
  "Hybrid",
  "On-site",
];

const ANALYZE_STEPS = [
  "Reading resume document & extracting key experience",
  "Comparing skills against job requirements",
  "Calculating match score & drafting tailored resume + cover letter",
];

const ACCENT_GRADIENTS = [
  "from-indigo-500 to-blue-600",
  "from-sky-500 to-cyan-600",
  "from-emerald-500 to-teal-600",
  "from-violet-500 to-purple-600",
  "from-amber-500 to-orange-600",
  "from-rose-500 to-pink-600",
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

function deriveInitials(company: string): string {
  const parts = company
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "JP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
}

function pickGradient(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return ACCENT_GRADIENTS[hash % ACCENT_GRADIENTS.length];
}

function normalizeWorkMode(raw: unknown): JobListing["workMode"] {
  const val = String(raw || "").toLowerCase();
  if (val.includes("hybrid")) return "Hybrid";
  if (val.includes("on-site") || val.includes("onsite")) return "On-site";
  return "Remote";
}

function parseTags(rawTags: unknown, rawTagsJson: unknown): string[] {
  if (Array.isArray(rawTags)) {
    return rawTags.map((t) => String(t).trim()).filter(Boolean).slice(0, 8);
  }
  if (typeof rawTagsJson === "string" && rawTagsJson.trim()) {
    try {
      const parsed = JSON.parse(rawTagsJson);
      if (Array.isArray(parsed)) {
        return parsed.map((t) => String(t).trim()).filter(Boolean).slice(0, 8);
      }
    } catch {
      return rawTagsJson
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8);
    }
  }
  return [];
}

function formatPostedAgo(rawValue: unknown): string {
  const str = String(rawValue || "").trim();
  if (!str) return "Recently";
  if (/ago|today|just now/i.test(str)) return str;
  const parsed = Date.parse(str);
  if (Number.isNaN(parsed)) return str;
  const diffHours = Math.max(0, Math.floor((Date.now() - parsed) / 3_600_000));
  if (diffHours < 1) return "Just now";
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(parsed).toLocaleDateString();
}

function normalizeBackendJob(
  raw: Record<string, unknown>,
  idx: number
): LiveJobListing {
  const title = String(raw.title || "Open Role").trim();
  const company = String(raw.company || "Hiring Company").trim();
  const location = String(raw.location || "Remote").trim();
  const workMode = normalizeWorkMode(raw.workMode ?? raw.work_mode ?? location);
  const salaryRange =
    String(raw.salaryRange ?? raw.salary_range ?? "Competitive").trim() ||
    "Competitive";
  const source = String(raw.source || "Live Board").trim();
  const sourceUrlRaw =
    raw.sourceUrl ?? raw.source_url ?? raw.url ?? raw.apply_url;
  const sourceUrl =
    typeof sourceUrlRaw === "string" &&
    /^https?:\/\//i.test(sourceUrlRaw.trim())
      ? sourceUrlRaw.trim()
      : undefined;

  const fullDescription = String(
    raw.fullDescription ??
      raw.full_description ??
      raw.description ??
      raw.summary ??
      ""
  ).trim();
  const summaryRaw = String(raw.summary || "").trim();
  const summary =
    summaryRaw ||
    (fullDescription.length > 260
      ? `${fullDescription.slice(0, 257).trim()}...`
      : fullDescription || `${title} role at ${company}.`);

  const tags = parseTags(raw.tags, raw.tags_json);
  const postedAgo = formatPostedAgo(
    raw.postedAgo ?? raw.posted_ago ?? raw.posted_at ?? raw.postedAt
  );

  const highlightsRaw = Array.isArray(raw.highlights)
    ? (raw.highlights as Array<{ label?: string; value?: string }>)
        .filter((h) => h?.label && h?.value)
        .map((h) => ({ label: String(h.label), value: String(h.value) }))
    : [];

  const highlights =
    highlightsRaw.length > 0
      ? highlightsRaw
      : [
          { label: "Compensation", value: salaryRange },
          { label: "Work Setup", value: workMode },
          { label: "Location", value: location },
          { label: "Source", value: source },
        ];

  return {
    id: String(raw.id || `live-job-${idx}`),
    title,
    company,
    companyInitials: String(
      raw.companyInitials ?? raw.company_initials ?? deriveInitials(company)
    ),
    accentColor: String(
      raw.accentColor ?? raw.accent_color ?? pickGradient(company)
    ),
    location,
    workMode,
    employmentType: String(
      raw.employmentType ?? raw.employment_type ?? "Full-time"
    ),
    experienceLevel: String(
      raw.experienceLevel ?? raw.experience_level ?? "See posting"
    ),
    team: String(raw.team ?? "Product & Engineering"),
    salaryRange,
    postedAgo,
    source,
    sourceUrl,
    tags: tags.length > 0 ? tags : ["Remote", "Full-time"],
    summary,
    highlights,
    responsibilities: Array.isArray(raw.responsibilities)
      ? raw.responsibilities.map(String).filter(Boolean)
      : [],
    requirements: Array.isArray(raw.requirements)
      ? raw.requirements.map(String).filter(Boolean)
      : [],
    benefits: Array.isArray(raw.benefits)
      ? raw.benefits.map(String).filter(Boolean)
      : [],
    fullDescription: fullDescription || summary,
  };
}

function getVerifyUrl(job: LiveJobListing): string {
  if (job.sourceUrl && /^https?:\/\//i.test(job.sourceUrl)) {
    return job.sourceUrl;
  }
  return `https://www.google.com/search?q=${encodeURIComponent(
    `${job.title} ${job.company} careers`
  )}`;
}

function getVerifyDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "source";
  }
}

async function fetchJobs(
  apiBaseUrl: string,
  query: string
): Promise<{
  jobs: LiveJobListing[];
  origin: JobsOrigin;
  sourcesQueried: string[];
  cachedFallback: boolean;
}> {
  let resolvedJobs: LiveJobListing[] = [];
  let origin: JobsOrigin = "preview";
  let sourcesQueried: string[] = [];
  let cachedFallback = false;

  try {
    const baseUrl = (apiBaseUrl || "http://127.0.0.1:8080").replace(/\/$/, "");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const res = await fetch(
      `${baseUrl}/api/jobs?q=${encodeURIComponent(query)}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);

    if (res.ok) {
      const payload = (await res.json()) as unknown;
      const payloadObj =
        payload && typeof payload === "object" && !Array.isArray(payload)
          ? (payload as {
              jobs?: unknown[];
              data?: unknown[];
              sources_queried?: unknown[];
              cached_fallback?: boolean;
            })
          : null;

      const rawList = Array.isArray(payload)
        ? payload
        : Array.isArray(payloadObj?.jobs)
          ? payloadObj.jobs
          : Array.isArray(payloadObj?.data)
            ? payloadObj.data
            : [];

      if (rawList.length > 0) {
        resolvedJobs = rawList.map((item, idx) =>
          normalizeBackendJob(item as Record<string, unknown>, idx)
        );
        origin = "live";
        sourcesQueried = Array.isArray(payloadObj?.sources_queried)
          ? payloadObj.sources_queried.map(String).filter(Boolean)
          : [];
        cachedFallback = Boolean(payloadObj?.cached_fallback);
      }
    }
  } catch {
    // Automatic fallback to preview catalog when Rust scraper server is offline
  }

  if (resolvedJobs.length === 0) {
    resolvedJobs = searchJobsPreview(query) as LiveJobListing[];
    origin = "preview";
    sourcesQueried = [];
    cachedFallback = false;
  }

  return { jobs: resolvedJobs, origin, sourcesQueried, cachedFallback };
}

async function analyzeResumePdf(formData: FormData): Promise<AnalysisResult> {
  const res = await fetch("/api/ai/analyze", {
    method: "POST",
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Analysis failed (${res.status})`);
  }

  return {
    provider_used: data.model_used || String(formData.get("model") || ""),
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
}

function JobsPageSkeleton() {
  return (
    <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
      <Skeleton className="h-52 w-full rounded-2xl" />
      <Skeleton className="h-14 w-full rounded-xl" />
      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(310px,380px)_minmax(0,1fr)] xl:grid-cols-[390px_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-3">
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
        </div>
        <div className="hidden min-w-0 lg:block">
          <Skeleton className="h-[540px] w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

function JobsWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    settings,
    documents,
    addDocument,
    addRunToHistory,
    saveToApplied,
    selectedJob: storedSelectedJob,
    setSelectedJob: setStoredSelectedJob,
    workspaceDraft,
    setWorkspaceDraft,
  } = useJobPilot();

  const selectedJob = storedSelectedJob as LiveJobListing | null;
  const setSelectedJob = React.useCallback(
    (job: LiveJobListing | null) => {
      setStoredSelectedJob(job as JobListing | null);
    },
    [setStoredSelectedJob]
  );

  const [searchInput, setSearchInput] = React.useState("");
  const [activeQuery, setActiveQuery] = React.useState<string | null>(null);
  const [jobs, setJobs] = React.useState<LiveJobListing[]>([]);
  const [jobsOrigin, setJobsOrigin] = React.useState<JobsOrigin>("preview");
  const [sourcesQueried, setSourcesQueried] = React.useState<string[]>([]);
  const [cachedFallback, setCachedFallback] = React.useState(false);
  const [isLoadingJobs, setIsLoadingJobs] = React.useState(false);
  const [searchBatchKey, setSearchBatchKey] = React.useState(0);
  const [workModeFilter, setWorkModeFilter] = React.useState<
    "All" | JobListing["workMode"]
  >("All");
  const [mobileView, setMobileView] = React.useState<MobileView>("list");

  const [resumeMode, setResumeMode] = React.useState<"upload" | "paste">(
    "upload"
  );
  const [uploadedFile, setUploadedFile] = React.useState<File | null>(null);
  const [customPrompt, setCustomPrompt] = React.useState("");
  const [isAnalyzing, setIsAnalyzing] = React.useState(false);
  const [analyzeStage, setAnalyzeStage] = React.useState(0);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [analysisResult, setAnalysisResult] =
    React.useState<AnalysisResult | null>(null);
  const [activeDocTab, setActiveDocTab] = React.useState<
    "resume" | "cover" | "extracted"
  >("resume");
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [savedApplied, setSavedApplied] = React.useState(false);
  const [isLaunchingBuilder, setIsLaunchingBuilder] = React.useState(false);
  const [launchStep, setLaunchStep] = React.useState(0);

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const rightPaneRef = React.useRef<HTMLDivElement>(null);
  const analyzerSectionRef = React.useRef<HTMLDivElement>(null);
  const searchSeqRef = React.useRef(0);
  const lastUrlQueryRef = React.useRef<string | null>(null);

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

  const handleSearchJobs = React.useCallback(
    async (queryOverride?: string) => {
      const q = (queryOverride ?? searchInput).trim();
      const seq = ++searchSeqRef.current;

      if (queryOverride !== undefined) {
        setSearchInput(queryOverride);
      }

      setActiveQuery(q || "All Latest Jobs");
      setWorkModeFilter("All");
      setMobileView("list");
      setAnalysisResult(null);
      setSavedApplied(false);
      setErrorMsg(null);
      setIsLoadingJobs(true);

      const {
        jobs: resolvedJobs,
        origin,
        sourcesQueried: nextSources,
        cachedFallback: nextCached,
      } = await fetchJobs(settings.apiBaseUrl, q);

      if (seq !== searchSeqRef.current) return;

      setJobs(resolvedJobs);
      setJobsOrigin(origin);
      setSourcesQueried(nextSources);
      setCachedFallback(nextCached);
      setSearchBatchKey((k) => k + 1);
      setIsLoadingJobs(false);

      if (resolvedJobs[0]) {
        setSelectedJob(resolvedJobs[0]);
        setWorkspaceDraft((prev) => ({
          ...prev,
          role: resolvedJobs[0].title,
          company: resolvedJobs[0].company,
          jobDescription: resolvedJobs[0].fullDescription,
        }));
        rightPaneRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setSelectedJob(null);
      }
    },
    [searchInput, setSelectedJob, setWorkspaceDraft, settings.apiBaseUrl]
  );

  // Auto-run search from Landing Page ?q=... or initial mount
  const urlQuery = searchParams.get("q");
  React.useEffect(() => {
    const normalized = urlQuery ?? "";
    if (lastUrlQueryRef.current === urlQuery && jobs.length > 0) return;
    lastUrlQueryRef.current = urlQuery;
    void handleSearchJobs(normalized);
  }, [urlQuery]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleClearSearch = () => {
    setSearchInput("");
    void handleSearchJobs("");
  };

  const handleSelectJob = (job: LiveJobListing) => {
    setSelectedJob(job);
    setAnalysisResult(null);
    setSavedApplied(false);
    setErrorMsg(null);
    setMobileView("details");
    setWorkspaceDraft((prev) => ({
      ...prev,
      role: job.title,
      company: job.company,
      jobDescription: job.fullDescription,
    }));
    rightPaneRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleBackToList = () => {
    setMobileView("list");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleScrollToAnalyzer = () => {
    analyzerSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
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

      const formatted = await analyzeResumePdf(formData);

      const elapsed = Date.now() - startedAt;
      if (elapsed < 1200) {
        await new Promise((resolve) => setTimeout(resolve, 1200 - elapsed));
      }

      setAnalysisResult(formatted);

      if (uploadedFile && formatted.extracted_resume_text) {
        addDocument({
          id: `doc-${crypto.randomUUID()}`,
          filename: uploadedFile.name,
          mime_type: uploadedFile.type || "application/pdf",
          size_bytes: uploadedFile.size,
          extracted_text: formatted.extracted_resume_text,
          provider_used: formatted.provider_used,
          created_at: new Date().toISOString(),
        });
      }

      const resolvedResume =
        formatted.extracted_resume_text || workspaceDraft.resumeText;

      setWorkspaceDraft((prev) => ({
        ...prev,
        resumeText: resolvedResume,
        result: formatted,
      }));

      addRunToHistory({
        role: selectedJob.title,
        company: selectedJob.company,
        provider: workspaceDraft.provider,
        gemini_model: formatted.provider_used || workspaceDraft.geminiModel,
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
    if (!selectedJob) return;
    saveToApplied({
      role: selectedJob.title,
      company: selectedJob.company,
      location: selectedJob.location,
      salary_range: selectedJob.salaryRange,
      source_url: selectedJob.sourceUrl,
      status: "Applied",
      fit_verdict: analysisResult?.fit_verdict ?? "Good Fit",
      resume_quality_score: analysisResult?.resume_quality_score,
      job_match_score: analysisResult?.job_match_score,
      matched_skills: analysisResult?.matched_skills ?? [],
      missing_skills: analysisResult?.missing_skills ?? [],
      tailored_resume:
        analysisResult?.tailored_resume ||
        "Not generated yet — click Re-tailor in Find Jobs or run Check Match Score.",
      cover_letter:
        analysisResult?.cover_letter ||
        "Not generated yet — run Check Match Score in Find Jobs to generate a tailored cover letter.",
      job_description: selectedJob.fullDescription,
    });
    setSavedApplied(true);
  };

  const workModeCounts = React.useMemo(() => {
    return {
      All: jobs.length,
      Remote: jobs.filter((j) => j.workMode === "Remote").length,
      Hybrid: jobs.filter((j) => j.workMode === "Hybrid").length,
      "On-site": jobs.filter((j) => j.workMode === "On-site").length,
    };
  }, [jobs]);

  const visibleJobs = jobs.filter(
    (job) => workModeFilter === "All" || job.workMode === workModeFilter
  );

  const selectedVerifyUrl = selectedJob ? getVerifyUrl(selectedJob) : "";
  const selectedVerifyDomain = selectedVerifyUrl
    ? getVerifyDomain(selectedVerifyUrl)
    : "";

  const sourceFreshnessText =
    jobsOrigin === "live"
      ? cachedFallback
        ? "Cached live scraper snapshot · Sorted newest-first"
        : sourcesQueried.length > 0
          ? `Live from ${sourcesQueried.join(", ")} · Sorted newest-first`
          : "Live multi-board scraper · Sorted newest-first"
      : "Offline preview catalog · Built-in sample roles";

  return (
    <div className="relative flex min-w-0 w-full flex-col gap-5 sm:gap-6">
      {/* Animated Transition Overlay to Resume Builder */}
      {isLaunchingBuilder && selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/85 p-4 backdrop-blur-md animate-in fade-in duration-500">
          <div className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-2xl animate-in zoom-in-95 fade-in duration-500 sm:p-8">
            <div className="flex flex-col items-center gap-5 text-center">
              <div className="flex size-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg animate-bounce">
                <Rocket className="size-8" />
              </div>
              <div className="min-w-0 space-y-2">
                <Badge variant="secondary">Launching Resume Studio</Badge>
                <h2 className="text-xl font-semibold tracking-tight">
                  Preparing your workspace
                </h2>
                <p className="text-sm break-words text-muted-foreground">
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

              <div className="w-full space-y-3 text-left text-sm">
                {[
                  "Locking target job requirements",
                  "Importing skills & role context",
                  "Opening ATS Resume & Cover Letter Builder",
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
                      className={`size-4 shrink-0 transition-colors duration-500 ${
                        launchStep >= idx
                          ? "text-emerald-500"
                          : "text-muted-foreground"
                      }`}
                    />
                    <span className="min-w-0 break-words">{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search Hero & Multi-Provider AI Selector */}
      <div className="min-w-0 rounded-2xl border bg-gradient-to-br from-card via-card to-muted/40 p-4 sm:p-6 animate-in fade-in duration-500">
        <div className="flex min-w-0 flex-col gap-5">
          <div className="flex min-w-0 flex-col justify-between gap-4 xl:flex-row xl:items-end">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="secondary"
                  className="gap-1.5 px-2.5 py-0.5 text-xs"
                >
                  <Sparkles className="size-3.5" /> Find Jobs Workspace
                </Badge>
                <Badge variant="outline" className="px-2.5 py-0.5 text-xs">
                  Gemini &amp; Groq Free Tier
                </Badge>
                {jobsOrigin === "live" ? (
                  <Badge className="gap-1.5 border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-xs text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300">
                    <Radio className="size-3 animate-pulse" />
                    Live Scraped
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="gap-1.5 border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs text-amber-700 dark:text-amber-300"
                  >
                    <Globe className="size-3.5" />
                    Preview Catalog
                  </Badge>
                )}
              </div>
              <h1 className="text-xl font-semibold tracking-tight break-words sm:text-2xl lg:text-3xl">
                Find your next role &amp; check your fit
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                Search live aggregated postings, verify original listings, and
                upload any PDF resume for an instant AI match score.
              </p>
            </div>

            {/* Multi-Provider + Model Controls */}
            <div className="grid w-full min-w-0 gap-3 sm:grid-cols-2 xl:w-[440px] xl:shrink-0">
              <div className="min-w-0 space-y-1.5">
                <Label
                  htmlFor="ai-provider-select"
                  className="text-sm font-medium"
                >
                  AI Provider
                </Label>
                <select
                  id="ai-provider-select"
                  value={workspaceDraft.provider}
                  onChange={(e) =>
                    handleProviderChange(e.target.value as ProviderId)
                  }
                  className="flex h-10 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  {AI_PROVIDERS.map((prov) => (
                    <option key={prov.id} value={prov.id}>
                      {prov.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0 space-y-1.5">
                <Label
                  htmlFor="ai-model-select"
                  className="text-sm font-medium"
                >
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
                  className="flex h-10 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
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
              void handleSearchJobs();
            }}
            className="flex min-w-0 flex-col gap-2.5 sm:flex-row sm:items-center"
          >
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute top-3.5 left-3.5 size-4 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search role, company, or stack (e.g. Frontend, React, Rust)..."
                className="h-11 w-full min-w-0 pr-10 pl-10 text-sm"
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={handleClearSearch}
                  className="absolute top-3 right-3 rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
              <Button
                type="submit"
                size="lg"
                className="h-11 flex-1 px-5 text-sm sm:flex-initial"
                disabled={isLoadingJobs}
              >
                {isLoadingJobs ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Search />
                )}
                Search Jobs
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="h-11 flex-1 px-4 text-sm sm:flex-initial"
                disabled={isLoadingJobs}
                onClick={() => void handleSearchJobs("")}
              >
                <RefreshCw className={isLoadingJobs ? "animate-spin" : ""} />
                Browse All
              </Button>
            </div>
          </form>

          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground sm:text-sm">
              Popular:
            </span>
            {ROLE_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => void handleSearchJobs(chip)}
                className={`rounded-full border px-3 py-1 text-xs transition-all duration-200 sm:px-3.5 sm:py-1.5 sm:text-sm ${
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

      {/* Loading State on Initial Fetch */}
      {isLoadingJobs && jobs.length === 0 ? (
        <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(310px,380px)_minmax(0,1fr)] xl:grid-cols-[390px_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-primary" />
              Fetching up-to-date job postings...
            </div>
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-36 w-full rounded-xl" />
          </div>
          <div className="hidden min-w-0 lg:block">
            <Skeleton className="h-[540px] w-full rounded-xl" />
          </div>
        </div>
      ) : jobs.length === 0 ? (
        /* Pre-Search / Empty Fallback Ghost State */
        <div className="grid min-w-0 gap-5 md:grid-cols-3 animate-in fade-in slide-in-from-bottom-2 duration-500">
          <Card className="min-w-0 gap-2 border-dashed p-5 [--card-spacing:--spacing(5)] sm:p-6 sm:[--card-spacing:--spacing(6)]">
            <Badge variant="outline" className="w-fit">
              Step 1
            </Badge>
            <h2 className="mt-1 text-lg font-semibold">Search Live Openings</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Type any role above or click &ldquo;Browse All&rdquo; to query the
              Rust live scraper or preview catalog.
            </p>
          </Card>
          <Card className="min-w-0 gap-2 border-dashed p-5 [--card-spacing:--spacing(5)] sm:p-6 sm:[--card-spacing:--spacing(6)]">
            <Badge variant="outline" className="w-fit">
              Step 2
            </Badge>
            <h2 className="mt-1 text-lg font-semibold">
              Verify Posting &amp; Details
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Inspect salary, stack, and click &ldquo;Verify Posting ↗&rdquo;
              to confirm the real external listing.
            </p>
          </Card>
          <Card className="min-w-0 gap-2 border-dashed p-5 [--card-spacing:--spacing(5)] sm:p-6 sm:[--card-spacing:--spacing(6)]">
            <Badge variant="outline" className="w-fit">
              Step 3
            </Badge>
            <h2 className="mt-1 text-lg font-semibold">
              Upload PDF &amp; Get Match Score
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Upload any PDF resume for an AI match score using Gemini or
              Groq—or launch our ATS Resume Builder.
            </p>
          </Card>
        </div>
      ) : (
        <div className="flex min-w-0 flex-col gap-4">
          {/* Clean Filter & Source/Freshness Bar */}
          <div className="flex min-w-0 flex-col gap-3 rounded-xl border bg-card/70 p-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-4">
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-foreground sm:text-lg">
                  Latest Jobs ({visibleJobs.length})
                </h2>
                {isLoadingJobs && (
                  <Loader2 className="size-4 animate-spin text-primary" />
                )}
                <span className="text-xs text-muted-foreground sm:text-sm">
                  ·{" "}
                  {activeQuery === "All Latest Jobs"
                    ? "All latest openings"
                    : `Results for "${activeQuery}"`}
                </span>
              </div>
              <p className="text-xs break-words text-muted-foreground sm:text-sm">
                {sourceFreshnessText}
              </p>
            </div>

            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              {WORK_MODE_OPTIONS.map((mode) => (
                <Button
                  key={mode}
                  type="button"
                  size="sm"
                  variant={workModeFilter === mode ? "default" : "outline"}
                  onClick={() => setWorkModeFilter(mode)}
                  className="h-8 text-xs sm:text-sm"
                >
                  {mode} ({workModeCounts[mode]})
                </Button>
              ))}
            </div>
          </div>

          {/* Sticky Mobile & Tablet View Switcher (< lg) */}
          <div className="sticky top-14 z-10 -mx-1 bg-background/95 px-1 py-2 backdrop-blur-md lg:hidden">
            <div
              role="tablist"
              aria-label="Jobs workspace view"
              className="grid w-full grid-cols-2 gap-1.5 rounded-xl border bg-muted/70 p-1 shadow-sm"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mobileView === "list"}
                onClick={() => setMobileView("list")}
                className={`flex min-w-0 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all ${
                  mobileView === "list"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <BriefcaseBusiness className="size-4 shrink-0" />
                <span className="truncate">
                  Jobs List ({visibleJobs.length})
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileView === "details"}
                disabled={!selectedJob}
                onClick={() => setMobileView("details")}
                className={`flex min-w-0 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all disabled:opacity-50 ${
                  mobileView === "details"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <FileText className="size-4 shrink-0" />
                <span className="truncate">Job Details</span>
              </button>
            </div>
          </div>

          {/* Responsive Master-Detail Workspace */}
          <div className="grid min-w-0 gap-6 lg:h-[calc(100vh-11.5rem)] lg:min-h-[540px] lg:grid-cols-[minmax(310px,380px)_minmax(0,1fr)] lg:overflow-hidden xl:grid-cols-[390px_minmax(0,1fr)]">
            {/* Left Pane: Scannable Job Cards */}
            <div
              className={`min-w-0 flex-col gap-3 lg:flex lg:h-full lg:overflow-hidden ${
                mobileView === "list" ? "flex" : "hidden lg:flex"
              }`}
            >
              <div
                key={searchBatchKey}
                className="custom-scrollbar flex min-w-0 flex-1 flex-col gap-3 p-0.5 lg:overflow-y-auto lg:pr-2.5"
              >
                {visibleJobs.length === 0 ? (
                  <Card className="min-w-0 border-dashed p-6">
                    <div className="flex flex-col items-center gap-3 py-8 text-center">
                      <p className="text-base font-medium">
                        No {workModeFilter} jobs matched this query
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setWorkModeFilter("All")}
                      >
                        Show All Work Modes
                      </Button>
                    </div>
                  </Card>
                ) : (
                  visibleJobs.map((job, idx) => {
                    const isSelected = selectedJob?.id === job.id;
                    return (
                      <Card
                        key={job.id}
                        role="button"
                        tabIndex={0}
                        aria-pressed={isSelected}
                        onClick={() => handleSelectJob(job)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleSelectJob(job);
                          }
                        }}
                        style={{
                          animationDelay: `${Math.min(idx * 45, 320)}ms`,
                          animationFillMode: "both",
                        }}
                        className={`min-w-0 cursor-pointer gap-3 p-4 text-left [--card-spacing:--spacing(4)] transition-all duration-200 animate-in fade-in slide-in-from-bottom-2 ${
                          isSelected
                            ? "border-primary/60 bg-primary/5 ring-2 ring-primary shadow-sm"
                            : "hover:bg-accent/40 hover:ring-foreground/20"
                        }`}
                      >
                        <div className="flex min-w-0 items-start justify-between gap-2.5">
                          <div className="flex min-w-0 flex-1 items-start gap-3">
                            <div
                              className={`flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${job.accentColor} text-xs font-bold text-white shadow-xs`}
                            >
                              {job.companyInitials}
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                              <h3 className="line-clamp-2 text-base font-semibold leading-snug break-words text-foreground">
                                {job.title}
                              </h3>
                              <p className="text-sm break-words text-muted-foreground">
                                <span className="font-medium text-foreground/90">
                                  {job.company}
                                </span>
                                {" · "}
                                <span>{job.location}</span>
                              </p>
                            </div>
                          </div>
                          <Badge
                            variant="outline"
                            className="max-w-[105px] shrink-0 truncate text-xs font-normal"
                          >
                            {job.source}
                          </Badge>
                        </div>

                        <p className="line-clamp-2 text-sm leading-relaxed break-words text-muted-foreground">
                          {job.summary}
                        </p>

                        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 pt-0.5">
                          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                            <Badge variant="secondary" className="text-xs">
                              {job.workMode}
                            </Badge>
                            <Badge
                              variant="outline"
                              className="max-w-[180px] truncate text-xs font-normal"
                            >
                              {job.salaryRange}
                            </Badge>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="size-3.5" />
                            {job.postedAgo}
                          </span>
                        </div>
                      </Card>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right Pane: Full Job Details -> Embedded PDF Fit Analyzer -> Match Score */}
            <div
              ref={rightPaneRef}
              className={`custom-scrollbar min-w-0 flex-col gap-6 p-0.5 lg:flex lg:h-full lg:overflow-y-auto lg:pr-2.5 ${
                mobileView === "details" ? "flex" : "hidden lg:flex"
              }`}
            >
              {/* Back to List Button on Mobile & Tablet */}
              <div className="flex flex-wrap items-center justify-between gap-2 lg:hidden">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleBackToList}
                  className="gap-1.5"
                >
                  <ArrowLeft className="size-4" />
                  Back to all jobs ({visibleJobs.length})
                </Button>
                {selectedJob && (
                  <Badge
                    variant="outline"
                    className="max-w-[160px] truncate text-xs"
                  >
                    {selectedJob.source}
                  </Badge>
                )}
              </div>

              {selectedJob && (
                <div
                  key={selectedJob.id}
                  className="flex min-w-0 flex-col gap-6 animate-in fade-in slide-in-from-right-3 duration-400"
                >
                  {/* 1. Full Job Posting Showcase */}
                  <Card className="@container min-w-0 gap-6 p-5 [--card-spacing:--spacing(5)] sm:p-7 sm:[--card-spacing:--spacing(7)]">
                    {/* Wrap-safe Job Header */}
                    <div className="flex min-w-0 flex-col justify-between gap-4 sm:flex-row sm:items-start">
                      <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:gap-4">
                        <div
                          className={`flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${selectedJob.accentColor} text-sm font-bold text-white shadow-md sm:size-14 sm:text-base`}
                        >
                          {selectedJob.companyInitials}
                        </div>
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="secondary">
                              {selectedJob.workMode}
                            </Badge>
                            <Badge variant="outline">
                              {selectedJob.source}
                            </Badge>
                            <Badge
                              variant="outline"
                              className="font-normal text-muted-foreground"
                            >
                              {selectedJob.employmentType}
                            </Badge>
                          </div>
                          <h2 className="text-xl font-semibold tracking-tight break-words text-foreground sm:text-2xl">
                            {selectedJob.title}
                          </h2>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
                            <span className="inline-flex min-w-0 items-center gap-1.5 font-medium break-words text-foreground">
                              <Building2 className="size-4 shrink-0" />
                              <span className="break-words">
                                {selectedJob.company}
                              </span>
                            </span>
                            <span className="inline-flex min-w-0 items-center gap-1.5">
                              <MapPin className="size-4 shrink-0" />
                              <span className="break-words">
                                {selectedJob.location}
                              </span>
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <Clock className="size-4 shrink-0" />
                              Posted {selectedJob.postedAgo}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1.5 border-primary/40 bg-primary/5 text-primary hover:bg-primary/15"
                          nativeButton={false}
                          render={
                            <a
                              href={selectedVerifyUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Open original posting on ${selectedVerifyDomain}`}
                            />
                          }
                        >
                          <ExternalLink className="size-4" />
                          Verify Posting ↗
                        </Button>
                      </div>
                    </div>

                    {/* Wrap-safe Primary Action Toolbar */}
                    <div className="flex min-w-0 flex-wrap items-center gap-2.5 border-y py-4">
                      <Button
                        type="button"
                        size="default"
                        onClick={handleLaunchCreateResume}
                        className="gap-2"
                      >
                        <PenLine className="size-4" />
                        Create Tailored Resume
                        <ArrowRight className="size-4" />
                      </Button>

                      <Button
                        type="button"
                        size="default"
                        variant="secondary"
                        onClick={handleScrollToAnalyzer}
                        className="gap-2"
                      >
                        <Sparkles className="size-4" />
                        Analyze PDF Fit
                      </Button>

                      <Button
                        type="button"
                        size="default"
                        variant={savedApplied ? "secondary" : "outline"}
                        onClick={handleSaveToApplied}
                        className="gap-2"
                      >
                        <BookmarkCheck className="size-4" />
                        {savedApplied ? "Saved to Applied" : "Save to Applied"}
                      </Button>

                      {savedApplied && (
                        <Link
                          href="/applied"
                          className="text-sm font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                        >
                          View in Applied To →
                        </Link>
                      )}
                    </div>

                    {/* 2-Column Responsive Job Highlights */}
                    <div className="min-w-0 space-y-3">
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <Layers className="size-4" />
                        Job Highlights
                      </div>
                      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                        {selectedJob.highlights.map((item) => (
                          <div
                            key={item.label}
                            className="min-w-0 rounded-xl border bg-muted/25 p-4 transition-colors hover:bg-muted/40"
                          >
                            <div className="text-xs font-medium text-muted-foreground">
                              {item.label}
                            </div>
                            <div className="mt-1 text-sm font-semibold leading-snug break-words text-foreground">
                              {item.value}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Core Skills & Stack */}
                    <div className="min-w-0 space-y-2.5">
                      <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Core Skills &amp; Stack
                      </div>
                      <div className="flex min-w-0 flex-wrap gap-2">
                        {selectedJob.tags.map((tag) => (
                          <Badge
                            key={tag}
                            variant="secondary"
                            className="h-auto max-w-full px-3 py-1 text-xs leading-snug whitespace-normal break-words"
                          >
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    {/* About the Role */}
                    <div className="min-w-0 space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        About the Role
                      </div>
                      <p className="text-sm leading-relaxed break-words text-muted-foreground sm:text-base">
                        {selectedJob.summary}
                      </p>
                    </div>

                    {/* Responsibilities & Requirements OR Full Scraped Description */}
                    {selectedJob.responsibilities.length > 0 ||
                    selectedJob.requirements.length > 0 ? (
                      <div className="grid min-w-0 grid-cols-1 gap-4 @lg:grid-cols-2">
                        <div className="min-w-0 space-y-3 rounded-xl border bg-muted/20 p-4 sm:p-5">
                          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            What You&apos;ll Do
                          </div>
                          <ul className="space-y-2.5 text-sm leading-relaxed text-muted-foreground">
                            {selectedJob.responsibilities.map((item) => (
                              <li key={item} className="flex min-w-0 gap-2">
                                <span className="shrink-0 text-primary">•</span>
                                <span className="min-w-0 break-words">
                                  {item}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div className="min-w-0 space-y-3 rounded-xl border bg-muted/20 p-4 sm:p-5">
                          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            What We&apos;re Looking For
                          </div>
                          <ul className="space-y-2.5 text-sm leading-relaxed text-muted-foreground">
                            {selectedJob.requirements.map((item) => (
                              <li key={item} className="flex min-w-0 gap-2">
                                <span className="shrink-0 text-primary">•</span>
                                <span className="min-w-0 break-words">
                                  {item}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    ) : (
                      <div className="min-w-0 space-y-3 rounded-xl border bg-muted/20 p-4 sm:p-5">
                        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Full Posting Description
                        </div>
                        <div className="custom-scrollbar max-h-96 overflow-y-auto pr-2 text-sm leading-relaxed break-words whitespace-pre-wrap text-muted-foreground sm:text-base">
                          {selectedJob.fullDescription}
                        </div>
                      </div>
                    )}

                    {/* Benefits */}
                    {selectedJob.benefits.length > 0 && (
                      <div className="min-w-0 space-y-3 rounded-xl border p-4 sm:p-5">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          <Gift className="size-4" />
                          Benefits &amp; Perks
                        </div>
                        <div className="flex min-w-0 flex-wrap gap-2">
                          {selectedJob.benefits.map((b) => (
                            <Badge
                              key={b}
                              variant="outline"
                              className="h-auto max-w-full px-3 py-1.5 text-left text-xs leading-snug font-normal whitespace-normal break-words"
                            >
                              {b}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Description Footer: Prominent Verify Original Posting Link */}
                    <div className="flex min-w-0 flex-col justify-between gap-4 rounded-xl border border-primary/25 bg-primary/5 p-4 sm:flex-row sm:items-center sm:p-5">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-sm font-semibold break-words text-foreground">
                          Confirm this listing directly on {selectedJob.source}
                        </div>
                        <p className="text-sm leading-relaxed break-words text-muted-foreground">
                          {selectedJob.sourceUrl
                            ? `Verified link (${selectedVerifyDomain}) — opens the original external posting in a new tab.`
                            : `Search ${selectedJob.company} career listings for "${selectedJob.title}" in a new tab.`}
                        </p>
                      </div>
                      <Button
                        size="default"
                        className="w-full shrink-0 gap-2 sm:w-auto"
                        nativeButton={false}
                        render={
                          <a
                            href={selectedVerifyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          />
                        }
                      >
                        <ExternalLink className="size-4" />
                        Verify Posting ↗
                      </Button>
                    </div>
                  </Card>

                  {/* 2. Embedded PDF Fit Analyzer */}
                  <div ref={analyzerSectionRef} id="pdf-fit-analyzer">
                    <Card className="min-w-0 gap-5 p-5 [--card-spacing:--spacing(5)] sm:p-7 sm:[--card-spacing:--spacing(7)]">
                      <div className="flex min-w-0 flex-col justify-between gap-3 sm:flex-row sm:items-start">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <h3 className="text-lg font-semibold tracking-tight">
                            Check Your Resume Match Score
                          </h3>
                          <p className="text-sm leading-relaxed break-words text-muted-foreground">
                            Upload any PDF resume to see how well it matches{" "}
                            <span className="font-medium text-foreground">
                              {selectedJob.title}
                            </span>{" "}
                            at {selectedJob.company}, or create a tailored ATS
                            resume from scratch.
                          </p>
                        </div>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={handleLaunchCreateResume}
                          className="w-fit shrink-0"
                        >
                          <PenLine />
                          Create Resume
                          <ArrowRight />
                        </Button>
                      </div>

                      {errorMsg && (
                        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive animate-in fade-in duration-300">
                          <span className="flex min-w-0 flex-1 items-center gap-2 break-words">
                            <AlertCircle className="size-4 shrink-0" />
                            <span className="min-w-0 break-words">
                              {errorMsg}
                            </span>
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
                        <TabsList className="h-auto w-full flex-wrap sm:w-fit">
                          <TabsTrigger value="upload">
                            Upload PDF / File
                          </TabsTrigger>
                          <TabsTrigger value="paste">
                            Paste Resume Text
                          </TabsTrigger>
                        </TabsList>

                        <TabsContent value="upload" className="mt-4 space-y-4">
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
                            className="flex min-w-0 cursor-pointer flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed bg-muted/20 px-4 py-7 text-center transition-all duration-300 hover:border-primary/50 hover:bg-muted/40 sm:px-6 sm:py-8"
                          >
                            {uploadedFile ? (
                              <>
                                <FileCheck2 className="size-8 text-emerald-500 animate-in zoom-in-75 duration-300" />
                                <div className="max-w-full text-base font-medium break-all">
                                  {uploadedFile.name}
                                </div>
                                <p className="text-sm text-muted-foreground">
                                  {(uploadedFile.size / 1024).toFixed(1)} KB ·
                                  Click or drop another PDF to replace
                                </p>
                              </>
                            ) : (
                              <>
                                <Upload className="size-8 text-muted-foreground" />
                                <div className="text-base font-medium">
                                  Drop any PDF resume here, or click to browse
                                </div>
                                <p className="max-w-md text-sm text-muted-foreground">
                                  Accepts any PDF (scanned, multi-column,
                                  Canva), TXT, MD, or PNG/JPG up to 15 MB
                                </p>
                              </>
                            )}
                          </div>

                          {documents.length > 0 && (
                            <div className="min-w-0 space-y-2">
                              <Label className="text-sm text-muted-foreground">
                                Or reuse an uploaded resume:
                              </Label>
                              <div className="flex min-w-0 flex-wrap gap-2">
                                {documents.slice(0, 4).map((doc) => (
                                  <Button
                                    key={doc.id}
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="max-w-full"
                                    onClick={() => {
                                      setUploadedFile(null);
                                      setResumeMode("paste");
                                      setWorkspaceDraft((prev) => ({
                                        ...prev,
                                        resumeText: doc.extracted_text,
                                      }));
                                    }}
                                  >
                                    <FileText className="shrink-0" />
                                    <span className="truncate">
                                      {doc.filename}
                                    </span>
                                  </Button>
                                ))}
                              </div>
                            </div>
                          )}
                        </TabsContent>

                        <TabsContent value="paste" className="mt-4 space-y-2">
                          <Textarea
                            rows={7}
                            className="w-full min-w-0 font-mono text-sm leading-relaxed"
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

                      <div className="min-w-0 space-y-2">
                        <Label
                          htmlFor="custom-focus"
                          className="text-sm font-medium"
                        >
                          Optional AI Focus Note
                        </Label>
                        <Input
                          id="custom-focus"
                          className="h-10 w-full min-w-0 text-sm"
                          value={customPrompt}
                          onChange={(e) => setCustomPrompt(e.target.value)}
                          placeholder="e.g. Check if my React experience fits or keep the cover letter brief..."
                        />
                      </div>

                      {/* Animated Paced Scoring Progress Card */}
                      {isAnalyzing && (
                        <div className="min-w-0 space-y-3.5 rounded-xl border bg-muted/30 p-4 animate-in fade-in slide-in-from-bottom-2 duration-400 sm:p-5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium">
                            <span className="flex items-center gap-2">
                              <Loader2 className="size-4 animate-spin text-primary" />
                              Analyzing with {activeProviderConfig.shortLabel}
                              ...
                            </span>
                            <span className="font-mono text-xs text-muted-foreground">
                              Step {analyzeStage + 1} of 3
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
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
                          <div className="space-y-2 text-sm">
                            {ANALYZE_STEPS.map((label, idx) => (
                              <div
                                key={label}
                                className={`flex items-center gap-2.5 transition-all duration-500 ${
                                  analyzeStage >= idx
                                    ? "opacity-100"
                                    : "opacity-35"
                                }`}
                              >
                                <CheckCircle2
                                  className={`size-4 shrink-0 ${
                                    analyzeStage > idx
                                      ? "text-emerald-500"
                                      : analyzeStage === idx
                                        ? "animate-pulse text-primary"
                                        : "text-muted-foreground"
                                  }`}
                                />
                                <span className="min-w-0 break-words">
                                  {label}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-t pt-4">
                        <span className="min-w-0 text-sm break-words text-muted-foreground">
                          Using{" "}
                          <span className="font-medium text-foreground">
                            {activeProviderConfig.shortLabel}
                          </span>{" "}
                          ({workspaceDraft.geminiModel})
                        </span>
                        <Button
                          size="default"
                          className="w-full sm:w-auto"
                          disabled={isAnalyzing}
                          onClick={() => void handleAnalyzeResume()}
                        >
                          {isAnalyzing ? (
                            <Loader2 className="animate-spin" />
                          ) : (
                            <Sparkles />
                          )}
                          {isAnalyzing
                            ? "Scoring Match..."
                            : "Check Match Score"}
                        </Button>
                      </div>
                    </Card>
                  </div>

                  {/* 3. Match Score & Tailored Output (Revealed Smoothly After Scoring) */}
                  {analysisResult && (
                    <Card className="@container min-w-0 gap-6 p-5 [--card-spacing:--spacing(5)] animate-in fade-in slide-in-from-bottom-4 duration-500 sm:p-7 sm:[--card-spacing:--spacing(7)]">
                      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1">
                          <h3 className="text-lg font-semibold tracking-tight">
                            Match Score &amp; Tailored Application
                          </h3>
                          <p className="text-sm break-words text-muted-foreground">
                            Scored against {selectedJob.title} at{" "}
                            {selectedJob.company}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className="max-w-full truncate font-mono text-xs"
                        >
                          {analysisResult.provider_used}
                        </Badge>
                      </div>

                      {/* Dual Score Gauges */}
                      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="min-w-0 space-y-2.5 rounded-xl border p-4 sm:p-5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-muted-foreground">
                              Job Description Match
                            </span>
                            <span
                              className={`shrink-0 text-2xl font-bold tabular-nums sm:text-3xl ${scoreColor(analysisResult.job_match_score)}`}
                            >
                              {analysisResult.job_match_score}/100
                            </span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className={`h-full rounded-full transition-all duration-1000 ease-out ${barColor(analysisResult.job_match_score)}`}
                              style={{
                                width: `${analysisResult.job_match_score}%`,
                              }}
                            />
                          </div>
                          <p className="text-sm text-muted-foreground">
                            How closely your resume aligns with this role.
                          </p>
                        </div>

                        <div className="min-w-0 space-y-2.5 rounded-xl border p-4 sm:p-5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-muted-foreground">
                              Resume Quality Score
                            </span>
                            <span
                              className={`shrink-0 text-2xl font-bold tabular-nums sm:text-3xl ${scoreColor(analysisResult.resume_quality_score)}`}
                            >
                              {analysisResult.resume_quality_score}/100
                            </span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className={`h-full rounded-full transition-all duration-1000 ease-out ${barColor(analysisResult.resume_quality_score)}`}
                              style={{
                                width: `${analysisResult.resume_quality_score}%`,
                              }}
                            />
                          </div>
                          <p className="text-sm text-muted-foreground">
                            Overall structure, clarity, and measurable impact.
                          </p>
                        </div>
                      </div>

                      {/* Fit Verdict */}
                      <div
                        className={`min-w-0 rounded-xl border p-4 sm:p-5 ${verdictClasses(analysisResult.fit_verdict)}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-base font-semibold">
                            Verdict: {analysisResult.fit_verdict}
                          </span>
                          <span className="text-sm font-medium">
                            {analysisResult.matched_skills.length} matched ·{" "}
                            {analysisResult.missing_skills.length} missing
                          </span>
                        </div>
                        <p className="mt-2 text-sm leading-relaxed break-words">
                          {analysisResult.fit_reasoning}
                        </p>
                      </div>

                      {/* Resume Feedback */}
                      {analysisResult.resume_feedback.length > 0 && (
                        <div className="min-w-0 space-y-2.5 rounded-xl border bg-muted/20 p-4 sm:p-5">
                          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Resume Improvement Tips
                          </div>
                          <ul className="space-y-2 text-sm leading-relaxed text-muted-foreground">
                            {analysisResult.resume_feedback.map((tip, i) => (
                              <li key={i} className="flex min-w-0 gap-2">
                                <span className="shrink-0 text-primary">•</span>
                                <span className="min-w-0 break-words">
                                  {tip}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Skills Comparison */}
                      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="min-w-0 space-y-3 rounded-xl border p-4">
                          <div className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                            Matched Skills (
                            {analysisResult.matched_skills.length})
                          </div>
                          <div className="flex min-w-0 flex-wrap gap-2">
                            {analysisResult.matched_skills.map((skill) => (
                              <Badge
                                key={skill}
                                variant="secondary"
                                className="h-auto max-w-full py-1 whitespace-normal break-words"
                              >
                                <CheckCircle2 className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                                {skill}
                              </Badge>
                            ))}
                          </div>
                        </div>

                        <div className="min-w-0 space-y-3 rounded-xl border p-4">
                          <div className="text-sm font-semibold text-amber-700 dark:text-amber-400">
                            Missing Skills (
                            {analysisResult.missing_skills.length})
                          </div>
                          {analysisResult.missing_skills.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                              No major skill gaps detected.
                            </p>
                          ) : (
                            <div className="flex min-w-0 flex-wrap gap-2">
                              {analysisResult.missing_skills.map((skill) => (
                                <Badge
                                  key={skill}
                                  variant="outline"
                                  className="h-auto max-w-full py-1 whitespace-normal break-words"
                                >
                                  <XCircle className="shrink-0 text-rose-500" />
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
                        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
                          <TabsList className="h-auto max-w-full flex-wrap">
                            <TabsTrigger value="resume">
                              Tailored Resume
                            </TabsTrigger>
                            <TabsTrigger value="cover">
                              Cover Letter
                            </TabsTrigger>
                            <TabsTrigger value="extracted">
                              Extracted PDF Text
                            </TabsTrigger>
                          </TabsList>

                          <div className="flex flex-wrap gap-2">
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

                        <TabsContent value="resume" className="mt-4 min-w-0">
                          <pre className="max-h-80 w-full min-w-0 overflow-auto rounded-xl border bg-muted/40 p-4 font-mono text-sm leading-relaxed break-words whitespace-pre-wrap sm:p-5">
                            {analysisResult.tailored_resume}
                          </pre>
                        </TabsContent>

                        <TabsContent value="cover" className="mt-4 min-w-0">
                          <pre className="max-h-80 w-full min-w-0 overflow-auto rounded-xl border bg-muted/40 p-4 text-sm leading-relaxed break-words whitespace-pre-wrap sm:p-5">
                            {analysisResult.cover_letter}
                          </pre>
                        </TabsContent>

                        <TabsContent value="extracted" className="mt-4 min-w-0">
                          <pre className="max-h-80 w-full min-w-0 overflow-auto rounded-xl border bg-muted/40 p-4 font-mono text-sm leading-relaxed break-words whitespace-pre-wrap sm:p-5">
                            {analysisResult.extracted_resume_text}
                          </pre>
                        </TabsContent>
                      </Tabs>

                      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-t pt-4">
                        <Button
                          size="sm"
                          variant="outline"
                          nativeButton={false}
                          render={<Link href="/history" />}
                        >
                          Saved in History
                        </Button>
                        <div className="flex flex-wrap items-center gap-3">
                          {savedApplied && (
                            <Link
                              href="/applied"
                              className="text-sm font-medium text-emerald-600 hover:underline dark:text-emerald-400"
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
                      </div>
                    </Card>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function JobsPage() {
  return (
    <React.Suspense fallback={<JobsPageSkeleton />}>
      <JobsWorkspace />
    </React.Suspense>
  );
}
