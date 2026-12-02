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
  XCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  const filteredTemplates =
    templateCategory === "All"
      ? RESUME_TEMPLATES
      : RESUME_TEMPLATES.filter((tpl) => tpl.category === templateCategory);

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

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Failed to generate resume (${res.status})`);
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
        err instanceof Error ? err.message : "Failed to build resume."
      );
    } finally {
      setIsBuilding(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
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

    const printWin = window.open(
      "",
      "_blank",
      "width=900,height=1100"
    );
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
      <div className="flex flex-col justify-between gap-5 rounded-2xl border bg-gradient-to-br from-card via-card to-muted/40 p-6 md:p-7 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1.5 px-2.5 py-0.5 text-xs">
              <FileText className="size-3.5" /> ATS Resume Studio · 10 Templates
            </Badge>
            <Badge className="gap-1.5 border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-xs text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300">
              <ShieldCheck className="size-3.5" />
              {selectedTemplate.name} ({selectedTemplate.atsScore})
            </Badge>
            {(jobTitle || company) && (
              <Badge variant="outline" className="px-2.5 py-0.5 text-xs">
                {jobTitle || "Role"} {company ? `@ ${company}` : ""}
              </Badge>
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
          variant="outline"
          nativeButton={false}
          render={<Link href="/jobs" />}
        >
          <ArrowLeft />
          Back to Jobs
        </Button>
      </div>

      {/* Visual ATS-Friendly 10-Template Gallery */}
      <Card className="[--card-spacing:--spacing(6)]">
        <CardHeader className="gap-3">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <LayoutTemplate className="size-5 text-primary" />
                <CardTitle className="text-lg md:text-xl">
                  Choose an ATS-Friendly Resume Template ({RESUME_TEMPLATES.length})
                </CardTitle>
              </div>
              <CardDescription className="text-sm leading-relaxed">
                Single-column structures calibrated for Workday, Greenhouse, Lever, and Taleo parsers with 94–99/100 parseability.
              </CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setShowTemplatePreview((v) => !v)}
            >
              <Eye />
              {showTemplatePreview ? "Hide Skeleton Preview" : "Preview Selected Layout"}
            </Button>
          </div>

          {/* Filterable Categories */}
          <div className="flex flex-wrap items-center gap-2 pt-2">
            {RESUME_TEMPLATE_CATEGORIES.map((category) => {
              const count =
                category === "All"
                  ? RESUME_TEMPLATES.length
                  : RESUME_TEMPLATES.filter((t) => t.category === category).length;
              const active = templateCategory === category;
              return (
                <Button
                  key={category}
                  type="button"
                  size="sm"
                  variant={active ? "default" : "outline"}
                  onClick={() => setTemplateCategory(category)}
                  className="gap-1.5"
                >
                  <span>{category}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-xs tabular-nums ${
                      active
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {count}
                  </span>
                </Button>
              );
            })}
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredTemplates.map((tpl) => {
              const isSelected = tpl.id === selectedTemplateId;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedTemplateId(tpl.id)}
                  className={`group flex flex-col justify-between gap-4 rounded-xl border p-5 text-left transition-all duration-200 ${
                    isSelected
                      ? "border-primary bg-primary/5 ring-2 ring-primary/40 shadow-sm"
                      : "bg-card hover:border-primary/40 hover:bg-muted/30"
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-base font-semibold text-foreground">
                          {tpl.name}
                        </span>
                        {isSelected && (
                          <CheckCircle2 className="size-4 shrink-0 text-primary" />
                        )}
                      </div>
                      <Badge className="shrink-0 border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300">
                        ATS {tpl.atsScore}
                      </Badge>
                    </div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-primary">
                      Best for: {tpl.bestFor}
                    </div>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {tpl.summary}
                    </p>
                  </div>

                  <div className="space-y-2 border-t pt-3">
                    <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Section Order
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {tpl.sectionOrder.map((sec, i) => (
                        <span
                          key={sec}
                          className="rounded-md border bg-muted/40 px-2 py-0.5 text-xs text-foreground/85"
                        >
                          {i + 1}. {sec}
                        </span>
                      ))}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {showTemplatePreview && (
            <div className="rounded-xl border bg-muted/25 p-5 animate-in fade-in duration-300">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold">
                  {selectedTemplate.name} — Single-Column ATS Skeleton
                </span>
                <Badge variant="outline" className="text-xs">
                  Print Font: {selectedTemplate.printFontFamily === "serif" ? "Classic Serif" : "Clean Sans-Serif"}
                </Badge>
              </div>
              <pre className="overflow-x-auto rounded-lg border bg-background p-4 font-mono text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {selectedTemplate.previewSkeleton.join("\n")}
              </pre>
            </div>
          )}
        </CardContent>
      </Card>

      {errorMsg && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <span className="flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            {errorMsg}
          </span>
          <Button size="sm" variant="ghost" onClick={() => setErrorMsg(null)}>
            Dismiss
          </Button>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="[--card-spacing:--spacing(6)] xl:col-span-6">
          <form onSubmit={handleBuild}>
            <CardHeader className="gap-1.5">
              <CardTitle className="text-lg">Resume Builder Mode</CardTitle>
              <CardDescription className="text-sm leading-relaxed">
                Building with{" "}
                <span className="font-medium text-foreground">
                  {selectedTemplate.name}
                </span>{" "}
                ({selectedTemplate.atsScore} ATS score).
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-col gap-5 pt-4">
              <Tabs
                value={buildMode}
                onValueChange={(v) =>
                  setBuildMode(v as "old-resume" | "scratch")
                }
              >
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="old-resume">
                    From Old Resume (PDF / Text)
                  </TabsTrigger>
                  <TabsTrigger value="scratch">From Scratch</TabsTrigger>
                </TabsList>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="rb-role" className="text-sm font-medium">
                      Target Job Title
                    </Label>
                    <Input
                      id="rb-role"
                      className="h-10 text-sm"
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
                      className="h-10 text-sm"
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
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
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
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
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
                    {TONES.map((t) => (
                      <Button
                        key={t}
                        type="button"
                        size="sm"
                        variant={tone === t ? "default" : "outline"}
                        onClick={() => setTone(t)}
                      >
                        {t}
                      </Button>
                    ))}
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
                    className="flex cursor-pointer flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed bg-muted/20 px-6 py-8 text-center transition-colors hover:border-primary/50 hover:bg-muted/40"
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
                            variant="outline"
                            onClick={() => {
                              setOldResumeFile(null);
                              setOldResumeText(doc.extracted_text);
                            }}
                          >
                            <FileText />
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
                      className="font-mono text-sm leading-relaxed"
                      value={oldResumeText}
                      onChange={(e) => setOldResumeText(e.target.value)}
                      placeholder="Paste your existing resume content here..."
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="rb-upgrade-notes" className="text-sm font-medium">
                      What should we improve? (Optional)
                    </Label>
                    <Input
                      id="rb-upgrade-notes"
                      className="h-10 text-sm"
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
                        className="h-10 text-sm"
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
                        className="h-10 text-sm"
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
                        className="h-10 text-sm"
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
                        className="h-10 text-sm"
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
                      className="text-sm leading-relaxed"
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
                      className="h-10 text-sm"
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
                      className="text-sm leading-relaxed"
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
                        className="text-sm leading-relaxed"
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
                        className="text-sm leading-relaxed"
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
                  className="text-sm leading-relaxed"
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste target job description here to score your new resume directly against it..."
                />
              </div>
            </CardContent>

            <CardFooter className="mt-4 justify-end">
              <Button type="submit" size="default" disabled={isBuilding}>
                {isBuilding ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Sparkles />
                )}
                {isBuilding
                  ? buildMode === "old-resume"
                    ? "Rebuilding ATS Resume..."
                    : "Building ATS Resume..."
                  : buildMode === "old-resume"
                    ? "Rebuild & Score ATS Resume"
                    : "Generate & Score ATS Resume"}
              </Button>
            </CardFooter>
          </form>
        </Card>

        <Card className="[--card-spacing:--spacing(6)] xl:col-span-6">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <CardTitle className="text-lg">
                  Generated ATS Resume &amp; Cover Letter
                </CardTitle>
                <CardDescription className="text-sm leading-relaxed">
                  Formatted to {result?.template_name || selectedTemplate.name} and scored against {jobTitle || "your target role"}.
                </CardDescription>
              </div>
              {result && (
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className={`text-xs ${verdictClasses(result.fit_verdict)}`}
                  >
                    {result.fit_verdict}
                  </Badge>
                  <Badge variant="outline" className="font-mono text-xs">
                    {result.model_used}
                  </Badge>
                </div>
              )}
            </div>
          </CardHeader>

          <CardContent className="flex flex-col gap-6">
            {!result ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed py-20 text-center">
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
                  <div className="space-y-2.5 rounded-xl border p-5">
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
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ease-out ${barColor(result.resume_quality_score)}`}
                        style={{ width: `${result.resume_quality_score}%` }}
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5 rounded-xl border p-5">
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
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ease-out ${barColor(result.job_match_score)}`}
                        style={{ width: `${result.job_match_score}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Matched & Missing Skills Breakdown */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-3 rounded-xl border p-4">
                    <div className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                      Matched Skills ({result.matched_skills.length})
                    </div>
                    {result.matched_skills.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        Add a target job description to score keyword coverage.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {result.matched_skills.map((skill) => (
                          <Badge key={skill} variant="secondary">
                            <CheckCircle2 className="text-emerald-600 dark:text-emerald-400" />
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-3 rounded-xl border p-4">
                    <div className="text-sm font-semibold text-amber-700 dark:text-amber-400">
                      Missing Skills ({result.missing_skills.length})
                    </div>
                    {result.missing_skills.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        No missing JD skills detected.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {result.missing_skills.map((skill) => (
                          <Badge key={skill} variant="outline">
                            <XCircle className="text-rose-500" />
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {result.improvement_tips.length > 0 && (
                  <div className="space-y-2 rounded-xl border bg-muted/25 p-5 text-sm leading-relaxed text-muted-foreground">
                    <div className="text-xs font-semibold uppercase tracking-wider text-foreground">
                      ATS &amp; Tailoring Suggestions
                    </div>
                    <ul className="space-y-1.5">
                      {result.improvement_tips.map((tip, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="text-primary">•</span>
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
                    <TabsList>
                      <TabsTrigger value="resume">Tailored Resume</TabsTrigger>
                      <TabsTrigger value="cover">Cover Letter</TabsTrigger>
                    </TabsList>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleCopy(
                            activeTab,
                            activeTab === "resume"
                              ? result.tailored_resume
                              : result.cover_letter
                          )
                        }
                      >
                        {copiedKey === activeTab ? <Check /> : <Copy />}
                        {copiedKey === activeTab ? "Copied" : "Copy"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleDownload(
                            `${activeTab}-${(company || "resume").toLowerCase().replace(/\s+/g, "-")}.txt`,
                            activeTab === "resume"
                              ? result.tailored_resume
                              : result.cover_letter
                          )
                        }
                      >
                        <Download />
                        Export .txt
                      </Button>
                      <Button
                        size="sm"
                        onClick={() =>
                          handlePrintAtsPdf(
                            activeTab,
                            activeTab === "resume"
                              ? result.tailored_resume
                              : result.cover_letter
                          )
                        }
                      >
                        <Printer />
                        Download / Print ATS PDF
                      </Button>
                    </div>
                  </div>

                  <TabsContent value="resume" className="mt-4">
                    <pre className="max-h-[460px] overflow-auto rounded-xl border bg-muted/40 p-5 font-mono text-sm leading-relaxed whitespace-pre-wrap">
                      {result.tailored_resume}
                    </pre>
                  </TabsContent>

                  <TabsContent value="cover" className="mt-4">
                    <pre className="max-h-[460px] overflow-auto rounded-xl border bg-muted/40 p-5 text-sm leading-relaxed whitespace-pre-wrap">
                      {result.cover_letter}
                    </pre>
                  </TabsContent>
                </Tabs>
              </>
            )}
          </CardContent>

          {result && (
            <CardFooter className="flex-wrap justify-between gap-3">
              <Button
                size="sm"
                variant="outline"
                nativeButton={false}
                render={<Link href="/history" />}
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
                <Button size="sm" onClick={handleSaveToApplied}>
                  <BookmarkCheck />
                  {savedApplied ? "Saved to Applied To!" : "Save to Applied To"}
                </Button>
              </div>
            </CardFooter>
          )}
        </Card>
      </div>
    </div>
  );
}
