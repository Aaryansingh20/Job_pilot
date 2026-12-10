# Job Pilot

**An AI-powered career workspace for live multi-source job discovery, conversational AI career coaching, unified ATS resume building, resume-to-profile auto-fill, and Duolingo-style interview preparation.**

[![Next.js](https://img.shields.io/badge/Next.js-16.4.6-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3.0-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4.3.3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Google Gemini](https://img.shields.io/badge/Google_Gemini-Free_Tier-4285F4?logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![Groq](https://img.shields.io/badge/Groq-Free_Tier-F55036)](https://groq.com/)
[![Rust Backend](https://img.shields.io/badge/Optional_Backend-Rust_Axum_0.8_+_SQLite-DEA584?logo=rust&logoColor=white)](./backend)

---

## Overview

**Job Pilot** brings the entire job search workflow into a single fast, theme-adaptive workspace powered by **Google Gemini** and **Groq** free-tier models:

- **Discover live roles** aggregated across public job APIs without brittle scraping.
- **Chat with AI Copilot** to search live jobs inline, extract details from uploaded PDF resumes, update your career profile in one click, and tailor applications.
- **Build ATS-ready resumes & cover letters** from scratch or from an uploaded PDF with drag-and-drop section ordering, live diff previews, and PDF export.
- **Manage your Career Profile** with a 6-pillar completeness meter, AI auto-fill, and live recruiter preview.
- **Practice interviews** in a gamified Duolingo-style AI Interview Coach with XP, streaks, hearts, rapid quizzes, and live mock interviews.
- **Audit ATS keywords, track applications, and inspect past AI runs** all in one place.

---

## Key Features Built So Far

### AI Copilot Hub (`/ai`)
- Full-bleed, theme-adaptive horizon glow and wave canvas with zero-clutter conversational layout.
- Open-ended AI chat paired with structured career workflows (job search, profile auto-fill, resume tailoring, and interview prep).
- **Inline Live Job Cards** powered directly by the multi-source job pipeline (`runMultiSourceJobPipeline`).
- **1-Click Resume PDF Upload & Auto-Fill** plus **1-Click Profile Updates** directly from chat.
- Live **Thinking** state with smooth streaming text reveal and smart-top scrolling.
- **Gemini & Groq brand symbols** with hover model tooltips and seamless provider/model switching.

### Find Jobs (`/jobs`)
- Live multi-source job aggregation with universal location parsing and filtering by **work mode (remote / hybrid / on-site)**, **experience level**, **employment type**, **date posted**, **salary**, and **source**.
- **On-demand live job detail hydration** (`/api/jobs/detail`) with **automatic non-English (e.g., German) to English translation** and a clear translation attribution banner.
- Honest **PDF resume fit scoring & match analysis** against any selected listing, plus direct handoff to tailoring and application tracking.

### Unified ATS Resume Builder (`/resume-builder`)
- Combined **upload-an-existing-PDF** or **create-from-scratch** studio in a single workspace.
- **10 ATS-optimized templates** (`Classic Chronological ATS`, `FAANG Single-Column`, `Modern Tech Minimal`, `Executive Impact`, `Startup Founding Builder`, `Graduate / Entry ATS`, `Product & Design Hybrid`, `Data & ML Specialist`, `Remote-First Async`, and `Academic & Research CV`).
- **Drag-and-drop section reordering** and embedded **PDF hyperlink extraction (`/URI`)** via `/api/pdf-links`.
- Live A4/Letter preview sheet with smooth **typewriter diff** highlighting and a **`What Changed`** summary.
- Job-specific **cover letter generation** and clean **Print / Save PDF** export.

### User Profile Studio (`/profile`)
- **6-pillar Profile Completeness Meter** tracking your readiness across core career sections.
- **AI Resume Auto-Fill** supporting PDF, image, and pasted text extraction (`/api/ai/extract-profile`).
- Full CRUD editors for **Basics**, **Links**, **Summary**, **Skills / Languages / Certifications chips**, **Experience**, **Projects**, and **Education**.
- Sticky **Live Recruiter Preview** card and **1-click sync** directly into the Resume Builder.

### Duolingo-Style AI Interview Coach (`/interview-prep`)
- **5-round mixed interactive lessons** combining multiple-choice questions (MCQ), **Talk to Coach** open-ended answers, and **True/False myth-busters**.
- Gamified progression with **XP**, **Streaks**, **3 Hearts**, **Coach Pilot** hints, and live AI answer grading (`/api/ai/interview-prep`).
- Dedicated **Rapid Quiz Sprint** mode and **Live AI Mock Chat** for STAR behavioral, technical, and system design prep.

### ATS Scanner, Applied To, History & Settings
- **ATS Scanner (`/ats-scanner`)**: Inspect resume keyword coverage, missing terms, and match gaps against job descriptions.
- **Applied To (`/applied`)**: Track applications, statuses, and saved tailored resumes/cover letters.
- **History (`/history`)**: Browse past AI runs, analyses, and ingested documents.
- **Settings (`/settings`)**: Configure default Gemini/Groq provider and model, typography, contrast, theme presets, custom hex colors, and base resume defaults.

### Theming, Performance & AI Model Cascade
- **Pure `#FFFFFF` Light Mode** (including the landing page with a vivid theme hero orb) and **solid matte `#111216` / `#171920` Dark Mode** surfaces.
- **6 curated theme presets** (`Mono`, `Aurora`, `Sunset`, `Ocean`, `Orchid`, `Ember`) plus **custom Background / Foreground / Accent hex themes** converted into cohesive OKLCH CSS variables (`lib/themes.ts`).
- **4 font families** (`Inter`, `Plus Jakarta Sans`, `JetBrains Mono`, `System UI`), configurable font size (`13px`–`18px`), and contrast toggle.
- **Zero-blur GPU-friendly scrolling** for smooth performance across long job lists and document previews.
- **Rate-limited Gemini + Groq free-tier model cascade** (`lib/ai-providers.ts` & `lib/rate-limit.ts`, enforcing up to `10 req/min` and `80 req/day` per client):
  - **Google Gemini**: `gemini-3.8-flash` (default), `gemini-3.5-flash`, `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`
  - **Groq**: `qwen/qwen3.8-27b`, `openai/gpt-oss-20b`, `openai/gpt-oss-120b`

---

## Architecture & Project Structure

```text
job_pilot/
├── app/                          # Next.js App Router pages, layouts & API route handlers
│   ├── ai/                       # AI Copilot Hub (/ai)
│   ├── jobs/                     # Find Jobs (/jobs) (+ /main alias)
│   ├── resume-builder/           # Unified ATS Resume Builder (/resume-builder) (+ /generator alias)
│   ├── profile/                  # User Profile Studio (/profile)
│   ├── interview-prep/           # Duolingo-Style AI Interview Coach (/interview-prep)
│   ├── ats-scanner/              # ATS Keyword Scanner (/ats-scanner)
│   ├── applied/                  # Application Tracker (/applied) (+ /job-tracker alias)
│   ├── history/                  # Past AI runs & ingested documents (/history)
│   ├── settings/                 # Theme, typography, AI provider & base resume settings (/settings)
│   ├── login/ & signup/          # Auth pages (with optional Google OAuth)
│   ├── search/route.ts           # Server-only free job aggregator endpoint (GET /search)
│   └── api/                      # Next.js Route Handlers (AI, jobs, locations, PDF links, auth)
├── components/                   # Shared UI chrome, sidebar, landing sections, theme picker
│   └── ui/                       # shadcn / Base UI primitives
├── hooks/                        # Client React hooks
├── lib/                          # Core domain logic & server utilities
│   ├── ai-providers.ts           # Gemini & Groq model catalog and validation
│   ├── ai-server.ts              # Unified server-side AI dispatch & fallback cascade
│   ├── free-job-aggregator.ts    # Public job APIs (Arbeitsagentur, Arbeitnow, Adzuna, Jooble)
│   ├── job-pipeline.ts           # Multi-source job aggregation, NLP scoring & filtering
│   ├── location-matcher.ts       # Universal city/state/country location parser & matcher
│   ├── resume-templates.ts       # 10 ATS resume template definitions & formatting rules
│   ├── themes.ts                 # 6 dark presets + OKLCH custom hex palette generator
│   ├── rate-limit.ts             # Per-client AI rate limiter (minute & daily caps)
│   ├── backend-client.ts         # Optional Rust backend HTTP client with graceful fallback
│   ├── job-pilot-store.tsx       # Client workspace state & persistence store
│   └── navigation.ts             # Sidebar navigation & route matching
├── types/
│   └── job-pilot.ts              # Shared TypeScript domain types
└── backend/                      # Optional Rust (Axum 0.8 + SQLite) API server
    ├── Cargo.toml
    └── src/                      # main.rs, auth.rs, db.rs, scraper.rs
```

### Key App Router Pages

| Route | View | Description |
| :--- | :--- | :--- |
| `/` | Landing Page | Product showcase with theme-adaptive hero orb and workspace entry |
| `/ai` | AI Copilot | Conversational AI hub with inline live job cards & 1-click resume/profile actions |
| `/jobs` | Find Jobs | Live multi-source job search, filters, translation hydration & PDF fit scoring |
| `/resume-builder` | Resume Builder | Upload-or-build ATS resume & cover letter studio with live diff & PDF export |
| `/profile` | User Profile | 6-pillar completeness meter, AI resume auto-fill, CRUD editors & recruiter preview |
| `/interview-prep` | Interview Coach | Duolingo-style 5-round lessons, XP/streaks/hearts, rapid quiz & live mock chat |
| `/ats-scanner` | ATS Scanner | Resume-vs-job keyword coverage and gap analysis |
| `/applied` | Applied To | Application status pipeline and saved tailored documents |
| `/history` | History | Past AI runs and ingested documents log |
| `/settings` | Settings | Gemini/Groq model selection, 6 theme presets, custom hex colors & fonts |

### Key API Routes

| Endpoint | Method(s) | Purpose |
| :--- | :--- | :--- |
| `/api/ai/assistant` | `POST` | AI Copilot chat, inline live job search, and career tool orchestration |
| `/api/ai/analyze` | `POST` | Honest PDF/text resume fit scoring and job match analysis |
| `/api/ai/create-resume` | `POST` | Tailored ATS resume & cover letter generation with diff summary |
| `/api/ai/extract-profile` | `POST` | Multimodal AI extraction from PDF, image, or text resumes into structured profile fields |
| `/api/ai/interview-prep` | `POST` | Interactive interview lesson generation, Coach Pilot grading, and mock chat |
| `/api/jobs` | `GET` | Multi-source job pipeline query with location, work mode, experience, date & salary filters |
| `/api/jobs/detail` | `GET` / `POST` | On-demand live job detail hydration and automatic non-English to English translation |
| `/api/locations` | `GET` | Universal city/region/country location autocomplete powered by `country-state-city` |
| `/api/pdf-links` | `POST` | Extracts embedded `/URI` hyperlinks from uploaded PDF resumes |
| `/api/auth/google` & `/api/auth/google/callback` | `GET` | Google OAuth 2.0 sign-in flow |
| `/search` | `GET` | Server-only free job aggregator (`arbeitsagentur`, `arbeitnow`, optional `adzuna` & `jooble`) |

---

## Tech Stack

### Frontend & Full-Stack Framework (`package.json`)
- **Framework**: Next.js `16.4.6` (App Router)
- **UI Runtime**: React `19.3.0`, React DOM `19.3.0`
- **Language**: TypeScript `^5`
- **Styling**: Tailwind CSS `4.3.3` (`@tailwindcss/turbopack` `4.3.3`), `tw-animate-css` `^1.4.0`
- **UI Primitives & Icons**: `@base-ui/react` `^1.9.0`, `shadcn` `^4.23.1`, `class-variance-authority` `^0.7.1`, `lucide-react` `^1.85.0`
- **AI SDKs & Providers**: `@google/genai` `^3.6.1` (Google Gemini Free Tier) + Groq OpenAI-compatible API
- **Geo / Location Data**: `country-state-city` `^3.2.1`
- **Linting**: ESLint `^9`, `eslint-config-next` `16.4.6`

### Optional Rust Backend (`backend/Cargo.toml`)
- **HTTP Server**: `axum` `0.8`, `tokio` `1`, `tower-http` `0.6` (CORS)
- **Database**: `rusqlite` `0.32` (bundled SQLite)
- **HTTP Client & Utilities**: `reqwest` `0.12` (`rustls-tls`), `serde` `1`, `chrono` `0.4`, `uuid` `1`, `sha2` `0.10`

---

## Getting Started

### Prerequisites
- **Node.js 20+** and **npm**
- A free **Google Gemini API key** (`GEMINI_API_KEY`) and/or **Groq API key** (`GROQ_API_KEY`) for AI features
- *(Optional)* **Rust toolchain** (`cargo`) if you want to run the optional `backend/` service

### 1. Clone & Install

```bash
git clone <your-repo-url>
cd job_pilot
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and add your keys:

```bash
cp .env.example .env.local
```

```env
# AI Providers (add at least one to enable AI Copilot, Resume Builder, Profile Auto-Fill & Interview Coach)
GEMINI_API_KEY=your_gemini_api_key
GROQ_API_KEY=your_groq_api_key

# Optional: Google OAuth 2.0 ("Continue with Google")
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
NEXT_PUBLIC_GOOGLE_CLIENT_ID=
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Optional: Additional Free Job Aggregator Sources (gracefully skipped if omitted)
# Adzuna: https://developer.adzuna.com
ADZUNA_APP_ID=
ADZUNA_APP_KEY=
# Jooble: https://jooble.org/api/about
JOOBLE_KEY=

# Optional: Distributed Redis caching/rate-limiting (Upstash)
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```

> **Note:** `arbeitsagentur` and `arbeitnow` work out of the box in `GET /search` and `/api/jobs` with zero API keys. Any omitted optional provider key is cleanly skipped without failing requests.

### 3. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

You can also test the free job aggregator endpoint directly:

```bash
curl "http://localhost:3000/search?q=developer&city=Dresden"
```

### 4. Typecheck, Lint & Production Build

```bash
npx tsc --noEmit
npm run lint
npm run build
npm run start
```

### 5. Optional: Run the Rust Backend

The Next.js app works standalone out of the box. To run the optional Rust/SQLite backend (`http://127.0.0.1:8080`):

```bash
cd backend
cp .env.example .env
# Configure PORT, DATABASE_PATH, GEMINI_API_KEY, GROQ_API_KEY in backend/.env
cargo run
```
