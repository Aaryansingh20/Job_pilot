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
    <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between gap-2 border-b bg-background/85 px-4 backdrop-blur-md">
      <div className="flex items-center gap-2">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="mr-2 data-[orientation=vertical]:h-4"
        />
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem className="hidden sm:inline-flex">
              <BreadcrumbLink render={<Link href="/" />}>
                Job Pilot
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator className="hidden sm:inline-flex" />
            <BreadcrumbItem>
              <BreadcrumbPage className="font-medium">
                {currentNav.title}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <div className="flex items-center gap-2">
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

        <Button size="sm" nativeButton={false} render={<Link href="/resume-builder" />}>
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
      <div className="min-h-screen bg-background text-foreground">
        {children}
      </div>
    );
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <AppHeader />
        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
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
