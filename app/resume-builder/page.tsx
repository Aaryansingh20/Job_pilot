"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookmarkCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  Eye,
  FileCheck2,
  FileText,
  GripVertical,
  LayoutTemplate,
  Link2,
  Loader2,
  Plus,
  Printer,
  RotateCcw,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
  XCircle,
  ZoomIn,
  ZoomOut,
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
const PROFILE_LINKS_STORAGE_KEY = "job_pilot_profile_links_v1";
const CUSTOM_SECTION_PRESETS = [
  "Certifications",
  "Awards",
  "Publications",
  "Languages",
  "Volunteer",
] as const;

const DEFAULT_SECTION_ORDER: string[] = [
  "summary",
  "skills",
  "experience",
  "education",
  "projects",
];

function getSectionLabel(
  key: string,
  customSections: CustomResumeSection[]
): string {
  switch (key) {
    case "summary":
      return "Professional Summary";
    case "skills":
      return "Skills";
    case "experience":
      return "Work Experience";
    case "education":
      return "Education";
    case "projects":
      return "Projects";
    default: {
      if (key.startsWith("custom:")) {
        const id = key.slice("custom:".length);
        const found = customSections.find((s) => s.id === id);
        return found?.title.trim() || "Custom Section";
      }
      return key;
    }
  }
}

type StudioView = "create" | "cover" | "templates";
type ResultTab = "resume" | "cover" | "keywords" | "changes" | "extracted";
type PdfLinksStatus = "idle" | "loading" | "done" | "error";
type ToneOption = (typeof TONES)[number];
type ExtraProfileLink = {
  id: string;
  label: string;
  url: string;
};
type CustomResumeSection = {
  id: string;
  title: string;
  content: string;
};
type ProfileLinks = {
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  extraLinks?: ExtraProfileLink[];
};

// Crisp subtle card tokens for airy light mode & clean dark mode
const STATIC_GLASS_TOOLBAR_CLASS =
  "rounded-2xl border border-black/[0.08] bg-white/80 shadow-sm backdrop-blur-[10px] dark:border-white/[0.09] dark:bg-white/[0.03]";

const STUDIO_PANEL_CLASS =
  "rounded-2xl border border-black/[0.08] bg-white/80 shadow-sm dark:border-white/[0.09] dark:bg-white/[0.03]";

const COMPACT_INNER_CARD_CLASS =
  "rounded-xl border border-black/[0.08] bg-white/80 shadow-sm dark:border-white/[0.09] dark:bg-white/[0.03]";

const GLASS_PILL_BUTTON_CLASS =
  "h-8 rounded-full border border-black/[0.09] bg-white/75 px-3.5 text-xs font-medium text-muted-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] transition-[border-color,background-color,color,transform] duration-150 hover:-translate-y-0.5 hover:border-black/[0.18] hover:bg-white/95 hover:text-foreground dark:border-white/[0.10] dark:border-t-white/[0.16] dark:bg-white/[0.05] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] dark:hover:border-white/[0.22] dark:hover:bg-white/[0.09] dark:hover:text-foreground";

const GLASS_SELECT_CLASS =
  "flex h-9 w-full min-w-0 cursor-pointer rounded-full border border-black/[0.09] bg-white/75 px-3.5 text-xs font-medium text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] outline-none transition-[border-color,background-color] duration-150 hover:border-black/[0.18] focus-visible:border-[var(--accent,var(--primary))]/60 focus-visible:ring-2 focus-visible:ring-[var(--accent,var(--primary))]/20 sm:text-sm dark:border-white/[0.10] dark:border-t-white/[0.16] dark:bg-white/[0.05] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] dark:hover:border-white/[0.22] dark:[color-scheme:dark]";

const GLASS_INPUT_CLASS =
  "h-9 rounded-xl border border-black/[0.09] bg-white/75 text-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] transition-[border-color,background-color] duration-150 focus-visible:border-[var(--accent,var(--primary))]/60 dark:border-white/[0.10] dark:bg-white/[0.035] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]";

const GLASS_TEXTAREA_CLASS =
  "rounded-xl border border-black/[0.09] bg-white/75 text-sm leading-relaxed shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] transition-[border-color,background-color] duration-150 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:border-[var(--accent,var(--primary))]/60 dark:border-white/[0.10] dark:bg-white/[0.035] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]";

const PRIMARY_PILL_CTA_CLASS =
  "group relative h-9 overflow-hidden rounded-full border border-transparent bg-[var(--accent,var(--primary))] px-4 text-xs font-semibold text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_24px_-6px_color-mix(in_srgb,var(--accent,var(--primary))_60%,transparent)] transition-[transform,box-shadow,opacity] duration-150 hover:-translate-y-0.5 hover:bg-[var(--accent,var(--primary))] hover:shadow-[0_0_32px_-4px_color-mix(in_srgb,var(--accent,var(--primary))_80%,transparent)] sm:text-sm";

function ClearTextButton({
  ariaLabel,
  onClear,
}: {
  ariaLabel: string;
  onClear: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={onClear}
      className="inline-flex h-6 items-center gap-1 rounded-full border border-black/[0.09] bg-white/75 px-2.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-black/20 hover:bg-white hover:text-foreground dark:border-white/[0.12] dark:bg-white/[0.05] dark:hover:border-white/25 dark:hover:bg-white/[0.1] dark:hover:text-foreground"
    >
      <X className="size-3" />
      <span>Clear</span>
    </button>
  );
}

type BuilderResult = {
  model_used: string;
  template_id?: string;
  template_name?: string;
  extracted_resume_text?: string;
  extracted_links?: string[];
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

function unescapeBasicEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function isSafeHref(href: string): boolean {
  const trimmed = href.trim();
  if (!trimmed || /[\s<>"'`\\]/.test(trimmed)) return false;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("mailto:")) {
    return /^mailto:[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/.test(
      trimmed
    );
  }
  if (!lower.startsWith("https://") && !lower.startsWith("http://")) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      Boolean(parsed.hostname) &&
      parsed.hostname.includes(".")
    );
  } catch {
    return false;
  }
}

function splitTrailingPunctuation(raw: string): {
  core: string;
  trailing: string;
} {
  let core = raw;
  let trailing = "";
  while (core.length > 0) {
    const last = core[core.length - 1];
    if (/[.,;:!?'"`>\]}]/.test(last)) {
      trailing = last + trailing;
      core = core.slice(0, -1);
      continue;
    }
    if (last === ")") {
      const openCount = (core.match(/\(/g) || []).length;
      const closeCount = (core.match(/\)/g) || []).length;
      if (closeCount > openCount) {
        trailing = last + trailing;
        core = core.slice(0, -1);
        continue;
      }
    }
    break;
  }
  return { core, trailing };
}

type TextLinkToken =
  | { kind: "text"; value: string }
  | { kind: "link"; label: string; href: string; isMarkdown?: boolean };

const LINK_SCANNER_PATTERN =
  /(https?:\/\/[^\s<>"'`]+|(?:mailto:)?[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}|www\.[A-Za-z0-9\-]+(?:\.[A-Za-z0-9\-]+)+(?:\/[^\s<>"'`]*)?|(?:linkedin\.com|github\.com|gitlab\.com|bitbucket\.org|scholar\.google\.com|huggingface\.co|kaggle\.com|arxiv\.org|orcid\.org|medium\.com|substack\.com|behance\.net|dribbble\.com|codepen\.io|stackoverflow\.com|x\.com|twitter\.com)\/[A-Za-z0-9._~:/?#[\]@!$&'()*+,;=%-]+|[A-Za-z0-9\-]+(?:\.[A-Za-z0-9\-]+)*\.(?:dev|io|design|build|app|me|codes|studio|works)(?:\/[^\s<>"'`]*)?|[a-z0-9][a-z0-9\-]{1,}\.(?:com|org|net|co|edu|ai|xyz|tech|site|page)(?:\/[^\s<>"'`]*)?)/gi;

const MARKDOWN_LINK_PATTERN_SOURCE =
  "\\[([^\\]\\r\\n]+)\\]\\(((?:https?:\\/\\/|mailto:)[^\\s<>\"'`)]+(?:\\([^\\s<>\"'`)]*\\)[^\\s<>\"'`)]*)*)\\)";

const ESCAPED_SAFE_LINK_CHAR =
  "(?:(?!&(?:lt|gt|quot|#39);)[^\\s<>\"'`)])";

const ESCAPED_MARKDOWN_LINK_PATTERN_SOURCE = `\\[([^\\]\\r\\n]+)\\]\\(((?:https?:\\/\\/|mailto:)${ESCAPED_SAFE_LINK_CHAR}+(?:\\(${ESCAPED_SAFE_LINK_CHAR}*\\)${ESCAPED_SAFE_LINK_CHAR}*)*)\\)`;

function getEmbeddedPlatformLabel(href: string): string {
  const trimmed = href.trim();
  if (trimmed.toLowerCase().startsWith("mailto:")) {
    return trimmed.slice("mailto:".length);
  }
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (host === "linkedin.com" || host.endsWith(".linkedin.com")) {
      return "LinkedIn";
    }
    if (host === "github.com" || host.endsWith(".github.com")) {
      return "GitHub";
    }
    if (host === "gitlab.com" || host.endsWith(".gitlab.com")) {
      return "GitLab";
    }
    if (host === "leetcode.com" || host.endsWith(".leetcode.com")) {
      return "LeetCode";
    }
    if (host === "kaggle.com" || host.endsWith(".kaggle.com")) {
      return "Kaggle";
    }
    if (host === "scholar.google.com") {
      return "Google Scholar";
    }
    if (host === "huggingface.co" || host.endsWith(".huggingface.co")) {
      return "HuggingFace";
    }
    if (host === "dribbble.com" || host.endsWith(".dribbble.com")) {
      return "Dribbble";
    }
    if (host === "behance.net" || host.endsWith(".behance.net")) {
      return "Behance";
    }
    if (host === "medium.com" || host.endsWith(".medium.com")) {
      return "Medium";
    }
    if (
      host === "x.com" ||
      host.endsWith(".x.com") ||
      host === "twitter.com" ||
      host.endsWith(".twitter.com")
    ) {
      return "X";
    }
    if (host === "stackoverflow.com" || host.endsWith(".stackoverflow.com")) {
      return "Stack Overflow";
    }
    return "Portfolio";
  } catch {
    return "Portfolio";
  }
}

function formatMarkdownLink(label: string, rawUrl: string): string {
  const trimmedUrl = rawUrl.trim();
  if (!trimmedUrl) return "";
  const safeHref = buildSafeHrefFromRawToken(trimmedUrl) ?? trimmedUrl;
  const cleanLabel = (label.trim() || "Link").replace(/[\[\]\r\n]/g, "");
  return `[${cleanLabel || "Link"}](${safeHref})`;
}

function buildSafeHrefFromRawToken(rawCore: string): string | null {
  const lower = rawCore.toLowerCase();
  let candidate: string;
  if (lower.startsWith("mailto:")) {
    candidate = rawCore;
  } else if (
    rawCore.includes("@") &&
    !lower.startsWith("http://") &&
    !lower.startsWith("https://") &&
    !rawCore.includes("/")
  ) {
    candidate = `mailto:${rawCore}`;
  } else if (lower.startsWith("http://") || lower.startsWith("https://")) {
    candidate = rawCore;
  } else {
    candidate = `https://${rawCore}`;
  }
  return isSafeHref(candidate) ? candidate : null;
}

function tokenizeTextWithLinks(
  text: string,
  options?: { compactUrlDisplay?: boolean }
): TextLinkToken[] {
  if (!text) return [];
  const tokens: TextLinkToken[] = [];
  const compact = Boolean(options?.compactUrlDisplay);
  const regex = new RegExp(
    `${MARKDOWN_LINK_PATTERN_SOURCE}|${LINK_SCANNER_PATTERN.source}`,
    "gi"
  );
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const start = match.index;
    const rawMatch = match[0];

    if (match[1] !== undefined && match[2] !== undefined) {
      const mdLabel = match[1].trim();
      const mdHref = match[2].trim();
      if (!mdLabel || !isSafeHref(mdHref)) {
        continue;
      }
      if (start > lastIndex) {
        tokens.push({ kind: "text", value: text.slice(lastIndex, start) });
      }
      tokens.push({
        kind: "link",
        label: mdLabel,
        href: mdHref,
        isMarkdown: true,
      });
      lastIndex = start + rawMatch.length;
      continue;
    }

    // Ensure clean left boundary so partial sub-tokens inside words/emails/paths never split
    if (start > 0) {
      const prevChar = text[start - 1];
      if (!/[\s(|[\]<>"',;:=]/.test(prevChar)) {
        continue;
      }
    }

    const { core, trailing } = splitTrailingPunctuation(rawMatch);
    if (!core) continue;

    const href = buildSafeHrefFromRawToken(core);
    if (!href) continue;

    if (start > lastIndex) {
      tokens.push({ kind: "text", value: text.slice(lastIndex, start) });
    }
    tokens.push({
      kind: "link",
      label: compact ? getEmbeddedPlatformLabel(href) : core,
      href,
    });
    if (trailing) {
      tokens.push({ kind: "text", value: trailing });
    }
    lastIndex = start + rawMatch.length;
  }

  if (lastIndex < text.length) {
    tokens.push({ kind: "text", value: text.slice(lastIndex) });
  }

  return tokens;
}

function renderClickableText(
  text: string,
  options?: { compactUrlDisplay?: boolean }
): React.ReactNode {
  const tokens = tokenizeTextWithLinks(text, options);
  if (tokens.length === 0) return text;
  const compact = Boolean(options?.compactUrlDisplay);
  return tokens.map((token, idx) => {
    if (token.kind === "text") {
      return <React.Fragment key={idx}>{token.value}</React.Fragment>;
    }
    return (
      <a
        key={`${idx}-${token.href}`}
        href={token.href}
        target="_blank"
        rel="noopener noreferrer"
        style={{ color: "#1d4ed8" }}
        className={`inline cursor-pointer rounded-[3px] font-medium underline-offset-2 transition-colors hover:bg-blue-50 hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 ${
          compact ? "px-0 whitespace-nowrap" : "px-0.5 break-words"
        }`}
      >
        {token.label}
      </a>
    );
  });
}

function linkifyEscapedHtml(
  escaped: string,
  options?: { compactUrlDisplay?: boolean }
): string {
  if (!escaped) return "";
  const compact = Boolean(options?.compactUrlDisplay);
  // Tokenize raw-equivalent text cleanly around HTML entities like &quot; / &lt; / &gt; / &#39;
  const bareEntitySafeSource =
    "(https?:\\/\\/(?:(?!&(?:lt|gt|quot|#39);)[^\\s<>\"'`])+|(?:mailto:)?[A-Za-z0-9._%+\\-]+@[A-Za-z0-9.\\-]+\\.[A-Za-z]{2,}|www\\.[A-Za-z0-9\\-]+(?:\\.[A-Za-z0-9\\-]+)+(?:\\/(?:(?!&(?:lt|gt|quot|#39);)[^\\s<>\"'`])*)?|(?:linkedin\\.com|github\\.com|gitlab\\.com|bitbucket\\.org|scholar\\.google\\.com|huggingface\\.co|kaggle\\.com|arxiv\\.org|orcid\\.org|medium\\.com|substack\\.com|behance\\.net|dribbble\\.com|codepen\\.io|stackoverflow\\.com|x\\.com|twitter\\.com)\\/(?:(?!&(?:lt|gt|quot|#39);)[A-Za-z0-9._~:/?#\\[\\]@!$&'()*+,;=%-])+|(?:[A-Za-z0-9\\-]+(?:\\.[A-Za-z0-9\\-]+)*\\.(?:dev|io|design|build|app|me|codes|studio|works)|[a-z0-9][a-z0-9\\-]{1,}\\.(?:com|org|net|co|edu|ai|xyz|tech|site|page))(?:\\/(?:(?!&(?:lt|gt|quot|#39);)[^\\s<>\"'`])*)?)";
  const entitySafePattern = new RegExp(
    `${ESCAPED_MARKDOWN_LINK_PATTERN_SOURCE}|${bareEntitySafeSource}`,
    "gi"
  );

  let result = "";
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = entitySafePattern.exec(escaped)) !== null) {
    const start = match.index;
    const rawMatch = match[0];

    if (match[1] !== undefined && match[2] !== undefined) {
      const mdLabelHtml = match[1].trim();
      const decodedUrl = unescapeBasicEntities(match[2]).trim();
      if (!mdLabelHtml || !isSafeHref(decodedUrl)) {
        continue;
      }
      if (start > lastIndex) {
        result += escaped.slice(lastIndex, start);
      }
      result += `<a class="pdf-link" href="${escapeHtml(decodedUrl)}" target="_blank" rel="noopener noreferrer">${mdLabelHtml}</a>`;
      lastIndex = start + rawMatch.length;
      continue;
    }

    if (start > 0) {
      const prevChar = escaped[start - 1];
      const precededByDelimiterEntity =
        escaped.slice(Math.max(0, start - 6), start).match(/&(?:lt|gt|quot|#39|amp);$/);
      if (!/[\s(|[\]<>"',;:=]/.test(prevChar) && !precededByDelimiterEntity) {
        continue;
      }
    }

    const { core, trailing } = splitTrailingPunctuation(rawMatch);
    if (!core) continue;

    const decodedCore = unescapeBasicEntities(core);
    const href = buildSafeHrefFromRawToken(decodedCore);
    if (!href) continue;

    if (start > lastIndex) {
      result += escaped.slice(lastIndex, start);
    }
    const displayHtml = compact
      ? escapeHtml(getEmbeddedPlatformLabel(href))
      : core;
    result += `<a class="pdf-link" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${displayHtml}</a>${trailing}`;
    lastIndex = start + rawMatch.length;
  }

  if (lastIndex < escaped.length) {
    result += escaped.slice(lastIndex);
  }
  return result;
}

function normalizeLinkForComparison(url: string): string {
  return url
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/+$/, "");
}

function extractProfileLinksFromText(text: string): ProfileLinks {
  const extracted: ProfileLinks = {
    linkedinUrl: "",
    githubUrl: "",
    portfolioUrl: "",
  };
  if (!text.trim()) return extracted;

  // Determine the contact header region (first 3 non-empty lines before any section heading)
  const rawLines = text.replace(/\r\n/g, "\n").split("\n");
  let nonEmptySeen = 0;
  let headerCharLimit = 0;
  let runningOffset = 0;
  for (const line of rawLines) {
    const trimmed = line.trim();
    runningOffset += line.length + 1;
    if (!trimmed) continue;
    if (nonEmptySeen > 0 && isSectionHeading(trimmed)) break;
    nonEmptySeen += 1;
    headerCharLimit = runningOffset;
    if (nonEmptySeen >= 3) break;
  }

  let fallbackGithub = "";
  let explicitPortfolioUrl = "";
  let headerBarePortfolioUrl = "";
  const regex = new RegExp(LINK_SCANNER_PATTERN.source, "gi");
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const start = match.index;
    const rawMatch = match[0];
    if (start > 0 && !/[\s(|[\]<>"',;:=]/.test(text[start - 1])) {
      continue;
    }
    const { core } = splitTrailingPunctuation(rawMatch);
    if (!core) continue;

    const href = buildSafeHrefFromRawToken(core);
    if (!href || href.startsWith("mailto:")) continue;

    try {
      const parsed = new URL(href);
      const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
      const pathname = parsed.pathname.replace(/\/+$/, "");

      if (host === "linkedin.com" || host.endsWith(".linkedin.com")) {
        if (!extracted.linkedinUrl && pathname.length > 1) {
          extracted.linkedinUrl = href;
        }
        continue;
      }

      if (host === "github.com") {
        if (pathname.length > 1) {
          const isProfileRoot = /^\/[^/]+$/.test(pathname);
          if (isProfileRoot && !extracted.githubUrl) {
            extracted.githubUrl = href;
          } else if (!fallbackGithub) {
            fallbackGithub = href;
          }
        }
        continue;
      }

      const hasExplicitProtocol = /^https?:\/\//i.test(core);
      const inHeader = start <= headerCharLimit;
      if (hasExplicitProtocol && !explicitPortfolioUrl) {
        explicitPortfolioUrl = href;
      } else if (inHeader && !headerBarePortfolioUrl) {
        headerBarePortfolioUrl = href;
      }
    } catch {
      // Ignore unparseable URL
    }
  }

  if (!extracted.githubUrl && fallbackGithub) {
    extracted.githubUrl = fallbackGithub;
  }
  extracted.portfolioUrl = explicitPortfolioUrl || headerBarePortfolioUrl;

  return extracted;
}

function getShortSectionLabel(
  key: string,
  customSections: CustomResumeSection[]
): string {
  switch (key) {
    case "summary":
      return "Summary";
    case "skills":
      return "Skills";
    case "experience":
      return "Experience";
    case "education":
      return "Education";
    case "projects":
      return "Projects";
    default: {
      if (key.startsWith("custom:")) {
        const id = key.slice("custom:".length);
        const found = customSections.find((s) => s.id === id);
        return found?.title.trim() || "Custom";
      }
      return key;
    }
  }
}

function deriveLinkLabelFromUrl(href: string): string {
  if (href.startsWith("mailto:")) return "Email";
  try {
    const parsed = new URL(href);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (host === "linkedin.com" || host.endsWith(".linkedin.com")) {
      return "LinkedIn";
    }
    if (host === "github.com") return "GitHub";
    if (host === "x.com" || host === "twitter.com") return "X";
    return host;
  } catch {
    return "Link";
  }
}

function mergeExtractedUrlsIntoProfile(
  urls: string[],
  current: {
    linkedinUrl: string;
    githubUrl: string;
    portfolioUrl: string;
    extraLinks: ExtraProfileLink[];
  }
): {
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  extraLinks: ExtraProfileLink[];
} {
  let nextLinkedin = current.linkedinUrl;
  let nextGithub = current.githubUrl;
  let nextPortfolio = current.portfolioUrl;
  const nextExtra = [...current.extraLinks];

  const seen = new Set<string>();
  for (const existing of [
    nextLinkedin,
    nextGithub,
    nextPortfolio,
    ...nextExtra.map((item) => item.url),
  ]) {
    const norm = normalizeLinkForComparison(existing);
    if (norm) seen.add(norm);
  }

  for (const raw of urls) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const href = buildSafeHrefFromRawToken(trimmed);
    if (!href || href.startsWith("mailto:")) continue;

    const norm = normalizeLinkForComparison(href);
    if (!norm || seen.has(norm)) continue;

    try {
      const parsed = new URL(href);
      const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
      const pathname = parsed.pathname.replace(/\/+$/, "");

      if (
        (host === "linkedin.com" || host.endsWith(".linkedin.com")) &&
        pathname.length > 1
      ) {
        if (!nextLinkedin.trim()) {
          nextLinkedin = href;
          seen.add(norm);
          continue;
        }
      } else if (host === "github.com" && pathname.length > 1) {
        if (!nextGithub.trim()) {
          nextGithub = href;
          seen.add(norm);
          continue;
        }
      } else if (!nextPortfolio.trim()) {
        nextPortfolio = href;
        seen.add(norm);
        continue;
      }

      nextExtra.push({
        id: `extra-link-${crypto.randomUUID()}`,
        label: deriveLinkLabelFromUrl(href),
        url: href,
      });
      seen.add(norm);
    } catch {
      // Ignore unparseable URL
    }
  }

  return {
    linkedinUrl: nextLinkedin,
    githubUrl: nextGithub,
    portfolioUrl: nextPortfolio,
    extraLinks: nextExtra,
  };
}

function collectClickableLinks(
  resumeText: string,
  profileLinks: ProfileLinks,
  extraSectionLinks: ExtraProfileLink[]
): { label: string; url: string }[] {
  const collected: { label: string; url: string }[] = [];
  const seen = new Set<string>();

  const pushCandidate = (label: string, rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) return;
    const href = buildSafeHrefFromRawToken(trimmed);
    if (!href || href.startsWith("mailto:")) return;
    const norm = normalizeLinkForComparison(href);
    if (!norm || seen.has(norm)) return;
    seen.add(norm);
    collected.push({
      label: label.trim() || deriveLinkLabelFromUrl(href),
      url: href,
    });
  };

  pushCandidate("LinkedIn", profileLinks.linkedinUrl);
  pushCandidate("GitHub", profileLinks.githubUrl);
  pushCandidate("Portfolio", profileLinks.portfolioUrl);
  for (const item of profileLinks.extraLinks ?? []) {
    pushCandidate(item.label, item.url);
  }
  for (const item of extraSectionLinks) {
    pushCandidate(item.label, item.url);
  }

  if (resumeText.trim()) {
    const tokens = tokenizeTextWithLinks(resumeText);
    for (const token of tokens) {
      if (token.kind === "link") {
        pushCandidate(token.isMarkdown ? token.label : "", token.href);
      }
    }
  }

  return collected;
}

type DiffLine = {
  type: "unchanged" | "added" | "removed";
  text: string;
};

function computeLineDiff(
  originalText: string,
  tailoredText: string
): {
  lines: DiffLine[];
  addedCount: number;
  removedCount: number;
  unchangedCount: number;
} {
  const origLines = originalText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line, idx, arr) => line.length > 0 || (idx > 0 && arr[idx - 1].length > 0));
  const tailLines = tailoredText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line, idx, arr) => line.length > 0 || (idx > 0 && arr[idx - 1].length > 0));

  if (origLines.length === 0) {
    const lines: DiffLine[] = tailLines.map((text) => ({
      type: "added",
      text,
    }));
    return {
      lines,
      addedCount: lines.filter((l) => l.text.trim().length > 0).length,
      removedCount: 0,
      unchangedCount: 0,
    };
  }

  // Fallback for very large texts to keep UI responsive
  if (origLines.length * tailLines.length > 90000) {
    const origSet = new Set(origLines.map((l) => l.trim()));
    const tailSet = new Set(tailLines.map((l) => l.trim()));
    const lines: DiffLine[] = [
      ...origLines
        .filter((l) => l.trim() && !tailSet.has(l.trim()))
        .map((text): DiffLine => ({ type: "removed", text })),
      ...tailLines.map(
        (text): DiffLine => ({
          type: origSet.has(text.trim()) ? "unchanged" : "added",
          text,
        })
      ),
    ];
    return {
      lines,
      addedCount: lines.filter((l) => l.type === "added" && l.text.trim()).length,
      removedCount: lines.filter((l) => l.type === "removed" && l.text.trim()).length,
      unchangedCount: lines.filter((l) => l.type === "unchanged" && l.text.trim()).length,
    };
  }

  const m = origLines.length;
  const n = tailLines.length;
  const dp: Uint16Array[] = Array.from(
    { length: m + 1 },
    () => new Uint16Array(n + 1)
  );

  for (let i = m - 1; i >= 0; i -= 1) {
    const origNorm = origLines[i].trim();
    for (let j = n - 1; j >= 0; j -= 1) {
      if (origNorm === tailLines[j].trim()) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (origLines[i].trim() === tailLines[j].trim()) {
      lines.push({ type: "unchanged", text: tailLines[j] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      lines.push({ type: "removed", text: origLines[i] });
      i += 1;
    } else {
      lines.push({ type: "added", text: tailLines[j] });
      j += 1;
    }
  }
  while (i < m) {
    lines.push({ type: "removed", text: origLines[i] });
    i += 1;
  }
  while (j < n) {
    lines.push({ type: "added", text: tailLines[j] });
    j += 1;
  }

  return {
    lines,
    addedCount: lines.filter((l) => l.type === "added" && l.text.trim()).length,
    removedCount: lines.filter((l) => l.type === "removed" && l.text.trim()).length,
    unchangedCount: lines.filter((l) => l.type === "unchanged" && l.text.trim()).length,
  };
}

function appendMissingProfileLinksToResume(
  resumeText: string,
  links: ProfileLinks
): string {
  const cleaned = resumeText.trim();
  if (!cleaned) return resumeText;

  const normalizedSource = cleaned.toLowerCase();
  const candidates: { label: string; url: string }[] = [
    { label: "LinkedIn", url: links.linkedinUrl.trim() },
    { label: "GitHub", url: links.githubUrl.trim() },
    { label: "Portfolio", url: links.portfolioUrl.trim() },
    ...(links.extraLinks ?? []).map((item) => ({
      label: item.label.trim() || "Link",
      url: item.url.trim(),
    })),
  ].filter((item) => Boolean(item.url));

  const missing: string[] = [];
  for (const item of candidates) {
    const norm = normalizeLinkForComparison(item.url);
    if (!norm) continue;
    if (!normalizedSource.includes(norm)) {
      missing.push(formatMarkdownLink(item.label, item.url));
    }
  }

  if (missing.length === 0) return resumeText;

  const lines = cleaned.split("\n");
  let firstNonEmpty = -1;
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].trim()) {
      firstNonEmpty = i;
      break;
    }
  }
  if (firstNonEmpty === -1) return resumeText;

  // Locate last contact line immediately after name and before first section heading
  let contactLineIdx = -1;
  for (
    let i = firstNonEmpty + 1;
    i < Math.min(lines.length, firstNonEmpty + 4);
    i += 1
  ) {
    const t = lines[i].trim();
    if (!t) continue;
    if (isSectionHeading(t)) break;
    contactLineIdx = i;
  }

  if (contactLineIdx !== -1) {
    lines[contactLineIdx] = `${lines[contactLineIdx].trimEnd()} | ${missing.join(" | ")}`;
  } else {
    lines.splice(firstNonEmpty + 1, 0, missing.join(" | "));
  }

  return lines.join("\n");
}

function isSectionHeading(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 56) return false;
  if (/^[•\-*]/.test(trimmed)) return false;
  if (
    trimmed.includes("@") ||
    trimmed.includes("http") ||
    trimmed.includes("://") ||
    /\.[a-z]{2,}(?:\/|$)/i.test(trimmed) ||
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
  const isCenteredHeader =
    TEMPLATE_PAPER_STYLES[template.id].headerAlign === "center";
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
        blocks.push(
          `<p class="cover-p">${linkifyEscapedHtml(escapeHtml(trimmed))}</p>`
        );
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
          blocks.push(
            `<p class="contact-line">${linkifyEscapedHtml(escapeHtml(trimmed), { compactUrlDisplay: true })}</p>`
          );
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
        blocks.push(`<li>${linkifyEscapedHtml(escapeHtml(bulletBody))}</li>`);
      } else {
        closeList();
        const looksLikeRoleLine =
          trimmed.includes("|") ||
          /\b(19|20)\d{2}\b/.test(trimmed) ||
          /Present/i.test(trimmed);
        blocks.push(
          `<p class="${looksLikeRoleLine ? "role-line" : "body-line"}">${linkifyEscapedHtml(escapeHtml(trimmed))}</p>`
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
      text-align: ${isCenteredHeader ? "center" : "left"};
      color: #0f172a;
    }
    p.contact-line {
      margin: 0 0 3px 0;
      font-size: 10.5px;
      line-height: 1.4;
      text-align: ${isCenteredHeader ? "center" : "left"};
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
    a.pdf-link {
      color: #1d4ed8;
      text-decoration: none;
      border-bottom: 1px solid rgba(29, 78, 216, 0.28);
      padding: 0 1px;
      border-radius: 2px;
      word-break: break-word;
    }
    a.pdf-link:hover {
      color: #1e40af;
      text-decoration: underline;
      border-bottom-color: transparent;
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
      a.pdf-link {
        color: #1d4ed8;
        text-decoration: underline;
        border-bottom: 0;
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
      className="mx-auto w-full max-w-[760px] rounded-md p-4 shadow-[0_18px_45px_-16px_rgba(0,0,0,0.45)] sm:p-6"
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
                {"text" in block ? renderClickableText(block.text) : ""}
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
                    {renderClickableText(block.text)}
                  </h3>
                  {block.subtitle && (
                    <p
                      className="text-xs font-medium sm:text-sm"
                      style={{ color: "#4b5563" }}
                    >
                      {renderClickableText(block.subtitle)}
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
                  className={`max-w-full text-[9px] leading-snug tracking-[-0.015em] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:overflow-x-auto sm:text-[9.5px] sm:whitespace-nowrap ${isLastContact ? "mb-1 pb-2.5" : "pb-0.5"} ${
                    isCenteredHeader ? "text-center" : "text-left"
                  }`}
                  style={{
                    color: "#4b5563",
                    borderBottom: isLastContact ? "1px solid #e5e7eb" : "none",
                  }}
                >
                  {renderClickableText(block.text, { compactUrlDisplay: true })}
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
                  {renderClickableText(block.text)}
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
                  <span style={{ color: "#1f2937" }}>
                    {renderClickableText(block.rest)}
                  </span>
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
                  <span style={{ color: "#1f2937" }}>
                    {renderClickableText(block.text)}
                  </span>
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
                  {renderClickableText(block.text)}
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
  onCategoryChange: (category: "All" | ResumeTemplateCategory) => void;
  onSelectTemplateIndex: (index: number) => void;
  onStepTemplate: (delta: -1 | 1) => void;
  onUseTemplate: () => void;
  onPrintPdf: () => void;
};

const TemplateShowcaseView = React.memo(function TemplateShowcaseView({
  selectedTemplate,
  filteredTemplates,
  templateCategory,
  activeIndex,
  swipeDirection,
  onCategoryChange,
  onSelectTemplateIndex,
  onStepTemplate,
  onUseTemplate,
  onPrintPdf,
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

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={onPrintPdf}
              className={`${GLASS_PILL_BUTTON_CLASS} h-9 px-3.5`}
            >
              <Printer className="size-3.5" />
              <span>Print / Save PDF</span>
            </Button>
            <Button
              type="button"
              onClick={onUseTemplate}
              className={PRIMARY_PILL_CTA_CLASS}
            >
              <Check className="size-3.5" />
              Use This Template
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

type CreateFormPaneProps = {
  selectedTemplateId: ResumeTemplateId;
  onTemplateChange: (id: ResumeTemplateId) => void;
  onOpenTemplates: () => void;
  buildMode: "old-resume" | "scratch";
  onBuildModeChange: (mode: "old-resume" | "scratch") => void;
  oldResumeFile: File | null;
  onOldResumeFileChange: (file: File | null) => void;
  pdfLinksStatus: PdfLinksStatus;
  pdfLinksCount: number;
  documents: { id: string; filename: string; extracted_text: string }[];
  onRemoveDocument: (id: string) => void;
  oldResumeText: string;
  onOldResumeTextChange: (text: string) => void;
  upgradeNotes: string;
  onUpgradeNotesChange: (notes: string) => void;
  fullName: string;
  onFullNameChange: (val: string) => void;
  email: string;
  onEmailChange: (val: string) => void;
  phone: string;
  onPhoneChange: (val: string) => void;
  location: string;
  onLocationChange: (val: string) => void;
  skills: string;
  onSkillsChange: (val: string) => void;
  summary: string;
  onSummaryChange: (val: string) => void;
  experience: string;
  onExperienceChange: (val: string) => void;
  experienceLinks: ExtraProfileLink[];
  onAddExperienceLink: () => void;
  onUpdateExperienceLink: (
    id: string,
    field: "label" | "url",
    value: string
  ) => void;
  onRemoveExperienceLink: (id: string) => void;
  education: string;
  onEducationChange: (val: string) => void;
  projects: string;
  onProjectsChange: (val: string) => void;
  projectLinks: ExtraProfileLink[];
  onAddProjectLink: () => void;
  onUpdateProjectLink: (
    id: string,
    field: "label" | "url",
    value: string
  ) => void;
  onRemoveProjectLink: (id: string) => void;
  customSections: CustomResumeSection[];
  onAddCustomSection: (presetTitle?: string) => void;
  onUpdateCustomSection: (
    id: string,
    field: "title" | "content",
    value: string
  ) => void;
  onRemoveCustomSection: (id: string) => void;
  sectionOrder: string[];
  onSectionOrderChange: (nextOrder: string[]) => void;
  linkedinUrl: string;
  onLinkedinUrlChange: (val: string) => void;
  githubUrl: string;
  onGithubUrlChange: (val: string) => void;
  portfolioUrl: string;
  onPortfolioUrlChange: (val: string) => void;
  extraLinks: ExtraProfileLink[];
  onAddExtraLink: () => void;
  onUpdateExtraLink: (
    id: string,
    field: "label" | "url",
    value: string
  ) => void;
  onRemoveExtraLink: (id: string) => void;
  jobTitle: string;
  onJobTitleChange: (val: string) => void;
  company: string;
  onCompanyChange: (val: string) => void;
  provider: ProviderId;
  onProviderChange: (provider: ProviderId) => void;
  modelId: string;
  onModelIdChange: (model: string) => void;
  includeCoverLetter: boolean;
  onToggleIncludeCoverLetter: () => void;
  tone: ToneOption;
  onToneChange: (tone: ToneOption) => void;
  jobDescription: string;
  onJobDescriptionChange: (val: string) => void;
  errorMsg: string | null;
  onDismissError: () => void;
  isBuilding: boolean;
  hasResult: boolean;
  onOpenPreview: () => void;
  onOpenResults: () => void;
  onSubmit: (e: React.FormEvent) => void;
};

function ProfileLinksFields({
  linkedinUrl,
  onLinkedinUrlChange,
  githubUrl,
  onGithubUrlChange,
  portfolioUrl,
  onPortfolioUrlChange,
  extraLinks,
  onAddExtraLink,
  onUpdateExtraLink,
  onRemoveExtraLink,
}: {
  linkedinUrl: string;
  onLinkedinUrlChange: (val: string) => void;
  githubUrl: string;
  onGithubUrlChange: (val: string) => void;
  portfolioUrl: string;
  onPortfolioUrlChange: (val: string) => void;
  extraLinks: ExtraProfileLink[];
  onAddExtraLink: () => void;
  onUpdateExtraLink: (
    id: string,
    field: "label" | "url",
    value: string
  ) => void;
  onRemoveExtraLink: (id: string) => void;
}) {
  return (
    <div className={`${COMPACT_INNER_CARD_CLASS} space-y-3 p-3.5 sm:p-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <Link2 className="size-3.5 text-muted-foreground" />
          <span>Profile Links</span>
          <span className="hidden text-[11px] font-normal text-muted-foreground sm:inline">
            · Auto-extracted &amp; saved locally
          </span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onAddExtraLink}
          className="h-7 rounded-full border border-black/[0.08] bg-white/80 px-2.5 text-[11px] font-medium text-foreground shadow-sm hover:bg-white dark:border-white/[0.09] dark:bg-white/[0.05] dark:hover:bg-white/[0.1]"
        >
          <Plus className="mr-1 size-3" />
          Add Link
        </Button>
      </div>
      <div className="flex items-start gap-2 rounded-xl border border-sky-500/20 bg-sky-500/[0.06] px-3 py-2 text-[11px] leading-relaxed text-muted-foreground dark:border-sky-400/20 dark:bg-sky-400/[0.06]">
        <Link2 className="mt-0.5 size-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
        <p>
          PDFs often hide URLs behind words like &ldquo;LinkedIn&rdquo; or &ldquo;GitHub&rdquo;. We auto-extract embedded PDF links when present, and adding your links here ensures every exported resume &amp; PDF keeps them clickable.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="rb-linkedin" className="text-xs font-medium">
            LinkedIn URL
          </Label>
          <Input
            id="rb-linkedin"
            className={GLASS_INPUT_CLASS}
            value={linkedinUrl}
            onChange={(e) => onLinkedinUrlChange(e.target.value)}
            placeholder="linkedin.com/in/you"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="rb-github" className="text-xs font-medium">
            GitHub URL
          </Label>
          <Input
            id="rb-github"
            className={GLASS_INPUT_CLASS}
            value={githubUrl}
            onChange={(e) => onGithubUrlChange(e.target.value)}
            placeholder="github.com/you"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="rb-portfolio" className="text-xs font-medium">
            Portfolio / Website
          </Label>
          <Input
            id="rb-portfolio"
            className={GLASS_INPUT_CLASS}
            value={portfolioUrl}
            onChange={(e) => onPortfolioUrlChange(e.target.value)}
            placeholder="https://yoursite.dev"
          />
        </div>
      </div>

      {extraLinks.length > 0 && (
        <div className="space-y-2 border-t border-black/[0.06] pt-2.5 dark:border-white/[0.08]">
          {extraLinks.map((link) => (
            <div
              key={link.id}
              className="grid grid-cols-1 gap-2 sm:grid-cols-[180px_minmax(0,1fr)_auto] sm:items-end"
            >
              <div className="space-y-1">
                <Label
                  htmlFor={`rb-extra-link-label-${link.id}`}
                  className="text-[11px] font-medium text-muted-foreground"
                >
                  Label
                </Label>
                <Input
                  id={`rb-extra-link-label-${link.id}`}
                  className={GLASS_INPUT_CLASS}
                  value={link.label}
                  onChange={(e) =>
                    onUpdateExtraLink(link.id, "label", e.target.value)
                  }
                  placeholder="Dribbble, LeetCode, X, Kaggle"
                />
              </div>
              <div className="space-y-1">
                <Label
                  htmlFor={`rb-extra-link-url-${link.id}`}
                  className="text-[11px] font-medium text-muted-foreground"
                >
                  URL
                </Label>
                <Input
                  id={`rb-extra-link-url-${link.id}`}
                  className={GLASS_INPUT_CLASS}
                  value={link.url}
                  onChange={(e) =>
                    onUpdateExtraLink(link.id, "url", e.target.value)
                  }
                  placeholder="https://..."
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Remove link"
                onClick={() => onRemoveExtraLink(link.id)}
                className="h-9 w-9 shrink-0 rounded-xl border border-black/[0.08] bg-white/70 text-muted-foreground hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-600 dark:border-white/[0.09] dark:bg-white/[0.04] dark:hover:text-rose-400"
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function EntryLinksList({
  heading,
  labelTitle,
  labelPlaceholder,
  urlTitle,
  urlPlaceholder,
  removeAriaLabel,
  idPrefix,
  links,
  onUpdate,
  onRemove,
}: {
  heading?: string;
  labelTitle: string;
  labelPlaceholder: string;
  urlTitle: string;
  urlPlaceholder: string;
  removeAriaLabel: string;
  idPrefix: string;
  links: ExtraProfileLink[];
  onUpdate: (id: string, field: "label" | "url", value: string) => void;
  onRemove: (id: string) => void;
}) {
  if (links.length === 0) return null;
  return (
    <div className="space-y-2 rounded-xl border border-black/[0.08] bg-white/75 p-3 shadow-sm dark:border-white/[0.09] dark:bg-white/[0.025]">
      {heading && (
        <div className="text-[11px] font-semibold text-muted-foreground">
          {heading}
        </div>
      )}
      {links.map((link) => (
        <div
          key={link.id}
          className="grid grid-cols-1 gap-2 sm:grid-cols-[200px_minmax(0,1fr)_auto] sm:items-end"
        >
          <div className="space-y-1">
            <Label
              htmlFor={`${idPrefix}-label-${link.id}`}
              className="text-[11px] font-medium text-muted-foreground"
            >
              {labelTitle}
            </Label>
            <Input
              id={`${idPrefix}-label-${link.id}`}
              className={GLASS_INPUT_CLASS}
              value={link.label}
              onChange={(e) => onUpdate(link.id, "label", e.target.value)}
              placeholder={labelPlaceholder}
            />
          </div>
          <div className="space-y-1">
            <Label
              htmlFor={`${idPrefix}-url-${link.id}`}
              className="text-[11px] font-medium text-muted-foreground"
            >
              {urlTitle}
            </Label>
            <Input
              id={`${idPrefix}-url-${link.id}`}
              className={GLASS_INPUT_CLASS}
              value={link.url}
              onChange={(e) => onUpdate(link.id, "url", e.target.value)}
              placeholder={urlPlaceholder}
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={removeAriaLabel}
            onClick={() => onRemove(link.id)}
            className="h-9 w-9 shrink-0 rounded-xl border border-black/[0.08] bg-white/70 text-muted-foreground hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-600 dark:border-white/[0.09] dark:bg-white/[0.04] dark:hover:text-rose-400"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      ))}
    </div>
  );
}

function CustomSectionFields({
  section,
  idPrefix = "rb-custom-sec",
  onUpdate,
}: {
  section: CustomResumeSection;
  idPrefix?: string;
  onUpdate: (id: string, field: "title" | "content", value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="space-y-1">
        <Label
          htmlFor={`${idPrefix}-title-${section.id}`}
          className="text-[11px] font-medium text-muted-foreground"
        >
          Section Title
        </Label>
        <Input
          id={`${idPrefix}-title-${section.id}`}
          className={GLASS_INPUT_CLASS}
          value={section.title}
          onChange={(e) => onUpdate(section.id, "title", e.target.value)}
          placeholder="e.g. Certifications, Awards, Publications"
        />
      </div>
      <div className="space-y-1">
        <Label
          htmlFor={`${idPrefix}-content-${section.id}`}
          className="text-[11px] font-medium text-muted-foreground"
        >
          Content / Bullets
        </Label>
        <Textarea
          id={`${idPrefix}-content-${section.id}`}
          rows={2}
          className={`${GLASS_TEXTAREA_CLASS} min-h-[68px] max-h-[160px]`}
          value={section.content}
          onChange={(e) => onUpdate(section.id, "content", e.target.value)}
          placeholder="• Item or bullet point..."
        />
      </div>
    </div>
  );
}

function CustomSectionsAdderCard({
  onAddCustomSection,
  children,
}: {
  onAddCustomSection: (presetTitle?: string) => void;
  children?: React.ReactNode;
}) {
  return (
    <div className={`${COMPACT_INNER_CARD_CLASS} space-y-3 p-3.5 sm:p-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-foreground">
            Custom Sections
          </div>
          <p className="text-[11px] text-muted-foreground">
            Add certifications, awards, publications, languages, or volunteer work
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onAddCustomSection()}
          className="h-7 rounded-full border border-black/[0.08] bg-white/80 px-2.5 text-[11px] font-medium text-foreground shadow-sm hover:bg-white dark:border-white/[0.09] dark:bg-white/[0.05] dark:hover:bg-white/[0.1]"
        >
          <Plus className="mr-1 size-3" />
          Add Section
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {CUSTOM_SECTION_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => onAddCustomSection(preset)}
            className="inline-flex h-7 items-center rounded-full border border-black/[0.08] bg-white/80 px-2.5 text-[11px] font-medium text-muted-foreground shadow-sm transition-colors hover:border-black/[0.18] hover:bg-white hover:text-foreground dark:border-white/[0.09] dark:bg-white/[0.04] dark:hover:border-white/[0.2] dark:hover:text-foreground"
          >
            + {preset}
          </button>
        ))}
      </div>

      {children}
    </div>
  );
}

function ReorderableSectionCard({
  sectionKey,
  title,
  labelHtmlFor,
  index,
  totalCount,
  isDragging,
  isDropTarget,
  compact = false,
  headerAction,
  canRemove = false,
  onRemove,
  onMoveOffset,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  children,
}: {
  sectionKey: string;
  title: string;
  labelHtmlFor?: string;
  index: number;
  totalCount: number;
  isDragging: boolean;
  isDropTarget: boolean;
  compact?: boolean;
  headerAction?: React.ReactNode;
  canRemove?: boolean;
  onRemove?: () => void;
  onMoveOffset: (index: number, delta: -1 | 1) => void;
  onDragStart: (e: React.DragEvent<HTMLDivElement>, key: string) => void;
  onDragOver: (e: React.DragEvent<HTMLDivElement>, key: string) => void;
  onDragLeave: (key: string) => void;
  onDrop: (e: React.DragEvent<HTMLDivElement>, key: string) => void;
  onDragEnd: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, sectionKey)}
      onDragOver={(e) => onDragOver(e, sectionKey)}
      onDragLeave={() => onDragLeave(sectionKey)}
      onDrop={(e) => onDrop(e, sectionKey)}
      onDragEnd={onDragEnd}
      className={`rounded-2xl border bg-white/80 shadow-sm transition-colors dark:bg-white/[0.03] ${
        compact ? "space-y-1.5 px-3 py-2" : "space-y-2.5 p-3.5"
      } ${
        isDropTarget
          ? "border-[var(--accent,var(--primary))] ring-2 ring-[var(--accent,var(--primary))]"
          : "border-black/[0.08] dark:border-white/[0.09]"
      } ${isDragging ? "opacity-60" : ""}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <GripVertical
            className="size-4 shrink-0 cursor-grab text-muted-foreground active:cursor-grabbing"
            aria-hidden="true"
          />
          {labelHtmlFor ? (
            <Label
              htmlFor={labelHtmlFor}
              className="truncate text-xs font-semibold text-foreground"
            >
              {title}
            </Label>
          ) : (
            <span className="truncate text-xs font-semibold text-foreground">
              {title}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {headerAction}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Move ${title} up`}
            disabled={index === 0}
            onClick={() => onMoveOffset(index, -1)}
            className="h-7 w-7 rounded-lg border border-black/[0.08] bg-white/70 text-muted-foreground hover:text-foreground disabled:opacity-40 dark:border-white/[0.09] dark:bg-white/[0.04]"
          >
            <ArrowUp className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Move ${title} down`}
            disabled={index === totalCount - 1}
            onClick={() => onMoveOffset(index, 1)}
            className="h-7 w-7 rounded-lg border border-black/[0.08] bg-white/70 text-muted-foreground hover:text-foreground disabled:opacity-40 dark:border-white/[0.09] dark:bg-white/[0.04]"
          >
            <ArrowDown className="size-3.5" />
          </Button>
          {canRemove && onRemove && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Remove section"
              onClick={onRemove}
              className="h-7 w-7 rounded-lg border border-black/[0.08] bg-white/70 text-muted-foreground hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-600 dark:border-white/[0.09] dark:bg-white/[0.04] dark:hover:text-rose-400"
            >
              <Trash2 className="size-3.5" />
            </Button>
          )}
        </div>
      </div>
      {children}
    </div>
  );
}

const CreateFormPane = React.memo(function CreateFormPane({
  selectedTemplateId,
  onTemplateChange,
  onOpenTemplates,
  buildMode,
  onBuildModeChange,
  oldResumeFile,
  onOldResumeFileChange,
  pdfLinksStatus,
  pdfLinksCount,
  documents,
  onRemoveDocument,
  oldResumeText,
  onOldResumeTextChange,
  upgradeNotes,
  onUpgradeNotesChange,
  fullName,
  onFullNameChange,
  email,
  onEmailChange,
  phone,
  onPhoneChange,
  location,
  onLocationChange,
  skills,
  onSkillsChange,
  summary,
  onSummaryChange,
  experience,
  onExperienceChange,
  experienceLinks,
  onAddExperienceLink,
  onUpdateExperienceLink,
  onRemoveExperienceLink,
  education,
  onEducationChange,
  projects,
  onProjectsChange,
  projectLinks,
  onAddProjectLink,
  onUpdateProjectLink,
  onRemoveProjectLink,
  customSections,
  onAddCustomSection,
  onUpdateCustomSection,
  onRemoveCustomSection,
  sectionOrder,
  onSectionOrderChange,
  linkedinUrl,
  onLinkedinUrlChange,
  githubUrl,
  onGithubUrlChange,
  portfolioUrl,
  onPortfolioUrlChange,
  extraLinks,
  onAddExtraLink,
  onUpdateExtraLink,
  onRemoveExtraLink,
  jobTitle,
  onJobTitleChange,
  company,
  onCompanyChange,
  provider,
  onProviderChange,
  modelId,
  onModelIdChange,
  includeCoverLetter,
  onToggleIncludeCoverLetter,
  tone,
  onToneChange,
  jobDescription,
  onJobDescriptionChange,
  errorMsg,
  onDismissError,
  isBuilding,
  hasResult,
  onOpenPreview,
  onOpenResults,
  onSubmit,
}: CreateFormPaneProps) {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const activeProviderConfig = getProviderConfig(provider);
  const selectedTemplate = getResumeTemplateById(selectedTemplateId);
  const selectedTemplateIdx = Math.max(
    0,
    RESUME_TEMPLATES.findIndex((tpl) => tpl.id === selectedTemplate.id)
  );
  const [draggedSectionKey, setDraggedSectionKey] = React.useState<
    string | null
  >(null);
  const [dragOverSectionKey, setDragOverSectionKey] = React.useState<
    string | null
  >(null);
  const [isEnhanceSectionsOpen, setIsEnhanceSectionsOpen] =
    React.useState(false);

  const moveSectionByOffset = (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= sectionOrder.length) return;
    const next = [...sectionOrder];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    onSectionOrderChange(next);
  };

  const handleDropSection = (targetKey: string) => {
    if (!draggedSectionKey || draggedSectionKey === targetKey) {
      setDraggedSectionKey(null);
      setDragOverSectionKey(null);
      return;
    }
    const fromIdx = sectionOrder.indexOf(draggedSectionKey);
    const toIdx = sectionOrder.indexOf(targetKey);
    if (fromIdx === -1 || toIdx === -1) {
      setDraggedSectionKey(null);
      setDragOverSectionKey(null);
      return;
    }
    const next = [...sectionOrder];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onSectionOrderChange(next);
    setDraggedSectionKey(null);
    setDragOverSectionKey(null);
  };

  const handleSectionDragStart = (
    e: React.DragEvent<HTMLDivElement>,
    key: string
  ) => {
    setDraggedSectionKey(key);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", key);
  };

  const handleSectionDragOver = (
    e: React.DragEvent<HTMLDivElement>,
    key: string
  ) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverSectionKey !== key) {
      setDragOverSectionKey(key);
    }
  };

  const handleSectionDragLeave = (key: string) => {
    if (dragOverSectionKey === key) {
      setDragOverSectionKey(null);
    }
  };

  const handleSectionDrop = (
    e: React.DragEvent<HTMLDivElement>,
    targetKey: string
  ) => {
    e.preventDefault();
    handleDropSection(targetKey);
  };

  const handleSectionDragEnd = () => {
    setDraggedSectionKey(null);
    setDragOverSectionKey(null);
  };

  const activeEnhancementCount =
    (projects.trim() ? 1 : 0) +
    projectLinks.filter((l) => l.url.trim()).length +
    experienceLinks.filter((l) => l.url.trim()).length +
    (experience.trim() ? 1 : 0) +
    customSections.filter((s) => s.title.trim() || s.content.trim()).length;

  return (
    <form
      onSubmit={onSubmit}
      className={`${STUDIO_PANEL_CLASS} mx-auto w-full max-w-5xl space-y-5 p-5 sm:p-6`}
    >
      {/* Mode Cards (auto-height grid, no fixed-height TabsList overlap) */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
          <div>
            <h2 className="text-base font-semibold tracking-tight sm:text-lg">
              Build Tailored ATS Resume
            </h2>
            <p className="text-xs text-muted-foreground">
              Start from an existing resume or craft one from scratch with an ATS-verified template.
            </p>
          </div>
          {hasResult && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onOpenResults}
              className={GLASS_PILL_BUTTON_CLASS}
            >
              <span>View Last Generated Result →</span>
            </Button>
          )}
        </div>

        <div
          role="group"
          aria-label="Resume creation mode"
          className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          <button
            type="button"
            aria-pressed={buildMode === "old-resume"}
            onClick={() => onBuildModeChange("old-resume")}
            className={`flex h-auto min-h-0 w-full items-start justify-start gap-3 rounded-2xl border px-4 py-3 text-left whitespace-normal transition-all ${
              buildMode === "old-resume"
                ? "border-[var(--accent,var(--primary))]/60 bg-white shadow-sm ring-1 ring-[var(--accent,var(--primary))]/25 dark:border-[var(--accent,var(--primary))]/60 dark:bg-white/[0.08]"
                : "border-black/[0.08] bg-white/80 shadow-sm hover:border-black/[0.16] hover:bg-white dark:border-white/[0.09] dark:bg-white/[0.03] dark:hover:border-white/[0.18] dark:hover:bg-white/[0.06]"
            }`}
          >
            <Upload className="mt-0.5 size-4 shrink-0 text-[var(--accent,var(--primary))]" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-foreground sm:text-sm">
                Existing Resume
              </div>
              <p className="mt-0.5 text-[11px] leading-snug font-normal text-muted-foreground">
                Upgrade &amp; tailor a PDF, image, or pasted resume
              </p>
            </div>
          </button>
          <button
            type="button"
            aria-pressed={buildMode === "scratch"}
            onClick={() => onBuildModeChange("scratch")}
            className={`flex h-auto min-h-0 w-full items-start justify-start gap-3 rounded-2xl border px-4 py-3 text-left whitespace-normal transition-all ${
              buildMode === "scratch"
                ? "border-[var(--accent,var(--primary))]/60 bg-white shadow-sm ring-1 ring-[var(--accent,var(--primary))]/25 dark:border-[var(--accent,var(--primary))]/60 dark:bg-white/[0.08]"
                : "border-black/[0.08] bg-white/80 shadow-sm hover:border-black/[0.16] hover:bg-white dark:border-white/[0.09] dark:bg-white/[0.03] dark:hover:border-white/[0.18] dark:hover:bg-white/[0.06]"
            }`}
          >
            <LayoutTemplate className="mt-0.5 size-4 shrink-0 text-[var(--accent,var(--primary))]" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-foreground sm:text-sm">
                From Scratch
              </div>
              <p className="mt-0.5 text-[11px] leading-snug font-normal text-muted-foreground">
                Pick an ATS template and arrange your sections
              </p>
            </div>
          </button>
        </div>

        {buildMode === "old-resume" ? (
          <div className="mt-4 space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf,.txt,.md,image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) =>
                onOldResumeFileChange(e.target.files?.[0] ?? null)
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
                if (dropped) onOldResumeFileChange(dropped);
              }}
              className="flex cursor-pointer items-center gap-4 rounded-2xl border border-dashed border-black/[0.16] bg-white/80 px-5 py-5 shadow-sm transition-colors duration-150 hover:border-black/[0.30] hover:bg-white dark:border-white/[0.15] dark:bg-white/[0.03] dark:hover:border-white/[0.30] dark:hover:bg-white/[0.06]"
            >
              {oldResumeFile ? (
                <>
                  <FileCheck2 className="size-7 shrink-0 text-emerald-500" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">
                      {oldResumeFile.name}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {(oldResumeFile.size / 1024).toFixed(1)} KB · Click to
                      replace
                    </p>
                    {pdfLinksStatus === "loading" && (
                      <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-black/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground dark:border-white/[0.1] dark:bg-white/[0.06]">
                        <Loader2 className="size-3 animate-spin" />
                        <span>Scanning PDF for embedded links...</span>
                      </div>
                    )}
                    {pdfLinksStatus === "done" && pdfLinksCount > 0 && (
                      <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                        <Link2 className="size-3" />
                        <span>
                          Auto-detected {pdfLinksCount} embedded PDF{" "}
                          {pdfLinksCount === 1 ? "link" : "links"}
                        </span>
                      </div>
                    )}
                    {pdfLinksStatus === "done" && pdfLinksCount === 0 && (
                      <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                        <AlertCircle className="size-3" />
                        <span>
                          No embedded links found in PDF — add your URLs below
                        </span>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Remove uploaded file"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOldResumeFileChange(null);
                    }}
                    className="rounded-full p-1.5 text-muted-foreground hover:bg-black/10 hover:text-foreground dark:hover:bg-white/10"
                  >
                    <X className="size-4" />
                  </button>
                </>
              ) : (
                <>
                  <Upload className="size-6 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium">
                      Drop or upload old resume (PDF, TXT, Image)
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Supports PDF, TXT, MD, or PNG/JPEG — we extract and restructure cleanly
                    </p>
                  </div>
                </>
              )}
            </div>

            {documents.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Saved docs:
                </span>
                {documents.slice(0, 6).map((doc) => (
                  <div
                    key={doc.id}
                    className="inline-flex h-7 items-center gap-1 rounded-full border border-black/[0.08] bg-white/80 pl-3 pr-1.5 text-xs font-medium text-foreground/85 shadow-sm transition-colors hover:border-black/25 hover:bg-white dark:border-white/[0.09] dark:bg-white/[0.04] dark:hover:border-white/25 dark:hover:bg-white/[0.09]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onOldResumeFileChange(null);
                        onOldResumeTextChange(doc.extracted_text);
                      }}
                      className="inline-flex min-w-0 items-center gap-1.5"
                    >
                      <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="max-w-[160px] truncate">{doc.filename}</span>
                    </button>
                    <button
                      type="button"
                      aria-label="Delete saved document"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveDocument(doc.id);
                      }}
                      className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-black/10 hover:text-foreground dark:hover:bg-white/10"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="rb-old-text" className="text-xs font-medium">
                  Paste Resume Text
                </Label>
                {oldResumeText.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {oldResumeText.length.toLocaleString()} chars
                    </span>
                    <ClearTextButton
                      ariaLabel="Clear resume text"
                      onClear={() => onOldResumeTextChange("")}
                    />
                  </div>
                )}
              </div>
              <Textarea
                id="rb-old-text"
                rows={6}
                className={`${GLASS_TEXTAREA_CLASS} min-h-[140px] max-h-[260px] resize-y font-mono text-xs`}
                value={oldResumeText}
                onChange={(e) => onOldResumeTextChange(e.target.value)}
                placeholder="Paste your existing resume content here..."
              />
            </div>

            {/* Step 2: Choose ATS Template */}
            <div className={`${COMPACT_INNER_CARD_CLASS} space-y-2.5 p-3.5`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-foreground">
                    Step 2 · Choose ATS Template
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Pick a layout or open the interactive gallery to zoom &amp; print
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onOpenTemplates}
                  className={`${GLASS_PILL_BUTTON_CLASS} border-[var(--accent,var(--primary))]/35 text-[var(--accent,var(--primary))] hover:border-[var(--accent,var(--primary))]/60`}
                >
                  <LayoutTemplate className="size-3.5" />
                  <span>Preview &amp; Choose from 10 Templates</span>
                </Button>
              </div>
              <div className="flex min-w-0 items-center gap-2.5">
                <Label
                  htmlFor="rb-create-template"
                  className="text-xs font-medium whitespace-nowrap text-muted-foreground"
                >
                  ATS Template
                </Label>
                <select
                  id="rb-create-template"
                  value={selectedTemplateId}
                  onChange={(e) =>
                    onTemplateChange(e.target.value as ResumeTemplateId)
                  }
                  className={`${GLASS_SELECT_CLASS} h-8 min-w-0 flex-1 text-xs`}
                >
                  {RESUME_TEMPLATES.map((tpl, idx) => (
                    <option key={tpl.id} value={tpl.id}>
                      {idx + 1}. {tpl.name} ({tpl.atsScore})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rb-upgrade-notes" className="text-xs font-medium">
                What should we improve? (Optional)
              </Label>
              <Input
                id="rb-upgrade-notes"
                className={GLASS_INPUT_CLASS}
                value={upgradeNotes}
                onChange={(e) => onUpgradeNotesChange(e.target.value)}
                placeholder="e.g. Quantify bullets, highlight React & TypeScript, tighten summary..."
              />
            </div>

            <ProfileLinksFields
              linkedinUrl={linkedinUrl}
              onLinkedinUrlChange={onLinkedinUrlChange}
              githubUrl={githubUrl}
              onGithubUrlChange={onGithubUrlChange}
              portfolioUrl={portfolioUrl}
              onPortfolioUrlChange={onPortfolioUrlChange}
              extraLinks={extraLinks}
              onAddExtraLink={onAddExtraLink}
              onUpdateExtraLink={onUpdateExtraLink}
              onRemoveExtraLink={onRemoveExtraLink}
            />

            <div className={`${COMPACT_INNER_CARD_CLASS} p-3.5 sm:p-4`}>
              <button
                type="button"
                aria-expanded={isEnhanceSectionsOpen}
                onClick={() => setIsEnhanceSectionsOpen((prev) => !prev)}
                className="flex w-full items-center justify-between gap-2 text-left"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      Enhance Sections: Add Projects, Links &amp; Reorder (Optional)
                    </span>
                    {activeEnhancementCount > 0 && (
                      <Badge
                        variant="secondary"
                        className="h-5 rounded-full px-2 text-[10px] font-medium"
                      >
                        {activeEnhancementCount} added
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Add projects, GitHub/live/company links, custom sections, or reorder sections
                  </p>
                </div>
                {isEnhanceSectionsOpen ? (
                  <ChevronUp className="size-4 shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                )}
              </button>

              {isEnhanceSectionsOpen && (
                <div className="mt-3.5 space-y-4 border-t border-black/[0.06] pt-3.5 dark:border-white/[0.08]">
                  {/* Add Projects & Project Links */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Label
                        htmlFor="rb-old-projects"
                        className="text-xs font-semibold text-foreground"
                      >
                        Add Projects (Optional)
                      </Label>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={onAddProjectLink}
                        className="h-7 rounded-full border border-black/[0.08] bg-white/80 px-2.5 text-[11px] font-medium text-foreground shadow-sm hover:bg-white dark:border-white/[0.09] dark:bg-white/[0.05] dark:hover:bg-white/[0.1]"
                      >
                        <Plus className="mr-1 size-3" />
                        Add Project Link (GitHub / Live)
                      </Button>
                    </div>
                    <Textarea
                      id="rb-old-projects"
                      rows={2}
                      className={`${GLASS_TEXTAREA_CLASS} min-h-[68px] max-h-[160px]`}
                      value={projects}
                      onChange={(e) => onProjectsChange(e.target.value)}
                      placeholder="Add notable projects even if your uploaded resume or template has no Projects section..."
                    />
                    <EntryLinksList
                      heading="Project Links (GitHub / Live)"
                      labelTitle="Project Name"
                      labelPlaceholder="e.g. JobPilot AI"
                      urlTitle="GitHub / Live URL"
                      urlPlaceholder="https://github.com/you/project"
                      removeAriaLabel="Remove project link"
                      idPrefix="rb-old-proj-link"
                      links={projectLinks}
                      onUpdate={onUpdateProjectLink}
                      onRemove={onRemoveProjectLink}
                    />
                  </div>

                  {/* Company / Experience Links & Additional Experience */}
                  <div className="space-y-2 border-t border-black/[0.06] pt-3 dark:border-white/[0.08]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Label
                        htmlFor="rb-old-exp"
                        className="text-xs font-semibold text-foreground"
                      >
                        Company / Experience Links &amp; Additional Experience (Optional)
                      </Label>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={onAddExperienceLink}
                        className="h-7 rounded-full border border-black/[0.08] bg-white/80 px-2.5 text-[11px] font-medium text-foreground shadow-sm hover:bg-white dark:border-white/[0.09] dark:bg-white/[0.05] dark:hover:bg-white/[0.1]"
                      >
                        <Plus className="mr-1 size-3" />
                        Add Company / Org Link
                      </Button>
                    </div>
                    <EntryLinksList
                      labelTitle="Company / Role"
                      labelPlaceholder="e.g. Acme Corp · Staff Eng"
                      urlTitle="URL"
                      urlPlaceholder="https://company.com"
                      removeAriaLabel="Remove company link"
                      idPrefix="rb-old-exp-link"
                      links={experienceLinks}
                      onUpdate={onUpdateExperienceLink}
                      onRemove={onRemoveExperienceLink}
                    />
                    <Textarea
                      id="rb-old-exp"
                      rows={2}
                      className={`${GLASS_TEXTAREA_CLASS} min-h-[68px] max-h-[160px]`}
                      value={experience}
                      onChange={(e) => onExperienceChange(e.target.value)}
                      placeholder="Optional role not in the uploaded PDF (Role — Company, Dates, bullets)..."
                    />
                  </div>

                  {/* Custom Sections */}
                  <CustomSectionsAdderCard
                    onAddCustomSection={onAddCustomSection}
                  >
                    {customSections.length > 0 && (
                      <div className="space-y-3 border-t border-black/[0.06] pt-3 dark:border-white/[0.08]">
                        {customSections.map((sec) => (
                          <div
                            key={sec.id}
                            className="space-y-2 rounded-xl border border-black/[0.08] bg-white/75 p-3 shadow-sm dark:border-white/[0.09] dark:bg-white/[0.025]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-foreground">
                                {sec.title.trim() || "Custom Section"}
                              </span>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label="Remove section"
                                onClick={() => onRemoveCustomSection(sec.id)}
                                className="h-7 w-7 rounded-lg border border-black/[0.08] bg-white/70 text-muted-foreground hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-600 dark:border-white/[0.09] dark:bg-white/[0.04] dark:hover:text-rose-400"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                            <CustomSectionFields
                              section={sec}
                              idPrefix="rb-old-custom-sec"
                              onUpdate={onUpdateCustomSection}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </CustomSectionsAdderCard>

                  {/* Section Order */}
                  <div className="space-y-2 border-t border-black/[0.06] pt-3 dark:border-white/[0.08]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-foreground">
                        Section Order (Drag or use arrows to reorder)
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        AI output follows this order
                      </span>
                    </div>
                    <div className="space-y-2">
                      {sectionOrder.map((sectionKey, index) => {
                        const customId = sectionKey.startsWith("custom:")
                          ? sectionKey.slice("custom:".length)
                          : null;
                        const customSec = customId
                          ? customSections.find((s) => s.id === customId)
                          : null;
                        if (customId && !customSec) return null;

                        return (
                          <ReorderableSectionCard
                            key={sectionKey}
                            sectionKey={sectionKey}
                            title={getSectionLabel(sectionKey, customSections)}
                            index={index}
                            totalCount={sectionOrder.length}
                            compact
                            isDragging={draggedSectionKey === sectionKey}
                            isDropTarget={
                              dragOverSectionKey === sectionKey &&
                              draggedSectionKey !== sectionKey
                            }
                            canRemove={Boolean(customSec)}
                            onRemove={
                              customSec
                                ? () => onRemoveCustomSection(customSec.id)
                                : undefined
                            }
                            onMoveOffset={moveSectionByOffset}
                            onDragStart={handleSectionDragStart}
                            onDragOver={handleSectionDragOver}
                            onDragLeave={handleSectionDragLeave}
                            onDrop={handleSectionDrop}
                            onDragEnd={handleSectionDragEnd}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* Unified Choose ATS Template Row */}
            <div
              className={`${COMPACT_INNER_CARD_CLASS} flex flex-wrap items-center justify-between gap-3 p-3.5 sm:px-4`}
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-foreground">
                  Choose ATS Template
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  #{String(selectedTemplateIdx + 1).padStart(2, "0")}{" "}
                  {selectedTemplate.name} · ATS {selectedTemplate.atsScore}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                onClick={onOpenTemplates}
                className={`${GLASS_PILL_BUTTON_CLASS} h-8 px-3.5 text-xs`}
              >
                <LayoutTemplate className="size-3.5" />
                <span>Choose from 10 Templates</span>
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="rb-name" className="text-xs font-medium">
                  Full Name *
                </Label>
                <Input
                  id="rb-name"
                  className={GLASS_INPUT_CLASS}
                  value={fullName}
                  onChange={(e) => onFullNameChange(e.target.value)}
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
                  onChange={(e) => onEmailChange(e.target.value)}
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
                  onChange={(e) => onPhoneChange(e.target.value)}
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
                  onChange={(e) => onLocationChange(e.target.value)}
                  placeholder="City, Country or Remote"
                />
              </div>
            </div>

            <ProfileLinksFields
              linkedinUrl={linkedinUrl}
              onLinkedinUrlChange={onLinkedinUrlChange}
              githubUrl={githubUrl}
              onGithubUrlChange={onGithubUrlChange}
              portfolioUrl={portfolioUrl}
              onPortfolioUrlChange={onPortfolioUrlChange}
              extraLinks={extraLinks}
              onAddExtraLink={onAddExtraLink}
              onUpdateExtraLink={onUpdateExtraLink}
              onRemoveExtraLink={onRemoveExtraLink}
            />

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-foreground">
                  Resume Sections (Drag or use arrows to reorder)
                </div>
                <span className="text-[11px] text-muted-foreground">
                  Live Preview, PDF &amp; AI follow this order
                </span>
              </div>

              {sectionOrder.map((sectionKey, index) => {
                const customId = sectionKey.startsWith("custom:")
                  ? sectionKey.slice("custom:".length)
                  : null;
                const customSec = customId
                  ? customSections.find((s) => s.id === customId)
                  : null;

                if (customId && !customSec) return null;

                const sectionHeaderTitle =
                  sectionKey === "summary"
                    ? "Short Summary / Career Goal"
                    : sectionKey === "skills"
                      ? "Skills"
                      : sectionKey === "experience"
                        ? "Work Experience & Achievements *"
                        : sectionKey === "education"
                          ? "Education (Optional)"
                          : sectionKey === "projects"
                            ? "Projects (Optional)"
                            : customSec?.title.trim() || "Custom Section";

                const labelHtmlFor =
                  sectionKey === "summary"
                    ? "rb-summary"
                    : sectionKey === "skills"
                      ? "rb-skills"
                      : sectionKey === "experience"
                        ? "rb-exp"
                        : sectionKey === "education"
                          ? "rb-edu"
                          : sectionKey === "projects"
                            ? "rb-projects"
                            : customSec
                              ? `rb-custom-sec-title-${customSec.id}`
                              : undefined;

                const headerAction =
                  sectionKey === "experience" ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={onAddExperienceLink}
                      className="mr-1 h-7 rounded-full border border-black/[0.08] bg-white/80 px-2.5 text-[11px] font-medium text-foreground shadow-sm hover:bg-white dark:border-white/[0.09] dark:bg-white/[0.05] dark:hover:bg-white/[0.1]"
                    >
                      <Plus className="mr-1 size-3" />
                      Add Company / Org Link
                    </Button>
                  ) : sectionKey === "projects" ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={onAddProjectLink}
                      className="mr-1 h-7 rounded-full border border-black/[0.08] bg-white/80 px-2.5 text-[11px] font-medium text-foreground shadow-sm hover:bg-white dark:border-white/[0.09] dark:bg-white/[0.05] dark:hover:bg-white/[0.1]"
                    >
                      <Plus className="mr-1 size-3" />
                      Add Project Link (GitHub / Live)
                    </Button>
                  ) : undefined;

                return (
                  <ReorderableSectionCard
                    key={sectionKey}
                    sectionKey={sectionKey}
                    title={sectionHeaderTitle}
                    labelHtmlFor={labelHtmlFor}
                    index={index}
                    totalCount={sectionOrder.length}
                    isDragging={draggedSectionKey === sectionKey}
                    isDropTarget={
                      dragOverSectionKey === sectionKey &&
                      draggedSectionKey !== sectionKey
                    }
                    headerAction={headerAction}
                    canRemove={Boolean(customSec)}
                    onRemove={
                      customSec
                        ? () => onRemoveCustomSection(customSec.id)
                        : undefined
                    }
                    onMoveOffset={moveSectionByOffset}
                    onDragStart={handleSectionDragStart}
                    onDragOver={handleSectionDragOver}
                    onDragLeave={handleSectionDragLeave}
                    onDrop={handleSectionDrop}
                    onDragEnd={handleSectionDragEnd}
                  >

                    {sectionKey === "skills" && (
                      <Input
                        id="rb-skills"
                        className={GLASS_INPUT_CLASS}
                        value={skills}
                        onChange={(e) => onSkillsChange(e.target.value)}
                        placeholder="e.g. TypeScript, React, Next.js, Node.js, SQL"
                      />
                    )}

                    {sectionKey === "summary" && (
                      <Textarea
                        id="rb-summary"
                        rows={2}
                        className={`${GLASS_TEXTAREA_CLASS} min-h-[68px] max-h-[120px]`}
                        value={summary}
                        onChange={(e) => onSummaryChange(e.target.value)}
                        placeholder="2–3 lines describing your background and target impact..."
                      />
                    )}

                    {sectionKey === "experience" && (
                      <>
                        <Textarea
                          id="rb-exp"
                          rows={4}
                          className={`${GLASS_TEXTAREA_CLASS} min-h-[110px] max-h-[200px]`}
                          value={experience}
                          onChange={(e) => onExperienceChange(e.target.value)}
                          placeholder="Role — Company (Dates)&#10;• Key project or measurable achievement..."
                        />
                        <EntryLinksList
                          labelTitle="Company / Role"
                          labelPlaceholder="e.g. Acme Corp · Staff Eng"
                          urlTitle="URL"
                          urlPlaceholder="https://company.com"
                          removeAriaLabel="Remove company link"
                          idPrefix="rb-exp-link"
                          links={experienceLinks}
                          onUpdate={onUpdateExperienceLink}
                          onRemove={onRemoveExperienceLink}
                        />
                      </>
                    )}

                    {sectionKey === "education" && (
                      <Textarea
                        id="rb-edu"
                        rows={2}
                        className={`${GLASS_TEXTAREA_CLASS} min-h-[68px] max-h-[120px]`}
                        value={education}
                        onChange={(e) => onEducationChange(e.target.value)}
                        placeholder="Degree, University, Year..."
                      />
                    )}

                    {sectionKey === "projects" && (
                      <>
                        <Textarea
                          id="rb-projects"
                          rows={2}
                          className={`${GLASS_TEXTAREA_CLASS} min-h-[68px] max-h-[120px]`}
                          value={projects}
                          onChange={(e) => onProjectsChange(e.target.value)}
                          placeholder="Notable builds or links..."
                        />
                        <EntryLinksList
                          heading="Project Links (GitHub / Live)"
                          labelTitle="Project Name"
                          labelPlaceholder="e.g. JobPilot AI"
                          urlTitle="GitHub / Live URL"
                          urlPlaceholder="https://github.com/you/project"
                          removeAriaLabel="Remove project link"
                          idPrefix="rb-proj-link"
                          links={projectLinks}
                          onUpdate={onUpdateProjectLink}
                          onRemove={onRemoveProjectLink}
                        />
                      </>
                    )}

                    {customSec && (
                      <CustomSectionFields
                        section={customSec}
                        idPrefix="rb-custom-sec"
                        onUpdate={onUpdateCustomSection}
                      />
                    )}
                  </ReorderableSectionCard>
                );
              })}
            </div>

            {/* Add Custom Section Bar */}
            <CustomSectionsAdderCard onAddCustomSection={onAddCustomSection} />
          </div>
        )}
      </div>

      {/* Target Role & AI Engine Card */}
      <div className={`${COMPACT_INNER_CARD_CLASS} space-y-3.5 p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">
            Target Role &amp; AI Engine
          </h3>
          <button
            type="button"
            aria-pressed={includeCoverLetter}
            onClick={onToggleIncludeCoverLetter}
            className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
              includeCoverLetter
                ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                : "border-black/[0.09] bg-white/60 text-muted-foreground hover:text-foreground dark:border-white/[0.10] dark:bg-white/[0.04]"
            }`}
          >
            {includeCoverLetter && <Check className="size-3.5" />}
            {includeCoverLetter ? "Cover Letter Included" : "Resume Focus Only"}
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="rb-role" className="text-xs font-medium">
              Target Job Title
            </Label>
            <Input
              id="rb-role"
              className={GLASS_INPUT_CLASS}
              value={jobTitle}
              onChange={(e) => onJobTitleChange(e.target.value)}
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
              onChange={(e) => onCompanyChange(e.target.value)}
              placeholder="e.g. Northstar Labs"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="rb-provider" className="text-xs font-medium">
              AI Provider
            </Label>
            <select
              id="rb-provider"
              value={provider}
              onChange={(e) => onProviderChange(e.target.value as ProviderId)}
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
              onChange={(e) => onModelIdChange(e.target.value)}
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

        {/* Tone Pills */}
        <div className="space-y-1.5">
          <Label className="text-xs font-medium">Writing Tone</Label>
          <div className="flex flex-wrap gap-1.5">
            {TONES.map((t) => {
              const active = tone === t;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onToneChange(t)}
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

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="rb-jd" className="text-xs font-medium">
              Target Job Description
            </Label>
            {jobDescription.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {jobDescription.length.toLocaleString()} chars
                </span>
                <ClearTextButton
                  ariaLabel="Clear job description"
                  onClear={() => onJobDescriptionChange("")}
                />
              </div>
            )}
          </div>
          <Textarea
            id="rb-jd"
            rows={4}
            className={`${GLASS_TEXTAREA_CLASS} min-h-[110px] max-h-[200px] resize-y`}
            value={jobDescription}
            onChange={(e) => onJobDescriptionChange(e.target.value)}
            placeholder="Paste target job description here to score your tailored resume directly against it..."
          />
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/35 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
        >
          <span className="flex items-center gap-1.5">
            <AlertCircle className="size-3.5 shrink-0" />
            {errorMsg}
          </span>
          <button
            type="button"
            onClick={onDismissError}
            className="font-medium underline-offset-2 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <Button
          type="submit"
          disabled={isBuilding}
          className={`${PRIMARY_PILL_CTA_CLASS} h-10 flex-1 px-6 text-sm`}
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

        <Button
          type="button"
          variant="ghost"
          onClick={onOpenPreview}
          className={`${GLASS_PILL_BUTTON_CLASS} h-10 px-5 text-xs sm:text-sm`}
        >
          <Eye className="size-4" />
          <span>Live Preview</span>
        </Button>
      </div>
    </form>
  );
});

type CoverLetterStudioViewProps = {
  jobTitle: string;
  onJobTitleChange: (val: string) => void;
  company: string;
  onCompanyChange: (val: string) => void;
  tone: ToneOption;
  onToneChange: (tone: ToneOption) => void;
  backgroundText: string;
  onBackgroundTextChange: (val: string) => void;
  documents: { id: string; filename: string; extracted_text: string }[];
  jobDescription: string;
  onJobDescriptionChange: (val: string) => void;
  provider: ProviderId;
  onProviderChange: (provider: ProviderId) => void;
  modelId: string;
  onModelIdChange: (model: string) => void;
  errorMsg: string | null;
  onDismissError: () => void;
  isBuilding: boolean;
  result: BuilderResult | null;
  showCoverResult: boolean;
  onBackToCoverForm: () => void;
  onViewLastCoverResult: () => void;
  selectedTemplate: ResumeTemplate;
  coverBlocks: PaperBlock[];
  copiedKey: string | null;
  savedApplied: boolean;
  onCopyCover: () => void;
  onDownloadCover: () => void;
  onSaveToApplied: () => void;
  onPrintCoverPdf: () => void;
  onPreviewDraft: () => void;
  onSubmit: (e: React.FormEvent) => void;
};

const CoverLetterStudioView = React.memo(function CoverLetterStudioView({
  jobTitle,
  onJobTitleChange,
  company,
  onCompanyChange,
  tone,
  onToneChange,
  backgroundText,
  onBackgroundTextChange,
  documents,
  jobDescription,
  onJobDescriptionChange,
  provider,
  onProviderChange,
  modelId,
  onModelIdChange,
  errorMsg,
  onDismissError,
  isBuilding,
  result,
  showCoverResult,
  onBackToCoverForm,
  onViewLastCoverResult,
  selectedTemplate,
  coverBlocks,
  copiedKey,
  savedApplied,
  onCopyCover,
  onDownloadCover,
  onSaveToApplied,
  onPrintCoverPdf,
  onPreviewDraft,
  onSubmit,
}: CoverLetterStudioViewProps) {
  const activeProviderConfig = getProviderConfig(provider);

  if (showCoverResult && result) {
    return (
      <section
        className={`${STUDIO_PANEL_CLASS} mx-auto flex w-full max-w-5xl flex-col gap-4 p-5 sm:p-6`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-black/[0.07] pb-3.5 dark:border-white/[0.08]">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="ghost"
              onClick={onBackToCoverForm}
              className={GLASS_PILL_BUTTON_CLASS}
            >
              <ArrowLeft className="size-3.5" />
              <span>Back to Edit Form</span>
            </Button>
            <div className="text-sm font-semibold text-foreground">
              Tailored Cover Letter
              {jobTitle ? ` · ${jobTitle}` : ""}
              {company ? ` @ ${company}` : ""}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              onClick={onCopyCover}
              className={`${GLASS_PILL_BUTTON_CLASS} h-8 px-3`}
            >
              {copiedKey === "cover" ? (
                <Check className="size-3.5" />
              ) : (
                <Copy className="size-3.5" />
              )}
              {copiedKey === "cover" ? "Copied" : "Copy"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={onDownloadCover}
              className={`${GLASS_PILL_BUTTON_CLASS} h-8 px-3`}
            >
              <Download className="size-3.5" />
              Download .txt
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={onSaveToApplied}
              className={`${GLASS_PILL_BUTTON_CLASS} h-8 px-3 ${
                savedApplied
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : ""
              }`}
            >
              <BookmarkCheck className="size-3.5" />
              {savedApplied ? "Saved to Applied To!" : "Save to Applied To"}
            </Button>
            <Button
              type="button"
              onClick={onPrintCoverPdf}
              className={`${PRIMARY_PILL_CTA_CLASS} h-8 px-3.5 text-xs`}
            >
              <Printer className="size-3.5" />
              <span>Print / Save PDF</span>
            </Button>
          </div>
        </div>

        <div className="overflow-y-auto rounded-xl border border-black/[0.08] bg-zinc-200/80 p-3 sm:p-5 dark:border-white/[0.08] dark:bg-zinc-950/75">
          <WhitePdfPaperSheet
            blocks={coverBlocks}
            template={selectedTemplate}
            docKind="cover"
          />
        </div>
      </section>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className={`${STUDIO_PANEL_CLASS} mx-auto w-full max-w-5xl space-y-5 p-5 sm:p-6`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-tight sm:text-lg">
            Create Tailored Cover Letter
          </h2>
          <p className="text-xs text-muted-foreground">
            Craft a role-specific cover letter grounded in your actual experience and tone.
          </p>
        </div>
        {result && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onViewLastCoverResult}
            className={GLASS_PILL_BUTTON_CLASS}
          >
            <span>View Last Cover Letter →</span>
          </Button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="cl-role" className="text-xs font-medium">
            Target Job Title
          </Label>
          <Input
            id="cl-role"
            className={GLASS_INPUT_CLASS}
            value={jobTitle}
            onChange={(e) => onJobTitleChange(e.target.value)}
            placeholder="e.g. Senior Frontend Engineer"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="cl-company" className="text-xs font-medium">
            Company
          </Label>
          <Input
            id="cl-company"
            className={GLASS_INPUT_CLASS}
            value={company}
            onChange={(e) => onCompanyChange(e.target.value)}
            placeholder="e.g. Northstar Labs"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-medium">Tone</Label>
        <div className="flex flex-wrap gap-2">
          {TONES.map((t) => {
            const active = tone === t;
            return (
              <button
                key={t}
                type="button"
                aria-pressed={active}
                onClick={() => onToneChange(t)}
                className={`h-8 rounded-full border px-4 text-xs font-medium transition-colors duration-150 ${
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

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="cl-background" className="text-xs font-medium">
            Your Background / Resume Highlights
          </Label>
          {backgroundText.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {backgroundText.length.toLocaleString()} chars
              </span>
              <ClearTextButton
                ariaLabel="Clear background"
                onClear={() => onBackgroundTextChange("")}
              />
            </div>
          )}
        </div>

        {documents.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground">
              Use Saved Doc:
            </span>
            {documents.slice(0, 6).map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => onBackgroundTextChange(doc.extracted_text)}
                className="inline-flex h-7 items-center gap-1.5 rounded-full border border-black/[0.09] bg-white/70 px-3 text-xs font-medium text-foreground/85 transition-colors hover:border-black/25 hover:bg-white dark:border-white/[0.12] dark:bg-white/[0.05] dark:hover:border-white/25 dark:hover:bg-white/[0.1]"
              >
                <FileText className="size-3.5 text-muted-foreground" />
                <span className="max-w-[160px] truncate">{doc.filename}</span>
              </button>
            ))}
          </div>
        )}

        <Textarea
          id="cl-background"
          rows={6}
          className={`${GLASS_TEXTAREA_CLASS} min-h-[140px] max-h-[260px] resize-y font-mono text-xs`}
          value={backgroundText}
          onChange={(e) => onBackgroundTextChange(e.target.value)}
          placeholder="Paste your resume or key career achievements you want highlighted..."
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="cl-jd" className="text-xs font-medium">
            Target Job Description
          </Label>
          {jobDescription.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {jobDescription.length.toLocaleString()} chars
              </span>
              <ClearTextButton
                ariaLabel="Clear job description"
                onClear={() => onJobDescriptionChange("")}
              />
            </div>
          )}
        </div>
        <Textarea
          id="cl-jd"
          rows={4}
          className={`${GLASS_TEXTAREA_CLASS} min-h-[110px] max-h-[200px] resize-y`}
          value={jobDescription}
          onChange={(e) => onJobDescriptionChange(e.target.value)}
          placeholder="Paste the job description so the cover letter speaks directly to its priorities..."
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="cl-provider" className="text-xs font-medium">
            AI Provider
          </Label>
          <select
            id="cl-provider"
            value={provider}
            onChange={(e) => onProviderChange(e.target.value as ProviderId)}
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
          <Label htmlFor="cl-model" className="text-xs font-medium">
            Model
          </Label>
          <select
            id="cl-model"
            value={modelId}
            onChange={(e) => onModelIdChange(e.target.value)}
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

      {errorMsg && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/35 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
        >
          <span className="flex items-center gap-1.5">
            <AlertCircle className="size-3.5 shrink-0" />
            {errorMsg}
          </span>
          <button
            type="button"
            onClick={onDismissError}
            className="font-medium underline-offset-2 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <Button
          type="submit"
          disabled={isBuilding}
          className={`${PRIMARY_PILL_CTA_CLASS} h-10 flex-1 px-6 text-sm`}
        >
          {isBuilding ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Sparkles className="size-4" />
          )}
          {isBuilding ? "Generating Cover Letter..." : "Generate Cover Letter"}
        </Button>

        <Button
          type="button"
          variant="ghost"
          onClick={onPreviewDraft}
          className={`${GLASS_PILL_BUTTON_CLASS} h-10 px-5 text-xs sm:text-sm`}
        >
          <Eye className="size-4" />
          <span>Preview Draft</span>
        </Button>
      </div>
    </form>
  );
});

function advanceTypewriterCursor(text: string, rawEnd: number): number {
  if (rawEnd >= text.length) return text.length;
  let cursor = Math.max(0, rawEnd);

  // Snap forward to the end of the current word so words aren't split mid-token.
  while (cursor < text.length && !/\s/.test(text[cursor])) {
    cursor += 1;
  }

  // Ensure complete markdown links ([Label](url)) on the current line are never cut mid-bracket.
  const lineStart = text.lastIndexOf("\n", Math.max(0, cursor - 1)) + 1;
  const nextNewline = text.indexOf("\n", cursor);
  const lineEnd = nextNewline === -1 ? text.length : nextNewline;
  const line = text.slice(lineStart, lineEnd);
  const linkPattern = /\[[^\]\n]+\]\([^)\n]+\)/g;
  let match: RegExpExecArray | null;
  while ((match = linkPattern.exec(line)) !== null) {
    const absStart = lineStart + match.index;
    const absEnd = absStart + match[0].length;
    if (cursor > absStart && cursor < absEnd) {
      cursor = absEnd;
    }
  }

  return Math.min(text.length, cursor);
}

type LivePreviewSheetProps = {
  isOpen: boolean;
  onClose: () => void;
  previewKind: "resume" | "cover";
  onPreviewKindChange: (kind: "resume" | "cover") => void;
  selectedTemplate: ResumeTemplate;
  resumeText: string;
  coverText: string;
  resumeBlocks: PaperBlock[];
  coverBlocks: PaperBlock[];
  hasUserDraft: boolean;
  hasResult: boolean;
  sectionOrder: string[];
  customSections: CustomResumeSection[];
  clickableLinksCount: number;
  copiedKey: string | null;
  savedApplied: boolean;
  onCopy: (kind: "resume" | "cover") => void;
  onDownload: (kind: "resume" | "cover") => void;
  onSaveToApplied: () => void;
  onPrintPdf: (kind: "resume" | "cover") => void;
};

const LivePreviewSheet = React.memo(function LivePreviewSheet({
  isOpen,
  onClose,
  previewKind,
  onPreviewKindChange,
  selectedTemplate,
  resumeText,
  coverText,
  resumeBlocks,
  coverBlocks,
  hasUserDraft,
  hasResult,
  sectionOrder,
  customSections,
  clickableLinksCount,
  copiedKey,
  savedApplied,
  onCopy,
  onDownload,
  onSaveToApplied,
  onPrintPdf,
}: LivePreviewSheetProps) {
  const activeText = previewKind === "cover" ? coverText : resumeText;
  const activeBlocks = previewKind === "cover" ? coverBlocks : resumeBlocks;
  const animTriggerKey = isOpen ? `${previewKind}:${activeText}` : "";

  const [typedState, setTypedState] = React.useState<{
    key: string;
    length: number;
  }>({ key: "", length: 0 });
  const rafRef = React.useRef<number | null>(null);

  const prefersReducedMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const revealedLength =
    !isOpen || prefersReducedMotion
      ? activeText.length
      : typedState.key === animTriggerKey
        ? Math.min(typedState.length, activeText.length)
        : 0;

  const isTyping =
    isOpen &&
    !prefersReducedMotion &&
    activeText.length > 0 &&
    revealedLength < activeText.length;

  React.useEffect(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (!isOpen || !activeText || prefersReducedMotion) {
      return;
    }

    // Advance ~28-36 chars per 16ms frame for typical resumes (~1.2-1.8s total),
    // scaling gently for very long documents so they still finish promptly.
    const charsPer16ms = Math.max(28, Math.ceil(activeText.length / 95));
    const charsPerMs = charsPer16ms / 16;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = Math.max(16, now - startTime);
      const rawEnd = Math.ceil(elapsed * charsPerMs);
      const nextLength = advanceTypewriterCursor(activeText, rawEnd);

      setTypedState({ key: animTriggerKey, length: nextLength });

      if (nextLength < activeText.length) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isOpen, activeText, animTriggerKey, prefersReducedMotion]);

  const handleSkipTypewriter = React.useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setTypedState({ key: animTriggerKey, length: activeText.length });
  }, [animTriggerKey, activeText.length]);

  const displayedBlocks = React.useMemo(() => {
    if (!isOpen) return activeBlocks;
    if (revealedLength >= activeText.length) return activeBlocks;
    return parseResumeToBlocks(
      activeText.slice(0, revealedLength),
      previewKind
    );
  }, [isOpen, activeBlocks, activeText, revealedLength, previewKind]);

  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const copyMatch = copiedKey === previewKind;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Live Document Preview"
      className="fixed inset-0 z-50 flex justify-end bg-black/50 animate-in fade-in duration-200 motion-reduce:animate-none"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-3xl flex-col border-l border-black/[0.10] bg-white shadow-2xl animate-in slide-in-from-right-4 duration-200 motion-reduce:animate-none dark:border-white/[0.12] dark:bg-zinc-950"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Slide-Over Header */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-black/[0.08] bg-white px-4 py-3 sm:px-5 dark:border-white/[0.08] dark:bg-zinc-950">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-black/[0.08] bg-black/[0.04] p-0.5 dark:border-white/[0.08] dark:bg-white/[0.04]">
              <button
                type="button"
                aria-pressed={previewKind === "resume"}
                onClick={() => onPreviewKindChange("resume")}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  previewKind === "resume"
                    ? "bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Resume
              </button>
              <button
                type="button"
                aria-pressed={previewKind === "cover"}
                onClick={() => onPreviewKindChange("cover")}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  previewKind === "cover"
                    ? "bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Cover Letter
              </button>
            </div>

            <span className="hidden text-xs text-muted-foreground sm:inline">
              {previewKind === "resume"
                ? hasResult
                  ? `Tailored · ${selectedTemplate.name}`
                  : hasUserDraft
                    ? `Live Draft · ${selectedTemplate.name}`
                    : `Template · ${selectedTemplate.name}`
                : hasResult
                  ? "Tailored Cover Letter"
                  : "Live Cover Letter Draft"}
            </span>

            {isTyping && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                <span
                  aria-hidden="true"
                  className="size-1.5 animate-pulse rounded-full bg-emerald-500 motion-reduce:animate-none"
                />
                <span>Writing preview...</span>
                <button
                  type="button"
                  onClick={handleSkipTypewriter}
                  className="ml-0.5 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800 transition-colors hover:bg-emerald-500/25 dark:text-emerald-200 dark:hover:bg-emerald-500/30"
                >
                  Skip
                </button>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onCopy(previewKind)}
              className={`${GLASS_PILL_BUTTON_CLASS} h-8 px-3`}
            >
              {copyMatch ? (
                <Check className="size-3.5" />
              ) : (
                <Copy className="size-3.5" />
              )}
              {copyMatch ? "Copied" : "Copy"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onDownload(previewKind)}
              className={`${GLASS_PILL_BUTTON_CLASS} h-8 px-3`}
            >
              <Download className="size-3.5" />
              Download .txt
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={!hasResult}
              onClick={onSaveToApplied}
              className={`${GLASS_PILL_BUTTON_CLASS} h-8 px-3 disabled:opacity-45 ${
                savedApplied
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : ""
              }`}
            >
              <BookmarkCheck className="size-3.5" />
              {savedApplied ? "Saved" : "Save to Applied To"}
            </Button>
            <Button
              type="button"
              onClick={() => onPrintPdf(previewKind)}
              className={`${PRIMARY_PILL_CTA_CLASS} h-8 px-3.5 text-xs`}
            >
              <Printer className="size-3.5" />
              <span>Print / Save PDF</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              aria-label="Close live preview"
              onClick={onClose}
              className="h-8 w-8 rounded-full border border-black/[0.09] bg-white/75 p-0 text-muted-foreground hover:bg-white hover:text-foreground dark:border-white/[0.10] dark:bg-white/[0.05] dark:hover:bg-white/[0.1]"
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>

        {/* Live Changes Summary Bar */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-black/[0.06] bg-white px-4 py-2 text-[11px] text-muted-foreground sm:px-5 dark:border-white/[0.07] dark:bg-zinc-950">
          <span className="inline-flex items-center gap-1 font-semibold text-foreground">
            <Sparkles className="size-3 text-[var(--accent,var(--primary))]" />
            <span>Live Changes</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-black/[0.08] bg-white/80 px-2 py-0.5 font-medium text-foreground dark:border-white/[0.1] dark:bg-white/[0.06]">
            {selectedTemplate.name}
          </span>
          <span className="truncate">
            {sectionOrder
              .filter((key) => {
                if (!key.startsWith("custom:")) return true;
                const id = key.slice("custom:".length);
                return customSections.some(
                  (s) => s.id === id && (s.title.trim() || s.content.trim())
                );
              })
              .map((key) => getShortSectionLabel(key, customSections))
              .join(" → ")}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 font-medium text-emerald-700 dark:text-emerald-300">
            <Link2 className="size-3" />
            {clickableLinksCount} clickable{" "}
            {clickableLinksCount === 1 ? "link" : "links"}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-black/[0.08] bg-white/80 px-2 py-0.5 font-medium text-foreground/80 dark:border-white/[0.1] dark:bg-white/[0.06]">
            {
              customSections.filter(
                (s) => s.title.trim() || s.content.trim()
              ).length
            }{" "}
            custom{" "}
            {customSections.filter(
              (s) => s.title.trim() || s.content.trim()
            ).length === 1
              ? "section"
              : "sections"}
          </span>
        </div>

        {/* Full A4 Paper Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain bg-slate-100 p-4 sm:p-6 dark:bg-zinc-900">
          <WhitePdfPaperSheet
            blocks={displayedBlocks}
            template={selectedTemplate}
            docKind={previewKind}
          />
        </div>
      </div>
    </div>
  );
});

const TemplateGalleryModal = React.memo(function TemplateGalleryModal({
  isOpen,
  initialTemplateId,
  onClose,
  onUseTemplate,
  onPrintTemplate,
}: {
  isOpen: boolean;
  initialTemplateId: ResumeTemplateId;
  onClose: () => void;
  onUseTemplate: (id: ResumeTemplateId) => void;
  onPrintTemplate: (template: ResumeTemplate) => void;
}) {
  const [galleryTemplateId, setGalleryTemplateId] =
    React.useState<ResumeTemplateId>(initialTemplateId);
  const [zoom, setZoom] = React.useState(1);
  const [prevIsOpen, setPrevIsOpen] = React.useState(isOpen);

  if (isOpen && !prevIsOpen) {
    setPrevIsOpen(true);
    setGalleryTemplateId(initialTemplateId);
    setZoom(1);
  } else if (!isOpen && prevIsOpen) {
    setPrevIsOpen(false);
  }

  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const activeTemplate = getResumeTemplateById(galleryTemplateId);
  const activeIdx = Math.max(
    0,
    RESUME_TEMPLATES.findIndex((tpl) => tpl.id === activeTemplate.id)
  );
  const templateBlocks = React.useMemo(
    () => parseResumeToBlocks(activeTemplate.previewSkeleton.join("\n"), "resume"),
    [activeTemplate]
  );

  if (!isOpen) return null;

  const adjustZoom = (delta: number) => {
    setZoom((prev) =>
      Math.min(1.3, Math.max(0.7, Math.round((prev + delta) * 10) / 10))
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ATS Template Gallery"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-sm animate-in fade-in duration-200 motion-reduce:animate-none sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex h-[90vh] w-[96vw] max-w-[1280px] flex-col overflow-hidden rounded-2xl border border-black/[0.12] bg-white shadow-2xl animate-in zoom-in-95 duration-200 motion-reduce:animate-none dark:border-white/[0.12] dark:bg-zinc-950"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-black/[0.08] bg-white px-4 py-3 sm:px-5 dark:border-white/[0.08] dark:bg-zinc-900">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-muted-foreground">
                #{String(activeIdx + 1).padStart(2, "0")}
              </span>
              <h2 className="truncate text-sm font-semibold text-foreground sm:text-base">
                {activeTemplate.name}
              </h2>
              <span className="inline-flex items-center rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                ATS {activeTemplate.atsScore}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
              Best for: {activeTemplate.bestFor}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Zoom Controls */}
            <div className="inline-flex items-center gap-1 rounded-full border border-black/[0.09] bg-white/80 px-1.5 py-1 dark:border-white/[0.10] dark:bg-white/[0.05]">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Zoom out"
                disabled={zoom <= 0.7}
                onClick={() => adjustZoom(-0.1)}
                className="h-6 w-6 rounded-full text-muted-foreground hover:text-foreground disabled:opacity-40"
              >
                <ZoomOut className="size-3.5" />
              </Button>
              <span className="min-w-[42px] text-center font-mono text-[11px] font-semibold tabular-nums text-foreground">
                {Math.round(zoom * 100)}%
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Zoom in"
                disabled={zoom >= 1.3}
                onClick={() => adjustZoom(0.1)}
                className="h-6 w-6 rounded-full text-muted-foreground hover:text-foreground disabled:opacity-40"
              >
                <ZoomIn className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={zoom === 1}
                onClick={() => setZoom(1)}
                className="h-6 rounded-full px-2 text-[11px] font-medium text-muted-foreground hover:text-foreground disabled:opacity-40"
              >
                <RotateCcw className="mr-1 size-3" />
                Reset
              </Button>
            </div>

            <Button
              type="button"
              variant="ghost"
              onClick={() => onPrintTemplate(activeTemplate)}
              className={`${GLASS_PILL_BUTTON_CLASS} h-8 px-3`}
            >
              <Printer className="size-3.5" />
              <span>Print / Save PDF</span>
            </Button>
            <Button
              type="button"
              onClick={() => {
                onUseTemplate(activeTemplate.id);
                onClose();
              }}
              className={`${PRIMARY_PILL_CTA_CLASS} h-8 px-3.5 text-xs`}
            >
              <Check className="size-3.5" />
              <span>Use This Template</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              aria-label="Close template gallery"
              onClick={onClose}
              className="h-8 w-8 rounded-full border border-black/[0.09] bg-white/75 p-0 text-muted-foreground hover:bg-white hover:text-foreground dark:border-white/[0.10] dark:bg-white/[0.05] dark:hover:bg-white/[0.1]"
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>

        {/* Left Rail + Center Zoomable Preview */}
        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[250px_minmax(0,1fr)]">
          {/* Left Rail: All 10 Templates */}
          <aside className="max-h-48 overflow-y-auto overscroll-contain border-b border-black/[0.08] bg-slate-50 p-2.5 md:max-h-none md:border-r md:border-b-0 dark:border-white/[0.08] dark:bg-zinc-950">
            <div className="grid grid-cols-2 gap-1.5 md:grid-cols-1">
              {RESUME_TEMPLATES.map((tpl, idx) => {
                const selected = tpl.id === activeTemplate.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setGalleryTemplateId(tpl.id)}
                    className={`flex flex-col gap-1 rounded-xl border p-2.5 text-left transition-colors ${
                      selected
                        ? "border-[var(--accent,var(--primary))] bg-[var(--accent,var(--primary))]/10 shadow-sm ring-1 ring-[var(--accent,var(--primary))]/25"
                        : "border-black/[0.08] bg-white hover:border-black/[0.18] dark:border-white/[0.08] dark:bg-zinc-900 dark:hover:border-white/[0.18]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-mono text-[10px] font-semibold text-muted-foreground">
                        #{String(idx + 1).padStart(2, "0")}
                      </span>
                      <span className="inline-flex items-center rounded-full border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                        {tpl.atsScore}
                      </span>
                    </div>
                    <div className="line-clamp-1 text-xs font-semibold text-foreground">
                      {tpl.name}
                    </div>
                    <div className="line-clamp-1 text-[11px] text-muted-foreground">
                      {tpl.bestFor}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Center Preview: Interactive Zoom Container */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-slate-100 p-4 sm:p-8 dark:bg-zinc-900">
            <div
              className="mx-auto w-full max-w-[780px]"
              style={{
                transform: zoom === 1 ? undefined : `scale(${zoom})`,
                transformOrigin: "top center",
              }}
            >
              <WhitePdfPaperSheet
                blocks={templateBlocks}
                template={activeTemplate}
                docKind="resume"
              />
            </div>
          </div>
        </div>
      </div>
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
  originalDiffText: string;
  clickableLinks: { label: string; url: string }[];
  copiedKey: string | null;
  savedApplied: boolean;
  activeExportLabel: string;
  onBackToForm: () => void;
  onCopy: () => void;
  onDownload: () => void;
  onSaveToApplied: () => void;
  onPrintPdf: () => void;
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
  originalDiffText,
  clickableLinks,
  copiedKey,
  savedApplied,
  activeExportLabel,
  onBackToForm,
  onCopy,
  onDownload,
  onSaveToApplied,
  onPrintPdf,
}: CreateResultsPaneProps) {
  const sheetTemplate = selectedTemplate;
  const canExportDocument = Boolean(result);
  const diffSummary = React.useMemo(
    () =>
      computeLineDiff(
        originalDiffText,
        result?.tailored_resume ?? ""
      ),
    [originalDiffText, result?.tailored_resume]
  );

  return (
    <section
      className={`${STUDIO_PANEL_CLASS} mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-3.5 p-5 sm:p-6`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.07] pb-3 dark:border-white/[0.08]">
        <Button
          type="button"
          variant="ghost"
          onClick={onBackToForm}
          className={GLASS_PILL_BUTTON_CLASS}
        >
          <ArrowLeft className="size-3.5" />
          <span>Back to Edit Form</span>
        </Button>

        <div className="flex flex-wrap items-center gap-1.5">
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
          <Button
            type="button"
            onClick={onPrintPdf}
            className={`${PRIMARY_PILL_CTA_CLASS} h-8 px-3.5 text-xs`}
          >
            <Printer className="size-3.5" />
            <span>Print / Save PDF</span>
          </Button>
        </div>
      </div>

      {/* Tabs */}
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
              value="changes"
              className="rounded-full px-3 text-xs font-medium"
            >
              What Changed
            </TabsTrigger>
            <TabsTrigger
              value="extracted"
              className="rounded-full px-3 text-xs font-medium"
            >
              Extracted Text
            </TabsTrigger>
          </TabsList>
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
              <div className="max-h-[680px] overflow-y-auto rounded-xl border border-black/[0.08] bg-zinc-200/80 p-2 sm:p-3 dark:border-white/[0.08] dark:bg-zinc-950/75">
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
              <div className="max-h-[680px] overflow-y-auto rounded-xl border border-black/[0.08] bg-zinc-200/80 p-2 sm:p-3 dark:border-white/[0.08] dark:bg-zinc-950/75">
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

        {/* Tab 4: What Changed */}
        <TabsContent value="changes" className="mt-3 space-y-3">
          {!result ? (
            <div className={`${COMPACT_INNER_CARD_CLASS} p-6 text-center`}>
              <p className="text-sm text-muted-foreground">
                Generate a tailored resume to inspect keyword emphasis, preserved links, and line-by-line changes.
              </p>
            </div>
          ) : (
            <>
              <div className="grid gap-3 md:grid-cols-2">
                {/* Matched Keywords & Skills Emphasized */}
                <div className={`${COMPACT_INNER_CARD_CLASS} space-y-2.5 p-4`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      Matched Keywords &amp; Skills Emphasized ({result.matched_skills.length})
                    </div>
                    <Badge
                      variant="outline"
                      className="rounded-full border-emerald-500/25 bg-emerald-500/10 px-2 py-0 text-[10px] text-emerald-700 dark:text-emerald-300"
                    >
                      {selectedTemplate.name}
                    </Badge>
                  </div>
                  {result.matched_skills.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Add a target job description to highlight matched JD keywords.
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
                </div>

                {/* Clickable Links Preserved / Injected */}
                <div className={`${COMPACT_INNER_CARD_CLASS} space-y-2.5 p-4`}>
                  <div className="text-xs font-semibold text-foreground">
                    Clickable Links Preserved / Injected ({clickableLinks.length})
                  </div>
                  {clickableLinks.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No profile or project URLs detected yet. Add URLs in Profile Links to keep them clickable in exported PDFs.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {clickableLinks.map((item) => (
                        <a
                          key={item.url}
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-sky-500/25 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-medium text-sky-700 transition-colors hover:bg-sky-500/20 dark:text-sky-300"
                        >
                          <Link2 className="size-3 shrink-0" />
                          <span className="truncate">
                            {item.label}:{" "}
                            {item.url.replace(/^https?:\/\/(?:www\.)?/i, "")}
                          </span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Original vs Tailored Diff */}
              <div className={`${COMPACT_INNER_CARD_CLASS} overflow-hidden`}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.07] px-4 py-2.5 dark:border-white/[0.08]">
                  <div className="text-xs font-semibold text-foreground">
                    Original vs Tailored Diff
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium tabular-nums">
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
                      +{diffSummary.addedCount} added / rewritten
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/25 bg-rose-500/10 px-2 py-0.5 text-rose-700 dark:text-rose-300">
                      -{diffSummary.removedCount} removed / replaced
                    </span>
                  </div>
                </div>
                {!originalDiffText.trim() && (
                  <div className="border-b border-black/[0.06] bg-black/[0.02] px-4 py-2 text-[11px] text-muted-foreground dark:border-white/[0.06] dark:bg-white/[0.02]">
                    No prior resume text was provided, so all tailored lines below are shown as newly generated.
                  </div>
                )}
                <div className="max-h-[520px] overflow-auto font-mono text-xs leading-relaxed">
                  {diffSummary.lines.map((line, idx) => {
                    if (!line.text.trim()) {
                      return <div key={idx} className="h-2" />;
                    }
                    if (line.type === "added") {
                      return (
                        <div
                          key={idx}
                          className="flex gap-2.5 border-l-2 border-emerald-500 bg-emerald-500/10 px-3 py-1 text-emerald-950 dark:bg-emerald-500/15 dark:text-emerald-200"
                        >
                          <span className="w-3 shrink-0 select-none font-bold text-emerald-600 dark:text-emerald-400">
                            +
                          </span>
                          <span className="min-w-0 whitespace-pre-wrap break-words">
                            {line.text}
                          </span>
                        </div>
                      );
                    }
                    if (line.type === "removed") {
                      return (
                        <div
                          key={idx}
                          className="flex gap-2.5 border-l-2 border-rose-400/70 bg-rose-500/10 px-3 py-1 text-rose-800/80 line-through dark:bg-rose-500/15 dark:text-rose-300/80"
                        >
                          <span className="w-3 shrink-0 select-none font-bold text-rose-500 dark:text-rose-400">
                            -
                          </span>
                          <span className="min-w-0 whitespace-pre-wrap break-words">
                            {line.text}
                          </span>
                        </div>
                      );
                    }
                    return (
                      <div
                        key={idx}
                        className="flex gap-2.5 border-l-2 border-transparent px-3 py-1 text-muted-foreground"
                      >
                        <span className="w-3 shrink-0 select-none opacity-40">
                          {" "}
                        </span>
                        <span className="min-w-0 whitespace-pre-wrap break-words">
                          {line.text}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </TabsContent>

        {/* Tab 5: Extracted Text */}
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
  linkedinUrl,
  githubUrl,
  portfolioUrl,
  extraLinks = [],
  summary,
  skills,
  experience,
  experienceLinks = [],
  projects,
  projectLinks = [],
  education,
  customSections = [],
  sectionOrder = DEFAULT_SECTION_ORDER,
  template,
}: {
  buildMode: "old-resume" | "scratch";
  oldResumeText: string;
  fullName: string;
  email: string;
  phone: string;
  location: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  extraLinks?: ExtraProfileLink[];
  summary: string;
  skills: string;
  experience: string;
  experienceLinks?: ExtraProfileLink[];
  projects: string;
  projectLinks?: ExtraProfileLink[];
  education: string;
  customSections?: CustomResumeSection[];
  sectionOrder?: string[];
  template: ResumeTemplate;
}): { text: string; isUserDraft: boolean } {
  const validExtraLinks = extraLinks.filter((l) => l.url.trim());
  const validExperienceLinks = experienceLinks.filter((l) => l.url.trim());
  const validProjectLinks = projectLinks.filter((l) => l.url.trim());
  const validCustomSections = customSections.filter(
    (s) => s.title.trim() || s.content.trim()
  );

  if (buildMode === "old-resume") {
    const cleaned = oldResumeText.trim();
    const enhancementLines: string[] = [];

    if (experience.trim() || validExperienceLinks.length > 0) {
      enhancementLines.push(
        experience.trim() ? "ADDITIONAL EXPERIENCE" : "COMPANY LINKS"
      );
      if (experience.trim()) {
        enhancementLines.push(experience.trim());
      }
      for (const link of validExperienceLinks) {
        enhancementLines.push(
          `- ${formatMarkdownLink(link.label.trim() || "Link", link.url)}`
        );
      }
    }

    if (projects.trim() || validProjectLinks.length > 0) {
      enhancementLines.push("KEY PROJECTS");
      if (projects.trim()) {
        enhancementLines.push(projects.trim());
      }
      for (const link of validProjectLinks) {
        enhancementLines.push(
          `- ${formatMarkdownLink(link.label.trim() || "Link", link.url)}`
        );
      }
    }

    for (const section of validCustomSections) {
      const heading = (section.title.trim() || "CUSTOM SECTION").toUpperCase();
      if (section.content.trim()) {
        enhancementLines.push(heading, section.content.trim());
      } else {
        enhancementLines.push(heading);
      }
    }

    if (cleaned) {
      const withProfileLinks = appendMissingProfileLinksToResume(cleaned, {
        linkedinUrl,
        githubUrl,
        portfolioUrl,
        extraLinks,
      });
      return {
        text:
          enhancementLines.length > 0
            ? `${withProfileLinks}\n${enhancementLines.join("\n")}`
            : withProfileLinks,
        isUserDraft: true,
      };
    }

    if (enhancementLines.length > 0) {
      return {
        text: enhancementLines.join("\n"),
        isUserDraft: true,
      };
    }

    return { text: template.previewSkeleton.join("\n"), isUserDraft: false };
  }

  const hasScratchData = Boolean(
    fullName.trim() ||
      summary.trim() ||
      skills.trim() ||
      experience.trim() ||
      validExperienceLinks.length > 0 ||
      projects.trim() ||
      validProjectLinks.length > 0 ||
      education.trim() ||
      linkedinUrl.trim() ||
      githubUrl.trim() ||
      portfolioUrl.trim() ||
      validExtraLinks.length > 0 ||
      validCustomSections.length > 0
  );
  if (!hasScratchData) {
    return { text: template.previewSkeleton.join("\n"), isUserDraft: false };
  }

  const lines: string[] = [];
  lines.push((fullName.trim() || "YOUR FULL NAME").toUpperCase());
  const contactParts = [
    location.trim(),
    email.trim(),
    phone.trim(),
    linkedinUrl.trim() ? formatMarkdownLink("LinkedIn", linkedinUrl) : "",
    githubUrl.trim() ? formatMarkdownLink("GitHub", githubUrl) : "",
    portfolioUrl.trim() ? formatMarkdownLink("Portfolio", portfolioUrl) : "",
    ...validExtraLinks.map((l) =>
      formatMarkdownLink(l.label.trim() || "Link", l.url)
    ),
  ].filter(Boolean);
  lines.push(
    contactParts.length > 0
      ? contactParts.join(" | ")
      : "City, Country | email@example.com"
  );

  const renderedCustomIds = new Set<string>();
  const appendSectionByKey = (key: string) => {
    if (key === "summary") {
      if (summary.trim()) {
        lines.push("PROFESSIONAL SUMMARY", summary.trim());
      }
      return;
    }
    if (key === "skills") {
      if (skills.trim()) {
        lines.push("CORE COMPETENCIES", skills.trim());
      }
      return;
    }
    if (key === "experience") {
      if (experience.trim() || validExperienceLinks.length > 0) {
        lines.push("EXPERIENCE");
        if (experience.trim()) {
          lines.push(experience.trim());
        }
        for (const link of validExperienceLinks) {
          lines.push(
            `- ${formatMarkdownLink(link.label.trim() || "Link", link.url)}`
          );
        }
      }
      return;
    }
    if (key === "projects") {
      if (projects.trim() || validProjectLinks.length > 0) {
        lines.push("KEY PROJECTS");
        if (projects.trim()) {
          lines.push(projects.trim());
        }
        for (const link of validProjectLinks) {
          lines.push(
            `- ${formatMarkdownLink(link.label.trim() || "Link", link.url)}`
          );
        }
      }
      return;
    }
    if (key === "education") {
      if (education.trim()) {
        lines.push("EDUCATION", education.trim());
      }
      return;
    }
    if (key.startsWith("custom:")) {
      const id = key.slice("custom:".length);
      const section = validCustomSections.find((s) => s.id === id);
      if (!section) return;
      renderedCustomIds.add(section.id);
      const heading = (section.title.trim() || "CUSTOM SECTION").toUpperCase();
      if (section.content.trim()) {
        lines.push(heading, section.content.trim());
      } else {
        lines.push(heading);
      }
    }
  };

  for (const key of sectionOrder) {
    appendSectionByKey(key);
  }
  for (const section of validCustomSections) {
    if (!renderedCustomIds.has(section.id)) {
      const heading = (section.title.trim() || "CUSTOM SECTION").toUpperCase();
      if (section.content.trim()) {
        lines.push(heading, section.content.trim());
      } else {
        lines.push(heading);
      }
    }
  }

  return { text: lines.join("\n"), isUserDraft: true };
}

function formatDraftCoverLetterHighlight(raw: string, maxLength = 200): string {
  const normalized = raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-•*]\s*/, "").trim())
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized) return "";
  if (normalized.length <= maxLength) return normalized;
  const truncated = normalized.slice(0, maxLength);
  const lastSpace = truncated.lastIndexOf(" ");
  const cleanCut = lastSpace > maxLength * 0.6 ? truncated.slice(0, lastSpace) : truncated;
  return `${cleanCut.replace(/[,;:\-]+$/, "")}...`;
}

function buildDraftCoverLetterBodyParagraph({
  roleLabel,
  companyLabel,
  summary,
  skills,
  experience,
  oldResumeText,
}: {
  roleLabel: string;
  companyLabel: string;
  summary: string;
  skills: string;
  experience: string;
  oldResumeText: string;
}): string {
  const topSkills = skills
    .split(/[,;\n•|]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 5);
  const summaryHighlight = formatDraftCoverLetterHighlight(summary, 220);

  if (summaryHighlight && topSkills.length > 0) {
    const punctuatedSummary = /[.!?]$/.test(summaryHighlight)
      ? summaryHighlight
      : `${summaryHighlight}.`;
    return `${punctuatedSummary} In particular, my experience with ${topSkills.join(", ")} aligns closely with the ${roleLabel} role at ${companyLabel}.`;
  }

  if (summaryHighlight) {
    const punctuatedSummary = /[.!?]$/.test(summaryHighlight)
      ? summaryHighlight
      : `${summaryHighlight}.`;
    return `${punctuatedSummary} I would welcome the opportunity to bring this background to ${companyLabel} as a ${roleLabel}.`;
  }

  if (topSkills.length > 0) {
    return `My background includes hands-on experience with ${topSkills.join(", ")}, and I am eager to apply these strengths to deliver high-impact work for ${companyLabel} in the ${roleLabel} role.`;
  }

  const experienceHighlight = formatDraftCoverLetterHighlight(experience, 160);
  if (experienceHighlight) {
    return `Drawing on my background in ${experienceHighlight}, I am confident in my ability to ramp up quickly, collaborate across teams, and contribute meaningfully at ${companyLabel}.`;
  }

  if (oldResumeText.trim()) {
    return `Grounded in the experience outlined in my resume, I am confident in my ability to collaborate across teams, solve complex problems, and contribute meaningfully to ${companyLabel} as a ${roleLabel}.`;
  }

  return `I bring a strong track record of cross-functional collaboration, thoughtful problem-solving, and reliable execution, and I would welcome the opportunity to contribute to ${companyLabel}'s continued success.`;
}

function buildDraftCoverLetterText({
  fullName,
  email,
  linkedinUrl,
  githubUrl,
  portfolioUrl,
  jobTitle,
  company,
  tone,
  includeCoverLetter,
  summary = "",
  skills = "",
  experience = "",
  oldResumeText = "",
}: {
  fullName: string;
  email: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  jobTitle: string;
  company: string;
  tone: ToneOption;
  includeCoverLetter: boolean;
  summary?: string;
  skills?: string;
  experience?: string;
  oldResumeText?: string;
}): string {
  const roleLabel = jobTitle.trim() || "Target Role";
  const companyLabel = company.trim() || "Hiring Team";
  const signer = fullName.trim() || "Candidate Name";
  const footerContact = [
    email.trim(),
    linkedinUrl.trim(),
    githubUrl.trim(),
    portfolioUrl.trim(),
  ]
    .filter(Boolean)
    .join(" | ");

  if (!includeCoverLetter) {
    return [
      `Cover Letter Mode: Resume Focus`,
      "",
      `Toggle "Include Cover Letter" on the left if you want a full ${tone.toLowerCase()} cover letter generated alongside your tailored ${roleLabel} resume for ${companyLabel}.`,
    ].join("\n");
  }

  const secondParagraph = buildDraftCoverLetterBodyParagraph({
    roleLabel,
    companyLabel,
    summary,
    skills,
    experience,
    oldResumeText,
  });

  const lines = [
    `Dear Hiring Manager at ${companyLabel},`,
    "",
    `I am writing to express my interest in the ${roleLabel} opportunity at ${companyLabel}. With hands-on experience delivering measurable product and engineering outcomes, I would be excited to bring a ${tone.toLowerCase()} focus on execution and ownership to your team.`,
    "",
    secondParagraph,
    "",
    "Sincerely,",
    signer,
  ];
  if (footerContact) {
    lines.push(footerContact);
  }
  return lines.join("\n");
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
    removeDocument,
    selectedJob,
    workspaceDraft,
    setWorkspaceDraft,
    addRunToHistory,
    saveToApplied,
  } = useJobPilot();

  const resolveStudioViewFromParam = (param: string | null): StudioView => {
    if (param === "templates") return "templates";
    if (param === "cover" || param === "cover-letter") return "cover";
    return "create";
  };

  const [studioView, setStudioView] = React.useState<StudioView>(() =>
    resolveStudioViewFromParam(modeParam)
  );
  const [prevModeParam, setPrevModeParam] = React.useState(modeParam);
  if (modeParam !== prevModeParam) {
    setPrevModeParam(modeParam);
    setStudioView(resolveStudioViewFromParam(modeParam));
  }

  const [isPreviewOpen, setIsPreviewOpen] = React.useState(false);
  const [isTemplateGalleryOpen, setIsTemplateGalleryOpen] =
    React.useState(false);
  const [previewKind, setPreviewKind] = React.useState<"resume" | "cover">(
    "resume"
  );
  const [showResultsView, setShowResultsView] = React.useState(false);
  const [showCoverResult, setShowCoverResult] = React.useState(false);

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
  const [pdfLinksStatus, setPdfLinksStatus] =
    React.useState<PdfLinksStatus>("idle");
  const [pdfLinksCount, setPdfLinksCount] = React.useState(0);
  const pdfLinksReqIdRef = React.useRef(0);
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
  const [experienceLinks, setExperienceLinks] = React.useState<
    ExtraProfileLink[]
  >([]);
  const [projects, setProjects] = React.useState("");
  const [projectLinks, setProjectLinks] = React.useState<ExtraProfileLink[]>(
    []
  );
  const [education, setEducation] = React.useState("");
  const [customSections, setCustomSections] = React.useState<
    CustomResumeSection[]
  >([]);
  const [sectionOrder, setSectionOrder] = React.useState<string[]>(
    DEFAULT_SECTION_ORDER
  );

  // Profile links (persisted in localStorage + auto-extracted from resume text)
  const [linkedinUrl, setLinkedinUrl] = React.useState("");
  const [githubUrl, setGithubUrl] = React.useState("");
  const [portfolioUrl, setPortfolioUrl] = React.useState("");
  const [extraLinks, setExtraLinks] = React.useState<ExtraProfileLink[]>([]);
  const [linksHydrated, setLinksHydrated] = React.useState(false);

  const [isBuilding, setIsBuilding] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<BuilderResult | null>(null);
  const [resultTab, setResultTab] = React.useState<ResultTab>("resume");
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [savedApplied, setSavedApplied] = React.useState(false);

  // Hydrate persistent profile links from localStorage after mount
  React.useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const raw = window.localStorage.getItem(PROFILE_LINKS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<ProfileLinks>;
          if (typeof parsed.linkedinUrl === "string" && parsed.linkedinUrl.trim()) {
            setLinkedinUrl((prev) => prev || parsed.linkedinUrl!.trim());
          }
          if (typeof parsed.githubUrl === "string" && parsed.githubUrl.trim()) {
            setGithubUrl((prev) => prev || parsed.githubUrl!.trim());
          }
          if (typeof parsed.portfolioUrl === "string" && parsed.portfolioUrl.trim()) {
            setPortfolioUrl((prev) => prev || parsed.portfolioUrl!.trim());
          }
          if (Array.isArray(parsed.extraLinks)) {
            const sanitized = parsed.extraLinks
              .filter(
                (item): item is ExtraProfileLink =>
                  Boolean(item) &&
                  typeof item.label === "string" &&
                  typeof item.url === "string"
              )
              .map((item) => ({
                id:
                  typeof item.id === "string" && item.id
                    ? item.id
                    : `link-${crypto.randomUUID()}`,
                label: item.label,
                url: item.url,
              }));
            if (sanitized.length > 0) {
              setExtraLinks((prev) => (prev.length > 0 ? prev : sanitized));
            }
          }
        }
      } catch {
        // Ignore malformed localStorage data
      } finally {
        setLinksHydrated(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist profile links whenever updated
  React.useEffect(() => {
    if (!linksHydrated || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        PROFILE_LINKS_STORAGE_KEY,
        JSON.stringify({
          linkedinUrl: linkedinUrl.trim(),
          githubUrl: githubUrl.trim(),
          portfolioUrl: portfolioUrl.trim(),
          extraLinks: extraLinks.map((item) => ({
            id: item.id,
            label: item.label.trim(),
            url: item.url.trim(),
          })),
        })
      );
    } catch {
      // Ignore storage quota issues
    }
  }, [linksHydrated, linkedinUrl, githubUrl, portfolioUrl, extraLinks]);

  const handleAddExtraLink = React.useCallback(() => {
    setExtraLinks((prev) => [
      ...prev,
      { id: `link-${crypto.randomUUID()}`, label: "", url: "" },
    ]);
  }, []);

  const handleUpdateExtraLink = React.useCallback(
    (id: string, field: "label" | "url", value: string) => {
      setExtraLinks((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, [field]: value } : item
        )
      );
    },
    []
  );

  const handleRemoveExtraLink = React.useCallback((id: string) => {
    setExtraLinks((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const profileLinksRef = React.useRef({
    linkedinUrl,
    githubUrl,
    portfolioUrl,
    extraLinks,
  });
  React.useEffect(() => {
    profileLinksRef.current = {
      linkedinUrl,
      githubUrl,
      portfolioUrl,
      extraLinks,
    };
  }, [linkedinUrl, githubUrl, portfolioUrl, extraLinks]);

  const mergeExtractedUrlsIntoProfileLinks = React.useCallback(
    (urls: string[]) => {
      if (!Array.isArray(urls) || urls.length === 0) return;
      const merged = mergeExtractedUrlsIntoProfile(
        urls,
        profileLinksRef.current
      );
      if (merged.linkedinUrl !== profileLinksRef.current.linkedinUrl) {
        setLinkedinUrl(merged.linkedinUrl);
      }
      if (merged.githubUrl !== profileLinksRef.current.githubUrl) {
        setGithubUrl(merged.githubUrl);
      }
      if (merged.portfolioUrl !== profileLinksRef.current.portfolioUrl) {
        setPortfolioUrl(merged.portfolioUrl);
      }
      if (
        merged.extraLinks.length !== profileLinksRef.current.extraLinks.length
      ) {
        setExtraLinks(merged.extraLinks);
      }
    },
    []
  );

  const handleOldResumeFileChange = React.useCallback(
    async (file: File | null) => {
      setOldResumeFile(file);
      const reqId = (pdfLinksReqIdRef.current += 1);

      const isPdf =
        Boolean(file) &&
        (file?.type === "application/pdf" ||
          file?.name.toLowerCase().endsWith(".pdf"));

      if (!file || !isPdf) {
        setPdfLinksStatus("idle");
        setPdfLinksCount(0);
        return;
      }

      setPdfLinksStatus("loading");
      setPdfLinksCount(0);
      try {
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch("/api/pdf-links", {
          method: "POST",
          body: formData,
        });
        if (reqId !== pdfLinksReqIdRef.current) return;
        if (!res.ok) {
          setPdfLinksStatus("error");
          return;
        }
        const data = (await res.json().catch(() => ({}))) as {
          links?: unknown;
        };
        if (reqId !== pdfLinksReqIdRef.current) return;
        const links = Array.isArray(data?.links)
          ? data.links.filter(
              (item): item is string =>
                typeof item === "string" && item.trim().length > 0
            )
          : [];
        if (links.length > 0) {
          mergeExtractedUrlsIntoProfileLinks(links);
        }
        setPdfLinksCount(links.length);
        setPdfLinksStatus("done");
      } catch {
        if (reqId === pdfLinksReqIdRef.current) {
          setPdfLinksStatus("error");
        }
      }
    },
    [mergeExtractedUrlsIntoProfileLinks]
  );

  const handleAddExperienceLink = React.useCallback(() => {
    setExperienceLinks((prev) => [
      ...prev,
      { id: `exp-link-${crypto.randomUUID()}`, label: "", url: "" },
    ]);
  }, []);

  const handleUpdateExperienceLink = React.useCallback(
    (id: string, field: "label" | "url", value: string) => {
      setExperienceLinks((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, [field]: value } : item
        )
      );
    },
    []
  );

  const handleRemoveExperienceLink = React.useCallback((id: string) => {
    setExperienceLinks((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleAddProjectLink = React.useCallback(() => {
    setProjectLinks((prev) => [
      ...prev,
      { id: `proj-link-${crypto.randomUUID()}`, label: "", url: "" },
    ]);
  }, []);

  const handleUpdateProjectLink = React.useCallback(
    (id: string, field: "label" | "url", value: string) => {
      setProjectLinks((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, [field]: value } : item
        )
      );
    },
    []
  );

  const handleRemoveProjectLink = React.useCallback((id: string) => {
    setProjectLinks((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleAddCustomSection = React.useCallback((presetTitle?: string) => {
    const newId = `sec-${crypto.randomUUID()}`;
    setCustomSections((prev) => [
      ...prev,
      {
        id: newId,
        title: presetTitle ?? "",
        content: "",
      },
    ]);
    setSectionOrder((prev) => [...prev, `custom:${newId}`]);
  }, []);

  const handleUpdateCustomSection = React.useCallback(
    (id: string, field: "title" | "content", value: string) => {
      setCustomSections((prev) =>
        prev.map((sec) =>
          sec.id === id ? { ...sec, [field]: value } : sec
        )
      );
    },
    []
  );

  const handleRemoveCustomSection = React.useCallback((id: string) => {
    setCustomSections((prev) => prev.filter((sec) => sec.id !== id));
    setSectionOrder((prev) => prev.filter((key) => key !== `custom:${id}`));
  }, []);

  // Auto-extract LinkedIn, GitHub, and website URLs when resume text changes
  const extractionSource = [
    oldResumeText,
    result?.extracted_resume_text || "",
  ]
    .filter(Boolean)
    .join("\n");
  const [prevExtractionSource, setPrevExtractionSource] = React.useState("");
  if (linksHydrated && extractionSource !== prevExtractionSource) {
    setPrevExtractionSource(extractionSource);
    const extracted = extractProfileLinksFromText(extractionSource);
    if (extracted.linkedinUrl && !linkedinUrl.trim()) {
      setLinkedinUrl(extracted.linkedinUrl);
    }
    if (extracted.githubUrl && !githubUrl.trim()) {
      setGithubUrl(extracted.githubUrl);
    }
    if (extracted.portfolioUrl && !portfolioUrl.trim()) {
      setPortfolioUrl(extracted.portfolioUrl);
    }
  }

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

  const handleSelectBuildResume = React.useCallback(() => {
    setStudioView("create");
    setResultTab("resume");
    if (modeParam) {
      router.replace("/resume-builder", { scroll: false });
    }
  }, [modeParam, router]);

  const handleSelectCoverLetter = React.useCallback(() => {
    setStudioView("cover");
    setIncludeCoverLetter(true);
    setResultTab("cover");
    if (modeParam !== "cover") {
      router.replace("/resume-builder?mode=cover", { scroll: false });
    }
  }, [modeParam, router]);

  const handleSelectTemplates = React.useCallback(() => {
    setStudioView("templates");
    if (modeParam !== "templates") {
      router.replace("/resume-builder?mode=templates", { scroll: false });
    }
  }, [modeParam, router]);

  const handleUseSelectedTemplate = React.useCallback(() => {
    setStudioView("create");
    setShowResultsView(false);
    if (modeParam) {
      router.replace("/resume-builder", { scroll: false });
    }
  }, [modeParam, router]);

  const handleOpenPreview = React.useCallback(
    (kind?: "resume" | "cover") => {
      setPreviewKind(kind ?? (studioView === "cover" ? "cover" : "resume"));
      setIsPreviewOpen(true);
    },
    [studioView]
  );

  const handleClosePreview = React.useCallback(() => {
    setIsPreviewOpen(false);
  }, []);

  const handleProviderChange = React.useCallback((next: ProviderId) => {
    setProvider(next);
    setModelId(getDefaultModelForProvider(next));
  }, []);

  const handleToggleIncludeCoverLetter = React.useCallback(() => {
    setIncludeCoverLetter((prev) => !prev);
  }, []);

  const handleDismissError = React.useCallback(() => {
    setErrorMsg(null);
  }, []);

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
    } else if (!fullName.trim() || (!experience.trim() && !projects.trim())) {
      setErrorMsg(
        "Enter at least your full name and either experience or project details."
      );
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

    const trimmedLinkedin = linkedinUrl.trim();
    const trimmedGithub = githubUrl.trim();
    const trimmedPortfolio = portfolioUrl.trim();
    const validExtraLinks = extraLinks
      .map((item) => ({
        label: item.label.trim(),
        url: item.url.trim(),
      }))
      .filter((item) => Boolean(item.url));
    const validExperienceLinks = experienceLinks
      .map((item) => ({
        name: item.label.trim(),
        url: item.url.trim(),
      }))
      .filter((item) => Boolean(item.url));
    const validProjectLinks = projectLinks
      .map((item) => ({
        name: item.label.trim(),
        url: item.url.trim(),
      }))
      .filter((item) => Boolean(item.url));
    const validCustomSections = customSections
      .map((section) => ({
        id: section.id,
        title: section.title.trim(),
        content: section.content.trim(),
      }))
      .filter((section) => Boolean(section.title || section.content));
    const resolvedSectionOrder = sectionOrder
      .filter((key) => {
        if (!key.startsWith("custom:")) return true;
        const id = key.slice("custom:".length);
        return validCustomSections.some((s) => s.id === id);
      })
      .map((key) => getSectionLabel(key, validCustomSections));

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
        if (trimmedLinkedin) {
          formData.append("linkedinUrl", trimmedLinkedin);
          formData.append("linkedin", trimmedLinkedin);
        }
        if (trimmedGithub) {
          formData.append("githubUrl", trimmedGithub);
          formData.append("github", trimmedGithub);
        }
        if (trimmedPortfolio) {
          formData.append("portfolioUrl", trimmedPortfolio);
          formData.append("portfolio", trimmedPortfolio);
        }
        if (
          fullName.trim() ||
          email.trim() ||
          phone.trim() ||
          location.trim() ||
          trimmedLinkedin ||
          trimmedGithub ||
          trimmedPortfolio ||
          validExtraLinks.length > 0 ||
          experience.trim() ||
          projects.trim() ||
          validExperienceLinks.length > 0 ||
          validProjectLinks.length > 0 ||
          validCustomSections.length > 0 ||
          resolvedSectionOrder.length > 0
        ) {
          formData.append(
            "candidate",
            JSON.stringify({
              fullName: fullName.trim() || undefined,
              email: email.trim() || undefined,
              phone: phone.trim() || undefined,
              location: location.trim() || undefined,
              linkedin: trimmedLinkedin || undefined,
              github: trimmedGithub || undefined,
              portfolio: trimmedPortfolio || undefined,
              extraLinks:
                validExtraLinks.length > 0 ? validExtraLinks : undefined,
              experience: experience.trim() || undefined,
              experienceLinks:
                validExperienceLinks.length > 0
                  ? validExperienceLinks
                  : undefined,
              projects: projects.trim() || undefined,
              projectLinks:
                validProjectLinks.length > 0 ? validProjectLinks : undefined,
              customSections:
                validCustomSections.length > 0
                  ? validCustomSections
                  : undefined,
              sectionOrder:
                resolvedSectionOrder.length > 0
                  ? resolvedSectionOrder
                  : undefined,
            })
          );
        }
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
            linkedin: trimmedLinkedin,
            github: trimmedGithub,
            portfolio: trimmedPortfolio,
            linkedinUrl: trimmedLinkedin,
            githubUrl: trimmedGithub,
            portfolioUrl: trimmedPortfolio,
            candidate: {
              fullName,
              email,
              phone,
              location,
              linkedin: trimmedLinkedin,
              github: trimmedGithub,
              portfolio: trimmedPortfolio,
              extraLinks: validExtraLinks,
              summary,
              skills,
              experience,
              experienceLinks: validExperienceLinks,
              projects,
              projectLinks: validProjectLinks,
              education,
              customSections: validCustomSections,
              sectionOrder: resolvedSectionOrder,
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
      if (
        Array.isArray(typedResult.extracted_links) &&
        typedResult.extracted_links.length > 0
      ) {
        mergeExtractedUrlsIntoProfileLinks(typedResult.extracted_links);
      }
      setResult(typedResult);
      setResultTab("resume");
      setShowResultsView(true);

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

  const handleBuildCoverLetter = async (e: React.FormEvent) => {
    e.preventDefault();
    const backgroundSource = oldResumeText.trim() || experience.trim();
    if (!backgroundSource) {
      setErrorMsg(
        "Paste your background / resume highlights or select a Saved Doc to generate a tailored cover letter."
      );
      return;
    }

    setErrorMsg(null);
    setSavedApplied(false);
    setIsBuilding(true);
    setResultTab("cover");

    const trimmedLinkedin = linkedinUrl.trim();
    const trimmedGithub = githubUrl.trim();
    const trimmedPortfolio = portfolioUrl.trim();

    try {
      const formData = new FormData();
      formData.append("provider", provider);
      formData.append("model", modelId);
      formData.append("mode", "old-resume");
      formData.append("jobTitle", jobTitle);
      formData.append("company", company);
      formData.append("jobDescription", jobDescription);
      formData.append("tone", tone);
      formData.append(
        "upgradeNotes",
        "Focus on crafting a compelling, tailored cover letter in the requested tone."
      );
      formData.append("templateId", selectedTemplate.id);
      formData.append("templateRules", selectedTemplate.formattingRules);
      formData.append("templateGuidance", selectedTemplate.formattingRules);
      formData.append("oldResumeText", backgroundSource);
      if (trimmedLinkedin) {
        formData.append("linkedinUrl", trimmedLinkedin);
        formData.append("linkedin", trimmedLinkedin);
      }
      if (trimmedGithub) {
        formData.append("githubUrl", trimmedGithub);
        formData.append("github", trimmedGithub);
      }
      if (trimmedPortfolio) {
        formData.append("portfolioUrl", trimmedPortfolio);
        formData.append("portfolio", trimmedPortfolio);
      }
      if (trimmedLinkedin || trimmedGithub || trimmedPortfolio || fullName.trim()) {
        formData.append(
          "candidate",
          JSON.stringify({
            fullName: fullName.trim() || undefined,
            email: email.trim() || undefined,
            phone: phone.trim() || undefined,
            location: location.trim() || undefined,
            linkedin: trimmedLinkedin || undefined,
            github: trimmedGithub || undefined,
            portfolio: trimmedPortfolio || undefined,
          })
        );
      }

      const res = await fetch("/api/ai/create-resume", {
        method: "POST",
        body: formData,
      });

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
      setResultTab("cover");
      setShowCoverResult(true);

      setWorkspaceDraft((prev) => ({
        ...prev,
        role: jobTitle,
        company,
        provider,
        geminiModel: modelId,
        jobDescription,
      }));

      addRunToHistory({
        role: jobTitle || "Cover Letter",
        company: company || "Target Company",
        provider,
        gemini_model: data.model_used,
        resume_text: data.tailored_resume,
        job_description: jobDescription || "Cover Letter Studio Session",
        messages: [
          {
            role: "user",
            content: `Created ${tone.toLowerCase()} cover letter for ${jobTitle || "target role"}`,
            timestamp: "Just now",
          },
          {
            role: "assistant",
            content: `Generated tailored cover letter (${data.job_match_score}/100 job match).`,
            timestamp: "Just now",
          },
        ],
        result: {
          provider_used: data.model_used,
          reply: `Generated ${tone.toLowerCase()} cover letter for ${jobTitle || "target role"}.`,
          fit_verdict: data.fit_verdict,
          fit_reasoning: `Cover Letter Studio · Tone: ${tone} · Job Match: ${data.job_match_score}/100.`,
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
          : "Failed to generate cover letter. Check your connection or try another AI provider."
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
    linkedinUrl,
    githubUrl,
    portfolioUrl,
    extraLinks,
    summary,
    skills,
    experience,
    experienceLinks,
    projects,
    projectLinks,
    education,
    customSections,
    sectionOrder,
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
        email: draftState.email,
        linkedinUrl: draftState.linkedinUrl,
        githubUrl: draftState.githubUrl,
        portfolioUrl: draftState.portfolioUrl,
        jobTitle: draftState.jobTitle,
        company: draftState.company,
        tone: draftState.tone,
        includeCoverLetter: draftState.includeCoverLetter,
        summary: draftState.summary,
        skills: draftState.skills,
        experience: draftState.experience,
        oldResumeText: draftState.oldResumeText,
      }),
    [draftState]
  );

  const resolvedTailoredResume = React.useMemo(() => {
    if (!result) return "";
    return appendMissingProfileLinksToResume(result.tailored_resume, {
      linkedinUrl,
      githubUrl,
      portfolioUrl,
      extraLinks,
    });
  }, [result, linkedinUrl, githubUrl, portfolioUrl, extraLinks]);

  const resumeText = result ? resolvedTailoredResume : liveDraft.text;
  const coverText = result ? result.cover_letter : liveCoverDraft;

  const resumeBlocks = React.useMemo(
    () => parseResumeToBlocks(resumeText, "resume"),
    [resumeText]
  );

  const coverBlocks = React.useMemo(
    () => parseResumeToBlocks(coverText, "cover"),
    [coverText]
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
        text: result.extracted_resume_text || resolvedTailoredResume,
      };
    }
    return {
      label: "resume",
      filename: `ats-resume-${slug || "target"}.txt`,
      text: resolvedTailoredResume,
    };
  }, [result, resolvedTailoredResume, company, jobTitle, resultTab]);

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

  const handleCopyForKind = React.useCallback(
    async (kind: "resume" | "cover") => {
      const text =
        kind === "cover"
          ? result
            ? result.cover_letter
            : liveCoverDraft
          : result
            ? resolvedTailoredResume
            : liveDraft.text;
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        setCopiedKey(kind);
        setTimeout(() => setCopiedKey(null), 1600);
      } catch {
        setErrorMsg("Unable to copy to clipboard in this browser context.");
      }
    },
    [result, liveCoverDraft, resolvedTailoredResume, liveDraft.text]
  );

  const handleDownloadForKind = React.useCallback(
    (kind: "resume" | "cover") => {
      const text =
        kind === "cover"
          ? result
            ? result.cover_letter
            : liveCoverDraft
          : result
            ? resolvedTailoredResume
            : liveDraft.text;
      if (!text) return;
      const slug = (company || jobTitle || "document")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const filename =
        kind === "cover"
          ? `cover-letter-${slug || "target"}.txt`
          : `ats-resume-${slug || "target"}.txt`;
      const blob = new Blob([text], {
        type: "text/plain;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    },
    [result, liveCoverDraft, resolvedTailoredResume, liveDraft.text, company, jobTitle]
  );

  const openPrintableHtml = React.useCallback((html: string) => {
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
  }, []);

  const handlePrintTemplate = React.useCallback(
    (template: ResumeTemplate) => {
      const html = buildPrintableResumeHtml(
        template.previewSkeleton.join("\n"),
        "resume",
        `ATS-Template-${template.id}`,
        template
      );
      openPrintableHtml(html);
    },
    [openPrintableHtml]
  );

  const handlePrintAtsPdf = React.useCallback(
    (overrideKind?: "resume" | "cover") => {
      const isTemplatesView = studioView === "templates" && !overrideKind;
      const docKind: "resume" | "cover" =
        overrideKind ??
        (!isTemplatesView && (studioView === "cover" || resultTab === "cover")
          ? "cover"
          : "resume");
      const activeTemplate = isTemplatesView
        ? activeShowcaseTemplate
        : selectedTemplate;
      const content = isTemplatesView
        ? activeShowcaseTemplate.previewSkeleton.join("\n")
        : result
          ? docKind === "cover"
            ? result.cover_letter
            : resolvedTailoredResume
          : docKind === "cover"
            ? liveCoverDraft
            : liveDraft.text;
      const docTitle = isTemplatesView
        ? `ATS-Template-${activeShowcaseTemplate.id}`
        : `${docKind === "resume" ? "ATS-Resume" : "Cover-Letter"}-${(
            company ||
            jobTitle ||
            "JobPilot"
          ).replace(/\s+/g, "-")}`;
      const html = buildPrintableResumeHtml(
        content,
        docKind,
        docTitle,
        activeTemplate
      );

      openPrintableHtml(html);
    },
    [
      studioView,
      resultTab,
      activeShowcaseTemplate,
      selectedTemplate,
      result,
      resolvedTailoredResume,
      liveCoverDraft,
      liveDraft.text,
      company,
      jobTitle,
      openPrintableHtml,
    ]
  );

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
      tailored_resume: resolvedTailoredResume || result.tailored_resume,
      cover_letter: result.cover_letter,
      job_description: jobDescription,
    });
    setSavedApplied(true);
  }, [
    result,
    resolvedTailoredResume,
    saveToApplied,
    jobTitle,
    company,
    selectedJob,
    jobDescription,
  ]);

  const clickableLinks = React.useMemo(
    () =>
      collectClickableLinks(
        resolvedTailoredResume || liveDraft.text,
        {
          linkedinUrl,
          githubUrl,
          portfolioUrl,
          extraLinks,
        },
        [...experienceLinks, ...projectLinks]
      ),
    [
      resolvedTailoredResume,
      liveDraft.text,
      linkedinUrl,
      githubUrl,
      portfolioUrl,
      extraLinks,
      experienceLinks,
      projectLinks,
    ]
  );

  const originalDiffText =
    result?.extracted_resume_text?.trim() ||
    draftState.oldResumeText.trim() ||
    liveDraft.text.trim();

  const isBuildResumeActive = studioView === "create";
  const isCoverLetterActive = studioView === "cover";
  const isTemplatesActive = studioView === "templates";

  return (
    <div className="flex flex-col gap-3.5 animate-in fade-in duration-200 motion-reduce:animate-none">
      {/* Clean Single-Row Top Studio Bar */}
      <section
        aria-label="Resume Builder studio toolbar"
        className={`${STATIC_GLASS_TOOLBAR_CLASS} flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:px-5 lg:flex-nowrap`}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={isBuildResumeActive}
            onClick={handleSelectBuildResume}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap transition-colors duration-150 ${
              isBuildResumeActive
                ? "border-transparent bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-sm"
                : "border-black/[0.09] bg-white/65 text-muted-foreground hover:border-black/[0.18] hover:bg-white/90 hover:text-foreground dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:border-white/[0.20] dark:hover:bg-white/[0.08] dark:hover:text-foreground"
            }`}
          >
            <Sparkles className="size-3.5" />
            <span>Build Resume</span>
          </button>

          <button
            type="button"
            aria-pressed={isCoverLetterActive}
            onClick={handleSelectCoverLetter}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap transition-colors duration-150 ${
              isCoverLetterActive
                ? "border-transparent bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-sm"
                : "border-black/[0.09] bg-white/65 text-muted-foreground hover:border-black/[0.18] hover:bg-white/90 hover:text-foreground dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:border-white/[0.20] dark:hover:bg-white/[0.08] dark:hover:text-foreground"
            }`}
          >
            <FileText className="size-3.5" />
            <span>Create Cover Letter</span>
          </button>

          <button
            type="button"
            aria-pressed={isTemplatesActive}
            onClick={handleSelectTemplates}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap transition-colors duration-150 ${
              isTemplatesActive
                ? "border-transparent bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-sm"
                : "border-black/[0.09] bg-white/65 text-muted-foreground hover:border-black/[0.18] hover:bg-white/90 hover:text-foreground dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:border-white/[0.20] dark:hover:bg-white/[0.08] dark:hover:text-foreground"
            }`}
          >
            <LayoutTemplate className="size-3.5" />
            <span>ATS Templates ({RESUME_TEMPLATES.length})</span>
          </button>

          {(jobTitle || company) && (
            <span className="hidden max-w-[220px] truncate items-center rounded-full border border-black/[0.08] bg-white/60 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground 2xl:inline-flex dark:border-white/[0.10] dark:bg-white/[0.04]">
              {jobTitle || "Role"} {company ? `@ ${company}` : ""}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(studioView === "create" || studioView === "cover") && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => handleOpenPreview()}
              className={`${GLASS_PILL_BUTTON_CLASS} whitespace-nowrap`}
            >
              <Eye className="size-3.5" />
              <span>Live Preview</span>
            </Button>
          )}

          <Button
            size="sm"
            variant="ghost"
            nativeButton={false}
            render={<Link href="/ats-scanner" />}
            className={`${GLASS_PILL_BUTTON_CLASS} whitespace-nowrap`}
          >
            <ScanSearch className="size-3.5" />
            <span>ATS Scanner</span>
          </Button>

          <Button
            size="sm"
            variant="ghost"
            nativeButton={false}
            render={<Link href="/jobs" />}
            className={`${GLASS_PILL_BUTTON_CLASS} whitespace-nowrap`}
          >
            <ArrowLeft className="size-3.5" />
            <span>Back to Jobs</span>
          </Button>
        </div>
      </section>

      <div
        key={studioView}
        className="animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none"
      >
        {studioView === "templates" ? (
          <TemplateShowcaseView
            selectedTemplate={activeShowcaseTemplate}
            filteredTemplates={filteredTemplates}
            templateCategory={templateCategory}
            activeIndex={activeIndex}
            swipeDirection={swipeDirection}
            onCategoryChange={handleCategoryChange}
            onSelectTemplateIndex={handleSelectTemplateIndex}
            onStepTemplate={stepTemplate}
            onUseTemplate={handleUseSelectedTemplate}
            onPrintPdf={() => handlePrintAtsPdf()}
          />
        ) : studioView === "cover" ? (
          <CoverLetterStudioView
            jobTitle={jobTitle}
            onJobTitleChange={setJobTitle}
            company={company}
            onCompanyChange={setCompany}
            tone={tone}
            onToneChange={setTone}
            backgroundText={oldResumeText}
            onBackgroundTextChange={setOldResumeText}
            documents={documents}
            jobDescription={jobDescription}
            onJobDescriptionChange={setJobDescription}
            provider={provider}
            onProviderChange={handleProviderChange}
            modelId={modelId}
            onModelIdChange={setModelId}
            errorMsg={errorMsg}
            onDismissError={handleDismissError}
            isBuilding={isBuilding}
            result={result}
            showCoverResult={showCoverResult}
            onBackToCoverForm={() => setShowCoverResult(false)}
            onViewLastCoverResult={() => setShowCoverResult(true)}
            selectedTemplate={selectedTemplate}
            coverBlocks={coverBlocks}
            copiedKey={copiedKey}
            savedApplied={savedApplied}
            onCopyCover={() => handleCopyForKind("cover")}
            onDownloadCover={() => handleDownloadForKind("cover")}
            onSaveToApplied={handleSaveToApplied}
            onPrintCoverPdf={() => handlePrintAtsPdf("cover")}
            onPreviewDraft={() => handleOpenPreview("cover")}
            onSubmit={handleBuildCoverLetter}
          />
        ) : showResultsView && result ? (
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
            oldResumeText={draftState.oldResumeText}
            originalDiffText={originalDiffText}
            clickableLinks={clickableLinks}
            copiedKey={copiedKey}
            savedApplied={savedApplied}
            activeExportLabel={activeExport.label}
            onBackToForm={() => setShowResultsView(false)}
            onCopy={handleCopy}
            onDownload={handleDownload}
            onSaveToApplied={handleSaveToApplied}
            onPrintPdf={() => handlePrintAtsPdf()}
          />
        ) : (
          <CreateFormPane
            selectedTemplateId={selectedTemplateId}
            onTemplateChange={setSelectedTemplateId}
            onOpenTemplates={() => setIsTemplateGalleryOpen(true)}
            buildMode={buildMode}
            onBuildModeChange={setBuildMode}
            oldResumeFile={oldResumeFile}
            onOldResumeFileChange={handleOldResumeFileChange}
            pdfLinksStatus={pdfLinksStatus}
            pdfLinksCount={pdfLinksCount}
            documents={documents}
            onRemoveDocument={removeDocument}
            oldResumeText={oldResumeText}
            onOldResumeTextChange={setOldResumeText}
            upgradeNotes={upgradeNotes}
            onUpgradeNotesChange={setUpgradeNotes}
            fullName={fullName}
            onFullNameChange={setFullName}
            email={email}
            onEmailChange={setEmail}
            phone={phone}
            onPhoneChange={setPhone}
            location={location}
            onLocationChange={setLocation}
            skills={skills}
            onSkillsChange={setSkills}
            summary={summary}
            onSummaryChange={setSummary}
            experience={experience}
            onExperienceChange={setExperience}
            experienceLinks={experienceLinks}
            onAddExperienceLink={handleAddExperienceLink}
            onUpdateExperienceLink={handleUpdateExperienceLink}
            onRemoveExperienceLink={handleRemoveExperienceLink}
            education={education}
            onEducationChange={setEducation}
            projects={projects}
            onProjectsChange={setProjects}
            projectLinks={projectLinks}
            onAddProjectLink={handleAddProjectLink}
            onUpdateProjectLink={handleUpdateProjectLink}
            onRemoveProjectLink={handleRemoveProjectLink}
            customSections={customSections}
            onAddCustomSection={handleAddCustomSection}
            onUpdateCustomSection={handleUpdateCustomSection}
            onRemoveCustomSection={handleRemoveCustomSection}
            sectionOrder={sectionOrder}
            onSectionOrderChange={setSectionOrder}
            linkedinUrl={linkedinUrl}
            onLinkedinUrlChange={setLinkedinUrl}
            githubUrl={githubUrl}
            onGithubUrlChange={setGithubUrl}
            portfolioUrl={portfolioUrl}
            onPortfolioUrlChange={setPortfolioUrl}
            extraLinks={extraLinks}
            onAddExtraLink={handleAddExtraLink}
            onUpdateExtraLink={handleUpdateExtraLink}
            onRemoveExtraLink={handleRemoveExtraLink}
            jobTitle={jobTitle}
            onJobTitleChange={setJobTitle}
            company={company}
            onCompanyChange={setCompany}
            provider={provider}
            onProviderChange={handleProviderChange}
            modelId={modelId}
            onModelIdChange={setModelId}
            includeCoverLetter={includeCoverLetter}
            onToggleIncludeCoverLetter={handleToggleIncludeCoverLetter}
            tone={tone}
            onToneChange={setTone}
            jobDescription={jobDescription}
            onJobDescriptionChange={setJobDescription}
            errorMsg={errorMsg}
            onDismissError={handleDismissError}
            isBuilding={isBuilding}
            hasResult={Boolean(result)}
            onOpenPreview={() => handleOpenPreview("resume")}
            onOpenResults={() => setShowResultsView(true)}
            onSubmit={handleBuild}
          />
        )}
      </div>

      <LivePreviewSheet
        isOpen={isPreviewOpen}
        onClose={handleClosePreview}
        previewKind={previewKind}
        onPreviewKindChange={setPreviewKind}
        selectedTemplate={selectedTemplate}
        resumeText={resumeText}
        coverText={coverText}
        resumeBlocks={resumeBlocks}
        coverBlocks={coverBlocks}
        hasUserDraft={liveDraft.isUserDraft}
        hasResult={Boolean(result)}
        sectionOrder={sectionOrder}
        customSections={customSections}
        clickableLinksCount={clickableLinks.length}
        copiedKey={copiedKey}
        savedApplied={savedApplied}
        onCopy={handleCopyForKind}
        onDownload={handleDownloadForKind}
        onSaveToApplied={handleSaveToApplied}
        onPrintPdf={(kind) => handlePrintAtsPdf(kind)}
      />

      <TemplateGalleryModal
        isOpen={isTemplateGalleryOpen}
        initialTemplateId={selectedTemplateId}
        onClose={() => setIsTemplateGalleryOpen(false)}
        onUseTemplate={setSelectedTemplateId}
        onPrintTemplate={handlePrintTemplate}
      />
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
