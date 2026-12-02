import {
  getDefaultModelForProvider,
  getProviderConfig,
  isAllowedProviderAndModel,
} from "@/lib/ai-providers";
import {
  extractJsonFromText,
  formatGeminiError,
  getGeminiClient,
  normalizeModelId,
} from "@/lib/gemini-server";
import { AI_LIMITS } from "@/lib/rate-limit";
import type { ProviderId } from "@/types/job-pilot";

export function resolveSupportedUploadMime(file: File): string | null {
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();

  if (type.startsWith("video/") || type.startsWith("audio/")) {
    return null;
  }
  if (type.includes("pdf") || name.endsWith(".pdf")) {
    return "application/pdf";
  }
  if (type === "image/png" || name.endsWith(".png")) {
    return "image/png";
  }
  if (type === "image/jpeg" || name.endsWith(".jpg") || name.endsWith(".jpeg")) {
    return "image/jpeg";
  }
  if (type === "image/webp" || name.endsWith(".webp")) {
    return "image/webp";
  }
  if (
    type.startsWith("text/") ||
    name.endsWith(".txt") ||
    name.endsWith(".md") ||
    name.endsWith(".rtf")
  ) {
    return "text/plain";
  }
  return null;
}

export async function parseUploadedResumeFile(file: File): Promise<{
  textChunk?: string;
  inlineFile?: { mimeType: string; base64Data: string };
}> {
  if (file.size > AI_LIMITS.maxFileBytes) {
    const err = new Error(
      `File exceeds the ${Math.round(AI_LIMITS.maxFileBytes / (1024 * 1024))} MB limit.`
    ) as Error & { status?: number };
    err.status = 413;
    throw err;
  }

  const mime = resolveSupportedUploadMime(file);
  if (!mime) {
    const err = new Error(
      "415 Unsupported Media Type: upload a PDF, image (PNG/JPG/WEBP), or TXT/MD file."
    ) as Error & { status?: number };
    err.status = 415;
    throw err;
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (mime === "text/plain") {
    return {
      textChunk: buffer.toString("utf8").slice(0, AI_LIMITS.maxInputChars),
    };
  }
  return {
    inlineFile: {
      mimeType: mime,
      base64Data: buffer.toString("base64"),
    },
  };
}

export function clampInputText(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length <= AI_LIMITS.maxInputChars) return trimmed;
  return trimmed.slice(0, AI_LIMITS.maxInputChars);
}

export function resolveServerProviderKey(provider: ProviderId): string | null {
  switch (provider) {
    case "gemini":
      return process.env.GEMINI_API_KEY?.trim() || null;
    case "groq":
      return process.env.GROQ_API_KEY?.trim() || null;
  }
}

export async function transcribeDocumentWithGemini(
  mimeType: string,
  base64Data: string
): Promise<string> {
  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: "gemini-3.8-flash",
    contents: [
      {
        inlineData: {
          mimeType,
          data: base64Data,
        },
      },
      {
        text: "Transcribe all readable text from this resume document cleanly in plain text. Preserve sections, bullet points, dates, and skills accurately without inventing anything.",
      },
    ],
    config: {
      temperature: 0.1,
      maxOutputTokens: AI_LIMITS.maxOutputTokens,
    },
  });
  return clampInputText(response.text || "");
}

function stripReasoningTags(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

export async function generateStructuredJsonWithProvider<T>(params: {
  provider: ProviderId;
  model: string;
  prompt: string;
  inlineFile?: { mimeType: string; base64Data: string } | null;
}): Promise<{ data: T; modelUsed: string }> {
  const provider: ProviderId = params.provider === "groq" ? "groq" : "gemini";
  const requestedModel = params.model.trim() || getDefaultModelForProvider(provider);

  if (!isAllowedProviderAndModel(provider, requestedModel)) {
    const err = new Error(
      `Model "${requestedModel}" is not enabled on the free tier for ${provider}.`
    ) as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  if (provider === "gemini") {
    try {
      const ai = getGeminiClient();
      const modelId = normalizeModelId(requestedModel);
      const parts: Array<
        { text: string } | { inlineData: { mimeType: string; data: string } }
      > = [];
      if (params.inlineFile) {
        parts.push({
          inlineData: {
            mimeType: params.inlineFile.mimeType,
            data: params.inlineFile.base64Data,
          },
        });
      }
      parts.push({ text: params.prompt });

      const response = await ai.models.generateContent({
        model: modelId,
        contents: parts,
        config: {
          responseMimeType: "application/json",
          temperature: 0.3,
          maxOutputTokens: AI_LIMITS.maxOutputTokens,
        },
      });

      const raw = response.text;
      if (!raw) throw new Error("Gemini returned an empty response.");
      return {
        data: extractJsonFromText<T>(raw),
        modelUsed: `gemini / ${modelId}`,
      };
    } catch (err) {
      const formatted = formatGeminiError(err);
      const error = new Error(formatted.message) as Error & { status?: number };
      error.status = formatted.status;
      throw error;
    }
  }

  // Groq free tier
  const config = getProviderConfig("groq");
  const apiKey = resolveServerProviderKey("groq");
  if (!apiKey) {
    const err = new Error(
      "GROQ_API_KEY is not configured on the server."
    ) as Error & { status?: number };
    err.status = 500;
    throw err;
  }

  let finalPrompt = params.prompt;
  if (params.inlineFile) {
    const extracted = await transcribeDocumentWithGemini(
      params.inlineFile.mimeType,
      params.inlineFile.base64Data
    );
    finalPrompt = `EXTRACTED DOCUMENT TEXT:\n${extracted}\n\n${params.prompt}`;
  }

  const res = await fetch(config.baseUrl!, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: requestedModel,
      temperature: 0.3,
      max_tokens: AI_LIMITS.maxOutputTokens,
      messages: [
        {
          role: "system",
          content:
            "You are Job Pilot. Always respond with valid JSON only, with no markdown fences or extra commentary.",
        },
        { role: "user", content: finalPrompt },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    const err = new Error(
      `Groq returned ${res.status}: ${errText.slice(0, 220)}`
    ) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = json.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("Groq returned an empty response.");
  }

  return {
    data: extractJsonFromText<T>(stripReasoningTags(content)),
    modelUsed: `groq / ${requestedModel}`,
  };
}
