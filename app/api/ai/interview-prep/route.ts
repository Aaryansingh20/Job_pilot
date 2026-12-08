import { NextResponse } from "next/server";
import { getDefaultModelForProvider } from "@/lib/ai-providers";
import {
  clampInputText,
  generateStructuredJsonWithProvider,
} from "@/lib/ai-server";
import {
  checkAndConsumeRateLimit,
  getClientIdentifier,
} from "@/lib/rate-limit";
import type { ProviderId } from "@/types/job-pilot";

type InterviewPrepMode = "start-chat" | "chat-turn" | "generate-quiz";

type StartChatPayload = {
  question: string;
  hint: string;
  keyPoints: string[];
};

type ChatTurnPayload = {
  score: number;
  verdict: string;
  strengths: string[];
  improvements: string[];
  idealTakeaway: string;
  nextQuestion: string;
  nextHint: string;
};

type QuizQuestionPayload = {
  id: string;
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};

type GenerateQuizPayload = {
  questions: QuizQuestionPayload[];
};

type HistoryItem = {
  role?: unknown;
  content?: unknown;
  question?: unknown;
  answer?: unknown;
};

function sanitizeLine(value: unknown, maxChars = 200): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\r\n]+/g, " ").trim().slice(0, maxChars).trim();
}

function sanitizeStringArray(values: unknown, maxItems = 6): string[] {
  if (!Array.isArray(values)) return [];
  return values
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, maxItems);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function formatHistoryBlock(rawHistory: unknown): string {
  if (!Array.isArray(rawHistory) || rawHistory.length === 0) {
    return "No prior conversation turns.";
  }

  const lines: string[] = [];
  for (const entry of rawHistory.slice(-10)) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as HistoryItem;
    if (isNonEmptyString(item.question) || isNonEmptyString(item.answer)) {
      if (isNonEmptyString(item.question)) {
        lines.push(`Interviewer: ${clampInputText(item.question).slice(0, 600)}`);
      }
      if (isNonEmptyString(item.answer)) {
        lines.push(`Candidate: ${clampInputText(item.answer).slice(0, 1200)}`);
      }
      continue;
    }
    if (isNonEmptyString(item.content)) {
      const speaker =
        item.role === "user" || item.role === "candidate"
          ? "Candidate"
          : "Interviewer";
      lines.push(`${speaker}: ${clampInputText(item.content).slice(0, 1000)}`);
    }
  }

  return lines.length > 0 ? lines.join("\n") : "No prior conversation turns.";
}

function resolveProviderUsed(
  modelUsed: string,
  fallbackProvider: ProviderId
): ProviderId {
  if (modelUsed.startsWith("groq")) return "groq";
  if (modelUsed.startsWith("gemini")) return "gemini";
  return fallbackProvider;
}

function isValidStartChatPayload(data: StartChatPayload): boolean {
  if (!data || typeof data !== "object") return false;
  if (!isNonEmptyString(data.question) || !isNonEmptyString(data.hint)) {
    return false;
  }
  if (!Array.isArray(data.keyPoints) || data.keyPoints.length === 0) {
    return false;
  }
  return data.keyPoints.every((point) => isNonEmptyString(point));
}

function isValidChatTurnPayload(data: ChatTurnPayload): boolean {
  if (!data || typeof data !== "object") return false;
  if (
    typeof data.score !== "number" ||
    !Number.isFinite(data.score) ||
    data.score < 0 ||
    data.score > 100
  ) {
    return false;
  }
  if (
    !isNonEmptyString(data.verdict) ||
    !isNonEmptyString(data.idealTakeaway) ||
    !isNonEmptyString(data.nextQuestion) ||
    !isNonEmptyString(data.nextHint)
  ) {
    return false;
  }
  if (
    !Array.isArray(data.strengths) ||
    !data.strengths.every((item) => typeof item === "string")
  ) {
    return false;
  }
  if (
    !Array.isArray(data.improvements) ||
    !data.improvements.every((item) => typeof item === "string")
  ) {
    return false;
  }
  return true;
}

function isValidGenerateQuizPayload(data: GenerateQuizPayload): boolean {
  if (!data || typeof data !== "object") return false;
  if (!Array.isArray(data.questions) || data.questions.length === 0) {
    return false;
  }
  return data.questions.every((q) => {
    if (!q || typeof q !== "object") return false;
    if (!isNonEmptyString(q.question) || !isNonEmptyString(q.explanation)) {
      return false;
    }
    if (
      !Array.isArray(q.options) ||
      q.options.length !== 4 ||
      !q.options.every((opt) => isNonEmptyString(opt))
    ) {
      return false;
    }
    if (
      typeof q.correctIndex !== "number" ||
      !Number.isInteger(q.correctIndex) ||
      q.correctIndex < 0 ||
      q.correctIndex > 3
    ) {
      return false;
    }
    return true;
  });
}

export async function POST(request: Request) {
  const clientId = getClientIdentifier(request);
  const rate = checkAndConsumeRateLimit(clientId);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: rate.reason ?? "Rate limit exceeded",
        retryAfterSeconds: rate.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSeconds ?? 60),
          "X-RateLimit-Remaining-Minute": "0",
          "X-RateLimit-Remaining-Day": String(rate.remainingDay),
        },
      }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const mode = body.mode as InterviewPrepMode;
  if (
    mode !== "start-chat" &&
    mode !== "chat-turn" &&
    mode !== "generate-quiz"
  ) {
    return NextResponse.json(
      {
        error:
          'Invalid mode. Expected "start-chat", "chat-turn", or "generate-quiz".',
      },
      { status: 400 }
    );
  }

  const provider: ProviderId = body.provider === "groq" ? "groq" : "gemini";
  const requestedModel =
    typeof body.model === "string" && body.model.trim()
      ? body.model.trim()
      : getDefaultModelForProvider(provider);

  const role = sanitizeLine(body.role, 160);
  const company = sanitizeLine(body.company, 160);
  const level = sanitizeLine(body.level, 80);
  const topic = sanitizeLine(body.topic, 160);

  if (!role || !level || !topic) {
    return NextResponse.json(
      { error: "role, level, and topic are required." },
      { status: 400 }
    );
  }

  const rateLimitHeaders = {
    "X-RateLimit-Remaining-Minute": String(rate.remainingMinute),
    "X-RateLimit-Remaining-Day": String(rate.remainingDay),
  };

  try {
    if (mode === "start-chat") {
      const prompt = `You are an expert technical & behavioral interview coach conducting a realistic mock interview.

INTERVIEW CONTEXT:
- Target Role: ${role}
- Company: ${company || "Not specified"}
- Experience Level: ${level}
- Focus Topic: ${topic}

Generate the opening interview question tailored to this exact role, level, and topic (and company style if provided).
Also provide a concise coaching hint and 3-5 key points a strong answer should cover.

Return ONLY valid JSON matching this exact schema:
{
  "question": "Clear, realistic opening interview question",
  "hint": "Concise 1-2 sentence hint to guide the candidate without giving away the full answer",
  "keyPoints": ["Key concept or point 1", "Key concept or point 2", "Key concept or point 3"]
}`;

      const { data, modelUsed } =
        await generateStructuredJsonWithProvider<StartChatPayload>({
          provider,
          model: requestedModel,
          prompt,
          validate: isValidStartChatPayload,
        });

      return NextResponse.json(
        {
          question: data.question.trim(),
          hint: data.hint.trim(),
          keyPoints: sanitizeStringArray(data.keyPoints, 6),
          modelUsed,
          providerUsed: resolveProviderUsed(modelUsed, provider),
          rateLimit: { remainingDay: rate.remainingDay },
        },
        { headers: rateLimitHeaders }
      );
    }

    if (mode === "chat-turn") {
      const question = clampInputText(
        typeof body.question === "string" ? body.question : ""
      ).slice(0, 2000);
      const answer = clampInputText(
        typeof body.answer === "string" ? body.answer : ""
      ).slice(0, 6000);

      if (!question || !answer) {
        return NextResponse.json(
          { error: "question and answer are required for chat-turn mode." },
          { status: 400 }
        );
      }

      const historyBlock = formatHistoryBlock(body.history);
      const prompt = `You are an expert interview evaluator and coach conducting a live mock interview.

INTERVIEW CONTEXT:
- Target Role: ${role}
- Company: ${company || "Not specified"}
- Experience Level: ${level}
- Focus Topic: ${topic}

PRIOR CONVERSATION:
${historyBlock}

CURRENT QUESTION:
${question}

CANDIDATE'S ANSWER:
${answer}

Evaluate the candidate's answer honestly and constructively for the target role and level, then ask a natural follow-up or next interview question with a brief hint.

Return ONLY valid JSON matching this exact schema:
{
  "score": 0-100 integer,
  "verdict": "Short 2-4 word verdict such as Strong Answer, Good Foundation, Needs Depth, or Off Target",
  "strengths": ["2-3 specific things the candidate did well"],
  "improvements": ["2-3 concrete, actionable improvements or missing points"],
  "idealTakeaway": "2-3 sentence summary of what an ideal high-scoring answer includes",
  "nextQuestion": "Next interview question or probing follow-up",
  "nextHint": "Concise 1-2 sentence hint for the next question"
}`;

      const { data, modelUsed } =
        await generateStructuredJsonWithProvider<ChatTurnPayload>({
          provider,
          model: requestedModel,
          prompt,
          validate: isValidChatTurnPayload,
        });

      const clampedScore = Math.max(
        0,
        Math.min(100, Math.round(Number(data.score) || 0))
      );

      return NextResponse.json(
        {
          score: clampedScore,
          verdict: data.verdict.trim(),
          strengths: sanitizeStringArray(data.strengths, 5),
          improvements: sanitizeStringArray(data.improvements, 5),
          idealTakeaway: data.idealTakeaway.trim(),
          nextQuestion: data.nextQuestion.trim(),
          nextHint: data.nextHint.trim(),
          modelUsed,
          providerUsed: resolveProviderUsed(modelUsed, provider),
          rateLimit: { remainingDay: rate.remainingDay },
        },
        { headers: rateLimitHeaders }
      );
    }

    // mode === "generate-quiz"
    const rawCount = Number(body.count);
    const count = Number.isFinite(rawCount)
      ? Math.max(1, Math.min(15, Math.round(rawCount)))
      : 5;

    const prompt = `You are an expert technical & career interview tutor creating a multiple-choice practice quiz.

QUIZ CONTEXT:
- Target Role: ${role}
- Company: ${company || "Not specified"}
- Experience Level: ${level}
- Focus Topic: ${topic}
- Question Count: ${count}

Create ${count} high-signal, realistic multiple-choice interview questions calibrated to the role, level, and topic.
Each question MUST have exactly 4 distinct options and a valid 0-based correctIndex (0, 1, 2, or 3).

Return ONLY valid JSON matching this exact schema:
{
  "questions": [
    {
      "id": "q-1",
      "topic": "${topic}",
      "question": "Clear interview quiz question",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Concise explanation of why the correct option is right and why others fall short"
    }
  ]
}`;

    const { data, modelUsed } =
      await generateStructuredJsonWithProvider<GenerateQuizPayload>({
        provider,
        model: requestedModel,
        prompt,
        validate: isValidGenerateQuizPayload,
      });

    const questions = data.questions.slice(0, count).map((q, index) => ({
      id: isNonEmptyString(q.id) ? q.id.trim() : `q-${index + 1}`,
      topic: isNonEmptyString(q.topic) ? q.topic.trim() : topic,
      question: q.question.trim(),
      options: q.options.slice(0, 4).map((opt) => opt.trim()),
      correctIndex: q.correctIndex,
      explanation: q.explanation.trim(),
    }));

    return NextResponse.json(
      {
        questions,
        modelUsed,
        providerUsed: resolveProviderUsed(modelUsed, provider),
        rateLimit: { remainingDay: rate.remainingDay },
      },
      { headers: rateLimitHeaders }
    );
  } catch (err) {
    const status =
      typeof (err as { status?: number })?.status === "number"
        ? (err as { status: number }).status
        : 500;
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Interview prep generation failed.",
      },
      { status }
    );
  }
}
