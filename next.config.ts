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
  async rewrites() {
    return [
      // All backend logic lives in the Rust service (backend/).
      // Next.js only forwards API traffic to it.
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
