"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileText, ScanSearch, XCircle } from "lucide-react";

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
import { Textarea } from "@/components/ui/textarea";
import { useJobPilot } from "@/lib/job-pilot-store";

const COMMON_SKILLS = [
  "typescript",
  "react",
  "next.js",
  "tailwind",
  "node.js",
  "graphql",
  "rest",
  "testing",
  "accessibility",
  "performance",
  "ci/cd",
  "observability",
  "system design",
  "postgresql",
];

function evaluateAts(resume: string, jd: string) {
  const resumeLower = resume.toLowerCase();
  const jdLower = jd.toLowerCase();
  const jdSkills = COMMON_SKILLS.filter((skill) => jdLower.includes(skill));
  const targetKeywords =
    jdSkills.length > 0
      ? jdSkills
      : ["typescript", "react", "next.js", "tailwind", "performance", "testing"];

  const matched = targetKeywords.filter((kw) => resumeLower.includes(kw));
  const missing = targetKeywords.filter((kw) => !resumeLower.includes(kw));
  const score = Math.round((matched.length / targetKeywords.length) * 100);

  return { score, matched, missing };
}

export default function AtsScannerPage() {
  const router = useRouter();
  const { settings, workspaceDraft, setWorkspaceDraft, addRunToHistory } =
    useJobPilot();
  const [role, setRole] = React.useState(
    workspaceDraft.role || settings.targetRole || ""
  );
  const [company, setCompany] = React.useState(workspaceDraft.company || "");
  const [resumeText, setResumeText] = React.useState(workspaceDraft.resumeText);
  const [jdText, setJdText] = React.useState(workspaceDraft.jobDescription);
  const [result, setResult] = React.useState<{
    score: number;
    matched: string[];
    missing: string[];
  } | null>(() =>
    workspaceDraft.resumeText.trim() && workspaceDraft.jobDescription.trim()
      ? evaluateAts(workspaceDraft.resumeText, workspaceDraft.jobDescription)
      : null
  );
  const [saved, setSaved] = React.useState(false);

  const handleScan = () => {
    const evaluated = evaluateAts(resumeText, jdText);
    setResult(evaluated);
    addRunToHistory({
      role: `${role} (ATS Scan)`,
      company: company || "Target Company",
      provider: settings.defaultProvider,
      resume_text: resumeText,
      job_description: jdText,
      messages: [
        {
          role: "user",
          content: `ATS Keyword Scan for ${role} at ${company}`,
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
        fit_verdict:
          evaluated.score >= 80
            ? "Strong Fit"
            : evaluated.score >= 55
              ? "Good Fit"
              : "Partial Fit",
        fit_reasoning: `${evaluated.score}% keyword match. Missing: ${evaluated.missing.join(", ") || "None"}.`,
        matched_skills: evaluated.matched,
        missing_skills: evaluated.missing,
        tailored_resume: resumeText,
        cover_letter: `ATS Scan Summary (${evaluated.score}% match)\nMatched: ${evaluated.matched.join(", ")}\nMissing: ${evaluated.missing.join(", ") || "None"}`,
      },
    });
    setSaved(true);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            ATS Scanner
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground md:text-base">
            Compare your resume against any job description, log results to History, and jump straight to Resume Builder or Find Jobs.
          </p>
        </div>
        <Button
          size="default"
          onClick={() => {
            setWorkspaceDraft((prev) => ({
              ...prev,
              role,
              company,
              resumeText,
              jobDescription: jdText,
            }));
            router.push("/resume-builder");
          }}
        >
          <FileText />
          Tailor in Resume Builder
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="[--card-spacing:--spacing(6)] lg:col-span-2">
          <CardHeader className="gap-1.5">
            <CardTitle className="text-lg">Resume &amp; Job Description</CardTitle>
            <CardDescription className="text-sm leading-relaxed">
              Paste both texts below and run an instant keyword alignment check.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="ats-role" className="text-sm font-medium">
                  Role
                </Label>
                <Input
                  id="ats-role"
                  className="h-10 text-sm"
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
                  className="h-10 text-sm"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="e.g. Acme Corp"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="ats-resume" className="text-sm font-medium">
                Resume Content
              </Label>
              <Textarea
                id="ats-resume"
                rows={7}
                className="font-mono text-sm leading-relaxed"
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
                className="text-sm leading-relaxed"
                value={jdText}
                onChange={(e) => {
                  setJdText(e.target.value);
                  setSaved(false);
                }}
                placeholder="Paste the job description keywords and requirements here..."
              />
            </div>
          </CardContent>
          <CardFooter className="justify-end">
            <Button
              size="default"
              onClick={handleScan}
              disabled={!resumeText.trim() || !jdText.trim()}
            >
              <ScanSearch />
              {saved ? "Saved to History!" : "Run ATS Scan & Save"}
            </Button>
          </CardFooter>
        </Card>

        <Card className="[--card-spacing:--spacing(6)]">
          <CardHeader className="gap-1.5">
            <CardTitle className="text-lg">Alignment Score</CardTitle>
            <CardDescription className="text-sm">
              Keyword coverage breakdown
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            {!result ? (
              <div className="rounded-xl border border-dashed p-6 text-center text-sm leading-relaxed text-muted-foreground">
                Paste your resume and a job description, then click{" "}
                <span className="font-medium text-foreground">
                  Run ATS Scan &amp; Save
                </span>{" "}
                to see matched and missing keywords.
              </div>
            ) : (
              <>
                <div className="space-y-3 rounded-xl border bg-muted/20 p-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-4xl font-bold tabular-nums">
                      {result.score}%
                    </span>
                    <Badge variant={result.score >= 75 ? "default" : "secondary"}>
                      {result.score >= 75 ? "Strong Fit" : "Needs Tailoring"}
                    </Badge>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        result.score >= 75 ? "bg-emerald-500" : "bg-amber-500"
                      }`}
                      style={{ width: `${result.score}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Matched Keywords ({result.matched.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {result.matched.map((kw) => (
                      <Badge key={kw} variant="secondary">
                        <CheckCircle2 className="text-emerald-600 dark:text-emerald-400" />
                        {kw}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Missing Keywords ({result.missing.length})
                  </div>
                  {result.missing.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      All detected keywords are covered!
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {result.missing.map((kw) => (
                        <Badge key={kw} variant="outline">
                          <XCircle className="text-destructive" />
                          {kw}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
