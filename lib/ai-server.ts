import { inflateRawSync, inflateSync } from "node:zlib";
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

const UPSTREAM_TIMEOUT_MS = 18_000;
const TRANSCRIPTION_TIMEOUT_MS = 15_000;
const MIN_LOCAL_PDF_TEXT_CHARS = 120;

function unescapePdfString(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch !== "\\") {
      out += ch;
      continue;
    }
    const next = raw[i + 1];
    if (next === undefined) break;
    i++;
    switch (next) {
      case "n":
        out += "\n";
        break;
      case "r":
        out += "\r";
        break;
      case "t":
        out += "\t";
        break;
      case "b":
        out += "\b";
        break;
      case "f":
        out += "\f";
        break;
      case "(":
      case ")":
      case "\\":
        out += next;
        break;
      case "\r":
        if (raw[i + 1] === "\n") i++;
        break;
      case "\n":
        break;
      default:
        if (next >= "0" && next <= "7") {
          let octal = next;
          for (let k = 0; k < 2 && i + 1 < raw.length; k++) {
            const d = raw[i + 1];
            if (d >= "0" && d <= "7") {
              octal += d;
              i++;
            } else {
              break;
            }
          }
          const code = Number.parseInt(octal, 8);
          if (code >= 9) out += String.fromCharCode(code);
        } else {
          out += next;
        }
        break;
    }
  }
  return out;
}

function decodePdfHexString(hex: string): string {
  const cleaned = hex.replace(/\s+/g, "");
  if (cleaned.length < 2) return "";
  const padded = cleaned.length % 2 === 1 ? `${cleaned}0` : cleaned;
  const bytes = Buffer.from(padded, "hex");
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let out = "";
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      const code = (bytes[i] << 8) | bytes[i + 1];
      if (code >= 9) out += String.fromCharCode(code);
    }
    return out;
  }
  return bytes.toString("utf8").replace(/[^\x09\x0a\x0d\x20-\x7e\u00a0-\uffff]/g, "");
}

function extractPdfOperatorsText(streamText: string): string {
  const chunks: string[] = [];
  let i = 0;
  const len = streamText.length;

  const readLiteral = (): string => {
    // Assumes streamText[i] === '('
    i++;
    let depth = 1;
    let buf = "";
    while (i < len && depth > 0) {
      const ch = streamText[i];
      if (ch === "\\") {
        buf += ch;
        if (i + 1 < len) {
          buf += streamText[i + 1];
          i += 2;
        } else {
          i++;
        }
        continue;
      }
      if (ch === "(") {
        depth++;
        buf += ch;
        i++;
        continue;
      }
      if (ch === ")") {
        depth--;
        if (depth === 0) {
          i++;
          break;
        }
        buf += ch;
        i++;
        continue;
      }
      buf += ch;
      i++;
    }
    return unescapePdfString(buf);
  };

  while (i < len) {
    const ch = streamText[i];

    if (ch === "(") {
      const text = readLiteral();
      let j = i;
      while (j < len && /\s/.test(streamText[j])) j++;
      const op = streamText.slice(j, j + 2);
      if (op === "Tj" || streamText[j] === "'" || streamText[j] === '"') {
        if (text) chunks.push(text);
        if (streamText[j] === "'" || streamText[j] === '"') {
          chunks.push("\n");
        }
      }
      continue;
    }

    if (ch === "<" && streamText[i + 1] !== "<") {
      const endIdx = streamText.indexOf(">", i + 1);
      if (endIdx !== -1) {
        const hex = streamText.slice(i + 1, endIdx);
        i = endIdx + 1;
        let j = i;
        while (j < len && /\s/.test(streamText[j])) j++;
        if (streamText.slice(j, j + 2) === "Tj") {
          const decoded = decodePdfHexString(hex);
          if (decoded) chunks.push(decoded);
        }
        continue;
      }
    }

    if (ch === "[") {
      i++;
      const arrayParts: string[] = [];
      let numBuf = "";
      while (i < len && streamText[i] !== "]") {
        const c = streamText[i];
        if (c === "(") {
          if (numBuf) {
            const kerning = Number.parseFloat(numBuf);
            if (!Number.isNaN(kerning) && kerning <= -120) {
              arrayParts.push(" ");
            }
            numBuf = "";
          }
          arrayParts.push(readLiteral());
        } else if (c === "<" && streamText[i + 1] !== "<") {
          const endIdx = streamText.indexOf(">", i + 1);
          if (endIdx !== -1) {
            if (numBuf) {
              const kerning = Number.parseFloat(numBuf);
              if (!Number.isNaN(kerning) && kerning <= -120) {
                arrayParts.push(" ");
              }
              numBuf = "";
            }
            arrayParts.push(decodePdfHexString(streamText.slice(i + 1, endIdx)));
            i = endIdx + 1;
          } else {
            i++;
          }
        } else if (/[0-9.\-+]/.test(c)) {
          numBuf += c;
          i++;
        } else {
          if (numBuf) {
            const kerning = Number.parseFloat(numBuf);
            if (!Number.isNaN(kerning) && kerning <= -120) {
              arrayParts.push(" ");
            }
            numBuf = "";
          }
          i++;
        }
      }
      if (i < len && streamText[i] === "]") i++;
      let j = i;
      while (j < len && /\s/.test(streamText[j])) j++;
      if (streamText.slice(j, j + 2) === "TJ") {
        const joined = arrayParts.join("");
        if (joined) chunks.push(joined);
      }
      continue;
    }

    if (
      (ch === "T" &&
        (streamText[i + 1] === "d" ||
          streamText[i + 1] === "D" ||
          streamText[i + 1] === "*")) ||
      (ch === "E" && streamText[i + 1] === "T")
    ) {
      const prev = i > 0 ? streamText[i - 1] : " ";
      const next = i + 2 < len ? streamText[i + 2] : " ";
      if (/\s/.test(prev) && (/\s/.test(next) || next === "")) {
        chunks.push("\n");
      }
    }

    i++;
  }

  return chunks.join("");
}

function extractReadableTextRuns(raw: string): string {
  const matches = raw.match(/[\x20-\x7e\n\r\t]{4,}/g) ?? [];
  return matches
    .filter(
      (segment) =>
        !/^(?:obj|endobj|stream|endstream|xref|trailer|startxref|BT|ET|Tf|Td|TD|Tm|Tj|TJ)$/i.test(
          segment.trim()
        )
    )
    .join(" ");
}

const MAX_EXTRACTED_PDF_LINKS = 25;
const BLOCKED_PDF_URI_HOSTS = new Set([
  "w3.org",
  "ns.adobe.com",
  "purl.org",
  "schemas.openxmlformats.org",
  "openxmlformats.org",
]);

function isBlockedPdfUriHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.+$/, "");
  for (const blocked of BLOCKED_PDF_URI_HOSTS) {
    if (host === blocked || host.endsWith(`.${blocked}`)) {
      return true;
    }
  }
  return false;
}

function normalizeExtractedPdfUri(raw: string): string | null {
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]+/g, "").trim();
  if (!cleaned || cleaned.length > 500) return null;
  if (!/^(?:https?:\/\/|mailto:)/i.test(cleaned)) return null;
  if (/\s/.test(cleaned)) return null;

  try {
    const parsed = new URL(cleaned);
    const protocol = parsed.protocol.toLowerCase();
    if (protocol === "http:" || protocol === "https:") {
      if (!parsed.hostname || isBlockedPdfUriHost(parsed.hostname)) {
        return null;
      }
      return cleaned;
    }
    if (protocol === "mailto:") {
      const address = parsed.pathname.trim();
      if (!address || !address.includes("@")) return null;
      return cleaned;
    }
    return null;
  } catch {
    return null;
  }
}

function collectPdfUriMatches(
  source: string,
  out: string[],
  seen: Set<string>
): void {
  if (out.length >= MAX_EXTRACTED_PDF_LINKS) return;

  const literalRegex = /\/URI\s*\(((?:\\.|[^\\)])+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = literalRegex.exec(source)) !== null) {
    const candidate = normalizeExtractedPdfUri(unescapePdfString(match[1]));
    if (candidate && !seen.has(candidate)) {
      seen.add(candidate);
      out.push(candidate);
      if (out.length >= MAX_EXTRACTED_PDF_LINKS) return;
    }
  }

  const hexRegex = /\/URI\s*<([0-9A-Fa-f\s]+)>/g;
  while ((match = hexRegex.exec(source)) !== null) {
    const candidate = normalizeExtractedPdfUri(decodePdfHexString(match[1]));
    if (candidate && !seen.has(candidate)) {
      seen.add(candidate);
      out.push(candidate);
      if (out.length >= MAX_EXTRACTED_PDF_LINKS) return;
    }
  }
}

export function extractPdfTextAndLinksFromBase64(base64Data: string): {
  text: string;
  links: string[];
} {
  try {
    const buffer = Buffer.from(base64Data, "base64");
    if (!buffer.length) return { text: "", links: [] };

    const latin1 = buffer.toString("latin1");
    const links: string[] = [];
    const seenLinks = new Set<string>();
    collectPdfUriMatches(latin1, links, seenLinks);

    const streamRegex = /stream(?:\r\n|\n|\r)([\s\S]*?)(?:\r\n|\n|\r)?endstream/g;
    const operatorTexts: string[] = [];
    const fallbackTexts: string[] = [];

    let match: RegExpExecArray | null;
    while ((match = streamRegex.exec(latin1)) !== null) {
      const rawStream = Buffer.from(match[1], "latin1");
      if (!rawStream.length) continue;

      let decoded: string;
      let wasInflated = true;
      try {
        decoded = inflateSync(rawStream).toString("utf8");
      } catch {
        try {
          decoded = inflateRawSync(rawStream).toString("utf8");
        } catch {
          decoded = rawStream.toString("latin1");
          wasInflated = false;
        }
      }

      if (wasInflated) {
        collectPdfUriMatches(decoded, links, seenLinks);
      }

      const opText = extractPdfOperatorsText(decoded).trim();
      if (opText) {
        operatorTexts.push(opText);
      } else {
        const readable = extractReadableTextRuns(decoded).trim();
        if (readable) fallbackTexts.push(readable);
      }
    }

    const combined =
      operatorTexts.length > 0
        ? operatorTexts.join("\n")
        : fallbackTexts.join("\n");

    const normalized = combined
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    if (normalized) {
      return { text: clampInputText(normalized), links };
    }

    // Last-resort scan of uncompressed PDF body if no stream blocks yielded text
    const directOp = extractPdfOperatorsText(latin1)
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    return {
      text: directOp ? clampInputText(directOp) : "",
      links,
    };
  } catch {
    return { text: "", links: [] };
  }
}

export function extractLinksFromPdfBase64(base64Data: string): string[] {
  return extractPdfTextAndLinksFromBase64(base64Data).links;
}

export function extractTextFromPdfBase64(base64Data: string): string {
  const { text, links } = extractPdfTextAndLinksFromBase64(base64Data);
  if (!text) return "";

  const missingLinks = links.filter((link) => !text.includes(link));
  if (missingLinks.length === 0) {
    return text;
  }

  return clampInputText(
    `${text}\n\nEMBEDDED PDF LINKS:\n${missingLinks.map((link) => `- ${link}`).join("\n")}`
  );
}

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
  const geminiModels = getProviderConfig("gemini").models;
  let lastErr: unknown = new Error(
    "No Gemini models configured for transcription."
  );

  for (const modelOption of geminiModels) {
    const modelId = normalizeModelId(modelOption.id);
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: modelId,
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
        TRANSCRIPTION_TIMEOUT_MS,
        `Gemini document transcription (${modelId})`
      );
      const text = clampInputText(response.text || "");
      if (!text) {
        throw new Error(`Gemini (${modelId}) returned empty transcription.`);
      }
      return text;
    } catch (err) {
      lastErr = err;
    }
  }

  const formatted = formatGeminiError(lastErr);
  const error = new Error(formatted.message) as Error & { status?: number };
  error.status = (lastErr as { status?: number })?.status ?? formatted.status;
  throw error;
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
  localPdfText?: string;
  transcribedTextCache?: { value?: string };
  validate?: (data: T) => boolean;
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
          const parsed = parseModelJsonWithRepair<T>(raw);
          if (params.validate && !params.validate(parsed)) {
            throw new Error("Model returned an incomplete JSON payload.");
          }
          return {
            data: parsed,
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
    let extracted = "";
    if (params.inlineFile.mimeType === "application/pdf") {
      const localPdfText =
        params.localPdfText ??
        extractTextFromPdfBase64(params.inlineFile.base64Data);
      if (localPdfText.length >= MIN_LOCAL_PDF_TEXT_CHARS) {
        extracted = localPdfText;
      }
    }
    if (!extracted) {
      if (params.transcribedTextCache?.value) {
        extracted = params.transcribedTextCache.value;
      } else {
        extracted = await transcribeDocumentWithGemini(
          params.inlineFile.mimeType,
          params.inlineFile.base64Data
        );
        if (params.transcribedTextCache) {
          params.transcribedTextCache.value = extracted;
        }
      }
    }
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
      const parsed = parseModelJsonWithRepair<T>(content);
      if (params.validate && !params.validate(parsed)) {
        throw new Error("Model returned an incomplete JSON payload.");
      }
      return {
        data: parsed,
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
  validate?: (data: T) => boolean;
}): Promise<{ data: T; modelUsed: string }> {
  const provider: ProviderId = params.provider === "groq" ? "groq" : "gemini";
  const requestedModel =
    params.model.trim() || getDefaultModelForProvider(provider);

  if (!isAllowedProviderAndModel(provider, requestedModel)) {
    const err = new Error(
      `Model "${requestedModel}" is not enabled on the free tier for ${provider}.`
    ) as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  const localPdfText =
    params.inlineFile?.mimeType === "application/pdf"
      ? extractTextFromPdfBase64(params.inlineFile.base64Data)
      : undefined;
  const transcribedTextCache: { value?: string } = {};

  const candidates: Array<{ provider: ProviderId; model: string }> = [
    { provider, model: requestedModel },
  ];

  for (const modelOption of getProviderConfig(provider).models) {
    if (modelOption.id !== requestedModel) {
      candidates.push({ provider, model: modelOption.id });
    }
  }

  const altProvider: ProviderId = provider === "gemini" ? "groq" : "gemini";
  if (resolveServerProviderKey(altProvider) !== null) {
    for (const modelOption of getProviderConfig(altProvider).models) {
      candidates.push({ provider: altProvider, model: modelOption.id });
    }
  }

  let lastErr: unknown = new Error("No AI provider models configured.");
  for (const candidate of candidates) {
    try {
      return await runProviderAttempt<T>({
        provider: candidate.provider,
        model: candidate.model,
        prompt: params.prompt,
        inlineFile: params.inlineFile,
        localPdfText,
        transcribedTextCache,
        validate: params.validate,
      });
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr;
}
