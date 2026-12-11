"use client";

import * as React from "react";
import Link from "next/link";
import { AppIcon, type AppIconName } from "@/components/app-icon";

import { useJobPilot } from "@/lib/job-pilot-store";
import {
  DARK_PRESETS,
  DEFAULT_CUSTOM_ACCENT_HEX,
  FONT_SIZE_OPTIONS,
  getDarkPreset,
  normalizeHex,
  type ContrastMode,
  type DarkPresetOption,
  type FontSizePx,
  type ThemeMode,
} from "@/lib/themes";

const MODES: { id: ThemeMode; label: string; icon: AppIconName }[] = [
  { id: "system", label: "System", icon: "laptop" },
  { id: "light", label: "Light", icon: "sun" },
  { id: "dark", label: "Dark", icon: "moon" },
];

const CONTRAST_OPTIONS: { id: ContrastMode; label: string }[] = [
  { id: "default", label: "Default" },
  { id: "strong", label: "Strong" },
];

export function ThemePicker() {
  const { settings, updateSettings } = useJobPilot();
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const currentMode: ThemeMode =
    settings.themeMode || (settings.darkMode ? "dark" : "light");
  const currentContrast: ContrastMode = settings.contrastMode || "default";
  const currentFontSize: FontSizePx = settings.fontSizePx || 15;
  const activePreset = getDarkPreset(settings.darkPreset);

  const normalizedBg = normalizeHex(settings.customBgHex, activePreset.bgHex);
  const normalizedFg = normalizeHex(settings.customFgHex, activePreset.fgHex);
  const normalizedAccent = normalizeHex(
    settings.customAccentHex,
    DEFAULT_CUSTOM_ACCENT_HEX
  );

  const isCustomHexOverride =
    normalizedBg !== activePreset.bgHex ||
    normalizedFg !== activePreset.fgHex ||
    normalizedAccent !== activePreset.accentHex;

  const currentSizeIndex = FONT_SIZE_OPTIONS.indexOf(currentFontSize);
  const canDecreaseFont = currentSizeIndex > 0;
  const canIncreaseFont =
    currentSizeIndex >= 0 && currentSizeIndex < FONT_SIZE_OPTIONS.length - 1;

  const handleSelectPreset = (preset: DarkPresetOption) => {
    updateSettings({
      darkPreset: preset.id,
      customBgHex: preset.bgHex,
      customFgHex: preset.fgHex,
      customAccentHex: preset.accentHex,
      accentColor: preset.accentColorId,
    });
  };

  const handleStepFontSize = (delta: -1 | 1) => {
    const idx = FONT_SIZE_OPTIONS.indexOf(currentFontSize);
    const baseIdx = idx === -1 ? 2 : idx;
    const nextIdx = Math.min(
      FONT_SIZE_OPTIONS.length - 1,
      Math.max(0, baseIdx + delta)
    );
    updateSettings({ fontSizePx: FONT_SIZE_OPTIONS[nextIdx] });
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="Theme and appearance selector"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-full border border-[var(--surface-border)] bg-[var(--surface-pill)] px-3 text-xs font-medium text-foreground transition-all duration-200 hover:bg-[var(--surface-pill-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <AppIcon name="theme" size={16} />
        <span className="flex items-center -space-x-1" aria-hidden="true">
          <span
            className="size-2.5 rounded-full ring-1 ring-[var(--bg)]"
            style={{ backgroundColor: "var(--glow-1)" }}
          />
          <span
            className="size-2.5 rounded-full ring-1 ring-[var(--bg)]"
            style={{ backgroundColor: "var(--glow-2)" }}
          />
          <span
            className="size-2.5 rounded-full ring-1 ring-[var(--bg)]"
            style={{ backgroundColor: "var(--glow-3)" }}
          />
        </span>
        <span className="hidden md:inline">Theme</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Theme settings"
          className="animate-popover-in absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] origin-top-right rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-4 text-popover-foreground shadow-2xl"
        >
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Theme
              </div>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--surface-field)] p-1">
                {MODES.map((m) => {
                  const active = currentMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        updateSettings({
                          themeMode: m.id,
                          darkMode: m.id === "dark",
                        })
                      }
                      className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs transition-all duration-150 ${
                        active
                          ? "bg-[var(--surface-card)] font-medium text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <AppIcon name={m.icon} size={15} />
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Contrast
                </div>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--surface-field)] p-1">
                  {CONTRAST_OPTIONS.map((option) => {
                    const active = currentContrast === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() =>
                          updateSettings({ contrastMode: option.id })
                        }
                        className={`rounded-lg px-2 py-1 text-xs transition-all duration-150 ${
                          active
                            ? "bg-[var(--surface-card)] font-medium text-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Font Size
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[var(--surface-field)] p-1">
                  <button
                    type="button"
                    aria-label="Decrease font size"
                    disabled={!canDecreaseFont}
                    onClick={() => handleStepFontSize(-1)}
                    className="flex size-6 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-[var(--surface-card)] hover:text-foreground disabled:opacity-40"
                  >
                    <span aria-hidden="true" className="text-sm font-medium leading-none">
                      −
                    </span>
                  </button>
                  <span className="font-mono text-xs font-medium text-foreground">
                    {currentFontSize}px
                  </span>
                  <button
                    type="button"
                    aria-label="Increase font size"
                    disabled={!canIncreaseFont}
                    onClick={() => handleStepFontSize(1)}
                    className="flex size-6 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-[var(--surface-card)] hover:text-foreground disabled:opacity-40"
                  >
                    <span aria-hidden="true" className="text-sm font-medium leading-none">
                      +
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Theme Presets
                </span>
                <span className="text-xs font-medium text-foreground">
                  {isCustomHexOverride ? "Custom" : activePreset.shortLabel}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {DARK_PRESETS.map((preset) => {
                  const active =
                    !isCustomHexOverride && activePreset.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      title={preset.label}
                      aria-label={preset.label}
                      aria-pressed={active}
                      onClick={() => handleSelectPreset(preset)}
                      className={`group relative flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-2.5 transition-all duration-200 hover:scale-105 ${
                        active
                          ? "border-[var(--accent)]/70 bg-[var(--surface-pill-hover)] ring-2 ring-[var(--accent)]"
                          : "border-[var(--surface-border)] bg-[var(--surface-pill)] hover:border-foreground/25 hover:bg-[var(--surface-pill-hover)]"
                      }`}
                      style={
                        active
                          ? { boxShadow: "0 0 18px -4px var(--accent)" }
                          : undefined
                      }
                    >
                      <span
                        className="relative flex size-8 items-center justify-center rounded-full border border-white/15 shadow-inner"
                        style={{
                          background: `radial-gradient(circle at 28% 28%, ${preset.glow1} 0%, transparent 60%), radial-gradient(circle at 75% 32%, ${preset.glow2} 0%, transparent 62%), radial-gradient(circle at 50% 78%, ${preset.glow3} 0%, transparent 65%), conic-gradient(from 135deg, ${preset.glow1}, ${preset.glow2}, ${preset.glow3}, ${preset.glow1})`,
                        }}
                      >
                        {active && (
                          <span className="flex size-4 items-center justify-center rounded-full bg-black/60 text-[10px] font-bold leading-none text-white shadow-sm">
                            ✓
                          </span>
                        )}
                      </span>
                      <span className="text-[11px] font-medium leading-none text-foreground">
                        {preset.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-[var(--surface-border)] pt-3">
              <Link
                href="/settings"
                onClick={() => setOpen(false)}
                className="flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-[var(--surface-pill)]"
              >
                <span className="flex items-center gap-2">
                  <AppIcon name="settings" size={16} />
                  Full Appearance Settings →
                </span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
