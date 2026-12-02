"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Globe,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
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

const SIGNUP_BENEFITS = [
  {
    icon: Globe,
    title: "Real-Time Multi-Feed Search",
    description:
      "Browse fresh openings from Remotive, Arbeitnow, Jobicy, Himalayas & RemoteOK with verified source links.",
  },
  {
    icon: Sparkles,
    title: "Grounded Gemini & Groq Scoring",
    description:
      "Upload any PDF resume for dual Quality + Job Match gauges and tailored cover letters without fabricated skills.",
  },
  {
    icon: FileSpreadsheet,
    title: "10 High-Score ATS Templates",
    description:
      "Generate clean single-column resumes calibrated for Greenhouse, Lever, and Workday up to 99/100 ATS.",
  },
  {
    icon: ShieldCheck,
    title: "Persistent Pipeline & History",
    description:
      "Save every application, tailored PDF, and AI analysis directly to your SQLite account.",
  },
];

export default function SignupPage() {
  const router = useRouter();
  const { signup, health, user } = useJobPilot();

  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [targetRole, setTargetRole] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [touched, setTouched] = React.useState<{
    name?: boolean;
    email?: boolean;
    password?: boolean;
    confirm?: boolean;
  }>({});
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (user) {
      router.replace("/jobs");
    }
  }, [router, user]);

  const cleanName = name.trim();
  const cleanEmail = email.trim();
  const nameInvalid = Boolean(touched.name) && cleanName.length < 2;
  const emailInvalid =
    Boolean(touched.email) &&
    (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail));
  const passwordInvalid = Boolean(touched.password) && password.length < 6;
  const confirmInvalid =
    Boolean(touched.confirm) &&
    (confirmPassword.length === 0 || password !== confirmPassword);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setTouched({ name: true, email: true, password: true, confirm: true });

    if (cleanName.length < 2) {
      setErrorMsg("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setErrorMsg("Password must be at least 6 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await signup({
        name: cleanName,
        email: cleanEmail,
        password,
        targetRole: targetRole.trim() || undefined,
      });
      if (!result.ok) {
        setErrorMsg(result.error ?? "Unable to create account.");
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
        className="animate-spotlight pointer-events-none absolute inset-x-0 -top-24 -z-10 h-[540px] blur-3xl"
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
      <main className="mx-auto my-auto grid w-full max-w-7xl items-center gap-12 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:gap-16 lg:px-8 lg:py-12">
        {/* Left: Brand & Product Highlights */}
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
              Build your ATS advantage in one unified workspace.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
              Set your target role once and let Job Pilot discover verified
              openings, score your PDF resume, and tailor every application
              cleanly.
            </p>
          </ScrollReveal>

          <ScrollReveal direction="up" delay={100}>
            <div className="grid gap-4 sm:grid-cols-2">
              {SIGNUP_BENEFITS.map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <div
                    key={benefit.title}
                    className="rounded-2xl border border-border/80 bg-card/75 p-5 shadow-sm transition-crisp hover:border-primary/40"
                  >
                    <div className="flex size-10 items-center justify-center rounded-xl bg-primary/12 text-primary">
                      <Icon className="size-5" />
                    </div>
                    <h2 className="mt-3.5 font-heading text-base font-bold tracking-tight">
                      {benefit.title}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                      {benefit.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </ScrollReveal>

          <ScrollReveal direction="up" delay={180}>
            <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-border/70 bg-muted/35 px-5 py-4 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2 font-medium text-foreground">
                <CheckCircle2 className="size-4 text-emerald-500" />
                No credit card required
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-2 font-medium text-foreground">
                <CheckCircle2 className="size-4 text-emerald-500" />
                Zero fabricated resume claims
              </span>
            </div>
          </ScrollReveal>
        </div>

        {/* Right: Spacious Signup Card */}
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
                  Create your Job Pilot account
                </CardTitle>
                <CardDescription className="text-[15px] leading-relaxed">
                  Save tailored resumes, track applications, and personalize
                  your job search.
                </CardDescription>
              </CardHeader>

              <form onSubmit={handleSubmit} noValidate>
                <CardContent className="space-y-4 p-6 pt-4 sm:p-8 sm:pt-4">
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
                      htmlFor="signup-name"
                      className="text-[15px] font-medium text-foreground"
                    >
                      Full Name
                    </Label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="signup-name"
                        type="text"
                        autoComplete="name"
                        placeholder="Alex Rivera"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        onBlur={() =>
                          setTouched((prev) => ({ ...prev, name: true }))
                        }
                        aria-invalid={nameInvalid}
                        className="h-11 rounded-xl pl-10 text-[15px] md:text-[15px]"
                        required
                      />
                    </div>
                    {nameInvalid && (
                      <p className="text-xs font-medium text-destructive">
                        Please enter at least 2 characters for your name.
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="signup-email"
                      className="text-[15px] font-medium text-foreground"
                    >
                      Email address
                    </Label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="signup-email"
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
                        Please enter a valid email address.
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="signup-role"
                      className="text-[15px] font-medium text-foreground"
                    >
                      Target Role{" "}
                      <span className="text-sm font-normal text-muted-foreground">
                        (optional)
                      </span>
                    </Label>
                    <div className="relative">
                      <Briefcase className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="signup-role"
                        type="text"
                        placeholder="Senior Frontend Engineer"
                        value={targetRole}
                        onChange={(e) => setTargetRole(e.target.value)}
                        className="h-11 rounded-xl pl-10 text-[15px] md:text-[15px]"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label
                        htmlFor="signup-password"
                        className="text-[15px] font-medium text-foreground"
                      >
                        Password
                      </Label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="signup-password"
                          type={showPassword ? "text" : "password"}
                          autoComplete="new-password"
                          placeholder="6+ characters"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          onBlur={() =>
                            setTouched((prev) => ({ ...prev, password: true }))
                          }
                          aria-invalid={passwordInvalid}
                          className="h-11 rounded-xl pl-10 pr-10 text-[15px] md:text-[15px]"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={
                            showPassword ? "Hide password" : "Show password"
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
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
                          Use at least 6 characters.
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label
                        htmlFor="signup-confirm"
                        className="text-[15px] font-medium text-foreground"
                      >
                        Confirm Password
                      </Label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="signup-confirm"
                          type={showPassword ? "text" : "password"}
                          autoComplete="new-password"
                          placeholder="Repeat password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          onBlur={() =>
                            setTouched((prev) => ({ ...prev, confirm: true }))
                          }
                          aria-invalid={confirmInvalid}
                          className="h-11 rounded-xl pl-10 text-[15px] md:text-[15px]"
                          required
                        />
                      </div>
                      {confirmInvalid && (
                        <p className="text-xs font-medium text-destructive">
                          Passwords must match.
                        </p>
                      )}
                    </div>
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    disabled={isSubmitting}
                    className="mt-2 h-11 w-full rounded-xl text-[15px] font-semibold"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        Creating account...
                      </>
                    ) : (
                      <>
                        Create Account
                        <ArrowRight className="size-4" />
                      </>
                    )}
                  </Button>
                </CardContent>
              </form>

              <CardFooter className="flex flex-col gap-3.5 rounded-b-3xl border-t bg-muted/35 px-6 py-5 text-center text-sm text-muted-foreground sm:px-8">
                <div>
                  Already have an account?{" "}
                  <Link
                    href="/login"
                    className="font-semibold text-primary hover:underline"
                  >
                    Sign in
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
            <Link href="/login" className="hover:text-foreground">
              Sign In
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
