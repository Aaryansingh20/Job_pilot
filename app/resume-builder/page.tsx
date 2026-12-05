"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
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
  FileCheck2,
  FileText,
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

type StudioView = "templates" | "create";
type ResultTab = "resume" | "cover" | "keywords" | "extracted";
type ToneOption = (typeof TONES)[number];

// Calm translucent glass tokens matching `/` and `/jobs` (no backdrop-blur inside scroll containers)
const STATIC_GLASS_TOOLBAR_CLASS =
  "rounded-2xl border border-black/[0.09] bg-white/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_16px_40px_-20px_rgba(11,14,13,0.10)] backdrop-blur-[10px] dark:border-white/[0.10] dark:border-t-white/[0.16] dark:border-l-white/[0.14] dark:bg-white/[0.045] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_20px_48px_-20px_rgba(0,0,0,0.55)]";

const STUDIO_PANEL_CLASS =
  "rounded-2xl border border-black/[0.09] bg-white/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_42px_-20px_rgba(11,14,13,0.10)] dark:border-white/[0.10] dark:border-t-white/[0.16] dark:border-l-white/[0.14] dark:bg-white/[0.045] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_20px_48px_-20px_rgba(0,0,0,0.55)]";

const COMPACT_INNER_CARD_CLASS =
  "rounded-xl border border-black/[0.08] bg-white/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:border-white/[0.08] dark:border-t-white/[0.13] dark:bg-white/[0.03] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]";

const GLASS_PILL_BUTTON_CLASS =
  "h-8 rounded-full border border-black/[0.09] bg-white/75 px-3.5 text-xs font-medium text-muted-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] transition-[border-color,background-color,color,transform] duration-150 hover:-translate-y-0.5 hover:border-black/[0.18] hover:bg-white/95 hover:text-foreground dark:border-white/[0.10] dark:border-t-white/[0.16] dark:bg-white/[0.05] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] dark:hover:border-white/[0.22] dark:hover:bg-white/[0.09] dark:hover:text-foreground";

const GLASS_SELECT_CLASS =
  "flex h-9 w-full min-w-0 cursor-pointer rounded-full border border-black/[0.09] bg-white/75 px-3.5 text-xs font-medium text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] outline-none transition-[border-color,background-color] duration-150 hover:border-black/[0.18] focus-visible:border-[var(--accent,var(--primary))]/60 focus-visible:ring-2 focus-visible:ring-[var(--accent,var(--primary))]/20 sm:text-sm dark:border-white/[0.10] dark:border-t-white/[0.16] dark:bg-white/[0.05] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] dark:hover:border-white/[0.22] dark:[color-scheme:dark]";

const GLASS_INPUT_CLASS =
  "h-9 rounded-xl border border-black/[0.09] bg-white/75 text-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] transition-[border-color,background-color] duration-150 focus-visible:border-[var(--accent,var(--primary))]/60 dark:border-white/[0.10] dark:bg-white/[0.035] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]";

const GLASS_TEXTAREA_CLASS =
  "rounded-xl border border-black/[0.09] bg-white/75 text-sm leading-relaxed shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] transition-[border-color,background-color] duration-150 focus-visible:border-[var(--accent,var(--primary))]/60 dark:border-white/[0.10] dark:bg-white/[0.035] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]";

const PRIMARY_PILL_CTA_CLASS =
  "group relative h-9 overflow-hidden rounded-full border border-transparent bg-[var(--accent,var(--primary))] px-4 text-xs font-semibold text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_24px_-6px_color-mix(in_srgb,var(--accent,var(--primary))_60%,transparent)] transition-[transform,box-shadow,opacity] duration-150 hover:-translate-y-0.5 hover:bg-[var(--accent,var(--primary))] hover:shadow-[0_0_32px_-4px_color-mix(in_srgb,var(--accent,var(--primary))_80%,transparent)] sm:text-sm";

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
};

const TEMPLATE_PAPER_STYLES: Record<ResumeTemplateId, TemplatePaperStyle> = {
  "classic-ats": { headerAlign: "center" },
  "faang-single-column": { headerAlign: "left" },
  "modern-tech": { headerAlign: "left" },
  "executive-impact": { headerAlign: "center" },
  "startup-founding": { headerAlign: "left" },
  "graduate-ats": { headerAlign: "left" },
  "product-hybrid": { headerAlign: "left" },
  "data-ml-specialist": { headerAlign: "left" },
  "remote-async": { headerAlign: "left" },
  "academic-cv": { headerAlign: "center" },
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
  if (
    trimmed.includes("@") ||
    trimmed.includes("http") ||
    trimmed.includes("|") ||
    trimmed.includes(",") ||
    /:\s+\S/.test(trimmed)
  ) {
    return false;
  }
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
  let currentSection = "";

  for (const raw of lines) {
    let trimmed = raw.replace(/^#{1,3}\s+/, "").trim();
    if (!trimmed) continue;

    if (/^\*\*(.+)\*\*$/.test(trimmed)) {
      trimmed = trimmed.slice(2, -2).trim();
    }

    if (isSectionHeading(trimmed) && headerCount > 0) {
      const headingText = trimmed.replace(/:$/, "").trim();
      passedFirstSection = true;
      currentSection = headingText;
      blocks.push({ kind: "heading", text: headingText });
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

    const skillMatch = /^([A-Za-z][A-Za-z0-9 &/+\-]{1,32}):\s+(.+)$/.exec(
      trimmed
    );
    if (
      skillMatch &&
      !trimmed.startsWith("http") &&
      !/\b(19|20)\d{2}\b/.test(trimmed)
    ) {
      blocks.push({
        kind: "skills",
        label: skillMatch[1],
        rest: skillMatch[2],
      });
      continue;
    }

    const isSkillsSection = /SKILL|COMPETENC|STACK|TOOL|CAPABILIT/i.test(
      currentSection
    );
    const looksLikeSentence =
      trimmed.length > 110 ||
      (trimmed.endsWith(".") &&
        !/\b(?:Inc|Corp|Ltd|Co|B\.S|M\.S|Ph\.D)\.$/.test(trimmed));

    const looksLikeRoleLine =
      !looksLikeSentence &&
      ((trimmed.includes("|") && !isSkillsSection) ||
        trimmed.includes(" — ") ||
        /\b(?:19|20)\d{2}\s*[–\-—]\s*(?:(?:19|20)\d{2}|Present|Current)\b/i.test(
          trimmed
        ) ||
        /\((?:19|20)\d{2}[^)]*\)/.test(trimmed) ||
        /\b(?:Summer|Spring|Fall|Winter|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(?:19|20)\d{2}\b/i.test(
          trimmed
        ));

    blocks.push({
      kind: looksLikeRoleLine ? "role" : "body",
      text: trimmed,
    });
  }

  return blocks;
}

const WhitePdfPaperSheet = React.memo(function WhitePdfPaperSheet({
  blocks,
  template,
  docKind = "resume",
}: {
  blocks: PaperBlock[];
  template: ResumeTemplate;
  docKind?: "resume" | "cover";
}) {
  const style = TEMPLATE_PAPER_STYLES[template.id];
  const isCenteredHeader = style.headerAlign === "center";
  const paperFontFamily =
    template.printFontFamily === "serif"
      ? 'Georgia, "Times New Roman", Times, serif'
      : 'var(--font-inter), ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';

  return (
    <div
      data-testid="white-pdf-paper-sheet"
      className="mx-auto w-full max-w-[760px] rounded-md p-6 shadow-[0_18px_45px_-16px_rgba(0,0,0,0.45)] sm:p-10"
      style={{
        backgroundColor: "#ffffff",
        color: "#111827",
        colorScheme: "light",
        border: "1px solid #e5e7eb",
        fontFamily: paperFontFamily,
      }}
    >
      {docKind === "cover" ? (
        <div
          className="space-y-3 text-[13.5px] leading-relaxed"
          style={{ color: "#1f2937" }}
        >
          {blocks.map((block, index) =>
            block.kind === "spacer" ? (
              <div key={index} className="h-2" />
            ) : (
              <p key={index} style={{ color: "#1f2937" }}>
                {"text" in block ? block.text : ""}
              </p>
            )
          )}
        </div>
      ) : (
        <div className="space-y-1.5" style={{ color: "#111827" }}>
          {blocks.map((block, index) => {
            if (block.kind === "name") {
              return (
                <div
                  key={index}
                  className={isCenteredHeader ? "text-center" : "text-left"}
                >
                  <h3
                    className="text-lg font-bold tracking-[0.03em] sm:text-xl"
                    style={{ color: "#0f172a", fontFamily: paperFontFamily }}
                  >
                    {block.text}
                  </h3>
                  {block.subtitle && (
                    <p
                      className="text-xs font-medium sm:text-sm"
                      style={{ color: "#4b5563" }}
                    >
                      {block.subtitle}
                    </p>
                  )}
                </div>
              );
            }
            if (block.kind === "contact") {
              const isLastContact = blocks[index + 1]?.kind !== "contact";
              return (
                <p
                  key={index}
                  className={`text-xs ${isLastContact ? "mb-1 pb-2.5" : "pb-0.5"} ${
                    isCenteredHeader ? "text-center" : "text-left"
                  }`}
                  style={{
                    color: "#4b5563",
                    borderBottom: isLastContact ? "1px solid #e5e7eb" : "none",
                  }}
                >
                  {block.text}
                </p>
              );
            }
            if (block.kind === "heading") {
              return (
                <h4
                  key={index}
                  className="mt-4 pb-1 text-[11.5px] font-bold tracking-[0.08em] uppercase sm:text-xs"
                  style={{
                    color: "#0f172a",
                    borderBottom: "1.5px solid #1f2937",
                    fontFamily: paperFontFamily,
                  }}
                >
                  {block.text}
                </h4>
              );
            }
            if (block.kind === "role") {
              return (
                <p
                  key={index}
                  className="pt-1.5 text-[13px] font-semibold"
                  style={{ color: "#1f2937" }}
                >
                  {block.text}
                </p>
              );
            }
            if (block.kind === "skills") {
              return (
                <p
                  key={index}
                  className="text-[12.5px] leading-relaxed"
                  style={{ color: "#1f2937" }}
                >
                  <span style={{ color: "#0f172a", fontWeight: 600 }}>
                    {block.label}:
                  </span>{" "}
                  <span style={{ color: "#1f2937" }}>{block.rest}</span>
                </p>
              );
            }
            if (block.kind === "bullet") {
              return (
                <div
                  key={index}
                  className="flex items-start gap-2 pl-2 text-[12.5px] leading-relaxed"
                  style={{ color: "#1f2937" }}
                >
                  <span
                    aria-hidden="true"
                    className="mt-0.5 shrink-0"
                    style={{ color: "#4b5563" }}
                  >
                    •
                  </span>
                  <span style={{ color: "#1f2937" }}>{block.text}</span>
                </div>
              );
            }
            if (block.kind === "body") {
              return (
                <p
                  key={index}
                  className="text-[12.5px] leading-relaxed"
                  style={{ color: "#1f2937" }}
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
});

type TemplateShowcaseViewProps = {
  selectedTemplate: ResumeTemplate;
  filteredTemplates: ResumeTemplate[];
  templateCategory: "All" | ResumeTemplateCategory;
  activeIndex: number;
  swipeDirection: "next" | "prev";
  hasSelectedJob: boolean;
  onCategoryChange: (category: "All" | ResumeTemplateCategory) => void;
  onSelectTemplateIndex: (index: number) => void;
  onStepTemplate: (delta: -1 | 1) => void;
  onEnterCreate: () => void;
};

const TemplateShowcaseView = React.memo(function TemplateShowcaseView({
  selectedTemplate,
  filteredTemplates,
  templateCategory,
  activeIndex,
  swipeDirection,
  hasSelectedJob,
  onCategoryChange,
  onSelectTemplateIndex,
  onStepTemplate,
  onEnterCreate,
}: TemplateShowcaseViewProps) {
  const touchStartRef = React.useRef<{ x: number; y: number } | null>(null);

  const showcaseBlocks = React.useMemo(
    () =>
      parseResumeToBlocks(selectedTemplate.previewSkeleton.join("\n"), "resume"),
    [selectedTemplate.previewSkeleton]
  );

  const handleTouchStart = React.useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const touch = e.touches[0];
      if (!touch) return;
      touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    },
    []
  );

  const handleTouchEnd = React.useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const start = touchStartRef.current;
      touchStartRef.current = null;
      if (!start) return;
      const touch = e.changedTouches[0];
      if (!touch) return;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        onStepTemplate(dx < 0 ? 1 : -1);
      }
    },
    [onStepTemplate]
  );

  const swipeAnimClass =
    swipeDirection === "next"
      ? "animate-in fade-in slide-in-from-right-3 duration-200 motion-reduce:animate-none"
      : "animate-in fade-in slide-in-from-left-3 duration-200 motion-reduce:animate-none";

  const canSwipe = filteredTemplates.length > 1;

  return (
    <div className="flex flex-col gap-3.5 animate-in fade-in duration-200 motion-reduce:animate-none">
      {/* Compact Top Toolbar */}
      <section className={`${STATIC_GLASS_TOOLBAR_CLASS} px-4 py-3 sm:px-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h1 className="truncate text-base font-semibold tracking-tight sm:text-lg">
              {selectedTemplate.name}
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="size-3" />
              ATS {selectedTemplate.atsScore}
            </span>
            <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-white/70 px-2.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground tabular-nums dark:border-white/[0.10] dark:bg-white/[0.05]">
              {activeIndex + 1} / {filteredTemplates.length}
            </span>
            <span className="hidden text-xs text-muted-foreground md:inline">
              · {selectedTemplate.bestFor}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {hasSelectedJob && (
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
            )}
            <Button
              type="button"
              onClick={onEnterCreate}
              className={PRIMARY_PILL_CTA_CLASS}
            >
              <Sparkles className="size-3.5" />
              Create Resume
            </Button>
          </div>
        </div>

        {/* Compact Category Filter Pills */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-black/[0.06] pt-2.5 dark:border-white/[0.07]">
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
                aria-pressed={active}
                onClick={() => onCategoryChange(category)}
                className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition-colors duration-150 ${
                  active
                    ? "border-transparent bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-sm"
                    : "border-black/[0.09] bg-white/60 text-muted-foreground hover:border-black/[0.18] hover:bg-white/90 hover:text-foreground dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:border-white/[0.20] dark:hover:bg-white/[0.08] dark:hover:text-foreground"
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
      </section>

      {/* One Big Calm Center Showcase Box */}
      <section
        aria-label="Resume template showcase"
        className={`${STUDIO_PANEL_CLASS} overflow-hidden`}
      >
        {/* Full White A4 PDF Paper Stage */}
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="relative flex touch-pan-y items-center justify-center gap-3 bg-zinc-200/75 px-3 py-5 sm:gap-5 sm:px-6 sm:py-8 dark:bg-zinc-950/70"
        >
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!canSwipe}
            aria-label="Previous template"
            onClick={() => onStepTemplate(-1)}
            className="hidden h-10 shrink-0 self-start rounded-full border border-black/[0.10] bg-white/90 px-3 text-xs font-medium text-zinc-800 shadow-sm transition-[transform,background-color] duration-150 hover:-translate-x-0.5 hover:bg-white disabled:opacity-35 lg:sticky lg:top-[42vh] lg:inline-flex dark:border-white/[0.14] dark:bg-zinc-900/90 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            <ChevronLeft className="size-4" />
            <span>Prev</span>
          </Button>

          <div
            key={selectedTemplate.id}
            className={`w-full max-w-[760px] ${swipeAnimClass}`}
          >
            <WhitePdfPaperSheet
              blocks={showcaseBlocks}
              template={selectedTemplate}
              docKind="resume"
            />
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!canSwipe}
            aria-label="Next template"
            onClick={() => onStepTemplate(1)}
            className="hidden h-10 shrink-0 self-start rounded-full border border-black/[0.10] bg-white/90 px-3 text-xs font-medium text-zinc-800 shadow-sm transition-[transform,background-color] duration-150 hover:translate-x-0.5 hover:bg-white disabled:opacity-35 lg:sticky lg:top-[42vh] lg:inline-flex dark:border-white/[0.14] dark:bg-zinc-900/90 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            <span>Next</span>
            <ChevronRight className="size-4" />
          </Button>
        </div>

        {/* Sleek Clickable Bottom Switcher Bar (Prev / 1–10 Pills / Next) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-black/[0.08] px-4 py-3 sm:px-5 dark:border-white/[0.08]">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!canSwipe}
            aria-label="Previous template"
            onClick={() => onStepTemplate(-1)}
            className={`${GLASS_PILL_BUTTON_CLASS} h-8 px-3 text-xs disabled:opacity-40`}
          >
            <ChevronLeft className="size-3.5" />
            Prev
          </Button>

          <div
            role="group"
            aria-label="Template switcher"
            className="flex flex-wrap items-center justify-center gap-1.5"
          >
            {filteredTemplates.map((tpl, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  title={`${tpl.name} (${tpl.atsScore})`}
                  aria-label={`Template ${idx + 1}: ${tpl.name}`}
                  aria-pressed={active}
                  onClick={() => onSelectTemplateIndex(idx)}
                  className={`inline-flex h-7 min-w-8 items-center justify-center rounded-full border px-2.5 font-mono text-xs font-medium tabular-nums transition-colors duration-150 ${
                    active
                      ? "border-transparent bg-[var(--accent,var(--primary))] font-semibold text-[var(--accent-ink,var(--primary-foreground))] shadow-sm"
                      : "border-black/[0.09] bg-white/65 text-muted-foreground hover:border-black/[0.2] hover:bg-white hover:text-foreground dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:border-white/[0.22] dark:hover:bg-white/[0.10] dark:hover:text-foreground"
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!canSwipe}
            aria-label="Next template"
            onClick={() => onStepTemplate(1)}
            className={`${GLASS_PILL_BUTTON_CLASS} h-8 px-3 text-xs disabled:opacity-40`}
          >
            Next
            <ChevronRight className="size-3.5" />
          </Button>
        </div>
      </section>
    </div>
  );
});

type CreateResultsPaneProps = {
  result: BuilderResult | null;
  isBuilding: boolean;
  resultTab: ResultTab;
  onResultTabChange: (tab: ResultTab) => void;
  selectedTemplate: ResumeTemplate;
  resumeBlocks: PaperBlock[];
  coverBlocks: PaperBlock[];
  hasUserDraft: boolean;
  includeCoverLetter: boolean;
  tone: ToneOption;
  oldResumeText: string;
  copiedKey: string | null;
  savedApplied: boolean;
  activeExportLabel: string;
  onCopy: () => void;
  onDownload: () => void;
  onPrint: () => void;
  onSaveToApplied: () => void;
};

const CreateResultsPane = React.memo(function CreateResultsPane({
  result,
  isBuilding,
  resultTab,
  onResultTabChange,
  selectedTemplate,
  resumeBlocks,
  coverBlocks,
  hasUserDraft,
  includeCoverLetter,
  tone,
  oldResumeText,
  copiedKey,
  savedApplied,
  activeExportLabel,
  onCopy,
  onDownload,
  onPrint,
  onSaveToApplied,
}: CreateResultsPaneProps) {
  const sheetTemplate = selectedTemplate;
  const canExportDocument = Boolean(result);

  return (
    <section
      className={`${STUDIO_PANEL_CLASS} flex flex-col gap-3 p-4 lg:col-span-7`}
    >
      {/* Tabs + Export Action Pills */}
      <Tabs
        value={resultTab}
        onValueChange={(v) => onResultTabChange(v as ResultTab)}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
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
              ATS Score &amp; Tips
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
              disabled={!canExportDocument}
              onClick={onPrint}
              className={`${PRIMARY_PILL_CTA_CLASS} h-8 px-3 text-xs disabled:opacity-45`}
            >
              <Printer className="size-3.5" />
              Print / Save PDF
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={!canExportDocument}
              onClick={onCopy}
              className={`${GLASS_PILL_BUTTON_CLASS} h-8 px-3 disabled:opacity-45`}
            >
              {copiedKey === activeExportLabel ? (
                <Check className="size-3.5" />
              ) : (
                <Copy className="size-3.5" />
              )}
              {copiedKey === activeExportLabel ? "Copied" : "Copy"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={!canExportDocument}
              onClick={onDownload}
              className={`${GLASS_PILL_BUTTON_CLASS} h-8 px-3 disabled:opacity-45`}
            >
              <Download className="size-3.5" />
              Download .txt
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={!canExportDocument}
              onClick={onSaveToApplied}
              className={`${GLASS_PILL_BUTTON_CLASS} h-8 px-3 disabled:opacity-45 ${
                savedApplied
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : ""
              }`}
            >
              <BookmarkCheck className="size-3.5" />
              {savedApplied ? "Saved to Applied To!" : "Save to Applied To"}
            </Button>
          </div>
        </div>

        {/* Compact Score Bars */}
        {result && (
          <div className="mt-3 grid gap-2.5 sm:grid-cols-12">
            <div
              className={`${COMPACT_INNER_CARD_CLASS} flex flex-col justify-center gap-1.5 px-3.5 py-2 sm:col-span-4`}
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
              className={`${COMPACT_INNER_CARD_CLASS} flex flex-col justify-center gap-1.5 px-3.5 py-2 sm:col-span-4`}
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
              className={`${COMPACT_INNER_CARD_CLASS} flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:col-span-4`}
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
        )}

        {/* Tab 1: Tailored Resume on Live White A4 PDF Sheet (Zero backdrop-blur inside scroll container) */}
        <TabsContent value="resume" className="mt-3">
          {isBuilding ? (
            <div
              className={`${COMPACT_INNER_CARD_CLASS} flex flex-col items-center justify-center gap-3 py-20 text-center`}
            >
              <Loader2 className="size-8 animate-spin text-foreground/80" />
              <div className="space-y-1 px-6">
                <p className="text-sm font-medium sm:text-base">
                  Tailoring your {selectedTemplate.name} resume &amp; cover
                  letter...
                </p>
                <p className="max-w-md text-xs text-muted-foreground sm:text-sm">
                  Aligning experience bullets, ATS keywords, and{" "}
                  {tone.toLowerCase()} cover letter phrasing.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {!result && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
                  <span>
                    {hasUserDraft
                      ? `Live Draft Preview · ${selectedTemplate.name}`
                      : `Template Preview · ${selectedTemplate.name} (${selectedTemplate.atsScore})`}
                  </span>
                  <span>
                    Click Generate Resume &amp; Cover Letter to tailor with AI
                  </span>
                </div>
              )}
              <div className="max-h-[680px] overflow-y-auto rounded-xl border border-black/[0.08] bg-zinc-200/80 p-3 sm:p-5 dark:border-white/[0.08] dark:bg-zinc-950/75">
                <WhitePdfPaperSheet
                  blocks={resumeBlocks}
                  template={sheetTemplate}
                  docKind="resume"
                />
              </div>
            </div>
          )}
        </TabsContent>

        {/* Tab 2: Cover Letter on Live White A4 PDF Sheet */}
        <TabsContent value="cover" className="mt-3">
          {isBuilding ? (
            <div
              className={`${COMPACT_INNER_CARD_CLASS} flex flex-col items-center justify-center gap-3 py-20 text-center`}
            >
              <Loader2 className="size-8 animate-spin text-foreground/80" />
              <p className="text-sm font-medium">
                Drafting {tone.toLowerCase()} cover letter...
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {!result && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
                  <span>
                    {includeCoverLetter
                      ? `Live Cover Letter Draft · ${tone} Tone`
                      : "Cover letter is set to minimal — toggle Include Cover Letter on the left to emphasize it"}
                  </span>
                  <span>Ready to tailor on generate</span>
                </div>
              )}
              <div className="max-h-[680px] overflow-y-auto rounded-xl border border-black/[0.08] bg-zinc-200/80 p-3 sm:p-5 dark:border-white/[0.08] dark:bg-zinc-950/75">
                <WhitePdfPaperSheet
                  blocks={coverBlocks}
                  template={sheetTemplate}
                  docKind="cover"
                />
              </div>
            </div>
          )}
        </TabsContent>

        {/* Tab 3: ATS Score & Tips */}
        <TabsContent value="keywords" className="mt-3">
          {!result ? (
            <div
              className={`${COMPACT_INNER_CARD_CLASS} space-y-3 p-5 text-xs sm:text-sm`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-foreground">
                  {selectedTemplate.name} · ATS {selectedTemplate.atsScore}
                </span>
                <span className="text-xs text-muted-foreground">
                  {selectedTemplate.bestFor}
                </span>
              </div>
              <p className="leading-relaxed text-muted-foreground">
                {selectedTemplate.summary}
              </p>
              <div className="space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  Template Section Order
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedTemplate.sectionOrder.map((sec) => (
                    <span
                      key={sec}
                      className="rounded-full border border-black/[0.08] bg-white/70 px-2.5 py-0.5 text-[11px] font-medium text-foreground dark:border-white/[0.10] dark:bg-white/[0.05]"
                    >
                      {sec}
                    </span>
                  ))}
                </div>
              </div>
              <p className="pt-1 text-xs text-muted-foreground">
                Add your resume &amp; target job description on the left, then
                click{" "}
                <span className="font-medium text-foreground">
                  Generate Resume &amp; Cover Letter
                </span>{" "}
                to see live ATS Quality &amp; Job Match scoring.
              </p>
            </div>
          ) : (
            <div className="grid max-h-[680px] gap-3 overflow-y-auto md:grid-cols-2">
              <div className={`${COMPACT_INNER_CARD_CLASS} space-y-2.5 p-4`}>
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

              <div className={`${COMPACT_INNER_CARD_CLASS} space-y-2 p-4`}>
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
          )}
        </TabsContent>

        {/* Tab 4: Extracted Text */}
        <TabsContent value="extracted" className="mt-3">
          <pre className="max-h-[680px] overflow-auto rounded-xl border border-black/[0.08] bg-white/80 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-foreground/90 dark:border-white/[0.08] dark:bg-black/35 dark:text-zinc-200">
            {result?.extracted_resume_text?.trim()
              ? result.extracted_resume_text
              : oldResumeText.trim()
                ? oldResumeText.trim()
                : "Upload a resume PDF/TXT or paste your existing resume on the left to inspect extracted plain text."}
          </pre>
        </TabsContent>
      </Tabs>

      {/* Post-generation quick links */}
      {result && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.07] pt-3 dark:border-white/[0.08]">
          <Link
            href="/history"
            className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground hover:underline"
          >
            Saved in History →
          </Link>
          {savedApplied && (
            <Link
              href="/applied"
              className="text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
            >
              View in Applied To →
            </Link>
          )}
        </div>
      )}
    </section>
  );
});

function buildDraftResumeText({
  buildMode,
  oldResumeText,
  fullName,
  email,
  phone,
  location,
  summary,
  skills,
  experience,
  projects,
  education,
  template,
}: {
  buildMode: "old-resume" | "scratch";
  oldResumeText: string;
  fullName: string;
  email: string;
  phone: string;
  location: string;
  summary: string;
  skills: string;
  experience: string;
  projects: string;
  education: string;
  template: ResumeTemplate;
}): { text: string; isUserDraft: boolean } {
  if (buildMode === "old-resume") {
    const cleaned = oldResumeText.trim();
    if (cleaned) {
      return { text: cleaned, isUserDraft: true };
    }
    return { text: template.previewSkeleton.join("\n"), isUserDraft: false };
  }

  const hasScratchData = Boolean(
    fullName.trim() ||
      summary.trim() ||
      skills.trim() ||
      experience.trim() ||
      projects.trim() ||
      education.trim()
  );
  if (!hasScratchData) {
    return { text: template.previewSkeleton.join("\n"), isUserDraft: false };
  }

  const lines: string[] = [];
  lines.push((fullName.trim() || "YOUR FULL NAME").toUpperCase());
  const contactParts = [location.trim(), email.trim(), phone.trim()].filter(
    Boolean
  );
  lines.push(
    contactParts.length > 0
      ? contactParts.join(" | ")
      : "City, Country | email@example.com"
  );

  if (summary.trim()) {
    lines.push("PROFESSIONAL SUMMARY", summary.trim());
  }
  if (skills.trim()) {
    lines.push("CORE COMPETENCIES", skills.trim());
  }
  if (experience.trim()) {
    lines.push("EXPERIENCE", experience.trim());
  }
  if (projects.trim()) {
    lines.push("KEY PROJECTS", projects.trim());
  }
  if (education.trim()) {
    lines.push("EDUCATION", education.trim());
  }

  return { text: lines.join("\n"), isUserDraft: true };
}

function buildDraftCoverLetterText({
  fullName,
  jobTitle,
  company,
  tone,
  includeCoverLetter,
}: {
  fullName: string;
  jobTitle: string;
  company: string;
  tone: ToneOption;
  includeCoverLetter: boolean;
}): string {
  const roleLabel = jobTitle.trim() || "Target Role";
  const companyLabel = company.trim() || "Hiring Team";
  const signer = fullName.trim() || "Candidate Name";

  if (!includeCoverLetter) {
    return [
      `Cover Letter Mode: Resume Focus`,
      "",
      `Toggle "Include Cover Letter" on the left if you want a full ${tone.toLowerCase()} cover letter generated alongside your tailored ${roleLabel} resume for ${companyLabel}.`,
    ].join("\n");
  }

  return [
    `Dear Hiring Manager at ${companyLabel},`,
    "",
    `I am writing to express my interest in the ${roleLabel} opportunity at ${companyLabel}. With hands-on experience delivering measurable product and engineering outcomes, I would be excited to bring a ${tone.toLowerCase()} focus on execution and ownership to your team.`,
    "",
    `Once you click "Generate Resume & Cover Letter", Job Pilot will craft a tailored cover letter grounded strictly in your uploaded or entered background and matched directly to the ${companyLabel} job description.`,
    "",
    "Sincerely,",
    signer,
  ].join("\n");
}

function ResumeBuilderSkeleton() {
  return (
    <div className="flex flex-col gap-3.5">
      <div
        className={`${STATIC_GLASS_TOOLBAR_CLASS} flex items-center justify-between px-5 py-3.5`}
      >
        <div className="h-6 w-56 animate-pulse rounded-full bg-black/10 dark:bg-white/10" />
        <div className="h-9 w-36 animate-pulse rounded-full bg-black/10 dark:bg-white/10" />
      </div>
      <div
        className={`${STUDIO_PANEL_CLASS} flex min-h-[540px] items-center justify-center p-6`}
      >
        <div className="h-[480px] w-full max-w-[760px] animate-pulse rounded-md bg-white/80 dark:bg-white/10" />
      </div>
    </div>
  );
}

function ResumeBuilderWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const modeParam = searchParams.get("mode");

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

  const [studioView, setStudioView] = React.useState<StudioView>(
    modeParam === "create" ? "create" : "templates"
  );
  const [prevModeParam, setPrevModeParam] = React.useState(modeParam);
  if (modeParam !== prevModeParam) {
    setPrevModeParam(modeParam);
    setStudioView(modeParam === "create" ? "create" : "templates");
  }

  const [selectedTemplateId, setSelectedTemplateId] =
    React.useState<ResumeTemplateId>("classic-ats");
  const [templateCategory, setTemplateCategory] = React.useState<
    "All" | ResumeTemplateCategory
  >("All");
  const [swipeDirection, setSwipeDirection] = React.useState<"next" | "prev">(
    "next"
  );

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
  const [includeCoverLetter, setIncludeCoverLetter] = React.useState(true);
  const [tone, setTone] = React.useState<ToneOption>("Confident");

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

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Sync external job/draft updates when navigated back via Next.js <Activity>
  const incomingRole = selectedJob?.title || workspaceDraft.role || "";
  const incomingCompany = selectedJob?.company || workspaceDraft.company || "";
  const incomingJd =
    selectedJob?.fullDescription || workspaceDraft.jobDescription || "";
  const incomingResume = workspaceDraft.resumeText || "";
  const externalSyncKey = `${selectedJob?.id ?? ""}|${incomingRole}|${incomingCompany}|${incomingJd.length}|${incomingResume.length}`;
  const [prevExternalSyncKey, setPrevExternalSyncKey] =
    React.useState(externalSyncKey);
  if (externalSyncKey !== prevExternalSyncKey) {
    setPrevExternalSyncKey(externalSyncKey);
    if (incomingRole) setJobTitle(incomingRole);
    if (incomingCompany) setCompany(incomingCompany);
    if (incomingJd) setJobDescription(incomingJd);
    if (incomingResume && incomingResume !== result?.tailored_resume) {
      setOldResumeText(incomingResume);
    }
  }

  const settingsIdentityKey = `${settings.name}|${settings.email}`;
  const [prevSettingsIdentityKey, setPrevSettingsIdentityKey] =
    React.useState(settingsIdentityKey);
  if (settingsIdentityKey !== prevSettingsIdentityKey) {
    setPrevSettingsIdentityKey(settingsIdentityKey);
    if (!fullName && settings.name) setFullName(settings.name);
    if (!email && settings.email) setEmail(settings.email);
  }

  const providerSyncKey = `${workspaceDraft.provider}|${workspaceDraft.geminiModel}`;
  const [prevProviderSyncKey, setPrevProviderSyncKey] =
    React.useState(providerSyncKey);
  if (providerSyncKey !== prevProviderSyncKey) {
    setPrevProviderSyncKey(providerSyncKey);
    setProvider(workspaceDraft.provider);
    setModelId(workspaceDraft.geminiModel);
  }

  const activeProviderConfig = getProviderConfig(provider);
  const selectedTemplate = getResumeTemplateById(selectedTemplateId);

  const filteredTemplates = React.useMemo(
    () =>
      templateCategory === "All"
        ? RESUME_TEMPLATES
        : RESUME_TEMPLATES.filter((tpl) => tpl.category === templateCategory),
    [templateCategory]
  );

  const activeIndex = React.useMemo(() => {
    const idx = filteredTemplates.findIndex(
      (tpl) => tpl.id === selectedTemplateId
    );
    return idx >= 0 ? idx : 0;
  }, [filteredTemplates, selectedTemplateId]);

  const activeShowcaseTemplate =
    filteredTemplates[activeIndex] ?? selectedTemplate;

  const stepTemplate = React.useCallback(
    (delta: -1 | 1) => {
      if (filteredTemplates.length <= 1) return;
      const nextIdx =
        (activeIndex + delta + filteredTemplates.length) %
        filteredTemplates.length;
      setSwipeDirection(delta > 0 ? "next" : "prev");
      setSelectedTemplateId(filteredTemplates[nextIdx].id);
    },
    [activeIndex, filteredTemplates]
  );

  const handleSelectTemplateIndex = React.useCallback(
    (targetIdx: number) => {
      const targetTpl = filteredTemplates[targetIdx];
      if (!targetTpl) return;
      setSwipeDirection(targetIdx >= activeIndex ? "next" : "prev");
      setSelectedTemplateId(targetTpl.id);
    },
    [activeIndex, filteredTemplates]
  );

  const handleCategoryChange = React.useCallback(
    (category: "All" | ResumeTemplateCategory) => {
      const nextList =
        category === "All"
          ? RESUME_TEMPLATES
          : RESUME_TEMPLATES.filter((t) => t.category === category);
      setTemplateCategory(category);
      setSwipeDirection("next");
      if (
        nextList.length > 0 &&
        !nextList.some((t) => t.id === selectedTemplateId)
      ) {
        setSelectedTemplateId(nextList[0].id);
      }
    },
    [selectedTemplateId]
  );

  const handleEnterCreate = React.useCallback(() => {
    setStudioView("create");
    if (modeParam !== "create") {
      router.replace("/resume-builder?mode=create", { scroll: false });
    }
  }, [modeParam, router]);

  const handleBackToTemplates = React.useCallback(() => {
    setStudioView("templates");
    if (modeParam === "create") {
      router.replace("/resume-builder", { scroll: false });
    }
  }, [modeParam, router]);

  // Keyboard Left/Right Arrow navigation in templates showcase view
  React.useEffect(() => {
    if (studioView !== "templates") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepTemplate(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        stepTemplate(1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [studioView, stepTemplate]);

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
    setResultTab("resume");

    const effectiveUpgradeNotes = [
      upgradeNotes.trim(),
      !includeCoverLetter
        ? "Prioritize tailored resume optimization; keep cover letter brief."
        : "",
    ]
      .filter(Boolean)
      .join(" ");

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
        formData.append("upgradeNotes", effectiveUpgradeNotes);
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
            upgradeNotes: effectiveUpgradeNotes,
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

  // Defer live form preview typing so typing stays 60fps
  const draftState = React.useDeferredValue({
    buildMode,
    oldResumeText,
    fullName,
    email,
    phone,
    location,
    summary,
    skills,
    experience,
    projects,
    education,
    jobTitle,
    company,
    tone,
    includeCoverLetter,
    template: selectedTemplate,
  });

  const liveDraft = React.useMemo(
    () => buildDraftResumeText(draftState),
    [draftState]
  );

  const liveCoverDraft = React.useMemo(
    () =>
      buildDraftCoverLetterText({
        fullName: draftState.fullName,
        jobTitle: draftState.jobTitle,
        company: draftState.company,
        tone: draftState.tone,
        includeCoverLetter: draftState.includeCoverLetter,
      }),
    [draftState]
  );

  const resumeBlocks = React.useMemo(
    () =>
      parseResumeToBlocks(
        result ? result.tailored_resume : liveDraft.text,
        "resume"
      ),
    [result, liveDraft.text]
  );

  const coverBlocks = React.useMemo(
    () =>
      parseResumeToBlocks(
        result ? result.cover_letter : liveCoverDraft,
        "cover"
      ),
    [result, liveCoverDraft]
  );

  const activeExport = React.useMemo(() => {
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
        filename: `ats-score-tips-${slug || "target"}.txt`,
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
  }, [result, company, jobTitle, resultTab]);

  const handleCopy = React.useCallback(async () => {
    if (!activeExport.text) return;
    try {
      await navigator.clipboard.writeText(activeExport.text);
      setCopiedKey(activeExport.label);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      setErrorMsg("Unable to copy to clipboard in this browser context.");
    }
  }, [activeExport]);

  const handleDownload = React.useCallback(() => {
    if (!activeExport.text) return;
    const blob = new Blob([activeExport.text], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = activeExport.filename;
    a.click();
    URL.revokeObjectURL(url);
  }, [activeExport]);

  const handlePrintAtsPdf = React.useCallback(() => {
    if (!result) return;
    const docKind: "resume" | "cover" =
      resultTab === "cover" ? "cover" : "resume";
    const content =
      docKind === "cover" ? result.cover_letter : result.tailored_resume;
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
  }, [result, resultTab, company, jobTitle, selectedTemplate]);

  const handleSaveToApplied = React.useCallback(() => {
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
  }, [result, saveToApplied, jobTitle, company, selectedJob, jobDescription]);

  // DEFAULT VIEW: ONLY the single swipeable full-resume showcase box (zero below-fold bloat)
  if (studioView === "templates") {
    return (
      <TemplateShowcaseView
        selectedTemplate={activeShowcaseTemplate}
        filteredTemplates={filteredTemplates}
        templateCategory={templateCategory}
        activeIndex={activeIndex}
        swipeDirection={swipeDirection}
        hasSelectedJob={Boolean(selectedJob)}
        onCategoryChange={handleCategoryChange}
        onSelectTemplateIndex={handleSelectTemplateIndex}
        onStepTemplate={stepTemplate}
        onEnterCreate={handleEnterCreate}
      />
    );
  }

  // CREATE VIEW: In-place 2-column Create Resume & Cover Letter Studio
  return (
    <div className="flex flex-col gap-3.5 animate-in fade-in duration-200 motion-reduce:animate-none">
      {/* Top Studio Bar */}
      <section
        className={`${STATIC_GLASS_TOOLBAR_CLASS} flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5`}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleBackToTemplates}
            className={GLASS_PILL_BUTTON_CLASS}
          >
            <ArrowLeft className="size-3.5" />
            Back to Templates
          </Button>
          {selectedJob && (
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
          )}
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base font-semibold tracking-tight sm:text-lg">
              Create Resume &amp; Cover Letter
            </h1>
            {(jobTitle || company) && (
              <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-white/60 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground dark:border-white/[0.10] dark:bg-white/[0.04]">
                {jobTitle || "Role"} {company ? `@ ${company}` : ""}
              </span>
            )}
          </div>
        </div>

        {/* Inline Template Selector Dropdown */}
        <div className="flex items-center gap-2">
          <Label
            htmlFor="rb-create-template"
            className="text-xs font-medium whitespace-nowrap text-muted-foreground"
          >
            Template
          </Label>
          <select
            id="rb-create-template"
            value={selectedTemplateId}
            onChange={(e) =>
              setSelectedTemplateId(e.target.value as ResumeTemplateId)
            }
            className={`${GLASS_SELECT_CLASS} h-8 w-auto max-w-[260px] text-xs`}
          >
            {RESUME_TEMPLATES.map((tpl, idx) => (
              <option key={tpl.id} value={tpl.id}>
                {idx + 1}. {tpl.name} ({tpl.atsScore})
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Compact 2-Column Studio */}
      <div className="grid items-start gap-4 lg:grid-cols-12">
        {/* Left Column: Source, Target Job, AI, Cover Letter & Tone, JD, Generate CTA */}
        <form
          onSubmit={handleBuild}
          className={`${STUDIO_PANEL_CLASS} space-y-3.5 p-4 lg:col-span-5`}
        >
          <Tabs
            value={buildMode}
            onValueChange={(v) =>
              setBuildMode(v as "old-resume" | "scratch")
            }
          >
            <TabsList className="grid h-9 w-full grid-cols-2 rounded-full border border-black/[0.08] bg-black/[0.04] p-1 dark:border-white/[0.08] dark:bg-white/[0.04]">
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

            <TabsContent value="old-resume" className="mt-3 space-y-2.5">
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
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-black/[0.18] bg-white/50 px-3.5 py-3 transition-colors duration-150 hover:border-black/[0.32] hover:bg-white/80 dark:border-white/[0.16] dark:bg-white/[0.025] dark:hover:border-white/[0.32] dark:hover:bg-white/[0.05]"
              >
                {oldResumeFile ? (
                  <>
                    <FileCheck2 className="size-6 shrink-0 text-emerald-500" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium sm:text-sm">
                        {oldResumeFile.name}
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {(oldResumeFile.size / 1024).toFixed(1)} KB · Click to
                        replace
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
                    <Upload className="size-5 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium sm:text-sm">
                        Drop or upload old resume (PDF, TXT, Image)
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        Supports PDF, TXT, MD, or PNG/JPEG
                      </p>
                    </div>
                  </>
                )}
              </div>

              {documents.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-muted-foreground">
                    Saved docs:
                  </span>
                  {documents.slice(0, 4).map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => {
                        setOldResumeFile(null);
                        setOldResumeText(doc.extracted_text);
                      }}
                      className="inline-flex h-6 items-center gap-1 rounded-full border border-black/[0.09] bg-white/70 px-2.5 text-[11px] font-medium text-foreground/85 transition-colors hover:border-black/25 hover:bg-white dark:border-white/[0.12] dark:bg-white/[0.05] dark:hover:border-white/25 dark:hover:bg-white/[0.1]"
                    >
                      <FileText className="size-3 text-muted-foreground" />
                      <span className="max-w-[130px] truncate">
                        {doc.filename}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="rb-old-text" className="text-xs font-medium">
                    Paste Resume Text
                  </Label>
                  {oldResumeText && (
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {oldResumeText.length.toLocaleString()} chars
                    </span>
                  )}
                </div>
                <Textarea
                  id="rb-old-text"
                  rows={4}
                  className={`${GLASS_TEXTAREA_CLASS} min-h-[104px] max-h-[180px] resize-y font-mono text-xs`}
                  value={oldResumeText}
                  onChange={(e) => setOldResumeText(e.target.value)}
                  placeholder="Paste your existing resume content here..."
                />
              </div>

              <div className="space-y-1">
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
            </TabsContent>

            <TabsContent value="scratch" className="mt-3 space-y-2.5">
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="rb-name" className="text-xs font-medium">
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
                  <Label htmlFor="rb-email" className="text-xs font-medium">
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
                  <Label htmlFor="rb-phone" className="text-xs font-medium">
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
                  <Label htmlFor="rb-location" className="text-xs font-medium">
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
                <Label htmlFor="rb-skills" className="text-xs font-medium">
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
                <Label htmlFor="rb-summary" className="text-xs font-medium">
                  Short Summary / Career Goal
                </Label>
                <Textarea
                  id="rb-summary"
                  rows={2}
                  className={`${GLASS_TEXTAREA_CLASS} min-h-[54px] max-h-[84px]`}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="2–3 lines describing your background and target impact..."
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="rb-exp" className="text-xs font-medium">
                  Work Experience &amp; Achievements *
                </Label>
                <Textarea
                  id="rb-exp"
                  rows={3}
                  className={`${GLASS_TEXTAREA_CLASS} min-h-[86px] max-h-[140px]`}
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  placeholder="Role — Company (Dates)&#10;• Key project or measurable achievement..."
                />
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="rb-edu" className="text-xs font-medium">
                    Education (Optional)
                  </Label>
                  <Textarea
                    id="rb-edu"
                    rows={2}
                    className={`${GLASS_TEXTAREA_CLASS} min-h-[54px] max-h-[84px]`}
                    value={education}
                    onChange={(e) => setEducation(e.target.value)}
                    placeholder="Degree, University, Year..."
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="rb-projects" className="text-xs font-medium">
                    Projects (Optional)
                  </Label>
                  <Textarea
                    id="rb-projects"
                    rows={2}
                    className={`${GLASS_TEXTAREA_CLASS} min-h-[54px] max-h-[84px]`}
                    value={projects}
                    onChange={(e) => setProjects(e.target.value)}
                    placeholder="Notable builds or links..."
                  />
                </div>
              </div>
            </TabsContent>
          </Tabs>

          {/* Target Job + AI Controls */}
          <div className="space-y-2.5 border-t border-black/[0.07] pt-3 dark:border-white/[0.08]">
            <div className="grid gap-2 sm:grid-cols-2">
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
                <Label htmlFor="rb-company" className="text-xs font-medium">
                  Company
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

            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="rb-provider" className="text-xs font-medium">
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

            {/* Cover Letter Options + Tone Pills */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-xs font-medium">
                  Cover Letter &amp; Tone
                </Label>
                <button
                  type="button"
                  aria-pressed={includeCoverLetter}
                  onClick={() => setIncludeCoverLetter((prev) => !prev)}
                  className={`inline-flex h-6 items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors ${
                    includeCoverLetter
                      ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                      : "border-black/[0.09] bg-white/60 text-muted-foreground hover:text-foreground dark:border-white/[0.10] dark:bg-white/[0.04]"
                  }`}
                >
                  {includeCoverLetter && <Check className="size-3" />}
                  {includeCoverLetter ? "Cover Letter Included" : "Resume Focus"}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {TONES.map((t) => {
                  const active = tone === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTone(t)}
                      className={`h-7 rounded-full border px-3 text-xs font-medium transition-colors duration-150 ${
                        active
                          ? "border-transparent bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-sm"
                          : "border-black/[0.09] bg-white/65 text-muted-foreground hover:border-black/[0.18] hover:bg-white/90 hover:text-foreground dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:border-white/[0.20] dark:hover:bg-white/[0.08] dark:hover:text-foreground"
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="rb-jd" className="text-xs font-medium">
                  Job Description
                </Label>
                {jobDescription && (
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {jobDescription.length.toLocaleString()} chars
                  </span>
                )}
              </div>
              <Textarea
                id="rb-jd"
                rows={4}
                className={`${GLASS_TEXTAREA_CLASS} min-h-[100px] max-h-[180px] resize-y`}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste target job description here to score your tailored resume directly against it..."
              />
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/35 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              <span className="flex items-center gap-1.5">
                <AlertCircle className="size-3.5 shrink-0" />
                {errorMsg}
              </span>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="font-medium underline-offset-2 hover:underline"
              >
                Dismiss
              </button>
            </div>
          )}

          <Button
            type="submit"
            disabled={isBuilding}
            className={`${PRIMARY_PILL_CTA_CLASS} w-full`}
          >
            {isBuilding ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Sparkles className="size-4" />
            )}
            {isBuilding
              ? "Generating Resume & Cover Letter..."
              : "Generate Resume & Cover Letter"}
          </Button>
        </form>

        {/* Right Column: Live White A4 PDF Sheet, Score Bars & Export Actions */}
        <CreateResultsPane
          result={result}
          isBuilding={isBuilding}
          resultTab={resultTab}
          onResultTabChange={setResultTab}
          selectedTemplate={selectedTemplate}
          resumeBlocks={resumeBlocks}
          coverBlocks={coverBlocks}
          hasUserDraft={liveDraft.isUserDraft}
          includeCoverLetter={includeCoverLetter}
          tone={tone}
          oldResumeText={oldResumeText}
          copiedKey={copiedKey}
          savedApplied={savedApplied}
          activeExportLabel={activeExport.label}
          onCopy={handleCopy}
          onDownload={handleDownload}
          onPrint={handlePrintAtsPdf}
          onSaveToApplied={handleSaveToApplied}
        />
      </div>
    </div>
  );
}

export default function ResumeBuilderPage() {
  return (
    <React.Suspense fallback={<ResumeBuilderSkeleton />}>
      <ResumeBuilderWorkspace />
    </React.Suspense>
  );
}
