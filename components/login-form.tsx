"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { JobPilotMark } from "@/components/job-pilot-logo";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useJobPilot } from "@/lib/job-pilot-store";
import type { UserAccount } from "@/types/job-pilot";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const AUTH_GLASS_CARD_CLASS =
  "animate-card-enter rounded-[24px] border border-white/[0.14] bg-[#0B0C10]/72 text-white shadow-[0_32px_90px_-24px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-2xl ring-0 [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(7)]";

export const AUTH_INPUT_CLASS =
  "h-11 rounded-xl border border-white/[0.12] bg-white/[0.06] px-3.5 text-sm text-white placeholder:text-white/38 transition-colors hover:border-white/20 hover:bg-white/[0.08] focus-visible:border-white/40 focus-visible:bg-white/[0.09] focus-visible:ring-2 focus-visible:ring-white/15 aria-[invalid=true]:border-red-400/60";

export const AUTH_LABEL_CLASS = "text-xs font-medium text-white/75";

export const AUTH_SUBMIT_CLASS =
  "auth-submit h-11 w-full rounded-xl bg-white text-sm font-semibold text-[#0B0C10] shadow-[0_12px_32px_-12px_rgba(255,255,255,0.45)] transition-all hover:bg-white/90 active:scale-[0.99] disabled:opacity-60";

export function AuthOrDivider({
  label = "or continue with email",
}: {
  label?: string;
}) {
  return (
    <div
      role="separator"
      aria-label={label}
      className="flex items-center gap-3 py-0.5"
    >
      <span className="h-px flex-1 bg-white/[0.12]" />
      <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-white/45">
        {label}
      </span>
      <span className="h-px flex-1 bg-white/[0.12]" />
    </div>
  );
}

function GoogleLogoIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-4 shrink-0"
    >
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}

export function GoogleContinueButton({ from }: { from: "/login" | "/signup" }) {
  return (
    <a
      href={`/api/auth/google?from=${from}&next=/jobs`}
      className="auth-google inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-white/[0.14] bg-white/[0.08] px-3.5 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-all hover:border-white/25 hover:bg-white/[0.14] focus-visible:border-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
    >
      <GoogleLogoIcon />
      <span>Continue with Google</span>
    </a>
  );
}

export function GoogleMissingEnvCallout() {
  const isProd = process.env.NODE_ENV === "production";
  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-xl border border-amber-300/25 bg-amber-400/10 px-3.5 py-2.5 text-xs leading-relaxed text-amber-100"
    >
      <AppIcon name="info" size={16} className="mt-0.5 shrink-0 text-amber-300" />
      <span className="min-w-0 break-words">
        {isProd ? (
          "Google sign-in is temporarily unavailable. Please continue with email."
        ) : (
          <>
            Add <code className="font-mono font-semibold text-white">GOOGLE_CLIENT_ID</code>{" "}
            and{" "}
            <code className="font-mono font-semibold text-white">GOOGLE_CLIENT_SECRET</code> in{" "}
            <code className="font-mono font-semibold text-white">backend/.env</code> to activate
            Google sign-in.
          </>
        )}
      </span>
    </div>
  );
}

function readAndClearGoogleSessionCookie(): {
  token: string | null;
  user: UserAccount;
} | null {
  if (typeof document === "undefined") return null;
  const prefix = "jp_google_session=";
  const match = document.cookie
    .split(";")
    .map((entry) => entry.trimStart())
    .find((entry) => entry.startsWith(prefix));
  if (!match) return null;

  const rawValue = match.slice(prefix.length);
  const secureAttr = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `jp_google_session=; Path=/; Max-Age=0; SameSite=Lax${secureAttr}`;

  try {
    const parsed = JSON.parse(decodeURIComponent(rawValue)) as {
      token?: unknown;
      user?: Partial<UserAccount>;
    };
    const rawToken =
      typeof parsed.token === "string" ? parsed.token.trim() : "";
    const token =
      rawToken && rawToken !== "cookie-session" ? rawToken : null;
    if (
      parsed.user &&
      typeof parsed.user.id === "string" &&
      typeof parsed.user.name === "string" &&
      typeof parsed.user.email === "string" &&
      typeof parsed.user.created_at === "string"
    ) {
      return {
        token,
        user: parsed.user as UserAccount,
      };
    }
  } catch {
    return null;
  }

  return null;
}

export function GoogleOAuthHandler({
  onMissingEnv,
  onOAuthError,
  onRedirectTarget,
}: {
  onMissingEnv: (missing: boolean) => void;
  onOAuthError: (msg: string | null) => void;
  onRedirectTarget?: (path: string) => void;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { completeOAuthSession } = useJobPilot();
  const completedRef = React.useRef(false);

  const googleError = searchParams.get("google_error");
  const googleSuccess = searchParams.get("google_success");
  const nextParam = searchParams.get("next");

  React.useEffect(() => {
    if (googleError === "missing_env") {
      onMissingEnv(true);
      onOAuthError(null);
      return;
    }
    if (googleError) {
      onMissingEnv(false);
      onOAuthError("Google sign-in could not be completed. Please try again.");
      return;
    }

    if (googleSuccess === "1" && !completedRef.current) {
      const payload = readAndClearGoogleSessionCookie();
      if (payload) {
        completedRef.current = true;
        const safeNext =
          nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
            ? nextParam
            : "/jobs";
        onRedirectTarget?.(safeNext);
        completeOAuthSession(payload.token, payload.user);
        router.replace(safeNext);
      }
    }
  }, [
    completeOAuthSession,
    googleError,
    googleSuccess,
    nextParam,
    onMissingEnv,
    onOAuthError,
    onRedirectTarget,
    router,
  ]);

  return null;
}

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const router = useRouter();
  const { login, user } = useJobPilot();

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [touched, setTouched] = React.useState<{
    email?: boolean;
    password?: boolean;
  }>({});
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [googleMissingEnv, setGoogleMissingEnv] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const redirectTargetRef = React.useRef("/jobs");

  const handleRedirectTarget = React.useCallback((path: string) => {
    redirectTargetRef.current = path;
  }, []);

  React.useEffect(() => {
    if (user) {
      router.replace(redirectTargetRef.current);
    }
  }, [router, user]);

  const cleanEmail = email.trim();
  const emailInvalid =
    Boolean(touched.email) && (!cleanEmail || !EMAIL_PATTERN.test(cleanEmail));
  const passwordInvalid = Boolean(touched.password) && password.length === 0;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setTouched({ email: true, password: true });

    if (!cleanEmail || !EMAIL_PATTERN.test(cleanEmail)) {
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
      router.replace("/jobs");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={cn("flex w-full min-w-0 flex-col gap-6", className)}
      {...props}
    >
      <React.Suspense fallback={null}>
        <GoogleOAuthHandler
          onMissingEnv={setGoogleMissingEnv}
          onOAuthError={setErrorMsg}
          onRedirectTarget={handleRedirectTarget}
        />
      </React.Suspense>

      <Card className={AUTH_GLASS_CARD_CLASS}>
        <CardHeader className="justify-items-center gap-1.5 pb-1 text-center">
          <Link
            href="/"
            aria-label="Job Pilot Home"
            className="mb-1.5 inline-flex w-fit items-center justify-center transition-transform duration-200 hover:scale-105"
          >
            <JobPilotMark
              size={36}
              style={{
                ["--jp-mark-bg" as string]: "#FFFFFF",
                ["--jp-mark-fg" as string]: "#0B0C10",
              }}
            />
          </Link>
          <CardTitle className="font-serif text-[26px] font-medium tracking-[-0.02em] text-white">
            Welcome back
          </CardTitle>
          <CardDescription className="text-sm text-white/60">
            Sign in to continue to Job Pilot
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} noValidate>
            <FieldGroup className="gap-4">
              {googleMissingEnv && <GoogleMissingEnvCallout />}

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-400/30 bg-red-500/15 px-3.5 py-2.5 text-xs leading-relaxed text-red-200"
                >
                  <AppIcon name="warning" size={16} className="mt-0.5 shrink-0 text-red-300" />
                  <span className="min-w-0 break-words">{errorMsg}</span>
                </div>
              )}

              <Field>
                <GoogleContinueButton from="/login" />
              </Field>

              <AuthOrDivider />

              <Field data-invalid={emailInvalid || undefined}>
                <FieldLabel htmlFor="login-email" className={AUTH_LABEL_CLASS}>
                  Email address
                </FieldLabel>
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
                  className={AUTH_INPUT_CLASS}
                  required
                />
                {emailInvalid && (
                  <FieldError className="text-red-300">
                    Enter a valid email address (e.g. alex@domain.com).
                  </FieldError>
                )}
              </Field>

              <Field data-invalid={passwordInvalid || undefined}>
                <FieldLabel htmlFor="login-password" className={AUTH_LABEL_CLASS}>
                  Password
                </FieldLabel>
                <div className="relative">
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
                    className={cn(AUTH_INPUT_CLASS, "pr-14")}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    className="absolute inset-y-0 right-0 flex items-center px-3.5 text-xs font-medium text-white/55 transition-colors hover:text-white"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                {passwordInvalid && (
                  <FieldError className="text-red-300">
                    Password is required to sign in.
                  </FieldError>
                )}
              </Field>

              <Field className="pt-1">
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className={AUTH_SUBMIT_CLASS}
                >
                  {isSubmitting ? (
                    <>
                      <span
                        className="inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
                        aria-hidden="true"
                      />
                      Signing in...
                    </>
                  ) : (
                    "Sign in"
                  )}
                </Button>
                <FieldDescription className="pt-1 text-center text-xs text-white/60">
                  Don&apos;t have an account?{" "}
                  <Link
                    href="/signup"
                    className="font-medium text-white underline decoration-white/35 underline-offset-4 transition-colors hover:decoration-white"
                  >
                    Sign up
                  </Link>
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
