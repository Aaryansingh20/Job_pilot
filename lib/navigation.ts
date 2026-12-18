import type { AppIconName } from "@/components/app-icon";

export type NavItem = {
  title: string;
  href: string;
  description: string;
  iconName: AppIconName;
  group: "workspace" | "tools";
};

export const NAV_ITEMS: NavItem[] = [
  {
    title: "AI Copilot",
    href: "/ai",
    description: "Ask AI to find jobs, fill your profile, prep interviews & tailor resumes",
    iconName: "robot",
    group: "workspace",
  },
  {
    title: "Find Jobs",
    href: "/jobs",
    description: "Search live jobs, upload PDF resume, score fit & tailor",
    iconName: "search",
    group: "workspace",
  },
  {
    title: "Resume Builder",
    href: "/resume-builder",
    description: "Create a job-specific ATS resume & cover letter",
    iconName: "resume",
    group: "workspace",
  },
  // Profile is now accessed via the top-right profile icon & right-side slide-over drawer; keep app/profile/page.tsx intact.
  // {
  //   title: "User Profile",
  //   href: "/profile",
  //   description: "Import resume details & manage your editable career profile",
  //   iconName: "user",
  //   group: "workspace",
  // },
  {
    title: "Applied To",
    href: "/applied",
    description: "Track applications, status & saved tailored documents",
    iconName: "applied",
    group: "workspace",
  },
  {
    title: "History",
    href: "/history",
    description: "Browse past AI runs and ingested documents",
    iconName: "history",
    group: "workspace",
  },
  {
    title: "Settings",
    href: "/settings",
    description: "Configure Gemini/Groq models, theme presets & display",
    iconName: "settings",
    group: "workspace",
  },
  {
    title: "Interview Prep",
    href: "/interview-prep",
    description: "Practice STAR behavioral, technical & system design prompts",
    iconName: "interview",
    group: "tools",
  },
  {
    title: "ATS Scanner",
    href: "/ats-scanner",
    description: "Inspect resume keyword coverage against job specs",
    iconName: "scanner",
    group: "tools",
  },
  // Hidden from sidebar navigation for now; keep app/salary-insights/page.tsx for future use.
  // {
  //   title: "Salary Insights",
  //   href: "/salary-insights",
  //   description: "Total compensation calculator & offer checklist",
  //   iconName: "salary",
  //   group: "tools",
  // },
];

function findNavItemByHref(href: string): NavItem {
  return NAV_ITEMS.find((item) => item.href === href) ?? NAV_ITEMS[0];
}

export function getNavItemByPath(pathname: string): NavItem {
  if (pathname === "/ai" || pathname.startsWith("/ai/")) {
    return findNavItemByHref("/ai");
  }
  if (pathname === "/profile" || pathname.startsWith("/profile/")) {
    return {
      title: "User Profile",
      href: "/profile",
      description: "Import resume details & manage your editable career profile",
      iconName: "user",
      group: "workspace",
    };
  }
  if (pathname === "/main" || pathname === "/jobs" || pathname.startsWith("/jobs/")) {
    return findNavItemByHref("/jobs");
  }
  if (pathname === "/generator") {
    return findNavItemByHref("/resume-builder");
  }
  if (pathname === "/job-tracker") {
    return findNavItemByHref("/applied");
  }
  if (
    pathname === "/salary-insights" ||
    pathname.startsWith("/salary-insights/")
  ) {
    return {
      title: "Salary Insights",
      href: "/salary-insights",
      description: "Total compensation calculator & offer checklist",
      iconName: "salary",
      group: "tools",
    };
  }
  return (
    NAV_ITEMS.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
    ) ?? NAV_ITEMS[0]
  );
}
