export type ThemeMode = "light" | "dark" | "system";

export type ContrastMode = "default" | "strong";

export type FontFamilyId =
  | "inter"
  | "plus-jakarta"
  | "jetbrains-mono"
  | "system";

export type FontSizePx = 13 | 14 | 15 | 16 | 17 | 18;

export type DarkPresetId =
  | "mono"
  | "aurora"
  | "sunset"
  | "ocean"
  | "orchid"
  | "ember";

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
  glow1: string;
  glow2: string;
  glow3: string;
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

export const DEFAULT_CUSTOM_BG_HEX = "#000000";
export const DEFAULT_CUSTOM_FG_HEX = "#F4F4F5";
export const DEFAULT_CUSTOM_ACCENT_HEX = "#FFFFFF";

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
    id: "mono",
    label: "Mono (#000000 / #FFFFFF)",
    shortLabel: "Mono",
    bgHex: "#000000",
    fgHex: "#F4F4F5",
    accentHex: "#FFFFFF",
    glow1: "#FFFFFF",
    glow2: "#A1A1AA",
    glow3: "#52525B",
    accentColorId: "indigo",
  },
  {
    id: "aurora",
    label: "Emerald (#020504 / #10B981)",
    shortLabel: "Emerald",
    bgHex: "#020504",
    fgHex: "#F2F5F3",
    accentHex: "#10B981",
    glow1: "#6EE7B7",
    glow2: "#059669",
    glow3: "#065F46",
    accentColorId: "emerald",
  },
  {
    id: "sunset",
    label: "Amber (#050402 / #F59E0B)",
    shortLabel: "Amber",
    bgHex: "#050402",
    fgHex: "#F7F4F0",
    accentHex: "#F59E0B",
    glow1: "#FDE68A",
    glow2: "#D97706",
    glow3: "#7C2D12",
    accentColorId: "amber",
  },
  {
    id: "ocean",
    label: "Ocean (#020408 / #3B82F6)",
    shortLabel: "Ocean",
    bgHex: "#020408",
    fgHex: "#F2F5F8",
    accentHex: "#3B82F6",
    glow1: "#7DD3FC",
    glow2: "#2563EB",
    glow3: "#1E3A8A",
    accentColorId: "indigo",
  },
  {
    id: "orchid",
    label: "Violet (#040307 / #8B5CF6)",
    shortLabel: "Violet",
    bgHex: "#040307",
    fgHex: "#F5F3F8",
    accentHex: "#8B5CF6",
    glow1: "#C4B5FD",
    glow2: "#7C3AED",
    glow3: "#3730A3",
    accentColorId: "violet",
  },
  {
    id: "ember",
    label: "Crimson (#060203 / #F43F5E)",
    shortLabel: "Crimson",
    bgHex: "#060203",
    fgHex: "#F7F2F3",
    accentHex: "#F43F5E",
    glow1: "#FDA4AF",
    glow2: "#E11D48",
    glow3: "#881337",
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

export function getDarkPreset(id?: DarkPresetId | string): DarkPresetOption {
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

function blendHex(hexA: string, hexB: string, weightB: number): string {
  const a = normalizeHex(hexA, DEFAULT_CUSTOM_BG_HEX).slice(1);
  const b = normalizeHex(hexB, DEFAULT_CUSTOM_BG_HEX).slice(1);
  const t = clamp(weightB, 0, 1);
  const s = 1 - t;
  const r = Math.round(
    parseInt(a.slice(0, 2), 16) * s + parseInt(b.slice(0, 2), 16) * t
  );
  const g = Math.round(
    parseInt(a.slice(2, 4), 16) * s + parseInt(b.slice(2, 4), 16) * t
  );
  const bl = Math.round(
    parseInt(a.slice(4, 6), 16) * s + parseInt(b.slice(4, 6), 16) * t
  );
  const toHex = (n: number) =>
    clamp(n, 0, 255).toString(16).padStart(2, "0").toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(bl)}`;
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

  const pureWhiteLab: Oklab = { L: 1, a: 0, b: 0 };
  const whiteInkHex = "#FFFFFF";
  const darkInkHex = "#07090A";
  const tealGlowHex = "#2DD4BF";
  const tealGlowLab = hexToOklab(tealGlowHex);
  const violetGlowLab = hexToOklab("#8B5CF6");

  const isDefaultBg = rawBgHex === DEFAULT_CUSTOM_BG_HEX;
  const isDefaultFg = rawFgHex === DEFAULT_CUSTOM_FG_HEX;
  const isDefaultAccent = rawAccHex === DEFAULT_CUSTOM_ACCENT_HEX;
  const isDefaultPalette = isDefaultBg && isDefaultFg && isDefaultAccent;
  const matchesPresetAccent = rawAccHex === preset.accentHex;

  const toSoftPastel = (hexColor: string): string => {
    const lab = hexToOklab(hexColor);
    const soft = mixOklab(lab, pureWhiteLab, 0.36);
    return oklabToOklchCss(shiftLightness(soft, clamp(soft.L, 0.74, 0.92)));
  };

  const resolveGlowTriplet = (isDarkMode: boolean): [string, string, string] => {
    if (isDarkMode) {
      if (matchesPresetAccent) {
        return [preset.glow1, preset.glow2, preset.glow3];
      }
      const g2 = oklabToOklchCss(
        shiftLightness(mixOklab(rawAcc, tealGlowLab, 0.42), 0.78)
      );
      const g3 = oklabToOklchCss(
        shiftLightness(mixOklab(rawAcc, violetGlowLab, 0.56), 0.66)
      );
      return [rawAccHex, g2, g3];
    }

    if (matchesPresetAccent) {
      if (preset.id === "aurora") {
        return ["#C7F28B", "#7CE8D9", "#C4B5FD"];
      }
      if (preset.id === "mono") {
        return ["#D4D4D8", "#A1A1AA", "#CBD5E1"];
      }
      return [
        toSoftPastel(preset.glow1),
        toSoftPastel(preset.glow2),
        toSoftPastel(preset.glow3),
      ];
    }

    const g1 = toSoftPastel(rawAccHex);
    const g2 = oklabToOklchCss(
      shiftLightness(mixOklab(rawAcc, tealGlowLab, 0.42), 0.82)
    );
    const g3 = oklabToOklchCss(
      shiftLightness(mixOklab(rawAcc, violetGlowLab, 0.56), 0.8)
    );
    return [g1, g2, g3];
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

    const backgroundCss = rawBg.L <= 0.45 ? rawBgHex : oklabToOklchCss(bg);
    const resolvedBgHexForBlend =
      rawBg.L <= 0.45
        ? rawBgHex
        : blendHex(DEFAULT_CUSTOM_BG_HEX, rawAccHex, 0.04);

    // Distinct OLED obsidian tonal surface ladder anchored to bg -> fg with subtle accent harmony
    const sidebar = shiftLightness(
      mixOklab(bg, acc, 0.015),
      Math.min(0.055, bg.L + 0.03)
    );

    const isNearBlackBg = bg.L <= 0.16;
    const isMonoBlack =
      backgroundCss === DEFAULT_CUSTOM_BG_HEX &&
      (preset.id === "mono" || isDefaultAccent);

    let surfaceCardCss: string;
    let surfaceSubcardCss: string;
    let surfaceFieldCss: string;
    let surfaceFieldHoverCss: string;

    if (isNearBlackBg) {
      surfaceCardCss = isMonoBlack
        ? "#0B0B0C"
        : blendHex(resolvedBgHexForBlend, "#0B0B0C", 0.9);
      surfaceSubcardCss = isMonoBlack
        ? "#131314"
        : blendHex(resolvedBgHexForBlend, "#131314", 0.92);
      surfaceFieldCss = "#1E1F20";
      surfaceFieldHoverCss = "#282A2C";
    } else {
      const surfaceCard = mixOklab(
        mixOklab(bg, fg, isStrong ? 0.048 : 0.028),
        acc,
        0.012
      );
      const surfaceSubcard = mixOklab(
        mixOklab(bg, fg, isStrong ? 0.08 : 0.055),
        acc,
        0.013
      );
      const surfaceField = mixOklab(
        mixOklab(bg, fg, isStrong ? 0.12 : 0.09),
        acc,
        0.014
      );
      const surfaceFieldHover = mixOklab(
        mixOklab(bg, fg, isStrong ? 0.16 : 0.125),
        acc,
        0.018
      );
      surfaceCardCss = oklabToOklchCss(surfaceCard);
      surfaceSubcardCss = oklabToOklchCss(surfaceSubcard);
      surfaceFieldCss = oklabToOklchCss(surfaceField);
      surfaceFieldHoverCss = oklabToOklchCss(surfaceFieldHover);
    }

    const surfacePillCss = surfaceFieldCss;
    const surfacePillHoverCss = surfaceFieldHoverCss;
    const popover = mixOklab(mixOklab(bg, fg, 0.062), acc, 0.014);
    const surfaceAccent = mixOklab(bg, acc, isStrong ? 0.22 : 0.16);
    const sidebarAccent = mixOklab(sidebar, acc, isStrong ? 0.22 : 0.16);

    const accentInkCss = acc.L > 0.64 ? darkInkHex : whiteInkHex;

    const sidebarFg = mixOklab(fg, bg, isStrong ? 0.03 : 0.08);
    const secondaryFg = mixOklab(fg, bg, isStrong ? 0.02 : 0.06);
    const mutedFg = mixOklab(fg, bg, isStrong ? 0.20 : 0.30);
    const accentFg = mixOklab(fg, acc, 0.05);

    const borderTint = mixOklab(fg, acc, 0.08);
    const borderAlpha = isStrong ? 10 : 5;
    const inputAlpha = isStrong ? 12 : 7;
    const sidebarBorderAlpha = isStrong ? 10 : 6;
    const surfaceBorderCss = isMonoBlack
      ? isStrong
        ? "rgba(255, 255, 255, 0.10)"
        : "rgba(255, 255, 255, 0.05)"
      : oklabToOklchCss(borderTint, borderAlpha);

    const foregroundCss =
      rawFg.L >= 0.6 ? rawFgHex : DEFAULT_CUSTOM_FG_HEX;
    const isAuroraPalette =
      rawBgHex === "#07090A" &&
      rawFgHex === "#F2F5F3" &&
      rawAccHex === "#B8F36B";
    const mutedFgCss =
      isDefaultPalette && !isStrong
        ? "#9EA4B0"
        : isAuroraPalette && !isStrong
          ? "#8A948F"
          : oklabToOklchCss(mutedFg);
    const accentCss = rawAccHex;
    const [glow1Css, glow2Css, glow3Css] = resolveGlowTriplet(true);

    return {
      "--bg": backgroundCss,
      "--accent": accentCss,
      "--accent-ink": accentInkCss,
      "--glow-1": glow1Css,
      "--glow-2": glow2Css,
      "--glow-3": glow3Css,
      "--surface-card": surfaceCardCss,
      "--surface-subcard": surfaceSubcardCss,
      "--surface-field": surfaceFieldCss,
      "--surface-field-hover": surfaceFieldHoverCss,
      "--surface-pill": surfacePillCss,
      "--surface-pill-hover": surfacePillHoverCss,
      "--surface-border": surfaceBorderCss,
      "--background": backgroundCss,
      "--foreground": foregroundCss,
      "--sidebar": oklabToOklchCss(sidebar),
      "--sidebar-foreground": oklabToOklchCss(sidebarFg),
      "--card": surfaceCardCss,
      "--card-foreground": foregroundCss,
      "--popover": oklabToOklchCss(popover),
      "--popover-foreground": foregroundCss,
      "--secondary": surfacePillCss,
      "--secondary-foreground": oklabToOklchCss(secondaryFg),
      "--muted": surfaceFieldCss,
      "--muted-foreground": mutedFgCss,
      "--surface-accent": oklabToOklchCss(surfaceAccent),
      "--accent-foreground": oklabToOklchCss(accentFg),
      "--sidebar-accent": oklabToOklchCss(sidebarAccent),
      "--sidebar-accent-foreground": oklabToOklchCss(accentFg),
      "--border": surfaceBorderCss,
      "--input": oklabToOklchCss(borderTint, inputAlpha),
      "--sidebar-border": oklabToOklchCss(borderTint, sidebarBorderAlpha),
      "--primary": accentCss,
      "--primary-foreground": accentInkCss,
      "--glow": glow2Css,
      "--ring": accentCss,
      "--sidebar-primary": accentCss,
      "--sidebar-primary-foreground": accentInkCss,
      "--sidebar-ring": accentCss,
      "--chart-1": accentCss,
    };
  }

  // Light Mode: honor custom light background if provided, otherwise use crisp pure #FFFFFF surfaces
  const lightBaseHex = "#FFFFFF";
  const lightBaseBg = hexToOklab(lightBaseHex);
  const lightInkLab = hexToOklab("#0B0E14");
  const isNearWhiteAccent = rawAcc.L > 0.94;
  const lightAccentCss = isNearWhiteAccent ? "#18181B" : rawAccHex;
  const acc: Oklab = isNearWhiteAccent ? hexToOklab("#18181B") : rawAcc;

  const hasCustomLightBg = rawBg.L >= 0.62;
  const hasCustomDarkFg = rawFg.L <= 0.45;

  const bg: Oklab = hasCustomLightBg ? rawBg : lightBaseBg;
  const fg: Oklab = hasCustomDarkFg ? rawFg : lightInkLab;

  const sidebar = mixOklab(bg, fg, isStrong ? 0.05 : 0.025);
  const card = mixOklab(bg, pureWhiteLab, 0.65);
  const popover = mixOklab(bg, pureWhiteLab, 0.75);
  const muted = mixOklab(bg, fg, isStrong ? 0.08 : 0.045);
  const surfaceAccent = mixOklab(bg, acc, isStrong ? 0.14 : 0.1);
  const sidebarAccent = mixOklab(sidebar, acc, isStrong ? 0.16 : 0.11);

  const accentInkCss = acc.L > 0.64 ? darkInkHex : whiteInkHex;

  const sidebarFg = mixOklab(fg, bg, isStrong ? 0.03 : 0.06);
  const secondaryFg = mixOklab(fg, bg, isStrong ? 0.02 : 0.05);
  const mutedFg = mixOklab(fg, bg, isStrong ? 0.24 : 0.38);
  const accentFg = mixOklab(fg, acc, 0.06);

  const borderTint = mixOklab(fg, acc, 0.06);
  const borderAlpha = isStrong ? 22 : 9;
  const inputAlpha = isStrong ? 28 : 12;
  const sidebarBorderAlpha = isStrong ? 20 : 8;

  const backgroundCss = hasCustomLightBg ? rawBgHex : lightBaseHex;
  const foregroundCss = hasCustomDarkFg ? rawFgHex : "#0B0E14";
  const mutedFgCss =
    !hasCustomDarkFg && !isStrong ? "#525B6B" : oklabToOklchCss(mutedFg);
  const cardCss = hasCustomLightBg ? oklabToOklchCss(card) : "#FFFFFF";
  const popoverCss = hasCustomLightBg ? oklabToOklchCss(popover) : "#FFFFFF";
  const sidebarCss =
    !hasCustomLightBg && !isStrong ? "#FAFAFC" : oklabToOklchCss(sidebar);
  const sidebarFgCss =
    !hasCustomDarkFg && !isStrong ? "#0B0E14" : oklabToOklchCss(sidebarFg);
  const surfaceCardCss = cardCss;
  const surfaceFieldCss = !hasCustomLightBg
    ? oklabToOklchCss(
        mixOklab(hexToOklab("#F1F3F6"), acc, isNearWhiteAccent ? 0 : 0.035)
      )
    : oklabToOklchCss(
        mixOklab(
          mixOklab(bg, fg, isStrong ? 0.08 : 0.055),
          acc,
          isNearWhiteAccent ? 0 : 0.035
        )
      );
  const surfaceFieldHoverCss = !hasCustomLightBg
    ? oklabToOklchCss(
        mixOklab(hexToOklab("#E8EBF0"), acc, isNearWhiteAccent ? 0 : 0.045)
      )
    : oklabToOklchCss(
        mixOklab(
          mixOklab(bg, fg, isStrong ? 0.115 : 0.085),
          acc,
          isNearWhiteAccent ? 0 : 0.045
        )
      );
  const surfacePillCss = !hasCustomLightBg
    ? oklabToOklchCss(
        mixOklab(hexToOklab("#F1F3F6"), acc, isNearWhiteAccent ? 0 : 0.035)
      )
    : oklabToOklchCss(
        mixOklab(
          mixOklab(bg, fg, isStrong ? 0.08 : 0.055),
          acc,
          isNearWhiteAccent ? 0 : 0.035
        )
      );
  const surfacePillHoverCss = !hasCustomLightBg
    ? oklabToOklchCss(
        mixOklab(hexToOklab("#E5E8EE"), acc, isNearWhiteAccent ? 0 : 0.05)
      )
    : oklabToOklchCss(
        mixOklab(
          mixOklab(bg, fg, isStrong ? 0.12 : 0.09),
          acc,
          isNearWhiteAccent ? 0 : 0.05
        )
      );
  const secondaryCss = surfacePillCss;
  const secondaryFgCss =
    !hasCustomDarkFg && !isStrong ? "#141821" : oklabToOklchCss(secondaryFg);
  const mutedCss =
    !hasCustomLightBg && !isStrong ? surfacePillCss : oklabToOklchCss(muted);
  const borderCss =
    !hasCustomLightBg && !hasCustomDarkFg && !isStrong
      ? "rgba(15, 23, 42, 0.09)"
      : oklabToOklchCss(borderTint, borderAlpha);
  const inputCss =
    !hasCustomLightBg && !hasCustomDarkFg && !isStrong
      ? "rgba(15, 23, 42, 0.12)"
      : oklabToOklchCss(borderTint, inputAlpha);
  const sidebarBorderCss =
    !hasCustomLightBg && !hasCustomDarkFg && !isStrong
      ? "rgba(15, 23, 42, 0.08)"
      : oklabToOklchCss(borderTint, sidebarBorderAlpha);

  const [glow1Css, glow2Css, glow3Css] = resolveGlowTriplet(false);

  return {
    "--bg": backgroundCss,
    "--accent": lightAccentCss,
    "--accent-ink": accentInkCss,
    "--glow-1": glow1Css,
    "--glow-2": glow2Css,
    "--glow-3": glow3Css,
    "--surface-card": surfaceCardCss,
    "--surface-subcard": "rgba(15, 23, 42, 0.025)",
    "--surface-field": surfaceFieldCss,
    "--surface-field-hover": surfaceFieldHoverCss,
    "--surface-pill": surfacePillCss,
    "--surface-pill-hover": surfacePillHoverCss,
    "--surface-border": borderCss,
    "--background": backgroundCss,
    "--foreground": foregroundCss,
    "--sidebar": sidebarCss,
    "--sidebar-foreground": sidebarFgCss,
    "--card": cardCss,
    "--card-foreground": foregroundCss,
    "--popover": popoverCss,
    "--popover-foreground": foregroundCss,
    "--secondary": secondaryCss,
    "--secondary-foreground": secondaryFgCss,
    "--muted": mutedCss,
    "--muted-foreground": mutedFgCss,
    "--surface-accent": oklabToOklchCss(surfaceAccent),
    "--accent-foreground": oklabToOklchCss(accentFg),
    "--sidebar-accent": oklabToOklchCss(sidebarAccent),
    "--sidebar-accent-foreground": oklabToOklchCss(accentFg),
    "--border": borderCss,
    "--input": inputCss,
    "--sidebar-border": sidebarBorderCss,
    "--primary": lightAccentCss,
    "--primary-foreground": accentInkCss,
    "--glow": glow2Css,
    "--ring": lightAccentCss,
    "--sidebar-primary": lightAccentCss,
    "--sidebar-primary-foreground": accentInkCss,
    "--sidebar-ring": lightAccentCss,
    "--chart-1": lightAccentCss,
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
    darkPreset: "mono",
    customBgHex: DEFAULT_CUSTOM_BG_HEX,
    customFgHex: DEFAULT_CUSTOM_FG_HEX,
    customAccentHex: theme.swatchHex,
    accentColor: theme.id,
  });
}
