"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { AppIcon, type AppIconName } from "@/components/app-icon";
import {
  AnimatedCounter,
  GlassSpotlightCard,
  ScrollReveal,
} from "@/components/scroll-reveal";
import { Button } from "@/components/ui/button";

// Shared crisp matte surface tokens (no blur filters for smooth 60fps scrolling).
export const GLASS_CARD_CLASS =
  "group relative rounded-[16px] border border-black/[0.09] bg-white/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_18px_42px_-20px_rgba(15,23,42,0.08)] transition-[transform,border-color,background-color] duration-300 ease-out hover:-translate-y-1 hover:border-black/[0.18] hover:bg-white dark:border-white/[0.10] dark:border-t-white/[0.16] dark:border-l-white/[0.14] dark:bg-[#12141c]/94 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_20px_48px_-20px_rgba(0,0,0,0.55)] dark:hover:border-white/[0.24] dark:hover:bg-[#171a25]";

export const GLASS_PILL_CLASS =
  "rounded-full border border-black/[0.09] bg-white/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-[transform,border-color,background-color] duration-200 hover:border-black/[0.18] hover:bg-white dark:border-white/[0.10] dark:border-t-white/[0.16] dark:bg-[#12141c]/94 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] dark:hover:border-white/[0.22] dark:hover:bg-[#171a25]";

export const NEUTRAL_ICON_TILE_CLASS =
  "flex items-center justify-center border border-black/[0.08] bg-[#F4F5F7] text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] dark:border-white/[0.12] dark:bg-white/[0.06] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]";

export type BrandKey =
  | "linear"
  | "typefully"
  | "loom"
  | "hubspot"
  | "afterpay"
  | "figma"
  | "framer"
  | "vercel"
  | "supabase"
  | "github"
  | "raycast"
  | "stripe";

const BRAND_LOGO_MAP: Record<
  BrandKey,
  { src: string; label: string; initials: string; monochromeWhite?: boolean }
> = {
  linear: { src: "/logos/linear.svg", label: "Linear", initials: "Li" },
  typefully: {
    src: "/logos/typefully.png",
    label: "Typefully",
    initials: "Ty",
  },
  loom: { src: "/logos/loom.svg", label: "Loom", initials: "Lo" },
  hubspot: { src: "/logos/hubspot.svg", label: "HubSpot", initials: "Hu" },
  afterpay: { src: "/logos/afterpay.svg", label: "Afterpay", initials: "Af" },
  figma: { src: "/logos/figma.svg", label: "Figma", initials: "Fi" },
  framer: {
    src: "/logos/framer.svg",
    label: "Framer",
    initials: "Fr",
    monochromeWhite: true,
  },
  vercel: {
    src: "/logos/vercel.svg",
    label: "Vercel",
    initials: "Ve",
    monochromeWhite: true,
  },
  supabase: { src: "/logos/supabase.svg", label: "Supabase", initials: "Su" },
  github: {
    src: "/logos/github.svg",
    label: "GitHub",
    initials: "GH",
    monochromeWhite: true,
  },
  raycast: { src: "/logos/raycast.svg", label: "Raycast", initials: "Ra" },
  stripe: { src: "/logos/stripe.svg", label: "Stripe", initials: "St" },
};

export function BrandLogo({
  brand,
  size = 24,
  className = "size-6 object-contain",
}: {
  brand: BrandKey;
  size?: number;
  className?: string;
}) {
  const [failed, setFailed] = React.useState(false);
  const meta = BRAND_LOGO_MAP[brand];

  if (failed) {
    return (
      <span
        aria-hidden="true"
        className="text-[11px] font-bold tracking-tight text-foreground"
      >
        {meta.initials}
      </span>
    );
  }

  return (
    <Image
      src={meta.src}
      alt={meta.label}
      width={size}
      height={size}
      unoptimized
      onError={() => setFailed(true)}
      className={`${className} ${meta.monochromeWhite ? "invert dark:invert-0" : ""}`.trim()}
    />
  );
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
    <ScrollReveal delay={delayMs} threshold={0.12}>
      <GlassSpotlightCard className="p-5 text-left">
        <Link
          href={`/jobs?q=${encodeURIComponent(company.query)}`}
          className="block focus:outline-none"
        >
          <div className={wide ? "flex items-start gap-4" : "space-y-3.5"}>
            <div
              className={`${NEUTRAL_ICON_TILE_CLASS} size-11 shrink-0 rounded-xl`}
            >
              <BrandLogo brand={company.brand} size={24} className="size-6 object-contain" />
            </div>

            <div className="min-w-0 flex-1 space-y-2.5">
              <div>
                <h3 className="font-heading text-base font-semibold tracking-tight text-foreground">
                  {company.name}
                </h3>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-[var(--muted-foreground)]">
                  <span className="inline-flex items-center gap-1.5">
                    <AppIcon name="briefcase" size={16} />
                    {company.roles}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <AppIcon name="star" size={16} />
                    {company.benefits}
                  </span>
                  {company.employees && (
                    <span className="inline-flex items-center gap-1.5">
                      <AppIcon name="users" size={16} />
                      {company.employees}
                    </span>
                  )}
                </div>
              </div>

              <p className="line-clamp-2 text-xs leading-relaxed text-[var(--muted-foreground)]">
                {company.description}
              </p>

              <div className="flex flex-wrap gap-2 pt-0.5">
                {company.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-black/[0.08] bg-[#F4F5F7] px-2.5 py-0.5 text-[11px] font-medium text-[var(--muted-foreground)] dark:border-white/[0.1] dark:bg-white/[0.05]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </Link>
      </GlassSpotlightCard>
    </ScrollReveal>
  );
}

function CategoryGlassCard({
  count,
  title,
  description,
  query,
  icon,
  avatarBrands,
  delayMs,
}: {
  count: number;
  title: string;
  description: string;
  query: string;
  icon: "design" | "dev";
  avatarBrands: BrandKey[];
  delayMs: number;
}) {
  return (
    <ScrollReveal delay={delayMs} threshold={0.12}>
      <GlassSpotlightCard className="h-full p-5 text-left">
        <Link
          href={`/jobs?q=${encodeURIComponent(query)}`}
          className="flex h-full flex-col justify-between focus:outline-none"
        >
          <div className="flex items-center justify-between gap-3">
            <AppIcon
              name={icon === "design" ? "wand" : "laptop"}
              size={28}
            />

            {/* 32px crisp matte overlapping brand logo circles */}
            <div className="flex items-center -space-x-2" aria-hidden="true">
              {avatarBrands.map((brand) => (
                <span
                  key={brand}
                  className="flex size-8 shrink-0 items-center justify-center rounded-full border border-black/[0.10] bg-white/95 p-1.5 shadow-sm ring-2 ring-[var(--bg,var(--background))] dark:border-white/[0.16] dark:border-t-white/[0.22] dark:bg-[#171a25]"
                >
                  <BrandLogo
                    brand={brand}
                    size={20}
                    className="size-full object-contain"
                  />
                </span>
              ))}
            </div>
          </div>

          <div className="mt-5 space-y-1.5">
            <h3 className="font-heading text-lg font-semibold tracking-tight text-foreground">
              <AnimatedCounter
                value={count}
                className="text-[var(--accent,var(--primary))]"
              />{" "}
              {title}
            </h3>
            <p className="line-clamp-2 text-xs leading-relaxed text-[var(--muted-foreground)]">
              {description}
            </p>
          </div>
        </Link>
      </GlassSpotlightCard>
    </ScrollReveal>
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
      <div
        className="grid grid-cols-1 gap-5 pb-12 lg:grid-cols-[1fr_2fr_1fr] lg:items-start"
        style={{
          maskImage:
            "linear-gradient(to bottom, #000 0%, #000 84%, rgb(0 0 0 / 0.55) 97%, rgb(0 0 0 / 0.2) 100%)",
          WebkitMaskImage:
            "linear-gradient(to bottom, #000 0%, #000 84%, rgb(0 0 0 / 0.55) 97%, rgb(0 0 0 / 0.2) 100%)",
        }}
      >
        <div className="flex flex-col gap-5">
          {LEFT_COMPANIES.map((company, idx) => (
            <CompanyGlassCard
              key={company.id}
              company={company}
              delayMs={idx * 90}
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
              avatarBrands={["figma", "framer", "linear"]}
              delayMs={180}
            />
            <CategoryGlassCard
              count={89}
              title="Developer Jobs"
              description="Frontend, Rust systems, and full-stack engineering roles with real salary bands and direct links."
              query="Developer"
              icon="dev"
              avatarBrands={["vercel", "supabase", "github"]}
              delayMs={270}
            />
          </div>

          <CompanyGlassCard
            company={WIDE_CENTER_COMPANY}
            delayMs={360}
            wide
          />
        </div>

        <div className="flex flex-col gap-5">
          {RIGHT_COMPANIES.map((company, idx) => (
            <CompanyGlassCard
              key={company.id}
              company={company}
              delayMs={450 + idx * 90}
            />
          ))}
        </div>
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[var(--bg,var(--background))]/50 to-transparent"
      />
    </section>
  );
}

/* S4. "How it works" — 3 Steps (#how-it-works) */
const HOW_IT_WORKS_STEPS: readonly {
  step: string;
  title: string;
  description: string;
  iconName: AppIconName;
  href: string;
  cta: string;
}[] = [
  {
    step: "01",
    title: "Discover Verified Feeds",
    description:
      "Search live remote engineering, design, and product openings aggregated straight from Remotive, Arbeitnow, Jobicy, Himalayas, and RemoteOK with direct apply links.",
    iconName: "satellite",
    href: "/jobs",
    cta: "Explore live feeds",
  },
  {
    step: "02",
    title: "Audit PDF vs. JD Fit",
    description:
      "Upload your actual PDF resume or paste text to inspect dual scores: overall resume craft quality alongside honest keyword match against the job description.",
    iconName: "scanner",
    href: "/ats-scanner",
    cta: "Open ATS scanner",
  },
  {
    step: "03",
    title: "Tailor & Track Honestly",
    description:
      "Generate grounded Gemini or Groq bullet rewrites that preserve your real metrics and dates, export a clean ATS resume, and track every application status.",
    iconName: "shield",
    href: "/resume-builder",
    cta: "Build tailored resume",
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="mt-20 sm:mt-28"
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 420px" }}
    >
      <ScrollReveal>
        <div className="mx-auto max-w-2xl text-center">
          <span
            className={`${GLASS_PILL_CLASS} inline-flex items-center gap-2 px-3.5 py-1 text-xs font-medium text-[var(--muted-foreground)]`}
          >
            <span className="size-1.5 rounded-full bg-[var(--accent,var(--primary))]" />
            Workflow
          </span>
          <h2 className="mt-4 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            How Job Pilot works
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--muted-foreground)] sm:text-base">
            Three calm steps from live remote discovery to a grounded, ATS-ready
            application.
          </p>
        </div>
      </ScrollReveal>

      <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
        {HOW_IT_WORKS_STEPS.map((item, idx) => (
            <ScrollReveal key={item.step} delay={idx * 90}>
              <GlassSpotlightCard className="h-full p-6 text-left">
                <Link
                  href={item.href}
                  className="flex h-full flex-col justify-between focus:outline-none"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <AppIcon name={item.iconName} size={28} />
                      <span className="font-mono text-xs font-semibold tracking-widest text-[var(--accent,var(--primary))]">
                        {item.step}
                      </span>
                    </div>

                    <h3 className="mt-5 font-heading text-lg font-semibold tracking-tight text-foreground">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--muted-foreground)]">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent,var(--primary))]">
                    <span>{item.cta}</span>
                    <span
                      aria-hidden="true"
                      className="text-sm leading-none transition-transform duration-200 group-hover:translate-x-1"
                    >
                      ›
                    </span>
                  </div>
                </Link>
              </GlassSpotlightCard>
            </ScrollReveal>
          ))}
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
    <section
      id="featured-jobs"
      className="mt-24 sm:mt-28"
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 520px" }}
    >
      <ScrollReveal>
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span
              className={`${GLASS_PILL_CLASS} inline-flex items-center gap-2 px-3.5 py-1 text-xs font-medium text-[var(--muted-foreground)]`}
            >
              <span className="size-1.5 rounded-full bg-[var(--accent,var(--primary))]" />
              Live Direct Feeds
            </span>
            <h2 className="mt-4 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Featured remote jobs
            </h2>
            <p className="mt-2 max-w-xl text-sm text-[var(--muted-foreground)] sm:text-base">
              Clean roles with transparent bands, work-mode clarity, and direct
              employer links.
            </p>
          </div>

          <Button
            variant="ghost"
            size="sm"
            nativeButton={false}
            render={<Link href="/jobs" />}
            className={`${GLASS_PILL_CLASS} group h-9 px-4 text-xs font-semibold text-foreground`}
          >
            <span>Browse all live jobs</span>
            <span
              aria-hidden="true"
              className="text-sm leading-none text-[var(--muted-foreground)] transition-transform duration-200 group-hover:translate-x-1"
            >
              ›
            </span>
          </Button>
        </div>
      </ScrollReveal>

      <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
        {FEATURED_JOBS.map((job, idx) => (
          <ScrollReveal key={job.id} delay={idx * 90}>
            <GlassSpotlightCard className="h-full p-5 text-left">
              <Link
                href={`/jobs?q=${encodeURIComponent(job.query)}`}
                className="flex h-full flex-col justify-between focus:outline-none"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div
                        className={`${NEUTRAL_ICON_TILE_CLASS} size-11 shrink-0 rounded-xl`}
                      >
                        <BrandLogo
                          brand={job.brand}
                          size={24}
                          className="size-6 object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[var(--muted-foreground)]">
                          {job.company}
                        </div>
                        <h3 className="mt-0.5 font-heading text-base font-semibold tracking-tight text-foreground">
                          {job.role}
                        </h3>
                      </div>
                    </div>
                    <span
                      aria-hidden="true"
                      className="shrink-0 text-sm leading-none text-[var(--muted-foreground)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
                    >
                      ↗
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full border border-[var(--accent,var(--primary))]/35 bg-[var(--accent,var(--primary))]/10 px-2.5 py-0.5 font-semibold text-[var(--accent,var(--primary))]">
                      {job.compensation}
                    </span>
                    <span className="rounded-full border border-black/[0.08] bg-[#F4F5F7] px-2.5 py-0.5 font-medium text-foreground/90 dark:border-white/[0.1] dark:bg-white/[0.06]">
                      {job.workMode}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-[#F4F5F7] px-2.5 py-0.5 text-[11px] font-medium text-[var(--muted-foreground)] dark:border-white/[0.1] dark:bg-white/[0.05]">
                      <AppIcon name="check" size={14} />
                      {job.source}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.06] pt-3.5 dark:border-white/[0.08]">
                  <div className="flex flex-wrap gap-1.5">
                    {job.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md border border-black/[0.07] bg-[#F4F5F7] px-2 py-0.5 text-[11px] text-[var(--muted-foreground)] dark:border-white/[0.08] dark:bg-white/[0.04]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--muted-foreground)]">
                    <AppIcon name="location" size={15} />
                    {job.location}
                  </span>
                </div>
              </Link>
            </GlassSpotlightCard>
          </ScrollReveal>
        ))}
      </div>
    </section>
  );
}

/* S6. Companies Hiring (Infinite Smooth Marquee) */
const HIRING_COMPANIES: { name: string; brand: BrandKey }[] = [
  { name: "Linear", brand: "linear" },
  { name: "Vercel", brand: "vercel" },
  { name: "Loom", brand: "loom" },
  { name: "Raycast", brand: "raycast" },
  { name: "Afterpay", brand: "afterpay" },
  { name: "Figma", brand: "figma" },
  { name: "Supabase", brand: "supabase" },
  { name: "Framer", brand: "framer" },
  { name: "GitHub", brand: "github" },
  { name: "Stripe", brand: "stripe" },
  { name: "HubSpot", brand: "hubspot" },
  { name: "Typefully", brand: "typefully" },
];

export function CompaniesHiringRowSection() {
  return (
    <section
      aria-label="Companies hiring remotely"
      className="mt-20 sm:mt-24"
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 160px" }}
    >
      <ScrollReveal>
        <p className="text-center text-xs font-medium uppercase tracking-[0.18em] text-[var(--muted-foreground)]">
          Remote-first teams hiring across verified feeds
        </p>

        <div className="marquee-group mask-fade-x relative mt-6 overflow-hidden py-2">
          <div className="animate-marquee items-center">
            <div className="flex shrink-0 items-center gap-4 pr-4">
              {HIRING_COMPANIES.map((company) => (
                <Link
                  key={company.name}
                  href={`/jobs?q=${encodeURIComponent(company.name)}`}
                  className={`${GLASS_PILL_CLASS} inline-flex shrink-0 items-center gap-2.5 px-4 py-2 text-sm font-medium text-foreground/90 hover:-translate-y-0.5`}
                >
                  <span
                    className={`${NEUTRAL_ICON_TILE_CLASS} size-7 rounded-full p-1.5`}
                  >
                    <BrandLogo
                      brand={company.brand}
                      size={16}
                      className="size-full object-contain"
                    />
                  </span>
                  <span>{company.name}</span>
                </Link>
              ))}
            </div>

            <div
              aria-hidden="true"
              className="flex shrink-0 items-center gap-4 pr-4"
            >
              {HIRING_COMPANIES.map((company) => (
                <Link
                  key={`${company.name}-dup`}
                  href={`/jobs?q=${encodeURIComponent(company.name)}`}
                  tabIndex={-1}
                  className={`${GLASS_PILL_CLASS} inline-flex shrink-0 items-center gap-2.5 px-4 py-2 text-sm font-medium text-foreground/90 hover:-translate-y-0.5`}
                >
                  <span
                    className={`${NEUTRAL_ICON_TILE_CLASS} size-7 rounded-full p-1.5`}
                  >
                    <BrandLogo
                      brand={company.brand}
                      size={16}
                      className="size-full object-contain"
                    />
                  </span>
                  <span>{company.name}</span>
                </Link>
              ))}
            </div>
          </div>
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
    <section
      id="ats-match"
      className="mt-24 sm:mt-32"
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 560px" }}
    >
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-12">
        <ScrollReveal>
          <div>
            <span
              className={`${GLASS_PILL_CLASS} inline-flex items-center gap-2 px-3.5 py-1 text-xs font-medium text-[var(--muted-foreground)]`}
            >
              <AppIcon name="sparkles" size={16} />
              Multimodal PDF & Grounded AI
            </span>
            <h2 className="mt-4 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Honest ATS diagnostics without fabricated fluff
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[var(--muted-foreground)] sm:text-base">
              Drop in your PDF resume alongside any job description. Job Pilot
              parses real document layout, scores your{" "}
              <span className="font-medium text-foreground">Job Match</span>{" "}
              separately from your{" "}
              <span className="font-medium text-foreground">Resume Craft</span>,
              and generates Gemini or Groq bullet rewrites strictly grounded in
              your real roles, metrics, and dates.
            </p>

            <ul className="mt-6 space-y-3 text-sm text-[var(--muted-foreground)]">
              <li className="flex items-start gap-2.5">
                <AppIcon name="check" size={16} className="mt-0.5" />
                <span>
                  Multimodal PDF extraction preserves section structure, dates,
                  and quantitative achievements.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <AppIcon name="check" size={16} className="mt-0.5" />
                <span>
                  Dual score gauges separate missing role keywords from writing
                  clarity and formatting quality.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <AppIcon name="check" size={16} className="mt-0.5" />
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
                className="group relative h-11 overflow-hidden rounded-xl bg-[var(--accent,var(--primary))] px-5 text-sm font-semibold text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_26px_-4px_color-mix(in_srgb,var(--accent,var(--primary))_65%,transparent)] transition-[transform,border-color,background-color] duration-200 hover:-translate-y-0.5"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[340%] motion-reduce:hidden"
                />
                <AppIcon name="scanner" size={18} />
                <span>Scan Resume Fit</span>
              </Button>
              <Button
                size="lg"
                variant="ghost"
                nativeButton={false}
                render={<Link href="/resume-builder" />}
                className={`${GLASS_PILL_CLASS} h-11 rounded-xl px-5 text-sm font-medium text-foreground hover:-translate-y-0.5`}
              >
                <AppIcon name="resume" size={18} />
                <span>Open Resume Builder</span>
              </Button>
            </div>
          </div>
        </ScrollReveal>

        <ScrollReveal delay={90}>
          <GlassSpotlightCard className="p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] pb-4 dark:border-white/[0.1]">
              <div>
                <div className="text-xs font-medium text-[var(--muted-foreground)]">
                  ATS Audit Preview • Senior Backend Role
                </div>
                <div className="mt-0.5 font-heading text-base font-semibold text-foreground">
                  Resume_Alex_Rivera_2026.pdf
                </div>
              </div>
              <span className="rounded-full border border-[var(--accent,var(--primary))]/35 bg-[var(--accent,var(--primary))]/15 px-3 py-1 text-xs font-semibold text-[var(--accent,var(--primary))]">
                Grounded Diff Ready
              </span>
            </div>

            {/* Dual Gauges */}
            <div className="mt-5 grid grid-cols-2 gap-4">
              <div className="rounded-2xl border border-black/[0.08] bg-[#F4F5F7] p-4 dark:border-white/[0.1] dark:bg-white/[0.04]">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-medium text-[var(--muted-foreground)]">
                    Job Match
                  </span>
                  <span className="font-heading text-2xl font-bold text-[var(--accent,var(--primary))]">
                    89%
                  </span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.08]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: "89%",
                      background:
                        "linear-gradient(90deg, var(--glow-1, #B8F36B) 0%, var(--glow-2, #2DD4BF) 65%, var(--glow-3, #8B5CF6) 100%)",
                    }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-[var(--muted-foreground)]">
                  14 of 16 core requirements verified
                </p>
              </div>

              <div className="rounded-2xl border border-black/[0.08] bg-[#F4F5F7] p-4 dark:border-white/[0.1] dark:bg-white/[0.04]">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-medium text-[var(--muted-foreground)]">
                    Resume Craft
                  </span>
                  <span className="font-heading text-2xl font-bold text-foreground">
                    94%
                  </span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.08]">
                  <div
                    className="h-full rounded-full bg-[var(--accent,var(--primary))]"
                    style={{ width: "94%" }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-[var(--muted-foreground)]">
                  Clean hierarchy & quantified impact
                </p>
              </div>
            </div>

            {/* Highlighted Missing Keywords */}
            <div className="mt-5 rounded-2xl border border-black/[0.08] bg-[#F4F5F7] p-4 dark:border-white/[0.1] dark:bg-white/[0.04]">
              <div className="text-xs font-semibold text-foreground">
                Missing JD keywords to surface truthfully
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {MISSING_KEYWORDS.map((kw) => (
                  <span
                    key={kw}
                    className="rounded-full border border-[var(--accent,var(--primary))]/35 bg-[var(--accent,var(--primary))]/15 px-2.5 py-1 text-xs font-medium text-[var(--accent,var(--primary))]"
                  >
                    + {kw}
                  </span>
                ))}
              </div>
            </div>

            {/* Preserved Fact Diff */}
            <div className="mt-4 space-y-2.5 rounded-2xl border border-black/[0.08] bg-[#F4F5F7] p-4 dark:border-white/[0.1] dark:bg-white/[0.04]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">
                  Preserved Fact Rewrite (Gemini / Groq)
                </span>
                <span className="text-[11px] text-[var(--accent,var(--primary))]">
                  Metrics & dates locked
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--muted-foreground)] line-through opacity-70">
                Built API caching layer that improved response speed for backend
                endpoints by 38% across 2024–2025.
              </p>
              <p className="rounded-xl border border-[var(--accent,var(--primary))]/25 bg-[var(--accent,var(--primary))]/[0.08] px-3 py-2 text-xs leading-relaxed text-foreground">
                Architected{" "}
                <span className="font-semibold text-[var(--accent,var(--primary))]">
                  distributed caching
                </span>{" "}
                with strict{" "}
                <span className="font-semibold text-[var(--accent,var(--primary))]">
                  SLO latency budgets
                </span>
                , reducing p95 endpoint latency by 38% (2024–2025).
              </p>
            </div>
          </GlassSpotlightCard>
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
            className={`${GLASS_PILL_CLASS} inline-flex items-center gap-2 px-3.5 py-1 text-xs font-medium text-[var(--muted-foreground)]`}
          >
            <span className="size-1.5 rounded-full bg-[var(--accent,var(--primary))]" />
            Job Seeker Pricing
          </span>
          <h2 className="mt-4 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Simple plans built for candidates
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--muted-foreground)] sm:text-base">
            Transparent pricing for job seekers — no recruiter bloat, no hidden
            paywalls on direct job links.
          </p>
        </div>
      </ScrollReveal>

      <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-3">
        {PRICING_PLANS.map((plan, idx) => (
          <ScrollReveal key={plan.id} delay={idx * 90}>
            <GlassSpotlightCard
              className={`flex h-full flex-col justify-between p-6 ${
                plan.highlighted
                  ? "border-[var(--accent,var(--primary))]/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_20px_54px_-18px_color-mix(in_srgb,var(--accent,var(--primary))_32%,transparent)] dark:border-[var(--accent,var(--primary))]/50"
                  : ""
              }`}
            >
              <div className="flex h-full flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-heading text-lg font-semibold text-foreground">
                      {plan.name}
                    </h3>
                    {plan.badge && (
                      <span className="rounded-full bg-[var(--accent,var(--primary))]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent,var(--primary))] ring-1 ring-[var(--accent,var(--primary))]/30">
                        {plan.badge}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className="font-heading text-4xl font-bold tracking-tight text-foreground">
                      {plan.price}
                    </span>
                    <span className="text-xs font-medium text-[var(--muted-foreground)]">
                      {plan.cadence}
                    </span>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-[var(--muted-foreground)]">
                    {plan.description}
                  </p>

                  <ul className="mt-6 space-y-2.5 border-t border-black/[0.07] pt-5 text-sm text-foreground/90 dark:border-white/[0.09]">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <AppIcon name="check" size={16} className="mt-0.5" />
                        <span className="text-xs leading-relaxed text-[var(--muted-foreground)] sm:text-sm">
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
                      className="group relative h-11 w-full overflow-hidden rounded-xl bg-[var(--accent,var(--primary))] text-sm font-semibold text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_26px_-4px_color-mix(in_srgb,var(--accent,var(--primary))_65%,transparent)] transition-[transform,border-color,background-color] duration-200 hover:-translate-y-0.5"
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[340%] motion-reduce:hidden"
                      />
                      <span>{plan.ctaLabel}</span>
                      <span
                        aria-hidden="true"
                        className="text-sm leading-none transition-transform duration-200 group-hover:translate-x-1"
                      >
                        ›
                      </span>
                    </Button>
                  ) : (
                    <Button
                      size="lg"
                      variant="ghost"
                      nativeButton={false}
                      render={<Link href={plan.href} />}
                      className={`${GLASS_PILL_CLASS} group h-11 w-full rounded-xl text-sm font-medium text-foreground`}
                    >
                      <span>{plan.ctaLabel}</span>
                      <span
                        aria-hidden="true"
                        className="text-sm leading-none text-[var(--muted-foreground)] transition-transform duration-200 group-hover:translate-x-1"
                      >
                        ›
                      </span>
                    </Button>
                  )}
                </div>
              </div>
            </GlassSpotlightCard>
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
    <section
      id="testimonials"
      className="mt-24 sm:mt-32"
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 400px" }}
    >
      <ScrollReveal>
        <div className="mx-auto max-w-2xl text-center">
          <span
            className={`${GLASS_PILL_CLASS} inline-flex items-center gap-2 px-3.5 py-1 text-xs font-medium text-[var(--muted-foreground)]`}
          >
            <AppIcon name="chat" size={16} />
            Candidate Stories
          </span>
          <h2 className="mt-4 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Trusted by calm, intentional applicants
          </h2>
        </div>
      </ScrollReveal>

      <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
        {TESTIMONIALS.map((item, idx) => (
          <ScrollReveal key={item.id} delay={idx * 90}>
            <GlassSpotlightCard className="h-full p-6 text-left">
              <figure className="flex h-full flex-col justify-between">
                <blockquote className="text-sm leading-relaxed text-foreground/90">
                  &ldquo;{item.quote}&rdquo;
                </blockquote>

                <figcaption className="mt-6 flex items-center gap-3 border-t border-black/[0.07] pt-4 dark:border-white/[0.08]">
                  <div
                    className={`${NEUTRAL_ICON_TILE_CLASS} size-10 shrink-0 rounded-full text-xs font-bold`}
                  >
                    {item.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate font-heading text-sm font-semibold text-foreground">
                      {item.name}
                    </div>
                    <div className="truncate text-xs text-[var(--muted-foreground)]">
                      {item.role}
                    </div>
                  </div>
                </figcaption>
              </figure>
            </GlassSpotlightCard>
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
    <section
      id="faq"
      className="mt-24 sm:mt-32"
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 480px" }}
    >
      <ScrollReveal>
        <div className="mx-auto max-w-2xl text-center">
          <span
            className={`${GLASS_PILL_CLASS} inline-flex items-center gap-2 px-3.5 py-1 text-xs font-medium text-[var(--muted-foreground)]`}
          >
            <span className="size-1.5 rounded-full bg-[var(--accent,var(--primary))]" />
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
            <ScrollReveal key={item.q} delay={idx * 90}>
              <div className={`${GLASS_CARD_CLASS} overflow-hidden hover:translate-y-0`}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                >
                  <span className="font-heading text-sm font-semibold text-foreground sm:text-base">
                    {item.q}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`shrink-0 text-sm leading-none text-[var(--muted-foreground)] transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  >
                    ▾
                  </span>
                </button>
                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-250 ease-out ${
                    isOpen
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <p className="border-t border-black/[0.06] px-5 pb-4 pt-3 text-sm leading-relaxed text-[var(--muted-foreground)] dark:border-white/[0.08]">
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
    <section
      aria-label="Get started with Job Pilot"
      className="mt-24 sm:mt-32"
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 360px" }}
    >
      <ScrollReveal>
        <GlassSpotlightCard className="px-6 py-12 text-center sm:px-12 sm:py-16">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-1/2 h-64 w-[580px] -translate-x-1/2 rounded-full opacity-35 dark:opacity-75"
            style={{
              background:
                "radial-gradient(ellipse at center, color-mix(in srgb, var(--glow-1, #B8F36B) 26%, transparent) 0%, color-mix(in srgb, var(--glow-2, #2DD4BF) 18%, transparent) 38%, color-mix(in srgb, var(--glow-3, #8B5CF6) 9%, transparent) 64%, transparent 86%)",
            }}
          />

          <div className="relative z-10 mx-auto max-w-2xl">
            <h2 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Ready for your next remote offer?
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-[var(--muted-foreground)] sm:text-base">
              Search verified remote roles, run a truthful PDF fit audit, and
              tailor your resume in minutes.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Button
                size="lg"
                nativeButton={false}
                render={<Link href="/jobs" />}
                className="group relative h-11 overflow-hidden rounded-xl bg-[var(--accent,var(--primary))] px-6 text-sm font-semibold text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_28px_-4px_color-mix(in_srgb,var(--accent,var(--primary))_70%,transparent)] transition-[transform,border-color,background-color] duration-200 hover:-translate-y-0.5"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[340%] motion-reduce:hidden"
                />
                <AppIcon name="rocket" size={18} />
                <span>Find a job</span>
                <span
                  aria-hidden="true"
                  className="text-sm leading-none transition-transform duration-200 group-hover:translate-x-1"
                >
                  ›
                </span>
              </Button>
              <Button
                size="lg"
                variant="ghost"
                nativeButton={false}
                render={<Link href="/resume-builder" />}
                className={`${GLASS_PILL_CLASS} h-11 rounded-xl px-6 text-sm font-medium text-foreground hover:-translate-y-0.5`}
              >
                <AppIcon name="resume" size={18} />
                <span>Build ATS Resume</span>
              </Button>
            </div>
          </div>
        </GlassSpotlightCard>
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
    <footer
      className="relative z-10 mx-auto mt-20 max-w-7xl border-t border-black/[0.08] px-4 pb-12 pt-12 sm:px-6 lg:px-8 dark:border-white/[0.1]"
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 320px" }}
    >
      <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr]">
        <div className="col-span-2 lg:col-span-1">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-[var(--accent,var(--primary))] text-xs font-extrabold tracking-tight text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_24px_-4px_var(--accent,var(--primary))]">
              JP
            </div>
            <span className="font-heading text-base font-semibold tracking-tight text-foreground">
              Job Pilot
            </span>
          </Link>
          <p className="mt-3 max-w-xs text-xs leading-relaxed text-[var(--muted-foreground)]">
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
                    className="text-xs text-[var(--muted-foreground)] transition-colors hover:text-foreground"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-black/[0.06] pt-6 text-xs text-[var(--muted-foreground)] sm:flex-row sm:items-center dark:border-white/[0.08]">
        <span>© 2026 Job Pilot. Built for job seekers.</span>
        <span>Verified live feeds • Grounded Gemini & Groq rewrites</span>
      </div>
    </footer>
  );
}
