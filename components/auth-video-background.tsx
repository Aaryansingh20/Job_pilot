import * as React from "react";

/**
 * Full-screen background video for the login and signup pages.
 * A theme-aware overlay keeps the form readable in light and dark mode.
 */
export function AuthVideoBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#07080C]"
    >
      <video
        className="h-full w-full scale-[1.02] object-cover"
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        tabIndex={-1}
      >
        <source src="/videos/auth-bg.mp4" type="video/mp4" />
      </video>
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(7,8,12,0.52) 0%, rgba(7,8,12,0.38) 45%, rgba(7,8,12,0.78) 100%)",
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 60% at 50% 48%, rgba(7,8,12,0.28) 0%, rgba(7,8,12,0.68) 100%)",
        }}
      />
    </div>
  );
}
