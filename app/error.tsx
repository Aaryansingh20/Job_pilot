"use client";

import * as React from "react";
import Link from "next/link";
import { AppIcon } from "@/components/app-icon";
import { Button } from "@/components/ui/button";

export default function GlobalRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("Unhandled route error:", error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
      <div className="flex w-full flex-col items-center gap-4 rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-8 shadow-lg">
        <div className="flex size-12 items-center justify-center rounded-2xl border border-destructive/25 bg-destructive/10 text-destructive">
          <AppIcon name="warning" size={24} />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Something went wrong
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            An unexpected error occurred while rendering this view. Your saved
            workspace data is safe.
          </p>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
          <Button
            type="button"
            onClick={() => reset()}
            className="h-10 rounded-full bg-[var(--accent,var(--primary))] px-5 text-sm font-medium text-[var(--accent-ink,var(--primary-foreground))] hover:opacity-90"
          >
            Try Again
          </Button>
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/" />}
            className="h-10 rounded-full border-[var(--surface-border)] bg-[var(--surface-pill)] px-5 text-sm font-medium text-foreground hover:bg-[var(--surface-pill-hover)]"
          >
            Back to Home
          </Button>
        </div>
      </div>
    </div>
  );
}
