import type { MetadataRoute } from "next";

const APP_URL = (
  process.env.NEXT_PUBLIC_APP_URL || "https://job-pilot-sand.vercel.app"
).replace(/\/$/, "");

const PUBLIC_ROUTES = [
  "",
  "/jobs",
  "/ai",
  "/resume-builder",
  "/ats-scanner",
  "/interview-prep",
  "/login",
  "/signup",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_ROUTES.map((route) => ({
    url: `${APP_URL}${route}`,
    changeFrequency: route === "" || route === "/jobs" ? "daily" : "weekly",
    priority: route === "" ? 1 : route === "/jobs" ? 0.9 : 0.7,
  }));
}
