import Link from "next/link";
import { AppIcon } from "@/components/app-icon";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
      <div className="flex w-full flex-col items-center gap-4 rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-8 shadow-lg">
        <div className="flex size-12 items-center justify-center rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-pill)] text-foreground">
          <AppIcon name="search" size={24} />
        </div>
        <div className="space-y-1.5">
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            404 · Page Not Found
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            We couldn&apos;t find that page
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            The link may have moved or expired. Jump back to live job search or
            the home page.
          </p>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
          <Button
            nativeButton={false}
            render={<Link href="/jobs" />}
            className="h-10 rounded-full bg-[var(--accent,var(--primary))] px-5 text-sm font-medium text-[var(--accent-ink,var(--primary-foreground))] hover:opacity-90"
          >
            Explore Find Jobs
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
