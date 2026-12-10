"use client";

import * as React from "react";
import { useJobPilot } from "@/lib/job-pilot-store";
import { getDarkPreset, normalizeHex } from "@/lib/themes";

export interface AmbientOrbBackgroundProps {
  variant?: "theme" | "emerald";
  enableParallax?: boolean;
}

const PALETTES = {
  theme: {
    g1: "var(--glow-1, #B8F36B)",
    g2: "var(--glow-2, #2DD4BF)",
    g3: "var(--glow-3, #8B5CF6)",
  },
  emerald: {
    g1: "#B8F36B",
    g2: "#2DD4BF",
    g3: "#10B981",
  },
} as const;

function resolveLightHues(
  variant: "theme" | "emerald",
  darkPreset: string | undefined,
  customAccentHex: string | undefined
): [string, string, string] {
  if (variant === "emerald") {
    return ["#10B981", "#2DD4BF", "#059669"];
  }

  const preset = getDarkPreset(darkPreset);
  const customAcc = normalizeHex(customAccentHex, preset.accentHex);
  const hasCustomAccent = customAcc !== preset.accentHex;

  if (!hasCustomAccent && preset.id === "mono") {
    return ["#475569", "#64748B", "#94A3B8"];
  }

  if (hasCustomAccent) {
    if (customAcc === "#FFFFFF") {
      return ["#475569", "#64748B", "#94A3B8"];
    }
    return [
      customAcc,
      `color-mix(in srgb, ${customAcc} 58%, #2DD4BF)`,
      `color-mix(in srgb, ${customAcc} 44%, #8B5CF6)`,
    ];
  }

  return [preset.glow1, preset.glow2, preset.glow3];
}

/**
 * Reusable ambient rising-moon orb, pre-feathered multi-color radial hazes,
 * and lightweight CSS micro-grain overlay painted inside an isolated `-z-10` layer.
 */
export function AmbientOrbBackground({
  variant = "theme",
  enableParallax = true,
}: AmbientOrbBackgroundProps) {
  const orbParallaxRef = React.useRef<HTMLDivElement>(null);
  const { settings } = useJobPilot();
  const { g1, g2, g3 } = PALETTES[variant];
  const [hue1, hue2, hue3] = resolveLightHues(
    variant,
    settings.darkPreset,
    settings.customAccentHex
  );

  React.useEffect(() => {
    const el = orbParallaxRef.current;
    if (!el || typeof window === "undefined") return;

    if (!enableParallax) {
      el.style.transform = "none";
      return;
    }

    let rafId = 0;

    const updateParallax = () => {
      rafId = 0;
      const isReduced =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (isReduced) {
        el.style.transform = "none";
        return;
      }
      const scrollY = window.scrollY || document.documentElement.scrollTop;
      el.style.transform = `translate3d(0, ${(scrollY * 0.2).toFixed(2)}px, 0)`;
    };

    const scheduleParallax = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(updateParallax);
    };

    updateParallax();
    window.addEventListener("scroll", scheduleParallax, { passive: true });
    window.addEventListener("resize", scheduleParallax, { passive: true });

    const mq =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    mq?.addEventListener?.("change", scheduleParallax);

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleParallax);
      window.removeEventListener("resize", scheduleParallax);
      mq?.removeEventListener?.("change", scheduleParallax);
    };
  }, [enableParallax]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      style={{ contain: "strict", transform: "translateZ(0)" }}
    >
      {/* Rising Moon Orb: 1000px sphere + optional 0.2x rAF scroll parallax + 16s gentle float */}
      <div
        ref={orbParallaxRef}
        className="pointer-events-none absolute"
        style={{
          top: 120,
          left: "60%",
          translate: "-50% 0",
          width: "min(1000px, 90vw)",
          aspectRatio: "1",
          willChange: enableParallax ? "transform" : undefined,
        }}
      >
        {/* Dark Mode Rising Moon Orb (untouched) */}
        <div
          className="hidden dark:block animate-glow-float h-full w-full rounded-full motion-reduce:animate-none"
          style={{
            animationDuration: "16s",
            borderRadius: "50%",
            transform: "translateZ(0)",
            willChange: "transform, opacity",
            background: [
              `radial-gradient(circle at 50% 4%, color-mix(in srgb, ${g1} 68%, transparent) 0%, color-mix(in srgb, ${g1} 44%, transparent) 18%, color-mix(in srgb, ${g2} 28%, transparent) 38%, color-mix(in srgb, ${g3} 12%, transparent) 58%, color-mix(in srgb, ${g3} 3%, transparent) 74%, transparent 88%)`,
              `radial-gradient(circle at 50% 50%, transparent 46%, color-mix(in srgb, ${g1} 16%, transparent) 49%, transparent 54%)`,
            ].join(", "),
            boxShadow: `0 0 64px -12px color-mix(in srgb, ${g1} 28%, transparent), inset 0 1px 0 rgb(255 255 255 / 0.18), inset 0 24px 64px color-mix(in srgb, ${g1} 20%, transparent)`,
            maskImage: "linear-gradient(to bottom, #000 35%, transparent 80%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, #000 35%, transparent 80%)",
          }}
        />

        {/* Light Mode Rising Moon Orb (vivid theme-colored visibility on #FFFFFF) */}
        <div
          className="block dark:hidden animate-glow-float h-full w-full rounded-full motion-reduce:animate-none"
          style={{
            animationDuration: "16s",
            borderRadius: "50%",
            transform: "translateZ(0)",
            willChange: "transform, opacity",
            border: `1.5px solid color-mix(in srgb, ${hue1} 45%, transparent)`,
            background: [
              `radial-gradient(circle at 50% 4%, color-mix(in srgb, ${hue1} 68%, #0f172a 14%) 0%, color-mix(in srgb, ${hue1} 52%, transparent) 18%, color-mix(in srgb, ${hue2} 46%, transparent) 38%, color-mix(in srgb, ${hue3} 24%, transparent) 60%, color-mix(in srgb, ${hue3} 8%, transparent) 76%, transparent 90%)`,
              `radial-gradient(circle at 50% 50%, transparent 45%, color-mix(in srgb, ${hue1} 26%, transparent) 49%, transparent 55%)`,
            ].join(", "),
            boxShadow: `0 0 80px -10px color-mix(in srgb, ${hue1} 42%, transparent), inset 0 28px 72px color-mix(in srgb, ${hue1} 34%, transparent)`,
            maskImage: "linear-gradient(to bottom, #000 45%, transparent 88%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, #000 45%, transparent 88%)",
          }}
        />
      </div>

      {/* Diagonal Pre-Feathered Multi-Stop Radial Haze — Dark Mode (untouched) */}
      <div
        className="hidden dark:block pointer-events-none absolute"
        style={{
          width: "1500px",
          height: "900px",
          left: "50%",
          top: "24%",
          translate: "-50% 0",
          transform: "rotate(-14deg) translateZ(0)",
          background: [
            `radial-gradient(ellipse 68% 54% at 62% 26%, color-mix(in srgb, ${g1} 25%, transparent) 0%, color-mix(in srgb, ${g1} 15%, transparent) 24%, color-mix(in srgb, ${g1} 6%, transparent) 48%, color-mix(in srgb, ${g1} 1.5%, transparent) 68%, transparent 86%)`,
            `radial-gradient(ellipse 64% 52% at 48% 50%, color-mix(in srgb, ${g2} 22%, transparent) 0%, color-mix(in srgb, ${g2} 13%, transparent) 26%, color-mix(in srgb, ${g2} 5%, transparent) 50%, color-mix(in srgb, ${g2} 1.2%, transparent) 70%, transparent 88%)`,
            `radial-gradient(ellipse 60% 50% at 32% 72%, color-mix(in srgb, ${g3} 19%, transparent) 0%, color-mix(in srgb, ${g3} 11%, transparent) 26%, color-mix(in srgb, ${g3} 4%, transparent) 52%, color-mix(in srgb, ${g3} 1%, transparent) 72%, transparent 90%)`,
          ].join(", "),
        }}
      />

      {/* Diagonal Pre-Feathered Multi-Stop Radial Haze — Light Mode */}
      <div
        className="block dark:hidden pointer-events-none absolute"
        style={{
          width: "1500px",
          height: "900px",
          left: "50%",
          top: "24%",
          translate: "-50% 0",
          transform: "rotate(-14deg) translateZ(0)",
          background: [
            `radial-gradient(ellipse 68% 54% at 62% 26%, color-mix(in srgb, ${hue1} 24%, transparent) 0%, color-mix(in srgb, ${hue1} 14%, transparent) 24%, color-mix(in srgb, ${hue1} 6%, transparent) 48%, color-mix(in srgb, ${hue1} 1.5%, transparent) 68%, transparent 86%)`,
            `radial-gradient(ellipse 64% 52% at 48% 50%, color-mix(in srgb, ${hue2} 18%, transparent) 0%, color-mix(in srgb, ${hue2} 10%, transparent) 26%, color-mix(in srgb, ${hue2} 4%, transparent) 50%, color-mix(in srgb, ${hue2} 1%, transparent) 70%, transparent 88%)`,
            `radial-gradient(ellipse 60% 50% at 32% 72%, color-mix(in srgb, ${hue3} 14%, transparent) 0%, color-mix(in srgb, ${hue3} 8%, transparent) 26%, color-mix(in srgb, ${hue3} 3%, transparent) 52%, color-mix(in srgb, ${hue3} 0.8%, transparent) 72%, transparent 90%)`,
          ].join(", "),
        }}
      />

      {/* Bottom Pre-Feathered 3-Color Haze — Dark Mode (untouched) */}
      <div
        className="hidden dark:block animate-glow-float-bottom pointer-events-none absolute -bottom-[180px] left-1/2 h-[440px] w-[1100px] -translate-x-1/2 rounded-full opacity-75 motion-reduce:animate-none"
        style={{
          transform: "translateZ(0)",
          background: [
            `radial-gradient(ellipse at 34% 64%, color-mix(in srgb, ${g3} 18%, transparent) 0%, color-mix(in srgb, ${g3} 10%, transparent) 28%, color-mix(in srgb, ${g3} 3.5%, transparent) 54%, transparent 78%)`,
            `radial-gradient(ellipse at 50% 58%, color-mix(in srgb, ${g2} 20%, transparent) 0%, color-mix(in srgb, ${g2} 11%, transparent) 28%, color-mix(in srgb, ${g2} 4%, transparent) 56%, transparent 80%)`,
            `radial-gradient(ellipse at 68% 64%, color-mix(in srgb, ${g1} 18%, transparent) 0%, color-mix(in srgb, ${g1} 10%, transparent) 28%, color-mix(in srgb, ${g1} 3.5%, transparent) 54%, transparent 78%)`,
          ].join(", "),
        }}
      />

      {/* Bottom Pre-Feathered 3-Color Haze — Light Mode */}
      <div
        className="block dark:hidden animate-glow-float-bottom pointer-events-none absolute -bottom-[180px] left-1/2 h-[440px] w-[1100px] -translate-x-1/2 rounded-full opacity-75 motion-reduce:animate-none"
        style={{
          transform: "translateZ(0)",
          background: [
            `radial-gradient(ellipse at 34% 64%, color-mix(in srgb, ${hue3} 14%, transparent) 0%, color-mix(in srgb, ${hue3} 8%, transparent) 28%, color-mix(in srgb, ${hue3} 3%, transparent) 54%, transparent 78%)`,
            `radial-gradient(ellipse at 50% 58%, color-mix(in srgb, ${hue2} 18%, transparent) 0%, color-mix(in srgb, ${hue2} 10%, transparent) 28%, color-mix(in srgb, ${hue2} 3.5%, transparent) 56%, transparent 80%)`,
            `radial-gradient(ellipse at 68% 64%, color-mix(in srgb, ${hue1} 24%, transparent) 0%, color-mix(in srgb, ${hue1} 14%, transparent) 28%, color-mix(in srgb, ${hue1} 5%, transparent) 54%, transparent 78%)`,
          ].join(", "),
        }}
      />

      {/* Lightweight CSS micro-grain dot texture (zero SVG feTurbulence repaint) */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.025]"
        style={{
          backgroundImage:
            "radial-gradient(currentColor 0.55px, transparent 0.55px)",
          backgroundSize: "3px 3px",
        }}
      />
    </div>
  );
}
