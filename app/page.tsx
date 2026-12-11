"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AmbientOrbBackground } from "@/components/ambient-orb-background";
import { AppIcon } from "@/components/app-icon";
import {
  GLASS_CARD_CLASS,
  GLASS_PILL_CLASS,
  StaggeredCompaniesGridSection,
} from "@/components/landing-sections";
import { ThemePicker } from "@/components/theme-picker";
import { Button } from "@/components/ui/button";
import { useJobPilot } from "@/lib/job-pilot-store";

function SectionPlaceholder({ heightClass }: { heightClass: string }) {
  return (
    <div
      aria-hidden="true"
      className={`mt-24 rounded-2xl border border-black/[0.07] bg-[#F4F5F7]/70 dark:border-white/[0.06] dark:bg-white/[0.02] ${heightClass}`}
    />
  );
}

const HowItWorksSection = dynamic(
  () =>
    import("@/components/landing-sections").then((m) => m.HowItWorksSection),
  { ssr: true, loading: () => <SectionPlaceholder heightClass="h-72" /> }
);

const FeaturedRemoteJobsSection = dynamic(
  () =>
    import("@/components/landing-sections").then(
      (m) => m.FeaturedRemoteJobsSection
    ),
  { ssr: true, loading: () => <SectionPlaceholder heightClass="h-96" /> }
);

const CompaniesHiringRowSection = dynamic(
  () =>
    import("@/components/landing-sections").then(
      (m) => m.CompaniesHiringRowSection
    ),
  { ssr: true, loading: () => <SectionPlaceholder heightClass="h-24" /> }
);

const AtsMatchShowcaseSection = dynamic(
  () =>
    import("@/components/landing-sections").then(
      (m) => m.AtsMatchShowcaseSection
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
    import("@/components/landing-sections").then(
      (m) => m.FaqAccordionSection
    ),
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
  { label: "Jobs", href: "/jobs" },
  { label: "Companies", href: "#companies" },
  { label: "How it works", href: "#how-it-works" },
  { label: "ATS Studio", href: "#ats-match" },
  { label: "Blog", href: "/salary-insights" },
] as const;

const HERO_WORDS = ["remote", "flexible", "yours", "global"] as const;

const SEARCH_PLACEHOLDERS = [
  "Search product designer...",
  "Search React developer...",
  "Search Rust engineer...",
  "Search remote AI roles...",
] as const;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = React.useState(false);

  React.useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  return reduced;
}

/**
 * Ghost-span typewriter state machine: `ghostWord` updates ONLY after deletion
 * finishes (`charCount === 0`), preventing horizontal center-line jitter.
 */
function useGhostTypewriterLoop(
  words: readonly string[],
  typeMs = 80,
  deleteMs = 40,
  pauseMs = 1800
): { typedText: string; ghostWord: string; reducedMotion: boolean } {
  const reducedMotion = usePrefersReducedMotion();
  const [wordIndex, setWordIndex] = React.useState(0);
  const [ghostWord, setGhostWord] = React.useState(words[0] ?? "");
  const [charCount, setCharCount] = React.useState(words[0]?.length ?? 0);
  const [isDeleting, setIsDeleting] = React.useState(false);

  React.useEffect(() => {
    if (reducedMotion || words.length === 0) {
      return;
    }

    const currentWord = words[wordIndex % words.length] ?? "";
    let delay = isDeleting ? deleteMs : typeMs;

    if (!isDeleting && charCount === currentWord.length) {
      delay = pauseMs;
    } else if (isDeleting && charCount === 0) {
      delay = 160;
    }

    const timer = window.setTimeout(() => {
      if (!isDeleting) {
        if (charCount < currentWord.length) {
          setCharCount((c) => c + 1);
        } else {
          setIsDeleting(true);
        }
      } else if (charCount > 0) {
        setCharCount((c) => c - 1);
      } else {
        const nextIndex = (wordIndex + 1) % words.length;
        const nextWord = words[nextIndex] ?? "";
        setWordIndex(nextIndex);
        setGhostWord(nextWord);
        setIsDeleting(false);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [
    charCount,
    deleteMs,
    isDeleting,
    pauseMs,
    reducedMotion,
    typeMs,
    wordIndex,
    words,
  ]);

  if (reducedMotion) {
    const first = words[0] ?? "";
    return { typedText: first, ghostWord: first, reducedMotion: true };
  }

  const currentWord = words[wordIndex % words.length] ?? "";
  return {
    typedText: currentWord.slice(0, charCount),
    ghostWord,
    reducedMotion: false,
  };
}

const BELOW_FOLD_SECTION_STYLE: React.CSSProperties = {
  contentVisibility: "auto",
  containIntrinsicSize: "auto 480px",
};

function HeroTypewriterWord() {
  const {
    typedText: activeHeroWord,
    ghostWord: heroGhostWord,
    reducedMotion,
  } = useGhostTypewriterLoop(HERO_WORDS, 80, 40, 1800);

  return (
    <span className="relative inline-block leading-[1.15]">
      <span
        className="invisible select-none whitespace-nowrap"
        aria-hidden="true"
      >
        {heroGhostWord}
      </span>
      <span className="absolute left-0 top-0 whitespace-nowrap">
        <span
          className="bg-clip-text text-transparent"
          style={{
            backgroundImage:
              "linear-gradient(110deg, var(--accent, var(--primary)) 0%, var(--glow-2, #2DD4BF) 52%, var(--glow-3, #8B5CF6) 100%)",
          }}
        >
          {activeHeroWord}
        </span>
        {!reducedMotion && (
          <span
            aria-hidden="true"
            className="animate-caret-blink ml-[2px] inline-block h-[0.84em] w-[2.5px] translate-y-[0.06em] rounded-full bg-[var(--accent,var(--primary))] align-baseline"
          />
        )}
      </span>
    </span>
  );
}

function HeroSearchInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (nextValue: string) => void;
}) {
  const { typedText: activePlaceholder } = useGhostTypewriterLoop(
    SEARCH_PLACEHOLDERS,
    70,
    35,
    1800
  );

  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label="Search live jobs"
      placeholder={activePlaceholder}
      className="min-w-0 flex-1 bg-transparent text-sm text-foreground placeholder:text-[var(--muted-foreground)]/80 focus:outline-none"
    />
  );
}

export default function LandingPage() {
  const router = useRouter();
  const { user, logout } = useJobPilot();

  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");

  const handleFindJobSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = searchQuery.trim();
    router.push(cleaned ? `/jobs?q=${encodeURIComponent(cleaned)}` : "/jobs");
  };

  return (
    <div className="relative isolate min-h-screen overflow-x-clip bg-white text-foreground selection:bg-[var(--accent,var(--primary))]/25 selection:text-foreground dark:bg-transparent">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <AmbientOrbBackground variant="theme" enableParallax={false} />
      </div>

      {/* S1. Navbar */}
      <header className="relative z-30 mx-auto max-w-7xl px-4 pt-5 sm:px-6 lg:px-8">
        <div className="flex h-14 items-center justify-between gap-4">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-[var(--accent,var(--primary))] text-xs font-extrabold tracking-tight text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_24px_-4px_var(--accent,var(--primary))]">
              JP
            </div>
            <span className="font-heading text-base font-semibold tracking-tight text-foreground">
              Job Pilot
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 md:flex"
          >
            {NAV_LINKS.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="text-sm font-medium text-[var(--muted-foreground)] transition-colors hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <ThemePicker />
            {user ? (
              <>
                <Link
                  href="/jobs"
                  className={`${GLASS_PILL_CLASS} inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-foreground`}
                >
                  <AppIcon name="user" size={16} />
                  <span className="max-w-[120px] truncate">{user.name}</span>
                </Link>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void logout()}
                  className="h-9 rounded-lg bg-[var(--accent,var(--primary))] px-4 text-sm font-semibold text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_20px_-6px_var(--accent,var(--primary))]"
                >
                  <AppIcon name="logout" size={16} />
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-2 py-1.5 text-sm font-medium text-[var(--muted-foreground)] transition-colors hover:text-foreground"
                >
                  Login
                </Link>
                <Button
                  size="sm"
                  nativeButton={false}
                  render={<Link href="/signup" />}
                  className="h-9 rounded-lg bg-[var(--accent,var(--primary))] px-4 text-sm font-semibold text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_22px_-6px_var(--accent,var(--primary))]"
                >
                  Sign up
                </Button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <ThemePicker />
            <button
              type="button"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className={`${GLASS_PILL_CLASS} flex size-9 items-center justify-center text-foreground`}
            >
              {mobileMenuOpen ? (
                <span aria-hidden="true" className="text-lg leading-none">
                  ×
                </span>
              ) : (
                <span
                  aria-hidden="true"
                  className="flex flex-col gap-[3.5px]"
                >
                  <span className="block h-[1.5px] w-4 rounded-full bg-current" />
                  <span className="block h-[1.5px] w-4 rounded-full bg-current" />
                  <span className="block h-[1.5px] w-4 rounded-full bg-current" />
                </span>
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className={`${GLASS_CARD_CLASS} mt-3 p-4 hover:translate-y-0 md:hidden`}>
            <nav className="flex flex-col gap-2">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--muted-foreground)] transition-colors hover:bg-[#F4F5F7] hover:text-foreground dark:hover:bg-white/[0.06]"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-black/[0.08] pt-3 dark:border-white/[0.08]">
              {user ? (
                <>
                  <Link
                    href="/jobs"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground"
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
                    className="bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))]"
                  >
                    Sign out
                  </Button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-2 py-1.5 text-sm font-medium text-[var(--muted-foreground)] hover:text-foreground"
                  >
                    Login
                  </Link>
                  <Button
                    size="sm"
                    nativeButton={false}
                    render={<Link href="/signup" />}
                    onClick={() => setMobileMenuOpen(false)}
                    className="bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))]"
                  >
                    Sign up
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="relative z-10 mx-auto max-w-7xl px-4 pb-12 pt-14 sm:px-6 sm:pt-20 lg:px-8">
        {/* S2. Centered Hero with 80ms load stagger */}
        <section className="mx-auto max-w-3xl text-center">
          <div
            className="animate-card-enter"
            style={{ animationDelay: "0ms" }}
          >
            <Link
              href="/jobs"
              className={`${GLASS_PILL_CLASS} group inline-flex items-center gap-2 px-4 py-1.5 text-xs font-medium text-foreground/90 sm:text-sm`}
            >
              <span>Introducing Job Pilot v1.3</span>
              <span
                aria-hidden="true"
                className="text-sm leading-none text-[var(--muted-foreground)] transition-transform duration-200 group-hover:translate-x-1"
              >
                ›
              </span>
            </Link>
          </div>

          {/* Centered Ghost-Span Typewriter H1 (80ms stagger) */}
          <h1
            className="animate-card-enter mt-7 font-heading font-bold tracking-tight text-foreground"
            style={{
              animationDelay: "80ms",
              fontSize: "clamp(2.2rem, 6vw, 4rem)",
              lineHeight: 1.15,
            }}
          >
            <span className="block">The future of working is</span>
            <span
              className="block h-[1.15em] text-center leading-[1.15]"
              style={{ fontSize: "clamp(2.2rem, 6vw, 4rem)" }}
            >
              <HeroTypewriterWord />
            </span>
          </h1>

          {/* Muted 2-line subtext with accent-to-glow2-to-glow3 gradient highlights (160ms stagger) */}
          <p
            className="animate-card-enter mx-auto mt-5 max-w-[540px] text-sm leading-relaxed text-[var(--muted-foreground)] sm:text-base"
            style={{ animationDelay: "160ms" }}
          >
            Explore{" "}
            <span
              className="bg-clip-text font-semibold text-transparent"
              style={{
                backgroundImage:
                  "linear-gradient(110deg, var(--accent, var(--primary)) 0%, var(--glow-2, #2DD4BF) 55%, var(--glow-3, #8B5CF6) 100%)",
              }}
            >
              verified remote roles
            </span>{" "}
            across live job boards, run{" "}
            <span
              className="bg-clip-text font-semibold text-transparent"
              style={{
                backgroundImage:
                  "linear-gradient(110deg, var(--accent, var(--primary)) 0%, var(--glow-2, #2DD4BF) 55%, var(--glow-3, #8B5CF6) 100%)",
              }}
            >
              honest ATS matching
            </span>
            , and build{" "}
            <span
              className="bg-clip-text font-semibold text-transparent"
              style={{
                backgroundImage:
                  "linear-gradient(110deg, var(--accent, var(--primary)) 0%, var(--glow-2, #2DD4BF) 55%, var(--glow-3, #8B5CF6) 100%)",
              }}
            >
              tailored resumes
            </span>{" "}
            in one calm workspace.
          </p>

          {/* Primary Shimmer + Glass Pill CTAs (240ms stagger) */}
          <div
            className="animate-card-enter mt-8 flex flex-wrap items-center justify-center gap-3.5"
            style={{ animationDelay: "240ms" }}
          >
            <Button
              type="button"
              size="lg"
              onClick={() => handleFindJobSubmit()}
              className="group relative h-11 overflow-hidden rounded-xl bg-[var(--accent,var(--primary))] px-6 text-sm font-semibold text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_28px_-4px_color-mix(in_srgb,var(--accent,var(--primary))_70%,transparent)] transition-[transform,border-color,background-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_0_36px_-2px_color-mix(in_srgb,var(--accent,var(--primary))_85%,transparent)]"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[340%] motion-reduce:hidden"
              />
              <AppIcon name="search" size={18} />
              <span>Find a job</span>
            </Button>

            <Button
              size="lg"
              variant="ghost"
              nativeButton={false}
              render={<a href="#companies" />}
              className={`${GLASS_PILL_CLASS} h-11 rounded-xl px-6 text-sm font-medium text-foreground hover:-translate-y-0.5`}
            >
              <AppIcon name="globe" size={18} />
              <span>Browse companies</span>
            </Button>
          </div>

          {/* Glass Search Bar with Typewriter Placeholder (320ms stagger) */}
          <form
            onSubmit={handleFindJobSubmit}
            className={`${GLASS_PILL_CLASS} animate-card-enter mx-auto mt-6 flex h-11 max-w-md items-center gap-2 px-3.5`}
            style={{ animationDelay: "320ms" }}
          >
            <AppIcon name="search" size={18} />
            <HeroSearchInput value={searchQuery} onChange={setSearchQuery} />
            <button
              type="submit"
              className="shrink-0 rounded-full bg-[var(--accent,var(--primary))]/15 px-3 py-1 text-xs font-semibold text-[var(--accent,var(--primary))] transition-colors hover:bg-[var(--accent,var(--primary))] hover:text-[var(--accent-ink,var(--primary-foreground))]"
            >
              Search
            </button>
          </form>
        </section>

        {/* S3. Staggered Glass Card Grid */}
        <StaggeredCompaniesGridSection />

        {/* S4. How it works (3 steps) */}
        <HowItWorksSection />

        {/* S5. Featured Remote Jobs */}
        <div style={BELOW_FOLD_SECTION_STYLE}>
          <FeaturedRemoteJobsSection />
        </div>

        {/* S6. Companies Hiring (Infinite Marquee) */}
        <div style={BELOW_FOLD_SECTION_STYLE}>
          <CompaniesHiringRowSection />
        </div>

        {/* S7. ATS Match / Resume Feature Section */}
        <div style={BELOW_FOLD_SECTION_STYLE}>
          <AtsMatchShowcaseSection />
        </div>

        {/* S8. Testimonials */}
        <div style={BELOW_FOLD_SECTION_STYLE}>
          <TestimonialsSection />
        </div>

        {/* S9. FAQ Accordion */}
        <div style={BELOW_FOLD_SECTION_STYLE}>
          <FaqAccordionSection />
        </div>

        {/* S10. Final CTA */}
        <div style={BELOW_FOLD_SECTION_STYLE}>
          <FinalCtaSection />
        </div>
      </main>

      {/* S11. Footer */}
      <div style={BELOW_FOLD_SECTION_STYLE}>
        <LandingFooter />
      </div>
    </div>
  );
}
