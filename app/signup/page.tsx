"use client";

import * as React from "react";
import Link from "next/link";

import { AuthVideoBackground } from "@/components/auth-video-background";
import { SignupForm } from "@/components/signup-form";

export default function SignupPage() {
  return (
    <div className="auth-page relative isolate flex h-svh w-full flex-col overflow-hidden bg-transparent text-white">
      <AuthVideoBackground />

      <header className="relative z-10 flex w-full shrink-0 items-center justify-between gap-3 px-4 py-4 sm:px-7">
        <Link
          href="/"
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-black/35 px-3.5 text-xs font-medium text-white/85 backdrop-blur-md transition-colors hover:border-white/25 hover:bg-black/55 hover:text-white"
        >
          <span aria-hidden="true" className="text-sm leading-none">
            ←
          </span>
          <span>Back to Home</span>
        </Link>

        <Link
          href="/jobs"
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-black/35 px-3.5 text-xs font-medium text-white/85 backdrop-blur-md transition-colors hover:border-white/25 hover:bg-black/55 hover:text-white"
        >
          <span>Continue as Guest</span>
          <span aria-hidden="true" className="text-xs opacity-70">
            ↗
          </span>
        </Link>
      </header>

      <main className="relative z-10 flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 pb-8 pt-2 sm:px-6">
        <div className="auth-shell my-auto flex w-full max-w-[440px] flex-col">
          <React.Suspense fallback={null}>
            <SignupForm />
          </React.Suspense>
        </div>
      </main>
    </div>
  );
}
