import type { NextConfig } from "next";
import { withWeglot } from "@weglot/translate-react/next";

const backendUrl = (process.env.BACKEND_URL || "http://127.0.0.1:8080")
  .trim()
  .replace(/\/$/, "");

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    turbopackFileSystemCacheForDev: false,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(self), geolocation=()",
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      // All backend logic lives in the Rust service (backend/).
      // Next.js only forwards API traffic to it.
      {
        source: "/health",
        destination: `${backendUrl}/health`,
      },
      {
        source: "/api/:path*",
        destination: `${backendUrl}/api/:path*`,
      },
      {
        source: "/search",
        destination: `${backendUrl}/search`,
      },
    ];
  },
};

export default async function config(): Promise<NextConfig> {
  return process.env.WEGLOT_API_KEY
    ? await withWeglot(nextConfig, { sourceRoot: "./app" })
    : nextConfig;
}
