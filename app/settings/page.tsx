"use client";

import * as React from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sun,
} from "lucide-react";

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
          className="relative flex size-9 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-border shadow-sm ring-offset-background transition-transform hover:scale-105 focus-within:ring-2 focus-within:ring-ring"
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
          className="h-9 w-28 font-mono text-sm uppercase tracking-wide"
        />
      </div>
    </div>
  );
}

const SELECT_BASE_CLASS =
  "h-9 w-full appearance-none rounded-xl border border-input bg-background/80 pl-3.5 pr-9 text-sm font-medium text-foreground shadow-xs outline-none transition-colors hover:border-ring/60 focus:border-ring focus:ring-2 focus:ring-ring/30";

export default function SettingsPage() {
  const { settings, updateSettings, health, refreshHealth, setWorkspaceDraft } =
    useJobPilot();

  const [name, setName] = React.useState(settings.name);
  const [email, setEmail] = React.useState(settings.email);
  const [targetRole, setTargetRole] = React.useState(settings.targetRole);
  const [apiBaseUrl, setApiBaseUrl] = React.useState(settings.apiBaseUrl);
  const [defaultResumeText, setDefaultResumeText] = React.useState(
    settings.defaultResumeText
  );
  const [saved, setSaved] = React.useState(false);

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

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 pb-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
          <p className="text-sm text-muted-foreground">
            Customize appearance, contrast, typography, color palettes, and AI workspace defaults.
          </p>
        </div>
        <Button variant="outline" nativeButton={false} render={<Link href="/jobs" />}>
          Back to Find Jobs
        </Button>
      </div>

      {/* Appearance Settings Card */}
      <Card className="overflow-hidden py-0">
        <CardHeader className="border-b px-6 py-5">
          <CardTitle className="text-base font-semibold">Appearance</CardTitle>
          <CardDescription className="text-[13px]">
            Control theme mode, visual contrast, font family, and base text scale across the app.
          </CardDescription>
        </CardHeader>

        <CardContent className="divide-y divide-border p-0">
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
            <div className="inline-grid grid-cols-3 gap-1 rounded-xl border border-border/70 bg-muted/60 p-1 sm:min-w-[260px]">
              {(
                [
                  { id: "system", label: "System", icon: Monitor },
                  { id: "light", label: "Light", icon: Sun },
                  { id: "dark", label: "Dark", icon: Moon },
                ] as { id: ThemeMode; label: string; icon: typeof Sun }[]
              ).map((mode) => {
                const Icon = mode.icon;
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
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-all duration-150 ${
                      active
                        ? "bg-card font-medium text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className="size-3.5" />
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
            <div className="inline-grid grid-cols-2 gap-1 rounded-xl border border-border/70 bg-muted/60 p-1 sm:min-w-[200px]">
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
                    className={`rounded-lg px-3 py-1.5 text-sm transition-all duration-150 ${
                      active
                        ? "bg-card font-medium text-foreground shadow-sm"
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
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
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
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Theme Colors / Dark Theme Card */}
      <Card className="overflow-hidden py-0">
        <CardHeader className="flex flex-col gap-3 border-b px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <CardTitle className="text-base font-semibold">
                Theme Colors
              </CardTitle>
              <Badge variant="secondary" className="gap-1.5 font-medium">
                <Palette className="size-3" />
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
              className="shrink-0 gap-1.5"
            >
              <RotateCcw className="size-3.5" />
              Reset Defaults
            </Button>
          )}
        </CardHeader>

        <CardContent className="divide-y divide-border p-0">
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
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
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

        <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/25 px-6 py-3.5">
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
                className="flex items-center gap-1.5 rounded-lg border border-border bg-background/60 px-2 py-1 text-[11px] text-muted-foreground"
              >
                <span
                  className={`size-3 rounded-sm border border-border ${swatch.cls}`}
                />
                {swatch.name}
              </div>
            ))}
          </div>
        </CardFooter>
      </Card>

      {/* AI Models, Profile & Status */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <form onSubmit={handleSave}>
            <CardHeader>
              <CardTitle>AI Models &amp; Profile</CardTitle>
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
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-api">Scraper Backend URL</Label>
                  <Input
                    id="set-api"
                    value={apiBaseUrl}
                    onChange={(e) => setApiBaseUrl(e.target.value)}
                    placeholder="http://127.0.0.1:8080"
                  />
                </div>
              </div>

              <Separator />

              <div className="space-y-2">
                <Label>Default AI Provider</Label>
                <div className="flex flex-wrap gap-2">
                  {AI_PROVIDERS.map((prov) => (
                    <Button
                      key={prov.id}
                      type="button"
                      size="sm"
                      variant={
                        settings.defaultProvider === prov.id
                          ? "default"
                          : "outline"
                      }
                      onClick={() => handleSelectDefaultProvider(prov.id)}
                    >
                      {prov.name}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Default Free Model ({activeProviderConfig.name})</Label>
                <div className="flex flex-wrap gap-2">
                  {activeProviderConfig.models.map((model) => (
                    <Button
                      key={model.id}
                      type="button"
                      size="sm"
                      variant={
                        (settings.defaultModel || settings.defaultGeminiModel) ===
                        model.id
                          ? "default"
                          : "outline"
                      }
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
                  ))}
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border bg-muted/25 p-3.5 text-xs text-muted-foreground">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-500" />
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
                  className="font-mono text-xs leading-relaxed"
                  value={defaultResumeText}
                  onChange={(e) => setDefaultResumeText(e.target.value)}
                  placeholder="Paste your default resume text here to pre-fill Find Jobs..."
                />
              </div>
            </CardContent>

            <CardFooter className="mt-4 justify-between">
              <span className="text-xs text-muted-foreground">
                Saved locally to browser storage.
              </span>
              <Button type="submit">
                {saved ? <Check /> : <Save />}
                {saved ? "Saved!" : "Save Settings"}
              </Button>
            </CardFooter>
          </form>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>System Status</CardTitle>
            <CardDescription>
              Active AI configuration &amp; Rust backend connectivity
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2 rounded-xl border p-3.5">
              <div>
                <div className="text-sm font-medium">Active AI</div>
                <p className="text-xs text-muted-foreground">
                  {activeProviderConfig.name} ·{" "}
                  {settings.defaultModel || settings.defaultGeminiModel}
                </p>
              </div>
              <Badge>Free Tier</Badge>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl border p-3.5">
              <div>
                <div className="text-sm font-medium">Scraper Backend</div>
                <p className="text-xs text-muted-foreground">{health.message}</p>
              </div>
              <Badge
                variant={health.status === "online" ? "default" : "secondary"}
              >
                {health.status}
              </Badge>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void refreshHealth()}
            >
              <RefreshCw />
              Check Backend /health
            </Button>

            <Separator />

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
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
