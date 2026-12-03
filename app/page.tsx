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
  Database,
  ExternalLink,
  FileCheck2,
  FileText,
  Globe,
  LogOut,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  XCircle,
} from "lucide-react";

import {
  ScrollParallax,
  ScrollPerspective,
  ScrollProgressBar,
  ScrollReveal,
  useElementScrollProgress,
} from "@/components/scroll-reveal";
import { ThemePicker } from "@/components/theme-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  FALLBACK_PLATFORM_STATS,
  fetchPlatformStats,
} from "@/lib/backend-client";
import { useJobPilot } from "@/lib/job-pilot-store";
import { RESUME_TEMPLATES, type ResumeTemplate } from "@/lib/resume-templates";
import type { PlatformStats } from "@/types/job-pilot";

const QUICK_FILL_ROLES = [
  "Senior Frontend Engineer",
  "Rust Backend",
  "Applied AI Engineer",
  "Full-Stack TypeScript",
] as const;

type HeroScenario = {
  id: string;
  tabLabel: string;
  role: string;
  company: string;
  location: string;
  salary: string;
  source: string;
  sourceUrl: string;
  postedAgo: string;
  matchScore: number;
  qualityScore: number;
  verdict: "Strong Fit" | "Good Fit";
  matchedSkills: string[];
  missingSkills: string[];
  beforeBullet: string;
  afterBullet: string;
  templateName: string;
  templateScore: string;
};

const HERO_SCENARIOS: HeroScenario[] = [
  {
    id: "frontend",
    tabLabel: "Staff Frontend",
    role: "Staff Frontend Engineer",
    company: "Linear Systems",
    location: "Remote · US / EU",
    salary: "$185k – $220k",
    source: "Remotive",
    sourceUrl: "remotive.com/remote-jobs/software-dev/staff-frontend",
    postedAgo: "28m ago",
    matchScore: 89,
    qualityScore: 94,
    verdict: "Strong Fit",
    matchedSkills: [
      "TypeScript",
      "React 19",
      "Next.js",
      "Design Systems",
      "Web Performance",
    ],
    missingSkills: ["GraphQL Federation", "WebGL"],
    beforeBullet:
      "Built internal dashboard components in React and improved page load performance.",
    afterBullet:
      "Architected shared React 19 & TypeScript design primitives across 4 product surfaces, trimming checkout bundle overhead by 38% (1.2M MAU).",
    templateName: "Modern Tech Minimal",
    templateScore: "97/100 ATS",
  },
  {
    id: "rust",
    tabLabel: "Rust Backend",
    role: "Senior Rust Systems Engineer",
    company: "FlyScale Cloud",
    location: "Remote · Global",
    salary: "$175k – $210k",
    source: "Himalayas",
    sourceUrl: "himalayas.app/companies/flyscale/jobs/rust-systems",
    postedAgo: "45m ago",
    matchScore: 91,
    qualityScore: 95,
    verdict: "Strong Fit",
    matchedSkills: ["Rust", "Axum", "Tokio", "SQLite", "REST APIs"],
    missingSkills: ["eBPF Telemetry"],
    beforeBullet:
      "Worked on backend services in Rust and stored job data in a local database.",
    afterBullet:
      "Built concurrent Axum + Tokio job ingestion across 5 external feeds with bundled SQLite caching and deterministic 8s upstream timeouts.",
    templateName: "FAANG Single-Column",
    templateScore: "99/100 ATS",
  },
  {
    id: "ai",
    tabLabel: "Applied AI",
    role: "Applied AI Platform Engineer",
    company: "Synthetix Labs",
    location: "Hybrid · San Francisco",
    salary: "$195k – $240k",
    source: "Arbeitnow",
    sourceUrl: "arbeitnow.com/jobs/synthetix-labs-applied-ai",
    postedAgo: "1h ago",
    matchScore: 94,
    qualityScore: 96,
    verdict: "Strong Fit",
    matchedSkills: ["Gemini API", "Structured JSON", "TypeScript", "Evals", "RAG"],
    missingSkills: ["Triton Inference"],
    beforeBullet:
      "Integrated LLM prompts into the resume generator workflow for job seekers.",
    afterBullet:
      "Designed grounded multimodal PDF evaluation pipelines on Gemini 3.8 Flash & Groq Qwen 3.8 with strict JSON schema validation and zero fabricated claims.",
    templateName: "Data & ML Specialist",
    templateScore: "97/100 ATS",
  },
];

type WorkflowChapter = {
  step: string;
  title: string;
  headline: string;
  description: string;
  specs: string[];
  href: string;
  cta: string;
};

const WORKFLOW_CHAPTERS: WorkflowChapter[] = [
  {
    step: "01",
    title: "Aggregated Live Search",
    headline: "Five live job feeds with verified apply URLs",
    description:
      "Concurrently query Remotive, Arbeitnow, Jobicy, Himalayas, and RemoteOK from the Rust Axum scraper. HTML noise is stripped cleanly and every role keeps its original https:// posting link plus SQLite cache fallback.",
    specs: ["5 concurrent APIs", "8s fetch timeout", "SQLite jobs_cache"],
    href: "/jobs",
    cta: "Search Live Jobs",
  },
  {
    step: "02",
    title: "Dual-Gauge PDF Fit Scoring",
    headline: "Separate overall resume craft from job-specific match",
    description:
      "Upload any PDF, image, or plain-text resume up to 8 MB. Multimodal parsing scores Resume Quality independently from Job Match % (0–100) and surfaces exact missing keywords instead of vague praise.",
    specs: ["Multimodal PDF", "0–100 Dual Gauges", "Exact Keyword Gaps"],
    href: "/ats-scanner",
    cta: "Run PDF Fit Audit",
  },
  {
    step: "03",
    title: "Grounded Gemini & Groq Rewrite",
    headline: "Tailor bullets without inventing roles or fake metrics",
    description:
      "Switch between Google Gemini (3.8 Flash / 3.5 Flash) and Groq (Qwen 3.8 27B / GPT-OSS). Prompts lock every employer, degree, date, and metric strictly to your source resume while aligning phrasing to the JD.",
    specs: ["Zero Hallucinations", "Gemini + Groq Free", "10/min · 80/day Guard"],
    href: "/resume-builder",
    cta: "Tailor Resume Now",
  },
  {
    step: "04",
    title: "ATS-Calibrated PDF Export",
    headline: "Ten single-column templates built for real ATS parsers",
    description:
      "Format your tailored resume into 10 recruiter-tested single-column layouts (94–99/100 ATS parseability), print directly to PDF or download .txt, and save the application with its cover letter to your pipeline.",
    specs: ["10 Single-Col Layouts", "Print-to-PDF Ready", "Applied Pipeline Sync"],
    href: "/resume-builder",
    cta: "Open Resume Studio",
  },
];

const COMPARISON_ROWS = [
  {
    aspect: "Job Discovery",
    generic: "Stale aggregator scrapes with broken redirects or ghost listings.",
    pilot:
      "Concurrent 5-feed Rust scraper (Remotive, Arbeitnow, Jobicy, Himalayas, RemoteOK) with direct https:// source verification and SQLite cache.",
  },
  {
    aspect: "PDF Fit Inspection",
    generic: "Single opaque match number that breaks on multi-column PDFs.",
    pilot:
      "Multimodal PDF/image reading (up to 8 MB) scoring Resume Quality vs. Job Match independently with explicit missing-skill lists.",
  },
  {
    aspect: "AI Tailoring Ethics",
    generic: "Hallucinates job titles, seniorities, and fabricated KPIs.",
    pilot:
      "Strictly grounded rewrites anchored to your real employers, dates, and numbers across Gemini 3.8/3.5 & Groq Qwen 3.8.",
  },
  {
    aspect: "ATS Output Format",
    generic: "Decorative two-column tables and paywalled DOCX downloads.",
    pilot:
      "10 parser-safe single-column templates (94–99/100 ATS), instant Print-to-PDF and .txt export, plus unified Applied tracking.",
  },
];

const LIVE_FEED_PREVIEW = [
  { name: "Remotive", count: "18 roles", latency: "190ms", url: "remotive.com/api" },
  { name: "Himalayas", count: "22 roles", latency: "240ms", url: "himalayas.app/jobs" },
  { name: "Arbeitnow", count: "16 roles", latency: "210ms", url: "arbeitnow.com/api" },
  { name: "Jobicy", count: "14 roles", latency: "280ms", url: "jobicy.com/api/v2" },
  { name: "RemoteOK", count: "24 roles", latency: "260ms", url: "remoteok.com/api" },
];

function ScoreRing({
  score,
  label,
  size = 86,
}: {
  score: number;
  label: string;
  size?: number;
}) {
  const strokeWidth = 7;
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
          className="text-muted/70"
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

function HeroWorkspaceMockup() {
  const [activeIdx, setActiveIdx] = React.useState(0);
  const active = HERO_SCENARIOS[activeIdx] ?? HERO_SCENARIOS[0];

  return (
    <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-2xl ring-1 ring-foreground/5">
      {/* Window Chrome */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 bg-muted/40 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            job-pilot / workspace
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Workspace preview role"
          className="flex flex-wrap items-center gap-1 rounded-lg border border-border/60 bg-background/80 p-1"
        >
          {HERO_SCENARIOS.map((scenario, idx) => {
            const isSelected = idx === activeIdx;
            return (
              <button
                key={scenario.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveIdx(idx)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  isSelected
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {scenario.tabLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3-Panel Interactive Product Workspace */}
      <div className="grid divide-y divide-border/70 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Panel 1: Verified Multi-Source Job Feed */}
        <div className="p-4 sm:p-5 lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              01 · Verified Job Feed
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-muted/50 px-2 py-0.5 text-[11px] font-medium text-foreground">
              <span className="size-1.5 rounded-full bg-emerald-500" />5 Feeds Live
            </span>
          </div>

          <div className="mt-3.5 space-y-2.5">
            {HERO_SCENARIOS.map((item, idx) => {
              const isSelected = idx === activeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`w-full rounded-xl border p-3 text-left transition-colors ${
                    isSelected
                      ? "border-primary/50 bg-primary/10"
                      : "border-border/70 bg-background/60 hover:border-border hover:bg-muted/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-foreground">
                        {item.role}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-muted-foreground">
                        {item.company} · {item.location}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                      {item.postedAgo}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-medium text-foreground/90">
                      {item.salary}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-card px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                      <ExternalLink className="size-2.5 text-primary" />
                      {item.source}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center gap-1.5 truncate rounded-lg border border-border/60 bg-muted/30 px-2.5 py-1.5 font-mono text-[11px] text-muted-foreground">
            <Globe className="size-3 shrink-0 text-primary" />
            <span className="truncate">https://{active.sourceUrl}</span>
          </div>
        </div>

        {/* Panel 2: ATS 89/100 Score Ring & Keyword Gap Audit */}
        <div className="p-4 sm:p-5 lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              02 · Dual-Gauge Fit Audit
            </span>
            <Badge
              variant="outline"
              className="rounded-full border-emerald-500/35 bg-emerald-500/10 text-[11px] text-emerald-600 dark:text-emerald-400"
            >
              {active.verdict}
            </Badge>
          </div>

          <div className="mt-4 flex items-center gap-4 rounded-xl border border-border/70 bg-background/70 p-3.5">
            <ScoreRing score={active.matchScore} label="ATS Job Match" />
            <div className="min-w-0 flex-1 space-y-2.5">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">ATS Job Match</span>
                  <span className="font-mono font-semibold tabular-nums text-foreground">
                    {active.matchScore}%
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-500"
                    style={{ width: `${active.matchScore}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Resume Quality</span>
                  <span className="font-mono font-semibold tabular-nums text-foreground">
                    {active.qualityScore}%
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-[width] duration-500"
                    style={{ width: `${active.qualityScore}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Matched in Resume
              </div>
              <div className="flex flex-wrap gap-1.5">
                {active.matchedSkills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
                  >
                    <Check className="size-3" />
                    {skill}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Honest Skill Gaps (Flagged, Not Invented)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {active.missingSkills.map((gap) => (
                  <span
                    key={gap}
                    className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300"
                  >
                    {gap}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Panel 3: Grounded Tailored Resume Diff */}
        <div className="flex flex-col justify-between p-4 sm:p-5 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                03 · Grounded Rewrite Diff
              </span>
              <span className="font-mono text-[11px] text-primary">
                Gemini 3.8 Flash
              </span>
            </div>

            <div className="mt-3.5 space-y-2.5">
              <div className="rounded-xl border border-border/70 bg-muted/40 p-3">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Source CV Bullet
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground line-through decoration-muted-foreground/50">
                  {active.beforeBullet}
                </p>
              </div>

              <div className="rounded-xl border border-primary/35 bg-primary/5 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                    JD-Calibrated Bullet
                  </span>
                  <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                    Facts Preserved
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-foreground">
                  {active.afterBullet}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/70 px-3 py-2.5">
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-foreground">
                {active.templateName}
              </div>
              <div className="truncate text-[11px] text-muted-foreground">
                Single-column PDF ready
              </div>
            </div>
            <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              {active.templateScore}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function WorkflowStageCanvas({ activeIdx }: { activeIdx: number }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xl">
      {/* Top Canvas Bar */}
      <div className="flex items-center justify-between border-b border-border/70 bg-muted/40 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-6 items-center justify-center rounded-md bg-primary font-mono text-xs font-bold text-primary-foreground">
            {WORKFLOW_CHAPTERS[activeIdx]?.step ?? "01"}
          </span>
          <span className="text-sm font-semibold text-foreground">
            {WORKFLOW_CHAPTERS[activeIdx]?.title}
          </span>
        </div>

        <div className="flex items-center gap-1.5" aria-hidden="true">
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
        {/* Stage 01: Aggregated Live Search */}
        <div
          aria-hidden={activeIdx !== 0}
          className={`col-start-1 row-start-1 p-6 transition-all duration-500 ${
            activeIdx === 0
              ? "pointer-events-auto translate-y-0 opacity-100"
              : "pointer-events-none translate-y-4 opacity-0"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              GET /api/jobs?q=typescript&amp;work_mode=Remote
            </span>
            <Badge variant="outline" className="font-mono text-xs">
              5 Concurrent Boards
            </Badge>
          </div>

          <div className="mt-4 divide-y divide-border/70 overflow-hidden rounded-xl border border-border/70 bg-background/70">
            {LIVE_FEED_PREVIEW.map((feed) => (
              <div
                key={feed.name}
                className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <div className="flex items-center gap-2.5">
                  <span className="size-2 rounded-full bg-emerald-500" />
                  <span className="font-semibold text-foreground">
                    {feed.name}
                  </span>
                  <span className="hidden font-mono text-xs text-muted-foreground sm:inline">
                    {feed.url}
                  </span>
                </div>
                <div className="flex items-center gap-3 font-mono text-xs">
                  <span className="text-muted-foreground">{feed.latency}</span>
                  <span className="rounded-md bg-muted px-2 py-0.5 font-medium text-foreground">
                    {feed.count}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/35 px-4 py-3 text-xs">
            <span className="flex items-center gap-2 text-foreground">
              <Database className="size-4 text-primary" />
              <span>
                Plain-text stripped · cached in SQLite{" "}
                <code className="font-mono text-[11px] text-primary">
                  jobs_cache
                </code>
              </span>
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-primary">
              <ExternalLink className="size-3.5" />
              Direct Apply URLs preserved
            </span>
          </div>
        </div>

        {/* Stage 02: Dual-Gauge PDF Fit Scoring */}
        <div
          aria-hidden={activeIdx !== 1}
          className={`col-start-1 row-start-1 p-6 transition-all duration-500 ${
            activeIdx === 1
              ? "pointer-events-auto translate-y-0 opacity-100"
              : "pointer-events-none translate-y-4 opacity-0"
          }`}
        >
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/70 px-4 py-3">
            <div className="flex items-center gap-2.5 text-sm">
              <FileText className="size-4 text-primary" />
              <span className="font-medium text-foreground">
                candidate_resume_2026.pdf
              </span>
              <span className="font-mono text-xs text-muted-foreground">
                412 KB · Multimodal Read
              </span>
            </div>
            <Badge
              variant="outline"
              className="border-emerald-500/35 bg-emerald-500/10 text-xs text-emerald-600 dark:text-emerald-400"
            >
              Parsed Cleanly
            </Badge>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="flex items-center gap-4 rounded-xl border border-border/70 bg-background/70 p-4">
              <ScoreRing score={94} label="Resume Quality" size={76} />
              <div>
                <div className="text-sm font-semibold text-foreground">
                  Resume Quality
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Structure, measurable verbs, clarity
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4 rounded-xl border border-border/70 bg-background/70 p-4">
              <ScoreRing score={89} label="Job Match" size={76} />
              <div>
                <div className="text-sm font-semibold text-foreground">
                  Job Match %
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Direct JD stack &amp; seniority overlap
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-border/70 bg-background/70 p-4">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <span>Exact Keyword Audit</span>
              <span className="text-foreground">8 matched · 2 gaps</span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {["TypeScript", "Next.js", "PostgreSQL", "Docker", "CI/CD"].map(
                (s) => (
                  <span
                    key={s}
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-700 dark:text-emerald-300"
                  >
                    <CheckCircle2 className="size-3" />
                    {s}
                  </span>
                )
              )}
              {["Kubernetes", "Terraform"].map((g) => (
                <span
                  key={g}
                  className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs text-amber-700 dark:text-amber-300"
                >
                  Gap: {g}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Stage 03: Grounded Gemini & Groq Rewrite */}
        <div
          aria-hidden={activeIdx !== 2}
          className={`col-start-1 row-start-1 p-6 transition-all duration-500 ${
            activeIdx === 2
              ? "pointer-events-auto translate-y-0 opacity-100"
              : "pointer-events-none translate-y-4 opacity-0"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="rounded-lg border border-primary/40 bg-primary/10 px-2.5 py-1 font-mono text-xs font-semibold text-primary">
                Gemini 3.8 Flash
              </span>
              <span className="rounded-lg border border-border/70 bg-muted/50 px-2.5 py-1 font-mono text-xs text-muted-foreground">
                Groq Qwen 3.8 27B
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="size-4" />
              Strict Factual Grounding
            </span>
          </div>

          <div className="mt-4 space-y-3">
            <div className="rounded-xl border border-border/70 bg-background/70 p-4">
              <div className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                Original Experience Fact
              </div>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Led checkout service refactor from REST to typed RPC endpoints; cut p95 latency from 420ms to 190ms.
              </p>
            </div>

            <div className="rounded-xl border border-primary/35 bg-primary/5 p-4">
              <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-primary">
                <span>Tailored ATS Rewrite</span>
                <span>0 Invented Metrics</span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-foreground">
                • Re-architected high-throughput checkout API from REST to strictly typed RPC services, cutting p95 latency 54% (420ms to 190ms).
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-border/70 bg-muted/35 px-3.5 py-2.5">
              <div className="font-semibold text-foreground">Dates &amp; Titles Locked</div>
              <div className="text-muted-foreground">Never inflates seniority</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-muted/35 px-3.5 py-2.5">
              <div className="font-semibold text-foreground">Cover Letter Paired</div>
              <div className="text-muted-foreground">Tied to verified JD specs</div>
            </div>
          </div>
        </div>

        {/* Stage 04: ATS-Calibrated PDF Export */}
        <div
          aria-hidden={activeIdx !== 3}
          className={`col-start-1 row-start-1 p-6 transition-all duration-500 ${
            activeIdx === 3
              ? "pointer-events-auto translate-y-0 opacity-100"
              : "pointer-events-none translate-y-4 opacity-0"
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
            <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              99/100 ATS
            </span>
          </div>

          {/* Mini Single-Column ATS Paper Sheet */}
          <div className="mt-4 rounded-xl border border-border/80 bg-background p-5 font-serif shadow-sm">
            <div className="border-b border-border pb-2">
              <div className="text-sm font-bold tracking-wide text-foreground">
                JORDAN ALEXIS
              </div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">
                San Francisco, CA | jordan@email.com | github.com/jalexis
              </div>
            </div>
            <div className="mt-3 space-y-2 text-[11px] leading-relaxed">
              <div className="border-b border-border/70 pb-0.5 font-sans text-[10px] font-bold uppercase tracking-wider text-foreground">
                Professional Experience
              </div>
              <div className="font-sans font-semibold text-foreground">
                Senior Software Engineer | Acme Corp | 2022 – Present
              </div>
              <p className="font-sans text-muted-foreground">
                • Reduced checkout latency 38% across 1.2M MAU by migrating core flows to React 19 &amp; typed RPC services.
              </p>
              <div className="border-b border-border/70 pb-0.5 pt-1 font-sans text-[10px] font-bold uppercase tracking-wider text-foreground">
                Core Competencies
              </div>
              <p className="font-sans text-muted-foreground">
                TypeScript | React | Next.js | Rust | PostgreSQL | CI/CD
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 text-foreground">
              <FileCheck2 className="size-4 text-primary" />
              Print / Save PDF · Download .txt
            </span>
            <span className="rounded-md border border-border/70 bg-muted/40 px-2.5 py-1 font-mono text-[11px]">
              Saved to Applied Tracker
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function TemplatePreviewCard({ template }: { template: ResumeTemplate }) {
  return (
    <Link
      href={`/resume-builder?template=${encodeURIComponent(template.id)}`}
      className="group flex w-[280px] shrink-0 flex-col justify-between rounded-2xl border border-border/80 bg-card p-4 transition-colors hover:border-primary/50 hover:bg-card/95 sm:w-[330px] lg:w-[370px]"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-mono text-[11px] font-medium text-muted-foreground">
            {template.category}
          </span>
          <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
            {template.atsScore} ATS
          </span>
        </div>

        {/* Mini Single-Column Document Sheet */}
        <div
          className={`mt-3 rounded-xl border border-border/70 bg-background/85 p-3.5 text-[11px] leading-snug ${
            template.printFontFamily === "serif" ? "font-serif" : "font-sans"
          }`}
        >
          {template.previewSkeleton.slice(0, 5).map((line, i) => (
            <div
              key={`${template.id}-${i}`}
              className={`truncate ${
                i === 0
                  ? "font-bold tracking-wide text-foreground"
                  : i === 2
                    ? "mt-2 border-b border-border/60 pb-0.5 font-sans text-[9px] font-bold uppercase tracking-wider text-primary"
                    : "mt-0.5 text-muted-foreground"
              }`}
            >
              {line}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3.5 flex items-end justify-between gap-3 pt-1">
        <div className="min-w-0">
          <h3 className="truncate font-heading text-base font-semibold tracking-tight text-foreground group-hover:text-primary">
            {template.name}
          </h3>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {template.bestFor}
          </p>
        </div>
        <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
      </div>
    </Link>
  );
}

export default function LandingPage() {
  const router = useRouter();
  const { settings, user, logout, health } = useJobPilot();
  const [query, setQuery] = React.useState("");
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  const [stats, setStats] = React.useState<PlatformStats>(
    FALLBACK_PLATFORM_STATS
  );
  const [statsLive, setStatsLive] = React.useState(false);

  // Sticky workflow tracking refs & state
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

  // Scrub the vertical progress line beside the workflow chapters at 60fps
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

  // Sync active workflow chapter to whichever chapter sits nearest the reading focal line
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

  const handleQuickFillRole = (role: string) => {
    setQuery(role);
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
    <div className="relative min-h-screen overflow-x-clip bg-background text-foreground">
      <ScrollProgressBar />

      {/* Subtle architectural background grid & primary glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[760px]"
        style={{
          backgroundImage:
            "radial-gradient(color-mix(in oklch, var(--foreground) 11%, transparent) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
          maskImage:
            "radial-gradient(ellipse 80% 70% at 50% 10%, black 35%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 80% 70% at 50% 10%, black 35%, transparent 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-24 -z-10 mx-auto h-[520px] max-w-5xl blur-3xl"
        style={{
          background:
            "radial-gradient(60% 50% at 50% 15%, color-mix(in oklch, var(--primary) 24%, transparent), transparent 75%)",
        }}
      />

      {/* Minimal Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <Compass className="size-4" />
            </div>
            <span className="font-heading text-base font-bold tracking-tight">
              Job Pilot
            </span>
          </Link>

          <nav
            aria-label="Primary sections"
            className="hidden items-center gap-1 md:flex"
          >
            <Button
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<a href="#workflow" />}
              className="text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              Workflow
            </Button>
            <Button
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<a href="#templates" />}
              className="text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              Templates
            </Button>
            <Button
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<a href="#platform" />}
              className="text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              Platform
            </Button>
          </nav>

          <div className="flex items-center gap-2">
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
                  className="h-8 rounded-lg px-3 text-xs font-medium sm:text-sm"
                >
                  Sign In
                </Button>
                <Button
                  size="sm"
                  nativeButton={false}
                  render={<Link href="/signup" />}
                  className="h-8 rounded-lg px-3.5 text-xs font-medium shadow-sm sm:text-sm"
                >
                  Get Started
                  <ArrowRight className="size-3.5" />
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Editorial Hero Section */}
        <section className="mx-auto max-w-7xl px-4 pb-20 pt-14 sm:px-6 md:pb-28 md:pt-20 lg:px-8">
          <div className="mx-auto max-w-4xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border/80 bg-card/80 px-3.5 py-1.5 text-xs font-medium text-muted-foreground shadow-sm backdrop-blur-sm sm:text-sm">
              <span
                className={`size-2 rounded-full ${
                  statsLive || health.status === "online"
                    ? "bg-emerald-500"
                    : "bg-primary"
                }`}
              />
              {statsLive
                ? "Rust + SQLite Live Scraper Connected · Gemini & Groq Ready"
                : "5 Live Job Feeds · Multimodal PDF Fit Audit · 10 ATS Templates"}
            </div>

            <h1 className="font-heading text-4xl font-bold tracking-tight text-foreground sm:text-6xl lg:text-[4.25rem] lg:leading-[1.05]">
              Land the right role with{" "}
              <span className="text-primary">
                honest, ATS-calibrated precision.
              </span>
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Search live openings across five verified boards, score any PDF
              resume against real job requirements, and tailor clean
              single-column CVs without fabricated experience.
            </p>

            {/* Interactive Job Search Form */}
            <form
              onSubmit={handleSearchSubmit}
              className="mx-auto mt-9 flex w-full max-w-2xl flex-col gap-2 rounded-2xl border border-border bg-card/95 p-1.5 shadow-xl ring-1 ring-foreground/5 sm:flex-row sm:items-center"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search role, stack, or keyword (e.g. Rust, Next.js, AI)..."
                  aria-label="Search live jobs"
                  className="h-11 border-0 bg-transparent pl-10 text-sm shadow-none focus-visible:ring-0 sm:text-base"
                />
              </div>
              <Button
                type="submit"
                size="lg"
                className="h-11 rounded-xl px-5 text-sm font-semibold"
              >
                Search Jobs
                <ArrowRight className="size-4" />
              </Button>
            </form>

            {/* 4 Quick-Fill Role Chips */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                Quick fill:
              </span>
              {QUICK_FILL_ROLES.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => handleQuickFillRole(role)}
                  className="rounded-full border border-border/80 bg-card/70 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:bg-accent hover:text-foreground"
                >
                  {role}
                </button>
              ))}
            </div>

            {/* Primary CTAs */}
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Button
                size="lg"
                nativeButton={false}
                render={<Link href="/jobs" />}
                className="h-11 rounded-xl px-6 text-sm font-semibold shadow-sm"
              >
                Browse Live Jobs
                <ArrowRight className="size-4" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                nativeButton={false}
                render={<Link href="/resume-builder" />}
                className="h-11 rounded-xl px-6 text-sm font-semibold"
              >
                Build Resume
                <ArrowUpRight className="size-4" />
              </Button>
            </div>
          </div>

          {/* 3D Scroll-Tilted Live Workspace Product Mockup */}
          <div className="mx-auto mt-14 max-w-6xl">
            <ScrollPerspective
              perspective={1200}
              initialRotateX={14}
              initialScale={0.92}
              initialTranslateY={24}
            >
              <HeroWorkspaceMockup />
            </ScrollPerspective>
          </div>
        </section>

        {/* Pinned Sticky Scroll Storytelling Walkthrough (#workflow) */}
        <section
          id="workflow"
          className="scroll-mt-20 border-t border-border/70 bg-muted/20 py-20 lg:py-28"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal direction="up">
              <div className="max-w-2xl">
                <div className="font-mono text-xs font-semibold uppercase tracking-widest text-primary">
                  Scroll Walkthrough
                </div>
                <h2 className="mt-3 font-heading text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                  From raw job feed to parser-safe PDF in four grounded steps.
                </h2>
                <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
                  Every stage runs on transparent rules: real source URLs, dual
                  resume scoring, factual AI rewriting, and single-column exports.
                </p>
              </div>
            </ScrollReveal>

            <div
              ref={workflowTrackRef}
              className="mt-14 grid gap-10 lg:grid-cols-12 lg:gap-12"
            >
              {/* Left Column: 4 Chapters + Continuous Vertical Progress Rail */}
              <div className="relative pl-7 sm:pl-9 lg:col-span-5">
                {/* Vertical Track */}
                <div
                  aria-hidden="true"
                  className="absolute bottom-4 left-2.5 top-4 w-[2px] bg-border/80 sm:left-3"
                >
                  <div
                    ref={workflowRailFillRef}
                    className="h-full w-full origin-top bg-primary"
                    style={{ transform: "scaleY(0)", willChange: "transform" }}
                  />
                </div>

                <div className="space-y-6 lg:space-y-12">
                  {WORKFLOW_CHAPTERS.map((chapter, idx) => {
                    const isActive = idx === activeChapterIdx;
                    const isPast = idx < activeChapterIdx;

                    return (
                      <div key={chapter.step} className="relative">
                        {/* Step Dot on Rail */}
                        <span
                          aria-hidden="true"
                          className={`absolute -left-7 top-6 flex size-5 items-center justify-center rounded-full border font-mono text-[10px] font-bold transition-all sm:-left-9 sm:size-6 ${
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
                          className={`rounded-2xl border p-5 transition-all duration-300 sm:p-6 lg:min-h-[250px] ${
                            isActive
                              ? "border-primary/50 bg-card shadow-lg"
                              : "border-border/70 bg-card/45 opacity-85 hover:border-border hover:bg-card/80 hover:opacity-100"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectChapter(idx)}
                            className="block w-full rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-primary">
                                Step {chapter.step} · {chapter.title}
                              </span>
                              {isActive && (
                                <span className="size-2 rounded-full bg-primary" />
                              )}
                            </div>

                            <h3 className="mt-2.5 font-heading text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                              {chapter.headline}
                            </h3>

                            <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground sm:text-base">
                              {chapter.description}
                            </p>

                            <div className="mt-4 flex flex-wrap gap-1.5">
                              {chapter.specs.map((spec) => (
                                <span
                                  key={spec}
                                  className="rounded-md border border-border/70 bg-background/80 px-2.5 py-1 font-mono text-[11px] text-foreground/90"
                                >
                                  {spec}
                                </span>
                              ))}
                            </div>
                          </button>

                          <div className="mt-4 pt-1">
                            <Link
                              href={chapter.href}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                            >
                              {chapter.cta}
                              <ArrowRight className="size-3.5" />
                            </Link>
                          </div>
                        </div>

                        {/* Stacked preview on mobile/tablet (< lg) */}
                        <div className="mt-4 lg:hidden">
                          <WorkflowStageCanvas activeIdx={idx} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column (Desktop): Pinned Sticky Interactive Preview */}
              <div className="hidden lg:sticky lg:top-24 lg:col-span-7 lg:block lg:self-start">
                <WorkflowStageCanvas activeIdx={activeChapterIdx} />
              </div>
            </div>
          </div>
        </section>

        {/* Dual-Row Scroll-Scrubbed Horizontal Parallax Showcase (#templates) */}
        <section
          id="templates"
          className="scroll-mt-20 border-t border-border/70 py-20 lg:py-28"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal direction="up">
              <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
                <div className="max-w-2xl">
                  <div className="font-mono text-xs font-semibold uppercase tracking-widest text-primary">
                    ATS Resume Studio · 10 Templates
                  </div>
                  <h2 className="mt-3 font-heading text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                    Single-column layouts tested against Workday &amp; Greenhouse.
                  </h2>
                  <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
                    No multi-column parser traps, hidden tables, or decorative
                    clutter. Pick any layout below to jump straight into Resume
                    Studio with that template.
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

          {/* Opposing Continuous Scroll-Scrubbed Horizontal Tracks */}
          <div className="mask-fade-x mx-auto mt-12 max-w-[1600px] space-y-5 overflow-x-clip py-2">
            <ScrollParallax axis="x" from={16} to={-310}>
              <div className="flex gap-5 px-4 sm:px-6">
                {templateRowOne.map((tpl) => (
                  <TemplatePreviewCard key={tpl.id} template={tpl} />
                ))}
              </div>
            </ScrollParallax>

            <ScrollParallax axis="x" from={-310} to={16}>
              <div className="flex gap-5 px-4 sm:px-6">
                {templateRowTwo.map((tpl) => (
                  <TemplatePreviewCard key={tpl.id} template={tpl} />
                ))}
              </div>
            </ScrollParallax>
          </div>
        </section>

        {/* Clean Architectural Feature Comparison & Metrics (#platform & #features) */}
        <section
          id="platform"
          className="scroll-mt-20 border-t border-border/70 bg-muted/20 py-20 lg:py-28"
        >
          <span id="features" className="scroll-mt-20" />
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            {/* Live / Architectural Telemetry Strip */}
            <ScrollReveal direction="up">
              <div className="grid grid-cols-2 divide-y divide-border/70 overflow-hidden rounded-2xl border border-border/80 bg-card/80 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
                <div className="p-6">
                  <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                    {statsLive ? "Cached Live Jobs" : "Live Job Feeds"}
                  </div>
                  <div className="mt-2 font-heading text-3xl font-bold tracking-tight tabular-nums text-foreground">
                    {statsLive ? stats.total_jobs_cached.toLocaleString() : "5 Boards"}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {statsLive
                      ? "Persisted in SQLite cache"
                      : "Remotive · Arbeitnow · Jobicy · Himalayas · RemoteOK"}
                  </div>
                </div>

                <div className="p-6">
                  <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                    {statsLive ? "Scored AI Runs" : "Free-Tier Quota Guard"}
                  </div>
                  <div className="mt-2 font-heading text-3xl font-bold tracking-tight tabular-nums text-foreground">
                    {statsLive ? stats.total_runs.toLocaleString() : "10 / min"}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {statsLive
                      ? "Gemini & Groq analyses logged"
                      : "80/day rate cap · 8 MB PDF · 18k chars"}
                  </div>
                </div>

                <div className="p-6">
                  <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                    {statsLive ? "Tracked Applications" : "ATS Template Suite"}
                  </div>
                  <div className="mt-2 font-heading text-3xl font-bold tracking-tight tabular-nums text-foreground">
                    {statsLive ? stats.total_applied.toLocaleString() : "94–99 / 100"}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {statsLive
                      ? "Saved across Applied · Interview · Offer"
                      : "10 single-column layouts with Print-to-PDF"}
                  </div>
                </div>

                <div className="p-6">
                  <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                    {statsLive ? "Workspace Pilots" : "Backend Engine"}
                  </div>
                  <div className="mt-2 font-heading text-3xl font-bold tracking-tight tabular-nums text-foreground">
                    {statsLive ? stats.total_users.toLocaleString() : "Rust + SQLite"}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {statsLive
                      ? "Synced accounts on Axum backend"
                      : "Local-first demo fallback always ready"}
                  </div>
                </div>
              </div>
            </ScrollReveal>

            {/* 2-Column Editorial Specs & Comparison */}
            <div className="mt-16 grid gap-12 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-5">
                <ScrollParallax axis="y" from={12} to={-12}>
                  <div className="font-mono text-xs font-semibold uppercase tracking-widest text-primary">
                    Platform Architecture
                  </div>
                  <h2 className="mt-3 font-heading text-3xl font-bold tracking-tight sm:text-4xl">
                    Built like developer infrastructure, not an AI wrapper.
                  </h2>
                  <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                    Job Pilot pairs a Rust Axum + bundled SQLite backend with
                    strictly grounded Gemini and Groq prompts—keeping your job
                    data fast, verifiable, and honest.
                  </p>

                  <dl className="mt-8 divide-y divide-border/70 border-y border-border/70 text-sm">
                    <div className="flex items-center justify-between gap-4 py-3">
                      <dt className="text-muted-foreground">Backend Stack</dt>
                      <dd className="font-mono text-xs font-medium text-foreground">
                        Rust Axum · Tokio · SQLite
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-3">
                      <dt className="text-muted-foreground">AI Providers</dt>
                      <dd className="font-mono text-xs font-medium text-foreground">
                        Gemini 3.8/3.5 · Groq Qwen 3.8
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-3">
                      <dt className="text-muted-foreground">Rate Protection</dt>
                      <dd className="font-mono text-xs font-medium text-foreground">
                        10 req/min · 80 req/day
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-3">
                      <dt className="text-muted-foreground">Supported Inputs</dt>
                      <dd className="font-mono text-xs font-medium text-foreground">
                        PDF · PNG · JPG · WEBP · TXT/MD
                      </dd>
                    </div>
                  </dl>
                </ScrollParallax>
              </div>

              <div className="lg:col-span-7">
                <ScrollReveal direction="up">
                  <div className="divide-y divide-border/70 border-y border-border/70">
                    {COMPARISON_ROWS.map((row) => (
                      <div
                        key={row.aspect}
                        className="grid gap-4 py-6 sm:grid-cols-12 sm:gap-6"
                      >
                        <div className="sm:col-span-3">
                          <div className="font-heading text-sm font-semibold text-foreground">
                            {row.aspect}
                          </div>
                        </div>

                        <div className="space-y-3 sm:col-span-9">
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

        {/* Clean Final CTA */}
        <section className="border-t border-border/70 py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal direction="scale">
              <div className="flex flex-col justify-between gap-8 rounded-3xl border border-border/80 bg-card p-8 shadow-sm sm:p-12 lg:flex-row lg:items-center">
                <div className="max-w-2xl">
                  <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-primary">
                    <Sparkles className="size-3.5" />
                    Free Guest Mode · Optional SQLite Account Sync
                  </div>
                  <h2 className="mt-3 font-heading text-3xl font-bold tracking-tight sm:text-4xl">
                    Ready to see your true match score?
                  </h2>
                  <p className="mt-3 text-base leading-relaxed text-muted-foreground">
                    Search live verified roles, drop in your PDF resume, and
                    build a grounded ATS sheet in under two minutes.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    size="lg"
                    nativeButton={false}
                    render={<Link href={user ? "/jobs" : "/signup"} />}
                    className="h-11 rounded-xl px-6 text-sm font-semibold"
                  >
                    {user ? "Open Live Jobs" : "Create Free Account"}
                    <ArrowRight className="size-4" />
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    nativeButton={false}
                    render={<Link href="/resume-builder" />}
                    className="h-11 rounded-xl px-6 text-sm font-semibold"
                  >
                    Open Resume Studio
                  </Button>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>
      </main>

      {/* Grounded Multi-Column Footer */}
      <footer className="border-t border-border/70 bg-muted/15 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 sm:grid-cols-2 md:grid-cols-12">
            <div className="md:col-span-5">
              <Link href="/" className="inline-flex items-center gap-2.5">
                <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Compass className="size-4" />
                </div>
                <span className="font-heading text-base font-bold tracking-tight text-foreground">
                  Job Pilot
                </span>
              </Link>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
                Verified multi-source job search, dual-gauge PDF scoring, and
                grounded single-column ATS resume engineering.
              </p>
              <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-border/70 bg-card px-3 py-1 text-xs text-muted-foreground">
                <span
                  className={`size-1.5 rounded-full ${
                    health.status === "online"
                      ? "bg-emerald-500"
                      : "bg-primary"
                  }`}
                />
                {health.status === "online"
                  ? "Rust + SQLite Backend Online"
                  : "Guest & Demo Workspace Ready"}
              </div>
            </div>

            <div className="md:col-span-2">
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

            <div className="md:col-span-2">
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

            <div className="md:col-span-3">
              <div className="font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
                Explore
              </div>
              <ul className="mt-3.5 space-y-2.5 text-sm text-muted-foreground">
                <li>
                  <a href="#workflow" className="hover:text-foreground">
                    Scroll Walkthrough
                  </a>
                </li>
                <li>
                  <a href="#templates" className="hover:text-foreground">
                    10 ATS Templates
                  </a>
                </li>
                <li>
                  <a href="#platform" className="hover:text-foreground">
                    Platform Architecture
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

          <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-border/70 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
            <span>
              Job Pilot · Next.js, Rust Axum &amp; SQLite · Gemini &amp; Groq
              Free Tier
            </span>
            <span>No fabricated experience · Direct source URLs</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
