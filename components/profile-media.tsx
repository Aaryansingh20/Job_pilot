"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export type DoodleAvatarPreset = {
  id: string;
  label: string;
  bg: string;
};

export type CoverBannerPreset = {
  id: string;
  label: string;
  subtitle: string;
};

export const DEFAULT_AVATAR_PRESET = "doodle-explorer";
export const DEFAULT_COVER_PRESET = "alpine-mountains";

export const DOODLE_AVATARS: readonly DoodleAvatarPreset[] = [
  { id: "doodle-explorer", label: "Explorer", bg: "#dbeafe" },
  { id: "doodle-coder", label: "Coder", bg: "#d1fae5" },
  { id: "doodle-designer", label: "Designer", bg: "#ede9fe" },
  { id: "doodle-astronaut", label: "Astronaut", bg: "#e0e7ff" },
  { id: "doodle-cat", label: "Studio Cat", bg: "#ffedd5" },
  { id: "doodle-fox", label: "Clever Fox", bg: "#fef3c7" },
  { id: "doodle-bot", label: "Pilot Bot", bg: "#e2e8f0" },
  { id: "doodle-minimal", label: "Zen", bg: "#ffe4e6" },
] as const;

export const COVER_PRESETS: readonly CoverBannerPreset[] = [
  {
    id: "alpine-mountains",
    label: "Alpine Peaks",
    subtitle: "Crisp snow-dusted mountain range",
  },
  {
    id: "aurora-ridge",
    label: "Northern Aurora",
    subtitle: "Emerald & violet polar glow",
  },
  {
    id: "golden-horizon",
    label: "Golden Dusk",
    subtitle: "Warm sunset silhouette ridges",
  },
  {
    id: "oceanic-swell",
    label: "Deep Pacific",
    subtitle: "Layered cobalt ocean waves",
  },
  {
    id: "topographic-ink",
    label: "Topo Studio",
    subtitle: "Minimal architectural contours",
  },
  {
    id: "sakura-twilight",
    label: "Kyoto Twilight",
    subtitle: "Soft rose & indigo dusk",
  },
  {
    id: "desert-dunes",
    label: "Sahara Minimal",
    subtitle: "Sculpted terracotta sand dunes",
  },
  {
    id: "emerald-valley",
    label: "Misty Pines",
    subtitle: "Layered forest ridge",
  },
] as const;

const AVATAR_SIZE_CLASSES = {
  xs: "size-7",
  sm: "size-9",
  md: "size-12",
  lg: "size-16",
  xl: "size-24",
} as const;

const INK = "#18181b";

function getAvatarPreset(id?: string): DoodleAvatarPreset {
  return (
    DOODLE_AVATARS.find((preset) => preset.id === id) ?? DOODLE_AVATARS[0]
  );
}

function getCoverPreset(id?: string): CoverBannerPreset {
  return COVER_PRESETS.find((preset) => preset.id === id) ?? COVER_PRESETS[0];
}

function renderDoodleAvatarArtwork(id: string): React.JSX.Element {
  switch (id) {
    case "doodle-coder":
      return (
        <g
          fill="none"
          stroke={INK}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Subtle floating code marks */}
          <path d="M18 32l-4 4 4 4" strokeWidth="2.2" opacity="0.45" />
          <path d="M26 32l4 4-4 4" strokeWidth="2.2" opacity="0.45" />
          <path d="M97 26l3 3-3 3" strokeWidth="2.2" opacity="0.45" />
          <circle cx="96" cy="40" r="1.8" fill={INK} stroke="none" opacity="0.35" />

          {/* Hoodie shoulders */}
          <path
            d="M23 122c3-22 18-33 37-33s34 11 37 33"
            fill="#ffffff"
          />
          {/* Hoodie neckline & collar */}
          <path d="M44 90c5 8 27 8 32 0" fill="#a7f3d0" />
          <path d="M51 96v16" strokeWidth="2.2" />
          <path d="M69 96v14" strokeWidth="2.2" />
          <circle cx="51" cy="113" r="1.7" fill={INK} stroke="none" />
          <circle cx="69" cy="111" r="1.7" fill={INK} stroke="none" />

          {/* Neck */}
          <path d="M53 79v11c0 4 14 4 14 0V79" fill="#ffffff" />

          {/* Headphone band */}
          <path d="M31 58c0-19 13-32 29-32s29 13 29 32" strokeWidth="4.2" />
          <path
            d="M35 55c1-15 11-25 25-25s24 10 25 25"
            stroke="#6ee7b7"
            strokeWidth="2"
          />

          {/* Face */}
          <path
            d="M38 56c0-13 9-22 22-22s22 9 22 22c0 15-9 26-22 26s-22-11-22-26z"
            fill="#ffffff"
          />

          {/* Swept editorial hair */}
          <path
            d="M37 53c1-13 11-22 24-22 12 0 21 8 22 20-5-5-12-8-18-8-8 0-15 4-28 10z"
            fill={INK}
          />
          <path d="M49 34c5-4 13-5 19-2" stroke="#ffffff" strokeWidth="1.8" opacity="0.55" />

          {/* Headphone earcups */}
          <rect x="27" y="49" width="11" height="20" rx="5.5" fill="#6ee7b7" />
          <rect x="82" y="49" width="11" height="20" rx="5.5" fill="#6ee7b7" />
          <path d="M31 55v8M89 55v8" strokeWidth="2" />

          {/* Eyes, cheeks & warm smile */}
          <circle cx="51" cy="59" r="2.3" fill={INK} stroke="none" />
          <circle cx="69" cy="59" r="2.3" fill={INK} stroke="none" />
          <path d="M47 53c2-1.5 5-1.5 7 0" strokeWidth="2.1" />
          <path d="M66 53c2-1.5 5-1.5 7 0" strokeWidth="2.1" />
          <ellipse cx="46" cy="65" rx="3.4" ry="1.9" fill="#6ee7b7" stroke="none" opacity="0.65" />
          <ellipse cx="74" cy="65" rx="3.4" ry="1.9" fill="#6ee7b7" stroke="none" opacity="0.65" />
          <path d="M54 68c3.5 3.5 8.5 3.5 12 0" />
        </g>
      );

    case "doodle-designer":
      return (
        <g
          fill="none"
          stroke={INK}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Editorial sparkle & bezier accent */}
          <path
            d="M95 24l1.8 4.2 4.2 1.8-4.2 1.8-1.8 4.2-1.8-4.2-4.2-1.8 4.2-1.8z"
            fill="#ffffff"
            strokeWidth="2"
          />
          <circle cx="23" cy="36" r="2.4" fill="#c4b5fd" strokeWidth="2" />
          <path d="M18 46c4-3 8-3 12 0" strokeWidth="2" opacity="0.45" />

          {/* Turtleneck & coat shoulders */}
          <path d="M24 122c3-21 17-32 36-32s33 11 36 32" fill="#ffffff" />
          <path d="M49 82h22v15c0 3-22 3-22 0z" fill="#c4b5fd" />
          <path d="M50 88h20M50 93h20" strokeWidth="1.9" opacity="0.65" />

          {/* Hair back silhouette */}
          <path
            d="M35 55c-2 15-1 26 6 31h38c7-5 8-16 6-31"
            fill={INK}
          />

          {/* Face */}
          <path
            d="M39 56c0-13 9-21 21-21s21 8 21 21c0 14-9 25-21 25s-21-11-21-25z"
            fill="#ffffff"
          />

          {/* Tilted artist beret */}
          <path
            d="M30 43c2-14 17-22 35-20 14 2 24 10 23 20-12-4-26-5-38-3-8 1-14 3-20 3z"
            fill="#a78bfa"
          />
          <path d="M58 22c1-3 4-4 6-3" strokeWidth="2.8" />
          <path
            d="M34 44c14-5 35-5 51-1"
            stroke={INK}
            strokeWidth="3.2"
          />

          {/* Side bangs */}
          <path d="M40 46c6 2 14 0 20-4 6 4 13 5 20 3" strokeWidth="2.4" />

          {/* Stylish geometric glasses */}
          <path
            d="M41 55h15l-1.5 9.5a5 5 0 0 1-5 4.2h-2.5a5 5 0 0 1-5-4.2z"
            fill="#f5f3ff"
            fillOpacity="0.7"
          />
          <path
            d="M64 55h15l-1 9.5a5 5 0 0 1-5 4.2h-2.5a5 5 0 0 1-5-4.2z"
            fill="#f5f3ff"
            fillOpacity="0.7"
          />
          <path d="M56 58h8" />
          <circle cx="48.5" cy="61" r="2" fill={INK} stroke="none" />
          <circle cx="71.5" cy="61" r="2" fill={INK} stroke="none" />

          {/* Knowing smile */}
          <path d="M55 72c3 2.6 7 2.6 10 0" />
        </g>
      );

    case "doodle-astronaut":
      return (
        <g
          fill="none"
          stroke={INK}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Stars & tiny orbit dots */}
          <path
            d="M22 25l1.3 3.2 3.2 1.3-3.2 1.3-1.3 3.2-1.3-3.2-3.2-1.3 3.2-1.3z"
            fill="#ffffff"
            strokeWidth="1.8"
          />
          <circle cx="98" cy="28" r="2.2" fill="#ffffff" strokeWidth="1.8" />
          <circle cx="94" cy="41" r="1.4" fill={INK} stroke="none" opacity="0.4" />

          {/* Space suit shoulders */}
          <path d="M22 122c3-22 17-33 38-33s35 11 38 33" fill="#ffffff" />
          {/* Chest control badge */}
          <rect x="49" y="102" width="22" height="12" rx="3" fill="#c7d2fe" />
          <circle cx="55" cy="108" r="2" fill="#818cf8" strokeWidth="1.8" />
          <path d="M61 106h6M61 110h4" strokeWidth="2" />

          {/* Ribbed neck ring */}
          <rect x="42" y="83" width="36" height="10" rx="5" fill="#a5b4fc" />

          {/* Helmet antenna ear pods */}
          <rect x="26" y="51" width="7" height="16" rx="3.5" fill="#c7d2fe" />
          <rect x="87" y="51" width="7" height="16" rx="3.5" fill="#c7d2fe" />
          <path d="M90.5 51V39" strokeWidth="2.4" />
          <circle cx="90.5" cy="36.5" r="2.6" fill="#818cf8" />

          {/* Outer helmet dome */}
          <circle cx="60" cy="57" r="29" fill="#ffffff" />

          {/* Curved visor */}
          <rect x="38" y="40" width="44" height="32" rx="15" fill="#312e81" />

          {/* Visor reflection glint */}
          <path
            d="M46 47c3-2.5 8-3.5 13-3"
            stroke="#c7d2fe"
            strokeWidth="2.6"
            opacity="0.85"
          />
          <circle cx="44" cy="53" r="1.6" fill="#c7d2fe" stroke="none" opacity="0.85" />

          {/* Cheerful expressive face inside visor */}
          <path d="M49 58c1.5-2.5 4.5-2.5 6 0" stroke="#ffffff" strokeWidth="2.4" />
          <path d="M65 58c1.5-2.5 4.5-2.5 6 0" stroke="#ffffff" strokeWidth="2.4" />
          <path d="M56 64c2.5 2.2 5.5 2.2 8 0" stroke="#a5b4fc" strokeWidth="2.2" />
        </g>
      );

    case "doodle-cat":
      return (
        <g
          fill="none"
          stroke={INK}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Minimal studio sparkle */}
          <path
            d="M95 25l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4z"
            fill="#ffffff"
            strokeWidth="1.9"
          />

          {/* Cozy sweater shoulders */}
          <path d="M25 122c4-21 17-31 35-31s31 10 35 31" fill="#fdba74" />
          <path d="M45 92c5 8 25 8 30 0" fill="#ffffff" />

          {/* Cat ears & head */}
          <path
            d="M36 49L33 25l18 13c6-2 12-2 18 0l18-13-3 24c4 5 6 11 6 17 0 16-13 27-30 27S30 82 30 66c0-6 2-12 6-17z"
            fill="#ffffff"
          />
          {/* Inner ear accents */}
          <path d="M39 42l-1.5-10 9.5 6.8" fill="#fed7aa" strokeWidth="2.1" />
          <path d="M81 42l1.5-10-9.5 6.8" fill="#fed7aa" strokeWidth="2.1" />

          {/* Forehead tabby stripes */}
          <path d="M60 39v6M54 41l1 4M66 41l-1 4" strokeWidth="2.2" opacity="0.65" />

          {/* Round editorial glasses */}
          <circle cx="48" cy="62" r="9.5" fill="#fff7ed" fillOpacity="0.6" />
          <circle cx="72" cy="62" r="9.5" fill="#fff7ed" fillOpacity="0.6" />
          <path d="M57.5 62h5" />
          <circle cx="48" cy="62" r="2.2" fill={INK} stroke="none" />
          <circle cx="72" cy="62" r="2.2" fill={INK} stroke="none" />

          {/* Tiny nose & w mouth */}
          <path d="M57.5 70.5h5l-2.5 2.8z" fill="#fb923c" strokeWidth="2" />
          <path d="M53.5 76c2 2.5 5 2 6.5-.5 1.5 2.5 4.5 3 6.5.5" strokeWidth="2.3" />

          {/* Crisp ink whiskers */}
          <path d="M23 65l12 2M22 72l13-1M97 65l-12 2M98 72l-13-1" strokeWidth="2.2" />
        </g>
      );

    case "doodle-fox":
      return (
        <g
          fill="none"
          stroke={INK}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Minimal geometric star dots */}
          <circle cx="24" cy="30" r="2.2" fill="#ffffff" strokeWidth="1.9" />
          <circle cx="96" cy="34" r="1.8" fill={INK} stroke="none" opacity="0.35" />

          {/* Shoulders & scarf */}
          <path d="M24 122c4-20 18-30 36-30s32 10 36 30" fill="#ffffff" />
          <path d="M39 91c7 6 35 6 42 0l3 10c-10 6-38 6-48 0z" fill="#fbbf24" />
          <path d="M68 98l4 18h-10l-2-15" fill="#f59e0b" />

          {/* Fox ears */}
          <path d="M35 53L31 23l21 16" fill="#f59e0b" />
          <path d="M85 53l4-30-21 16" fill="#f59e0b" />
          <path d="M38 45l-2-13 11 8" fill="#fef3c7" strokeWidth="2" />
          <path d="M82 45l2-13-11 8" fill="#fef3c7" strokeWidth="2" />

          {/* Geometric-doodle fox head */}
          <path
            d="M32 58c0-14 12-23 28-23s28 9 28 23c0 12-12 27-28 31-16-4-28-19-28-31z"
            fill="#f59e0b"
          />

          {/* Cream cheek fur markings */}
          <path
            d="M33 61c8 2 16 7 21 15l6 13c-15-4-26-16-27-28z"
            fill="#ffffff"
          />
          <path
            d="M87 61c-8 2-16 7-21 15l-6 13c15-4 26-16 27-28z"
            fill="#ffffff"
          />

          {/* Alert eyes & petite nose */}
          <circle cx="48" cy="58" r="2.6" fill={INK} stroke="none" />
          <circle cx="72" cy="58" r="2.6" fill={INK} stroke="none" />
          <circle cx="47.2" cy="57.2" r="0.8" fill="#ffffff" stroke="none" />
          <circle cx="71.2" cy="57.2" r="0.8" fill="#ffffff" stroke="none" />
          <path d="M44 52c2.5-1.5 5.5-1.5 8 0" strokeWidth="2.1" />
          <path d="M68 52c2.5-1.5 5.5-1.5 8 0" strokeWidth="2.1" />
          <ellipse cx="60" cy="74" rx="4.2" ry="3.2" fill={INK} stroke="none" />
          <path d="M55 80c2.5 2 7.5 2 10 0" strokeWidth="2.2" />
        </g>
      );

    case "doodle-bot":
      return (
        <g
          fill="none"
          stroke={INK}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Signal waves */}
          <path d="M48 18c4-3 20-3 24 0" strokeWidth="2" opacity="0.4" />
          <circle cx="96" cy="30" r="2" fill="#ffffff" strokeWidth="1.8" />

          {/* Chassis shoulders */}
          <path d="M26 122c3-20 15-30 34-30s31 10 34 30" fill="#ffffff" />
          {/* Chest indicator pill */}
          <rect x="46" y="102" width="28" height="10" rx="5" fill="#cbd5e1" />
          <circle cx="54" cy="107" r="2.2" fill="#38bdf8" strokeWidth="1.6" />
          <circle cx="62" cy="107" r="2.2" fill="#34d399" strokeWidth="1.6" />
          <path d="M68 107h2" strokeWidth="2.2" />

          {/* Neck joint */}
          <rect x="52" y="81" width="16" height="11" rx="3" fill="#cbd5e1" />

          {/* Antenna */}
          <path d="M60 35v-10" />
          <circle cx="60" cy="22" r="4.2" fill="#38bdf8" />

          {/* Ear bolts */}
          <rect x="24" y="51" width="8" height="16" rx="4" fill="#cbd5e1" />
          <rect x="88" y="51" width="8" height="16" rx="4" fill="#cbd5e1" />

          {/* Retro-modern rounded CRT head */}
          <rect x="32" y="35" width="56" height="47" rx="16" fill="#ffffff" />
          {/* Dark display screen */}
          <rect x="40" y="43" width="40" height="31" rx="10" fill={INK} />

          {/* Happy glowing eyes & tiny smile */}
          <path d="M48 58c1.5-3.5 5.5-3.5 7 0" stroke="#7dd3fc" strokeWidth="2.8" />
          <path d="M65 58c1.5-3.5 5.5-3.5 7 0" stroke="#7dd3fc" strokeWidth="2.8" />
          <path d="M56 65c2.2 2.2 5.8 2.2 8 0" stroke="#e2e8f0" strokeWidth="2.2" />
        </g>
      );

    case "doodle-minimal":
      return (
        <g
          fill="none"
          stroke={INK}
          strokeWidth="2.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Botanical leaf sprig on the right */}
          <path d="M92 90c5-18 6-36 1-54" strokeWidth="2.1" opacity="0.7" />
          <path
            d="M95 52c6-4 11-3 13 1-5 4-10 4-13-1z"
            fill="#fda4af"
            strokeWidth="2"
          />
          <path
            d="M95 66c6-3 11-1 12 3-5 3-10 2-12-3z"
            fill="#fecdd3"
            strokeWidth="2"
          />
          <path
            d="M93 41c-5-4-6-9-2-13 4 4 5 9 2 13z"
            fill="#fecdd3"
            strokeWidth="2"
          />

          {/* Soft bun hairstyle */}
          <circle cx="56" cy="27" r="10" fill={INK} />

          {/* Boat-neck minimalist top */}
          <path d="M22 122c3-22 16-32 34-32s31 10 34 32" fill="#ffffff" />
          <path d="M40 93c8 6 24 6 32 0" strokeWidth="2.3" />

          {/* Neck */}
          <path d="M49 79v13c0 3 14 3 14 0V79" fill="#ffffff" />

          {/* Clean portrait face */}
          <path
            d="M36 56c0-13 9-22 20-22s20 9 20 22c0 14-8 25-20 25s-20-11-20-25z"
            fill="#ffffff"
          />

          {/* Parted serene hair contour */}
          <path
            d="M35 55c0-14 9-23 21-23s21 9 21 23c-6-6-13-11-21-13-8 2-15 7-21 13z"
            fill={INK}
          />

          {/* Peacefully closed smiling eyes & soft blush */}
          <path d="M44 59c2.5 2.5 6 2.5 8.5 0" strokeWidth="2.4" />
          <path d="M59.5 59c2.5 2.5 6 2.5 8.5 0" strokeWidth="2.4" />
          <ellipse cx="43" cy="65" rx="3.4" ry="2" fill="#fda4af" stroke="none" opacity="0.7" />
          <ellipse cx="69" cy="65" rx="3.4" ry="2" fill="#fda4af" stroke="none" opacity="0.7" />
          <path d="M52 69c2.5 2.2 5.5 2.2 8 0" strokeWidth="2.3" />
        </g>
      );

    case "doodle-explorer":
    default:
      return (
        <g
          fill="none"
          stroke={INK}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Subtle compass star & dashed travel arc */}
          <path
            d="M17 48a46 46 0 0 1 18-24"
            strokeWidth="2"
            strokeDasharray="3 5"
            opacity="0.45"
          />
          <path
            d="M96 22l1.8 4.4 4.4 1.8-4.4 1.8-1.8 4.4-1.8-4.4-4.4-1.8 4.4-1.8z"
            fill="#ffffff"
            strokeWidth="2"
          />

          {/* Collared field jacket */}
          <path d="M22 122c3-22 18-33 38-33s35 11 38 33" fill="#ffffff" />
          <path d="M44 90l16 14 16-14" fill="#93c5fd" />
          <path d="M60 104v18" strokeWidth="2.2" />
          {/* Tiny compass pin on lapel */}
          <circle cx="77" cy="107" r="4.5" fill="#fde68a" strokeWidth="2" />
          <path d="M75.5 108.5l3-3" strokeWidth="1.8" />

          {/* Neck */}
          <path d="M53 79v11c0 4 14 4 14 0V79" fill="#ffffff" />

          {/* Ears */}
          <circle cx="37.5" cy="60" r="4.5" fill="#ffffff" />
          <circle cx="82.5" cy="60" r="4.5" fill="#ffffff" />

          {/* Face */}
          <path
            d="M38 56c0-13 9-22 22-22s22 9 22 22c0 15-9 26-22 26s-22-11-22-26z"
            fill="#ffffff"
          />

          {/* Tousled editorial ink hair */}
          <path
            d="M36 53c0-14 10-25 25-25 13 0 22 9 22 23-5-6-11-10-18-10-8 0-16 4-29 12z"
            fill={INK}
          />
          <path d="M53 28c2-4 7-6 12-4" strokeWidth="2.8" />

          {/* Round wire-frame glasses with soft glint */}
          <circle cx="49" cy="59" r="8.5" fill="#eff6ff" fillOpacity="0.65" />
          <circle cx="71" cy="59" r="8.5" fill="#eff6ff" fillOpacity="0.65" />
          <path d="M57.5 59h5" />
          <path d="M44.5 55.5l2.5-1.5" stroke="#ffffff" strokeWidth="1.8" />
          <path d="M66.5 55.5l2.5-1.5" stroke="#ffffff" strokeWidth="1.8" />

          {/* Curious eyes & warm smile */}
          <circle cx="49" cy="59.5" r="2.2" fill={INK} stroke="none" />
          <circle cx="71" cy="59.5" r="2.2" fill={INK} stroke="none" />
          <path d="M54 71c3.5 3.2 8.5 3.2 12 0" />
        </g>
      );
  }
}

function renderCoverBannerArtwork(id: string, uid: string): React.JSX.Element {
  switch (id) {
    case "aurora-ridge":
      return (
        <svg
          viewBox="0 0 1200 360"
          preserveAspectRatio="xMidYMid slice"
          className="size-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#020617" />
              <stop offset="55%" stopColor="#0f172a" />
              <stop offset="100%" stopColor="#1e1b4b" />
            </linearGradient>
            <linearGradient id={`${uid}-aurora1`} x1="0" y1="0" x2="1" y2="0.4">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0" />
              <stop offset="28%" stopColor="#34d399" stopOpacity="0.62" />
              <stop offset="60%" stopColor="#2dd4bf" stopOpacity="0.52" />
              <stop offset="85%" stopColor="#818cf8" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#a78bfa" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={`${uid}-aurora2`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#a78bfa" stopOpacity="0" />
              <stop offset="35%" stopColor="#8b5cf6" stopOpacity="0.48" />
              <stop offset="70%" stopColor="#34d399" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={`${uid}-glow`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34d399" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#020617" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect width="1200" height="360" fill={`url(#${uid}-sky)`} />
          {/* Pinpoint stars */}
          <g fill="#f8fafc">
            <circle cx="95" cy="48" r="1.4" opacity="0.85" />
            <circle cx="210" cy="34" r="1.1" opacity="0.65" />
            <circle cx="340" cy="64" r="1.6" opacity="0.9" />
            <circle cx="480" cy="28" r="1.2" opacity="0.7" />
            <circle cx="635" cy="52" r="1.5" opacity="0.8" />
            <circle cx="770" cy="30" r="1.3" opacity="0.75" />
            <circle cx="895" cy="68" r="1.7" opacity="0.9" />
            <circle cx="1040" cy="40" r="1.2" opacity="0.7" />
            <circle cx="1135" cy="78" r="1.5" opacity="0.85" />
            <circle cx="155" cy="110" r="1" opacity="0.55" />
            <circle cx="565" cy="96" r="1.1" opacity="0.6" />
            <circle cx="980" cy="108" r="1.1" opacity="0.6" />
          </g>
          {/* Sweeping luminous aurora ribbons */}
          <path
            d="M-40 175C140 85 290 155 470 102C660 46 820 135 1010 72C1105 40 1170 55 1240 80V195C1080 148 920 205 740 164C540 120 350 218 150 185C75 172 15 190-40 210Z"
            fill={`url(#${uid}-aurora1)`}
          />
          <path
            d="M60 135C240 42 415 128 625 65C825 5 985 110 1220 45V135C1025 182 840 112 640 156C435 202 255 130 60 198Z"
            fill={`url(#${uid}-aurora2)`}
          />
          {/* Distant polar ridge */}
          <path
            d="M0 245L145 192L265 224L410 172L560 228L715 168L875 222L1035 180L1200 232V360H0Z"
            fill="#1e293b"
            opacity="0.75"
          />
          {/* Foreground jagged arctic silhouettes */}
          <path
            d="M0 290L110 230L215 268L355 205L495 274L640 215L790 278L945 208L1090 264L1200 226V360H0Z"
            fill="#090d1a"
          />
          {/* Subtle emerald fjord reflection */}
          <rect x="0" y="318" width="1200" height="42" fill={`url(#${uid}-glow)`} />
          <path
            d="M0 324Q300 315 600 326T1200 322V360H0Z"
            fill="#020617"
            opacity="0.72"
          />
        </svg>
      );

    case "golden-horizon":
      return (
        <svg
          viewBox="0 0 1200 360"
          preserveAspectRatio="xMidYMid slice"
          className="size-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#312e81" />
              <stop offset="35%" stopColor="#9d174d" />
              <stop offset="72%" stopColor="#ea580c" />
              <stop offset="100%" stopColor="#fbbf24" />
            </linearGradient>
            <radialGradient id={`${uid}-sun`} cx="68%" cy="62%" r="28%">
              <stop offset="0%" stopColor="#fef3c7" stopOpacity="0.95" />
              <stop offset="35%" stopColor="#fde68a" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="1200" height="360" fill={`url(#${uid}-sky)`} />
          <rect width="1200" height="360" fill={`url(#${uid}-sun)`} />
          <circle cx="815" cy="212" r="46" fill="#fef3c7" opacity="0.92" />
          {/* Warm dusk cloud bands */}
          <path
            d="M120 94h220c14 0 20 12 6 12H105c-12 0-8-12 15-12z"
            fill="#fda4af"
            opacity="0.28"
          />
          <path
            d="M890 112h205c12 0 18 10 4 10H876c-12 0-8-10 14-10z"
            fill="#fde68a"
            opacity="0.32"
          />
          {/* Layered sunset ridges */}
          <path
            d="M0 240L155 198L310 225L490 186L665 224L835 194L1010 222L1200 188V360H0Z"
            fill="#9a3412"
            opacity="0.58"
          />
          <path
            d="M0 268L185 222L360 258L550 212L740 262L930 224L1100 254L1200 232V360H0Z"
            fill="#581c3a"
            opacity="0.78"
          />
          <path
            d="M0 304L140 262L295 294L470 250L655 298L860 258L1055 292L1200 268V360H0Z"
            fill="#27132a"
          />
        </svg>
      );

    case "oceanic-swell":
      return (
        <svg
          viewBox="0 0 1200 360"
          preserveAspectRatio="xMidYMid slice"
          className="size-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0c4a6e" />
              <stop offset="50%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
            <linearGradient id={`${uid}-w1`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#0369a1" />
              <stop offset="100%" stopColor="#0ea5e9" />
            </linearGradient>
            <linearGradient id={`${uid}-w2`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#075985" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
            <linearGradient id={`${uid}-w3`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#1e3a8a" />
              <stop offset="100%" stopColor="#0369a1" />
            </linearGradient>
          </defs>
          <rect width="1200" height="360" fill={`url(#${uid}-bg)`} />
          {/* Soft horizon shimmer */}
          <ellipse cx="920" cy="65" rx="340" ry="95" fill="#bae6fd" opacity="0.22" />
          {/* Layered sculpted ocean swells */}
          <path
            d="M0 132C190 92 365 178 585 130C795 84 995 162 1200 112V360H0Z"
            fill={`url(#${uid}-w1)`}
          />
          <path
            d="M0 132C190 92 365 178 585 130C795 84 995 162 1200 112"
            fill="none"
            stroke="#bae6fd"
            strokeWidth="2"
            opacity="0.45"
          />
          <path
            d="M0 194C230 144 420 236 655 186C870 140 1030 218 1200 174V360H0Z"
            fill={`url(#${uid}-w2)`}
          />
          <path
            d="M0 194C230 144 420 236 655 186C870 140 1030 218 1200 174"
            fill="none"
            stroke="#7dd3fc"
            strokeWidth="2"
            opacity="0.4"
          />
          <path
            d="M0 256C215 212 455 292 710 242C925 200 1075 268 1200 234V360H0Z"
            fill={`url(#${uid}-w3)`}
          />
          <path
            d="M0 308C260 274 510 338 785 296C985 266 1105 316 1200 294V360H0Z"
            fill="#0f172a"
            opacity="0.82"
          />
        </svg>
      );

    case "topographic-ink":
      return (
        <svg
          viewBox="0 0 1200 360"
          preserveAspectRatio="xMidYMid slice"
          className="size-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#09090b" />
              <stop offset="55%" stopColor="#18181b" />
              <stop offset="100%" stopColor="#27272a" />
            </linearGradient>
          </defs>
          <rect width="1200" height="360" fill={`url(#${uid}-bg)`} />
          {/* Subtle architectural drafting grid */}
          <g stroke="#3f3f46" strokeWidth="1" opacity="0.25">
            <path d="M0 90h1200M0 180h1200M0 270h1200" />
            <path d="M200 0v360M400 0v360M600 0v360M800 0v360M1000 0v360" />
          </g>
          {/* Organic nested topographic contour rings */}
          <g fill="none" strokeLinecap="round">
            <path
              d="M-60 275C95 215 210 115 365 130C515 145 555 265 715 255C885 245 965 105 1130 118C1185 122 1220 142 1255 162"
              stroke="#52525b"
              strokeWidth="1.5"
            />
            <path
              d="M-50 230C105 165 220 75 375 92C525 108 575 218 725 208C885 198 955 62 1125 76C1180 80 1220 100 1255 120"
              stroke="#71717a"
              strokeWidth="1.6"
            />
            <path
              d="M-40 318C110 264 215 168 358 182C502 196 548 310 708 302C878 294 975 158 1138 172C1190 176 1225 195 1260 212"
              stroke="#52525b"
              strokeWidth="1.4"
            />
            {/* Left summit contours */}
            <ellipse
              cx="315"
              cy="178"
              rx="145"
              ry="72"
              transform="rotate(-11 315 178)"
              stroke="#71717a"
              strokeWidth="1.5"
              opacity="0.72"
            />
            <ellipse
              cx="312"
              cy="176"
              rx="98"
              ry="46"
              transform="rotate(-11 312 176)"
              stroke="#a1a1aa"
              strokeWidth="1.6"
              opacity="0.78"
            />
            <ellipse
              cx="310"
              cy="175"
              rx="52"
              ry="23"
              transform="rotate(-11 310 175)"
              stroke="#e4e4e7"
              strokeWidth="1.6"
              opacity="0.75"
            />
            {/* Right ridge contours */}
            <ellipse
              cx="945"
              cy="168"
              rx="178"
              ry="84"
              transform="rotate(9 945 168)"
              stroke="#71717a"
              strokeWidth="1.5"
              opacity="0.7"
            />
            <ellipse
              cx="952"
              cy="164"
              rx="118"
              ry="52"
              transform="rotate(9 952 164)"
              stroke="#a1a1aa"
              strokeWidth="1.6"
              opacity="0.78"
            />
            <ellipse
              cx="958"
              cy="160"
              rx="62"
              ry="26"
              transform="rotate(9 958 160)"
              stroke="#e4e4e7"
              strokeWidth="1.6"
              opacity="0.75"
            />
          </g>
          {/* Precision elevation crosshairs */}
          <g stroke="#d4d4d8" strokeWidth="1.5" opacity="0.65">
            <path d="M310 169v12M304 175h12" />
            <path d="M958 154v12M952 160h12" />
          </g>
        </svg>
      );

    case "sakura-twilight":
      return (
        <svg
          viewBox="0 0 1200 360"
          preserveAspectRatio="xMidYMid slice"
          className="size-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e1b4b" />
              <stop offset="42%" stopColor="#6d28d9" />
              <stop offset="76%" stopColor="#f472b6" />
              <stop offset="100%" stopColor="#fde68a" />
            </linearGradient>
            <linearGradient id={`${uid}-mist`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fbcfe8" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#312e81" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect width="1200" height="360" fill={`url(#${uid}-sky)`} />
          {/* Crescent moon & soft stars */}
          <path
            d="M952 62a24 24 0 1 0 28 32 19 19 0 1 1-28-32z"
            fill="#fef9c3"
            opacity="0.92"
          />
          <circle cx="220" cy="54" r="1.4" fill="#ffffff" opacity="0.8" />
          <circle cx="390" cy="40" r="1.2" fill="#ffffff" opacity="0.7" />
          <circle cx="710" cy="60" r="1.5" fill="#ffffff" opacity="0.75" />
          <circle cx="1080" cy="52" r="1.3" fill="#ffffff" opacity="0.8" />
          {/* Distant Fuji-inspired volcanic cone */}
          <path
            d="M440 280C525 245 585 178 625 142H675C715 178 775 245 860 280Z"
            fill="#4c1d95"
            opacity="0.72"
          />
          <path
            d="M625 142H675L704 176L680 169L664 182L650 168L635 181L621 169L598 175Z"
            fill="#fdf2f8"
            opacity="0.85"
          />
          {/* Twilight mist band */}
          <rect x="0" y="232" width="1200" height="72" fill={`url(#${uid}-mist)`} />
          {/* Layered indigo hills */}
          <path
            d="M0 264Q220 220 450 266T930 256Q1075 236 1200 258V360H0Z"
            fill="#3b0764"
            opacity="0.76"
          />
          <path
            d="M0 302Q280 266 560 304T1200 288V360H0Z"
            fill="#1e1b4b"
          />
          {/* Drifting sakura petals */}
          <g fill="#fce7f3" opacity="0.85">
            <ellipse cx="180" cy="140" rx="7" ry="3.2" transform="rotate(-24 180 140)" />
            <ellipse cx="325" cy="182" rx="5.5" ry="2.6" transform="rotate(18 325 182)" />
            <ellipse cx="495" cy="118" rx="6" ry="2.8" transform="rotate(-14 495 118)" />
            <ellipse cx="775" cy="152" rx="6.5" ry="3" transform="rotate(26 775 152)" />
            <ellipse cx="910" cy="196" rx="5.5" ry="2.5" transform="rotate(-20 910 196)" />
            <ellipse cx="1065" cy="134" rx="7" ry="3.2" transform="rotate(15 1065 134)" />
          </g>
        </svg>
      );

    case "desert-dunes":
      return (
        <svg
          viewBox="0 0 1200 360"
          preserveAspectRatio="xMidYMid slice"
          className="size-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fef3c7" />
              <stop offset="55%" stopColor="#fed7aa" />
              <stop offset="100%" stopColor="#fb923c" />
            </linearGradient>
            <linearGradient id={`${uid}-dune1`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#ea580c" />
            </linearGradient>
            <linearGradient id={`${uid}-dune2`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#c2410c" />
              <stop offset="100%" stopColor="#9a3412" />
            </linearGradient>
          </defs>
          <rect width="1200" height="360" fill={`url(#${uid}-sky)`} />
          {/* Crisp desert sun */}
          <circle cx="290" cy="108" r="42" fill="#fffbeb" opacity="0.92" />
          {/* Far sunlit dune ridge */}
          <path
            d="M0 218Q210 162 435 206T905 184Q1065 168 1200 202V360H0Z"
            fill="#fdba74"
          />
          {/* Midground sculpted S-curve dune */}
          <path
            d="M0 264C195 212 365 205 565 248C775 292 945 198 1200 236V360H0Z"
            fill={`url(#${uid}-dune1)`}
          />
          {/* Shadow face contrast */}
          <path
            d="M565 248C705 268 815 242 945 218C875 266 735 304 565 248Z"
            fill="#b45309"
            opacity="0.45"
          />
          {/* Foreground terracotta dune */}
          <path
            d="M0 302C240 250 450 322 720 278C925 244 1065 288 1200 268V360H0Z"
            fill={`url(#${uid}-dune2)`}
          />
          <path
            d="M0 332C280 296 540 352 840 314C1000 294 1110 324 1200 312V360H0Z"
            fill="#7c2d12"
            opacity="0.88"
          />
        </svg>
      );

    case "emerald-valley":
      return (
        <svg
          viewBox="0 0 1200 360"
          preserveAspectRatio="xMidYMid slice"
          className="size-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ecfdf5" />
              <stop offset="55%" stopColor="#a7f3d0" />
              <stop offset="100%" stopColor="#6ee7b7" />
            </linearGradient>
            <linearGradient id={`${uid}-fog`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ecfdf5" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#ecfdf5" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect width="1200" height="360" fill={`url(#${uid}-sky)`} />
          {/* Soft sun haze */}
          <circle cx="885" cy="96" r="56" fill="#ffffff" opacity="0.6" />
          {/* Distant sage mountain ridge */}
          <path
            d="M0 212L175 154L360 198L560 142L755 194L955 148L1115 186L1200 168V360H0Z"
            fill="#34d399"
            opacity="0.65"
          />
          <rect x="0" y="180" width="1200" height="65" fill={`url(#${uid}-fog)`} />
          {/* Midground emerald ridge */}
          <path
            d="M0 248L150 202L325 240L520 186L705 244L900 196L1080 236L1200 210V360H0Z"
            fill="#059669"
            opacity="0.82"
          />
          <rect x="0" y="226" width="1200" height="58" fill={`url(#${uid}-fog)`} />
          {/* Deep forest ridge */}
          <path
            d="M0 290Q260 244 530 286T1040 264Q1130 256 1200 272V360H0Z"
            fill="#065f46"
          />
          {/* Clean stylized evergreen pine silhouettes */}
          <g fill="#064e3b">
            <path d="M95 360L114 278L133 360Z" />
            <path d="M130 360L146 296L162 360Z" />
            <path d="M268 360L284 294L300 360Z" />
            <path d="M930 360L949 274L968 360Z" />
            <path d="M968 360L984 292L1000 360Z" />
            <path d="M1070 360L1092 268L1114 360Z" />
            <path d="M1112 360L1129 294L1146 360Z" />
            <path d="M0 322Q320 296 640 326T1200 314V360H0Z" />
          </g>
        </svg>
      );

    case "alpine-mountains":
    default:
      return (
        <svg
          viewBox="0 0 1200 360"
          preserveAspectRatio="xMidYMid slice"
          className="size-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="48%" stopColor="#60a5fa" />
              <stop offset="85%" stopColor="#bae6fd" />
              <stop offset="100%" stopColor="#e0f2fe" />
            </linearGradient>
            <linearGradient id={`${uid}-mist`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f0f9ff" stopOpacity="0" />
              <stop offset="65%" stopColor="#e0f2fe" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#f8fafc" stopOpacity="0.88" />
            </linearGradient>
            <linearGradient id={`${uid}-peak`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e3a5f" />
              <stop offset="100%" stopColor="#334155" />
            </linearGradient>
          </defs>
          <rect width="1200" height="360" fill={`url(#${uid}-sky)`} />
          {/* Crisp alpine sun & soft clouds */}
          <circle cx="960" cy="82" r="34" fill="#ffffff" opacity="0.88" />
          <circle cx="960" cy="82" r="64" fill="#ffffff" opacity="0.22" />
          <path
            d="M150 82h148c16 0 18-16 0-16-4-12-26-14-36-4-12-14-42-12-48 4-14-2-24 6-24 16H150z"
            fill="#ffffff"
            opacity="0.45"
          />
          <path
            d="M665 66h120c12 0 14-12 0-12-5-10-22-10-30-2-10-10-32-8-38 4-10-1-18 4-18 10h-34z"
            fill="#ffffff"
            opacity="0.38"
          />

          {/* Far atmospheric mountain range */}
          <path
            d="M0 240L115 174L220 212L355 148L485 206L620 140L765 204L900 156L1045 208L1145 170L1200 198V360H0Z"
            fill="#93c5fd"
            opacity="0.72"
          />

          {/* Main alpine snow-capped peaks */}
          <path
            d="M0 288L145 190L265 248L420 132L570 244L725 124L885 242L1035 162L1200 250V360H0Z"
            fill={`url(#${uid}-peak)`}
          />

          {/* Sunlit snow facets on main peaks */}
          <path
            d="M145 190L192 222L166 218L152 232L134 216L114 228Z"
            fill="#f8fafc"
            opacity="0.92"
          />
          <path
            d="M420 132L494 196L458 188L438 208L416 184L388 204L366 188Z"
            fill="#f8fafc"
            opacity="0.95"
          />
          <path
            d="M725 124L806 196L768 186L744 210L720 184L688 206L664 188Z"
            fill="#f8fafc"
            opacity="0.96"
          />
          <path
            d="M1035 162L1104 212L1072 204L1052 220L1030 202L1002 216L982 200Z"
            fill="#f8fafc"
            opacity="0.92"
          />
          {/* Shaded blue-ice snow highlights */}
          <path
            d="M420 132L366 188L388 204L416 184Z"
            fill="#bae6fd"
            opacity="0.6"
          />
          <path
            d="M725 124L664 188L688 206L720 184Z"
            fill="#bae6fd"
            opacity="0.6"
          />

          {/* Foreground alpine ridge */}
          <path
            d="M0 318L190 252L365 304L555 242L755 308L955 256L1125 298L1200 278V360H0Z"
            fill="#1e293b"
          />

          {/* Atmospheric valley mist band */}
          <rect x="0" y="270" width="1200" height="90" fill={`url(#${uid}-mist)`} />
        </svg>
      );
  }
}

export function ProfileAvatar({
  avatarPreset,
  avatarUrl,
  name,
  size = "md",
  className,
}: {
  avatarPreset?: string;
  avatarUrl?: string;
  name?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}): React.JSX.Element {
  const trimmedUrl = avatarUrl?.trim();
  const preset = getAvatarPreset(avatarPreset);

  return (
    <div
      data-slot="profile-avatar"
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full select-none",
        AVATAR_SIZE_CLASSES[size],
        className
      )}
      style={trimmedUrl ? undefined : { backgroundColor: preset.bg }}
    >
      {trimmedUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={trimmedUrl}
          alt={name || "User avatar"}
          className="size-full object-cover"
        />
      ) : (
        <svg
          viewBox="0 0 120 120"
          className="size-full"
          role="img"
          aria-label={name ? `${name} avatar` : preset.label}
        >
          <rect width="120" height="120" fill={preset.bg} />
          {renderDoodleAvatarArtwork(preset.id)}
        </svg>
      )}
    </div>
  );
}

export function ProfileCoverBanner({
  coverPreset,
  coverUrl,
  className,
}: {
  coverPreset?: string;
  coverUrl?: string;
  className?: string;
}): React.JSX.Element {
  const uid = React.useId().replace(/:/g, "");
  const trimmedUrl = coverUrl?.trim();
  const preset = getCoverPreset(coverPreset);

  return (
    <div
      data-slot="profile-cover-banner"
      className={cn(
        "relative size-full overflow-hidden select-none",
        className
      )}
    >
      {trimmedUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={trimmedUrl}
          alt="Profile cover banner"
          className="size-full object-cover"
        />
      ) : (
        renderCoverBannerArtwork(preset.id, uid)
      )}
    </div>
  );
}

export function compressImageToDataUrl(
  file: File,
  maxWidth: number,
  maxHeight: number,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.type && !file.type.startsWith("image/")) {
      reject(new Error("Please select a valid image file."));
      return;
    }

    if (maxWidth <= 0 || maxHeight <= 0) {
      reject(new Error("Target image dimensions must be positive."));
      return;
    }

    const safeQuality = Math.min(1, Math.max(0.1, quality));
    const reader = new FileReader();

    reader.onerror = () => {
      reject(new Error("Failed to read the selected image file."));
    };

    reader.onload = () => {
      const sourceDataUrl = reader.result;
      if (typeof sourceDataUrl !== "string" || !sourceDataUrl) {
        reject(new Error("Invalid image data."));
        return;
      }

      const image = new Image();

      image.onerror = () => {
        reject(new Error("The selected file is not a valid image."));
      };

      image.onload = () => {
        const { naturalWidth, naturalHeight } = image;
        if (!naturalWidth || !naturalHeight) {
          reject(new Error("Unable to determine image dimensions."));
          return;
        }

        const scale = Math.min(
          1,
          maxWidth / naturalWidth,
          maxHeight / naturalHeight
        );
        const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
        const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

        const canvas = document.createElement("canvas");
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas 2D context is not available."));
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(image, 0, 0, targetWidth, targetHeight);

        try {
          let output = canvas.toDataURL("image/jpeg", safeQuality);
          if (!output.startsWith("data:image/jpeg")) {
            output = canvas.toDataURL("image/webp", safeQuality);
          }
          if (!output.startsWith("data:image/")) {
            reject(new Error("Failed to encode compressed image."));
            return;
          }
          resolve(output);
        } catch {
          reject(new Error("Failed to compress image."));
        }
      };

      image.src = sourceDataUrl;
    };

    reader.readAsDataURL(file);
  });
}
