"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileText,
  FolderOpen,
  History as HistoryIcon,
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
import type { RunHistoryEntry, StoredDocument } from "@/types/job-pilot";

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
  const [selectedRunId, setSelectedRunId] = React.useState<string | null>(
    history[0]?.id ?? null
  );
  const [selectedDocId, setSelectedDocId] = React.useState<string | null>(
    documents[0]?.id ?? null
  );

  const filteredRuns = history.filter((run) => {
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

  const handleOpenInMain = (run: RunHistoryEntry) => {
    loadRunIntoWorkspace(run);
    router.push("/jobs");
  };

  const handleUseDocInMain = (doc: StoredDocument) => {
    setWorkspaceDraft((prev) => ({
      ...prev,
      resumeText: doc.extracted_text,
    }));
    router.push("/jobs");
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            History
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground md:text-base">
            Browse past fit/chat runs and inspect ingested documents ({health.status === "online" ? "synced with backend" : "local workspace"}).
          </p>
        </div>
        <Button size="default" nativeButton={false} render={<Link href="/jobs" />}>
          <Sparkles />
          New Run in Find Jobs
        </Button>
      </div>

      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as "runs" | "documents")}
        >
          <TabsList>
            <TabsTrigger value="runs">
              <HistoryIcon className="size-4" />
              Past Runs ({history.length})
            </TabsTrigger>
            <TabsTrigger value="documents">
              <FileText className="size-4" />
              Ingested Documents ({documents.length})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-full md:w-80">
          <Search className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search runs or filenames..."
            className="h-10 pl-9 text-sm"
          />
        </div>
      </div>

      <Tabs value={tab}>
        <TabsContent value="runs">
          {filteredRuns.length === 0 ? (
            <Card className="border-dashed [--card-spacing:--spacing(6)]">
              <CardContent className="flex flex-col items-center justify-center gap-4 py-14 text-center">
                <p className="text-base font-medium text-muted-foreground">
                  No fit/chat runs found.
                </p>
                <Button size="default" nativeButton={false} render={<Link href="/jobs" />}>
                  Run First Analysis
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="flex flex-col gap-3.5 p-1 lg:col-span-5">
                {filteredRuns.map((run) => {
                  const isSelected = selectedRun?.id === run.id;
                  return (
                    <Card
                      key={run.id}
                      className={`cursor-pointer [--card-spacing:--spacing(5)] transition-all ${
                        isSelected
                          ? "ring-2 ring-primary bg-accent/25 shadow-sm"
                          : "hover:bg-accent/40"
                      }`}
                      onClick={() => setSelectedRunId(run.id)}
                    >
                      <CardHeader className="gap-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="secondary">{run.company}</Badge>
                            <Badge variant="outline">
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
                <Card className="[--card-spacing:--spacing(6)] lg:col-span-7">
                  <CardHeader className="gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{selectedRun.company}</Badge>
                      <Badge>{selectedRun.result.fit_verdict}</Badge>
                      <Badge variant="outline" className="font-mono">
                        {selectedRun.result.provider_used}
                      </Badge>
                      {typeof selectedRun.result.resume_quality_score ===
                        "number" && (
                        <Badge variant="outline">
                          Resume {selectedRun.result.resume_quality_score}/100
                        </Badge>
                      )}
                      {typeof selectedRun.result.job_match_score ===
                        "number" && (
                        <Badge variant="outline">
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
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Delete run"
                        onClick={() => deleteHistoryEntry(selectedRun.id)}
                      >
                        <Trash2 className="text-destructive" />
                      </Button>
                    </CardAction>
                  </CardHeader>

                  <CardContent className="space-y-5">
                    <div className="rounded-xl border bg-muted/30 p-4 text-sm leading-relaxed">
                      <span className="font-semibold text-foreground">
                        Fit Reasoning:{" "}
                      </span>
                      <span className="text-muted-foreground">
                        {selectedRun.result.fit_reasoning}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Tailored Resume Snapshot
                      </div>
                      <pre className="max-h-72 overflow-auto rounded-xl border bg-muted/40 p-5 font-mono text-sm leading-relaxed whitespace-pre-wrap">
                        {selectedRun.result.tailored_resume}
                      </pre>
                    </div>
                  </CardContent>

                  <CardFooter className="flex-wrap justify-between gap-3">
                    <span className="text-sm text-muted-foreground">
                      {selectedRun.messages.length} thread messages
                    </span>
                    <Button onClick={() => handleOpenInMain(selectedRun)}>
                      <FolderOpen />
                      Open in Find Jobs
                    </Button>
                  </CardFooter>
                </Card>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="documents">
          {filteredDocs.length === 0 ? (
            <Card className="border-dashed [--card-spacing:--spacing(6)]">
              <CardContent className="py-14 text-center text-base text-muted-foreground">
                No ingested documents match your search.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="flex flex-col gap-3.5 p-1 lg:col-span-5">
                {filteredDocs.map((doc) => {
                  const isSelected = selectedDoc?.id === doc.id;
                  return (
                    <Card
                      key={doc.id}
                      className={`cursor-pointer [--card-spacing:--spacing(5)] transition-all ${
                        isSelected
                          ? "ring-2 ring-primary bg-accent/25 shadow-sm"
                          : "hover:bg-accent/40"
                      }`}
                      onClick={() => setSelectedDocId(doc.id)}
                    >
                      <CardHeader className="gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="outline">{doc.mime_type}</Badge>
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
                <Card className="[--card-spacing:--spacing(6)] lg:col-span-7">
                  <CardHeader className="gap-1.5">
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
                  </CardHeader>
                  <CardContent>
                    <pre className="max-h-96 overflow-auto rounded-xl border bg-muted/40 p-5 font-mono text-sm leading-relaxed whitespace-pre-wrap">
                      {selectedDoc.extracted_text}
                    </pre>
                  </CardContent>
                  <CardFooter className="justify-end">
                    <Button onClick={() => handleUseDocInMain(selectedDoc)}>
                      <Sparkles />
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
