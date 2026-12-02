export type ResumeTemplateId =
  | "classic-ats"
  | "modern-tech"
  | "executive-impact"
  | "graduate-ats"
  | "product-hybrid"
  | "academic-cv";

export type ResumeTemplate = {
  id: ResumeTemplateId;
  name: string;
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
    name: "Classic ATS Standard",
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
    formattingRules: `Use the Classic ATS Standard single-column structure:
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
    id: "modern-tech",
    name: "Modern Tech & Engineering",
    atsScore: "98/100",
    atsNumericScore: 98,
    bestFor: "Software, Frontend, Full-Stack, AI & DevOps",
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
    formattingRules: `Use the Modern Tech & Engineering single-column ATS format:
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
    atsScore: "97/100",
    atsNumericScore: 97,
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
    id: "graduate-ats",
    name: "Early-Career & Graduate",
    atsScore: "98/100",
    atsNumericScore: 98,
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
    formattingRules: `Use the Early-Career & Graduate single-column ATS format:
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
    atsScore: "97/100",
    atsNumericScore: 97,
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
    id: "academic-cv",
    name: "Research & Academic CV",
    atsScore: "96/100",
    atsNumericScore: 96,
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
    formattingRules: `Use the Research & Academic CV single-column ATS format:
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
