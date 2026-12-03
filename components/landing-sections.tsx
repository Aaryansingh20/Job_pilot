"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  Code2,
  FileCheck2,
  FileSearch,
  Layers,
  MapPin,
  PenTool,
  Quote,
  Radar,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";

import { ScrollReveal } from "@/components/scroll-reveal";
import { Button } from "@/components/ui/button";

// Shared translucent glass tokens: allows ambient teal/lime glow to shine cleanly through.
export const GLASS_CARD_CLASS =
  "group relative rounded-[16px] border border-black/[0.09] bg-white/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_42px_-20px_rgba(11,14,13,0.12)] backdrop-blur-[20px] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-black/[0.18] hover:bg-white/75 dark:border-white/[0.1] dark:bg-white/[0.05] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_20px_48px_-20px_rgba(0,0,0,0.55)] dark:hover:border-white/[0.22] dark:hover:bg-white/[0.08]";

export const GLASS_PILL_CLASS =
  "rounded-full border border-black/[0.09] bg-white/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-[20px] transition-all duration-200 hover:border-black/[0.18] hover:bg-white/80 dark:border-white/[0.1] dark:bg-white/[0.05] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] dark:hover:border-white/[0.22] dark:hover:bg-white/[0.08]";

export const NEUTRAL_ICON_CHIP_CLASS =
  "flex items-center justify-center border border-black/[0.1] bg-black/[0.05] text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] dark:border-white/[0.14] dark:bg-white/[0.08] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]";

export type BrandKey =
  | "linear"
  | "typefully"
  | "loom"
  | "hubspot"
  | "afterpay"
  | "vercel"
  | "raycast"
  | "figma"
  | "supabase";

export function BrandMark({
  brand,
  className = "size-4",
}: {
  brand: BrandKey;
  className?: string;
}) {
  switch (brand) {
    case "linear":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.75" />
          <path d="M5.6 15.2 15.2 5.6M8.2 17.8 17.8 8.2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "vercel":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 4.5 21 19.5H3L12 4.5Z" />
        </svg>
      );
    case "loom":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="2.75" stroke="currentColor" strokeWidth="1.75" />
          <path
            d="M12 3.5v3.2M12 17.3v3.2M3.5 12h3.2M17.3 12h3.2M6 6l2.3 2.3M15.7 15.7 18 18M18 6l-2.3 2.3M8.3 15.7 6 18"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
    case "raycast":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M5 14.5 14.5 5M7.5 17.5l9-9M12 19.5l7.5-7.5M4.5 10.5 10.5 4.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case "afterpay":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4.5 14.5 9.5 9.5l5 5 5-5"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M4.5 9.5h3.5M16 14.5h3.5"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      );
    case "figma":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M9.5 4.5h5a2.5 2.5 0 0 1 0 5h-5a2.5 2.5 0 0 1 0-5ZM9.5 9.5h2.5v5H9.5a2.5 2.5 0 0 1 0-5ZM9.5 14.5H12v2.5a2.5 2.5 0 1 1-2.5-2.5ZM14.5 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Z"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "supabase":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M13 3.5 5.5 13.5h6.5l-1 7 7.5-10H12l1-7Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "typefully":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M18.5 5.5c-5 .5-9.5 4.2-11 9.5L5.5 18.5l3.5-2c5.3-1.5 9-6 9.5-11Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path d="m9.5 14.5 4-4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "hubspot":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="18" cy="6.5" r="1.75" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="6.5" cy="17.5" r="1.75" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="M14.3 9.7 16.7 7.7M9.7 14.3l-2 2"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

export type CompanyCardData = {
  id: string;
  name: string;
  roles: string;
  benefits: string;
  employees?: string;
  description: string;
  tags: string[];
  brand: BrandKey;
  query: string;
};

const LEFT_COMPANIES: CompanyCardData[] = [
  {
    id: "linear",
    name: "Linear",
    roles: "3 roles available",
    benefits: "7 benefits",
    description:
      "Streamline product planning, cycles, and issue tracking with calm, keyboard-first craft across distributed teams.",
    tags: ["productivity", "management"],
    brand: "linear",
    query: "Linear",
  },
  {
    id: "typefully",
    name: "Typefully",
    roles: "3 roles available",
    benefits: "7 benefits",
    description:
      "Write, schedule, and grow your audience with distraction-free publishing tools built for remote creators.",
    tags: ["writing", "async"],
    brand: "typefully",
    query: "Typefully",
  },
];

const RIGHT_COMPANIES: CompanyCardData[] = [
  {
    id: "loom",
    name: "Loom, video messaging",
    roles: "3 roles available",
    benefits: "7 benefits",
    description:
      "Replace unnecessary live meetings with fast async screen recordings shared directly across engineering and design.",
    tags: ["productivity", "meeting"],
    brand: "loom",
    query: "Loom",
  },
  {
    id: "hubspot",
    name: "HubSpot",
    roles: "3 roles available",
    benefits: "7 benefits",
    description:
      "Build customer-first growth tooling with flexible remote policies, transparent compensation, and global team hubs.",
    tags: ["platform", "growth"],
    brand: "hubspot",
    query: "HubSpot",
  },
];

const WIDE_CENTER_COMPANY: CompanyCardData = {
  id: "afterpay",
  name: "Afterpay",
  roles: "7 roles available",
  benefits: "9 benefits",
  employees: "100-500 employees",
  description:
    "Reimagining transparent everyday payments with global remote-friendly engineering, risk, and design teams.",
  tags: ["fintech", "remote-first"],
  brand: "afterpay",
  query: "Afterpay",
};

function CompanyGlassCard({
  company,
  delayMs,
  wide = false,
}: {
  company: CompanyCardData;
  delayMs: number;
  wide?: boolean;
}) {
  return (
    <Link
      href={`/jobs?q=${encodeURIComponent(company.query)}`}
      style={{ animationDelay: `${delayMs}ms` }}
      className={`${GLASS_CARD_CLASS} animate-card-enter block p-5 text-left`}
    >
      <div className={wide ? "flex items-start gap-4" : "space-y-3.5"}>
        <div className={`${NEUTRAL_ICON_CHIP_CLASS} size-10 shrink-0 rounded-xl`}>
          <BrandMark brand={company.brand} className="size-4" />
        </div>

        <div className="min-w-0 flex-1 space-y-2.5">
          <div>
            <h3 className="font-heading text-base font-semibold tracking-tight text-foreground">
              {company.name}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Briefcase className="size-3 text-primary" />
                {company.roles}
              </span>
              <span className="inline-flex items-center gap-1">
                <Award className="size-3 text-primary" />
                {company.benefits}
              </span>
              {company.employees && (
                <span className="inline-flex items-center gap-1">
                  <Users className="size-3 text-primary" />
                  {company.employees}
                </span>
              )}
            </div>
          </div>

          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {company.description}
          </p>

          <div className="flex flex-wrap gap-2 pt-0.5">
            {company.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-black/[0.08] bg-black/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground dark:border-white/[0.1] dark:bg-white/[0.05]"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>
    </Link>
  );
}

function CategoryGlassCard({
  count,
  title,
  description,
  query,
  icon,
  avatars,
  delayMs,
}: {
  count: number;
  title: string;
  description: string;
  query: string;
  icon: "design" | "dev";
  avatars: string[];
  delayMs: number;
}) {
  return (
    <Link
      href={`/jobs?q=${encodeURIComponent(query)}`}
      style={{ animationDelay: `${delayMs}ms` }}
      className={`${GLASS_CARD_CLASS} animate-card-enter flex flex-col justify-between p-5 text-left`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className={`${NEUTRAL_ICON_CHIP_CLASS} size-9 shrink-0 rounded-xl`}>
          {icon === "design" ? (
            <PenTool className="size-4" />
          ) : (
            <Code2 className="size-4" />
          )}
        </div>

        {/* Neutral frosted glass overlapping logo circles */}
        <div className="flex items-center -space-x-2" aria-hidden="true">
          {avatars.map((label) => (
            <span
              key={label}
              className="flex size-8 items-center justify-center rounded-full border border-black/[0.12] bg-white/80 text-[11px] font-bold text-foreground shadow-sm backdrop-blur-md dark:border-white/[0.18] dark:bg-white/[0.1] dark:text-foreground"
            >
              {label}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-5 space-y-1.5">
        <h3 className="font-heading text-lg font-semibold tracking-tight text-foreground">
          <span className="text-primary">{count}</span> {title}
        </h3>
        <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
    </Link>
  );
}

/* S3. Staggered Glass Card Grid (#companies) */
export function StaggeredCompaniesGridSection() {
  return (
    <section
      id="companies"
      aria-label="Featured companies and open categories"
      className="relative mt-16 sm:mt-20"
    >
      <div className="mask-fade-bottom grid grid-cols-1 gap-5 pb-16 lg:grid-cols-[1fr_2fr_1fr] lg:items-start">
        <div className="flex flex-col gap-5">
          {LEFT_COMPANIES.map((company, idx) => (
            <CompanyGlassCard
              key={company.id}
              company={company}
              delayMs={idx * 80}
            />
          ))}
        </div>

        <div className="flex flex-col gap-5 lg:mt-14">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <CategoryGlassCard
              count={211}
              title="Designer Jobs"
              description="Curated product, UI systems, and brand design openings verified across remote teams."
              query="Designer"
              icon="design"
              avatars={["L", "F", "R"]}
              delayMs={160}
            />
            <CategoryGlassCard
              count={89}
              title="Developer Jobs"
              description="Frontend, Rust systems, and full-stack engineering roles with real salary bands and direct links."
              query="Developer"
              icon="dev"
              avatars={["V", "S", "A"]}
              delayMs={240}
            />
          </div>

          <CompanyGlassCard
            company={WIDE_CENTER_COMPANY}
            delayMs={320}
            wide
          />
        </div>

        <div className="flex flex-col gap-5">
          {RIGHT_COMPANIES.map((company, idx) => (
            <CompanyGlassCard
              key={company.id}
              company={company}
              delayMs={400 + idx * 80}
            />
          ))}
        </div>
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-background via-background/60 to-transparent"
      />
    </section>
  );
}

/* S4. "How it works" — 3 Steps (#how-it-works) */
const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Discover Verified Feeds",
    description:
      "Search live remote engineering, design, and product openings aggregated straight from Remotive, Arbeitnow, Jobicy, Himalayas, and RemoteOK with direct apply links.",
    icon: Radar,
    href: "/jobs",
    cta: "Explore live feeds",
  },
  {
    step: "02",
    title: "Audit PDF vs. JD Fit",
    description:
      "Upload your actual PDF resume or paste text to inspect dual scores: overall resume craft quality alongside honest keyword match against the job description.",
    icon: FileSearch,
    href: "/ats-scanner",
    cta: "Open ATS scanner",
  },
  {
    step: "03",
    title: "Tailor & Track Honestly",
    description:
      "Generate grounded Gemini or Groq bullet rewrites that preserve your real metrics and dates, export a clean ATS resume, and track every application status.",
    icon: ShieldCheck,
    href: "/resume-builder",
    cta: "Build tailored resume",
  },
] as const;

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="mt-20 sm:mt-28">
      <ScrollReveal>
        <div className="mx-auto max-w-2xl text-center">
          <span
            className={`${GLASS_PILL_CLASS} inline-flex items-center gap-2 px-3.5 py-1 text-xs font-medium text-muted-foreground`}
          >
            <span className="size-1.5 rounded-full bg-primary" />
            Workflow
          </span>
          <h2 className="mt-4 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            How Job Pilot works
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Three calm steps from live remote discovery to a grounded, ATS-ready
            application.
          </p>
        </div>
      </ScrollReveal>

      <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
        {HOW_IT_WORKS_STEPS.map((item, idx) => {
          const Icon = item.icon;
          return (
            <ScrollReveal key={item.step} delay={idx * 80}>
              <Link
                href={item.href}
                className={`${GLASS_CARD_CLASS} flex h-full flex-col justify-between p-6 text-left`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className={`${NEUTRAL_ICON_CHIP_CLASS} size-10 rounded-xl`}>
                      <Icon className="size-4 text-primary" />
                    </div>
                    <span className="font-mono text-xs font-semibold tracking-widest text-primary">
                      {item.step}
                    </span>
                  </div>

                  <h3 className="mt-5 font-heading text-lg font-semibold tracking-tight text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>

                <div className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                  <span>{item.cta}</span>
                  <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </div>
              </Link>
            </ScrollReveal>
          );
        })}
      </div>
    </section>
  );
}

/* S5. Featured Remote Jobs (#featured-jobs) */
type FeaturedJobItem = {
  id: string;
  role: string;
  company: string;
  brand: BrandKey;
  compensation: string;
  workMode: string;
  source: string;
  location: string;
  tags: string[];
  query: string;
};

const FEATURED_JOBS: FeaturedJobItem[] = [
  {
    id: "staff-product-designer",
    role: "Staff Product Designer, Design Systems",
    company: "Linear",
    brand: "linear",
    compensation: "$175k – $215k",
    workMode: "Remote • Async",
    source: "Verified • Remotive",
    location: "Global / US & EU",
    tags: ["Design Systems", "Figma", "React"],
    query: "Product Designer",
  },
  {
    id: "senior-frontend-react",
    role: "Senior Frontend Engineer (Next.js & TypeScript)",
    company: "Vercel",
    brand: "vercel",
    compensation: "$180k – $220k",
    workMode: "Remote • Full-time",
    source: "Verified • Himalayas",
    location: "Worldwide",
    tags: ["Next.js", "TypeScript", "Turbopack"],
    query: "Frontend Engineer",
  },
  {
    id: "rust-systems-engineer",
    role: "Rust Distributed Systems Engineer",
    company: "Supabase",
    brand: "supabase",
    compensation: "$170k – $210k",
    workMode: "Remote • Worldwide",
    source: "Verified • Arbeitnow",
    location: "Anywhere",
    tags: ["Rust", "PostgreSQL", "Tokio"],
    query: "Rust",
  },
  {
    id: "product-engineer-macos",
    role: "Product Engineer, Desktop & AI Workflows",
    company: "Raycast",
    brand: "raycast",
    compensation: "$160k – $195k",
    workMode: "Remote • EU / Americas",
    source: "Verified • Jobicy",
    location: "Europe / US East",
    tags: ["TypeScript", "Swift", "AI Tooling"],
    query: "Product Engineer",
  },
];

export function FeaturedRemoteJobsSection() {
  return (
    <section id="featured-jobs" className="mt-24 sm:mt-28">
      <ScrollReveal>
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span
              className={`${GLASS_PILL_CLASS} inline-flex items-center gap-2 px-3.5 py-1 text-xs font-medium text-muted-foreground`}
            >
              <span className="size-1.5 rounded-full bg-primary" />
              Live Direct Feeds
            </span>
            <h2 className="mt-4 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Featured remote jobs
            </h2>
            <p className="mt-2 max-w-xl text-sm text-muted-foreground sm:text-base">
              Clean roles with transparent bands, work-mode clarity, and direct
              employer links.
            </p>
          </div>

          <Button
            variant="ghost"
            size="sm"
            nativeButton={false}
            render={<Link href="/jobs" />}
            className={`${GLASS_PILL_CLASS} h-9 px-4 text-xs font-semibold text-foreground`}
          >
            <span>Browse all live jobs</span>
            <ArrowRight className="size-3.5 text-primary" />
          </Button>
        </div>
      </ScrollReveal>

      <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
        {FEATURED_JOBS.map((job, idx) => (
          <ScrollReveal key={job.id} delay={idx * 80}>
            <Link
              href={`/jobs?q=${encodeURIComponent(job.query)}`}
              className={`${GLASS_CARD_CLASS} flex h-full flex-col justify-between p-5 text-left`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`${NEUTRAL_ICON_CHIP_CLASS} size-11 shrink-0 rounded-xl`}
                    >
                      <BrandMark brand={job.brand} className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-muted-foreground">
                        {job.company}
                      </div>
                      <h3 className="mt-0.5 font-heading text-base font-semibold tracking-tight text-foreground">
                        {job.role}
                      </h3>
                    </div>
                  </div>
                  <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 font-semibold text-primary">
                    {job.compensation}
                  </span>
                  <span className="rounded-full border border-black/[0.08] bg-black/[0.04] px-2.5 py-0.5 font-medium text-foreground/90 dark:border-white/[0.1] dark:bg-white/[0.06]">
                    {job.workMode}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-black/[0.08] bg-black/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground dark:border-white/[0.1] dark:bg-white/[0.05]">
                    <CheckCircle2 className="size-3 text-primary" />
                    {job.source}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.06] pt-3.5 dark:border-white/[0.08]">
                <div className="flex flex-wrap gap-1.5">
                  {job.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md border border-black/[0.07] bg-black/[0.03] px-2 py-0.5 text-[11px] text-muted-foreground dark:border-white/[0.08] dark:bg-white/[0.04]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                  <MapPin className="size-3 text-primary" />
                  {job.location}
                </span>
              </div>
            </Link>
          </ScrollReveal>
        ))}
      </div>
    </section>
  );
}

/* S6. Companies Hiring (Logo Row) */
const HIRING_COMPANIES: { name: string; brand: BrandKey }[] = [
  { name: "Linear", brand: "linear" },
  { name: "Vercel", brand: "vercel" },
  { name: "Loom", brand: "loom" },
  { name: "Raycast", brand: "raycast" },
  { name: "Afterpay", brand: "afterpay" },
  { name: "Figma", brand: "figma" },
  { name: "Supabase", brand: "supabase" },
];

export function CompaniesHiringRowSection() {
  return (
    <section
      aria-label="Companies hiring remotely"
      className="mt-20 sm:mt-24"
    >
      <ScrollReveal>
        <p className="text-center text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
          Remote-first teams hiring across verified feeds
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {HIRING_COMPANIES.map((company) => (
            <Link
              key={company.name}
              href={`/jobs?q=${encodeURIComponent(company.name)}`}
              className={`${GLASS_PILL_CLASS} inline-flex items-center gap-2.5 px-4 py-2 text-sm font-medium text-foreground/90 hover:-translate-y-0.5`}
            >
              <span className={`${NEUTRAL_ICON_CHIP_CLASS} size-6 rounded-full`}>
                <BrandMark brand={company.brand} className="size-3.5" />
              </span>
              <span>{company.name}</span>
            </Link>
          ))}
        </div>
      </ScrollReveal>
    </section>
  );
}

/* S7. ATS Match / Resume Feature Section (#ats-match) */
const MISSING_KEYWORDS = [
  "Distributed caching",
  "SLO latency budgets",
  "RFC architecture",
] as const;

export function AtsMatchShowcaseSection() {
  return (
    <section id="ats-match" className="mt-24 sm:mt-32">
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-12">
        <ScrollReveal>
          <div>
            <span
              className={`${GLASS_PILL_CLASS} inline-flex items-center gap-2 px-3.5 py-1 text-xs font-medium text-muted-foreground`}
            >
              <Sparkles className="size-3.5 text-primary" />
              Multimodal PDF & Grounded AI
            </span>
            <h2 className="mt-4 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Honest ATS diagnostics without fabricated fluff
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Drop in your PDF resume alongside any job description. Job Pilot
              parses real document layout, scores your{" "}
              <span className="font-medium text-foreground">Job Match</span>{" "}
              separately from your{" "}
              <span className="font-medium text-foreground">Resume Craft</span>,
              and generates Gemini or Groq bullet rewrites strictly grounded in
              your real roles, metrics, and dates.
            </p>

            <ul className="mt-6 space-y-3 text-sm text-muted-foreground">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>
                  Multimodal PDF extraction preserves section structure, dates,
                  and quantitative achievements.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>
                  Dual score gauges separate missing role keywords from writing
                  clarity and formatting quality.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>
                  Fact-locked diff view shows exactly what changed before you
                  export a clean ATS resume.
                </span>
              </li>
            </ul>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Button
                size="lg"
                nativeButton={false}
                render={<Link href="/ats-scanner" />}
                className="h-11 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-[0_0_26px_-4px_color-mix(in_oklch,var(--primary)_65%,transparent)] transition-all duration-200 hover:-translate-y-0.5"
              >
                <FileCheck2 className="size-4" />
                <span>Scan Resume Fit</span>
              </Button>
              <Button
                size="lg"
                variant="ghost"
                nativeButton={false}
                render={<Link href="/resume-builder" />}
                className={`${GLASS_PILL_CLASS} h-11 rounded-xl px-5 text-sm font-medium text-foreground hover:-translate-y-0.5`}
              >
                <Layers className="size-4 text-primary" />
                <span>Open Resume Builder</span>
              </Button>
            </div>
          </div>
        </ScrollReveal>

        <ScrollReveal delay={120}>
          <div className={`${GLASS_CARD_CLASS} p-6 sm:p-7`}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] pb-4 dark:border-white/[0.1]">
              <div>
                <div className="text-xs font-medium text-muted-foreground">
                  ATS Audit Preview • Senior Backend Role
                </div>
                <div className="mt-0.5 font-heading text-base font-semibold text-foreground">
                  Resume_Alex_Rivera_2026.pdf
                </div>
              </div>
              <span className="rounded-full border border-primary/35 bg-primary/15 px-3 py-1 text-xs font-semibold text-primary">
                Grounded Diff Ready
              </span>
            </div>

            {/* Dual Gauges */}
            <div className="mt-5 grid grid-cols-2 gap-4">
              <div className="rounded-2xl border border-black/[0.08] bg-black/[0.03] p-4 dark:border-white/[0.1] dark:bg-white/[0.04]">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-medium text-muted-foreground">
                    Job Match
                  </span>
                  <span className="font-heading text-2xl font-bold text-primary">
                    89%
                  </span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.08]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: "89%",
                      background:
                        "linear-gradient(90deg, var(--glow, #2DD4A7) 0%, var(--primary) 100%)",
                    }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  14 of 16 core requirements verified
                </p>
              </div>

              <div className="rounded-2xl border border-black/[0.08] bg-black/[0.03] p-4 dark:border-white/[0.1] dark:bg-white/[0.04]">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-medium text-muted-foreground">
                    Resume Craft
                  </span>
                  <span className="font-heading text-2xl font-bold text-foreground">
                    94%
                  </span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.08]">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: "94%" }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Clean hierarchy & quantified impact
                </p>
              </div>
            </div>

            {/* Highlighted Missing Keywords */}
            <div className="mt-5 rounded-2xl border border-black/[0.08] bg-black/[0.03] p-4 dark:border-white/[0.1] dark:bg-white/[0.04]">
              <div className="text-xs font-semibold text-foreground">
                Missing JD keywords to surface truthfully
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {MISSING_KEYWORDS.map((kw) => (
                  <span
                    key={kw}
                    className="rounded-full border border-primary/35 bg-primary/15 px-2.5 py-1 text-xs font-medium text-primary"
                  >
                    + {kw}
                  </span>
                ))}
              </div>
            </div>

            {/* Preserved Fact Diff */}
            <div className="mt-4 space-y-2.5 rounded-2xl border border-black/[0.08] bg-black/[0.03] p-4 dark:border-white/[0.1] dark:bg-white/[0.04]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">
                  Preserved Fact Rewrite (Gemini / Groq)
                </span>
                <span className="text-[11px] text-primary">
                  Metrics & dates locked
                </span>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground line-through opacity-70">
                Built API caching layer that improved response speed for backend
                endpoints by 38% across 2024–2025.
              </p>
              <p className="rounded-xl border border-primary/25 bg-primary/[0.08] px-3 py-2 text-xs leading-relaxed text-foreground">
                Architected{" "}
                <span className="font-semibold text-primary">
                  distributed caching
                </span>{" "}
                with strict{" "}
                <span className="font-semibold text-primary">
                  SLO latency budgets
                </span>
                , reducing p95 endpoint latency by 38% (2024–2025).
              </p>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

/* S8. Pricing (3 Glass Cards) (#pricing) */
type PricingPlan = {
  id: string;
  name: string;
  price: string;
  cadence: string;
  badge?: string;
  description: string;
  features: string[];
  ctaLabel: string;
  href: string;
  highlighted?: boolean;
};

const PRICING_PLANS: PricingPlan[] = [
  {
    id: "free-explorer",
    name: "Free Explorer",
    price: "$0",
    cadence: "forever",
    description:
      "Everything you need to browse verified remote feeds and check resume fit cleanly.",
    features: [
      "Live search across 5 verified remote job feeds",
      "5 PDF ATS match audits per week",
      "Local application & status tracker",
      "Full theme & appearance customization",
    ],
    ctaLabel: "Start free",
    href: "/signup",
  },
  {
    id: "pro-seeker",
    name: "Pro Seeker",
    price: "$12",
    cadence: "/ month",
    badge: "Most popular",
    description:
      "Built for active remote applicants tailoring resumes and cover letters daily.",
    features: [
      "Unlimited multimodal PDF & JD fit audits",
      "Priority Gemini & Groq grounded rewrites",
      "6 ATS-safe templates with instant DOCX/PDF export",
      "Synced application history & interview prep notes",
    ],
    ctaLabel: "Choose Pro Seeker",
    href: "/signup",
    highlighted: true,
  },
  {
    id: "career-sprint",
    name: "Career Sprint",
    price: "$29",
    cadence: "one-time",
    description:
      "Focused 90-day job search pass with zero recurring subscription commitments.",
    features: [
      "Full Pro Seeker toolkit for 90 days",
      "Side-by-side salary & role benchmark insights",
      "Unlimited tailored cover letter & bullet variants",
      "No auto-renewal — keep exported files forever",
    ],
    ctaLabel: "Get 90-day pass",
    href: "/signup",
  },
];

export function PricingSection() {
  return (
    <section id="pricing" className="mt-24 sm:mt-32">
      <ScrollReveal>
        <div className="mx-auto max-w-2xl text-center">
          <span
            className={`${GLASS_PILL_CLASS} inline-flex items-center gap-2 px-3.5 py-1 text-xs font-medium text-muted-foreground`}
          >
            <span className="size-1.5 rounded-full bg-primary" />
            Job Seeker Pricing
          </span>
          <h2 className="mt-4 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Simple plans built for candidates
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Transparent pricing for job seekers — no recruiter bloat, no hidden
            paywalls on direct job links.
          </p>
        </div>
      </ScrollReveal>

      <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-3">
        {PRICING_PLANS.map((plan, idx) => (
          <ScrollReveal key={plan.id} delay={idx * 80}>
            <div
              className={`${GLASS_CARD_CLASS} flex h-full flex-col justify-between p-6 ${
                plan.highlighted
                  ? "border-primary/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_20px_54px_-18px_color-mix(in_oklch,var(--primary)_32%,transparent)] dark:border-primary/50"
                  : ""
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-heading text-lg font-semibold text-foreground">
                    {plan.name}
                  </h3>
                  {plan.badge && (
                    <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-primary ring-1 ring-primary/30">
                      {plan.badge}
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="font-heading text-4xl font-bold tracking-tight text-foreground">
                    {plan.price}
                  </span>
                  <span className="text-xs font-medium text-muted-foreground">
                    {plan.cadence}
                  </span>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {plan.description}
                </p>

                <ul className="mt-6 space-y-2.5 border-t border-black/[0.07] pt-5 text-sm text-foreground/90 dark:border-white/[0.09]">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                        {feat}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-7">
                {plan.highlighted ? (
                  <Button
                    size="lg"
                    nativeButton={false}
                    render={<Link href={plan.href} />}
                    className="h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-[0_0_26px_-4px_color-mix(in_oklch,var(--primary)_65%,transparent)] transition-all duration-200 hover:-translate-y-0.5"
                  >
                    <span>{plan.ctaLabel}</span>
                    <ArrowRight className="size-4" />
                  </Button>
                ) : (
                  <Button
                    size="lg"
                    variant="ghost"
                    nativeButton={false}
                    render={<Link href={plan.href} />}
                    className={`${GLASS_PILL_CLASS} h-11 w-full rounded-xl text-sm font-medium text-foreground`}
                  >
                    <span>{plan.ctaLabel}</span>
                    <ArrowRight className="size-4 text-primary" />
                  </Button>
                )}
              </div>
            </div>
          </ScrollReveal>
        ))}
      </div>
    </section>
  );
}

/* S9. Testimonials (#testimonials) */
const TESTIMONIALS = [
  {
    id: "maya",
    initials: "MC",
    name: "Maya Chen",
    role: "Staff Product Designer • Hired Remote",
    quote:
      "Every other job board sent me through expired aggregator loops. Job Pilot linked straight to the team's live listing and showed the exact 3 system-design keywords missing from my PDF.",
  },
  {
    id: "devon",
    initials: "DK",
    name: "Devon Kapoor",
    role: "Senior Rust & Backend Engineer",
    quote:
      "I refuse to use AI tools that invent metrics I never shipped. Job Pilot kept every latency number and date intact while tightening my bullets from 61% to 91% match.",
  },
  {
    id: "elena",
    initials: "ER",
    name: "Elena Rostova",
    role: "Full-Stack TypeScript Engineer",
    quote:
      "Having live remote feeds, dual ATS gauges, and my applied pipeline in one calm workspace cut my weekly application prep time in half.",
  },
] as const;

export function TestimonialsSection() {
  return (
    <section id="testimonials" className="mt-24 sm:mt-32">
      <ScrollReveal>
        <div className="mx-auto max-w-2xl text-center">
          <span
            className={`${GLASS_PILL_CLASS} inline-flex items-center gap-2 px-3.5 py-1 text-xs font-medium text-muted-foreground`}
          >
            <Quote className="size-3.5 text-primary" />
            Candidate Stories
          </span>
          <h2 className="mt-4 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Trusted by calm, intentional applicants
          </h2>
        </div>
      </ScrollReveal>

      <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
        {TESTIMONIALS.map((item, idx) => (
          <ScrollReveal key={item.id} delay={idx * 80}>
            <figure
              className={`${GLASS_CARD_CLASS} flex h-full flex-col justify-between p-6 text-left`}
            >
              <blockquote className="text-sm leading-relaxed text-foreground/90">
                &ldquo;{item.quote}&rdquo;
              </blockquote>

              <figcaption className="mt-6 flex items-center gap-3 border-t border-black/[0.07] pt-4 dark:border-white/[0.08]">
                <div
                  className={`${NEUTRAL_ICON_CHIP_CLASS} size-10 shrink-0 rounded-full text-xs font-bold`}
                >
                  {item.initials}
                </div>
                <div className="min-w-0">
                  <div className="truncate font-heading text-sm font-semibold text-foreground">
                    {item.name}
                  </div>
                  <div className="truncate text-xs text-muted-foreground">
                    {item.role}
                  </div>
                </div>
              </figcaption>
            </figure>
          </ScrollReveal>
        ))}
      </div>
    </section>
  );
}

/* S10. FAQ Accordion (#faq) */
const FAQ_ITEMS = [
  {
    q: "Where do Job Pilot's remote job listings come from?",
    a: "We aggregate live remote and flexible roles concurrently from Remotive, Arbeitnow, Jobicy, Himalayas, and RemoteOK, filter out stale postings, and attach direct employer apply URLs.",
  },
  {
    q: "How does the dual ATS score work on PDF resumes?",
    a: "Instead of a single opaque percentage, Job Pilot parses your PDF layout directly and scores Job Match (alignment with target role keywords) separately from Resume Craft (clarity, structure, and measurable impact).",
  },
  {
    q: "Does the AI rewrite ever invent jobs, tools, or fake metrics?",
    a: "No. Both Gemini and Groq prompts run with strict grounding rules: dates, job titles, employers, and quantitative metrics from your original resume are preserved verbatim and highlighted in the diff view.",
  },
  {
    q: "Can I use Job Pilot without creating an account first?",
    a: "Yes. You can search live remote jobs, run ATS scans, and track applications locally right away. Signing up syncs your applied pipeline and resume history with the backend workspace.",
  },
  {
    q: "Is there any recruiter spam or paywall on apply links?",
    a: "Never. Job Pilot is built strictly for job seekers—every listing links directly to the verified source posting without gating apply buttons behind a subscription.",
  },
] as const;

export function FaqAccordionSection() {
  const [openIndex, setOpenIndex] = React.useState<number | null>(0);

  return (
    <section id="faq" className="mt-24 sm:mt-32">
      <ScrollReveal>
        <div className="mx-auto max-w-2xl text-center">
          <span
            className={`${GLASS_PILL_CLASS} inline-flex items-center gap-2 px-3.5 py-1 text-xs font-medium text-muted-foreground`}
          >
            <span className="size-1.5 rounded-full bg-primary" />
            FAQ
          </span>
          <h2 className="mt-4 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Frequently asked questions
          </h2>
        </div>
      </ScrollReveal>

      <div className="mx-auto mt-10 max-w-3xl space-y-3">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <ScrollReveal key={item.q} delay={idx * 60}>
              <div className={`${GLASS_CARD_CLASS} overflow-hidden`}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                >
                  <span className="font-heading text-sm font-semibold text-foreground sm:text-base">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`size-4 shrink-0 text-primary transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-250 ease-out ${
                    isOpen
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <p className="border-t border-black/[0.06] px-5 pb-4 pt-3 text-sm leading-relaxed text-muted-foreground dark:border-white/[0.08]">
                      {item.a}
                    </p>
                  </div>
                </div>
              </div>
            </ScrollReveal>
          );
        })}
      </div>
    </section>
  );
}

/* S11. Final CTA */
export function FinalCtaSection() {
  return (
    <section aria-label="Get started with Job Pilot" className="mt-24 sm:mt-32">
      <ScrollReveal>
        <div
          className={`${GLASS_CARD_CLASS} relative overflow-hidden px-6 py-12 text-center sm:px-12 sm:py-16`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-1/2 h-56 w-[460px] -translate-x-1/2 rounded-full opacity-75"
            style={{
              filter: "blur(55px)",
              background:
                "radial-gradient(circle, color-mix(in oklch, var(--glow, #2DD4A7) 32%, transparent) 0%, color-mix(in oklch, var(--primary) 18%, transparent) 45%, transparent 72%)",
            }}
          />

          <div className="relative z-10 mx-auto max-w-2xl">
            <h2 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Ready for your next remote offer?
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
              Search verified remote roles, run a truthful PDF fit audit, and
              tailor your resume in minutes.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Button
                size="lg"
                nativeButton={false}
                render={<Link href="/jobs" />}
                className="h-11 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-[0_0_28px_-4px_color-mix(in_oklch,var(--primary)_70%,transparent)] transition-all duration-200 hover:-translate-y-0.5"
              >
                <span>Find a job</span>
                <ArrowRight className="size-4" />
              </Button>
              <Button
                size="lg"
                variant="ghost"
                nativeButton={false}
                render={<Link href="/resume-builder" />}
                className={`${GLASS_PILL_CLASS} h-11 rounded-xl px-6 text-sm font-medium text-foreground hover:-translate-y-0.5`}
              >
                <FileCheck2 className="size-4 text-primary" />
                <span>Build ATS Resume</span>
              </Button>
            </div>
          </div>
        </div>
      </ScrollReveal>
    </section>
  );
}

/* S12. Footer */
const FOOTER_COLUMNS = [
  {
    heading: "Discover",
    links: [
      { label: "Jobs", href: "/jobs" },
      { label: "Companies", href: "#companies" },
      { label: "Salary Insights", href: "/salary-insights" },
      { label: "Interview Prep", href: "/interview-prep" },
    ],
  },
  {
    heading: "Resume & ATS",
    links: [
      { label: "ATS Scanner", href: "/ats-scanner" },
      { label: "Resume Builder", href: "/resume-builder" },
      { label: "How it works", href: "#how-it-works" },
      { label: "ATS Match Preview", href: "#ats-match" },
    ],
  },
  {
    heading: "Workspace",
    links: [
      { label: "Applied Tracker", href: "/applied" },
      { label: "Run History", href: "/history" },
      { label: "Settings", href: "/settings" },
      { label: "Pricing", href: "#pricing" },
    ],
  },
  {
    heading: "Account",
    links: [
      { label: "Login", href: "/login" },
      { label: "Sign up", href: "/signup" },
      { label: "FAQ", href: "#faq" },
    ],
  },
] as const;

export function LandingFooter() {
  return (
    <footer className="relative z-10 mx-auto mt-20 max-w-7xl border-t border-black/[0.08] px-4 pb-12 pt-12 sm:px-6 lg:px-8 dark:border-white/[0.1]">
      <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr]">
        <div className="col-span-2 lg:col-span-1">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-xs font-extrabold tracking-tight text-primary-foreground shadow-[0_0_24px_-4px_var(--primary)]">
              JP
            </div>
            <span className="font-heading text-base font-semibold tracking-tight text-foreground">
              Job Pilot
            </span>
          </Link>
          <p className="mt-3 max-w-xs text-xs leading-relaxed text-muted-foreground">
            Calm, glassmorphic job-seeker workspace for live remote feeds,
            honest PDF ATS diagnostics, and grounded resume tailoring.
          </p>
        </div>

        {FOOTER_COLUMNS.map((col) => (
          <div key={col.heading}>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              {col.heading}
            </h3>
            <ul className="mt-3 space-y-2.5">
              {col.links.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-xs text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-black/[0.06] pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center dark:border-white/[0.08]">
        <span>© {new Date().getFullYear()} Job Pilot. Built for job seekers.</span>
        <span>Verified live feeds • Grounded Gemini & Groq rewrites</span>
      </div>
    </footer>
  );
}
