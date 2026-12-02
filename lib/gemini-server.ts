import { GoogleGenAI } from "@google/genai";
import { DEFAULT_GEMINI_MODEL } from "@/lib/gemini-models";

export function getGeminiClient(customApiKey?: string | null) {
  const apiKey = customApiKey?.trim() || process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "Missing GEMINI_API_KEY. Add it to .env.local or Settings."
    );
  }
  return new GoogleGenAI({ apiKey });
}

export function normalizeModelId(model?: string | null): string {
  const cleaned = model?.trim();
  if (!cleaned) return DEFAULT_GEMINI_MODEL;
  return cleaned.replace(/^models\//, "");
}

export function extractJsonFromText<T>(raw: string): T {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      return JSON.parse(fenced[1].trim()) as T;
    }
    const firstBrace = trimmed.indexOf("{");
    const lastBrace = trimmed.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new Error("Model did not return valid JSON.");
  }
}

export function formatGeminiError(err: unknown): {
  status: number;
  message: string;
} {
  const rawMessage = err instanceof Error ? err.message : String(err);
  if (rawMessage.includes("503") || rawMessage.includes("UNAVAILABLE")) {
    return {
      status: 503,
      message:
        "This Gemini model is experiencing temporary high demand (503). Please pick another free model such as Gemini 3.8 Flash or Gemini 3.5 Flash-Lite.",
    };
  }
  if (rawMessage.includes("429") || rawMessage.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message:
        "Free-tier rate limit reached (429). Wait a few seconds or switch to Gemini 3.5 Flash-Lite.",
    };
  }
  if (rawMessage.includes("401") || rawMessage.includes("403")) {
    return {
      status: 401,
      message: "Gemini API key was rejected (401/403). Check your key in Settings.",
    };
  }
  return {
    status: 500,
    message: rawMessage || "Unexpected Gemini API error.",
  };
}
