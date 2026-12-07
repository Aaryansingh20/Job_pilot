import { NextResponse } from "next/server";
import { getDefaultModelForProvider } from "@/lib/ai-providers";
import {
  clampInputText,
  extractLinksFromPdfBase64,
  generateStructuredJsonWithProvider,
  parseUploadedResumeFile,
} from "@/lib/ai-server";
import {
  checkAndConsumeRateLimit,
  getClientIdentifier,
} from "@/lib/rate-limit";
import { getResumeTemplateById } from "@/lib/resume-templates";
import type { FitVerdict, ProviderId } from "@/types/job-pilot";

type CreateResumePayload = {
  extracted_resume_text?: string;
  resume_quality_score: number;
  job_match_score: number;
  fit_verdict: FitVerdict;
  matched_skills: string[];
  missing_skills: string[];
  tailored_resume: string;
  cover_letter: string;
  improvement_tips: string[];
};

type ExtraProfileLink = {
  label?: string;
  url?: string;
};

type NamedEntryLink = {
  name?: string;
  url?: string;
};

type CustomResumeSection = {
  title?: string;
  content?: string;
};

type CandidateInput = {
  fullName?: string;
  email?: string;
  phone?: string;
  location?: string;
  linkedin?: string;
  github?: string;
  portfolio?: string;
  extraLinks?: ExtraProfileLink[];
  experienceLinks?: NamedEntryLink[];
  projectLinks?: NamedEntryLink[];
  summary?: string;
  skills?: string;
  experience?: string;
  education?: string;
  projects?: string;
  customSections?: CustomResumeSection[];
  sectionOrder?: string[];
};

type TopLevelProfileLinks = {
  linkedinUrl?: unknown;
  githubUrl?: unknown;
  portfolioUrl?: unknown;
  linkedin?: unknown;
  github?: unknown;
  portfolio?: unknown;
};

const MAX_PROFILE_LINK_CHARS = 200;
const MAX_EXTRA_LINKS = 10;
const MAX_EXTRA_LINK_LABEL_CHARS = 60;
const MAX_ENTRY_LINKS = 10;
const MAX_ENTRY_LINK_NAME_CHARS = 120;
const MAX_CUSTOM_SECTIONS = 10;
const MAX_CUSTOM_SECTION_TITLE_CHARS = 100;
const MAX_CUSTOM_SECTION_CONTENT_CHARS = 3000;
const MAX_SECTION_ORDER_ENTRIES = 20;
const MAX_SECTION_ORDER_CHARS = 60;

function clampSingleLine(value: unknown, maxChars: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, maxChars)
    .trim();
}

function clampProfileLink(value: unknown): string {
  return clampSingleLine(value, MAX_PROFILE_LINK_CHARS);
}

function clampSectionContent(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/\r\n?/g, "\n")
    .trim()
    .slice(0, MAX_CUSTOM_SECTION_CONTENT_CHARS)
    .trim();
}

function sanitizeExtraLinks(raw: unknown): ExtraProfileLink[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const cleaned: ExtraProfileLink[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const record = item as { label?: unknown; url?: unknown };
    const url = clampProfileLink(record.url);
    if (!url) continue;
    const label = clampSingleLine(record.label, MAX_EXTRA_LINK_LABEL_CHARS);
    cleaned.push({
      label: label || undefined,
      url,
    });
    if (cleaned.length >= MAX_EXTRA_LINKS) break;
  }
  return cleaned.length > 0 ? cleaned : undefined;
}

function sanitizeNamedEntryLinks(raw: unknown): NamedEntryLink[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const cleaned: NamedEntryLink[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const record = item as { name?: unknown; url?: unknown };
    const url = clampProfileLink(record.url);
    if (!url) continue;
    const name = clampSingleLine(record.name, MAX_ENTRY_LINK_NAME_CHARS);
    cleaned.push({
      name: name || undefined,
      url,
    });
    if (cleaned.length >= MAX_ENTRY_LINKS) break;
  }
  return cleaned.length > 0 ? cleaned : undefined;
}

function sanitizeCustomSections(raw: unknown): CustomResumeSection[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const cleaned: CustomResumeSection[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const record = item as { title?: unknown; content?: unknown };
    const content = clampSectionContent(record.content);
    if (!content) continue;
    const title = clampSingleLine(record.title, MAX_CUSTOM_SECTION_TITLE_CHARS);
    cleaned.push({
      title: title || "Additional Section",
      content,
    });
    if (cleaned.length >= MAX_CUSTOM_SECTIONS) break;
  }
  return cleaned.length > 0 ? cleaned : undefined;
}

function sanitizeSectionOrder(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const cleaned: string[] = [];
  for (const item of raw) {
    const section = clampSingleLine(item, MAX_SECTION_ORDER_CHARS);
    if (!section) continue;
    cleaned.push(section);
    if (cleaned.length >= MAX_SECTION_ORDER_ENTRIES) break;
  }
  return cleaned.length > 0 ? cleaned : undefined;
}

function mergeCandidateProfileLinks(
  rawCandidate: unknown,
  topLevel: TopLevelProfileLinks
): CandidateInput {
  const base: CandidateInput =
    rawCandidate &&
    typeof rawCandidate === "object" &&
    !Array.isArray(rawCandidate)
      ? (rawCandidate as CandidateInput)
      : {};

  const linkedin =
    clampProfileLink(base.linkedin) ||
    clampProfileLink(topLevel.linkedinUrl) ||
    clampProfileLink(topLevel.linkedin);
  const github =
    clampProfileLink(base.github) ||
    clampProfileLink(topLevel.githubUrl) ||
    clampProfileLink(topLevel.github);
  const portfolio =
    clampProfileLink(base.portfolio) ||
    clampProfileLink(topLevel.portfolioUrl) ||
    clampProfileLink(topLevel.portfolio);

  return {
    ...base,
    experience: typeof base.experience === "string" ? base.experience : undefined,
    projects: typeof base.projects === "string" ? base.projects : undefined,
    linkedin: linkedin || undefined,
    github: github || undefined,
    portfolio: portfolio || undefined,
    extraLinks: sanitizeExtraLinks(base.extraLinks),
    experienceLinks: sanitizeNamedEntryLinks(base.experienceLinks),
    projectLinks: sanitizeNamedEntryLinks(base.projectLinks),
    customSections: sanitizeCustomSections(base.customSections),
    sectionOrder: sanitizeSectionOrder(base.sectionOrder),
  };
}

function buildProfileLinksBlock(
  candidate: CandidateInput,
  mode: "scratch" | "old-resume"
): string {
  const extraLinkLines = (candidate.extraLinks ?? [])
    .filter((link) => Boolean(link?.url?.trim()))
    .map((link) => `- ${link.label?.trim() || "Link"}: ${link.url!.trim()}`);

  const providedLinks = [
    candidate.linkedin ? `- LinkedIn: ${candidate.linkedin}` : null,
    candidate.github ? `- GitHub: ${candidate.github}` : null,
    candidate.portfolio ? `- Portfolio: ${candidate.portfolio}` : null,
    ...extraLinkLines,
  ].filter((line): line is string => Boolean(line));

  if (providedLinks.length > 0) {
    return `PROFILE LINKS TO INCLUDE:
${providedLinks.join("\n")}
- Format each link in the contact/header line of "tailored_resume" as a clean markdown embedded link (e.g., [LinkedIn](https://...), [GitHub](https://...), [Portfolio](https://...), [LeetCode](https://...), or [Label](https://...) for custom links), separated by " | " alongside email/phone/location, so the visible resume shows clean anchor words instead of raw long URLs.
- Preserve the EXACT user-provided URLs inside (...) and include ONLY these provided URLs. Never modify them or invent fake URLs if any link is omitted.`;
  }

  if (mode === "old-resume") {
    return `PROFILE LINKS TO INCLUDE:
- None explicitly provided. Include only real URLs verified verbatim in the source resume if present, formatted as clean markdown embedded links (e.g., [LinkedIn](https://...), [GitHub](https://...), [Portfolio](https://...), [LeetCode](https://...)) in the contact/header line of "tailored_resume" (separated by " | ") so the visible resume shows clean anchor words instead of raw long URLs while preserving the exact URLs inside (...) — never invent fake URLs if omitted.`;
  }

  return `PROFILE LINKS TO INCLUDE:
- None provided. Never invent or add fake LinkedIn, GitHub, or Portfolio URLs in the contact/header line of "tailored_resume" when omitted.`;
}

function buildEntryLinksBlock(
  heading: string,
  entries: NamedEntryLink[] | undefined,
  targetSection: string
): string {
  const validEntries = (entries ?? []).filter((entry) =>
    Boolean(entry?.url?.trim())
  );
  if (validEntries.length === 0) return "";

  const lines = validEntries.map(
    (entry) => `- ${entry.name?.trim() || targetSection}: ${entry.url!.trim()}`
  );

  return `${heading}:
${lines.join("\n")}
- Format each provided URL inline on its matching ${targetSection} entry line in "tailored_resume" as a clean markdown embedded link (e.g., [Company Name](https://...) for Experience or [Project Name](https://...) for Project), so the visible resume shows clean anchor words instead of raw long URLs.
- Preserve the EXACT user-provided URLs inside (...) and include ONLY these provided URLs; never modify them or invent fake URLs.`;
}

function buildCustomSectionsBlock(candidate: CandidateInput): string {
  const sections = (candidate.customSections ?? []).filter((section) =>
    Boolean(section?.content?.trim())
  );
  if (sections.length === 0) return "";

  const formatted = sections
    .map(
      (section) =>
        `### ${section.title?.trim() || "Additional Section"}\n${section.content!.trim()}`
    )
    .join("\n\n");

  return `CUSTOM SECTIONS TO INCLUDE:
Preserve and include these user-provided sections in "tailored_resume" using ALL CAPS section headers (e.g., CERTIFICATIONS, PUBLICATIONS, AWARDS, LANGUAGES) and clean "• " bullets where appropriate, without inventing extra facts:
${formatted}`;
}

function hasCandidateExperience(candidate: CandidateInput): boolean {
  return Boolean(
    candidate.experience?.trim() ||
      (candidate.experienceLinks && candidate.experienceLinks.length > 0)
  );
}

function hasCandidateProjects(candidate: CandidateInput): boolean {
  return Boolean(
    candidate.projects?.trim() ||
      (candidate.projectLinks && candidate.projectLinks.length > 0)
  );
}

const STRICT_SECTION_GROUNDING_RULES = `STRICT SECTION GROUNDING RULES:
- The ATS template is ONLY a layout, typography, and structural pattern — NEVER copy sample entries from the template or output bracketed placeholders like [Project Name], [Company], or [Role].
- Keep Experience (EXPERIENCE / PROFESSIONAL EXPERIENCE) and Projects (PROJECTS / KEY PROJECTS) as strictly separate sections when both exist; NEVER merge projects into Experience or work experience into Projects.
- Conditional Inclusion:
  * Include an Experience section ONLY if the candidate actually provided work experience (in oldResumeText / uploaded resume or candidate.experience / experience links). If they have no work experience (e.g., student/fresher with only projects), OMIT the Experience section completely.
  * Include a Projects section ONLY if the candidate actually provided projects or project links (in oldResumeText / uploaded resume or ADDITIONAL PROJECTS / candidate.projects / project links). Even if the selected ATS template does not list a PROJECTS section by default (e.g. Classic Chronological ATS), ALWAYS include a dedicated \`PROJECTS\` section whenever the source resume OR ADDITIONAL PROJECTS contains projects or project links. If they have experience only and provided NO projects, OMIT the Projects section completely.`;

function buildSectionOrderBlock(
  candidate: CandidateInput,
  mode: "scratch" | "old-resume"
): string {
  const hasExperience = hasCandidateExperience(candidate);
  const hasProjects = hasCandidateProjects(candidate);

  const order = (candidate.sectionOrder ?? []).filter((section) => {
    if (mode === "old-resume") {
      return true;
    }
    const normalized = section.trim().toLowerCase();
    if (
      !hasExperience &&
      (normalized === "work experience" || normalized === "experience")
    ) {
      return false;
    }
    if (!hasProjects && normalized === "projects") {
      return false;
    }
    return true;
  });
  if (order.length === 0) return "";

  const numbered = order
    .map((section, index) => `${index + 1}. ${section}`)
    .join("\n");

  return `SECTION ORDER (FOLLOW THIS EXACT TOP-TO-BOTTOM ORDER):
Place the sections in "tailored_resume" in this exact user-chosen top-to-bottom order (overriding the template's default section order):
${numbered}`;
}

export async function POST(request: Request) {
  const clientId = getClientIdentifier(request);
  const limit = checkAndConsumeRateLimit(clientId);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: limit.reason },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSeconds ?? 60),
          "X-RateLimit-Remaining-Minute": "0",
          "X-RateLimit-Remaining-Day": String(limit.remainingDay),
        },
      }
    );
  }

  try {
    const contentType = request.headers.get("content-type") || "";

    let provider: ProviderId = "gemini";
    let model = "";
    let mode: "scratch" | "old-resume" = "scratch";
    let jobTitle = "";
    let company = "";
    let jobDescription = "";
    let tone = "Confident";
    let oldResumeText = "";
    let upgradeNotes = "";
    let templateId = "classic-ats";
    let templateGuidance = "";
    let file: File | null = null;
    let candidate: CandidateInput = {};

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      provider = form.get("provider") === "groq" ? "groq" : "gemini";
      model = String(form.get("model") || "");
      mode = form.get("mode") === "old-resume" ? "old-resume" : "scratch";
      jobTitle = String(form.get("jobTitle") || "");
      company = String(form.get("company") || "");
      jobDescription = clampInputText(String(form.get("jobDescription") || ""));
      tone = String(form.get("tone") || "Confident");
      oldResumeText = clampInputText(String(form.get("oldResumeText") || ""));
      upgradeNotes = String(form.get("upgradeNotes") || "").slice(0, 600);
      templateId = String(form.get("templateId") || "classic-ats");
      templateGuidance = String(
        form.get("templateGuidance") || form.get("templateRules") || ""
      ).slice(0, 2000);
      const uploaded = form.get("file");
      if (uploaded instanceof File && uploaded.size > 0) {
        file = uploaded;
      }
      const candidateRaw = form.get("candidate");
      const parsedCandidate =
        typeof candidateRaw === "string" && candidateRaw.trim()
          ? JSON.parse(candidateRaw)
          : undefined;
      candidate = mergeCandidateProfileLinks(parsedCandidate, {
        linkedinUrl: form.get("linkedinUrl"),
        githubUrl: form.get("githubUrl"),
        portfolioUrl: form.get("portfolioUrl"),
        linkedin: form.get("linkedin"),
        github: form.get("github"),
        portfolio: form.get("portfolio"),
      });
    } else {
      const body = (await request.json()) as {
        provider?: ProviderId;
        model?: string;
        mode?: "scratch" | "old-resume";
        jobTitle?: string;
        company?: string;
        jobDescription?: string;
        tone?: string;
        oldResumeText?: string;
        upgradeNotes?: string;
        templateId?: string;
        templateRules?: string;
        templateGuidance?: string;
        linkedinUrl?: string;
        githubUrl?: string;
        portfolioUrl?: string;
        linkedin?: string;
        github?: string;
        portfolio?: string;
        candidate?: CandidateInput;
      };
      provider = body.provider === "groq" ? "groq" : "gemini";
      model = body.model || "";
      mode = body.mode === "old-resume" ? "old-resume" : "scratch";
      jobTitle = body.jobTitle || "";
      company = body.company || "";
      jobDescription = clampInputText(body.jobDescription || "");
      tone = body.tone || "Confident";
      oldResumeText = clampInputText(body.oldResumeText || "");
      upgradeNotes = (body.upgradeNotes || "").slice(0, 600);
      templateId = body.templateId || "classic-ats";
      templateGuidance = (
        body.templateGuidance ||
        body.templateRules ||
        ""
      ).slice(0, 2000);
      candidate = mergeCandidateProfileLinks(body.candidate, {
        linkedinUrl: body.linkedinUrl,
        githubUrl: body.githubUrl,
        portfolioUrl: body.portfolioUrl,
        linkedin: body.linkedin,
        github: body.github,
        portfolio: body.portfolio,
      });
    }

    let inlineFile: { mimeType: string; base64Data: string } | null = null;
    if (file) {
      const parsed = await parseUploadedResumeFile(file);
      if (parsed.textChunk) {
        oldResumeText = clampInputText(
          `${oldResumeText ? `${oldResumeText}\n\n` : ""}${parsed.textChunk}`
        );
      }
      if (parsed.inlineFile) {
        inlineFile = parsed.inlineFile;
      }
    }

    const extractedLinks =
      inlineFile?.mimeType === "application/pdf"
        ? extractLinksFromPdfBase64(inlineFile.base64Data)
        : [];

    if (mode === "old-resume") {
      if (!inlineFile && !oldResumeText) {
        return NextResponse.json(
          {
            error:
              "Upload your old resume PDF/file or paste your old resume text to rebuild it.",
          },
          { status: 400 }
        );
      }
    } else if (
      !candidate.fullName?.trim() ||
      (!candidate.experience?.trim() && !candidate.projects?.trim())
    ) {
      return NextResponse.json(
        {
          error:
            "Full name and either experience or project details are required to build your resume.",
        },
        { status: 400 }
      );
    }

    const template = getResumeTemplateById(templateId);
    const resolvedRules = templateGuidance.trim() || template.formattingRules;

    const templateBlock = `ATS TEMPLATE SPECIFICATION:
- Template Name: ${template.name} (${template.id}, benchmark ATS parseability: ${template.atsScore})
- Best For: ${template.bestFor}
- Required Section Order: ${template.sectionOrder.join(" -> ")}
- Formatting & ATS Rules:
${resolvedRules}
- Output plain text ONLY inside "tailored_resume" (no Markdown code fences, no Markdown tables, no emojis, no ASCII art boxes). Use ALL CAPS section headers on their own line and clean "• " bullets so ATS parsers and single-column PDF printouts read every line cleanly.`;

    const profileLinksBlock = buildProfileLinksBlock(candidate, mode);
    const experienceLinksBlock = buildEntryLinksBlock(
      "EXPERIENCE / COMPANY LINKS",
      candidate.experienceLinks,
      "Experience"
    );
    const projectLinksBlock = buildEntryLinksBlock(
      "PROJECT / GITHUB LINKS",
      candidate.projectLinks,
      "Project"
    );
    const customSectionsBlock = buildCustomSectionsBlock(candidate);
    const sectionOrderBlock = buildSectionOrderBlock(candidate, mode);
    const hasExperience = hasCandidateExperience(candidate);
    const hasProjects = hasCandidateProjects(candidate);
    const additionalExperienceBlock = candidate.experience?.trim()
      ? `ADDITIONAL EXPERIENCE TO MERGE:\n${clampInputText(candidate.experience)}`
      : "";
    const additionalProjectsBlock = candidate.projects?.trim()
      ? `ADDITIONAL PROJECTS TO MERGE:\n${clampInputText(candidate.projects)}`
      : "";
    const experienceBlock = hasExperience
      ? `- Experience:\n${clampInputText(candidate.experience || "")}`
      : "- Experience: NONE PROVIDED (omit Experience section completely)";
    const projectsBlock = hasProjects
      ? `- Projects:\n${clampInputText(candidate.projects || "")}`
      : "- Projects: NONE PROVIDED (omit Projects section completely)";
    const extractedPdfLinksBlock =
      extractedLinks.length > 0
        ? `EXTRACTED EMBEDDED PDF LINKS (preserve real clickable URLs in "tailored_resume" where relevant):\n${extractedLinks.map((url) => `- ${url}`).join("\n")}`
        : "";
    const oldResumeExtraBlocks = [
      profileLinksBlock,
      additionalExperienceBlock,
      additionalProjectsBlock,
      experienceLinksBlock,
      projectLinksBlock,
      extractedPdfLinksBlock,
      customSectionsBlock,
      sectionOrderBlock,
    ]
      .filter(Boolean)
      .join("\n\n");
    const scratchExtraBlocks = [
      profileLinksBlock,
      experienceLinksBlock,
      projectLinksBlock,
      extractedPdfLinksBlock,
      customSectionsBlock,
      sectionOrderBlock,
    ]
      .filter(Boolean)
      .join("\n\n");

    const prompt =
      mode === "old-resume"
        ? `You are Job Pilot's ATS Resume & Cover Letter Rebuilder.
Rebuild, modernize, and tailor the user's OLD RESUME for the target job below using the selected ATS template. Keep EVERY fact, employer, date, degree, and metric strictly grounded in the source resume and any user-provided additional sections below—NEVER invent fake experience.

TARGET JOB:
- Role: ${jobTitle || "Target Role"}
- Company: ${company || "Hiring Company"}
- Tone: ${tone}
- Job Description:
${jobDescription || "General role alignment"}

${templateBlock}

${STRICT_SECTION_GROUNDING_RULES}

USER REBUILD PREFERENCES:
${upgradeNotes.trim() || "Modernize structure, sharpen impact bullets, maximize ATS keyword clarity, and tailor to the target role."}

${oldResumeExtraBlocks}

${oldResumeText ? `OLD RESUME TEXT:\n${oldResumeText}` : "Use the attached old resume document above."}

Score the rebuilt tailored resume honestly for overall ATS quality ("resume_quality_score") and directly against the target Job Description ("job_match_score", "matched_skills", "missing_skills", "fit_verdict").

Return ONLY valid JSON matching this schema:
{
  "extracted_resume_text": "Clean plain-text transcription of the old resume",
  "resume_quality_score": 0-100 integer,
  "job_match_score": 0-100 integer,
  "fit_verdict": "Strong Fit" | "Good Fit" | "Partial Fit" | "Low Fit",
  "matched_skills": ["Skills matching the JD"],
  "missing_skills": ["JD skills not present in source resume"],
  "tailored_resume": "Complete rebuilt, ATS-ready plain-text resume following the template specification above",
  "cover_letter": "Complete tailored cover letter for this specific job and company",
  "improvement_tips": ["2-4 concise notes on what was improved and any remaining gaps"]
}`
        : `You are Job Pilot's ATS Resume & Cover Letter Builder.
Create an ATS-friendly, job-specific resume AND matching cover letter following the selected ATS template and strictly grounded in the candidate's facts below. Never invent degrees, employers, dates, or fake metrics.

TARGET JOB:
- Role: ${jobTitle || "Target Role"}
- Company: ${company || "Hiring Company"}
- Tone: ${tone}
- Job Description:
${jobDescription || "General role alignment"}

${templateBlock}

${STRICT_SECTION_GROUNDING_RULES}

CANDIDATE PROFILE:
- Name: ${candidate.fullName}
- Email: ${candidate.email || ""}
- Phone: ${candidate.phone || ""}
- Location: ${candidate.location || ""}
- Summary / Goal: ${candidate.summary || ""}
- Skills: ${candidate.skills || ""}
${experienceBlock}
${projectsBlock}
- Education:
${clampInputText(candidate.education || "")}

${scratchExtraBlocks}

Score the generated resume honestly for overall ATS quality ("resume_quality_score") and directly against the target Job Description ("job_match_score", "matched_skills", "missing_skills", "fit_verdict").

Return ONLY valid JSON matching this schema:
{
  "resume_quality_score": 0-100 integer,
  "job_match_score": 0-100 integer,
  "fit_verdict": "Strong Fit" | "Good Fit" | "Partial Fit" | "Low Fit",
  "matched_skills": ["Skills matching the JD"],
  "missing_skills": ["JD skills not present in candidate background"],
  "tailored_resume": "Complete formatted plain-text resume following the template specification above",
  "cover_letter": "Complete tailored cover letter for this specific job and company",
  "improvement_tips": ["2-4 brief suggestions to strengthen the application further"]
}`;

    const resolvedModel = model.trim() || getDefaultModelForProvider(provider);
    const { data: parsed, modelUsed } =
      await generateStructuredJsonWithProvider<CreateResumePayload>({
        provider,
        model: resolvedModel,
        prompt,
        inlineFile,
        validate: (payload) =>
          Boolean(
            payload?.tailored_resume &&
              payload.tailored_resume.trim().length >= 40
          ),
      });

    const clamp = (n: number) =>
      Math.max(0, Math.min(100, Math.round(Number(n) || 0)));

    return NextResponse.json(
      {
        model_used: modelUsed,
        template_id: template.id,
        template_name: template.name,
        extracted_resume_text:
          parsed.extracted_resume_text || oldResumeText || "",
        extracted_links: extractedLinks,
        resume_quality_score: clamp(parsed.resume_quality_score),
        job_match_score: clamp(parsed.job_match_score),
        fit_verdict: parsed.fit_verdict || "Good Fit",
        matched_skills: Array.isArray(parsed.matched_skills)
          ? parsed.matched_skills
          : [],
        missing_skills: Array.isArray(parsed.missing_skills)
          ? parsed.missing_skills
          : [],
        tailored_resume: parsed.tailored_resume || "",
        cover_letter: parsed.cover_letter || "",
        improvement_tips: Array.isArray(parsed.improvement_tips)
          ? parsed.improvement_tips
          : [],
      },
      {
        headers: {
          "X-RateLimit-Remaining-Minute": String(limit.remainingMinute),
          "X-RateLimit-Remaining-Day": String(limit.remainingDay),
        },
      }
    );
  } catch (err) {
    const status =
      typeof (err as { status?: number })?.status === "number"
        ? (err as { status: number }).status
        : 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to build resume." },
      { status }
    );
  }
}
