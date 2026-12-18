/* eslint-disable @next/next/no-img-element */
"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

export type DoodleAvatarPreset = {
  id: string;
  label: string;
  bg: string;
  imageSrc: string;
};

export type CoverBannerPreset = {
  id: string;
  label: string;
  subtitle: string;
  imageSrc: string;
};

export const DEFAULT_AVATAR_PRESET = "doodle-explorer";
export const DEFAULT_COVER_PRESET = "alpine-mountains";

export const DOODLE_AVATARS: readonly DoodleAvatarPreset[] = [
  {
    id: "doodle-explorer",
    label: "Explorer",
    bg: "#DCEEFF",
    imageSrc: "/profile-media/avatars/doodle-explorer.jpg",
  },
  {
    id: "doodle-coder",
    label: "Coder",
    bg: "#D8F5E5",
    imageSrc: "/profile-media/avatars/doodle-coder.jpg",
  },
  {
    id: "doodle-designer",
    label: "Designer",
    bg: "#EAE4FF",
    imageSrc: "/profile-media/avatars/doodle-designer.jpg",
  },
  {
    id: "doodle-astronaut",
    label: "Astronaut",
    bg: "#DFE6FF",
    imageSrc: "/profile-media/avatars/doodle-astronaut.jpg",
  },
  {
    id: "doodle-cat",
    label: "Studio Cat",
    bg: "#FFE8D6",
    imageSrc: "/profile-media/avatars/doodle-cat.jpg",
  },
  {
    id: "doodle-fox",
    label: "Clever Fox",
    bg: "#FEF0C7",
    imageSrc: "/profile-media/avatars/doodle-fox.jpg",
  },
  {
    id: "doodle-bot",
    label: "Pilot Bot",
    bg: "#E2E8F0",
    imageSrc: "/profile-media/avatars/doodle-bot.jpg",
  },
  {
    id: "doodle-minimal",
    label: "Zen",
    bg: "#FFE4E9",
    imageSrc: "/profile-media/avatars/doodle-minimal.jpg",
  },
  {
    id: "doodle-sophia",
    label: "Sophia",
    bg: "#FCE7F3",
    imageSrc: "/profile-media/avatars/doodle-sophia.png",
  },
  {
    id: "doodle-maya",
    label: "Maya",
    bg: "#EDE9FE",
    imageSrc: "/profile-media/avatars/doodle-maya.png",
  },
  {
    id: "doodle-priya",
    label: "Priya",
    bg: "#FFEDD5",
    imageSrc: "/profile-media/avatars/doodle-priya.png",
  },
  {
    id: "doodle-elena",
    label: "Elena",
    bg: "#DCFCE7",
    imageSrc: "/profile-media/avatars/doodle-elena.png",
  },
] as const;

export const COVER_PRESETS: readonly CoverBannerPreset[] = [
  {
    id: "alpine-mountains",
    label: "Alpine Peaks",
    subtitle: "Snow-dusted mountain panorama",
    imageSrc: "/profile-media/covers/alpine-mountains.jpg",
  },
  {
    id: "aurora-ridge",
    label: "Northern Aurora",
    subtitle: "Emerald & violet polar glow",
    imageSrc: "/profile-media/covers/aurora-ridge.jpg",
  },
  {
    id: "golden-horizon",
    label: "Golden Dusk",
    subtitle: "Warm sunset mountain ridges",
    imageSrc: "/profile-media/covers/golden-horizon.jpg",
  },
  {
    id: "sakura-twilight",
    label: "Kyoto Twilight",
    subtitle: "Cherry blossom & indigo dusk",
    imageSrc: "/profile-media/covers/sakura-twilight.jpg",
  },
  {
    id: "desert-dunes",
    label: "Sahara Minimal",
    subtitle: "Sculpted golden sand dunes",
    imageSrc: "/profile-media/covers/desert-dunes.jpg",
  },
] as const;

const AVATAR_SIZE_CLASSES: Record<"xs" | "sm" | "md" | "lg" | "xl", string> = {
  xs: "size-8",
  sm: "size-10",
  md: "size-12",
  lg: "size-16",
  xl: "size-24",
};

function resolveAvatarPreset(presetId?: string): DoodleAvatarPreset {
  return (
    DOODLE_AVATARS.find((item) => item.id === presetId) ?? DOODLE_AVATARS[0]
  );
}

function resolveCoverPreset(presetId?: string): CoverBannerPreset {
  return COVER_PRESETS.find((item) => item.id === presetId) ?? COVER_PRESETS[0];
}

function sanitizeMediaSrc(rawUrl?: string): string {
  const trimmed = rawUrl?.trim() ?? "";
  if (!trimmed) return "";
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("data:image/jpeg;") ||
    lower.startsWith("data:image/png;") ||
    lower.startsWith("data:image/webp;") ||
    lower.startsWith("data:image/gif;")
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return "";
  }
  return "";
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
  const trimmedUrl = sanitizeMediaSrc(avatarUrl);
  const preset = resolveAvatarPreset(avatarPreset);
  const src = trimmedUrl || preset.imageSrc;
  const alt = name?.trim()
    ? `${name.trim()} avatar`
    : `${preset.label} profile avatar`;

  return (
    <div
      data-slot="profile-avatar"
      style={!trimmedUrl ? { backgroundColor: preset.bg } : undefined}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full select-none",
        AVATAR_SIZE_CLASSES[size],
        className
      )}
    >
      <img
        src={src}
        alt={alt}
        draggable={false}
        className="size-full object-cover object-center"
      />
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
  const trimmedUrl = sanitizeMediaSrc(coverUrl);
  const preset = resolveCoverPreset(coverPreset);
  const src = trimmedUrl || preset.imageSrc;

  return (
    <div
      data-slot="profile-cover-banner"
      className={cn(
        "relative overflow-hidden bg-slate-900 select-none",
        className
      )}
    >
      <img
        src={src}
        alt={trimmedUrl ? "Profile cover banner" : `${preset.label} cover banner`}
        draggable={false}
        className="size-full object-cover object-center"
      />
    </div>
  );
}

const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024;

export function compressImageToDataUrl(
  file: File,
  maxWidth: number,
  maxHeight: number,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("Please select a valid image file (PNG, JPG, or WEBP)."));
      return;
    }
    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      reject(new Error("Image exceeds the 10 MB upload limit. Please choose a smaller image."));
      return;
    }

    const clampedQuality = Math.min(1, Math.max(0.1, quality));
    const safeMaxWidth = Math.max(1, Math.round(maxWidth));
    const safeMaxHeight = Math.max(1, Math.round(maxHeight));

    const decodeAndCompress = (sourceUrl: string, revokeAfter?: () => void) => {
      const image = new Image();

      image.onerror = () => {
        revokeAfter?.();
        reject(new Error("The selected file is not a supported image."));
      };

      image.onload = () => {
        try {
          const naturalWidth = image.naturalWidth || image.width;
          const naturalHeight = image.naturalHeight || image.height;

          if (!naturalWidth || !naturalHeight) {
            reject(new Error("Image has invalid dimensions."));
            return;
          }

          const scale = Math.min(
            1,
            safeMaxWidth / naturalWidth,
            safeMaxHeight / naturalHeight
          );
          const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
          const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

          const canvas = document.createElement("canvas");
          canvas.width = targetWidth;
          canvas.height = targetHeight;

          const ctx = canvas.getContext("2d");
          if (!ctx) {
            reject(new Error("Canvas image processing is unavailable."));
            return;
          }

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(image, 0, 0, targetWidth, targetHeight);

          const jpegUrl = canvas.toDataURL("image/jpeg", clampedQuality);
          if (jpegUrl.startsWith("data:image/jpeg")) {
            resolve(jpegUrl);
            return;
          }
          const webpUrl = canvas.toDataURL("image/webp", clampedQuality);
          if (webpUrl.startsWith("data:image/")) {
            resolve(webpUrl);
            return;
          }
          reject(new Error("Failed to encode the resized image."));
        } catch {
          reject(new Error("Unable to compress the selected image."));
        } finally {
          revokeAfter?.();
        }
      };

      image.src = sourceUrl;
    };

    if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
      const objectUrl = URL.createObjectURL(file);
      decodeAndCompress(objectUrl, () => URL.revokeObjectURL(objectUrl));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      reject(new Error("Unable to read the selected image file."));
    };
    reader.onload = () => {
      const sourceDataUrl =
        typeof reader.result === "string" ? reader.result : "";
      if (!sourceDataUrl) {
        reject(new Error("Image file could not be decoded."));
        return;
      }
      decodeAndCompress(sourceDataUrl);
    };
    reader.readAsDataURL(file);
  });
}
