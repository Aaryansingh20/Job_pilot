"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppIcon, type AppIconName } from "@/components/app-icon";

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
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useJobPilot } from "@/lib/job-pilot-store";
import type { ApplicationStatus, AppliedJob, FitVerdict } from "@/types/job-pilot";

const STATUSES: ApplicationStatus[] = [
  "Applied",
  "Interview",
  "Offer",
  "Rejected",
];

const NOTES_STORAGE_KEY = "job_pilot_applied_notes_v1";

// Shared translucent glass tokens matching landing page & /jobs
const GLASS_SURFACE_CLASS =
  "rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] shadow-[0_18px_42px_-20px_rgba(11,14,13,0.10)] dark:shadow-[0_18px_42px_-20px_rgba(0,0,0,0.65)]";

// Static card for repeating grid/list items (zero scroll lag)
const GLASS_CARD_STATIC_CLASS =
  "rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] shadow-[0_12px_30px_-18px_rgba(11,14,13,0.10)] transition-all duration-200 dark:shadow-[0_18px_42px_-20px_rgba(0,0,0,0.65)]";

const GLASS_PILL_BUTTON_CLASS =
  "rounded-full border border-[var(--surface-border)] bg-[var(--surface-pill)] text-foreground transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--surface-pill-hover)]";

const PRIMARY_PILL_CLASS =
  "group relative overflow-hidden rounded-full bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--accent,var(--primary))]";

const GLASS_INNER_PANEL_CLASS =
  "rounded-2xl border border-[var(--surface-border)] bg-black/[0.02] dark:bg-[var(--surface-subcard,#101115)]";

const DARK_INPUT_CLASS =
  "border border-[var(--surface-border)] bg-[var(--surface-field)] text-foreground placeholder:text-muted-foreground hover:bg-[var(--surface-field-hover)] focus-visible:border-[var(--accent,var(--primary))]/60 focus-visible:ring-2 focus-visible:ring-[var(--accent,var(--primary))]/20";

function statusIconName(status: ApplicationStatus): AppIconName {
  switch (status) {
    case "Offer":
      return "trophy";
    case "Interview":
      return "clock";
    case "Rejected":
      return "close";
    default:
      return "check";
  }
}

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

function getSafeExternalUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

function getDomainLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "original posting";
  }
}

function readNotesMap(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(NOTES_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeNotesMap(map: Record<string, string>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota issues
  }
}

export default function AppliedPage() {
  const router = useRouter();
  const {
    appliedJobs,
    saveToApplied,
    updateAppliedStatus,
    updateAppliedNotes,
    deleteAppliedJob,
    setWorkspaceDraft,
    settings,
    user,
  } = useJobPilot();

  const [filter, setFilter] = React.useState<"All" | ApplicationStatus>("All");
  const [query, setQuery] = React.useState("");
  const [selectedId, setSelectedId] = React.useState<string | null>(
    appliedJobs[0]?.id ?? null
  );
  const [docTab, setDocTab] = React.useState<"resume" | "cover" | "notes">(
    "resume"
  );
  const [copied, setCopied] = React.useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(
    null
  );

  // Per-application notes (synced to backend when signed in + local fallback)
  const [notesMap, setNotesMap] = React.useState<Record<string, string>>({});
  const [noteDraftOverride, setNoteDraftOverride] = React.useState<{
    jobId: string;
    text: string;
  } | null>(null);
  const [noteSaved, setNoteSaved] = React.useState(false);

  // Add Application modal state
  const [showAddModal, setShowAddModal] = React.useState(false);
  const [newRole, setNewRole] = React.useState("");
  const [newCompany, setNewCompany] = React.useState("");
  const [newLocation, setNewLocation] = React.useState("");
  const [newSalary, setNewSalary] = React.useState("");
  const [newSourceUrl, setNewSourceUrl] = React.useState("");
  const [newStatus, setNewStatus] = React.useState<ApplicationStatus>("Applied");
  const [newFit, setNewFit] = React.useState<FitVerdict>("Good Fit");
  const [newDescription, setNewDescription] = React.useState("");

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setNotesMap(readNotesMap());
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const filtered = appliedJobs.filter((job) => {
    const matchesStatus = filter === "All" || job.status === filter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      job.role.toLowerCase().includes(q) ||
      job.company.toLowerCase().includes(q) ||
      (job.location ?? "").toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const selectedJob: AppliedJob | undefined =
    filtered.find((j) => j.id === selectedId) ?? filtered[0];

  const selectedJobId = selectedJob?.id ?? null;
  const selectedJobStoredNote =
    selectedJob?.notes !== undefined && selectedJob.notes !== ""
      ? selectedJob.notes
      : selectedJobId
        ? (notesMap[selectedJobId] ?? selectedJob?.notes ?? "")
        : "";

  const noteDraft =
    noteDraftOverride && noteDraftOverride.jobId === selectedJobId
      ? noteDraftOverride.text
      : selectedJobStoredNote;

  const handleSelectJob = (id: string) => {
    setSelectedId(id);
    setNoteDraftOverride(null);
    setNoteSaved(false);
    setConfirmDeleteId(null);
  };

  const selectedSourceUrl = getSafeExternalUrl(selectedJob?.source_url);

  const handleCopy = async (text: string) => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleSaveNote = () => {
    if (!selectedJob) return;
    updateAppliedNotes(selectedJob.id, noteDraft);
    const next = { ...notesMap, [selectedJob.id]: noteDraft };
    setNotesMap(next);
    writeNotesMap(next);
    setNoteDraftOverride(null);
    setNoteSaved(true);
    setTimeout(() => setNoteSaved(false), 1600);
  };

  const handleDelete = (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    deleteAppliedJob(id);
    const nextNotes = { ...notesMap };
    delete nextNotes[id];
    setNotesMap(nextNotes);
    writeNotesMap(nextNotes);
    setConfirmDeleteId(null);
    if (selectedId === id) {
      const remaining = filtered.filter((j) => j.id !== id);
      setSelectedId(remaining[0]?.id ?? null);
    }
  };

  const handleReopenInMain = (job: AppliedJob) => {
    setWorkspaceDraft((prev) => ({
      ...prev,
      role: job.role,
      company: job.company,
      resumeText: job.tailored_resume || settings.defaultResumeText || prev.resumeText,
      jobDescription: job.job_description,
    }));
    router.push("/jobs");
  };

  const handleOpenInBuilder = (job: AppliedJob) => {
    setWorkspaceDraft((prev) => ({
      ...prev,
      role: job.role,
      company: job.company,
      resumeText: job.tailored_resume || settings.defaultResumeText || prev.resumeText,
      jobDescription: job.job_description,
    }));
    router.push("/resume-builder");
  };

  const handlePrepInterview = (job: AppliedJob) => {
    setWorkspaceDraft((prev) => ({
      ...prev,
      role: job.role,
      company: job.company,
    }));
    router.push("/interview-prep");
  };

  const handleCreateApplication = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRole.trim() || !newCompany.trim()) return;
    saveToApplied({
      role: newRole.trim(),
      company: newCompany.trim(),
      location: newLocation.trim() || undefined,
      salary_range: newSalary.trim() || undefined,
      source_url: newSourceUrl.trim() || undefined,
      status: newStatus,
      fit_verdict: newFit,
      matched_skills: [],
      missing_skills: [],
      tailored_resume:
        settings.defaultResumeText ||
        `Tailored resume for ${newRole.trim()} at ${newCompany.trim()}`,
      cover_letter: `Dear ${newCompany.trim()} Hiring Team,\n\nI am excited to apply for the ${newRole.trim()} position.`,
      job_description:
        newDescription.trim() || `${newRole.trim()} at ${newCompany.trim()}`,
    });
    setNewRole("");
    setNewCompany("");
    setNewLocation("");
    setNewSalary("");
    setNewSourceUrl("");
    setNewStatus("Applied");
    setNewFit("Good Fit");
    setNewDescription("");
    setShowAddModal(false);
  };

  return (
    <div className="flex flex-col gap-6">
      {!user && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] px-4 py-3 text-xs sm:text-sm"
        >
          <div className="flex items-center gap-2 text-muted-foreground">
            <AppIcon name="info" size={16} className="shrink-0" />
            <span>Guest mode — saved in this browser only.</span>
          </div>
          <Link
            href="/login"
            className="font-semibold text-[var(--accent,var(--primary))] underline-offset-4 hover:underline"
          >
            Sign in to sync →
          </Link>
        </div>
      )}

      <div className={`${GLASS_SURFACE_CLASS} flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6`}>
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Applied To
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground md:text-base">
            Track submitted applications, verify original job postings, update interview stages, and manage notes &amp; tailored documents.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            className={`h-10 px-4 ${GLASS_PILL_BUTTON_CLASS}`}
            onClick={() => setShowAddModal(true)}
          >
            <AppIcon name="plus" size={17} />
            Add Application
          </Button>
          <Button
            className={`h-10 px-4 ${PRIMARY_PILL_CLASS}`}
            nativeButton={false}
            render={<Link href="/jobs" />}
          >
            <AppIcon name="sparkles" size={18} />
            Tailor &amp; Add Role
          </Button>
        </div>
      </div>

      {/* Pipeline Summary (clickable status filters, no backdrop-blur on repeating cards) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STATUSES.map((status) => {
          const count = appliedJobs.filter((j) => j.status === status).length;
          const isActive = filter === status;
          return (
            <Card
              key={status}
              role="button"
              tabIndex={0}
              onClick={() => setFilter(isActive ? "All" : status)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setFilter(isActive ? "All" : status);
                }
              }}
              className={`cursor-pointer [--card-spacing:--spacing(5)] ${GLASS_CARD_STATIC_CLASS} ${
                isActive
                  ? "ring-2 ring-[var(--accent,var(--primary))] bg-[var(--surface-pill)]"
                  : "hover:-translate-y-0.5 hover:bg-[var(--surface-pill-hover)]"
              }`}
            >
              <CardHeader className="gap-1.5">
                <CardDescription className="flex items-center justify-between text-sm font-medium">
                  <span>{status}</span>
                  <AppIcon name={statusIconName(status)} size={20} />
                </CardDescription>
                <CardTitle className="text-3xl font-bold tabular-nums">
                  {count}
                </CardTitle>
              </CardHeader>
            </Card>
          );
        })}
      </div>

      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <Tabs
          value={filter}
          onValueChange={(value) =>
            setFilter(value as "All" | ApplicationStatus)
          }
        >
          <TabsList className="h-auto flex-wrap rounded-full border border-[var(--surface-border)] bg-[var(--surface-pill)] p-1">
            <TabsTrigger value="All" className="rounded-full px-3.5 py-1.5 text-xs sm:text-sm">
              All ({appliedJobs.length})
            </TabsTrigger>
            {STATUSES.map((status) => (
              <TabsTrigger
                key={status}
                value={status}
                className="rounded-full px-3.5 py-1.5 text-xs sm:text-sm"
              >
                {status} ({appliedJobs.filter((j) => j.status === status).length})
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="relative w-full md:w-80">
          <AppIcon
            name="search"
            size={17}
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by role, company, or location..."
            className={`h-10 rounded-full pl-10 pr-9 text-sm ${DARK_INPUT_CLASS}`}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground hover:text-foreground"
            >
              <span aria-hidden="true" className="text-base leading-none">
                ×
              </span>
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className={`border-dashed [--card-spacing:--spacing(6)] ${GLASS_SURFACE_CLASS}`}>
          <CardContent className="flex flex-col items-center justify-center gap-4 py-14 text-center">
            <AppIcon
              name={appliedJobs.length === 0 ? "folder-open" : "mag"}
              size={48}
            />
            <p className="text-base font-medium">
              {appliedJobs.length === 0
                ? "No applications saved yet"
                : "No saved applications match your current filter"}
            </p>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              {appliedJobs.length === 0
                ? "Run a fit check in Find Jobs or click Add Application to track your role status, tailored resume, and cover letter here."
                : "Try clearing your search or switching status tabs."}
            </p>
            <div className="flex flex-wrap justify-center gap-2.5">
              {appliedJobs.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  className={`h-10 px-4 ${GLASS_PILL_BUTTON_CLASS}`}
                  onClick={() => {
                    setFilter("All");
                    setQuery("");
                  }}
                >
                  Clear Filters
                </Button>
              )}
              <Button
                className={`h-10 px-5 ${PRIMARY_PILL_CLASS}`}
                nativeButton={false}
                render={<Link href="/jobs" />}
              >
                Analyze a Role in Find Jobs
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="flex flex-col gap-3.5 p-0.5 lg:col-span-5">
            {filtered.map((job) => {
              const isSelected = selectedJob?.id === job.id;
              const itemSourceUrl = getSafeExternalUrl(job.source_url);
              return (
                <Card
                  key={job.id}
                  className={`cursor-pointer [--card-spacing:--spacing(5)] ${GLASS_CARD_STATIC_CLASS} ${
                    isSelected
                      ? "ring-2 ring-[var(--accent,var(--primary))] bg-[var(--surface-pill)] dark:bg-[var(--surface-subcard,#101115)]"
                      : "hover:bg-[var(--surface-pill-hover)] dark:hover:bg-[var(--surface-field)]/50"
                  }`}
                  onClick={() => handleSelectJob(job.id)}
                >
                  <CardHeader className="gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="rounded-full">
                          {job.company}
                        </Badge>
                        <Badge
                          variant={statusBadgeVariant(job.status)}
                          className="gap-1.5 rounded-full"
                        >
                          <AppIcon name={statusIconName(job.status)} size={14} />
                          {job.status}
                        </Badge>
                      </div>
                      <Badge variant="outline" className="rounded-full">
                        {job.fit_verdict}
                      </Badge>
                    </div>
                    <CardTitle className="mt-1 text-base font-semibold leading-snug">
                      {job.role}
                    </CardTitle>
                    <CardDescription className="text-sm leading-relaxed">
                      {job.location ? `${job.location} · ` : ""}
                      {job.matched_skills.length} matched skills · Updated{" "}
                      {new Date(job.updated_at).toLocaleDateString()}
                    </CardDescription>
                    {itemSourceUrl && (
                      <div className="pt-1">
                        <a
                          href={itemSourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                        >
                          <span aria-hidden="true" className="text-xs leading-none">
                            ↗
                          </span>
                          View posting on {getDomainLabel(itemSourceUrl)}
                        </a>
                      </div>
                    )}
                  </CardHeader>
                </Card>
              );
            })}
          </div>

          {selectedJob && (
            <Card className={`[--card-spacing:--spacing(6)] lg:col-span-7 ${GLASS_SURFACE_CLASS}`}>
              <CardHeader className="gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary" className="rounded-full">
                    {selectedJob.company}
                  </Badge>
                  <Badge
                    variant={statusBadgeVariant(selectedJob.status)}
                    className="gap-1.5 rounded-full"
                  >
                    <AppIcon name={statusIconName(selectedJob.status)} size={14} />
                    {selectedJob.status}
                  </Badge>
                  <Badge variant="outline" className="rounded-full">
                    {selectedJob.fit_verdict}
                  </Badge>
                  {typeof selectedJob.resume_quality_score === "number" && (
                    <Badge variant="outline" className="rounded-full">
                      Resume {selectedJob.resume_quality_score}/100
                    </Badge>
                  )}
                  {typeof selectedJob.job_match_score === "number" && (
                    <Badge variant="outline" className="rounded-full">
                      Match {selectedJob.job_match_score}/100
                    </Badge>
                  )}
                </div>
                <CardTitle className="mt-1 text-xl">
                  {selectedJob.role}
                </CardTitle>
                <CardDescription className="text-sm">
                  Saved {new Date(selectedJob.saved_at).toLocaleDateString()}
                  {selectedJob.location ? ` · ${selectedJob.location}` : ""}
                  {selectedJob.salary_range
                    ? ` · ${selectedJob.salary_range}`
                    : ""}
                </CardDescription>
                <CardAction>
                  <Button
                    size="sm"
                    variant={
                      confirmDeleteId === selectedJob.id
                        ? "destructive"
                        : "ghost"
                    }
                    className="h-9 rounded-full px-3"
                    aria-label="Delete saved application"
                    onClick={() => handleDelete(selectedJob.id)}
                  >
                    <AppIcon name="trash" size={17} />
                    {confirmDeleteId === selectedJob.id ? "Confirm Delete" : ""}
                  </Button>
                </CardAction>
              </CardHeader>

              <CardContent className="flex flex-col gap-6">
                {selectedSourceUrl && (
                  <div
                    className={`flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center ${GLASS_INNER_PANEL_CLASS}`}
                  >
                    <div className="space-y-0.5">
                      <div className="text-sm font-semibold text-foreground">
                        Original Job Posting
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Source link on {getDomainLabel(selectedSourceUrl)}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className={`h-9 shrink-0 gap-1.5 px-4 ${GLASS_PILL_BUTTON_CLASS}`}
                      nativeButton={false}
                      render={
                        <a
                          href={selectedSourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        />
                      }
                    >
                      <span aria-hidden="true" className="text-sm leading-none">
                        ↗
                      </span>
                      Verify Original Posting
                    </Button>
                  </div>
                )}

                <div className="space-y-2.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Update Application Status
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {STATUSES.map((status) => {
                      const active = selectedJob.status === status;
                      return (
                        <Button
                          key={status}
                          size="sm"
                          variant={active ? "default" : "outline"}
                          className={`h-9 gap-1.5 px-4 ${
                            active ? PRIMARY_PILL_CLASS : GLASS_PILL_BUTTON_CLASS
                          }`}
                          onClick={() =>
                            updateAppliedStatus(selectedJob.id, status)
                          }
                        >
                          <AppIcon name={statusIconName(status)} size={16} />
                          {status}
                        </Button>
                      );
                    })}
                  </div>
                </div>

                <Tabs
                  value={docTab}
                  onValueChange={(v) =>
                    setDocTab(v as "resume" | "cover" | "notes")
                  }
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <TabsList className="h-auto rounded-full border border-[var(--surface-border)] bg-[var(--surface-pill)] p-1">
                      <TabsTrigger value="resume" className="rounded-full px-3.5 py-1.5 text-xs sm:text-sm">
                        Saved Resume
                      </TabsTrigger>
                      <TabsTrigger value="cover" className="rounded-full px-3.5 py-1.5 text-xs sm:text-sm">
                        Cover Letter
                      </TabsTrigger>
                      <TabsTrigger value="notes" className="rounded-full px-3.5 py-1.5 text-xs sm:text-sm">
                        Notes
                      </TabsTrigger>
                    </TabsList>
                    {docTab !== "notes" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className={`h-9 px-4 ${GLASS_PILL_BUTTON_CLASS}`}
                        onClick={() =>
                          handleCopy(
                            docTab === "resume"
                              ? selectedJob.tailored_resume
                              : selectedJob.cover_letter
                          )
                        }
                      >
                        {copied ? (
                          <AppIcon name="check" size={17} />
                        ) : (
                          <AppIcon name="copy" size={17} />
                        )}
                        {copied ? "Copied" : "Copy"}
                      </Button>
                    )}
                  </div>

                  <TabsContent value="resume" className="mt-4">
                    <pre
                      className={`max-h-80 overflow-auto p-5 font-mono text-sm leading-relaxed whitespace-pre-wrap ${GLASS_INNER_PANEL_CLASS}`}
                    >
                      {selectedJob.tailored_resume}
                    </pre>
                  </TabsContent>

                  <TabsContent value="cover" className="mt-4">
                    <pre
                      className={`max-h-80 overflow-auto p-5 text-sm leading-relaxed whitespace-pre-wrap ${GLASS_INNER_PANEL_CLASS}`}
                    >
                      {selectedJob.cover_letter}
                    </pre>
                  </TabsContent>

                  <TabsContent value="notes" className="mt-4 space-y-3">
                    <Textarea
                      rows={6}
                      value={noteDraft}
                      onChange={(e) => {
                        if (selectedJobId) {
                          setNoteDraftOverride({
                            jobId: selectedJobId,
                            text: e.target.value,
                          });
                        }
                        setNoteSaved(false);
                      }}
                      placeholder="Add recruiter contacts, interview dates, follow-up reminders, or compensation notes..."
                      className={`rounded-2xl p-4 text-sm leading-relaxed ${DARK_INPUT_CLASS}`}
                    />
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs text-muted-foreground">
                        Synced to your account when signed in, and saved locally in browser storage.
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        className={`h-9 px-4 ${PRIMARY_PILL_CLASS}`}
                        onClick={handleSaveNote}
                      >
                        {noteSaved ? (
                          <AppIcon name="check" size={17} />
                        ) : (
                          <AppIcon name="save" size={17} />
                        )}
                        {noteSaved ? "Saved!" : "Save Note"}
                      </Button>
                    </div>
                  </TabsContent>
                </Tabs>
              </CardContent>

              <CardFooter className="flex-wrap justify-between gap-2.5">
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className={`h-9 px-4 ${GLASS_PILL_BUTTON_CLASS}`}
                    onClick={() => handlePrepInterview(selectedJob)}
                  >
                    <AppIcon name="interview" size={18} />
                    Prep Interview
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className={`h-9 px-4 ${GLASS_PILL_BUTTON_CLASS}`}
                    onClick={() => handleOpenInBuilder(selectedJob)}
                  >
                    <AppIcon name="resume" size={18} />
                    Resume Builder
                  </Button>
                </div>
                <Button
                  size="sm"
                  className={`h-9 px-4 ${PRIMARY_PILL_CLASS}`}
                  onClick={() => handleReopenInMain(selectedJob)}
                >
                  <AppIcon name="sparkles" size={18} />
                  Re-tailor in Find Jobs
                </Button>
              </CardFooter>
            </Card>
          )}
        </div>
      )}

      {/* Add Application Modal */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add Application"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowAddModal(false)}
        >
          <Card
            className={`w-full max-w-lg [--card-spacing:--spacing(6)] ${GLASS_SURFACE_CLASS}`}
            onClick={(e) => e.stopPropagation()}
          >
            <form onSubmit={handleCreateApplication}>
              <CardHeader className="gap-1">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-lg">Add Application</CardTitle>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    className="rounded-full"
                    aria-label="Close modal"
                    onClick={() => setShowAddModal(false)}
                  >
                    <span aria-hidden="true" className="text-base leading-none">
                      ×
                    </span>
                  </Button>
                </div>
                <CardDescription>
                  Manually log an application to track its status and notes.
                </CardDescription>
              </CardHeader>

              <CardContent className="grid gap-4 py-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="add-role">Role *</Label>
                    <Input
                      id="add-role"
                      required
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value)}
                      placeholder="e.g. Senior Frontend Engineer"
                      className={`h-10 rounded-xl ${DARK_INPUT_CLASS}`}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="add-company">Company *</Label>
                    <Input
                      id="add-company"
                      required
                      value={newCompany}
                      onChange={(e) => setNewCompany(e.target.value)}
                      placeholder="e.g. Linear"
                      className={`h-10 rounded-xl ${DARK_INPUT_CLASS}`}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="add-location">Location</Label>
                    <Input
                      id="add-location"
                      value={newLocation}
                      onChange={(e) => setNewLocation(e.target.value)}
                      placeholder="e.g. Remote (US)"
                      className={`h-10 rounded-xl ${DARK_INPUT_CLASS}`}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="add-salary">Salary Range</Label>
                    <Input
                      id="add-salary"
                      value={newSalary}
                      onChange={(e) => setNewSalary(e.target.value)}
                      placeholder="e.g. $160k - $190k"
                      className={`h-10 rounded-xl ${DARK_INPUT_CLASS}`}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="add-status">Status</Label>
                    <select
                      id="add-status"
                      value={newStatus}
                      onChange={(e) =>
                        setNewStatus(e.target.value as ApplicationStatus)
                      }
                      className={`flex h-10 w-full rounded-xl px-3.5 text-sm outline-none dark:[color-scheme:dark] ${DARK_INPUT_CLASS}`}
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="add-fit">Fit Verdict</Label>
                    <select
                      id="add-fit"
                      value={newFit}
                      onChange={(e) => setNewFit(e.target.value as FitVerdict)}
                      className={`flex h-10 w-full rounded-xl px-3.5 text-sm outline-none dark:[color-scheme:dark] ${DARK_INPUT_CLASS}`}
                    >
                      {(
                        [
                          "Strong Fit",
                          "Good Fit",
                          "Partial Fit",
                          "Low Fit",
                        ] as FitVerdict[]
                      ).map((fit) => (
                        <option key={fit} value={fit}>
                          {fit}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="add-url">Job Posting URL</Label>
                  <Input
                    id="add-url"
                    type="url"
                    value={newSourceUrl}
                    onChange={(e) => setNewSourceUrl(e.target.value)}
                    placeholder="https://..."
                    className={`h-10 rounded-xl ${DARK_INPUT_CLASS}`}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="add-desc">Job Description / Notes</Label>
                  <Textarea
                    id="add-desc"
                    rows={3}
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    placeholder="Optional job description or notes..."
                    className={`rounded-xl ${DARK_INPUT_CLASS}`}
                  />
                </div>
              </CardContent>

              <CardFooter className="justify-end gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  className={`h-9 px-4 ${GLASS_PILL_BUTTON_CLASS}`}
                  onClick={() => setShowAddModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className={`h-9 px-5 ${PRIMARY_PILL_CLASS}`}
                >
                  Save Application
                </Button>
              </CardFooter>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
