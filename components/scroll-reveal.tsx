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
  up: "opacity-0 translate-y-6",
  down: "opacity-0 -translate-y-6",
  left: "opacity-0 translate-x-7",
  right: "opacity-0 -translate-x-7",
  scale: "opacity-0 scale-[0.95]",
};

export function ScrollReveal({
  children,
  delay = 0,
  direction = "up",
  once = true,
  className,
  duration = 680,
  threshold = 0.12,
}: ScrollRevealProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = React.useState(false);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      typeof IntersectionObserver === "undefined"
    ) {
      const raf = window.requestAnimationFrame(() => setIsVisible(true));
      return () => window.cancelAnimationFrame(raf);
    }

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
        threshold,
        rootMargin: "0px 0px -40px 0px",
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
        transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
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

export function ScrollProgressBar({ className }: ScrollProgressBarProps) {
  const [progress, setProgress] = React.useState(0);

  React.useEffect(() => {
    let rafId = 0;

    const updateProgress = () => {
      rafId = 0;
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setProgress(0);
        return;
      }
      const next = Math.min(1, Math.max(0, scrollTop / docHeight));
      setProgress(next);
    };

    const onScrollOrResize = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize, { passive: true });

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] bg-transparent",
        className
      )}
    >
      <div
        className="h-full origin-left bg-gradient-to-r from-primary via-sky-400 to-primary shadow-[0_0_12px_color-mix(in_oklch,var(--primary)_65%,transparent)] transition-transform duration-100 ease-out"
        style={{ transform: `scaleX(${progress})` }}
      />
    </div>
  );
}
