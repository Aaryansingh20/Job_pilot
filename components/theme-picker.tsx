"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Minus, Monitor, Moon, Plus, SlidersHorizontal, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";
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

const MODES: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
  { id: "system", label: "System", icon: Monitor },
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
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
    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", handlePointerDown);
    return () => window.removeEventListener("mousedown", handlePointerDown);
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
      <Button
        variant="outline"
        size="sm"
        aria-label="Theme and appearance selector"
        onClick={() => setOpen((prev) => !prev)}
        className="gap-2 rounded-lg"
      >
        <span
          className="size-3 rounded-full ring-2 ring-background"
          style={{ backgroundColor: normalizedAccent }}
        />
        <span className="hidden md:inline text-xs font-medium">Theme</span>
      </Button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 rounded-2xl border bg-popover p-4 text-popover-foreground shadow-2xl animate-in fade-in zoom-in-95 duration-200">
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Theme
              </div>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted/80 p-1">
                {MODES.map((m) => {
                  const Icon = m.icon;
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
                          ? "bg-card font-medium text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Icon className="size-3.5" />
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
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted/80 p-1">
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

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Font Size
                </div>
                <div className="flex items-center justify-between rounded-xl bg-muted/80 p-1">
                  <button
                    type="button"
                    aria-label="Decrease font size"
                    disabled={!canDecreaseFont}
                    onClick={() => handleStepFontSize(-1)}
                    className="flex size-6 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-card hover:text-foreground disabled:opacity-40"
                  >
                    <Minus className="size-3.5" />
                  </button>
                  <span className="font-mono text-xs font-medium text-foreground">
                    {currentFontSize}px
                  </span>
                  <button
                    type="button"
                    aria-label="Increase font size"
                    disabled={!canIncreaseFont}
                    onClick={() => handleStepFontSize(1)}
                    className="flex size-6 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-card hover:text-foreground disabled:opacity-40"
                  >
                    <Plus className="size-3.5" />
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
              <div className="flex items-center justify-between gap-2">
                {DARK_PRESETS.map((preset) => {
                  const active =
                    !isCustomHexOverride && activePreset.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      title={preset.label}
                      aria-label={preset.label}
                      onClick={() => handleSelectPreset(preset)}
                      className={`relative flex size-8 items-center justify-center rounded-full border border-white/15 transition-all duration-200 hover:scale-110 ${
                        active
                          ? "ring-2 ring-foreground ring-offset-2 ring-offset-popover"
                          : "opacity-85 hover:opacity-100"
                      }`}
                      style={{
                        background: `linear-gradient(135deg, ${preset.bgHex} 45%, ${preset.accentHex} 45%)`,
                      }}
                    >
                      {active && (
                        <Check className="size-3.5 stroke-[2.75] text-white drop-shadow" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t pt-3">
              <Link
                href="/settings"
                onClick={() => setOpen(false)}
                className="flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
              >
                <span className="flex items-center gap-2">
                  <SlidersHorizontal className="size-3.5 text-primary" />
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
