"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { JobPilotMark } from "@/components/job-pilot-logo";
import { cn } from "cn";

import {
  AUTH_GLASS_CARD_CLASS,
  AUTH_INPUT_CLASS,
  AUTH_LABEL_CLASS,
  AUTH_SUBMIT_CLASS,
  AuthOrDivider,
  GoogleContinueButton,
  GoogleMissingEnvCallout,
  GoogleOAuthHandler,
} from "@/components/login-form";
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

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function SignupForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const router = useRouter();
  const { signup, user } = useJobPilot();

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

  const cleanName = name.trim();
  const cleanEmail = email.trim();
  const nameInvalid = Boolean(touched.name) && cleanName.length < 2;
  const emailInvalid =
    Boolean(touched.email) && (!cleanEmail || !EMAIL_PATTERN.test(cleanEmail));
  const passwordInvalid = Boolean(touched.password) && password.length < 8;
  const confirmInvalid =
    Boolean(touched.confirm) &&
    (confirmPassword.length === 0 || password !== confirmPassword);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setTouched({ name: true, email: true, password: true, confirm: true });

    if (cleanName.length < 2) {
      setErrorMsg("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!cleanEmail || !EMAIL_PATTERN.test(cleanEmail)) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setErrorMsg("Password must be at least 8 characters long.");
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
            Create your account
          </CardTitle>
          <CardDescription className="text-sm text-white/60">
            Start discovering roles and tailoring applications
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} noValidate>
            <FieldGroup className="gap-3.5">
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
                <GoogleContinueButton from="/signup" />
              </Field>

              <AuthOrDivider />

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <Field className="min-w-0" data-invalid={nameInvalid || undefined}>
                  <FieldLabel htmlFor="signup-name" className={AUTH_LABEL_CLASS}>
                    Full name
                  </FieldLabel>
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
                    className={AUTH_INPUT_CLASS}
                    required
                  />
                  {nameInvalid && (
                    <FieldError className="text-red-300">
                      Enter at least 2 characters.
                    </FieldError>
                  )}
                </Field>

                <Field className="min-w-0">
                  <FieldLabel htmlFor="signup-role" className={AUTH_LABEL_CLASS}>
                    Target role{" "}
                    <span className="font-normal text-white/40">(optional)</span>
                  </FieldLabel>
                  <Input
                    id="signup-role"
                    type="text"
                    placeholder="Frontend Engineer"
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    className={AUTH_INPUT_CLASS}
                  />
                </Field>
              </div>

              <Field data-invalid={emailInvalid || undefined}>
                <FieldLabel htmlFor="signup-email" className={AUTH_LABEL_CLASS}>
                  Email address
                </FieldLabel>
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
                  className={AUTH_INPUT_CLASS}
                  required
                />
                {emailInvalid && (
                  <FieldError className="text-red-300">
                    Please enter a valid email address.
                  </FieldError>
                )}
              </Field>

              <div className="flex min-w-0 flex-col gap-1.5">
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <Field
                    className="min-w-0"
                    data-invalid={passwordInvalid || undefined}
                  >
                    <FieldLabel htmlFor="signup-password" className={AUTH_LABEL_CLASS}>
                      Password
                    </FieldLabel>
                    <div className="relative">
                      <Input
                        id="signup-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="8+ characters"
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
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-xs font-medium text-white/55 transition-colors hover:text-white"
                      >
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                    {passwordInvalid && (
                      <FieldError className="text-red-300">
                        Use at least 8 characters.
                      </FieldError>
                    )}
                  </Field>

                  <Field
                    className="min-w-0"
                    data-invalid={confirmInvalid || undefined}
                  >
                    <FieldLabel htmlFor="signup-confirm" className={AUTH_LABEL_CLASS}>
                      Confirm password
                    </FieldLabel>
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
                      className={AUTH_INPUT_CLASS}
                      required
                    />
                    {confirmInvalid && (
                      <FieldError className="text-red-300">
                        Passwords must match.
                      </FieldError>
                    )}
                  </Field>
                </div>
                <FieldDescription className="text-[11px] text-white/45">
                  Must be at least 8 characters long.
                </FieldDescription>
              </div>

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
                      Creating account...
                    </>
                  ) : (
                    "Create account"
                  )}
                </Button>
                <FieldDescription className="pt-1 text-center text-xs text-white/60">
                  Already have an account?{" "}
                  <Link
                    href="/login"
                    className="font-medium text-white underline decoration-white/35 underline-offset-4 transition-colors hover:decoration-white"
                  >
                    Sign in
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
