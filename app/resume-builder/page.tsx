"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  BookmarkCheck,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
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

type StudioStep = 1 | 2 | 3;
type ResultTab = "resume" | "cover" | "keywords" | "extracted";

// Calm translucent glass tokens matching `/` and `/jobs`
const GLASS_SURFACE_CLASS =
  "rounded-2xl border border-black/[0.09] bg-white/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_42px_-20px_rgba(11,14,13,0.10)] backdrop-blur-[12px] dark:border-white/[0.10] dark:border-t-white/[0.16] dark:border-l-white/[0.14] dark:bg-white/[0.045] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_20px_48px_-20px_rgba(0,0,0,0.55)]";

const COMPACT_INNER_CARD_CLASS =
  "rounded-xl border border-black/[0.08] bg-white/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:border-white/[0.08] dark:border-t-white/[0.13] dark:bg-white/[0.03] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]";

const GLASS_PILL_BUTTON_CLASS =
  "h-8 rounded-full border border-black/[0.09] bg-white/70 px-3.5 text-xs font-medium text-muted-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] transition-[border-color,background-color,color,transform] duration-150 hover:-translate-y-0.5 hover:border-black/[0.18] hover:bg-white/90 hover:text-foreground dark:border-white/[0.10] dark:border-t-white/[0.16] dark:bg-white/[0.045] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] dark:hover:border-white/[0.22] dark:hover:bg-white/[0.08] dark:hover:text-foreground";

const GLASS_SELECT_CLASS =
  "flex h-9 w-full min-w-0 cursor-pointer rounded-full border border-black/[0.09] bg-white/65 px-3.5 text-xs font-medium text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] outline-none transition-[border-color,background-color] duration-150 hover:border-black/[0.18] focus-visible:border-[var(--accent,var(--primary))]/60 focus-visible:ring-2 focus-visible:ring-[var(--accent,var(--primary))]/20 sm:text-sm dark:border-white/[0.10] dark:border-t-white/[0.16] dark:bg-white/[0.045] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] dark:hover:border-white/[0.22] dark:[color-scheme:dark]";

const GLASS_INPUT_CLASS =
  "h-9 rounded-xl border border-black/[0.09] bg-white/65 text-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] transition-[border-color,background-color] duration-150 focus-visible:border-[var(--accent,var(--primary))]/60 dark:border-white/[0.10] dark:bg-white/[0.035] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]";

const GLASS_TEXTAREA_CLASS =
  "rounded-xl border border-black/[0.09] bg-white/65 text-sm leading-relaxed shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] transition-[border-color,background-color] duration-150 focus-visible:border-[var(--accent,var(--primary))]/60 dark:border-white/[0.10] dark:bg-white/[0.035] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]";

const PRIMARY_PILL_CTA_CLASS =
  "group relative h-9 overflow-hidden rounded-full border border-transparent bg-[var(--accent,var(--primary))] px-4 text-xs font-medium text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_24px_-6px_color-mix(in_srgb,var(--accent,var(--primary))_60%,transparent)] transition-[transform,box-shadow,opacity] duration-150 hover:-translate-y-0.5 hover:bg-[var(--accent,var(--primary))] hover:shadow-[0_0_32px_-4px_color-mix(in_srgb,var(--accent,var(--primary))_80%,transparent)] sm:text-sm";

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

type TemplatePaperStyle = {
  headerAlign: "center" | "left";
  ruleClass: string;
  accentLabelClass: string;
  tagLabel: string;
};

const TEMPLATE_PAPER_STYLES: Record<ResumeTemplateId, TemplatePaperStyle> = {
  "classic-ats": {
    headerAlign: "center",
    ruleClass: "border-zinc-900",
    accentLabelClass: "text-zinc-900",
    tagLabel: "Classic Serif",
  },
  "faang-single-column": {
    headerAlign: "left",
    ruleClass: "border-zinc-800",
    accentLabelClass: "text-zinc-900",
    tagLabel: "High-Density",
  },
  "modern-tech": {
    headerAlign: "left",
    ruleClass: "border-sky-800/70",
    accentLabelClass: "text-sky-950",
    tagLabel: "Skills-First",
  },
  "executive-impact": {
    headerAlign: "center",
    ruleClass: "border-zinc-900",
    accentLabelClass: "text-zinc-950",
    tagLabel: "Executive Serif",
  },
  "startup-founding": {
    headerAlign: "left",
    ruleClass: "border-emerald-800/70",
    accentLabelClass: "text-emerald-950",
    tagLabel: "0-to-1 Builder",
  },
  "graduate-ats": {
    headerAlign: "left",
    ruleClass: "border-indigo-800/70",
    accentLabelClass: "text-indigo-950",
    tagLabel: "Education-First",
  },
  "product-hybrid": {
    headerAlign: "left",
    ruleClass: "border-violet-800/70",
    accentLabelClass: "text-violet-950",
    tagLabel: "Product & UX",
  },
  "data-ml-specialist": {
    headerAlign: "left",
    ruleClass: "border-cyan-800/70",
    accentLabelClass: "text-cyan-950",
    tagLabel: "ML & Data",
  },
  "remote-async": {
    headerAlign: "left",
    ruleClass: "border-teal-800/70",
    accentLabelClass: "text-teal-950",
    tagLabel: "Remote Async",
  },
  "academic-cv": {
    headerAlign: "center",
    ruleClass: "border-stone-800",
    accentLabelClass: "text-stone-950",
    tagLabel: "Research CV",
  },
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

function buildPrintableResumeHtml(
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

type PaperBlock =
  | { kind: "name"; text: string; subtitle?: string }
  | { kind: "contact"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "role"; text: string }
  | { kind: "skills"; label: string; rest: string }
  | { kind: "bullet"; text: string }
  | { kind: "body"; text: string }
  | { kind: "spacer" };

function parseResumeToBlocks(
  content: string,
  docKind: "resume" | "cover"
): PaperBlock[] {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: PaperBlock[] = [];

  if (docKind === "cover") {
    for (const raw of lines) {
      const trimmed = raw.trim();
      if (!trimmed) {
        blocks.push({ kind: "spacer" });
      } else {
        blocks.push({ kind: "body", text: trimmed });
      }
    }
    return blocks;
  }

  let headerCount = 0;
  let passedFirstSection = false;

  for (const raw of lines) {
    const trimmed = raw.replace(/^#{1,3}\s+/, "").trim();
    if (!trimmed) continue;

    if (isSectionHeading(trimmed) && headerCount > 0) {
      passedFirstSection = true;
      blocks.push({ kind: "heading", text: trimmed });
      continue;
    }

    if (!passedFirstSection && headerCount < 3) {
      if (headerCount === 0) {
        const dashIdx = trimmed.indexOf(" — ");
        if (dashIdx > 0) {
          blocks.push({
            kind: "name",
            text: trimmed.slice(0, dashIdx).trim(),
            subtitle: trimmed.slice(dashIdx + 3).trim(),
          });
        } else {
          blocks.push({ kind: "name", text: trimmed });
        }
      } else {
        blocks.push({ kind: "contact", text: trimmed });
      }
      headerCount += 1;
      continue;
    }

    if (/^[•\-*]\s+/.test(trimmed)) {
      blocks.push({
        kind: "bullet",
        text: trimmed.replace(/^[•\-*]\s+/, ""),
      });
      continue;
    }

    const skillMatch = /^([A-Za-z][A-Za-z0-9 &/+]{1,26}):\s+(.+)$/.exec(
      trimmed
    );
    if (skillMatch && !/\b(19|20)\d{2}\b/.test(trimmed)) {
      blocks.push({
        kind: "skills",
        label: skillMatch[1],
        rest: skillMatch[2],
      });
      continue;
    }

    const looksLikeRoleLine =
      trimmed.includes("|") ||
      trimmed.includes(" — ") ||
      /\b(19|20)\d{2}\b/.test(trimmed) ||
      /Present/i.test(trimmed);

    blocks.push({
      kind: looksLikeRoleLine ? "role" : "body",
      text: trimmed,
    });
  }

  return blocks;
}

function WhitePdfPaperSheet({
  blocks,
  template,
  compact = false,
  docKind = "resume",
}: {
  blocks: PaperBlock[];
  template: ResumeTemplate;
  compact?: boolean;
  docKind?: "resume" | "cover";
}) {
  const style = TEMPLATE_PAPER_STYLES[template.id];
  const fontClass =
    template.printFontFamily === "serif" ? "font-serif" : "font-sans";
  const isCenteredHeader = style.headerAlign === "center";

  if (compact) {
    const shownSectionsCount = blocks.filter(
      (b) => b.kind === "heading"
    ).length;
    const remainingSections = template.sectionOrder.slice(
      Math.max(1, shownSectionsCount + 1),
      Math.max(1, shownSectionsCount + 3)
    );

    return (
      <div
        className={`relative flex h-full w-full flex-col overflow-hidden bg-white p-3 text-zinc-900 select-none ${fontClass}`}
      >
        <div className="space-y-1">
          {blocks.map((block, index) => {
            if (block.kind === "name") {
              return (
                <div
                  key={index}
                  className={isCenteredHeader ? "text-center" : "text-left"}
                >
                  <div
                    className={`truncate text-[8.5px] font-bold tracking-[0.04em] uppercase ${style.accentLabelClass}`}
                  >
                    {block.text}
                  </div>
                  {block.subtitle && (
                    <div className="truncate text-[6px] font-medium text-zinc-600">
                      {block.subtitle}
                    </div>
                  )}
                </div>
              );
            }
            if (block.kind === "contact") {
              return (
                <div
                  key={index}
                  className={`truncate border-b border-zinc-200 pb-1 text-[5.2px] text-zinc-500 ${
                    isCenteredHeader ? "text-center" : "text-left"
                  }`}
                >
                  {block.text}
                </div>
              );
            }
            if (block.kind === "heading") {
              return (
                <div
                  key={index}
                  className={`mt-1.5 border-b pb-0.5 text-[5.6px] font-bold tracking-[0.08em] uppercase ${style.ruleClass} ${style.accentLabelClass}`}
                >
                  {block.text}
                </div>
              );
            }
            if (block.kind === "role") {
              return (
                <div
                  key={index}
                  className="truncate text-[5.7px] font-semibold text-zinc-900"
                >
                  {block.text}
                </div>
              );
            }
            if (block.kind === "skills") {
              return (
                <div
                  key={index}
                  className="truncate text-[5.4px] leading-tight text-zinc-700"
                >
                  <span className="font-semibold text-zinc-900">
                    {block.label}:
                  </span>{" "}
                  {block.rest}
                </div>
              );
            }
            if (block.kind === "bullet") {
              return (
                <div
                  key={index}
                  className="flex items-start gap-1 text-[5.3px] leading-[1.28] text-zinc-700"
                >
                  <span aria-hidden="true" className="shrink-0 text-zinc-500">
                    •
                  </span>
                  <span className="line-clamp-2">{block.text}</span>
                </div>
              );
            }
            if (block.kind === "body") {
              return (
                <div
                  key={index}
                  className="line-clamp-2 text-[5.4px] leading-[1.28] text-zinc-700"
                >
                  {block.text}
                </div>
              );
            }
            return null;
          })}
        </div>

        {remainingSections.length > 0 && (
          <div className="mt-auto space-y-1.5 pt-2">
            {remainingSections.map((sec) => (
              <div key={sec} className="space-y-1">
                <div
                  className={`border-b pb-0.5 text-[5px] font-bold tracking-[0.08em] uppercase opacity-70 ${style.ruleClass} ${style.accentLabelClass}`}
                >
                  {sec}
                </div>
                <div className="h-[3px] w-4/5 rounded-full bg-zinc-200" />
                <div className="h-[3px] w-3/5 rounded-full bg-zinc-100" />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`mx-auto w-full max-w-[740px] rounded-md border border-black/10 bg-white p-6 text-zinc-900 shadow-[0_14px_38px_-12px_rgba(0,0,0,0.38)] sm:p-9 ${fontClass}`}
    >
      {docKind === "cover" ? (
        <div className="space-y-3 text-[13.5px] leading-relaxed text-zinc-800">
          {blocks.map((block, index) =>
            block.kind === "spacer" ? (
              <div key={index} className="h-2" />
            ) : (
              <p key={index}>
                {"text" in block ? block.text : ""}
              </p>
            )
          )}
        </div>
      ) : (
        <div className="space-y-1.5">
          {blocks.map((block, index) => {
            if (block.kind === "name") {
              return (
                <div
                  key={index}
                  className={isCenteredHeader ? "text-center" : "text-left"}
                >
                  <h3
                    className={`text-lg font-bold tracking-[0.03em] sm:text-xl ${style.accentLabelClass}`}
                  >
                    {block.text}
                  </h3>
                  {block.subtitle && (
                    <p className="text-xs font-medium text-zinc-600 sm:text-sm">
                      {block.subtitle}
                    </p>
                  )}
                </div>
              );
            }
            if (block.kind === "contact") {
              return (
                <p
                  key={index}
                  className={`border-b border-zinc-200 pb-2 text-xs text-zinc-600 ${
                    isCenteredHeader ? "text-center" : "text-left"
                  }`}
                >
                  {block.text}
                </p>
              );
            }
            if (block.kind === "heading") {
              return (
                <h4
                  key={index}
                  className={`mt-3.5 border-b pb-1 text-xs font-bold tracking-[0.08em] uppercase ${style.ruleClass} ${style.accentLabelClass}`}
                >
                  {block.text}
                </h4>
              );
            }
            if (block.kind === "role") {
              return (
                <p
                  key={index}
                  className="pt-1.5 text-[13px] font-semibold text-zinc-900"
                >
                  {block.text}
                </p>
              );
            }
            if (block.kind === "skills") {
              return (
                <p
                  key={index}
                  className="text-[12.5px] leading-relaxed text-zinc-700"
                >
                  <span className="font-semibold text-zinc-900">
                    {block.label}:
                  </span>{" "}
                  {block.rest}
                </p>
              );
            }
            if (block.kind === "bullet") {
              return (
                <div
                  key={index}
                  className="flex items-start gap-2 pl-2 text-[12.5px] leading-relaxed text-zinc-800"
                >
                  <span aria-hidden="true" className="mt-0.5 text-zinc-500">
                    •
                  </span>
                  <span>{block.text}</span>
                </div>
              );
            }
            if (block.kind === "body") {
              return (
                <p
                  key={index}
                  className="text-[12.5px] leading-relaxed text-zinc-700"
                >
                  {block.text}
                </p>
              );
            }
            return null;
          })}
        </div>
      )}
    </div>
  );
}

type TemplateSlideCardProps = {
  template: ResumeTemplate;
  isSelected: boolean;
  onSelect: (id: ResumeTemplateId) => void;
  onPreview: (template: ResumeTemplate) => void;
};

// Memoized & zero backdrop-blur so horizontal 60fps carousel scrolling/hovering stays instant
const TemplateSlideCard = React.memo(function TemplateSlideCard({
  template,
  isSelected,
  onSelect,
  onPreview,
}: TemplateSlideCardProps) {
  const previewBlocks = React.useMemo(
    () => parseResumeToBlocks(template.previewSkeleton.join("\n"), "resume"),
    [template.previewSkeleton]
  );
  const paperStyle = TEMPLATE_PAPER_STYLES[template.id];

  return (
    <article
      className={`group flex w-[194px] shrink-0 snap-start flex-col rounded-xl border p-2.5 transition-[border-color,background-color,box-shadow,transform] duration-150 sm:w-[208px] ${
        isSelected
          ? "border-[var(--accent,var(--primary))] bg-white/90 shadow-[0_12px_28px_-14px_rgba(11,14,13,0.28)] ring-2 ring-[var(--accent,var(--primary))]/35 dark:border-white/50 dark:bg-white/[0.11] dark:shadow-[0_14px_32px_-16px_rgba(0,0,0,0.7)] dark:ring-white/30"
          : "border-black/[0.08] bg-zinc-100/80 hover:-translate-y-0.5 hover:border-black/[0.2] hover:bg-white/95 dark:border-white/[0.09] dark:bg-white/[0.035] dark:hover:border-white/[0.22] dark:hover:bg-white/[0.07]"
      }`}
    >
      <button
        type="button"
        onClick={() => onSelect(template.id)}
        aria-pressed={isSelected}
        className="relative flex w-full flex-col text-left focus-visible:outline-none"
      >
        {/* White A4 PDF Paper Miniature */}
        <div className="relative aspect-[8.5/11] w-full overflow-hidden rounded-lg border border-black/10 bg-white text-zinc-900 shadow-[0_10px_28px_-8px_rgba(0,0,0,0.45)]">
          <WhitePdfPaperSheet
            blocks={previewBlocks}
            template={template}
            compact
          />

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-white via-white/75 to-transparent" />

          {isSelected && (
            <span className="absolute top-2 right-2 inline-flex size-5 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm">
              <Check className="size-3 stroke-[2.75]" />
            </span>
          )}
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-1.5">
          <span className="truncate text-xs font-semibold tracking-tight text-foreground sm:text-[13px]">
            {template.name}
          </span>
        </div>
        <span className="truncate text-[11px] text-muted-foreground">
          {paperStyle.tagLabel} · {template.bestFor}
        </span>
      </button>

      <div className="mt-2 flex items-center justify-between gap-1.5 border-t border-black/[0.07] pt-2 dark:border-white/[0.08]">
        <span className="inline-flex items-center rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10.5px] font-medium text-emerald-700 dark:text-emerald-300">
          ATS {template.atsScore}
        </span>
        <button
          type="button"
          onClick={() => onPreview(template)}
          className="inline-flex h-6 items-center gap-1 rounded-full border border-black/[0.09] bg-white px-2.5 text-[11px] font-medium text-zinc-700 transition-colors hover:border-black/25 hover:text-zinc-950 dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-zinc-200 dark:hover:border-white/30 dark:hover:bg-white/[0.12]"
        >
          <Eye className="size-3" />
          Preview
        </button>
      </div>
    </article>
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
  const [previewTemplate, setPreviewTemplate] =
    React.useState<ResumeTemplate | null>(null);

  const [activeStep, setActiveStep] = React.useState<StudioStep>(1);
  const [slideDirection, setSlideDirection] = React.useState<
    "forward" | "backward"
  >("forward");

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
  const [resultTab, setResultTab] = React.useState<ResultTab>("resume");
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [savedApplied, setSavedApplied] = React.useState(false);

  const [canScrollLeft, setCanScrollLeft] = React.useState(false);
  const [canScrollRight, setCanScrollRight] = React.useState(true);

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const carouselRef = React.useRef<HTMLDivElement>(null);

  const activeProviderConfig = getProviderConfig(provider);
  const selectedTemplate = getResumeTemplateById(selectedTemplateId);

  const filteredTemplates = React.useMemo(
    () =>
      templateCategory === "All"
        ? RESUME_TEMPLATES
        : RESUME_TEMPLATES.filter((tpl) => tpl.category === templateCategory),
    [templateCategory]
  );

  const hasResumeSource =
    buildMode === "old-resume"
      ? Boolean(oldResumeFile || oldResumeText.trim())
      : Boolean(fullName.trim() && experience.trim());

  const goToStep = React.useCallback(
    (nextStep: StudioStep) => {
      setSlideDirection(nextStep >= activeStep ? "forward" : "backward");
      setActiveStep(nextStep);
    },
    [activeStep]
  );

  const handleSelectTemplate = React.useCallback((id: ResumeTemplateId) => {
    setSelectedTemplateId(id);
  }, []);

  const handlePreviewTemplate = React.useCallback((tpl: ResumeTemplate) => {
    setPreviewTemplate(tpl);
  }, []);

  const syncCarouselScrollState = React.useCallback(() => {
    const el = carouselRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  React.useEffect(() => {
    const el = carouselRef.current;
    if (!el) return;
    const raf = window.requestAnimationFrame(syncCarouselScrollState);
    const onResize = () => syncCarouselScrollState();
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, [filteredTemplates, syncCarouselScrollState]);

  React.useEffect(() => {
    if (!previewTemplate) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPreviewTemplate(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewTemplate]);

  const handleSlideCarousel = (direction: -1 | 1) => {
    const el = carouselRef.current;
    if (!el) return;
    const step = Math.max(220, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  const handleCategoryChange = (category: "All" | ResumeTemplateCategory) => {
    setTemplateCategory(category);
    carouselRef.current?.scrollTo({ left: 0, behavior: "smooth" });
  };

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

      const typedResult = data as BuilderResult;
      setResult(typedResult);
      setResultTab("resume");
      setSlideDirection("forward");
      setActiveStep(3);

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
    const html = buildPrintableResumeHtml(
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

  const activeResultTemplate = React.useMemo(
    () =>
      result?.template_id
        ? getResumeTemplateById(result.template_id)
        : selectedTemplate,
    [result, selectedTemplate]
  );

  const tailoredResumeBlocks = React.useMemo(
    () =>
      result
        ? parseResumeToBlocks(result.tailored_resume, "resume")
        : ([] as PaperBlock[]),
    [result]
  );

  const coverLetterBlocks = React.useMemo(
    () =>
      result
        ? parseResumeToBlocks(result.cover_letter, "cover")
        : ([] as PaperBlock[]),
    [result]
  );

  const previewModalBlocks = React.useMemo(
    () =>
      previewTemplate
        ? parseResumeToBlocks(
            previewTemplate.previewSkeleton.join("\n"),
            "resume"
          )
        : ([] as PaperBlock[]),
    [previewTemplate]
  );

  const getActiveExportPayload = () => {
    if (!result) return { label: "resume", filename: "resume.txt", text: "" };
    const slug = (company || jobTitle || "resume")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    if (resultTab === "cover") {
      return {
        label: "cover",
        filename: `cover-letter-${slug || "target"}.txt`,
        text: result.cover_letter,
      };
    }
    if (resultTab === "keywords") {
      const summaryText = [
        `Fit Verdict: ${result.fit_verdict}`,
        `Resume Quality: ${result.resume_quality_score}/100`,
        `Job Match: ${result.job_match_score}/100`,
        `Matched Skills: ${result.matched_skills.join(", ") || "None"}`,
        `Missing Skills: ${result.missing_skills.join(", ") || "None"}`,
        "",
        "Tips:",
        ...result.improvement_tips.map((tip) => `• ${tip}`),
      ].join("\n");
      return {
        label: "keywords",
        filename: `keywords-tips-${slug || "target"}.txt`,
        text: summaryText,
      };
    }
    if (resultTab === "extracted") {
      return {
        label: "extracted",
        filename: `extracted-resume-${slug || "source"}.txt`,
        text: result.extracted_resume_text || result.tailored_resume,
      };
    }
    return {
      label: "resume",
      filename: `ats-resume-${slug || "target"}.txt`,
      text: result.tailored_resume,
    };
  };

  const activeExport = getActiveExportPayload();
  const printableDocKind: "resume" | "cover" =
    resultTab === "cover" ? "cover" : "resume";
  const printableContent = result
    ? printableDocKind === "cover"
      ? result.cover_letter
      : result.tailored_resume
    : "";

  const slideAnimClass =
    slideDirection === "forward"
      ? "animate-in fade-in slide-in-from-right-4 duration-200"
      : "animate-in fade-in slide-in-from-left-4 duration-200";

  return (
    <div className="flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
      {/* Compact Studio Header */}
      <section
        className={`${GLASS_SURFACE_CLASS} flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5`}
      >
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-semibold tracking-tight sm:text-xl">
              ATS Resume Studio
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="size-3" />
              {selectedTemplate.name} ({selectedTemplate.atsScore})
            </span>
            {(jobTitle || company) && (
              <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-white/50 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground dark:border-white/[0.10] dark:bg-white/[0.04]">
                {jobTitle || "Role"} {company ? `@ ${company}` : ""}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground sm:text-[13px]">
            Choose a white ATS PDF template below, step through your source &amp; target job, and print a clean PDF.
          </p>
        </div>

        <Button
          size="sm"
          variant="ghost"
          nativeButton={false}
          render={<Link href="/jobs" />}
          className={GLASS_PILL_BUTTON_CLASS}
        >
          <ArrowLeft className="size-3.5" />
          Back to Jobs
        </Button>
      </section>

      {/* 1. 10 White PDF-Style Miniature Templates Horizontal Slider */}
      <section className={`${GLASS_SURFACE_CLASS} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <LayoutTemplate className="size-4 text-foreground/85" />
              <h2 className="text-sm font-semibold tracking-tight sm:text-base">
                ATS Paper Templates ({filteredTemplates.length}/
                {RESUME_TEMPLATES.length})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {RESUME_TEMPLATE_CATEGORIES.map((category) => {
                const count =
                  category === "All"
                    ? RESUME_TEMPLATES.length
                    : RESUME_TEMPLATES.filter((t) => t.category === category)
                        .length;
                const active = templateCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => handleCategoryChange(category)}
                    className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition-colors duration-150 ${
                      active
                        ? "border-transparent bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-sm"
                        : "border-black/[0.09] bg-white/55 text-muted-foreground hover:border-black/[0.18] hover:bg-white/85 hover:text-foreground dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:border-white/[0.20] dark:hover:bg-white/[0.08] dark:hover:text-foreground"
                    }`}
                  >
                    <span>{category}</span>
                    <span
                      className={`rounded-full px-1 text-[10px] tabular-nums ${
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
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setPreviewTemplate(selectedTemplate)}
              className={`${GLASS_PILL_BUTTON_CLASS} h-8 px-3 text-[11px]`}
            >
              <Eye className="size-3.5" />
              Preview Selected
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Slide templates left"
              disabled={!canScrollLeft}
              onClick={() => handleSlideCarousel(-1)}
              className="size-8 rounded-full border border-black/[0.09] bg-white/70 text-foreground hover:bg-white disabled:opacity-35 dark:border-white/[0.12] dark:bg-white/[0.06] dark:hover:bg-white/[0.12]"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Slide templates right"
              disabled={!canScrollRight}
              onClick={() => handleSlideCarousel(1)}
              className="size-8 rounded-full border border-black/[0.09] bg-white/70 text-foreground hover:bg-white disabled:opacity-35 dark:border-white/[0.12] dark:bg-white/[0.06] dark:hover:bg-white/[0.12]"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>

        <div
          ref={carouselRef}
          onScroll={syncCarouselScrollState}
          className="mt-3 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {filteredTemplates.map((tpl) => (
            <TemplateSlideCard
              key={tpl.id}
              template={tpl}
              isSelected={tpl.id === selectedTemplateId}
              onSelect={handleSelectTemplate}
              onPreview={handlePreviewTemplate}
            />
          ))}
        </div>
      </section>

      {/* Error Alert */}
      {errorMsg && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-xs text-destructive sm:text-sm"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            {errorMsg}
          </span>
          <div className="flex items-center gap-2">
            {!hasResumeSource && activeStep !== 1 && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => goToStep(1)}
                className="h-7 rounded-full border border-destructive/30 px-3 text-xs hover:bg-destructive/15"
              >
                Go to Step 1
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setErrorMsg(null)}
              className="h-7 rounded-full px-3 text-xs hover:bg-destructive/15"
            >
              Dismiss
            </Button>
          </div>
        </div>
      )}

      {/* 2. Compact 3-Step Horizontal / Pill-Switched Studio Deck */}
      <section className={`${GLASS_SURFACE_CLASS} overflow-hidden p-4 sm:p-5`}>
        {/* Top Step Tabs + Quick Status */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.07] pb-3 dark:border-white/[0.08]">
          <div
            role="tablist"
            aria-label="Resume builder steps"
            className="flex flex-wrap items-center gap-1.5"
          >
            {(
              [
                {
                  step: 1 as StudioStep,
                  label: "1. Resume Source",
                  badge: hasResumeSource ? "Ready" : undefined,
                  badgeTone: "emerald",
                },
                {
                  step: 2 as StudioStep,
                  label: "2. Target Job & AI",
                  badge: jobTitle.trim() ? jobTitle.trim() : activeProviderConfig.shortLabel,
                  badgeTone: "neutral",
                },
                {
                  step: 3 as StudioStep,
                  label: "3. Tailored PDF & Scores",
                  badge: result
                    ? `${result.job_match_score}% Match`
                    : isBuilding
                      ? "Building..."
                      : undefined,
                  badgeTone: "emerald",
                },
              ] as const
            ).map((item) => {
              const active = activeStep === item.step;
              return (
                <button
                  key={item.step}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => goToStep(item.step)}
                  className={`inline-flex h-8 items-center gap-2 rounded-full border px-3.5 text-xs font-medium transition-colors duration-150 ${
                    active
                      ? "border-transparent bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-sm"
                      : "border-black/[0.09] bg-white/55 text-muted-foreground hover:border-black/[0.18] hover:bg-white/85 hover:text-foreground dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:border-white/[0.20] dark:hover:bg-white/[0.08] dark:hover:text-foreground"
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge && (
                    <span
                      className={`max-w-[110px] truncate rounded-full px-1.5 py-0.5 text-[10px] ${
                        active
                          ? "bg-black/15 text-current dark:bg-black/20"
                          : item.badgeTone === "emerald"
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "bg-black/[0.06] text-muted-foreground dark:bg-white/[0.08]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={activeStep === 1}
              onClick={() =>
                goToStep((activeStep === 3 ? 2 : 1) as StudioStep)
              }
              className={`${GLASS_PILL_BUTTON_CLASS} h-8 px-3 text-xs disabled:opacity-40`}
            >
              <ChevronLeft className="size-3.5" />
              Back
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={activeStep === 3}
              onClick={() =>
                goToStep((activeStep === 1 ? 2 : 3) as StudioStep)
              }
              className={`${GLASS_PILL_BUTTON_CLASS} h-8 px-3 text-xs disabled:opacity-40`}
            >
              Next
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        </div>

        {/* Deck Slide Body */}
        <form
          onSubmit={(e) => {
            if (activeStep === 1) {
              e.preventDefault();
              goToStep(2);
              return;
            }
            if (activeStep === 3) {
              e.preventDefault();
              return;
            }
            void handleBuild(e);
          }}
          className="mt-4"
        >
          {/* STEP 1: Resume Source */}
          {activeStep === 1 && (
            <div key="step-1" className={`space-y-4 ${slideAnimClass}`}>
              <Tabs
                value={buildMode}
                onValueChange={(v) =>
                  setBuildMode(v as "old-resume" | "scratch")
                }
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <TabsList className="grid h-9 w-full max-w-md grid-cols-2 rounded-full border border-black/[0.08] bg-black/[0.04] p-1 dark:border-white/[0.08] dark:bg-white/[0.04]">
                    <TabsTrigger
                      value="old-resume"
                      className="rounded-full text-xs font-medium"
                    >
                      From Old Resume (PDF / Text)
                    </TabsTrigger>
                    <TabsTrigger
                      value="scratch"
                      className="rounded-full text-xs font-medium"
                    >
                      From Scratch
                    </TabsTrigger>
                  </TabsList>

                  <span className="text-xs text-muted-foreground">
                    Template:{" "}
                    <span className="font-medium text-foreground">
                      {selectedTemplate.name}
                    </span>
                  </span>
                </div>

                <TabsContent value="old-resume" className="mt-3.5">
                  <div className="grid gap-4 lg:grid-cols-12">
                    {/* Compact Dropzone + Saved Docs + Improvement Notes */}
                    <div className="flex flex-col gap-3 lg:col-span-5">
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
                        className="flex cursor-pointer items-center gap-3.5 rounded-xl border border-dashed border-black/[0.18] bg-white/45 px-4 py-4 transition-colors duration-150 hover:border-black/[0.32] hover:bg-white/75 dark:border-white/[0.16] dark:bg-white/[0.025] dark:hover:border-white/[0.32] dark:hover:bg-white/[0.05]"
                      >
                        {oldResumeFile ? (
                          <>
                            <FileCheck2 className="size-7 shrink-0 text-emerald-500" />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-sm font-medium">
                                {oldResumeFile.name}
                              </div>
                              <p className="text-xs text-muted-foreground">
                                {(oldResumeFile.size / 1024).toFixed(1)} KB ·
                                Click to replace
                              </p>
                            </div>
                            <button
                              type="button"
                              aria-label="Remove uploaded file"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOldResumeFile(null);
                              }}
                              className="rounded-full p-1 text-muted-foreground hover:bg-black/10 hover:text-foreground dark:hover:bg-white/10"
                            >
                              <X className="size-3.5" />
                            </button>
                          </>
                        ) : (
                          <>
                            <Upload className="size-6 shrink-0 text-muted-foreground" />
                            <div className="min-w-0">
                              <div className="text-sm font-medium">
                                Drop or upload old resume PDF
                              </div>
                              <p className="text-xs text-muted-foreground">
                                Supports PDF, TXT, MD, or PNG/JPEG
                              </p>
                            </div>
                          </>
                        )}
                      </div>

                      {documents.length > 0 && (
                        <div className="space-y-1.5">
                          <Label className="text-xs text-muted-foreground">
                            Saved resumes:
                          </Label>
                          <div className="flex flex-wrap gap-1.5">
                            {documents.slice(0, 4).map((doc) => (
                              <button
                                key={doc.id}
                                type="button"
                                onClick={() => {
                                  setOldResumeFile(null);
                                  setOldResumeText(doc.extracted_text);
                                }}
                                className="inline-flex h-7 items-center gap-1.5 rounded-full border border-black/[0.09] bg-white/65 px-2.5 text-[11px] font-medium text-foreground/85 transition-colors hover:border-black/25 hover:bg-white dark:border-white/[0.12] dark:bg-white/[0.05] dark:hover:border-white/25 dark:hover:bg-white/[0.1]"
                              >
                                <FileText className="size-3 text-muted-foreground" />
                                <span className="max-w-[140px] truncate">
                                  {doc.filename}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <Label
                          htmlFor="rb-upgrade-notes"
                          className="text-xs font-medium"
                        >
                          What should we improve? (Optional)
                        </Label>
                        <Input
                          id="rb-upgrade-notes"
                          className={GLASS_INPUT_CLASS}
                          value={upgradeNotes}
                          onChange={(e) => setUpgradeNotes(e.target.value)}
                          placeholder="e.g. Quantify bullets, highlight React & TypeScript..."
                        />
                      </div>
                    </div>

                    {/* Concise Old Resume Textarea */}
                    <div className="flex flex-col gap-1.5 lg:col-span-7">
                      <div className="flex items-center justify-between gap-2">
                        <Label
                          htmlFor="rb-old-text"
                          className="text-xs font-medium"
                        >
                          Or Paste Old Resume Text
                        </Label>
                        {oldResumeText && (
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {oldResumeText.length.toLocaleString()} chars
                          </span>
                        )}
                      </div>
                      <Textarea
                        id="rb-old-text"
                        rows={7}
                        className={`${GLASS_TEXTAREA_CLASS} min-h-[164px] max-h-[210px] resize-y font-mono text-xs`}
                        value={oldResumeText}
                        onChange={(e) => setOldResumeText(e.target.value)}
                        placeholder="Paste your existing resume content here..."
                      />
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="scratch" className="mt-3.5">
                  <div className="grid gap-4 lg:grid-cols-2">
                    {/* Left Column: Contact + Skills + Summary */}
                    <div className="space-y-3">
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label
                            htmlFor="rb-name"
                            className="text-xs font-medium"
                          >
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
                        <div className="space-y-1">
                          <Label
                            htmlFor="rb-email"
                            className="text-xs font-medium"
                          >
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
                        <div className="space-y-1">
                          <Label
                            htmlFor="rb-phone"
                            className="text-xs font-medium"
                          >
                            Phone
                          </Label>
                          <Input
                            id="rb-phone"
                            className={GLASS_INPUT_CLASS}
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+1 555-0100"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label
                            htmlFor="rb-location"
                            className="text-xs font-medium"
                          >
                            Location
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

                      <div className="space-y-1">
                        <Label
                          htmlFor="rb-skills"
                          className="text-xs font-medium"
                        >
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

                      <div className="space-y-1">
                        <Label
                          htmlFor="rb-summary"
                          className="text-xs font-medium"
                        >
                          Short Summary / Career Goal
                        </Label>
                        <Textarea
                          id="rb-summary"
                          rows={2}
                          className={`${GLASS_TEXTAREA_CLASS} min-h-[60px] max-h-[96px]`}
                          value={summary}
                          onChange={(e) => setSummary(e.target.value)}
                          placeholder="2–3 lines describing your background and target impact..."
                        />
                      </div>
                    </div>

                    {/* Right Column: Experience + Education / Projects */}
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <Label
                          htmlFor="rb-exp"
                          className="text-xs font-medium"
                        >
                          Work Experience &amp; Achievements *
                        </Label>
                        <Textarea
                          id="rb-exp"
                          rows={5}
                          className={`${GLASS_TEXTAREA_CLASS} min-h-[116px] max-h-[150px]`}
                          value={experience}
                          onChange={(e) => setExperience(e.target.value)}
                          placeholder="Role — Company (Dates)&#10;• Key project or measurable achievement..."
                        />
                      </div>

                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label
                            htmlFor="rb-edu"
                            className="text-xs font-medium"
                          >
                            Education (Optional)
                          </Label>
                          <Textarea
                            id="rb-edu"
                            rows={2}
                            className={`${GLASS_TEXTAREA_CLASS} min-h-[60px] max-h-[92px]`}
                            value={education}
                            onChange={(e) => setEducation(e.target.value)}
                            placeholder="Degree, University, Year..."
                          />
                        </div>
                        <div className="space-y-1">
                          <Label
                            htmlFor="rb-projects"
                            className="text-xs font-medium"
                          >
                            Projects (Optional)
                          </Label>
                          <Textarea
                            id="rb-projects"
                            rows={2}
                            className={`${GLASS_TEXTAREA_CLASS} min-h-[60px] max-h-[92px]`}
                            value={projects}
                            onChange={(e) => setProjects(e.target.value)}
                            placeholder="Notable builds or links..."
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </TabsContent>
              </Tabs>

              {/* Step 1 Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.07] pt-3 dark:border-white/[0.08]">
                <span className="text-xs text-muted-foreground">
                  {hasResumeSource
                    ? buildMode === "old-resume"
                      ? oldResumeFile
                        ? `Source attached: ${oldResumeFile.name}`
                        : `Resume text ready (${oldResumeText.trim().length} chars)`
                      : `Profile ready for ${fullName}`
                    : buildMode === "old-resume"
                      ? "Upload a resume file or paste resume text to continue."
                      : "Fill in your Full Name and Experience to continue."}
                </span>

                <Button
                  type="button"
                  onClick={() => goToStep(2)}
                  className={PRIMARY_PILL_CTA_CLASS}
                >
                  Next: Target Job &amp; AI
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP 2: Target Job & AI */}
          {activeStep === 2 && (
            <div key="step-2" className={`space-y-4 ${slideAnimClass}`}>
              <div className="grid gap-4 lg:grid-cols-12">
                {/* Left Column: Role, Company, Provider, Model, Tone */}
                <div className="space-y-3 lg:col-span-5">
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="rb-role" className="text-xs font-medium">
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
                    <div className="space-y-1">
                      <Label
                        htmlFor="rb-company"
                        className="text-xs font-medium"
                      >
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

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label
                        htmlFor="rb-provider"
                        className="text-xs font-medium"
                      >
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

                    <div className="space-y-1">
                      <Label htmlFor="rb-model" className="text-xs font-medium">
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

                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">
                      Cover Letter Tone
                    </Label>
                    <div className="flex flex-wrap gap-1.5">
                      {TONES.map((t) => {
                        const active = tone === t;
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setTone(t)}
                            className={`h-8 rounded-full border px-3.5 text-xs font-medium transition-colors duration-150 ${
                              active
                                ? "border-transparent bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-sm"
                                : "border-black/[0.09] bg-white/55 text-muted-foreground hover:border-black/[0.18] hover:bg-white/85 hover:text-foreground dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:border-white/[0.20] dark:hover:bg-white/[0.08] dark:hover:text-foreground"
                            }`}
                          >
                            {t}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div
                    className={`${COMPACT_INNER_CARD_CLASS} flex items-center justify-between gap-2 px-3 py-2 text-xs`}
                  >
                    <span className="truncate text-muted-foreground">
                      Source:{" "}
                      <span className="font-medium text-foreground">
                        {hasResumeSource
                          ? buildMode === "old-resume"
                            ? oldResumeFile
                              ? oldResumeFile.name
                              : "Pasted Resume"
                            : fullName
                          : "Not set yet"}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => goToStep(1)}
                      className="shrink-0 font-medium text-foreground underline-offset-2 hover:underline"
                    >
                      Edit
                    </button>
                  </div>
                </div>

                {/* Right Column: Job Description */}
                <div className="flex flex-col gap-1.5 lg:col-span-7">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="rb-jd" className="text-xs font-medium">
                      Target Job Description
                    </Label>
                    {jobDescription && (
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {jobDescription.length.toLocaleString()} chars
                      </span>
                    )}
                  </div>
                  <Textarea
                    id="rb-jd"
                    rows={8}
                    className={`${GLASS_TEXTAREA_CLASS} min-h-[192px] max-h-[240px] resize-y`}
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    placeholder="Paste target job description here to score your tailored resume directly against it..."
                  />
                </div>
              </div>

              {/* Step 2 Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.07] pt-3 dark:border-white/[0.08]">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => goToStep(1)}
                  className={GLASS_PILL_BUTTON_CLASS}
                >
                  <ChevronLeft className="size-3.5" />
                  Back to Resume Source
                </Button>

                <div className="flex flex-wrap items-center gap-2">
                  {result && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => goToStep(3)}
                      className={GLASS_PILL_BUTTON_CLASS}
                    >
                      View Generated PDF
                      <ChevronRight className="size-3.5" />
                    </Button>
                  )}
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
                      ? "Generating Tailored Resume..."
                      : "Generate Tailored Resume"}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Tailored PDF & Scores */}
          {activeStep === 3 && (
            <div key="step-3" className={`space-y-4 ${slideAnimClass}`}>
              {isBuilding ? (
                <div
                  className={`${COMPACT_INNER_CARD_CLASS} flex flex-col items-center justify-center gap-3 py-14 text-center`}
                >
                  <Loader2 className="size-8 animate-spin text-foreground/75" />
                  <div className="space-y-1 px-6">
                    <p className="text-sm font-medium sm:text-base">
                      Tailoring your {selectedTemplate.name} PDF...
                    </p>
                    <p className="max-w-md text-xs text-muted-foreground sm:text-sm">
                      Aligning experience bullets with keywords and scoring your job match.
                    </p>
                  </div>
                </div>
              ) : !result ? (
                <div
                  className={`${COMPACT_INNER_CARD_CLASS} flex flex-col items-center justify-center gap-3 border-dashed py-12 text-center`}
                >
                  <Sparkles className="size-7 text-muted-foreground" />
                  <div className="space-y-1 px-6">
                    <p className="text-sm font-medium sm:text-base">
                      No tailored PDF generated yet
                    </p>
                    <p className="max-w-md text-xs text-muted-foreground sm:text-sm">
                      Add your resume source in Step 1 and target job details in Step 2, then click Generate Tailored Resume.
                    </p>
                  </div>
                  <Button
                    type="button"
                    onClick={() => goToStep(hasResumeSource ? 2 : 1)}
                    className={PRIMARY_PILL_CTA_CLASS}
                  >
                    {hasResumeSource
                      ? "Go to Target Job & AI"
                      : "Go to Resume Source"}
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              ) : (
                <>
                  {/* Compact Score Pills/Bars + Verdict Strip */}
                  <div className="grid gap-3 md:grid-cols-12">
                    <div
                      className={`${COMPACT_INNER_CARD_CLASS} flex flex-col justify-center gap-1.5 px-4 py-2.5 md:col-span-4`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-muted-foreground">
                          Resume Quality
                        </span>
                        <span
                          className={`font-bold tabular-nums ${scoreColor(result.resume_quality_score)}`}
                        >
                          {result.resume_quality_score}/100
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.08]">
                        <div
                          className={`h-full rounded-full transition-[width] duration-500 ease-out ${barColor(result.resume_quality_score)}`}
                          style={{ width: `${result.resume_quality_score}%` }}
                        />
                      </div>
                    </div>

                    <div
                      className={`${COMPACT_INNER_CARD_CLASS} flex flex-col justify-center gap-1.5 px-4 py-2.5 md:col-span-4`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-muted-foreground">
                          Job Match
                        </span>
                        <span
                          className={`font-bold tabular-nums ${scoreColor(result.job_match_score)}`}
                        >
                          {result.job_match_score}/100
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.08]">
                        <div
                          className={`h-full rounded-full transition-[width] duration-500 ease-out ${barColor(result.job_match_score)}`}
                          style={{ width: `${result.job_match_score}%` }}
                        />
                      </div>
                    </div>

                    <div
                      className={`${COMPACT_INNER_CARD_CLASS} flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 md:col-span-4`}
                    >
                      <Badge
                        variant="outline"
                        className={`rounded-full px-2.5 py-0.5 text-[11px] ${verdictClasses(result.fit_verdict)}`}
                      >
                        {result.fit_verdict}
                      </Badge>
                      <span className="truncate font-mono text-[11px] text-muted-foreground">
                        {result.model_used}
                      </span>
                    </div>
                  </div>

                  {/* Clean Tabbed Views + Export Action Pills */}
                  <Tabs
                    value={resultTab}
                    onValueChange={(v) => setResultTab(v as ResultTab)}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <TabsList className="h-9 flex-wrap rounded-full border border-black/[0.08] bg-black/[0.04] p-1 dark:border-white/[0.08] dark:bg-white/[0.04]">
                        <TabsTrigger
                          value="resume"
                          className="rounded-full px-3 text-xs font-medium"
                        >
                          Tailored Resume
                        </TabsTrigger>
                        <TabsTrigger
                          value="cover"
                          className="rounded-full px-3 text-xs font-medium"
                        >
                          Cover Letter
                        </TabsTrigger>
                        <TabsTrigger
                          value="keywords"
                          className="rounded-full px-3 text-xs font-medium"
                        >
                          Keywords &amp; Tips
                        </TabsTrigger>
                        <TabsTrigger
                          value="extracted"
                          className="rounded-full px-3 text-xs font-medium"
                        >
                          Extracted Text
                        </TabsTrigger>
                      </TabsList>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() =>
                            handleCopy(activeExport.label, activeExport.text)
                          }
                          className={GLASS_PILL_BUTTON_CLASS}
                        >
                          {copiedKey === activeExport.label ? (
                            <Check className="size-3.5" />
                          ) : (
                            <Copy className="size-3.5" />
                          )}
                          {copiedKey === activeExport.label ? "Copied" : "Copy"}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() =>
                            handleDownload(
                              activeExport.filename,
                              activeExport.text
                            )
                          }
                          className={GLASS_PILL_BUTTON_CLASS}
                        >
                          <Download className="size-3.5" />
                          Download .txt
                        </Button>
                        <Button
                          type="button"
                          onClick={() =>
                            handlePrintAtsPdf(
                              printableDocKind,
                              printableContent
                            )
                          }
                          className={PRIMARY_PILL_CTA_CLASS}
                        >
                          <Printer className="size-3.5" />
                          Print / Save PDF
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={handleSaveToApplied}
                          className={`${GLASS_PILL_BUTTON_CLASS} ${
                            savedApplied
                              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : ""
                          }`}
                        >
                          <BookmarkCheck className="size-3.5" />
                          {savedApplied
                            ? "Saved to Applied To!"
                            : "Save to Applied To"}
                        </Button>
                      </div>
                    </div>

                    {/* Crisp White A4 PDF Paper Sheet - Tailored Resume */}
                    <TabsContent value="resume" className="mt-3">
                      <div className="max-h-[420px] overflow-y-auto rounded-xl border border-black/[0.08] bg-zinc-200/75 p-3 sm:p-5 dark:border-white/[0.08] dark:bg-zinc-950/65">
                        <WhitePdfPaperSheet
                          blocks={tailoredResumeBlocks}
                          template={activeResultTemplate}
                          docKind="resume"
                        />
                      </div>
                    </TabsContent>

                    {/* Crisp White A4 PDF Paper Sheet - Cover Letter */}
                    <TabsContent value="cover" className="mt-3">
                      <div className="max-h-[420px] overflow-y-auto rounded-xl border border-black/[0.08] bg-zinc-200/75 p-3 sm:p-5 dark:border-white/[0.08] dark:bg-zinc-950/65">
                        <WhitePdfPaperSheet
                          blocks={coverLetterBlocks}
                          template={activeResultTemplate}
                          docKind="cover"
                        />
                      </div>
                    </TabsContent>

                    {/* Keywords & Tips */}
                    <TabsContent value="keywords" className="mt-3">
                      <div className="grid max-h-[420px] gap-3 overflow-y-auto md:grid-cols-2">
                        <div
                          className={`${COMPACT_INNER_CARD_CLASS} space-y-2.5 p-4`}
                        >
                          <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            Matched Skills ({result.matched_skills.length})
                          </div>
                          {result.matched_skills.length === 0 ? (
                            <p className="text-xs text-muted-foreground">
                              Add a target job description to score keyword coverage.
                            </p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {result.matched_skills.map((skill) => (
                                <span
                                  key={skill}
                                  className="inline-flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 dark:text-emerald-300"
                                >
                                  <CheckCircle2 className="size-3 text-emerald-600 dark:text-emerald-400" />
                                  {skill}
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="pt-2 text-xs font-semibold text-amber-700 dark:text-amber-400">
                            Missing Skills ({result.missing_skills.length})
                          </div>
                          {result.missing_skills.length === 0 ? (
                            <p className="text-xs text-muted-foreground">
                              No missing JD skills detected.
                            </p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {result.missing_skills.map((skill) => (
                                <span
                                  key={skill}
                                  className="inline-flex items-center gap-1 rounded-full border border-rose-500/20 bg-rose-500/10 px-2.5 py-0.5 text-[11px] font-medium text-rose-700 dark:text-rose-300"
                                >
                                  <XCircle className="size-3 text-rose-500" />
                                  {skill}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div
                          className={`${COMPACT_INNER_CARD_CLASS} space-y-2 p-4`}
                        >
                          <div className="text-xs font-semibold uppercase tracking-wider text-foreground">
                            ATS &amp; Tailoring Suggestions
                          </div>
                          {result.improvement_tips.length === 0 ? (
                            <p className="text-xs text-muted-foreground">
                              Your resume aligns cleanly with the selected template.
                            </p>
                          ) : (
                            <ul className="space-y-1.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                              {result.improvement_tips.map((tip, idx) => (
                                <li key={idx} className="flex gap-2">
                                  <span className="text-foreground/70">•</span>
                                  <span>{tip}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    </TabsContent>

                    {/* Extracted Text */}
                    <TabsContent value="extracted" className="mt-3">
                      <pre className="max-h-[420px] overflow-auto rounded-xl border border-black/[0.08] bg-white/75 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-foreground/90 dark:border-white/[0.08] dark:bg-black/30 dark:text-zinc-200">
                        {result.extracted_resume_text?.trim()
                          ? result.extracted_resume_text
                          : "Built from scratch — no uploaded source PDF text to display. Switch to Tailored Resume to preview or print your PDF."}
                      </pre>
                    </TabsContent>
                  </Tabs>
                </>
              )}

              {/* Step 3 Footer */}
              {result && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.07] pt-3 dark:border-white/[0.08]">
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => goToStep(2)}
                      className={GLASS_PILL_BUTTON_CLASS}
                    >
                      <ChevronLeft className="size-3.5" />
                      Edit Job &amp; Regenerate
                    </Button>
                    <Button
                      variant="ghost"
                      nativeButton={false}
                      render={<Link href="/history" />}
                      className={GLASS_PILL_BUTTON_CLASS}
                    >
                      Saved in History
                    </Button>
                  </div>

                  {savedApplied && (
                    <Link
                      href="/applied"
                      className="text-xs font-medium text-emerald-600 hover:underline sm:text-sm dark:text-emerald-400"
                    >
                      View in Applied To →
                    </Link>
                  )}
                </div>
              )}
            </div>
          )}
        </form>
      </section>

      {/* White PDF Paper Preview Modal */}
      {previewTemplate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="template-preview-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in duration-150"
          onClick={() => setPreviewTemplate(null)}
        >
          <div
            className={`${GLASS_SURFACE_CLASS} relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden p-5`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-black/[0.08] pb-3.5 dark:border-white/[0.08]">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3
                    id="template-preview-title"
                    className="text-base font-semibold tracking-tight sm:text-lg"
                  >
                    {previewTemplate.name}
                  </h3>
                  <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    ATS {previewTemplate.atsScore}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {previewTemplate.category} ·{" "}
                  {previewTemplate.printFontFamily === "serif"
                    ? "Classic Serif PDF"
                    : "Clean Sans-Serif PDF"}{" "}
                  · Best for {previewTemplate.bestFor}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Close layout preview"
                onClick={() => setPreviewTemplate(null)}
                className="rounded-full border border-black/[0.08] bg-white/70 hover:bg-white dark:border-white/[0.12] dark:bg-white/[0.06] dark:hover:bg-white/[0.12]"
              >
                <X className="size-4" />
              </Button>
            </div>

            <div className="mt-3.5 overflow-y-auto rounded-xl border border-black/[0.08] bg-zinc-200/80 p-3 sm:p-5 dark:border-white/[0.08] dark:bg-zinc-950/75">
              <WhitePdfPaperSheet
                blocks={previewModalBlocks}
                template={previewTemplate}
                docKind="resume"
              />
            </div>

            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.08] pt-3.5 dark:border-white/[0.08]">
              <span className="text-xs text-muted-foreground">
                Sections: {previewTemplate.sectionOrder.join(" · ")}
              </span>
              <Button
                type="button"
                onClick={() => {
                  setSelectedTemplateId(previewTemplate.id);
                  setPreviewTemplate(null);
                }}
                className={PRIMARY_PILL_CTA_CLASS}
              >
                {previewTemplate.id === selectedTemplateId
                  ? "Selected Template"
                  : "Use This Template"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
