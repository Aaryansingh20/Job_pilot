export type NavItem = {
  title: string;
  href: string;
  description: string;
  iconName:
    | "sparkles"
    | "file-text"
    | "briefcase"
    | "history"
    | "settings"
    | "message-square-quote"
    | "scan-search"
    | "badge-dollar-sign";
  group: "workspace" | "tools";
};

export const NAV_ITEMS: NavItem[] = [
  {
    title: "Find Jobs",
    href: "/jobs",
    description: "Search live jobs, upload PDF resume, score fit & tailor",
    iconName: "sparkles",
    group: "workspace",
  },
  {
    title: "Resume Builder",
    href: "/resume-builder",
    description: "Create a job-specific ATS resume & cover letter",
    iconName: "file-text",
    group: "workspace",
  },
  {
    title: "Applied To",
    href: "/applied",
    description: "Track applications, status & saved tailored documents",
    iconName: "briefcase",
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
    description: "Configure Gemini/Groq model, theme & base resume",
    iconName: "settings",
    group: "workspace",
  },
  {
    title: "Interview Prep",
    href: "/interview-prep",
    description: "Practice STAR behavioral, technical & system design prompts",
    iconName: "message-square-quote",
    group: "tools",
  },
  {
    title: "ATS Scanner",
    href: "/ats-scanner",
    description: "Inspect resume keyword coverage against job specs",
    iconName: "scan-search",
    group: "tools",
  },
  // Hidden from sidebar navigation for now; keep app/salary-insights/page.tsx for future use.
  // {
  //   title: "Salary Insights",
  //   href: "/salary-insights",
  //   description: "Total compensation calculator & offer checklist",
  //   iconName: "badge-dollar-sign",
  //   group: "tools",
  // },
];

export function getNavItemByPath(pathname: string): NavItem {
  if (pathname === "/main" || pathname === "/jobs" || pathname.startsWith("/jobs/")) {
    return NAV_ITEMS[0];
  }
  if (pathname === "/generator") {
    return NAV_ITEMS[1];
  }
  if (pathname === "/job-tracker") {
    return NAV_ITEMS[2];
  }
  return (
    NAV_ITEMS.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
    ) ?? NAV_ITEMS[0]
  );
}
