"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { cn } from "cn";

import {
  AUTH_GLASS_CARD_CLASS,
  AUTH_INPUT_CLASS,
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
  const passwordInvalid = Boolean(touched.password) && password.length < 6;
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
        <CardHeader className="text-center">
          <CardTitle className="text-xl">Create your account</CardTitle>
          <CardDescription>
            Enter your details below to start using Job Pilot
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} noValidate>
            <FieldGroup>
              {googleMissingEnv && <GoogleMissingEnvCallout />}

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                >
                  <AppIcon name="warning" size={16} className="mt-0.5" />
                  <span className="min-w-0 break-words">{errorMsg}</span>
                </div>
              )}

              <Field>
                <GoogleContinueButton from="/signup" />
              </Field>

              <AuthOrDivider />

              <Field data-invalid={nameInvalid || undefined}>
                <FieldLabel htmlFor="signup-name" className="inline-flex items-center gap-1.5">
                  <AppIcon name="user" size={16} />
                  <span>Full Name</span>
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
                  <FieldError>
                    Please enter at least 2 characters for your name.
                  </FieldError>
                )}
              </Field>

              <Field data-invalid={emailInvalid || undefined}>
                <FieldLabel htmlFor="signup-email" className="inline-flex items-center gap-1.5">
                  <AppIcon name="email" size={16} />
                  <span>Email</span>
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
                  <FieldError>Please enter a valid email address.</FieldError>
                )}
              </Field>

              <Field>
                <FieldLabel htmlFor="signup-role" className="inline-flex items-center gap-1.5">
                  <AppIcon name="briefcase" size={16} />
                  <span>
                    Target Role{" "}
                    <span className="font-normal text-muted-foreground">
                      (optional)
                    </span>
                  </span>
                </FieldLabel>
                <Input
                  id="signup-role"
                  type="text"
                  placeholder="Senior Frontend Engineer"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className={AUTH_INPUT_CLASS}
                />
              </Field>

              <div className="flex min-w-0 flex-col gap-2">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field
                    className="min-w-0"
                    data-invalid={passwordInvalid || undefined}
                  >
                    <FieldLabel htmlFor="signup-password" className="inline-flex items-center gap-1.5">
                      <AppIcon name="lock" size={16} />
                      <span>Password</span>
                    </FieldLabel>
                    <div className="relative">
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
                        className={cn(AUTH_INPUT_CLASS, "pr-14")}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                    {passwordInvalid && (
                      <FieldError>Use at least 6 characters.</FieldError>
                    )}
                  </Field>

                  <Field
                    className="min-w-0"
                    data-invalid={confirmInvalid || undefined}
                  >
                    <FieldLabel htmlFor="signup-confirm" className="inline-flex items-center gap-1.5">
                      <AppIcon name="key" size={16} />
                      <span>Confirm Password</span>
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
                      <FieldError>Passwords must match.</FieldError>
                    )}
                  </Field>
                </div>
                <FieldDescription className="text-xs">
                  Must be at least 6 characters long.
                </FieldDescription>
              </div>

              <Field>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-10 w-full rounded-xl"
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
                <FieldDescription className="text-center">
                  Already have an account?{" "}
                  <Link href="/login">Sign in</Link>
                </FieldDescription>
                <FieldDescription className="text-center text-xs">
                  {health.status === "online"
                    ? "Connected to local Rust + SQLite backend."
                    : health.status === "checking"
                      ? "Checking local backend status..."
                      : "Demo mode active — accounts save locally in this browser."}
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>

      <FieldDescription className="px-4 text-center text-xs">
        Prefer to browse first?{" "}
        <Link href="/jobs">Continue as guest</Link>
      </FieldDescription>
    </div>
  );
}
