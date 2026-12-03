"use client";

import * as React from "react";
import { cn } from "cn";

export type ScrollRevealDirection = "up" | "down" | "left" | "right" | "scale";

export interface ScrollRevealProps {
  children: React.ReactNode;
  delay?: number;
  direction?: ScrollRevealDirection;
  once?: boolean;
  className?: string;
  duration?: number;
  threshold?: number;
}

const HIDDEN_CLASSES: Record<ScrollRevealDirection, string> = {
  up: "opacity-0 translate-y-8",
  down: "opacity-0 -translate-y-8",
  left: "opacity-0 translate-x-9",
  right: "opacity-0 -translate-x-9",
  scale: "opacity-0 scale-[0.94] translate-y-4",
};

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

/**
 * Crisp intersection-driven entrance animation while preserving a stable
 * backwards-compatible API for auth and landing sections.
 */
export function ScrollReveal({
  children,
  delay = 0,
  direction = "up",
  once = true,
  className,
  duration = 680,
  threshold = 0.08,
}: ScrollRevealProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = React.useState(false);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (
      typeof window === "undefined" ||
      prefersReducedMotion() ||
      typeof IntersectionObserver === "undefined"
    ) {
      const raf = window.requestAnimationFrame(() => setIsVisible(true));
      return () => window.cancelAnimationFrame(raf);
    }

    const safeThreshold = Math.min(Math.max(threshold, 0.01), 0.15);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsVisible(true);
            if (once) {
              observer.unobserve(el);
            }
          } else if (!once) {
            setIsVisible(false);
          }
        }
      },
      {
        threshold: safeThreshold,
        rootMargin: "0px 0px -24px 0px",
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [once, threshold]);

  return (
    <div
      ref={ref}
      className={cn(
        "transition-[opacity,transform] motion-reduce:transition-none",
        isVisible
          ? "opacity-100 translate-x-0 translate-y-0 scale-100"
          : HIDDEN_CLASSES[direction],
        className
      )}
      style={{
        transitionDuration: `${duration}ms`,
        transitionDelay: `${delay}ms`,
        transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
        willChange: isVisible ? "auto" : "transform, opacity",
      }}
    >
      {children}
    </div>
  );
}

export interface ScrollProgressBarProps {
  className?: string;
}

/**
 * Fixed top scroll progress indicator driven via GPU `scaleX(progress)` inside
 * `requestAnimationFrame` with zero React re-renders during scroll.
 */
export function ScrollProgressBar({ className }: ScrollProgressBarProps) {
  const barRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;

    let rafId = 0;

    const updateProgress = () => {
      rafId = 0;
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const next = docHeight > 0 ? clamp01(scrollTop / docHeight) : 0;
      bar.style.transform = `scaleX(${next})`;
    };

    const scheduleUpdate = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] bg-transparent",
        className
      )}
    >
      <div
        ref={barRef}
        className="h-full origin-left bg-primary"
        style={{ transform: "scaleX(0)", willChange: "transform" }}
      />
    </div>
  );
}

export type ElementScrollProgressMode = "enter-exit" | "hero" | "sticky-track";

export interface UseElementScrollProgressOptions {
  /**
   * - `enter-exit`: 0 when element top enters viewport bottom, 1 when bottom leaves top.
   * - `hero`: 0 at initial resting scroll position, 1 after scrolling past top focus zone.
   * - `sticky-track`: 0 when element top aligns with `topOffset`, 1 at end of sticky track.
   */
  mode?: ElementScrollProgressMode;
  /** Top offset in px used by `sticky-track` and `hero` modes (default: 96). */
  topOffset?: number;
  /** Optional explicit scroll distance in px for `hero` mode. */
  rangePx?: number;
  /** Keep stateful React progress synced (disable when driving DOM directly via `onProgress`). */
  trackState?: boolean;
  /** High-frequency rAF callback receiving `[0..1]` progress and reduced-motion flag. */
  onProgress?: (progress: number, reducedMotion: boolean) => void;
}

function computeElementProgress(
  el: HTMLElement,
  mode: ElementScrollProgressMode,
  topOffset: number,
  rangePx?: number
): number {
  const rect = el.getBoundingClientRect();
  const vh = window.innerHeight || 1;
  const scrollTop = window.scrollY || document.documentElement.scrollTop;

  if (mode === "hero") {
    const docTop = rect.top + scrollTop;
    // Elements above the initial fold start tilted at scrollY=0 and unwind as the user scrolls.
    if (docTop < vh * 0.95) {
      const targetRange =
        rangePx ?? Math.min(440, Math.max(240, docTop - topOffset));
      return clamp01(scrollTop / Math.max(1, targetRange));
    }

    const startY = vh * 0.95;
    const endY = Math.min(vh * 0.35, topOffset + 120);
    return clamp01((startY - rect.top) / Math.max(1, startY - endY));
  }

  if (mode === "sticky-track") {
    const travel = rect.height - (vh - topOffset);
    if (travel > 40) {
      return clamp01((topOffset - rect.top) / travel);
    }
    const fallbackTotal = vh + rect.height;
    return clamp01((vh - rect.top) / Math.max(1, fallbackTotal));
  }

  const total = vh + rect.height;
  return clamp01((vh - rect.top) / Math.max(1, total));
}

/**
 * Tracks continuous `[0..1]` scroll progress for an element via `requestAnimationFrame`.
 * Supports direct DOM mutation via `onProgress` to avoid re-renders on every scroll frame.
 */
export function useElementScrollProgress<T extends HTMLElement = HTMLElement>(
  ref: React.RefObject<T | null>,
  options: UseElementScrollProgressOptions = {}
): number {
  const {
    mode = "enter-exit",
    topOffset = 96,
    rangePx,
    trackState = true,
    onProgress,
  } = options;

  const [progress, setProgress] = React.useState(0);
  const lastStateRef = React.useRef(-1);
  const onProgressRef = React.useRef(onProgress);

  React.useEffect(() => {
    onProgressRef.current = onProgress;
  }, [onProgress]);

  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;

    let rafId = 0;

    const measure = () => {
      rafId = 0;
      const reduced = prefersReducedMotion();
      const next = computeElementProgress(el, mode, topOffset, rangePx);

      onProgressRef.current?.(next, reduced);

      if (trackState) {
        const prev = lastStateRef.current;
        if (
          prev < 0 ||
          Math.abs(next - prev) >= 0.002 ||
          ((next === 0 || next === 1) && next !== prev)
        ) {
          lastStateRef.current = next;
          setProgress(next);
        }
      }
    };

    const schedule = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });

    const mediaQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    mediaQuery?.addEventListener?.("change", schedule);

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      mediaQuery?.removeEventListener?.("change", schedule);
    };
  }, [ref, mode, topOffset, rangePx, trackState]);

  return progress;
}

export interface ScrollPerspectiveProps {
  children: React.ReactNode;
  className?: string;
  perspective?: number;
  initialRotateX?: number;
  initialScale?: number;
  initialTranslateY?: number;
  rangePx?: number;
}

/**
 * Tilts content back in 3D perspective at rest and smoothly flattens + scales
 * into crisp focus as the user scrolls down.
 */
export function ScrollPerspective({
  children,
  className,
  perspective = 1200,
  initialRotateX = 14,
  initialScale = 0.92,
  initialTranslateY = 24,
  rangePx,
}: ScrollPerspectiveProps) {
  const outerRef = React.useRef<HTMLDivElement>(null);
  const innerRef = React.useRef<HTMLDivElement>(null);

  useElementScrollProgress(outerRef, {
    mode: "hero",
    topOffset: 96,
    rangePx,
    trackState: false,
    onProgress: (rawProgress, reducedMotion) => {
      const target = innerRef.current;
      if (!target) return;

      if (reducedMotion) {
        target.style.transform = "none";
        return;
      }

      // Ease-out curve makes the final settle into flat focus feel tactile.
      const eased = 1 - Math.pow(1 - rawProgress, 2);
      const rotateX = lerp(initialRotateX, 0, eased);
      const scale = lerp(initialScale, 1, eased);
      const translateY = lerp(initialTranslateY, 0, eased);

      target.style.transform = `perspective(${perspective}px) rotateX(${rotateX.toFixed(
        3
      )}deg) scale(${scale.toFixed(4)}) translate3d(0, ${translateY.toFixed(
        2
      )}px, 0)`;
    },
  });

  return (
    <div ref={outerRef} className={cn("relative", className)}>
      <div
        ref={innerRef}
        style={{
          transform: `perspective(${perspective}px) rotateX(${initialRotateX}deg) scale(${initialScale}) translate3d(0, ${initialTranslateY}px, 0)`,
          transformOrigin: "50% 35%",
          willChange: "transform",
        }}
      >
        {children}
      </div>
    </div>
  );
}

export interface ScrollParallaxProps {
  children: React.ReactNode;
  className?: string;
  axis?: "x" | "y";
  /** Scroll progress tracking mode (default: `enter-exit`). */
  mode?: ElementScrollProgressMode;
  /** Top offset in px when using `hero` or `sticky-track` mode. */
  topOffset?: number;
  /** Optional scroll distance in px when using `hero` mode. */
  rangePx?: number;
  /** Starting pixel offset at scroll progress = 0. */
  from?: number;
  /** Ending pixel offset at scroll progress = 1. */
  to?: number;
  /** Symmetric offset shorthand used when `from`/`to` are omitted (`[-offset, offset]`). */
  offset?: number;
}

/**
 * Scrubs continuous horizontal or vertical `translate3d` proportionally as an
 * element travels across the viewport or scroll range.
 */
export function ScrollParallax({
  children,
  className,
  axis = "y",
  mode = "enter-exit",
  topOffset = 80,
  rangePx,
  from,
  to,
  offset = 44,
}: ScrollParallaxProps) {
  const outerRef = React.useRef<HTMLDivElement>(null);
  const innerRef = React.useRef<HTMLDivElement>(null);

  const startOffset = from ?? -offset;
  const endOffset = to ?? offset;

  useElementScrollProgress(outerRef, {
    mode,
    topOffset,
    rangePx,
    trackState: false,
    onProgress: (progress, reducedMotion) => {
      const target = innerRef.current;
      if (!target) return;

      if (reducedMotion) {
        target.style.transform = "none";
        return;
      }

      const delta = lerp(startOffset, endOffset, progress);
      target.style.transform =
        axis === "x"
          ? `translate3d(${delta.toFixed(2)}px, 0, 0)`
          : `translate3d(0, ${delta.toFixed(2)}px, 0)`;
    },
  });

  const initialTransform =
    axis === "x"
      ? `translate3d(${startOffset}px, 0, 0)`
      : `translate3d(0, ${startOffset}px, 0)`;

  return (
    <div ref={outerRef} className={cn("relative", className)}>
      <div
        ref={innerRef}
        style={{
          transform: initialTransform,
          willChange: "transform",
        }}
      >
        {children}
      </div>
    </div>
  );
}
