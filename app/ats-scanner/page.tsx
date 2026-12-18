"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/app-icon";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AI_PROVIDERS,
  getDefaultModelForProvider,
  getProviderConfig,
} from "@/lib/ai-providers";
import { apiFetch } from "@/lib/backend-client";
import { useJobPilot } from "@/lib/job-pilot-store";
import type { FitVerdict, ProviderId } from "@/types/job-pilot";

const JD_STOPWORDS = new Set([
  "a", "about", "above", "across", "after", "again", "against", "all", "also",
  "am", "an", "and", "any", "are", "as", "at", "be", "because", "been", "before",
  "being", "below", "between", "both", "but", "by", "can", "could", "did", "do",
  "does", "doing", "down", "during", "each", "either", "few", "for", "from",
  "further", "had", "has", "have", "having", "he", "her", "here", "hers", "him",
  "his", "how", "i", "if", "in", "into", "is", "it", "its", "just", "may", "me",
  "might", "more", "most", "must", "my", "no", "nor", "not", "now", "of", "off",
  "on", "once", "only", "or", "other", "our", "ours", "out", "over", "own",
  "same", "she", "should", "so", "some", "such", "than", "that", "the", "their",
  "theirs", "them", "then", "there", "these", "they", "this", "those", "through",
  "to", "too", "under", "until", "up", "us", "very", "was", "we", "were", "what",
  "when", "where", "which", "while", "who", "whom", "why", "will", "with",
  "within", "without", "would", "you", "your", "yours",
  // Common JD boilerplate words
  "ability", "able", "apply", "application", "applying", "based", "benefits",
  "build", "building", "candidate", "candidates", "career", "collaborate",
  "collaborating", "collaboration", "company", "compensation", "competitive",
  "contribute", "create", "creating", "culture", "daily", "day", "days",
  "deliver", "delivering", "department", "description", "develop", "developing",
  "different", "diverse", "diversity", "drive", "driving", "duties", "employee",
  "employees", "employer", "employment", "end", "ensure", "ensuring",
  "environment", "equal", "etc", "every", "excellent", "exciting", "existing",
  "expected", "experience", "experienced", "fast", "full", "global", "good",
  "great", "grow", "growing", "growth", "help", "helping", "high", "hiring",
  "hybrid", "ideal", "impact", "implement", "improve", "improving", "include",
  "including", "inclusive", "individual", "industry", "innovative", "internal",
  "job", "join", "joining", "key", "knowledge", "large", "lead", "leading",
  "learn", "learning", "level", "like", "location", "looking", "maintain",
  "make", "making", "manage", "managing", "member", "members", "minimum",
  "mission", "modern", "month", "months", "multiple", "need", "needed", "needs",
  "new", "next", "office", "one", "onsite", "open", "opportunities",
  "opportunity", "organization", "part", "partner", "passionate", "people",
  "per", "perform", "person", "place", "plus", "position", "positions",
  "preferred", "problem", "problems", "process", "processes", "projects",
  "provide", "providing", "qualifications", "qualified", "quality", "range",
  "related", "relevant", "remote", "required", "requirements", "responsibilities",
  "responsibility", "responsible", "results", "role", "roles", "salary", "scale",
  "seeking", "senior", "skills", "solutions", "solving", "status", "strong",
  "success", "successful", "support", "supporting", "take", "team", "teams",
  "technical", "technology", "technologies", "things", "time", "title", "today",
  "together", "tools", "track", "two", "type", "understand", "understanding",
  "use", "used", "using", "value", "values", "various", "want", "way", "well",
  "work", "working", "workplace", "world", "year", "years", "plus", "least",
]);

const KNOWN_MULTIWORD_TERMS = [
  "system design",
  "machine learning",
  "deep learning",
  "natural language processing",
  "computer vision",
  "data engineering",
  "data science",
  "data analysis",
  "data modeling",
  "data pipelines",
  "product management",
  "product strategy",
  "product roadmap",
  "product design",
  "user research",
  "ux research",
  "design systems",
  "visual design",
  "interaction design",
  "project management",
  "program management",
  "agile",
  "scrum",
  "stakeholder management",
  "cross-functional",
  "go-to-market",
  "digital marketing",
  "content marketing",
  "growth marketing",
  "performance marketing",
  "demand generation",
  "paid acquisition",
  "email marketing",
  "social media",
  "brand strategy",
  "market research",
  "account management",
  "business development",
  "enterprise sales",
  "customer success",
  "financial modeling",
  "financial analysis",
  "budget management",
  "risk management",
  "supply chain",
  "quality assurance",
  "test automation",
  "unit testing",
  "integration testing",
  "end-to-end testing",
  "cloud architecture",
  "distributed systems",
  "microservices",
  "rest api",
  "graphql",
  "ci/cd",
  "devops",
  "site reliability",
  "incident response",
  "information security",
  "access control",
  "tailwind css",
  "react native",
  "next.js",
  "node.js",
  "vue.js",
  "spring boot",
  "ruby on rails",
  "power bi",
  "google analytics",
  "a/b testing",
  "conversion rate",
  "sales operations",
  "revenue operations",
  "public speaking",
  "technical writing",
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function textContainsTerm(haystackLower: string, termLower: string): boolean {
  const escaped = escapeRegex(termLower);
  const startsWord = /^[a-z0-9]/i.test(termLower);
  const endsWord = /[a-z0-9]$/i.test(termLower);
  const pattern = `${startsWord ? "(?<![a-z0-9])" : ""}${escaped}${endsWord ? "(?![a-z0-9])" : ""}`;
  try {
    return new RegExp(pattern, "i").test(haystackLower);
  } catch {
    return haystackLower.includes(termLower);
  }
}

function extractJdKeywords(jd: string, maxKeywords = 18): string[] {
  const normalized = jd.replace(/\r\n?/g, "\n");
  const lower = normalized.toLowerCase();
  const scored = new Map<string, { display: string; score: number }>();

  const addCandidate = (rawDisplay: string, weight: number) => {
    const key = rawDisplay.trim().toLowerCase();
    if (!key || key.length < 2 || JD_STOPWORDS.has(key)) return;
    if (/^\d+(?:\.\d+)?%?$/.test(key)) return;
    const existing = scored.get(key);
    if (existing) {
      existing.score += weight;
      // Prefer more readable casing (e.g., acronyms or capitalized terms)
      if (
        existing.display === existing.display.toLowerCase() &&
        rawDisplay !== rawDisplay.toLowerCase()
      ) {
        existing.display = rawDisplay;
      }
    } else {
      scored.set(key, { display: rawDisplay.trim(), score: weight });
    }
  };

  // 1. Multi-word known domain/role phrases present in the JD
  for (const phrase of KNOWN_MULTIWORD_TERMS) {
    if (textContainsTerm(lower, phrase)) {
      addCandidate(phrase, 6);
    }
  }

  // 2. Special technical tokens with punctuation/symbols (C++, C#, .NET, CI/CD, Node.js, etc.)
  const specialMatches =
    normalized.match(
      /\b(?:c\+\+|c#|f#|\.net|node\.js|next\.js|vue\.js|nuxt\.js|react\.js|ci\/cd|a\/b|b2b|b2c|ui\/ux|tcp\/ip|html5|css3|es6|k8s|mlops|devops|secops|finops)\b/gi
    ) ?? [];
  for (const token of specialMatches) {
    addCandidate(token, 5);
  }

  // 3. Acronyms & mixed-case product/tool names (AWS, SQL, KPI, OKR, CRM, PyTorch, TypeScript, GraphQL)
  const rawTokens =
    normalized.match(/\b[A-Za-z][A-Za-z0-9+#./-]{1,28}\b/g) ?? [];
  for (const raw of rawTokens) {
    const cleaned = raw.replace(/^[./-]+|[./-]+$/g, "");
    if (cleaned.length < 2) continue;
    const tokenLower = cleaned.toLowerCase();
    if (JD_STOPWORDS.has(tokenLower)) continue;

    const isAcronym = /^[A-Z0-9]{2,6}$/.test(cleaned) && /[A-Z]/.test(cleaned);
    const isCamelOrTech =
      /[a-z][A-Z]/.test(cleaned) || /[+#./]/.test(cleaned);

    if (isAcronym) {
      addCandidate(cleaned, 4);
    } else if (isCamelOrTech) {
      addCandidate(cleaned, 4);
    } else if (cleaned.length >= 4) {
      addCandidate(tokenLower, 1.5);
    }
  }

  // Deduplicate single words already covered by a higher-priority multi-word phrase
  const ranked = Array.from(scored.entries())
    .sort((a, b) => b[1].score - a[1].score || b[0].length - a[0].length);

  const selected: string[] = [];
  const selectedLower: string[] = [];
  for (const [key, entry] of ranked) {
    if (selected.length >= maxKeywords) break;
    if (
      !key.includes(" ") &&
      selectedLower.some((existing) => existing.includes(" ") && existing.split(/\s+/).includes(key))
    ) {
      continue;
    }
    selected.push(entry.display);
    selectedLower.push(key);
  }

  return selected;
}

// Calm translucent glass tokens matching `/` and `/jobs`
const GLASS_SURFACE_CLASS =
  "rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] shadow-[0_18px_42px_-20px_rgba(11,14,13,0.10)] dark:shadow-[0_18px_42px_-20px_rgba(0,0,0,0.65)]";

const GLASS_INNER_CARD_CLASS =
  "rounded-xl border border-[var(--surface-border)] bg-black/[0.02] dark:bg-[var(--surface-subcard,#101115)]";

const GLASS_PILL_BUTTON_CLASS =
  "h-9 rounded-full border border-[var(--surface-border)] bg-[var(--surface-pill)] px-4 text-xs font-medium text-muted-foreground transition-[border-color,background-color,color,transform] duration-200 hover:-translate-y-0.5 hover:bg-[var(--surface-pill-hover)] hover:text-foreground sm:text-sm";

const GLASS_SELECT_CLASS =
  "flex h-10 w-full min-w-0 cursor-pointer rounded-full border border-[var(--surface-border)] bg-[var(--surface-field)] px-4 text-sm font-medium text-foreground outline-none transition-[border-color,background-color] duration-150 hover:bg-[var(--surface-field-hover)] focus-visible:border-[var(--accent,var(--primary))]/60 focus-visible:ring-2 focus-visible:ring-[var(--accent,var(--primary))]/20 dark:[color-scheme:dark]";

const GLASS_INPUT_CLASS =
  "h-10 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-field)] text-sm text-foreground placeholder:text-muted-foreground transition-[border-color,background-color] duration-150 hover:bg-[var(--surface-field-hover)] focus-visible:border-[var(--accent,var(--primary))]/60 focus-visible:ring-2 focus-visible:ring-[var(--accent,var(--primary))]/20";

const GLASS_TEXTAREA_CLASS =
  "rounded-xl border border-[var(--surface-border)] bg-[var(--surface-field)] text-sm leading-relaxed text-foreground placeholder:text-muted-foreground transition-[border-color,background-color] duration-150 hover:bg-[var(--surface-field-hover)] focus-visible:border-[var(--accent,var(--primary))]/60 focus-visible:ring-2 focus-visible:ring-[var(--accent,var(--primary))]/20";

const PRIMARY_PILL_CTA_CLASS =
  "group relative h-10 overflow-hidden rounded-full border border-transparent bg-[var(--accent,var(--primary))] px-5 text-sm font-medium text-[var(--accent-ink,var(--primary-foreground))] shadow-sm transition-[transform,box-shadow,opacity] duration-200 hover:-translate-y-0.5 hover:bg-[var(--accent,var(--primary))]";

type ScanResult = {
  score: number;
  resumeQualityScore?: number;
  fitVerdict: FitVerdict;
  matched: string[];
  missing: string[];
  feedback?: string[];
  source: "instant" | "ai";
  modelUsed?: string;
};

function evaluateAts(resume: string, jd: string): ScanResult {
  const resumeLower = resume.toLowerCase();
  const targetKeywords = extractJdKeywords(jd);

  if (targetKeywords.length === 0) {
    return {
      score: 0,
      fitVerdict: "Low Fit",
      matched: [],
      missing: [],
      source: "instant",
    };
  }

  const matched = targetKeywords.filter((kw) =>
    textContainsTerm(resumeLower, kw.toLowerCase())
  );
  const missing = targetKeywords.filter(
    (kw) => !textContainsTerm(resumeLower, kw.toLowerCase())
  );
  const score = Math.round((matched.length / targetKeywords.length) * 100);
  const fitVerdict: FitVerdict =
    score >= 80
      ? "Strong Fit"
      : score >= 60
        ? "Good Fit"
        : score >= 40
          ? "Partial Fit"
          : "Low Fit";

  return { score, fitVerdict, matched, missing, source: "instant" };
}

function verdictClasses(verdict: FitVerdict) {
  switch (verdict) {
    case "Strong Fit":
      return "border-[var(--accent,var(--primary))]/30 bg-[var(--accent,var(--primary))]/12 text-[var(--accent,var(--primary))]";
    case "Good Fit":
      return "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300";
    case "Partial Fit":
      return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300";
    case "Low Fit":
      return "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300";
  }
}

export default function AtsScannerPage() {
  const router = useRouter();
  const {
    settings,
    documents,
    addDocument,
    workspaceDraft,
    setWorkspaceDraft,
    addRunToHistory,
  } = useJobPilot();

  const [role, setRole] = React.useState(
    workspaceDraft.role || settings.targetRole || ""
  );
  const [company, setCompany] = React.useState(workspaceDraft.company || "");
  const [resumeFile, setResumeFile] = React.useState<File | null>(null);
  const [resumeText, setResumeText] = React.useState(workspaceDraft.resumeText);
  const [jdText, setJdText] = React.useState(workspaceDraft.jobDescription);
  const [provider, setProvider] = React.useState<ProviderId>(
    workspaceDraft.provider
  );
  const [modelId, setModelId] = React.useState(workspaceDraft.geminiModel);

  const [result, setResult] = React.useState<ScanResult | null>(() =>
    workspaceDraft.resumeText.trim() && workspaceDraft.jobDescription.trim()
      ? evaluateAts(workspaceDraft.resumeText, workspaceDraft.jobDescription)
      : null
  );
  const [saved, setSaved] = React.useState(false);
  const [isAnalyzing, setIsAnalyzing] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const activeProviderConfig = getProviderConfig(provider);

  const handleInstantScan = () => {
    if (!resumeText.trim() || !jdText.trim()) {
      setErrorMsg(
        "Paste your resume text and a job description to run an instant keyword scan, or upload a PDF for AI Deep Scan."
      );
      return;
    }
    setErrorMsg(null);
    const evaluated = evaluateAts(resumeText, jdText);
    setResult(evaluated);
    addRunToHistory({
      role: `${role || "Target Role"} (ATS Scan)`,
      company: company || "Target Company",
      provider: settings.defaultProvider,
      resume_text: resumeText,
      job_description: jdText,
      messages: [
        {
          role: "user",
          content: `ATS Keyword Scan for ${role || "Target Role"} at ${company || "Target Company"}`,
          timestamp: "Just now",
        },
        {
          role: "assistant",
          content: `ATS Alignment Score: ${evaluated.score}%. Matched ${evaluated.matched.length} keywords.`,
          timestamp: "Just now",
        },
      ],
      result: {
        provider_used: "ats-scanner",
        reply: `ATS Alignment Score: ${evaluated.score}%`,
        fit_verdict: evaluated.fitVerdict,
        fit_reasoning: `${evaluated.score}% keyword match. Missing: ${evaluated.missing.join(", ") || "None"}.`,
        matched_skills: evaluated.matched,
        missing_skills: evaluated.missing,
        tailored_resume: resumeText,
        cover_letter: `ATS Scan Summary (${evaluated.score}% match)\nMatched: ${evaluated.matched.join(", ")}\nMissing: ${evaluated.missing.join(", ") || "None"}`,
      },
    });
    setSaved(true);
  };

  const handleAiDeepScan = async () => {
    if (!jdText.trim()) {
      setErrorMsg("Job description is required for AI Deep Scan.");
      return;
    }
    if (!resumeFile && !resumeText.trim()) {
      setErrorMsg("Upload a resume PDF/file or paste your resume text.");
      return;
    }

    setErrorMsg(null);
    setSaved(false);
    setIsAnalyzing(true);

    try {
      let res: Response;
      if (resumeFile) {
        const formData = new FormData();
        formData.append("provider", provider);
        formData.append("model", modelId);
        formData.append("jobTitle", role);
        formData.append("company", company);
        formData.append("jobDescription", jdText);
        if (resumeText.trim()) {
          formData.append("resumeText", resumeText);
        }
        formData.append("file", resumeFile);
        res = await apiFetch("/api/ai/analyze", {
          method: "POST",
          body: formData,
        });
      } else {
        res = await apiFetch("/api/ai/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider,
            model: modelId,
            jobTitle: role,
            company,
            jobDescription: jdText,
            resumeText,
          }),
        });
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const serverError =
          typeof data?.error === "string" && data.error.trim()
            ? data.error
            : `AI scan failed (${res.status})`;
        if (res.status === 429) {
          throw new Error(
            `${serverError} Please wait a moment or switch AI provider.`
          );
        }
        throw new Error(serverError);
      }

      const extractedText =
        typeof data.extracted_resume_text === "string" &&
        data.extracted_resume_text.trim()
          ? data.extracted_resume_text
          : resumeText;

      const resolvedModelUsed =
        typeof data.model_used === "string" && data.model_used.trim()
          ? data.model_used
          : typeof data.provider_used === "string" && data.provider_used.trim()
            ? data.provider_used
            : modelId;

      if (resumeFile && extractedText) {
        setResumeText(extractedText);
        addDocument({
          id: `doc-${crypto.randomUUID()}`,
          filename: resumeFile.name,
          mime_type: resumeFile.type || "application/pdf",
          size_bytes: resumeFile.size,
          extracted_text: extractedText,
          provider_used: resolvedModelUsed,
          created_at: new Date().toISOString(),
        });
      }

      const aiResult: ScanResult = {
        score: Number(data.job_match_score ?? 0),
        resumeQualityScore: Number(data.resume_quality_score ?? 0),
        fitVerdict: (data.fit_verdict as FitVerdict) || "Partial Fit",
        matched: Array.isArray(data.matched_skills) ? data.matched_skills : [],
        missing: Array.isArray(data.missing_skills) ? data.missing_skills : [],
        feedback: Array.isArray(data.resume_feedback)
          ? data.resume_feedback
          : [],
        source: "ai",
        modelUsed: resolvedModelUsed,
      };
      setResult(aiResult);

      setWorkspaceDraft((prev) => ({
        ...prev,
        role,
        company,
        provider,
        geminiModel: modelId,
        resumeText: extractedText,
        jobDescription: jdText,
      }));

      addRunToHistory({
        role: `${role || "Target Role"} (AI ATS Scan)`,
        company: company || "Target Company",
        provider,
        gemini_model: resolvedModelUsed,
        resume_text: extractedText,
        job_description: jdText,
        messages: [
          {
            role: "user",
            content: `AI ATS Deep Scan for ${role || "Target Role"} at ${company || "Target Company"}`,
            timestamp: "Just now",
          },
          {
            role: "assistant",
            content: `Job Match: ${aiResult.score}/100 · Resume Quality: ${aiResult.resumeQualityScore}/100 (${aiResult.fitVerdict}).`,
            timestamp: "Just now",
          },
        ],
        result: {
          provider_used: resolvedModelUsed,
          reply: data.reply || `ATS Match: ${aiResult.score}/100`,
          fit_verdict: aiResult.fitVerdict,
          fit_reasoning: data.fit_reasoning || "",
          resume_quality_score: aiResult.resumeQualityScore,
          job_match_score: aiResult.score,
          matched_skills: aiResult.matched,
          missing_skills: aiResult.missing,
          tailored_resume: data.tailored_resume || extractedText,
          cover_letter: data.cover_letter || "",
        },
      });
      setSaved(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "AI Deep Scan failed. Check your API key or try Instant Keyword Scan."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const buildSummaryText = (scan: ScanResult) =>
    [
      `ATS Scan Report — ${role || "Target Role"}${company ? ` @ ${company}` : ""}`,
      `Alignment Score: ${scan.score}% (${scan.fitVerdict})`,
      scan.resumeQualityScore !== undefined
        ? `Resume Quality Score: ${scan.resumeQualityScore}/100`
        : null,
      `Matched Skills: ${scan.matched.join(", ") || "None"}`,
      `Missing Skills: ${scan.missing.join(", ") || "None"}`,
      scan.feedback && scan.feedback.length > 0
        ? `\nFeedback:\n${scan.feedback.map((f) => `• ${f}`).join("\n")}`
        : null,
    ]
      .filter(Boolean)
      .join("\n");

  const handleCopyReport = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(buildSummaryText(result));
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 1600);
    } catch {
      setErrorMsg("Unable to copy to clipboard in this browser context.");
    }
  };

  const handleDownloadReport = () => {
    if (!result) return;
    const text = buildSummaryText(result);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ats-scan-${(company || role || "report").toLowerCase().replace(/\s+/g, "-")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-3 duration-500">
      {/* Hero Header */}
      <section
        className={`${GLASS_SURFACE_CLASS} flex flex-col justify-between gap-5 p-6 md:p-7 sm:flex-row sm:items-center`}
      >
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--surface-border)] bg-[var(--surface-pill)] px-3 py-1 text-xs font-medium text-foreground/85">
            <AppIcon name="scanner" size={16} />
            ATS Keyword &amp; AI Match Scanner
          </div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            ATS Scanner
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
            Compare your resume against any job description, run an instant keyword check or AI deep scan, log results to History, and jump straight to Resume Builder.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setWorkspaceDraft((prev) => ({
              ...prev,
              role,
              company,
              provider,
              geminiModel: modelId,
              resumeText,
              jobDescription: jdText,
            }));
            router.push("/resume-builder");
          }}
          className={`${PRIMARY_PILL_CTA_CLASS} shrink-0`}
        >
          <AppIcon name="resume" size={18} />
          Tailor in Resume Builder
        </Button>
      </section>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-destructive/35 bg-destructive/10 px-5 py-3.5 text-sm text-destructive"
        >
          <span className="flex items-center gap-2.5">
            <AppIcon name="warning" size={18} />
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

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Input Panel */}
        <section className={`${GLASS_SURFACE_CLASS} flex flex-col gap-5 p-6 lg:col-span-2`}>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold tracking-tight">
              Resume &amp; Job Description
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Upload a resume PDF or paste both texts below to run an instant keyword alignment check or AI Deep Scan.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ats-role" className="text-sm font-medium">
                Role
              </Label>
              <Input
                id="ats-role"
                className={GLASS_INPUT_CLASS}
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Product Engineer"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ats-company" className="text-sm font-medium">
                Company
              </Label>
              <Input
                id="ats-company"
                className={GLASS_INPUT_CLASS}
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g. Acme Corp"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ats-provider" className="text-sm font-medium">
                AI Provider (for Deep Scan)
              </Label>
              <select
                id="ats-provider"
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
              <Label htmlFor="ats-model" className="text-sm font-medium">
                Model
              </Label>
              <select
                id="ats-model"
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

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf,.txt,.md,image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              setResumeFile(e.target.files?.[0] ?? null);
              setSaved(false);
            }}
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
              if (dropped) {
                setResumeFile(dropped);
                setSaved(false);
              }
            }}
            className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--surface-border)] bg-[var(--surface-field)] px-5 py-6 text-center transition-colors duration-150 hover:border-[var(--accent,var(--primary))]/45 hover:bg-[var(--surface-field-hover)]"
          >
            {resumeFile ? (
              <>
                <AppIcon name="check" size={44} />
                <div className="text-sm font-medium">{resumeFile.name}</div>
                <p className="text-xs text-muted-foreground">
                  {(resumeFile.size / 1024).toFixed(1)} KB · Click or drop another file to replace
                </p>
              </>
            ) : (
              <>
                <AppIcon name="upload" size={48} />
                <div className="text-sm font-medium">
                  Upload Resume PDF (or TXT / MD / Image)
                </div>
                <p className="text-xs text-muted-foreground">
                  Used for AI Deep Scan extraction, or paste your resume text below
                </p>
              </>
            )}
          </div>

          {documents.length > 0 && (
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">
                Or load a previously uploaded resume:
              </Label>
              <div className="flex flex-wrap gap-2">
                {documents.slice(0, 4).map((doc) => (
                  <Button
                    key={doc.id}
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setResumeFile(null);
                      setResumeText(doc.extracted_text);
                      setSaved(false);
                    }}
                    className={`${GLASS_PILL_BUTTON_CLASS} h-9 px-3.5 text-xs`}
                  >
                    <AppIcon name="page" size={16} />
                    {doc.filename}
                  </Button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="ats-resume" className="text-sm font-medium">
              Resume Content
            </Label>
            <Textarea
              id="ats-resume"
              rows={7}
              className={`${GLASS_TEXTAREA_CLASS} font-mono`}
              value={resumeText}
              onChange={(e) => {
                setResumeText(e.target.value);
                setSaved(false);
              }}
              placeholder="Paste your resume text here..."
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="ats-jd" className="text-sm font-medium">
              Job Description
            </Label>
            <Textarea
              id="ats-jd"
              rows={6}
              className={GLASS_TEXTAREA_CLASS}
              value={jdText}
              onChange={(e) => {
                setJdText(e.target.value);
                setSaved(false);
              }}
              placeholder="Paste the job description keywords and requirements here..."
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
            <Button
              type="button"
              variant="ghost"
              onClick={handleInstantScan}
              disabled={!resumeText.trim() || !jdText.trim() || isAnalyzing}
              className={`${GLASS_PILL_BUTTON_CLASS} h-10 px-5`}
            >
              <AppIcon name="scanner" size={18} />
              {saved && result?.source === "instant"
                ? "Saved to History!"
                : "Instant Keyword Scan"}
            </Button>
            <Button
              type="button"
              onClick={handleAiDeepScan}
              disabled={(!resumeText.trim() && !resumeFile) || !jdText.trim() || isAnalyzing}
              className={PRIMARY_PILL_CTA_CLASS}
            >
              {isAnalyzing ? (
                <span
                  className="inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
                  aria-hidden="true"
                />
              ) : (
                <AppIcon name="sparkles" size={18} />
              )}
              {isAnalyzing ? "Running AI Deep Scan..." : "Run AI Deep Scan"}
            </Button>
          </div>
        </section>

        {/* Alignment Score Panel */}
        <section className={`${GLASS_SURFACE_CLASS} flex flex-col gap-5 p-6`}>
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
                <AppIcon name="target" size={20} />
                Alignment Score
              </h2>
              <p className="text-sm text-muted-foreground">
                {result?.source === "ai" && result.modelUsed
                  ? `AI Deep Scan · ${result.modelUsed}`
                  : "Keyword coverage breakdown"}
              </p>
            </div>
            {result && (
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleCopyReport}
                  className={`${GLASS_PILL_BUTTON_CLASS} h-8 px-3 text-xs`}
                >
                  {copiedSummary ? (
                    <AppIcon name="check" size={15} />
                  ) : (
                    <AppIcon name="copy" size={15} />
                  )}
                  {copiedSummary ? "Copied" : "Copy"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleDownloadReport}
                  className={`${GLASS_PILL_BUTTON_CLASS} h-8 px-3 text-xs`}
                >
                  <AppIcon name="save" size={15} />
                  .txt
                </Button>
              </div>
            )}
          </div>

          {isAnalyzing ? (
            <div
              className={`${GLASS_INNER_CARD_CLASS} flex flex-1 flex-col items-center justify-center gap-3 py-16 text-center`}
            >
              <span
                className="inline-block size-7 animate-spin rounded-full border-2 border-current border-r-transparent text-foreground/75"
                aria-hidden="true"
              />
              <p className="px-4 text-sm text-muted-foreground">
                Analyzing resume &amp; job description with {activeProviderConfig.name}...
              </p>
            </div>
          ) : !result ? (
            <div
              className={`${GLASS_INNER_CARD_CLASS} border-dashed p-6 text-center text-sm leading-relaxed text-muted-foreground`}
            >
              Paste your resume and a job description, then click{" "}
              <span className="font-medium text-foreground">
                Instant Keyword Scan
              </span>{" "}
              or{" "}
              <span className="font-medium text-foreground">
                Run AI Deep Scan
              </span>{" "}
              to see matched and missing keywords.
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              <div className={`${GLASS_INNER_CARD_CLASS} space-y-3 p-5`}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-4xl font-bold tabular-nums">
                    {result.score}%
                  </span>
                  <Badge
                    variant="outline"
                    className={`rounded-full px-3 py-0.5 text-xs ${verdictClasses(result.fitVerdict)}`}
                  >
                    {result.fitVerdict}
                  </Badge>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.08]">
                  <div
                    className={`h-full rounded-full transition-[width] duration-700 ${
                      result.score >= 75 ? "bg-[var(--accent,var(--primary))]" : "bg-amber-500"
                    }`}
                    style={{ width: `${result.score}%` }}
                  />
                </div>
                {result.resumeQualityScore !== undefined && (
                  <div className="flex items-center justify-between border-t border-black/[0.06] pt-2.5 text-xs text-muted-foreground dark:border-white/[0.07]">
                    <span>Resume Quality Score</span>
                    <span className="font-semibold text-foreground tabular-nums">
                      {result.resumeQualityScore}/100
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <AppIcon name="tag" size={15} />
                  Matched Keywords ({result.matched.length})
                </div>
                {result.matched.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No matched keywords detected yet.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {result.matched.map((kw) => (
                      <span
                        key={kw}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent,var(--primary))]/25 bg-[var(--accent,var(--primary))]/12 px-2.5 py-0.5 text-xs font-medium text-[var(--accent,var(--primary))]"
                      >
                        <AppIcon name="check" size={14} />
                        {kw}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <AppIcon name="tag" size={15} />
                  Missing Keywords ({result.missing.length})
                </div>
                {result.missing.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    All detected keywords are covered!
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {result.missing.map((kw) => (
                      <span
                        key={kw}
                        className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/20 bg-rose-500/10 px-2.5 py-0.5 text-xs font-medium text-rose-700 dark:border-rose-400/25 dark:bg-rose-500/12 dark:text-rose-200"
                      >
                        <AppIcon name="warning" size={14} />
                        {kw}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {result.feedback && result.feedback.length > 0 && (
                <div className={`${GLASS_INNER_CARD_CLASS} space-y-2 p-4 text-xs leading-relaxed text-muted-foreground`}>
                  <div className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-foreground">
                    <AppIcon name="idea" size={16} />
                    AI Resume Feedback
                  </div>
                  <ul className="space-y-1.5">
                    {result.feedback.map((item, idx) => (
                      <li key={idx} className="flex gap-2">
                        <span className="text-foreground/70">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
