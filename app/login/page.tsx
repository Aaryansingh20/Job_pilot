"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  Globe,
  Loader2,
  Lock,
  Mail,
  Sparkles,
} from "lucide-react";

import { ScrollReveal } from "@/components/scroll-reveal";
import { ThemePicker } from "@/components/theme-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useJobPilot } from "@/lib/job-pilot-store";

const AUTH_HIGHLIGHTS = [
  {
    icon: Globe,
    title: "5 Live Verified Job Feeds",
    detail: "Remotive, Arbeitnow, Jobicy, Himalayas & RemoteOK with real Apply URLs.",
  },
  {
    icon: Sparkles,
    title: "Multimodal PDF Scoring",
    detail: "Dual Quality + Job Match gauges powered by Gemini & Groq.",
  },
  {
    icon: Database,
    title: "Unified SQLite Pipeline",
    detail: "Sync tailored resumes, cover letters, and run history across sessions.",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { login, health, user } = useJobPilot();

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [touched, setTouched] = React.useState<{
    email?: boolean;
    password?: boolean;
  }>({});
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (user) {
      router.replace("/jobs");
    }
  }, [router, user]);

  const cleanEmail = email.trim();
  const emailInvalid =
    Boolean(touched.email) &&
    (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail));
  const passwordInvalid = Boolean(touched.password) && password.length === 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setTouched({ email: true, password: true });

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setErrorMsg("Please enter your password.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await login(cleanEmail, password);
      if (!result.ok) {
        setErrorMsg(result.error ?? "Unable to sign in. Please try again.");
        return;
      }
      router.push("/jobs");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-background text-foreground">
      {/* Ambient Radial Spotlight */}
      <div
        aria-hidden="true"
        className="animate-spotlight pointer-events-none absolute inset-x-0 -top-24 -z-10 h-[520px] blur-3xl"
        style={{
          background:
            "radial-gradient(60% 55% at 35% 15%, color-mix(in oklch, var(--primary) 26%, transparent), transparent 75%)",
        }}
      />

      {/* Top Navigation */}
      <header className="border-b border-border/60 bg-background/75 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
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
          <div className="flex items-center gap-2.5">
            <ThemePicker />
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href="/jobs" />}
              className="h-9 rounded-xl px-3.5 text-sm font-medium"
            >
              Continue as Guest
              <ArrowRight className="size-3.5" />
            </Button>
          </div>
        </div>
      </header>

      {/* Split-Screen Content */}
      <main className="mx-auto my-auto grid w-full max-w-7xl items-center gap-12 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:gap-16 lg:px-8 lg:py-14">
        {/* Left: Rich Visual Brand Showcase */}
        <div className="hidden space-y-8 lg:col-span-6 lg:block">
          <ScrollReveal direction="up" delay={0}>
            <Badge
              variant="outline"
              className="mb-4 h-auto gap-2 rounded-full border-primary/35 bg-primary/10 px-3.5 py-1.5 text-sm font-medium"
            >
              <span
                className={`size-2 rounded-full ${
                  health.status === "online"
                    ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.85)]"
                    : "bg-primary"
                }`}
              />
              {health.status === "online"
                ? "Rust + SQLite Workspace Online"
                : "Instant Local & Demo Sync Ready"}
            </Badge>

            <h1 className="font-heading text-4xl font-bold tracking-tight xl:text-5xl xl:leading-[1.1]">
              Pick up your job hunt right where you left off.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
              Access your saved applications, tailored ATS resumes, cover
              letters, and past Gemini or Groq fit analyses across every role.
            </p>
          </ScrollReveal>

          {/* Live-style Product Highlight Card */}
          <ScrollReveal direction="scale" delay={120}>
            <div className="animate-float rounded-3xl border border-border/80 bg-card/85 p-6 shadow-2xl backdrop-blur-xl">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <ExternalLink className="size-3.5" />
                    Verified Opening · Remotive
                  </div>
                  <div className="mt-3 font-heading text-xl font-bold tracking-tight">
                    Senior Full-Stack Engineer
                  </div>
                  <div className="mt-1 text-sm text-muted-foreground">
                    Linear Systems · Remote · $175k–$210k
                  </div>
                </div>
                <div className="rounded-2xl border border-primary/30 bg-primary/10 px-3.5 py-2.5 text-center">
                  <div className="font-heading text-2xl font-bold leading-none text-primary">
                    94/100
                  </div>
                  <div className="mt-1 text-xs font-medium text-muted-foreground">
                    Job Match
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                {["TypeScript", "Next.js", "Rust", "SQLite", "Tailwind"].map(
                  (skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300"
                    >
                      <CheckCircle2 className="size-3" />
                      {skill}
                    </span>
                  )
                )}
              </div>

              <div className="mt-5 flex items-center justify-between rounded-2xl border bg-muted/40 px-4 py-3">
                <div className="flex items-center gap-2.5 text-sm font-medium">
                  <FileCheck2 className="size-4 text-primary" />
                  <span>Modern Tech Minimal · Tailored PDF</span>
                </div>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  98/100 ATS
                </span>
              </div>
            </div>
          </ScrollReveal>

          <ScrollReveal direction="up" delay={200}>
            <div className="grid gap-4 sm:grid-cols-3">
              {AUTH_HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-border/70 bg-card/60 p-4"
                  >
                    <Icon className="size-5 text-primary" />
                    <div className="mt-2.5 font-heading text-sm font-semibold text-foreground">
                      {item.title}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {item.detail}
                    </p>
                  </div>
                );
              })}
            </div>
          </ScrollReveal>
        </div>

        {/* Right: Spacious Auth Card */}
        <div className="mx-auto w-full max-w-lg lg:col-span-6">
          <ScrollReveal direction="up" delay={60}>
            <Card className="rounded-3xl border border-border/80 bg-card/90 shadow-2xl backdrop-blur-xl">
              <CardHeader className="space-y-3 p-6 pb-2 sm:p-8 sm:pb-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge
                    variant="outline"
                    className="h-auto gap-2 rounded-full px-3 py-1 text-xs font-medium"
                  >
                    <span
                      className={`size-2 rounded-full ${
                        health.status === "online"
                          ? "bg-emerald-500"
                          : "bg-primary"
                      }`}
                    />
                    {health.status === "online"
                      ? "Rust Auth Connected"
                      : "Offline Demo Auth Ready"}
                  </Badge>
                </div>
                <CardTitle className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
                  Welcome back
                </CardTitle>
                <CardDescription className="text-[15px] leading-relaxed">
                  Sign in to sync your saved applications, tailored ATS resumes,
                  and AI run history.
                </CardDescription>
              </CardHeader>

              <form onSubmit={handleSubmit} noValidate>
                <CardContent className="space-y-5 p-6 pt-4 sm:p-8 sm:pt-4">
                  {errorMsg && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                    >
                      <AlertCircle className="mt-0.5 size-4 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label
                      htmlFor="login-email"
                      className="text-[15px] font-medium text-foreground"
                    >
                      Email address
                    </Label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        onBlur={() =>
                          setTouched((prev) => ({ ...prev, email: true }))
                        }
                        aria-invalid={emailInvalid}
                        className="h-11 rounded-xl pl-10 text-[15px] md:text-[15px]"
                        required
                      />
                    </div>
                    {emailInvalid && (
                      <p className="text-xs font-medium text-destructive">
                        Enter a valid email address (e.g. alex@domain.com).
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="login-password"
                      className="text-[15px] font-medium text-foreground"
                    >
                      Password
                    </Label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="login-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        onBlur={() =>
                          setTouched((prev) => ({ ...prev, password: true }))
                        }
                        aria-invalid={passwordInvalid}
                        className="h-11 rounded-xl pl-10 pr-11 text-[15px] md:text-[15px]"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {showPassword ? (
                          <EyeOff className="size-4" />
                        ) : (
                          <Eye className="size-4" />
                        )}
                      </button>
                    </div>
                    {passwordInvalid && (
                      <p className="text-xs font-medium text-destructive">
                        Password is required to sign in.
                      </p>
                    )}
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    disabled={isSubmitting}
                    className="h-11 w-full rounded-xl text-[15px] font-semibold"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        Signing in...
                      </>
                    ) : (
                      <>
                        Sign In
                        <ArrowRight className="size-4" />
                      </>
                    )}
                  </Button>
                </CardContent>
              </form>

              <CardFooter className="flex flex-col gap-3.5 rounded-b-3xl border-t bg-muted/35 px-6 py-5 text-center text-sm text-muted-foreground sm:px-8">
                <div>
                  Don&apos;t have an account?{" "}
                  <Link
                    href="/signup"
                    className="font-semibold text-primary hover:underline"
                  >
                    Create a free account
                  </Link>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  nativeButton={false}
                  render={<Link href="/jobs" />}
                  className="h-9 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground"
                >
                  Continue as Guest &rarr; /jobs
                </Button>
              </CardFooter>
            </Card>
          </ScrollReveal>
        </div>
      </main>

      <footer className="border-t border-border/60 py-5">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-2 px-4 text-sm text-muted-foreground sm:flex-row sm:px-6 lg:px-8">
          <span>Job Pilot · Powered by Rust + SQLite &amp; Gemini / Groq AI</span>
          <div className="flex items-center gap-5">
            <Link href="/" className="hover:text-foreground">
              Home
            </Link>
            <Link href="/signup" className="hover:text-foreground">
              Sign Up
            </Link>
            <Link href="/jobs" className="hover:text-foreground">
              Workspace
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
