"use client";

import * as React from "react";
import { cn } from "cn";

export type ScrollRevealDirection = "up" | "down" | "left" | "right" | "scale" | "pop";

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
  up: "translate3d(0, 28px, 0)",
  down: "translate3d(0, -28px, 0)",
  left: "translate3d(32px, 0, 0)",
  right: "translate3d(-32px, 0, 0)",
  scale: "translate3d(0, 16px, 0) scale(0.96)",
  pop: "translate3d(0, 22px, 0) scale(0.84)",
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
 * Lightweight IntersectionObserver entrance animation using only opacity
 * and transform (no blur filters). Disconnects once revealed.
 */
export function ScrollReveal({
  children,
  delay = 0,
  direction = "up",
  once = true,
  className,
  duration = 560,
  threshold = 0.1,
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

    const safeThreshold = Math.min(Math.max(threshold, 0.01), 0.3);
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
      { threshold: safeThreshold, rootMargin: "0px 0px -6% 0px" }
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
      ? { opacity: 1, willChange: "auto" }
      : {
          opacity: isVisible ? 1 : 0,
          transform: isVisible
            ? "translate3d(0, 0, 0) scale(1)"
            : HIDDEN_TRANSFORMS[direction],
          transitionProperty: "opacity, transform",
          transitionDuration: `${duration}ms`,
          transitionDelay: `${delay}ms`,
          transitionTimingFunction:
            direction === "pop"
              ? "cubic-bezier(0.34, 1.48, 0.64, 1)"
              : "cubic-bezier(0.22, 1, 0.36, 1)",
          willChange: isVisible ? "transform, opacity" : "auto",
        };

  return (
    <div ref={ref} className={cn(className)} style={style}>
      {children}
    </div>
  );
}

export interface AnimatedBarProps {
  value: number;
  delay?: number;
  className?: string;
  barClassName?: string;
}

/** Progress bar that fills from 0 to `value`% when it scrolls into view. */
export function AnimatedBar({
  value,
  delay = 0,
  className,
  barClassName,
}: AnimatedBarProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [visible, setVisible] = React.useState(false);
  const [reduced, setReduced] = React.useState(false);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (
      prefersReducedMotion() ||
      typeof IntersectionObserver === "undefined"
    ) {
      const raf = window.requestAnimationFrame(() => {
        setReduced(true);
        setVisible(true);
      });
      return () => window.cancelAnimationFrame(raf);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.3 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const style: React.CSSProperties = {
    width: visible ? `${Math.min(100, Math.max(0, value))}%` : "0%",
    transition: reduced
      ? "none"
      : "width 900ms cubic-bezier(0.22, 1, 0.36, 1)",
    transitionDelay: reduced ? "0ms" : `${delay}ms`,
  };

  return (
    <div
      ref={ref}
      className={cn(
        "h-2 w-full overflow-hidden rounded-full bg-[var(--landing-tint-strong)]",
        className
      )}
    >
      <div
        className={cn(
          "h-full rounded-full bg-[var(--accent,var(--primary))]",
          barClassName
        )}
        style={style}
      />
    </div>
  );
}

export interface AnimatedCounterProps {
  value: number;
  duration?: number;
  className?: string;
  suffix?: string;
  prefix?: string;
}

/** Counts smoothly from 0 to `value` once visible in the viewport. */
export function AnimatedCounter({
  value,
  duration = 900,
  className,
  suffix = "",
  prefix = "",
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
        const progress = clamp01((now - startTime) / duration);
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
      { threshold: 0.3 }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, [duration, value]);

  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      {prefix}
      {displayValue.toLocaleString("en-US")}
      {suffix}
    </span>
  );
}

export interface GlassSpotlightCardProps
  extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  innerClassName?: string;
}

/**
 * Crisp card surface with a subtle cursor spotlight and hover lift.
 * No backdrop blur filters, so scrolling stays smooth.
 */
export function GlassSpotlightCard({
  children,
  className,
  innerClassName,
  onPointerMove,
  onPointerLeave,
  ...props
}: GlassSpotlightCardProps) {
  const cardRef = React.useRef<HTMLDivElement>(null);
  const rafRef = React.useRef(0);

  React.useEffect(() => {
    return () => {
      if (rafRef.current !== 0) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && cardRef.current) {
      if (prefersReducedMotion()) {
        onPointerMove?.(e);
        return;
      }
      if (rafRef.current !== 0) return;
      const el = cardRef.current;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = 0;
        const rect = el.getBoundingClientRect();
        el.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
        el.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
        el.style.setProperty("--spot-opacity", "1");
      });
    }
    onPointerMove?.(e);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (cardRef.current) {
      cardRef.current.style.setProperty("--spot-opacity", "0");
    }
    onPointerLeave?.(e);
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn(
        "group relative overflow-hidden rounded-2xl border border-[var(--landing-border)] bg-[var(--landing-card)] shadow-[0_18px_44px_-28px_rgba(15,23,42,0.16)] transition-[transform,border-color,box-shadow] duration-300 ease-out hover:-translate-y-1 hover:border-[var(--landing-border-strong)] hover:shadow-[0_24px_54px_-28px_rgba(15,23,42,0.24)]",
        className
      )}
      {...props}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-300"
        style={{
          opacity: "var(--spot-opacity, 0)",
          background:
            "radial-gradient(400px circle at var(--spot-x, 50%) var(--spot-y, 50%), color-mix(in srgb, var(--accent, var(--primary)) 10%, transparent), transparent 62%)",
        }}
      />
      <div className={cn("relative z-10 h-full", innerClassName)}>
        {children}
      </div>
    </div>
  );
}
