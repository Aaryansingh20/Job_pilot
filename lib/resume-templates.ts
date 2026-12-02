import type { ResumeTemplateId as BaseResumeTemplateId } from "@/types/job-pilot";

export type ExtendedResumeTemplateId =
  | BaseResumeTemplateId
  | "faang-single-column"
  | "startup-founding"
  | "data-ml-specialist"
  | "remote-async";

export type ResumeTemplateId = ExtendedResumeTemplateId;

export type ResumeTemplateCategory =
  | "Universal & Big Tech"
  | "Engineering & Data"
  | "Leadership & Startup"
  | "Product & Growth"
  | "Early Career & Research";

export const RESUME_TEMPLATE_CATEGORIES: ("All" | ResumeTemplateCategory)[] = [
  "All",
  "Universal & Big Tech",
  "Engineering & Data",
  "Leadership & Startup",
  "Product & Growth",
  "Early Career & Research",
];

export type ResumeTemplate = {
  id: ResumeTemplateId;
  name: string;
  category: ResumeTemplateCategory;
  atsScore: string;
  atsNumericScore: number;
  bestFor: string;
  summary: string;
  sectionOrder: string[];
  formattingRules: string;
  previewSkeleton: string[];
  printFontFamily: "sans" | "serif";
};

export const RESUME_TEMPLATES: ResumeTemplate[] = [
  {
    id: "classic-ats",
    name: "Classic Chronological ATS",
    category: "Universal & Big Tech",
    atsScore: "99/100",
    atsNumericScore: 99,
    bestFor: "Corporate, Enterprise, Finance & Fortune 500",
    summary:
      "Clean single-column reverse-chronological layout engineered for 99%+ parse accuracy across Workday, Greenhouse, Lever, and Taleo.",
    sectionOrder: [
      "Header & Contact",
      "Professional Summary",
      "Core Competencies",
      "Professional Experience",
      "Education",
      "Certifications",
    ],
    formattingRules: `Use the Classic Chronological ATS single-column structure:
1. Line 1: FULL NAME in uppercase. Line 2: City, State/Country | Phone | Email | LinkedIn/Portfolio (separated by " | ").
2. Use exact uppercase section headers on their own line: PROFESSIONAL SUMMARY, CORE COMPETENCIES, PROFESSIONAL EXPERIENCE, EDUCATION, CERTIFICATIONS (omit empty optional sections).
3. Under PROFESSIONAL EXPERIENCE, format each role as: "Job Title | Company | Location | Start – End" followed by 3–5 bullet points starting with "• " and strong past-tense action verbs + quantified outcomes.
4. Under CORE COMPETENCIES, list ATS-relevant skills in clean comma-separated or pipe-separated plain-text lines (no tables, no multi-column grids, no emojis, no ASCII boxes).`,
    previewSkeleton: [
      "JORDAN ALEXIS",
      "San Francisco, CA | jordan@email.com | linkedin.com/in/jordan",
      "PROFESSIONAL SUMMARY",
      "Results-oriented Senior Engineer with 6+ years...",
      "CORE COMPETENCIES",
      "TypeScript | React | System Architecture | CI/CD",
      "PROFESSIONAL EXPERIENCE",
      "Senior Software Engineer | Acme Corp | 2022 – Present",
      "• Reduced checkout latency by 38% across 1.2M MAU...",
      "EDUCATION",
      "B.S. Computer Science — State University",
    ],
    printFontFamily: "serif",
  },
  {
    id: "faang-single-column",
    name: "FAANG Single-Column",
    category: "Universal & Big Tech",
    atsScore: "99/100",
    atsNumericScore: 99,
    bestFor: "Big Tech, Staff/Senior SWE, High-Scale Infrastructure",
    summary:
      "High-density, zero-fluff single-column format modeled after top-tier tech recruiter preferences with crisp XYZ impact bullets.",
    sectionOrder: [
      "Header & Profiles",
      "Experience",
      "Technical Skills",
      "Selected Architecture & Projects",
      "Education",
    ],
    formattingRules: `Use the FAANG Single-Column ATS format:
1. Header: FULL NAME on line 1, Email | Phone | City | GitHub | LinkedIn on line 2 (no summary paragraph needed unless specifically helpful; keep top-of-page tight).
2. EXPERIENCE: Reverse-chronological "Role | Company | Location | Dates" with 3–5 high-signal "• " bullets formatted using Google's XYZ pattern (Accomplished X as measured by Y by doing Z).
3. TECHNICAL SKILLS: Clean grouped plain-text lines ("Languages: ...", "Systems & Cloud: ...", "Frameworks: ...").
4. SELECTED ARCHITECTURE & PROJECTS: 2–3 concise bullets detailing scale, throughput, or open-source work.
5. EDUCATION: Degree, University, Graduation Year. Strictly single-column plain text, no tables or icons.`,
    previewSkeleton: [
      "DEVON KAPOOR",
      "Seattle, WA | devon@tech.dev | github.com/dkapoor | linkedin.com/in/dkapoor",
      "EXPERIENCE",
      "Senior Software Engineer | CloudScale | 2022 – Present",
      "• Cut p99 query latency by 52% (410ms to 195ms) by redesigning sharded cache invalidation in Go.",
      "• Led migration of 18 microservices to Kubernetes, saving $420K/yr in compute spend.",
      "TECHNICAL SKILLS",
      "Languages: Go, TypeScript, Rust, Python, SQL",
      "Systems & Cloud: Kubernetes, Kafka, PostgreSQL, Terraform, AWS",
      "EDUCATION",
      "B.S. Computer Science — University of Washington",
    ],
    printFontFamily: "sans",
  },
  {
    id: "modern-tech",
    name: "Modern Tech Minimal",
    category: "Engineering & Data",
    atsScore: "97/100",
    atsNumericScore: 97,
    bestFor: "Frontend, Full-Stack, Platform & DevOps Engineers",
    summary:
      "Skills-forward ATS template placing categorized Technical Skills and Production Impact directly under the header for 6-second recruiter scans.",
    sectionOrder: [
      "Header & Links",
      "Engineering Summary",
      "Technical Skills",
      "Work Experience",
      "Key Projects",
      "Education",
    ],
    formattingRules: `Use the Modern Tech Minimal single-column ATS format:
1. Header: Candidate Name, Title/Specialization, Email | Location | GitHub | Portfolio | LinkedIn.
2. ENGINEERING SUMMARY: 2–3 tight sentences highlighting primary stack, scale, and target role fit.
3. TECHNICAL SKILLS: Categorized plain-text lines (e.g., "Languages: ...", "Frameworks & UI: ...", "Cloud & Data: ...", "Tooling: ...").
4. WORK EXPERIENCE: Reverse-chronological "Role — Company (Location) | Dates" with "• " bullets emphasizing latency, reliability, scale, and shipped features.
5. KEY PROJECTS: 1–3 high-signal projects with stack tags and measurable traction.
6. EDUCATION: Degree, Institution, Graduation Year. Avoid Markdown fences, tables, or multi-column symbols.`,
    previewSkeleton: [
      "ALEX RIVERA — Full-Stack Engineer",
      "alex@dev.io | github.com/arivera | Remote, US",
      "TECHNICAL SKILLS",
      "Languages: TypeScript, Rust, Python, SQL",
      "Frameworks: Next.js, React 19, Axum, Node.js",
      "WORK EXPERIENCE",
      "Staff Frontend Engineer — PulseGrid | 2023 – Present",
      "• Architected streaming AI workspace cutting TTI by 44%...",
      "KEY PROJECTS",
      "• OpenTrace CLI — 2.4k GitHub stars, Rust telemetry parser",
    ],
    printFontFamily: "sans",
  },
  {
    id: "executive-impact",
    name: "Executive Impact",
    category: "Leadership & Startup",
    atsScore: "96/100",
    atsNumericScore: 96,
    bestFor: "Staff+, Engineering Managers, Directors & VPs",
    summary:
      "Leadership-calibrated ATS layout highlighting org scope, revenue/cost impact, cross-functional strategy, and selected career milestones.",
    sectionOrder: [
      "Executive Header",
      "Executive Profile",
      "Selected Career Impact",
      "Leadership Experience",
      "Core Leadership Areas",
      "Education & Advisory",
    ],
    formattingRules: `Use the Executive Impact single-column ATS format:
1. Header: Name, Executive Title, Email | Phone | Location | LinkedIn.
2. EXECUTIVE PROFILE: 3–4 crisp lines framing leadership scope (team sizes, budget/P&L, multi-year product or platform scale).
3. SELECTED CAREER IMPACT: 3 high-impact "• " bullets summarizing top career outcomes before chronological roles.
4. LEADERSHIP EXPERIENCE: Role | Company | Dates with concise strategic bullets highlighting org scaling, delivery velocity, retention, and business ROI.
5. CORE LEADERSHIP AREAS: Plain-text list of strategic competencies.
6. EDUCATION & ADVISORY: Degrees, executive programs, or board roles.`,
    previewSkeleton: [
      "MORGAN CHEN",
      "VP of Engineering | New York, NY | morgan@exec.io",
      "EXECUTIVE PROFILE",
      "Engineering leader scaling 45+ person product orgs...",
      "SELECTED CAREER IMPACT",
      "• Grew platform ARR from $12M to $48M while cutting AWS spend 29%",
      "LEADERSHIP EXPERIENCE",
      "Director of Engineering | VectorCore | 2021 – Present",
      "• Built 4 autonomous product squads across US & EU...",
    ],
    printFontFamily: "serif",
  },
  {
    id: "startup-founding",
    name: "Startup Founding Builder",
    category: "Leadership & Startup",
    atsScore: "96/100",
    atsNumericScore: 96,
    bestFor: "Founding Engineers, Seed–Series B Generalists & Tech Leads",
    summary:
      "Ownership-driven ATS format emphasizing 0-to-1 shipping velocity, full-stack breadth, customer discovery, and revenue/growth traction.",
    sectionOrder: [
      "Header & Links",
      "Builder Profile",
      "Zero-to-One Highlights",
      "Experience",
      "Core Stack",
      "Education",
    ],
    formattingRules: `Use the Startup Founding Builder single-column ATS format:
1. Header: Name, Builder Title, Email | City/Timezone | GitHub | Product/Portfolio URL | LinkedIn.
2. BUILDER PROFILE: 2–3 crisp lines showcasing 0-to-1 ownership, product intuition, and end-to-end delivery.
3. ZERO-TO-ONE HIGHLIGHTS: 3 "• " bullets spotlighting products launched from scratch, ARR/user growth, or critical customer wins.
4. EXPERIENCE: Reverse-chronological "Role | Company (Stage/Domain) | Dates" with "• " bullets highlighting speed, cross-functional ownership, and business outcomes.
5. CORE STACK: Plain-text grouped tools across frontend, backend, infra, and AI/data.
6. EDUCATION: Degree & institution (keep brief).`,
    previewSkeleton: [
      "JAMIE VARGAS — Founding Full-Stack Engineer",
      "jamie@build.co | github.com/jvargas | San Francisco, CA",
      "BUILDER PROFILE",
      "0-to-1 engineer who ships customer-facing AI products end-to-end...",
      "ZERO-TO-ONE HIGHLIGHTS",
      "• Built and launched v1 SaaS billing & workflow engine in 5 weeks, reaching $320K ARR.",
      "EXPERIENCE",
      "Founding Engineer | Sparkline AI (Seed) | 2023 – Present",
      "• Owned TypeScript/Next.js frontend, Rust API services, and enterprise SSO.",
    ],
    printFontFamily: "sans",
  },
  {
    id: "graduate-ats",
    name: "Graduate / Entry ATS",
    category: "Early Career & Research",
    atsScore: "97/100",
    atsNumericScore: 97,
    bestFor: "New Grads, Interns, Career Switchers & Bootcampers",
    summary:
      "Education-first ATS layout elevating degree credentials, relevant coursework, capstone projects, and internships ahead of brief work history.",
    sectionOrder: [
      "Header & Links",
      "Career Objective",
      "Education & Coursework",
      "Technical & Core Skills",
      "Projects & Internships",
      "Leadership & Certifications",
    ],
    formattingRules: `Use the Graduate / Entry ATS single-column format:
1. Header: Full Name, Email | Phone | City | GitHub | LinkedIn/Portfolio.
2. CAREER OBJECTIVE: 2 focused lines connecting academic/project strengths to the target role.
3. EDUCATION & COURSEWORK: Institution, Degree, Graduation Date, GPA (only if provided), and Relevant Coursework.
4. TECHNICAL & CORE SKILLS: Clean grouped skill lines matching the job description.
5. PROJECTS & INTERNSHIPS: Emphasize hands-on builds, hackathons, internships, or volunteer engineering with "• " bullets and clear tech stack + metrics.
6. LEADERSHIP & CERTIFICATIONS: Clubs, tutoring, awards, or verified certificates.`,
    previewSkeleton: [
      "PRIYA PATEL",
      "Austin, TX | priya@uni.edu | github.com/ppatel",
      "EDUCATION & COURSEWORK",
      "B.S. Computer Science, UT Austin (May 2025)",
      "Coursework: Distributed Systems, ML, Databases",
      "TECHNICAL & CORE SKILLS",
      "Python, TypeScript, React, PostgreSQL, Docker",
      "PROJECTS & INTERNSHIPS",
      "Software Engineering Intern | CloudScale | Summer 2024",
      "• Built automated test harness covering 140+ API routes...",
    ],
    printFontFamily: "sans",
  },
  {
    id: "product-hybrid",
    name: "Product & Design Hybrid",
    category: "Product & Growth",
    atsScore: "95/100",
    atsNumericScore: 95,
    bestFor: "Product Managers, Product Designers, Growth & GTM",
    summary:
      "Outcome-oriented ATS layout connecting user research, cross-functional execution, and measurable funnel/product KPIs cleanly.",
    sectionOrder: [
      "Header & Portfolio",
      "Product Summary",
      "Core Capabilities & Tools",
      "Product Experience",
      "Selected Launches & Case Studies",
      "Education",
    ],
    formattingRules: `Use the Product & Design Hybrid single-column ATS format:
1. Header: Name, Target Title, Email | Location | Portfolio / LinkedIn.
2. PRODUCT SUMMARY: 2–3 lines highlighting domain expertise (B2B SaaS, AI workflows, consumer growth) and measurable user/business outcomes.
3. CORE CAPABILITIES & TOOLS: Plain-text lines separating Product/UX Strategy from Tools (e.g., Figma, SQL, Amplitude, Jira, A/B Testing).
4. PRODUCT EXPERIENCE: Role | Company | Dates with "• " bullets structured as Action + Cross-Functional Scope + Metric (activation, retention, NPS, conversion).
5. SELECTED LAUNCHES & CASE STUDIES: Brief 2–3 bullet highlights of flagship launches.
6. EDUCATION: Degree and relevant certifications.`,
    previewSkeleton: [
      "TAYLOR BROOKS — Senior Product Designer",
      "taylor@design.co | portfolio.design/taylor | Remote",
      "PRODUCT SUMMARY",
      "Product designer specializing in AI developer tools...",
      "CORE CAPABILITIES & TOOLS",
      "Capabilities: UX Research, Design Systems, Funnel Optimization",
      "Tools: Figma, Framer, SQL, PostHog, Linear",
      "PRODUCT EXPERIENCE",
      "Lead Product Designer | CanvasFlow | 2022 – Present",
      "• Redesigned onboarding flow, lifting Day-7 activation +26%...",
    ],
    printFontFamily: "sans",
  },
  {
    id: "data-ml-specialist",
    name: "Data & ML Specialist",
    category: "Engineering & Data",
    atsScore: "97/100",
    atsNumericScore: 97,
    bestFor: "ML Engineers, Data Scientists, AI/LLM & Analytics Engineers",
    summary:
      "Model-to-production ATS layout highlighting ML frameworks, data pipelines, evaluation metrics, latency/cost tuning, and deployed models.",
    sectionOrder: [
      "Header & Profiles",
      "ML & Data Summary",
      "Technical & ML Stack",
      "Applied ML & Data Experience",
      "Selected Models & Pipelines",
      "Education",
    ],
    formattingRules: `Use the Data & ML Specialist single-column ATS format:
1. Header: Name, Role Title, Email | Location | GitHub | Kaggle/HuggingFace | LinkedIn.
2. ML & DATA SUMMARY: 2–3 lines stating domain focus (LLM systems, recommender systems, forecasting, ETL/lakehouse) and business metrics moved.
3. TECHNICAL & ML STACK: Categorized plain-text lines ("ML & AI: ...", "Data & Warehouses: ...", "Languages & Infra: ...").
4. APPLIED ML & DATA EXPERIENCE: Role | Company | Dates with "• " bullets quantifying offline eval gains (F1, AUC, NDCG) and online business lift (CTR, cost/token, latency).
5. SELECTED MODELS & PIPELINES: 2–3 concrete system highlights.
6. EDUCATION: Degrees and relevant quantitative coursework or certifications.`,
    previewSkeleton: [
      "ELENA ROSTOVA — Senior ML Engineer",
      "elena@ml.dev | github.com/erostova | New York, NY",
      "TECHNICAL & ML STACK",
      "ML & AI: PyTorch, Transformers, vLLM, RAG, XGBoost",
      "Data & Infra: Python, SQL, Spark, Snowflake, Ray, Kubernetes",
      "APPLIED ML & DATA EXPERIENCE",
      "Senior ML Engineer | SignalIQ | 2022 – Present",
      "• Fine-tuned domain reranker lifting retrieval NDCG@10 by +14.2% at <25ms p95.",
      "EDUCATION",
      "M.S. Data Science — Columbia University",
    ],
    printFontFamily: "sans",
  },
  {
    id: "remote-async",
    name: "Remote-First Async",
    category: "Product & Growth",
    atsScore: "96/100",
    atsNumericScore: 96,
    bestFor: "Distributed Teams, Global Remote Roles & Async Product Orgs",
    summary:
      "Tailored for distributed-first companies, emphasizing timezone flexibility, written RFC ownership, self-directed delivery, and async collaboration.",
    sectionOrder: [
      "Header & Timezone",
      "Remote Collaboration Profile",
      "Core Skills & Async Tooling",
      "Distributed Experience",
      "Key Remote Outcomes",
      "Education",
    ],
    formattingRules: `Use the Remote-First Async single-column ATS format:
1. Header: Name, Target Role, Email | Country / Timezone Overlap (e.g., Remote — EST/UTC-5) | GitHub/Portfolio | LinkedIn.
2. REMOTE COLLABORATION PROFILE: 2–3 lines highlighting autonomous execution, crisp RFC/documentation habits, and cross-timezone leadership.
3. CORE SKILLS & ASYNC TOOLING: Plain-text lines covering technical/domain skills plus distributed tooling (Linear, Notion, Loom, GitHub PR workflows).
4. DISTRIBUTED EXPERIENCE: Role | Company (Remote) | Dates with "• " bullets proving shipped output, reliability, and mentoring across timezones.
5. KEY REMOTE OUTCOMES: 2–3 concise highlights of documentation, onboarding, or delivery speed improvements.
6. EDUCATION: Degree and institution.`,
    previewSkeleton: [
      "NOAH LINDQVIST — Senior Product Engineer",
      "noah@remote.dev | Remote (CET / US East Overlap) | github.com/nlindqvist",
      "REMOTE COLLABORATION PROFILE",
      "Async-first engineer with 5+ years shipping across US/EU distributed teams...",
      "DISTRIBUTED EXPERIENCE",
      "Senior Software Engineer | OrbitWorks (Fully Remote) | 2021 – Present",
      "• Authored 18+ architectural RFCs enabling zero-meeting handoffs across 4 timezones.",
      "CORE SKILLS & ASYNC TOOLING",
      "TypeScript, React, Node.js, PostgreSQL, Linear, Notion, GitHub Actions",
    ],
    printFontFamily: "sans",
  },
  {
    id: "academic-cv",
    name: "Academic & Research CV",
    category: "Early Career & Research",
    atsScore: "94/100",
    atsNumericScore: 94,
    bestFor: "ML Researchers, PhDs, Data Scientists & R&D Labs",
    summary:
      "Structured research CV format spotlighting academic credentials, peer-reviewed publications, patents, benchmarks, and R&D experience.",
    sectionOrder: [
      "Header & Research Profiles",
      "Research Interests",
      "Education",
      "Research & Industry Experience",
      "Publications & Patents",
      "Technical Stack & Grants",
    ],
    formattingRules: `Use the Academic & Research CV single-column ATS format:
1. Header: Full Name (with Ph.D./M.S. if provided), Email | Location | Google Scholar | GitHub | arXiv/ORCID.
2. RESEARCH INTERESTS: Concise 2-line summary of research focus areas.
3. EDUCATION: Reverse-chronological degrees, institutions, thesis titles (if provided), and dates.
4. RESEARCH & INDUSTRY EXPERIENCE: Lab/Company, Role, Advisor/Team, Dates with "• " bullets noting model architectures, datasets, eval benchmarks, and production transfer.
5. PUBLICATIONS & PATENTS: Clean numbered or "• " citation lines (only include if provided in source data; if none provided, omit or note "Available upon request" without fabricating titles).
6. TECHNICAL STACK & GRANTS: Frameworks, compute tooling, awards, or fellowships.`,
    previewSkeleton: [
      "DR. SAMIRA HASSAN",
      "samira@research.org | scholar.google.com/... | Boston, MA",
      "RESEARCH INTERESTS",
      "Multimodal Retrieval, Structured Decoding, LLM Evaluation",
      "EDUCATION",
      "Ph.D. Machine Learning — MIT (2023)",
      "RESEARCH & INDUSTRY EXPERIENCE",
      "Applied AI Scientist | Veloce AI | 2023 – Present",
      "• Improved grounded JSON extraction F1 by +11.4 points...",
      "PUBLICATIONS & PATENTS",
      "• Citations & manuscripts grounded strictly from candidate input",
    ],
    printFontFamily: "serif",
  },
];

export function getResumeTemplateById(id?: string | null): ResumeTemplate {
  return (
    RESUME_TEMPLATES.find((tpl) => tpl.id === id) ?? RESUME_TEMPLATES[0]
  );
}
