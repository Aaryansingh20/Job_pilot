export type ThemeMode = "light" | "dark" | "system";

export type AccentColorId =
  | "indigo"
  | "cyan"
  | "emerald"
  | "violet"
  | "amber"
  | "rose";

export type AccentThemeOption = {
  id: AccentColorId;
  label: string;
  swatchHex: string;
  hue: number;
  surfaceChromaDark: number;
  surfaceChromaLight: number;
  primaryDark: string;
  primaryForegroundDark: string;
  primaryLight: string;
  primaryForegroundLight: string;
};

export const ACCENT_THEMES: AccentThemeOption[] = [
  {
    id: "indigo",
    label: "Antigravity Blue",
    swatchHex: "#4d88ff",
    hue: 256,
    surfaceChromaDark: 0.012,
    surfaceChromaLight: 0.014,
    primaryDark: "oklch(0.65 0.175 256)",
    primaryForegroundDark: "oklch(0.99 0 0)",
    primaryLight: "oklch(0.54 0.19 258)",
    primaryForegroundLight: "oklch(0.99 0 0)",
  },
  {
    id: "cyan",
    label: "Ocean Cyan",
    swatchHex: "#06b6d4",
    hue: 205,
    surfaceChromaDark: 0.022,
    surfaceChromaLight: 0.022,
    primaryDark: "oklch(0.75 0.14 205)",
    primaryForegroundDark: "oklch(0.14 0.02 205)",
    primaryLight: "oklch(0.54 0.14 205)",
    primaryForegroundLight: "oklch(0.99 0 0)",
  },
  {
    id: "emerald",
    label: "Emerald Forest",
    swatchHex: "#10b981",
    hue: 160,
    surfaceChromaDark: 0.022,
    surfaceChromaLight: 0.02,
    primaryDark: "oklch(0.74 0.16 158)",
    primaryForegroundDark: "oklch(0.14 0.02 158)",
    primaryLight: "oklch(0.52 0.15 158)",
    primaryForegroundLight: "oklch(0.99 0 0)",
  },
  {
    id: "violet",
    label: "Midnight Violet",
    swatchHex: "#8b5cf6",
    hue: 292,
    surfaceChromaDark: 0.025,
    surfaceChromaLight: 0.022,
    primaryDark: "oklch(0.69 0.2 292)",
    primaryForegroundDark: "oklch(0.99 0 0)",
    primaryLight: "oklch(0.53 0.22 292)",
    primaryForegroundLight: "oklch(0.99 0 0)",
  },
  {
    id: "amber",
    label: "Warm Amber",
    swatchHex: "#f59e0b",
    hue: 72,
    surfaceChromaDark: 0.02,
    surfaceChromaLight: 0.022,
    primaryDark: "oklch(0.79 0.16 72)",
    primaryForegroundDark: "oklch(0.15 0.02 72)",
    primaryLight: "oklch(0.62 0.17 65)",
    primaryForegroundLight: "oklch(0.15 0.02 65)",
  },
  {
    id: "rose",
    label: "Crimson Rose",
    swatchHex: "#f43f5e",
    hue: 12,
    surfaceChromaDark: 0.024,
    surfaceChromaLight: 0.02,
    primaryDark: "oklch(0.69 0.2 14)",
    primaryForegroundDark: "oklch(0.99 0 0)",
    primaryLight: "oklch(0.55 0.21 12)",
    primaryForegroundLight: "oklch(0.99 0 0)",
  },
];

export function getAccentTheme(id?: AccentColorId): AccentThemeOption {
  return ACCENT_THEMES.find((t) => t.id === id) ?? ACCENT_THEMES[0];
}

export function buildThemeCssVariables(
  id: AccentColorId | undefined,
  isDark: boolean
): Record<string, string> {
  const theme = getAccentTheme(id);
  const h = theme.hue;

  if (isDark) {
    const c = theme.surfaceChromaDark;
    return {
      "--sidebar": `oklch(0.15 ${c} ${h})`,
      "--sidebar-foreground": `oklch(0.93 ${Math.min(c, 0.01)} ${h})`,
      "--background": `oklch(0.175 ${c * 1.15} ${h})`,
      "--foreground": `oklch(0.95 ${Math.min(c, 0.008)} ${h})`,
      "--card": `oklch(0.21 ${c * 1.35} ${h})`,
      "--card-foreground": `oklch(0.95 ${Math.min(c, 0.008)} ${h})`,
      "--popover": `oklch(0.225 ${c * 1.45} ${h})`,
      "--popover-foreground": `oklch(0.96 ${Math.min(c, 0.008)} ${h})`,
      "--secondary": `oklch(0.26 ${c * 1.8} ${h})`,
      "--secondary-foreground": `oklch(0.94 ${c * 0.6} ${h})`,
      "--muted": `oklch(0.245 ${c * 1.5} ${h})`,
      "--muted-foreground": `oklch(0.70 ${c * 1.1} ${h})`,
      "--accent": `oklch(0.285 ${c * 2.5} ${h})`,
      "--accent-foreground": `oklch(0.97 ${c * 0.4} ${h})`,
      "--sidebar-accent": `oklch(0.265 ${c * 2.4} ${h})`,
      "--sidebar-accent-foreground": `oklch(0.97 ${c * 0.4} ${h})`,
      "--border": `oklch(0.75 ${c * 2.2} ${h} / 14%)`,
      "--input": `oklch(0.75 ${c * 2.2} ${h} / 19%)`,
      "--sidebar-border": `oklch(0.75 ${c * 2.2} ${h} / 13%)`,
      "--primary": theme.primaryDark,
      "--primary-foreground": theme.primaryForegroundDark,
      "--ring": theme.primaryDark,
      "--sidebar-primary": theme.primaryDark,
      "--sidebar-primary-foreground": theme.primaryForegroundDark,
      "--sidebar-ring": theme.primaryDark,
    };
  }

  const c = theme.surfaceChromaLight;
  return {
    "--sidebar": `oklch(0.955 ${c * 0.9} ${h})`,
    "--sidebar-foreground": `oklch(0.20 ${c * 0.8} ${h})`,
    "--background": `oklch(0.982 ${c * 0.55} ${h})`,
    "--foreground": `oklch(0.17 ${c * 0.7} ${h})`,
    "--card": `oklch(0.996 ${c * 0.28} ${h})`,
    "--card-foreground": `oklch(0.17 ${c * 0.7} ${h})`,
    "--popover": `oklch(0.996 ${c * 0.28} ${h})`,
    "--popover-foreground": `oklch(0.17 ${c * 0.7} ${h})`,
    "--secondary": `oklch(0.935 ${c * 1.25} ${h})`,
    "--secondary-foreground": `oklch(0.24 ${c * 1.4} ${h})`,
    "--muted": `oklch(0.945 ${c * 0.95} ${h})`,
    "--muted-foreground": `oklch(0.48 ${c * 1.1} ${h})`,
    "--accent": `oklch(0.905 ${c * 2.0} ${h})`,
    "--accent-foreground": `oklch(0.20 ${c * 1.4} ${h})`,
    "--sidebar-accent": `oklch(0.90 ${c * 2.1} ${h})`,
    "--sidebar-accent-foreground": `oklch(0.20 ${c * 1.4} ${h})`,
    "--border": `oklch(0.86 ${c * 1.5} ${h})`,
    "--input": `oklch(0.86 ${c * 1.5} ${h})`,
    "--sidebar-border": `oklch(0.87 ${c * 1.4} ${h})`,
    "--primary": theme.primaryLight,
    "--primary-foreground": theme.primaryForegroundLight,
    "--ring": theme.primaryLight,
    "--sidebar-primary": theme.primaryLight,
    "--sidebar-primary-foreground": theme.primaryForegroundLight,
    "--sidebar-ring": theme.primaryLight,
  };
}
