"use client";

import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

import { SignupForm } from "@/components/signup-form";
import { ThemePicker } from "@/components/theme-picker";
import { Button } from "@/components/ui/button";

export default function SignupPage() {
  return (
    <div className="flex min-h-svh w-full flex-col bg-muted/40">
      <header className="flex w-full items-center justify-between gap-2 px-4 py-4 sm:px-6">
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

      <main className="flex flex-1 flex-col items-center justify-center p-6 md:p-10">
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
          <SignupForm />
        </div>
      </main>
    </div>
  );
}
