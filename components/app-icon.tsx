/* eslint-disable @next/next/no-img-element */
import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Colorful 3D image icons (Microsoft Fluent Emoji, MIT license) served from
 * /public/icons/3d. Use these instead of line-art library icons.
 */
export const APP_ICON_NAMES = [
  "robot", "sparkles", "briefcase", "resume", "user", "users", "applied",
  "history", "settings", "scanner", "search", "salary", "interview", "theme",
  "location", "email", "phone", "globe", "star", "rocket", "target",
  "education", "skills", "languages", "certificate", "projects", "link",
  "upload", "calendar", "chart", "check", "warning", "idea", "trophy", "lock",
  "key", "bell", "trash", "edit", "copy", "save", "refresh", "home", "company",
  "money", "clock", "fire", "heart", "chat", "brain", "laptop", "books",
  "memo", "pin", "party", "logout", "moon", "sun", "eye", "plus", "close",
  "filter", "shield", "tag", "send", "map", "lightning", "puzzle", "crystal",
  "gem", "clipboard", "chart-up", "page", "bookmark", "notebook", "wand",
  "compass", "info", "question", "mag", "package", "keyboard", "seedling",
  "flag", "school", "megaphone", "dna", "satellite", "trend", "folder-open",
] as const;

export type AppIconName = (typeof APP_ICON_NAMES)[number];

export type AppIconProps = {
  name: AppIconName;
  /** Pixel size (square). Defaults to 18. */
  size?: number;
  className?: string;
  /** Accessible label. When omitted the icon is decorative. */
  label?: string;
};

export function AppIcon({ name, size = 18, className, label }: AppIconProps) {
  return (
    <img
      src={`/icons/3d/${name}.png`}
      width={size}
      height={size}
      alt={label ?? ""}
      aria-hidden={label ? undefined : true}
      draggable={false}
      loading="lazy"
      decoding="async"
      className={cn(
        "inline-block shrink-0 select-none object-contain",
        className
      )}
      style={{ width: size, height: size }}
    />
  );
}
