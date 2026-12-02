import type { JobListing } from "@/types/job-pilot";

function buildFullDescription(job: Omit<JobListing, "fullDescription">): string {
  return [
    `${job.title} — ${job.company} (${job.location} · ${job.workMode})`,
    `Compensation: ${job.salaryRange} · Experience: ${job.experienceLevel} · Team: ${job.team}`,
    "",
    "About the Role:",
    job.summary,
    "",
    "Highlights:",
    ...job.highlights.map((h) => `• ${h.label}: ${h.value}`),
    "",
    "Key Responsibilities:",
    ...job.responsibilities.map((r) => `• ${r}`),
    "",
    "Requirements:",
    ...job.requirements.map((r) => `• ${r}`),
    "",
    "Benefits & Perks:",
    ...job.benefits.map((b) => `• ${b}`),
    "",
    `Tech & Skills: ${job.tags.join(", ")}`,
  ].join("\n");
}

function makeJob(data: Omit<JobListing, "fullDescription">): JobListing {
  return {
    ...data,
    fullDescription: buildFullDescription(data),
  };
}

export const LATEST_JOBS_CATALOG: JobListing[] = [
  makeJob({
    id: "job-fe-1",
    title: "Senior Frontend Engineer (Next.js & React)",
    company: "Northstar Labs",
    companyInitials: "NL",
    accentColor: "from-indigo-500 to-blue-600",
    location: "Remote · Global",
    workMode: "Remote",
    employmentType: "Full-time",
    experienceLevel: "4+ yrs",
    team: "Core Product UI",
    salaryRange: "$155k – $195k",
    postedAgo: "18m ago",
    source: "Greenhouse",
    sourceUrl: "https://remotive.com/remote-jobs?search=Senior%20Frontend%20Engineer",
    tags: ["React", "Next.js", "TypeScript", "Tailwind CSS", "Accessibility"],
    summary:
      "Own our customer-facing workspace built with Next.js App Router, React 19, and Tailwind CSS. You will partner closely with product design to ship keyboard-first workflows, smooth micro-interactions, and sub-100ms client transitions.",
    highlights: [
      { label: "Compensation", value: "$155k – $195k + Equity" },
      { label: "Work Setup", value: "100% Remote (Async-friendly)" },
      { label: "Experience", value: "4+ years Frontend / React" },
      { label: "Team", value: "Core Product UI (8 engineers)" },
    ],
    responsibilities: [
      "Architect reusable UI components and accessible state primitives using React, TypeScript, and Tailwind CSS.",
      "Optimize Core Web Vitals, bundle splitting, and streaming Server Component payloads.",
      "Collaborate directly with designers from early Figma explorations through production rollout.",
      "Write end-to-end tests and maintain high visual and code quality bars.",
    ],
    requirements: [
      "4+ years building complex single-page or server-rendered apps in React and TypeScript.",
      "Strong fluency with Next.js App Router, modern CSS, and responsive layouts.",
      "Deep attention to UI polish, keyboard accessibility, and performance profiling.",
      "Clear written communication and comfort owning features end-to-end.",
    ],
    benefits: [
      "Comprehensive health, dental, and vision coverage",
      "$2,000 home office & hardware stipend",
      "Flexible PTO and annual team offsite",
    ],
  }),
  makeJob({
    id: "job-fe-2",
    title: "Frontend UI Engineer",
    company: "Looma Studio",
    companyInitials: "LS",
    accentColor: "from-sky-500 to-cyan-600",
    location: "San Francisco, CA",
    workMode: "Hybrid",
    employmentType: "Full-time",
    experienceLevel: "2–4 yrs",
    team: "Design Systems",
    salaryRange: "$135k – $165k",
    postedAgo: "1h ago",
    source: "Lever",
    sourceUrl: "https://www.linkedin.com/jobs/search/?keywords=Frontend%20UI%20Engineer",
    tags: ["React", "TypeScript", "Design Systems", "CSS", "Figma"],
    summary:
      "Join Looma's Design Systems team to build crisp, composable UI building blocks used across every product surface. Ideal for engineers who care deeply about typography, motion, and developer ergonomics.",
    highlights: [
      { label: "Compensation", value: "$135k – $165k + Bonus" },
      { label: "Work Setup", value: "Hybrid (3 days in SF)" },
      { label: "Experience", value: "2–4 years UI Engineering" },
      { label: "Team", value: "Design Systems" },
    ],
    responsibilities: [
      "Maintain and expand our accessible component library and token system.",
      "Partner with product squads to eliminate UI friction and unify interaction patterns.",
      "Implement smooth transitions, focus management, and keyboard shortcuts.",
      "Document component APIs and interactive guidelines for engineers.",
    ],
    requirements: [
      "Strong proficiency in React, TypeScript, and modern CSS architecture.",
      "Experience building accessible components (ARIA, focus traps, screen readers).",
      "Eye for spacing, hierarchy, color contrast, and visual consistency.",
    ],
    benefits: [
      "Catered lunches & commuter stipend",
      "Annual learning & conference budget",
      "401(k) matching & wellness allowance",
    ],
  }),
  makeJob({
    id: "job-fs-1",
    title: "Full-Stack Product Engineer",
    company: "PulseGrid",
    companyInitials: "PG",
    accentColor: "from-emerald-500 to-teal-600",
    location: "Remote · US/EU",
    workMode: "Remote",
    employmentType: "Full-time",
    experienceLevel: "3–6 yrs",
    team: "Growth & Workflows",
    salaryRange: "$150k – $190k",
    postedAgo: "2h ago",
    source: "Wellfound",
    sourceUrl: "https://remotive.com/remote-jobs?search=Full-Stack%20Product%20Engineer",
    tags: ["Next.js", "TypeScript", "Node.js", "PostgreSQL", "REST APIs"],
    summary:
      "Ship end-to-end product features spanning polished React UIs, resilient API endpoints, and PostgreSQL data models. You will work directly with founders and customers to turn feedback into shipped value fast.",
    highlights: [
      { label: "Compensation", value: "$150k – $190k + 0.2% Equity" },
      { label: "Work Setup", value: "Remote (4h overlap with EST)" },
      { label: "Experience", value: "3–6 years Full-Stack" },
      { label: "Team", value: "Growth & Workflows" },
    ],
    responsibilities: [
      "Build full-stack features across Next.js frontend and TypeScript/Node backend services.",
      "Design clean PostgreSQL schemas, queries, and background job pipelines.",
      "Instrument analytics and error monitoring to validate feature impact.",
      "Participate in rapid weekly release cycles and code reviews.",
    ],
    requirements: [
      "Hands-on experience with TypeScript across both frontend (React) and backend (Node.js).",
      "Solid understanding of relational databases (PostgreSQL) and API design.",
      "Bias toward shipping pragmatic, well-tested solutions.",
    ],
    benefits: [
      "Remote-first culture with quarterly retreats",
      "Full medical/dental insurance",
      "Generous equity upside",
    ],
  }),
  makeJob({
    id: "job-ai-1",
    title: "AI Application Engineer",
    company: "Veloce AI",
    companyInitials: "VA",
    accentColor: "from-violet-500 to-purple-600",
    location: "Remote · Global",
    workMode: "Remote",
    employmentType: "Full-time",
    experienceLevel: "3+ yrs",
    team: "Applied AI",
    salaryRange: "$170k – $220k",
    postedAgo: "3h ago",
    source: "Ashby",
    sourceUrl: "https://www.arbeitnow.com/jobs?search=AI%20Application%20Engineer",
    tags: ["TypeScript", "Python", "LLMs", "Gemini", "Prompt Engineering"],
    summary:
      "Build production AI copilots, structured extraction pipelines, and streaming chat interfaces. You will bridge modern LLM APIs (Gemini, OpenRouter, Groq) with fast, trustworthy user experiences.",
    highlights: [
      { label: "Compensation", value: "$170k – $220k + Equity" },
      { label: "Work Setup", value: "100% Remote" },
      { label: "Experience", value: "3+ years Software + AI" },
      { label: "Team", value: "Applied AI" },
    ],
    responsibilities: [
      "Design multi-provider LLM orchestration layers with strict JSON grounding and fallback routing.",
      "Build multimodal document parsing pipelines (PDFs, images, structured forms).",
      "Create evaluation harnesses to measure accuracy, latency, and hallucination rates.",
      "Craft responsive streaming UIs that make AI outputs transparent and editable.",
    ],
    requirements: [
      "Strong TypeScript or Python engineering background with production API experience.",
      "Hands-on experience integrating LLM SDKs, structured outputs, and evals.",
      "Understanding of prompt injection defenses and grounding patterns.",
    ],
    benefits: [
      "Unlimited AI API & compute credits",
      "Flexible hours & 4 weeks paid vacation",
      "Health & wellness stipend",
    ],
  }),
  makeJob({
    id: "job-be-1",
    title: "Senior Rust Backend Engineer",
    company: "VectorCore",
    companyInitials: "VC",
    accentColor: "from-amber-500 to-orange-600",
    location: "New York, NY / Remote",
    workMode: "Hybrid",
    employmentType: "Full-time",
    experienceLevel: "4+ yrs",
    team: "Platform Infrastructure",
    salaryRange: "$175k – $225k",
    postedAgo: "4h ago",
    source: "Greenhouse",
    sourceUrl: "https://remotive.com/remote-jobs?search=Rust%20Backend%20Engineer",
    tags: ["Rust", "Axum", "Tokio", "PostgreSQL", "Distributed Systems"],
    summary:
      "Architect ultra-low-latency ingestion and API services in Rust (Axum & Tokio). You will power real-time scraping, document processing, and high-concurrency backend APIs.",
    highlights: [
      { label: "Compensation", value: "$175k – $225k" },
      { label: "Work Setup", value: "Hybrid or US Remote" },
      { label: "Experience", value: "4+ years Systems / Backend" },
      { label: "Team", value: "Platform Infrastructure" },
    ],
    responsibilities: [
      "Build high-throughput HTTP/async services using Rust, Axum, and Tokio.",
      "Optimize database queries, caching layers, and concurrent worker queues.",
      "Implement strict media validation, observability, and zero-downtime deploys.",
    ],
    requirements: [
      "Production experience with Rust (async/await, Tokio) or modern systems languages.",
      "Strong grasp of HTTP APIs, concurrency, and PostgreSQL performance tuning.",
      "Experience operating reliable cloud services with structured logging and metrics.",
    ],
    benefits: [
      "Top-of-market cash compensation",
      "401(k) 4% match",
      "Annual tech & conference budget",
    ],
  }),
  makeJob({
    id: "job-des-1",
    title: "Senior Product Designer",
    company: "CanvasFlow",
    companyInitials: "CF",
    accentColor: "from-rose-500 to-pink-600",
    location: "Remote · US/CA",
    workMode: "Remote",
    employmentType: "Full-time",
    experienceLevel: "4+ yrs",
    team: "Product Design",
    salaryRange: "$145k – $185k",
    postedAgo: "5h ago",
    source: "Wellfound",
    sourceUrl: "https://remotive.com/remote-jobs?search=Senior%20Product%20Designer",
    tags: ["Figma", "Product Design", "Design Systems", "UX Research", "Prototyping"],
    summary:
      "Shape intuitive workflows for job seekers and AI productivity tools. Own user journeys from discovery interviews and wireframes to polished interactive Figma prototypes.",
    highlights: [
      { label: "Compensation", value: "$145k – $185k" },
      { label: "Work Setup", value: "Remote" },
      { label: "Experience", value: "4+ years Product Design" },
      { label: "Team", value: "Product Design" },
    ],
    responsibilities: [
      "Design end-to-end SaaS workflows with clean hierarchy and minimal cognitive load.",
      "Build interactive prototypes and partner closely with frontend engineers.",
      "Maintain and evolve our Figma component library and visual language.",
    ],
    requirements: [
      "Portfolio demonstrating shipped B2B or productivity web applications.",
      "Mastery of Figma, interaction design, and design systems.",
      "Strong systems thinking and comfort simplifying complex AI flows.",
    ],
    benefits: [
      "Design hardware & software allowance",
      "100% remote flexibility",
      "Health, dental, and vision",
    ],
  }),
  makeJob({
    id: "job-data-1",
    title: "Data & Analytics Engineer",
    company: "MetricWave",
    companyInitials: "MW",
    accentColor: "from-teal-500 to-emerald-600",
    location: "Austin, TX",
    workMode: "On-site",
    employmentType: "Full-time",
    experienceLevel: "2–5 yrs",
    team: "Data Platform",
    salaryRange: "$130k – $165k",
    postedAgo: "6h ago",
    source: "LinkedIn",
    sourceUrl: "https://www.linkedin.com/jobs/search/?keywords=Data%20Analytics%20Engineer",
    tags: ["SQL", "Python", "dbt", "PostgreSQL", "Data Modeling"],
    summary:
      "Transform raw product and application funnel events into reliable analytics models, dashboards, and hiring insights.",
    highlights: [
      { label: "Compensation", value: "$130k – $165k" },
      { label: "Work Setup", value: "On-site (Austin, TX)" },
      { label: "Experience", value: "2–5 years Data / Analytics" },
      { label: "Team", value: "Data Platform" },
    ],
    responsibilities: [
      "Build clean, tested SQL and dbt transformation models across event pipelines.",
      "Partner with product and growth teams to define retention and conversion KPIs.",
      "Automate Python ingestion scripts and data quality checks.",
    ],
    requirements: [
      "Expert SQL and strong Python scripting skills.",
      "Experience with dbt, modern warehouses, and BI dashboards.",
      "Strong analytical rigor and stakeholder communication.",
    ],
    benefits: [
      "Relocation assistance available",
      "Annual performance bonus",
      "Full benefits package",
    ],
  }),
  makeJob({
    id: "job-devops-1",
    title: "Cloud Platform & DevOps Engineer",
    company: "Arcadia Cloud",
    companyInitials: "AC",
    accentColor: "from-slate-600 to-zinc-800",
    location: "Remote · US/EU",
    workMode: "Remote",
    employmentType: "Full-time",
    experienceLevel: "3+ yrs",
    team: "Cloud Reliability",
    salaryRange: "$155k – $200k",
    postedAgo: "1d ago",
    source: "Ashby",
    sourceUrl: "https://www.arbeitnow.com/jobs?search=DevOps%20Engineer",
    tags: ["Docker", "Kubernetes", "CI/CD", "AWS", "Terraform"],
    summary:
      "Automate CI/CD pipelines, container orchestration, and observability infrastructure powering fast developer deployments.",
    highlights: [
      { label: "Compensation", value: "$155k – $200k" },
      { label: "Work Setup", value: "100% Remote" },
      { label: "Experience", value: "3+ years DevOps / SRE" },
      { label: "Team", value: "Cloud Reliability" },
    ],
    responsibilities: [
      "Manage Kubernetes clusters, Terraform IaC modules, and GitHub Actions workflows.",
      "Improve deployment speed, zero-downtime rollouts, and secret management.",
      "Build unified telemetry with Prometheus, Grafana, and OpenTelemetry.",
    ],
    requirements: [
      "Solid experience with Docker, Kubernetes, Terraform, and AWS or GCP.",
      "Strong scripting skills in Bash, Python, or Go.",
      "Calm incident-response mindset and automation-first habits.",
    ],
    benefits: [
      "On-call compensation & wellness stipend",
      "Home office setup budget",
      "Flexible PTO",
    ],
  }),
];

function toTitleCase(input: string) {
  return input
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function buildDynamicFallbackJobs(query: string): JobListing[] {
  const titleBase = toTitleCase(query);
  const tagGuess = query
    .split(/[\s,/]+/)
    .filter((w) => w.length > 1)
    .map(toTitleCase)
    .slice(0, 3);
  const tags =
    tagGuess.length > 0
      ? [...tagGuess, "Problem Solving", "Collaboration"]
      : ["Engineering", "Communication", "Ownership"];

  return [
    makeJob({
      id: `dyn-1-${query.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      title: `Senior ${titleBase}`,
      company: "Horizon Works",
      companyInitials: "HW",
      accentColor: "from-indigo-500 to-violet-600",
      location: "Remote · Global",
      workMode: "Remote",
      employmentType: "Full-time",
      experienceLevel: "3–5 yrs",
      team: "Core Product",
      salaryRange: "$145k – $185k",
      postedAgo: "35m ago",
      source: "Remotive",
      sourceUrl: `https://remotive.com/remote-jobs?search=${encodeURIComponent(query.trim() || "Software Engineer")}`,
      tags,
      summary: `Horizon Works is looking for a Senior ${titleBase} to lead key initiatives, collaborate across product teams, and deliver reliable outcomes.`,
      highlights: [
        { label: "Compensation", value: "$145k – $185k" },
        { label: "Work Setup", value: "100% Remote" },
        { label: "Experience", value: "3–5 years" },
        { label: "Team", value: "Core Product" },
      ],
      responsibilities: [
        `Own end-to-end delivery for core ${titleBase} projects.`,
        "Collaborate with cross-functional leads to scope and ship high-impact milestones.",
        "Establish best practices, documentation, and measurable quality standards.",
      ],
      requirements: [
        `Hands-on experience in ${tags.slice(0, 3).join(", ")}.`,
        "Strong communication and structured problem-solving skills.",
        "Track record of shipping user-focused work reliably.",
      ],
      benefits: [
        "Remote-first flexibility",
        "Comprehensive health benefits",
        "Annual learning budget",
      ],
    }),
    makeJob({
      id: `dyn-2-${query.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      title: titleBase,
      company: "Summit Tech",
      companyInitials: "ST",
      accentColor: "from-emerald-500 to-cyan-600",
      location: "San Francisco, CA",
      workMode: "Hybrid",
      employmentType: "Full-time",
      experienceLevel: "2–4 yrs",
      team: "Product Delivery",
      salaryRange: "$125k – $160k",
      postedAgo: "3h ago",
      source: "Arbeitnow",
      sourceUrl: `https://www.arbeitnow.com/jobs?search=${encodeURIComponent(query.trim() || "Software Engineer")}`,
      tags,
      summary: `Join Summit Tech as a ${titleBase} working on modern customer-facing initiatives in a collaborative hybrid team.`,
      highlights: [
        { label: "Compensation", value: "$125k – $160k" },
        { label: "Work Setup", value: "Hybrid" },
        { label: "Experience", value: "2–4 years" },
        { label: "Team", value: "Product Delivery" },
      ],
      responsibilities: [
        `Execute day-to-day ${titleBase} deliverables alongside product and engineering.`,
        "Identify bottlenecks and continuously improve workflow quality.",
        "Contribute to sprint planning, reviews, and team standards.",
      ],
      requirements: [
        `Practical background in ${tags.slice(0, 2).join(" and ")}.`,
        "Adaptability and clear stakeholder communication.",
      ],
      benefits: [
        "Hybrid office stipend",
        "Health & 401(k) matching",
        "Flexible PTO",
      ],
    }),
  ];
}

export function searchJobsPreview(rawQuery: string): JobListing[] {
  const clean = rawQuery.trim().toLowerCase();
  if (!clean) {
    return LATEST_JOBS_CATALOG;
  }

  const tokens = clean.split(/\s+/).filter(Boolean);

  const scored = LATEST_JOBS_CATALOG.map((job) => {
    const haystack = [
      job.title,
      job.company,
      job.team,
      job.location,
      job.workMode,
      job.summary,
      ...job.tags,
      ...job.requirements,
    ]
      .join(" ")
      .toLowerCase();

    let score = 0;
    if (job.title.toLowerCase().includes(clean)) score += 10;
    if (job.tags.some((t) => t.toLowerCase().includes(clean))) score += 6;
    for (const token of tokens) {
      if (job.title.toLowerCase().includes(token)) score += 4;
      else if (job.tags.some((t) => t.toLowerCase().includes(token))) score += 3;
      else if (haystack.includes(token)) score += 1;
    }

    return { job, score };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.job);

  if (scored.length >= 2) {
    return scored;
  }

  return [...scored, ...buildDynamicFallbackJobs(rawQuery)];
}
