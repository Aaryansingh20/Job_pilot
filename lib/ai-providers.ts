import type { ProviderId } from "@/types/job-pilot";

export type AIModelOption = {
  id: string;
  label: string;
  tier: string;
  description: string;
};

export type AIProviderConfig = {
  id: ProviderId;
  name: string;
  shortLabel: string;
  baseUrl?: string;
  models: AIModelOption[];
};

export const AI_PROVIDERS: AIProviderConfig[] = [
  {
    id: "gemini",
    name: "Google Gemini",
    shortLabel: "Gemini",
    models: [
      {
        id: "gemini-3.8-flash",
        label: "Gemini 3.8 Flash",
        tier: "Free Tier",
        description: "Fast multimodal model; native PDF + image reading",
      },
      {
        id: "gemini-3.5-flash",
        label: "Gemini 3.5 Flash",
        tier: "Free Tier",
        description: "Balanced multimodal reasoning & cover letters",
      },
      {
        id: "gemini-3.5-flash-lite",
        label: "Gemini 3.5 Flash-Lite",
        tier: "Free Tier",
        description: "Fastest lightweight Gemini free model",
      },
      {
        id: "gemini-3.1-flash-lite",
        label: "Gemini 3.1 Flash-Lite",
        tier: "Free Tier",
        description: "Lightweight backup Gemini free model",
      },
    ],
  },
  {
    id: "groq",
    name: "Groq",
    shortLabel: "Groq",
    baseUrl: "https://api.groq.com/openai/v1/chat/completions",
    models: [
      {
        id: "qwen/qwen3.8-27b",
        label: "Qwen 3.8 27B",
        tier: "Free Tier",
        description: "Fast structured reasoning on Groq",
      },
      {
        id: "openai/gpt-oss-20b",
        label: "GPT-OSS 20B",
        tier: "Free Tier",
        description: "Lightweight fast open-weights model on Groq",
      },
      {
        id: "openai/gpt-oss-120b",
        label: "GPT-OSS 120B",
        tier: "Free Tier",
        description: "High-capacity reasoning model on Groq",
      },
    ],
  },
];

export const DEFAULT_PROVIDER_ID: ProviderId = "gemini";
export const DEFAULT_MODEL_ID = "gemini-3.8-flash";

export function getProviderConfig(providerId: string): AIProviderConfig {
  return (
    AI_PROVIDERS.find((p) => p.id === providerId) ?? AI_PROVIDERS[0]
  );
}

export function getDefaultModelForProvider(providerId: ProviderId): string {
  return getProviderConfig(providerId).models[0]?.id ?? DEFAULT_MODEL_ID;
}

export function isAllowedProviderAndModel(
  providerId: string,
  modelId: string
): boolean {
  const provider = AI_PROVIDERS.find((p) => p.id === providerId);
  if (!provider) return false;
  return provider.models.some((m) => m.id === modelId);
}
