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

/**
 * Spring intersection-driven entrance animation (`opacity`, `translate3d`, `scale`)
 * that disconnects its observer immediately once revealed and clears `willChange` after settling.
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
              observer.disconnect();
              break;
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
          willChange: isVisible ? "transform, opacity" : "auto",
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
 * High-craft matte surface card with an rAF-throttled cursor-following radial
 * spotlight (updating only while hovered via `pointermove`), subtle top-left
 * rim light, and `-4px` hover lift.
 */
export function GlassSpotlightCard({
  children,
  className,
  onPointerEnter,
  onPointerMove,
  onPointerLeave,
  ...props
}: GlassSpotlightCardProps) {
  const cardRef = React.useRef<HTMLDivElement>(null);
  const rafRef = React.useRef<number>(0);
  const isHoveredRef = React.useRef(false);
  const reducedMotionRef = React.useRef(false);
  const rectRef = React.useRef<{
    left: number;
    top: number;
    scrollX: number;
    scrollY: number;
  } | null>(null);
  const pointerRef = React.useRef<{ clientX: number; clientY: number } | null>(
    null
  );
  const lastSpotRef = React.useRef<{ x: number; y: number } | null>(null);

  React.useEffect(() => {
    return () => {
      if (rafRef.current !== 0) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") {
      reducedMotionRef.current = prefersReducedMotion();
      isHoveredRef.current = !reducedMotionRef.current;
      const el = cardRef.current;
      if (el && isHoveredRef.current) {
        const rect = el.getBoundingClientRect();
        rectRef.current = {
          left: rect.left,
          top: rect.top,
          scrollX: window.scrollX || 0,
          scrollY: window.scrollY || 0,
        };
      }
    }
    onPointerEnter?.(e);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    isHoveredRef.current = false;
    rectRef.current = null;
    pointerRef.current = null;
    lastSpotRef.current = null;
    if (rafRef.current !== 0) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    onPointerLeave?.(e);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (
      e.pointerType === "mouse" &&
      isHoveredRef.current &&
      !reducedMotionRef.current &&
      cardRef.current
    ) {
      pointerRef.current = { clientX: e.clientX, clientY: e.clientY };
      if (rafRef.current === 0) {
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = 0;
          const target = cardRef.current;
          const pt = pointerRef.current;
          if (!target || !pt || !isHoveredRef.current) return;

          let cached = rectRef.current;
          if (!cached) {
            const rect = target.getBoundingClientRect();
            cached = {
              left: rect.left,
              top: rect.top,
              scrollX: window.scrollX || 0,
              scrollY: window.scrollY || 0,
            };
            rectRef.current = cached;
          }

          const x =
            pt.clientX -
            (cached.left - ((window.scrollX || 0) - cached.scrollX));
          const y =
            pt.clientY -
            (cached.top - ((window.scrollY || 0) - cached.scrollY));
          const prev = lastSpotRef.current;
          if (prev && Math.abs(prev.x - x) < 1 && Math.abs(prev.y - y) < 1) {
            return;
          }

          lastSpotRef.current = { x, y };
          target.style.setProperty("--spot-x", `${x.toFixed(1)}px`);
          target.style.setProperty("--spot-y", `${y.toFixed(1)}px`);
        });
      }
    }
    onPointerMove?.(e);
  };

  return (
    <div
      ref={cardRef}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn(
        "group relative overflow-hidden rounded-[16px] border border-black/[0.09] bg-white/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_42px_-20px_rgba(11,14,13,0.12)] transition-[transform,border-color,background-color,box-shadow] duration-300 ease-out hover:-translate-y-1 hover:border-black/[0.2] hover:bg-white motion-reduce:hover:translate-y-0 dark:border-white/[0.10] dark:border-t-white/[0.16] dark:border-l-white/[0.14] dark:bg-[#12141c]/95 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_20px_48px_-20px_rgba(0,0,0,0.55)] dark:hover:border-white/[0.24] dark:hover:bg-[#171a24]",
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
 * `requestAnimationFrame` with cached document height (zero layout reads during scroll).
 */
export function ScrollProgressBar({ className }: ScrollProgressBarProps) {
  const barRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const bar = barRef.current;
    if (!bar || typeof window === "undefined") return;

    let rafId = 0;
    let maxScroll = 0;

    const measureMaxScroll = () => {
      maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
    };

    const updateProgress = () => {
      rafId = 0;
      const scrollTop = window.scrollY || 0;
      const next = maxScroll > 0 ? clamp01(scrollTop / maxScroll) : 0;
      bar.style.transform = `scaleX(${next})`;
    };

    const scheduleUpdate = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(updateProgress);
    };

    const handleResize = () => {
      measureMaxScroll();
      scheduleUpdate();
    };

    measureMaxScroll();
    updateProgress();

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", handleResize, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(document.documentElement);
    }

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", handleResize);
      resizeObserver?.disconnect();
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

/**
 * Backward-compatible no-layout-thrash hook returning settled progress (`1`)
 * without attaching per-frame scroll listeners or reading `getBoundingClientRect()`.
 */
export function useElementScrollProgress<T extends HTMLElement = HTMLElement>(
  ref: React.RefObject<T | null>,
  options: UseElementScrollProgressOptions = {}
): number {
  const onProgressRef = React.useRef(options.onProgress);

  React.useEffect(() => {
    onProgressRef.current = options.onProgress;
  }, [options.onProgress]);

  React.useEffect(() => {
    if (!ref.current || typeof window === "undefined") return;
    onProgressRef.current?.(1, true);
  }, [ref]);

  return 1;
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
 * Backward-compatible pass-through wrapper (eliminates per-scroll layout reads
 * and continuous 3D transform repaints).
 */
export function ScrollPerspective({
  children,
  className,
}: ScrollPerspectiveProps) {
  return <div className={cn("relative", className)}>{children}</div>;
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
 * Backward-compatible pass-through wrapper (eliminates per-scroll
 * `getBoundingClientRect()` layout thrashing).
 */
export function ScrollParallax({
  children,
  className,
}: ScrollParallaxProps) {
  return <div className={cn("relative", className)}>{children}</div>;
}
