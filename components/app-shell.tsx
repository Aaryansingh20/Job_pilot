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

const FULL_BLEED_ROUTES = new Set(["/", "/login", "/signup"]);

function AppHeader() {
  const pathname = usePathname();
  const currentNav = getNavItemByPath(pathname);
  const { health, appliedJobs } = useJobPilot();

  return (
    <header className="sticky top-0 z-20 flex h-14 w-full min-w-0 shrink-0 items-center justify-between gap-2 overflow-x-clip border-b border-black/[0.08] bg-white/70 px-3 backdrop-blur-[12px] sm:px-4 dark:border-white/[0.09] dark:bg-white/[0.03]">
      <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
        <SidebarTrigger className="-ml-1 shrink-0" />
        <Separator
          orientation="vertical"
          className="mr-1 shrink-0 data-[orientation=vertical]:h-4 sm:mr-2"
        />
        <Breadcrumb className="min-w-0 overflow-hidden">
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

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <Badge
          variant="outline"
          className="hidden gap-1.5 rounded-full border-black/[0.09] bg-white/60 font-normal backdrop-blur-[12px] sm:inline-flex dark:border-white/[0.10] dark:bg-white/[0.04]"
        >
          <span className="size-1.5 rounded-full bg-emerald-500" />
          {health.status === "online" ? "Backend + AI" : "Gemini & Groq Free"}
        </Badge>

        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href="/applied" />}
          className="hidden h-8 rounded-full border border-black/[0.09] bg-white/70 px-3 text-xs font-medium text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-[12px] transition-all duration-200 hover:-translate-y-0.5 hover:border-black/[0.18] hover:bg-white/90 md:inline-flex dark:border-white/[0.10] dark:bg-white/[0.05] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] dark:hover:border-white/[0.20] dark:hover:bg-white/[0.09]"
        >
          <BriefcaseBusiness />
          Applied ({appliedJobs.length})
        </Button>

        <ThemePicker />

        <Button
          size="sm"
          nativeButton={false}
          aria-label="Create Resume"
          render={<Link href="/resume-builder" />}
          className="group relative h-8 overflow-hidden rounded-xl bg-[var(--accent,var(--primary))] px-3 text-xs font-semibold text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_20px_-6px_color-mix(in_srgb,var(--accent,var(--primary))_60%,transparent)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[var(--accent,var(--primary))] hover:shadow-[0_0_28px_-4px_color-mix(in_srgb,var(--accent,var(--primary))_80%,transparent)] sm:px-3.5"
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
      >
        {/* Top-right pre-feathered curved sphere arc */}
        <div
          className="pointer-events-none absolute -top-[280px] -right-[180px] size-[780px] rounded-full sm:size-[920px]"
          style={{
            transform: "translateZ(0)",
            background: [
              "radial-gradient(circle at 46% 52%, color-mix(in srgb, var(--glow-1) 24%, transparent) 0%, color-mix(in srgb, var(--glow-2) 15%, transparent) 36%, color-mix(in srgb, var(--glow-3) 6%, transparent) 60%, transparent 78%)",
              "radial-gradient(circle at 50% 50%, transparent 56%, color-mix(in srgb, var(--glow-1) 20%, transparent) 63%, color-mix(in srgb, var(--glow-2) 11%, transparent) 68%, transparent 76%)",
            ].join(", "),
            maskImage:
              "linear-gradient(225deg, #000 28%, rgba(0, 0, 0, 0.55) 58%, transparent 86%)",
            WebkitMaskImage:
              "linear-gradient(225deg, #000 28%, rgba(0, 0, 0, 0.55) 58%, transparent 86%)",
          }}
        />

        {/* Bottom-left pre-feathered ambient glow */}
        <div
          className="pointer-events-none absolute -bottom-[190px] -left-[120px] h-[620px] w-[780px] rounded-full"
          style={{
            transform: "translateZ(0)",
            background:
              "radial-gradient(ellipse 68% 64% at 36% 60%, color-mix(in srgb, var(--glow-2) 22%, transparent) 0%, color-mix(in srgb, var(--glow-3) 14%, transparent) 34%, color-mix(in srgb, var(--glow-1) 5%, transparent) 60%, transparent 82%)",
          }}
        />

        {/* Soft diagonal wash across side margins */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage: [
              "radial-gradient(66rem 42rem at 82% 18%, color-mix(in srgb, var(--glow-1) 15%, transparent) 0%, color-mix(in srgb, var(--glow-1) 5%, transparent) 42%, transparent 74%)",
              "radial-gradient(58rem 40rem at 52% 48%, color-mix(in srgb, var(--glow-2) 11%, transparent) 0%, color-mix(in srgb, var(--glow-2) 4%, transparent) 44%, transparent 76%)",
              "radial-gradient(64rem 44rem at 18% 86%, color-mix(in srgb, var(--glow-3) 15%, transparent) 0%, color-mix(in srgb, var(--glow-3) 5%, transparent) 42%, transparent 76%)",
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
      </div>
      <AppSidebar />
      <SidebarInset className="relative z-10 bg-transparent md:peer-data-[variant=inset]:shadow-none">
        <AppHeader />
        <div className="mx-auto flex w-full max-w-[1440px] min-w-0 flex-1 flex-col gap-5 overflow-x-clip p-4 sm:p-6">
          {children}
        </div>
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
