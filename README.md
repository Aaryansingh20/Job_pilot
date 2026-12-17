# Job Pilot

**An AI-powered career workspace for live multi-source job discovery, conversational AI career coaching, unified ATS resume building, resume-to-profile auto-fill, and gamified interactive interview preparation.**

[![Next.js](https://img.shields.io/badge/Next.js-16.4.6-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3.0-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4.3.3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Rust Backend](https://img.shields.io/badge/Backend-Rust_Axum_0.8_+_SQLite-DEA584?logo=rust&logoColor=white)](./backend)
[![Google Gemini](https://img.shields.io/badge/Google_Gemini-Free_Tier-4285F4?logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![Groq](https://img.shields.io/badge/Groq-Free_Tier-F55036)](https://groq.com/)

---

## Overview

**Job Pilot** brings the entire job search workflow into a single fast, theme-adaptive workspace powered by a **Next.js 16 frontend** and a **Rust (Axum 0.8 + SQLite) backend**:

- **Discover 21,000+ live roles** aggregated across 16+ public job boards and ATS feeds (Arbeitsagentur, Arbeitnow, Greenhouse, Ashby, Lever, Recruitee, Remotive, RemoteOK, Himalayas, Jobicy, We Work Remotely, SwissDevJobs, GermanTechJobs, DevITjobs, Berlin Startup Jobs, Working Nomads, plus optional Adzuna & Jooble).
- **Chat with AI Copilot** to search live jobs inline, extract details from uploaded PDF resumes, update your career profile in one click, and tailor applications.
- **Build ATS-ready resumes & cover letters** from scratch or from an uploaded PDF with drag-and-drop section ordering, live diff previews, and PDF export.
- **Manage your Career Profile** with a 6-pillar completeness meter, AI auto-fill, and live recruiter preview.
- **Practice interviews** in a gamified interactive AI Interview Coach with XP, streaks, hearts, rapid quizzes, and live mock interviews.
- **Audit ATS keywords, track applications, and inspect past AI runs** persisted in SQLite.

---

## Architecture & Project Structure

All API, authentication, scraping, SQLite persistence, and AI provider logic runs in the **Rust backend (`backend/`)**. Next.js (`next.config.ts`) acts as the UI layer and proxies `/api/*` and `/search` to `BACKEND_URL` (default `http://127.0.0.1:8080`).

```text
job_pilot/
├── app/                          # Next.js 16 App Router pages & layouts
│   ├── page.tsx                  # Landing page with globe hero & scroll-pop cards
│   ├── ai/                       # AI Copilot Hub (/ai)
│   ├── jobs/                     # Find Jobs (/jobs) (+ /main alias)
│   ├── resume-builder/           # Unified ATS Resume Builder (/resume-builder) (+ /generator alias)
│   ├── profile/                  # User Profile Studio (/profile)
│   ├── interview-prep/           # Gamified AI Interview Coach (/interview-prep)
│   ├── ats-scanner/              # ATS Keyword Scanner (/ats-scanner)
│   ├── applied/                  # Application Tracker (/applied) (+ /job-tracker alias)
│   ├── salary-insights/          # Salary insights view (/salary-insights)
│   ├── history/                  # Past AI runs & ingested documents (/history)
│   ├── settings/                 # Theme, typography, AI provider & base resume settings (/settings)
│   └── login/ & signup/          # Auth pages with video background & Google OAuth
├── components/                   # Shared UI chrome, sidebar, landing sections, auth forms, theme picker
│   └── ui/                       # shadcn / Base UI primitives
├── hooks/                        # Client React hooks
├── lib/                          # Client workspace state, theme system, templates & backend helpers
├── types/                        # Shared TypeScript domain types
├── next.config.ts                # Proxies /api/* and /search to BACKEND_URL (+ optional Weglot)
└── backend/                      # Rust (Axum 0.8 + bundled SQLite) API server
    ├── Cargo.toml
    └── src/
        ├── main.rs               # Axum router, health, stats, applied jobs & run history handlers
        ├── db.rs                 # SQLite schema & initialization (auto-creates DB on startup)
        ├── auth.rs               # Argon2 password auth & session tokens
        ├── oauth.rs              # Google OAuth 2.0 flow (/api/auth/google & callback)
        ├── scraper.rs            # Multi-source job pipeline, ranking, LinkedIn pacing & SQLite cache
        ├── scraper/corpus.rs     # 16+ live job board & ATS feed fetchers
        ├── details.rs            # On-demand live job detail hydration & translation
        ├── locations.rs          # Location autocomplete API
        ├── search.rs             # Free job aggregator endpoint (/search)
        ├── ai.rs                 # Unified Gemini & Groq provider client with fallback cascade
        ├── ai_handlers.rs        # Analyze, resume builder, profile extractor, interview prep & PDF links
        └── assistant.rs          # AI Copilot chat & inline job search orchestration
```

### Key App Router Pages

| Route | View | Description |
| :--- | :--- | :--- |
| `/` | Landing Page | Editorial landing page with interactive globe hero and scroll-pop feature cards |
| `/ai` | AI Copilot | Conversational AI hub with inline live job cards & 1-click resume/profile actions |
| `/jobs` | Find Jobs | Live multi-source job search, filters, detail hydration & PDF fit scoring |
| `/resume-builder` | Resume Builder | Upload-or-build ATS resume & cover letter studio with live diff & PDF export |
| `/profile` | User Profile | 6-pillar completeness meter, AI resume auto-fill, CRUD editors & recruiter preview |
| `/interview-prep` | Interview Coach | Gamified 5-round lessons, XP/streaks/hearts, rapid quiz & live mock chat |
| `/ats-scanner` | ATS Scanner | Resume-vs-job keyword coverage and gap analysis |
| `/applied` | Applied To | Application status pipeline and saved tailored documents |
| `/history` | History | Past AI runs and ingested documents log |
| `/settings` | Settings | Gemini/Groq model selection, theme presets, custom hex colors & fonts |
| `/login`, `/signup` | Authentication | Frosted dark-glass auth pages with video background and Google OAuth 2.0 |

### Rust Backend API Routes

| Endpoint | Method(s) | Purpose |
| :--- | :--- | :--- |
| `/health` | `GET` | Server health, DB status, and available AI providers |
| `/api/auth/signup`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me` | `POST` / `GET` | Email/password authentication (Argon2 + session tokens) |
| `/api/auth/google`, `/api/auth/google/callback` | `GET` | Google OAuth 2.0 sign-in flow |
| `/api/jobs` | `GET` | Multi-source job pipeline query with location, work mode, experience, date & salary filters |
| `/api/jobs/detail` | `GET` | On-demand live job detail hydration and automatic non-English to English translation |
| `/api/locations` | `GET` | Location autocomplete |
| `/api/ai/assistant` | `POST` | AI Copilot chat, inline live job search, and career tool orchestration |
| `/api/ai/analyze` | `POST` | Honest PDF/text resume fit scoring and job match analysis |
| `/api/ai/create-resume` | `POST` | Tailored ATS resume & cover letter generation with diff summary |
| `/api/ai/extract-profile` | `POST` | Multimodal AI extraction from PDF, image, or text resumes into structured profile fields |
| `/api/ai/interview-prep` | `POST` | Interactive interview lesson generation, Coach Pilot grading, and mock chat |
| `/api/pdf-links` | `POST` | Extracts embedded `/URI` hyperlinks from uploaded PDF resumes |
| `/api/applied` | `GET` / `POST` / `PATCH` / `DELETE` | Persisted application tracker CRUD |
| `/api/history` | `GET` / `POST` / `DELETE` | Persisted AI run history |
| `/api/stats`, `/api/providers`, `/api/documents` | `GET` | Platform stats, available AI providers, and ingested documents |
| `/search` | `GET` | Free job aggregator endpoint |

---

## Tech Stack

- **Frontend**: Next.js `16.4.6`, React `19.3.0`, TypeScript `^5`, Tailwind CSS `4.3.3`, `@base-ui/react`, `shadcn`, `lucide-react`, `@weglot/translate-react` (optional)
- **Backend**: Rust (`axum` `0.8`, `tokio` `1`, `rusqlite` `0.32` bundled SQLite, `reqwest` `0.12` with `rustls-tls`, `argon2` `0.5`, `tower-http` `0.6`)
- **AI Providers**: Google Gemini API & Groq API (free-tier compatible cascade)

---

## Getting Started (Local Development)

### Prerequisites
- **Node.js 20+** and **npm**
- **Rust toolchain** (`cargo`)
- At least one AI API key: **Google Gemini** (`GEMINI_API_KEY`) and/or **Groq** (`GROQ_API_KEY`)

### 1. Clone & Install Frontend Dependencies

```bash
git clone https://github.com/Aaryansingh20/Job_pilot.git
cd Job_pilot
npm install
```

### 2. Configure Environment Variables

Create `backend/.env` (copy from `backend/.env.example`):

```env
PORT=8080
DATABASE_PATH=data/job_pilot.db

# AI providers (at least one required for AI features)
GEMINI_API_KEY=your_gemini_api_key
GROQ_API_KEY=your_groq_api_key

# Optional: Google OAuth 2.0 ("Continue with Google")
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Optional: Additional free job APIs
ADZUNA_APP_ID=
ADZUNA_APP_KEY=
JOOBLE_KEY=
```

*(Optional)* Create `.env.local` in the repo root if you customize `BACKEND_URL` or enable Weglot:

```env
BACKEND_URL=http://127.0.0.1:8080
WEGLOT_API_KEY=
```

### 3. Run Both Servers Locally

In **Terminal 1** (Rust Backend on `http://127.0.0.1:8080`):

```bash
cd backend
cargo run
```

In **Terminal 2** (Next.js Frontend on `http://localhost:3000`):

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Production Deployment

Deploy as a **monorepo** (same GitHub repo, two services):

1. **Rust Backend (`backend/`)** → Deploy on a persistent server host (**Render**, **Railway**, or **Fly.io**):
   - Set **Root Directory** to `backend`.
   - Attach a **Persistent Disk / Volume** mounted at `/data` and set `DATABASE_PATH=/data/job_pilot.db` so SQLite data survives redeploys.
   - Add `GEMINI_API_KEY`, `GROQ_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXT_PUBLIC_APP_URL` (your live Vercel URL), and optional `ADZUNA_*` / `JOOBLE_KEY`.
2. **Next.js Frontend (root `.`)** → Deploy on **Vercel**:
   - Import the repo as a single **Next.js** project (Root Directory `.`).
   - Add `BACKEND_URL=https://<your-rust-backend-url>` (and optional `WEGLOT_API_KEY`).
3. **Google OAuth Callback**:
   - In Google Cloud Console, add `https://<your-frontend-domain>/api/auth/google/callback` as an Authorized Redirect URI.
