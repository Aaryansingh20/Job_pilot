---
title: Job Pilot Backend
emoji: ✈️
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
pinned: false
---

# Job Pilot — Rust (Axum 0.8 + SQLite) Backend

Docker-ready Rust API server powering **Job Pilot** (`https://job-pilot-sand.vercel.app`).

## Required Secrets / Variables (Hugging Face Space Settings)

- `GEMINI_API_KEY` — Google Gemini API key
- `GROQ_API_KEY` — Groq API key
- `GOOGLE_CLIENT_ID` — Google OAuth 2.0 Client ID
- `GOOGLE_CLIENT_SECRET` — Google OAuth 2.0 Client Secret
- `NEXT_PUBLIC_APP_URL` — `https://job-pilot-sand.vercel.app`
- `PORT` — `7860` (default in `Dockerfile`)
- `DATABASE_PATH` — `/app/data/job_pilot.db` (default in `Dockerfile`)

## Health Endpoint

- `GET /` and `GET /health` return `200 OK` JSON status (ping every 12–24 hours via cron-job.org or UptimeRobot to keep the Space awake).
