import type { ProviderInfo, StoredDocument } from "@/types/job-pilot";

export const FALLBACK_PROVIDERS: ProviderInfo[] = [
  { id: "gemini", name: "Gemini", model: "gemini-3.8-flash", available: true },
  { id: "groq", name: "Groq", model: "qwen/qwen3.8-27b", available: true },
];

function normalizeApiBase(apiBaseUrl?: string): string {
  const trimmed = (apiBaseUrl || "").trim().replace(/\/$/, "");
  if (
    trimmed === "http://127.0.0.1:8080" ||
    trimmed === "http://localhost:8080"
  ) {
    return "";
  }
  return trimmed;
}

export async function checkBackendHealth(apiBaseUrl = ""): Promise<boolean> {
  try {
    const base = normalizeApiBase(apiBaseUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const res = await fetch(`${base}/health`, {
      credentials: "include",
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return false;
    const data = (await res.json()) as { status?: string };
    return data.status === "ok";
  } catch {
    return false;
  }
}

export async function fetchProviders(apiBaseUrl = ""): Promise<ProviderInfo[]> {
  try {
    const base = normalizeApiBase(apiBaseUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${base}/api/providers`, {
      credentials: "include",
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error("Failed to load providers");
    return (await res.json()) as ProviderInfo[];
  } catch {
    return FALLBACK_PROVIDERS;
  }
}

export async function fetchDocuments(
  apiBaseUrl = "",
  fallbackDocs: StoredDocument[] = [],
  token?: string | null
): Promise<{ docs: StoredDocument[]; live: boolean }> {
  try {
    const base = normalizeApiBase(apiBaseUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const headers: Record<string, string> = {};
    if (token && token.trim() && token.trim() !== "cookie-session") {
      headers.Authorization = `Bearer ${token.trim()}`;
    }
    const res = await fetch(`${base}/api/documents`, {
      headers,
      credentials: "include",
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error("Documents unavailable");
    const docs = (await res.json()) as StoredDocument[];
    if (!Array.isArray(docs)) throw new Error("Invalid documents payload");
    return { docs, live: true };
  } catch {
    return { docs: fallbackDocs, live: false };
  }
}
