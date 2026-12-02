"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  CheckCircle2,
  Compass,
  Database,
  ExternalLink,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Globe,
  History,
  Layers,
  LogOut,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserCheck,
  Zap,
} from "lucide-react";

import {
  ScrollProgressBar,
  ScrollReveal,
} from "@/components/scroll-reveal";
import { ThemePicker } from "@/components/theme-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  FALLBACK_PLATFORM_STATS,
  fetchPlatformStats,
} from "@/lib/backend-client";
import { useJobPilot } from "@/lib/job-pilot-store";
import type { PlatformStats } from "@/types/job-pilot";

const QUICK_SEARCH_ROLES = [
  "Senior Frontend Engineer",
  "Rust Backend",
  "AI Engineer",
  "Full-Stack TypeScript",
  "Product Designer",
  "DevOps",
];

const MARQUEE_SOURCES = [
  { name: "Remotive", tag: "Remote Jobs API" },
  { name: "Arbeitnow", tag: "Tech & EU Feed" },
  { name: "Jobicy", tag: "Global Remote" },
  { name: "Himalayas", tag: "Verified Roles" },
  { name: "RemoteOK", tag: "Live Stream" },
  { name: "Gemini AI", tag: "Multimodal PDF" },
  { name: "Groq", tag: "Ultra-Fast Inference" },
];

type PreviewScenario = {
  id: string;
  tabLabel: string;
  role: string;
  company: string;
  source: string;
  postedAgo: string;
  matchScore: number;
  qualityScore: number;
  verdict: string;
  matchedSkills: string[];
  missingSkill: string;
  templateName: string;
  templateScore: string;
};

const PREVIEW_SCENARIOS: PreviewScenario[] = [
  {
    id: "frontend",
    tabLabel: "Frontend",
    role: "Staff Frontend Engineer",
    company: "Linear Systems",
    source: "Remotive · Verified",
    postedAgo: "2h ago",
    matchScore: 94,
    qualityScore: 96,
    verdict: "Strong Fit",
    matchedSkills: ["TypeScript", "React 19", "Next.js", "Design Systems", "Web Performance"],
    missingSkill: "GraphQL Federation",
    templateName: "Modern Tech Minimal",
    templateScore: "98/100 ATS",
  },
  {
    id: "rust",
    tabLabel: "Rust API",
    role: "Senior Rust Backend Engineer",
    company: "FlyScale Cloud",
    source: "Himalayas · Verified",
    postedAgo: "45m ago",
    matchScore: 91,
    qualityScore: 95,
    verdict: "Strong Fit",
    matchedSkills: ["Rust", "Axum", "Tokio", "SQLite", "Distributed Tracing"],
    missingSkill: "eBPF Telemetry",
    templateName: "FAANG Single-Column",
    templateScore: "99/100 ATS",
  },
  {
    id: "ai",
    tabLabel: "AI Engineer",
    role: "Applied AI Systems Engineer",
    company: "Synthetix Labs",
    source: "RemoteOK · Verified",
    postedAgo: "1h ago",
    matchScore: 96,
    qualityScore: 97,
    verdict: "Strong Fit",
    matchedSkills: ["LLM Evals", "Gemini API", "Python", "TypeScript", "RAG Pipelines"],
    missingSkill: "Triton Inference",
    templateName: "Data & ML Specialist",
    templateScore: "97/100 ATS",
  },
];

const BENTO_FEATURES = [
  {
    id: "scraper",
    icon: Globe,
    badge: "5 Live Feeds + SQLite Cache",
    title: "Live Multi-Source Scraping with Verify Links",
    description:
      "Concurrently pulls fresh openings from Remotive, Arbeitnow, Jobicy, Himalayas, and RemoteOK—sorted newest-first with real https:// Apply links and zero dead listings.",
    href: "/jobs",
    cta: "Explore Live Jobs",
    span: "lg:col-span-7",
    highlights: ["Remotive", "Arbeitnow", "Jobicy", "Himalayas", "RemoteOK"],
  },
  {
    id: "scoring",
    icon: Sparkles,
    badge: "Gemini 3.8 & Groq Qwen",
    title: "Any-PDF Multimodal Scoring",
    description:
      "Drop in any PDF resume—even multi-column or scanned—to get dual Resume Quality and Job Match gauges, grounded skill gaps, and tailored cover letters.",
    href: "/jobs",
    cta: "Score Your Resume",
    span: "lg:col-span-5",
    highlights: ["Dual 0–100 Gauges", "Zero Hallucinations", "Cover Letter Draft"],
  },
  {
    id: "templates",
    icon: FileSpreadsheet,
    badge: "94–99 / 100 ATS Ready",
    title: "10 High-Score ATS Templates",
    description:
      "Switch cleanly between Classic Chronological, FAANG Single-Column, Modern Tech, Executive, Startup Founding, Data & ML, and Academic CV—parser-safe and print-ready.",
    href: "/resume-builder",
    cta: "Browse All 10 Templates",
    span: "lg:col-span-5",
    highlights: ["Single-Column Safe", "Instant PDF Export", "JD Keyword Tuning"],
  },
  {
    id: "pipeline",
    icon: BriefcaseBusiness,
    badge: "Unified SQLite History",
    title: "Unified Pipeline & SQLite History",
    description:
      "Every tailored resume, cover letter, and AI run is persisted locally and synced to your Rust + SQLite backend. Track status across Applied, Interview, Offer, and Rejected.",
    href: "/applied",
    cta: "Open Application Tracker",
    span: "lg:col-span-7",
    highlights: ["Applied → Interview → Offer", "1-Click Re-open Runs", "Saved Source URLs"],
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    shortTitle: "Search",
    title: "Search Live Verified Openings",
    subtitle: "Fresh roles from 5 feeds, newest first",
    description:
      "Query across Remotive, Arbeitnow, Jobicy, Himalayas, and RemoteOK in one workspace. Filter by Remote, Hybrid, or On-site and inspect the original posting URL before you invest time.",
    bullets: [
      "Real-time HTML-stripped readable job descriptions",
      "Direct Verify Original Posting link on every job card",
      "Automatic SQLite caching for instant offline fallback",
    ],
    href: "/jobs",
    cta: "Search Live Jobs",
    previewTitle: "Senior Full-Stack Engineer · Remote",
    previewMeta: "Posted 18m ago · Himalayas · https://himalayas.app/...",
    previewBadge: "Freshness Verified",
  },
  {
    step: "02",
    shortTitle: "Score",
    title: "Score Any PDF Against the JD",
    subtitle: "Grounded Gemini & Groq multimodal analysis",
    description:
      "Upload your existing PDF resume or paste plain text. Our AI scores both overall Resume Quality and specific Job Match (0–100), pinpointing matched skills and real gaps without inventing experience.",
    bullets: [
      "Multimodal PDF extraction handles custom layouts cleanly",
      "Dual score gauges + actionable resume improvement feedback",
      "Run history saved automatically so you can compare iterations",
    ],
    href: "/ats-scanner",
    cta: "Run Resume Scoring",
    previewTitle: "Job Match: 94/100 · Resume Quality: 96/100",
    previewMeta: "Matched 11/12 core requirements · Strong Fit verdict",
    previewBadge: "Gemini + Groq Ready",
  },
  {
    step: "03",
    shortTitle: "Tailor & Apply",
    title: "Tailor into a 98/100 ATS PDF & Track",
    subtitle: "10 templates + unified application pipeline",
    description:
      "Select from 10 recruiter-tested single-column ATS templates, export a crisp PDF or .txt resume plus a tailored cover letter, and save the application directly to your pipeline tracker.",
    bullets: [
      "10 parser-safe templates built for Greenhouse, Lever & Workday",
      "One-click Print / Save ATS PDF with clean typography",
      "Track Applied, Interview, and Offer stages with saved docs",
    ],
    href: "/resume-builder",
    cta: "Open Resume Studio",
    previewTitle: "Modern Tech Minimal · Tailored ATS PDF Ready",
    previewMeta: "Saved to Applied Pipeline · Cover Letter & JD attached",
    previewBadge: "98/100 ATS Score",
  },
];

const ATS_TEMPLATE_CARDS = [
  {
    name: "Classic Chronological ATS",
    score: "99/100 ATS",
    category: "Enterprise & Finance",
    note: "Workday & Greenhouse gold standard",
  },
  {
    name: "FAANG Single-Column",
    score: "99/100 ATS",
    category: "Big Tech & Systems",
    note: "Dense impact bullets, zero clutter",
  },
  {
    name: "Modern Tech Minimal",
    score: "98/100 ATS",
    category: "Full-Stack & Frontend",
    note: "Skills-first 6-second recruiter scan",
  },
  {
    name: "Graduate / Entry ATS",
    score: "98/100 ATS",
    category: "New Grads & Interns",
    note: "Highlights projects & coursework",
  },
  {
    name: "Data & ML Specialist",
    score: "97/100 ATS",
    category: "AI, ML & Analytics",
    note: "Benchmarks, models & pipelines",
  },
  {
    name: "Executive Impact",
    score: "97/100 ATS",
    category: "Staff+, EM & VP",
    note: "Org scale, ARR & leadership ROI",
  },
  {
    name: "Product & Design Hybrid",
    score: "97/100 ATS",
    category: "PM, UX & Growth",
    note: "Launches, funnels & research KPIs",
  },
  {
    name: "Startup Founding Builder",
    score: "96/100 ATS",
    category: "0-to-1 & Founding Eng",
    note: "Ownership, velocity & traction",
  },
  {
    name: "Remote-First Async",
    score: "96/100 ATS",
    category: "Distributed Teams",
    note: "Timezone, RFCs & async shipping",
  },
  {
    name: "Academic & Research CV",
    score: "96/100 ATS",
    category: "PhD & R&D Labs",
    note: "Publications, grants & citations",
  },
];

export default function LandingPage() {
  const router = useRouter();
  const { settings, user, logout, health } = useJobPilot();
  const [query, setQuery] = React.useState("");
  const [stats, setStats] = React.useState<PlatformStats>(
    FALLBACK_PLATFORM_STATS
  );
  const [statsLive, setStatsLive] = React.useState(false);
  const [activeScenarioIdx, setActiveScenarioIdx] = React.useState(0);
  const [activeStepIdx, setActiveStepIdx] = React.useState(0);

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

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    router.push(trimmed ? `/jobs?q=${encodeURIComponent(trimmed)}` : "/jobs");
  };

  const activeScenario = PREVIEW_SCENARIOS[activeScenarioIdx] ?? PREVIEW_SCENARIOS[0];
  const activeStep = WORKFLOW_STEPS[activeStepIdx] ?? WORKFLOW_STEPS[0];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background text-foreground">
      <ScrollProgressBar />

      {/* Animated Ambient Radial Spotlight */}
      <div
        aria-hidden="true"
        className="animate-spotlight pointer-events-none absolute inset-x-0 -top-20 -z-10 mx-auto h-[680px] max-w-6xl blur-3xl"
        style={{
          background:
            "radial-gradient(65% 55% at 50% 18%, color-mix(in oklch, var(--primary) 30%, transparent), color-mix(in oklch, var(--primary) 8%, transparent) 48%, transparent 78%)",
        }}
      />

      {/* Sticky Blurred Glass Navbar */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/70 text-primary-foreground shadow-sm">
              <Compass className="size-5" />
            </div>
            <div className="flex flex-col leading-tight">
              <span className="font-heading text-base font-bold tracking-tight">
                Job Pilot
              </span>
              <span className="text-xs text-muted-foreground">
                AI Career Workspace
              </span>
            </div>
          </Link>

          <nav
            aria-label="Landing navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            <Button
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<a href="#features" />}
              className="text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              Features
            </Button>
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
              render={<Link href="/jobs" />}
              className="text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              Find Jobs
            </Button>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemePicker />
            {user ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  nativeButton={false}
                  render={<Link href="/jobs" />}
                  className="h-9 gap-2 rounded-xl px-3.5 text-sm"
                >
                  <UserCheck className="size-4 text-emerald-500" />
                  <span className="max-w-[130px] truncate">{user.name}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void logout()}
                  title="Sign out"
                  className="h-9 rounded-xl px-3 text-sm"
                >
                  <LogOut className="size-4" />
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
                  className="h-9 rounded-xl px-3.5 text-sm font-medium"
                >
                  Login
                </Button>
                <Button
                  size="sm"
                  nativeButton={false}
                  render={<Link href="/signup" />}
                  className="h-9 rounded-xl px-4 text-sm font-medium shadow-sm"
                >
                  Get Started
                  <ArrowRight className="size-4" />
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="mx-auto max-w-7xl px-4 pb-20 pt-14 sm:px-6 md:pb-24 md:pt-20 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
            {/* Left Hero Column */}
            <div className="lg:col-span-7">
              <ScrollReveal direction="up" delay={0}>
                <Badge
                  variant="outline"
                  className="mb-6 h-auto gap-2.5 rounded-full border-primary/35 bg-primary/10 px-4 py-1.5 text-sm font-medium text-foreground"
                >
                  <span
                    className={`size-2 rounded-full ${
                      statsLive || health.status === "online"
                        ? "bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.9)]"
                        : "bg-primary"
                    }`}
                  />
                  {statsLive
                    ? "Rust Live Scraper Connected · Gemini & Groq AI"
                    : "5 Live Feeds · Gemini & Groq PDF Scoring · 10 ATS Templates"}
                </Badge>
              </ScrollReveal>

              <ScrollReveal direction="up" delay={70}>
                <h1 className="font-heading text-4xl font-bold tracking-tight text-foreground md:text-6xl lg:text-7xl lg:leading-[1.05]">
                  Land better roles with{" "}
                  <span className="animate-gradient bg-gradient-to-r from-primary via-sky-400 to-primary bg-clip-text text-transparent">
                    verified jobs &amp; ATS-tuned resumes.
                  </span>
                </h1>
              </ScrollReveal>

              <ScrollReveal direction="up" delay={140}>
                <p className="mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                  Search live postings from 5 real job feeds with direct
                  verification links, score any PDF resume against a job
                  description with Gemini or Groq, and export parser-safe ATS
                  resumes in seconds.
                </p>
              </ScrollReveal>

              {/* Interactive Job Search Bar -> /jobs?q=... */}
              <ScrollReveal direction="up" delay={200}>
                <form
                  onSubmit={handleSearchSubmit}
                  className="mt-8 flex w-full max-w-2xl flex-col gap-2.5 rounded-2xl border border-border/80 bg-card/90 p-2.5 shadow-2xl ring-1 ring-foreground/5 backdrop-blur-md sm:flex-row sm:items-center"
                >
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search role, stack, or keyword (e.g. Next.js, Rust, AI)..."
                      aria-label="Search live jobs"
                      className="h-12 border-0 bg-transparent pl-11 text-base shadow-none focus-visible:ring-0 md:text-base"
                    />
                  </div>
                  <Button
                    type="submit"
                    size="lg"
                    className="h-12 rounded-xl px-6 text-base font-semibold"
                  >
                    Search Live Jobs
                    <ArrowRight className="size-4" />
                  </Button>
                </form>

                {/* Quick Role Pills */}
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-muted-foreground">
                    Try:
                  </span>
                  {QUICK_SEARCH_ROLES.map((role) => (
                    <Link
                      key={role}
                      href={`/jobs?q=${encodeURIComponent(role)}`}
                      className="rounded-full border border-border/80 bg-card/70 px-3.5 py-1.5 text-sm font-medium text-muted-foreground transition-crisp hover:border-primary/50 hover:bg-accent hover:text-foreground"
                    >
                      {role}
                    </Link>
                  ))}
                </div>
              </ScrollReveal>

              <ScrollReveal direction="up" delay={260}>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Button
                    size="lg"
                    variant="outline"
                    nativeButton={false}
                    render={<Link href="/resume-builder" />}
                    className="h-11 rounded-xl px-5 text-sm font-semibold"
                  >
                    <Layers className="size-4 text-primary" />
                    Explore 10 ATS Templates
                  </Button>
                  <Button
                    size="lg"
                    variant="ghost"
                    nativeButton={false}
                    render={<Link href="/jobs" />}
                    className="h-11 rounded-xl px-5 text-sm font-semibold"
                  >
                    Launch Workspace
                    <ArrowUpRight className="size-4" />
                  </Button>
                </div>
              </ScrollReveal>
            </div>

            {/* Right Hero Column: Animated Interactive Product Preview */}
            <div className="lg:col-span-5">
              <ScrollReveal direction="scale" delay={160}>
                <div className="animate-float relative">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-4 -z-10 rounded-3xl opacity-45 blur-2xl"
                    style={{
                      background:
                        "radial-gradient(circle at 50% 40%, color-mix(in oklch, var(--primary) 32%, transparent), transparent 70%)",
                    }}
                  />

                  <div className="overflow-hidden rounded-3xl border border-border/80 bg-card/95 shadow-2xl ring-1 ring-foreground/5 backdrop-blur-xl transition-crisp hover:border-primary/40">
                    {/* Preview Window Top Bar + Scenario Switcher */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="size-2.5 rounded-full bg-rose-500/80" />
                        <span className="size-2.5 rounded-full bg-amber-500/80" />
                        <span className="size-2.5 rounded-full bg-emerald-500/80" />
                        <span className="ml-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Live Fit Preview
                        </span>
                      </div>

                      <div
                        role="tablist"
                        aria-label="Preview role scenarios"
                        className="flex items-center gap-1 rounded-lg bg-background/80 p-1"
                      >
                        {PREVIEW_SCENARIOS.map((item, idx) => {
                          const active = idx === activeScenarioIdx;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              onClick={() => setActiveScenarioIdx(idx)}
                              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
                                active
                                  ? "bg-primary text-primary-foreground shadow-sm"
                                  : "text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              {item.tabLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Preview Body */}
                    <div className="space-y-5 p-6">
                      {/* Role Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                            <span>{activeScenario.company}</span>
                            <span>·</span>
                            <span>{activeScenario.postedAgo}</span>
                          </div>
                          <h2 className="mt-1 font-heading text-xl font-bold tracking-tight text-foreground">
                            {activeScenario.role}
                          </h2>
                          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                            <ExternalLink className="size-3.5" />
                            {activeScenario.source}
                          </div>
                        </div>

                        <div className="rounded-2xl border border-primary/30 bg-primary/10 px-3.5 py-2.5 text-center">
                          <div className="font-heading text-2xl font-bold leading-none text-primary">
                            {activeScenario.matchScore}/100
                          </div>
                          <div className="mt-1 text-xs font-medium text-muted-foreground">
                            Job Match
                          </div>
                        </div>
                      </div>

                      {/* Dual Gauge Bars */}
                      <div className="grid grid-cols-2 gap-3 rounded-2xl border bg-background/60 p-4">
                        <div>
                          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                            <span>Job Match</span>
                            <span className="font-semibold text-foreground">
                              {activeScenario.matchScore}%
                            </span>
                          </div>
                          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary transition-all duration-500"
                              style={{ width: `${activeScenario.matchScore}%` }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                            <span>Resume Quality</span>
                            <span className="font-semibold text-foreground">
                              {activeScenario.qualityScore}%
                            </span>
                          </div>
                          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                              style={{ width: `${activeScenario.qualityScore}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Matched Skills & Gap */}
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          <span>Matched Skills</span>
                          <span className="text-emerald-600 dark:text-emerald-400">
                            {activeScenario.verdict}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {activeScenario.matchedSkills.map((skill) => (
                            <span
                              key={skill}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300"
                            >
                              <CheckCircle2 className="size-3" />
                              {skill}
                            </span>
                          ))}
                          <span className="inline-flex items-center rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-700 dark:text-amber-300">
                            Gap: {activeScenario.missingSkill}
                          </span>
                        </div>
                      </div>

                      {/* ATS Template Mini Preview */}
                      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border/80 bg-muted/40 p-4">
                        <div className="flex items-center gap-3">
                          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                            <FileCheck2 className="size-5" />
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-foreground">
                              {activeScenario.templateName}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              Single-column PDF tailored for JD
                            </div>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-emerald-500/15 px-3 py-1 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          {activeScenario.templateScore}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </ScrollReveal>
            </div>
          </div>

          {/* Live Platform Stats Strip */}
          <ScrollReveal direction="up" delay={240}>
            <div className="mt-16 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="rounded-2xl border bg-card/75 p-5 backdrop-blur-sm transition-crisp hover:border-primary/35">
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>Cached Live Jobs</span>
                  <Globe className="size-4 text-primary" />
                </div>
                <div className="mt-2 font-heading text-3xl font-bold tracking-tight">
                  {statsLive ? stats.total_jobs_cached.toLocaleString() : "5 Feeds"}
                </div>
                <div className="mt-1 text-sm text-muted-foreground">
                  {statsLive ? "Verified in SQLite cache" : "Sorted newest-first"}
                </div>
              </div>

              <div className="rounded-2xl border bg-card/75 p-5 backdrop-blur-sm transition-crisp hover:border-primary/35">
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>AI Resume Analyses</span>
                  <Sparkles className="size-4 text-primary" />
                </div>
                <div className="mt-2 font-heading text-3xl font-bold tracking-tight">
                  {statsLive ? stats.total_runs.toLocaleString() : "Dual Gauge"}
                </div>
                <div className="mt-1 text-sm text-muted-foreground">
                  {statsLive ? "Scored via Gemini & Groq" : "Quality + JD match"}
                </div>
              </div>

              <div className="rounded-2xl border bg-card/75 p-5 backdrop-blur-sm transition-crisp hover:border-primary/35">
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>Tracked Applications</span>
                  <TrendingUp className="size-4 text-primary" />
                </div>
                <div className="mt-2 font-heading text-3xl font-bold tracking-tight">
                  {statsLive ? stats.total_applied.toLocaleString() : "4 Stages"}
                </div>
                <div className="mt-1 text-sm text-muted-foreground">
                  {statsLive ? "Saved with tailored docs" : "Applied · Interview · Offer"}
                </div>
              </div>

              <div className="rounded-2xl border bg-card/75 p-5 backdrop-blur-sm transition-crisp hover:border-primary/35">
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>ATS Resume Studio</span>
                  <ShieldCheck className="size-4 text-primary" />
                </div>
                <div className="mt-2 font-heading text-3xl font-bold tracking-tight">
                  {statsLive ? `${stats.total_users.toLocaleString()} Pilots` : "10 Templates"}
                </div>
                <div className="mt-1 text-sm text-muted-foreground">
                  {statsLive ? "Synced SQLite accounts" : "94–99/100 ATS score layouts"}
                </div>
              </div>
            </div>
          </ScrollReveal>
        </section>

        {/* Source Marquee */}
        <section
          aria-label="Supported job feeds and AI engines"
          className="border-y border-border/70 bg-muted/25 py-8"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <p className="mb-5 text-center text-sm font-medium uppercase tracking-wider text-muted-foreground">
              Live job feeds &amp; multimodal AI engines powering every search
            </p>
          </div>
          <div className="marquee-group mask-fade-x overflow-hidden">
            <div className="animate-marquee items-center gap-4">
              {[...MARQUEE_SOURCES, ...MARQUEE_SOURCES].map((item, idx) => (
                <div
                  key={`${item.name}-${idx}`}
                  className="flex shrink-0 items-center gap-3 rounded-full border border-border/70 bg-card/80 px-5 py-2.5 shadow-sm"
                >
                  <span className="size-2 rounded-full bg-primary" />
                  <span className="font-heading text-base font-semibold tracking-tight text-foreground">
                    {item.name}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    · {item.tag}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Bento Features Showcase */}
        <section id="features" className="scroll-mt-20 py-20 md:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal direction="up">
              <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
                <div className="max-w-2xl">
                  <Badge variant="secondary" className="mb-4 px-3 py-1 text-sm">
                    Built for real job hunts
                  </Badge>
                  <h2 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                    Everything from discovery to tailored ATS PDF
                  </h2>
                  <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
                    No fabricated skills, no dead links. Every job carries a
                    verifiable source URL and every tailored resume stays
                    grounded in your actual experience.
                  </p>
                </div>
                <Button
                  size="lg"
                  variant="outline"
                  nativeButton={false}
                  render={<Link href="/jobs" />}
                  className="h-11 shrink-0 rounded-xl px-5 text-sm font-semibold"
                >
                  Launch Workspace
                  <ArrowRight className="size-4" />
                </Button>
              </div>
            </ScrollReveal>

            <div className="mt-12 grid gap-6 lg:grid-cols-12">
              {BENTO_FEATURES.map((feature, idx) => {
                const Icon = feature.icon;
                return (
                  <ScrollReveal
                    key={feature.id}
                    direction="up"
                    delay={idx * 90}
                    className={feature.span}
                  >
                    <Card className="group flex h-full flex-col justify-between rounded-3xl border border-border/80 bg-card/85 p-2 transition-crisp hover:border-primary/45 hover:shadow-xl">
                      <CardHeader className="space-y-4 p-6">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/12 text-primary transition-transform duration-300 group-hover:scale-105">
                            <Icon className="size-6" />
                          </div>
                          <Badge
                            variant="outline"
                            className="rounded-full px-3 py-1 text-xs font-medium"
                          >
                            {feature.badge}
                          </Badge>
                        </div>
                        <CardTitle className="font-heading text-2xl font-bold tracking-tight">
                          {feature.title}
                        </CardTitle>
                        <CardDescription className="text-base leading-relaxed text-muted-foreground">
                          {feature.description}
                        </CardDescription>
                      </CardHeader>

                      <CardContent className="space-y-5 px-6 pb-6 pt-0">
                        <div className="flex flex-wrap gap-2">
                          {feature.highlights.map((chip) => (
                            <span
                              key={chip}
                              className="rounded-lg border border-border/70 bg-background/70 px-3 py-1 text-sm font-medium text-foreground/90"
                            >
                              {chip}
                            </span>
                          ))}
                        </div>

                        <Link
                          href={feature.href}
                          className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
                        >
                          {feature.cta}
                          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                        </Link>
                      </CardContent>
                    </Card>
                  </ScrollReveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* Interactive 3-Step Workflow Timeline */}
        <section
          id="workflow"
          className="scroll-mt-20 border-t border-border/70 bg-muted/20 py-20 md:py-24"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal direction="up">
              <div className="mx-auto max-w-2xl text-center">
                <Badge variant="outline" className="mb-4 px-3 py-1 text-sm">
                  3-Step Career Workflow
                </Badge>
                <h2 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                  Search &rarr; Score &rarr; Tailor &amp; Apply
                </h2>
                <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
                  Move from raw job discovery to a parser-safe tailored resume
                  and tracked application in under two minutes.
                </p>
              </div>
            </ScrollReveal>

            <div className="mt-14 grid gap-8 lg:grid-cols-12 lg:items-start">
              {/* Step Selector Timeline */}
              <div className="space-y-4 lg:col-span-5">
                {WORKFLOW_STEPS.map((item, idx) => {
                  const active = idx === activeStepIdx;
                  return (
                    <ScrollReveal key={item.step} direction="left" delay={idx * 90}>
                      <button
                        type="button"
                        onClick={() => setActiveStepIdx(idx)}
                        className={`w-full rounded-2xl border p-5 text-left transition-crisp ${
                          active
                            ? "border-primary/60 bg-card shadow-lg ring-1 ring-primary/20"
                            : "border-border/70 bg-card/50 hover:border-border hover:bg-card/85"
                        }`}
                      >
                        <div className="flex items-start gap-4">
                          <span
                            className={`flex size-10 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-bold ${
                              active
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {item.step}
                          </span>
                          <div>
                            <div className="font-heading text-lg font-bold tracking-tight text-foreground">
                              {item.shortTitle} — {item.title}
                            </div>
                            <p className="mt-1 text-sm text-muted-foreground">
                              {item.subtitle}
                            </p>
                          </div>
                        </div>
                      </button>
                    </ScrollReveal>
                  );
                })}
              </div>

              {/* Active Step Detail Panel */}
              <div className="lg:col-span-7">
                <ScrollReveal direction="right" delay={120}>
                  <div className="rounded-3xl border border-border/80 bg-card/90 p-6 shadow-xl sm:p-8">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <Badge className="rounded-full px-3 py-1 text-xs font-semibold">
                        Step {activeStep.step} · {activeStep.shortTitle}
                      </Badge>
                      <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        {activeStep.previewBadge}
                      </span>
                    </div>

                    <h3 className="mt-5 font-heading text-2xl font-bold tracking-tight sm:text-3xl">
                      {activeStep.title}
                    </h3>
                    <p className="mt-3 text-base leading-relaxed text-muted-foreground">
                      {activeStep.description}
                    </p>

                    <ul className="mt-6 space-y-3">
                      {activeStep.bullets.map((bullet) => (
                        <li
                          key={bullet}
                          className="flex items-start gap-3 text-base text-foreground/90"
                        >
                          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-500" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-7 rounded-2xl border bg-background/70 p-4">
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <Database className="size-3.5 text-primary" />
                        Live Workspace Snapshot
                      </div>
                      <div className="mt-2 font-heading text-base font-semibold text-foreground">
                        {activeStep.previewTitle}
                      </div>
                      <div className="mt-1 text-sm text-muted-foreground">
                        {activeStep.previewMeta}
                      </div>
                    </div>

                    <div className="mt-7 flex flex-wrap gap-3">
                      <Button
                        size="lg"
                        nativeButton={false}
                        render={<Link href={activeStep.href} />}
                        className="h-11 rounded-xl px-6 text-sm font-semibold"
                      >
                        {activeStep.cta}
                        <ArrowRight className="size-4" />
                      </Button>
                      <Button
                        size="lg"
                        variant="outline"
                        nativeButton={false}
                        render={<Link href="/history" />}
                        className="h-11 rounded-xl px-5 text-sm font-semibold"
                      >
                        <History className="size-4" />
                        View Run History
                      </Button>
                    </div>
                  </div>
                </ScrollReveal>
              </div>
            </div>
          </div>
        </section>

        {/* ATS Templates Showcase Grid */}
        <section id="templates" className="scroll-mt-20 py-20 md:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal direction="up">
              <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
                <div className="max-w-2xl">
                  <Badge variant="outline" className="mb-4 gap-2 px-3 py-1 text-sm">
                    <FileCheck2 className="size-4 text-emerald-500" />
                    ATS Resume Studio
                  </Badge>
                  <h2 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                    10 parser-safe ATS templates tailored per job spec
                  </h2>
                  <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
                    Zero multi-column parser traps, tables, or hidden glyphs.
                    Pick a template calibrated for your seniority and print a
                    crisp single-column PDF.
                  </p>
                </div>
                <Button
                  size="lg"
                  nativeButton={false}
                  render={<Link href="/resume-builder" />}
                  className="h-11 shrink-0 rounded-xl px-6 text-sm font-semibold"
                >
                  Open Resume Studio
                  <ArrowRight className="size-4" />
                </Button>
              </div>
            </ScrollReveal>

            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {ATS_TEMPLATE_CARDS.map((tpl, idx) => (
                <ScrollReveal
                  key={tpl.name}
                  direction="up"
                  delay={(idx % 5) * 70}
                >
                  <Link
                    href="/resume-builder"
                    className="group flex h-full flex-col justify-between rounded-2xl border border-border/80 bg-card/80 p-5 transition-crisp hover:-translate-y-1 hover:border-primary/50 hover:bg-card hover:shadow-lg"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-primary/12 text-primary">
                          <FileText className="size-4" />
                        </div>
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          {tpl.score}
                        </span>
                      </div>
                      <h3 className="mt-4 font-heading text-base font-bold tracking-tight text-foreground group-hover:text-primary">
                        {tpl.name}
                      </h3>
                      <p className="mt-1 text-sm font-medium text-muted-foreground">
                        {tpl.category}
                      </p>
                    </div>

                    <div className="mt-4 border-t border-border/60 pt-3 text-sm text-muted-foreground">
                      {tpl.note}
                    </div>
                  </Link>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA Banner */}
        <section className="pb-24 pt-6">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal direction="scale">
              <div className="relative overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-br from-card via-card to-primary/10 p-8 shadow-2xl sm:p-12 lg:p-16">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full opacity-35 blur-3xl"
                  style={{
                    background:
                      "radial-gradient(circle, var(--primary), transparent 70%)",
                  }}
                />
                <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
                  <div className="max-w-2xl">
                    <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3.5 py-1 text-sm font-medium text-primary">
                      <Zap className="size-4" />
                      Ready in 30 seconds · Free Guest Mode Included
                    </div>
                    <h2 className="mt-4 font-heading text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                      Turn every verified job posting into an ATS-ready application.
                    </h2>
                    <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
                      Create an account to sync your saved applications and
                      tailored resumes in SQLite, or jump straight into the live
                      workspace as a guest.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3.5">
                    {!user ? (
                      <Button
                        size="lg"
                        nativeButton={false}
                        render={<Link href="/signup" />}
                        className="h-12 rounded-xl px-7 text-base font-semibold shadow-lg"
                      >
                        Create Free Account
                        <ArrowRight className="size-4" />
                      </Button>
                    ) : (
                      <Button
                        size="lg"
                        nativeButton={false}
                        render={<Link href="/applied" />}
                        className="h-12 rounded-xl px-7 text-base font-semibold shadow-lg"
                      >
                        Open Saved Pipeline
                        <ArrowRight className="size-4" />
                      </Button>
                    )}
                    <Button
                      size="lg"
                      variant="outline"
                      nativeButton={false}
                      render={<Link href="/jobs" />}
                      className="h-12 rounded-xl px-6 text-base font-semibold"
                    >
                      Launch Workspace
                      <ArrowUpRight className="size-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/70 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-5 px-4 text-sm text-muted-foreground sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <Compass className="size-5 text-primary" />
            <span className="font-heading font-semibold text-foreground">
              Job Pilot
            </span>
            <span>· Verified Jobs, AI Fit Scoring &amp; ATS Resume Studio</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-6">
            <Link href="/jobs" className="hover:text-foreground">
              Find Jobs
            </Link>
            <Link href="/resume-builder" className="hover:text-foreground">
              Templates
            </Link>
            <Link href="/applied" className="hover:text-foreground">
              Tracker
            </Link>
            <Link href="/login" className="hover:text-foreground">
              Login
            </Link>
            <Link href="/signup" className="hover:text-foreground">
              Get Started
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
