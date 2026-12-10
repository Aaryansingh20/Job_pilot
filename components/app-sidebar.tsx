"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BadgeDollarSign,
  Bot,
  BriefcaseBusiness,
  Compass,
  FileText,
  History,
  LogIn,
  MessageSquareQuote,
  ScanSearch,
  Settings,
  Sparkles,
  UserRound,
} from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import { useJobPilot } from "@/lib/job-pilot-store";
import { NAV_ITEMS, type NavItem } from "@/lib/navigation";

function NavIcon({ iconName }: { iconName: NavItem["iconName"] }) {
  switch (iconName) {
    case "bot":
      return <Bot />;
    case "user-round":
      return <UserRound />;
    case "sparkles":
      return <Sparkles />;
    case "file-text":
      return <FileText />;
    case "briefcase":
      return <BriefcaseBusiness />;
    case "history":
      return <History />;
    case "settings":
      return <Settings />;
    case "message-square-quote":
      return <MessageSquareQuote />;
    case "scan-search":
      return <ScanSearch />;
    case "badge-dollar-sign":
      return <BadgeDollarSign />;
  }
}

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function AppSidebar() {
  const pathname = usePathname();
  const { settings, userProfile, history, appliedJobs, health, workspaceDraft, user } =
    useJobPilot();

  const workspaceItems = NAV_ITEMS.filter((item) => item.group === "workspace");
  const toolItems = NAV_ITEMS.filter((item) => item.group === "tools");

  const isRouteActive = (href: string) => {
    if (href === "/jobs") {
      return pathname === "/jobs" || pathname.startsWith("/jobs/") || pathname === "/main";
    }
    if (href === "/resume-builder" && pathname === "/generator") {
      return true;
    }
    if (href === "/applied" && pathname === "/job-tracker") {
      return true;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const getBadgeCount = (href: string) => {
    if (href === "/applied") return appliedJobs.length;
    if (href === "/history") return history.length;
    return null;
  };

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="Job Pilot — Landing Page"
              render={<Link href="/" />}
            >
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary/70 text-primary-foreground shadow-sm">
                <Compass className="size-4" />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold tracking-tight">
                  Job Pilot
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  AI Career Platform
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>

        <div className="px-2 pt-1 group-data-[collapsible=icon]:hidden">
          <div className="flex items-center justify-between gap-2 rounded-lg border bg-background/70 px-2.5 py-1.5 text-xs">
            <span className="flex items-center gap-1.5 font-medium capitalize">
              <span
                className={
                  health.status === "online"
                    ? "size-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]"
                    : "size-2 rounded-full bg-emerald-500"
                }
              />
              {workspaceDraft.provider}
            </span>
            <span className="truncate font-mono text-[10px] text-muted-foreground">
              {workspaceDraft.geminiModel}
            </span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarSeparator className="mx-2 w-auto group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:w-6" />

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {workspaceItems.map((item) => {
                const badgeCount = getBadgeCount(item.href);
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      render={<Link href={item.href} />}
                      isActive={isRouteActive(item.href)}
                      tooltip={item.title}
                    >
                      <NavIcon iconName={item.iconName} />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                    {badgeCount !== null && badgeCount > 0 && (
                      <SidebarMenuBadge>{badgeCount}</SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Career Tools</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {toolItems.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    render={<Link href={item.href} />}
                    isActive={isRouteActive(item.href)}
                    tooltip={item.title}
                  >
                    <NavIcon iconName={item.iconName} />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarSeparator className="mx-2 w-auto group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:w-6" />

      <SidebarFooter>
        <SidebarMenu>
          {user ? (
            <SidebarMenuItem>
              <SidebarMenuButton
                size="lg"
                tooltip={`${userProfile.fullName || user.name} · Profile`}
                render={<Link href="/profile" />}
                isActive={isRouteActive("/profile")}
                className="rounded-xl border border-black/[0.08] bg-white/65 transition-colors hover:border-primary/30 dark:border-white/[0.08] dark:bg-white/[0.04] group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent"
              >
                <Avatar className="size-8 shrink-0 rounded-lg">
                  <AvatarFallback className="rounded-lg bg-primary/15 text-primary font-semibold">
                    {getInitials(userProfile.fullName || user.name) || "JP"}
                  </AvatarFallback>
                </Avatar>
                <div className="grid min-w-0 flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
                  <span className="truncate font-medium">
                    {userProfile.fullName || user.name}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {userProfile.targetRole || user.target_role || user.email}
                  </span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ) : (
            <SidebarMenuItem>
              <SidebarMenuButton
                size="lg"
                tooltip="Sign In / Create Account"
                render={<Link href="/login" />}
                isActive={pathname === "/login" || pathname === "/signup"}
                className="rounded-xl border border-black/[0.08] bg-white/75 transition-colors hover:border-primary/30 dark:border-white/[0.09] dark:bg-white/[0.04] group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent"
              >
                <div className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg border bg-primary/10 text-primary">
                  <LogIn className="size-4" />
                </div>
                <div className="grid min-w-0 flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
                  <span className="truncate font-semibold tracking-tight">
                    Sign In / Account
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {userProfile.fullName || settings.name
                      ? `${userProfile.fullName || settings.name} (Guest)`
                      : "Sync saved jobs & runs"}
                  </span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
