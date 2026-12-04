# Job Pilot — Free Job Aggregator

A Next.js application with a server-only free job aggregator (`GET /search`) that queries public job APIs without scraping LinkedIn, Indeed, Glassdoor, or StepStone.

## Quick Start (One Command)

Start the development server:

```bash
npm run dev
```

Or build and run in production mode:

```bash
npm run build && npm run start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Test the `/search` Endpoint

Once the server is running, test the aggregator with:

```bash
curl "http://localhost:3000/search?q=developer&city=Dresden"
```

### What `GET /search` Returns

- `query`: Normalized search query (defaults to `developer`, which expands to `developer`, `Entwickler`, `Softwareentwickler`, and `Softwareentwicklung`).
- `city`: City-only normalized location (e.g. `Dresden, Saxony, Germany` -> `Dresden`).
- `counts`: `{ raw, deduplicated }` job counts.
- `sources`: Per-source status (`ok`, `error`, or `skipped`) for:
  - `arbeitsagentur` (no key required)
  - `arbeitnow` (no key required)
  - `adzuna` (optional, requires `ADZUNA_APP_ID` and `ADZUNA_APP_KEY`)
  - `jooble` (optional, requires `JOOBLE_KEY`)
- `jobs`: Deduplicated normalized jobs (`{ title, company, location, url, source, postedDate }`).

## Optional Free API Keys (Adzuna & Jooble)

`arbeitsagentur` and `arbeitnow` work out of the box with zero configuration. If you also want results from Adzuna and Jooble, copy `.env.example` to `.env.local` and add their free keys:

### 1. Adzuna (`ADZUNA_APP_ID` & `ADZUNA_APP_KEY`)

1. Go to [https://developer.adzuna.com](https://developer.adzuna.com) and click **Sign Up** to create a free developer account.
2. Confirm your email address and log in to the Adzuna Developer Portal.
3. Create a new application in your dashboard.
4. Copy the generated **Application ID** (`ADZUNA_APP_ID`) and **Application Key** (`ADZUNA_APP_KEY`) into `.env.local`:
   ```env
   ADZUNA_APP_ID=your_app_id
   ADZUNA_APP_KEY=your_app_key
   ```

### 2. Jooble (`JOOBLE_KEY`)

1. Go to [https://jooble.org/api/about](https://jooble.org/api/about).
2. Click **Request API Key** (or fill out the free API access form with your email and brief project description).
3. Check your email for your personal Jooble API key.
4. Add it to `.env.local`:
   ```env
   JOOBLE_KEY=your_jooble_key
   ```

If any optional key is omitted, that source is cleanly marked `status: "skipped"` without failing the request.
