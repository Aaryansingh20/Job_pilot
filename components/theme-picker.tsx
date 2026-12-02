"use client";

import * as React from "react";
import { Check, Monitor, Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useJobPilot } from "@/lib/job-pilot-store";
import { ACCENT_THEMES, getAccentTheme, type ThemeMode } from "@/lib/themes";

const MODES: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "system", label: "System", icon: Monitor },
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
  const currentAccent = settings.accentColor || "indigo";
  const activeTheme = getAccentTheme(currentAccent);

  return (
    <div ref={containerRef} className="relative">
      <Button
        variant="outline"
        size="sm"
        aria-label="Theme and color selector"
        onClick={() => setOpen((prev) => !prev)}
        className="gap-2 rounded-lg"
      >
        <span
          className="size-3 rounded-full ring-2 ring-background"
          style={{ backgroundColor: activeTheme.swatchHex }}
        />
        <span className="hidden md:inline text-xs font-medium">Theme</span>
      </Button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-72 rounded-2xl border bg-popover p-4 text-popover-foreground shadow-2xl animate-in fade-in zoom-in-95 duration-200">
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Appearance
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
                      className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs transition-all duration-200 ${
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

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Accent Color
                </span>
                <span className="text-xs font-medium text-foreground">
                  {activeTheme.label}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                {ACCENT_THEMES.map((theme) => {
                  const active = currentAccent === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      title={theme.label}
                      aria-label={theme.label}
                      onClick={() => updateSettings({ accentColor: theme.id })}
                      className={`flex size-8 items-center justify-center rounded-full transition-all duration-200 hover:scale-110 ${
                        active
                          ? "ring-2 ring-foreground ring-offset-2 ring-offset-popover"
                          : "opacity-85 hover:opacity-100"
                      }`}
                      style={{ backgroundColor: theme.swatchHex }}
                    >
                      {active && (
                        <Check className="size-3.5 stroke-[2.5] text-white drop-shadow" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
