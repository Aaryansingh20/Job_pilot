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
  RunHistoryEntry,
  StoredDocument,
} from "@/types/job-pilot";

const KEYS = {
  settings: "job_pilot_settings_v7",
  history: "job_pilot_history_v2",
  applied: "job_pilot_applied_v2",
  docs: "job_pilot_local_docs_v2",
} as const;

export const DEFAULT_SETTINGS: JobPilotSettings = {
  name: "",
  email: "",
  targetRole: "",
  defaultProvider: "gemini",
  defaultModel: "gemini-3.8-flash",
  defaultGeminiModel: "gemini-3.8-flash",
  apiBaseUrl: "http://127.0.0.1:8080",
  defaultResumeText: "",
  darkMode: true,
  themeMode: "dark",
  contrastMode: "default",
  fontFamily: "inter",
  fontSizePx: 15,
  darkPreset: "aurora",
  customBgHex: DEFAULT_CUSTOM_BG_HEX,
  customFgHex: DEFAULT_CUSTOM_FG_HEX,
  customAccentHex: DEFAULT_CUSTOM_ACCENT_HEX,
  accentColor: "emerald",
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

    return merged;
  },
  saveSettings: (s: JobPilotSettings) => writeJson(KEYS.settings, s),
  getHistory: () => readJson<RunHistoryEntry[]>(KEYS.history, []),
  saveHistory: (h: RunHistoryEntry[]) => writeJson(KEYS.history, h),
  getApplied: () => readJson<AppliedJob[]>(KEYS.applied, []),
  saveApplied: (a: AppliedJob[]) => writeJson(KEYS.applied, a),
  getLocalDocs: () => readJson<StoredDocument[]>(KEYS.docs, []),
  saveLocalDocs: (d: StoredDocument[]) => writeJson(KEYS.docs, d),
};
