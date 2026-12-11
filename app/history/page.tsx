"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/app-icon";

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
import type {
  FitVerdict,
  RunHistoryEntry,
  StoredDocument,
} from "@/types/job-pilot";

const FIT_FILTERS: Array<"All" | FitVerdict> = [
  "All",
  "Strong Fit",
  "Good Fit",
  "Partial Fit",
  "Low Fit",
];

const GLASS_SURFACE_CLASS =
  "rounded-2xl border border-black/[0.09] bg-white/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_42px_-20px_rgba(11,14,13,0.10)] dark:border-white/[0.08] dark:bg-[#12141c] dark:shadow-[0_18px_42px_-20px_rgba(0,0,0,0.65)]";

const GLASS_CARD_STATIC_CLASS =
  "rounded-2xl border border-black/[0.09] bg-white/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_30px_-18px_rgba(11,14,13,0.10)] transition-all duration-200 dark:border-white/[0.08] dark:bg-[#12141c] dark:shadow-[0_18px_42px_-20px_rgba(0,0,0,0.65)]";

const GLASS_PILL_BUTTON_CLASS =
  "rounded-full border border-black/[0.09] bg-white/60 text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] transition-all duration-200 hover:-translate-y-0.5 hover:border-black/[0.18] hover:bg-white/80 dark:border-white/[0.10] dark:bg-[#161922] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1d212e]";

const PRIMARY_PILL_CLASS =
  "group relative overflow-hidden rounded-full bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_24px_-6px_color-mix(in_srgb,var(--accent,var(--primary))_60%,transparent)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--accent,var(--primary))] hover:shadow-[0_0_32px_-4px_color-mix(in_srgb,var(--accent,var(--primary))_80%,transparent)]";

const GLASS_INNER_PANEL_CLASS =
  "rounded-2xl border border-black/[0.08] bg-black/[0.025] dark:border-white/[0.08] dark:bg-[#161922] dark:shadow-none";

export default function HistoryPage() {
  const router = useRouter();
  const {
    history,
    deleteHistoryEntry,
    documents,
    loadRunIntoWorkspace,
    setWorkspaceDraft,
    health,
  } = useJobPilot();

  const [tab, setTab] = React.useState<"runs" | "documents">("runs");
  const [query, setQuery] = React.useState("");
  const [fitFilter, setFitFilter] = React.useState<"All" | FitVerdict>("All");
  const [selectedRunId, setSelectedRunId] = React.useState<string | null>(
    history[0]?.id ?? null
  );
  const [selectedDocId, setSelectedDocId] = React.useState<string | null>(
    documents[0]?.id ?? null
  );
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(
    null
  );

  const filteredRuns = history.filter((run) => {
    const matchesFit =
      fitFilter === "All" || run.result.fit_verdict === fitFilter;
    if (!matchesFit) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      run.role.toLowerCase().includes(q) ||
      run.company.toLowerCase().includes(q) ||
      run.result.fit_verdict.toLowerCase().includes(q) ||
      run.provider.toLowerCase().includes(q)
    );
  });

  const filteredDocs = documents.filter((doc) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      doc.filename.toLowerCase().includes(q) ||
      doc.mime_type.toLowerCase().includes(q) ||
      doc.extracted_text.toLowerCase().includes(q)
    );
  });

  const selectedRun: RunHistoryEntry | undefined =
    filteredRuns.find((r) => r.id === selectedRunId) ?? filteredRuns[0];
  const selectedDoc: StoredDocument | undefined =
    filteredDocs.find((d) => d.id === selectedDocId) ?? filteredDocs[0];

  const handleSelectRun = (id: string) => {
    setSelectedRunId(id);
    setConfirmDeleteId(null);
  };

  const handleCopy = async (id: string, text: string) => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const handleDeleteRun = (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    deleteHistoryEntry(id);
    setConfirmDeleteId(null);
    if (selectedRunId === id) {
      const remaining = filteredRuns.filter((r) => r.id !== id);
      setSelectedRunId(remaining[0]?.id ?? null);
    }
  };

  const handleOpenInMain = (run: RunHistoryEntry) => {
    loadRunIntoWorkspace(run);
    router.push("/jobs");
  };

  const handleRestoreInBuilder = (run: RunHistoryEntry) => {
    loadRunIntoWorkspace(run);
    router.push("/resume-builder");
  };

  const handleUseDocInMain = (doc: StoredDocument) => {
    setWorkspaceDraft((prev) => ({
      ...prev,
      resumeText: doc.extracted_text,
    }));
    router.push("/jobs");
  };

  const handleUseDocInBuilder = (doc: StoredDocument) => {
    setWorkspaceDraft((prev) => ({
      ...prev,
      resumeText: doc.extracted_text,
    }));
    router.push("/resume-builder");
  };

  return (
    <div className="flex flex-col gap-6">
      <div
        className={`${GLASS_SURFACE_CLASS} flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6`}
      >
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            History
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground md:text-base">
            Browse past fit/chat runs and inspect ingested documents (
            {health.status === "online"
              ? "synced with backend"
              : "local workspace"}
            ).
          </p>
        </div>
        <Button
          className={`h-10 px-4 ${PRIMARY_PILL_CLASS}`}
          nativeButton={false}
          render={<Link href="/jobs" />}
        >
          <AppIcon name="sparkles" size={18} />
          New Run in Find Jobs
        </Button>
      </div>

      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as "runs" | "documents")}
        >
          <TabsList className="h-auto rounded-full border border-black/[0.09] bg-white/60 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:border-white/[0.10] dark:bg-[#161922] dark:shadow-none">
            <TabsTrigger
              value="runs"
              className="rounded-full px-4 py-1.5 text-xs sm:text-sm"
            >
              <AppIcon name="history" size={18} />
              Past Runs ({history.length})
            </TabsTrigger>
            <TabsTrigger
              value="documents"
              className="rounded-full px-4 py-1.5 text-xs sm:text-sm"
            >
              <AppIcon name="resume" size={18} />
              Ingested Documents ({documents.length})
            </TabsTrigger>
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
            placeholder="Search runs or filenames..."
            className="h-10 rounded-full border-black/[0.09] bg-white/60 pl-10 pr-9 text-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:border-white/[0.10] dark:bg-[#0b0d14] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] dark:hover:border-white/[0.18] dark:focus-visible:border-[var(--accent,var(--primary))] dark:focus-visible:bg-[#0e121d] dark:focus-visible:ring-2 dark:focus-visible:ring-[var(--accent,var(--primary))]/25"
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

      {tab === "runs" && history.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {FIT_FILTERS.map((verdict) => {
            const active = fitFilter === verdict;
            return (
              <Button
                key={verdict}
                type="button"
                size="sm"
                variant={active ? "default" : "outline"}
                className={`h-9 px-3.5 ${
                  active ? PRIMARY_PILL_CLASS : GLASS_PILL_BUTTON_CLASS
                }`}
                onClick={() => setFitFilter(verdict)}
              >
                {verdict}
              </Button>
            );
          })}
        </div>
      )}

      <Tabs value={tab}>
        <TabsContent value="runs">
          {filteredRuns.length === 0 ? (
            <Card
              className={`border-dashed [--card-spacing:--spacing(6)] ${GLASS_SURFACE_CLASS}`}
            >
              <CardContent className="flex flex-col items-center justify-center gap-4 py-14 text-center">
                <AppIcon
                  name={history.length === 0 ? "folder-open" : "mag"}
                  size={48}
                />
                <p className="text-base font-medium text-muted-foreground">
                  {history.length === 0
                    ? "No fit/chat runs found yet."
                    : "No runs match your current filter."}
                </p>
                <div className="flex flex-wrap justify-center gap-2.5">
                  {history.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      className={`h-10 px-4 ${GLASS_PILL_BUTTON_CLASS}`}
                      onClick={() => {
                        setQuery("");
                        setFitFilter("All");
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
                    Run First Analysis
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="flex flex-col gap-3.5 overscroll-contain p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:col-span-5 lg:max-h-[calc(100vh-14rem)] lg:overflow-y-auto">
                {filteredRuns.map((run) => {
                  const isSelected = selectedRun?.id === run.id;
                  return (
                    <Card
                      key={run.id}
                      className={`shrink-0 cursor-pointer [--card-spacing:--spacing(5)] ${GLASS_CARD_STATIC_CLASS} ${
                        isSelected
                          ? "ring-2 ring-[var(--accent,var(--primary))] bg-white/80 dark:bg-[#171920]"
                          : "hover:border-black/[0.18] hover:bg-white/75 dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]"
                      }`}
                      onClick={() => handleSelectRun(run.id)}
                    >
                      <CardHeader className="gap-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="secondary" className="rounded-full">
                              {run.company}
                            </Badge>
                            <Badge variant="outline" className="rounded-full">
                              {run.result.fit_verdict}
                            </Badge>
                          </div>
                          <span className="font-mono text-xs text-muted-foreground">
                            {run.provider}
                          </span>
                        </div>
                        <CardTitle className="mt-1 text-base font-semibold leading-snug">
                          {run.role}
                        </CardTitle>
                        <CardDescription className="line-clamp-2 text-sm leading-relaxed">
                          {run.result.fit_reasoning}
                        </CardDescription>
                      </CardHeader>
                    </Card>
                  );
                })}
              </div>

              {selectedRun && (
                <Card
                  className={`[--card-spacing:--spacing(6)] lg:col-span-7 ${GLASS_SURFACE_CLASS}`}
                >
                  <CardHeader className="gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary" className="rounded-full">
                        {selectedRun.company}
                      </Badge>
                      <Badge className="rounded-full">
                        {selectedRun.result.fit_verdict}
                      </Badge>
                      <Badge
                        variant="outline"
                        className="rounded-full font-mono"
                      >
                        {selectedRun.result.provider_used}
                      </Badge>
                      {typeof selectedRun.result.resume_quality_score ===
                        "number" && (
                        <Badge variant="outline" className="rounded-full">
                          Resume {selectedRun.result.resume_quality_score}/100
                        </Badge>
                      )}
                      {typeof selectedRun.result.job_match_score ===
                        "number" && (
                        <Badge variant="outline" className="rounded-full">
                          Match {selectedRun.result.job_match_score}/100
                        </Badge>
                      )}
                    </div>
                    <CardTitle className="mt-1 text-xl">
                      {selectedRun.role}
                    </CardTitle>
                    <CardDescription className="text-sm">
                      Run saved{" "}
                      {new Date(selectedRun.created_at).toLocaleString()}
                    </CardDescription>
                    <CardAction>
                      <Button
                        size="sm"
                        variant={
                          confirmDeleteId === selectedRun.id
                            ? "destructive"
                            : "ghost"
                        }
                        className="h-9 rounded-full px-3"
                        aria-label="Delete run"
                        onClick={() => handleDeleteRun(selectedRun.id)}
                      >
                        <AppIcon name="trash" size={17} />
                        {confirmDeleteId === selectedRun.id
                          ? "Confirm Delete"
                          : ""}
                      </Button>
                    </CardAction>
                  </CardHeader>

                  <CardContent className="space-y-5">
                    <div
                      className={`p-4 text-sm leading-relaxed ${GLASS_INNER_PANEL_CLASS}`}
                    >
                      <span className="font-semibold text-foreground">
                        Fit Reasoning:{" "}
                      </span>
                      <span className="text-muted-foreground">
                        {selectedRun.result.fit_reasoning}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Tailored Resume Snapshot
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className={`h-8 px-3 text-xs ${GLASS_PILL_BUTTON_CLASS}`}
                          onClick={() =>
                            handleCopy(
                              selectedRun.id,
                              selectedRun.result.tailored_resume
                            )
                          }
                        >
                          {copiedId === selectedRun.id ? (
                            <AppIcon name="check" size={16} />
                          ) : (
                            <AppIcon name="copy" size={16} />
                          )}
                          {copiedId === selectedRun.id ? "Copied" : "Copy"}
                        </Button>
                      </div>
                      <pre
                        className={`max-h-72 overflow-auto overscroll-contain p-5 font-mono text-sm leading-relaxed whitespace-pre-wrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${GLASS_INNER_PANEL_CLASS}`}
                      >
                        {selectedRun.result.tailored_resume}
                      </pre>
                    </div>
                  </CardContent>

                  <CardFooter className="flex-wrap justify-between gap-3">
                    <span className="text-sm text-muted-foreground">
                      {selectedRun.messages.length} thread messages
                    </span>
                    <div className="flex flex-wrap gap-2.5">
                      <Button
                        variant="outline"
                        className={`h-9 px-4 ${GLASS_PILL_BUTTON_CLASS}`}
                        onClick={() => handleRestoreInBuilder(selectedRun)}
                      >
                        <AppIcon name="resume" size={18} />
                        Restore in Builder
                      </Button>
                      <Button
                        className={`h-9 px-4 ${PRIMARY_PILL_CLASS}`}
                        onClick={() => handleOpenInMain(selectedRun)}
                      >
                        <AppIcon name="folder-open" size={18} />
                        Open in Find Jobs
                      </Button>
                    </div>
                  </CardFooter>
                </Card>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="documents">
          {filteredDocs.length === 0 ? (
            <Card
              className={`border-dashed [--card-spacing:--spacing(6)] ${GLASS_SURFACE_CLASS}`}
            >
              <CardContent className="flex flex-col items-center gap-3 py-14 text-center text-base text-muted-foreground">
                <AppIcon name="folder-open" size={48} />
                <span>No ingested documents match your search.</span>
                {query && (
                  <Button
                    type="button"
                    variant="outline"
                    className={`h-9 px-4 ${GLASS_PILL_BUTTON_CLASS}`}
                    onClick={() => setQuery("")}
                  >
                    Clear Search
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="flex flex-col gap-3.5 overscroll-contain p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:col-span-5 lg:max-h-[calc(100vh-14rem)] lg:overflow-y-auto">
                {filteredDocs.map((doc) => {
                  const isSelected = selectedDoc?.id === doc.id;
                  return (
                    <Card
                      key={doc.id}
                      className={`shrink-0 cursor-pointer [--card-spacing:--spacing(5)] ${GLASS_CARD_STATIC_CLASS} ${
                        isSelected
                          ? "ring-2 ring-[var(--accent,var(--primary))] bg-white/80 dark:bg-[#171920]"
                          : "hover:border-black/[0.18] hover:bg-white/75 dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]"
                      }`}
                      onClick={() => setSelectedDocId(doc.id)}
                    >
                      <CardHeader className="gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="outline" className="rounded-full">
                            {doc.mime_type}
                          </Badge>
                          <span className="text-xs font-medium text-muted-foreground">
                            {(doc.size_bytes / 1024).toFixed(1)} KB
                          </span>
                        </div>
                        <CardTitle className="mt-1 text-base font-semibold leading-snug">
                          {doc.filename}
                        </CardTitle>
                        <CardDescription className="text-sm">
                          Ingested{" "}
                          {new Date(doc.created_at).toLocaleDateString()}
                        </CardDescription>
                      </CardHeader>
                    </Card>
                  );
                })}
              </div>

              {selectedDoc && (
                <Card
                  className={`[--card-spacing:--spacing(6)] lg:col-span-7 ${GLASS_SURFACE_CLASS}`}
                >
                  <CardHeader className="gap-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <CardTitle className="text-xl">
                          {selectedDoc.filename}
                        </CardTitle>
                        <CardDescription className="text-sm">
                          {selectedDoc.mime_type} ·{" "}
                          {(selectedDoc.size_bytes / 1024).toFixed(1)} KB
                          {selectedDoc.provider_used
                            ? ` · Parser: ${selectedDoc.provider_used}`
                            : ""}
                        </CardDescription>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className={`h-9 shrink-0 px-3.5 ${GLASS_PILL_BUTTON_CLASS}`}
                        onClick={() =>
                          handleCopy(selectedDoc.id, selectedDoc.extracted_text)
                        }
                      >
                        {copiedId === selectedDoc.id ? (
                          <AppIcon name="check" size={17} />
                        ) : (
                          <AppIcon name="copy" size={17} />
                        )}
                        {copiedId === selectedDoc.id ? "Copied" : "Copy Text"}
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <pre
                      className={`max-h-96 overflow-auto overscroll-contain p-5 font-mono text-sm leading-relaxed whitespace-pre-wrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${GLASS_INNER_PANEL_CLASS}`}
                    >
                      {selectedDoc.extracted_text}
                    </pre>
                  </CardContent>
                  <CardFooter className="flex-wrap justify-end gap-2.5">
                    <Button
                      variant="outline"
                      className={`h-9 px-4 ${GLASS_PILL_BUTTON_CLASS}`}
                      onClick={() => handleUseDocInBuilder(selectedDoc)}
                    >
                      <AppIcon name="resume" size={18} />
                      Open in Builder
                    </Button>
                    <Button
                      className={`h-9 px-4 ${PRIMARY_PILL_CLASS}`}
                      onClick={() => handleUseDocInMain(selectedDoc)}
                    >
                      <AppIcon name="sparkles" size={18} />
                      Load Resume in Find Jobs
                    </Button>
                  </CardFooter>
                </Card>
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
