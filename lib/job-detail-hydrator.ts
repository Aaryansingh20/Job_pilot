import { generateStructuredJsonWithProvider } from "@/lib/ai-server";
import {
  extractStructuredSections,
  stripHtmlToText,
} from "@/lib/job-pipeline";

export interface HydratedJobDetail {
  fetched: boolean;
  fullDescription: string;
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
  translatedFrom?: string;
}

export interface HydrateLiveJobDetailParams {
  url: string;
  title?: string;
  company?: string;
  fallbackDescription?: string;
}

interface DetailCacheEntry {
  expiresAt: number;
  data: HydratedJobDetail;
}

const CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;
const FETCH_TIMEOUT_MS = 10_000;
const MAX_DESCRIPTION_CHARS = 12_000;
const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const detailCache = new Map<string, DetailCacheEntry>();

function emptyFailureResponse(): HydratedJobDetail {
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

export function isSafeExternalUrl(rawUrl: string): URL | null {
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

function getCachedDetail(url: string): HydratedJobDetail | null {
  const entry = detailCache.get(url);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    detailCache.delete(url);
    return null;
  }
  return entry.data;
}

function setCachedDetail(url: string, data: HydratedJobDetail): void {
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

const LANGUAGE_INDICATORS: Array<{ language: string; pattern: RegExp }> = [
  {
    language: "German",
    pattern:
      /(?:^|[^\p{L}])(und|mit|für|der|die|das|wir|sie|über|erfahrung|kenntnisse|aufgaben|qualifikationen|unser|bereich|zusammenarbeit)(?=$|[^\p{L}])/giu,
  },
  {
    language: "French",
    pattern:
      /(?:^|[^\p{L}])(avec|pour|dans|les|des|nous|vous|expérience|compétences)(?=$|[^\p{L}])/giu,
  },
  {
    language: "Spanish",
    pattern:
      /(?:^|[^\p{L}])(para|con|los|las|experiencia|requisitos|habilidades)(?=$|[^\p{L}])/giu,
  },
  {
    language: "Dutch",
    pattern:
      /(?:^|[^\p{L}])(het|een|van|met|voor|ervaring)(?=$|[^\p{L}])/giu,
  },
];

const MIN_LANGUAGE_INDICATOR_MATCHES = 3;

function detectNonEnglishLanguage(text: string): string | null {
  const sample = text.slice(0, 4000);
  if (!sample.trim()) return null;

  let bestLanguage: string | null = null;
  let bestCount = 0;

  for (const { language, pattern } of LANGUAGE_INDICATORS) {
    pattern.lastIndex = 0;
    const matches = sample.match(pattern);
    const count = matches ? matches.length : 0;
    if (count >= MIN_LANGUAGE_INDICATOR_MATCHES && count > bestCount) {
      bestCount = count;
      bestLanguage = language;
    }
  }

  return bestLanguage;
}

interface TranslatedJobDetailPayload {
  fullDescription: string;
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
}

function normalizeTranslatedList(
  value: unknown,
  fallback: string[]
): string[] {
  if (!Array.isArray(value)) return fallback;
  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean);
}

async function translateJobDetailToEnglish(params: {
  sourceLanguage: string;
  fullDescription: string;
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
}): Promise<TranslatedJobDetailPayload> {
  const inputPayload = {
    fullDescription: params.fullDescription,
    responsibilities: params.responsibilities,
    requirements: params.requirements,
    benefits: params.benefits,
  };

  const prompt = `Translate the following ${params.sourceLanguage} job posting JSON into natural, accurate English.

Rules:
- Return ONLY a valid JSON object with keys: "fullDescription" (string), "responsibilities" (string[]), "requirements" (string[]), "benefits" (string[]).
- Translate all non-English text into clear, professional English while strictly preserving all facts, numbers, tools, technologies, company names, and meaning.
- Never invent, add, or extrapolate extra bullets or details. Keep the same items in "responsibilities", "requirements", and "benefits" (if an array is empty, return []).
- Preserve paragraph structure in "fullDescription".

Input JSON:
${JSON.stringify(inputPayload)}`;

  const { data } =
    await generateStructuredJsonWithProvider<TranslatedJobDetailPayload>({
      provider: "groq",
      model: "qwen/qwen3.8-27b",
      prompt,
      validate: (parsed) =>
        Boolean(
          parsed &&
            typeof parsed.fullDescription === "string" &&
            parsed.fullDescription.trim().length > 0 &&
            Array.isArray(parsed.responsibilities) &&
            Array.isArray(parsed.requirements) &&
            Array.isArray(parsed.benefits)
        ),
    });

  const translatedDescription = data.fullDescription.trim();
  if (!translatedDescription) {
    throw new Error("Translated description was empty.");
  }

  return {
    fullDescription: translatedDescription.slice(0, MAX_DESCRIPTION_CHARS),
    responsibilities: normalizeTranslatedList(
      data.responsibilities,
      params.responsibilities
    ),
    requirements: normalizeTranslatedList(
      data.requirements,
      params.requirements
    ),
    benefits: normalizeTranslatedList(data.benefits, params.benefits),
  };
}

async function buildStructuredAndTranslatedDetail(
  rawText: string,
  fetched: boolean
): Promise<HydratedJobDetail> {
  const fullDescription = rawText.slice(0, MAX_DESCRIPTION_CHARS).trim();
  if (!fullDescription) {
    return emptyFailureResponse();
  }

  const sections = extractStructuredSections(fullDescription);
  let result: HydratedJobDetail = {
    fetched,
    fullDescription,
    responsibilities: sections.responsibilities,
    requirements: sections.requirements,
    benefits: sections.benefits,
  };

  const detectedLanguage = detectNonEnglishLanguage(fullDescription);
  if (detectedLanguage) {
    try {
      const translated = await translateJobDetailToEnglish({
        sourceLanguage: detectedLanguage,
        fullDescription: result.fullDescription,
        responsibilities: result.responsibilities,
        requirements: result.requirements,
        benefits: result.benefits,
      });
      const translatedSections = extractStructuredSections(
        translated.fullDescription
      );
      result = {
        fetched,
        fullDescription: translated.fullDescription,
        responsibilities:
          translated.responsibilities.length > 0
            ? translated.responsibilities
            : translatedSections.responsibilities,
        requirements:
          translated.requirements.length > 0
            ? translated.requirements
            : translatedSections.requirements,
        benefits:
          translated.benefits.length > 0
            ? translated.benefits
            : translatedSections.benefits,
        translatedFrom: detectedLanguage,
      };
    } catch {
      result = {
        ...result,
        translatedFrom: undefined,
      };
    }
  }

  return result;
}

async function hydrateFromFallback(
  fallbackDescription?: string
): Promise<HydratedJobDetail> {
  const cleaned = (fallbackDescription ?? "").trim();
  if (!cleaned) {
    return emptyFailureResponse();
  }
  return buildStructuredAndTranslatedDetail(cleaned, false);
}

export async function hydrateLiveJobDetail(
  params: HydrateLiveJobDetailParams
): Promise<HydratedJobDetail> {
  const safeUrl = isSafeExternalUrl(params.url);
  if (!safeUrl) {
    return hydrateFromFallback(params.fallbackDescription);
  }

  const cacheKey = safeUrl.toString();
  const cached = getCachedDetail(cacheKey);
  if (cached) {
    return cached;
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
      return hydrateFromFallback(params.fallbackDescription);
    }

    if (response.url && !isSafeExternalUrl(response.url)) {
      return hydrateFromFallback(params.fallbackDescription);
    }

    const html = await response.text();
    const extracted =
      extractJsonLdJobText(html) ||
      extractEmbeddedScriptJobText(html) ||
      extractHtmlJobText(html);
    const fullDescription = extracted.slice(0, MAX_DESCRIPTION_CHARS).trim();

    if (
      !fullDescription ||
      /almost ready[\s\S]{0,60}please refresh/i.test(fullDescription)
    ) {
      return hydrateFromFallback(params.fallbackDescription);
    }

    const result = await buildStructuredAndTranslatedDetail(
      fullDescription,
      true
    );

    setCachedDetail(cacheKey, result);
    return result;
  } catch {
    return hydrateFromFallback(params.fallbackDescription);
  }
}
