"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileCheck2,
  FileText,
  LayoutTemplate,
  Loader2,
  Printer,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
  XCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  AI_PROVIDERS,
  getDefaultModelForProvider,
  getProviderConfig,
} from "@/lib/ai-providers";
import { useJobPilot } from "@/lib/job-pilot-store";
import {
  getResumeTemplateById,
  RESUME_TEMPLATE_CATEGORIES,
  RESUME_TEMPLATES,
  type ResumeTemplate,
  type ResumeTemplateCategory,
  type ResumeTemplateId,
} from "@/lib/resume-templates";
import type { FitVerdict, ProviderId } from "@/types/job-pilot";

const TONES = ["Confident", "Concise", "Technical", "Executive"] as const;

// Calm translucent glass tokens matching `/` and `/jobs`
const GLASS_SURFACE_CLASS =
  "rounded-2xl border border-black/[0.09] bg-white/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_42px_-20px_rgba(11,14,13,0.10)] backdrop-blur-[12px] dark:border-white/[0.10] dark:border-t-white/[0.16] dark:border-l-white/[0.14] dark:bg-white/[0.045] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_20px_48px_-20px_rgba(0,0,0,0.55)]";

const GLASS_INNER_CARD_CLASS =
  "rounded-xl border border-black/[0.08] bg-white/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:border-white/[0.08] dark:border-t-white/[0.13] dark:bg-white/[0.03] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]";

const GLASS_PILL_BUTTON_CLASS =
  "h-9 rounded-full border border-black/[0.09] bg-white/60 px-4 text-xs font-medium text-muted-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] transition-[border-color,background-color,color,transform] duration-200 hover:-translate-y-0.5 hover:border-black/[0.18] hover:bg-white/85 hover:text-foreground sm:text-sm dark:border-white/[0.10] dark:border-t-white/[0.16] dark:bg-white/[0.045] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] dark:hover:border-white/[0.22] dark:hover:bg-white/[0.08] dark:hover:text-foreground";

const GLASS_SELECT_CLASS =
  "flex h-10 w-full min-w-0 cursor-pointer rounded-full border border-black/[0.09] bg-white/60 px-4 text-sm font-medium text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] outline-none transition-[border-color,background-color] duration-150 hover:border-black/[0.18] focus-visible:border-[var(--accent,var(--primary))]/60 focus-visible:ring-2 focus-visible:ring-[var(--accent,var(--primary))]/20 dark:border-white/[0.10] dark:border-t-white/[0.16] dark:bg-white/[0.045] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] dark:hover:border-white/[0.22] dark:[color-scheme:dark]";

const GLASS_INPUT_CLASS =
  "h-10 rounded-xl border border-black/[0.09] bg-white/60 text-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] transition-[border-color,background-color] duration-150 focus-visible:border-[var(--accent,var(--primary))]/60 dark:border-white/[0.10] dark:bg-white/[0.035] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]";

const GLASS_TEXTAREA_CLASS =
  "rounded-xl border border-black/[0.09] bg-white/60 text-sm leading-relaxed shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] transition-[border-color,background-color] duration-150 focus-visible:border-[var(--accent,var(--primary))]/60 dark:border-white/[0.10] dark:bg-white/[0.035] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]";

const PRIMARY_PILL_CTA_CLASS =
  "group relative h-10 overflow-hidden rounded-full border border-transparent bg-[var(--accent,var(--primary))] px-5 text-sm font-medium text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_24px_-6px_color-mix(in_srgb,var(--accent,var(--primary))_60%,transparent)] transition-[transform,box-shadow,opacity] duration-200 hover:-translate-y-0.5 hover:bg-[var(--accent,var(--primary))] hover:shadow-[0_0_32px_-4px_color-mix(in_srgb,var(--accent,var(--primary))_80%,transparent)]";

type BuilderResult = {
  model_used: string;
  template_id?: string;
  template_name?: string;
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

function scoreColor(score: number) {
  if (score >= 80) return "text-emerald-600 dark:text-emerald-400";
  if (score >= 60) return "text-sky-600 dark:text-sky-400";
  if (score >= 40) return "text-amber-600 dark:text-amber-400";
  return "text-rose-600 dark:text-rose-400";
}

function barColor(score: number) {
  if (score >= 80) return "bg-emerald-500";
  if (score >= 60) return "bg-sky-500";
  if (score >= 40) return "bg-amber-500";
  return "bg-rose-500";
}

function verdictClasses(verdict: FitVerdict) {
  switch (verdict) {
    case "Strong Fit":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
    case "Good Fit":
      return "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300";
    case "Partial Fit":
      return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300";
    case "Low Fit":
      return "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300";
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isSectionHeading(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 56) return false;
  if (/^[•\-*]/.test(trimmed)) return false;
  if (trimmed.includes("@") || trimmed.includes("http")) return false;
  const alphaOnly = trimmed.replace(/[^A-Za-z]/g, "");
  if (alphaOnly.length < 3) return false;
  return trimmed === trimmed.toUpperCase() && !trimmed.endsWith(".");
}

function formatResumeTextToAtsHtml(
  content: string,
  docKind: "resume" | "cover",
  title: string,
  template: ResumeTemplate
): string {
  const fontStack =
    template.printFontFamily === "serif"
      ? '"Georgia", "Times New Roman", Times, serif'
      : '"Inter", "Segoe UI", -apple-system, BlinkMacSystemFont, Arial, sans-serif';

  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: string[] = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      blocks.push("</ul>");
      inList = false;
    }
  };

  if (docKind === "cover") {
    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        blocks.push('<div class="spacer"></div>');
      } else {
        blocks.push(`<p class="cover-p">${escapeHtml(trimmed)}</p>`);
      }
    }
  } else {
    let headerLineCount = 0;
    let passedFirstSection = false;

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        closeList();
        continue;
      }

      if (isSectionHeading(trimmed) && headerLineCount > 0) {
        closeList();
        passedFirstSection = true;
        blocks.push(`<h2>${escapeHtml(trimmed)}</h2>`);
        continue;
      }

      if (!passedFirstSection && headerLineCount < 3) {
        closeList();
        if (headerLineCount === 0) {
          blocks.push(`<h1 class="candidate-name">${escapeHtml(trimmed)}</h1>`);
        } else {
          blocks.push(`<p class="contact-line">${escapeHtml(trimmed)}</p>`);
        }
        headerLineCount += 1;
        continue;
      }

      if (/^[•\-*]\s+/.test(trimmed)) {
        if (!inList) {
          blocks.push("<ul>");
          inList = true;
        }
        const bulletBody = trimmed.replace(/^[•\-*]\s+/, "");
        blocks.push(`<li>${escapeHtml(bulletBody)}</li>`);
      } else {
        closeList();
        const looksLikeRoleLine =
          trimmed.includes("|") ||
          /\b(19|20)\d{2}\b/.test(trimmed) ||
          /Present/i.test(trimmed);
        blocks.push(
          `<p class="${looksLikeRoleLine ? "role-line" : "body-line"}">${escapeHtml(trimmed)}</p>`
        );
      }
    }
    closeList();
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page {
      size: letter;
      margin: 0.55in 0.65in;
    }
    * {
      box-sizing: border-box;
    }
    body {
      margin: 0;
      padding: 0;
      background: #f3f4f6;
      color: #111827;
      font-family: ${fontStack};
      font-size: 10.5pt;
      line-height: 1.42;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 10;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 20px;
      background: #111827;
      color: #f9fafb;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 13px;
    }
    .toolbar button {
      border: 0;
      border-radius: 6px;
      padding: 7px 14px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      background: #3b82f6;
      color: #ffffff;
    }
    .sheet {
      max-width: 8.5in;
      margin: 20px auto;
      background: #ffffff;
      padding: 0.55in 0.65in;
      box-shadow: 0 8px 30px rgba(0, 0, 0, 0.08);
    }
    h1.candidate-name {
      margin: 0 0 4px 0;
      font-size: 18pt;
      font-weight: 700;
      letter-spacing: 0.02em;
      color: #0f172a;
    }
    p.contact-line {
      margin: 0 0 3px 0;
      font-size: 9.5pt;
      color: #374151;
    }
    h2 {
      margin: 13px 0 6px 0;
      padding-bottom: 3px;
      border-bottom: 1.25px solid #1f2937;
      font-size: 10.5pt;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: #0f172a;
      page-break-after: avoid;
    }
    p.role-line {
      margin: 8px 0 3px 0;
      font-weight: 600;
      color: #111827;
      page-break-after: avoid;
    }
    p.body-line {
      margin: 3px 0 5px 0;
      color: #1f2937;
    }
    p.cover-p {
      margin: 0 0 10px 0;
      font-size: 10.5pt;
      line-height: 1.55;
      color: #1f2937;
    }
    .spacer {
      height: 6px;
    }
    ul {
      margin: 3px 0 7px 0;
      padding-left: 18px;
    }
    li {
      margin: 2.5px 0;
      color: #1f2937;
    }
    @media print {
      body {
        background: #ffffff;
      }
      .toolbar {
        display: none !important;
      }
      .sheet {
        margin: 0;
        padding: 0;
        box-shadow: none;
        max-width: 100%;
      }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span>ATS Single-Column Sheet · ${escapeHtml(template.name)} (${escapeHtml(template.atsScore)})</span>
    <button onclick="window.print()">Print / Save as PDF</button>
  </div>
  <main class="sheet">
    ${blocks.join("\n    ")}
  </main>
  <script>
    window.addEventListener("load", function () {
      setTimeout(function () { window.print(); }, 220);
    });
  </script>
</body>
</html>`;
}

type TemplateCardProps = {
  template: ResumeTemplate;
  isSelected: boolean;
  onSelect: (id: ResumeTemplateId) => void;
};

const TemplateCard = React.memo(function TemplateCard({
  template,
  isSelected,
  onSelect,
}: TemplateCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(template.id)}
      aria-pressed={isSelected}
      className={`group flex flex-col justify-between gap-3.5 rounded-xl border p-4 text-left transition-[border-color,background-color,box-shadow] duration-150 ${
        isSelected
          ? "border-[var(--accent,var(--primary))]/50 bg-white/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_10px_28px_-14px_rgba(11,14,13,0.18)] ring-1 ring-[var(--accent,var(--primary))]/30 dark:border-white/30 dark:border-t-white/40 dark:bg-white/[0.09] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_12px_32px_-16px_rgba(0,0,0,0.6)] dark:ring-white/20"
          : "border-black/[0.08] bg-white/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] hover:border-black/[0.16] hover:bg-white/70 dark:border-white/[0.08] dark:border-t-white/[0.13] dark:bg-white/[0.03] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:hover:border-white/[0.18] dark:hover:bg-white/[0.06]"
      }`}
    >
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-semibold tracking-tight text-foreground">
              {template.name}
            </span>
            {isSelected && (
              <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            )}
          </div>
          <span className="shrink-0 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
            ATS {template.atsScore}
          </span>
        </div>

        <p className="line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">
          {template.summary}
        </p>

        <div className="text-xs text-muted-foreground/90">
          <span className="font-medium text-foreground/80">Best for:</span>{" "}
          {template.bestFor}
        </div>
      </div>

      <div className="border-t border-black/[0.06] pt-2.5 text-[11px] leading-relaxed text-muted-foreground dark:border-white/[0.07]">
        <span className="mr-1.5 font-medium text-foreground/70">Flow:</span>
        {template.sectionOrder.map((sec, i) => (
          <React.Fragment key={sec}>
            {i > 0 && (
              <span aria-hidden="true" className="mx-1 text-muted-foreground/45">
                ·
              </span>
            )}
            <span>
              {i + 1}. {sec}
            </span>
          </React.Fragment>
        ))}
      </div>
    </button>
  );
});

export default function ResumeBuilderPage() {
  const {
    settings,
    documents,
    addDocument,
    selectedJob,
    workspaceDraft,
    setWorkspaceDraft,
    addRunToHistory,
    saveToApplied,
  } = useJobPilot();

  const [selectedTemplateId, setSelectedTemplateId] =
    React.useState<ResumeTemplateId>("classic-ats");
  const [templateCategory, setTemplateCategory] = React.useState<
    "All" | ResumeTemplateCategory
  >("All");
  const [showTemplatePreview, setShowTemplatePreview] = React.useState(false);

  const [buildMode, setBuildMode] = React.useState<"old-resume" | "scratch">(
    "old-resume"
  );
  const [jobTitle, setJobTitle] = React.useState(
    selectedJob?.title || workspaceDraft.role || ""
  );
  const [company, setCompany] = React.useState(
    selectedJob?.company || workspaceDraft.company || ""
  );
  const [jobDescription, setJobDescription] = React.useState(
    selectedJob?.fullDescription || workspaceDraft.jobDescription || ""
  );
  const [provider, setProvider] = React.useState<ProviderId>(
    workspaceDraft.provider
  );
  const [modelId, setModelId] = React.useState(workspaceDraft.geminiModel);
  const [tone, setTone] = React.useState<(typeof TONES)[number]>("Confident");

  // Old Resume mode state
  const [oldResumeFile, setOldResumeFile] = React.useState<File | null>(null);
  const [oldResumeText, setOldResumeText] = React.useState(
    workspaceDraft.resumeText || ""
  );
  const [upgradeNotes, setUpgradeNotes] = React.useState("");

  // From Scratch mode state
  const [fullName, setFullName] = React.useState(settings.name || "");
  const [email, setEmail] = React.useState(settings.email || "");
  const [phone, setPhone] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [summary, setSummary] = React.useState("");
  const [skills, setSkills] = React.useState("");
  const [experience, setExperience] = React.useState("");
  const [projects, setProjects] = React.useState("");
  const [education, setEducation] = React.useState("");

  const [isBuilding, setIsBuilding] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<BuilderResult | null>(null);
  const [activeTab, setActiveTab] = React.useState<"resume" | "cover">("resume");
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [savedApplied, setSavedApplied] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const activeProviderConfig = getProviderConfig(provider);
  const selectedTemplate = getResumeTemplateById(selectedTemplateId);
  const filteredTemplates = React.useMemo(
    () =>
      templateCategory === "All"
        ? RESUME_TEMPLATES
        : RESUME_TEMPLATES.filter((tpl) => tpl.category === templateCategory),
    [templateCategory]
  );

  React.useEffect(() => {
    if (!showTemplatePreview) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowTemplatePreview(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showTemplatePreview]);

  const handleBuild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (buildMode === "old-resume") {
      if (!oldResumeFile && !oldResumeText.trim()) {
        setErrorMsg(
          "Upload your old resume PDF/file or paste your old resume text."
        );
        return;
      }
    } else if (!fullName.trim() || !experience.trim()) {
      setErrorMsg("Enter at least your full name and experience details.");
      return;
    }

    setErrorMsg(null);
    setSavedApplied(false);
    setIsBuilding(true);

    try {
      let res: Response;
      if (buildMode === "old-resume") {
        const formData = new FormData();
        formData.append("provider", provider);
        formData.append("model", modelId);
        formData.append("mode", "old-resume");
        formData.append("jobTitle", jobTitle);
        formData.append("company", company);
        formData.append("jobDescription", jobDescription);
        formData.append("tone", tone);
        formData.append("upgradeNotes", upgradeNotes);
        formData.append("templateId", selectedTemplate.id);
        formData.append("templateRules", selectedTemplate.formattingRules);
        formData.append("templateGuidance", selectedTemplate.formattingRules);
        if (oldResumeFile) {
          formData.append("file", oldResumeFile);
        }
        if (oldResumeText.trim()) {
          formData.append("oldResumeText", oldResumeText);
        }
        res = await fetch("/api/ai/create-resume", {
          method: "POST",
          body: formData,
        });
      } else {
        res = await fetch("/api/ai/create-resume", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider,
            model: modelId,
            mode: "scratch",
            jobTitle,
            company,
            jobDescription,
            tone,
            templateId: selectedTemplate.id,
            templateRules: selectedTemplate.formattingRules,
            templateGuidance: selectedTemplate.formattingRules,
            candidate: {
              fullName,
              email,
              phone,
              location,
              summary,
              skills,
              experience,
              projects,
              education,
            },
          }),
        });
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const serverError =
          typeof data?.error === "string" && data.error.trim()
            ? data.error
            : `Request failed with status ${res.status}`;
        if (res.status === 429) {
          throw new Error(
            `${serverError} Please wait a moment and try again, or switch AI provider.`
          );
        }
        throw new Error(serverError);
      }

      setResult(data as BuilderResult);

      if (oldResumeFile && data.extracted_resume_text) {
        addDocument({
          id: `doc-${crypto.randomUUID()}`,
          filename: oldResumeFile.name,
          mime_type: oldResumeFile.type || "application/pdf",
          size_bytes: oldResumeFile.size,
          extracted_text: data.extracted_resume_text,
          provider_used: data.model_used,
          created_at: new Date().toISOString(),
        });
      }

      setWorkspaceDraft((prev) => ({
        ...prev,
        role: jobTitle,
        company,
        provider,
        geminiModel: modelId,
        resumeText: data.tailored_resume,
        jobDescription,
      }));

      addRunToHistory({
        role: jobTitle || "Custom Resume",
        company: company || "Target Company",
        provider,
        gemini_model: data.model_used,
        resume_text: data.tailored_resume,
        job_description: jobDescription || "Resume Builder Session",
        messages: [
          {
            role: "user",
            content:
              buildMode === "old-resume"
                ? `Rebuilt new resume (${selectedTemplate.name}) from old resume for ${jobTitle || "target role"}`
                : `Created job-specific resume (${selectedTemplate.name}) and cover letter for ${jobTitle || "target role"}`,
            timestamp: "Just now",
          },
          {
            role: "assistant",
            content: `Generated tailored resume (${data.resume_quality_score}/100 quality, ${data.job_match_score}/100 job match) using ${selectedTemplate.name}.`,
            timestamp: "Just now",
          },
        ],
        result: {
          provider_used: data.model_used,
          reply: `Generated tailored ${selectedTemplate.name} resume (${data.resume_quality_score}/100 quality) and cover letter.`,
          fit_verdict: data.fit_verdict,
          fit_reasoning: `Template: ${selectedTemplate.name} · Resume Quality: ${data.resume_quality_score}/100 · Job Match: ${data.job_match_score}/100.`,
          resume_quality_score: data.resume_quality_score,
          job_match_score: data.job_match_score,
          matched_skills: data.matched_skills || [],
          missing_skills: data.missing_skills || [],
          tailored_resume: data.tailored_resume,
          cover_letter: data.cover_letter,
        },
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Failed to build resume. Check your connection or try another AI provider."
      );
    } finally {
      setIsBuilding(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      setErrorMsg("Unable to copy to clipboard in this browser context.");
    }
  };

  const handleDownload = (filename: string, text: string) => {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintAtsPdf = (docKind: "resume" | "cover", content: string) => {
    const docTitle = `${
      docKind === "resume" ? "ATS-Resume" : "Cover-Letter"
    }-${(company || jobTitle || "JobPilot").replace(/\s+/g, "-")}`;
    const html = formatResumeTextToAtsHtml(
      content,
      docKind,
      docTitle,
      selectedTemplate
    );

    const printWin = window.open("", "_blank", "width=900,height=1100");
    if (printWin) {
      printWin.document.open();
      printWin.document.write(html);
      printWin.document.close();
      return;
    }

    // Fallback via hidden iframe if popup blockers prevent window.open
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentWindow?.document;
    if (frameDoc) {
      frameDoc.open();
      frameDoc.write(html);
      frameDoc.close();
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => iframe.remove(), 1500);
      }, 300);
    }
  };

  const handleSaveToApplied = () => {
    if (!result) return;
    saveToApplied({
      role: jobTitle || "Target Role",
      company: company || "Target Company",
      location: selectedJob?.location,
      salary_range: selectedJob?.salaryRange,
      source_url: (selectedJob as { sourceUrl?: string } | null)?.sourceUrl,
      status: "Applied",
      fit_verdict: result.fit_verdict,
      resume_quality_score: result.resume_quality_score,
      job_match_score: result.job_match_score,
      matched_skills: result.matched_skills,
      missing_skills: result.missing_skills,
      tailored_resume: result.tailored_resume,
      cover_letter: result.cover_letter,
      job_description: jobDescription,
    });
    setSavedApplied(true);
  };

  return (
    <div className="flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-3 duration-500">
      {/* Hero Card */}
      <section
        className={`${GLASS_SURFACE_CLASS} flex flex-col justify-between gap-5 p-6 md:p-7 sm:flex-row sm:items-center`}
      >
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-black/[0.04] px-3 py-1 text-xs font-medium text-foreground/85 dark:border-white/[0.12] dark:bg-white/[0.06]">
              <FileText className="size-3.5" />
              ATS Resume Studio · 10 Templates
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="size-3.5" />
              {selectedTemplate.name} ({selectedTemplate.atsScore})
            </span>
            {(jobTitle || company) && (
              <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-white/50 px-3 py-1 text-xs font-medium text-muted-foreground dark:border-white/[0.10] dark:bg-white/[0.04]">
                {jobTitle || "Role"} {company ? `@ ${company}` : ""}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Create ATS Resume &amp; Cover Letter
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
            Pick one of 10 high-score ATS templates, rebuild an existing resume or start from scratch, score directly against the job description, and print an ATS-clean PDF.
          </p>
        </div>

        <Button
          size="default"
          variant="ghost"
          nativeButton={false}
          render={<Link href="/jobs" />}
          className={`${GLASS_PILL_BUTTON_CLASS} h-10 shrink-0 px-5`}
        >
          <ArrowLeft className="size-4" />
          Back to Jobs
        </Button>
      </section>

      {/* Visual ATS-Friendly 10-Template Gallery */}
      <section className={`${GLASS_SURFACE_CLASS} p-6`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <LayoutTemplate className="size-5 text-foreground/85" />
              <h2 className="text-lg font-semibold tracking-tight md:text-xl">
                Choose an ATS-Friendly Resume Template ({RESUME_TEMPLATES.length})
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Single-column structures calibrated for Workday, Greenhouse, Lever, and Taleo parsers with 94–99/100 parseability.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setShowTemplatePreview(true)}
            className={`${GLASS_PILL_BUTTON_CLASS} h-9 px-4`}
          >
            <Eye className="size-4" />
            Preview Selected Layout
          </Button>
        </div>

        {/* Filterable Categories */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {RESUME_TEMPLATE_CATEGORIES.map((category) => {
            const count =
              category === "All"
                ? RESUME_TEMPLATES.length
                : RESUME_TEMPLATES.filter((t) => t.category === category).length;
            const active = templateCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setTemplateCategory(category)}
                className={`inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-xs font-medium transition-[border-color,background-color,color] duration-150 sm:text-sm ${
                  active
                    ? "border-transparent bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-sm"
                    : "border-black/[0.09] bg-white/50 text-muted-foreground hover:border-black/[0.18] hover:bg-white/80 hover:text-foreground dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:border-white/[0.20] dark:hover:bg-white/[0.08] dark:hover:text-foreground"
                }`}
              >
                <span>{category}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                    active
                      ? "bg-black/15 text-current dark:bg-black/20"
                      : "bg-black/[0.06] text-muted-foreground dark:bg-white/[0.08]"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-5 grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {filteredTemplates.map((tpl) => (
            <TemplateCard
              key={tpl.id}
              template={tpl}
              isSelected={tpl.id === selectedTemplateId}
              onSelect={setSelectedTemplateId}
            />
          ))}
        </div>
      </section>

      {/* Live Layout Preview Modal */}
      {showTemplatePreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="template-preview-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => setShowTemplatePreview(false)}
        >
          <div
            className={`${GLASS_SURFACE_CLASS} relative flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden p-6`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-black/[0.08] pb-4 dark:border-white/[0.08]">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3
                    id="template-preview-title"
                    className="text-lg font-semibold tracking-tight"
                  >
                    {selectedTemplate.name}
                  </h3>
                  <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    ATS {selectedTemplate.atsScore}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground sm:text-sm">
                  Single-Column ATS Skeleton · Print Font:{" "}
                  {selectedTemplate.printFontFamily === "serif"
                    ? "Classic Serif"
                    : "Clean Sans-Serif"}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Close layout preview"
                onClick={() => setShowTemplatePreview(false)}
                className="rounded-full border border-black/[0.08] bg-white/60 hover:bg-white/90 dark:border-white/[0.12] dark:bg-white/[0.06] dark:hover:bg-white/[0.12]"
              >
                <X className="size-4" />
              </Button>
            </div>

            <div className="mt-4 overflow-y-auto pr-1">
              <pre className="overflow-x-auto rounded-xl border border-black/[0.08] bg-white/75 p-4 font-mono text-xs leading-relaxed text-foreground/90 sm:text-sm dark:border-white/[0.08] dark:bg-black/35 dark:text-zinc-200">
                {selectedTemplate.previewSkeleton.join("\n")}
              </pre>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.08] pt-4 dark:border-white/[0.08]">
              <span className="text-xs text-muted-foreground">
                Best for: {selectedTemplate.bestFor}
              </span>
              <Button
                type="button"
                onClick={() => setShowTemplatePreview(false)}
                className={`${PRIMARY_PILL_CTA_CLASS} h-9 px-4 text-xs sm:text-sm`}
              >
                Use This Template
              </Button>
            </div>
          </div>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-destructive/35 bg-destructive/10 px-5 py-3.5 text-sm text-destructive backdrop-blur-[8px]"
        >
          <span className="flex items-center gap-2.5">
            <AlertCircle className="size-4 shrink-0" />
            {errorMsg}
          </span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setErrorMsg(null)}
            className="h-8 rounded-full px-3 text-xs hover:bg-destructive/15"
          >
            Dismiss
          </Button>
        </div>
      )}

      {/* Main Builder & Results Split */}
      <div className="grid gap-6 xl:grid-cols-12">
        <section className={`${GLASS_SURFACE_CLASS} p-6 xl:col-span-6`}>
          <form onSubmit={handleBuild} className="flex flex-col gap-5">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold tracking-tight">
                Resume Builder Mode
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Building with{" "}
                <span className="font-medium text-foreground">
                  {selectedTemplate.name}
                </span>{" "}
                ({selectedTemplate.atsScore} ATS score).
              </p>
            </div>

            <Tabs
              value={buildMode}
              onValueChange={(v) =>
                setBuildMode(v as "old-resume" | "scratch")
              }
            >
              <TabsList className="grid h-10 w-full grid-cols-2 rounded-full border border-black/[0.08] bg-black/[0.04] p-1 dark:border-white/[0.08] dark:bg-white/[0.04]">
                <TabsTrigger
                  value="old-resume"
                  className="rounded-full text-xs font-medium sm:text-sm"
                >
                  From Old Resume (PDF / Text)
                </TabsTrigger>
                <TabsTrigger
                  value="scratch"
                  className="rounded-full text-xs font-medium sm:text-sm"
                >
                  From Scratch
                </TabsTrigger>
              </TabsList>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="rb-role" className="text-sm font-medium">
                    Target Job Title
                  </Label>
                  <Input
                    id="rb-role"
                    className={GLASS_INPUT_CLASS}
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="e.g. Frontend Engineer"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="rb-company" className="text-sm font-medium">
                    Target Company
                  </Label>
                  <Input
                    id="rb-company"
                    className={GLASS_INPUT_CLASS}
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="e.g. Northstar Labs"
                  />
                </div>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="rb-provider" className="text-sm font-medium">
                    AI Provider
                  </Label>
                  <select
                    id="rb-provider"
                    value={provider}
                    onChange={(e) => {
                      const next = e.target.value as ProviderId;
                      setProvider(next);
                      setModelId(getDefaultModelForProvider(next));
                    }}
                    className={GLASS_SELECT_CLASS}
                  >
                    {AI_PROVIDERS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="rb-model" className="text-sm font-medium">
                    Model
                  </Label>
                  <select
                    id="rb-model"
                    value={modelId}
                    onChange={(e) => setModelId(e.target.value)}
                    className={GLASS_SELECT_CLASS}
                  >
                    {activeProviderConfig.models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label} · {m.tier}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <Label className="text-sm font-medium">Cover Letter Tone</Label>
                <div className="flex flex-wrap gap-2">
                  {TONES.map((t) => {
                    const active = tone === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTone(t)}
                        className={`h-9 rounded-full border px-4 text-xs font-medium transition-[border-color,background-color,color] duration-150 sm:text-sm ${
                          active
                            ? "border-transparent bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-sm"
                            : "border-black/[0.09] bg-white/50 text-muted-foreground hover:border-black/[0.18] hover:bg-white/80 hover:text-foreground dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:border-white/[0.20] dark:hover:bg-white/[0.08] dark:hover:text-foreground"
                        }`}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>

              <TabsContent value="old-resume" className="mt-5 space-y-5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,application/pdf,.txt,.md,image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) =>
                    setOldResumeFile(e.target.files?.[0] ?? null)
                  }
                />
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const dropped = e.dataTransfer.files?.[0] ?? null;
                    if (dropped) setOldResumeFile(dropped);
                  }}
                  className="flex cursor-pointer flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed border-black/[0.16] bg-white/40 px-6 py-8 text-center transition-colors duration-150 hover:border-black/[0.3] hover:bg-white/65 dark:border-white/[0.16] dark:bg-white/[0.025] dark:hover:border-white/[0.3] dark:hover:bg-white/[0.05]"
                >
                  {oldResumeFile ? (
                    <>
                      <FileCheck2 className="size-8 text-emerald-500" />
                      <div className="text-base font-medium">
                        {oldResumeFile.name}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {(oldResumeFile.size / 1024).toFixed(1)} KB · Click or drop another PDF to replace
                      </p>
                    </>
                  ) : (
                    <>
                      <Upload className="size-8 text-muted-foreground" />
                      <div className="text-base font-medium">
                        Upload your old resume PDF (or image / TXT / MD)
                      </div>
                      <p className="max-w-md text-sm text-muted-foreground">
                        We&apos;ll extract and rebuild it into the {selectedTemplate.name} ATS template + cover letter
                      </p>
                    </>
                  )}
                </div>

                {documents.length > 0 && (
                  <div className="space-y-2">
                    <Label className="text-sm text-muted-foreground">
                      Or pick an already uploaded resume:
                    </Label>
                    <div className="flex flex-wrap gap-2">
                      {documents.slice(0, 4).map((doc) => (
                        <Button
                          key={doc.id}
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setOldResumeFile(null);
                            setOldResumeText(doc.extracted_text);
                          }}
                          className={`${GLASS_PILL_BUTTON_CLASS} h-9 px-3.5 text-xs`}
                        >
                          <FileText className="size-3.5" />
                          {doc.filename}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="rb-old-text" className="text-sm font-medium">
                    Or Paste Old Resume Text
                  </Label>
                  <Textarea
                    id="rb-old-text"
                    rows={6}
                    className={`${GLASS_TEXTAREA_CLASS} font-mono`}
                    value={oldResumeText}
                    onChange={(e) => setOldResumeText(e.target.value)}
                    placeholder="Paste your existing resume content here..."
                  />
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="rb-upgrade-notes"
                    className="text-sm font-medium"
                  >
                    What should we improve? (Optional)
                  </Label>
                  <Input
                    id="rb-upgrade-notes"
                    className={GLASS_INPUT_CLASS}
                    value={upgradeNotes}
                    onChange={(e) => setUpgradeNotes(e.target.value)}
                    placeholder="e.g. Make bullets stronger, highlight React & TypeScript, keep it 1 page..."
                  />
                </div>
              </TabsContent>

              <TabsContent value="scratch" className="mt-5 space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="rb-name" className="text-sm font-medium">
                      Full Name *
                    </Label>
                    <Input
                      id="rb-name"
                      className={GLASS_INPUT_CLASS}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="rb-email" className="text-sm font-medium">
                      Email
                    </Label>
                    <Input
                      id="rb-email"
                      className={GLASS_INPUT_CLASS}
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="rb-phone" className="text-sm font-medium">
                      Phone (Optional)
                    </Label>
                    <Input
                      id="rb-phone"
                      className={GLASS_INPUT_CLASS}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1 555-0100"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="rb-location" className="text-sm font-medium">
                      Location (Optional)
                    </Label>
                    <Input
                      id="rb-location"
                      className={GLASS_INPUT_CLASS}
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="City, Country or Remote"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="rb-summary" className="text-sm font-medium">
                    Short Summary / Career Goal
                  </Label>
                  <Textarea
                    id="rb-summary"
                    rows={3}
                    className={GLASS_TEXTAREA_CLASS}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder="2–3 lines describing your background and what you build..."
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="rb-skills" className="text-sm font-medium">
                    Skills
                  </Label>
                  <Input
                    id="rb-skills"
                    className={GLASS_INPUT_CLASS}
                    value={skills}
                    onChange={(e) => setSkills(e.target.value)}
                    placeholder="e.g. TypeScript, React, Next.js, Node.js, SQL"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="rb-exp" className="text-sm font-medium">
                    Work Experience &amp; Achievements *
                  </Label>
                  <Textarea
                    id="rb-exp"
                    rows={5}
                    className={GLASS_TEXTAREA_CLASS}
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                    placeholder="Role — Company (Dates)&#10;• Key project or measurable achievement..."
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="rb-projects" className="text-sm font-medium">
                      Projects (Optional)
                    </Label>
                    <Textarea
                      id="rb-projects"
                      rows={3}
                      className={GLASS_TEXTAREA_CLASS}
                      value={projects}
                      onChange={(e) => setProjects(e.target.value)}
                      placeholder="Notable apps, open-source, or portfolio links..."
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="rb-edu" className="text-sm font-medium">
                      Education (Optional)
                    </Label>
                    <Textarea
                      id="rb-edu"
                      rows={3}
                      className={GLASS_TEXTAREA_CLASS}
                      value={education}
                      onChange={(e) => setEducation(e.target.value)}
                      placeholder="Degree, University, Graduation year..."
                    />
                  </div>
                </div>
              </TabsContent>
            </Tabs>

            <div className="space-y-2">
              <Label htmlFor="rb-jd" className="text-sm font-medium">
                Target Job Description
              </Label>
              <Textarea
                id="rb-jd"
                rows={5}
                className={GLASS_TEXTAREA_CLASS}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste target job description here to score your new resume directly against it..."
              />
            </div>

            <div className="flex justify-end pt-1">
              <Button
                type="submit"
                disabled={isBuilding}
                className={PRIMARY_PILL_CTA_CLASS}
              >
                {isBuilding ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Sparkles className="size-4" />
                )}
                {isBuilding
                  ? buildMode === "old-resume"
                    ? "Rebuilding ATS Resume..."
                    : "Generating Tailored Resume..."
                  : buildMode === "old-resume"
                    ? "Rebuild & Score ATS Resume"
                    : "Generate Tailored Resume"}
              </Button>
            </div>
          </form>
        </section>

        {/* Results Panel */}
        <section
          className={`${GLASS_SURFACE_CLASS} flex flex-col justify-between gap-6 p-6 xl:col-span-6`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold tracking-tight">
                Generated ATS Resume &amp; Cover Letter
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Formatted to {result?.template_name || selectedTemplate.name} and scored against {jobTitle || "your target role"}.
              </p>
            </div>
            {result && (
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="outline"
                  className={`rounded-full px-3 py-0.5 text-xs ${verdictClasses(result.fit_verdict)}`}
                >
                  {result.fit_verdict}
                </Badge>
                <Badge
                  variant="outline"
                  className="rounded-full border-black/[0.08] bg-white/50 px-3 py-0.5 font-mono text-xs dark:border-white/[0.10] dark:bg-white/[0.04]"
                >
                  {result.model_used}
                </Badge>
              </div>
            )}
          </div>

          <div className="flex flex-1 flex-col gap-6">
            {isBuilding ? (
              <div
                className={`${GLASS_INNER_CARD_CLASS} flex flex-1 flex-col items-center justify-center gap-3 py-20 text-center`}
              >
                <Loader2 className="size-8 animate-spin text-foreground/75" />
                <div className="space-y-1.5 px-6">
                  <p className="text-base font-medium">
                    Tailoring your {selectedTemplate.name} resume...
                  </p>
                  <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                    Extracting experience, aligning keywords against the job description, and drafting your cover letter.
                  </p>
                </div>
              </div>
            ) : !result ? (
              <div
                className={`${GLASS_INNER_CARD_CLASS} flex flex-1 flex-col items-center justify-center gap-3 border-dashed py-20 text-center`}
              >
                <Sparkles className="size-8 text-muted-foreground" />
                <div className="space-y-1.5 px-6">
                  <p className="text-base font-medium">
                    Ready to build your ATS application
                  </p>
                  <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                    Select one of the {RESUME_TEMPLATES.length} ATS templates above, upload your old resume or enter details from scratch, and generate a scored Resume &amp; Cover Letter.
                  </p>
                </div>
              </div>
            ) : (
              <>
                {/* Dual Score Gauges */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className={`${GLASS_INNER_CARD_CLASS} space-y-2.5 p-5`}>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-muted-foreground">
                        Resume Quality Score
                      </span>
                      <span
                        className={`text-3xl font-bold tabular-nums ${scoreColor(result.resume_quality_score)}`}
                      >
                        {result.resume_quality_score}/100
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.08]">
                      <div
                        className={`h-full rounded-full transition-[width] duration-700 ease-out ${barColor(result.resume_quality_score)}`}
                        style={{ width: `${result.resume_quality_score}%` }}
                      />
                    </div>
                  </div>

                  <div className={`${GLASS_INNER_CARD_CLASS} space-y-2.5 p-5`}>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-muted-foreground">
                        Job Description Match
                      </span>
                      <span
                        className={`text-3xl font-bold tabular-nums ${scoreColor(result.job_match_score)}`}
                      >
                        {result.job_match_score}/100
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.08]">
                      <div
                        className={`h-full rounded-full transition-[width] duration-700 ease-out ${barColor(result.job_match_score)}`}
                        style={{ width: `${result.job_match_score}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Matched & Missing Skills Breakdown */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className={`${GLASS_INNER_CARD_CLASS} space-y-3 p-4`}>
                    <div className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                      Matched Skills ({result.matched_skills.length})
                    </div>
                    {result.matched_skills.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        Add a target job description to score keyword coverage.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {result.matched_skills.map((skill) => (
                          <span
                            key={skill}
                            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:text-emerald-300"
                          >
                            <CheckCircle2 className="size-3 text-emerald-600 dark:text-emerald-400" />
                            {skill}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className={`${GLASS_INNER_CARD_CLASS} space-y-3 p-4`}>
                    <div className="text-sm font-semibold text-amber-700 dark:text-amber-400">
                      Missing Skills ({result.missing_skills.length})
                    </div>
                    {result.missing_skills.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        No missing JD skills detected.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {result.missing_skills.map((skill) => (
                          <span
                            key={skill}
                            className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/20 bg-rose-500/10 px-2.5 py-0.5 text-xs font-medium text-rose-700 dark:text-rose-300"
                          >
                            <XCircle className="size-3 text-rose-500" />
                            {skill}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {result.improvement_tips.length > 0 && (
                  <div
                    className={`${GLASS_INNER_CARD_CLASS} space-y-2 p-5 text-sm leading-relaxed text-muted-foreground`}
                  >
                    <div className="text-xs font-semibold uppercase tracking-wider text-foreground">
                      ATS &amp; Tailoring Suggestions
                    </div>
                    <ul className="space-y-1.5">
                      {result.improvement_tips.map((tip, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="text-foreground/70">•</span>
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <Tabs
                  value={activeTab}
                  onValueChange={(v) => setActiveTab(v as "resume" | "cover")}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <TabsList className="h-9 rounded-full border border-black/[0.08] bg-black/[0.04] p-1 dark:border-white/[0.08] dark:bg-white/[0.04]">
                      <TabsTrigger
                        value="resume"
                        className="rounded-full px-3.5 text-xs font-medium sm:text-sm"
                      >
                        Tailored Resume
                      </TabsTrigger>
                      <TabsTrigger
                        value="cover"
                        className="rounded-full px-3.5 text-xs font-medium sm:text-sm"
                      >
                        Cover Letter
                      </TabsTrigger>
                    </TabsList>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() =>
                          handleCopy(
                            activeTab,
                            activeTab === "resume"
                              ? result.tailored_resume
                              : result.cover_letter
                          )
                        }
                        className={`${GLASS_PILL_BUTTON_CLASS} h-9 px-3.5 text-xs`}
                      >
                        {copiedKey === activeTab ? (
                          <Check className="size-3.5" />
                        ) : (
                          <Copy className="size-3.5" />
                        )}
                        {copiedKey === activeTab ? "Copied" : "Copy"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() =>
                          handleDownload(
                            `${activeTab}-${(company || "resume").toLowerCase().replace(/\s+/g, "-")}.txt`,
                            activeTab === "resume"
                              ? result.tailored_resume
                              : result.cover_letter
                          )
                        }
                        className={`${GLASS_PILL_BUTTON_CLASS} h-9 px-3.5 text-xs`}
                      >
                        <Download className="size-3.5" />
                        Export .txt
                      </Button>
                      <Button
                        type="button"
                        onClick={() =>
                          handlePrintAtsPdf(
                            activeTab,
                            activeTab === "resume"
                              ? result.tailored_resume
                              : result.cover_letter
                          )
                        }
                        className={`${PRIMARY_PILL_CTA_CLASS} h-9 px-4 text-xs`}
                      >
                        <Printer className="size-3.5" />
                        Print / Save PDF
                      </Button>
                    </div>
                  </div>

                  <TabsContent value="resume" className="mt-4">
                    <pre className="max-h-[460px] overflow-auto rounded-xl border border-black/[0.08] bg-white/60 p-5 font-mono text-sm leading-relaxed whitespace-pre-wrap dark:border-white/[0.08] dark:bg-black/30">
                      {result.tailored_resume}
                    </pre>
                  </TabsContent>

                  <TabsContent value="cover" className="mt-4">
                    <pre className="max-h-[460px] overflow-auto rounded-xl border border-black/[0.08] bg-white/60 p-5 text-sm leading-relaxed whitespace-pre-wrap dark:border-white/[0.08] dark:bg-black/30">
                      {result.cover_letter}
                    </pre>
                  </TabsContent>
                </Tabs>
              </>
            )}
          </div>

          {result && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.08] pt-4 dark:border-white/[0.08]">
              <Button
                variant="ghost"
                nativeButton={false}
                render={<Link href="/history" />}
                className={`${GLASS_PILL_BUTTON_CLASS} h-9 px-4 text-xs`}
              >
                Saved in History
              </Button>
              <div className="flex items-center gap-3">
                {savedApplied && (
                  <Link
                    href="/applied"
                    className="text-sm font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                  >
                    View in Applied To →
                  </Link>
                )}
                <Button
                  type="button"
                  onClick={handleSaveToApplied}
                  className={`${PRIMARY_PILL_CTA_CLASS} h-9 px-4 text-xs`}
                >
                  <BookmarkCheck className="size-3.5" />
                  {savedApplied ? "Saved to Applied To!" : "Save to Applied To"}
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
