"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Globe,
  LogOut,
  Menu,
  Search,
  UserCheck,
  X,
} from "lucide-react";

import {
  AtsMatchShowcaseSection,
  CompaniesHiringRowSection,
  FaqAccordionSection,
  FeaturedRemoteJobsSection,
  FinalCtaSection,
  GLASS_CARD_CLASS,
  GLASS_PILL_CLASS,
  HowItWorksSection,
  LandingFooter,
  PricingSection,
  StaggeredCompaniesGridSection,
  TestimonialsSection,
} from "@/components/landing-sections";
import { ThemePicker } from "@/components/theme-picker";
import { Button } from "@/components/ui/button";
import { useJobPilot } from "@/lib/job-pilot-store";

const NAV_LINKS = [
  { label: "Jobs", href: "/jobs" },
  { label: "Companies", href: "#companies" },
  { label: "Community", href: "#how-it-works" },
  { label: "Pricing", href: "#pricing" },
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

function useTypewriterLoop(
  words: readonly string[],
  typeMs = 80,
  deleteMs = 40,
  pauseMs = 1800
): { text: string; reducedMotion: boolean } {
  const reducedMotion = usePrefersReducedMotion();
  const [wordIndex, setWordIndex] = React.useState(0);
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
      delay = 220;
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
        setIsDeleting(false);
        setWordIndex((idx) => (idx + 1) % words.length);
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
    return { text: words[0] ?? "", reducedMotion: true };
  }

  const currentWord = words[wordIndex % words.length] ?? "";
  return {
    text: currentWord.slice(0, charCount),
    reducedMotion: false,
  };
}

export default function LandingPage() {
  const router = useRouter();
  const { user, logout } = useJobPilot();

  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");

  const { text: activeHeroWord, reducedMotion } = useTypewriterLoop(
    HERO_WORDS,
    80,
    40,
    1800
  );
  const { text: activePlaceholder } = useTypewriterLoop(
    SEARCH_PLACEHOLDERS,
    70,
    35,
    1800
  );

  const handleFindJobSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = searchQuery.trim();
    router.push(cleaned ? `/jobs?q=${encodeURIComponent(cleaned)}` : "/jobs");
  };

  return (
    <div className="relative isolate min-h-screen overflow-x-clip bg-background text-foreground selection:bg-primary/25 selection:text-foreground">
      {/* Background Glow & Grain Layer at z-0 (paints cleanly over root bg-background, behind z-10 content) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      >
        {/* Primary Hero Glow Sphere: ~900px circle right of center, partly behind headline */}
        <div
          className="animate-glow-float absolute -top-32 left-[52%] h-[420px] w-[420px] rounded-full sm:left-[54%] sm:h-[680px] sm:w-[680px] lg:-top-40 lg:h-[900px] lg:w-[900px]"
          style={{
            filter: "blur(60px)",
            background:
              "radial-gradient(circle at 46% 48%, color-mix(in oklch, var(--glow, #2DD4A7) 35%, transparent) 0%, color-mix(in oklch, var(--primary) 22%, transparent) 32%, color-mix(in oklch, var(--glow, #2DD4A7) 8%, transparent) 55%, transparent 72%)",
            boxShadow:
              "inset -32px 24px 80px -16px color-mix(in oklch, var(--primary) 28%, transparent)",
          }}
        >
          {/* Curved luminous edge rim inside sphere */}
          <div
            className="absolute inset-8 rounded-full"
            style={{
              background:
                "radial-gradient(circle at 72% 28%, color-mix(in oklch, var(--primary) 24%, transparent) 0%, transparent 45%)",
            }}
          />
        </div>

        {/* Second Bottom Glow rising from bottom so cards & final CTA are lit from underneath */}
        <div
          className="animate-glow-float-bottom absolute -bottom-[180px] left-1/2 h-[420px] w-[420px] -translate-x-1/2 rounded-full sm:w-[760px] lg:w-[960px]"
          style={{
            filter: "blur(75px)",
            background:
              "radial-gradient(ellipse at 50% 60%, color-mix(in oklch, var(--glow, #2DD4A7) 26%, transparent) 0%, color-mix(in oklch, var(--primary) 14%, transparent) 46%, transparent 74%)",
          }}
        />

        {/* Subtle 3.5% opacity SVG fractal noise grain overlay */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.035] mix-blend-overlay"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E\")",
          }}
        />
      </div>

      {/* S1. Navbar */}
      <header className="relative z-30 mx-auto max-w-7xl px-4 pt-5 sm:px-6 lg:px-8">
        <div className="flex h-14 items-center justify-between gap-4">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-xs font-extrabold tracking-tight text-primary-foreground shadow-[0_0_24px_-4px_var(--primary)]">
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
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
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
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  <UserCheck className="size-4 text-primary" />
                  <span className="max-w-[120px] truncate">{user.name}</span>
                </Link>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void logout()}
                  className="h-9 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-[0_0_20px_-6px_var(--primary)]"
                >
                  <LogOut className="size-3.5" />
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-2 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  Login
                </Link>
                <Button
                  size="sm"
                  nativeButton={false}
                  render={<Link href="/signup" />}
                  className="h-9 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-[0_0_22px_-6px_var(--primary)]"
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
                <X className="size-4" />
              ) : (
                <Menu className="size-4" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className={`${GLASS_CARD_CLASS} mt-3 p-4 md:hidden`}>
            <nav className="flex flex-col gap-2">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-black/[0.04] hover:text-foreground dark:hover:bg-white/[0.06]"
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
                    className="text-sm font-medium text-foreground"
                  >
                    {user.name}
                  </Link>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void logout();
                    }}
                    className="bg-primary text-primary-foreground"
                  >
                    Sign out
                  </Button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-2 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
                  >
                    Login
                  </Link>
                  <Button
                    size="sm"
                    nativeButton={false}
                    render={<Link href="/signup" />}
                    onClick={() => setMobileMenuOpen(false)}
                    className="bg-primary text-primary-foreground"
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
        {/* S2. Centered Hero */}
        <section className="mx-auto max-w-3xl text-center">
          <Link
            href="/jobs"
            className={`${GLASS_PILL_CLASS} inline-flex items-center gap-2 px-4 py-1.5 text-xs font-medium text-foreground/90 sm:text-sm`}
          >
            <span>Introducing Job Pilot v1.3</span>
            <ArrowRight className="size-3.5 text-primary" />
          </Link>

          {/* Glitch-Free Fixed-Height Typewriter H1 */}
          <h1
            className="mt-7 min-h-[3.6em] font-heading font-bold tracking-tight text-foreground sm:min-h-[2.4em]"
            style={{
              fontSize: "clamp(2.2rem, 6vw, 4rem)",
              lineHeight: 1.15,
            }}
          >
            <span>The future of working is </span>
            <span className="mx-auto block h-[1.2em] leading-[1.2] whitespace-nowrap sm:mx-0 sm:inline-block sm:h-auto sm:min-w-[8.5ch] sm:text-left sm:leading-[1.15]">
              <span className="relative inline-block">
                <span
                  className="bg-clip-text text-transparent"
                  style={{
                    backgroundImage:
                      "linear-gradient(135deg, var(--primary) 0%, var(--glow, #2DD4A7) 100%)",
                  }}
                >
                  {activeHeroWord.length > 0 ? activeHeroWord : "\u200B"}
                </span>
                {!reducedMotion && (
                  <span
                    aria-hidden="true"
                    className="animate-caret-blink pointer-events-none absolute top-[0.08em] -right-[0.12em] h-[0.9em] w-[2.5px] rounded-full bg-primary"
                  />
                )}
              </span>
            </span>
          </h1>

          {/* Muted 2-line subtext with 3 highlighted phrases */}
          <p className="mx-auto mt-5 max-w-[520px] text-sm leading-relaxed text-muted-foreground sm:text-base">
            Explore{" "}
            <span className="font-medium text-primary underline decoration-primary/45 decoration-2 underline-offset-4">
              verified remote roles
            </span>{" "}
            across live job boards, run{" "}
            <span className="font-medium text-primary underline decoration-primary/45 decoration-2 underline-offset-4">
              honest ATS matching
            </span>
            , and build{" "}
            <span className="font-medium text-primary underline decoration-primary/45 decoration-2 underline-offset-4">
              tailored resumes
            </span>{" "}
            in one calm workspace.
          </p>

          {/* Primary + Ghost Hero CTAs */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Button
              type="button"
              size="lg"
              onClick={() => handleFindJobSubmit()}
              className="group relative h-11 overflow-hidden rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-[0_0_28px_-4px_color-mix(in_oklch,var(--primary)_70%,transparent)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_0_34px_-2px_color-mix(in_oklch,var(--primary)_85%,transparent)]"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[340%] motion-reduce:hidden"
              />
              <Search className="size-4" />
              <span>Find a job</span>
            </Button>

            <Button
              size="lg"
              variant="ghost"
              nativeButton={false}
              render={<a href="#companies" />}
              className={`${GLASS_PILL_CLASS} h-11 rounded-xl px-6 text-sm font-medium text-foreground hover:-translate-y-0.5`}
            >
              <Globe className="size-4 text-primary" />
              <span>Browse companies</span>
            </Button>
          </div>

          {/* Glass Search Bar with Typewriter Placeholder */}
          <form
            onSubmit={handleFindJobSubmit}
            className={`${GLASS_PILL_CLASS} mx-auto mt-6 flex h-11 max-w-md items-center gap-2 px-3.5`}
          >
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search live jobs"
              placeholder={activePlaceholder}
              className="min-w-0 flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/80 focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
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
        <FeaturedRemoteJobsSection />

        {/* S6. Companies Hiring (Logo Row) */}
        <CompaniesHiringRowSection />

        {/* S7. ATS Match / Resume Feature Section */}
        <AtsMatchShowcaseSection />

        {/* S8. Pricing (3 Glass Cards) */}
        <PricingSection />

        {/* S9. Testimonials */}
        <TestimonialsSection />

        {/* S10. FAQ Accordion */}
        <FaqAccordionSection />

        {/* S11. Final CTA */}
        <FinalCtaSection />
      </main>

      {/* S12. Footer */}
      <LandingFooter />
    </div>
  );
}
