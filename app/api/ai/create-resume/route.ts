import { NextResponse } from "next/server";
import { getDefaultModelForProvider } from "@/lib/ai-providers";
import {
  clampInputText,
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
    let candidate: {
      fullName?: string;
      email?: string;
      phone?: string;
      location?: string;
      summary?: string;
      skills?: string;
      experience?: string;
      education?: string;
      projects?: string;
    } = {};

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
      if (typeof candidateRaw === "string" && candidateRaw.trim()) {
        candidate = JSON.parse(candidateRaw) as typeof candidate;
      }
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
        candidate?: typeof candidate;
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
      candidate = body.candidate || {};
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
    } else if (!candidate.fullName?.trim() || !candidate.experience?.trim()) {
      return NextResponse.json(
        {
          error:
            "Full name and experience details are required to build your resume.",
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

    const prompt =
      mode === "old-resume"
        ? `You are Job Pilot's ATS Resume & Cover Letter Rebuilder.
Rebuild, modernize, and tailor the user's OLD RESUME for the target job below using the selected ATS template. Keep EVERY fact, employer, date, degree, and metric strictly grounded in the source resume—NEVER invent fake experience.

TARGET JOB:
- Role: ${jobTitle || "Target Role"}
- Company: ${company || "Hiring Company"}
- Tone: ${tone}
- Job Description:
${jobDescription || "General role alignment"}

${templateBlock}

USER REBUILD PREFERENCES:
${upgradeNotes.trim() || "Modernize structure, sharpen impact bullets, maximize ATS keyword clarity, and tailor to the target role."}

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

CANDIDATE PROFILE:
- Name: ${candidate.fullName}
- Email: ${candidate.email || ""}
- Phone: ${candidate.phone || ""}
- Location: ${candidate.location || ""}
- Summary / Goal: ${candidate.summary || ""}
- Skills: ${candidate.skills || ""}
- Experience:
${clampInputText(candidate.experience || "")}
- Projects:
${clampInputText(candidate.projects || "")}
- Education:
${clampInputText(candidate.education || "")}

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
