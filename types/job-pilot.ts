import type {
  AccentColorId,
  ContrastMode,
  DarkPresetId,
  FontFamilyId,
  FontSizePx,
  ThemeMode,
} from "@/lib/themes";

export type ProviderId = "gemini" | "groq";

export type ProviderInfo = {
  id: ProviderId;
  name: string;
  model: string;
  available: boolean;
};

export type StoredDocument = {
  id: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  extracted_text: string;
  provider_used?: string | null;
  created_at: string;
};

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
};

export type FitVerdict = "Strong Fit" | "Good Fit" | "Partial Fit" | "Low Fit";

export type ResumeTemplateId =
  | "classic-ats"
  | "modern-tech"
  | "executive-impact"
  | "graduate-ats"
  | "product-hybrid"
  | "academic-cv";

export type UserAccount = {
  id: string;
  name: string;
  email: string;
  target_role?: string;
  created_at: string;
};

export type PlatformStats = {
  total_users: number;
  total_jobs_cached: number;
  total_applied: number;
  total_runs: number;
};

export type JobListing = {
  id: string;
  title: string;
  company: string;
  companyInitials: string;
  accentColor: string;
  location: string;
  workMode: "Remote" | "Hybrid" | "On-site";
  employmentType: string;
  experienceLevel: string;
  team: string;
  salaryRange: string;
  postedAgo: string;
  source: string;
  sourceUrl?: string;
  tags: string[];
  summary: string;
  highlights: { label: string; value: string }[];
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
  fullDescription: string;
};

export type ChatRequest = {
  provider: ProviderId;
  resume_text: string;
  job_description: string;
  messages: ChatMessage[];
};

export type ChatResponse = {
  provider_used: string;
  reply: string;
  fit_verdict: FitVerdict;
  fit_reasoning: string;
  resume_quality_score?: number;
  job_match_score?: number;
  resume_feedback?: string[];
  extracted_resume_text?: string;
  matched_skills: string[];
  missing_skills: string[];
  tailored_resume: string;
  cover_letter: string;
};

export type ApplicationStatus = "Applied" | "Interview" | "Offer" | "Rejected";

export type AppliedJob = {
  id: string;
  role: string;
  company: string;
  location?: string;
  salary_range?: string;
  source_url?: string;
  status: ApplicationStatus;
  fit_verdict: FitVerdict;
  resume_quality_score?: number;
  job_match_score?: number;
  matched_skills: string[];
  missing_skills: string[];
  tailored_resume: string;
  cover_letter: string;
  job_description: string;
  notes?: string;
  saved_at: string;
  updated_at: string;
};

export type RunHistoryEntry = {
  id: string;
  role: string;
  company: string;
  provider: ProviderId;
  gemini_model?: string;
  resume_text: string;
  job_description: string;
  messages: ChatMessage[];
  result: ChatResponse;
  created_at: string;
};

export type JobPilotSettings = {
  name: string;
  email: string;
  targetRole: string;
  defaultProvider: ProviderId;
  defaultModel: string;
  defaultGeminiModel: string;
  apiBaseUrl: string;
  defaultResumeText: string;
  darkMode: boolean;
  themeMode: ThemeMode;
  contrastMode: ContrastMode;
  fontFamily: FontFamilyId;
  fontSizePx: FontSizePx;
  darkPreset: DarkPresetId;
  customBgHex: string;
  customFgHex: string;
  customAccentHex: string;
  accentColor: AccentColorId;
  demoModeFallback: boolean;
};

export type BackendHealth = {
  status: "online" | "demo" | "checking";
  message: string;
};

export type ProfileExperienceItem = {
  id: string;
  role: string;
  company: string;
  location: string;
  duration: string;
  highlights: string[];
};

export type ProfileProjectItem = {
  id: string;
  name: string;
  techStack: string;
  link?: string;
  description: string;
};

export type ProfileEducationItem = {
  id: string;
  degree: string;
  institution: string;
  year: string;
  details?: string;
};

export type ProfileExperienceLevel = "Junior" | "Mid-level" | "Senior" | "Lead / Staff";
export type ProfileWorkPreference = "Remote" | "Hybrid" | "On-site" | "Any";

export type UserProfile = {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  targetRole: string;
  experienceLevel: ProfileExperienceLevel;
  workPreference: ProfileWorkPreference;
  portfolioUrl: string;
  githubUrl: string;
  linkedinUrl: string;
  summary: string;
  skills: string[];
  experiences: ProfileExperienceItem[];
  projects: ProfileProjectItem[];
  education: ProfileEducationItem[];
  languages: string[];
  certifications: string[];
  rawResumeText: string;
  avatarPreset?: string;
  avatarUrl?: string;
  coverPreset?: string;
  coverUrl?: string;
  updatedAt: string;
};
