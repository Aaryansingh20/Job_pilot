"use client";

import * as React from "react";
import Link from "next/link";
import { AppIcon, type AppIconName } from "@/components/app-icon";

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
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  AI_PROVIDERS,
  getDefaultModelForProvider,
  getProviderConfig,
} from "@/lib/ai-providers";
import { useJobPilot } from "@/lib/job-pilot-store";
import { DEFAULT_SETTINGS } from "@/lib/storage";
import {
  DARK_PRESETS,
  DEFAULT_CUSTOM_ACCENT_HEX,
  DEFAULT_CUSTOM_BG_HEX,
  DEFAULT_CUSTOM_FG_HEX,
  FONT_FAMILY_OPTIONS,
  FONT_SIZE_OPTIONS,
  getDarkPreset,
  isValidHex,
  normalizeHex,
  type ContrastMode,
  type DarkPresetId,
  type FontFamilyId,
  type FontSizePx,
  type ThemeMode,
} from "@/lib/themes";
import type { ProviderId } from "@/types/job-pilot";

const GLASS_SURFACE_CLASS =
  "rounded-2xl border border-black/[0.09] bg-white/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_42px_-20px_rgba(11,14,13,0.10)] dark:border-white/[0.08] dark:bg-[#12141c] dark:shadow-[0_18px_42px_-20px_rgba(0,0,0,0.65)]";

const GLASS_PILL_BUTTON_CLASS =
  "rounded-full border border-black/[0.09] bg-white/60 text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] transition-all duration-200 hover:-translate-y-0.5 hover:border-black/[0.18] hover:bg-white/80 dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]";

const PRIMARY_PILL_CLASS =
  "group relative overflow-hidden rounded-full bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_24px_-6px_color-mix(in_srgb,var(--accent,var(--primary))_60%,transparent)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--accent,var(--primary))] hover:shadow-[0_0_32px_-4px_color-mix(in_srgb,var(--accent,var(--primary))_80%,transparent)]";

const GLASS_INNER_PANEL_CLASS =
  "rounded-2xl border border-black/[0.08] bg-black/[0.025] dark:border-white/[0.08] dark:bg-[#0d1018] dark:shadow-none";

const SELECT_BASE_CLASS =
  "h-9 w-full appearance-none rounded-full border border-black/[0.09] bg-white/60 pl-4 pr-9 text-sm font-medium text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] outline-none transition-all hover:border-black/[0.18] focus:border-[var(--accent,var(--primary))]/60 focus:ring-2 focus:ring-[var(--accent,var(--primary))]/25 dark:border-white/[0.10] dark:bg-[#0b0d14] dark:text-zinc-100 dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] dark:hover:border-white/[0.18] dark:focus:border-[var(--accent,var(--primary))] dark:focus:bg-[#0e121d] dark:focus:ring-2 dark:focus:ring-[var(--accent,var(--primary))]/25 dark:[color-scheme:dark]";

const SETTINGS_INPUT_CLASS =
  "h-10 rounded-full border-black/[0.09] bg-white/60 px-4 dark:rounded-xl dark:border-white/[0.10] dark:bg-[#0b0d14] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] dark:hover:border-white/[0.18] dark:focus-visible:border-[var(--accent,var(--primary))] dark:focus-visible:bg-[#0e121d] dark:focus-visible:ring-2 dark:focus-visible:ring-[var(--accent,var(--primary))]/25";

type ColorHexRowProps = {
  id: string;
  label: string;
  description: string;
  value: string;
  placeholder: string;
  onChange: (nextHex: string) => void;
};

function ColorHexRow({
  id,
  label,
  description,
  value,
  placeholder,
  onChange,
}: ColorHexRowProps) {
  const [editingText, setEditingText] = React.useState<string | null>(null);
  const displayValue = editingText ?? value;

  return (
    <div className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-0.5">
        <Label htmlFor={id} className="text-[15px] font-medium text-foreground">
          {label}
        </Label>
        <p className="text-[13px] text-muted-foreground">{description}</p>
      </div>

      <div className="flex items-center gap-2.5 sm:justify-end">
        <label
          aria-label={`${label} color picker`}
          className="relative flex size-9 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-black/[0.12] shadow-sm ring-offset-background transition-transform hover:scale-105 focus-within:ring-2 focus-within:ring-ring dark:border-white/[0.16]"
          style={{ backgroundColor: value }}
        >
          <input
            type="color"
            value={value}
            onChange={(e) => {
              setEditingText(null);
              onChange(e.target.value.toUpperCase());
            }}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>

        <Input
          id={id}
          value={displayValue}
          placeholder={placeholder}
          spellCheck={false}
          maxLength={7}
          onChange={(e) => {
            const raw = e.target.value;
            setEditingText(raw);
            if (isValidHex(raw)) {
              onChange(normalizeHex(raw, value));
            }
          }}
          onBlur={() => setEditingText(null)}
          className="h-9 w-28 rounded-full border-black/[0.09] bg-white/60 text-center font-mono text-sm uppercase tracking-wide dark:border-white/[0.10] dark:bg-[#0b0d14] dark:text-zinc-100 dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] dark:hover:border-white/[0.18] dark:focus-visible:border-[var(--accent,var(--primary))] dark:focus-visible:bg-[#0e121d] dark:focus-visible:ring-2 dark:focus-visible:ring-[var(--accent,var(--primary))]/25"
        />
      </div>

      {/* Live RGB inputs (0-255) synced with Hex & color picker */}
      {(() => {
        const cleanHex = normalizeHex(value, placeholder).replace("#", "");
        const r = Number.parseInt(cleanHex.slice(0, 2), 16) || 0;
        const g = Number.parseInt(cleanHex.slice(2, 4), 16) || 0;
        const b = Number.parseInt(cleanHex.slice(4, 6), 16) || 0;

        const updateChannel = (channel: "r" | "g" | "b", rawVal: string) => {
          const parsed = Number.parseInt(rawVal, 10);
          const clamped = Number.isFinite(parsed)
            ? Math.max(0, Math.min(255, parsed))
            : 0;
          const nextR = channel === "r" ? clamped : r;
          const nextG = channel === "g" ? clamped : g;
          const nextB = channel === "b" ? clamped : b;
          const toHex = (n: number) =>
            n.toString(16).padStart(2, "0").toUpperCase();
          setEditingText(null);
          onChange(`#${toHex(nextR)}${toHex(nextG)}${toHex(nextB)}`);
        };

        return (
          <div className="mt-2.5 flex items-center gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              RGB
            </span>
            {(
              [
                { key: "r", label: "R", val: r },
                { key: "g", label: "G", val: g },
                { key: "b", label: "B", val: b },
              ] as const
            ).map((ch) => (
              <label
                key={ch.key}
                className="flex items-center gap-1 rounded-full border border-black/[0.08] bg-white/60 px-2.5 py-1 dark:border-white/[0.10] dark:bg-[#0b0d14] dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] dark:focus-within:border-[var(--accent,var(--primary))] dark:focus-within:bg-[#0e121d]"
              >
                <span className="text-[11px] font-semibold text-muted-foreground">
                  {ch.label}
                </span>
                <input
                  type="number"
                  min={0}
                  max={255}
                  value={ch.val}
                  aria-label={`${label} ${ch.label}`}
                  onChange={(e) => updateChannel(ch.key, e.target.value)}
                  className="w-10 bg-transparent text-center font-mono text-xs text-foreground outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
              </label>
            ))}
          </div>
        );
      })()}
    </div>
  );
}

export default function SettingsPage() {
  const {
    settings,
    updateSettings,
    health,
    refreshHealth,
    setWorkspaceDraft,
    history,
    deleteHistoryEntry,
    appliedJobs,
    deleteAppliedJob,
    user,
    logout,
  } = useJobPilot();

  const [formDraft, setFormDraft] = React.useState<{
    name?: string;
    email?: string;
    targetRole?: string;
    apiBaseUrl?: string;
    defaultResumeText?: string;
  }>({});
  const name = formDraft.name ?? settings.name;
  const email = formDraft.email ?? settings.email;
  const targetRole = formDraft.targetRole ?? settings.targetRole;
  const apiBaseUrl = formDraft.apiBaseUrl ?? settings.apiBaseUrl;
  const defaultResumeText =
    formDraft.defaultResumeText ?? settings.defaultResumeText;
  const setName = (v: string) => setFormDraft((p) => ({ ...p, name: v }));
  const setEmail = (v: string) => setFormDraft((p) => ({ ...p, email: v }));
  const setTargetRole = (v: string) =>
    setFormDraft((p) => ({ ...p, targetRole: v }));
  const setApiBaseUrl = (v: string) =>
    setFormDraft((p) => ({ ...p, apiBaseUrl: v }));
  const setDefaultResumeText = (v: string) =>
    setFormDraft((p) => ({ ...p, defaultResumeText: v }));

  const [saved, setSaved] = React.useState(false);
  const [checkingHealth, setCheckingHealth] = React.useState(false);
  const [confirmResetAll, setConfirmResetAll] = React.useState(false);
  const [resetFeedback, setResetFeedback] = React.useState(false);
  const [confirmClearData, setConfirmClearData] = React.useState(false);
  const [clearFeedback, setClearFeedback] = React.useState(false);

  const activeProviderConfig = getProviderConfig(settings.defaultProvider);

  const currentThemeMode: ThemeMode =
    settings.themeMode || (settings.darkMode ? "dark" : "light");
  const currentContrast: ContrastMode = settings.contrastMode || "default";
  const currentFont: FontFamilyId = settings.fontFamily || "inter";
  const currentFontSize: FontSizePx = settings.fontSizePx || 15;
  const activePreset = getDarkPreset(settings.darkPreset);

  const bgHex = normalizeHex(settings.customBgHex, DEFAULT_CUSTOM_BG_HEX);
  const fgHex = normalizeHex(settings.customFgHex, DEFAULT_CUSTOM_FG_HEX);
  const accentHex = normalizeHex(
    settings.customAccentHex,
    DEFAULT_CUSTOM_ACCENT_HEX
  );

  const matchesPreset =
    bgHex === activePreset.bgHex &&
    fgHex === activePreset.fgHex &&
    accentHex === activePreset.accentHex;

  const isDefaultTheme =
    settings.darkPreset === DARK_PRESETS[0].id &&
    bgHex === DEFAULT_CUSTOM_BG_HEX &&
    fgHex === DEFAULT_CUSTOM_FG_HEX &&
    accentHex === DEFAULT_CUSTOM_ACCENT_HEX &&
    currentContrast === "default";

  const handlePresetChange = (presetId: DarkPresetId) => {
    const preset = getDarkPreset(presetId);
    updateSettings({
      darkPreset: preset.id,
      customBgHex: preset.bgHex,
      customFgHex: preset.fgHex,
      customAccentHex: preset.accentHex,
      accentColor: preset.accentColorId,
    });
  };

  const handleResetAppearanceColors = () => {
    const defaultPreset = DARK_PRESETS[0];
    updateSettings({
      contrastMode: "default",
      darkPreset: defaultPreset.id,
      customBgHex: defaultPreset.bgHex,
      customFgHex: defaultPreset.fgHex,
      customAccentHex: defaultPreset.accentHex,
      accentColor: defaultPreset.accentColorId,
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      name,
      email,
      targetRole,
      apiBaseUrl,
      defaultResumeText,
    });
    setWorkspaceDraft((prev) => ({
      ...prev,
      resumeText: defaultResumeText || prev.resumeText,
    }));
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  const handleSelectDefaultProvider = (providerId: ProviderId) => {
    const defaultModel = getDefaultModelForProvider(providerId);
    updateSettings({
      defaultProvider: providerId,
      defaultModel,
      defaultGeminiModel: defaultModel,
    });
    setWorkspaceDraft((prev) => ({
      ...prev,
      provider: providerId,
      geminiModel: defaultModel,
    }));
  };

  const handleRefreshHealth = async () => {
    setCheckingHealth(true);
    try {
      await refreshHealth();
    } finally {
      setCheckingHealth(false);
    }
  };

  const handleResetAllSettings = () => {
    if (!confirmResetAll) {
      setConfirmResetAll(true);
      return;
    }
    updateSettings(DEFAULT_SETTINGS);
    setFormDraft({});
    setConfirmResetAll(false);
    setResetFeedback(true);
    setTimeout(() => setResetFeedback(false), 2000);
  };

  const handleClearWorkspaceData = () => {
    if (!confirmClearData) {
      setConfirmClearData(true);
      return;
    }
    history.forEach((run) => deleteHistoryEntry(run.id));
    appliedJobs.forEach((job) => deleteAppliedJob(job.id));
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem("job_pilot_applied_notes_v1");
        window.localStorage.removeItem("job_pilot_interview_prep_v1");
        window.localStorage.removeItem("job_pilot_salary_offers_v1");
        window.localStorage.removeItem("job_pilot_salary_checklist_v1");
      } catch {
        // Ignore storage errors
      }
    }
    setConfirmClearData(false);
    setClearFeedback(true);
    setTimeout(() => setClearFeedback(false), 2000);
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 pb-8">
      <div
        className={`${GLASS_SURFACE_CLASS} flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6`}
      >
        <div className="space-y-1">
          <h1 className="flex items-center gap-2.5 text-2xl font-semibold tracking-tight md:text-3xl">
            <AppIcon name="settings" size={26} />
            Settings
          </h1>
          <p className="text-sm text-muted-foreground">
            Customize appearance, contrast, typography, color palettes, and AI workspace defaults.
          </p>
        </div>
        <Button
          variant="outline"
          className={`h-10 px-4 ${GLASS_PILL_BUTTON_CLASS}`}
          nativeButton={false}
          render={<Link href="/jobs" />}
        >
          Back to Find Jobs
        </Button>
      </div>

      {/* Account & Session Card */}
      <Card className={`overflow-hidden py-0 ${GLASS_SURFACE_CLASS}`}>
        <CardHeader className="border-b border-black/[0.08] px-6 py-5 dark:border-white/[0.08]">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <AppIcon name="user" size={20} />
            Account &amp; Session
          </CardTitle>
          <CardDescription className="text-[13px]">
            Manage your signed-in account and workspace session.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-6 py-4">
          {user ? (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-[15px] font-medium text-foreground">
                    {user.name}
                  </span>
                  <Badge variant="secondary" className="rounded-full text-xs">
                    Signed in
                  </Badge>
                </div>
                <p className="text-[13px] text-muted-foreground">
                  {user.email}
                  {user.target_role ? ` · ${user.target_role}` : ""}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => void logout()}
                className="h-10 shrink-0 gap-2 rounded-full border-destructive/30 bg-destructive/5 px-5 text-destructive transition-all hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive"
              >
                <AppIcon name="logout" size={18} />
                Sign Out
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <div className="text-[15px] font-medium text-foreground">
                  Guest Session
                </div>
                <p className="text-[13px] text-muted-foreground">
                  Sign in to sync your saved jobs, history, and preferences across sessions.
                </p>
              </div>
              <Button
                className={`h-10 shrink-0 gap-2 px-5 ${PRIMARY_PILL_CLASS}`}
                nativeButton={false}
                render={<Link href="/login" />}
              >
                <AppIcon name="key" size={18} />
                Sign In / Create Account
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Appearance Settings Card */}
      <Card className={`overflow-hidden py-0 ${GLASS_SURFACE_CLASS}`}>
        <CardHeader className="border-b border-black/[0.08] px-6 py-5 dark:border-white/[0.08]">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <AppIcon name="theme" size={20} />
            Appearance
          </CardTitle>
          <CardDescription className="text-[13px]">
            Control theme mode, visual contrast, font family, and base text scale across the app.
          </CardDescription>
        </CardHeader>

        <CardContent className="divide-y divide-black/[0.08] p-0 dark:divide-white/[0.08]">
          {/* Theme row */}
          <div className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <div className="text-[15px] font-medium text-foreground">
                Theme
              </div>
              <p className="text-[13px] text-muted-foreground">
                Match your system preference or lock Light or Dark mode.
              </p>
            </div>
            <div className="inline-grid grid-cols-3 gap-1 rounded-full border border-black/[0.09] bg-black/[0.04] p-1 sm:min-w-[260px] dark:border-white/[0.08] dark:bg-[#0b0d14]">
              {(
                [
                  { id: "system", label: "System", icon: "laptop" },
                  { id: "light", label: "Light", icon: "sun" },
                  { id: "dark", label: "Dark", icon: "moon" },
                ] as { id: ThemeMode; label: string; icon: AppIconName }[]
              ).map((mode) => {
                const active = currentThemeMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() =>
                      updateSettings({
                        themeMode: mode.id,
                        darkMode: mode.id === "dark",
                      })
                    }
                    className={`flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition-all duration-150 ${
                      active
                        ? "bg-white/90 font-medium text-foreground shadow-sm dark:bg-[#1e212b]"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <AppIcon name={mode.icon} size={16} />
                    {mode.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Contrast row */}
          <div className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <div className="text-[15px] font-medium text-foreground">
                Contrast
              </div>
              <p className="text-[13px] text-muted-foreground">
                Boost border visibility and secondary text contrast.
              </p>
            </div>
            <div className="inline-grid grid-cols-2 gap-1 rounded-full border border-black/[0.09] bg-black/[0.04] p-1 sm:min-w-[200px] dark:border-white/[0.08] dark:bg-[#0b0d14]">
              {(
                [
                  { id: "default", label: "Default" },
                  { id: "strong", label: "Strong" },
                ] as { id: ContrastMode; label: string }[]
              ).map((option) => {
                const active = currentContrast === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => updateSettings({ contrastMode: option.id })}
                    className={`rounded-full px-3 py-1.5 text-sm transition-all duration-150 ${
                      active
                        ? "bg-white/90 font-medium text-foreground shadow-sm dark:bg-[#1e212b]"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Font family row */}
          <div className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <Label
                htmlFor="appearance-font"
                className="text-[15px] font-medium text-foreground"
              >
                Font
              </Label>
              <p className="text-[13px] text-muted-foreground">
                Choose the primary UI typeface used across pages and controls.
              </p>
            </div>
            <div className="relative sm:w-64">
              <select
                id="appearance-font"
                value={currentFont}
                onChange={(e) =>
                  updateSettings({ fontFamily: e.target.value as FontFamilyId })
                }
                className={SELECT_BASE_CLASS}
              >
                {FONT_FAMILY_OPTIONS.map((font) => (
                  <option key={font.id} value={font.id}>
                    {font.label}
                  </option>
                ))}
              </select>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground"
              >
                ▾
              </span>
            </div>
          </div>

          {/* Font size row */}
          <div className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <Label
                htmlFor="appearance-font-size"
                className="text-[15px] font-medium text-foreground"
              >
                Font size
              </Label>
              <p className="text-[13px] text-muted-foreground">
                Adjust root text scale from 13px to 18px (15px default).
              </p>
            </div>
            <div className="relative sm:w-44">
              <select
                id="appearance-font-size"
                value={String(currentFontSize)}
                onChange={(e) =>
                  updateSettings({
                    fontSizePx: Number(e.target.value) as FontSizePx,
                  })
                }
                className={SELECT_BASE_CLASS}
              >
                {FONT_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={String(size)}>
                    {size}px{size === 15 ? " (Default)" : ""}
                  </option>
                ))}
              </select>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground"
              >
                ▾
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Theme Colors / Dark Theme Card */}
      <Card className={`overflow-hidden py-0 ${GLASS_SURFACE_CLASS}`}>
        <CardHeader className="flex flex-col gap-3 border-b border-black/[0.08] px-6 py-5 sm:flex-row sm:items-center sm:justify-between dark:border-white/[0.08]">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <CardTitle className="text-base font-semibold">
                Theme Colors
              </CardTitle>
              <Badge variant="secondary" className="gap-1.5 rounded-full font-medium">
                <AppIcon name="theme" size={14} />
                Dark Theme
              </Badge>
            </div>
            <CardDescription className="text-[13px]">
              Pick a preset or enter any Background, Foreground, and Accent hex to generate cohesive OKLCH surface shades.
            </CardDescription>
          </div>
          {!isDefaultTheme && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetAppearanceColors}
              className={`h-9 shrink-0 gap-1.5 px-4 ${GLASS_PILL_BUTTON_CLASS}`}
            >
              <AppIcon name="refresh" size={15} />
              Reset Colors
            </Button>
          )}
        </CardHeader>

        <CardContent className="divide-y divide-black/[0.08] p-0 dark:divide-white/[0.08]">
          {/* Preset row */}
          <div className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <Label
                htmlFor="theme-preset"
                className="text-[15px] font-medium text-foreground"
              >
                Preset
              </Label>
              <p className="text-[13px] text-muted-foreground">
                Quick-apply a coordinated dark palette or customize colors below.
              </p>
            </div>
            <div className="relative sm:w-72">
              <select
                id="theme-preset"
                value={matchesPreset ? activePreset.id : "custom"}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val !== "custom") {
                    handlePresetChange(val as DarkPresetId);
                  }
                }}
                className={SELECT_BASE_CLASS}
              >
                {!matchesPreset && (
                  <option value="custom">
                    Custom ({bgHex} / {accentHex})
                  </option>
                )}
                {DARK_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
              </select>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground"
              >
                ▾
              </span>
            </div>
          </div>

          <ColorHexRow
            id="theme-bg-hex"
            label="Background"
            description="Base canvas color used to derive sidebar, card, and popover tones."
            value={bgHex}
            placeholder={DEFAULT_CUSTOM_BG_HEX}
            onChange={(nextHex) => updateSettings({ customBgHex: nextHex })}
          />

          <ColorHexRow
            id="theme-fg-hex"
            label="Foreground"
            description="Primary text, icon, and border ink color across surfaces."
            value={fgHex}
            placeholder={DEFAULT_CUSTOM_FG_HEX}
            onChange={(nextHex) => updateSettings({ customFgHex: nextHex })}
          />

          <ColorHexRow
            id="theme-accent-hex"
            label="Accent"
            description="Primary buttons, active sidebar items, and focus ring color."
            value={accentHex}
            placeholder={DEFAULT_CUSTOM_ACCENT_HEX}
            onChange={(nextHex) => updateSettings({ customAccentHex: nextHex })}
          />
        </CardContent>

        <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.08] bg-black/[0.02] px-6 py-3.5 dark:border-white/[0.08] dark:bg-[#171920]">
          <span className="text-xs font-medium text-muted-foreground">
            Generated Surface Scale
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {[
              { name: "Bg", cls: "bg-background" },
              { name: "Sidebar", cls: "bg-sidebar" },
              { name: "Card", cls: "bg-card" },
              { name: "Muted", cls: "bg-muted" },
              { name: "Accent", cls: "bg-accent" },
              { name: "Primary", cls: "bg-primary text-primary-foreground" },
            ].map((swatch) => (
              <div
                key={swatch.name}
                className="flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/50 px-2.5 py-1 text-[11px] text-muted-foreground dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none"
              >
                <span
                  className={`size-3 rounded-full border border-border ${swatch.cls}`}
                />
                {swatch.name}
              </div>
            ))}
          </div>
        </CardFooter>
      </Card>

      {/* AI Models, Profile & Status */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className={`[--card-spacing:--spacing(6)] lg:col-span-2 ${GLASS_SURFACE_CLASS}`}>
          <form onSubmit={handleSave}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AppIcon name="robot" size={20} />
                AI Models &amp; Profile
              </CardTitle>
              <CardDescription>
                Select your default free-tier AI provider and model. Protected by built-in rate &amp; token caps.
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-col gap-5 pt-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="set-name">Full Name</Label>
                  <Input
                    id="set-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    className={SETTINGS_INPUT_CLASS}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-email">Email</Label>
                  <Input
                    id="set-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={SETTINGS_INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="set-role">Target Role</Label>
                  <Input
                    id="set-role"
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    placeholder="e.g. Frontend Engineer"
                    className={SETTINGS_INPUT_CLASS}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-api">Scraper Backend URL</Label>
                  <Input
                    id="set-api"
                    value={apiBaseUrl}
                    onChange={(e) => setApiBaseUrl(e.target.value)}
                    placeholder="http://127.0.0.1:8080"
                    className={SETTINGS_INPUT_CLASS}
                  />
                </div>
              </div>

              <Separator className="bg-black/[0.08] dark:bg-white/[0.08]" />

              <div className="space-y-2">
                <Label>Default AI Provider</Label>
                <div className="flex flex-wrap gap-2">
                  {AI_PROVIDERS.map((prov) => {
                    const active = settings.defaultProvider === prov.id;
                    return (
                      <Button
                        key={prov.id}
                        type="button"
                        size="sm"
                        variant={active ? "default" : "outline"}
                        className={`h-9 px-4 ${
                          active ? PRIMARY_PILL_CLASS : GLASS_PILL_BUTTON_CLASS
                        }`}
                        onClick={() => handleSelectDefaultProvider(prov.id)}
                      >
                        {prov.name}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Default Free Model ({activeProviderConfig.name})</Label>
                <div className="flex flex-wrap gap-2">
                  {activeProviderConfig.models.map((model) => {
                    const active =
                      (settings.defaultModel || settings.defaultGeminiModel) ===
                      model.id;
                    return (
                      <Button
                        key={model.id}
                        type="button"
                        size="sm"
                        variant={active ? "default" : "outline"}
                        className={`h-9 px-4 ${
                          active ? PRIMARY_PILL_CLASS : GLASS_PILL_BUTTON_CLASS
                        }`}
                        onClick={() => {
                          updateSettings({
                            defaultModel: model.id,
                            defaultGeminiModel: model.id,
                          });
                          setWorkspaceDraft((prev) => ({
                            ...prev,
                            geminiModel: model.id,
                          }));
                        }}
                      >
                        {model.label} ({model.tier})
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div
                className={`flex items-start gap-2.5 p-3.5 text-xs text-muted-foreground ${GLASS_INNER_PANEL_CLASS}`}
              >
                <AppIcon name="shield" size={20} className="mt-0.5" />
                <div>
                  <span className="font-semibold text-foreground">
                    Free-Tier Usage Limits Active:
                  </span>{" "}
                  Capped at 10 requests/minute, 80 requests/day, 2,500 output tokens max, and 8 MB max PDF uploads to prevent unexpected charges.
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-resume">Default Resume Text</Label>
                <Textarea
                  id="set-resume"
                  rows={6}
                  className="rounded-2xl border-black/[0.09] bg-white/60 p-4 font-mono text-xs leading-relaxed dark:rounded-xl dark:border-white/[0.10] dark:bg-[#0b0d14] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] dark:hover:border-white/[0.18] dark:focus-visible:border-[var(--accent,var(--primary))] dark:focus-visible:bg-[#0e121d] dark:focus-visible:ring-2 dark:focus-visible:ring-[var(--accent,var(--primary))]/25"
                  value={defaultResumeText}
                  onChange={(e) => setDefaultResumeText(e.target.value)}
                  placeholder="Paste your default resume text here to pre-fill Find Jobs..."
                />
              </div>
            </CardContent>

            <CardFooter className="mt-4 justify-between gap-3">
              <span className="text-xs text-muted-foreground">
                Saved locally to browser storage.
              </span>
              <Button
                type="submit"
                className={`h-10 px-5 ${PRIMARY_PILL_CLASS}`}
              >
                {saved ? (
                  <AppIcon name="check" size={18} />
                ) : (
                  <AppIcon name="save" size={18} />
                )}
                {saved ? "Saved!" : "Save Settings"}
              </Button>
            </CardFooter>
          </form>
        </Card>

        <Card className={`[--card-spacing:--spacing(6)] ${GLASS_SURFACE_CLASS}`}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AppIcon name="satellite" size={20} />
              System Status
            </CardTitle>
            <CardDescription>
              Active AI configuration, connectivity &amp; workspace resets
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div
              className={`flex items-center justify-between gap-2 p-3.5 ${GLASS_INNER_PANEL_CLASS}`}
            >
              <div>
                <div className="text-sm font-medium">Active AI</div>
                <p className="text-xs text-muted-foreground">
                  {activeProviderConfig.name} ·{" "}
                  {settings.defaultModel || settings.defaultGeminiModel}
                </p>
              </div>
              <Badge className="rounded-full">Free Tier</Badge>
            </div>

            <div
              className={`flex items-center justify-between gap-2 p-3.5 ${GLASS_INNER_PANEL_CLASS}`}
            >
              <div>
                <div className="text-sm font-medium">Scraper Backend</div>
                <p className="text-xs text-muted-foreground">{health.message}</p>
              </div>
              <Badge
                variant={health.status === "online" ? "default" : "secondary"}
                className="rounded-full"
              >
                {health.status}
              </Badge>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={checkingHealth}
              className={`h-9 px-4 ${GLASS_PILL_BUTTON_CLASS}`}
              onClick={() => void handleRefreshHealth()}
            >
              {checkingHealth ? (
                <span
                  className="inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
                  aria-hidden="true"
                />
              ) : (
                <AppIcon name="refresh" size={16} />
              )}
              {checkingHealth ? "Checking..." : "Check Backend /health"}
            </Button>

            <Separator className="bg-black/[0.08] dark:bg-white/[0.08]" />

            <div className="space-y-2 text-xs text-muted-foreground">
              <div className="font-medium text-foreground">
                Active Appearance Summary
              </div>
              <div className="flex items-center justify-between">
                <span>Theme / Contrast</span>
                <span className="font-mono text-foreground capitalize">
                  {currentThemeMode} · {currentContrast}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Typography</span>
                <span className="font-mono text-foreground">
                  {
                    (
                      FONT_FAMILY_OPTIONS.find((f) => f.id === currentFont) ??
                      FONT_FAMILY_OPTIONS[0]
                    ).label
                  }{" "}
                  · {currentFontSize}px
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Palette Hex</span>
                <span className="font-mono text-foreground">
                  {bgHex} / {accentHex}
                </span>
              </div>
            </div>

            <Separator className="bg-black/[0.08] dark:bg-white/[0.08]" />

            <div className="space-y-2.5">
              <div className="text-xs font-medium text-foreground">
                Reset &amp; Clear Controls
              </div>
              <Button
                type="button"
                variant={confirmResetAll ? "destructive" : "outline"}
                size="sm"
                className={`h-9 w-full px-4 ${
                  confirmResetAll ? "rounded-full" : GLASS_PILL_BUTTON_CLASS
                }`}
                onClick={handleResetAllSettings}
              >
                {resetFeedback ? (
                  <AppIcon name="check" size={16} />
                ) : (
                  <AppIcon name="refresh" size={16} />
                )}
                {resetFeedback
                  ? "Preferences Reset!"
                  : confirmResetAll
                  ? "Confirm Reset All Settings?"
                  : "Reset All Preferences"}
              </Button>
              <Button
                type="button"
                variant={confirmClearData ? "destructive" : "outline"}
                size="sm"
                className={`h-9 w-full px-4 ${
                  confirmClearData ? "rounded-full" : GLASS_PILL_BUTTON_CLASS
                }`}
                onClick={handleClearWorkspaceData}
              >
                {clearFeedback ? (
                  <AppIcon name="check" size={16} />
                ) : (
                  <AppIcon name="trash" size={16} />
                )}
                {clearFeedback
                  ? "Workspace Cleared!"
                  : confirmClearData
                  ? "Confirm Clear History & Applied?"
                  : `Clear Local Data (${history.length + appliedJobs.length})`}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
