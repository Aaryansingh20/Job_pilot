"use client";

import * as React from "react";
import {
  checkBackendHealth,
  FALLBACK_PROVIDERS,
  fetchDocuments,
  fetchProviders,
} from "@/lib/api";
import {
  authLogin,
  authLogout,
  authMe,
  authSignup,
  BackendHttpError,
  deleteAppliedOnBackend,
  deleteHistoryOnBackend,
  syncAppliedToBackend,
  syncHistoryToBackend,
  updateAppliedStatusOnBackend,
} from "@/lib/backend-client";
import { DEFAULT_GEMINI_MODEL } from "@/lib/gemini-models";
import { DEFAULT_SETTINGS, storage } from "@/lib/storage";
import { buildCustomThemeVariables, getFontFamilyOption } from "@/lib/themes";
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
  UserAccount,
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

export type AuthActionResult = {
  ok: boolean;
  error?: string;
  mode: "backend" | "demo";
};

export type SignupInput = {
  name: string;
  email: string;
  password: string;
  targetRole?: string;
};

type DemoAccountRecord = {
  user: UserAccount;
  password: string;
};

const AUTH_STORAGE_KEYS = {
  token: "job_pilot_auth_token_v1",
  user: "job_pilot_auth_user_v1",
  demoAccounts: "job_pilot_demo_accounts_v1",
} as const;

function readAuthStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeAuthStorage<T>(key: string, value: T | null): void {
  if (typeof window === "undefined") return;
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // Ignore storage quota issues in private browsing
  }
}

type JobPilotContextValue = {
  settings: JobPilotSettings;
  updateSettings: (patch: Partial<JobPilotSettings>) => void;
  health: BackendHealth;
  refreshHealth: () => Promise<void>;
  providers: ProviderInfo[];
  documents: StoredDocument[];
  addDocument: (doc: StoredDocument) => void;
  removeDocument: (id: string) => void;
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
  user: UserAccount | null;
  authToken: string | null;
  login: (email: string, password: string) => Promise<AuthActionResult>;
  signup: (input: SignupInput) => Promise<AuthActionResult>;
  completeOAuthSession: (token: string, user: UserAccount) => void;
  logout: () => Promise<void>;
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
  const [settingsHydrated, setSettingsHydrated] = React.useState(false);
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
  const [user, setUser] = React.useState<UserAccount | null>(null);
  const [authToken, setAuthToken] = React.useState<string | null>(null);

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
      const savedToken = readAuthStorage<string | null>(
        AUTH_STORAGE_KEYS.token,
        null
      );
      const savedUser = readAuthStorage<UserAccount | null>(
        AUTH_STORAGE_KEYS.user,
        null
      );
      if (cancelled) return;

      setSettings(savedSettings);
      setSettingsHydrated(true);
      setHistory(savedHistory);
      setAppliedJobs(savedApplied);
      setDocuments(savedDocs);
      if (savedToken && savedUser) {
        setAuthToken(savedToken);
        setUser(savedUser);
      }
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

        if (
          savedToken &&
          !savedToken.startsWith("demo-") &&
          !savedToken.startsWith("google-")
        ) {
          const meRes = await authMe(savedSettings.apiBaseUrl, savedToken);
          if (!cancelled) {
            if (meRes.unauthorized) {
              setAuthToken(null);
              setUser(null);
              writeAuthStorage(AUTH_STORAGE_KEYS.token, null);
              writeAuthStorage(AUTH_STORAGE_KEYS.user, null);
            } else if (meRes.user) {
              setUser(meRes.user);
              writeAuthStorage(AUTH_STORAGE_KEYS.user, meRes.user);
            }
          }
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
    if (!settingsHydrated) return;

    const root = document.documentElement;
    const fontOption = getFontFamilyOption(settings.fontFamily);
    const fontSizePx = settings.fontSizePx || 15;

    root.style.fontSize = `${fontSizePx}px`;
    root.style.setProperty("--font-sans", fontOption.cssValue);
    root.style.setProperty("--font-heading", fontOption.headingCssValue);
    root.style.fontFamily = fontOption.cssValue;
    if (document.body) {
      document.body.style.fontFamily = fontOption.cssValue;
    }

    const applyTheme = (isDark: boolean) => {
      if (isDark) {
        root.classList.add("dark");
      } else {
        root.classList.remove("dark");
      }

      const vars = buildCustomThemeVariables({
        isDark,
        contrastMode: settings.contrastMode,
        darkPreset: settings.darkPreset,
        customBgHex: settings.customBgHex,
        customFgHex: settings.customFgHex,
        customAccentHex: settings.customAccentHex,
        accentColor: settings.accentColor,
      });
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
  }, [
    settingsHydrated,
    settings.themeMode,
    settings.darkMode,
    settings.contrastMode,
    settings.fontFamily,
    settings.fontSizePx,
    settings.darkPreset,
    settings.customBgHex,
    settings.customFgHex,
    settings.customAccentHex,
    settings.accentColor,
  ]);

  const updateSettings = React.useCallback((patch: Partial<JobPilotSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      storage.saveSettings(next);
      return next;
    });
  }, []);

  const persistSession = React.useCallback(
    (nextToken: string, nextUser: UserAccount) => {
      setAuthToken(nextToken);
      setUser(nextUser);
      writeAuthStorage(AUTH_STORAGE_KEYS.token, nextToken);
      writeAuthStorage(AUTH_STORAGE_KEYS.user, nextUser);
      updateSettings({
        name: nextUser.name || settings.name,
        email: nextUser.email || settings.email,
        targetRole: nextUser.target_role ?? settings.targetRole,
      });
    },
    [settings.email, settings.name, settings.targetRole, updateSettings]
  );

  const completeOAuthSession = React.useCallback(
    (token: string, nextUser: UserAccount) => {
      persistSession(token, nextUser);
    },
    [persistSession]
  );

  const login = React.useCallback(
    async (emailInput: string, password: string): Promise<AuthActionResult> => {
      const email = emailInput.trim().toLowerCase();
      if (!email || !password) {
        return {
          ok: false,
          error: "Email and password are required.",
          mode: "demo",
        };
      }

      try {
        const res = await authLogin(settings.apiBaseUrl, { email, password });
        if (res) {
          persistSession(res.token, res.user);
          return { ok: true, mode: "backend" };
        }
      } catch (err) {
        if (err instanceof BackendHttpError) {
          return { ok: false, error: err.message, mode: "backend" };
        }
      }

      // Graceful offline localStorage fallback
      const accounts = readAuthStorage<Record<string, DemoAccountRecord>>(
        AUTH_STORAGE_KEYS.demoAccounts,
        {}
      );
      const existing = accounts[email];
      if (existing) {
        if (existing.password !== password) {
          return {
            ok: false,
            error: "Incorrect password for this account.",
            mode: "demo",
          };
        }
        const token = `demo-token-${Date.now()}`;
        persistSession(token, existing.user);
        return { ok: true, mode: "demo" };
      }

      const derivedName =
        settings.name.trim() ||
        email
          .split("@")[0]
          .replace(/[._-]+/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase());

      const demoUser: UserAccount = {
        id: `demo-${Date.now()}`,
        name: derivedName,
        email,
        target_role: settings.targetRole || undefined,
        created_at: new Date().toISOString(),
      };
      accounts[email] = { user: demoUser, password };
      writeAuthStorage(AUTH_STORAGE_KEYS.demoAccounts, accounts);
      persistSession(`demo-token-${Date.now()}`, demoUser);
      return { ok: true, mode: "demo" };
    },
    [persistSession, settings.apiBaseUrl, settings.name, settings.targetRole]
  );

  const signup = React.useCallback(
    async (input: SignupInput): Promise<AuthActionResult> => {
      const name = input.name.trim();
      const email = input.email.trim().toLowerCase();
      const targetRole = input.targetRole?.trim() || undefined;
      if (!name || !email || input.password.length < 6) {
        return {
          ok: false,
          error: "Name, valid email, and a password of 6+ characters are required.",
          mode: "demo",
        };
      }

      try {
        const res = await authSignup(settings.apiBaseUrl, {
          name,
          email,
          password: input.password,
          target_role: targetRole,
        });
        if (res) {
          persistSession(res.token, res.user);
          return { ok: true, mode: "backend" };
        }
      } catch (err) {
        if (err instanceof BackendHttpError) {
          return { ok: false, error: err.message, mode: "backend" };
        }
      }

      // Graceful offline localStorage fallback
      const accounts = readAuthStorage<Record<string, DemoAccountRecord>>(
        AUTH_STORAGE_KEYS.demoAccounts,
        {}
      );
      if (accounts[email]) {
        return {
          ok: false,
          error: "An account with this email already exists. Please sign in.",
          mode: "demo",
        };
      }

      const demoUser: UserAccount = {
        id: `demo-${Date.now()}`,
        name,
        email,
        target_role: targetRole,
        created_at: new Date().toISOString(),
      };
      accounts[email] = { user: demoUser, password: input.password };
      writeAuthStorage(AUTH_STORAGE_KEYS.demoAccounts, accounts);
      persistSession(`demo-token-${Date.now()}`, demoUser);
      return { ok: true, mode: "demo" };
    },
    [persistSession, settings.apiBaseUrl]
  );

  const logout = React.useCallback(async () => {
    const tokenToRevoke = authToken;
    setAuthToken(null);
    setUser(null);
    writeAuthStorage(AUTH_STORAGE_KEYS.token, null);
    writeAuthStorage(AUTH_STORAGE_KEYS.user, null);
    if (
      tokenToRevoke &&
      !tokenToRevoke.startsWith("demo-") &&
      !tokenToRevoke.startsWith("google-")
    ) {
      await authLogout(settings.apiBaseUrl, tokenToRevoke);
    }
  }, [authToken, settings.apiBaseUrl]);

  const addDocument = React.useCallback((doc: StoredDocument) => {
    setDocuments((prev) => {
      const next = [doc, ...prev];
      storage.saveLocalDocs(next);
      return next;
    });
  }, []);

  const removeDocument = React.useCallback((id: string) => {
    setDocuments((prev) => {
      const next = prev.filter((doc) => doc.id !== id);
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
      void syncHistoryToBackend(settings.apiBaseUrl, authToken, created);
      return created;
    },
    [authToken, settings.apiBaseUrl]
  );

  const deleteHistoryEntry = React.useCallback(
    (id: string) => {
      setHistory((prev) => {
        const next = prev.filter((item) => item.id !== id);
        storage.saveHistory(next);
        return next;
      });
      void deleteHistoryOnBackend(settings.apiBaseUrl, authToken, id);
    },
    [authToken, settings.apiBaseUrl]
  );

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
      void syncAppliedToBackend(settings.apiBaseUrl, authToken, created);
    },
    [authToken, settings.apiBaseUrl]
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
      void updateAppliedStatusOnBackend(
        settings.apiBaseUrl,
        authToken,
        id,
        status
      );
    },
    [authToken, settings.apiBaseUrl]
  );

  const deleteAppliedJob = React.useCallback(
    (id: string) => {
      setAppliedJobs((prev) => {
        const next = prev.filter((job) => job.id !== id);
        storage.saveApplied(next);
        return next;
      });
      void deleteAppliedOnBackend(settings.apiBaseUrl, authToken, id);
    },
    [authToken, settings.apiBaseUrl]
  );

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
      removeDocument,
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
      user,
      authToken,
      login,
      signup,
      completeOAuthSession,
      logout,
    }),
    [
      settings,
      updateSettings,
      health,
      refreshHealth,
      providers,
      documents,
      addDocument,
      removeDocument,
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
      user,
      authToken,
      login,
      signup,
      completeOAuthSession,
      logout,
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
