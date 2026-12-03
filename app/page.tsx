"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Compass,
  ExternalLink,
  FileCheck2,
  FileText,
  LogOut,
  Search,
  ShieldCheck,
  UserCheck,
  XCircle,
} from "lucide-react";

import {
  ScrollParallax,
  ScrollProgressBar,
  ScrollReveal,
  useElementScrollProgress,
} from "@/components/scroll-reveal";
import { ThemePicker } from "@/components/theme-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  FALLBACK_PLATFORM_STATS,
  fetchPlatformStats,
} from "@/lib/backend-client";
import { useJobPilot } from "@/lib/job-pilot-store";
import { RESUME_TEMPLATES, type ResumeTemplate } from "@/lib/resume-templates";
import type { PlatformStats } from "@/types/job-pilot";

type QuickRoleOption = {
  label: string;
  query: string;
  scenarioIndex?: number;
};

const QUICK_ROLES: QuickRoleOption[] = [
  { label: "Frontend", query: "Frontend", scenarioIndex: 0 },
  { label: "Rust", query: "Rust", scenarioIndex: 1 },
  { label: "Applied AI", query: "Applied AI", scenarioIndex: 2 },
  { label: "Full-Stack", query: "Full-Stack" },
];

type HeroScenario = {
  id: string;
  tabLabel: string;
  role: string;
  company: string;
  location: string;
  salary: string;
  sourceDomain: string;
  sourceUrl: string;
  postedAgo: string;
  jobBullets: string[];
  candidateName: string;
  candidateContact: string;
  matchScore: number;
  experienceHeading: string;
  resumeBullets: string[];
  skillsLine: string;
};

const HERO_SCENARIOS: HeroScenario[] = [
  {
    id: "frontend",
    tabLabel: "Frontend",
    role: "Staff Frontend Engineer",
    company: "Linear Systems",
    location: "Remote · US / EU",
    salary: "$185k – $220k",
    sourceDomain: "remotive.com",
    sourceUrl: "https://remotive.com/remote-jobs/software-dev",
    postedAgo: "28m ago",
    jobBullets: [
      "Own design-system primitives in React 19, TypeScript, and Next.js.",
      "Drive checkout latency under 100ms p95 across high-traffic flows.",
    ],
    candidateName: "Alex Rivera",
    candidateContact: "alex@rivera.dev · San Francisco, CA · github.com/arivera",
    matchScore: 89,
    experienceHeading: "Staff Frontend Engineer · PulseGrid · 2023 – Present",
    resumeBullets: [
      "Architected React 19 & TypeScript primitives across 4 product surfaces.",
      "Trimmed checkout bundle overhead by 38% across 1.2M monthly active users.",
    ],
    skillsLine: "TypeScript · React 19 · Next.js · Design Systems · Web Perf",
  },
  {
    id: "rust",
    tabLabel: "Rust",
    role: "Senior Rust Systems Engineer",
    company: "FlyScale Cloud",
    location: "Remote · Global",
    salary: "$175k – $210k",
    sourceDomain: "himalayas.app",
    sourceUrl: "https://himalayas.app/jobs",
    postedAgo: "45m ago",
    jobBullets: [
      "Build concurrent HTTP ingestion pipelines in Rust, Axum, and Tokio.",
      "Design resilient SQLite caching with deterministic 8s upstream timeouts.",
    ],
    candidateName: "Devon Kapoor",
    candidateContact: "devon@kapoor.dev · Seattle, WA · github.com/dkapoor",
    matchScore: 91,
    experienceHeading: "Senior Systems Engineer · CloudScale · 2022 – Present",
    resumeBullets: [
      "Built concurrent Axum & Tokio feed ingestion with bundled SQLite caching.",
      "Cut p99 query latency 52% (410ms to 195ms) via sharded cache invalidation.",
    ],
    skillsLine: "Rust · Axum · Tokio · SQLite · PostgreSQL · REST APIs",
  },
  {
    id: "ai",
    tabLabel: "Applied AI",
    role: "Applied AI Platform Engineer",
    company: "Synthetix Labs",
    location: "Hybrid · San Francisco",
    salary: "$195k – $240k",
    sourceDomain: "arbeitnow.com",
    sourceUrl: "https://www.arbeitnow.com/jobs",
    postedAgo: "1h ago",
    jobBullets: [
      "Build multimodal PDF extraction and strict JSON evaluation pipelines.",
      "Ship grounded resume & document intelligence on Gemini and Groq models.",
    ],
    candidateName: "Elena Rostova",
    candidateContact: "elena@ml.dev · New York, NY · github.com/erostova",
    matchScore: 94,
    experienceHeading: "Senior ML Engineer · SignalIQ · 2022 – Present",
    resumeBullets: [
      "Shipped multimodal PDF scoring on Gemini 3.8 Flash & Groq Qwen 3.8.",
      "Lifted retrieval NDCG@10 by +14.2% at <25ms p95 with zero hallucinated specs.",
    ],
    skillsLine: "Gemini API · Structured JSON · Python · TypeScript · RAG Evals",
  },
];

type PlatformMetric = {
  value: string;
  label: string;
  detail: string;
};

const PLATFORM_METRICS: PlatformMetric[] = [
  {
    value: "5",
    label: "Live Feeds",
    detail: "Remotive, Himalayas, Arbeitnow, Jobicy, RemoteOK",
  },
  {
    value: "8s",
    label: "Rust Fetch Budget",
    detail: "Concurrent Tokio scrape with SQLite cache fallback",
  },
  {
    value: "10",
    label: "Single-Column Templates",
    detail: "Recruiter-tested layouts scoring 94–99/100 ATS",
  },
  {
    value: "0",
    label: "Fabricated Claims",
    detail: "Employers, titles, dates, and metrics stay locked",
  },
];

type WorkflowChapter = {
  step: string;
  eyebrow: string;
  title: string;
  headline: string;
  description: string;
  meta: string;
  href: string;
  cta: string;
};

const WORKFLOW_CHAPTERS: WorkflowChapter[] = [
  {
    step: "01",
    eyebrow: "Aggregated Live Search",
    title: "5-Feed Live Verification",
    headline: "Five live job boards, zero ghost redirects.",
    description:
      "Query Remotive, Himalayas, Arbeitnow, Jobicy, and RemoteOK concurrently from the Rust Axum backend. HTML noise is stripped to readable plain text while every listing keeps its real https:// posting URL.",
    meta: "5 concurrent APIs · 8s Rust timeout · SQLite jobs_cache",
    href: "/jobs",
    cta: "Search Live Jobs",
  },
  {
    step: "02",
    eyebrow: "Dual-Gauge PDF Fit Scoring",
    title: "Paper Resume vs. JD Audit",
    headline: "Score resume craft apart from role overlap.",
    description:
      "Upload any PDF, image, or plain-text CV up to 8 MB. Multimodal parsing scores overall Resume Quality independently from Job Match % and flags exact missing keywords instead of generic praise.",
    meta: "Multimodal PDF · Dual 0–100 score · Exact missing skills",
    href: "/ats-scanner",
    cta: "Run PDF Fit Audit",
  },
  {
    step: "03",
    eyebrow: "Grounded Gemini & Groq Rewrite",
    title: "Grounded Bullet Comparison",
    headline: "Tailor phrasing without inventing metrics.",
    description:
      "Switch cleanly between Google Gemini (3.8 / 3.5 Flash) and Groq (Qwen 3.8 27B). Prompts lock your real employers, dates, and numbers while aligning bullet emphasis to the role.",
    meta: "Gemini & Groq free tier · 10/min rate guard · Zero hallucinations",
    href: "/resume-builder",
    cta: "Tailor Resume Now",
  },
  {
    step: "04",
    eyebrow: "ATS-Calibrated PDF Export",
    title: "Final Export & Pipeline Sync",
    headline: "Export clean single-column PDFs and track every send.",
    description:
      "Format your tailored CV into 10 single-column templates tested for Workday and Greenhouse, print cleanly to PDF or export .txt, and save the application with its paired cover letter to your pipeline.",
    meta: "10 single-column layouts · Print-to-PDF · Synced to /applied",
    href: "/applied",
    cta: "Open Applied Tracker",
  },
];

const LIVE_FEED_PREVIEW = [
  { name: "Remotive", domain: "remotive.com/api", latency: "190ms", count: "18 roles" },
  { name: "Himalayas", domain: "himalayas.app/jobs", latency: "240ms", count: "22 roles" },
  { name: "Arbeitnow", domain: "arbeitnow.com/api", latency: "210ms", count: "16 roles" },
  { name: "Jobicy", domain: "jobicy.com/api/v2", latency: "280ms", count: "14 roles" },
  { name: "RemoteOK", domain: "remoteok.com/api", latency: "260ms", count: "24 roles" },
];

const COMPARISON_ROWS = [
  {
    aspect: "Job Discovery",
    generic: "Stale aggregator scrapes with broken redirects or ghost postings.",
    pilot:
      "Concurrent 5-feed Rust scraper with direct https:// source verification and SQLite cache fallback.",
  },
  {
    aspect: "PDF Fit Inspection",
    generic: "Single opaque match number that breaks on multi-column PDFs.",
    pilot:
      "Multimodal PDF/image reading (up to 8 MB) scoring Resume Quality vs. Job Match with explicit missing skills.",
  },
  {
    aspect: "AI Tailoring Ethics",
    generic: "Hallucinates job titles, seniorities, and fabricated KPIs.",
    pilot:
      "Strictly grounded rewrites anchored to your real employers, dates, and numbers across Gemini & Groq.",
  },
  {
    aspect: "ATS Output Format",
    generic: "Decorative two-column tables and paywalled DOCX downloads.",
    pilot:
      "10 parser-safe single-column templates (94–99/100 ATS), instant Print-to-PDF, and unified Applied tracking.",
  },
];

function ScoreRing({
  score,
  label,
  size = 84,
}: {
  score: number;
  label: string;
  size?: number;
}) {
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative inline-flex shrink-0 items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-label={`${label}: ${clamped} out of 100`}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-muted"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="text-primary transition-[stroke-dashoffset] duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-heading text-lg font-bold leading-none tabular-nums text-foreground">
          {clamped}
        </span>
        <span className="mt-0.5 font-mono text-[10px] text-muted-foreground">
          /100
        </span>
      </div>
    </div>
  );
}

function HeroLayeredStage({
  activeIdx,
  onSelectScenario,
}: {
  activeIdx: number;
  onSelectScenario: (idx: number) => void;
}) {
  const active = HERO_SCENARIOS[activeIdx] ?? HERO_SCENARIOS[0];

  return (
    <div className="w-full min-w-0">
      {/* Subtle Role Switcher Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
          Live Role Preview
        </span>

        <div
          role="tablist"
          aria-label="Preview role scenario"
          className="inline-flex items-center gap-1 rounded-lg border border-border/70 bg-muted/40 p-1"
        >
          {HERO_SCENARIOS.map((scenario, idx) => {
            const isSelected = idx === activeIdx;
            return (
              <button
                key={scenario.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectScenario(idx)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  isSelected
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {scenario.tabLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Overlapping Two-Layer Stage: Live Job Posting (Back) + White-Paper Resume (Front) */}
      <div className="relative w-full min-w-0">
        {/* Back Sheet: Clean Live Job Posting */}
        <div className="w-full rounded-2xl border border-border/80 bg-card p-5 shadow-sm sm:w-[90%] sm:p-6 sm:pb-20">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <a
              href={active.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-mono text-[11px] text-primary hover:underline underline-offset-4"
            >
              <span>Verified Source: {active.sourceDomain}</span>
              <ArrowUpRight className="size-3" />
            </a>
            <span className="font-mono text-[11px] tabular-nums">
              {active.postedAgo}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <div>
              <h2 className="font-heading text-lg font-bold tracking-tight text-foreground sm:text-xl">
                {active.role}
              </h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {active.company} · {active.location}
              </p>
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
              {active.salary}
            </span>
          </div>

          <div className="my-4 border-t border-border/60" />

          <ul className="space-y-2 text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
            {active.jobBullets.map((bullet) => (
              <li key={bullet} className="flex items-start gap-2">
                <span
                  aria-hidden="true"
                  className="mt-1.5 size-1 shrink-0 rounded-full bg-muted-foreground/70"
                />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Front Overlapping Sheet: Crisp White-Paper ATS Resume */}
        <ScrollParallax
          axis="y"
          mode="hero"
          from={0}
          to={-32}
          rangePx={360}
          className="relative z-10 mt-4 w-full sm:-mt-14 sm:ml-auto sm:w-[88%]"
        >
          <div className="rounded-xl border border-neutral-200/90 bg-white p-5 text-neutral-900 shadow-[0_22px_55px_-14px_rgba(15,23,42,0.22)] dark:shadow-[0_28px_70px_-15px_rgba(0,0,0,0.68)] sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate font-heading text-sm font-bold tracking-tight text-neutral-900 sm:text-base">
                  {active.candidateName}
                </div>
                <div className="mt-0.5 truncate text-[11px] text-neutral-500">
                  {active.candidateContact}
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-emerald-700">
                {active.matchScore}/100 ATS Match
              </span>
            </div>

            <div className="my-3.5 border-t border-neutral-200" />

            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-500">
              Experience
            </div>
            <div className="mt-1 text-xs font-semibold text-neutral-900">
              {active.experienceHeading}
            </div>

            <ul className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-neutral-700">
              {active.resumeBullets.map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <span aria-hidden="true" className="text-neutral-400">
                    •
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            <div className="mt-3.5 truncate border-t border-neutral-200/80 pt-2.5 font-mono text-[10px] text-neutral-500">
              {active.skillsLine}
            </div>
          </div>
        </ScrollParallax>
      </div>
    </div>
  );
}

function WorkflowStageCanvas({ activeIdx }: { activeIdx: number }) {
  const [rewriteProvider, setRewriteProvider] = React.useState<"gemini" | "groq">(
    "gemini"
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-lg">
      {/* Minimal Stage Header */}
      <div className="flex items-center justify-between gap-3 border-b border-border/70 bg-muted/35 px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-primary font-mono text-xs font-bold text-primary-foreground tabular-nums">
            {WORKFLOW_CHAPTERS[activeIdx]?.step ?? "01"}
          </span>
          <span className="truncate text-sm font-semibold text-foreground">
            {WORKFLOW_CHAPTERS[activeIdx]?.title}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
          {WORKFLOW_CHAPTERS.map((ch, i) => (
            <span
              key={ch.step}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === activeIdx ? "w-6 bg-primary" : "w-1.5 bg-border"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Stacked Cross-Fade Stage Panels */}
      <div className="grid">
        {/* Stage 01: Clean 5-Feed Verification List */}
        <div
          aria-hidden={activeIdx !== 0}
          className={`col-start-1 row-start-1 p-5 transition-all duration-500 sm:p-6 ${
            activeIdx === 0
              ? "pointer-events-auto translate-y-0 opacity-100"
              : "pointer-events-none translate-y-3 opacity-0"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono text-muted-foreground">
              GET /api/jobs?q=typescript&amp;work_mode=Remote
            </span>
            <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400">
              5 Feeds Active
            </span>
          </div>

          <div className="mt-4 divide-y divide-border/60 border-y border-border/60">
            {LIVE_FEED_PREVIEW.map((feed) => (
              <div
                key={feed.name}
                className="flex items-center justify-between gap-3 py-3 text-sm"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="size-2 shrink-0 rounded-full bg-emerald-500" />
                  <span className="font-medium text-foreground">{feed.name}</span>
                  <span className="hidden truncate font-mono text-xs text-muted-foreground sm:inline">
                    {feed.domain}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-4 font-mono text-xs tabular-nums">
                  <span className="text-muted-foreground">{feed.latency}</span>
                  <span className="font-semibold text-foreground">
                    {feed.count}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>HTML stripped to clean plain text · cached in SQLite</span>
            <span className="inline-flex items-center gap-1 font-mono text-primary">
              <ExternalLink className="size-3.5" />
              Original https:// links preserved
            </span>
          </div>
        </div>

        {/* Stage 02: Crisp Paper Resume vs JD Score Audit */}
        <div
          aria-hidden={activeIdx !== 1}
          className={`col-start-1 row-start-1 p-5 transition-all duration-500 sm:p-6 ${
            activeIdx === 1
              ? "pointer-events-auto translate-y-0 opacity-100"
              : "pointer-events-none translate-y-3 opacity-0"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/60 px-4 py-3 text-xs">
            <div className="flex items-center gap-2.5">
              <FileText className="size-4 text-primary" />
              <span className="font-medium text-foreground">
                candidate_resume_2026.pdf
              </span>
              <span className="font-mono text-muted-foreground">
                412 KB · Multimodal Read
              </span>
            </div>
            <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400">
              Parsed Cleanly
            </span>
          </div>

          <div className="mt-5 flex flex-col gap-5 rounded-xl border border-border/70 bg-background/60 p-5 sm:flex-row sm:items-center">
            <ScoreRing score={89} label="ATS Job Match" size={88} />
            <div className="min-w-0 flex-1 space-y-3">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">
                    Job Match Overlap
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-foreground">
                    89%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full w-[89%] rounded-full bg-primary" />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">
                    Overall Resume Craft
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-foreground">
                    94%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full w-[94%] rounded-full bg-emerald-500" />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono uppercase tracking-wider text-muted-foreground">
                Keyword Breakdown
              </span>
              <span className="font-mono text-muted-foreground">
                5 matched · 2 gaps flagged
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {["TypeScript", "Next.js", "PostgreSQL", "Docker", "CI/CD"].map(
                (skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300"
                  >
                    <Check className="size-3" />
                    {skill}
                  </span>
                )
              )}
              {["Kubernetes", "Terraform"].map((gap) => (
                <span
                  key={gap}
                  className="inline-flex items-center rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-700 dark:text-amber-300"
                >
                  Missing: {gap}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Stage 03: Spacious Single Before -> After Grounded Bullet Comparison */}
        <div
          aria-hidden={activeIdx !== 2}
          className={`col-start-1 row-start-1 p-5 transition-all duration-500 sm:p-6 ${
            activeIdx === 2
              ? "pointer-events-auto translate-y-0 opacity-100"
              : "pointer-events-none translate-y-3 opacity-0"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 rounded-lg border border-border/70 bg-background p-1">
              <button
                type="button"
                tabIndex={activeIdx === 2 ? undefined : -1}
                onClick={() => setRewriteProvider("gemini")}
                className={`rounded-md px-2.5 py-1 font-mono text-xs transition-colors ${
                  rewriteProvider === "gemini"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Gemini 3.8 Flash
              </button>
              <button
                type="button"
                tabIndex={activeIdx === 2 ? undefined : -1}
                onClick={() => setRewriteProvider("groq")}
                className={`rounded-md px-2.5 py-1 font-mono text-xs transition-colors ${
                  rewriteProvider === "groq"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Groq Qwen 3.8 27B
              </button>
            </div>

            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="size-4" />
              Strict Factual Lock
            </span>
          </div>

          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-border/70 bg-background/60 p-4">
              <div className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                Before · Source Resume Bullet
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Led checkout service refactor from REST to typed RPC endpoints;
                cut p95 latency from 420ms to 190ms.
              </p>
            </div>

            <div className="rounded-xl border border-primary/40 bg-primary/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-wider text-primary">
                <span>
                  After ·{" "}
                  {rewriteProvider === "gemini"
                    ? "Gemini Grounded Rewrite"
                    : "Groq Grounded Rewrite"}
                </span>
                <span className="text-emerald-600 dark:text-emerald-400">
                  0 Invented Metrics
                </span>
              </div>
              <p className="mt-2 border-l-2 border-primary pl-3 text-sm leading-relaxed text-foreground">
                {rewriteProvider === "gemini"
                  ? "• Re-architected high-throughput checkout API from REST to strictly typed RPC services, cutting p95 latency 54% (420ms to 190ms)."
                  : "• Migrated core checkout endpoints from REST to typed RPC contracts, preserving 100% API compatibility while cutting p95 latency from 420ms to 190ms."}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>Employers, titles, and dates locked to source CV</span>
            <span className="font-mono text-foreground">
              Cover letter paired automatically
            </span>
          </div>
        </div>

        {/* Stage 04: Final Export Package Ready for /applied */}
        <div
          aria-hidden={activeIdx !== 3}
          className={`col-start-1 row-start-1 p-5 transition-all duration-500 sm:p-6 ${
            activeIdx === 3
              ? "pointer-events-auto translate-y-0 opacity-100"
              : "pointer-events-none translate-y-3 opacity-0"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-foreground">
                Classic Chronological ATS
              </div>
              <div className="text-xs text-muted-foreground">
                Single-column · Zero tables · Workday &amp; Greenhouse safe
              </div>
            </div>
            <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              99/100 ATS
            </span>
          </div>

          {/* Crisp White-Paper Mini Resume */}
          <div className="mt-4 rounded-xl border border-neutral-200/90 bg-white p-5 font-serif text-neutral-900 shadow-sm">
            <div className="border-b border-neutral-200 pb-2.5">
              <div className="text-sm font-bold tracking-wide text-neutral-900">
                JORDAN ALEXIS
              </div>
              <div className="mt-0.5 font-sans text-[11px] text-neutral-500">
                San Francisco, CA | jordan@email.com | github.com/jalexis
              </div>
            </div>

            <div className="mt-3 space-y-2 text-[11px] leading-relaxed">
              <div className="border-b border-neutral-200 pb-0.5 font-sans text-[10px] font-bold uppercase tracking-wider text-neutral-800">
                Professional Experience
              </div>
              <div className="font-sans font-semibold text-neutral-900">
                Senior Software Engineer | Acme Corp | 2022 – Present
              </div>
              <p className="font-sans text-neutral-700">
                • Reduced checkout latency 38% across 1.2M MAU by migrating core
                flows to React 19 &amp; typed RPC services.
              </p>
              <div className="border-b border-neutral-200 pb-0.5 pt-1 font-sans text-[10px] font-bold uppercase tracking-wider text-neutral-800">
                Core Competencies
              </div>
              <p className="font-sans text-neutral-600">
                TypeScript | React | Next.js | Rust | PostgreSQL | CI/CD
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <FileCheck2 className="size-4 text-primary" />
              Print / Save PDF · Export .txt
            </span>
            <Link
              href="/applied"
              tabIndex={activeIdx === 3 ? undefined : -1}
              className="inline-flex items-center gap-1 font-mono text-primary hover:underline underline-offset-4"
            >
              Saved to /applied
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function getTemplateAccentClass(category: ResumeTemplate["category"]): string {
  switch (category) {
    case "Engineering & Data":
      return "bg-primary";
    case "Leadership & Startup":
      return "bg-neutral-900";
    case "Product & Growth":
      return "bg-teal-600";
    case "Early Career & Research":
      return "bg-amber-600";
    default:
      return "bg-neutral-800";
  }
}

function isSectionHeadingLine(line: string, index: number): boolean {
  if (index <= 1) return false;
  if (line.startsWith("•") || line.includes("|") || line.includes("—")) {
    return false;
  }
  return line === line.toUpperCase() && /[A-Z]/.test(line);
}

function TemplatePaperCard({ template }: { template: ResumeTemplate }) {
  const accentBarClass = getTemplateAccentClass(template.category);
  const isCenteredHeader =
    template.printFontFamily === "serif" && template.id !== "executive-impact";

  return (
    <Link
      href={`/resume-builder?template=${encodeURIComponent(template.id)}`}
      className="group flex w-[272px] shrink-0 flex-col rounded-2xl border border-border/75 bg-muted/30 p-3.5 transition-all duration-300 hover:-translate-y-1 hover:border-primary/50 hover:bg-muted/50 sm:w-[310px] lg:w-[330px]"
    >
      {/* Realistic Miniature White-Paper A4 Resume Sheet */}
      <div
        className={`relative h-[228px] overflow-hidden rounded-lg border border-neutral-200/90 bg-white p-4 text-neutral-900 shadow-sm ${
          template.printFontFamily === "serif" ? "font-serif" : "font-sans"
        }`}
      >
        {/* Subtle category top accent hairline */}
        <div
          aria-hidden="true"
          className={`mb-2.5 h-[2px] w-10 rounded-full ${accentBarClass} ${
            isCenteredHeader ? "mx-auto" : ""
          }`}
        />

        <div className="space-y-1 text-[10px] leading-[1.38]">
          {template.previewSkeleton.slice(0, 8).map((line, i) => {
            if (i === 0) {
              return (
                <div
                  key={`${template.id}-${i}`}
                  className={`truncate text-[11px] font-bold tracking-tight text-neutral-900 ${
                    isCenteredHeader ? "text-center" : ""
                  }`}
                >
                  {line}
                </div>
              );
            }

            if (i === 1) {
              return (
                <div
                  key={`${template.id}-${i}`}
                  className={`truncate pb-1.5 font-sans text-[9px] text-neutral-500 ${
                    isCenteredHeader ? "text-center" : ""
                  }`}
                >
                  {line}
                </div>
              );
            }

            if (isSectionHeadingLine(line, i)) {
              return (
                <div
                  key={`${template.id}-${i}`}
                  className="mt-2 border-b border-neutral-200 pb-0.5 pt-0.5 font-sans text-[8.5px] font-bold uppercase tracking-[0.12em] text-neutral-800"
                >
                  {line}
                </div>
              );
            }

            if (line.startsWith("•")) {
              return (
                <div
                  key={`${template.id}-${i}`}
                  className="line-clamp-2 pl-2 -indent-2 text-[9.5px] text-neutral-600"
                >
                  {line}
                </div>
              );
            }

            return (
              <div
                key={`${template.id}-${i}`}
                className="truncate text-[9.5px] font-medium text-neutral-800"
              >
                {line}
              </div>
            );
          })}
        </div>

        {/* Soft bottom paper fade */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-white via-white/80 to-transparent"
        />
      </div>

      {/* Template Caption */}
      <div className="mt-3.5 flex items-start justify-between gap-2.5 px-0.5">
        <div className="min-w-0">
          <h3 className="truncate font-heading text-sm font-semibold tracking-tight text-foreground group-hover:text-primary sm:text-base">
            {template.name}
          </h3>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {template.bestFor}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            {template.atsScore} ATS
          </span>
          <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
        </div>
      </div>
    </Link>
  );
}

export default function LandingPage() {
  const router = useRouter();
  const { settings, user, logout, health } = useJobPilot();
  const [query, setQuery] = React.useState("");
  const [heroScenarioIdx, setHeroScenarioIdx] = React.useState(0);
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  const [stats, setStats] = React.useState<PlatformStats>(
    FALLBACK_PLATFORM_STATS
  );
  const [statsLive, setStatsLive] = React.useState(false);

  const workflowTrackRef = React.useRef<HTMLDivElement>(null);
  const workflowRailFillRef = React.useRef<HTMLDivElement>(null);
  const chapterRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const [activeChapterIdx, setActiveChapterIdx] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    async function loadStats() {
      const res = await fetchPlatformStats(settings.apiBaseUrl);
      if (cancelled) return;
      setStats(res.stats);
      setStatsLive(res.live);
    }
    void loadStats();
    return () => {
      cancelled = true;
    };
  }, [settings.apiBaseUrl]);

  useElementScrollProgress(workflowTrackRef, {
    mode: "sticky-track",
    topOffset: 112,
    trackState: false,
    onProgress: (progress) => {
      if (workflowRailFillRef.current) {
        workflowRailFillRef.current.style.transform = `scaleY(${progress})`;
      }
    },
  });

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    let rafId = 0;

    const updateActiveChapter = () => {
      rafId = 0;
      const focalY = window.innerHeight * 0.42;
      let bestIdx = 0;
      let bestDistance = Number.POSITIVE_INFINITY;

      chapterRefs.current.forEach((node, idx) => {
        if (!node) return;
        const rect = node.getBoundingClientRect();
        const centerY = rect.top + rect.height / 2;
        const dist = Math.abs(centerY - focalY);
        if (dist < bestDistance) {
          bestDistance = dist;
          bestIdx = idx;
        }
      });

      setActiveChapterIdx((prev) => (prev === bestIdx ? prev : bestIdx));
    };

    const schedule = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(updateActiveChapter);
    };

    updateActiveChapter();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    router.push(trimmed ? `/jobs?q=${encodeURIComponent(trimmed)}` : "/jobs");
  };

  const handleQuickRole = (option: QuickRoleOption) => {
    setQuery(option.query);
    if (typeof option.scenarioIndex === "number") {
      setHeroScenarioIdx(option.scenarioIndex);
    }
    searchInputRef.current?.focus();
  };

  const handleSelectChapter = (idx: number) => {
    setActiveChapterIdx(idx);
    const node = chapterRefs.current[idx];
    if (node) {
      node.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const templateRowOne = RESUME_TEMPLATES.slice(0, 5);
  const templateRowTwo = RESUME_TEMPLATES.slice(5, 10);

  return (
    <div className="relative min-h-screen w-full overflow-x-clip bg-background text-foreground">
      <ScrollProgressBar />

      {/* Clean Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Compass className="size-4" />
            </div>
            <span className="font-heading text-base font-bold tracking-tight whitespace-nowrap text-foreground">
              Job Pilot
            </span>
          </Link>

          <nav
            aria-label="Primary sections"
            className="hidden items-center gap-8 md:flex"
          >
            <a
              href="#workflow"
              className="whitespace-nowrap text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              How it works
            </a>
            <a
              href="#templates"
              className="whitespace-nowrap text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Templates
            </a>
            <a
              href="#platform"
              className="whitespace-nowrap text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Platform
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <ThemePicker />
            {user ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  nativeButton={false}
                  render={<Link href="/jobs" />}
                  className="h-8 gap-1.5 rounded-lg px-3 text-xs sm:text-sm"
                >
                  <UserCheck className="size-3.5 text-emerald-500" />
                  <span className="max-w-[110px] truncate">{user.name}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void logout()}
                  title="Sign out"
                  className="h-8 rounded-lg px-2.5 text-xs sm:text-sm"
                >
                  <LogOut className="size-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  nativeButton={false}
                  render={<Link href="/login" />}
                  className="h-8 rounded-lg px-2.5 text-xs font-medium sm:px-3 sm:text-sm"
                >
                  Sign In
                </Button>
                <Button
                  size="sm"
                  nativeButton={false}
                  render={<Link href="/signup" />}
                  className="h-8 rounded-lg px-3 text-xs font-medium shadow-sm sm:px-3.5 sm:text-sm"
                >
                  Get Started
                  <ArrowRight className="hidden size-3.5 sm:inline" />
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Above-the-Fold Split Hero Section */}
        <section className="mx-auto w-full max-w-7xl px-4 pb-16 pt-8 sm:px-6 sm:pb-20 sm:pt-12 lg:px-8 lg:pb-24 lg:pt-14">
          <div className="flex flex-col gap-12 lg:grid lg:grid-cols-2 lg:items-center lg:gap-16">
            {/* Left Column: Editorial Copy + Search */}
            <div className="w-full min-w-0">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Live Job Aggregator · ATS Resume Studio
              </p>

              <h1 className="mt-4 font-heading text-4xl font-bold leading-[1.05] tracking-[-0.035em] text-foreground sm:text-5xl lg:text-[3.5rem] xl:text-[4rem]">
                One place for live jobs and honest resumes.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Search verified openings across 5 live job feeds and audit any
                PDF against real requirements. Export clean single-column ATS
                resumes without fabricating experience.
              </p>

              {/* Interactive Job Search Form */}
              <form
                onSubmit={handleSearchSubmit}
                className="mt-7 flex w-full max-w-xl flex-col gap-2 rounded-xl border border-border bg-card p-1.5 shadow-sm focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/15 sm:flex-row sm:items-center"
              >
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search role, stack, or keyword..."
                    aria-label="Search live jobs"
                    className="h-10 border-0 bg-transparent pl-9 text-sm shadow-none focus-visible:ring-0"
                  />
                </div>
                <Button
                  type="submit"
                  className="h-10 shrink-0 rounded-lg px-5 text-sm font-semibold"
                >
                  Find Jobs
                  <ArrowRight className="size-4" />
                </Button>
              </form>

              {/* 4 Minimal Clickable Role Pills + Secondary Resume Studio Link */}
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                {QUICK_ROLES.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handleQuickRole(item)}
                    className="rounded-md bg-muted/70 px-2.5 py-1 font-medium text-foreground/85 transition-colors hover:bg-muted hover:text-foreground"
                  >
                    {item.label}
                  </button>
                ))}
                <span aria-hidden="true" className="px-1 text-border">
                  |
                </span>
                <Link
                  href="/resume-builder"
                  className="inline-flex items-center gap-1 font-medium text-primary transition-colors hover:underline underline-offset-4"
                >
                  Open Resume Studio
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>

              <p className="mt-5 text-xs tracking-wide text-muted-foreground/85">
                Remotive · Himalayas · Arbeitnow · Jobicy · RemoteOK · 0
                fabricated claims
              </p>
            </div>

            {/* Right Column: Overlapping Job Posting & White-Paper Resume Stage */}
            <HeroLayeredStage
              activeIdx={heroScenarioIdx}
              onSelectScenario={setHeroScenarioIdx}
            />
          </div>
        </section>

        {/* Horizontal Metrics Band */}
        <section
          aria-label="Platform metrics"
          className="border-y border-border/60 bg-background"
        >
          <div className="mx-auto grid w-full max-w-7xl grid-cols-2 gap-px bg-border/60 lg:grid-cols-4 xl:border-x xl:border-border/60">
            {PLATFORM_METRICS.map((metric) => (
              <div
                key={metric.label}
                className="bg-background px-4 py-6 sm:px-6 sm:py-7 lg:px-8"
              >
                <div className="font-heading text-3xl font-bold tracking-tight tabular-nums text-foreground sm:text-4xl">
                  {metric.value}
                </div>
                <div className="mt-1 text-sm font-medium text-foreground">
                  {metric.label}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {metric.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Scroll-Animated Editorial Narrative (#workflow) */}
        <section id="workflow" className="scroll-mt-20 py-20 lg:py-28">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal direction="up">
              <div className="max-w-2xl">
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
                  How It Works
                </p>
                <h2 className="mt-3 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                  Four grounded stages from raw feed to submitted PDF.
                </h2>
                <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
                  Every step runs on verifiable data: direct source links, dual
                  resume scoring, factual AI edits, and single-column exports.
                </p>
              </div>
            </ScrollReveal>

            <div
              ref={workflowTrackRef}
              className="mt-14 flex flex-col gap-10 lg:flex-row lg:items-start lg:gap-16"
            >
              {/* Left Column: Airy Editorial Chapters + Continuous Scroll Rail */}
              <div className="relative w-full min-w-0 pl-7 sm:pl-9 lg:w-[44%] lg:shrink-0">
                <div
                  aria-hidden="true"
                  className="absolute bottom-6 left-2.5 top-6 w-[2px] bg-border/70 sm:left-3"
                >
                  <div
                    ref={workflowRailFillRef}
                    className="h-full w-full origin-top bg-primary"
                    style={{ transform: "scaleY(0)", willChange: "transform" }}
                  />
                </div>

                <div className="divide-y divide-border/50">
                  {WORKFLOW_CHAPTERS.map((chapter, idx) => {
                    const isActive = idx === activeChapterIdx;
                    const isPast = idx < activeChapterIdx;

                    return (
                      <div
                        key={chapter.step}
                        className="relative py-8 first:pt-2 last:pb-2 lg:py-12"
                      >
                        <span
                          aria-hidden="true"
                          className={`absolute -left-7 flex size-5 items-center justify-center rounded-full border font-mono text-[10px] font-bold transition-all sm:-left-9 sm:size-6 ${
                            idx === 0 ? "top-2.5" : "top-8 lg:top-12"
                          } ${
                            isActive
                              ? "border-primary bg-primary text-primary-foreground ring-4 ring-primary/15"
                              : isPast
                                ? "border-primary/60 bg-primary/15 text-primary"
                                : "border-border bg-background text-muted-foreground"
                          }`}
                        >
                          {idx + 1}
                        </span>

                        <div
                          ref={(el) => {
                            chapterRefs.current[idx] = el;
                          }}
                          className={`transition-opacity duration-300 ${
                            isActive
                              ? "opacity-100"
                              : "opacity-60 hover:opacity-95"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectChapter(idx)}
                            className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
                              {chapter.step} · {chapter.eyebrow}
                            </span>

                            <h3 className="mt-2 font-heading text-2xl font-bold tracking-tight text-foreground sm:text-[1.65rem]">
                              {chapter.headline}
                            </h3>

                            <p className="mt-3 text-base leading-relaxed text-muted-foreground">
                              {chapter.description}
                            </p>

                            <p className="mt-3 font-mono text-xs text-muted-foreground/90">
                              {chapter.meta}
                            </p>
                          </button>

                          <div className="mt-4">
                            <Link
                              href={chapter.href}
                              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline underline-offset-4"
                            >
                              {chapter.cta}
                              <ArrowRight className="size-3.5" />
                            </Link>
                          </div>
                        </div>

                        {/* Stacked Stage Canvas on Mobile / Tablet */}
                        <div className="mt-6 lg:hidden">
                          <WorkflowStageCanvas activeIdx={idx} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column (Desktop): Pinned Sticky Stage Canvas */}
              <div className="hidden w-full min-w-0 lg:sticky lg:top-24 lg:block lg:flex-1 lg:self-start">
                <WorkflowStageCanvas activeIdx={activeChapterIdx} />
              </div>
            </div>
          </div>
        </section>

        {/* Dual-Track Scroll-Scrubbed White-Paper Resume Gallery (#templates) */}
        <section
          id="templates"
          className="scroll-mt-20 border-t border-border/60 py-20 lg:py-28"
        >
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal direction="up">
              <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
                <div className="max-w-2xl">
                  <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
                    ATS Resume Studio · 10 Templates
                  </p>
                  <h2 className="mt-3 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                    Single-column paper layouts tested for real parsers.
                  </h2>
                  <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
                    Zero multi-column parser traps, hidden tables, or decorative
                    clutter. Click any sheet below to open Resume Studio with
                    that template preselected.
                  </p>
                </div>

                <Button
                  size="lg"
                  variant="outline"
                  nativeButton={false}
                  render={<Link href="/resume-builder" />}
                  className="h-11 shrink-0 rounded-xl px-5 text-sm font-semibold"
                >
                  Open Resume Studio
                  <ArrowRight className="size-4" />
                </Button>
              </div>
            </ScrollReveal>
          </div>

          <div className="mask-fade-x mx-auto mt-12 max-w-[1600px] space-y-6 overflow-x-clip py-3">
            <ScrollParallax axis="x" from={0} to={-260}>
              <div className="flex gap-5 px-4 sm:px-6">
                {templateRowOne.map((tpl) => (
                  <TemplatePaperCard key={tpl.id} template={tpl} />
                ))}
              </div>
            </ScrollParallax>

            <ScrollParallax axis="x" from={-260} to={0}>
              <div className="flex gap-5 px-4 sm:px-6">
                {templateRowTwo.map((tpl) => (
                  <TemplatePaperCard key={tpl.id} template={tpl} />
                ))}
              </div>
            </ScrollParallax>
          </div>
        </section>

        {/* Clean Architectural Specs & Comparison (#platform) */}
        <section
          id="platform"
          className="scroll-mt-20 border-t border-border/60 bg-muted/15 py-20 lg:py-28"
        >
          <span id="features" className="scroll-mt-20" />
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-12 lg:flex-row lg:items-start lg:gap-16">
              <div className="w-full min-w-0 lg:w-[42%] lg:shrink-0">
                <ScrollParallax axis="y" from={10} to={-10}>
                  <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
                    Platform Architecture
                  </p>
                  <h2 className="mt-3 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                    Built like developer infrastructure, not an AI wrapper.
                  </h2>
                  <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                    Job Pilot pairs a Rust Axum and SQLite backend with strictly
                    grounded Gemini and Groq prompts—keeping job sourcing fast,
                    verifiable, and honest.
                  </p>

                  <dl className="mt-8 divide-y divide-border/60 border-y border-border/60 text-sm">
                    <div className="flex items-center justify-between gap-4 py-3.5">
                      <dt className="text-muted-foreground">Backend Stack</dt>
                      <dd className="text-right font-mono text-xs font-medium text-foreground">
                        Rust Axum · Tokio · SQLite
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-3.5">
                      <dt className="text-muted-foreground">AI Providers</dt>
                      <dd className="text-right font-mono text-xs font-medium text-foreground">
                        Gemini 3.8/3.5 · Groq Qwen 3.8
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-3.5">
                      <dt className="text-muted-foreground">Rate Guard</dt>
                      <dd className="text-right font-mono text-xs font-medium tabular-nums text-foreground">
                        10 req/min · 80 req/day
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-3.5">
                      <dt className="text-muted-foreground">Supported Inputs</dt>
                      <dd className="text-right font-mono text-xs font-medium text-foreground">
                        PDF · PNG · JPG · WEBP · TXT/MD
                      </dd>
                    </div>
                    {statsLive && (
                      <div className="flex items-center justify-between gap-4 py-3.5">
                        <dt className="text-muted-foreground">Live Telemetry</dt>
                        <dd className="text-right font-mono text-xs font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                          {stats.total_jobs_cached.toLocaleString()} jobs ·{" "}
                          {stats.total_runs.toLocaleString()} runs
                        </dd>
                      </div>
                    )}
                  </dl>
                </ScrollParallax>
              </div>

              <div className="w-full min-w-0 lg:flex-1">
                <ScrollReveal direction="up">
                  <div className="divide-y divide-border/60 border-y border-border/60">
                    {COMPARISON_ROWS.map((row) => (
                      <div
                        key={row.aspect}
                        className="flex flex-col gap-3 py-6 sm:flex-row sm:gap-8"
                      >
                        <div className="shrink-0 sm:w-40">
                          <h3 className="font-heading text-sm font-semibold text-foreground">
                            {row.aspect}
                          </h3>
                        </div>

                        <div className="min-w-0 flex-1 space-y-2.5">
                          <div className="flex items-start gap-2.5 text-sm text-muted-foreground">
                            <XCircle className="mt-0.5 size-4 shrink-0 text-muted-foreground/70" />
                            <span>{row.generic}</span>
                          </div>
                          <div className="flex items-start gap-2.5 text-sm font-medium text-foreground">
                            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                            <span>{row.pilot}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollReveal>
              </div>
            </div>
          </div>
        </section>

        {/* Clean Final CTA Band */}
        <section className="border-t border-border/60 py-20 lg:py-24">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal direction="scale">
              <div className="flex flex-col justify-between gap-8 rounded-2xl border border-border/75 bg-card p-8 shadow-sm sm:p-12 lg:flex-row lg:items-center">
                <div className="max-w-2xl">
                  <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
                    Free Guest Mode · Optional SQLite Account Sync
                  </p>
                  <h2 className="mt-3 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                    Stop guessing what recruiters see.
                  </h2>
                  <p className="mt-3 text-base leading-relaxed text-muted-foreground">
                    Search verified live roles, drop in your PDF resume, and
                    build a grounded single-column ATS document in under two
                    minutes.
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-3">
                  <Button
                    size="lg"
                    nativeButton={false}
                    render={<Link href="/jobs" />}
                    className="h-11 rounded-xl px-6 text-sm font-semibold"
                  >
                    Browse Live Jobs
                    <ArrowRight className="size-4" />
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    nativeButton={false}
                    render={<Link href={user ? "/resume-builder" : "/signup"} />}
                    className="h-11 rounded-xl px-6 text-sm font-semibold"
                  >
                    {user ? "Open Resume Studio" : "Create Account"}
                  </Button>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>
      </main>

      {/* Clean 4-Column Footer */}
      <footer className="border-t border-border/60 bg-muted/15 py-14">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Link href="/" className="inline-flex items-center gap-2.5">
                <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Compass className="size-4" />
                </div>
                <span className="font-heading text-base font-bold tracking-tight text-foreground">
                  Job Pilot
                </span>
              </Link>
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
                Verified multi-source job search, dual-gauge PDF scoring, and
                grounded single-column ATS resume engineering.
              </p>
              <div className="mt-4 inline-flex items-center gap-2 text-xs text-muted-foreground">
                <span
                  className={`size-1.5 rounded-full ${
                    health.status === "online" ? "bg-emerald-500" : "bg-primary"
                  }`}
                />
                <span>
                  {health.status === "online"
                    ? "Rust + SQLite Backend Online"
                    : "Guest Workspace Ready"}
                </span>
              </div>
            </div>

            <div>
              <div className="font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
                Workspace
              </div>
              <ul className="mt-3.5 space-y-2.5 text-sm text-muted-foreground">
                <li>
                  <Link href="/jobs" className="hover:text-foreground">
                    Find Jobs
                  </Link>
                </li>
                <li>
                  <Link href="/resume-builder" className="hover:text-foreground">
                    Resume Studio
                  </Link>
                </li>
                <li>
                  <Link href="/applied" className="hover:text-foreground">
                    Applied Tracker
                  </Link>
                </li>
                <li>
                  <Link href="/history" className="hover:text-foreground">
                    Run History
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <div className="font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
                Tools
              </div>
              <ul className="mt-3.5 space-y-2.5 text-sm text-muted-foreground">
                <li>
                  <Link href="/ats-scanner" className="hover:text-foreground">
                    ATS Scanner
                  </Link>
                </li>
                <li>
                  <Link href="/interview-prep" className="hover:text-foreground">
                    Interview Prep
                  </Link>
                </li>
                <li>
                  <Link href="/salary-insights" className="hover:text-foreground">
                    Salary Insights
                  </Link>
                </li>
                <li>
                  <Link href="/settings" className="hover:text-foreground">
                    Settings
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <div className="font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
                Platform
              </div>
              <ul className="mt-3.5 space-y-2.5 text-sm text-muted-foreground">
                <li>
                  <a href="#workflow" className="hover:text-foreground">
                    How it works
                  </a>
                </li>
                <li>
                  <a href="#templates" className="hover:text-foreground">
                    10 ATS Templates
                  </a>
                </li>
                <li>
                  <a href="#platform" className="hover:text-foreground">
                    Architecture
                  </a>
                </li>
                <li>
                  <Link href="/login" className="hover:text-foreground">
                    Sign In
                  </Link>
                </li>
                <li>
                  <Link href="/signup" className="hover:text-foreground">
                    Create Account
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-border/60 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
            <span>
              Job Pilot · Next.js, Rust Axum &amp; SQLite · Gemini &amp; Groq
            </span>
            <span>Direct source URLs · Zero fabricated claims</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
