"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  Bot,
  BriefcaseBusiness,
  FileText,
  History,
  ScanSearch,
  Search,
  Settings,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";

import { AppSidebar } from "@/components/app-sidebar";
import {
  ProfileDrawer,
  ProfileOnboardingModal,
} from "@/components/profile-drawer";
import { ThemePicker } from "@/components/theme-picker";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { JobPilotProvider, useJobPilot } from "@/lib/job-pilot-store";
import { getNavItemByPath, NAV_ITEMS, type NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const FULL_BLEED_ROUTES = new Set(["/", "/login", "/signup"]);

type SearchSuggestion = {
  id: string;
  group: "Pages" | "Your Workspace" | "Search";
  title: string;
  subtitle: string;
  href: string;
  icon: "bot" | "sparkles" | "file-text" | "user-round" | "briefcase" | "history" | "settings" | "scan-search" | "search";
  action?: "open-profile";
};

const PAGE_KEYWORDS: Record<string, string[]> = {
  "/ai": ["ai", "copilot", "chat", "assistant", "bot", "ask", "help"],
  "/jobs": ["jobs", "find", "search", "openings", "remote", "hiring", "work", "listings"],
  "/resume-builder": ["resume", "cv", "builder", "template", "cover letter", "create", "tailor"],
  "/profile": ["profile", "user", "account", "bio", "skills", "experience", "education", "import"],
  "/applied": ["applied", "applications", "tracker", "pipeline", "status", "saved"],
  "/history": ["history", "past", "runs", "documents", "previous", "logs"],
  "/ats-scanner": ["ats", "scanner", "scan", "keywords", "score", "match"],
  "/settings": ["settings", "theme", "color", "rgb", "dark", "light", "model", "provider", "preferences"],
};

function SuggestionIcon({ icon }: { icon: SearchSuggestion["icon"] }) {
  const cls = "size-4 shrink-0";
  switch (icon) {
    case "bot":
      return <Bot className={cls} />;
    case "sparkles":
      return <Sparkles className={cls} />;
    case "file-text":
      return <FileText className={cls} />;
    case "user-round":
      return <UserRound className={cls} />;
    case "briefcase":
      return <BriefcaseBusiness className={cls} />;
    case "history":
      return <History className={cls} />;
    case "settings":
      return <Settings className={cls} />;
    case "scan-search":
      return <ScanSearch className={cls} />;
    case "search":
      return <Search className={cls} />;
  }
}

function navIconToSuggestionIcon(
  iconName: NavItem["iconName"]
): SearchSuggestion["icon"] {
  if (
    iconName === "bot" ||
    iconName === "sparkles" ||
    iconName === "file-text" ||
    iconName === "user-round" ||
    iconName === "briefcase" ||
    iconName === "history" ||
    iconName === "settings" ||
    iconName === "scan-search"
  ) {
    return iconName;
  }
  return "search";
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function AppHeader({ onOpenProfile }: { onOpenProfile: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const currentNav = getNavItemByPath(pathname);
  const { appliedJobs, history, userProfile, user, settings } = useJobPilot();

  const profileDisplayName =
    userProfile.fullName || user?.name || settings.name || "";
  const profileInitials = getInitials(profileDisplayName);
  const isProfileFilled = Boolean(
    userProfile.fullName.trim() ||
      userProfile.headline.trim() ||
      userProfile.summary.trim() ||
      userProfile.skills.length > 0 ||
      userProfile.experiences.length > 0 ||
      userProfile.rawResumeText.trim()
  );

  const [headerQuery, setHeaderQuery] = React.useState("");
  const [isOpen, setIsOpen] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  const suggestions = React.useMemo<SearchSuggestion[]>(() => {
    const q = headerQuery.trim().toLowerCase();
    const results: SearchSuggestion[] = [];

    // 1. Matching workspace pages
    for (const item of NAV_ITEMS) {
      const keywords = PAGE_KEYWORDS[item.href] ?? [];
      const haystack = `${item.title} ${item.description} ${keywords.join(" ")}`.toLowerCase();
      if (!q || haystack.includes(q)) {
        results.push({
          id: `page-${item.href}`,
          group: "Pages",
          title: item.title,
          subtitle: item.description,
          href: item.href,
          icon: navIconToSuggestionIcon(item.iconName),
        });
      }
    }

    // Include Your Profile drawer shortcut
    const profileKeywords = PAGE_KEYWORDS["/profile"] ?? [];
    const profileTitle = "Your Profile";
    const profileSubtitle =
      "Open slide-over career profile, skills & resume drawer";
    const profileHaystack =
      `${profileTitle} ${profileSubtitle} ${profileKeywords.join(" ")}`.toLowerCase();
    if (!q || profileHaystack.includes(q)) {
      results.push({
        id: "drawer-profile",
        group: "Pages",
        title: profileTitle,
        subtitle: profileSubtitle,
        href: "/profile",
        icon: "user-round",
        action: "open-profile",
      });
    }

    // 2. Matching saved Applied jobs & History runs when user types
    if (q) {
      const matchedApplied = appliedJobs
        .filter((j) =>
          `${j.role} ${j.company} ${j.location ?? ""}`.toLowerCase().includes(q)
        )
        .slice(0, 3);
      for (const job of matchedApplied) {
        results.push({
          id: `applied-${job.id}`,
          group: "Your Workspace",
          title: `${job.role} — ${job.company}`,
          subtitle: `Applied To · ${job.status}`,
          href: "/applied",
          icon: "briefcase",
        });
      }

      const matchedHistory = history
        .filter((h) => `${h.role} ${h.company}`.toLowerCase().includes(q))
        .slice(0, 2);
      for (const run of matchedHistory) {
        results.push({
          id: `history-${run.id}`,
          group: "Your Workspace",
          title: `${run.role} — ${run.company}`,
          subtitle: `Past AI Run · ${run.result.fit_verdict}`,
          href: "/history",
          icon: "history",
        });
      }

      // 3. Direct live job search & AI Copilot jump
      results.push({
        id: "action-search-jobs",
        group: "Search",
        title: `Search live jobs for "${headerQuery.trim()}"`,
        subtitle: "Open Find Jobs filtered by this query",
        href: `/jobs?q=${encodeURIComponent(headerQuery.trim())}`,
        icon: "search",
      });
      results.push({
        id: "action-ask-ai",
        group: "Search",
        title: `Ask AI Copilot about "${headerQuery.trim()}"`,
        subtitle: "Jump to AI Copilot workspace",
        href: "/ai",
        icon: "bot",
      });
    }

    return results;
  }, [appliedJobs, headerQuery, history]);

  const clampedActiveIndex =
    suggestions.length > 0 ? Math.min(activeIndex, suggestions.length - 1) : 0;

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        setIsOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  React.useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [isOpen]);

  const navigateToSuggestion = React.useCallback(
    (item: SearchSuggestion) => {
      setIsOpen(false);
      setHeaderQuery("");
      searchInputRef.current?.blur();
      if (item.action === "open-profile") {
        onOpenProfile();
        return;
      }
      router.push(item.href);
    },
    [onOpenProfile, router]
  );

  const handleHeaderSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = suggestions[clampedActiveIndex];
    if (chosen) {
      navigateToSuggestion(chosen);
      return;
    }
    const cleaned = headerQuery.trim();
    setIsOpen(false);
    router.push(cleaned ? `/jobs?q=${encodeURIComponent(cleaned)}` : "/jobs");
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setIsOpen(false);
      searchInputRef.current?.blur();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIsOpen(true);
      setActiveIndex((prev) =>
        suggestions.length > 0 ? (prev + 1) % suggestions.length : 0
      );
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setIsOpen(true);
      setActiveIndex((prev) =>
        suggestions.length > 0
          ? (prev - 1 + suggestions.length) % suggestions.length
          : 0
      );
    }
  };

  // Group suggestions while keeping flat index for keyboard highlight
  const groupedSuggestions = React.useMemo(() => {
    const groups: Array<{
      label: SearchSuggestion["group"];
      items: Array<{ item: SearchSuggestion; flatIndex: number }>;
    }> = [];
    suggestions.forEach((item, flatIndex) => {
      let existing = groups.find((g) => g.label === item.group);
      if (!existing) {
        existing = { label: item.group, items: [] };
        groups.push(existing);
      }
      existing.items.push({ item, flatIndex });
    });
    return groups;
  }, [suggestions]);

  return (
    <header className="sticky top-0 z-30 grid h-14 w-full min-w-0 shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-black/[0.07] bg-white/95 px-3 sm:grid-cols-[1fr_minmax(0,460px)_1fr] sm:px-5 dark:border-white/[0.08] dark:bg-[#111216]">
      {/* Left: Sidebar trigger + Breadcrumb */}
      <div className="flex min-w-0 items-center gap-2 overflow-x-hidden">
        <SidebarTrigger className="-ml-1 shrink-0" />
        <Separator
          orientation="vertical"
          className="mr-1 shrink-0 data-[orientation=vertical]:h-4 sm:mr-2"
        />
        <Breadcrumb className="min-w-0 overflow-x-hidden">
          <BreadcrumbList className="flex-nowrap">
            <BreadcrumbItem className="hidden shrink-0 md:inline-flex">
              <BreadcrumbLink render={<Link href="/" />}>
                Job Pilot
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator className="hidden shrink-0 md:inline-flex" />
            <BreadcrumbItem className="min-w-0">
              <BreadcrumbPage className="truncate font-medium">
                {currentNav.title}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Center: Universal Spotlight Command Search */}
      <div ref={containerRef} className="relative mx-auto w-full max-w-[460px]">
        <form
          onSubmit={handleHeaderSearch}
          role="search"
          className="group relative flex h-9 w-full items-center rounded-full border border-black/[0.09] bg-black/[0.03] px-3.5 transition-[border-color,background-color,box-shadow] duration-150 hover:border-black/[0.16] hover:bg-black/[0.045] focus-within:border-[var(--accent,var(--primary))]/55 focus-within:bg-white focus-within:ring-2 focus-within:ring-[var(--accent,var(--primary))]/15 dark:border-white/[0.10] dark:bg-[#171922] dark:hover:border-white/[0.18] dark:hover:bg-[#1c1f2b] dark:focus-within:border-[var(--accent,var(--primary))]/60 dark:focus-within:bg-[#191d28]"
        >
          <Search className="mr-2 size-3.5 shrink-0 text-muted-foreground transition-colors group-focus-within:text-[var(--accent,var(--primary))]" />
          <input
            ref={searchInputRef}
            type="text"
            value={headerQuery}
            onFocus={() => setIsOpen(true)}
            onChange={(e) => {
              setHeaderQuery(e.target.value);
              setActiveIndex(0);
              setIsOpen(true);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Search pages, jobs, profile, or settings..."
            aria-label="Search workspace and jobs"
            role="combobox"
            aria-controls="header-search-listbox"
            aria-expanded={isOpen}
            aria-autocomplete="list"
            className="h-full w-full min-w-0 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground/80 sm:text-[13px]"
          />
          {headerQuery ? (
            <button
              type="button"
              onClick={() => {
                setHeaderQuery("");
                setActiveIndex(0);
                searchInputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="ml-1.5 flex size-5 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-black/[0.07] hover:text-foreground dark:hover:bg-white/[0.10]"
            >
              <X className="size-3" />
            </button>
          ) : (
            <kbd className="pointer-events-none ml-2 hidden shrink-0 items-center rounded-md border border-black/[0.08] bg-white/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground sm:inline-flex dark:border-white/[0.10] dark:bg-white/[0.05]">
              Ctrl K
            </kbd>
          )}
        </form>

        {/* Live Suggestions Dropdown */}
        {isOpen && suggestions.length > 0 && (
          <div
            id="header-search-listbox"
            role="listbox"
            className="absolute top-full right-0 left-0 z-50 mt-2 max-h-[380px] overflow-y-auto overscroll-contain rounded-2xl border border-black/[0.09] bg-white p-1.5 shadow-[0_20px_50px_-14px_rgba(15,23,42,0.20)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden dark:border-white/[0.10] dark:bg-[#14161f] dark:shadow-[0_24px_64px_-16px_rgba(0,0,0,0.85)]"
          >
            {groupedSuggestions.map((group) => (
              <div key={group.label} className="mb-1 last:mb-0">
                <div className="px-2.5 pt-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/75">
                  {group.label}
                </div>
                {group.items.map(({ item, flatIndex }) => {
                  const isActive = flatIndex === clampedActiveIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onMouseEnter={() => setActiveIndex(flatIndex)}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        navigateToSuggestion(item);
                      }}
                      className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors ${
                        isActive
                          ? "bg-black/[0.05] text-foreground dark:bg-white/[0.08]"
                          : "text-foreground/85 hover:bg-black/[0.035] dark:hover:bg-white/[0.05]"
                      }`}
                    >
                      <span
                        className={`flex size-8 shrink-0 items-center justify-center rounded-lg border ${
                          isActive
                            ? "border-[var(--accent,var(--primary))]/35 bg-[var(--accent,var(--primary))]/12 text-[var(--accent,var(--primary))]"
                            : "border-black/[0.07] bg-black/[0.025] text-muted-foreground dark:border-white/[0.08] dark:bg-[#1a1d27]"
                        }`}
                      >
                        <SuggestionIcon icon={item.icon} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold sm:text-[13px]">
                          {item.title}
                        </div>
                        <div className="truncate text-[11px] text-muted-foreground">
                          {item.subtitle}
                        </div>
                      </div>
                      {isActive && (
                        <ArrowRight className="size-3.5 shrink-0 text-[var(--accent,var(--primary))]" />
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
            <div className="mt-1 flex items-center justify-between border-t border-black/[0.06] px-2.5 pt-1.5 pb-1 text-[10px] text-muted-foreground dark:border-white/[0.07]">
              <span>↑↓ to navigate · ↵ to open</span>
              <span>Esc to close</span>
            </div>
          </div>
        )}
      </div>

      {/* Right: Theme Picker & Profile Avatar */}
      <div className="flex shrink-0 items-center gap-2 justify-self-end">
        <ThemePicker />
        <button
          type="button"
          onClick={onOpenProfile}
          title="Your Profile"
          aria-label="Open User Profile"
          className="relative flex size-9 cursor-pointer items-center justify-center rounded-full border border-black/[0.09] bg-black/[0.03] text-xs font-semibold tracking-tight text-foreground transition-[border-color,background-color,color,box-shadow] duration-150 hover:border-[var(--accent,var(--primary))]/55 hover:bg-black/[0.055] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent,var(--primary))]/30 dark:border-white/[0.10] dark:bg-[#171922] dark:hover:border-[var(--accent,var(--primary))]/55 dark:hover:bg-[#1c1f2b]"
        >
          {profileInitials ? (
            <span>{profileInitials}</span>
          ) : (
            <UserRound className="size-4" />
          )}
          {!isProfileFilled && (
            <span
              aria-hidden="true"
              className="absolute top-0.5 right-0.5 size-2 rounded-full bg-[var(--accent,var(--primary))] ring-2 ring-white dark:ring-[#111216]"
            />
          )}
        </button>
      </div>
    </header>
  );
}

function ShellLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isFullBleed = FULL_BLEED_ROUTES.has(pathname);
  const isEdgeToEdgeWorkspace =
    pathname === "/ai" || pathname.startsWith("/ai/");
  const [profileDrawerOpen, setProfileDrawerOpen] = React.useState(false);

  React.useEffect(() => {
    const handleOpenProfileDrawer = () => setProfileDrawerOpen(true);
    window.addEventListener(
      "job-pilot:open-profile-drawer",
      handleOpenProfileDrawer
    );
    return () => {
      window.removeEventListener(
        "job-pilot:open-profile-drawer",
        handleOpenProfileDrawer
      );
    };
  }, []);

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
        <AppHeader onOpenProfile={() => setProfileDrawerOpen(true)} />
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
      <ProfileDrawer
        open={profileDrawerOpen}
        onOpenChange={setProfileDrawerOpen}
      />
      <ProfileOnboardingModal
        onOpenDrawer={() => setProfileDrawerOpen(true)}
      />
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
