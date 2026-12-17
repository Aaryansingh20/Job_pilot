"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { AppIcon, type AppIconName } from "@/components/app-icon";
import { JobPilotLogo } from "@/components/job-pilot-logo";
import {
  AnimatedBar,
  AnimatedCounter,
  GlassSpotlightCard,
  ScrollReveal,
} from "@/components/scroll-reveal";
import { Button } from "@/components/ui/button";

// Shared crisp surface tokens used across the landing page.
export const GLASS_CARD_CLASS =
  "rounded-2xl border border-[var(--landing-border)] bg-[var(--landing-card)] shadow-[0_18px_44px_-30px_rgba(15,23,42,0.16)]";

export const GLASS_PILL_CLASS =
  "rounded-full border border-[var(--landing-border)] bg-[var(--landing-card)] shadow-[0_6px_18px_-12px_rgba(15,23,42,0.2)] transition-[transform,border-color,background-color] duration-200 hover:border-[var(--landing-border-strong)] hover:bg-[var(--landing-card-hover)]";

export const NEUTRAL_ICON_TILE_CLASS =
  "flex items-center justify-center border border-[var(--landing-border)] bg-[var(--landing-tint)] text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]";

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
      className={`${className} ${meta.monochromeWhite ? "invert" : ""}`.trim()}
    />
  );
}

function PillLabel({
  icon,
  children,
}: {
  icon?: AppIconName;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`${GLASS_PILL_CLASS} inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium text-[var(--muted-foreground)]`}
    >
      {icon ? (
        <AppIcon name={icon} size={14} />
      ) : (
        <span className="size-1.5 rounded-full bg-[var(--accent,var(--primary))]" />
      )}
      {children}
    </span>
  );
}

function SectionHeader({
  label,
  icon,
  title,
  description,
  align = "center",
}: {
  label: string;
  icon?: AppIconName;
  title: React.ReactNode;
  description?: string;
  align?: "center" | "left";
}) {
  return (
    <ScrollReveal direction="up">
      <div
        className={
          align === "center"
            ? "mx-auto max-w-2xl text-center"
            : "max-w-2xl text-left"
        }
      >
        <PillLabel icon={icon}>{label}</PillLabel>
        <h2 className="mt-4 text-balance font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-[2.75rem] lg:leading-[1.1]">
          {title}
        </h2>
        {description ? (
          <p className="mt-4 text-pretty text-sm leading-relaxed text-[var(--muted-foreground)] sm:text-base">
            {description}
          </p>
        ) : null}
      </div>
    </ScrollReveal>
  );
}

/* S1. Live sources marquee */
const LIVE_SOURCES = [
  "Arbeitsagentur",
  "Arbeitnow",
  "Greenhouse",
  "Ashby",
  "Lever",
  "Recruitee",
  "GermanTechJobs",
  "DevITjobs",
  "SwissDevJobs",
  "Berlin Startup Jobs",
  "Himalayas",
  "RemoteOK",
  "Remotive",
  "Jobicy",
  "We Work Remotely",
  "Working Nomads",
] as const;

const SOURCE_DOT_COLORS = [
  "var(--glow-1, #B8F36B)",
  "var(--glow-2, #2DD4BF)",
  "var(--glow-3, #8B5CF6)",
] as const;

export function LogoMarqueeSection() {
  return (
    <section
      id="sources"
      aria-label="Live job sources"
      className="mt-20 sm:mt-24"
    >
      <ScrollReveal>
        <p className="text-center text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--muted-foreground)]">
          One search across 16 live job sources
        </p>
        <div className="mx-auto mt-6 flex max-w-4xl flex-wrap items-center justify-center gap-2">
          {LIVE_SOURCES.map((name, idx) => (
            <span
              key={name}
              className={`${GLASS_PILL_CLASS} inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium text-foreground/85`}
            >
              <span
                className="size-1.5 rounded-full"
                style={{
                  background: SOURCE_DOT_COLORS[idx % SOURCE_DOT_COLORS.length],
                }}
              />
              {name}
            </span>
          ))}
        </div>
      </ScrollReveal>
    </section>
  );
}

/* S2. Bento feature grid (#features) */
const BENTO_JOBS = [
  {
    title: "Senior Product Designer",
    company: "Linear",
    brand: "linear" as BrandKey,
    meta: "Remote · EU",
    match: "92%",
  },
  {
    title: "Rust Backend Engineer",
    company: "Supabase",
    brand: "supabase" as BrandKey,
    meta: "Remote · Worldwide",
    match: "88%",
  },
  {
    title: "Frontend Engineer, Next.js",
    company: "Vercel",
    brand: "vercel" as BrandKey,
    meta: "Hybrid · Berlin",
    match: "85%",
  },
];

const TRACKER_COLUMNS = [
  { label: "Saved", count: 14, color: "var(--glow-2, #2DD4BF)" },
  { label: "Applied", count: 8, color: "var(--accent, var(--primary))" },
  { label: "Interview", count: 3, color: "var(--glow-3, #8B5CF6)" },
  { label: "Offer", count: 1, color: "var(--glow-1, #B8F36B)" },
] as const;

export function BentoFeaturesSection() {
  return (
    <section id="features" className="mt-24 sm:mt-32">
      <SectionHeader
        label="One calm workspace"
        icon="sparkles"
        title={
          <>
            Everything you need to land the role,{" "}
            <span className="bg-gradient-to-r from-[var(--accent,var(--primary))] via-[#2DD4BF] to-[#8B5CF6] bg-clip-text text-transparent">
              in one place
            </span>
          </>
        }
        description="Search live feeds, check honest ATS fit, tailor your resume, and track every application without twelve open tabs."
      />

      <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Big card: live feed */}
        <ScrollReveal className="md:col-span-2" direction="up">
          <GlassSpotlightCard className="h-full p-6 sm:p-7" innerClassName="flex h-full flex-col justify-between gap-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className={`${NEUTRAL_ICON_TILE_CLASS} size-10 rounded-xl`}>
                  <AppIcon name="satellite" size={20} />
                </div>
                <h3 className="mt-4 font-heading text-xl font-semibold tracking-tight text-foreground">
                  <AnimatedCounter value={21500} suffix="+" /> live jobs, one search
                </h3>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--muted-foreground)]">
                  Aggregated from 16 live boards, ATS feeds, and startup job
                  pages. Filter by city, remote mode, role, or source.
                </p>
              </div>
              <span className="hidden shrink-0 rounded-full border border-[var(--accent,var(--primary))]/30 bg-[var(--accent,var(--primary))]/10 px-2.5 py-1 text-[11px] font-semibold text-[var(--accent,var(--primary))] sm:inline-flex">
                Live now
              </span>
            </div>

            <div className="space-y-2.5">
              {BENTO_JOBS.map((job, idx) => (
                <div
                  key={job.title}
                  className="flex items-center gap-3 rounded-xl border border-[var(--landing-border)] bg-[var(--landing-tint)] px-3.5 py-3 transition-colors duration-200 hover:border-[var(--accent,var(--primary))]/30 hover:bg-[var(--landing-tint-strong)]"
                  style={{ transitionDelay: `${idx * 30}ms` }}
                >
                  <span
                    className={`${NEUTRAL_ICON_TILE_CLASS} size-9 shrink-0 rounded-lg`}
                  >
                    <BrandLogo
                      brand={job.brand}
                      size={18}
                      className="size-[18px] object-contain"
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-foreground">
                      {job.title}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-[var(--muted-foreground)]">
                      {job.company} · {job.meta}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-[var(--accent,var(--primary))]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent,var(--primary))]">
                    {job.match} match
                  </span>
                </div>
              ))}
            </div>
          </GlassSpotlightCard>
        </ScrollReveal>

        {/* ATS card */}
        <ScrollReveal delay={90} direction="up">
          <GlassSpotlightCard className="h-full p-6 sm:p-7" innerClassName="flex h-full flex-col justify-between gap-5">
            <div>
              <div className={`${NEUTRAL_ICON_TILE_CLASS} size-10 rounded-xl`}>
                <AppIcon name="scanner" size={20} />
              </div>
              <h3 className="mt-4 font-heading text-xl font-semibold tracking-tight text-foreground">
                Honest ATS fit
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--muted-foreground)]">
                Dual scores separate real keyword match from resume craft.
              </p>
            </div>

            <div>
              <div className="flex items-end justify-between gap-3">
                <AnimatedCounter
                  value={89}
                  suffix="%"
                  className="font-heading text-5xl font-bold tracking-tight text-[var(--accent,var(--primary))]"
                />
                <span className="mb-1.5 text-xs font-medium text-[var(--muted-foreground)]">
                  Job match
                </span>
              </div>
              <AnimatedBar
                value={89}
                className="mt-4"
                barClassName="bg-gradient-to-r from-[var(--glow-1,#B8F36B)] via-[var(--glow-2,#2DD4BF)] to-[var(--glow-3,#8B5CF6)]"
              />
              <div className="mt-4 flex items-center justify-between text-xs text-[var(--muted-foreground)]">
                <span>Resume craft</span>
                <span className="font-semibold text-foreground">94%</span>
              </div>
              <AnimatedBar value={94} delay={150} className="mt-2 h-1.5" />
            </div>
          </GlassSpotlightCard>
        </ScrollReveal>

        {/* Resume tailor card */}
        <ScrollReveal direction="up">
          <GlassSpotlightCard className="h-full p-6 sm:p-7" innerClassName="flex h-full flex-col justify-between gap-5">
            <div>
              <div className={`${NEUTRAL_ICON_TILE_CLASS} size-10 rounded-xl`}>
                <AppIcon name="resume" size={20} />
              </div>
              <h3 className="mt-4 font-heading text-xl font-semibold tracking-tight text-foreground">
                Grounded resume rewrites
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--muted-foreground)]">
                AI sharpens wording. Dates, titles, and numbers stay locked.
              </p>
            </div>

            <div className="space-y-2 rounded-xl border border-[var(--landing-border)] bg-[var(--landing-tint)] p-3.5 text-xs leading-relaxed">
              <p className="text-[var(--muted-foreground)] line-through decoration-[var(--destructive)]/50">
                Improved backend response speed by 38%.
              </p>
              <p className="flex items-start gap-2 text-foreground">
                <AppIcon
                  name="check"
                  size={15}
                  className="mt-0.5 text-[var(--accent,var(--primary))]"
                />
                <span>
                  Architected distributed caching, cutting p95 latency by{" "}
                  <span className="font-semibold text-[var(--accent,var(--primary))]">
                    38%
                  </span>{" "}
                  (2024–2025).
                </span>
              </p>
            </div>
          </GlassSpotlightCard>
        </ScrollReveal>

        {/* Tracker card */}
        <ScrollReveal className="md:col-span-2" delay={90} direction="up">
          <GlassSpotlightCard className="h-full p-6 sm:p-7" innerClassName="flex h-full flex-col justify-between gap-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <div className={`${NEUTRAL_ICON_TILE_CLASS} size-10 rounded-xl`}>
                  <AppIcon name="applied" size={20} />
                </div>
                <h3 className="mt-4 font-heading text-xl font-semibold tracking-tight text-foreground">
                  From saved to signed
                </h3>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--muted-foreground)]">
                  Save a role, apply on the source site, and move it through
                  your pipeline. Your tracker syncs with your account.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {TRACKER_COLUMNS.map((col) => (
                <div
                  key={col.label}
                  className="rounded-xl border border-[var(--landing-border)] bg-[var(--landing-tint)] p-3.5"
                >
                  <div className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]">
                    <span
                      className="size-2 rounded-full"
                      style={{ background: col.color }}
                    />
                    {col.label}
                  </div>
                  <div className="mt-2 font-heading text-2xl font-bold text-foreground">
                    {col.count}
                  </div>
                </div>
              ))}
            </div>
          </GlassSpotlightCard>
        </ScrollReveal>
      </div>
    </section>
  );
}

/* S3. How it works (#how-it-works) */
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
    title: "Discover live roles",
    description:
      "Search 21,000+ jobs from 16 live boards. Filter by city, remote mode, role, or source and apply on the real listing.",
    iconName: "satellite",
    href: "/jobs",
    cta: "Explore live jobs",
  },
  {
    step: "02",
    title: "Check your real fit",
    description:
      "Upload your PDF resume or paste text. See keyword match and writing quality as two separate, honest scores.",
    iconName: "scanner",
    href: "/ats-scanner",
    cta: "Open ATS scanner",
  },
  {
    step: "03",
    title: "Tailor and track",
    description:
      "Generate grounded rewrites that keep your metrics and dates. Export a clean resume and track every application.",
    iconName: "shield",
    href: "/resume-builder",
    cta: "Build tailored resume",
  },
] as const;

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="mt-24 sm:mt-32">
      <SectionHeader
        label="How it works"
        title="Three calm steps from search to offer"
        description="No noisy dashboards. No fake metrics. Just a clear path from finding a role to sending a strong application."
      />

      <div className="relative mt-12 grid grid-cols-1 gap-4 md:grid-cols-3">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-[8%] right-[8%] top-10 hidden h-px bg-gradient-to-r from-transparent via-[var(--accent,var(--primary))]/30 to-transparent md:block"
        />
        {HOW_IT_WORKS_STEPS.map((item, idx) => (
          <ScrollReveal key={item.step} delay={idx * 110} direction="up">
            <GlassSpotlightCard
              className="h-full p-6 sm:p-7"
              innerClassName="flex h-full flex-col justify-between gap-6"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div
                    className={`${NEUTRAL_ICON_TILE_CLASS} size-11 rounded-xl`}
                  >
                    <AppIcon name={item.iconName} size={22} />
                  </div>
                  <span className="bg-gradient-to-br from-[var(--accent,var(--primary))] to-[var(--glow-3,#8B5CF6)] bg-clip-text font-heading text-4xl font-bold tracking-tight text-transparent opacity-80">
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

              <Link
                href={item.href}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent,var(--primary))]"
              >
                <span>{item.cta}</span>
                <span
                  aria-hidden="true"
                  className="text-sm leading-none transition-transform duration-200 group-hover:translate-x-1"
                >
                  ›
                </span>
              </Link>
            </GlassSpotlightCard>
          </ScrollReveal>
        ))}
      </div>
    </section>
  );
}

/* S4. ATS Match showcase (#ats-match) */
const MISSING_KEYWORDS = [
  "Distributed caching",
  "SLO latency budgets",
  "RFC architecture",
] as const;

export function AtsMatchShowcaseSection() {
  return (
    <section id="ats-match" className="mt-24 sm:mt-32">
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-14">
        <ScrollReveal direction="right">
          <div>
            <PillLabel icon="sparkles">Multimodal PDF + grounded AI</PillLabel>
            <h2 className="mt-4 text-balance font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-[2.75rem] lg:leading-[1.1]">
              Honest ATS diagnostics without fabricated fluff
            </h2>
            <p className="mt-4 text-pretty text-sm leading-relaxed text-[var(--muted-foreground)] sm:text-base">
              Drop in your PDF resume and a job description. Job Pilot reads
              the real layout, scores{" "}
              <span className="font-medium text-foreground">Job Match</span>{" "}
              separately from{" "}
              <span className="font-medium text-foreground">Resume Craft</span>
              , and rewrites bullets only with facts you already have.
            </p>

            <ul className="mt-7 space-y-3.5 text-sm text-[var(--muted-foreground)]">
              {[
                "PDF extraction keeps sections, dates, and measurable results intact.",
                "Dual gauges show missing role keywords apart from writing quality.",
                "Fact-locked diff shows every change before you export.",
              ].map((line) => (
                <li key={line} className="flex items-start gap-3">
                  <span
                    className={`${NEUTRAL_ICON_TILE_CLASS} mt-0.5 size-6 shrink-0 rounded-full text-[var(--accent,var(--primary))]`}
                  >
                    <AppIcon name="check" size={14} />
                  </span>
                  <span className="leading-relaxed">{line}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button
                size="lg"
                nativeButton={false}
                render={<Link href="/ats-scanner" />}
                className="group relative h-11 overflow-hidden rounded-xl bg-[var(--accent,var(--primary))] px-5 text-sm font-semibold text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_26px_-6px_color-mix(in_srgb,var(--accent,var(--primary))_70%,transparent)] transition-transform duration-200 hover:-translate-y-0.5"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[340%] motion-reduce:hidden"
                />
                <AppIcon name="scanner" size={18} />
                <span>Scan resume fit</span>
              </Button>
              <Button
                size="lg"
                variant="ghost"
                nativeButton={false}
                render={<Link href="/resume-builder" />}
                className={`${GLASS_PILL_CLASS} h-11 rounded-xl px-5 text-sm font-medium text-foreground hover:-translate-y-0.5`}
              >
                <AppIcon name="resume" size={18} />
                <span>Open resume builder</span>
              </Button>
            </div>
          </div>
        </ScrollReveal>

        <ScrollReveal delay={120} direction="left">
          <GlassSpotlightCard className="p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--landing-border)] pb-4">
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
                  ATS audit preview · Senior backend role
                </div>
                <div className="mt-1 font-heading text-base font-semibold text-foreground">
                  Resume_Alex_Rivera_2026.pdf
                </div>
              </div>
              <span className="rounded-full border border-[var(--accent,var(--primary))]/30 bg-[var(--accent,var(--primary))]/10 px-3 py-1 text-[11px] font-semibold text-[var(--accent,var(--primary))]">
                Grounded diff ready
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[var(--landing-border)] bg-[var(--landing-tint)] p-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-medium text-[var(--muted-foreground)]">
                    Job match
                  </span>
                  <AnimatedCounter
                    value={89}
                    suffix="%"
                    className="font-heading text-2xl font-bold text-[var(--accent,var(--primary))]"
                  />
                </div>
                <AnimatedBar
                  value={89}
                  className="mt-3"
                  barClassName="bg-gradient-to-r from-[var(--glow-1,#B8F36B)] via-[var(--glow-2,#2DD4BF)] to-[var(--glow-3,#8B5CF6)]"
                />
                <p className="mt-2 text-[11px] text-[var(--muted-foreground)]">
                  14 of 16 core requirements verified
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--landing-border)] bg-[var(--landing-tint)] p-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-medium text-[var(--muted-foreground)]">
                    Resume craft
                  </span>
                  <AnimatedCounter
                    value={94}
                    suffix="%"
                    className="font-heading text-2xl font-bold text-foreground"
                  />
                </div>
                <AnimatedBar value={94} delay={150} className="mt-3" />
                <p className="mt-2 text-[11px] text-[var(--muted-foreground)]">
                  Clean hierarchy & quantified impact
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-[var(--landing-border)] bg-[var(--landing-tint)] p-4">
              <div className="text-xs font-semibold text-foreground">
                Missing JD keywords to surface truthfully
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {MISSING_KEYWORDS.map((kw) => (
                  <span
                    key={kw}
                    className="rounded-full border border-[var(--accent,var(--primary))]/30 bg-[var(--accent,var(--primary))]/10 px-2.5 py-1 text-xs font-medium text-[var(--accent,var(--primary))]"
                  >
                    + {kw}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-4 space-y-2.5 rounded-2xl border border-[var(--landing-border)] bg-[var(--landing-tint)] p-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-foreground">
                  Preserved fact rewrite
                </span>
                <span className="text-[11px] text-[var(--accent,var(--primary))]">
                  Metrics & dates locked
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--muted-foreground)] line-through opacity-70">
                Built API caching layer that improved response speed for
                backend endpoints by 38% across 2024–2025.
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
    workMode: "Remote · Async",
    source: "Remotive",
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
    workMode: "Remote · Full-time",
    source: "Himalayas",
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
    workMode: "Remote · Worldwide",
    source: "Arbeitnow",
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
    workMode: "Remote · EU / Americas",
    source: "Jobicy",
    location: "Europe / US East",
    tags: ["TypeScript", "Swift", "AI Tooling"],
    query: "Product Engineer",
  },
];

export function FeaturedRemoteJobsSection() {
  return (
    <section id="featured-jobs" className="mt-24 sm:mt-32">
      <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end">
        <SectionHeader
          align="left"
          label="Live direct feeds"
          title="Featured remote jobs"
          description="Clean roles with clear work mode, transparent tags, and direct links to the source."
        />
        <ScrollReveal delay={80}>
          <Button
            variant="ghost"
            size="sm"
            nativeButton={false}
            render={<Link href="/jobs" />}
            className={`${GLASS_PILL_CLASS} group h-10 px-4 text-xs font-semibold text-foreground`}
          >
            <span>Browse all live jobs</span>
            <span
              aria-hidden="true"
              className="text-sm leading-none text-[var(--muted-foreground)] transition-transform duration-200 group-hover:translate-x-1"
            >
              ›
            </span>
          </Button>
        </ScrollReveal>
      </div>

      <div className="mt-9 grid grid-cols-1 gap-4 md:grid-cols-2">
        {FEATURED_JOBS.map((job, idx) => (
          <ScrollReveal key={job.id} delay={idx * 90} direction="up">
            <GlassSpotlightCard
              className="h-full p-5 sm:p-6"
              innerClassName="flex h-full flex-col justify-between gap-5"
            >
              <Link
                href={`/jobs?q=${encodeURIComponent(job.query)}`}
                className="flex h-full flex-col justify-between gap-5 focus:outline-none"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div
                        className={`${NEUTRAL_ICON_TILE_CLASS} size-11 shrink-0 rounded-xl`}
                      >
                        <BrandLogo
                          brand={job.brand}
                          size={22}
                          className="size-[22px] object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[var(--muted-foreground)]">
                          {job.company}
                        </div>
                        <h3 className="mt-0.5 text-balance font-heading text-base font-semibold tracking-tight text-foreground">
                          {job.role}
                        </h3>
                      </div>
                    </div>
                    <span
                      aria-hidden="true"
                      className="shrink-0 text-sm leading-none text-[var(--muted-foreground)] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground"
                    >
                      ↗
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full border border-[var(--accent,var(--primary))]/30 bg-[var(--accent,var(--primary))]/10 px-2.5 py-0.5 font-semibold text-[var(--accent,var(--primary))]">
                      {job.compensation}
                    </span>
                    <span className="rounded-full border border-[var(--landing-border)] bg-[var(--landing-tint)] px-2.5 py-0.5 font-medium text-foreground/90">
                      {job.workMode}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--landing-border)] bg-[var(--landing-tint)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--muted-foreground)]">
                      <AppIcon name="check" size={13} />
                      {job.source}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--landing-border)] pt-4">
                  <div className="flex flex-wrap gap-1.5">
                    {job.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md border border-[var(--landing-border)] bg-[var(--landing-tint)] px-2 py-0.5 text-[11px] text-[var(--muted-foreground)]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--muted-foreground)]">
                    <AppIcon name="location" size={14} />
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

/* S6. Testimonials (#testimonials) */
const TESTIMONIALS = [
  {
    id: "maya",
    initials: "MC",
    name: "Maya Chen",
    role: "Staff Product Designer · Hired remote",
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
      "Having live feeds, dual ATS gauges, and my applied pipeline in one calm workspace cut my weekly application prep time in half.",
  },
] as const;

export function TestimonialsSection() {
  return (
    <section id="testimonials" className="mt-24 sm:mt-32">
      <SectionHeader
        label="Candidate stories"
        icon="chat"
        title="Trusted by calm, intentional applicants"
      />

      <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
        {TESTIMONIALS.map((item, idx) => (
          <ScrollReveal key={item.id} delay={idx * 90} direction="up">
            <GlassSpotlightCard
              className="h-full p-6"
              innerClassName="flex h-full flex-col justify-between gap-6"
            >
              <figure className="flex h-full flex-col justify-between gap-6">
                <div>
                  <span
                    aria-hidden="true"
                    className="font-heading text-4xl leading-none text-[var(--accent,var(--primary))]/40"
                  >
                    &ldquo;
                  </span>
                  <blockquote className="mt-1 text-sm leading-relaxed text-foreground/90">
                    {item.quote}
                  </blockquote>
                </div>

                <figcaption className="flex items-center gap-3 border-t border-[var(--landing-border)] pt-4">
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

/* S7. FAQ Accordion (#faq) */
const FAQ_ITEMS = [
  {
    q: "Where do Job Pilot's job listings come from?",
    a: "We collect live roles from 16 sources, including Arbeitsagentur, Arbeitnow, Greenhouse, Ashby, Lever, Recruitee, Himalayas, Remotive, RemoteOK, Jobicy, We Work Remotely, and Working Nomads. Each listing links to the real source posting.",
  },
  {
    q: "How does the dual ATS score work on PDF resumes?",
    a: "Job Pilot reads your PDF layout and scores Job Match (alignment with role keywords) separately from Resume Craft (clarity, structure, and measurable impact). You see both scores, not one opaque number.",
  },
  {
    q: "Does the AI rewrite ever invent jobs, tools, or fake metrics?",
    a: "No. Both Gemini and Groq prompts use strict grounding rules. Dates, job titles, employers, and numbers from your original resume stay the same and are highlighted in the diff view.",
  },
  {
    q: "Can I use Job Pilot without creating an account first?",
    a: "Yes. You can search live jobs and run ATS scans right away. Signing up syncs your saved jobs, applied pipeline, and history with the backend workspace.",
  },
  {
    q: "Is there any recruiter spam or paywall on apply links?",
    a: "No. Job Pilot is built for job seekers. Every listing links directly to the source posting, with no gated apply button.",
  },
] as const;

export function FaqAccordionSection() {
  const [openIndex, setOpenIndex] = React.useState<number | null>(0);

  return (
    <section id="faq" className="mt-24 sm:mt-32">
      <SectionHeader label="FAQ" title="Frequently asked questions" />

      <div className="mx-auto mt-10 max-w-3xl space-y-3">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <ScrollReveal key={item.q} delay={idx * 70} direction="up">
              <div
                className={`${GLASS_CARD_CLASS} overflow-hidden ${
                  isOpen
                    ? "border-[var(--accent,var(--primary))]/30"
                    : ""
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[var(--landing-tint)]"
                >
                  <span className="font-heading text-sm font-semibold text-foreground sm:text-base">
                    {item.q}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`flex size-6 shrink-0 items-center justify-center rounded-full border border-[var(--landing-border)] text-sm leading-none text-[var(--muted-foreground)] transition-transform duration-300 ${
                      isOpen ? "rotate-45" : ""
                    }`}
                  >
                    +
                  </span>
                </button>
                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                    isOpen
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <p className="border-t border-[var(--landing-border)] px-5 pb-4 pt-3 text-sm leading-relaxed text-[var(--muted-foreground)]">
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

/* S8. Final CTA */
export function FinalCtaSection() {
  return (
    <section aria-label="Get started with Job Pilot" className="mt-24 sm:mt-32">
      <ScrollReveal direction="scale">
        <div className="relative overflow-hidden rounded-3xl border border-[var(--landing-border)] bg-[var(--landing-card)] px-6 py-14 text-center shadow-[0_30px_80px_-40px_rgba(15,23,42,0.25)] backdrop-blur-xl sm:px-12 sm:py-20">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.55]"
            style={{
              backgroundImage:
                "radial-gradient(circle at 18% 20%, color-mix(in srgb, var(--glow-2, #2DD4BF) 22%, transparent) 0%, transparent 42%), radial-gradient(circle at 82% 75%, color-mix(in srgb, var(--glow-3, #8B5CF6) 22%, transparent) 0%, transparent 45%), radial-gradient(circle at 55% 0%, color-mix(in srgb, var(--accent, var(--primary)) 14%, transparent) 0%, transparent 50%)",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.35]"
            style={{
              backgroundImage:
                "linear-gradient(to right, color-mix(in srgb, var(--foreground) 7%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--foreground) 7%, transparent) 1px, transparent 1px)",
              backgroundSize: "44px 44px",
              maskImage:
                "radial-gradient(ellipse at center, black 20%, transparent 72%)",
              WebkitMaskImage:
                "radial-gradient(ellipse at center, black 20%, transparent 72%)",
            }}
          />

          <div className="relative z-10 mx-auto max-w-2xl">
            <PillLabel icon="rocket">Your next role starts here</PillLabel>
            <h2 className="mt-5 text-balance font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Ready for your next remote offer?
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-pretty text-sm leading-relaxed text-[var(--muted-foreground)] sm:text-base">
              Search 21,000+ live roles, run a truthful PDF fit audit, and
              tailor your resume in minutes.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Button
                size="lg"
                nativeButton={false}
                render={<Link href="/jobs" />}
                className="group relative h-11 overflow-hidden rounded-xl bg-[var(--accent,var(--primary))] px-6 text-sm font-semibold text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_28px_-6px_color-mix(in_srgb,var(--accent,var(--primary))_70%,transparent)] transition-transform duration-200 hover:-translate-y-0.5"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[340%] motion-reduce:hidden"
                />
                <AppIcon name="search" size={18} />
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
                render={<Link href="/signup" />}
                className={`${GLASS_PILL_CLASS} h-11 rounded-xl px-6 text-sm font-medium text-foreground hover:-translate-y-0.5`}
              >
                <AppIcon name="user" size={18} />
                <span>Create free account</span>
              </Button>
            </div>
          </div>
        </div>
      </ScrollReveal>
    </section>
  );
}

/* S9. Footer */
const FOOTER_COLUMNS = [
  {
    heading: "Discover",
    links: [
      { label: "Jobs", href: "/jobs" },
      { label: "Features", href: "#features" },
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
    <footer className="relative z-10 mx-auto mt-24 max-w-7xl border-t border-[var(--landing-border)] px-4 pb-12 pt-12 sm:px-6 lg:px-8">
      <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr]">
        <ScrollReveal className="col-span-2 lg:col-span-1" direction="up">
          <div>
            <Link href="/" className="inline-flex items-center">
              <JobPilotLogo
                size={32}
                wordClassName="text-base text-foreground"
              />
            </Link>
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-[var(--muted-foreground)]">
              One calm workspace for live job search, honest PDF ATS
              diagnostics, grounded resume rewrites, and application tracking.
            </p>
          </div>
        </ScrollReveal>

        {FOOTER_COLUMNS.map((col, idx) => (
          <ScrollReveal key={col.heading} delay={70 + idx * 60} direction="up">
            <div>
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
          </ScrollReveal>
        ))}
      </div>

      <ScrollReveal delay={220} direction="up">
        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[var(--landing-border)] pt-6 text-xs text-[var(--muted-foreground)] sm:flex-row sm:items-center">
          <span>© 2026 Job Pilot. Built for job seekers.</span>
          <span>16 live job sources · Grounded Gemini & Groq rewrites</span>
        </div>
      </ScrollReveal>
    </footer>
  );
}
