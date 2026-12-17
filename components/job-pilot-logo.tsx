import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Job Pilot brand mark: a rounded tile with a paper-plane "pilot" pointing
 * up and to the right, plus a small accent dot. Colors come from CSS vars so
 * the mark adopts the active theme: `--jp-mark-bg` / `--jp-mark-fg`, or the
 * landing button tokens, or the app primary tokens.
 */
export function JobPilotMark({
  size = 32,
  className,
  style,
}: {
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[28%] bg-[var(--jp-mark-bg,var(--landing-btn,var(--primary,#17150F)))] text-[var(--jp-mark-fg,var(--landing-btn-ink,var(--primary-foreground,#FFFFFF)))] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]",
        className
      )}
      style={{ width: size, height: size, ...style }}
    >
      <svg viewBox="0 0 32 32" width={size} height={size} className="block">
        <path d="M5.4 15.9 L26.6 5.4 L21.2 26.6 L15.9 18.6 Z" fill="currentColor" />
        <path
          d="M15.9 18.6 L26.6 5.4 L21.2 26.6 Z"
          fill="currentColor"
          opacity="0.62"
        />
        <circle cx="7.4" cy="23.8" r="1.7" fill="#A3E635" />
      </svg>
    </span>
  );
}

export function JobPilotLogo({
  size = 32,
  className,
  wordClassName,
  showSup = false,
}: {
  size?: number;
  className?: string;
  wordClassName?: string;
  showSup?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <JobPilotMark size={size} />
      <span
        className={cn(
          "font-heading font-semibold tracking-tight",
          wordClassName
        )}
      >
        Job Pilot
        {showSup && (
          <sup className="ml-0.5 text-[10px] font-semibold opacity-60">
            °
          </sup>
        )}
      </span>
    </span>
  );
}
