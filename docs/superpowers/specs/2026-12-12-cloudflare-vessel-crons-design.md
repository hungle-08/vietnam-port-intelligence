# Cloudflare Worker Unified Vessel Plan Crons (Hybrid Edge-Fetch) — Design Specification

**Date:** 2026-12-12  
**Scope:** Migrate all 4 scheduled vessel-plan sync jobs (`PHP`, `CDN`, `GMD`, `Đồng Nai`) off Vercel Crons (`vercel.json`) onto a single Cloudflare Worker (`workers/vessel-plans`), matching the operational pattern of `workers/youtube-live` while using **Cloudflare Edge fetch** for `PHP` (Hải Phòng) and `GMD` (TP.HCM – Vũng Tàu).

---

## 1. Intent & Why Now

- **Trigger incident (2026-12-11):** Both Vercel Cron runs for `php-vessel-dwt` (`08:54` and `14:04` VN) failed with `days_saved = 0` after ~42.9s (~10.67s per day × 4 days), hitting the 10s `AbortSignal.timeout` in `src/lib/php/collect.ts` even though `csdltau.cangvuhaiphong.gov.vn` responded in <530ms from Vietnam with 6 valid PHP arrivals (53,397 DWT).
- **Ongoing GMD failure (since 2026-12-02):** `gmd-vessel-dwt` has failed every Vercel Cron run (~33.7s/run) while `cangvuhanghaitphcm.gov.vn` responds in ~1.1s from Vietnam.
- **Vercel Hobby cron limitations:** Scheduling drifts by up to ~55 minutes and restricts retry slots, while Cloudflare Workers already reliably runs the livestream schedule (`workers/youtube-live`).

### Goals
- Remove all vessel cron triggers from `vercel.json` (`"crons": []`).
- Run all 4 vessel jobs (`php-vessel-dwt`, `cdn-vessel-dwt`, `gmd-vessel-dwt`, `dongnai-vessel-dwt`) from **one Cloudflare Worker** (`vietnam-port-vessel-plans`) at **08:00 and 14:00 Vietnam time**, with automatic **retry checks** in each window.
- Bypass Vercel egress timeouts/blocks for `PHP` and `GMD` by fetching their HTML directly from Cloudflare Edge and posting the HTML to Vercel for parsing, validation, and Neon persistence.
- Keep `CDN` and `Đồng Nai` running cleanly via Vercel `GET` endpoints (avoiding Cloudflare Workers Free's 50-subrequest limit).
- Surface actual failure diagnostics in `vessel_plan_coverage` / `vessel_daily_job_runs` instead of swallowing errors.

### Non-Goals & Anti-Goals
- **Non-goal:** Moving HTML parsing (`cheerio`), business attribution rules, or Neon SQL credentials (`DATABASE_URL`) into Cloudflare Workers. All parsing, deduplication, and DB writes remain single-source-of-truth in Next.js.
- **Non-goal:** Merging `workers/youtube-live` into this Worker (livestream runs `MON-FRI` at 10:10–10:30 VN; keeping it separate avoids coupling unrelated schedules and stays well inside Cloudflare Free's 5-trigger account quota).
- **Anti-goal:** Sending wasteful upstream requests on retry slots after a job has already succeeded in the current window.

---

## 2. Constraints

- **Cloudflare Workers Free limits:**
  - Max **5 Cron Triggers per account** (`youtube-live` uses 1 → `vessel-plans` uses **1**, total **2/5**).
  - Max **50 subrequests per invocation** (Hybrid uses ~12 subrequests total: 2 Vercel GETs for CDN/DongNai + 2 probes + 4 PHP HTML + 1 PHP POST + 4 GMD HTML + 1 GMD POST = **14 subrequests max**).
  - Max **10ms CPU time** per invocation (Worker does zero DOM parsing — only HTTP fetches, lightweight hidden-input regex for GMD's 9 inputs, and gzip streaming).
- **Vercel Serverless limits:**
  - Request body limit **4.5 MB** (`gzip` compresses ~1 MB of 4-day HTML to ~60 KB).
  - `maxDuration = 60` per route handler.
- **Security:**
  - Worker only holds `APP_URL` (HTTPS origin, no credentials) and `CRON_SECRET` (Bearer token).
  - No redirects followed when forwarding `CRON_SECRET` (`redirect: 'manual'`).
  - Vercel `POST` endpoints strictly validate `CRON_SECRET`, date bounds (`today-3..today`), max page count, max decompressed HTML size (3 MB/page), and run the exact same HTML parsers (`parseHaiphongPlan`, `parseHcmScheduleDate`, `parseHcmArrivalsHtml`).

---

## 3. Approaches Considered

1. **Approach A — Pure Scheduler Worker (same as `youtube-live`) + Next.js hardening:**
   - Worker calls `GET /api/cron/{php,cdn,gmd,dongnai}-vessel-plans` on a retry schedule; Next.js PHP collector gets a 20s timeout + retry + `User-Agent`.
   - *Trade-off:* Simplest code, but upstream requests to Hai Phong and HCM still originate from Vercel IPs (does not fix persistent IP/egress blocks like GMD since 2026-12-02).
2. **Approach B — Hybrid Scheduler + Cloudflare Edge-Fetch for PHP & GMD *(Selected)*:**
   - Single Worker schedules all 4 jobs; calls `GET` for `CDN` & `Đồng Nai`; probes `PHP` & `GMD` for due state, fetches their 4 HTML pages directly from Cloudflare Edge, and `POST`s gzipped HTML to Vercel for parsing & Neon persistence.
   - *Trade-off:* Adds `probe` + `POST` handling on PHP and GMD cron routes, but solves both scheduling/retries and Vercel egress timeouts while staying well within Cloudflare Free limits and keeping all parsers/DB logic in Next.js.
3. **Full Collector Migration into Cloudflare Worker *(Rejected)*:**
   - Moving `CDN` and `Đồng Nai` (60–90 HTTP requests/run + raw IPv4 HTTP for Dong Nai) and `cheerio` + Neon SQL into Workers violates Cloudflare Free's 50-subrequest and 10ms CPU limits and duplicates parsing/test code.

---

## 4. Architecture & Data Flow

### 4.1 Schedule (2 Main Windows + Retry Checks)
- **Cron expression (`workers/vessel-plans/wrangler.toml`):**
  ```toml
  crons = ["2,22,42 1,7 * * *"]
  ```
- **Vietnam Time (UTC+7):**
  - Morning slot: `08:02` (primary), `08:22` (retry 1), `08:42` (retry 2)
  - Afternoon slot: `14:02` (primary), `14:22` (retry 1), `14:42` (retry 2)
- Starting at `:02` avoids sub-second clock skew against `next_run_at = 01:00:00Z / 07:00:00Z`.
- Because every job advances `next_run_at` to the next slot (`08:00` or `14:00` VN) upon success, `:22` and `:42` skip cleanly (`status: 'skipped'`) for already-succeeded jobs and automatically retry only failed jobs.

### 4.2 Per-Job Execution in `workers/vessel-plans/index.ts`
All 4 jobs execute concurrently via `Promise.allSettled`:

1. **`CDN` & `Đồng Nai` (Direct Vercel Trigger):**
   - `GET ${APP_URL}/api/cron/cdn-vessel-plans` and `GET ${APP_URL}/api/cron/dongnai-vessel-plans` with `Authorization: Bearer ${CRON_SECRET}`, `redirect: 'manual'`, 70s timeout.
   - Treat HTTP 200 with `status ∈ {'success', 'skipped'}` as OK.

2. **`PHP` (Probe → Edge-Fetch → Gzipped POST):**
   - **Step 1 (Probe):** `GET ${APP_URL}/api/cron/php-vessel-plans?probe=1`
     - Returns `{ due: false }` if disabled, leased, or `next_run_at > now()` → Worker skips without touching `csdltau.cangvuhaiphong.gov.vn`.
     - Returns `{ due: true, today: 'YYYY-MM-DD', days: ['YYYY-MM-DD', ...], sourceUrl: string }` (4 days: `today` down to `today-3`, filtered `>= 2026-01-01`).
   - **Step 2 (Edge-Fetch):** Worker fetches `https://csdltau.cangvuhaiphong.gov.vn/pages/ship_plan.aspx?d=<offset>` in parallel for all `days` (15s timeout, 1 retry on network/5xx error, browser-like `User-Agent`, `redirect: 'error'`, 3 MB size cap). Collects `pages: { day, html }[]` and `fetchErrors: { day, error }[]`.
   - **Step 3 (Submit):** `POST ${APP_URL}/api/cron/php-vessel-plans` with `Content-Encoding: gzip` (JSON body `{ pages, fetchErrors }`, `Authorization: Bearer ${CRON_SECRET}`, 70s timeout).
   - **Vercel Route (`runPhpDaily`):** Claims job lease, parses each provided page via `parseHaiphongPlan` and saves via `savePhpDay`, records `recordPhpFailure(day, reason)` for missing/failed days, updates `vessel_daily_job_runs` with concise error summary if any day failed, and advances `next_run_at` only when all days succeed.

3. **`GMD` (Probe → Edge-Fetch with ViewState → Gzipped POST):**
   - **Step 1 (Probe):** `GET ${APP_URL}/api/cron/gmd-vessel-plans?probe=1`
     - Returns `{ due: false }` or `{ due: true, today, fromDate, toDate, days, sourceUrl }`.
   - **Step 2 (Edge-Fetch):**
     - Worker fetches `GET sourceUrl` (15s timeout, 1 retry, `User-Agent`) to obtain `initHtml`, parses hidden `<input type="hidden" name="..." value="...">` pairs and initial date via lightweight regex (no `cheerio`), then `POST`s `application/x-www-form-urlencoded` (same `ctl22$txtDate*` + `ctl22$btnSearch` fields as `src/lib/gmd/collect.ts`) concurrently for the remaining days in `days`.
     - Collects `pages: { day, html }[]` and `fetchErrors: { day, error }[]`.
   - **Step 3 (Submit):** `POST ${APP_URL}/api/cron/gmd-vessel-plans` with `Content-Encoding: gzip` (`{ pages, fetchErrors }`).
   - **Vercel Route (`runGmdDaily`):** Claims job lease, validates date match (`parseHcmScheduleDate`) and parses arrivals (`parseHcmArrivalsHtml`), saves via `saveHcmVtpRange`, records concise diagnostics on failure, and advances `next_run_at` only on success.

### 4.3 Fallback & Diagnostics Hardening
- `GET /api/cron/php-vessel-plans` and `GET /api/cron/gmd-vessel-plans` remain fully functional as direct fallbacks/manual triggers.
- `src/lib/php/collect.ts` is hardened: 20s timeout (up from 10s), 1 retry, `User-Agent` header.
- `recordPhpFailure(day, message?)` stores a concise sanitized error summary (e.g., `TimeoutError`, `HTTP 503`, `Source date mismatch`) instead of a hardcoded string, and `runPhpDaily` / `runGmdDaily` preserve concise failure reason in `vessel_daily_job_runs.message`.
- Worker logs per-job outcome (`ok/skipped/failed`) and throws at end of `scheduled()` if any job fails so Cloudflare Cron Events marks the invocation failed for visibility.

### 4.4 Vercel Cron Removal & Deployment Cutover
- Update `vercel.json` to `{ "$schema": "https://openapi.vercel.sh/vercel.json", "crons": [] }`.
- Include `workers/vessel-plans/README.md` with exact Cloudflare Dashboard + `npx wrangler@4 deploy --config workers/vessel-plans/wrangler.toml --keep-vars` steps (mirroring `workers/youtube-live/README.md`).
- Operational backfill (separate from code deploy): backfill PHP for `2026-12-11` (and verify GMD recent gap `2026-12-02..2026-12-11` if desired) once ready.

---

## 5. Verification Plan (What Tests Must Cover)
- `tests/vessel-plans-worker.test.ts`:
  - Triggers CDN & Dong Nai via `GET` with Bearer secret and `redirect: 'manual'`.
  - Probes PHP & GMD; skips upstream fetches completely when `due: false`.
  - Edge-fetches PHP (4 days) and GMD (initial GET + ViewState POSTs) when `due: true`, gzips payload, and `POST`s to Vercel endpoints.
  - Reports partial/full Edge fetch failures via `fetchErrors` and fails the Worker invocation when any job returns HTTP error or `status: 'failed'`.
  - Rejects missing secrets, non-HTTPS `APP_URL`, or redirects.
- `tests/haiphong-cron.test.ts` & `tests/php-collect.test.ts`:
  - `GET ?probe=1` returns `due: true/false` with `days` and `sourceUrl`.
  - `POST` accepts plain JSON and gzipped payloads, parses & saves valid HTML, rejects out-of-window dates or unauthorized calls, and records sanitized failure reason when `fetchErrors` or parse errors occur.
- `tests/gmd-cron.test.ts` (new or extending existing tests):
  - `GET ?probe=1` and `POST` pre-fetched HTML flow for `runGmdDaily`.
- Full suite (`npm test`), `npm run typecheck`, and `npm run lint` pass cleanly.
