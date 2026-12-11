export type NavItem = {
  title: string;
  href: string;
  description: string;
  iconName:
    | "bot"
    | "user-round"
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
    title: "AI Copilot",
    href: "/ai",
    description: "Ask AI to find jobs, fill your profile, prep interviews & tailor resumes",
    iconName: "bot",
    group: "workspace",
  },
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
  // Profile is now accessed via the top-right profile icon & right-side slide-over drawer; keep app/profile/page.tsx intact.
  // {
  //   title: "User Profile",
  //   href: "/profile",
  //   description: "Import resume details & manage your editable career profile",
  //   iconName: "user-round",
  //   group: "workspace",
  // },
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
  // Hidden from sidebar navigation for this version; keep app/interview-prep/page.tsx for future use.
  // {
  //   title: "Interview Prep",
  //   href: "/interview-prep",
  //   description: "Practice STAR behavioral, technical & system design prompts",
  //   iconName: "message-square-quote",
  //   group: "tools",
  // },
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
      iconName: "user-round",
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
  return (
    NAV_ITEMS.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
    ) ?? NAV_ITEMS[0]
  );
}
