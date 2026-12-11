"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AppIcon } from "@/components/app-icon";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  AI_PROVIDERS,
  getDefaultModelForProvider,
  getProviderConfig,
} from "@/lib/ai-providers";
import { fetchLiveJobs } from "@/lib/backend-client";
import { useJobPilot } from "@/lib/job-pilot-store";
import { matchesLocationFilter as matchesUniversalLocationFilter } from "@/lib/location-matcher";
import type {
  ChatResponse,
  FitVerdict,
  JobListing,
  ProviderId,
} from "@/types/job-pilot";

type LiveJobListing = Omit<JobListing, "source"> & {
  source: string;
  sourceUrl?: string;
  translatedFrom?: string;
};

type JobDetailHydrationResponse = {
  fetched: boolean;
  fullDescription: string;
  responsibilities: string[];
  requirements: string[];
  benefits?: string[];
  translatedFrom?: string;
};

type JobsOrigin = "live" | "preview";
type MobileView = "list" | "details";
type DatePostedFilter = "any" | "24h" | "7d" | "30d";
type ExperienceFilter = "all" | "entry" | "mid" | "senior" | "lead";
type EmploymentTypeFilter =
  | "all"
  | "full-time"
  | "contract"
  | "part-time"
  | "internship";
type SortOption = "relevance" | "newest" | "salary";

type JobSearchFilters = {
  location?: string;
  includeRemote?: boolean;
  datePosted?: string;
  experience?: string[];
  employmentType?: string[];
  salaryOnly?: boolean;
  source?: string;
  sort?: string;
};

type LocationFacet = {
  label: string;
  count: number;
  type?: string;
  countryCode?: string;
};

type RelaxedSuggestion = {
  label: string;
  filterKey: string;
  filterValue: string;
  count: number;
};

type AnalysisResult = ChatResponse & {
  resume_quality_score: number;
  job_match_score: number;
  resume_feedback: string[];
  extracted_resume_text: string;
};

const ROLE_CHIPS = [
  "Frontend Engineer",
  "Full-Stack",
  "AI Engineer",
  "Product Designer",
  "Rust Backend",
  "Data & Analytics",
];

const WORK_MODE_OPTIONS: Array<"All" | JobListing["workMode"]> = [
  "All",
  "Remote",
  "Hybrid",
  "On-site",
];

const DATE_POSTED_OPTIONS: Array<{ id: DatePostedFilter; label: string }> = [
  { id: "any", label: "Any time" },
  { id: "24h", label: "Past 24h" },
  { id: "7d", label: "Past 7 days" },
  { id: "30d", label: "Past 30 days" },
];

const EXPERIENCE_OPTIONS: Array<{ id: ExperienceFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "entry", label: "Entry / Junior" },
  { id: "mid", label: "Mid-level" },
  { id: "senior", label: "Senior" },
  { id: "lead", label: "Lead / Staff" },
];

const EMPLOYMENT_TYPE_OPTIONS: Array<{
  id: EmploymentTypeFilter;
  label: string;
}> = [
  { id: "all", label: "All" },
  { id: "full-time", label: "Full-time" },
  { id: "contract", label: "Contract" },
  { id: "part-time", label: "Part-time" },
  { id: "internship", label: "Internship" },
];

const SOURCE_BOARD_OPTIONS = [
  "All Sources",
  "Remotive",
  "Arbeitnow",
  "Arbeitsagentur",
  "Jobicy",
  "Himalayas",
  "RemoteOK",
  "Greenhouse",
  "Lever",
  "The Muse",
];

const SORT_OPTIONS: Array<{ id: SortOption; label: string }> = [
  { id: "relevance", label: "Relevance" },
  { id: "newest", label: "Newest First" },
  { id: "salary", label: "Highest Salary" },
];

const FALLBACK_LOCATION_HUBS = [
  "San Francisco, CA",
  "New York, NY",
  "London, UK",
  "Berlin, Germany",
  "Bengaluru, India",
  "Toronto, Canada",
  "United States",
  "Europe",
];

const PAGE_SIZE = 40;

const ANALYZE_STEPS = [
  "Reading resume document & extracting key experience",
  "Comparing skills against job requirements",
  "Calculating match score & drafting tailored resume + cover letter",
];

// Shared landing-page surface, control, pill, and shimmer CTA tokens.
const GLASS_SURFACE_CLASS =
  "border border-black/[0.09] bg-white/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_42px_-20px_rgba(11,14,13,0.10)] dark:border-white/[0.08] dark:bg-[#12141c] dark:shadow-[0_18px_42px_-20px_rgba(0,0,0,0.65)]";

const GLASS_CONTROL_CLASS =
  "rounded-full border border-black/[0.09] bg-white/60 text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] transition-[background-color,border-color,box-shadow,transform,opacity] duration-200 hover:-translate-y-0.5 hover:border-black/[0.18] hover:bg-white/80 dark:border-white/[0.10] dark:bg-[#161922] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1d212e]";

const GLASS_PILL_CLASS =
  "rounded-full border border-black/[0.09] bg-white/60 text-muted-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] transition-[background-color,border-color,box-shadow,transform,opacity] duration-200 hover:-translate-y-0.5 hover:border-black/[0.18] hover:bg-white/80 hover:text-foreground dark:border-white/[0.10] dark:bg-[#161922] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1d212e] dark:hover:text-foreground";

const DARK_INPUT_CLASS =
  "dark:border-white/[0.10] dark:bg-[#0b0d14] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] dark:hover:border-white/[0.18] dark:focus-visible:border-[var(--accent,var(--primary))] dark:focus-visible:bg-[#0e121d] dark:focus-visible:ring-2 dark:focus-visible:ring-[var(--accent,var(--primary))]/25";

const GLASS_SELECT_CLASS =
  "flex h-9 w-full min-w-0 cursor-pointer rounded-full border border-black/[0.09] bg-white/60 px-3.5 text-xs font-medium text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] outline-none transition-[background-color,border-color,box-shadow,transform,opacity] duration-200 hover:border-black/[0.18] focus-visible:border-[var(--accent,var(--primary))]/60 focus-visible:ring-2 focus-visible:ring-[var(--accent,var(--primary))]/25 sm:text-sm dark:border-white/[0.10] dark:bg-[#0b0d14] dark:text-zinc-100 dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] dark:hover:border-white/[0.18] dark:focus-visible:border-[var(--accent,var(--primary))] dark:focus-visible:bg-[#0e121d] dark:focus-visible:ring-2 dark:focus-visible:ring-[var(--accent,var(--primary))]/25 dark:[color-scheme:dark]";

const PRIMARY_SHIMMER_CLASS =
  "group relative overflow-hidden rounded-full bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_24px_-6px_color-mix(in_srgb,var(--accent,var(--primary))_60%,transparent)] transition-[background-color,border-color,box-shadow,transform,opacity] duration-200 hover:-translate-y-0.5 hover:bg-[var(--accent,var(--primary))] hover:shadow-[0_0_32px_-4px_color-mix(in_srgb,var(--accent,var(--primary))_80%,transparent)]";

const PRIMARY_PILL_SHIMMER_CLASS =
  "group relative overflow-hidden rounded-full border border-transparent bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_24px_-6px_color-mix(in_srgb,var(--accent,var(--primary))_60%,transparent)] transition-[background-color,border-color,box-shadow,transform,opacity] duration-200 hover:-translate-y-0.5 hover:bg-[var(--accent,var(--primary))] hover:shadow-[0_0_32px_-4px_color-mix(in_srgb,var(--accent,var(--primary))_80%,transparent)]";

const COMPANY_LOGO_MAP: Array<{
  key: string;
  src: string;
  monochromeWhite?: boolean;
}> = [
  { key: "linear", src: "/logos/linear.svg" },
  { key: "figma", src: "/logos/figma.svg" },
  { key: "vercel", src: "/logos/vercel.svg", monochromeWhite: true },
  { key: "loom", src: "/logos/loom.svg" },
  { key: "supabase", src: "/logos/supabase.svg" },
  { key: "raycast", src: "/logos/raycast.svg" },
  { key: "stripe", src: "/logos/stripe.svg" },
  { key: "hubspot", src: "/logos/hubspot.svg" },
  { key: "afterpay", src: "/logos/afterpay.svg" },
  { key: "framer", src: "/logos/framer.svg", monochromeWhite: true },
  { key: "github", src: "/logos/github.svg", monochromeWhite: true },
  { key: "typefully", src: "/logos/typefully.png" },
];

const BOARD_LOGO_MAP: Record<string, string | null> = {
  greenhouse: "/logos/boards/greenhouse.png",
  lever: "/logos/boards/lever.png",
  wellfound: "/logos/boards/wellfound.png",
  angellist: "/logos/boards/wellfound.png",
  ashby: "/logos/boards/ashby.png",
  linkedin: "/logos/boards/linkedin.png",
  remotive: "/logos/boards/remotive.png",
  arbeitnow: "/logos/boards/arbeitnow.png",
  arbeitsagentur: null,
  himalayas: "/logos/boards/himalayas.png",
  jobicy: "/logos/boards/jobicy.png",
  remoteok: "/logos/boards/remoteok.png",
};

function resolveCompanyLogo(company: string) {
  const tokens = company
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/);
  const compact = tokens.join("");
  return (
    COMPANY_LOGO_MAP.find(
      (entry) => tokens.includes(entry.key) || compact === entry.key
    ) ?? null
  );
}

function resolveBoardLogo(source: string): string | null {
  const normalized = source.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!normalized) return null;
  if (normalized in BOARD_LOGO_MAP) return BOARD_LOGO_MAP[normalized];
  const matchedKey = Object.keys(BOARD_LOGO_MAP).find((key) =>
    normalized.includes(key)
  );
  return matchedKey ? BOARD_LOGO_MAP[matchedKey] : null;
}

function ShimmerSweep() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[340%] motion-reduce:hidden"
    />
  );
}

function CompanyLogoTile({
  company,
  companyInitials,
  source,
  size = "sm",
}: {
  company: string;
  companyInitials: string;
  source: string;
  size?: "sm" | "lg";
}) {
  const companyMeta = resolveCompanyLogo(company);
  const boardSrc = resolveBoardLogo(source);

  const candidates = React.useMemo(() => {
    const list: Array<{
      src: string;
      monochromeWhite?: boolean;
      isBoard: boolean;
    }> = [];
    if (companyMeta) {
      list.push({
        src: companyMeta.src,
        monochromeWhite: companyMeta.monochromeWhite,
        isBoard: false,
      });
    }
    if (boardSrc) {
      list.push({ src: boardSrc, monochromeWhite: false, isBoard: true });
    }
    return list;
  }, [companyMeta, boardSrc]);

  const resetKey = `${company}::${source}`;
  const [fallbackState, setFallbackState] = React.useState<{
    key: string;
    idx: number;
  }>({ key: resetKey, idx: 0 });
  const candidateIdx = fallbackState.key === resetKey ? fallbackState.idx : 0;

  const active = candidates[candidateIdx];
  const initials = (companyInitials || deriveInitials(company)).slice(0, 2);
  const tileSize = size === "lg" ? "size-12" : "size-10";
  const imgDim = size === "lg" ? 26 : 20;
  const imgClass = size === "lg" ? "size-6.5" : "size-5";

  return (
    <div
      title={company}
      aria-label={company}
      className={`flex ${tileSize} shrink-0 items-center justify-center rounded-xl border border-black/[0.09] bg-white/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none`}
    >
      {active ? (
        <Image
          src={active.src}
          alt={company}
          width={imgDim}
          height={imgDim}
          unoptimized
          onError={() =>
            setFallbackState((prev) => ({
              key: resetKey,
              idx: (prev.key === resetKey ? prev.idx : 0) + 1,
            }))
          }
          className={`${imgClass} object-contain ${active.isBoard ? "rounded-sm" : ""} ${active.monochromeWhite ? "invert dark:invert-0" : ""}`.trim()}
        />
      ) : (
        <span
          aria-hidden="true"
          className={`font-heading font-bold tracking-tight text-foreground/85 ${
            size === "lg" ? "text-sm" : "text-xs"
          }`}
        >
          {initials}
        </span>
      )}
    </div>
  );
}

function SourceBoardBadge({
  source,
  className = "",
}: {
  source: string;
  className?: string;
}) {
  const boardSrc = resolveBoardLogo(source);
  const [failedSource, setFailedSource] = React.useState<string | null>(null);
  const failed = failedSource === source;

  return (
    <span
      className={`inline-flex max-w-full items-center gap-1.5 rounded-full border border-black/[0.09] bg-white/60 px-2.5 py-0.5 text-xs font-medium text-foreground/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none ${className}`.trim()}
    >
      {boardSrc && !failed ? (
        <Image
          src={boardSrc}
          alt=""
          width={14}
          height={14}
          unoptimized
          onError={() => setFailedSource(source)}
          className="size-3.5 shrink-0 rounded-[3px] object-contain"
        />
      ) : (
        <AppIcon name="globe" size={15} />
      )}
      <span className="truncate">{source}</span>
    </span>
  );
}

function SourceBoardIconBadge({ source }: { source: string }) {
  const boardSrc = resolveBoardLogo(source);
  const [failedSource, setFailedSource] = React.useState<string | null>(null);
  const failed = failedSource === source;

  return (
    <span
      title={`Posted via ${source}`}
      aria-label={`Posted via ${source}`}
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-black/[0.08] bg-white/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none"
    >
      {boardSrc && !failed ? (
        <Image
          src={boardSrc}
          alt={source}
          width={14}
          height={14}
          unoptimized
          onError={() => setFailedSource(source)}
          className="size-3.5 rounded-[3px] object-contain"
        />
      ) : (
        <AppIcon name="globe" size={15} />
      )}
    </span>
  );
}

function DualCircularJobIcons({
  company,
  companyInitials,
  source,
}: {
  company: string;
  companyInitials: string;
  source: string;
}) {
  const companyMeta = resolveCompanyLogo(company);
  const boardSrc = resolveBoardLogo(source);
  const [failedCompany, setFailedCompany] = React.useState<string | null>(null);
  const [failedBoard, setFailedBoard] = React.useState<string | null>(null);

  const initials = (companyInitials || deriveInitials(company)).slice(0, 2);
  const showCompanyLogo = Boolean(companyMeta && failedCompany !== company);
  const showBoardLogo = Boolean(boardSrc && failedBoard !== source);

  return (
    <div className="flex items-center justify-center -space-x-3">
      <div
        title={company}
        className="relative z-10 flex size-14 shrink-0 items-center justify-center rounded-full border border-black/[0.10] bg-white/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_10px_24px_-10px_rgba(11,14,13,0.18)] ring-4 ring-white/55 sm:size-16 dark:border-white/[0.10] dark:bg-[#171920] dark:shadow-none dark:ring-[#111216]"
      >
        {showCompanyLogo && companyMeta ? (
          <Image
            src={companyMeta.src}
            alt={company}
            width={30}
            height={30}
            unoptimized
            onError={() => setFailedCompany(company)}
            className={`size-7 object-contain sm:size-8 ${
              companyMeta.monochromeWhite ? "invert dark:invert-0" : ""
            }`.trim()}
          />
        ) : (
          <span className="font-heading text-sm font-bold tracking-tight text-foreground/85 sm:text-base">
            {initials}
          </span>
        )}
      </div>

      <div
        title={`Posted via ${source}`}
        className="relative z-0 flex size-14 shrink-0 items-center justify-center rounded-full border border-black/[0.10] bg-white/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_10px_24px_-10px_rgba(11,14,13,0.14)] ring-4 ring-white/55 sm:size-16 dark:border-white/[0.10] dark:bg-[#171920] dark:shadow-none dark:ring-[#111216]"
      >
        {showBoardLogo && boardSrc ? (
          <Image
            src={boardSrc}
            alt={source}
            width={28}
            height={28}
            unoptimized
            onError={() => setFailedBoard(source)}
            className="size-6.5 rounded-md object-contain sm:size-7"
          />
        ) : (
          <AppIcon name="globe" size={28} />
        )}
      </div>
    </div>
  );
}

function isSalaryMissing(salaryRange?: string | null): boolean {
  const trimmed = (salaryRange ?? "").trim();
  return (
    !trimmed ||
    /^(not provided by company|competitive|not specified|n\/a)$/i.test(trimmed)
  );
}

const JobListCard = React.memo(function JobListCard({
  job,
  idx,
  isSelected,
  onSelect,
}: {
  job: LiveJobListing;
  idx: number;
  isSelected: boolean;
  onSelect: (job: LiveJobListing) => void;
}) {
  const salaryMissing = isSalaryMissing(job.salaryRange);

  return (
    <Card
      role="button"
      tabIndex={0}
      aria-pressed={isSelected}
      onClick={() => onSelect(job)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(job);
        }
      }}
      style={{
        animationDelay: `${Math.min(idx * 45, 320)}ms`,
        animationFillMode: "both",
      }}
      className={`min-w-0 shrink-0 cursor-pointer gap-2.5 p-3.5 text-left [--card-spacing:--spacing(3.5)] transition-[background-color,border-color,box-shadow,transform,opacity] duration-200 animate-in fade-in slide-in-from-bottom-2 sm:p-4 sm:[--card-spacing:--spacing(4)] ${
        isSelected
          ? "border-[var(--accent,var(--primary))]/55 bg-white/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_0_24px_-10px_color-mix(in_srgb,var(--accent,var(--primary))_35%,transparent)] dark:border-[var(--accent,var(--primary))]/55 dark:bg-[#171920] dark:shadow-[0_0_24px_-10px_color-mix(in_srgb,var(--accent,var(--primary))_35%,transparent)]"
          : "border-black/[0.09] bg-white/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:-translate-y-0.5 hover:border-black/[0.18] hover:bg-white/80 dark:border-white/[0.08] dark:bg-[#12141c] dark:shadow-none dark:hover:border-white/[0.16] dark:hover:bg-[#171920]"
      }`}
    >
      <div className="flex min-w-0 items-start justify-between gap-2.5">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <CompanyLogoTile
            company={job.company}
            companyInitials={job.companyInitials}
            source={job.source}
            size="sm"
          />
          <div className="min-w-0 flex-1 space-y-0.5">
            <h3 className="font-heading line-clamp-2 text-sm font-semibold leading-snug break-words text-foreground sm:text-[15px]">
              {job.title}
            </h3>
            <p className="truncate text-xs text-muted-foreground">
              {job.location}
            </p>
          </div>
        </div>
        <SourceBoardIconBadge source={job.source} />
      </div>

      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="rounded-full border border-black/[0.08] bg-white/60 px-2.5 py-0.5 text-[11px] font-medium text-foreground/85 dark:border-white/[0.08] dark:bg-[#171920]">
            {job.workMode}
          </span>
          <span
            className={`max-w-[165px] truncate rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
              salaryMissing
                ? "border-black/[0.08] bg-white/50 text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920]"
                : "border-[var(--accent,var(--primary))]/25 bg-[var(--accent,var(--primary))]/10 text-[var(--accent,var(--primary))]"
            }`}
          >
            {salaryMissing ? "Salary not provided" : job.salaryRange}
          </span>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground">
          <AppIcon name="calendar" size={14} />
          {job.postedAgo}
        </span>
      </div>
    </Card>
  );
});

function getResponsibilityItems(job: LiveJobListing): string[] {
  return job.responsibilities;
}

function mergeHydratedJobDetail(
  job: LiveJobListing,
  detail: JobDetailHydrationResponse
): { job: LiveJobListing; changed: boolean } {
  if (!detail.fetched) {
    return { job, changed: false };
  }

  const nextResponsibilities =
    detail.responsibilities.length > 0 &&
    (job.responsibilities.length === 0 ||
      detail.responsibilities.length > job.responsibilities.length)
      ? detail.responsibilities
      : job.responsibilities;

  const nextRequirements =
    detail.requirements.length > 0 &&
    (job.requirements.length === 0 ||
      detail.requirements.length > job.requirements.length)
      ? detail.requirements
      : job.requirements;

  const nextBenefits =
    Array.isArray(detail.benefits) &&
    detail.benefits.length > 0 &&
    job.benefits.length === 0
      ? detail.benefits
      : job.benefits;

  const trimmedDetailDescription = detail.fullDescription.trim();
  const nextFullDescription =
    trimmedDetailDescription.length > job.fullDescription.trim().length
      ? trimmedDetailDescription
      : job.fullDescription;

  const trimmedTranslatedFrom =
    typeof detail.translatedFrom === "string"
      ? detail.translatedFrom.trim()
      : "";
  const nextTranslatedFrom =
    trimmedTranslatedFrom.length > 0
      ? trimmedTranslatedFrom
      : job.translatedFrom;

  const changed =
    nextResponsibilities !== job.responsibilities ||
    nextRequirements !== job.requirements ||
    nextBenefits !== job.benefits ||
    nextFullDescription !== job.fullDescription ||
    nextTranslatedFrom !== job.translatedFrom;

  if (!changed) {
    return { job, changed: false };
  }

  return {
    changed: true,
    job: {
      ...job,
      responsibilities: nextResponsibilities,
      requirements: nextRequirements,
      benefits: nextBenefits,
      fullDescription: nextFullDescription,
      ...(nextTranslatedFrom ? { translatedFrom: nextTranslatedFrom } : {}),
    },
  };
}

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

function deriveInitials(company: string): string {
  const parts = company
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "JP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
}

function getVerifyUrl(job: LiveJobListing): string {
  if (job.sourceUrl && /^https?:\/\//i.test(job.sourceUrl)) {
    return job.sourceUrl;
  }
  return `https://www.google.com/search?q=${encodeURIComponent(
    `${job.title} ${job.company} careers`
  )}`;
}

function getVerifyDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "source";
  }
}

function isNonRemoteLocationQuery(value: string): boolean {
  const q = value.trim().toLowerCase();
  if (!q) return false;
  if (
    q === "remote" ||
    q === "remote worldwide" ||
    q === "remote · worldwide" ||
    q === "anywhere" ||
    q === "anywhere (all locations)"
  ) {
    return false;
  }
  return true;
}

function matchesLocationFilter(
  job: LiveJobListing,
  locationQuery: string,
  includeRemote: boolean
): boolean {
  return matchesUniversalLocationFilter(
    job.location,
    job.workMode,
    locationQuery,
    includeRemote
  );
}

function parsePostedAgeMinutes(postedAgo: string): number {
  const raw = postedAgo.trim().toLowerCase();
  if (!raw || raw === "just now" || raw === "today") return 0;
  if (raw === "yesterday") return 24 * 60;
  const match = raw.match(/^(\d+)\s*(mo|min|m|hr|h|d|w)/i);
  if (!match) {
    const parsedDate = Date.parse(postedAgo);
    if (!Number.isNaN(parsedDate)) {
      return Math.max(0, Math.round((Date.now() - parsedDate) / 60000));
    }
    return 7 * 24 * 60;
  }
  const num = Number(match[1]);
  const unit = match[2].toLowerCase();
  if (unit === "m" || unit === "min") return num;
  if (unit === "h" || unit === "hr") return num * 60;
  if (unit === "d") return num * 1440;
  if (unit === "w") return num * 10080;
  if (unit === "mo") return num * 43200;
  return 7 * 24 * 60;
}

function matchesDatePosted(postedAgo: string, datePosted: DatePostedFilter): boolean {
  if (datePosted === "any") return true;
  const mins = parsePostedAgeMinutes(postedAgo);
  if (datePosted === "24h") return mins <= 24 * 60;
  if (datePosted === "7d") return mins <= 7 * 24 * 60;
  if (datePosted === "30d") return mins <= 30 * 24 * 60;
  return true;
}

function toggleMultiFilterValue(current: string[], value: string): string[] {
  if (value === "All" || value === "all") return [];
  return current.includes(value)
    ? current.filter((item) => item !== value)
    : [...current, value];
}

function matchesWorkMode(job: LiveJobListing, workModes: string[]): boolean {
  if (workModes.length === 0) return true;
  return workModes.includes(job.workMode);
}

function matchesSingleExperience(job: LiveJobListing, experience: string): boolean {
  if (experience === "all") return true;
  const hay = `${job.experienceLevel} ${job.title}`.toLowerCase();
  if (experience === "entry") {
    return /\b(entry|junior|jr\.?|associate|intern|internship|grad|graduate)\b/.test(
      hay
    );
  }
  if (experience === "mid") {
    return /\b(mid|mid-level|intermediate|ii)\b/.test(hay);
  }
  if (experience === "senior") {
    return /\b(senior|sr\.?|iii)\b/.test(hay);
  }
  if (experience === "lead") {
    return /\b(lead|staff|principal|architect|director|head|vp)\b/.test(hay);
  }
  return true;
}

function matchesExperience(job: LiveJobListing, experiences: string[]): boolean {
  if (experiences.length === 0) return true;
  return experiences.some((exp) => matchesSingleExperience(job, exp));
}

function matchesSingleEmploymentType(
  job: LiveJobListing,
  employmentType: string
): boolean {
  if (employmentType === "all") return true;
  const hay = `${job.employmentType} ${job.title}`.toLowerCase();
  if (employmentType === "full-time") {
    return /full[- ]?time/.test(hay);
  }
  if (employmentType === "contract") {
    return /\b(contract|contractor|freelance|consulting)\b/.test(hay);
  }
  if (employmentType === "part-time") {
    return /part[- ]?time/.test(hay);
  }
  if (employmentType === "internship") {
    return /\b(intern|internship)\b/.test(hay);
  }
  return true;
}

function matchesEmploymentType(
  job: LiveJobListing,
  employmentTypes: string[]
): boolean {
  if (employmentTypes.length === 0) return true;
  return employmentTypes.some((type) => matchesSingleEmploymentType(job, type));
}

function matchesSourceBoard(job: LiveJobListing, sourceBoard: string): boolean {
  if (!sourceBoard || sourceBoard === "All Sources") return true;
  return job.source.toLowerCase().includes(sourceBoard.toLowerCase());
}

function extractSalaryNumeric(salaryRange?: string | null): number {
  if (isSalaryMissing(salaryRange)) return 0;
  const text = (salaryRange ?? "").toLowerCase();
  const matches = [...text.matchAll(/(\d+(?:[.,]\d+)?)\s*(k)?/g)];
  let maxVal = 0;
  for (const m of matches) {
    const rawNum = Number(m[1].replace(/,/g, ""));
    if (Number.isNaN(rawNum)) continue;
    const val = m[2] === "k" ? rawNum * 1000 : rawNum;
    if (val > maxVal) maxVal = val;
  }
  return maxVal;
}

function normalizeLocationsPayload(raw: unknown): LocationFacet[] {
  if (!Array.isArray(raw)) return [];
  const out: LocationFacet[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const label = String(rec.label ?? rec.name ?? rec.location ?? "").trim();
    const count = Number(rec.count ?? 0);
    if (label) {
      out.push({ label, count: Number.isFinite(count) ? count : 0 });
    }
  }
  return out;
}

function normalizeRelaxedSuggestions(raw: unknown): RelaxedSuggestion[] {
  if (!Array.isArray(raw)) return [];
  const out: RelaxedSuggestion[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const label = String(rec.label ?? "").trim();
    const filterKey = String(rec.filterKey ?? "").trim();
    const filterValue = String(rec.filterValue ?? "").trim();
    const count = Number(rec.count ?? 0);
    if (label && filterKey) {
      out.push({
        label,
        filterKey,
        filterValue,
        count: Number.isFinite(count) ? count : 0,
      });
    }
  }
  return out;
}

async function fetchGlobalLocationSuggestions(
  query: string,
  signal?: AbortSignal
): Promise<LocationFacet[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  try {
    const res = await fetch(
      `/api/locations?q=${encodeURIComponent(q)}`,
      { signal }
    );
    if (!res.ok) return [];
    const data: unknown = await res.json();
    const list = Array.isArray(data)
      ? data
      : data && typeof data === "object"
        ? (data as Record<string, unknown>).locations ??
          (data as Record<string, unknown>).results ??
          []
        : [];
    if (!Array.isArray(list)) return [];
    const out: LocationFacet[] = [];
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const label = String(rec.label ?? rec.name ?? "").trim();
      if (!label) continue;
      const count = Number(rec.count ?? 0);
      out.push({
        label,
        count: Number.isFinite(count) ? count : 0,
        type: typeof rec.type === "string" ? rec.type : undefined,
        countryCode:
          typeof rec.countryCode === "string" ? rec.countryCode : undefined,
      });
    }
    return out;
  } catch {
    return [];
  }
}

const JOBS_UI_STATE_STORAGE_KEY = "job_pilot_jobs_ui_state_v1";

type PersistedJobsUiState = {
  q: string;
  location: string;
  include_remote: boolean;
  work_mode: string[];
  date_posted: DatePostedFilter;
  experience: string[];
  employment_type: string[];
  salary_only: boolean;
  source: string;
  sort: SortOption;
  job_id: string | null;
  visible_count: number;
  filters_open: boolean;
};

const VALID_WORK_MODES = new Set(["Remote", "Hybrid", "On-site"]);
const VALID_DATE_POSTED = new Set<DatePostedFilter>(["any", "24h", "7d", "30d"]);
const VALID_EXPERIENCE = new Set(["entry", "mid", "senior", "lead"]);
const VALID_EMPLOYMENT_TYPES = new Set([
  "full-time",
  "contract",
  "part-time",
  "internship",
]);
const VALID_SORT_OPTIONS = new Set<SortOption>(["relevance", "newest", "salary"]);

function parseListParam(raw: string | null, validSet: Set<string>): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    if (trimmed && validSet.has(trimmed) && !seen.has(trimmed)) {
      seen.add(trimmed);
      out.push(trimmed);
    }
  }
  return out;
}

function parsePositiveInt(raw: string | null, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < fallback) return fallback;
  return parsed;
}

function sanitizeStoredStringArray(
  value: unknown,
  validSet: Set<string>
): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (typeof item === "string") {
      const trimmed = item.trim();
      if (trimmed && validSet.has(trimmed) && !seen.has(trimmed)) {
        seen.add(trimmed);
        out.push(trimmed);
      }
    }
  }
  return out;
}

function readStoredJobsUiState(): Partial<PersistedJobsUiState> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(JOBS_UI_STATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    return parsed as Partial<PersistedJobsUiState>;
  } catch {
    return null;
  }
}

function writeStoredJobsUiState(state: PersistedJobsUiState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      JOBS_UI_STATE_STORAGE_KEY,
      JSON.stringify(state)
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function resolveInitialJobsUiState(
  params: {
    has: (name: string) => boolean;
    get: (name: string) => string | null;
  },
  stored: Partial<PersistedJobsUiState> | null
): PersistedJobsUiState {
  const hasUrlLocation = params.has("location");
  const q = params.has("q")
    ? (params.get("q") ?? "")
    : typeof stored?.q === "string"
      ? stored.q
      : "";
  const location = hasUrlLocation
    ? (params.get("location") ?? "")
    : typeof stored?.location === "string"
      ? stored.location
      : "";

  let include_remote: boolean;
  if (params.has("include_remote")) {
    include_remote = params.get("include_remote") !== "false";
  } else if (hasUrlLocation) {
    const trimmed = location.trim();
    include_remote = !trimmed || !isNonRemoteLocationQuery(trimmed);
  } else if (typeof stored?.include_remote === "boolean") {
    include_remote = stored.include_remote;
  } else {
    const trimmed = location.trim();
    include_remote = !trimmed || !isNonRemoteLocationQuery(trimmed);
  }

  const work_mode = params.has("work_mode")
    ? parseListParam(params.get("work_mode"), VALID_WORK_MODES)
    : sanitizeStoredStringArray(stored?.work_mode, VALID_WORK_MODES);

  const rawUrlDate = params.get("date_posted") as DatePostedFilter | null;
  const date_posted: DatePostedFilter = params.has("date_posted")
    ? rawUrlDate && VALID_DATE_POSTED.has(rawUrlDate)
      ? rawUrlDate
      : "any"
    : stored?.date_posted && VALID_DATE_POSTED.has(stored.date_posted)
      ? stored.date_posted
      : "any";

  const experience = params.has("experience")
    ? parseListParam(params.get("experience"), VALID_EXPERIENCE)
    : sanitizeStoredStringArray(stored?.experience, VALID_EXPERIENCE);

  const employment_type = params.has("employment_type")
    ? parseListParam(params.get("employment_type"), VALID_EMPLOYMENT_TYPES)
    : sanitizeStoredStringArray(
        stored?.employment_type,
        VALID_EMPLOYMENT_TYPES
      );

  const salary_only = params.has("salary_only")
    ? params.get("salary_only") === "true"
    : Boolean(stored?.salary_only);

  const source = params.has("source")
    ? params.get("source")?.trim() || "All Sources"
    : typeof stored?.source === "string" && stored.source.trim()
      ? stored.source.trim()
      : "All Sources";

  const rawUrlSort = params.get("sort") as SortOption | null;
  const sort: SortOption = params.has("sort")
    ? rawUrlSort && VALID_SORT_OPTIONS.has(rawUrlSort)
      ? rawUrlSort
      : "newest"
    : stored?.sort && VALID_SORT_OPTIONS.has(stored.sort)
      ? stored.sort
      : "newest";

  const job_id = params.has("job_id")
    ? params.get("job_id")?.trim() || null
    : typeof stored?.job_id === "string" && stored.job_id.trim()
      ? stored.job_id.trim()
      : null;

  const visible_count = params.has("visible_count")
    ? parsePositiveInt(params.get("visible_count"), PAGE_SIZE)
    : typeof stored?.visible_count === "number" &&
        Number.isFinite(stored.visible_count) &&
        stored.visible_count >= PAGE_SIZE
      ? Math.floor(stored.visible_count)
      : PAGE_SIZE;

  const filters_open = params.has("filters_open")
    ? params.get("filters_open") === "true"
    : Boolean(stored?.filters_open);

  return {
    q,
    location,
    include_remote,
    work_mode,
    date_posted,
    experience,
    employment_type,
    salary_only,
    source,
    sort,
    job_id,
    visible_count,
    filters_open,
  };
}

function buildJobsSearchParams(state: PersistedJobsUiState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.q.trim()) params.set("q", state.q.trim());
  if (state.location.trim()) params.set("location", state.location.trim());
  if (!state.include_remote) {
    params.set("include_remote", "false");
  } else if (
    state.location.trim() &&
    isNonRemoteLocationQuery(state.location)
  ) {
    params.set("include_remote", "true");
  }
  if (state.work_mode.length > 0) {
    params.set("work_mode", state.work_mode.join(","));
  }
  if (state.date_posted !== "any") {
    params.set("date_posted", state.date_posted);
  }
  if (state.experience.length > 0) {
    params.set("experience", state.experience.join(","));
  }
  if (state.employment_type.length > 0) {
    params.set("employment_type", state.employment_type.join(","));
  }
  if (state.salary_only) {
    params.set("salary_only", "true");
  }
  if (state.source && state.source !== "All Sources") {
    params.set("source", state.source);
  }
  if (state.sort !== "newest") {
    params.set("sort", state.sort);
  }
  if (state.job_id) {
    params.set("job_id", state.job_id);
  }
  if (state.visible_count > PAGE_SIZE) {
    params.set("visible_count", String(state.visible_count));
  }
  if (state.filters_open) {
    params.set("filters_open", "true");
  }
  return params;
}

function syncJobsUrlParams(state: PersistedJobsUiState): string {
  if (typeof window === "undefined") return "";
  const params = buildJobsSearchParams(state);
  const qs = params.toString();
  const target = qs
    ? `${window.location.pathname}?${qs}`
    : window.location.pathname;
  const current = `${window.location.pathname}${window.location.search}`;
  if (current !== target) {
    window.history.replaceState(null, "", target);
  }
  return qs;
}

async function fetchJobs(
  apiBaseUrl: string,
  query: string,
  workMode: string[] = [],
  filters?: JobSearchFilters
): Promise<{
  jobs: LiveJobListing[];
  origin: JobsOrigin;
  sourcesQueried: string[];
  cachedFallback: boolean;
  total: number;
  totalCorpus: number;
  locations: LocationFacet[];
  relaxedSuggestions: RelaxedSuggestion[];
}> {
  const serializedWorkMode =
    workMode.length > 0 ? workMode.join(",") : undefined;
  const serializedExperience =
    filters?.experience && filters.experience.length > 0
      ? filters.experience.join(",")
      : undefined;
  const serializedEmploymentType =
    filters?.employmentType && filters.employmentType.length > 0
      ? filters.employmentType.join(",")
      : undefined;

  const result = await fetchLiveJobs(apiBaseUrl, {
    q: query,
    work_mode: serializedWorkMode,
    location: filters?.location,
    include_remote: filters?.includeRemote,
    date_posted: filters?.datePosted,
    experience: serializedExperience,
    employment_type: serializedEmploymentType,
    salary_only: filters?.salaryOnly,
    source: filters?.source,
    sort: filters?.sort,
  });

  const origin: JobsOrigin =
    result.origin ?? (result.live ? "live" : "preview");
  const sourcesQueried = Array.isArray(result.sources_queried)
    ? result.sources_queried.map(String).filter(Boolean)
    : [];
  const cachedFallback = Boolean(result.cached_fallback);
  const jobs = result.jobs as LiveJobListing[];
  const total =
    typeof result.total === "number" && Number.isFinite(result.total)
      ? result.total
      : jobs.length;
  const totalCorpus =
    typeof result.total_corpus === "number" &&
    Number.isFinite(result.total_corpus)
      ? result.total_corpus
      : Math.max(total, jobs.length);
  const locations = normalizeLocationsPayload(result.locations);
  const relaxedSuggestions = normalizeRelaxedSuggestions(
    result.relaxed_suggestions
  );

  return {
    jobs,
    origin,
    sourcesQueried,
    cachedFallback,
    total,
    totalCorpus,
    locations,
    relaxedSuggestions,
  };
}

async function analyzeResumePdf(formData: FormData): Promise<AnalysisResult> {
  const res = await fetch("/api/ai/analyze", {
    method: "POST",
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Analysis failed (${res.status})`);
  }

  return {
    provider_used: data.model_used || String(formData.get("model") || ""),
    reply: data.reply,
    fit_verdict: data.fit_verdict,
    fit_reasoning: data.fit_reasoning,
    resume_quality_score: data.resume_quality_score,
    job_match_score: data.job_match_score,
    resume_feedback: data.resume_feedback || [],
    extracted_resume_text: data.extracted_resume_text || "",
    matched_skills: data.matched_skills || [],
    missing_skills: data.missing_skills || [],
    tailored_resume: data.tailored_resume || "",
    cover_letter: data.cover_letter || "",
  };
}

function JobsPageSkeleton() {
  return (
    <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
      <Skeleton className="h-52 w-full rounded-2xl" />
      <Skeleton className="h-14 w-full rounded-xl" />
      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(310px,380px)_minmax(0,1fr)] xl:grid-cols-[390px_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-3">
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
        </div>
        <div className="hidden min-w-0 lg:block">
          <Skeleton className="h-[540px] w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

function JobsWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    settings,
    documents,
    addDocument,
    addRunToHistory,
    appliedJobs,
    saveToApplied,
    deleteAppliedJob,
    selectedJob: storedSelectedJob,
    setSelectedJob: setStoredSelectedJob,
    workspaceDraft,
    setWorkspaceDraft,
  } = useJobPilot();

  const selectedJob = storedSelectedJob as LiveJobListing | null;
  const setSelectedJob = React.useCallback(
    (job: LiveJobListing | null) => {
      setStoredSelectedJob(job as JobListing | null);
    },
    [setStoredSelectedJob]
  );

  const [hasHydratedUiState, setHasHydratedUiState] = React.useState(false);
  const [searchInput, setSearchInput] = React.useState(
    () => searchParams.get("q") ?? ""
  );
  const initialUrlLocation = searchParams.get("location") ?? "";
  const [locationInput, setLocationInput] = React.useState(initialUrlLocation);
  const [isLocationDropdownOpen, setIsLocationDropdownOpen] =
    React.useState(false);
  const [activeQuery, setActiveQuery] = React.useState<string | null>(null);
  const [jobs, setJobs] = React.useState<LiveJobListing[]>([]);
  const [jobsOrigin, setJobsOrigin] = React.useState<JobsOrigin>("preview");
  const [sourcesQueried, setSourcesQueried] = React.useState<string[]>([]);
  const [isSourcesDropdownOpen, setIsSourcesDropdownOpen] =
    React.useState(false);
  const [cachedFallback, setCachedFallback] = React.useState(false);
  const [totalCorpus, setTotalCorpus] = React.useState(0);
  const [liveLocations, setLiveLocations] = React.useState<LocationFacet[]>([]);
  const [globalLocations, setGlobalLocations] = React.useState<LocationFacet[]>(
    []
  );
  const [relaxedSuggestions, setRelaxedSuggestions] = React.useState<
    RelaxedSuggestion[]
  >([]);
  const [isLoadingJobs, setIsLoadingJobs] = React.useState(false);
  const [searchBatchKey, setSearchBatchKey] = React.useState(0);
  const [workModeFilter, setWorkModeFilter] = React.useState<string[]>([]);
  const [isFiltersOpen, setIsFiltersOpen] = React.useState(false);
  const [datePostedFilter, setDatePostedFilter] =
    React.useState<DatePostedFilter>("any");
  const [experienceFilter, setExperienceFilter] = React.useState<string[]>([]);
  const [employmentTypeFilter, setEmploymentTypeFilter] = React.useState<
    string[]
  >([]);
  const [sourceFilter, setSourceFilter] = React.useState("All Sources");
  const [salaryOnlyFilter, setSalaryOnlyFilter] = React.useState(false);
  const [includeRemoteFilter, setIncludeRemoteFilter] = React.useState(() => {
    const trimmed = initialUrlLocation.trim();
    return !trimmed || !isNonRemoteLocationQuery(trimmed);
  });
  const userToggledRemoteRef = React.useRef(false);
  const [sortOption, setSortOption] = React.useState<SortOption>("newest");
  const [isSortDropdownOpen, setIsSortDropdownOpen] = React.useState(false);
  const [visibleCount, setVisibleCount] = React.useState(PAGE_SIZE);
  const [mobileView, setMobileView] = React.useState<MobileView>("list");

  const [resumeMode, setResumeMode] = React.useState<"upload" | "paste">(
    "upload"
  );
  const [uploadedFile, setUploadedFile] = React.useState<File | null>(null);
  const [customPrompt, setCustomPrompt] = React.useState("");
  const [isAnalyzing, setIsAnalyzing] = React.useState(false);
  const [analyzeStage, setAnalyzeStage] = React.useState(0);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [analysisResult, setAnalysisResult] =
    React.useState<AnalysisResult | null>(null);
  const [activeDocTab, setActiveDocTab] = React.useState<
    "resume" | "cover" | "extracted"
  >("resume");
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [savedApplied, setSavedApplied] = React.useState(false);
  const [isPostingExpanded, setIsPostingExpanded] = React.useState(false);
  const [hydratingDetailUrl, setHydratingDetailUrl] = React.useState<
    string | null
  >(null);
  const [isLaunchingBuilder, setIsLaunchingBuilder] = React.useState(false);
  const [launchStep, setLaunchStep] = React.useState(0);

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const rightPaneRef = React.useRef<HTMLDivElement>(null);
  const analyzerSectionRef = React.useRef<HTMLDivElement>(null);
  const locationDropdownRef = React.useRef<HTMLDivElement>(null);
  const sortDropdownRef = React.useRef<HTMLDivElement>(null);
  const sourcesDropdownRef = React.useRef<HTMLDivElement>(null);
  const locationDebounceRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const locationAutocompleteDebounceRef = React.useRef<ReturnType<
    typeof setTimeout
  > | null>(null);
  const locationAutocompleteAbortRef = React.useRef<AbortController | null>(
    null
  );
  const searchSeqRef = React.useRef(0);
  const hasInitializedRef = React.useRef(false);
  const lastSyncedSearchRef = React.useRef<string | null>(null);
  const restoredJobIdRef = React.useRef<string | null>(
    searchParams.get("job_id")?.trim() || null
  );
  const jobDetailCacheRef = React.useRef<
    Map<string, JobDetailHydrationResponse>
  >(new Map());

  React.useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        locationDropdownRef.current &&
        !locationDropdownRef.current.contains(target)
      ) {
        setIsLocationDropdownOpen(false);
      }
      if (
        sortDropdownRef.current &&
        !sortDropdownRef.current.contains(target)
      ) {
        setIsSortDropdownOpen(false);
      }
      if (
        sourcesDropdownRef.current &&
        !sourcesDropdownRef.current.contains(target)
      ) {
        setIsSourcesDropdownOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsLocationDropdownOpen(false);
        setIsSortDropdownOpen(false);
        setIsSourcesDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  React.useEffect(() => {
    return () => {
      if (locationDebounceRef.current) {
        clearTimeout(locationDebounceRef.current);
      }
      if (locationAutocompleteDebounceRef.current) {
        clearTimeout(locationAutocompleteDebounceRef.current);
      }
      locationAutocompleteAbortRef.current?.abort();
    };
  }, []);

  React.useEffect(() => {
    if (!isAnalyzing) return;
    const t1 = setTimeout(() => setAnalyzeStage(1), 850);
    const t2 = setTimeout(() => setAnalyzeStage(2), 1850);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isAnalyzing]);

  const activeProviderConfig = getProviderConfig(workspaceDraft.provider);

  const handleProviderChange = (providerId: ProviderId) => {
    setWorkspaceDraft((prev) => ({
      ...prev,
      provider: providerId,
      geminiModel: getDefaultModelForProvider(providerId),
    }));
    setErrorMsg(null);
  };

  const handleSearchJobs = React.useCallback(
    async (
      queryOverride?: string,
      filterOverrides?: Partial<JobSearchFilters> & {
        workMode?: string[];
        syncLocationState?: boolean;
        preserveVisibleCount?: number;
        preserveJobId?: string | null;
      }
    ) => {
      const q = (queryOverride ?? searchInput).trim();
      const seq = ++searchSeqRef.current;

      if (queryOverride !== undefined) {
        setSearchInput(queryOverride);
      }
      if (filterOverrides?.syncLocationState) {
        setLocationInput(filterOverrides.location ?? "");
        if (filterOverrides.includeRemote !== undefined) {
          userToggledRemoteRef.current = false;
          setIncludeRemoteFilter(filterOverrides.includeRemote);
        }
      }

      const nextWorkMode = filterOverrides?.workMode ?? workModeFilter;
      const nextFilters: JobSearchFilters = {
        location:
          filterOverrides?.location !== undefined
            ? filterOverrides.location
            : locationInput.trim() || undefined,
        includeRemote: filterOverrides?.includeRemote ?? includeRemoteFilter,
        datePosted: filterOverrides?.datePosted ?? datePostedFilter,
        experience: filterOverrides?.experience ?? experienceFilter,
        employmentType:
          filterOverrides?.employmentType ?? employmentTypeFilter,
        salaryOnly: filterOverrides?.salaryOnly ?? salaryOnlyFilter,
        source: filterOverrides?.source ?? sourceFilter,
        sort: filterOverrides?.sort ?? sortOption,
      };

      setActiveQuery(q || "All Latest Jobs");
      setVisibleCount(filterOverrides?.preserveVisibleCount ?? PAGE_SIZE);
      setMobileView("list");
      setIsPostingExpanded(false);
      setAnalysisResult(null);
      setSavedApplied(false);
      setErrorMsg(null);
      setIsLoadingJobs(true);

      const {
        jobs: resolvedJobs,
        origin,
        sourcesQueried: nextSources,
        cachedFallback: nextCached,
        totalCorpus: nextCorpus,
        locations: nextLocations,
        relaxedSuggestions: nextRelaxed,
      } = await fetchJobs(
        settings.apiBaseUrl,
        q,
        nextWorkMode,
        nextFilters
      );

      if (seq !== searchSeqRef.current) return;

      setJobs(resolvedJobs);
      setJobsOrigin(origin);
      setSourcesQueried(nextSources);
      setCachedFallback(nextCached);
      setTotalCorpus(nextCorpus);
      setRelaxedSuggestions(nextRelaxed);
      if (nextLocations.length > 0) {
        setLiveLocations(nextLocations);
      }
      setSearchBatchKey((k) => k + 1);
      setIsLoadingJobs(false);

      const preferredJob = filterOverrides?.preserveJobId
        ? resolvedJobs.find((j) => j.id === filterOverrides.preserveJobId)
        : undefined;
      const nextSelectedJob = preferredJob ?? resolvedJobs[0] ?? null;
      restoredJobIdRef.current = null;

      if (nextSelectedJob) {
        setSelectedJob(nextSelectedJob);
        setWorkspaceDraft((prev) => ({
          ...prev,
          role: nextSelectedJob.title,
          company: nextSelectedJob.company,
          jobDescription: nextSelectedJob.fullDescription,
        }));
        rightPaneRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setSelectedJob(null);
      }
    },
    [
      datePostedFilter,
      employmentTypeFilter,
      experienceFilter,
      includeRemoteFilter,
      locationInput,
      salaryOnlyFilter,
      searchInput,
      setSelectedJob,
      setWorkspaceDraft,
      settings.apiBaseUrl,
      sortOption,
      sourceFilter,
      workModeFilter,
    ]
  );

  // Hydrate initial state from URL searchParams first, falling back to localStorage,
  // and re-sync if external URL navigation changes searchParams.
  const currentSearchString = searchParams.toString();
  React.useEffect(() => {
    if (
      hasInitializedRef.current &&
      lastSyncedSearchRef.current === currentSearchString
    ) {
      return;
    }

    hasInitializedRef.current = true;
    const stored = readStoredJobsUiState();
    const resolved = resolveInitialJobsUiState(searchParams, stored);

    setSearchInput(resolved.q);
    setLocationInput(resolved.location);
    setIncludeRemoteFilter(resolved.include_remote);
    if (
      resolved.location.trim() &&
      resolved.include_remote !== !isNonRemoteLocationQuery(resolved.location)
    ) {
      userToggledRemoteRef.current = true;
    } else {
      userToggledRemoteRef.current = false;
    }
    setWorkModeFilter(resolved.work_mode);
    setDatePostedFilter(resolved.date_posted);
    setExperienceFilter(resolved.experience);
    setEmploymentTypeFilter(resolved.employment_type);
    setSalaryOnlyFilter(resolved.salary_only);
    setSourceFilter(resolved.source);
    setSortOption(resolved.sort);
    setVisibleCount(resolved.visible_count);
    setIsFiltersOpen(resolved.filters_open);
    restoredJobIdRef.current = resolved.job_id;
    lastSyncedSearchRef.current = currentSearchString;
    setHasHydratedUiState(true);

    const timer = setTimeout(() => {
      void handleSearchJobs(resolved.q, {
        location: resolved.location,
        includeRemote: resolved.include_remote,
        datePosted: resolved.date_posted,
        experience: resolved.experience,
        employmentType: resolved.employment_type,
        salaryOnly: resolved.salary_only,
        source: resolved.source,
        sort: resolved.sort,
        workMode: resolved.work_mode,
        preserveVisibleCount: resolved.visible_count,
        preserveJobId: resolved.job_id,
      });
    }, 0);

    return () => clearTimeout(timer);
  }, [currentSearchString]); // eslint-disable-line react-hooks/exhaustive-deps

  // Dual-persist all filters, query, sort, selected job, and UI progress to URL + localStorage.
  React.useEffect(() => {
    if (!hasHydratedUiState) return;
    const persistedState: PersistedJobsUiState = {
      q: searchInput,
      location: locationInput,
      include_remote: includeRemoteFilter,
      work_mode: workModeFilter,
      date_posted: datePostedFilter,
      experience: experienceFilter,
      employment_type: employmentTypeFilter,
      salary_only: salaryOnlyFilter,
      source: sourceFilter,
      sort: sortOption,
      job_id: selectedJob?.id ?? restoredJobIdRef.current ?? null,
      visible_count: visibleCount,
      filters_open: isFiltersOpen,
    };
    writeStoredJobsUiState(persistedState);
    lastSyncedSearchRef.current = syncJobsUrlParams(persistedState);
  }, [
    hasHydratedUiState,
    searchInput,
    locationInput,
    includeRemoteFilter,
    workModeFilter,
    datePostedFilter,
    experienceFilter,
    employmentTypeFilter,
    salaryOnlyFilter,
    sourceFilter,
    sortOption,
    selectedJob?.id,
    visibleCount,
    isFiltersOpen,
  ]);

  const handleClearSearch = () => {
    setSearchInput("");
    void handleSearchJobs("");
  };

  const handleLocationInputChange = (value: string) => {
    const trimmed = value.trim();
    let nextIncludeRemote = includeRemoteFilter;
    if (!trimmed || !isNonRemoteLocationQuery(trimmed)) {
      userToggledRemoteRef.current = false;
      nextIncludeRemote = true;
      setIncludeRemoteFilter(true);
    } else if (!userToggledRemoteRef.current) {
      nextIncludeRemote = false;
      setIncludeRemoteFilter(false);
    }

    setLocationInput(value);
    setVisibleCount(PAGE_SIZE);
    setIsLocationDropdownOpen(true);

    if (locationAutocompleteDebounceRef.current) {
      clearTimeout(locationAutocompleteDebounceRef.current);
    }
    locationAutocompleteAbortRef.current?.abort();

    if (trimmed.length < 2) {
      setGlobalLocations([]);
    } else {
      const controller = new AbortController();
      locationAutocompleteAbortRef.current = controller;
      locationAutocompleteDebounceRef.current = setTimeout(() => {
        void fetchGlobalLocationSuggestions(trimmed, controller.signal).then(
          (suggestions) => {
            if (!controller.signal.aborted) {
              setGlobalLocations(suggestions);
            }
          }
        );
      }, 150);
    }

    if (locationDebounceRef.current) {
      clearTimeout(locationDebounceRef.current);
    }
    locationDebounceRef.current = setTimeout(() => {
      void handleSearchJobs(undefined, {
        location: trimmed,
        includeRemote: nextIncludeRemote,
      });
    }, 350);
  };

  const handleSelectLocation = (value: string) => {
    if (locationDebounceRef.current) {
      clearTimeout(locationDebounceRef.current);
    }
    if (locationAutocompleteDebounceRef.current) {
      clearTimeout(locationAutocompleteDebounceRef.current);
    }
    locationAutocompleteAbortRef.current?.abort();
    const trimmed = value.trim();
    if (!trimmed) {
      setGlobalLocations([]);
    }
    let nextIncludeRemote = includeRemoteFilter;
    if (!trimmed || !isNonRemoteLocationQuery(trimmed)) {
      userToggledRemoteRef.current = false;
      nextIncludeRemote = true;
      setIncludeRemoteFilter(true);
    } else if (!userToggledRemoteRef.current) {
      nextIncludeRemote = false;
      setIncludeRemoteFilter(false);
    }

    setLocationInput(value);
    setVisibleCount(PAGE_SIZE);
    setIsLocationDropdownOpen(false);
    void handleSearchJobs(undefined, {
      location: trimmed,
      includeRemote: nextIncludeRemote,
    });
  };

  const handleClearAllFilters = () => {
    if (locationDebounceRef.current) {
      clearTimeout(locationDebounceRef.current);
    }
    userToggledRemoteRef.current = false;
    setLocationInput("");
    setWorkModeFilter([]);
    setDatePostedFilter("any");
    setExperienceFilter([]);
    setEmploymentTypeFilter([]);
    setSourceFilter("All Sources");
    setSalaryOnlyFilter(false);
    setIncludeRemoteFilter(true);
    setSortOption("newest");
    setVisibleCount(PAGE_SIZE);
    void handleSearchJobs(undefined, {
      workMode: [],
      location: "",
      includeRemote: true,
      datePosted: "any",
      experience: [],
      employmentType: [],
      salaryOnly: false,
      source: "All Sources",
      sort: "newest",
    });
  };

  const handleSelectJob = React.useCallback(
    (job: LiveJobListing) => {
      restoredJobIdRef.current = null;
      setSelectedJob(job);
      setIsPostingExpanded(false);
      setAnalysisResult(null);
      setSavedApplied(false);
      setErrorMsg(null);
      setMobileView("details");
      setWorkspaceDraft((prev) => ({
        ...prev,
        role: job.title,
        company: job.company,
        jobDescription: job.fullDescription,
      }));
      rightPaneRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [setSelectedJob, setWorkspaceDraft]
  );

  const handleBackToList = () => {
    setMobileView("list");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleScrollToAnalyzer = () => {
    setIsPostingExpanded(true);
    setTimeout(() => {
      analyzerSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 60);
  };

  const handleFilePick = (file: File | null) => {
    if (!file) return;
    setErrorMsg(null);
    setUploadedFile(file);
    setResumeMode("upload");
  };

  const handleAnalyzeResume = async () => {
    if (!selectedJob) return;
    if (
      resumeMode === "upload" &&
      !uploadedFile &&
      !workspaceDraft.resumeText.trim()
    ) {
      setErrorMsg("Upload any PDF/resume file or switch to Paste Resume Text.");
      return;
    }
    if (resumeMode === "paste" && !workspaceDraft.resumeText.trim()) {
      setErrorMsg("Paste your resume text before checking your match score.");
      return;
    }

    setIsPostingExpanded(true);
    setErrorMsg(null);
    setSavedApplied(false);
    setAnalyzeStage(0);
    setIsAnalyzing(true);
    const startedAt = Date.now();

    try {
      const formData = new FormData();
      formData.append("provider", workspaceDraft.provider);
      formData.append("model", workspaceDraft.geminiModel);
      formData.append("jobTitle", selectedJob.title);
      formData.append("company", selectedJob.company);
      formData.append("jobDescription", selectedJob.fullDescription);
      formData.append(
        "prompt",
        customPrompt.trim() ||
          "Score how strong my resume is overall, score how well it matches this job description, and generate a tailored resume and cover letter."
      );

      if (resumeMode === "upload" && uploadedFile) {
        formData.append("file", uploadedFile);
      } else {
        formData.append("resumeText", workspaceDraft.resumeText);
      }

      const formatted = await analyzeResumePdf(formData);

      const elapsed = Date.now() - startedAt;
      if (elapsed < 1200) {
        await new Promise((resolve) => setTimeout(resolve, 1200 - elapsed));
      }

      setAnalysisResult(formatted);

      if (uploadedFile && formatted.extracted_resume_text) {
        addDocument({
          id: `doc-${crypto.randomUUID()}`,
          filename: uploadedFile.name,
          mime_type: uploadedFile.type || "application/pdf",
          size_bytes: uploadedFile.size,
          extracted_text: formatted.extracted_resume_text,
          provider_used: formatted.provider_used,
          created_at: new Date().toISOString(),
        });
      }

      const resolvedResume =
        formatted.extracted_resume_text || workspaceDraft.resumeText;

      setWorkspaceDraft((prev) => ({
        ...prev,
        resumeText: resolvedResume,
        result: formatted,
      }));

      addRunToHistory({
        role: selectedJob.title,
        company: selectedJob.company,
        provider: workspaceDraft.provider,
        gemini_model: formatted.provider_used || workspaceDraft.geminiModel,
        resume_text: resolvedResume,
        job_description: selectedJob.fullDescription,
        messages: [
          {
            role: "user",
            content:
              customPrompt.trim() ||
              `Analyze ${uploadedFile ? uploadedFile.name : "resume"} for ${selectedJob.title} @ ${selectedJob.company}`,
            timestamp: "Just now",
          },
          {
            role: "assistant",
            content: formatted.reply,
            timestamp: "Just now",
          },
        ],
        result: formatted,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to analyze resume."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleLaunchCreateResume = () => {
    if (!selectedJob) return;
    setWorkspaceDraft((prev) => ({
      ...prev,
      role: selectedJob.title,
      company: selectedJob.company,
      jobDescription: selectedJob.fullDescription,
    }));
    setIsLaunchingBuilder(true);
    setLaunchStep(0);

    setTimeout(() => setLaunchStep(1), 650);
    setTimeout(() => setLaunchStep(2), 1350);
    setTimeout(() => {
      router.push("/resume-builder?mode=create");
    }, 2150);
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

  const existingAppliedEntry = React.useMemo(() => {
    if (!selectedJob) return null;
    return (
      appliedJobs.find(
        (item) =>
          item.role === selectedJob.title &&
          item.company === selectedJob.company
      ) ?? null
    );
  }, [appliedJobs, selectedJob]);

  const isBookmarked = savedApplied || Boolean(existingAppliedEntry);

  const handleSaveToApplied = () => {
    if (!selectedJob || isBookmarked) return;
    saveToApplied({
      role: selectedJob.title,
      company: selectedJob.company,
      location: selectedJob.location,
      salary_range: selectedJob.salaryRange,
      source_url: selectedJob.sourceUrl,
      status: "Applied",
      fit_verdict: analysisResult?.fit_verdict ?? "Good Fit",
      resume_quality_score: analysisResult?.resume_quality_score,
      job_match_score: analysisResult?.job_match_score,
      matched_skills: analysisResult?.matched_skills ?? [],
      missing_skills: analysisResult?.missing_skills ?? [],
      tailored_resume:
        analysisResult?.tailored_resume ||
        "Not generated yet — click Re-tailor in Find Jobs or run Check Match Score.",
      cover_letter:
        analysisResult?.cover_letter ||
        "Not generated yet — run Check Match Score in Find Jobs to generate a tailored cover letter.",
      job_description: selectedJob.fullDescription,
    });
    setSavedApplied(true);
  };

  const handleToggleBookmark = () => {
    if (!selectedJob) return;
    if (existingAppliedEntry) {
      deleteAppliedJob(existingAppliedEntry.id);
      setSavedApplied(false);
      return;
    }
    if (savedApplied) {
      setSavedApplied(false);
      return;
    }
    handleSaveToApplied();
  };

  const handleApplyAndTrack = () => {
    if (!selectedJob) return;
    if (!isBookmarked) {
      handleSaveToApplied();
    }
    if (selectedVerifyUrl && typeof window !== "undefined") {
      window.open(selectedVerifyUrl, "_blank", "noopener,noreferrer");
    }
  };

  const isHydratingJobDetail = Boolean(
    selectedJob?.sourceUrl &&
      hydratingDetailUrl === selectedJob.sourceUrl.trim() &&
      (selectedJob.responsibilities.length === 0 ||
        selectedJob.requirements.length === 0)
  );

  React.useEffect(() => {
    if (!selectedJob) return;
    const applyUrl = selectedJob.sourceUrl?.trim() ?? "";
    const needsHydration =
      selectedJob.responsibilities.length === 0 ||
      selectedJob.requirements.length === 0;
    if (!needsHydration || !applyUrl.startsWith("http")) {
      return;
    }

    const applyHydratedResponse = (
      targetJob: LiveJobListing,
      detail: JobDetailHydrationResponse
    ) => {
      const mergedSelected = mergeHydratedJobDetail(targetJob, detail);
      if (mergedSelected.changed) {
        setSelectedJob(mergedSelected.job);
        setWorkspaceDraft((prev) =>
          prev.role === targetJob.title && prev.company === targetJob.company
            ? {
                ...prev,
                jobDescription: mergedSelected.job.fullDescription,
              }
            : prev
        );
      }
      setJobs((prevJobs) => {
        let anyUpdated = false;
        const nextJobs = prevJobs.map((item) => {
          if (item.id !== targetJob.id) return item;
          const mergedItem = mergeHydratedJobDetail(item, detail);
          if (mergedItem.changed) {
            anyUpdated = true;
            return mergedItem.job;
          }
          return item;
        });
        return anyUpdated ? nextJobs : prevJobs;
      });
    };

    const cached = jobDetailCacheRef.current.get(applyUrl);
    if (cached) {
      applyHydratedResponse(selectedJob, cached);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    const hydrateDetail = async () => {
      setHydratingDetailUrl(applyUrl);
      try {
        const response = await fetch(
          `/api/jobs/detail?url=${encodeURIComponent(applyUrl)}`,
          { signal: controller.signal }
        );
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const payload = (await response.json()) as Partial<JobDetailHydrationResponse>;
        if (cancelled) return;

        const normalized: JobDetailHydrationResponse = {
          fetched: Boolean(payload.fetched),
          fullDescription:
            typeof payload.fullDescription === "string"
              ? payload.fullDescription
              : "",
          responsibilities: Array.isArray(payload.responsibilities)
            ? payload.responsibilities.filter(
                (item): item is string =>
                  typeof item === "string" && item.trim().length > 0
              )
            : [],
          requirements: Array.isArray(payload.requirements)
            ? payload.requirements.filter(
                (item): item is string =>
                  typeof item === "string" && item.trim().length > 0
              )
            : [],
          benefits: Array.isArray(payload.benefits)
            ? payload.benefits.filter(
                (item): item is string =>
                  typeof item === "string" && item.trim().length > 0
              )
            : [],
          translatedFrom:
            typeof payload.translatedFrom === "string" &&
            payload.translatedFrom.trim().length > 0
              ? payload.translatedFrom.trim()
              : undefined,
        };

        jobDetailCacheRef.current.set(applyUrl, normalized);
        if (normalized.fetched) {
          applyHydratedResponse(selectedJob, normalized);
        }
      } catch (err: unknown) {
        if (
          cancelled ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          return;
        }
        jobDetailCacheRef.current.set(applyUrl, {
          fetched: false,
          fullDescription: "",
          responsibilities: [],
          requirements: [],
        });
      } finally {
        if (!cancelled) {
          setHydratingDetailUrl((prev) => (prev === applyUrl ? null : prev));
        }
      }
    };

    void hydrateDetail();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [selectedJob, setSelectedJob, setWorkspaceDraft]);

  const responsibilityItems = React.useMemo(
    () => (selectedJob ? getResponsibilityItems(selectedJob) : []),
    [selectedJob]
  );

  const baseFilteredJobs = React.useMemo(() => {
    return jobs.filter((job) => {
      if (!matchesLocationFilter(job, locationInput, includeRemoteFilter)) {
        return false;
      }
      if (!matchesDatePosted(job.postedAgo, datePostedFilter)) return false;
      if (!matchesExperience(job, experienceFilter)) return false;
      if (!matchesEmploymentType(job, employmentTypeFilter)) return false;
      if (!matchesSourceBoard(job, sourceFilter)) return false;
      if (salaryOnlyFilter && isSalaryMissing(job.salaryRange)) return false;
      return true;
    });
  }, [
    datePostedFilter,
    employmentTypeFilter,
    experienceFilter,
    includeRemoteFilter,
    jobs,
    locationInput,
    salaryOnlyFilter,
    sourceFilter,
  ]);

  const workModeCounts = React.useMemo(() => {
    return {
      All: baseFilteredJobs.length,
      Remote: baseFilteredJobs.filter((j) => j.workMode === "Remote").length,
      Hybrid: baseFilteredJobs.filter((j) => j.workMode === "Hybrid").length,
      "On-site": baseFilteredJobs.filter((j) => j.workMode === "On-site")
        .length,
    };
  }, [baseFilteredJobs]);

  const visibleJobs = React.useMemo(() => {
    const filtered = baseFilteredJobs.filter((job) =>
      matchesWorkMode(job, workModeFilter)
    );
    if (sortOption === "newest") {
      return [...filtered].sort(
        (a, b) =>
          parsePostedAgeMinutes(a.postedAgo) -
          parsePostedAgeMinutes(b.postedAgo)
      );
    }
    if (sortOption === "salary") {
      return [...filtered].sort(
        (a, b) =>
          extractSalaryNumeric(b.salaryRange) -
          extractSalaryNumeric(a.salaryRange)
      );
    }
    return filtered;
  }, [baseFilteredJobs, sortOption, workModeFilter]);

  const paginatedJobs = React.useMemo(
    () => visibleJobs.slice(0, visibleCount),
    [visibleCount, visibleJobs]
  );

  const remainingCount = Math.max(0, visibleJobs.length - paginatedJobs.length);

  const activeFilterCount =
    (datePostedFilter !== "any" ? 1 : 0) +
    (experienceFilter.length > 0 ? 1 : 0) +
    (employmentTypeFilter.length > 0 ? 1 : 0) +
    (sourceFilter !== "All Sources" ? 1 : 0) +
    (salaryOnlyFilter ? 1 : 0) +
    (locationInput.trim().length > 0 && !includeRemoteFilter ? 1 : 0);

  const zeroMatchRelaxations = React.useMemo<RelaxedSuggestion[]>(() => {
    if (visibleJobs.length > 0) return [];

    const countWithOverrides = (overrides: {
      location?: string;
      includeRemote?: boolean;
      datePosted?: DatePostedFilter;
      experience?: string[];
      employmentType?: string[];
      source?: string;
      salaryOnly?: boolean;
      workMode?: string[];
    }) => {
      const nextLoc = overrides.location ?? locationInput;
      const nextRemote = overrides.includeRemote ?? includeRemoteFilter;
      const nextDate = overrides.datePosted ?? datePostedFilter;
      const nextExp = overrides.experience ?? experienceFilter;
      const nextEmp = overrides.employmentType ?? employmentTypeFilter;
      const nextSource = overrides.source ?? sourceFilter;
      const nextSalary = overrides.salaryOnly ?? salaryOnlyFilter;
      const nextWorkMode = overrides.workMode ?? workModeFilter;

      return jobs.filter((job) => {
        if (!matchesLocationFilter(job, nextLoc, nextRemote)) return false;
        if (!matchesDatePosted(job.postedAgo, nextDate)) return false;
        if (!matchesExperience(job, nextExp)) return false;
        if (!matchesEmploymentType(job, nextEmp)) return false;
        if (!matchesSourceBoard(job, nextSource)) return false;
        if (nextSalary && isSalaryMissing(job.salaryRange)) return false;
        if (!matchesWorkMode(job, nextWorkMode)) return false;
        return true;
      }).length;
    };

    const candidates: RelaxedSuggestion[] = [];
    const seenKeys = new Set<string>();

    const pushCandidate = (item: RelaxedSuggestion) => {
      const key = `${item.filterKey}:${item.filterValue}`;
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      candidates.push(item);
    };

    if (employmentTypeFilter.length > 0) {
      pushCandidate({
        label: "Include All Job Types",
        filterKey: "employmentType",
        filterValue: "all",
        count: countWithOverrides({ employmentType: [] }),
      });
    }

    if (datePostedFilter === "24h") {
      const count7d = countWithOverrides({ datePosted: "7d" });
      if (count7d > 0) {
        pushCandidate({
          label: "Expand to Past 7 days",
          filterKey: "datePosted",
          filterValue: "7d",
          count: count7d,
        });
      } else {
        pushCandidate({
          label: "Expand to Any time",
          filterKey: "datePosted",
          filterValue: "any",
          count: countWithOverrides({ datePosted: "any" }),
        });
      }
    } else if (datePostedFilter === "7d") {
      const count30d = countWithOverrides({ datePosted: "30d" });
      if (count30d > 0) {
        pushCandidate({
          label: "Expand to Past 30 days",
          filterKey: "datePosted",
          filterValue: "30d",
          count: count30d,
        });
      } else {
        pushCandidate({
          label: "Expand to Any time",
          filterKey: "datePosted",
          filterValue: "any",
          count: countWithOverrides({ datePosted: "any" }),
        });
      }
    } else if (datePostedFilter === "30d") {
      pushCandidate({
        label: "Expand to Any time",
        filterKey: "datePosted",
        filterValue: "any",
        count: countWithOverrides({ datePosted: "any" }),
      });
    }

    if (experienceFilter.length > 0) {
      pushCandidate({
        label: "Include All Experience Levels",
        filterKey: "experience",
        filterValue: "all",
        count: countWithOverrides({ experience: [] }),
      });
    }

    if (workModeFilter.length > 0) {
      pushCandidate({
        label: "Include All Work Modes",
        filterKey: "workMode",
        filterValue: "All",
        count: countWithOverrides({ workMode: [] }),
      });
    }

    if (locationInput.trim() && !includeRemoteFilter) {
      pushCandidate({
        label: "Include Worldwide Remote",
        filterKey: "includeRemote",
        filterValue: "true",
        count: countWithOverrides({ includeRemote: true }),
      });
    }

    if (locationInput.trim()) {
      pushCandidate({
        label: "Anywhere (All Locations)",
        filterKey: "location",
        filterValue: "",
        count: countWithOverrides({ location: "" }),
      });
    }

    if (salaryOnlyFilter) {
      pushCandidate({
        label: "Include Unlisted Salaries",
        filterKey: "salaryOnly",
        filterValue: "false",
        count: countWithOverrides({ salaryOnly: false }),
      });
    }

    if (sourceFilter !== "All Sources") {
      pushCandidate({
        label: "Include All Sources",
        filterKey: "source",
        filterValue: "All Sources",
        count: countWithOverrides({ source: "All Sources" }),
      });
    }

    // Merge optional server-computed relaxed_suggestions from /api/jobs
    for (const srv of relaxedSuggestions) {
      const key = `${srv.filterKey}:${srv.filterValue}`;
      const existing = candidates.find(
        (c) => `${c.filterKey}:${c.filterValue}` === key
      );
      if (existing) {
        existing.count = Math.max(existing.count, srv.count);
      } else {
        pushCandidate(srv);
      }
    }

    return candidates
      .filter((c) => c.count > 0 || candidates.length <= 3)
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [
    datePostedFilter,
    employmentTypeFilter,
    experienceFilter,
    includeRemoteFilter,
    jobs,
    locationInput,
    relaxedSuggestions,
    salaryOnlyFilter,
    sourceFilter,
    visibleJobs.length,
    workModeFilter,
  ]);

  const handleApplyRelaxedFilter = (filterKey: string, filterValue: string) => {
    setVisibleCount(PAGE_SIZE);
    if (filterKey === "employmentType") {
      const next =
        filterValue === "all" || filterValue === ""
          ? []
          : filterValue
              .split(",")
              .map((v) => v.trim())
              .filter(Boolean);
      setEmploymentTypeFilter(next);
      void handleSearchJobs(undefined, { employmentType: next });
      return;
    }
    if (filterKey === "datePosted") {
      const next = filterValue as DatePostedFilter;
      setDatePostedFilter(next);
      void handleSearchJobs(undefined, { datePosted: next });
      return;
    }
    if (filterKey === "experience") {
      const next =
        filterValue === "all" || filterValue === ""
          ? []
          : filterValue
              .split(",")
              .map((v) => v.trim())
              .filter(Boolean);
      setExperienceFilter(next);
      void handleSearchJobs(undefined, { experience: next });
      return;
    }
    if (filterKey === "workMode") {
      const next =
        filterValue === "All" || filterValue === "all" || filterValue === ""
          ? []
          : filterValue
              .split(",")
              .map((v) => v.trim())
              .filter(Boolean);
      setWorkModeFilter(next);
      void handleSearchJobs(undefined, { workMode: next });
      return;
    }
    if (filterKey === "includeRemote") {
      const next = filterValue === "true";
      userToggledRemoteRef.current = next;
      setIncludeRemoteFilter(next);
      void handleSearchJobs(undefined, { includeRemote: next });
      return;
    }
    if (filterKey === "location") {
      const trimmed = filterValue.trim();
      let nextIncludeRemote = includeRemoteFilter;
      if (!trimmed || !isNonRemoteLocationQuery(trimmed)) {
        userToggledRemoteRef.current = false;
        nextIncludeRemote = true;
        setIncludeRemoteFilter(true);
      } else if (!userToggledRemoteRef.current) {
        nextIncludeRemote = false;
        setIncludeRemoteFilter(false);
      }
      setLocationInput(filterValue);
      void handleSearchJobs(undefined, {
        location: trimmed,
        includeRemote: nextIncludeRemote,
      });
      return;
    }
    if (filterKey === "salaryOnly") {
      const next = filterValue === "true";
      setSalaryOnlyFilter(next);
      void handleSearchJobs(undefined, { salaryOnly: next });
      return;
    }
    if (filterKey === "source") {
      setSourceFilter(filterValue);
      void handleSearchJobs(undefined, { source: filterValue });
    }
  };

  const locationDropdownItems = React.useMemo(() => {
    const merged: LocationFacet[] = [];
    const seen = new Set<string>();

    for (const item of liveLocations) {
      const key = item.label.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      if (key.includes("anywhere") || key === "remote · worldwide") continue;
      seen.add(key);
      merged.push(item);
    }

    for (const item of globalLocations) {
      const key = item.label.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      if (key.includes("anywhere") || key === "remote · worldwide") continue;
      seen.add(key);
      merged.push(item);
    }

    for (const hub of FALLBACK_LOCATION_HUBS) {
      const key = hub.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push({ label: hub, count: 0 });
    }

    const q = locationInput.trim().toLowerCase();
    if (!q) return merged.slice(0, 12);
    const matching = merged.filter((item) =>
      item.label.toLowerCase().includes(q)
    );
    // Keep live corpus facets (count > 0) ahead of global suggestions, then global matches
    return [
      ...matching.filter((item) => item.count > 0),
      ...matching.filter((item) => item.count === 0),
    ].slice(0, 14);
  }, [globalLocations, liveLocations, locationInput]);

  const selectedVerifyUrl = selectedJob ? getVerifyUrl(selectedJob) : "";
  const selectedVerifyDomain = selectedVerifyUrl
    ? getVerifyDomain(selectedVerifyUrl)
    : "";

  const uniqueSources = React.useMemo(
    () =>
      Array.from(
        new Set(sourcesQueried.map((src) => src.trim()).filter(Boolean))
      ),
    [sourcesQueried]
  );

  const sortText =
    sortOption === "newest"
      ? "Sorted newest-first"
      : sortOption === "salary"
        ? "Sorted by highest salary"
        : "Sorted by relevance";

  return (
    <div className="relative flex min-w-0 w-full flex-col gap-5 sm:gap-6">
      {/* Animated Transition Overlay to Resume Builder */}
      {isLaunchingBuilder && selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/85 p-4 animate-in fade-in duration-500">
          <div
            className={`${GLASS_SURFACE_CLASS} w-full max-w-md rounded-2xl p-6 shadow-2xl animate-in zoom-in-95 fade-in duration-500 sm:p-8`}
          >
            <div className="flex flex-col items-center gap-5 text-center">
              <div className="flex size-16 items-center justify-center animate-bounce">
                <AppIcon name="rocket" size={48} />
              </div>
              <div className="min-w-0 space-y-2">
                <span className="inline-flex items-center rounded-full border border-black/[0.09] bg-white/60 px-3 py-0.5 text-xs font-medium text-foreground/90 dark:border-white/[0.08] dark:bg-[#171920]">
                  Launching Resume Studio
                </span>
                <h2 className="font-heading text-xl font-semibold tracking-tight">
                  Preparing your workspace
                </h2>
                <p className="text-sm break-words text-muted-foreground">
                  {selectedJob.title} · {selectedJob.company}
                </p>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-[var(--accent,var(--primary))] transition-all duration-700 ease-out"
                  style={{
                    width:
                      launchStep === 0
                        ? "30%"
                        : launchStep === 1
                          ? "68%"
                          : "100%",
                  }}
                />
              </div>

              <div className="w-full space-y-3 text-left text-sm">
                {[
                  "Locking target job requirements",
                  "Importing skills & role context",
                  "Opening ATS Resume & Cover Letter Builder",
                ].map((label, idx) => (
                  <div
                    key={label}
                    className={`flex items-center gap-2.5 transition-all duration-500 ${
                      launchStep >= idx
                        ? "translate-x-0 opacity-100"
                        : "translate-x-1 opacity-35"
                    }`}
                  >
                    <AppIcon
                      name="check"
                      size={18}
                      className={launchStep >= idx ? "opacity-100" : "opacity-35"}
                    />
                    <span className="min-w-0 break-words">{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search Hero & Multi-Provider AI Selector */}
      <div
        className={`${GLASS_SURFACE_CLASS} relative z-20 min-w-0 rounded-2xl p-4 sm:p-6 animate-in fade-in duration-500`}
      >
        <div className="flex min-w-0 flex-col gap-5">
          <div className="flex min-w-0 flex-col justify-between gap-4 xl:flex-row xl:items-end">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.09] bg-white/60 px-3 py-0.5 text-xs font-medium text-foreground/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none">
                  <AppIcon name="sparkles" size={15} />
                  Find Jobs Workspace
                </span>
                <span className="inline-flex items-center rounded-full border border-black/[0.09] bg-white/50 px-3 py-0.5 text-xs font-medium text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920]">
                  Gemini &amp; Groq Free Tier
                </span>
                {jobsOrigin === "live" ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    <AppIcon name="satellite" size={15} className="animate-pulse" />
                    Live Scraped
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                    <AppIcon name="globe" size={15} />
                    Preview Catalog
                  </span>
                )}
              </div>
              <h1 className="font-heading text-xl font-semibold tracking-tight break-words sm:text-2xl lg:text-3xl">
                Find your next role &amp; check your fit
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                Search live aggregated postings, verify original listings, and
                upload any PDF resume for an instant AI match score.
              </p>
            </div>

            {/* Multi-Provider + Model Controls */}
            <div className="grid w-full min-w-0 gap-2.5 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] xl:w-[460px] xl:shrink-0">
              <div className="min-w-0 space-y-1">
                <Label
                  htmlFor="ai-provider-select"
                  className="text-xs font-medium text-muted-foreground"
                >
                  AI Provider
                </Label>
                <select
                  id="ai-provider-select"
                  value={workspaceDraft.provider}
                  onChange={(e) =>
                    handleProviderChange(e.target.value as ProviderId)
                  }
                  className={GLASS_SELECT_CLASS}
                >
                  {AI_PROVIDERS.map((prov) => (
                    <option
                      key={prov.id}
                      value={prov.id}
                      className="bg-background text-foreground"
                    >
                      {prov.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0 space-y-1">
                <Label
                  htmlFor="ai-model-select"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Model
                </Label>
                <select
                  id="ai-model-select"
                  value={workspaceDraft.geminiModel}
                  onChange={(e) =>
                    setWorkspaceDraft((prev) => ({
                      ...prev,
                      geminiModel: e.target.value,
                    }))
                  }
                  className={GLASS_SELECT_CLASS}
                >
                  {activeProviderConfig.models.map((m) => (
                    <option
                      key={m.id}
                      value={m.id}
                      className="bg-background text-foreground"
                    >
                      {m.label} · {m.tier}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (locationDebounceRef.current) {
                clearTimeout(locationDebounceRef.current);
              }
              setIsLocationDropdownOpen(false);
              void handleSearchJobs();
            }}
            className="flex min-w-0 flex-col gap-2.5 lg:flex-row lg:items-center"
          >
            <div className="flex h-10 min-w-0 flex-[1.2] items-center gap-2.5 rounded-full border border-black/[0.09] bg-white/60 px-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition-[background-color,border-color,box-shadow,transform,opacity] duration-200 focus-within:border-[var(--accent,var(--primary))]/55 focus-within:ring-2 focus-within:ring-[var(--accent,var(--primary))]/20 dark:border-white/[0.10] dark:bg-[#0b0d14] dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] dark:hover:border-white/[0.18] dark:focus-within:border-[var(--accent,var(--primary))] dark:focus-within:bg-[#0e121d] dark:focus-within:ring-2 dark:focus-within:ring-[var(--accent,var(--primary))]/25">
              <AppIcon name="search" size={17} />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                aria-label="Search role, company, or stack"
                placeholder="Search role, company, or stack (e.g. Frontend, React, Rust)..."
                className="min-w-0 flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/80 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={handleClearSearch}
                  className="shrink-0 rounded-full p-1 text-muted-foreground transition-colors hover:bg-black/[0.06] hover:text-foreground dark:hover:bg-white/[0.08]"
                >
                  <span aria-hidden="true" className="text-base leading-none">
                    ×
                  </span>
                </button>
              )}
            </div>

            {/* LinkedIn-Style Location Picker + Smart Area Autocomplete */}
            <div ref={locationDropdownRef} className="relative min-w-0 flex-1">
              <div className="flex h-10 min-w-0 items-center gap-2.5 rounded-full border border-black/[0.09] bg-white/60 px-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition-[background-color,border-color,box-shadow,transform,opacity] duration-200 focus-within:border-[var(--accent,var(--primary))]/55 focus-within:ring-2 focus-within:ring-[var(--accent,var(--primary))]/20 dark:border-white/[0.10] dark:bg-[#0b0d14] dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] dark:hover:border-white/[0.18] dark:focus-within:border-[var(--accent,var(--primary))] dark:focus-within:bg-[#0e121d] dark:focus-within:ring-2 dark:focus-within:ring-[var(--accent,var(--primary))]/25">
                <AppIcon name="location" size={17} />
                <input
                  type="text"
                  role="combobox"
                  value={locationInput}
                  onFocus={() => setIsLocationDropdownOpen(true)}
                  onChange={(e) => handleLocationInputChange(e.target.value)}
                  aria-label="Filter by location"
                  aria-autocomplete="list"
                  aria-controls="jobs-location-listbox"
                  aria-expanded={isLocationDropdownOpen}
                  placeholder="City, country, or Remote (e.g. San Francisco, London, India)..."
                  className="min-w-0 flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/80 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
                />
                {locationInput && (
                  <button
                    type="button"
                    aria-label="Clear location"
                    onClick={() => handleSelectLocation("")}
                    className="shrink-0 rounded-full p-1 text-muted-foreground transition-colors hover:bg-black/[0.06] hover:text-foreground dark:hover:bg-white/[0.08]"
                  >
                    <span aria-hidden="true" className="text-base leading-none">
                      ×
                    </span>
                  </button>
                )}
              </div>

              {isLocationDropdownOpen && (
                <div
                  id="jobs-location-listbox"
                  role="listbox"
                  aria-label="Suggested locations"
                  className="custom-scrollbar absolute left-0 right-0 top-full z-40 mt-2 max-h-72 overflow-y-auto rounded-2xl border border-black/[0.10] bg-white/95 p-1.5 shadow-2xl animate-in fade-in slide-in-from-top-1 duration-150 dark:border-white/[0.08] dark:bg-[#171920]"
                >
                  <button
                    type="button"
                    role="option"
                    aria-selected={!locationInput.trim()}
                    onClick={() => handleSelectLocation("")}
                    className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-black/[0.05] dark:hover:bg-white/[0.08] sm:text-sm"
                  >
                    <span className="flex items-center gap-2">
                      <AppIcon name="globe" size={16} />
                      <span>Anywhere (All Locations)</span>
                    </span>
                    {!locationInput.trim() && (
                      <span
                        aria-hidden="true"
                        className="text-xs font-semibold text-[var(--accent,var(--primary))]"
                      >
                        ✓
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    role="option"
                    aria-selected={
                      locationInput.trim().toLowerCase() ===
                      "remote · worldwide"
                    }
                    onClick={() => handleSelectLocation("Remote · Worldwide")}
                    className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-black/[0.05] dark:hover:bg-white/[0.08] sm:text-sm"
                  >
                    <span className="flex items-center gap-2">
                      <AppIcon name="satellite" size={16} />
                      <span>Remote · Worldwide</span>
                    </span>
                    {locationInput.trim().toLowerCase() ===
                      "remote · worldwide" && (
                      <span
                        aria-hidden="true"
                        className="text-xs font-semibold text-[var(--accent,var(--primary))]"
                      >
                        ✓
                      </span>
                    )}
                  </button>

                  {locationDropdownItems.length > 0 && (
                    <div className="my-1 border-t border-black/[0.07] pt-1 dark:border-white/[0.08]">
                      <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Top Hubs &amp; Live Areas
                      </p>
                      {locationDropdownItems.map((loc) => {
                        const isSelected =
                          locationInput.trim().toLowerCase() ===
                          loc.label.toLowerCase();
                        return (
                          <button
                            key={loc.label}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => handleSelectLocation(loc.label)}
                            className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs text-foreground transition-colors hover:bg-black/[0.05] dark:hover:bg-white/[0.08] sm:text-sm"
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <AppIcon name="location" size={15} />
                              <span className="truncate">{loc.label}</span>
                            </span>
                            {loc.count > 0 ? (
                              <span className="shrink-0 rounded-full border border-black/[0.08] bg-black/[0.04] px-2 py-0.5 text-[11px] font-medium text-muted-foreground dark:border-white/[0.08] dark:bg-[#111216]">
                                {loc.count}
                              </span>
                            ) : loc.type ? (
                              <span className="shrink-0 rounded-full border border-black/[0.06] bg-black/[0.03] px-2 py-0.5 text-[10px] font-medium capitalize text-muted-foreground/80 dark:border-white/[0.08] dark:bg-[#111216]">
                                {loc.type}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 lg:shrink-0">
              <Button
                type="submit"
                className={`${PRIMARY_PILL_SHIMMER_CLASS} h-10 flex-1 px-5 text-sm font-semibold lg:flex-initial`}
                disabled={isLoadingJobs}
              >
                <ShimmerSweep />
                {isLoadingJobs ? (
                  <span className="inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
                ) : (
                  <AppIcon name="search" size={17} />
                )}
                <span>Search Jobs</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                className={`${GLASS_CONTROL_CLASS} h-10 flex-1 px-4 text-sm font-medium lg:flex-initial`}
                disabled={isLoadingJobs}
                onClick={() => void handleSearchJobs("")}
              >
                <AppIcon
                  name="refresh"
                  size={17}
                  className={isLoadingJobs ? "animate-spin" : undefined}
                />
                <span>Browse All</span>
              </Button>
            </div>
          </form>

          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                Popular:
              </span>
              {ROLE_CHIPS.map((chip) => {
                const isActive =
                  activeQuery?.toLowerCase() === chip.toLowerCase();
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => void handleSearchJobs(chip)}
                    className={`inline-flex h-8 items-center px-3.5 text-xs font-medium ${
                      isActive ? PRIMARY_PILL_SHIMMER_CLASS : GLASS_PILL_CLASS
                    }`}
                  >
                    {isActive && <ShimmerSweep />}
                    <span className="relative z-10">{chip}</span>
                  </button>
                );
              })}
            </div>

            {/* Filters & Sort Controls */}
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                aria-expanded={isFiltersOpen}
                onClick={() => setIsFiltersOpen((prev) => !prev)}
                className={`inline-flex h-8 items-center gap-1.5 px-3.5 text-xs font-medium ${
                  isFiltersOpen || activeFilterCount > 0
                    ? PRIMARY_PILL_SHIMMER_CLASS
                    : GLASS_PILL_CLASS
                }`}
              >
                {(isFiltersOpen || activeFilterCount > 0) && <ShimmerSweep />}
                <AppIcon name="filter" size={16} className="relative z-10" />
                <span className="relative z-10">
                  Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
                </span>
              </button>

              <div ref={sortDropdownRef} className="relative">
                <button
                  type="button"
                  aria-expanded={isSortDropdownOpen}
                  onClick={() => setIsSortDropdownOpen((prev) => !prev)}
                  className={`inline-flex h-8 items-center gap-1.5 px-3.5 text-xs font-medium ${GLASS_PILL_CLASS}`}
                >
                  <span aria-hidden="true" className="text-xs leading-none">
                    ↑↓
                  </span>
                  <span>
                    {SORT_OPTIONS.find((s) => s.id === sortOption)?.label ??
                      "Relevance"}
                  </span>
                  <span
                    aria-hidden="true"
                    className="text-[10px] leading-none opacity-70"
                  >
                    ↓
                  </span>
                </button>
                {isSortDropdownOpen && (
                  <div
                    role="menu"
                    aria-label="Sort jobs"
                    className="absolute right-0 top-full z-40 mt-2 w-44 rounded-2xl border border-black/[0.10] bg-white/95 p-1.5 shadow-xl animate-in fade-in slide-in-from-top-1 duration-150 dark:border-white/[0.08] dark:bg-[#171920]"
                  >
                    {SORT_OPTIONS.map((opt) => {
                      const active = sortOption === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setSortOption(opt.id);
                            setVisibleCount(PAGE_SIZE);
                            setIsSortDropdownOpen(false);
                            void handleSearchJobs(undefined, { sort: opt.id });
                          }}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
                        >
                          <span>{opt.label}</span>
                          {active && (
                            <span
                              aria-hidden="true"
                              className="text-xs font-semibold text-[var(--accent,var(--primary))]"
                            >
                              ✓
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Progressive Glass Filter Drawer */}
          {isFiltersOpen && (
            <div className="rounded-2xl border border-black/[0.08] bg-white/55 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] animate-in fade-in slide-in-from-top-2 duration-200 dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Date Posted
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {DATE_POSTED_OPTIONS.map((opt) => {
                      const active = datePostedFilter === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setDatePostedFilter(opt.id);
                            setVisibleCount(PAGE_SIZE);
                            void handleSearchJobs(undefined, {
                              datePosted: opt.id,
                            });
                          }}
                          className={`inline-flex h-7 items-center px-2.5 text-[11px] font-medium ${
                            active
                              ? PRIMARY_PILL_SHIMMER_CLASS
                              : GLASS_PILL_CLASS
                          }`}
                        >
                          {active && <ShimmerSweep />}
                          <span className="relative z-10">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Experience Level
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {EXPERIENCE_OPTIONS.map((opt) => {
                      const active =
                        opt.id === "all"
                          ? experienceFilter.length === 0
                          : experienceFilter.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            const next = toggleMultiFilterValue(
                              experienceFilter,
                              opt.id
                            );
                            setExperienceFilter(next);
                            setVisibleCount(PAGE_SIZE);
                            void handleSearchJobs(undefined, {
                              experience: next,
                            });
                          }}
                          className={`inline-flex h-7 items-center px-2.5 text-[11px] font-medium ${
                            active
                              ? PRIMARY_PILL_SHIMMER_CLASS
                              : GLASS_PILL_CLASS
                          }`}
                        >
                          {active && <ShimmerSweep />}
                          <span className="relative z-10">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Employment Type
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {EMPLOYMENT_TYPE_OPTIONS.map((opt) => {
                      const active =
                        opt.id === "all"
                          ? employmentTypeFilter.length === 0
                          : employmentTypeFilter.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            const next = toggleMultiFilterValue(
                              employmentTypeFilter,
                              opt.id
                            );
                            setEmploymentTypeFilter(next);
                            setVisibleCount(PAGE_SIZE);
                            void handleSearchJobs(undefined, {
                              employmentType: next,
                            });
                          }}
                          className={`inline-flex h-7 items-center px-2.5 text-[11px] font-medium ${
                            active
                              ? PRIMARY_PILL_SHIMMER_CLASS
                              : GLASS_PILL_CLASS
                          }`}
                        >
                          {active && <ShimmerSweep />}
                          <span className="relative z-10">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="source-board-select"
                    className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    Source Board
                  </Label>
                  <select
                    id="source-board-select"
                    value={sourceFilter}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSourceFilter(val);
                      setVisibleCount(PAGE_SIZE);
                      void handleSearchJobs(undefined, { source: val });
                    }}
                    className={`${GLASS_SELECT_CLASS} h-8 text-xs`}
                  >
                    {SOURCE_BOARD_OPTIONS.map((board) => (
                      <option
                        key={board}
                        value={board}
                        className="bg-background text-foreground"
                      >
                        {board}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.07] pt-3 dark:border-white/[0.08]">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={salaryOnlyFilter}
                    onClick={() => {
                      const next = !salaryOnlyFilter;
                      setSalaryOnlyFilter(next);
                      setVisibleCount(PAGE_SIZE);
                      void handleSearchJobs(undefined, { salaryOnly: next });
                    }}
                    className={`inline-flex h-8 items-center gap-2 px-3.5 text-xs font-medium ${
                      salaryOnlyFilter
                        ? PRIMARY_PILL_SHIMMER_CLASS
                        : GLASS_PILL_CLASS
                    }`}
                  >
                    {salaryOnlyFilter && <ShimmerSweep />}
                    <span className="relative z-10">Salary Listed Only</span>
                  </button>

                  {locationInput.trim().length > 0 && (
                    <button
                      type="button"
                      role="switch"
                      aria-checked={includeRemoteFilter}
                      onClick={() => {
                        const next = !includeRemoteFilter;
                        userToggledRemoteRef.current = next;
                        setIncludeRemoteFilter(next);
                        setVisibleCount(PAGE_SIZE);
                        void handleSearchJobs(undefined, {
                          includeRemote: next,
                        });
                      }}
                      className={`inline-flex h-8 items-center gap-2 px-3.5 text-xs font-medium ${
                        includeRemoteFilter
                          ? PRIMARY_PILL_SHIMMER_CLASS
                          : GLASS_PILL_CLASS
                      }`}
                    >
                      {includeRemoteFilter && <ShimmerSweep />}
                      <span className="relative z-10">
                        Include Worldwide Remote
                      </span>
                    </button>
                  )}
                </div>

                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllFilters}
                    className={`${GLASS_PILL_CLASS} inline-flex h-8 items-center gap-1.5 px-3.5 text-xs font-medium`}
                  >
                    <span aria-hidden="true" className="text-sm leading-none">
                      ×
                    </span>
                    <span>Clear All Filters</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Loading State on Initial Fetch */}
      {isLoadingJobs && jobs.length === 0 ? (
        <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(310px,380px)_minmax(0,1fr)] xl:grid-cols-[390px_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="inline-block size-4 animate-spin rounded-full border-2 border-primary border-r-transparent" />
              Fetching up-to-date job postings...
            </div>
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-36 w-full rounded-xl" />
          </div>
          <div className="hidden min-w-0 lg:block">
            <Skeleton className="h-[540px] w-full rounded-xl" />
          </div>
        </div>
      ) : jobs.length === 0 ? (
        /* Pre-Search / Empty Fallback Ghost State */
        <div className="grid min-w-0 gap-5 md:grid-cols-3 animate-in fade-in slide-in-from-bottom-2 duration-500">
          <Card
            className={`${GLASS_SURFACE_CLASS} min-w-0 gap-2 border-dashed p-5 [--card-spacing:--spacing(5)] sm:p-6 sm:[--card-spacing:--spacing(6)]`}
          >
            <span className="inline-flex w-fit items-center rounded-full border border-black/[0.09] bg-white/60 px-2.5 py-0.5 text-xs font-medium text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920]">
              Step 1
            </span>
            <h2 className="font-heading mt-1 text-lg font-semibold">
              Search Live Openings
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Type any role above or click &ldquo;Browse All&rdquo; to query the
              Rust live scraper or preview catalog.
            </p>
          </Card>
          <Card
            className={`${GLASS_SURFACE_CLASS} min-w-0 gap-2 border-dashed p-5 [--card-spacing:--spacing(5)] sm:p-6 sm:[--card-spacing:--spacing(6)]`}
          >
            <span className="inline-flex w-fit items-center rounded-full border border-black/[0.09] bg-white/60 px-2.5 py-0.5 text-xs font-medium text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920]">
              Step 2
            </span>
            <h2 className="font-heading mt-1 text-lg font-semibold">
              Verify Posting &amp; Details
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Inspect salary, stack, and click &ldquo;Verify Posting ↗&rdquo;
              to confirm the real external listing.
            </p>
          </Card>
          <Card
            className={`${GLASS_SURFACE_CLASS} min-w-0 gap-2 border-dashed p-5 [--card-spacing:--spacing(5)] sm:p-6 sm:[--card-spacing:--spacing(6)]`}
          >
            <span className="inline-flex w-fit items-center rounded-full border border-black/[0.09] bg-white/60 px-2.5 py-0.5 text-xs font-medium text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920]">
              Step 3
            </span>
            <h2 className="font-heading mt-1 text-lg font-semibold">
              Upload PDF &amp; Get Match Score
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Upload any PDF resume for an AI match score using Gemini or
              Groq—or launch our ATS Resume Builder.
            </p>
          </Card>
        </div>
      ) : (
        <div className="flex min-w-0 flex-col gap-4">
          {/* Clean Filter & Source/Freshness Bar */}
          <div
            className={`${GLASS_SURFACE_CLASS} flex min-w-0 flex-col gap-3 rounded-xl p-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-4`}
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-heading text-base font-semibold text-foreground sm:text-lg">
                  Latest Jobs (
                  {totalCorpus > visibleJobs.length
                    ? `${visibleJobs.length.toLocaleString()} of ${totalCorpus.toLocaleString()}+ indexed`
                    : visibleJobs.length.toLocaleString()}
                  )
                </h2>
                {isLoadingJobs && (
                  <span className="inline-block size-4 animate-spin rounded-full border-2 border-primary border-r-transparent" />
                )}
                <span className="text-xs text-muted-foreground sm:text-sm">
                  ·{" "}
                  {activeQuery === "All Latest Jobs"
                    ? "All latest openings"
                    : `Results for "${activeQuery}"`}
                  {locationInput.trim() ? ` · ${locationInput.trim()}` : ""}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground sm:text-sm">
                {jobsOrigin === "live" ? (
                  uniqueSources.length > 0 ? (
                    <div
                      ref={sourcesDropdownRef}
                      className="relative inline-flex items-center"
                    >
                      <button
                        type="button"
                        aria-expanded={isSourcesDropdownOpen}
                        aria-controls="jobs-sources-popover"
                        onClick={() =>
                          setIsSourcesDropdownOpen((prev) => !prev)
                        }
                        className={`inline-flex h-6 items-center gap-1.5 px-2.5 text-xs font-medium ${GLASS_CONTROL_CLASS}`}
                      >
                        <span
                          aria-hidden="true"
                          className={`size-1.5 shrink-0 rounded-full ${
                            cachedFallback ? "bg-amber-500" : "bg-emerald-500"
                          }`}
                        />
                        <span>
                          {uniqueSources.length}{" "}
                          {cachedFallback ? "Cached" : "Live"}{" "}
                          {uniqueSources.length === 1 ? "Source" : "Sources"}
                        </span>
                        <span
                          aria-hidden="true"
                          className={`inline-block text-[10px] leading-none opacity-70 transition-transform duration-150 ${
                            isSourcesDropdownOpen ? "rotate-180" : ""
                          }`}
                        >
                          ↓
                        </span>
                      </button>

                      {isSourcesDropdownOpen && (
                        <div
                          id="jobs-sources-popover"
                          role="region"
                          aria-label="Queried job sources"
                          className="absolute left-0 top-full z-40 mt-2 w-[min(22rem,calc(100vw-3.75rem))] rounded-2xl border border-black/[0.10] bg-white/95 p-3 shadow-2xl animate-in fade-in slide-in-from-top-1 duration-150 sm:w-[26rem] lg:w-[34rem] dark:border-white/[0.08] dark:bg-[#171920]"
                        >
                          <div className="flex items-center justify-between gap-2 border-b border-black/[0.07] pb-2 dark:border-white/[0.08]">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span
                                aria-hidden="true"
                                className={`size-1.5 shrink-0 rounded-full ${
                                  cachedFallback
                                    ? "bg-amber-500"
                                    : "bg-emerald-500"
                                }`}
                              />
                              <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                {cachedFallback
                                  ? "Cached Scraper Sources"
                                  : "Live Sources Queried"}{" "}
                                ({uniqueSources.length})
                              </p>
                            </div>
                            <button
                              type="button"
                              aria-label="Close sources list"
                              onClick={() => setIsSourcesDropdownOpen(false)}
                              className="shrink-0 rounded-full p-1 text-muted-foreground transition-colors hover:bg-black/[0.06] hover:text-foreground dark:hover:bg-white/[0.08]"
                            >
                              <span
                                aria-hidden="true"
                                className="text-base leading-none"
                              >
                                ×
                              </span>
                            </button>
                          </div>
                          <div className="custom-scrollbar mt-2.5 max-h-64 overflow-y-auto pr-0.5">
                            <div className="flex flex-wrap gap-1.5">
                              {uniqueSources.map((source) => (
                                <SourceBoardBadge
                                  key={source}
                                  source={source}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-black/[0.09] bg-white/60 px-2.5 text-xs font-medium text-foreground/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none">
                      <span
                        aria-hidden="true"
                        className={`size-1.5 shrink-0 rounded-full ${
                          cachedFallback ? "bg-amber-500" : "bg-emerald-500"
                        }`}
                      />
                      {cachedFallback
                        ? "Cached Live Snapshot"
                        : "Live Multi-Board Scraper"}
                    </span>
                  )
                ) : (
                  <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                    <AppIcon name="globe" size={14} />
                    Preview Catalog
                  </span>
                )}
                <span>· {sortText}</span>
              </div>
            </div>

            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              {WORK_MODE_OPTIONS.map((mode) => {
                const isActive =
                  mode === "All"
                    ? workModeFilter.length === 0
                    : workModeFilter.includes(mode);
                return (
                  <Button
                    key={mode}
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-pressed={isActive}
                    onClick={() => {
                      const next = toggleMultiFilterValue(workModeFilter, mode);
                      setWorkModeFilter(next);
                      setVisibleCount(PAGE_SIZE);
                    }}
                    className={`h-8 px-3 text-xs font-medium ${
                      isActive ? PRIMARY_PILL_SHIMMER_CLASS : GLASS_PILL_CLASS
                    }`}
                  >
                    {isActive && <ShimmerSweep />}
                    <span className="relative z-10">
                      {mode} ({workModeCounts[mode]})
                    </span>
                  </Button>
                );
              })}
            </div>
          </div>

          {/* Sticky Mobile & Tablet View Switcher (< lg) */}
          <div className="sticky top-14 z-10 py-1.5 lg:hidden">
            <div
              role="tablist"
              aria-label="Jobs workspace view"
              className="grid w-full grid-cols-2 gap-1 rounded-full border border-black/[0.09] bg-white/60 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:border-white/[0.08] dark:bg-[#111216] dark:shadow-none"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mobileView === "list"}
                onClick={() => setMobileView("list")}
                className={`flex h-8 min-w-0 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-medium transition-[background-color,border-color,box-shadow,transform,opacity] sm:text-sm ${
                  mobileView === "list"
                    ? "bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <AppIcon name="briefcase" size={16} />
                <span className="truncate">
                  Jobs List ({visibleJobs.length})
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileView === "details"}
                disabled={!selectedJob}
                onClick={() => setMobileView("details")}
                className={`flex h-8 min-w-0 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-medium transition-[background-color,border-color,box-shadow,transform,opacity] disabled:opacity-50 sm:text-sm ${
                  mobileView === "details"
                    ? "bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <AppIcon name="resume" size={16} />
                <span className="truncate">Job Details</span>
              </button>
            </div>
          </div>

          {/* Responsive Master-Detail Workspace */}
          <div className="grid min-w-0 gap-6 lg:h-[calc(100vh-11.5rem)] lg:min-h-[540px] lg:grid-cols-[minmax(310px,380px)_minmax(0,1fr)] lg:overflow-hidden xl:grid-cols-[390px_minmax(0,1fr)]">
            {/* Left Pane: Scannable Job Cards */}
            <div
              className={`min-w-0 flex-col gap-3 lg:flex lg:h-full lg:overflow-hidden ${
                mobileView === "list" ? "flex" : "hidden lg:flex"
              }`}
            >
              <div
                key={searchBatchKey}
                className="custom-scrollbar flex min-w-0 flex-1 flex-col gap-2.5 p-0.5 lg:overflow-y-auto lg:pr-2.5"
              >
                {visibleJobs.length === 0 ? (
                  <Card className={`${GLASS_SURFACE_CLASS} min-w-0 border-dashed p-5 sm:p-6`}>
                    <div className="flex flex-col items-center gap-4 py-4 text-center">
                      <AppIcon name="mag" size={44} />
                      <div className="space-y-1">
                        <p className="font-heading text-base font-semibold text-foreground">
                          No jobs matched your active filters
                        </p>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          Relax one filter below to immediately recover matching roles.
                        </p>
                      </div>

                      {zeroMatchRelaxations.length > 0 && (
                        <div className="flex w-full flex-col gap-2 pt-1">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Relax 1 Filter
                          </span>
                          <div className="flex flex-wrap items-center justify-center gap-2">
                            {zeroMatchRelaxations.map((rel) => (
                              <button
                                key={`${rel.filterKey}:${rel.filterValue}`}
                                type="button"
                                onClick={() =>
                                  handleApplyRelaxedFilter(
                                    rel.filterKey,
                                    rel.filterValue
                                  )
                                }
                                className={`${GLASS_PILL_CLASS} inline-flex h-8 items-center gap-1.5 px-3 text-xs font-medium text-foreground`}
                              >
                                <span>{rel.label}</span>
                                {rel.count > 0 && (
                                  <span className="rounded-full bg-[var(--accent,var(--primary))]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent,var(--primary))]">
                                    {rel.count}
                                  </span>
                                )}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className={`${GLASS_CONTROL_CLASS} h-9 px-4 text-xs font-medium`}
                          onClick={handleClearAllFilters}
                        >
                          Clear All Filters
                        </Button>
                        {searchInput.trim() && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className={`${GLASS_CONTROL_CLASS} h-9 px-4 text-xs font-medium`}
                            onClick={handleClearSearch}
                          >
                            Browse All Roles
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                ) : (
                  <>
                    {paginatedJobs.map((job, idx) => (
                      <JobListCard
                        key={job.id}
                        job={job}
                        idx={idx}
                        isSelected={selectedJob?.id === job.id}
                        onSelect={handleSelectJob}
                      />
                    ))}
                    {remainingCount > 0 && (
                      <div className="flex justify-center pt-1 pb-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setVisibleCount((prev) => prev + PAGE_SIZE)
                          }
                          className={`${GLASS_CONTROL_CLASS} h-9 px-4 text-xs font-medium`}
                        >
                          Show {Math.min(PAGE_SIZE, remainingCount)} more jobs (
                          {remainingCount.toLocaleString()} remaining)
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Right Pane: Full Job Details -> Embedded PDF Fit Analyzer -> Match Score */}
            <div
              ref={rightPaneRef}
              className={`custom-scrollbar min-w-0 flex-col gap-6 p-0.5 lg:flex lg:h-full lg:overflow-y-auto lg:pr-2.5 ${
                mobileView === "details" ? "flex" : "hidden lg:flex"
              }`}
            >
              {/* Back to List Button on Mobile & Tablet */}
              <div className="flex flex-wrap items-center justify-between gap-2 lg:hidden">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleBackToList}
                  className={`${GLASS_CONTROL_CLASS} h-8 gap-1.5 px-3 text-xs font-medium`}
                >
                  <span aria-hidden="true" className="text-base leading-none">
                    ‹
                  </span>
                  Back to all jobs ({visibleJobs.length})
                </Button>
                {selectedJob && (
                  <SourceBoardBadge
                    source={selectedJob.source}
                    className="max-w-[160px]"
                  />
                )}
              </div>

              {selectedJob && (
                <div
                  key={selectedJob.id}
                  className="flex min-w-0 flex-col gap-6 animate-in fade-in slide-in-from-right-3 duration-400"
                >
                  {/* 1. Calm Reference-Inspired Job Detail Card */}
                  <Card
                    className={`@container relative ${GLASS_SURFACE_CLASS} min-w-0 gap-0 p-6 [--card-spacing:--spacing(6)] sm:p-8 sm:[--card-spacing:--spacing(8)] lg:p-10`}
                  >
                    {/* Top-right corner: Bookmark/Save toggle + Applied To badge */}
                    <div className="absolute top-4 right-4 z-10 flex items-center gap-2 sm:top-6 sm:right-6">
                      {isBookmarked && (
                        <Link
                          href="/applied"
                          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-3 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-500/20 dark:text-emerald-300"
                        >
                          <span className="size-1.5 rounded-full bg-emerald-500" />
                          Applied To
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={handleToggleBookmark}
                        aria-label={
                          isBookmarked
                            ? "Remove from Applied To"
                            : "Save to Applied To"
                        }
                        title={
                          isBookmarked
                            ? "Saved in Applied To (click to remove)"
                            : "Save to Applied To"
                        }
                        className={`inline-flex size-9 items-center justify-center ${GLASS_CONTROL_CLASS} ${
                          isBookmarked
                            ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : "text-foreground/85"
                        }`}
                      >
                        {isBookmarked ? (
                          <AppIcon name="check" size={17} />
                        ) : (
                          <AppIcon name="bookmark" size={17} />
                        )}
                      </button>
                    </div>

                    {/* Centered Reference Header: Dual Overlapping Circular Icons + Title + Salary + Pills */}
                    <div className="mx-auto flex w-full max-w-2xl flex-col items-center pt-10 text-center sm:pt-2">
                      <DualCircularJobIcons
                        company={selectedJob.company}
                        companyInitials={selectedJob.companyInitials}
                        source={selectedJob.source}
                      />

                      <h2 className="font-heading mt-5 text-xl font-semibold tracking-tight break-words text-foreground sm:text-2xl">
                        {selectedJob.title}
                      </h2>

                      {isSalaryMissing(selectedJob.salaryRange) ? (
                        <p className="mt-1.5 text-sm font-normal text-muted-foreground/80 sm:text-base">
                          Salary not provided by company
                        </p>
                      ) : (
                        <p className="mt-1.5 text-sm font-medium text-muted-foreground sm:text-base">
                          {selectedJob.salaryRange}
                        </p>
                      )}

                      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                        {[
                          selectedJob.location,
                          selectedJob.workMode,
                          selectedJob.employmentType,
                          selectedJob.postedAgo,
                        ]
                          .filter(Boolean)
                          .map((pill, idx) => (
                            <span
                              key={`${pill}-${idx}`}
                              className="rounded-full border border-black/[0.08] bg-white/60 px-3 py-1 text-xs font-medium text-foreground/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none"
                            >
                              {pill}
                            </span>
                          ))}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <AppIcon name="globe" size={15} />
                          <span>
                            Source: {selectedJob.source} · {selectedVerifyDomain}
                          </span>
                        </span>
                        <span aria-hidden="true" className="text-muted-foreground/40">
                          •
                        </span>
                        <a
                          href={selectedVerifyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Open original posting on ${selectedVerifyDomain}`}
                          className="inline-flex items-center gap-1 font-medium text-[var(--accent,var(--primary))] underline-offset-4 hover:underline"
                        >
                          <span>Verify Posting ↗</span>
                        </a>
                      </div>

                      {/* Primary Apply & Track + Mark as Applied Actions */}
                      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                        <Button
                          type="button"
                          onClick={handleApplyAndTrack}
                          title={`Open ${selectedVerifyDomain} in a new tab and track in Applied To`}
                          className={`${PRIMARY_PILL_SHIMMER_CLASS} h-9 gap-1.5 px-4 text-xs font-semibold sm:text-sm`}
                        >
                          <ShimmerSweep />
                          <AppIcon name="rocket" size={16} className="relative z-10" />
                          <span className="relative z-10">Apply &amp; Track ↗</span>
                        </Button>

                        <Button
                          type="button"
                          variant="ghost"
                          onClick={handleToggleBookmark}
                          aria-pressed={isBookmarked}
                          className={`${GLASS_CONTROL_CLASS} h-9 gap-1.5 px-3.5 text-xs font-medium sm:text-sm ${
                            isBookmarked
                              ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300"
                              : ""
                          }`}
                        >
                          {isBookmarked ? (
                            <>
                              <AppIcon name="check" size={16} />
                              <span>Applied ✓</span>
                            </>
                          ) : (
                            <>
                              <AppIcon name="applied" size={16} />
                              <span>Mark as Applied</span>
                            </>
                          )}
                        </Button>

                        {isBookmarked && (
                          <Link
                            href="/applied"
                            className="inline-flex h-9 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-300"
                          >
                            View in Applied To →
                          </Link>
                        )}
                      </div>
                    </div>

                    {/* Restrained Overview + Numbered Responsibilities */}
                    <div className="mx-auto mt-8 w-full max-w-2xl space-y-6">
                      {selectedJob.translatedFrom && (
                        <div className="flex items-start gap-2.5 rounded-xl border border-black/[0.08] bg-white/55 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none">
                          <AppIcon name="globe" size={16} className="mt-0.5 shrink-0" />
                          <p className="min-w-0">
                            Translated from {selectedJob.translatedFrom} into English — see{" "}
                            {selectedVerifyUrl ? (
                              <a
                                href={selectedVerifyUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-foreground underline decoration-black/25 underline-offset-4 transition-colors hover:text-[var(--accent,var(--primary))] hover:decoration-[var(--accent,var(--primary))] dark:decoration-white/25"
                              >
                                <span>the original job posting</span>
                                <span aria-hidden="true" className="text-xs leading-none">
                                  ↗
                                </span>
                              </a>
                            ) : (
                              "the original job posting"
                            )}{" "}
                            for more details.
                          </p>
                        </div>
                      )}

                      <div className="min-w-0 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-heading text-sm font-semibold text-foreground sm:text-base">
                            Job Description
                          </h3>
                          {(selectedJob.summary ||
                            selectedJob.fullDescription ||
                            responsibilityItems.length > 0 ||
                            selectedJob.requirements.length > 0) && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                const parts: string[] = [
                                  `${selectedJob.title} — ${selectedJob.company}`,
                                  [
                                    selectedJob.location,
                                    selectedJob.workMode,
                                    selectedJob.salaryRange &&
                                    selectedJob.salaryRange !== "Not provided"
                                      ? selectedJob.salaryRange
                                      : "",
                                  ]
                                    .filter(Boolean)
                                    .join(" · "),
                                ];
                                const desc = (
                                  selectedJob.fullDescription ||
                                  selectedJob.summary ||
                                  ""
                                ).trim();
                                if (desc) {
                                  parts.push("", desc);
                                }
                                if (responsibilityItems.length > 0) {
                                  parts.push(
                                    "",
                                    "Responsibilities:",
                                    ...responsibilityItems.map((r) => `- ${r}`)
                                  );
                                }
                                if (selectedJob.requirements.length > 0) {
                                  parts.push(
                                    "",
                                    "Requirements:",
                                    ...selectedJob.requirements.map(
                                      (req) => `- ${req}`
                                    )
                                  );
                                }
                                void handleCopy(
                                  "job-description",
                                  parts.join("\n").trim()
                                );
                              }}
                              className={`h-7 px-2.5 text-xs ${GLASS_CONTROL_CLASS}`}
                            >
                              {copiedKey === "job-description" ? (
                                <>
                                  <AppIcon name="check" size={15} />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <AppIcon name="copy" size={15} />
                                  Copy Description
                                </>
                              )}
                            </Button>
                          )}
                        </div>
                        {selectedJob.summary || selectedJob.fullDescription ? (
                          <p className="text-sm leading-relaxed break-words text-muted-foreground">
                            {selectedJob.summary || selectedJob.fullDescription}
                          </p>
                        ) : (
                          <p className="text-sm leading-relaxed text-muted-foreground/80 italic">
                            No job description was provided by the company on this listing.
                          </p>
                        )}
                      </div>

                      <div className="min-w-0 space-y-3">
                        <h3 className="font-heading text-sm font-semibold text-foreground sm:text-base">
                          Responsibilities
                        </h3>

                        {responsibilityItems.length === 0 ? (
                          isHydratingJobDetail ? (
                            <div className="flex items-center gap-2.5 rounded-xl border border-black/[0.07] bg-white/40 px-4 py-3 text-sm leading-relaxed text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920]">
                              <span className="inline-block size-4 shrink-0 animate-spin rounded-full border-2 border-[var(--accent,var(--primary))] border-r-transparent" />
                              <span>
                                Loading full responsibilities &amp; requirements from posting...
                              </span>
                            </div>
                          ) : (
                          <div className="space-y-4">
                            <p className="rounded-xl border border-black/[0.07] bg-white/40 px-4 py-3 text-sm leading-relaxed text-muted-foreground/80 dark:border-white/[0.08] dark:bg-[#171920]">
                              Responsibilities were not provided by the company on this listing.
                            </p>
                            {!isPostingExpanded && (
                              <div className="flex justify-center pt-1">
                                <Button
                                  type="button"
                                  onClick={() => setIsPostingExpanded(true)}
                                  className={`${PRIMARY_PILL_SHIMMER_CLASS} h-10 px-6 text-sm font-semibold`}
                                >
                                  <ShimmerSweep />
                                  <span className="relative z-10">
                                    View Full Posting
                                  </span>
                                </Button>
                              </div>
                            )}
                          </div>
                          )
                        ) : !isPostingExpanded ? (
                          <div>
                            <ol className="mask-fade-bottom space-y-3 pb-4">
                              {responsibilityItems
                                .slice(0, 5)
                                .map((item, idx) => (
                                  <li
                                    key={`${idx}-${item.slice(0, 24)}`}
                                    className="flex min-w-0 items-start gap-3 text-sm leading-relaxed text-muted-foreground"
                                  >
                                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border border-black/[0.08] bg-white/70 text-xs font-medium text-foreground/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:border-white/[0.08] dark:bg-[#171920] dark:text-foreground/85 dark:shadow-none">
                                      {idx + 1}
                                    </span>
                                    <span className="min-w-0 break-words">
                                      {item}
                                    </span>
                                  </li>
                                ))}
                            </ol>

                            <div className="-mt-2 relative z-10 flex justify-center">
                              <Button
                                type="button"
                                onClick={() => setIsPostingExpanded(true)}
                                className={`${PRIMARY_PILL_SHIMMER_CLASS} h-10 px-6 text-sm font-semibold`}
                              >
                                <ShimmerSweep />
                                <span className="relative z-10">
                                  View Full Posting
                                </span>
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <ol className="space-y-3">
                            {responsibilityItems.map((item, idx) => (
                              <li
                                key={`${idx}-${item.slice(0, 24)}`}
                                className="flex min-w-0 items-start gap-3 text-sm leading-relaxed text-muted-foreground"
                              >
                                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border border-black/[0.08] bg-white/70 text-xs font-medium text-foreground/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:border-white/[0.08] dark:bg-[#171920] dark:text-foreground/85 dark:shadow-none">
                                  {idx + 1}
                                </span>
                                <span className="min-w-0 break-words">
                                  {item}
                                </span>
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>

                      {/* Progressive Disclosure: Full Posting Details & Action Pills */}
                      {isPostingExpanded && (
                        <div className="space-y-6 border-t border-black/[0.08] pt-6 animate-in fade-in slide-in-from-bottom-2 duration-300 dark:border-white/[0.08]">
                          {/* Action Pills Bar */}
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <Button
                              type="button"
                              onClick={handleLaunchCreateResume}
                              className={`${PRIMARY_PILL_SHIMMER_CLASS} h-9 gap-2 px-4 text-xs font-semibold sm:text-sm`}
                            >
                              <ShimmerSweep />
                              <AppIcon name="edit" size={16} className="relative z-10" />
                              <span className="relative z-10">Create Tailored Resume</span>
                              <span aria-hidden="true" className="relative z-10 text-sm leading-none">
                                ›
                              </span>
                            </Button>

                            <Button
                              type="button"
                              variant="ghost"
                              onClick={handleScrollToAnalyzer}
                              className={`${GLASS_CONTROL_CLASS} h-9 gap-1.5 px-4 text-xs font-medium sm:text-sm`}
                            >
                              <AppIcon name="sparkles" size={16} />
                              <span>Analyze PDF Fit</span>
                            </Button>

                            <Button
                              type="button"
                              onClick={handleApplyAndTrack}
                              title={`Open ${selectedVerifyDomain} in a new tab and track in Applied To`}
                              className={`${PRIMARY_PILL_SHIMMER_CLASS} h-9 gap-1.5 px-4 text-xs font-semibold sm:text-sm`}
                            >
                              <ShimmerSweep />
                              <AppIcon name="rocket" size={16} className="relative z-10" />
                              <span className="relative z-10">
                                Apply &amp; Track ↗
                              </span>
                            </Button>

                            <Button
                              type="button"
                              variant="ghost"
                              onClick={handleToggleBookmark}
                              aria-pressed={isBookmarked}
                              className={`${GLASS_CONTROL_CLASS} h-9 gap-1.5 px-3.5 text-xs font-medium sm:text-sm ${
                                isBookmarked
                                  ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300"
                                  : ""
                              }`}
                            >
                              {isBookmarked ? (
                                <>
                                  <AppIcon name="check" size={16} />
                                  <span>Applied ✓</span>
                                </>
                              ) : (
                                <>
                                  <AppIcon name="applied" size={16} />
                                  <span>Mark as Applied</span>
                                </>
                              )}
                            </Button>

                            {isBookmarked && (
                              <Link
                                href="/applied"
                                className="inline-flex h-9 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-300"
                              >
                                View in Applied To →
                              </Link>
                            )}

                            <Button
                              variant="ghost"
                              className={`${GLASS_CONTROL_CLASS} h-9 gap-1.5 px-4 text-xs font-medium sm:text-sm`}
                              nativeButton={false}
                              render={
                                <a
                                  href={selectedVerifyUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={`Open original posting on ${selectedVerifyDomain}`}
                                />
                              }
                            >
                              <span>Verify Posting ↗</span>
                            </Button>

                            <Button
                              type="button"
                              variant="ghost"
                              onClick={() => {
                                setIsPostingExpanded(false);
                                rightPaneRef.current?.scrollTo({
                                  top: 0,
                                  behavior: "smooth",
                                });
                              }}
                              className={`${GLASS_PILL_CLASS} h-9 gap-1.5 px-3.5 text-xs font-medium`}
                            >
                              <span aria-hidden="true" className="text-xs leading-none">
                                ↑
                              </span>
                              <span>Show Less</span>
                            </Button>
                          </div>

                          {/* Requirements */}
                          <div className="min-w-0 space-y-3 rounded-2xl border border-black/[0.08] bg-white/45 p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#171920]">
                            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              Requirements
                            </div>
                            {selectedJob.requirements.length > 0 ? (
                              <ul className="space-y-2.5 text-sm leading-relaxed text-muted-foreground">
                                {selectedJob.requirements.map((item) => (
                                  <li key={item} className="flex min-w-0 gap-2">
                                    <span className="shrink-0 text-[var(--accent,var(--primary))]">
                                      •
                                    </span>
                                    <span className="min-w-0 break-words">
                                      {item}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            ) : isHydratingJobDetail ? (
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <span className="inline-block size-3.5 shrink-0 animate-spin rounded-full border-2 border-[var(--accent,var(--primary))] border-r-transparent" />
                                <span>
                                  Loading full responsibilities &amp; requirements from posting...
                                </span>
                              </div>
                            ) : (
                              <p className="text-sm text-muted-foreground/80">
                                Not provided by company
                              </p>
                            )}
                          </div>

                          {/* Full Posting Description (when available) */}
                          {selectedJob.fullDescription.trim().length > 0 && (
                            <div className="min-w-0 space-y-3 rounded-2xl border border-black/[0.08] bg-white/45 p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#171920]">
                              <div className="flex items-center justify-between gap-2">
                                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                  Full Posting Description
                                </div>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    void handleCopy(
                                      "full-posting-description",
                                      selectedJob.fullDescription
                                    )
                                  }
                                  className={`h-7 px-2.5 text-xs ${GLASS_CONTROL_CLASS}`}
                                >
                                  {copiedKey === "full-posting-description" ? (
                                    <>
                                      <AppIcon name="check" size={15} />
                                      Copied
                                    </>
                                  ) : (
                                    <>
                                      <AppIcon name="copy" size={15} />
                                      Copy
                                    </>
                                  )}
                                </Button>
                              </div>
                              <div className="custom-scrollbar max-h-80 overflow-y-auto pr-2 text-sm leading-relaxed break-words whitespace-pre-wrap text-muted-foreground">
                                {selectedJob.fullDescription}
                              </div>
                            </div>
                          )}

                          {/* Benefits & Perks */}
                          <div className="min-w-0 space-y-3 rounded-2xl border border-black/[0.08] bg-white/45 p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#171920]">
                            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              <AppIcon name="star" size={18} />
                              Benefits &amp; Perks
                            </div>
                            {selectedJob.benefits.length > 0 ? (
                              <div className="flex min-w-0 flex-wrap gap-2">
                                {selectedJob.benefits.map((b) => (
                                  <span
                                    key={b}
                                    className="max-w-full rounded-full border border-black/[0.08] bg-white/60 px-3 py-1 text-left text-xs leading-snug text-foreground/85 whitespace-normal break-words dark:border-white/[0.08] dark:bg-[#111216]"
                                  >
                                    {b}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="text-sm text-muted-foreground/80">
                                Not provided by company
                              </p>
                            )}
                          </div>

                          {/* Job Highlights */}
                          <div className="min-w-0 space-y-3">
                            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              <AppIcon name="sparkles" size={18} />
                              Job Highlights
                            </div>
                            <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                              <div className="min-w-0 rounded-2xl border border-black/[0.08] bg-white/45 p-4 dark:border-white/[0.08] dark:bg-[#171920]">
                                <div className="text-xs font-medium text-muted-foreground">
                                  Company &amp; Board
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                                  <span>{selectedJob.company}</span>
                                  <SourceBoardBadge source={selectedJob.source} />
                                </div>
                              </div>
                              {selectedJob.highlights.map((item) => (
                                <div
                                  key={item.label}
                                  className="min-w-0 rounded-2xl border border-black/[0.08] bg-white/45 p-4 transition-colors hover:bg-white/60 dark:border-white/[0.08] dark:bg-[#171920] dark:hover:bg-[#1e212b]"
                                >
                                  <div className="text-xs font-medium text-muted-foreground">
                                    {item.label}
                                  </div>
                                  <div className="mt-1 text-sm font-semibold leading-snug break-words text-foreground">
                                    {item.value}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Core Skills */}
                          <div className="min-w-0 space-y-2.5">
                            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              Core Skills
                            </div>
                            {selectedJob.tags.length > 0 ? (
                              <div className="flex min-w-0 flex-wrap gap-2">
                                {selectedJob.tags.map((tag) => (
                                  <span
                                    key={tag}
                                    className="max-w-full rounded-full border border-black/[0.08] bg-white/60 px-3 py-1 text-xs leading-snug font-medium text-foreground/90 whitespace-normal break-words dark:border-white/[0.08] dark:bg-[#171920]"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="text-sm text-muted-foreground/80">
                                Not provided by company
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </Card>

                  {/* 2. Embedded PDF Fit Analyzer & Results (Revealed when View Full Posting is active) */}
                  {isPostingExpanded && (
                    <>
                      <div ref={analyzerSectionRef} id="pdf-fit-analyzer">
                    <Card
                      className={`${GLASS_SURFACE_CLASS} min-w-0 gap-5 p-5 [--card-spacing:--spacing(5)] sm:p-7 sm:[--card-spacing:--spacing(7)]`}
                    >
                      <div className="flex min-w-0 flex-col justify-between gap-3 sm:flex-row sm:items-start">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <h3 className="font-heading text-lg font-semibold tracking-tight">
                            Check Your Resume Match Score
                          </h3>
                          <p className="text-sm leading-relaxed break-words text-muted-foreground">
                            Upload any PDF resume to see how well it matches{" "}
                            <span className="font-medium text-foreground">
                              {selectedJob.title}
                            </span>{" "}
                            at {selectedJob.company}, or create a tailored ATS
                            resume from scratch.
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={handleLaunchCreateResume}
                          className={`${GLASS_CONTROL_CLASS} h-9 w-fit shrink-0 gap-1.5 px-3.5 text-xs font-medium`}
                        >
                          <AppIcon name="edit" size={16} />
                          Create Resume
                          <span aria-hidden="true" className="text-sm leading-none">
                            ›
                          </span>
                        </Button>
                      </div>

                      {errorMsg && (
                        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive animate-in fade-in duration-300">
                          <span className="flex min-w-0 flex-1 items-center gap-2 break-words">
                            <AppIcon name="warning" size={18} />
                            <span className="min-w-0 break-words">
                              {errorMsg}
                            </span>
                          </span>
                          <Button
                            size="xs"
                            variant="ghost"
                            onClick={() => setErrorMsg(null)}
                          >
                            Dismiss
                          </Button>
                        </div>
                      )}

                      <Tabs
                        value={resumeMode}
                        onValueChange={(v) =>
                          setResumeMode(v as "upload" | "paste")
                        }
                      >
                        <TabsList className="h-auto w-full flex-wrap border border-black/[0.08] bg-black/[0.04] p-1 sm:w-fit dark:border-white/[0.08] dark:bg-[#171920]">
                          <TabsTrigger value="upload">
                            Upload PDF / File
                          </TabsTrigger>
                          <TabsTrigger value="paste">
                            Paste Resume Text
                          </TabsTrigger>
                        </TabsList>

                        <TabsContent value="upload" className="mt-4 space-y-4">
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept=".pdf,application/pdf,.txt,.md,image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) =>
                              handleFilePick(e.target.files?.[0] ?? null)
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
                              handleFilePick(dropped);
                            }}
                            className="flex min-w-0 cursor-pointer flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-black/[0.14] bg-black/[0.025] px-4 py-7 text-center transition-[background-color,border-color,box-shadow,transform,opacity] duration-300 hover:border-[var(--accent,var(--primary))]/55 hover:bg-black/[0.045] sm:px-6 sm:py-8 dark:border-white/[0.12] dark:bg-[#171920] dark:hover:border-[var(--accent,var(--primary))]/55 dark:hover:bg-[#1e212b]"
                          >
                            {uploadedFile ? (
                              <>
                                <AppIcon
                                  name="check"
                                  size={36}
                                  className="animate-in zoom-in-75 duration-300"
                                />
                                <div className="max-w-full text-base font-medium break-all">
                                  {uploadedFile.name}
                                </div>
                                <p className="text-sm text-muted-foreground">
                                  {(uploadedFile.size / 1024).toFixed(1)} KB ·
                                  Click or drop another PDF to replace
                                </p>
                              </>
                            ) : (
                              <>
                                <AppIcon name="upload" size={36} />
                                <div className="text-base font-medium">
                                  Drop any PDF resume here, or click to browse
                                </div>
                                <p className="max-w-md text-sm text-muted-foreground">
                                  Accepts any PDF (scanned, multi-column,
                                  Canva), TXT, MD, or PNG/JPG up to 15 MB
                                </p>
                              </>
                            )}
                          </div>

                          {documents.length > 0 && (
                            <div className="min-w-0 space-y-2">
                              <Label className="text-sm text-muted-foreground">
                                Or reuse an uploaded resume:
                              </Label>
                              <div className="flex min-w-0 flex-wrap gap-2">
                                {documents.slice(0, 4).map((doc) => (
                                  <Button
                                    key={doc.id}
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    className={`${GLASS_CONTROL_CLASS} h-8 max-w-full px-3 text-xs font-medium`}
                                    onClick={() => {
                                      setUploadedFile(null);
                                      setResumeMode("paste");
                                      setWorkspaceDraft((prev) => ({
                                        ...prev,
                                        resumeText: doc.extracted_text,
                                      }));
                                    }}
                                  >
                                    <AppIcon name="resume" size={16} />
                                    <span className="truncate">
                                      {doc.filename}
                                    </span>
                                  </Button>
                                ))}
                              </div>
                            </div>
                          )}
                        </TabsContent>

                        <TabsContent value="paste" className="mt-4 space-y-2">
                          <Textarea
                            rows={7}
                            className={`w-full min-w-0 rounded-xl border-black/[0.09] bg-white/60 font-mono text-sm leading-relaxed ${DARK_INPUT_CLASS}`}
                            value={workspaceDraft.resumeText}
                            onChange={(e) =>
                              setWorkspaceDraft((prev) => ({
                                ...prev,
                                resumeText: e.target.value,
                              }))
                            }
                            placeholder="Paste your resume text here to score it against this job description..."
                          />
                        </TabsContent>
                      </Tabs>

                      <div className="min-w-0 space-y-2">
                        <Label
                          htmlFor="custom-focus"
                          className="text-sm font-medium"
                        >
                          Optional AI Focus Note
                        </Label>
                        <Input
                          id="custom-focus"
                          className={`h-10 w-full min-w-0 rounded-xl border-black/[0.09] bg-white/60 text-sm ${DARK_INPUT_CLASS}`}
                          value={customPrompt}
                          onChange={(e) => setCustomPrompt(e.target.value)}
                          placeholder="e.g. Check if my React experience fits or keep the cover letter brief..."
                        />
                      </div>

                      {/* Animated Paced Scoring Progress Card */}
                      {isAnalyzing && (
                        <div className="min-w-0 space-y-3.5 rounded-xl border border-black/[0.08] bg-black/[0.03] p-4 animate-in fade-in slide-in-from-bottom-2 duration-400 sm:p-5 dark:border-white/[0.08] dark:bg-[#171920]">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium">
                            <span className="flex items-center gap-2">
                              <span className="inline-block size-4 animate-spin rounded-full border-2 border-[var(--accent,var(--primary))] border-r-transparent" />
                              Analyzing with {activeProviderConfig.shortLabel}
                              ...
                            </span>
                            <span className="font-mono text-xs text-muted-foreground">
                              Step {analyzeStage + 1} of 3
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.08]">
                            <div
                              className="h-full rounded-full bg-[var(--accent,var(--primary))] transition-all duration-700 ease-out"
                              style={{
                                width:
                                  analyzeStage === 0
                                    ? "34%"
                                    : analyzeStage === 1
                                      ? "70%"
                                      : "94%",
                              }}
                            />
                          </div>
                          <div className="space-y-2 text-sm">
                            {ANALYZE_STEPS.map((label, idx) => (
                              <div
                                key={label}
                                className={`flex items-center gap-2.5 transition-all duration-500 ${
                                  analyzeStage >= idx
                                    ? "opacity-100"
                                    : "opacity-35"
                                }`}
                              >
                                <AppIcon
                                  name="check"
                                  size={16}
                                  className={
                                    analyzeStage > idx
                                      ? "opacity-100"
                                      : analyzeStage === idx
                                        ? "animate-pulse"
                                        : "opacity-35"
                                  }
                                />
                                <span className="min-w-0 break-words">
                                  {label}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-t border-black/[0.08] pt-4 dark:border-white/[0.08]">
                        <span className="min-w-0 text-sm break-words text-muted-foreground">
                          Using{" "}
                          <span className="font-medium text-foreground">
                            {activeProviderConfig.shortLabel}
                          </span>{" "}
                          ({workspaceDraft.geminiModel})
                        </span>
                        <Button
                          size="default"
                          className={`${PRIMARY_SHIMMER_CLASS} h-10 w-full px-5 font-semibold sm:w-auto`}
                          disabled={isAnalyzing}
                          onClick={() => void handleAnalyzeResume()}
                        >
                          <ShimmerSweep />
                          {isAnalyzing ? (
                            <span className="inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
                          ) : (
                            <AppIcon name="sparkles" size={18} />
                          )}
                          <span>
                            {isAnalyzing
                              ? "Scoring Match..."
                              : "Check Match Score"}
                          </span>
                        </Button>
                      </div>
                    </Card>
                  </div>

                  {/* 3. Match Score & Tailored Output (Revealed Smoothly After Scoring) */}
                  {analysisResult && (
                    <Card
                      className={`@container ${GLASS_SURFACE_CLASS} min-w-0 gap-6 p-5 [--card-spacing:--spacing(5)] animate-in fade-in slide-in-from-bottom-4 duration-500 sm:p-7 sm:[--card-spacing:--spacing(7)]`}
                    >
                      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1">
                          <h3 className="font-heading text-lg font-semibold tracking-tight">
                            Match Score &amp; Tailored Application
                          </h3>
                          <p className="text-sm break-words text-muted-foreground">
                            Scored against {selectedJob.title} at{" "}
                            {selectedJob.company}
                          </p>
                        </div>
                        <span className="max-w-full truncate rounded-full border border-black/[0.09] bg-white/60 px-3 py-0.5 font-mono text-xs text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920]">
                          {analysisResult.provider_used}
                        </span>
                      </div>

                      {/* Dual Score Gauges */}
                      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="min-w-0 space-y-2.5 rounded-xl border border-black/[0.08] bg-black/[0.025] p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#171920]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-muted-foreground">
                              Job Description Match
                            </span>
                            <span
                              className={`shrink-0 text-2xl font-bold tabular-nums sm:text-3xl ${scoreColor(analysisResult.job_match_score)}`}
                            >
                              {analysisResult.job_match_score}/100
                            </span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.08]">
                            <div
                              className={`h-full rounded-full transition-all duration-1000 ease-out ${barColor(analysisResult.job_match_score)}`}
                              style={{
                                width: `${analysisResult.job_match_score}%`,
                              }}
                            />
                          </div>
                          <p className="text-sm text-muted-foreground">
                            How closely your resume aligns with this role.
                          </p>
                        </div>

                        <div className="min-w-0 space-y-2.5 rounded-xl border border-black/[0.08] bg-black/[0.025] p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#171920]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-muted-foreground">
                              Resume Quality Score
                            </span>
                            <span
                              className={`shrink-0 text-2xl font-bold tabular-nums sm:text-3xl ${scoreColor(analysisResult.resume_quality_score)}`}
                            >
                              {analysisResult.resume_quality_score}/100
                            </span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.08]">
                            <div
                              className={`h-full rounded-full transition-all duration-1000 ease-out ${barColor(analysisResult.resume_quality_score)}`}
                              style={{
                                width: `${analysisResult.resume_quality_score}%`,
                              }}
                            />
                          </div>
                          <p className="text-sm text-muted-foreground">
                            Overall structure, clarity, and measurable impact.
                          </p>
                        </div>
                      </div>

                      {/* Fit Verdict */}
                      <div
                        className={`min-w-0 rounded-xl border p-4 sm:p-5 ${verdictClasses(analysisResult.fit_verdict)}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-base font-semibold">
                            Verdict: {analysisResult.fit_verdict}
                          </span>
                          <span className="text-sm font-medium">
                            {analysisResult.matched_skills.length} matched ·{" "}
                            {analysisResult.missing_skills.length} missing
                          </span>
                        </div>
                        <p className="mt-2 text-sm leading-relaxed break-words">
                          {analysisResult.fit_reasoning}
                        </p>
                      </div>

                      {/* Resume Feedback */}
                      {analysisResult.resume_feedback.length > 0 && (
                        <div className="min-w-0 space-y-2.5 rounded-xl border border-black/[0.08] bg-black/[0.025] p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#171920]">
                          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Resume Improvement Tips
                          </div>
                          <ul className="space-y-2 text-sm leading-relaxed text-muted-foreground">
                            {analysisResult.resume_feedback.map((tip, i) => (
                              <li key={i} className="flex min-w-0 gap-2">
                                <span className="shrink-0 text-[var(--accent,var(--primary))]">
                                  •
                                </span>
                                <span className="min-w-0 break-words">
                                  {tip}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Skills Comparison */}
                      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="min-w-0 space-y-3 rounded-xl border border-black/[0.08] bg-black/[0.02] p-4 dark:border-white/[0.08] dark:bg-[#171920]">
                          <div className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                            Matched Skills (
                            {analysisResult.matched_skills.length})
                          </div>
                          <div className="flex min-w-0 flex-wrap gap-2">
                            {analysisResult.matched_skills.map((skill) => (
                              <Badge
                                key={skill}
                                variant="secondary"
                                className="h-auto max-w-full py-1 whitespace-normal break-words"
                              >
                                <AppIcon name="check" size={14} />
                                {skill}
                              </Badge>
                            ))}
                          </div>
                        </div>

                        <div className="min-w-0 space-y-3 rounded-xl border border-black/[0.08] bg-black/[0.02] p-4 dark:border-white/[0.08] dark:bg-[#171920]">
                          <div className="text-sm font-semibold text-amber-700 dark:text-amber-400">
                            Missing Skills (
                            {analysisResult.missing_skills.length})
                          </div>
                          {analysisResult.missing_skills.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                              No major skill gaps detected.
                            </p>
                          ) : (
                            <div className="flex min-w-0 flex-wrap gap-2">
                              {analysisResult.missing_skills.map((skill) => (
                                <Badge
                                  key={skill}
                                  variant="outline"
                                  className="h-auto max-w-full py-1 whitespace-normal break-words"
                                >
                                  <AppIcon name="close" size={14} />
                                  {skill}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Tailored Resume / Cover Letter / Extracted Text */}
                      <Tabs
                        value={activeDocTab}
                        onValueChange={(v) =>
                          setActiveDocTab(
                            v as "resume" | "cover" | "extracted"
                          )
                        }
                      >
                        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
                          <TabsList className="h-auto max-w-full flex-wrap border border-black/[0.08] bg-black/[0.04] p-1 dark:border-white/[0.08] dark:bg-[#171920]">
                            <TabsTrigger value="resume">
                              Tailored Resume
                            </TabsTrigger>
                            <TabsTrigger value="cover">
                              Cover Letter
                            </TabsTrigger>
                            <TabsTrigger value="extracted">
                              Extracted PDF Text
                            </TabsTrigger>
                          </TabsList>

                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              className={`${GLASS_CONTROL_CLASS} h-8 px-3 text-xs font-medium`}
                              onClick={() =>
                                handleCopy(
                                  activeDocTab,
                                  activeDocTab === "resume"
                                    ? analysisResult.tailored_resume
                                    : activeDocTab === "cover"
                                      ? analysisResult.cover_letter
                                      : analysisResult.extracted_resume_text
                                )
                              }
                            >
                              {copiedKey === activeDocTab ? (
                                <AppIcon name="check" size={16} />
                              ) : (
                                <AppIcon name="copy" size={16} />
                              )}
                              {copiedKey === activeDocTab ? "Copied" : "Copy"}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className={`${GLASS_CONTROL_CLASS} h-8 px-3 text-xs font-medium`}
                              onClick={() =>
                                handleDownload(
                                  `${activeDocTab}-${selectedJob.company.toLowerCase().replace(/\s+/g, "-")}.txt`,
                                  activeDocTab === "resume"
                                    ? analysisResult.tailored_resume
                                    : activeDocTab === "cover"
                                      ? analysisResult.cover_letter
                                      : analysisResult.extracted_resume_text
                                )
                              }
                            >
                              <AppIcon name="save" size={16} />
                              Export
                            </Button>
                          </div>
                        </div>

                        <TabsContent value="resume" className="mt-4 min-w-0">
                          <pre className="max-h-80 w-full min-w-0 overflow-auto rounded-xl border border-black/[0.08] bg-black/[0.03] p-4 font-mono text-sm leading-relaxed break-words whitespace-pre-wrap sm:p-5 dark:border-white/[0.08] dark:bg-[#171920]">
                            {analysisResult.tailored_resume}
                          </pre>
                        </TabsContent>

                        <TabsContent value="cover" className="mt-4 min-w-0">
                          <pre className="max-h-80 w-full min-w-0 overflow-auto rounded-xl border border-black/[0.08] bg-black/[0.03] p-4 text-sm leading-relaxed break-words whitespace-pre-wrap sm:p-5 dark:border-white/[0.08] dark:bg-[#171920]">
                            {analysisResult.cover_letter}
                          </pre>
                        </TabsContent>

                        <TabsContent value="extracted" className="mt-4 min-w-0">
                          <pre className="max-h-80 w-full min-w-0 overflow-auto rounded-xl border border-black/[0.08] bg-black/[0.03] p-4 font-mono text-sm leading-relaxed break-words whitespace-pre-wrap sm:p-5 dark:border-white/[0.08] dark:bg-[#171920]">
                            {analysisResult.extracted_resume_text}
                          </pre>
                        </TabsContent>
                      </Tabs>

                      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-t border-black/[0.08] pt-4 dark:border-white/[0.08]">
                        <Button
                          size="sm"
                          variant="ghost"
                          className={`${GLASS_CONTROL_CLASS} h-9 px-3.5 text-xs font-medium`}
                          nativeButton={false}
                          render={<Link href="/history" />}
                        >
                          Saved in History
                        </Button>
                        <div className="flex flex-wrap items-center gap-3">
                          {isBookmarked && (
                            <Link
                              href="/applied"
                              className="text-sm font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                            >
                              View in Applied To →
                            </Link>
                          )}
                          <Button
                            size="sm"
                            onClick={handleSaveToApplied}
                            disabled={isBookmarked}
                            className={`${PRIMARY_PILL_SHIMMER_CLASS} h-9 px-4 text-xs font-semibold`}
                          >
                            <ShimmerSweep />
                            <AppIcon name="check" size={16} className="relative z-10" />
                            <span>
                              {isBookmarked
                                ? "Saved to Applied To!"
                                : "Save to Applied To"}
                            </span>
                          </Button>
                        </div>
                      </div>
                    </Card>
                  )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function JobsPage() {
  return (
    <React.Suspense fallback={<JobsPageSkeleton />}>
      <JobsWorkspace />
    </React.Suspense>
  );
}
