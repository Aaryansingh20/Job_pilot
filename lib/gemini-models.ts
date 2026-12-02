export type GeminiModelOption = {
  id: string;
  label: string;
  tier: string;
  description: string;
};

export const GEMINI_FREE_MODELS: GeminiModelOption[] = [
  {
    id: "gemini-3.8-flash",
    label: "Gemini 3.8 Flash",
    tier: "Free · Recommended",
    description: "Newest fast multimodal model for PDF parsing & scoring",
  },
  {
    id: "gemini-3.5-flash",
    label: "Gemini 3.5 Flash",
    tier: "Free · Balanced",
    description: "Reliable multimodal reasoning & cover letter writing",
  },
  {
    id: "gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash-Lite",
    tier: "Free · Fastest",
    description: "Ultra-low latency for quick resume checks",
  },
  {
    id: "gemini-3.1-flash-lite",
    label: "Gemini 3.1 Flash-Lite",
    tier: "Free · Lightweight",
    description: "Lightweight free-tier fallback model",
  },
  {
    id: "gemini-3.7-flash",
    label: "Gemini 3.7 Flash",
    tier: "Free",
    description: "High-quality Flash iteration",
  },
  {
    id: "gemini-3.6-flash",
    label: "Gemini 3.6 Flash",
    tier: "Free",
    description: "Alternative Flash model option",
  },
];

export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
