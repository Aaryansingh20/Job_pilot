"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BriefcaseBusiness, Sparkles } from "lucide-react";

import { AppSidebar } from "@/components/app-sidebar";
import { ThemePicker } from "@/components/theme-picker";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { JobPilotProvider, useJobPilot } from "@/lib/job-pilot-store";
import { getNavItemByPath } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const FULL_BLEED_ROUTES = new Set(["/", "/login", "/signup"]);

function AppHeader() {
  const pathname = usePathname();
  const currentNav = getNavItemByPath(pathname);
  const { health, appliedJobs } = useJobPilot();

  return (
    <header className="sticky top-0 z-30 flex h-14 w-full min-w-0 shrink-0 items-center justify-between gap-3 border-b border-black/[0.07] bg-white/95 px-3 backdrop-blur-[8px] sm:px-5 dark:border-white/[0.08] dark:bg-[#111216] dark:backdrop-blur-none">
      <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-hidden">
        <SidebarTrigger className="-ml-1 shrink-0" />
        <Separator
          orientation="vertical"
          className="mr-1 shrink-0 data-[orientation=vertical]:h-4 sm:mr-2"
        />
        <Breadcrumb className="min-w-0 overflow-x-hidden">
          <BreadcrumbList className="flex-nowrap">
            <BreadcrumbItem className="hidden shrink-0 sm:inline-flex">
              <BreadcrumbLink render={<Link href="/" />}>
                Job Pilot
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator className="hidden shrink-0 sm:inline-flex" />
            <BreadcrumbItem className="min-w-0">
              <BreadcrumbPage className="truncate font-medium">
                {currentNav.title}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Badge
          variant="outline"
          className="hidden h-8 items-center gap-1.5 rounded-full border-black/[0.08] bg-white px-3 text-xs font-medium text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] sm:inline-flex dark:border-white/[0.10] dark:bg-[#171920] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
        >
          <span className="size-1.5 rounded-full bg-emerald-500" />
          {health.status === "online" ? "Live / AI" : "Gemini & Groq Free"}
        </Badge>

        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href="/applied" />}
          className="hidden h-8 rounded-full border border-black/[0.08] bg-white px-3 text-xs font-medium text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition-[transform,background-color,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-black/[0.16] hover:bg-[#F4F5F7] md:inline-flex dark:border-white/[0.10] dark:bg-[#171920] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] dark:hover:border-white/[0.20] dark:hover:bg-[#1e212b]"
        >
          <BriefcaseBusiness className="size-3.5 text-muted-foreground" />
          Applied ({appliedJobs.length})
        </Button>

        <ThemePicker />

        <Button
          size="sm"
          nativeButton={false}
          aria-label="Create Resume"
          render={<Link href="/resume-builder?mode=create" />}
          className="group relative h-8 overflow-hidden rounded-full bg-[var(--accent,var(--primary))] px-3.5 text-xs font-semibold text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_20px_-6px_color-mix(in_srgb,var(--accent,var(--primary))_60%,transparent)] transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:bg-[var(--accent,var(--primary))] hover:shadow-[0_0_28px_-4px_color-mix(in_srgb,var(--accent,var(--primary))_80%,transparent)] sm:px-4"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[340%] motion-reduce:hidden"
          />
          <Sparkles className="relative z-10 size-3.5" />
          <span className="relative z-10 hidden sm:inline">Create Resume</span>
        </Button>
      </div>
    </header>
  );
}

function ShellLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isFullBleed = FULL_BLEED_ROUTES.has(pathname);
  const isEdgeToEdgeWorkspace =
    pathname === "/ai" || pathname.startsWith("/ai/");

  if (isFullBleed) {
    return (
      <div className="min-h-screen w-full overflow-x-clip bg-background text-foreground">
        {children}
      </div>
    );
  }

  return (
    <SidebarProvider className="has-data-[variant=inset]:bg-transparent">
      {/* Lightweight zero-blur ambient backdrop visible beside & around main content */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[var(--bg)]"
        style={{ contain: "strict", transform: "translateZ(0)" }}
      >
        <div className="pointer-events-none absolute inset-0 opacity-30 dark:opacity-100">
        {/* Top-right pre-feathered curved sphere arc */}
        <div
          className="pointer-events-none absolute -top-[260px] -right-[160px] size-[820px] rounded-full sm:size-[980px]"
          style={{
            transform: "translateZ(0)",
            background: [
              "radial-gradient(circle at 46% 52%, color-mix(in srgb, var(--glow-1) 34%, transparent) 0%, color-mix(in srgb, var(--glow-2) 22%, transparent) 34%, color-mix(in srgb, var(--glow-3) 10%, transparent) 58%, transparent 78%)",
              "radial-gradient(circle at 50% 50%, transparent 55%, color-mix(in srgb, var(--glow-1) 26%, transparent) 62%, color-mix(in srgb, var(--glow-2) 14%, transparent) 67%, transparent 75%)",
            ].join(", "),
            maskImage:
              "linear-gradient(225deg, #000 32%, rgba(0, 0, 0, 0.62) 60%, transparent 88%)",
            WebkitMaskImage:
              "linear-gradient(225deg, #000 32%, rgba(0, 0, 0, 0.62) 60%, transparent 88%)",
          }}
        />

        {/* Bottom-left pre-feathered ambient glow */}
        <div
          className="pointer-events-none absolute -bottom-[180px] -left-[110px] h-[640px] w-[820px] rounded-full"
          style={{
            transform: "translateZ(0)",
            background:
              "radial-gradient(ellipse 68% 64% at 38% 58%, color-mix(in srgb, var(--glow-2) 28%, transparent) 0%, color-mix(in srgb, var(--glow-3) 18%, transparent) 36%, color-mix(in srgb, var(--glow-1) 8%, transparent) 62%, transparent 82%)",
          }}
        />

        {/* Bottom-right soft counterweight glow */}
        <div
          className="pointer-events-none absolute -right-[140px] -bottom-[220px] h-[520px] w-[660px] rounded-full"
          style={{
            transform: "translateZ(0)",
            background:
              "radial-gradient(ellipse 64% 60% at 62% 58%, color-mix(in srgb, var(--glow-3) 22%, transparent) 0%, color-mix(in srgb, var(--glow-1) 12%, transparent) 38%, transparent 78%)",
          }}
        />

        {/* Soft center-diagonal ambient wash behind glass panels */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage: [
              "radial-gradient(68rem 44rem at 82% 16%, color-mix(in srgb, var(--glow-1) 20%, transparent) 0%, color-mix(in srgb, var(--glow-1) 7%, transparent) 44%, transparent 76%)",
              "radial-gradient(60rem 42rem at 54% 48%, color-mix(in srgb, var(--glow-2) 15%, transparent) 0%, color-mix(in srgb, var(--glow-2) 6%, transparent) 46%, transparent 78%)",
              "radial-gradient(66rem 46rem at 18% 84%, color-mix(in srgb, var(--glow-3) 20%, transparent) 0%, color-mix(in srgb, var(--glow-3) 7%, transparent) 44%, transparent 78%)",
            ].join(", "),
          }}
        />

        {/* Subtle architectural dot grid masked toward outer margins */}
        <div
          className="pointer-events-none absolute inset-0 text-foreground opacity-[0.04]"
          style={{
            backgroundImage:
              "radial-gradient(currentColor 1px, transparent 1px)",
            backgroundSize: "24px 24px",
            maskImage:
              "radial-gradient(ellipse 88% 82% at 54% 46%, rgba(0, 0, 0, 0.25) 0%, rgba(0, 0, 0, 0.95) 64%, transparent 98%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 88% 82% at 54% 46%, rgba(0, 0, 0, 0.25) 0%, rgba(0, 0, 0, 0.95) 64%, transparent 98%)",
          }}
        />

        {/* Lightweight CSS micro-grain texture (no SVG feTurbulence) */}
        <div
          className="pointer-events-none absolute inset-0 text-foreground opacity-[0.025] dark:opacity-[0.03]"
          style={{
            backgroundImage:
              "radial-gradient(currentColor 0.55px, transparent 0.55px)",
            backgroundSize: "3px 3px",
          }}
        />
        </div>
      </div>
      <AppSidebar />
      <SidebarInset
        className={cn(
          "relative z-10 bg-transparent md:peer-data-[variant=inset]:shadow-none",
          isEdgeToEdgeWorkspace &&
            "md:peer-data-[variant=inset]:m-0 md:peer-data-[variant=inset]:rounded-none md:peer-data-[variant=inset]:peer-data-[state=collapsed]:ml-0"
        )}
      >
        <AppHeader />
        {isEdgeToEdgeWorkspace ? (
          <div className="flex w-full min-w-0 flex-1 flex-col overflow-hidden p-0">
            {children}
          </div>
        ) : (
          <div className="mx-auto flex w-full max-w-[1440px] min-w-0 flex-1 flex-col gap-5 overflow-x-clip p-4 sm:p-6">
            {children}
          </div>
        )}
      </SidebarInset>
    </SidebarProvider>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider>
      <JobPilotProvider>
        <ShellLayout>{children}</ShellLayout>
      </JobPilotProvider>
    </TooltipProvider>
  );
}
