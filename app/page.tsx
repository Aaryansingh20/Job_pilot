"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Compass,
  ExternalLink,
  FileCheck2,
  FileText,
  Layers,
  LogOut,
  Search,
  ShieldCheck,
  Sparkles,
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

const HERO_TYPEWRITER_PHRASES = [
  "honest resumes.",
  "verified apply links.",
  "99/100 ATS scores.",
  "zero ghost listings.",
] as const;

const AGGREGATED_FEEDS = [
  "Remotive",
  "Himalayas",
  "Arbeitnow",
  "Jobicy",
  "RemoteOK",
] as const;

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

type WorkflowChapter = {
  step: string;
  coord: string;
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
    coord: ".01",
    eyebrow: "Live Board Verification",
    title: "Live Board Verification",
    headline: "Five live feeds, verified at the source.",
    description:
      "Query Remotive, Himalayas, Arbeitnow, Jobicy, and RemoteOK concurrently from the Rust Axum backend. HTML noise is stripped to readable plain text while every listing preserves its direct https:// apply link.",
    meta: "5 concurrent APIs · 8s Rust timeout · SQLite jobs_cache",
    href: "/jobs",
    cta: "Search Live Jobs",
  },
  {
    step: "02",
    coord: ".02",
    eyebrow: "Honest Gap Audit",
    title: "Honest Gap Audit",
    headline: "Score resume craft apart from role overlap.",
    description:
      "Drop in any PDF, image, or plain-text CV up to 8 MB. Multimodal parsing scores overall Resume Quality independently from Job Match % and flags exact missing keywords instead of vague encouragement.",
    meta: "Multimodal PDF · Dual 0–100 gauges · Exact missing skills",
    href: "/ats-scanner",
    cta: "Run PDF Fit Audit",
  },
  {
    step: "03",
    coord: ".03",
    eyebrow: "Grounded AI Rewrite",
    title: "Grounded AI Rewrite",
    headline: "Tailor bullet emphasis without inventing metrics.",
    description:
      "Switch cleanly between Google Gemini (3.8 / 3.5 Flash) and Groq (Qwen 3.8 27B). Prompts lock your real employers, dates, and numbers while aligning bullet clarity and paired cover letters to the role.",
    meta: "Gemini & Groq free tier · 10/min rate guard · Zero hallucinations",
    href: "/resume-builder",
    cta: "Open Resume Studio",
  },
];

const LIVE_FEED_PREVIEW = [
  {
    name: "Remotive",
    domain: "remotive.com/api",
    latency: "190ms",
    count: "18 fresh",
  },
  {
    name: "Himalayas",
    domain: "himalayas.app/jobs",
    latency: "240ms",
    count: "22 fresh",
  },
  {
    name: "Arbeitnow",
    domain: "arbeitnow.com/api",
    latency: "210ms",
    count: "16 fresh",
  },
  {
    name: "Jobicy",
    domain: "jobicy.com/api/v2",
    latency: "280ms",
    count: "14 fresh",
  },
  {
    name: "RemoteOK",
    domain: "remoteok.com/api",
    latency: "260ms",
    count: "24 fresh",
  },
];

const COMPARISON_ROWS = [
  {
    aspect: "Job Discovery",
    generic: "Stale aggregator scrapes with broken redirects or ghost listings.",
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
    aspect: "Pipeline & Export",
    generic: "Paywalled exports and scattered spreadsheets across tabs.",
    pilot:
      "Parser-safe single-column Print-to-PDF and unified Applied pipeline tracking synced to SQLite.",
  },
];

// Theme-responsive studio surfaces derived exclusively from CSS variables.
const STUDIO_PANEL_STYLE: React.CSSProperties = {
  background:
    "linear-gradient(180deg, color-mix(in oklch, var(--card) 94%, var(--primary) 6%) 0%, var(--card) 100%)",
  boxShadow:
    "inset 0 1px 0 color-mix(in oklch, var(--foreground) 10%, transparent)",
};

const STUDIO_ELEVATED_SLATE_STYLE: React.CSSProperties = {
  background:
    "radial-gradient(115% 85% at 50% 0%, color-mix(in oklch, var(--card) 92%, var(--primary) 8%) 0%, var(--card) 66%, color-mix(in oklch, var(--muted) 52%, var(--card) 48%) 100%)",
  boxShadow:
    "inset 0 1px 0 color-mix(in oklch, var(--foreground) 12%, transparent)",
};

const STUDIO_PRIMARY_HERO_CARD_STYLE: React.CSSProperties = {
  background:
    "radial-gradient(115% 95% at 88% 12%, color-mix(in oklch, var(--primary) 24%, var(--card) 76%) 0%, color-mix(in oklch, var(--card) 92%, var(--primary) 8%) 58%, var(--card) 100%)",
  boxShadow:
    "inset 0 1px 0 color-mix(in oklch, var(--foreground) 13%, transparent)",
};

const STUDIO_ACCENT_CARD_STYLE: React.CSSProperties = {
  backgroundColor: "var(--primary)",
  backgroundImage:
    "radial-gradient(115% 90% at 85% 0%, color-mix(in oklch, var(--primary-foreground) 18%, transparent), transparent 62%)",
  boxShadow:
    "inset 0 1px 0 color-mix(in oklch, var(--primary-foreground) 32%, transparent)",
};

function TypewriterCycle({
  phrases,
  className = "",
}: {
  phrases: readonly string[];
  className?: string;
}) {
  const [phraseIdx, setPhraseIdx] = React.useState(0);
  const [charCount, setCharCount] = React.useState(phrases[0]?.length ?? 0);
  const [phase, setPhase] = React.useState<"holding" | "deleting" | "typing">(
    "holding"
  );
  const [reducedMotion, setReducedMotion] = React.useState(false);

  React.useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPreference = () => setReducedMotion(mq.matches);
    syncPreference();
    mq.addEventListener?.("change", syncPreference);
    return () => mq.removeEventListener?.("change", syncPreference);
  }, []);

  React.useEffect(() => {
    if (reducedMotion || phrases.length === 0) return;

    const currentPhrase = phrases[phraseIdx % phrases.length] ?? "";
    let delayMs = 56;

    if (phase === "holding") {
      delayMs = 2100;
    } else if (phase === "deleting") {
      delayMs = charCount > 0 ? 30 : 240;
    } else if (phase === "typing") {
      delayMs = charCount < currentPhrase.length ? 56 : 1950;
    }

    const timer = window.setTimeout(() => {
      if (phase === "holding") {
        setPhase("deleting");
        return;
      }

      if (phase === "deleting") {
        if (charCount > 0) {
          setCharCount((prev) => prev - 1);
        } else {
          setPhraseIdx((prev) => (prev + 1) % phrases.length);
          setPhase("typing");
        }
        return;
      }

      if (charCount < currentPhrase.length) {
        setCharCount((prev) => prev + 1);
      } else {
        setPhase("holding");
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [charCount, phase, phraseIdx, phrases, reducedMotion]);

  const activePhrase = phrases[phraseIdx % phrases.length] ?? "";
  const visibleText = reducedMotion
    ? phrases[0] ?? ""
    : activePhrase.slice(0, charCount);

  return (
    <span className={className} aria-label={activePhrase}>
      <span>{visibleText}</span>
      {!reducedMotion && (
        <span
          aria-hidden="true"
          className="ml-0.5 inline-block h-[0.86em] w-[3px] translate-y-[0.06em] rounded-full bg-primary align-baseline animate-pulse motion-reduce:hidden"
        />
      )}
    </span>
  );
}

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
    <div className="relative w-full min-w-0">
      {/* Subtle Ambient Studio Halo behind the Stage */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-6 -bottom-6 -top-8 -z-10 rounded-[2.5rem] opacity-90 blur-2xl"
        style={{
          background:
            "radial-gradient(ellipse 76% 68% at 54% 46%, color-mix(in oklch, var(--primary) 22%, transparent), color-mix(in oklch, var(--foreground) 7%, transparent) 50%, transparent 78%)",
        }}
      />

      {/* Role Switcher Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
          <span className="size-1.5 rounded-full bg-emerald-500" />
          Live Role Preview
        </span>

        <div
          role="tablist"
          aria-label="Preview role scenario"
          className="inline-flex items-center gap-1 rounded-lg border border-border/75 bg-card/70 p-1 backdrop-blur-sm"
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

      {/* Overlapping Two-Layer Stage: Live Job Posting (Back) + White-Paper Resume (Front) */}
      <div className="relative w-full min-w-0">
        {/* Back Sheet: Studio-Elevated Live Job Posting */}
        <div
          style={STUDIO_PANEL_STYLE}
          className="w-full rounded-2xl border border-border/80 p-5 shadow-[0_20px_52px_-22px_rgba(15,23,42,0.14)] ring-1 ring-inset ring-foreground/[0.08] dark:shadow-[0_28px_68px_-22px_rgba(0,0,0,0.68)] sm:w-[90%] sm:p-6 sm:pb-20"
        >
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
                  className="mt-1.5 size-1 shrink-0 rounded-full bg-primary/70"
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
          <div className="rounded-xl border border-neutral-200/90 bg-white p-5 text-neutral-900 shadow-[0_24px_60px_-14px_rgba(15,23,42,0.28)] dark:shadow-[0_32px_76px_-14px_rgba(0,0,0,0.75)] sm:p-6">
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
  const [rewriteProvider, setRewriteProvider] = React.useState<
    "gemini" | "groq"
  >("gemini");
  const current = WORKFLOW_CHAPTERS[activeIdx] ?? WORKFLOW_CHAPTERS[0];

  return (
    <div
      style={STUDIO_ELEVATED_SLATE_STYLE}
      className="relative overflow-hidden rounded-3xl border border-border/85 shadow-[0_24px_58px_-22px_rgba(15,23,42,0.16)] ring-1 ring-inset ring-foreground/[0.1] dark:shadow-[0_34px_80px_-24px_rgba(0,0,0,0.72)]"
    >
      {/* Overhead Radial Studio Spotlight inside Canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-44"
        style={{
          background:
            "radial-gradient(ellipse 80% 90% at 50% -15%, color-mix(in oklch, var(--primary) 18%, transparent), transparent 75%)",
        }}
      />

      {/* Minimal Architectural Header */}
      <div className="relative flex items-center justify-between gap-3 border-b border-border/70 bg-background/35 px-5 py-3.5 backdrop-blur-sm">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex h-6 shrink-0 items-center justify-center rounded-md bg-primary/15 px-2 font-mono text-[11px] font-bold text-primary ring-1 ring-inset ring-primary/30 tabular-nums">
            {current.coord}
          </span>
          <span className="truncate text-sm font-semibold text-foreground">
            {current.title}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
          {WORKFLOW_CHAPTERS.map((ch, i) => (
            <span
              key={ch.step}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === activeIdx ? "w-7 bg-primary" : "w-1.5 bg-border"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Stacked Cross-Fade Stage Panels */}
      <div className="relative grid">
        {/* Stage 01: Animated Feed Radar + Sculpted Source Cards */}
        <div
          aria-hidden={activeIdx !== 0}
          className={`col-start-1 row-start-1 p-5 transition-all duration-500 sm:p-6 ${
            activeIdx === 0
              ? "pointer-events-auto translate-y-0 opacity-100"
              : "pointer-events-none translate-y-3 opacity-0"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/75 bg-background/55 px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="relative flex size-9 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
                <Activity className="size-4" />
                <span className="absolute -right-0.5 -top-0.5 flex size-2.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75 motion-reduce:hidden" />
                  <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500 ring-2 ring-card" />
                </span>
              </div>
              <div>
                <div className="font-mono text-xs font-semibold text-foreground">
                  GET /api/jobs?q=typescript
                </div>
                <div className="font-mono text-[11px] text-muted-foreground">
                  Concurrent Tokio fan-out · 8s budget
                </div>
              </div>
            </div>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              5 Feeds Active
            </span>
          </div>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {LIVE_FEED_PREVIEW.map((feed, idx) => (
              <div
                key={feed.name}
                className={`flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/50 px-3.5 py-2.5 ring-1 ring-inset ring-foreground/[0.04] ${
                  idx === 4 ? "sm:col-span-2" : ""
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="size-2 shrink-0 rounded-full bg-emerald-500" />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-foreground">
                      {feed.name}
                    </div>
                    <div className="truncate font-mono text-[11px] text-muted-foreground">
                      {feed.domain}
                    </div>
                  </div>
                </div>
                <div className="shrink-0 text-right font-mono text-xs tabular-nums">
                  <div className="font-semibold text-foreground">
                    {feed.count}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {feed.latency}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/35 px-4 py-2.5 text-xs text-muted-foreground">
            <span>HTML stripped cleanly · SQLite cache ready</span>
            <span className="inline-flex items-center gap-1.5 font-mono text-primary">
              <ExternalLink className="size-3.5" />
              Direct https:// apply links
            </span>
          </div>
        </div>

        {/* Stage 02: Dual-Gauge PDF Inspection Studio */}
        <div
          aria-hidden={activeIdx !== 1}
          className={`col-start-1 row-start-1 p-5 transition-all duration-500 sm:p-6 ${
            activeIdx === 1
              ? "pointer-events-auto translate-y-0 opacity-100"
              : "pointer-events-none translate-y-3 opacity-0"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/75 bg-background/55 px-4 py-3 text-xs">
            <div className="flex items-center gap-2.5">
              <div className="flex size-8 items-center justify-center rounded-lg bg-primary/12 text-primary">
                <FileText className="size-4" />
              </div>
              <div>
                <div className="font-medium text-foreground">
                  candidate_resume_2026.pdf
                </div>
                <div className="font-mono text-[11px] text-muted-foreground">
                  412 KB · Multimodal PDF Parse
                </div>
              </div>
            </div>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              Parsed Cleanly
            </span>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="flex items-center gap-4 rounded-2xl border border-border/75 bg-background/55 p-4 ring-1 ring-inset ring-foreground/[0.04]">
              <ScoreRing score={94} label="Overall Resume Craft" size={76} />
              <div className="min-w-0">
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  Gauge 01
                </div>
                <div className="mt-0.5 text-sm font-semibold text-foreground">
                  Resume Craft
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Clean hierarchy &amp; measurable impact
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 rounded-2xl border border-border/75 bg-background/55 p-4 ring-1 ring-inset ring-foreground/[0.04]">
              <ScoreRing score={89} label="Target Job Match" size={76} />
              <div className="min-w-0">
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  Gauge 02
                </div>
                <div className="mt-0.5 text-sm font-semibold text-foreground">
                  Job Match %
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Direct overlap with JD requirements
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-border/70 bg-background/45 p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono uppercase tracking-wider text-muted-foreground">
                Verified Keyword Matrix
              </span>
              <span className="font-mono text-muted-foreground">
                5 matched · 2 gaps flagged
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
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

        {/* Stage 03: Interactive Gemini / Groq Bullet Diff Studio */}
        <div
          aria-hidden={activeIdx !== 2}
          className={`col-start-1 row-start-1 p-5 transition-all duration-500 sm:p-6 ${
            activeIdx === 2
              ? "pointer-events-auto translate-y-0 opacity-100"
              : "pointer-events-none translate-y-3 opacity-0"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 rounded-xl border border-border/75 bg-background/65 p-1">
              <button
                type="button"
                tabIndex={activeIdx === 2 ? undefined : -1}
                onClick={() => setRewriteProvider("gemini")}
                className={`rounded-lg px-3 py-1 font-mono text-xs transition-colors ${
                  rewriteProvider === "gemini"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Gemini 3.8 Flash
              </button>
              <button
                type="button"
                tabIndex={activeIdx === 2 ? undefined : -1}
                onClick={() => setRewriteProvider("groq")}
                className={`rounded-lg px-3 py-1 font-mono text-xs transition-colors ${
                  rewriteProvider === "groq"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Groq Qwen 3.8 27B
              </button>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="size-3.5" />
              Strict Factual Lock
            </span>
          </div>

          <div className="mt-4 space-y-3.5">
            <div className="rounded-2xl border border-border/70 bg-background/50 p-4">
              <div className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                Before · Source Resume Bullet
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Led checkout service refactor from REST to typed RPC endpoints;
                cut p95 latency from 420ms to 190ms.
              </p>
            </div>

            <div
              className="rounded-2xl border border-primary/40 p-4 ring-1 ring-inset ring-primary/15"
              style={{
                background:
                  "linear-gradient(180deg, color-mix(in oklch, var(--primary) 10%, var(--background) 90%), color-mix(in oklch, var(--primary) 5%, var(--background) 95%))",
              }}
            >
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

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/35 px-4 py-2.5 text-xs text-muted-foreground">
            <span>Employers, titles &amp; dates locked to source CV</span>
            <span className="inline-flex items-center gap-1.5 font-mono text-foreground">
              <FileCheck2 className="size-3.5 text-primary" />
              Paired cover letter ready
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const router = useRouter();
  const { settings, user, logout, health } = useJobPilot();
  const [query, setQuery] = React.useState("");
  const [closingQuery, setClosingQuery] = React.useState("");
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

  const handleClosingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = closingQuery.trim();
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

  return (
    <div className="relative min-h-screen w-full overflow-x-clip bg-background text-foreground">
      {/* Multi-Layered Atmospheric Studio Lighting & Architectural Gridlines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {/* Overhead Studio Canopy Spotlight */}
        <div
          className="absolute inset-x-0 top-0 h-[920px]"
          style={{
            background:
              "radial-gradient(ellipse 76% 52% at 50% -6%, color-mix(in oklch, var(--primary) 17%, transparent), color-mix(in oklch, var(--foreground) 6%, transparent) 44%, transparent 76%)",
          }}
        />
        {/* Mid-Page Slate & Primary Studio Washes (eliminates flat black depth) */}
        <div
          className="absolute inset-x-0 top-[24%] h-[1100px]"
          style={{
            background:
              "radial-gradient(ellipse 70% 48% at 14% 40%, color-mix(in oklch, var(--foreground) 5%, transparent), transparent 72%), radial-gradient(ellipse 68% 50% at 86% 65%, color-mix(in oklch, var(--primary) 12%, transparent), transparent 74%)",
          }}
        />
        {/* Lower Studio Floor Wash */}
        <div
          className="absolute inset-x-0 bottom-0 h-[920px]"
          style={{
            background:
              "radial-gradient(ellipse 74% 56% at 72% 85%, color-mix(in oklch, var(--primary) 14%, transparent), color-mix(in oklch, var(--foreground) 4.5%, transparent) 48%, transparent 78%)",
          }}
        />
        {/* Faint Fine Architectural Gridlines */}
        <div
          className="absolute inset-0 opacity-75"
          style={{
            backgroundImage:
              "linear-gradient(to right, color-mix(in oklch, var(--foreground) 4.5%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklch, var(--foreground) 4.5%, transparent) 1px, transparent 1px)",
            backgroundSize: "72px 72px",
            maskImage:
              "radial-gradient(ellipse 88% 75% at 50% 20%, black 20%, transparent 86%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 88% 75% at 50% 20%, black 20%, transparent 86%)",
          }}
        />
      </div>

      <ScrollProgressBar />

      {/* Clean Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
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
              href="#overview"
              className="whitespace-nowrap text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Overview
            </a>
            <a
              href="#workflow"
              className="whitespace-nowrap text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Workflow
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

      <main className="relative z-10">
        {/* Section 1: Above-the-Fold Split Hero with Typewriter Effect & Studio Halo */}
        <section className="mx-auto w-full max-w-7xl px-4 pb-16 pt-8 sm:px-6 sm:pb-20 sm:pt-12 lg:px-8 lg:pb-24 lg:pt-14">
          <div className="flex flex-col gap-12 lg:grid lg:grid-cols-2 lg:items-center lg:gap-16">
            {/* Left Column: Editorial Copy + Typewriter + Search */}
            <div className="w-full min-w-0">
              <div className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-card/65 px-3 py-1 backdrop-blur-sm">
                <span className="size-1.5 rounded-full bg-primary" />
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  Live Job Aggregator · ATS Resume Studio
                </span>
              </div>

              <h1 className="mt-5 font-heading text-4xl font-bold leading-[1.06] tracking-[-0.035em] text-foreground sm:text-5xl lg:text-[3.35rem] xl:text-[3.75rem]">
                One place for live jobs and{" "}
                <span className="block min-h-[2.2em] text-primary sm:min-h-[1.15em] lg:min-h-[2.2em]">
                  <TypewriterCycle phrases={HERO_TYPEWRITER_PHRASES} />
                </span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Search verified openings across 5 live job feeds and audit any
                PDF against real requirements. Export clean single-column ATS
                resumes without fabricating experience.
              </p>

              {/* Interactive Job Search Form */}
              <form
                onSubmit={handleSearchSubmit}
                style={STUDIO_PANEL_STYLE}
                className="mt-7 flex w-full max-w-xl flex-col gap-2 rounded-2xl border border-border/85 p-1.5 shadow-[0_14px_38px_-18px_rgba(15,23,42,0.12)] ring-1 ring-inset ring-foreground/[0.06] focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/20 dark:shadow-[0_22px_54px_-18px_rgba(0,0,0,0.65)] sm:flex-row sm:items-center"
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
                  className="h-10 shrink-0 rounded-xl px-5 text-sm font-semibold"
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
                    className="rounded-lg border border-border/70 bg-card/75 px-3 py-1 font-medium text-foreground/85 transition-colors hover:border-primary/45 hover:bg-muted hover:text-foreground"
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

        {/* Section 2: BloomFi-Style Split Editorial Header + Asymmetric 3-Card Bento Trio */}
        <section
          id="overview"
          className="scroll-mt-20 border-t border-border/60 py-20 lg:py-28"
        >
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal direction="up">
              <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
                <div className="max-w-xl">
                  <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
                    Job Pilot Architecture
                  </p>
                  <h2 className="mt-3 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                    What is Job Pilot?
                  </h2>
                  <div className="mt-5">
                    <Button
                      size="lg"
                      nativeButton={false}
                      render={<Link href="/jobs" />}
                      className="h-10 rounded-full px-5 text-sm font-semibold shadow-sm"
                    >
                      Explore Live Jobs
                      <ArrowRight className="size-4" />
                    </Button>
                  </div>
                </div>

                <p className="max-w-md text-base leading-relaxed text-muted-foreground sm:text-[17px]">
                  A verifiable career workspace built to replace stale job
                  scrapers and hallucinated AI rewrites. Search live boards,
                  score any PDF cleanly, and export honest ATS resumes.
                </p>
              </div>
            </ScrollReveal>

            {/* Asymmetric 3-Card Bento Trio: [1.65fr | 1fr | 1fr] */}
            <div className="mt-12 grid gap-5 lg:grid-cols-[1.65fr_1fr_1fr]">
              {/* Card 1: Wide Hero Bento Card (1.65fr) */}
              <ScrollReveal direction="up" delay={40} className="h-full">
                <div
                  style={STUDIO_PRIMARY_HERO_CARD_STYLE}
                  className="relative flex h-full min-h-[320px] flex-col justify-between overflow-hidden rounded-3xl border border-border/85 p-7 shadow-[0_20px_54px_-22px_rgba(15,23,42,0.15)] ring-1 ring-inset ring-foreground/[0.1] dark:shadow-[0_32px_72px_-22px_rgba(0,0,0,0.7)] sm:p-8"
                >
                  {/* Visual Spotlight Layer */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-14 -top-14 size-64 rounded-full blur-2xl"
                    style={{
                      background:
                        "radial-gradient(circle, color-mix(in oklch, var(--primary) 28%, transparent), transparent 70%)",
                    }}
                  />

                  <div className="relative space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-mono text-[11px] font-medium text-primary">
                        <span className="size-1.5 rounded-full bg-emerald-500" />
                        Concurrent Rust Scraping
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        8s upstream budget · SQLite fallback
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {AGGREGATED_FEEDS.map((feed) => (
                        <div
                          key={feed}
                          className="flex items-center justify-between rounded-xl border border-border/75 bg-background/60 px-3 py-2 backdrop-blur-sm"
                        >
                          <span className="text-xs font-semibold text-foreground">
                            {feed}
                          </span>
                          <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                            https://
                          </span>
                        </div>
                      ))}
                      <div className="flex items-center justify-center rounded-xl border border-dashed border-primary/35 bg-primary/5 px-3 py-2 font-mono text-[11px] font-medium text-primary">
                        0 Ghost Links
                      </div>
                    </div>
                  </div>

                  <div className="relative mt-8">
                    <h3 className="font-heading text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                      Five live boards, always fresh
                    </h3>
                    <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                      Concurrent Remotive, Arbeitnow, Jobicy, Himalayas, and
                      RemoteOK aggregation with direct https:// source
                      verification and clean plain-text parsing.
                    </p>
                  </div>
                </div>
              </ScrollReveal>

              {/* Card 2: Elevated Slate Bento Card (1fr) */}
              <ScrollReveal direction="up" delay={120} className="h-full">
                <div
                  style={STUDIO_ELEVATED_SLATE_STYLE}
                  className="relative flex h-full min-h-[320px] flex-col justify-between overflow-hidden rounded-3xl border border-border/85 p-7 shadow-[0_20px_54px_-22px_rgba(15,23,42,0.14)] ring-1 ring-inset ring-foreground/[0.09] dark:shadow-[0_32px_72px_-22px_rgba(0,0,0,0.68)] sm:p-8"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                        Multimodal Audit
                      </span>
                      <span className="rounded-md border border-border/70 bg-background/60 px-2 py-0.5 font-mono text-[10px] text-foreground">
                        PDF · 8 MB
                      </span>
                    </div>

                    <div className="space-y-3 rounded-2xl border border-border/70 bg-background/55 p-4">
                      <div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-foreground">
                            Resume Craft
                          </span>
                          <span className="font-mono font-bold tabular-nums text-foreground">
                            94 / 100
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                          <div className="h-full w-[94%] rounded-full bg-emerald-500" />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-foreground">
                            Job Match %
                          </span>
                          <span className="font-mono font-bold tabular-nums text-primary">
                            89%
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                          <div className="h-full w-[89%] rounded-full bg-primary" />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-8">
                    <h3 className="font-heading text-xl font-bold tracking-tight text-foreground">
                      Dual-Gauge PDF Scoring
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      Overall resume craft and target job match % cleanly
                      surfaced apart—plus exact missing keywords without noise.
                    </p>
                  </div>
                </div>
              </ScrollReveal>

              {/* Card 3: Deep Primary/Accent Bento Card (1fr) */}
              <ScrollReveal direction="up" delay={200} className="h-full">
                <div
                  style={STUDIO_ACCENT_CARD_STYLE}
                  className="relative flex h-full min-h-[320px] flex-col justify-between overflow-hidden rounded-3xl border border-primary/40 p-7 text-primary-foreground shadow-[0_22px_58px_-18px_color-mix(in_oklch,var(--primary)_45%,transparent)] ring-1 ring-inset ring-primary-foreground/20 sm:p-8"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className="flex size-11 items-center justify-center rounded-2xl border"
                      style={{
                        borderColor:
                          "color-mix(in oklch, var(--primary-foreground) 25%, transparent)",
                        backgroundColor:
                          "color-mix(in oklch, var(--primary-foreground) 12%, transparent)",
                      }}
                    >
                      <ShieldCheck className="size-5" />
                    </div>
                    <span
                      className="rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider"
                      style={{
                        borderColor:
                          "color-mix(in oklch, var(--primary-foreground) 28%, transparent)",
                        backgroundColor:
                          "color-mix(in oklch, var(--primary-foreground) 10%, transparent)",
                      }}
                    >
                      10/min Cap Safe
                    </span>
                  </div>

                  <div className="my-5 space-y-2">
                    <div
                      className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 font-mono text-xs"
                      style={{
                        borderColor:
                          "color-mix(in oklch, var(--primary-foreground) 22%, transparent)",
                        backgroundColor:
                          "color-mix(in oklch, var(--primary-foreground) 10%, transparent)",
                      }}
                    >
                      <CheckCircle2 className="size-3.5 shrink-0" />
                      <span>Gemini 3.8 &amp; Groq Qwen 3.8</span>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-heading text-xl font-bold tracking-tight">
                      Zero fabricated claims
                    </h3>
                    <p
                      className="mt-2 text-sm leading-relaxed"
                      style={{
                        color:
                          "color-mix(in oklch, var(--primary-foreground) 86%, transparent)",
                      }}
                    >
                      Strict Gemini &amp; Groq grounding on free-tier caps.
                      Employers, titles, dates, and numbers stay locked.
                    </p>
                  </div>
                </div>
              </ScrollReveal>
            </div>

            {/* Quiet Monochrome Horizontal Source Strip */}
            <div className="mt-10 flex flex-col gap-4 border-y border-border/60 py-5 sm:flex-row sm:items-center sm:justify-between">
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                Aggregated live from verified feeds
              </span>
              <ul className="flex flex-wrap items-center gap-x-7 gap-y-2">
                {AGGREGATED_FEEDS.map((source) => (
                  <li
                    key={source}
                    className="inline-flex items-center gap-2 font-heading text-sm font-semibold tracking-tight text-foreground/65 transition-colors hover:text-foreground"
                  >
                    <span
                      aria-hidden="true"
                      className="size-1 rounded-full bg-muted-foreground/60"
                    />
                    {source}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Section 3: Studio-Lit Numbered Architectural Showcase (.01, .02, .03) + 3-Card Elevated Triptych */}
        <section id="workflow" className="scroll-mt-20 py-20 lg:py-28">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal direction="up">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-2xl">
                  <div className="inline-flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
                    <span>.01 — .03</span>
                    <span aria-hidden="true" className="text-border">
                      /
                    </span>
                    <span>Workflow In Action</span>
                  </div>
                  <h2 className="mt-3 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                    Sculpted workflow from live board to grounded resume.
                  </h2>
                </div>
                <p className="max-w-md text-base leading-relaxed text-muted-foreground">
                  Inspect real posting URLs, audit any PDF against target
                  requirements, and tailor bullets cleanly without guesswork.
                </p>
              </div>
            </ScrollReveal>

            {/* BloomFi "In Action" Interactive Split + Elevated Studio Canvas */}
            <div
              ref={workflowTrackRef}
              className="mt-14 flex flex-col gap-10 lg:flex-row lg:items-start lg:gap-14"
            >
              {/* Left Column: Architectural Numbered Chapters (.01, .02, .03) */}
              <div className="relative w-full min-w-0 pl-8 sm:pl-10 lg:w-[44%] lg:shrink-0">
                <div
                  aria-hidden="true"
                  className="absolute bottom-6 left-3 top-6 w-[2px] bg-border/70 sm:left-3.5"
                >
                  <div
                    ref={workflowRailFillRef}
                    className="h-full w-full origin-top bg-primary"
                    style={{ transform: "scaleY(0)", willChange: "transform" }}
                  />
                </div>

                <div className="divide-y divide-border/55">
                  {WORKFLOW_CHAPTERS.map((chapter, idx) => {
                    const isActive = idx === activeChapterIdx;
                    const isPast = idx < activeChapterIdx;

                    return (
                      <div
                        key={chapter.step}
                        className="relative py-8 first:pt-2 last:pb-2 lg:py-11"
                      >
                        <span
                          aria-hidden="true"
                          className={`absolute -left-8 flex size-6 items-center justify-center rounded-full border font-mono text-[10px] font-bold transition-all sm:-left-10 ${
                            idx === 0 ? "top-2" : "top-8 lg:top-11"
                          } ${
                            isActive
                              ? "border-primary bg-primary text-primary-foreground ring-4 ring-primary/20"
                              : isPast
                                ? "border-primary/60 bg-primary/15 text-primary"
                                : "border-border bg-card text-muted-foreground"
                          }`}
                        >
                          {chapter.coord}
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
                              {chapter.coord} · {chapter.eyebrow}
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

                        {/* Stacked Studio Canvas on Mobile / Tablet */}
                        <div className="mt-6 lg:hidden">
                          <WorkflowStageCanvas activeIdx={idx} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column (Desktop): Pinned Sticky Studio Showcase Canvas */}
              <div className="hidden w-full min-w-0 lg:sticky lg:top-24 lg:block lg:flex-1 lg:self-start">
                <WorkflowStageCanvas activeIdx={activeChapterIdx} />
              </div>
            </div>

            {/* 3-Card Elevated Triptych Showcase (Image 5 Gallery Inspiration) */}
            <div className="mt-20 border-t border-border/60 pt-16 lg:mt-24 lg:pt-20">
              <ScrollReveal direction="up">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                  <div>
                    <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
                      Studio Gallery
                    </p>
                    <h3 className="mt-2 font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                      Three focused surfaces, zero cluttered forms.
                    </h3>
                  </div>
                  <Link
                    href="/applied"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline underline-offset-4"
                  >
                    Open Applied Pipeline
                    <ArrowRight className="size-4" />
                  </Link>
                </div>
              </ScrollReveal>

              <div className="mt-10 grid gap-6 md:grid-cols-3 lg:gap-7">
                {/* Panel 1: Live Source Links */}
                <ScrollParallax axis="y" from={8} to={-8}>
                  <Link
                    href="/jobs"
                    style={STUDIO_PANEL_STYLE}
                    className="group flex h-full flex-col justify-between rounded-3xl border border-border/85 p-6 shadow-[0_18px_48px_-22px_rgba(15,23,42,0.14)] ring-1 ring-inset ring-foreground/[0.08] transition-all duration-300 hover:-translate-y-1 hover:border-primary/45 dark:shadow-[0_28px_64px_-22px_rgba(0,0,0,0.65)]"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                          01 · Live Source Links
                        </span>
                        <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
                      </div>

                      <div className="mt-5 rounded-2xl border border-border/75 bg-background/60 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                            <ExternalLink className="size-2.5" />
                            remotive.com
                          </span>
                          <span className="font-mono text-[10px] text-muted-foreground">
                            28m ago
                          </span>
                        </div>
                        <div className="mt-3 font-heading text-sm font-bold text-foreground">
                          Staff Frontend Engineer
                        </div>
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          Linear Systems · Remote · $185k–$220k
                        </div>
                        <div className="mt-3 border-t border-border/60 pt-2.5 font-mono text-[10px] text-primary">
                          Direct apply URL verified · 0 redirects
                        </div>
                      </div>
                    </div>

                    <div className="mt-6">
                      <h4 className="font-heading text-lg font-bold tracking-tight text-foreground group-hover:text-primary">
                        Verified Live Postings
                      </h4>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                        Clean plain-text descriptions sorted newest-first with
                        direct company apply targets.
                      </p>
                    </div>
                  </Link>
                </ScrollParallax>

                {/* Panel 2: PDF Fit Audit */}
                <ScrollParallax axis="y" from={0} to={0}>
                  <Link
                    href="/ats-scanner"
                    style={STUDIO_ELEVATED_SLATE_STYLE}
                    className="group flex h-full flex-col justify-between rounded-3xl border border-border/85 p-6 shadow-[0_18px_48px_-22px_rgba(15,23,42,0.14)] ring-1 ring-inset ring-foreground/[0.1] transition-all duration-300 hover:-translate-y-1 hover:border-primary/45 dark:shadow-[0_28px_64px_-22px_rgba(0,0,0,0.65)]"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                          02 · PDF Fit Audit
                        </span>
                        <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
                      </div>

                      <div className="mt-5 rounded-2xl border border-border/75 bg-background/60 p-4">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] font-medium text-foreground">
                            resume_2026.pdf
                          </span>
                          <span className="font-mono text-[10px] text-muted-foreground">
                            Multimodal
                          </span>
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-2.5">
                          <div className="rounded-xl border border-border/65 bg-card/80 p-2.5 text-center">
                            <div className="font-heading text-xl font-bold tabular-nums text-foreground">
                              94
                            </div>
                            <div className="font-mono text-[10px] text-muted-foreground">
                              Craft Score
                            </div>
                          </div>
                          <div className="rounded-xl border border-primary/35 bg-primary/10 p-2.5 text-center">
                            <div className="font-heading text-xl font-bold tabular-nums text-primary">
                              89%
                            </div>
                            <div className="font-mono text-[10px] text-primary">
                              Role Match
                            </div>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          <span className="rounded bg-emerald-500/12 px-2 py-0.5 font-mono text-[10px] text-emerald-600 dark:text-emerald-300">
                            +TypeScript
                          </span>
                          <span className="rounded bg-amber-500/12 px-2 py-0.5 font-mono text-[10px] text-amber-600 dark:text-amber-300">
                            Gap: K8s
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6">
                      <h4 className="font-heading text-lg font-bold tracking-tight text-foreground group-hover:text-primary">
                        Dual-Score Gap Inspection
                      </h4>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                        Upload PDF or image resumes up to 8 MB to see missing
                        keywords before applying.
                      </p>
                    </div>
                  </Link>
                </ScrollParallax>

                {/* Panel 3: Application Tracker -> /applied */}
                <ScrollParallax axis="y" from={14} to={-14}>
                  <Link
                    href="/applied"
                    style={STUDIO_PANEL_STYLE}
                    className="group flex h-full flex-col justify-between rounded-3xl border border-border/85 p-6 shadow-[0_18px_48px_-22px_rgba(15,23,42,0.14)] ring-1 ring-inset ring-foreground/[0.08] transition-all duration-300 hover:-translate-y-1 hover:border-primary/45 dark:shadow-[0_28px_64px_-22px_rgba(0,0,0,0.65)]"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                          03 · Application Tracker
                        </span>
                        <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
                      </div>

                      <div className="mt-5 space-y-2 rounded-2xl border border-border/75 bg-background/60 p-4">
                        <div className="flex items-center justify-between rounded-lg border border-border/60 bg-card/85 px-3 py-2">
                          <span className="text-xs font-semibold text-foreground">
                            Linear Systems
                          </span>
                          <span className="rounded-full bg-primary/15 px-2 py-0.5 font-mono text-[10px] font-medium text-primary">
                            Interview
                          </span>
                        </div>
                        <div className="flex items-center justify-between rounded-lg border border-border/60 bg-card/85 px-3 py-2">
                          <span className="text-xs font-semibold text-foreground">
                            FlyScale Cloud
                          </span>
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                            Applied
                          </span>
                        </div>
                        <div className="flex items-center justify-between pt-1 font-mono text-[10px] text-muted-foreground">
                          <span>Tailored CV + Cover Letter</span>
                          <span className="text-foreground">SQLite Sync</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6">
                      <h4 className="font-heading text-lg font-bold tracking-tight text-foreground group-hover:text-primary">
                        Unified Applied Pipeline
                      </h4>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                        Save every tailored resume, cover letter, and source URL
                        directly to your tracker.
                      </p>
                    </div>
                  </Link>
                </ScrollParallax>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Architectural Platform Specs (#platform) */}
        <section
          id="platform"
          className="scroll-mt-20 border-t border-border/60 py-20 lg:py-24"
        >
          <span id="features" className="scroll-mt-20" />
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-12 lg:flex-row lg:items-start lg:gap-16">
              <div className="w-full min-w-0 lg:w-[42%] lg:shrink-0">
                <ScrollReveal direction="up">
                  <div className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
                    <Layers className="size-3.5" />
                    <span>Platform Infrastructure</span>
                  </div>
                  <h2 className="mt-3 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                    Built like developer infrastructure, not an AI wrapper.
                  </h2>
                  <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                    Job Pilot pairs a concurrent Rust Axum and SQLite backend
                    with strictly grounded Gemini and Groq prompts—keeping job
                    sourcing fast, verifiable, and honest.
                  </p>

                  <dl
                    style={STUDIO_PANEL_STYLE}
                    className="mt-8 divide-y divide-border/60 rounded-2xl border border-border/80 px-5 text-sm shadow-[0_16px_44px_-22px_rgba(15,23,42,0.12)] ring-1 ring-inset ring-foreground/[0.06] dark:shadow-[0_24px_56px_-22px_rgba(0,0,0,0.62)]"
                  >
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
                </ScrollReveal>
              </div>

              <div className="w-full min-w-0 lg:flex-1">
                <ScrollReveal direction="up" delay={90}>
                  <div
                    style={STUDIO_PANEL_STYLE}
                    className="divide-y divide-border/60 rounded-3xl border border-border/80 px-6 shadow-[0_18px_48px_-22px_rgba(15,23,42,0.12)] ring-1 ring-inset ring-foreground/[0.08] dark:shadow-[0_28px_64px_-22px_rgba(0,0,0,0.64)] sm:px-8"
                  >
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

        {/* Section 5: TURA-Inspired .04 Studio Closing Section */}
        <section className="border-t border-border/60 py-20 lg:py-28">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
              {/* Left Column: .04 Coordinate + Editorial Copy + Direct Links */}
              <ScrollReveal direction="up">
                <div>
                  <div className="inline-flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
                    <span>.04</span>
                    <span aria-hidden="true" className="text-border">
                      /
                    </span>
                    <span>Free Guest Mode · Optional SQLite Sync</span>
                  </div>

                  <h2 className="mt-4 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                    Stop guessing what recruiters see.
                  </h2>

                  <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                    Search live openings across five verified boards, drop in
                    your PDF resume for dual-gauge scoring, and export a
                    grounded ATS document in under two minutes.
                  </p>

                  <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border/60 pt-6 text-sm font-medium">
                    <Link
                      href="/jobs"
                      className="inline-flex items-center gap-1.5 text-foreground transition-colors hover:text-primary"
                    >
                      <span>Browse Live Jobs</span>
                      <ArrowUpRight className="size-4 text-primary" />
                    </Link>
                    <Link
                      href="/ats-scanner"
                      className="inline-flex items-center gap-1.5 text-foreground transition-colors hover:text-primary"
                    >
                      <span>Run PDF Fit Audit</span>
                      <ArrowUpRight className="size-4 text-primary" />
                    </Link>
                    <Link
                      href="/resume-builder"
                      className="inline-flex items-center gap-1.5 text-foreground transition-colors hover:text-primary"
                    >
                      <span>Open Resume Studio</span>
                      <ArrowUpRight className="size-4 text-primary" />
                    </Link>
                  </div>
                </div>
              </ScrollReveal>

              {/* Right Column: Elevated "Start your search" Interactive Launch Card */}
              <ScrollReveal direction="scale" delay={80}>
                <div
                  style={STUDIO_PRIMARY_HERO_CARD_STYLE}
                  className="relative overflow-hidden rounded-3xl border border-border/85 p-7 shadow-[0_24px_60px_-22px_rgba(15,23,42,0.16)] ring-1 ring-inset ring-foreground/[0.12] dark:shadow-[0_34px_80px_-22px_rgba(0,0,0,0.72)] sm:p-9"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-12 -top-12 size-52 rounded-full blur-2xl"
                    style={{
                      background:
                        "radial-gradient(circle, color-mix(in oklch, var(--primary) 28%, transparent), transparent 72%)",
                    }}
                  />

                  <div className="relative flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/60 px-3 py-1 font-mono text-[11px] font-medium text-foreground">
                      <Sparkles className="size-3.5 text-primary" />
                      Instant Launch
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {health.status === "online"
                        ? "Rust Backend Online"
                        : "Guest Mode Ready"}
                    </span>
                  </div>

                  <h3 className="relative mt-5 font-heading text-2xl font-bold tracking-tight text-foreground">
                    Start your search
                  </h3>
                  <p className="relative mt-1.5 text-sm text-muted-foreground">
                    Jump straight to verified postings or tailor your CV for a
                    target role.
                  </p>

                  <form
                    onSubmit={handleClosingSubmit}
                    className="relative mt-5 flex flex-col gap-2 rounded-xl border border-border/80 bg-background/75 p-1.5 focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/20 sm:flex-row sm:items-center"
                  >
                    <div className="relative min-w-0 flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        type="text"
                        value={closingQuery}
                        onChange={(e) => setClosingQuery(e.target.value)}
                        placeholder="Role or stack (e.g. Rust, React, ML)..."
                        aria-label="Quick role search"
                        className="h-9 border-0 bg-transparent pl-9 text-sm shadow-none focus-visible:ring-0"
                      />
                    </div>
                    <Button
                      type="submit"
                      size="sm"
                      className="h-9 shrink-0 rounded-lg px-4 text-xs font-semibold sm:text-sm"
                    >
                      Search
                      <ArrowRight className="size-3.5" />
                    </Button>
                  </form>

                  <div className="relative mt-4 flex flex-wrap items-center gap-1.5">
                    {QUICK_ROLES.map((item) => (
                      <Link
                        key={`launch-${item.label}`}
                        href={`/jobs?q=${encodeURIComponent(item.query)}`}
                        className="rounded-md border border-border/75 bg-background/60 px-2.5 py-1 font-mono text-[11px] font-medium text-foreground/85 transition-colors hover:border-primary/50 hover:text-primary"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>

                  <div className="relative mt-7 flex flex-wrap items-center gap-3 border-t border-border/60 pt-6">
                    <Button
                      size="lg"
                      nativeButton={false}
                      render={<Link href="/jobs" />}
                      className="h-10 rounded-xl px-5 text-sm font-semibold"
                    >
                      Browse Live Jobs
                      <ArrowRight className="size-4" />
                    </Button>
                    <Button
                      size="lg"
                      variant="outline"
                      nativeButton={false}
                      render={
                        <Link href={user ? "/resume-builder" : "/signup"} />
                      }
                      className="h-10 rounded-xl px-5 text-sm font-semibold"
                    >
                      {user ? "Open Resume Studio" : "Create Account"}
                    </Button>
                  </div>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </section>
      </main>

      {/* Clean 4-Column Grounded Footer */}
      <footer className="relative z-10 border-t border-border/60 bg-card/35 py-14 backdrop-blur-sm">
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
                  <Link
                    href="/salary-insights"
                    className="hover:text-foreground"
                  >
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
                  <a href="#overview" className="hover:text-foreground">
                    Overview
                  </a>
                </li>
                <li>
                  <a href="#workflow" className="hover:text-foreground">
                    Workflow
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
