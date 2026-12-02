"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  MessageSquareQuote,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useJobPilot } from "@/lib/job-pilot-store";
import type { ApplicationStatus, AppliedJob } from "@/types/job-pilot";

const STATUSES: ApplicationStatus[] = [
  "Applied",
  "Interview",
  "Offer",
  "Rejected",
];

function statusBadgeVariant(status: ApplicationStatus) {
  switch (status) {
    case "Offer":
      return "default" as const;
    case "Interview":
      return "secondary" as const;
    case "Rejected":
      return "destructive" as const;
    default:
      return "outline" as const;
  }
}

export default function AppliedPage() {
  const router = useRouter();
  const {
    appliedJobs,
    updateAppliedStatus,
    deleteAppliedJob,
    setWorkspaceDraft,
  } = useJobPilot();

  const [filter, setFilter] = React.useState<"All" | ApplicationStatus>("All");
  const [query, setQuery] = React.useState("");
  const [selectedId, setSelectedId] = React.useState<string | null>(
    appliedJobs[0]?.id ?? null
  );
  const [docTab, setDocTab] = React.useState<"resume" | "cover">("resume");
  const [copied, setCopied] = React.useState(false);

  const filtered = appliedJobs.filter((job) => {
    const matchesStatus = filter === "All" || job.status === filter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      job.role.toLowerCase().includes(q) ||
      job.company.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const selectedJob: AppliedJob | undefined =
    filtered.find((j) => j.id === selectedId) ?? filtered[0];

  const handleCopy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleReopenInMain = (job: AppliedJob) => {
    setWorkspaceDraft((prev) => ({
      ...prev,
      role: job.role,
      company: job.company,
      resumeText: job.tailored_resume,
      jobDescription: job.job_description,
    }));
    router.push("/jobs");
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Applied To</h1>
          <p className="text-sm text-muted-foreground">
            Track submitted applications, update interview stages, and inspect saved tailored documents.
          </p>
        </div>
        <Button nativeButton={false} render={<Link href="/jobs" />}>
          <Plus />
          Tailor &amp; Add Role
        </Button>
      </div>

      {/* Pipeline Summary */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {STATUSES.map((status) => {
          const count = appliedJobs.filter((j) => j.status === status).length;
          return (
            <Card key={status} size="sm">
              <CardHeader>
                <CardDescription>{status}</CardDescription>
                <CardTitle className="text-2xl tabular-nums">{count}</CardTitle>
              </CardHeader>
            </Card>
          );
        })}
      </div>

      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <Tabs
          value={filter}
          onValueChange={(value) =>
            setFilter(value as "All" | ApplicationStatus)
          }
        >
          <TabsList className="flex-wrap">
            <TabsTrigger value="All">All ({appliedJobs.length})</TabsTrigger>
            {STATUSES.map((status) => (
              <TabsTrigger key={status} value={status}>
                {status} ({appliedJobs.filter((j) => j.status === status).length})
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by role or company..."
            className="pl-8"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <p className="text-sm font-medium">
              {appliedJobs.length === 0
                ? "No applications saved yet"
                : "No saved applications match your current filter"}
            </p>
            <p className="max-w-md text-xs text-muted-foreground">
              {appliedJobs.length === 0
                ? "Run a fit check in Find Jobs and click “Save to Applied To” to track your role status, tailored resume, and cover letter here."
                : "Try clearing your search or switching status tabs."}
            </p>
            <Button nativeButton={false} render={<Link href="/jobs" />}>
              Analyze a Role in Find Jobs
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="flex flex-col gap-3 lg:col-span-5">
            {filtered.map((job) => {
              const isSelected = selectedJob?.id === job.id;
              return (
                <Card
                  key={job.id}
                  size="sm"
                  className={
                    isSelected
                      ? "cursor-pointer ring-2 ring-primary"
                      : "cursor-pointer hover:bg-accent/40"
                  }
                  onClick={() => setSelectedId(job.id)}
                >
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="secondary">{job.company}</Badge>
                        <Badge variant={statusBadgeVariant(job.status)}>
                          {job.status}
                        </Badge>
                      </div>
                      <Badge variant="outline">{job.fit_verdict}</Badge>
                    </div>
                    <CardTitle className="mt-1 text-sm">{job.role}</CardTitle>
                    <CardDescription className="text-xs">
                      {job.location ? `${job.location} · ` : ""}
                      {job.matched_skills.length} matched skills · Updated{" "}
                      {new Date(job.updated_at).toLocaleDateString()}
                    </CardDescription>
                  </CardHeader>
                </Card>
              );
            })}
          </div>

          {selectedJob && (
            <Card className="lg:col-span-7">
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">{selectedJob.company}</Badge>
                  <Badge variant={statusBadgeVariant(selectedJob.status)}>
                    {selectedJob.status}
                  </Badge>
                  <Badge variant="outline">{selectedJob.fit_verdict}</Badge>
                  {typeof selectedJob.resume_quality_score === "number" && (
                    <Badge variant="outline">
                      Resume {selectedJob.resume_quality_score}/100
                    </Badge>
                  )}
                  {typeof selectedJob.job_match_score === "number" && (
                    <Badge variant="outline">
                      Match {selectedJob.job_match_score}/100
                    </Badge>
                  )}
                </div>
                <CardTitle className="mt-1">{selectedJob.role}</CardTitle>
                <CardDescription>
                  Saved {new Date(selectedJob.saved_at).toLocaleDateString()}
                  {selectedJob.salary_range ? ` · ${selectedJob.salary_range}` : ""}
                </CardDescription>
                <CardAction>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label="Delete saved application"
                    onClick={() => deleteAppliedJob(selectedJob.id)}
                  >
                    <Trash2 className="text-destructive" />
                  </Button>
                </CardAction>
              </CardHeader>

              <CardContent className="flex flex-col gap-5">
                <div className="space-y-2">
                  <div className="text-xs font-medium text-muted-foreground">
                    Update Application Status
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {STATUSES.map((status) => (
                      <Button
                        key={status}
                        size="sm"
                        variant={
                          selectedJob.status === status ? "default" : "outline"
                        }
                        onClick={() => updateAppliedStatus(selectedJob.id, status)}
                      >
                        {status}
                      </Button>
                    ))}
                  </div>
                </div>

                <Tabs
                  value={docTab}
                  onValueChange={(v) => setDocTab(v as "resume" | "cover")}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <TabsList>
                      <TabsTrigger value="resume">Saved Resume</TabsTrigger>
                      <TabsTrigger value="cover">Saved Cover Letter</TabsTrigger>
                    </TabsList>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleCopy(
                          docTab === "resume"
                            ? selectedJob.tailored_resume
                            : selectedJob.cover_letter
                        )
                      }
                    >
                      {copied ? <Check /> : <Copy />}
                      {copied ? "Copied" : "Copy"}
                    </Button>
                  </div>

                  <TabsContent value="resume" className="mt-3">
                    <pre className="max-h-72 overflow-auto rounded-xl border bg-muted/40 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap">
                      {selectedJob.tailored_resume}
                    </pre>
                  </TabsContent>

                  <TabsContent value="cover" className="mt-3">
                    <pre className="max-h-72 overflow-auto rounded-xl border bg-muted/40 p-4 text-xs leading-relaxed whitespace-pre-wrap">
                      {selectedJob.cover_letter}
                    </pre>
                  </TabsContent>
                </Tabs>
              </CardContent>

              <CardFooter className="flex-wrap justify-between gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  nativeButton={false}
                  render={<Link href="/interview-prep" />}
                >
                  <MessageSquareQuote />
                  Prep Interview
                </Button>
                <Button
                  size="sm"
                  onClick={() => handleReopenInMain(selectedJob)}
                >
                  <Sparkles />
                  Re-tailor in Find Jobs
                </Button>
              </CardFooter>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
