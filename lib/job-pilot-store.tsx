"use client";

import * as React from "react";
import { DEFAULT_MODEL_ID } from "@/lib/ai-providers";
import {
  checkBackendHealth,
  FALLBACK_PROVIDERS,
  fetchProviders,
} from "@/lib/api";
import {
  authLogin,
  authLogout,
  authMe,
  authSignup,
  BackendHttpError,
  deleteAppliedOnBackend,
  deleteDocumentOnBackend,
  deleteHistoryOnBackend,
  fetchAppliedFromBackend,
  fetchDocumentsFromBackend,
  fetchHistoryFromBackend,
  fetchProfileFromBackend,
  syncAppliedToBackend,
  syncDocumentToBackend,
  syncHistoryToBackend,
  syncProfileToBackend,
  updateAppliedNotesOnBackend,
  updateAppliedStatusOnBackend,
} from "@/lib/backend-client";
import { DEFAULT_SETTINGS, DEFAULT_USER_PROFILE, storage } from "@/lib/storage";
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
  UserProfile,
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

const AUTH_STORAGE_KEYS = {
  token: "job_pilot_auth_token_v1",
  user: "job_pilot_auth_user_v1",
} as const;

function normalizeSessionToken(token?: string | null): string | null {
  const trimmed = token?.trim() ?? "";
  if (!trimmed || trimmed === "cookie-session") return null;
  return trimmed;
}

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

export function formatProfileToResumeText(profile: UserProfile): string {
  const sections: string[] = [];

  const headerLines: string[] = [];
  if (profile.fullName.trim()) {
    headerLines.push(profile.fullName.trim());
  }
  const subtitle = profile.headline.trim() || profile.targetRole.trim();
  if (subtitle) {
    headerLines.push(subtitle);
  }
  const contactParts = [
    profile.email.trim(),
    profile.phone.trim(),
    profile.location.trim(),
    profile.linkedinUrl.trim(),
    profile.githubUrl.trim(),
    profile.portfolioUrl.trim(),
  ].filter(Boolean);
  if (contactParts.length > 0) {
    headerLines.push(contactParts.join(" | "));
  }
  if (headerLines.length > 0) {
    sections.push(headerLines.join("\n"));
  }

  if (profile.summary.trim()) {
    sections.push(`SUMMARY\n${profile.summary.trim()}`);
  }

  const cleanSkills = profile.skills.map((s) => s.trim()).filter(Boolean);
  if (cleanSkills.length > 0) {
    sections.push(`SKILLS\n${cleanSkills.join(", ")}`);
  }

  if (profile.experiences.length > 0) {
    const expBlocks = profile.experiences
      .map((exp) => {
        const titleLine = [exp.role.trim(), exp.company.trim()]
          .filter(Boolean)
          .join(" — ");
        const metaLine = [exp.location.trim(), exp.duration.trim()]
          .filter(Boolean)
          .join(" | ");
        const header = [titleLine, metaLine].filter(Boolean).join(" | ");
        const bullets = exp.highlights
          .map((h) => h.trim())
          .filter(Boolean)
          .map((h) => `- ${h}`);
        return [header, ...bullets].filter(Boolean).join("\n");
      })
      .filter(Boolean);
    if (expBlocks.length > 0) {
      sections.push(`EXPERIENCE\n${expBlocks.join("\n\n")}`);
    }
  }

  if (profile.projects.length > 0) {
    const projectBlocks = profile.projects
      .map((proj) => {
        const namePart = proj.name.trim();
        const techPart = proj.techStack.trim() ? ` (${proj.techStack.trim()})` : "";
        const linkPart = proj.link?.trim() ? ` — ${proj.link.trim()}` : "";
        const title = `${namePart}${techPart}${linkPart}`.trim();
        const desc = proj.description.trim();
        return [title, desc].filter(Boolean).join("\n");
      })
      .filter(Boolean);
    if (projectBlocks.length > 0) {
      sections.push(`PROJECTS\n${projectBlocks.join("\n\n")}`);
    }
  }

  if (profile.education.length > 0) {
    const eduBlocks = profile.education
      .map((edu) => {
        const primary = [
          edu.degree.trim(),
          edu.institution.trim(),
          edu.year.trim(),
        ]
          .filter(Boolean)
          .join(" | ");
        const details = edu.details?.trim() || "";
        return [primary, details].filter(Boolean).join("\n");
      })
      .filter(Boolean);
    if (eduBlocks.length > 0) {
      sections.push(`EDUCATION\n${eduBlocks.join("\n\n")}`);
    }
  }

  const cleanCerts = profile.certifications.map((c) => c.trim()).filter(Boolean);
  if (cleanCerts.length > 0) {
    sections.push(
      `CERTIFICATIONS\n${cleanCerts.map((c) => `- ${c}`).join("\n")}`
    );
  }

  const cleanLanguages = profile.languages.map((l) => l.trim()).filter(Boolean);
  if (cleanLanguages.length > 0) {
    sections.push(`LANGUAGES\n${cleanLanguages.join(", ")}`);
  }

  if (sections.length === 0 && profile.rawResumeText.trim()) {
    return profile.rawResumeText.trim();
  }

  return sections.join("\n\n");
}

type JobPilotContextValue = {
  settings: JobPilotSettings;
  updateSettings: (patch: Partial<JobPilotSettings>) => void;
  userProfile: UserProfile;
  updateUserProfile: (
    patch: Partial<UserProfile> | ((prev: UserProfile) => UserProfile)
  ) => void;
  resetUserProfile: () => void;
  profileToResumeText: (profile?: UserProfile) => string;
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
  updateAppliedNotes: (id: string, notes: string) => void;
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
  completeOAuthSession: (token: string | null, user: UserAccount) => void;
  logout: () => Promise<void>;
};

const JobPilotContext = React.createContext<JobPilotContextValue | null>(null);

const INITIAL_DRAFT: MainWorkspaceDraft = {
  role: "",
  company: "",
  provider: DEFAULT_SETTINGS.defaultProvider,
  geminiModel: DEFAULT_MODEL_ID,
  resumeText: "",
  jobDescription: "",
  messages: [],
  result: null,
};

export function JobPilotProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] =
    React.useState<JobPilotSettings>(DEFAULT_SETTINGS);
  const [settingsHydrated, setSettingsHydrated] = React.useState(false);
  const [userProfile, setUserProfile] =
    React.useState<UserProfile>(DEFAULT_USER_PROFILE);
  const userProfileRef = React.useRef<UserProfile>(DEFAULT_USER_PROFILE);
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
          message: targetUrl ? `Connected · ${targetUrl}` : "Connected",
        });
        const liveProviders = await fetchProviders(targetUrl);
        setProviders(liveProviders);
        if (user) {
          const remoteDocs = await fetchDocumentsFromBackend(targetUrl, authToken);
          if (remoteDocs) {
            setDocuments(remoteDocs);
            storage.saveLocalDocs(remoteDocs);
          }
        }
      } else {
        setHealth({
          status: "demo",
          message: "Offline preview mode",
        });
      }
    },
    [authToken, settings.apiBaseUrl, user]
  );

  const clearWorkspaceStateAndStorage = React.useCallback(() => {
    setAppliedJobs([]);
    setHistory([]);
    setDocuments([]);
    userProfileRef.current = DEFAULT_USER_PROFILE;
    setUserProfile(DEFAULT_USER_PROFILE);
    setWorkspaceDraft(INITIAL_DRAFT);
    setSelectedJob(null);
    storage.clearAllWorkspaceStorage();
    setSettings((prev) => {
      const cleared: JobPilotSettings = {
        ...prev,
        name: "",
        email: "",
        targetRole: "",
        defaultResumeText: "",
      };
      storage.saveSettings(cleared);
      return cleared;
    });
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      const savedSettings = storage.getSettings();
      const savedProfile = storage.getProfile();
      const savedHistory = storage.getHistory();
      const savedApplied = storage.getApplied();
      const savedDocs = storage.getLocalDocs();
      const rawSavedToken = readAuthStorage<string | null>(
        AUTH_STORAGE_KEYS.token,
        null
      );
      if (rawSavedToken === "cookie-session") {
        writeAuthStorage(AUTH_STORAGE_KEYS.token, null);
      }
      const savedToken = normalizeSessionToken(rawSavedToken);
      const savedUser = readAuthStorage<UserAccount | null>(
        AUTH_STORAGE_KEYS.user,
        null
      );
      if (cancelled) return;

      const activeUser = savedUser ? savedUser : null;
      const hydratedProfile: UserProfile = {
        ...savedProfile,
        fullName:
          savedProfile.fullName || activeUser?.name || savedSettings.name || "",
        email:
          savedProfile.email || activeUser?.email || savedSettings.email || "",
        targetRole:
          savedProfile.targetRole ||
          activeUser?.target_role ||
          savedSettings.targetRole ||
          "",
        rawResumeText:
          savedProfile.rawResumeText || savedSettings.defaultResumeText || "",
      };

      setSettings(savedSettings);
      setSettingsHydrated(true);
      userProfileRef.current = hydratedProfile;
      setUserProfile(hydratedProfile);
      setHistory(savedHistory);
      setAppliedJobs(savedApplied);
      setDocuments(savedDocs);
      if (activeUser) {
        setUser(activeUser);
      }
      if (savedToken) {
        setAuthToken(savedToken);
      }
      setWorkspaceDraft((prev) => ({
        ...prev,
        provider: savedSettings.defaultProvider,
        geminiModel:
          savedSettings.defaultModel ||
          savedSettings.defaultGeminiModel ||
          DEFAULT_MODEL_ID,
        resumeText: savedSettings.defaultResumeText || prev.resumeText,
      }));

      const online = await checkBackendHealth(savedSettings.apiBaseUrl);
      if (cancelled) return;
      if (online) {
        setHealth({
          status: "online",
          message: savedSettings.apiBaseUrl
            ? `Connected · ${savedSettings.apiBaseUrl}`
            : "Connected",
        });
        const liveProviders = await fetchProviders(savedSettings.apiBaseUrl);
        if (!cancelled) {
          setProviders(liveProviders);
        }

        if (
          savedToken &&
          (savedToken.startsWith("demo-") || savedToken.startsWith("google-"))
        ) {
          // Old local-only demo sessions are not valid database sessions anymore.
          if (!cancelled) {
            setAuthToken(null);
            setUser(null);
            writeAuthStorage(AUTH_STORAGE_KEYS.token, null);
            writeAuthStorage(AUTH_STORAGE_KEYS.user, null);
            clearWorkspaceStateAndStorage();
          }
        } else {
          const meRes = await authMe(savedSettings.apiBaseUrl, savedToken);
          if (!cancelled) {
            if (meRes.unauthorized) {
              if (savedToken || savedUser) {
                setAuthToken(null);
                setUser(null);
                writeAuthStorage(AUTH_STORAGE_KEYS.token, null);
                writeAuthStorage(AUTH_STORAGE_KEYS.user, null);
                clearWorkspaceStateAndStorage();
              }
            } else if (meRes.user) {
              const resolvedUser = meRes.user;
              setUser(resolvedUser);
              writeAuthStorage(AUTH_STORAGE_KEYS.user, resolvedUser);
              const [remoteApplied, remoteHistory, remoteProfile, remoteDocs] =
                await Promise.all([
                  fetchAppliedFromBackend(savedSettings.apiBaseUrl, savedToken),
                  fetchHistoryFromBackend(savedSettings.apiBaseUrl, savedToken),
                  fetchProfileFromBackend(savedSettings.apiBaseUrl, savedToken),
                  fetchDocumentsFromBackend(savedSettings.apiBaseUrl, savedToken),
                ]);
              if (!cancelled && remoteApplied) {
                setAppliedJobs(remoteApplied);
                storage.saveApplied(remoteApplied);
              }
              if (!cancelled && remoteHistory) {
                setHistory(remoteHistory);
                storage.saveHistory(remoteHistory);
              }
              if (!cancelled && remoteDocs) {
                setDocuments(remoteDocs);
                storage.saveLocalDocs(remoteDocs);
              }
              if (!cancelled && remoteProfile) {
                const localUpdatedAt = savedProfile.updatedAt || "";
                const remoteUpdatedAt =
                  typeof remoteProfile.updatedAt === "string"
                    ? remoteProfile.updatedAt
                    : "";
                const localHasContent = Boolean(
                  savedProfile.fullName.trim() ||
                    savedProfile.summary.trim() ||
                    savedProfile.skills.length > 0 ||
                    savedProfile.experiences.length > 0 ||
                    savedProfile.rawResumeText.trim()
                );
                const shouldApplyRemote =
                  !localHasContent ||
                  !localUpdatedAt ||
                  (Boolean(remoteUpdatedAt) &&
                    remoteUpdatedAt >= localUpdatedAt);
                if (shouldApplyRemote) {
                  const mergedRemote: UserProfile = {
                    ...DEFAULT_USER_PROFILE,
                    ...remoteProfile,
                    fullName:
                      remoteProfile.fullName || resolvedUser.name || "",
                    email:
                      remoteProfile.email || resolvedUser.email || "",
                    targetRole:
                      remoteProfile.targetRole ||
                      resolvedUser.target_role ||
                      "",
                  };
                  userProfileRef.current = mergedRemote;
                  setUserProfile(mergedRemote);
                  storage.saveProfile(mergedRemote);
                }
              }
            }
          }
        }
      } else {
        setHealth({
          status: "demo",
          message: "Offline preview mode",
        });
      }
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [clearWorkspaceStateAndStorage]);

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

  const updateUserProfile = React.useCallback(
    (patch: Partial<UserProfile> | ((prev: UserProfile) => UserProfile)) => {
      const prev = userProfileRef.current;
      const merged =
        typeof patch === "function" ? patch(prev) : { ...prev, ...patch };
      const next: UserProfile = {
        ...merged,
        updatedAt: new Date().toISOString(),
      };
      userProfileRef.current = next;
      setUserProfile(next);
      storage.saveProfile(next);
      if (user) {
        void syncProfileToBackend(settings.apiBaseUrl, authToken, next);
      }

      const settingsPatch: Partial<JobPilotSettings> = {};
      if (next.fullName.trim() && next.fullName !== prev.fullName) {
        settingsPatch.name = next.fullName.trim();
      }
      if (next.email.trim() && next.email !== prev.email) {
        settingsPatch.email = next.email.trim();
      }
      if (next.targetRole.trim() && next.targetRole !== prev.targetRole) {
        settingsPatch.targetRole = next.targetRole.trim();
      }
      if (Object.keys(settingsPatch).length > 0) {
        updateSettings(settingsPatch);
      }
    },
    [authToken, settings.apiBaseUrl, updateSettings, user]
  );

  const resetUserProfile = React.useCallback(() => {
    const fresh: UserProfile = {
      ...DEFAULT_USER_PROFILE,
      skills: [],
      experiences: [],
      projects: [],
      education: [],
      languages: [],
      certifications: [],
    };
    userProfileRef.current = fresh;
    setUserProfile(fresh);
    storage.saveProfile(fresh);
    if (user) {
      void syncProfileToBackend(settings.apiBaseUrl, authToken, fresh);
    }
  }, [authToken, settings.apiBaseUrl, user]);

  const profileToResumeText = React.useCallback(
    (profile?: UserProfile) => formatProfileToResumeText(profile ?? userProfile),
    [userProfile]
  );

  const persistSession = React.useCallback(
    (nextToken: string | null, nextUser: UserAccount) => {
      clearWorkspaceStateAndStorage();
      const normalizedToken = normalizeSessionToken(nextToken);
      setAuthToken(normalizedToken);
      setUser(nextUser);
      writeAuthStorage(AUTH_STORAGE_KEYS.token, normalizedToken);
      writeAuthStorage(AUTH_STORAGE_KEYS.user, nextUser);
      const seededProfile: UserProfile = {
        ...DEFAULT_USER_PROFILE,
        fullName: nextUser.name || "",
        email: nextUser.email || "",
        targetRole: nextUser.target_role ?? "",
      };
      userProfileRef.current = seededProfile;
      setUserProfile(seededProfile);
      storage.saveProfile(seededProfile);
      updateSettings({
        name: nextUser.name || "",
        email: nextUser.email || "",
        targetRole: nextUser.target_role ?? "",
      });
    },
    [clearWorkspaceStateAndStorage, updateSettings]
  );

  const loadUserDataFromBackend = React.useCallback(
    async (token: string | null, nextUser?: UserAccount) => {
      const [remoteApplied, remoteHistory, remoteProfile, remoteDocs] =
        await Promise.all([
          fetchAppliedFromBackend(settings.apiBaseUrl, token),
          fetchHistoryFromBackend(settings.apiBaseUrl, token),
          fetchProfileFromBackend(settings.apiBaseUrl, token),
          fetchDocumentsFromBackend(settings.apiBaseUrl, token),
        ]);
      if (remoteApplied) {
        setAppliedJobs(remoteApplied);
        storage.saveApplied(remoteApplied);
      }
      if (remoteHistory) {
        setHistory(remoteHistory);
        storage.saveHistory(remoteHistory);
      }
      if (remoteDocs) {
        setDocuments(remoteDocs);
        storage.saveLocalDocs(remoteDocs);
      }
      if (remoteProfile) {
        const mergedProfile: UserProfile = {
          ...DEFAULT_USER_PROFILE,
          ...remoteProfile,
          fullName:
            remoteProfile.fullName || nextUser?.name || "",
          email:
            remoteProfile.email || nextUser?.email || "",
          targetRole:
            remoteProfile.targetRole || nextUser?.target_role || "",
        };
        userProfileRef.current = mergedProfile;
        setUserProfile(mergedProfile);
        storage.saveProfile(mergedProfile);
      }
    },
    [settings.apiBaseUrl]
  );

  const completeOAuthSession = React.useCallback(
    (token: string | null, nextUser: UserAccount) => {
      persistSession(token, nextUser);
      void loadUserDataFromBackend(token, nextUser);
    },
    [loadUserDataFromBackend, persistSession]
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
          void loadUserDataFromBackend(res.token, res.user);
          return { ok: true, mode: "backend" };
        }
      } catch (err) {
        if (err instanceof BackendHttpError) {
          return { ok: false, error: err.message, mode: "backend" };
        }
      }

      return {
        ok: false,
        error:
          "The server is waking up or temporarily unreachable. Please wait a few seconds and try again.",
        mode: "demo",
      };
    },
    [loadUserDataFromBackend, persistSession, settings.apiBaseUrl]
  );

  const signup = React.useCallback(
    async (input: SignupInput): Promise<AuthActionResult> => {
      const name = input.name.trim();
      const email = input.email.trim().toLowerCase();
      const targetRole = input.targetRole?.trim() || undefined;
      if (!name || !email || input.password.length < 8) {
        return {
          ok: false,
          error: "Name, valid email, and a password of 8+ characters are required.",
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
          void loadUserDataFromBackend(res.token, res.user);
          return { ok: true, mode: "backend" };
        }
      } catch (err) {
        if (err instanceof BackendHttpError) {
          return { ok: false, error: err.message, mode: "backend" };
        }
      }

      return {
        ok: false,
        error:
          "The server is waking up or temporarily unreachable. Please wait a few seconds and try again.",
        mode: "demo",
      };
    },
    [loadUserDataFromBackend, persistSession, settings.apiBaseUrl]
  );

  const logout = React.useCallback(async () => {
    const tokenToRevoke = authToken;
    setAuthToken(null);
    setUser(null);
    clearWorkspaceStateAndStorage();
    writeAuthStorage(AUTH_STORAGE_KEYS.token, null);
    writeAuthStorage(AUTH_STORAGE_KEYS.user, null);
    await authLogout(settings.apiBaseUrl, tokenToRevoke);
  }, [authToken, clearWorkspaceStateAndStorage, settings.apiBaseUrl]);

  const addDocument = React.useCallback(
    (doc: StoredDocument) => {
      setDocuments((prev) => {
        const next = [doc, ...prev];
        storage.saveLocalDocs(next);
        return next;
      });
      if (user) {
        void syncDocumentToBackend(settings.apiBaseUrl, authToken, doc);
      }
    },
    [authToken, settings.apiBaseUrl, user]
  );

  const removeDocument = React.useCallback(
    (id: string) => {
      setDocuments((prev) => {
        const next = prev.filter((doc) => doc.id !== id);
        storage.saveLocalDocs(next);
        return next;
      });
      if (user) {
        void deleteDocumentOnBackend(settings.apiBaseUrl, authToken, id);
      }
    },
    [authToken, settings.apiBaseUrl, user]
  );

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
      if (user) {
        void syncHistoryToBackend(settings.apiBaseUrl, authToken, created);
      }
      return created;
    },
    [authToken, settings.apiBaseUrl, user]
  );

  const deleteHistoryEntry = React.useCallback(
    (id: string) => {
      setHistory((prev) => {
        const next = prev.filter((item) => item.id !== id);
        storage.saveHistory(next);
        return next;
      });
      if (user) {
        void deleteHistoryOnBackend(settings.apiBaseUrl, authToken, id);
      }
    },
    [authToken, settings.apiBaseUrl, user]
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
      if (user) {
        void syncAppliedToBackend(settings.apiBaseUrl, authToken, created);
      }
    },
    [authToken, settings.apiBaseUrl, user]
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
      if (user) {
        void updateAppliedStatusOnBackend(
          settings.apiBaseUrl,
          authToken,
          id,
          status
        );
      }
    },
    [authToken, settings.apiBaseUrl, user]
  );

  const updateAppliedNotes = React.useCallback(
    (id: string, notes: string) => {
      const now = new Date().toISOString();
      setAppliedJobs((prev) => {
        const next = prev.map((job) =>
          job.id === id ? { ...job, notes, updated_at: now } : job
        );
        storage.saveApplied(next);
        return next;
      });
      if (user) {
        void updateAppliedNotesOnBackend(
          settings.apiBaseUrl,
          authToken,
          id,
          notes
        );
      }
    },
    [authToken, settings.apiBaseUrl, user]
  );

  const deleteAppliedJob = React.useCallback(
    (id: string) => {
      setAppliedJobs((prev) => {
        const next = prev.filter((job) => job.id !== id);
        storage.saveApplied(next);
        return next;
      });
      if (user) {
        void deleteAppliedOnBackend(settings.apiBaseUrl, authToken, id);
      }
    },
    [authToken, settings.apiBaseUrl, user]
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
      userProfile,
      updateUserProfile,
      resetUserProfile,
      profileToResumeText,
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
      updateAppliedNotes,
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
      userProfile,
      updateUserProfile,
      resetUserProfile,
      profileToResumeText,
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
      updateAppliedNotes,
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
