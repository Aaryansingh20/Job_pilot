import type { NextRequest } from "next/server";
import {
  extractStructuredSections,
  stripHtmlToText,
} from "@/lib/job-pipeline";

interface JobDetailResponse {
  fetched: boolean;
  fullDescription: string;
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
}

interface DetailCacheEntry {
  expiresAt: number;
  data: JobDetailResponse;
}

const CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;
const FETCH_TIMEOUT_MS = 10_000;
const MAX_DESCRIPTION_CHARS = 12_000;
const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const detailCache = new Map<string, DetailCacheEntry>();

function emptyFailureResponse(): JobDetailResponse {
  return {
    fetched: false,
    responsibilities: [],
    requirements: [],
    benefits: [],
    fullDescription: "",
  };
}

function isDisallowedHostname(rawHost: string): boolean {
  const normalized = rawHost.toLowerCase().replace(/\.+$/, "");
  const host =
    normalized.startsWith("[") && normalized.endsWith("]")
      ? normalized.slice(1, -1)
      : normalized;

  if (!host) return true;
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }

  // IPv6 loopback, unspecified, link-local, unique-local, IPv4-mapped
  if (
    host === "::1" ||
    host === "::" ||
    host === "0:0:0:0:0:0:0:1" ||
    host.startsWith("fe80:") ||
    /^f[cd][0-9a-f]{2}:/i.test(host) ||
    host.startsWith("::ffff:")
  ) {
    return true;
  }

  // IPv4 private, loopback, link-local, unspecified ranges
  if (
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^0\./.test(host)
  ) {
    return true;
  }

  // Reject single-label internal hostnames (e.g. "metadata", "redis")
  if (!host.includes(".") && !host.includes(":")) {
    return true;
  }

  return false;
}

function isSafeExternalUrl(rawUrl: string): URL | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (parsed.username || parsed.password) {
      return null;
    }
    if (isDisallowedHostname(parsed.hostname)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function getCachedDetail(url: string): JobDetailResponse | null {
  const entry = detailCache.get(url);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    detailCache.delete(url);
    return null;
  }
  return entry.data;
}

function setCachedDetail(url: string, data: JobDetailResponse): void {
  if (detailCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = detailCache.keys().next().value;
    if (oldestKey !== undefined) {
      detailCache.delete(oldestKey);
    }
  }
  detailCache.set(url, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    data,
  });
}

function isJobPostingType(typeVal: unknown): boolean {
  if (typeof typeVal === "string") {
    return typeVal === "JobPosting" || typeVal.endsWith("/JobPosting");
  }
  if (Array.isArray(typeVal)) {
    return typeVal.some((item) => isJobPostingType(item));
  }
  return false;
}

function findJobPostingNode(node: unknown): Record<string, unknown> | null {
  if (!node || typeof node !== "object") return null;

  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findJobPostingNode(item);
      if (found) return found;
    }
    return null;
  }

  const record = node as Record<string, unknown>;
  if (isJobPostingType(record["@type"])) {
    return record;
  }

  if (Array.isArray(record["@graph"])) {
    const found = findJobPostingNode(record["@graph"]);
    if (found) return found;
  }

  return null;
}

function jsonLdFieldToText(value: unknown): string {
  if (typeof value === "string") {
    return stripHtmlToText(value);
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === "string" ? stripHtmlToText(item) : ""))
      .filter(Boolean)
      .map((item) => (item.startsWith("•") ? item : `• ${item}`))
      .join("\n");
  }
  return "";
}

function extractJsonLdJobText(html: string): string {
  const scriptRegex =
    /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  while ((match = scriptRegex.exec(html)) !== null) {
    const rawJson = match[1]?.trim();
    if (!rawJson) continue;

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      continue;
    }

    const jobNode = findJobPostingNode(parsed);
    if (!jobNode) continue;

    const parts: string[] = [];
    const description = jsonLdFieldToText(jobNode.description);
    if (description) {
      parts.push(description);
    }

    const responsibilities = jsonLdFieldToText(jobNode.responsibilities);
    if (responsibilities) {
      parts.push(`Responsibilities:\n${responsibilities}`);
    }

    const qualifications = jsonLdFieldToText(jobNode.qualifications);
    if (qualifications) {
      parts.push(`Requirements:\n${qualifications}`);
    }

    const benefits = jsonLdFieldToText(jobNode.jobBenefits);
    if (benefits) {
      parts.push(`Benefits:\n${benefits}`);
    }

    const combined = parts.join("\n\n").trim();
    if (combined.length > 80) {
      return combined;
    }
  }

  return "";
}

function extractLongestJsonStringField(
  scriptBodies: string[],
  fieldNames: string[]
): string {
  let best = "";
  for (const fieldName of fieldNames) {
    const pattern = new RegExp(
      `"${fieldName}"\\s*:\\s*"((?:\\\\.|[^"\\\\]){30,})"`,
      "g"
    );
    for (const body of scriptBodies) {
      if (!body.includes(`"${fieldName}"`)) continue;
      let match: RegExpExecArray | null;
      pattern.lastIndex = 0;
      while ((match = pattern.exec(body)) !== null) {
        const encoded = match[1];
        if (!encoded) continue;
        try {
          const decoded = JSON.parse(`"${encoded}"`) as string;
          if (typeof decoded !== "string" || decoded.includes("Almost ready")) {
            continue;
          }
          const normalized = stripHtmlToText(
            decoded.replace(/\\n/g, "\n").replace(/\r\n/g, "\n")
          );
          if (normalized.length > best.length) {
            best = normalized;
          }
        } catch {
          continue;
        }
      }
    }
  }
  return best;
}

function extractEmbeddedScriptJobText(html: string): string {
  const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
  const scriptBodies: string[] = [];
  let scriptMatch: RegExpExecArray | null;

  while ((scriptMatch = scriptRegex.exec(html)) !== null) {
    const scriptBody = scriptMatch[1] || "";
    if (
      scriptBody.includes('"description"') ||
      scriptBody.includes('"responsibilitiesTextArea"') ||
      scriptBody.includes('"requirementsMustTextArea"')
    ) {
      scriptBodies.push(scriptBody);
    }
  }

  if (scriptBodies.length === 0) return "";

  const description = extractLongestJsonStringField(scriptBodies, [
    "description",
  ]);
  const responsibilities = extractLongestJsonStringField(scriptBodies, [
    "responsibilitiesTextArea",
    "responsibilities",
  ]);
  const mustHave = extractLongestJsonStringField(scriptBodies, [
    "requirementsMustTextArea",
    "requirements",
    "qualifications",
  ]);
  const niceToHave = extractLongestJsonStringField(scriptBodies, [
    "requirementsNiceTextArea",
  ]);

  const parts: string[] = [];
  if (description) parts.push(description);
  if (responsibilities) parts.push(`Responsibilities:\n${responsibilities}`);
  if (mustHave || niceToHave) {
    const reqText = [mustHave, niceToHave].filter(Boolean).join("\n");
    parts.push(`Requirements:\n${reqText}`);
  }

  const combined = parts.join("\n\n").trim();
  return combined.length >= 160 ? combined : "";
}

function extractHtmlJobText(html: string): string {
  const cleanedHtml = html
    .replace(
      /<(script|style|noscript|svg|nav|header|footer|dialog)\b[^>]*>[\s\S]*?<\/\1>/gi,
      " "
    )
    .replace(
      /<(div|section|aside)\b[^>]*(?:id|class)=["'][^"']*(?:onetrust|cookiebot|usercentrics|didomi|cookie-banner|cookie-consent|gdpr-banner)[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi,
      " "
    );

  return stripHtmlToText(cleanedHtml);
}

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url") ?? "";
  const safeUrl = isSafeExternalUrl(rawUrl);
  if (!safeUrl) {
    return Response.json(
      { error: "Invalid or disallowed url parameter" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const cacheKey = safeUrl.toString();
  const cached = getCachedDetail(cacheKey);
  if (cached) {
    return Response.json(cached, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  }

  try {
    const response = await fetch(cacheKey, {
      method: "GET",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        "User-Agent": BROWSER_USER_AGENT,
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en,de",
      },
    });

    if (!response.ok) {
      return Response.json(emptyFailureResponse(), {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      });
    }

    if (response.url && !isSafeExternalUrl(response.url)) {
      return Response.json(emptyFailureResponse(), {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      });
    }

    const html = await response.text();
    const extracted =
      extractJsonLdJobText(html) ||
      extractEmbeddedScriptJobText(html) ||
      extractHtmlJobText(html);
    const fullDescription = extracted.slice(0, MAX_DESCRIPTION_CHARS).trim();

    if (!fullDescription || /almost ready[\s\S]{0,60}please refresh/i.test(fullDescription)) {
      return Response.json(emptyFailureResponse(), {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      });
    }

    const sections = extractStructuredSections(fullDescription);
    const result: JobDetailResponse = {
      fetched: true,
      fullDescription,
      responsibilities: sections.responsibilities,
      requirements: sections.requirements,
      benefits: sections.benefits,
    };

    setCachedDetail(cacheKey, result);

    return Response.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json(emptyFailureResponse(), {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
