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

const HIDDEN_TRANSFORMS: Record<ScrollRevealDirection, string> = {
  up: "translate3d(0, 32px, 0) scale(0.96)",
  down: "translate3d(0, -32px, 0) scale(0.96)",
  left: "translate3d(32px, 0, 0) scale(0.96)",
  right: "translate3d(-32px, 0, 0) scale(0.96)",
  scale: "translate3d(0, 24px, 0) scale(0.96)",
};

function prefersReducedMotion(): boolean {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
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
 * Spring intersection-driven entrance animation (`opacity`, `translate3d`, `scale`)
 * that clears `willChange` after settling so nested `backdrop-filter` glass stays sharp.
 */
export function ScrollReveal({
  children,
  delay = 0,
  direction = "up",
  once = true,
  className,
  duration = 600,
  threshold = 0.15,
}: ScrollRevealProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = React.useState(false);
  const [isSettled, setIsSettled] = React.useState(false);
  const [reduced, setReduced] = React.useState(false);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (
      typeof window === "undefined" ||
      prefersReducedMotion() ||
      typeof IntersectionObserver === "undefined"
    ) {
      const raf = window.requestAnimationFrame(() => {
        setReduced(true);
        setIsVisible(true);
        setIsSettled(true);
      });
      return () => window.cancelAnimationFrame(raf);
    }

    const safeThreshold = Math.min(Math.max(threshold, 0.01), 0.25);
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
            setIsSettled(false);
          }
        }
      },
      {
        threshold: safeThreshold,
        rootMargin: "0px 0px -20px 0px",
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [once, threshold]);

  React.useEffect(() => {
    if (!isVisible || reduced || isSettled) return;
    const settleTimer = window.setTimeout(
      () => setIsSettled(true),
      duration + delay + 60
    );
    return () => window.clearTimeout(settleTimer);
  }, [delay, duration, isSettled, isVisible, reduced]);

  const style: React.CSSProperties = reduced
    ? {}
    : isSettled
      ? {
          opacity: 1,
          willChange: "auto",
        }
      : {
          opacity: isVisible ? 1 : 0,
          transform: isVisible
            ? "translate3d(0, 0, 0) scale(1)"
            : HIDDEN_TRANSFORMS[direction],
          transitionProperty: "opacity, transform",
          transitionDuration: `${duration}ms`,
          transitionDelay: `${delay}ms`,
          transitionTimingFunction: "cubic-bezier(0.22, 1.24, 0.36, 1)",
          willChange: "transform, opacity",
        };

  return (
    <div ref={ref} className={cn(className)} style={style}>
      {children}
    </div>
  );
}

export interface AnimatedCounterProps {
  value: number;
  duration?: number;
  className?: string;
  suffix?: string;
}

/**
 * Counts smoothly from `0` to `value` via `requestAnimationFrame` once visible
 * in the viewport, or displays `value` immediately under `prefers-reduced-motion`.
 */
export function AnimatedCounter({
  value,
  duration = 900,
  className,
  suffix = "",
}: AnimatedCounterProps) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const [displayValue, setDisplayValue] = React.useState(0);
  const hasAnimatedRef = React.useRef(false);

  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;

    let rafId = 0;

    const runCount = () => {
      if (hasAnimatedRef.current) return;
      hasAnimatedRef.current = true;

      if (prefersReducedMotion() || duration <= 0) {
        setDisplayValue(value);
        return;
      }

      const startTime = performance.now();
      const tick = (now: number) => {
        const elapsed = now - startTime;
        const progress = clamp01(elapsed / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplayValue(Math.round(value * eased));

        if (progress < 1) {
          rafId = window.requestAnimationFrame(tick);
        } else {
          setDisplayValue(value);
        }
      };

      rafId = window.requestAnimationFrame(tick);
    };

    if (
      prefersReducedMotion() ||
      typeof IntersectionObserver === "undefined"
    ) {
      rafId = window.requestAnimationFrame(runCount);
      return () => window.cancelAnimationFrame(rafId);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            runCount();
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.15 }
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, [duration, value]);

  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      {displayValue}
      {suffix}
    </span>
  );
}

export interface GlassSpotlightCardProps
  extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

/**
 * Translucent glass card (`rgba(255,255,255,0.05)` + `backdrop-blur-[12px]`)
 * with an rAF-throttled cursor-following radial spotlight, subtle top-left rim light,
 * and `-4px` hover lift.
 */
export function GlassSpotlightCard({
  children,
  className,
  onMouseMove,
  ...props
}: GlassSpotlightCardProps) {
  const cardRef = React.useRef<HTMLDivElement>(null);
  const rafRef = React.useRef<number>(0);
  const pointerRef = React.useRef<{ clientX: number; clientY: number } | null>(
    null
  );

  React.useEffect(() => {
    return () => {
      if (rafRef.current !== 0) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (el && !prefersReducedMotion()) {
      pointerRef.current = { clientX: e.clientX, clientY: e.clientY };
      if (rafRef.current === 0) {
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = 0;
          const target = cardRef.current;
          const pt = pointerRef.current;
          if (!target || !pt) return;
          const rect = target.getBoundingClientRect();
          const x = pt.clientX - rect.left;
          const y = pt.clientY - rect.top;
          target.style.setProperty("--spot-x", `${x.toFixed(1)}px`);
          target.style.setProperty("--spot-y", `${y.toFixed(1)}px`);
        });
      }
    }
    onMouseMove?.(e);
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      className={cn(
        "group relative overflow-hidden rounded-[16px] border border-black/[0.09] bg-white/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_42px_-20px_rgba(11,14,13,0.12)] backdrop-blur-[12px] transition-[transform,border-color,background-color,box-shadow] duration-300 ease-out hover:-translate-y-1 hover:border-black/[0.2] hover:bg-white/85 motion-reduce:hover:translate-y-0 dark:border-white/[0.10] dark:border-t-white/[0.16] dark:border-l-white/[0.14] dark:bg-white/[0.05] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_20px_48px_-20px_rgba(0,0,0,0.55)] dark:hover:border-white/[0.24] dark:hover:bg-white/[0.08]",
        className
      )}
      {...props}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover:opacity-100 motion-reduce:hidden"
        style={{
          background:
            "radial-gradient(300px circle at var(--spot-x, 50%) var(--spot-y, 50%), color-mix(in srgb, var(--glow-1, #B8F36B) 14%, transparent), color-mix(in srgb, var(--glow-2, #2DD4BF) 6%, transparent) 45%, transparent 75%)",
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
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
        className="h-full origin-left bg-[var(--accent,var(--primary))]"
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
  mode?: ElementScrollProgressMode;
  topOffset?: number;
  rangePx?: number;
  from?: number;
  to?: number;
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
