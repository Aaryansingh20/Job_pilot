"use client";

import * as React from "react";
import {
  checkBackendHealth,
  FALLBACK_PROVIDERS,
  fetchDocuments,
  fetchProviders,
} from "@/lib/api";
import { DEFAULT_GEMINI_MODEL } from "@/lib/gemini-models";
import { DEFAULT_SETTINGS, storage } from "@/lib/storage";
import { buildThemeCssVariables } from "@/lib/themes";
import type {
  ApplicationStatus,
  AppliedJob,
  BackendHealth,
  ChatMessage,
  ChatResponse,
  JobListing,
  JobPilotSettings,
  ProviderId,
  ProviderInfo,
  RunHistoryEntry,
  StoredDocument,
} from "@/types/job-pilot";

export type MainWorkspaceDraft = {
  role: string;
  company: string;
  provider: ProviderId;
  geminiModel: string;
  resumeText: string;
  jobDescription: string;
  messages: ChatMessage[];
  result: ChatResponse | null;
};

type JobPilotContextValue = {
  settings: JobPilotSettings;
  updateSettings: (patch: Partial<JobPilotSettings>) => void;
  health: BackendHealth;
  refreshHealth: () => Promise<void>;
  providers: ProviderInfo[];
  documents: StoredDocument[];
  addDocument: (doc: StoredDocument) => void;
  history: RunHistoryEntry[];
  addRunToHistory: (
    entry: Omit<RunHistoryEntry, "id" | "created_at">
  ) => RunHistoryEntry;
  deleteHistoryEntry: (id: string) => void;
  appliedJobs: AppliedJob[];
  saveToApplied: (job: Omit<AppliedJob, "id" | "saved_at" | "updated_at">) => void;
  updateAppliedStatus: (id: string, status: ApplicationStatus) => void;
  deleteAppliedJob: (id: string) => void;
  selectedJob: JobListing | null;
  setSelectedJob: (job: JobListing | null) => void;
  workspaceDraft: MainWorkspaceDraft;
  setWorkspaceDraft: React.Dispatch<React.SetStateAction<MainWorkspaceDraft>>;
  loadRunIntoWorkspace: (run: RunHistoryEntry) => void;
};

const JobPilotContext = React.createContext<JobPilotContextValue | null>(null);

const INITIAL_DRAFT: MainWorkspaceDraft = {
  role: "",
  company: "",
  provider: DEFAULT_SETTINGS.defaultProvider,
  geminiModel: DEFAULT_GEMINI_MODEL,
  resumeText: "",
  jobDescription: "",
  messages: [],
  result: null,
};

export function JobPilotProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] =
    React.useState<JobPilotSettings>(DEFAULT_SETTINGS);
  const [history, setHistory] = React.useState<RunHistoryEntry[]>([]);
  const [appliedJobs, setAppliedJobs] = React.useState<AppliedJob[]>([]);
  const [documents, setDocuments] = React.useState<StoredDocument[]>([]);
  const [providers, setProviders] =
    React.useState<ProviderInfo[]>(FALLBACK_PROVIDERS);
  const [health, setHealth] = React.useState<BackendHealth>({
    status: "checking",
    message: "Checking backend...",
  });
  const [selectedJob, setSelectedJob] = React.useState<JobListing | null>(null);
  const [workspaceDraft, setWorkspaceDraft] =
    React.useState<MainWorkspaceDraft>(INITIAL_DRAFT);

  const refreshHealth = React.useCallback(
    async (baseUrl?: string) => {
      const targetUrl = baseUrl ?? settings.apiBaseUrl;
      const online = await checkBackendHealth(targetUrl);
      if (online) {
        setHealth({
          status: "online",
          message: `Connected · ${targetUrl}`,
        });
        const [liveProviders, docRes] = await Promise.all([
          fetchProviders(targetUrl),
          fetchDocuments(targetUrl, storage.getLocalDocs()),
        ]);
        setProviders(liveProviders);
        setDocuments(docRes.docs);
      } else {
        setHealth({
          status: "demo",
          message: "Gemini API Live · Scraper UI",
        });
      }
    },
    [settings.apiBaseUrl]
  );

  React.useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      const savedSettings = storage.getSettings();
      const savedHistory = storage.getHistory();
      const savedApplied = storage.getApplied();
      const savedDocs = storage.getLocalDocs();
      if (cancelled) return;

      setSettings(savedSettings);
      setHistory(savedHistory);
      setAppliedJobs(savedApplied);
      setDocuments(savedDocs);
      setWorkspaceDraft((prev) => ({
        ...prev,
        provider: savedSettings.defaultProvider,
        geminiModel:
          savedSettings.defaultModel ||
          savedSettings.defaultGeminiModel ||
          DEFAULT_GEMINI_MODEL,
        resumeText: savedSettings.defaultResumeText || prev.resumeText,
      }));

      const online = await checkBackendHealth(savedSettings.apiBaseUrl);
      if (cancelled) return;
      if (online) {
        setHealth({
          status: "online",
          message: `Connected · ${savedSettings.apiBaseUrl}`,
        });
        const [liveProviders, docRes] = await Promise.all([
          fetchProviders(savedSettings.apiBaseUrl),
          fetchDocuments(savedSettings.apiBaseUrl, savedDocs),
        ]);
        if (!cancelled) {
          setProviders(liveProviders);
          setDocuments(docRes.docs);
        }
      } else {
        setHealth({
          status: "demo",
          message: "Gemini API Live · Scraper UI",
        });
      }
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    const root = document.documentElement;

    const applyTheme = (isDark: boolean) => {
      if (isDark) {
        root.classList.add("dark");
      } else {
        root.classList.remove("dark");
      }

      const vars = buildThemeCssVariables(settings.accentColor, isDark);
      for (const [key, value] of Object.entries(vars)) {
        root.style.setProperty(key, value);
      }
    };

    const mode = settings.themeMode || (settings.darkMode ? "dark" : "light");
    if (mode === "system") {
      const mql = window.matchMedia("(prefers-color-scheme: dark)");
      applyTheme(mql.matches);
      const onChange = (e: MediaQueryListEvent) => applyTheme(e.matches);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    }

    applyTheme(mode === "dark");
  }, [settings.themeMode, settings.darkMode, settings.accentColor]);

  const updateSettings = React.useCallback((patch: Partial<JobPilotSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      storage.saveSettings(next);
      return next;
    });
  }, []);

  const addDocument = React.useCallback((doc: StoredDocument) => {
    setDocuments((prev) => {
      const next = [doc, ...prev];
      storage.saveLocalDocs(next);
      return next;
    });
  }, []);

  const addRunToHistory = React.useCallback(
    (entry: Omit<RunHistoryEntry, "id" | "created_at">) => {
      const created: RunHistoryEntry = {
        ...entry,
        id: `run-${Date.now()}`,
        created_at: new Date().toISOString(),
      };
      setHistory((prev) => {
        const next = [created, ...prev];
        storage.saveHistory(next);
        return next;
      });
      return created;
    },
    []
  );

  const deleteHistoryEntry = React.useCallback((id: string) => {
    setHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      storage.saveHistory(next);
      return next;
    });
  }, []);

  const saveToApplied = React.useCallback(
    (job: Omit<AppliedJob, "id" | "saved_at" | "updated_at">) => {
      const now = new Date().toISOString();
      const created: AppliedJob = {
        ...job,
        id: `app-${Date.now()}`,
        saved_at: now,
        updated_at: now,
      };
      setAppliedJobs((prev) => {
        const next = [created, ...prev];
        storage.saveApplied(next);
        return next;
      });
    },
    []
  );

  const updateAppliedStatus = React.useCallback(
    (id: string, status: ApplicationStatus) => {
      const now = new Date().toISOString();
      setAppliedJobs((prev) => {
        const next = prev.map((job) =>
          job.id === id ? { ...job, status, updated_at: now } : job
        );
        storage.saveApplied(next);
        return next;
      });
    },
    []
  );

  const deleteAppliedJob = React.useCallback((id: string) => {
    setAppliedJobs((prev) => {
      const next = prev.filter((job) => job.id !== id);
      storage.saveApplied(next);
      return next;
    });
  }, []);

  const loadRunIntoWorkspace = React.useCallback((run: RunHistoryEntry) => {
    setWorkspaceDraft((prev) => ({
      ...prev,
      role: run.role,
      company: run.company,
      provider: run.provider,
      geminiModel: run.gemini_model || prev.geminiModel,
      resumeText: run.resume_text,
      jobDescription: run.job_description,
      messages: run.messages,
      result: run.result,
    }));
  }, []);

  const value = React.useMemo<JobPilotContextValue>(
    () => ({
      settings,
      updateSettings,
      health,
      refreshHealth,
      providers,
      documents,
      addDocument,
      history,
      addRunToHistory,
      deleteHistoryEntry,
      appliedJobs,
      saveToApplied,
      updateAppliedStatus,
      deleteAppliedJob,
      selectedJob,
      setSelectedJob,
      workspaceDraft,
      setWorkspaceDraft,
      loadRunIntoWorkspace,
    }),
    [
      settings,
      updateSettings,
      health,
      refreshHealth,
      providers,
      documents,
      addDocument,
      history,
      addRunToHistory,
      deleteHistoryEntry,
      appliedJobs,
      saveToApplied,
      updateAppliedStatus,
      deleteAppliedJob,
      selectedJob,
      workspaceDraft,
      loadRunIntoWorkspace,
    ]
  );

  return (
    <JobPilotContext.Provider value={value}>
      {children}
    </JobPilotContext.Provider>
  );
}

export function useJobPilot() {
  const ctx = React.useContext(JobPilotContext);
  if (!ctx) {
    throw new Error("useJobPilot must be used within JobPilotProvider");
  }
  return ctx;
}
