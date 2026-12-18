import {
  DEFAULT_CUSTOM_ACCENT_HEX,
  DEFAULT_CUSTOM_BG_HEX,
  DEFAULT_CUSTOM_FG_HEX,
  FONT_SIZE_OPTIONS,
  getDarkPreset,
  normalizeHex,
  type FontSizePx,
} from "@/lib/themes";
import type {
  AppliedJob,
  JobPilotSettings,
  ProfileEducationItem,
  ProfileExperienceItem,
  ProfileExperienceLevel,
  ProfileProjectItem,
  ProfileWorkPreference,
  RunHistoryEntry,
  StoredDocument,
  UserProfile,
} from "@/types/job-pilot";

const KEYS = {
  settings: "job_pilot_settings_v8",
  history: "job_pilot_history_v2",
  applied: "job_pilot_applied_v2",
  docs: "job_pilot_local_docs_v2",
  profile: "job_pilot_user_profile_v1",
} as const;

const WORKSPACE_LOCAL_STORAGE_KEYS = [
  KEYS.applied,
  KEYS.history,
  KEYS.docs,
  KEYS.profile,
  "job_pilot_applied_notes_v1",
  "job_pilot_profile_links_v1",
  "job_pilot_jobs_ui_state_v1",
  "job_pilot_interview_xp_v1",
  "job_pilot_interview_prep_v1",
  "job_pilot_salary_offers_v1",
  "job_pilot_salary_checklist_v1",
  "job_pilot_profile_onboarding_dismissed_v1",
] as const;

const WORKSPACE_SESSION_STORAGE_KEYS = [
  "job_pilot_ai_copilot_chat_v1",
] as const;

export function clearAllWorkspaceStorage(): void {
  if (typeof window === "undefined") return;
  try {
    for (const key of WORKSPACE_LOCAL_STORAGE_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors in private browsing
  }
  try {
    for (const key of WORKSPACE_SESSION_STORAGE_KEYS) {
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore sessionStorage errors in private browsing
  }
}

export const DEFAULT_USER_PROFILE: UserProfile = {
  fullName: "",
  headline: "",
  email: "",
  phone: "",
  location: "",
  targetRole: "",
  experienceLevel: "Mid-level",
  workPreference: "Remote",
  portfolioUrl: "",
  githubUrl: "",
  linkedinUrl: "",
  summary: "",
  skills: [],
  experiences: [],
  projects: [],
  education: [],
  languages: [],
  certifications: [],
  rawResumeText: "",
  avatarPreset: "doodle-explorer",
  avatarUrl: "",
  coverPreset: "alpine-mountains",
  coverUrl: "",
  updatedAt: "",
};

const VALID_EXPERIENCE_LEVELS: readonly ProfileExperienceLevel[] = [
  "Junior",
  "Mid-level",
  "Senior",
  "Lead / Staff",
];

const VALID_WORK_PREFERENCES: readonly ProfileWorkPreference[] = [
  "Remote",
  "Hybrid",
  "On-site",
  "Any",
];

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function normalizeExperiences(value: unknown): ProfileExperienceItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, idx) => ({
      id: asString(item.id, `exp-${idx + 1}`),
      role: asString(item.role),
      company: asString(item.company),
      location: asString(item.location),
      duration: asString(item.duration),
      highlights: asStringArray(item.highlights),
    }));
}

function normalizeProjects(value: unknown): ProfileProjectItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, idx) => ({
      id: asString(item.id, `proj-${idx + 1}`),
      name: asString(item.name),
      techStack: asString(item.techStack),
      link: typeof item.link === "string" ? item.link : undefined,
      description: asString(item.description),
    }));
}

function normalizeEducation(value: unknown): ProfileEducationItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, idx) => ({
      id: asString(item.id, `edu-${idx + 1}`),
      degree: asString(item.degree),
      institution: asString(item.institution),
      year: asString(item.year),
      details: typeof item.details === "string" ? item.details : undefined,
    }));
}

export const DEFAULT_SETTINGS: JobPilotSettings = {
  name: "",
  email: "",
  targetRole: "",
  defaultProvider: "gemini",
  defaultModel: "gemini-3.8-flash",
  defaultGeminiModel: "gemini-3.8-flash",
  apiBaseUrl: "",
  defaultResumeText: "",
  darkMode: true,
  themeMode: "dark",
  contrastMode: "default",
  fontFamily: "inter",
  fontSizePx: 15,
  darkPreset: "mono",
  customBgHex: DEFAULT_CUSTOM_BG_HEX,
  customFgHex: DEFAULT_CUSTOM_FG_HEX,
  customAccentHex: DEFAULT_CUSTOM_ACCENT_HEX,
  accentColor: "indigo",
  demoModeFallback: true,
};

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues in private browsing
  }
}

export const storage = {
  getSettings: () => {
    const loaded = readJson<Partial<JobPilotSettings>>(KEYS.settings, {});
    const merged: JobPilotSettings = {
      ...DEFAULT_SETTINGS,
      ...loaded,
    };

    const rawApiBase = (merged.apiBaseUrl || "").trim().replace(/\/$/, "");
    if (
      rawApiBase === "http://127.0.0.1:8080" ||
      rawApiBase === "http://localhost:8080"
    ) {
      merged.apiBaseUrl = "";
    } else {
      merged.apiBaseUrl = rawApiBase;
    }

    if (merged.defaultProvider !== "gemini" && merged.defaultProvider !== "groq") {
      merged.defaultProvider = "gemini";
      merged.defaultModel = "gemini-3.8-flash";
      merged.defaultGeminiModel = "gemini-3.8-flash";
    }

    if (
      merged.themeMode !== "light" &&
      merged.themeMode !== "dark" &&
      merged.themeMode !== "system"
    ) {
      merged.themeMode = DEFAULT_SETTINGS.themeMode;
    }

    if (merged.contrastMode !== "default" && merged.contrastMode !== "strong") {
      merged.contrastMode = DEFAULT_SETTINGS.contrastMode;
    }

    if (
      merged.fontFamily !== "inter" &&
      merged.fontFamily !== "plus-jakarta" &&
      merged.fontFamily !== "jetbrains-mono" &&
      merged.fontFamily !== "system"
    ) {
      merged.fontFamily = DEFAULT_SETTINGS.fontFamily;
    }

    if (!FONT_SIZE_OPTIONS.includes(merged.fontSizePx as FontSizePx)) {
      merged.fontSizePx = DEFAULT_SETTINGS.fontSizePx;
    }

    merged.darkPreset = getDarkPreset(merged.darkPreset).id;

    merged.customBgHex = normalizeHex(
      merged.customBgHex,
      DEFAULT_CUSTOM_BG_HEX
    );
    merged.customFgHex = normalizeHex(
      merged.customFgHex,
      DEFAULT_CUSTOM_FG_HEX
    );
    merged.customAccentHex = normalizeHex(
      merged.customAccentHex,
      DEFAULT_CUSTOM_ACCENT_HEX
    );

    const legacyPresetAccentMap: Record<string, { oldHex: string; nextHex: string }> = {
      ocean: { oldHex: "#5EEAD4", nextHex: "#3B82F6" },
      aurora: { oldHex: "#B8F36B", nextHex: "#10B981" },
      sunset: { oldHex: "#FF8A5B", nextHex: "#F59E0B" },
      orchid: { oldHex: "#F0ABFC", nextHex: "#8B5CF6" },
      ember: { oldHex: "#FF6B4A", nextHex: "#F43F5E" },
    };
    const legacyMatch = legacyPresetAccentMap[merged.darkPreset];
    if (
      legacyMatch &&
      merged.customAccentHex.toUpperCase() === legacyMatch.oldHex
    ) {
      merged.customAccentHex = legacyMatch.nextHex;
    }

    const legacyPreOledBgHexes = new Set([
      "#06080D",
      "#070B0A",
      "#0B0907",
      "#09070C",
      "#0C0708",
      "#09090B",
      "#0A0A0C",
      "#08090C",
      "#080909",
      "#060908",
      "#0A0806",
      "#08070C",
      "#0A0708",
      "#07090A",
      "#0B0E0D",
      "#070708",
    ]);
    if (legacyPreOledBgHexes.has(merged.customBgHex.toUpperCase())) {
      merged.customBgHex = getDarkPreset(merged.darkPreset).bgHex;
    }

    return merged;
  },
  saveSettings: (s: JobPilotSettings) => writeJson(KEYS.settings, s),
  getHistory: () => readJson<RunHistoryEntry[]>(KEYS.history, []),
  saveHistory: (h: RunHistoryEntry[]) => writeJson(KEYS.history, h),
  getApplied: () => readJson<AppliedJob[]>(KEYS.applied, []),
  saveApplied: (a: AppliedJob[]) => writeJson(KEYS.applied, a),
  getLocalDocs: () => readJson<StoredDocument[]>(KEYS.docs, []),
  saveLocalDocs: (d: StoredDocument[]) => writeJson(KEYS.docs, d),
  getProfile: (): UserProfile => {
    const raw = readJson<Partial<UserProfile> | null>(KEYS.profile, null);
    const loaded = raw && typeof raw === "object" ? raw : {};

    const experienceLevel = VALID_EXPERIENCE_LEVELS.includes(
      loaded.experienceLevel as ProfileExperienceLevel
    )
      ? (loaded.experienceLevel as ProfileExperienceLevel)
      : DEFAULT_USER_PROFILE.experienceLevel;

    const workPreference = VALID_WORK_PREFERENCES.includes(
      loaded.workPreference as ProfileWorkPreference
    )
      ? (loaded.workPreference as ProfileWorkPreference)
      : DEFAULT_USER_PROFILE.workPreference;

    return {
      ...DEFAULT_USER_PROFILE,
      fullName: asString(loaded.fullName, DEFAULT_USER_PROFILE.fullName),
      headline: asString(loaded.headline, DEFAULT_USER_PROFILE.headline),
      email: asString(loaded.email, DEFAULT_USER_PROFILE.email),
      phone: asString(loaded.phone, DEFAULT_USER_PROFILE.phone),
      location: asString(loaded.location, DEFAULT_USER_PROFILE.location),
      targetRole: asString(loaded.targetRole, DEFAULT_USER_PROFILE.targetRole),
      experienceLevel,
      workPreference,
      portfolioUrl: asString(loaded.portfolioUrl, DEFAULT_USER_PROFILE.portfolioUrl),
      githubUrl: asString(loaded.githubUrl, DEFAULT_USER_PROFILE.githubUrl),
      linkedinUrl: asString(loaded.linkedinUrl, DEFAULT_USER_PROFILE.linkedinUrl),
      summary: asString(loaded.summary, DEFAULT_USER_PROFILE.summary),
      skills: asStringArray(loaded.skills),
      experiences: normalizeExperiences(loaded.experiences),
      projects: normalizeProjects(loaded.projects),
      education: normalizeEducation(loaded.education),
      languages: asStringArray(loaded.languages),
      certifications: asStringArray(loaded.certifications),
      rawResumeText: asString(loaded.rawResumeText, DEFAULT_USER_PROFILE.rawResumeText),
      avatarPreset: asString(loaded.avatarPreset, DEFAULT_USER_PROFILE.avatarPreset ?? "doodle-explorer"),
      avatarUrl: asString(loaded.avatarUrl, ""),
      coverPreset: asString(loaded.coverPreset, DEFAULT_USER_PROFILE.coverPreset ?? "alpine-mountains"),
      coverUrl: asString(loaded.coverUrl, ""),
      updatedAt: asString(loaded.updatedAt, DEFAULT_USER_PROFILE.updatedAt),
    };
  },
  saveProfile: (profile: UserProfile): void => writeJson(KEYS.profile, profile),
  clearAllWorkspaceStorage,
};
