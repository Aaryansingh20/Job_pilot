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
      "San Francisco, CA | (415) 555-0148 | jordan.alexis@email.com | linkedin.com/in/jordanalexis",
      "PROFESSIONAL SUMMARY",
      "Results-oriented Senior Software Engineer with 7+ years designing high-throughput web platforms, distributed payment APIs, and resilient cloud services for enterprise commerce.",
      "Proven track record reducing tail latency, leading cross-functional service migrations, and mentoring engineering teams to elevate production reliability.",
      "CORE COMPETENCIES",
      "Languages & Frameworks: TypeScript, JavaScript, Go, Python, React, Next.js, Node.js, GraphQL",
      "Cloud & Data Systems: AWS, Kubernetes, Docker, PostgreSQL, Redis, Apache Kafka, Terraform, GitHub Actions",
      "Engineering Practices: Distributed Architecture, Technical RFCs, Automated Testing, CI/CD, Incident Response",
      "PROFESSIONAL EXPERIENCE",
      "Senior Software Engineer | Acme Commerce Corp | San Francisco, CA | Mar 2022 – Present",
      "• Reduced checkout API p95 latency by 38% (460ms to 285ms) across 1.2M monthly active users by implementing Redis write-through caching and batched SQL reads.",
      "• Led decomposition of a monolithic Node.js billing service into 6 idempotent Go microservices, increasing deployment frequency from biweekly to 12+ weekly releases.",
      "• Mentored 5 engineers through architecture design reviews and OpenTelemetry tracing rollout, cutting production Sev-1 incidents by 44% year-over-year.",
      "Software Engineer II | Meridian Financial Systems | Seattle, WA | Jun 2019 – Feb 2022",
      "• Built automated ACH settlement pipelines in TypeScript and PostgreSQL processing $180M in monthly payment volume with 99.98% reconciliation accuracy.",
      "• Rebuilt CI integration suites with containerized PostgreSQL fixtures, cutting PR verification time from 48 minutes to 11 minutes across 35 developers.",
      "• Delivered multi-currency tax and invoicing support across 14 international markets, accelerating enterprise contract expansion by 22%.",
      "EDUCATION",
      "B.S. in Computer Science | University of Washington | Seattle, WA | May 2019",
      "• Magna Cum Laude (GPA 3.87/4.00); Senior Honors Capstone on Raft Consensus Fault Recovery",
      "CERTIFICATIONS",
      "• AWS Certified Solutions Architect – Associate (Credential ID: AWS-ASA-84920, 2023)",
      "• Certified Kubernetes Application Developer (CKAD, Cloud Native Computing Foundation, 2022)",
      "• HashiCorp Certified: Terraform Associate (2022)",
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
      "devon.kapoor@tech.dev | (206) 555-0192 | Seattle, WA | github.com/dkapoor | linkedin.com/in/dkapoor",
      "EXPERIENCE",
      "Senior Software Engineer | CloudScale Infrastructure | Seattle, WA | Apr 2022 – Present",
      "• Cut p99 query latency by 52% (410ms to 195ms) across 450K RPS by redesigning sharded consistent-hash cache invalidation in Go and Redis Cluster.",
      "• Led migration of 18 stateful microservices onto multi-region EKS clusters with Karpenter autoscaling, saving $420K annually in compute spend.",
      "• Designed a zero-downtime dual-write schema backfill framework for 14TB PostgreSQL shards, eliminating 6 hours of quarterly maintenance windows.",
      "Software Engineer | Northstar Data Cloud | San Jose, CA | Jul 2019 – Mar 2022",
      "• Increased ingestion throughput by 3.1x (to 1.8M events/sec) by replacing synchronous JSON parsing with protobuf batching over Kafka.",
      "• Built automated canary rollback gates using Prometheus SLO burn-rate alerts, lowering customer-facing error budget breaches by 61%.",
      "• Collaborated with security and storage teams to implement envelope encryption with AWS KMS across 92 tenant buckets with <2ms overhead.",
      "TECHNICAL SKILLS",
      "Languages: Go, TypeScript, Rust, Python, SQL, C++",
      "Systems & Cloud: Kubernetes, Apache Kafka, PostgreSQL, Redis, Terraform, AWS, gRPC, Envoy",
      "Frameworks & Tooling: Next.js, Node.js, Prometheus, OpenTelemetry, Bazel, GitHub Actions",
      "Architecture Focus: High-Throughput Distributed Systems, Storage Sharding, Multi-Region Failover",
      "SELECTED ARCHITECTURE & PROJECTS",
      "• TokenBucket Gateway (Open Source) — Authored an adaptive Rust/Envoy rate-limiter sustaining 300K RPS per node with 1.9K GitHub stars and 40+ contributors.",
      "• Multi-Region Read Replicas — Architected active-active metadata replication across us-west-2 and eu-central-1, maintaining <85ms cross-region sync lag.",
      "• Chaos Fault Injector — Built a deterministic fault-injection CLI for CI pipelines that uncovered 11 race conditions before Q4 peak traffic.",
      "• Tech Talk & RFC Chair — Co-authored 14 company-wide engineering RFCs and mentored 6 new-grad engineers through onboarding.",
      "EDUCATION",
      "B.S. in Computer Science | University of Washington | Seattle, WA | Jun 2019",
      "Coursework & Honors: Distributed Systems, Operating Systems, Compilers | Dean's List (8 Quarters)",
      "Publications & Patents: Co-inventor on US Patent 11,482,910 (Adaptive Partition Rebalancing)",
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
      "ALEX RIVERA — Staff Full-Stack Engineer",
      "alex.rivera@dev.io | (512) 555-0136 | Austin, TX | github.com/arivera | alexrivera.dev",
      "ENGINEERING SUMMARY",
      "Staff Full-Stack Engineer with 8 years building low-latency developer tools, real-time collaborative workspaces, and resilient TypeScript and Rust services.",
      "Focused on end-to-end product performance, clean design system architecture, and streaming AI interfaces serving hundreds of thousands of daily builders.",
      "TECHNICAL SKILLS",
      "Languages: TypeScript, Rust, Python, SQL, HTML5, CSS3",
      "Frameworks & UI: Next.js, React 19, Tailwind CSS, Node.js, Axum, tRPC, WebSockets",
      "Cloud & Data: PostgreSQL, Redis, ClickHouse, Cloudflare Workers, Docker, AWS",
      "Testing & Tooling: Playwright, Vitest, OpenTelemetry, Turborepo, GitHub Actions",
      "WORK EXPERIENCE",
      "Staff Frontend Engineer — PulseGrid (Remote, US) | Feb 2023 – Present",
      "• Architected a streaming AI canvas and virtualized log explorer in React 19 and Next.js, reducing Time to Interactive by 44% on 100K-row telemetry payloads.",
      "• Built an edge-cached Rust/Axum query proxy on Cloudflare Workers, cutting median API round-trip latency from 190ms to 42ms across global regions.",
      "• Standardized a 42-component accessible design system with automated Playwright visual regression checks, slashing UI bug escape rate by 53%.",
      "Senior Full-Stack Engineer — Launchpad DevTools (Austin, TX) | May 2020 – Jan 2023",
      "• Led end-to-end delivery of real-time multiplayer code previews using CRDTs and WebSockets, supporting 85K weekly active developers at 99.95% uptime.",
      "• Migrated core billing and usage-metering pipelines from batch cron jobs to event-driven PostgreSQL/Redis workers, recovering $190K in annual leaked usage.",
      "• Introduced Turborepo remote build caching and parallelized Vitest CI shards, reducing average pull request feedback cycles from 26 minutes to 6 minutes.",
      "KEY PROJECTS",
      "• OpenTrace CLI (github.com/arivera/opentrace) — High-speed Rust OpenTelemetry terminal parser with 2.4K GitHub stars and 180K+ Cargo downloads.",
      "• EdgeKV Inspector — Open-source browser DevTools extension in TypeScript for inspecting distributed cache keys across 35+ engineering teams.",
      "• Design Token Compiler — Zero-dependency CLI generating W3C CSS variables and Figma tokens in <120ms for monorepo workspaces.",
      "EDUCATION",
      "B.S. in Electrical & Computer Engineering | University of Texas at Austin | May 2020",
      "Honors & Activities: Engineering Honors Program, ACM Competitive Programming Finalist",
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
      "MORGAN CHEN — VP of Engineering",
      "New York, NY | (212) 555-0194 | morgan.chen@exec.io | linkedin.com/in/morganchen",
      "EXECUTIVE PROFILE",
      "Engineering executive with 14+ years scaling distributed product, platform, and AI organizations from Series B through post-IPO enterprise maturity.",
      "Known for aligning $35M+ R&D budgets with revenue growth, building high-retention leadership benches, and sustaining 99.99% multi-region platform reliability.",
      "SELECTED CAREER IMPACT",
      "• Grew enterprise platform ARR from $12M to $48M over 36 months while reducing annual cloud infrastructure spend by 29% ($1.4M saved per year).",
      "• Scaled global engineering organization from 18 to 72 engineers across 4 US and EU hubs with 94% annual retention and 38% promotion-from-within rate.",
      "• Directed SOC 2 Type II, ISO 27001, and FedRAMP readiness initiatives, unlocking $19M in regulated financial and healthcare enterprise contracts.",
      "LEADERSHIP EXPERIENCE",
      "Vice President of Engineering | VectorCore Cloud | New York, NY | Jan 2022 – Present",
      "• Built and led 6 autonomous product and platform squads (58 engineers, 6 EMs, 2 Staff Architects) delivering real-time AI analytics to 400+ enterprise accounts.",
      "• Instituted quarterly architecture review boards and DORA metric baselines, increasing feature delivery velocity by 42% while cutting change failure rate below 3%.",
      "• Partnered with CEO, CRO, and CPO on Series C ($65M) technical due diligence, product roadmap prioritization, and strategic M&A integration of two acquired startups.",
      "Director of Platform Engineering | Stratos Financial | New York, NY | Apr 2018 – Dec 2021",
      "• Managed 34 engineers across Core Payments, Data Infrastructure, and Developer Experience supporting $4.2B in annualized institutional settlement volume.",
      "• Spearheaded multi-cloud Kubernetes modernization that reduced onboarding time for new product lines from 9 weeks to 10 days.",
      "• Established an engineering career ladder and quarterly mentorship cohort, lifting internal engineering engagement scores from 71 to 91.",
      "CORE LEADERSHIP AREAS",
      "Org Scaling & Strategy: P&L Management, Multi-Hub Hiring, Executive Succession Planning, M&A Technical Diligence",
      "Platform & Delivery: Multi-Region Reliability, Cloud FinOps, SOC 2 / ISO 27001 Compliance, DORA Metrics",
      "Enterprise GTM Strategy: Pre-Sales Architecture, Product Roadmap Alignment, Board-Level Reporting",
      "EDUCATION & ADVISORY",
      "M.S. in Computer Science | Columbia University | New York, NY | May 2012",
      "B.S. in Computer Engineering | Carnegie Mellon University | Pittsburgh, PA | May 2010",
      "• Technical Advisor, BeaconOps (Seed DevTools, 2023 – Present) & HarborScale Security (Series A, 2022 – Present)",
      "• Executive Program in Technology Strategy, Wharton Executive Education (2021)",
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
      "jamie@build.co | (415) 555-0173 | San Francisco, CA | github.com/jvargas | jamievargas.build",
      "BUILDER PROFILE",
      "Zero-to-one founding engineer who takes AI products from customer discovery calls to production launch, billing integration, and enterprise adoption.",
      "Thrives in fast-moving Seed and Series A environments owning frontend craft, backend APIs, data pipelines, and direct customer feedback loops.",
      "ZERO-TO-ONE HIGHLIGHTS",
      "• Architected and shipped Sparkline AI v1, Stripe usage billing, and team workspaces in 5 weeks, driving initial growth to $320K ARR across 48 paying teams.",
      "• Closed 3 flagship design-partner deployments ($140K combined ACV) by shipping custom SAML SSO, audit logs, and SOC 2 controls in 12 days.",
      "• Scaled AI agent execution queues from 500 to 120K daily runs while reducing average LLM inference cost per workflow by 41% via prompt caching.",
      "EXPERIENCE",
      "Founding Engineer | Sparkline AI (Seed, AI Workflows) | San Francisco, CA | Mar 2023 – Present",
      "• Owned full-stack TypeScript/Next.js web app, Rust workflow engine, and PostgreSQL/pgvector semantic search pipeline serving 18K active users.",
      "• Built an interactive live-eval sandbox enabling customers to test prompt changes against 500+ golden cases, boosting trial-to-paid conversion by 34%.",
      "• Recruited and onboarded the first 4 product engineers, establishing CI/CD preview environments, Sentry alerting, and weekly customer ship cycles.",
      "Senior Product Engineer | RelayFlow (Series A, SaaS Automation) | San Francisco, CA | Jun 2020 – Feb 2023",
      "• Built the self-serve webhook builder and OAuth connector SDK in Node.js and React, unlocking 40+ third-party integrations contributed by partners.",
      "• Redesigned onboarding funnel and added instant workspace templates, cutting time-to-first-value from 25 minutes to under 3 minutes.",
      "• Cut AWS RDS and Lambda compute costs by 36% ($9.5K/month saved) by introducing connection pooling and edge caching on Vercel.",
      "CORE STACK",
      "Frontend & Product: TypeScript, Next.js, React 19, Tailwind CSS, Framer Motion, Stripe Billing",
      "Backend & AI: Rust, Node.js, Python, PostgreSQL, pgvector, Redis, OpenAI & Gemini APIs",
      "Infra & Growth: Vercel, Fly.io, AWS, Terraform, PostHog, Sentry, Linear, GitHub Actions",
      "EDUCATION",
      "B.S. in Computer Science | UC Berkeley | Berkeley, CA | May 2020",
      "• Berkeley SkyDeck Startup Fellow; Built campus marketplace reaching 6,500 student users",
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
      "Austin, TX | (512) 555-0184 | priya.patel@utexas.edu | github.com/ppatel | linkedin.com/in/priyapatel",
      "CAREER OBJECTIVE",
      "Computer Science graduate specializing in distributed backend systems, full-stack TypeScript development, and applied machine learning infrastructure.",
      "Seeking a New Grad Software Engineer role to contribute strong algorithmic foundations, production internship experience, and rapid execution velocity.",
      "EDUCATION & COURSEWORK",
      "University of Texas at Austin | B.S. in Computer Science | Austin, TX | May 2025",
      "Academic Standing: GPA 3.91/4.00, Turing Scholars Honors, Dean's List (All Semesters)",
      "Relevant Coursework: Distributed Systems, Operating Systems, Machine Learning, Database Management, Cloud Computing",
      "TECHNICAL & CORE SKILLS",
      "Languages: Python, TypeScript, Java, Go, SQL, C++",
      "Web & Data: React, Next.js, Node.js, FastAPI, PostgreSQL, Redis, GraphQL",
      "Cloud & DevOps: Docker, Kubernetes, AWS (EC2, S3, Lambda), GitHub Actions, Linux, PyTorch",
      "PROJECTS & INTERNSHIPS",
      "Software Engineering Intern | CloudScale Systems | Seattle, WA | May 2024 – Aug 2024",
      "• Built an automated contract-testing harness in Go and Docker covering 140+ REST and gRPC endpoints, catching 9 breaking schema regressions prior to release.",
      "• Optimized slow PostgreSQL analytics queries with composite partial indexes, cutting dashboard p95 load time by 47% (1.9s to 1.0s) for internal ops teams.",
      "• Shipped a Slack incident-triage bot integrated with PagerDuty and Datadog logs, reducing mean time to acknowledge staging alerts by 35%.",
      "Distributed Log Engine (Capstone Team Lead) | UT Austin Systems Lab | Sep 2024 – May 2025",
      "• Implemented a Raft-replicated key-value store in Go handling 28K writes/sec across 5 nodes with automatic leader election and snapshot compaction.",
      "• Designed a deterministic network-partition simulator in Python that verified linearizability under 3-node crash-recovery chaos scenarios.",
      "• Authored benchmark suite and architecture documentation used by 120+ undergraduate systems students in Spring lab modules.",
      "LEADERSHIP & CERTIFICATIONS",
      "• Vice President, UT Austin Association for Computing Machinery (ACM) — Organized 600-attendee annual hackathon with 24 industry sponsors (2024)",
      "• Undergraduate Teaching Assistant, CS 314 Data Structures — Led weekly labs and code reviews for 90+ students across 3 semesters (2023 – 2024)",
      "• AWS Certified Cloud Practitioner (2024) | 1st Place, HackTX Cloud Infrastructure Track (2023)",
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
      "taylor.brooks@design.co | (312) 555-0162 | Chicago, IL (Remote) | taylorbrooks.design | linkedin.com/in/taylorbrooks",
      "PRODUCT SUMMARY",
      "Senior Product Designer with 7+ years crafting B2B SaaS workflows, AI developer copilots, and self-serve growth funnels that convert complexity into clarity.",
      "Bridges qualitative user research, design systems engineering, and quantitative experimentation to lift activation, retention, and enterprise adoption.",
      "CORE CAPABILITIES & TOOLS",
      "Product & UX Strategy: Discovery Interviews, Journey Mapping, Information Architecture, Design Systems, Funnel Experimentation",
      "Design & Analytics Tools: Figma, Framer, Storybook, Linear, Amplitude, PostHog, SQL, React & CSS Prototyping",
      "PRODUCT EXPERIENCE",
      "Lead Product Designer | CanvasFlow AI | San Francisco, CA (Remote) | Feb 2022 – Present",
      "• Redesigned the multi-step AI workflow onboarding experience after 28 user sessions, lifting Day-7 team activation by 26% and cutting drop-off by 31%.",
      "• Built and governed a 65-component Figma-to-React token system with engineering leads, speeding up feature design-to-ship cycle time by 40%.",
      "• Partnered with Product and Growth on contextual upgrade prompts and interactive templates, driving $1.1M in incremental self-serve ARR.",
      "Senior Product Designer | MetricPulse | Chicago, IL | Aug 2019 – Jan 2022",
      "• Led end-to-end UX overhaul of the SQL & Cohort Funnel Explorer used by 14K weekly analysts, increasing weekly query completion rates by 38%.",
      "• Conducted 45+ enterprise customer shadowing interviews to launch role-based dashboard sharing, lifting NPS from 39 to 58 within two quarters.",
      "• Standardized WCAG 2.1 AA accessibility audits across core reporting views, resolving 120+ contrast and keyboard navigation gaps.",
      "SELECTED LAUNCHES & CASE STUDIES",
      "• CanvasFlow Copilot Studio (2024) — Designed human-in-the-loop prompt diffing and live output preview, achieving 72% weekly feature adoption across Pro teams.",
      "• Self-Serve Interactive Demo Mode (2023) — Created zero-signup sandbox flows that raised website-to-workspace conversion from 4.2% to 7.9%.",
      "• MetricPulse Design Token Pipeline (2021) — Automated Figma variable sync into production CSS themes, eliminating dark-mode contrast defects.",
      "EDUCATION",
      "B.F.A. in Interaction Design | Rhode Island School of Design (RISD) | Providence, RI | May 2019",
      "• Reforge Product Strategy & Growth Series Certificate (2023)",
      "• Nielsen Norman Group UX Certification — Interaction Design Specialty (2021)",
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
      "elena.rostova@ml.dev | (646) 555-0141 | New York, NY | github.com/erostova | huggingface.co/erostova",
      "ML & DATA SUMMARY",
      "Senior Machine Learning Engineer with 6+ years taking LLM retrieval systems, ranking models, and real-time feature pipelines from research prototypes to production.",
      "Focused on rigorous offline evaluation harnesses, quantized GPU inference optimization, and measurable improvements in search relevance and unit economics.",
      "TECHNICAL & ML STACK",
      "ML & AI Systems: PyTorch, HuggingFace Transformers, vLLM, RAG, Cross-Encoders, XGBoost, LangGraph",
      "Data & Warehouses: Python, SQL, Apache Spark, Snowflake, dbt, Airflow, Ray, Kafka, pgvector",
      "Inference & Infra: Kubernetes, Triton, CUDA, Docker, MLflow, Weights & Biases, AWS SageMaker",
      "APPLIED ML & DATA EXPERIENCE",
      "Senior Machine Learning Engineer | SignalIQ | New York, NY | Mar 2022 – Present",
      "• Fine-tuned a DeBERTa-v3 domain cross-encoder reranker on 1.8M labeled query pairs, lifting hybrid retrieval NDCG@10 by +14.2% at 22ms p95 latency.",
      "• Migrated LLM serving to vLLM with AWQ 4-bit quantization and prefix caching on A10G clusters, cutting inference cost per 1M tokens by 54% ($180K/yr saved).",
      "• Built an automated RAG evaluation pipeline scoring faithfulness and citation recall across 1,200 golden queries, blocking 8 hallucination regressions pre-deploy.",
      "Data Scientist & ML Engineer | CommercePulse | Boston, MA | Jul 2020 – Feb 2022",
      "• Trained multi-objective LightGBM product ranking models over Spark/Snowflake feature stores, increasing search-to-cart CTR by +9.6% and GMV by $4.3M/yr.",
      "• Re-architected daily batch ETL pipelines into incremental dbt + Spark streaming tables, cutting feature freshness SLA from 14 hours to 12 minutes.",
      "• Deployed real-time embedding drift and calibration monitors in MLflow, reducing silent model accuracy decay detection time from 11 days to 2 hours.",
      "SELECTED MODELS & PIPELINES",
      "• Hybrid Dense+BM25 Search Index — Sub-30ms Qdrant + Elasticsearch retrieval serving 45M enterprise documents with metadata ACL filtering.",
      "• Ray Distributed Feature Store — Fault-tolerant offline/online parity pipeline generating 320+ user-session embeddings with zero training-serving skew.",
      "• OpenEval Bench (GitHub) — Lightweight Python benchmark harness for domain-specific RAG recall and JSON schema adherence with 940 stars.",
      "EDUCATION",
      "M.S. in Data Science | Columbia University | New York, NY | May 2020",
      "B.S. in Applied Mathematics & Statistics | Stony Brook University | Stony Brook, NY | May 2018",
      "• Graduate Focus: Statistical Learning Theory, Deep Learning Systems, Large-Scale Distributed Data Processing",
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
      "noah@remote.dev | Remote (CET / US East Overlap) | Stockholm, SE | github.com/nlindqvist | linkedin.com/in/nlindqvist",
      "REMOTE COLLABORATION PROFILE",
      "Async-first Senior Product Engineer with 7+ years shipping full-stack SaaS platforms across distributed US and European engineering organizations.",
      "Specializes in clear architectural RFCs, self-directed end-to-end delivery, high-context Loom walkthroughs, and cross-timezone technical mentorship.",
      "CORE SKILLS & ASYNC TOOLING",
      "Core Engineering: TypeScript, React, Next.js, Node.js, PostgreSQL, GraphQL, Redis, Tailwind CSS",
      "Cloud & Quality: AWS, Docker, GitHub Actions, Playwright, Datadog, Feature Flags, Trunk-Based Dev",
      "Async Collaboration: Linear, Notion RFCs, Loom Video Demos, GitHub PR Templates, Incident Runbooks",
      "DISTRIBUTED EXPERIENCE",
      "Senior Software Engineer | OrbitWorks (Fully Remote, 14 Countries) | Jan 2021 – Present",
      "• Authored 18+ architectural RFCs and async design docs enabling zero-meeting technical handoffs across US West, US East, and European engineering pods.",
      "• Delivered a multi-tenant permissions engine and audit trail in TypeScript and PostgreSQL, supporting 60K+ distributed workspace seats at 99.97% uptime.",
      "• Replaced 4 weekly status syncs with automated Linear + GitHub digest workflows and Loom release demos, reclaiming 6+ engineering hours per developer weekly.",
      "Full-Stack Software Engineer | NordicCloud Labs (Remote-First, EMEA) | Aug 2018 – Dec 2020",
      "• Built self-serve team billing and localized European VAT invoicing flows in React and Node.js, reducing support ticket volume by 43% across 11 countries.",
      "• Created reproducible Docker Compose devcontainers and onboarding runbooks, cutting first-PR ship time for remote hires from 9 days to 36 hours.",
      "• Led async code-review rotations and flaky-test quarantine automation, improving CI pass reliability from 81% to 97%.",
      "KEY REMOTE OUTCOMES",
      "• Engineering Handbook Maintainer — Documented 35+ production runbooks and ADR templates adopted across 6 distributed product squads.",
      "• Cross-Timezone Mentorship — Mentored 4 mid-level remote engineers in Brazil, Poland, and Canada using structured async PR pairing and weekly written check-ins.",
      "• Zero-Downtime Global Deploys — Standardised progressive feature rollouts with automated rollback triggers across 4-hour daily US/EU overlap windows.",
      "EDUCATION",
      "M.Sc. in Software Engineering | KTH Royal Institute of Technology | Stockholm, Sweden | Jun 2018",
      "B.Sc. in Computer Science | Uppsala University | Uppsala, Sweden | Jun 2016",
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
      "samira.hassan@research.org | (617) 555-0155 | Boston, MA | scholar.google.com/shassan | github.com/shassan",
      "RESEARCH INTERESTS",
      "Multimodal Information Retrieval, Constrained Structured Decoding, Long-Context Reasoning, and Rigorous Evaluation of Foundation Models.",
      "Bridging theoretical advances in alignment and retrieval-augmented architectures with low-latency, verifiable enterprise AI systems.",
      "EDUCATION",
      "Ph.D. in Machine Learning | Massachusetts Institute of Technology (MIT) | Cambridge, MA | May 2023",
      "• Dissertation: Grounded Multi-Hop Retrieval and Verifiable Decoding for Knowledge-Intensive Language Models (Advisor: Prof. A. Narayanan)",
      "B.S. in Computer Science & Mathematics (Summa Cum Laude) | Georgia Institute of Technology | Atlanta, GA | May 2018",
      "RESEARCH & INDUSTRY EXPERIENCE",
      "Applied AI Research Scientist | Veloce AI Labs | Boston, MA | Jul 2023 – Present",
      "• Developed grammar-constrained decoding kernels for 70B-parameter LLMs, improving structured JSON extraction F1 by +11.4 points at <4% throughput overhead.",
      "• Trained a unified multimodal document-layout retriever over 3.2M scientific PDFs, outperforming dense baselines by +9.8 Recall@5 on DocVQA and TabFact.",
      "• Transferred alignment calibration research into Veloce Enterprise Search, cutting ungrounded claim rates by 62% across 150K daily analyst queries.",
      "Graduate Research Assistant | MIT CSAIL Natural Language Group | Cambridge, MA | Sep 2018 – May 2023",
      "• Designed contrastively pre-trained passage rerankers achieving state-of-the-art MRR@10 on BEIR zero-shot retrieval benchmarks across 14 domains.",
      "• Built distributed multi-node PyTorch training pipelines on 64x A100 GPUs using FSDP, cutting pre-training wall-clock time by 38%.",
      "• Released two open-source evaluation benchmarks and corpora cited by 410+ follow-up academic papers and industry labs.",
      "PUBLICATIONS & PATENTS",
      "• Hassan, S., Patel, R., & Narayanan, A. (2024). \"Deterministic Grammar Decoding for Verifiable Enterprise Extraction.\" Proceedings of NeurIPS 2024 (Spotlight).",
      "• Hassan, S., & Chen, L. (2023). \"Layout-Aware Contrastive Retrieval on Heterogeneous Scientific Documents.\" ACL 2023 Main Conference.",
      "• Hassan, S., Kim, J., & Narayanan, A. (2022). \"Calibrated Abstention in Retrieval-Augmented Language Models.\" EMNLP 2022.",
      "• US Patent Application 18/419,204 (2024): \"Low-Overhead Finite-State Constrained Token Sampling for Distributed Transformer Serving.\"",
      "TECHNICAL STACK & GRANTS",
      "ML & Compute: PyTorch, JAX, Triton, vLLM, DeepSpeed, FSDP, HuggingFace Datasets, Weights & Biases, Slurm",
      "Languages & Math: Python, C++, CUDA, SQL, LaTeX, SciPy, Statistical Hypothesis Testing, Convex Optimization",
      "• MIT Presidential Graduate Fellowship (2018 – 2020) & NeurIPS Outstanding Reviewer Award (2023)",
      "• Principal Co-Investigator, Open Retrieval Benchmark Grant ($120K Compute Award, 2022)",
    ],
    printFontFamily: "serif",
  },
];

export function getResumeTemplateById(id?: string | null): ResumeTemplate {
  return (
    RESUME_TEMPLATES.find((tpl) => tpl.id === id) ?? RESUME_TEMPLATES[0]
  );
}
