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
  FileCheck2,
  FileSpreadsheet,
  Globe,
  Layers,
  LogOut,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserCheck,
  Zap,
} from "lucide-react";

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

const FEATURE_CARDS = [
  {
    icon: Globe,
    badge: "Rust Scraper + Cache",
    title: "Live Job Aggregation with Verify Links",
    description:
      "Pulls fresh postings from Remotive, Arbeitnow, and Jobicy through our Rust Axum API with SQLite caching—every card includes a one-click Verify Original Posting link.",
    href: "/jobs",
    cta: "Explore Live Jobs",
  },
  {
    icon: Sparkles,
    badge: "Gemini 3.8 & Groq Qwen",
    title: "Gemini & Groq PDF Scoring",
    description:
      "Upload any PDF resume or paste text to get dual-gauge Resume Quality and Job Match scores, grounded skill-gap analysis, and tailored cover letters.",
    href: "/jobs",
    cta: "Score Your Resume",
  },
  {
    icon: FileSpreadsheet,
    badge: "95–99 / 100 ATS Ready",
    title: "6 High-Score ATS Resume Templates",
    description:
      "Switch between Classic ATS, Modern Tech, Executive Impact, Graduate ATS, Product Hybrid, and Academic CV—tailored to any JD with clean single-column PDF export.",
    href: "/resume-builder",
    cta: "Browse Templates",
  },
  {
    icon: BriefcaseBusiness,
    badge: "Pipeline + History",
    title: "Application Tracker & Run History",
    description:
      "Save tailored resumes and cover letters per posting, track status from Applied to Interview and Offer, and reopen any previous AI analysis in one click.",
    href: "/applied",
    cta: "Open Tracker",
  },
];

const ATS_PREVIEW_PILLS = [
  { name: "Classic ATS", score: "99/100" },
  { name: "Modern Tech", score: "97/100" },
  { name: "Executive Impact", score: "96/100" },
  { name: "Graduate ATS", score: "98/100" },
  { name: "Product Hybrid", score: "95/100" },
  { name: "Academic CV", score: "97/100" },
];

export default function LandingPage() {
  const router = useRouter();
  const { settings, user, logout, health } = useJobPilot();
  const [query, setQuery] = React.useState("");
  const [stats, setStats] = React.useState<PlatformStats>(FALLBACK_PLATFORM_STATS);
  const [statsLive, setStatsLive] = React.useState(false);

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

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background text-foreground">
      {/* Ambient Antigravity backdrop glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] opacity-40"
        style={{
          background:
            "radial-gradient(60% 55% at 50% 0%, color-mix(in oklch, var(--primary) 26%, transparent), transparent 75%)",
        }}
      />

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/70 text-primary-foreground shadow-sm">
              <Compass className="size-4.5" />
            </div>
            <div className="flex flex-col leading-none">
              <span className="font-heading text-base font-semibold tracking-tight">
                Job Pilot
              </span>
              <span className="text-[11px] text-muted-foreground">
                AI Career Workspace
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            <Button
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<Link href="/jobs" />}
            >
              Find Jobs
            </Button>
            <Button
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<Link href="/resume-builder" />}
            >
              ATS Templates
            </Button>
            <Button
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<Link href="/applied" />}
            >
              Tracker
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
                  className="gap-1.5"
                >
                  <UserCheck className="size-3.5 text-emerald-500" />
                  <span className="max-w-[120px] truncate">{user.name}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void logout()}
                  title="Sign out"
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
                >
                  Sign In
                </Button>
                <Button
                  size="sm"
                  nativeButton={false}
                  render={<Link href="/signup" />}
                >
                  Get Started
                  <ArrowRight className="size-3.5" />
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main>
        <section className="mx-auto max-w-6xl px-4 pb-14 pt-12 sm:px-6 md:pb-20 md:pt-20">
          <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
            <Badge
              variant="outline"
              className="mb-6 gap-2 rounded-full border-primary/30 bg-primary/10 px-3.5 py-1 text-xs font-medium text-foreground"
            >
              <span
                className={`size-2 rounded-full ${
                  statsLive || health.status === "online"
                    ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]"
                    : "bg-primary"
                }`}
              />
              {statsLive
                ? "Rust Live Job Engine Connected · Gemini & Groq AI"
                : "Verified Job Discovery · Gemini & Groq PDF Scoring · 6 ATS Templates"}
            </Badge>

            <h1 className="font-heading text-4xl font-bold tracking-tight text-foreground sm:text-5xl md:text-6xl">
              Land the right role faster with{" "}
              <span className="bg-gradient-to-r from-primary via-primary/85 to-sky-400 bg-clip-text text-transparent">
                verified jobs &amp; ATS-tuned resumes.
              </span>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Search live aggregated postings with real source verification links,
              score your PDF resume against any job description with Gemini or
              Groq, and export clean ATS-ready resumes in seconds.
            </p>

            {/* Interactive Job Search Input -> /jobs?q=<query> */}
            <form
              onSubmit={handleSearchSubmit}
              className="mt-8 flex w-full max-w-2xl flex-col gap-2.5 rounded-2xl border bg-card/90 p-2 shadow-xl ring-1 ring-foreground/5 sm:flex-row sm:items-center"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search role, stack, or keyword (e.g. Next.js, Rust, AI Engineer)..."
                  aria-label="Search jobs"
                  className="h-11 border-0 bg-transparent pl-10 text-sm shadow-none focus-visible:ring-0"
                />
              </div>
              <Button type="submit" size="lg" className="h-11 rounded-xl px-6">
                Search Live Jobs
                <ArrowRight className="size-4" />
              </Button>
            </form>

            {/* Quick Role Chips */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <span className="text-xs text-muted-foreground">Popular:</span>
              {QUICK_SEARCH_ROLES.map((role) => (
                <Link
                  key={role}
                  href={`/jobs?q=${encodeURIComponent(role)}`}
                  className="rounded-full border bg-card/60 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-foreground"
                >
                  {role}
                </Link>
              ))}
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button
                size="lg"
                variant="outline"
                nativeButton={false}
                render={<Link href="/resume-builder" />}
                className="h-10 rounded-xl px-5"
              >
                <Layers className="size-4" />
                Explore 6 ATS Templates
              </Button>
              <Button
                size="lg"
                variant="ghost"
                nativeButton={false}
                render={<Link href="/jobs" />}
                className="h-10 rounded-xl px-5"
              >
                Open Workspace
                <ArrowUpRight className="size-4" />
              </Button>
            </div>
          </div>

          {/* Live Stats Strip */}
          <div className="mt-14 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            <div className="rounded-2xl border bg-card/70 p-4 backdrop-blur-sm">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Cached Live Jobs</span>
                <Globe className="size-3.5 text-primary" />
              </div>
              <div className="mt-2 font-heading text-2xl font-bold tracking-tight">
                {statsLive ? stats.total_jobs_cached.toLocaleString() : "Live"}
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                {statsLive ? "Verified in SQLite cache" : "Remotive · Arbeitnow · Jobicy"}
              </div>
            </div>

            <div className="rounded-2xl border bg-card/70 p-4 backdrop-blur-sm">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>AI Resume Analyses</span>
                <Sparkles className="size-3.5 text-primary" />
              </div>
              <div className="mt-2 font-heading text-2xl font-bold tracking-tight">
                {statsLive ? stats.total_runs.toLocaleString() : "Dual Gauge"}
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                {statsLive ? "Scored via Gemini & Groq" : "Quality + JD match scoring"}
              </div>
            </div>

            <div className="rounded-2xl border bg-card/70 p-4 backdrop-blur-sm">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Tracked Applications</span>
                <TrendingUp className="size-3.5 text-primary" />
              </div>
              <div className="mt-2 font-heading text-2xl font-bold tracking-tight">
                {statsLive ? stats.total_applied.toLocaleString() : "4 Stages"}
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                {statsLive ? "Saved with tailored docs" : "Applied · Interview · Offer"}
              </div>
            </div>

            <div className="rounded-2xl border bg-card/70 p-4 backdrop-blur-sm">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Active Job Pilots</span>
                <ShieldCheck className="size-3.5 text-primary" />
              </div>
              <div className="mt-2 font-heading text-2xl font-bold tracking-tight">
                {statsLive ? stats.total_users.toLocaleString() : "6 Templates"}
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                {statsLive ? "Synced accounts" : "95–99/100 ATS score layouts"}
              </div>
            </div>
          </div>
        </section>

        {/* Feature Showcase */}
        <section className="border-t bg-muted/20 py-14 md:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <Badge variant="secondary" className="mb-3">
                  Built for real job hunts
                </Badge>
                <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
                  Everything from discovery to tailored ATS PDF
                </h2>
                <p className="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
                  No fabricated skills, no dead links. Every job carries a
                  verifiable source URL and every tailored resume stays grounded in
                  your real experience.
                </p>
              </div>
              <Button
                variant="outline"
                nativeButton={false}
                render={<Link href="/jobs" />}
              >
                Launch Workspace
                <ArrowRight className="size-4" />
              </Button>
            </div>

            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {FEATURE_CARDS.map((feature) => {
                const Icon = feature.icon;
                return (
                  <Card
                    key={feature.title}
                    className="border bg-card/85 transition-all hover:border-primary/40 hover:shadow-lg"
                  >
                    <CardHeader>
                      <div className="mb-2 flex items-center justify-between">
                        <div className="flex size-10 items-center justify-center rounded-xl bg-primary/12 text-primary">
                          <Icon className="size-5" />
                        </div>
                        <Badge variant="outline" className="text-[11px]">
                          {feature.badge}
                        </Badge>
                      </div>
                      <CardTitle className="text-lg">{feature.title}</CardTitle>
                      <CardDescription className="leading-relaxed">
                        {feature.description}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <Link
                        href={feature.href}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                      >
                        {feature.cta}
                        <ArrowRight className="size-3.5" />
                      </Link>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* ATS Templates Strip + Workflow */}
        <section className="py-14 md:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-8 rounded-3xl border bg-card/80 p-6 sm:p-10 lg:grid-cols-2 lg:items-center">
              <div className="space-y-4">
                <Badge variant="outline" className="gap-1.5">
                  <FileCheck2 className="size-3.5 text-emerald-500" />
                  ATS Resume Studio
                </Badge>
                <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
                  6 parser-safe ATS templates tailored per job spec
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                  Start from an existing PDF resume or build from scratch. Pick a
                  template tuned for your seniority, get instant JD match scoring,
                  and print a crisp single-column ATS PDF.
                </p>
                <ul className="space-y-2 text-sm">
                  <li className="flex items-center gap-2 text-muted-foreground">
                    <CheckCircle2 className="size-4 text-emerald-500" />
                    Zero multi-column parser traps, tables, or hidden glyphs
                  </li>
                  <li className="flex items-center gap-2 text-muted-foreground">
                    <CheckCircle2 className="size-4 text-emerald-500" />
                    Direct keyword &amp; gap scoring against your target JD
                  </li>
                  <li className="flex items-center gap-2 text-muted-foreground">
                    <CheckCircle2 className="size-4 text-emerald-500" />
                    One-click Print / Download ATS PDF or export `.txt`
                  </li>
                </ul>
                <div className="pt-2 flex flex-wrap gap-3">
                  <Button
                    nativeButton={false}
                    render={<Link href="/resume-builder" />}
                  >
                    Open Resume Builder
                    <ArrowRight className="size-4" />
                  </Button>
                  {!user && (
                    <Button
                      variant="outline"
                      nativeButton={false}
                      render={<Link href="/signup" />}
                    >
                      Create Free Account
                    </Button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {ATS_PREVIEW_PILLS.map((tpl) => (
                  <Link
                    key={tpl.name}
                    href="/resume-builder"
                    className="group rounded-2xl border bg-background/70 p-4 transition-all hover:border-primary/40 hover:bg-accent/50"
                  >
                    <div className="flex items-center justify-between">
                      <Zap className="size-4 text-primary" />
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                        {tpl.score}
                      </span>
                    </div>
                    <div className="mt-3 text-sm font-semibold tracking-tight group-hover:text-primary">
                      {tpl.name}
                    </div>
                    <div className="mt-1 text-[11px] text-muted-foreground">
                      ATS Single-Column
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <Compass className="size-4 text-primary" />
            <span className="font-medium text-foreground">Job Pilot</span>
            <span>· Verified Jobs, AI Fit Scoring &amp; ATS Resume Studio</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/jobs" className="hover:text-foreground">
              Find Jobs
            </Link>
            <Link href="/resume-builder" className="hover:text-foreground">
              Resume Builder
            </Link>
            <Link href="/login" className="hover:text-foreground">
              Sign In
            </Link>
            <Link href="/signup" className="hover:text-foreground">
              Sign Up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
