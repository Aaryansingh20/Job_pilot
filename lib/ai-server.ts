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

const UPSTREAM_TIMEOUT_MS = 25_000;

function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  label: string
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new Error(`${label} timed out after ${ms}ms.`) as Error & {
        status?: number;
      };
      err.status = 504;
      reject(err);
    }, ms);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function transcribeDocumentWithGemini(
  mimeType: string,
  base64Data: string
): Promise<string> {
  const ai = getGeminiClient();
  const response = await withTimeout(
    ai.models.generateContent({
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
    }),
    UPSTREAM_TIMEOUT_MS,
    "Gemini document transcription"
  );
  return clampInputText(response.text || "");
}

const MIN_STRUCTURED_OUTPUT_TOKENS = 4096;
const STRICT_JSON_REMINDER =
  "CRITICAL: Return ONLY a single valid JSON object with properly escaped \\n newlines inside strings and zero extra text.";

function stripReasoningTags(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

function stripMarkdownCodeFences(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    return fenced[1].trim();
  }
  return text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function repairJsonObjectText(input: string): string {
  let out = "";
  let inString = false;
  let escaped = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];

    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
        continue;
      }
      if (ch === "\\") {
        out += ch;
        escaped = true;
        continue;
      }
      if (ch === '"') {
        out += ch;
        inString = false;
        continue;
      }
      if (ch === "\r") {
        if (input[i + 1] === "\n") {
          continue;
        }
        out += "\\r";
        continue;
      }
      if (ch === "\n") {
        out += "\\n";
        continue;
      }
      if (ch === "\t") {
        out += "\\t";
        continue;
      }
      out += ch;
      continue;
    }

    if (ch === '"') {
      out += ch;
      inString = true;
      continue;
    }

    if (ch === ",") {
      let j = i + 1;
      while (j < input.length && /\s/.test(input[j])) {
        j++;
      }
      if (input[j] === "}" || input[j] === "]") {
        continue;
      }
    }

    out += ch;
  }

  return out;
}

export function parseModelJsonWithRepair<T>(raw: string): T {
  const cleaned = stripMarkdownCodeFences(stripReasoningTags(raw));
  try {
    return extractJsonFromText<T>(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace === -1 || lastBrace <= firstBrace) {
      throw new Error("Model did not return valid JSON.");
    }

    const sliced = cleaned.slice(firstBrace, lastBrace + 1);
    const repaired = repairJsonObjectText(sliced);
    try {
      return JSON.parse(repaired) as T;
    } catch {
      throw new Error("Model did not return valid JSON.");
    }
  }
}

async function runProviderAttempt<T>(params: {
  provider: ProviderId;
  model: string;
  prompt: string;
  inlineFile?: { mimeType: string; base64Data: string } | null;
}): Promise<{ data: T; modelUsed: string }> {
  const provider: ProviderId = params.provider === "groq" ? "groq" : "gemini";
  const requestedModel = params.model.trim() || getDefaultModelForProvider(provider);
  const maxOutputTokens = Math.max(
    AI_LIMITS.maxOutputTokens,
    MIN_STRUCTURED_OUTPUT_TOKENS
  );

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
      const baseParts: Array<
        { text: string } | { inlineData: { mimeType: string; data: string } }
      > = [];
      if (params.inlineFile) {
        baseParts.push({
          inlineData: {
            mimeType: params.inlineFile.mimeType,
            data: params.inlineFile.base64Data,
          },
        });
      }

      for (let attempt = 0; attempt < 2; attempt++) {
        const promptText =
          attempt === 0
            ? params.prompt
            : `${params.prompt}\n\n${STRICT_JSON_REMINDER}`;
        const response = await withTimeout(
          ai.models.generateContent({
            model: modelId,
            contents: [...baseParts, { text: promptText }],
            config: {
              responseMimeType: "application/json",
              temperature: 0.3,
              maxOutputTokens,
            },
          }),
          UPSTREAM_TIMEOUT_MS,
          "Gemini generateContent"
        );

        const raw = response.text;
        if (!raw) throw new Error("Gemini returned an empty response.");
        try {
          return {
            data: parseModelJsonWithRepair<T>(raw),
            modelUsed: `gemini / ${modelId}`,
          };
        } catch (parseErr) {
          if (attempt === 1) throw parseErr;
        }
      }

      throw new Error("Model did not return valid JSON.");
    } catch (err) {
      const formatted = formatGeminiError(err);
      const error = new Error(formatted.message) as Error & { status?: number };
      error.status =
        (err as { status?: number })?.status ?? formatted.status;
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

  for (let attempt = 0; attempt < 2; attempt++) {
    const attemptPrompt =
      attempt === 0
        ? finalPrompt
        : `${finalPrompt}\n\n${STRICT_JSON_REMINDER}`;

    const res = await fetch(config.baseUrl!, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      body: JSON.stringify({
        model: requestedModel,
        temperature: 0.3,
        max_tokens: maxOutputTokens,
        messages: [
          {
            role: "system",
            content:
              "You are Job Pilot. Always respond with valid JSON only, with no markdown fences or extra commentary.",
          },
          { role: "user", content: attemptPrompt },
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

    try {
      return {
        data: parseModelJsonWithRepair<T>(content),
        modelUsed: `groq / ${requestedModel}`,
      };
    } catch (parseErr) {
      if (attempt === 1) throw parseErr;
    }
  }

  throw new Error("Model did not return valid JSON.");
}

export async function generateStructuredJsonWithProvider<T>(params: {
  provider: ProviderId;
  model: string;
  prompt: string;
  inlineFile?: { mimeType: string; base64Data: string } | null;
}): Promise<{ data: T; modelUsed: string }> {
  const provider: ProviderId = params.provider === "groq" ? "groq" : "gemini";

  try {
    return await runProviderAttempt<T>(params);
  } catch (primaryErr) {
    const status = (primaryErr as { status?: number })?.status;
    const altProvider: ProviderId = provider === "gemini" ? "groq" : "gemini";
    const hasAltKey = Boolean(resolveServerProviderKey(altProvider));

    if (status === 400 || !hasAltKey) {
      throw primaryErr;
    }

    try {
      return await runProviderAttempt<T>({
        provider: altProvider,
        model: getDefaultModelForProvider(altProvider),
        prompt: params.prompt,
        inlineFile: params.inlineFile,
      });
    } catch {
      throw primaryErr;
    }
  }
}
