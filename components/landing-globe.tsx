import * as React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

const PINS = [
  { x: 130, y: 248, delay: "0s" },
  { x: 206, y: 118, delay: "0.6s" },
  { x: 214, y: 210, delay: "1.2s" },
  { x: 284, y: 196, delay: "1.8s" },
  { x: 336, y: 244, delay: "2.4s" },
] as const;

/**
 * Real Earth render (NASA Apollo 17 "Blue Marble") framed in a sphere with
 * atmosphere halo, dashed orbit ring, and soft city pins + connection arcs.
 * Only one small CSS animation runs, so it stays smooth on scroll.
 */
export function LandingGlobe({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("relative aspect-square w-full", className)}
    >
      {/* Atmosphere halo */}
      <div
        className="absolute -inset-[8%] rounded-full"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, rgba(125,211,252,0.34) 0%, rgba(59,130,246,0.18) 50%, rgba(99,102,241,0.07) 64%, transparent 74%)",
        }}
      />

      {/* Slow dashed orbit ring */}
      <svg
        viewBox="0 0 400 400"
        className="globe-orbit absolute -inset-[10%] h-[120%] w-[120%] overflow-visible"
      >
        <defs>
          <linearGradient id="jp-orbit-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#A3E635" />
            <stop offset="50%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
        </defs>
        <ellipse
          cx="200"
          cy="200"
          rx="186"
          ry="58"
          transform="rotate(-20 200 200)"
          fill="none"
          stroke="url(#jp-orbit-grad)"
          strokeWidth="1.2"
          strokeDasharray="2 8"
          opacity="0.7"
        />
      </svg>

      {/* Earth sphere */}
      <div className="absolute inset-[9%] overflow-hidden rounded-full bg-black shadow-[0_36px_90px_-34px_rgba(2,8,23,0.7)] ring-1 ring-white/15">
        <Image
          src="/images/earth-apollo.jpg"
          alt=""
          fill
          sizes="(max-width: 640px) 250px, 400px"
          priority
          draggable={false}
          className="scale-[1.12] object-cover select-none"
        />

        {/* Shading + rim light */}
        <div
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{
            boxShadow:
              "inset -24px -28px 70px rgba(2,6,23,0.72), inset 12px 14px 42px rgba(186,230,253,0.10), inset 0 0 0 1px rgba(255,255,255,0.16)",
          }}
        />

        {/* City pins + connection arcs */}
        <svg
          viewBox="0 0 400 400"
          className="pointer-events-none absolute inset-0 h-full w-full"
          fill="none"
        >
          <g stroke="#E0F2FE" strokeWidth="1.1" strokeLinecap="round" opacity="0.55">
            <path d="M130 248 Q 176 140 206 118" strokeDasharray="3 5" />
            <path d="M206 118 Q 280 140 284 196" strokeDasharray="3 5" />
            <path d="M214 210 Q 280 236 336 244" strokeDasharray="3 5" />
            <path d="M130 248 Q 160 230 214 210" strokeDasharray="3 5" />
          </g>
          {PINS.map((pin) => (
            <g key={`${pin.x}-${pin.y}`}>
              <circle
                cx={pin.x}
                cy={pin.y}
                r="6.5"
                fill="#7DD3FC"
                opacity="0.4"
                className="globe-pulse"
                style={{ animationDelay: pin.delay }}
              />
              <circle cx={pin.x} cy={pin.y} r="2.4" fill="#FFFFFF" />
              <circle
                cx={pin.x}
                cy={pin.y}
                r="4.8"
                stroke="#BAE6FD"
                strokeWidth="0.9"
                opacity="0.75"
              />
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
