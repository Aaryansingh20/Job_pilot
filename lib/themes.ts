export type ThemeMode = "light" | "dark" | "system";

export type ContrastMode = "default" | "strong";

export type FontFamilyId =
  | "inter"
  | "plus-jakarta"
  | "jetbrains-mono"
  | "system";

export type FontSizePx = 13 | 14 | 15 | 16 | 17 | 18;

export type DarkPresetId =
  | "default-dark"
  | "obsidian-blue"
  | "ocean-cyan"
  | "emerald-forest"
  | "midnight-violet"
  | "crimson-rose";

export type AccentColorId =
  | "indigo"
  | "cyan"
  | "emerald"
  | "violet"
  | "amber"
  | "rose";

export type DarkPresetOption = {
  id: DarkPresetId;
  label: string;
  shortLabel: string;
  bgHex: string;
  fgHex: string;
  accentHex: string;
  accentColorId: AccentColorId;
};

export type FontFamilyOption = {
  id: FontFamilyId;
  label: string;
  description: string;
  cssValue: string;
  headingCssValue: string;
};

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

export const DEFAULT_CUSTOM_BG_HEX = "#0B0E0D";
export const DEFAULT_CUSTOM_FG_HEX = "#F2F5F3";
export const DEFAULT_CUSTOM_ACCENT_HEX = "#B8F36B";

export const FONT_SIZE_OPTIONS: FontSizePx[] = [13, 14, 15, 16, 17, 18];

export const FONT_FAMILY_OPTIONS: FontFamilyOption[] = [
  {
    id: "inter",
    label: "Inter",
    description: "Clean, balanced UI sans-serif",
    cssValue:
      "var(--font-inter), ui-sans-serif, system-ui, -apple-system, sans-serif",
    headingCssValue:
      "var(--font-inter), var(--font-plus-jakarta), ui-sans-serif, sans-serif",
  },
  {
    id: "plus-jakarta",
    label: "Plus Jakarta Sans",
    description: "Modern geometric display & body",
    cssValue:
      "var(--font-plus-jakarta), ui-sans-serif, system-ui, -apple-system, sans-serif",
    headingCssValue:
      "var(--font-plus-jakarta), ui-sans-serif, system-ui, sans-serif",
  },
  {
    id: "jetbrains-mono",
    label: "JetBrains Mono",
    description: "Crisp developer monospace",
    cssValue:
      "var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, Menlo, monospace",
    headingCssValue:
      "var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, monospace",
  },
  {
    id: "system",
    label: "System UI",
    description: "Native OS system font stack",
    cssValue:
      "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    headingCssValue:
      "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
];

export const DARK_PRESETS: DarkPresetOption[] = [
  {
    id: "default-dark",
    label: "Glass Lime (#0B0E0D / #B8F36B)",
    shortLabel: "Glass Lime",
    bgHex: "#0B0E0D",
    fgHex: "#F2F5F3",
    accentHex: "#B8F36B",
    accentColorId: "emerald",
  },
  {
    id: "obsidian-blue",
    label: "Obsidian Blue (#0B101B / #4D88FF)",
    shortLabel: "Obsidian Blue",
    bgHex: "#0B101B",
    fgHex: "#F5F8FF",
    accentHex: "#4D88FF",
    accentColorId: "indigo",
  },
  {
    id: "ocean-cyan",
    label: "Ocean Cyan (#061318 / #06B6D4)",
    shortLabel: "Ocean Cyan",
    bgHex: "#061318",
    fgHex: "#ECFEFF",
    accentHex: "#06B6D4",
    accentColorId: "cyan",
  },
  {
    id: "emerald-forest",
    label: "Emerald Forest (#06140F / #10B981)",
    shortLabel: "Emerald Forest",
    bgHex: "#06140F",
    fgHex: "#ECFDF5",
    accentHex: "#10B981",
    accentColorId: "emerald",
  },
  {
    id: "midnight-violet",
    label: "Midnight Violet (#0E091A / #8B5CF6)",
    shortLabel: "Midnight Violet",
    bgHex: "#0E091A",
    fgHex: "#F5F3FF",
    accentHex: "#8B5CF6",
    accentColorId: "violet",
  },
  {
    id: "crimson-rose",
    label: "Crimson Rose (#16090D / #F43F5E)",
    shortLabel: "Crimson Rose",
    bgHex: "#16090D",
    fgHex: "#FFF1F2",
    accentHex: "#F43F5E",
    accentColorId: "rose",
  },
];

export const ACCENT_THEMES: AccentThemeOption[] = [
  {
    id: "indigo",
    label: "Antigravity Blue",
    swatchHex: "#2F71E3",
    hue: 260,
    surfaceChromaDark: 0.012,
    surfaceChromaLight: 0.014,
    primaryDark: "oklch(0.562 0.197 260)",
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

export function getDarkPreset(id?: DarkPresetId): DarkPresetOption {
  return DARK_PRESETS.find((p) => p.id === id) ?? DARK_PRESETS[0];
}

export function getFontFamilyOption(id?: FontFamilyId): FontFamilyOption {
  return (
    FONT_FAMILY_OPTIONS.find((f) => f.id === id) ?? FONT_FAMILY_OPTIONS[0]
  );
}

export function isValidHex(value: string): boolean {
  const trimmed = value.trim();
  return /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed);
}

export function normalizeHex(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(trimmed)) {
    const expanded = trimmed
      .split("")
      .map((ch) => ch + ch)
      .join("")
      .toUpperCase();
    return `#${expanded}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) {
    return `#${trimmed.toUpperCase()}`;
  }
  return fallback;
}

type Oklab = {
  L: number;
  a: number;
  b: number;
};

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function hexToOklab(hexInput: string): Oklab {
  const hex = normalizeHex(hexInput, DEFAULT_CUSTOM_BG_HEX).slice(1);
  const r = srgbToLinear(parseInt(hex.slice(0, 2), 16) / 255);
  const g = srgbToLinear(parseInt(hex.slice(2, 4), 16) / 255);
  const b = srgbToLinear(parseInt(hex.slice(4, 6), 16) / 255);

  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  return {
    L: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  };
}

function mixOklab(c1: Oklab, c2: Oklab, weight2: number): Oklab {
  const t = clamp(weight2, 0, 1);
  const s = 1 - t;
  return {
    L: c1.L * s + c2.L * t,
    a: c1.a * s + c2.a * t,
    b: c1.b * s + c2.b * t,
  };
}

function shiftLightness(c: Oklab, targetL: number): Oklab {
  return {
    L: clamp(targetL, 0, 1),
    a: c.a,
    b: c.b,
  };
}

function oklabToOklchCss(lab: Oklab, alphaPercent?: number): string {
  const L = clamp(lab.L, 0, 1);
  const C = Math.hypot(lab.a, lab.b);
  const H = C < 0.0001 ? 0 : ((Math.atan2(lab.b, lab.a) * 180) / Math.PI + 360) % 360;
  const lStr = L.toFixed(4);
  const cStr = C.toFixed(4);
  const hStr = H.toFixed(1);
  if (typeof alphaPercent === "number") {
    return `oklch(${lStr} ${cStr} ${hStr} / ${clamp(alphaPercent, 0, 100)}%)`;
  }
  return `oklch(${lStr} ${cStr} ${hStr})`;
}

export type CustomThemeInput = {
  isDark: boolean;
  contrastMode?: ContrastMode;
  darkPreset?: DarkPresetId;
  customBgHex?: string;
  customFgHex?: string;
  customAccentHex?: string;
  accentColor?: AccentColorId;
};

/**
 * Generates a cohesive multi-shade OKLCH CSS variable palette from arbitrary
 * Background, Foreground, and Accent hex colors, Contrast mode, and Dark/Light state.
 */
export function buildCustomThemeVariables(
  input: CustomThemeInput
): Record<string, string> {
  const preset = getDarkPreset(input.darkPreset);
  const contrast: ContrastMode = input.contrastMode ?? "default";
  const isStrong = contrast === "strong";

  const rawBgHex = normalizeHex(input.customBgHex, preset.bgHex);
  const rawFgHex = normalizeHex(input.customFgHex, preset.fgHex);
  const rawAccHex = normalizeHex(
    input.customAccentHex,
    input.accentColor
      ? getAccentTheme(input.accentColor).swatchHex
      : preset.accentHex
  );

  const rawBg = hexToOklab(rawBgHex);
  const rawFg = hexToOklab(rawFgHex);
  const rawAcc = hexToOklab(rawAccHex);

  const whiteLab: Oklab = { L: 0.992, a: 0, b: 0 };
  const darkInkHex = "#0B0E0D";
  const darkInkLab = hexToOklab(darkInkHex);
  const tealGlowHex = "#2DD4A7";
  const tealGlowLab = hexToOklab(tealGlowHex);

  const isDefaultBg = rawBgHex === DEFAULT_CUSTOM_BG_HEX;
  const isDefaultFg = rawFgHex === DEFAULT_CUSTOM_FG_HEX;
  const isDefaultAccent = rawAccHex === DEFAULT_CUSTOM_ACCENT_HEX;
  const isDefaultPalette = isDefaultBg && isDefaultFg && isDefaultAccent;

  const deriveGlowCss = (acc: Oklab, isDarkMode: boolean): string => {
    if (isDefaultAccent) return tealGlowHex;
    return oklabToOklchCss(
      shiftLightness(mixOklab(acc, tealGlowLab, 0.28), isDarkMode ? 0.76 : 0.72)
    );
  };

  if (input.isDark) {
    // Ensure a dark canvas if the user picked a light hex and switched back to dark
    const bg: Oklab =
      rawBg.L <= 0.45
        ? rawBg
        : mixOklab(hexToOklab(DEFAULT_CUSTOM_BG_HEX), rawAcc, 0.04);
    const fg: Oklab =
      rawFg.L >= 0.6
        ? rawFg
        : hexToOklab(DEFAULT_CUSTOM_FG_HEX);
    const acc = rawAcc;

    // Distinct tonal surface ladder anchored to bg -> fg with subtle accent harmony
    const sidebarL = bg.L > 0.145 ? bg.L - 0.018 : Math.max(0.085, bg.L - 0.012);
    const sidebar = shiftLightness(mixOklab(bg, acc, 0.035), sidebarL);

    const card = mixOklab(
      mixOklab(bg, fg, isStrong ? 0.095 : 0.072),
      acc,
      0.028
    );
    const popover = mixOklab(
      mixOklab(bg, fg, isStrong ? 0.125 : 0.098),
      acc,
      0.034
    );
    const muted = mixOklab(
      mixOklab(bg, fg, isStrong ? 0.15 : 0.12),
      acc,
      0.032
    );
    const secondary = mixOklab(
      mixOklab(bg, fg, isStrong ? 0.18 : 0.145),
      acc,
      0.04
    );
    const accent = mixOklab(bg, acc, isStrong ? 0.26 : 0.21);
    const sidebarAccent = mixOklab(sidebar, acc, isStrong ? 0.24 : 0.19);

    const primaryFg =
      acc.L > 0.72
        ? isDefaultAccent
          ? darkInkHex
          : oklabToOklchCss(mixOklab(darkInkLab, acc, 0.06))
        : oklabToOklchCss(whiteLab);

    const foreground = fg;
    const sidebarFg = mixOklab(fg, bg, isStrong ? 0.03 : 0.08);
    const secondaryFg = mixOklab(fg, bg, isStrong ? 0.02 : 0.06);
    const mutedFg = mixOklab(fg, bg, isStrong ? 0.22 : 0.36);
    const accentFg = mixOklab(fg, acc, 0.05);

    const borderTint = mixOklab(fg, acc, 0.08);
    const borderAlpha = isStrong ? 28 : 12;
    const inputAlpha = isStrong ? 34 : 17;
    const sidebarBorderAlpha = isStrong ? 24 : 10;

    const backgroundCss = rawBg.L <= 0.45 ? rawBgHex : oklabToOklchCss(bg);
    const foregroundCss =
      rawFg.L >= 0.6 ? rawFgHex : DEFAULT_CUSTOM_FG_HEX;
    const mutedFgCss =
      isDefaultPalette && !isStrong ? "#8A948F" : oklabToOklchCss(mutedFg);
    const primaryCss = rawAccHex;
    const glowCss = deriveGlowCss(acc, true);

    return {
      "--background": backgroundCss,
      "--foreground": foregroundCss,
      "--sidebar": oklabToOklchCss(sidebar),
      "--sidebar-foreground": oklabToOklchCss(sidebarFg),
      "--card": oklabToOklchCss(card),
      "--card-foreground": foregroundCss,
      "--popover": oklabToOklchCss(popover),
      "--popover-foreground": foregroundCss,
      "--secondary": oklabToOklchCss(secondary),
      "--secondary-foreground": oklabToOklchCss(secondaryFg),
      "--muted": oklabToOklchCss(muted),
      "--muted-foreground": mutedFgCss,
      "--accent": oklabToOklchCss(accent),
      "--accent-foreground": oklabToOklchCss(accentFg),
      "--sidebar-accent": oklabToOklchCss(sidebarAccent),
      "--sidebar-accent-foreground": oklabToOklchCss(accentFg),
      "--border": oklabToOklchCss(borderTint, borderAlpha),
      "--input": oklabToOklchCss(borderTint, inputAlpha),
      "--sidebar-border": oklabToOklchCss(borderTint, sidebarBorderAlpha),
      "--primary": primaryCss,
      "--primary-foreground": primaryFg,
      "--glow": glowCss,
      "--ring": primaryCss,
      "--sidebar-primary": primaryCss,
      "--sidebar-primary-foreground": primaryFg,
      "--sidebar-ring": primaryCss,
      "--chart-1": primaryCss,
    };
  }

  // Light Mode: honor custom light background if provided, otherwise derive clean tinted-white surfaces
  const lightBaseBg = hexToOklab("#F4F7F5");
  const bg: Oklab =
    rawBg.L >= 0.62
      ? rawBg
      : isDefaultAccent
        ? lightBaseBg
        : mixOklab(lightBaseBg, rawAcc, 0.025);
  const fg: Oklab =
    rawFg.L <= 0.45
      ? rawFg
      : isDefaultAccent
        ? darkInkLab
        : mixOklab(darkInkLab, rawAcc, 0.04);
  // Keep single accent consistent across dark & light without darkening light accents like #B8F36B
  const acc: Oklab = rawAcc;

  const sidebar = mixOklab(
    mixOklab(bg, fg, isStrong ? 0.05 : 0.032),
    acc,
    0.025
  );
  const card = mixOklab(bg, { L: 1, a: 0, b: 0 }, 0.65);
  const popover = mixOklab(bg, { L: 1, a: 0, b: 0 }, 0.75);
  const muted = mixOklab(
    mixOklab(bg, fg, isStrong ? 0.08 : 0.055),
    acc,
    0.02
  );
  const secondary = mixOklab(
    mixOklab(bg, fg, isStrong ? 0.095 : 0.068),
    acc,
    0.028
  );
  const accent = mixOklab(bg, acc, isStrong ? 0.14 : 0.10);
  const sidebarAccent = mixOklab(sidebar, acc, isStrong ? 0.16 : 0.11);

  const primaryFg =
    acc.L > 0.72
      ? darkInkHex
      : oklabToOklchCss(whiteLab);

  const sidebarFg = mixOklab(fg, bg, isStrong ? 0.03 : 0.08);
  const secondaryFg = mixOklab(fg, bg, isStrong ? 0.02 : 0.06);
  const mutedFg = mixOklab(fg, bg, isStrong ? 0.26 : 0.42);
  const accentFg = mixOklab(fg, acc, 0.06);

  const borderTint = mixOklab(fg, acc, 0.09);
  const borderAlpha = isStrong ? 24 : 12;
  const inputAlpha = isStrong ? 30 : 15;
  const sidebarBorderAlpha = isStrong ? 22 : 11;

  const isDefaultLightFromDarkPreset =
    rawBg.L < 0.62 && rawFg.L > 0.45 && isDefaultAccent;
  const backgroundCss =
    rawBg.L >= 0.62
      ? rawBgHex
      : isDefaultLightFromDarkPreset
        ? "#F4F7F5"
        : oklabToOklchCss(bg);
  const foregroundCss =
    rawFg.L <= 0.45
      ? rawFgHex
      : isDefaultLightFromDarkPreset
        ? darkInkHex
        : oklabToOklchCss(fg);
  const mutedFgCss =
    isDefaultLightFromDarkPreset && !isStrong
      ? "#4F5B55"
      : oklabToOklchCss(mutedFg);
  const cardCss =
    isDefaultLightFromDarkPreset && !isStrong
      ? "#FFFFFF"
      : oklabToOklchCss(card);
  const borderCss =
    isDefaultLightFromDarkPreset && !isStrong
      ? "rgba(11, 14, 13, 0.10)"
      : oklabToOklchCss(borderTint, borderAlpha);

  const primaryCss = rawAccHex;
  const glowCss = deriveGlowCss(acc, false);

  return {
    "--background": backgroundCss,
    "--foreground": foregroundCss,
    "--sidebar": oklabToOklchCss(sidebar),
    "--sidebar-foreground": oklabToOklchCss(sidebarFg),
    "--card": cardCss,
    "--card-foreground": foregroundCss,
    "--popover": oklabToOklchCss(popover),
    "--popover-foreground": foregroundCss,
    "--secondary": oklabToOklchCss(secondary),
    "--secondary-foreground": oklabToOklchCss(secondaryFg),
    "--muted": oklabToOklchCss(muted),
    "--muted-foreground": mutedFgCss,
    "--accent": oklabToOklchCss(accent),
    "--accent-foreground": oklabToOklchCss(accentFg),
    "--sidebar-accent": oklabToOklchCss(sidebarAccent),
    "--sidebar-accent-foreground": oklabToOklchCss(accentFg),
    "--border": borderCss,
    "--input": oklabToOklchCss(borderTint, inputAlpha),
    "--sidebar-border": oklabToOklchCss(borderTint, sidebarBorderAlpha),
    "--primary": primaryCss,
    "--primary-foreground": primaryFg,
    "--glow": glowCss,
    "--ring": primaryCss,
    "--sidebar-primary": primaryCss,
    "--sidebar-primary-foreground": primaryFg,
    "--sidebar-ring": primaryCss,
    "--chart-1": primaryCss,
  };
}

export function buildThemeCssVariables(
  id: AccentColorId | undefined,
  isDark: boolean
): Record<string, string> {
  const theme = getAccentTheme(id);
  return buildCustomThemeVariables({
    isDark,
    contrastMode: "default",
    darkPreset: "default-dark",
    customBgHex: DEFAULT_CUSTOM_BG_HEX,
    customFgHex: DEFAULT_CUSTOM_FG_HEX,
    customAccentHex: theme.swatchHex,
    accentColor: theme.id,
  });
}
