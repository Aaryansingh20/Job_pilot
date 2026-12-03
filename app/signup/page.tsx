"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

import { AmbientOrbBackground } from "@/components/ambient-orb-background";
import { SignupForm } from "@/components/signup-form";
import { ThemePicker } from "@/components/theme-picker";
import { Button } from "@/components/ui/button";

export default function SignupPage() {
  return (
    <div className="relative isolate flex min-h-svh w-full flex-col overflow-x-clip bg-transparent">
      <AmbientOrbBackground variant="emerald" enableParallax={false} />

      <header className="relative z-10 flex w-full items-center justify-between gap-2 px-4 py-4 sm:px-6">
        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href="/" />}
          className="text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft />
          Back to Home
        </Button>

        <div className="flex shrink-0 items-center gap-2">
          <ThemePicker />
          <Button
            variant="ghost"
            size="sm"
            nativeButton={false}
            render={<Link href="/jobs" />}
            className="text-muted-foreground hover:text-foreground"
          >
            Continue as Guest
          </Button>
        </div>
      </header>

      <main className="relative z-10 flex flex-1 flex-col items-center justify-center p-6 md:p-10">
        <div className="flex w-full max-w-[420px] flex-col gap-6">
          <Link
            href="/"
            className="flex items-center gap-2 self-center font-medium"
          >
            <div className="flex size-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Compass className="size-4" />
            </div>
            <span>Job Pilot</span>
          </Link>
          <React.Suspense fallback={null}>
            <SignupForm />
          </React.Suspense>
        </div>
      </main>
    </div>
  );
}
