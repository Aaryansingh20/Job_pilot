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
    <header className="sticky top-0 z-20 flex h-14 w-full min-w-0 shrink-0 items-center justify-between gap-2 overflow-x-clip border-b bg-background/85 px-3 backdrop-blur-md sm:px-4">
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
          className="hidden gap-1.5 font-normal sm:inline-flex"
        >
          <span className="size-1.5 rounded-full bg-emerald-500" />
          {health.status === "online" ? "Backend + AI" : "Gemini & Groq Free"}
        </Badge>

        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href="/applied" />}
          className="hidden md:inline-flex"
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
        >
          <Sparkles />
          <span className="hidden sm:inline">Create Resume</span>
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
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <AppHeader />
        <div className="flex min-w-0 flex-1 flex-col gap-5 overflow-x-clip p-4 sm:p-6">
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
