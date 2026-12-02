import type {
  ChatRequest,
  ChatResponse,
  FitVerdict,
  ProviderId,
  ProviderInfo,
  StoredDocument,
} from "@/types/job-pilot";

export const FALLBACK_PROVIDERS: ProviderInfo[] = [
  { id: "gemini", name: "Gemini", model: "gemini-3.8-flash", available: true },
  { id: "groq", name: "Groq", model: "qwen/qwen3.8-27b", available: true },
];

const SKILL_DICTIONARY = [
  "TypeScript",
  "JavaScript",
  "React",
  "Next.js",
  "Tailwind CSS",
  "Node.js",
  "Rust",
  "Python",
  "PostgreSQL",
  "GraphQL",
  "REST",
  "WebSockets",
  "Docker",
  "Kubernetes",
  "AWS",
  "CI/CD",
  "Playwright",
  "Accessibility",
  "Design Systems",
  "Observability",
  "Edge Caching",
  "Performance",
  "System Design",
  "Webhooks",
  "AI",
];

function extractSkills(text: string): string[] {
  const lower = text.toLowerCase();
  return SKILL_DICTIONARY.filter((skill) => lower.includes(skill.toLowerCase()));
}

export function simulateChatAnalysis(
  req: ChatRequest,
  roleHint?: string,
  companyHint?: string
): ChatResponse {
  const resumeSkills = extractSkills(req.resume_text);
  const jdSkills = extractSkills(req.job_description);
  const targetSkills =
    jdSkills.length > 0
      ? jdSkills
      : ["TypeScript", "React", "Next.js", "Tailwind CSS", "Performance"];

  const matched = targetSkills.filter((s) =>
    resumeSkills.some((r) => r.toLowerCase() === s.toLowerCase())
  );
  const missing = targetSkills.filter(
    (s) => !matched.some((m) => m.toLowerCase() === s.toLowerCase())
  );

  const ratio = targetSkills.length > 0 ? matched.length / targetSkills.length : 0.75;
  let fit_verdict: FitVerdict = "Partial Fit";
  if (ratio >= 0.8) fit_verdict = "Strong Fit";
  else if (ratio >= 0.55) fit_verdict = "Good Fit";
  else if (ratio < 0.3) fit_verdict = "Low Fit";

  const lastUserMsg =
    [...req.messages].reverse().find((m) => m.role === "user")?.content ?? "";
  const cleanRole = roleHint?.trim() || "Target Role";
  const cleanCompany = companyHint?.trim() || "the hiring team";

  const matchedList = matched.length > 0 ? matched : ["Core Software Engineering"];
  const missingList = missing;

  const tailoredResume = [
    `TAILORED RESUME PREVIEW (${cleanRole}${companyHint ? ` @ ${companyHint}` : ""})`,
    "================================================================",
    "GROUNDED KEYWORD ALIGNMENT",
    `• Emphasized Verified Skills: ${matchedList.join(", ")}`,
    missingList.length > 0
      ? `• Gaps to address in interview/projects (not fabricated): ${missingList.join(", ")}`
      : "• 100% of detected job requirements appear in your source resume.",
    "",
    "SOURCE RESUME (STRUCTURED & PRIORITIZED)",
    req.resume_text.trim(),
  ].join("\n");

  const coverLetter = [
    `Dear ${cleanCompany} Hiring Team,`,
    "",
    `I am applying for the ${cleanRole} position${companyHint ? ` at ${companyHint}` : ""}. Reviewing your role requirements, my background in ${matchedList.slice(0, 4).join(", ")} aligns directly with the outcomes your team is targeting.`,
    "",
    "Grounded in my resume experience, I have delivered production web platforms focused on measurable speed, maintainable TypeScript architecture, and resilient backend integrations—without relying on guesswork or inflated claims.",
    lastUserMsg
      ? `\nRegarding your prompt ("${lastUserMsg.slice(0, 90)}${lastUserMsg.length > 90 ? "..." : ""}"): I have prioritized those exact strengths in this draft.`
      : "",
    "",
    `Thank you for your consideration—I would welcome the opportunity to discuss how I can contribute to ${cleanCompany}.`,
    "",
    "Sincerely,",
    req.resume_text.split("\n")[0]?.trim() || "Candidate",
  ]
    .filter(Boolean)
    .join("\n");

  const reply = lastUserMsg.toLowerCase().includes("short")
    ? `Tightened the tailored summary and cover letter (${fit_verdict}). You match ${matched.length}/${targetSkills.length} detected skills.`
    : `Completed grounded fit analysis using ${req.provider} (Frontend Demo Mode). Verdict: ${fit_verdict} (${matched.length}/${targetSkills.length} JD keywords matched directly from your resume).`;

  return {
    provider_used: `${req.provider} (demo)`,
    reply,
    fit_verdict,
    fit_reasoning: `Matched ${matched.length} of ${targetSkills.length} detected requirements strictly from your provided resume text. ${
      missing.length > 0
        ? `Missing from source resume: ${missing.join(", ")}.`
        : "All detected keywords are backed by your source resume."
    }`,
    matched_skills: matchedList,
    missing_skills: missingList,
    tailored_resume: tailoredResume,
    cover_letter: coverLetter,
  };
}

export async function checkBackendHealth(apiBaseUrl: string): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1600);
    const res = await fetch(`${apiBaseUrl.replace(/\/$/, "")}/health`, {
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

export async function fetchProviders(apiBaseUrl: string): Promise<ProviderInfo[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${apiBaseUrl.replace(/\/$/, "")}/api/providers`, {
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
  apiBaseUrl: string,
  fallbackDocs: StoredDocument[]
): Promise<{ docs: StoredDocument[]; live: boolean }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${apiBaseUrl.replace(/\/$/, "")}/api/documents`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error("Backend unavailable");
    const docs = (await res.json()) as StoredDocument[];
    return { docs, live: true };
  } catch {
    return { docs: fallbackDocs, live: false };
  }
}

export async function ingestDocument(
  apiBaseUrl: string,
  file: File,
  provider?: ProviderId,
  allowDemoFallback = true
): Promise<{ doc: StoredDocument; live: boolean }> {
  const unsupportedTypes = ["video/", "audio/"];
  if (unsupportedTypes.some((prefix) => file.type.startsWith(prefix))) {
    throw new Error(
      "415 Unsupported Media Type: video and audio files are rejected."
    );
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error("File exceeds the 8 MB upload limit.");
  }

  try {
    const form = new FormData();
    form.append("file", file);
    if (provider) form.append("provider", provider);
    const res = await fetch(`${apiBaseUrl.replace(/\/$/, "")}/api/ingest`, {
      method: "POST",
      body: form,
    });
    if (!res.ok) {
      const msg = await res.text();
      throw new Error(msg || `Upload failed (${res.status})`);
    }
    const doc = (await res.json()) as StoredDocument;
    return { doc, live: true };
  } catch (err) {
    if (!allowDemoFallback) throw err;
    const isTextLike =
      file.type.startsWith("text/") ||
      file.name.endsWith(".txt") ||
      file.name.endsWith(".md");
    const extracted = isTextLike
      ? await file.text()
      : `[Demo Mode Extracted Preview for ${file.name}]\nParsed ${(file.size / 1024).toFixed(1)} KB (${file.type || "document"}).\nConnect the Rust backend on ${apiBaseUrl} for full PDF/DOCX/Vision OCR extraction.`;

    return {
      live: false,
      doc: {
        id: `doc-${Date.now()}`,
        filename: file.name,
        mime_type: file.type || "application/octet-stream",
        size_bytes: file.size,
        extracted_text: extracted,
        provider_used: provider ? `${provider} (demo)` : "local-demo",
        created_at: new Date().toISOString(),
      },
    };
  }
}

export async function runChatAnalysis(
  apiBaseUrl: string,
  payload: ChatRequest,
  options?: {
    roleHint?: string;
    companyHint?: string;
    allowDemoFallback?: boolean;
  }
): Promise<{ result: ChatResponse; live: boolean }> {
  try {
    const res = await fetch(`${apiBaseUrl.replace(/\/$/, "")}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const msg = await res.text();
      throw new Error(msg || `Chat request failed (${res.status})`);
    }
    const result = (await res.json()) as ChatResponse;
    return { result, live: true };
  } catch (err) {
    if (options?.allowDemoFallback === false) throw err;
    await new Promise((resolve) => setTimeout(resolve, 450));
    return {
      result: simulateChatAnalysis(
        payload,
        options?.roleHint,
        options?.companyHint
      ),
      live: false,
    };
  }
}
