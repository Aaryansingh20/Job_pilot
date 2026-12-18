"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { JobPilotLogo } from "@/components/job-pilot-logo";
import { LandingGlobe } from "@/components/landing-globe";
import { ScrollReveal } from "@/components/scroll-reveal";
import { ThemePicker } from "@/components/theme-picker";
import { Button } from "@/components/ui/button";
import { useJobPilot } from "@/lib/job-pilot-store";
import { getDarkPreset, normalizeHex } from "@/lib/themes";

function SectionPlaceholder({ heightClass }: { heightClass: string }) {
  return (
    <div
      aria-hidden="true"
      className={`mt-24 rounded-2xl border border-[var(--landing-border)] bg-[var(--landing-tint)] ${heightClass}`}
    />
  );
}

const LogoMarqueeSection = dynamic(
  () =>
    import("@/components/landing-sections").then((m) => m.LogoMarqueeSection),
  { ssr: true, loading: () => <SectionPlaceholder heightClass="h-24" /> }
);

const BentoFeaturesSection = dynamic(
  () =>
    import("@/components/landing-sections").then((m) => m.BentoFeaturesSection),
  { ssr: true, loading: () => <SectionPlaceholder heightClass="h-96" /> }
);

const HowItWorksSection = dynamic(
  () =>
    import("@/components/landing-sections").then((m) => m.HowItWorksSection),
  { ssr: true, loading: () => <SectionPlaceholder heightClass="h-80" /> }
);

const AtsMatchShowcaseSection = dynamic(
  () =>
    import("@/components/landing-sections").then(
      (m) => m.AtsMatchShowcaseSection
    ),
  { ssr: true, loading: () => <SectionPlaceholder heightClass="h-96" /> }
);

const FeaturedRemoteJobsSection = dynamic(
  () =>
    import("@/components/landing-sections").then(
      (m) => m.FeaturedRemoteJobsSection
    ),
  { ssr: true, loading: () => <SectionPlaceholder heightClass="h-96" /> }
);

const TestimonialsSection = dynamic(
  () =>
    import("@/components/landing-sections").then((m) => m.TestimonialsSection),
  { ssr: true, loading: () => <SectionPlaceholder heightClass="h-72" /> }
);

const FaqAccordionSection = dynamic(
  () =>
    import("@/components/landing-sections").then((m) => m.FaqAccordionSection),
  { ssr: true, loading: () => <SectionPlaceholder heightClass="h-80" /> }
);

const FinalCtaSection = dynamic(
  () =>
    import("@/components/landing-sections").then((m) => m.FinalCtaSection),
  { ssr: true, loading: () => <SectionPlaceholder heightClass="h-64" /> }
);

const LandingFooter = dynamic(
  () => import("@/components/landing-sections").then((m) => m.LandingFooter),
  { ssr: true, loading: () => <SectionPlaceholder heightClass="h-56" /> }
);

const NAV_LINKS = [
  { label: "Features", href: "#features" },
  { label: "How it works", href: "#how-it-works" },
  { label: "ATS Studio", href: "#ats-match" },
  { label: "Jobs", href: "/jobs" },
  { label: "FAQ", href: "#faq" },
] as const;

function parseHexTriplet(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  if (h.length !== 6) return [26, 25, 22];
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function inkOnHex(hex: string): string {
  const [r, g, b] = parseHexTriplet(hex);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#0B0B0B" : "#FFFFFF";
}

function hexAlpha(hex: string, alpha: number): string {
  const [r, g, b] = parseHexTriplet(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function buildLandingTheme(
  isDark: boolean,
  accent: string,
  glow1: string,
  glow2: string,
  glow3: string
): React.CSSProperties {
  const bg = isDark ? "#0C0B0A" : "#F7F5F0";
  const ink = isDark ? "#F5F2E9" : "#17150F";
  const muted = isDark ? "#AAA396" : "#6B665C";
  const card = isDark ? "#151412" : "#FFFFFF";
  const border = isDark ? "rgba(255,255,255,0.1)" : "rgba(23,21,15,0.09)";
  const tint = isDark ? "rgba(255,255,255,0.045)" : "rgba(23,21,15,0.03)";
  const btnBg = isDark ? "#F5F2E9" : "#17150F";
  const btnInk = isDark ? "#17150F" : "#FFFFFF";
  const inkOnAccent = inkOnHex(accent);

  const wash = isDark
    ? `radial-gradient(ellipse 65% 42% at 50% 0%, ${hexAlpha(accent, 0.22)} 0%, rgba(255,255,255,0) 70%), radial-gradient(ellipse 34% 30% at 10% 20%, ${hexAlpha(glow2, 0.14)} 0%, transparent 70%), radial-gradient(ellipse 34% 30% at 90% 16%, ${hexAlpha(glow3, 0.16)} 0%, transparent 70%), radial-gradient(ellipse 40% 34% at 50% 72%, rgba(45,212,191,0.08) 0%, transparent 72%)`
    : `radial-gradient(ellipse 80% 44% at 50% 0%, #FFFFFF 0%, rgba(255,255,255,0) 70%), radial-gradient(ellipse 56% 32% at 50% 2%, ${hexAlpha(accent, 0.08)} 0%, transparent 72%)`;

  return {
    ["--landing-bg" as string]: bg,
    ["--landing-ink" as string]: ink,
    ["--landing-muted" as string]: muted,
    ["--landing-card" as string]: card,
    ["--landing-card-hover" as string]: isDark ? "#1C1A18" : "#FBFAF7",
    ["--landing-border" as string]: border,
    ["--landing-border-strong" as string]: isDark
      ? "rgba(255,255,255,0.22)"
      : "rgba(23,21,15,0.2)",
    ["--landing-tint" as string]: tint,
    ["--landing-tint-strong" as string]: isDark
      ? "rgba(255,255,255,0.08)"
      : "rgba(23,21,15,0.055)",
    ["--landing-line" as string]: isDark
      ? "rgba(255,255,255,0.16)"
      : "rgba(23,21,15,0.14)",
    ["--landing-btn" as string]: btnBg,
    ["--landing-btn-hover" as string]: isDark ? "#FFFFFF" : "#2A2720",
    ["--landing-btn-ink" as string]: btnInk,
    ["--bg" as string]: bg,
    ["--background" as string]: bg,
    ["--foreground" as string]: ink,
    ["--card" as string]: card,
    ["--card-foreground" as string]: ink,
    ["--popover" as string]: card,
    ["--popover-foreground" as string]: ink,
    ["--muted-foreground" as string]: muted,
    ["--primary" as string]: accent,
    ["--primary-foreground" as string]: inkOnAccent,
    ["--accent" as string]: accent,
    ["--accent-ink" as string]: inkOnAccent,
    ["--glow-1" as string]: glow1,
    ["--glow-2" as string]: glow2,
    ["--glow-3" as string]: glow3,
    ["--surface-card" as string]: card,
    ["--surface-pill" as string]: isDark
      ? "rgba(255,255,255,0.06)"
      : "#FFFFFF",
    ["--surface-pill-hover" as string]: isDark
      ? "rgba(255,255,255,0.1)"
      : "#F1EFE9",
    ["--surface-field" as string]: isDark
      ? "rgba(255,255,255,0.06)"
      : "#F2F1EC",
    ["--surface-border" as string]: border,
    ["--border" as string]: border,
    ["--destructive" as string]: "#DC2626",
    ["--ring" as string]: accent,
    color: ink,
    backgroundColor: bg,
    backgroundImage: wash,
  };
}

const HERO_AVATARS = [
  { text: "MC", bg: "#2DD4BF" },
  { text: "DK", bg: "#8B5CF6" },
  { text: "ER", bg: "#A3E635" },
  { text: "JS", bg: "#FBBF24" },
] as const;

function CircularBadge() {
  return (
    <div
      aria-hidden="true"
      className="absolute right-[8%] top-0 hidden size-28 items-center justify-center md:flex"
    >
      <svg
        viewBox="0 0 120 120"
        className="size-full text-[var(--landing-ink)]"
      >
        <defs>
          <path
            id="landing-badge-circle"
            d="M 60,60 m -44,0 a 44,44 0 1,1 88,0 a 44,44 0 1,1 -88,0"
          />
        </defs>
        <text
          fill="currentColor"
          fontSize="8.4"
          fontWeight="600"
          letterSpacing="2.4"
          opacity="0.6"
        >
          <textPath href="#landing-badge-circle" startOffset="0%">
            FIND YOUR NEXT ROLE • JOB PILOT •
          </textPath>
        </text>
      </svg>
      <span className="absolute flex size-9 items-center justify-center rounded-full border border-[var(--landing-border)] bg-[var(--landing-card)] shadow-sm">
        <AppIcon name="sparkles" size={17} />
      </span>
    </div>
  );
}

function HeroStage() {
  return (
    <div className="relative mx-auto mt-8 flex max-w-6xl flex-col items-center gap-3 sm:mt-10 sm:block sm:h-[540px] lg:h-[580px]">
      {/* Curved connector lines */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden h-full w-full md:block"
        viewBox="0 0 1200 580"
        fill="none"
        preserveAspectRatio="none"
      >
        <path
          d="M 270 110 C 370 175 430 220 510 265"
          stroke="var(--landing-line)"
          strokeWidth="1.2"
          strokeDasharray="4 5"
        />
        <path
          d="M 940 190 C 850 235 795 255 710 280"
          stroke="var(--landing-line)"
          strokeWidth="1.2"
          strokeDasharray="4 5"
        />
        <path
          d="M 245 350 C 345 360 420 350 515 335"
          stroke="var(--landing-line)"
          strokeWidth="1.2"
          strokeDasharray="4 5"
        />
        <path
          d="M 960 390 C 865 390 795 365 710 340"
          stroke="var(--landing-line)"
          strokeWidth="1.2"
          strokeDasharray="4 5"
        />
      </svg>

      {/* Center globe: one search across the whole earth */}
      <div className="hero-globe-sway relative my-2 size-[230px] shrink-0 sm:absolute sm:left-1/2 sm:top-[48%] sm:my-0 sm:size-[340px] sm:-translate-x-1/2 sm:-translate-y-1/2 lg:size-[400px]">
        <LandingGlobe />
      </div>

      {/* Card A: Focus (stacked on mobile, top-left orbital on sm+) */}
      <ScrollReveal
        direction="pop"
        delay={100}
        duration={620}
        threshold={0.12}
        className="z-10 w-full max-w-[320px] sm:absolute sm:left-[6%] sm:top-[7%] sm:w-[220px] sm:max-w-none lg:left-[6%] lg:top-[8%]"
      >
        <div className="rounded-2xl border border-[var(--landing-border)] bg-[var(--landing-card)] p-3.5 text-left shadow-[0_24px_50px_-28px_rgba(23,21,15,0.4)] transition-transform duration-300 ease-out hover:-translate-y-1 hover:rotate-0 sm:-rotate-[3deg] sm:p-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#D9F99D] text-[#1A1916]">
              <AppIcon name="briefcase" size={17} />
            </span>
            <div>
              <div className="font-heading text-sm font-semibold text-[var(--landing-ink)]">
                Focus
              </div>
              <div className="text-[11px] text-[var(--landing-muted)]">
                Deep work, clearer fits
              </div>
            </div>
          </div>
        </div>
      </ScrollReveal>

      {/* Card B: Tailor (stacked on mobile, top-right orbital on sm+) */}
      <ScrollReveal
        direction="pop"
        delay={210}
        duration={620}
        threshold={0.12}
        className="z-10 w-full max-w-[320px] sm:absolute sm:right-[5%] sm:top-[16%] sm:w-[235px] sm:max-w-none lg:right-[4%] lg:top-[22%]"
      >
        <div className="rounded-2xl border border-[var(--landing-border)] bg-[var(--landing-card)] p-3.5 text-left shadow-[0_24px_50px_-28px_rgba(23,21,15,0.4)] transition-transform duration-300 ease-out hover:-translate-y-1 hover:rotate-0 sm:rotate-[3deg] sm:p-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#FED7AA] text-[#9A3412]">
              <AppIcon name="sparkles" size={17} />
            </span>
            <div>
              <div className="font-heading text-sm font-semibold text-[var(--landing-ink)]">
                Tailor
              </div>
              <div className="text-[11px] text-[var(--landing-muted)]">
                Metrics and dates stay locked
              </div>
            </div>
          </div>
        </div>
      </ScrollReveal>

      {/* Card C: Live role (stacked on mobile, bottom-center orbital on sm+) */}
      <div className="z-10 w-full max-w-[320px] sm:absolute sm:bottom-[6%] sm:left-1/2 sm:w-[280px] sm:max-w-none sm:-translate-x-1/2">
        <ScrollReveal direction="pop" delay={320} duration={640} threshold={0.12}>
          <div className="rounded-2xl border border-[var(--landing-border)] bg-[var(--landing-card)] p-3.5 text-left shadow-[0_24px_50px_-28px_rgba(23,21,15,0.4)] transition-transform duration-300 ease-out hover:-translate-y-1 hover:rotate-0 sm:-rotate-[1.5deg] sm:p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate font-heading text-xs font-semibold text-[var(--landing-ink)] sm:text-sm">
                  Senior Product Designer
                </div>
                <div className="mt-0.5 truncate text-[10px] text-[var(--landing-muted)] sm:text-[11px]">
                  Linear · Remote · Remotive
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-[var(--landing-btn)] px-2 py-0.5 text-[10px] font-semibold text-[var(--landing-btn-ink)]">
                92%
              </span>
            </div>
          </div>
        </ScrollReveal>
      </div>

      {/* Side note card D: mid-left */}
      <ScrollReveal
        direction="pop"
        delay={420}
        duration={640}
        threshold={0.12}
        className="absolute left-[1%] top-[34%] z-10 hidden w-[230px] lg:block"
      >
        <div className="-rotate-[3deg] rounded-3xl border border-[var(--landing-border)] bg-[var(--landing-card)] p-5 text-left shadow-[0_24px_50px_-30px_rgba(23,21,15,0.35)] transition-transform duration-300 ease-out hover:-translate-y-1 hover:rotate-0">
          <span className="flex size-9 items-center justify-center rounded-xl border border-[var(--landing-border)] bg-[var(--landing-card)] text-[var(--landing-ink)] shadow-sm">
            <AppIcon name="chart-up" size={17} />
          </span>
          <p className="mt-5 font-heading text-base font-semibold leading-snug text-[var(--landing-ink)]">
            Turn searches into offers.
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--landing-muted)]">
            Compare live roles, check fit, and apply with clarity.
          </p>
        </div>
      </ScrollReveal>

      {/* Trust row: left bottom */}
      <ScrollReveal
        direction="up"
        delay={520}
        className="absolute bottom-[4%] left-[2%] hidden flex-col gap-3 text-left lg:flex"
      >
        <span aria-hidden="true" className="h-px w-8 bg-[var(--landing-border-strong)]" />
        <p className="max-w-[170px] text-xs leading-relaxed text-[var(--landing-muted)]">
          16+ live job boards · One focused workspace.
        </p>
        <div className="flex -space-x-2.5">
          {HERO_AVATARS.map((avatar) => (
            <span
              key={avatar.text}
              className="flex size-8 items-center justify-center rounded-full border-2 border-[var(--landing-bg)] text-[9px] font-bold text-black/75"
              style={{ background: avatar.bg }}
            >
              {avatar.text}
            </span>
          ))}
          <span className="flex size-8 items-center justify-center rounded-full border border-[var(--landing-border)] bg-[var(--landing-card)] text-sm text-[var(--landing-muted)]">
            +
          </span>
        </div>
      </ScrollReveal>

      {/* Side note card E: mid-right */}
      <ScrollReveal
        direction="pop"
        delay={500}
        duration={640}
        threshold={0.12}
        className="absolute right-[1%] top-[47%] z-10 hidden w-[230px] lg:block"
      >
        <div className="rotate-[3deg] rounded-3xl border border-[var(--landing-border)] bg-[var(--landing-card)] p-5 text-left shadow-[0_24px_50px_-30px_rgba(23,21,15,0.35)] transition-transform duration-300 ease-out hover:-translate-y-1 hover:rotate-0">
          <div className="flex -space-x-2">
            {HERO_AVATARS.slice(0, 3).map((avatar) => (
              <span
                key={avatar.text}
                className="flex size-7 items-center justify-center rounded-full border-2 border-white text-[8px] font-bold text-black/75"
                style={{ background: avatar.bg }}
              >
                {avatar.text}
              </span>
            ))}
            <span className="flex size-7 items-center justify-center rounded-full border border-[var(--landing-border)] bg-[var(--landing-card)] text-xs text-[var(--landing-muted)]">
              +
            </span>
          </div>
          <p className="mt-5 font-heading text-base font-semibold leading-snug text-[var(--landing-ink)]">
            Your next role, anywhere.
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--landing-muted)]">
            Remote, hybrid, and on-site in one search.
          </p>
        </div>
      </ScrollReveal>

      {/* Bottom right note */}
      <ScrollReveal
        direction="up"
        delay={580}
        className="absolute bottom-[6%] right-[3%] hidden items-start gap-3 text-left lg:flex"
      >
        <AppIcon
          name="sparkles"
          size={16}
          className="mt-0.5 text-[var(--landing-ink)]"
        />
        <div className="text-xs leading-relaxed">
          <div className="font-semibold text-[var(--landing-ink)]">Less chaos.</div>
          <div className="text-[var(--landing-muted)]">More clarity.</div>
        </div>
      </ScrollReveal>

      <CircularBadge />
    </div>
  );
}

export default function LandingPage() {
  const router = useRouter();
  const { user, logout, settings } = useJobPilot();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [systemDark, setSystemDark] = React.useState(false);

  React.useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  const mode = settings.themeMode || (settings.darkMode ? "dark" : "light");
  const isDark = mode === "dark" || (mode === "system" && systemDark);
  const preset = getDarkPreset(settings.darkPreset);
  let accent = normalizeHex(settings.customAccentHex, preset.accentHex);
  if (accent === "#FFFFFF" || accent === "#000000") {
    accent = isDark ? "#A3E635" : "#1A1916";
  }
  const landingStyle = buildLandingTheme(
    isDark,
    accent,
    preset.glow1,
    preset.glow2,
    preset.glow3
  );

  return (
    <div
      className="landing-light relative isolate min-h-screen overflow-x-clip bg-[var(--landing-bg)] text-[var(--landing-ink)] selection:bg-[#A3E635]/40"
      style={landingStyle}
    >
      {/* Sticky editorial header */}
      <header className="sticky top-0 z-50 border-b border-[var(--landing-border)] bg-[var(--landing-bg)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative flex h-[72px] items-center justify-between gap-4">
            <Link href="/" className="flex shrink-0 items-center">
              <JobPilotLogo
                size={32}
                showSup
                wordClassName="text-base text-[var(--landing-ink)]"
              />
            </Link>

            <nav
              aria-label="Primary navigation"
              className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 rounded-full border border-[var(--landing-border)] bg-[var(--landing-card)] px-1.5 py-1.5 shadow-[0_8px_24px_-18px_rgba(23,21,15,0.35)] lg:flex"
            >
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  className="rounded-full px-4 py-1.5 text-sm font-medium text-[var(--landing-muted)] transition-colors hover:bg-[var(--landing-tint-strong)] hover:text-[var(--landing-ink)]"
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="hidden items-center gap-3 lg:flex">
              <ThemePicker />
              {user ? (
                <>
                  <Link
                    href="/jobs"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--landing-muted)] transition-colors hover:text-[var(--landing-ink)]"
                  >
                    <AppIcon name="user" size={16} />
                    <span className="max-w-[120px] truncate">{user.name}</span>
                  </Link>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void logout()}
                    className="h-10 rounded-full bg-[var(--landing-btn)] px-5 text-sm font-semibold text-[var(--landing-btn-ink)] hover:bg-[var(--landing-btn-hover)]"
                  >
                    Sign out
                  </Button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="px-2 py-2 text-sm font-medium text-[var(--landing-muted)] transition-colors hover:text-[var(--landing-ink)]"
                  >
                    Login
                  </Link>
                  <Button
                    size="sm"
                    nativeButton={false}
                    render={<Link href="/signup" />}
                    className="h-10 rounded-full bg-[var(--landing-btn)] px-5 text-sm font-semibold text-[var(--landing-btn-ink)] hover:bg-[var(--landing-btn-hover)]"
                  >
                    <span>Get started</span>
                    <span aria-hidden="true">↗</span>
                  </Button>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 lg:hidden">
              <ThemePicker />
              <button
                type="button"
                aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="flex size-10 items-center justify-center rounded-full border border-[var(--landing-border)] bg-[var(--landing-card)] text-[var(--landing-ink)]"
              >
              {mobileMenuOpen ? (
                <span aria-hidden="true" className="text-xl leading-none">
                  ×
                </span>
              ) : (
                <span aria-hidden="true" className="flex flex-col gap-[4px]">
                  <span className="block h-[1.5px] w-4 rounded-full bg-current" />
                  <span className="block h-[1.5px] w-4 rounded-full bg-current" />
                </span>
              )}
              </button>
            </div>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[var(--landing-border)] bg-[var(--landing-bg)] px-4 py-4 lg:hidden">
            <nav className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--landing-muted)] hover:bg-[var(--landing-tint-strong)] hover:text-[var(--landing-ink)]"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-[var(--landing-border)] pt-3">
              {user ? (
                <>
                  <Link
                    href="/jobs"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--landing-ink)]"
                  >
                    <AppIcon name="user" size={16} />
                    <span>{user.name}</span>
                  </Link>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void logout();
                    }}
                    className="rounded-full bg-[var(--landing-btn)] text-[var(--landing-btn-ink)]"
                  >
                    Sign out
                  </Button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-2 py-1.5 text-sm font-medium text-[var(--landing-muted)]"
                  >
                    Login
                  </Link>
                  <Button
                    size="sm"
                    nativeButton={false}
                    render={<Link href="/signup" />}
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-full bg-[var(--landing-btn)] text-[var(--landing-btn-ink)]"
                  >
                    Get started ↗
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="relative z-10 mx-auto max-w-7xl px-4 pb-12 pt-12 sm:px-6 sm:pt-16 lg:px-8">
        {/* Editorial hero */}
        <section className="relative text-center">
          <h1 className="mx-auto max-w-4xl text-balance font-serif text-[clamp(2.6rem,7.4vw,5.4rem)] font-medium leading-[0.98] tracking-[-0.025em] text-[var(--landing-ink)]">
            <span className="block">A clearer job search</span>
            <span className="mt-1 block font-serif font-normal italic">
              for a brighter career.
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-xl text-pretty text-sm leading-relaxed text-[var(--landing-muted)] sm:text-base">
            Job Pilot gathers 15,000+ live roles from 16 job boards, checks
            honest ATS fit, and helps you tailor every application — all in one
            calm space.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button
              type="button"
              size="lg"
              onClick={() => router.push("/jobs")}
              className="group h-12 rounded-full bg-[var(--landing-btn)] px-6 text-sm font-semibold text-[var(--landing-btn-ink)] transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[var(--landing-btn-hover)]"
            >
              <span>Find a job</span>
              <span
                aria-hidden="true"
                className="transition-transform duration-200 group-hover:translate-x-1"
              >
                →
              </span>
            </Button>
            <Link
              href="#how-it-works"
              className="inline-flex h-12 items-center gap-2.5 rounded-full border border-[var(--landing-border)] bg-[var(--landing-card)] px-5 text-sm font-medium text-[var(--landing-ink)] shadow-[0_10px_26px_-20px_rgba(23,21,15,0.4)] transition-transform duration-200 hover:-translate-y-0.5"
            >
              <span className="flex size-6 items-center justify-center rounded-full bg-[var(--landing-btn)] text-[var(--landing-btn-ink)]">
                <AppIcon name="sparkles" size={12} />
              </span>
              <span>See how it works</span>
            </Link>
          </div>

          {/* Mobile trust row (desktop version sits inside the stage) */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5 text-xs text-[var(--landing-muted)] lg:hidden">
            <div className="flex -space-x-2">
              {HERO_AVATARS.map((avatar) => (
                <span
                  key={avatar.text}
                  className="flex size-7 items-center justify-center rounded-full border-2 border-[var(--landing-bg)] text-[8px] font-bold text-black/75"
                  style={{ background: avatar.bg }}
                >
                  {avatar.text}
                </span>
              ))}
            </div>
            <span>16+ live job boards · One focused workspace</span>
          </div>

          <HeroStage />
        </section>

        <LogoMarqueeSection />
        <BentoFeaturesSection />
        <HowItWorksSection />
        <AtsMatchShowcaseSection />
        <FeaturedRemoteJobsSection />
        <TestimonialsSection />
        <FaqAccordionSection />
        <FinalCtaSection />
      </main>

      <LandingFooter />
    </div>
  );
}
