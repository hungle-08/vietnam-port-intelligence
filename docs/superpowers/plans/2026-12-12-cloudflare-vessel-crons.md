# Cloudflare Worker Unified Vessel Plan Crons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate all 4 scheduled vessel-plan sync jobs (`PHP`, `CDN`, `GMD`, `Đồng Nai`) off Vercel Crons (`vercel.json`) onto a single Cloudflare Worker (`workers/vessel-plans`) with Cloudflare Edge HTML fetching for `PHP` and `GMD`, and backfill missing PHP (`2026-12-11`) and GMD dates.

**Architecture:** One Cloudflare Worker (`vietnam-port-vessel-plans`) fires on a single cron trigger (`2,22,42 1,7 * * *` UTC = `08:02/22/42` & `14:02/22/42` VN) and runs all 4 jobs concurrently via `Promise.allSettled`. `CDN` and `Đồng Nai` invoke their existing Vercel `GET` endpoints directly; `PHP` and `GMD` probe Vercel (`GET ?probe=1`) for due status, fetch their 4 HTML pages directly from Cloudflare Edge when due, gzip-compress the JSON payload, and `POST` it to Vercel for parsing, validation, and Neon persistence.

**Tech Stack:** TypeScript, Next.js 16 Route Handlers, Cloudflare Workers (`wrangler@4`), Neon Postgres (`@neondatabase/serverless`), Vitest.

**Spec:** [docs/superpowers/specs/2026-12-12-cloudflare-vessel-crons-design.md](../specs/2026-12-12-cloudflare-vessel-crons-design.md)

## Global Constraints

- Cloudflare Workers Free limits: max **5 Cron Triggers per account** (`vessel-plans` uses **1**, `youtube-live` uses 1 → 2/5 total); max **50 subrequests** per invocation; max **10ms CPU time** per invocation (zero DOM parsing / no `cheerio` / no `DATABASE_URL` in Worker).
- Worker secrets: only `APP_URL` (HTTPS origin, no embedded credentials) and `CRON_SECRET` (Bearer token); `redirect: 'manual'` on all calls to `APP_URL`.
- Cron schedule: `crons = ["2,22,42 1,7 * * *"]` in `workers/vessel-plans/wrangler.toml`; `vercel.json` must have `"crons": []`.
- Vercel `POST` ingest routes must authorize via `authorizedCron`, cap decompressed body at **12 MB** total and **3 MB** per HTML page, accept at most **7 pages**, validate ISO dates strictly within the active 4-day window (`today-3..today`), and run existing parsers (`parseHaiphongPlan`, `parseHcmScheduleDate`, `parseHcmArrivalsHtml`).
- Existing `GET /api/cron/{php,gmd,cdn,dongnai}-vessel-plans` behavior remains intact as direct fallback/manual trigger.

## Review Focus

- **Oversized or zip-bomb gzipped POST payload** → `readCronIngestPayload` aborts streaming decompression once total bytes exceed 12 MB or a single page exceeds 3 MB, returning HTTP 413/400 without OOM. (Pinned in Task 1)
- **Out-of-window or duplicate `day` in pre-fetched payload** → `runPhpDaily` and `runGmdDaily` only consume days within their computed `[fromDate..toDate]` 4-day window and ignore extra/out-of-range days. (Pinned in Task 2 & Task 3)
- **Cloudflare Edge fails on all 4 upstream fetches (`pages: []`, `fetchErrors: [...]`)** → Worker still `POST`s the empty pages + `fetchErrors` to Vercel so a `failed` run with real diagnostic reason is recorded in Neon and `next_run_at` stays due for retry. (Pinned in Task 2, Task 3 & Task 4)
- **GMD ASP.NET hidden `<input>` with single quotes, arbitrary attribute order, or HTML entities** → Worker's regex extractor handles single/double quotes, `value` before `name`, and `&amp;/&quot;/&#39;` decoding so ViewState POSTs never corrupt tokens. (Pinned in Task 4)
- **One of the 4 concurrent jobs fails in the Worker** → Worker waits for all 4 via `Promise.allSettled` (never aborting siblings), logs every job's outcome, and throws a combined error at the end so Cloudflare Cron Events marks the invocation failed. (Pinned in Task 4)

---

### Task 1: Shared Cron Ingest Payload & Error-Diagnostic Helper

**Files:**
- Create: `src/lib/cron/ingest.ts`
- Test: `tests/cron-ingest.test.ts`

**Interfaces:**
- Consumes: `validateDay` from `@/lib/php/config`
- Produces:
  - `export type PrefetchedHtmlPage = { day: string; html: string }`
  - `export type PrefetchedFetchError = { day: string; error: string }`
  - `export type PrefetchedPagesPayload = { pages: PrefetchedHtmlPage[]; fetchErrors: PrefetchedFetchError[] }`
  - `export class CronPayloadError extends Error { readonly status: 400 | 413 }`
  - `export async function readCronIngestPayload(request: Request): Promise<PrefetchedPagesPayload>`
  - `export function formatCronErrorReason(err: unknown): string`

- [ ] **Step 1: Write failing tests in `tests/cron-ingest.test.ts`**

Write tests covering:
- `readCronIngestPayload` parses plain JSON `{ pages: [{ day: '2026-12-11', html: '<html>ok</html>' }], fetchErrors: [{ day: '2026-12-10', error: 'TimeoutError' }] }`.
- `readCronIngestPayload` decompresses `Content-Encoding: gzip` payloads created via `CompressionStream('gzip')` and returns the same validated object.
- `readCronIngestPayload` throws `CronPayloadError` with `status: 413` when decompressed body exceeds `12_000_000` bytes (including a small gzipped stream that expands past 12 MB) or a single page `html` exceeds `3_000_000` bytes.
- `readCronIngestPayload` throws `CronPayloadError` with `status: 400` on invalid JSON, non-array `pages`, more than 7 pages, invalid calendar date (`'2026-02-30'`), or non-string `html`.
- `readCronIngestPayload` sanitizes and truncates `fetchErrors[].error` to ≤ 200 characters and strips control characters/newlines.
- `formatCronErrorReason` extracts concise credential-free reasons (`'TimeoutError'` for abort/timeout, `'HTTP 503'` for status errors, `'Source date mismatch'` for parse errors, capped at 180 chars, stripping any `postgres://` or `Bearer ...` substrings).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/cron-ingest.test.ts`
Expected: FAIL with module `../src/lib/cron/ingest` not found.

- [ ] **Step 3: Implement `src/lib/cron/ingest.ts`**

Implement `CronPayloadError`, `readCronIngestPayload(request: Request): Promise<PrefetchedPagesPayload>`, and `formatCronErrorReason(err: unknown): string`:
- If `request.headers.get('content-encoding')?.toLowerCase() === 'gzip'`, pipe `request.body` through `new DecompressionStream('gzip')`; otherwise read `request.body` directly.
- Read stream chunks incrementally, throwing `new CronPayloadError('Payload too large', 413)` immediately if total byte count exceeds `12_000_000`.
- Parse UTF-8 JSON; validate `pages` is an array (`length <= 7`), each item has valid `validateDay(day)` and string `html` (`Buffer.byteLength(html, 'utf8') <= 3_000_000`), deduplicating duplicate `day` entries by keeping the last occurrence.
- Validate optional `fetchErrors` array (max 14 items), keeping entries with valid `day` and sanitized `error` (single line, ≤ 200 chars).
- Implement `formatCronErrorReason(err)` sanitizing sensitive patterns (`Bearer \S+`, `postgres(?:ql)?://\S+`) and truncating to 180 chars.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/cron-ingest.test.ts`
Expected: PASS (all tests green).

- [ ] **Step 5: Commit**

```bash
git add src/lib/cron/ingest.ts tests/cron-ingest.test.ts
git commit -m "feat(cron): add shared gzipped HTML ingest payload validator and error formatter"
```

---

### Task 2: PHP Cron Probe, Edge-Fetch POST Ingest, & Direct Collector Hardening

**Files:**
- Modify: `src/lib/php/collect.ts`
- Modify: `src/lib/php/repository.ts:58`
- Modify: `src/lib/php/jobs.ts`
- Modify: `src/app/api/cron/php-vessel-plans/route.ts`
- Test: `tests/php-collect.test.ts`
- Test: `tests/haiphong-cron.test.ts`
- Test: `tests/php-route.test.ts`

**Interfaces:**
- Consumes: `readCronIngestPayload`, `CronPayloadError`, `formatCronErrorReason`, `PrefetchedPagesPayload` from `@/lib/cron/ingest`
- Produces:
  - `export type PhpProbeResult = { due: false } | { due: true; today: string; days: string[]; sourceUrl: string }`
  - `export async function probePhpDaily(): Promise<PhpProbeResult>`
  - `export async function runPhpDaily(options?: { prefetched?: PrefetchedPagesPayload }): Promise<{ status: 'skipped' } | { status: 'success' | 'failed'; daysSaved: number }>`
  - `export async function recordPhpFailure(day: string, message?: string): Promise<void>`
  - `GET /api/cron/php-vessel-plans` (handles `?probe=1` → `200 PhpProbeResult`, otherwise runs `runPhpDaily()`)
  - `POST /api/cron/php-vessel-plans` (validates `CRON_SECRET`, calls `readCronIngestPayload`, calls `runPhpDaily({ prefetched })`, returns `200` on `success|skipped`, `502` on `failed`, `400|413` on `CronPayloadError`)

- [ ] **Step 1: Write failing tests in `tests/php-collect.test.ts`, `tests/haiphong-cron.test.ts`, and `tests/php-route.test.ts`**

Add tests verifying:
1. In `tests/php-collect.test.ts`:
   - `collectPhpDay` sends a `User-Agent` header and retries once on a transient network error before succeeding.
2. In `tests/haiphong-cron.test.ts`:
   - `probePhpDaily()` returns `{ due: true, today: '2026-10-16', days: ['2026-10-16', '2026-10-15', '2026-10-14', '2026-10-13'], sourceUrl: PHP_SOURCE }` when the job row is enabled, `next_run_at <= now()`, and not leased.
   - `probePhpDaily()` returns `{ due: false }` when no due row is returned.
   - `runPhpDaily({ prefetched })` parses & saves all 4 pre-fetched HTML pages without calling global `fetch`, ignores any out-of-window `day` (e.g., `'2026-10-01'`), and advances `next_run_at`.
   - `runPhpDaily({ prefetched: { pages: [], fetchErrors: [{ day: '2026-10-16', error: 'TimeoutError' }] } })` records failure reasons in `vessel_plan_coverage` and `vessel_daily_job_runs` containing `'TimeoutError'`, keeps `next_run_at` unchanged, and returns `{ status: 'failed', daysSaved: 0 }`.
3. In `tests/php-route.test.ts`:
   - Update `vi.mock('../src/lib/php/jobs', ...)` to export both `runPhpDaily` and `probePhpDaily`.
   - `GET /api/cron/php-vessel-plans?probe=1` with valid `CRON_SECRET` calls `probePhpDaily()` (not `runPhpDaily()`) and returns `200` JSON with `Cache-Control: no-store`.
   - `POST /api/cron/php-vessel-plans` rejects missing/invalid `CRON_SECRET` with `401`, returns `400`/`413` on malformed/oversized payload, accepts plain and gzipped JSON payloads and passes them to `runPhpDaily({ prefetched })`, returning `200` on `success|skipped` and `502` on `failed`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/php-collect.test.ts tests/haiphong-cron.test.ts tests/php-route.test.ts`
Expected: FAIL because `probePhpDaily`, `POST`, and `prefetched` option do not exist yet.

- [ ] **Step 3: Implement changes in `src/lib/php/collect.ts`, `src/lib/php/repository.ts`, `src/lib/php/jobs.ts`, and `src/app/api/cron/php-vessel-plans/route.ts`**

- `src/lib/php/collect.ts`: raise per-request timeout from `10000` to `20000`, include `headers: { 'User-Agent': 'Mozilla/5.0 (compatible; VietnamPortIntelligence/1.0)' }`, and retry once (with 600ms backoff, honoring outer `signal`) on transient fetch / HTTP 5xx errors.
- `src/lib/php/repository.ts`: update `recordPhpFailure(day: string, message?: string)` to store `message?.trim() || 'Nguồn không trả về kế hoạch hợp lệ cho ngày yêu cầu.'`.
- `src/lib/php/jobs.ts`:
  - Add `probePhpDaily(): Promise<PhpProbeResult>` querying `SELECT source_url FROM vessel_daily_jobs WHERE id = ${JOB} AND enabled AND next_run_at <= now() AND (lease_until IS NULL OR lease_until < now())`. When matched, compute `today = vietnamDay()` and `days` (`offset 0..3`, filtering `day >= '2026-01-01'`).
  - Update `runPhpDaily(options?: { prefetched?: PrefetchedPagesPayload })`:
    - When `options?.prefetched` is provided, build a `Map<string, string>` of `prefetched.pages` and `Map<string, string>` of `prefetched.fetchErrors`. For each `day` in the server's active 4-day window (`offset 0..3`, `>= '2026-01-01'`), look up `html` from the map (ignoring any out-of-window days); if present, call `parseHaiphongPlan(html, day, new Date().toISOString(), job.source_url)` and `savePhpDay(s, id)`. If missing or parsing throws, call `recordPhpFailure(day, reason)` with `fetchErrors.get(day)` or `formatCronErrorReason(err)` and collect concise error details.
    - When `options?.prefetched` is omitted, keep direct `collectPhpDay(day, job.source_url, deadline)` fallback, passing `formatCronErrorReason(err)` into `recordPhpFailure(day, reason)`.
    - When `failed`, include the concise failure summary (capped ≤ 240 chars) in `vessel_daily_job_runs.message`.
- `src/app/api/cron/php-vessel-plans/route.ts`:
  - In `GET`: if `new URL(request.url).searchParams.get('probe') === '1'`, return `Response.json(await probePhpDaily(), { headers })`.
  - Add `POST`: authorize via `authorizedCron`, read payload via `readCronIngestPayload(request)` (returning `CronPayloadError.status` on validation/size errors), call `runPhpDaily({ prefetched })`, return `200` or `502` with `Cache-Control: no-store`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/php-collect.test.ts tests/haiphong-cron.test.ts tests/php-route.test.ts`
Expected: PASS (all tests green).

- [ ] **Step 5: Commit**

```bash
git add src/lib/php/collect.ts src/lib/php/repository.ts src/lib/php/jobs.ts src/app/api/cron/php-vessel-plans/route.ts tests/php-collect.test.ts tests/haiphong-cron.test.ts tests/php-route.test.ts
git commit -m "feat(php): add cron probe, gzipped Edge-fetch POST ingest, and error diagnostics"
```

---

### Task 3: GMD Cron Probe & Edge-Fetch POST Ingest

**Files:**
- Modify: `src/lib/gmd/jobs.ts`
- Modify: `src/app/api/cron/gmd-vessel-plans/route.ts`
- Create: `tests/gmd-cron.test.ts`

**Interfaces:**
- Consumes: `readCronIngestPayload`, `CronPayloadError`, `formatCronErrorReason`, `PrefetchedPagesPayload` from `@/lib/cron/ingest`; `parseHcmScheduleDate`, `parseHcmArrivalsHtml` from `@/lib/gmd/parse`
- Produces:
  - `export type GmdProbeResult = { due: false } | { due: true; today: string; fromDate: string; toDate: string; days: string[]; sourceUrl: string }`
  - `export async function probeGmdDaily(): Promise<GmdProbeResult>`
  - `export async function runGmdDaily(options?: { force?: boolean; prefetched?: PrefetchedPagesPayload }): Promise<GmdDailyRunResult>`
  - `GET /api/cron/gmd-vessel-plans` (handles `?probe=1` → `200 GmdProbeResult`, otherwise runs `runGmdDaily()`)
  - `POST /api/cron/gmd-vessel-plans` (validates `CRON_SECRET`, calls `readCronIngestPayload`, calls `runGmdDaily({ prefetched })`, returns `200` on `success|skipped`, `502` on `failed`, `400|413` on `CronPayloadError`)

- [ ] **Step 1: Write failing tests in `tests/gmd-cron.test.ts`**

Write tests covering:
- `probeGmdDaily()` returns `{ due: true, today: '2026-12-12', fromDate: '2026-12-09', toDate: '2026-12-12', days: ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'], sourceUrl: GMD_HCM_SOURCE_URL }` when due, and `{ due: false }` when not due.
- `runGmdDaily({ prefetched })` parses pre-fetched HTML pages via `parseHcmScheduleDate` + `parseHcmArrivalsHtml` without calling `collectHcmVtpRange`, ignores out-of-window days, saves via `saveHcmVtpRange`, and advances `next_run_at` to `14:00` VN (`07:00:00Z`).
- `runGmdDaily({ prefetched })` marks a day failed if `parseHcmScheduleDate(html)` mismatches the requested `day`, and when all 4 days fail (`pages: []`, `fetchErrors: [{ day: '2026-12-12', error: 'TimeoutError' }]`), returns `{ status: 'failed', ... }`, records the failure reason in `vessel_daily_job_runs.message`, and does NOT advance `next_run_at`.
- `GET /api/cron/gmd-vessel-plans?probe=1` requires `CRON_SECRET` and returns `probeGmdDaily()` with `Cache-Control: no-store`.
- `POST /api/cron/gmd-vessel-plans` requires `CRON_SECRET`, returns `400`/`413` on invalid/oversized payloads, accepts plain and gzipped JSON, and returns `200` on `success|skipped` and `502` on `failed`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/gmd-cron.test.ts`
Expected: FAIL because `probeGmdDaily` and `POST` do not exist yet.

- [ ] **Step 3: Implement changes in `src/lib/gmd/jobs.ts` and `src/app/api/cron/gmd-vessel-plans/route.ts`**

- In `src/lib/gmd/jobs.ts`:
  - Export `probeGmdDaily(): Promise<GmdProbeResult>` querying `vessel_daily_jobs` for `id = ${GMD_JOB_ID} AND enabled AND next_run_at <= now() AND (lease_until IS NULL OR lease_until < now())` and returning ordered `days` (`fromDate..toDate`).
  - Update `runGmdDaily(options?: { force?: boolean; prefetched?: PrefetchedPagesPayload })`:
    - When `options?.prefetched` is provided, build a `HcmRangeCollection` directly from the pages matching `[fromDate..toDate]` (validating `returnedDate && returnedDate !== planDate` → treat as failed day, otherwise `parseHcmArrivalsHtml(html, planDate)`), populating `failedDays` for any missing/invalid days and capturing `fetchErrors` details.
    - Keep `collectHcmVtpRange` when `prefetched` is not provided, and preserve concise sanitized error diagnostics via `formatCronErrorReason` in the failure message (both partial/total `failed` and `catch`).
- In `src/app/api/cron/gmd-vessel-plans/route.ts`:
  - Handle `GET ?probe=1` via `probeGmdDaily()`.
  - Add `POST` using `authorizedCron` + `readCronIngestPayload` + `runGmdDaily({ prefetched })`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/gmd-cron.test.ts`
Expected: PASS (all tests green).

- [ ] **Step 5: Commit**

```bash
git add src/lib/gmd/jobs.ts src/app/api/cron/gmd-vessel-plans/route.ts tests/gmd-cron.test.ts
git commit -m "feat(gmd): add cron probe and gzipped Edge-fetch POST ingest"
```

---

### Task 4: Unified Cloudflare Worker (`workers/vessel-plans`) & Remove Vercel Crons

**Files:**
- Create: `workers/vessel-plans/index.ts`
- Create: `workers/vessel-plans/wrangler.toml`
- Create: `workers/vessel-plans/README.md`
- Modify: `vercel.json`
- Create: `tests/vessel-plans-worker.test.ts`

**Interfaces:**
- Consumes:
  - `GET /api/cron/cdn-vessel-plans`, `GET /api/cron/dongnai-vessel-plans`
  - `GET /api/cron/php-vessel-plans?probe=1` + `POST /api/cron/php-vessel-plans`
  - `GET /api/cron/gmd-vessel-plans?probe=1` + `POST /api/cron/gmd-vessel-plans`
  - Upstream: `https://csdltau.cangvuhaiphong.gov.vn/pages/ship_plan.aspx?d=<offset>` (PHP) and `sourceUrl` from GMD probe (`https://cangvuhanghaitphcm.gov.vn/index.aspx?page=shipschedule&cat=3107`)
- Produces:
  - Default Cloudflare Worker export `{ scheduled(_controller: unknown, env: Env): Promise<void> }` in `workers/vessel-plans/index.ts`
  - Pure exported helper `extractHiddenInputs(html: string): Record<string, string>` (and `parseHcmInputDate(html: string): string | null`) for direct unit testing.

- [ ] **Step 1: Write failing tests in `tests/vessel-plans-worker.test.ts`**

Write tests covering:
- Rejects missing `APP_URL`/`CRON_SECRET`, non-HTTPS `APP_URL`, embedded URL credentials, and redirects (`302`) from Vercel without forwarding credentials.
- Runs all 4 jobs concurrently when scheduled:
  - Calls `GET /api/cron/cdn-vessel-plans` and `GET /api/cron/dongnai-vessel-plans` with `Authorization: Bearer <CRON_SECRET>` and `redirect: 'manual'`.
  - Probes `GET /api/cron/php-vessel-plans?probe=1` and `GET /api/cron/gmd-vessel-plans?probe=1`.
  - When PHP & GMD probes return `{ due: false }`, makes **zero** upstream requests to Hai Phong or HCM and succeeds cleanly.
  - When PHP probe returns `{ due: true, today: '2026-12-12', days: ['2026-12-12', '2026-12-11', '2026-12-10', '2026-12-09'], sourceUrl: '...' }`, fetches `https://csdltau.cangvuhaiphong.gov.vn/pages/ship_plan.aspx?d=0,-1,-2,-3`, compresses `{ pages, fetchErrors }` with gzip (`Content-Encoding: gzip`), and `POST`s to `/api/cron/php-vessel-plans`.
  - When GMD probe returns `{ due: true, today: '2026-12-12', fromDate: '2026-12-09', toDate: '2026-12-12', days: ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'], sourceUrl: 'https://cangvuhanghaitphcm.gov.vn/index.aspx?page=shipschedule&cat=3107' }`, fetches initial `GET`, extracts hidden inputs, `POST`s `application/x-www-form-urlencoded` with `ctl22$txtDate`, `ctl22$txtDate$dateInput`, `ctl22_txtDate_dateInput_ClientState`, `ctl22$btnSearch` for the remaining 3 days, gzips `{ pages, fetchErrors }`, and `POST`s to `/api/cron/gmd-vessel-plans`.
- `extractHiddenInputs` handles single quotes, double quotes, `value` appearing before `name`, and HTML entities (`&amp;`, `&quot;`, `&#39;`).
- When Edge fetch fails on all 4 PHP days, Worker still `POST`s `{ pages: [], fetchErrors: [...] }` to `/api/cron/php-vessel-plans` so Vercel records the failure in Neon.
- When 1 of the 4 jobs fails (e.g., PHP returns HTTP 502 while CDN, GMD, Dong Nai return 200), Worker still completes all 3 sibling jobs and then rejects with an error naming the failed job (`php`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/vessel-plans-worker.test.ts`
Expected: FAIL because `workers/vessel-plans/index.ts` does not exist.

- [ ] **Step 3: Implement `workers/vessel-plans/index.ts`, `workers/vessel-plans/wrangler.toml`, `workers/vessel-plans/README.md`, and update `vercel.json`**

- `workers/vessel-plans/wrangler.toml`:
  ```toml
  name = "vietnam-port-vessel-plans"
  main = "index.ts"
  compatibility_date = "2026-11-01"
  workers_dev = false

  [observability]
  enabled = true

  [triggers]
  crons = ["2,22,42 1,7 * * *"]
  ```
- `workers/vessel-plans/index.ts`:
  - Zero npm dependencies (pure Web Standards: `fetch`, `URL`, `URLSearchParams`, `CompressionStream`, `AbortSignal.timeout`).
  - `extractHiddenInputs(html)` parses `<input ...>` tags where `type` is `hidden` (case-insensitive, any attribute order, single/double quotes, decoding `&amp;`, `&quot;`, `&#39;`, `&lt;`, `&gt;`).
  - `parseHcmInputDate(html)` extracts `#ctl22_txtDate` value (`YYYY-MM-DD`) or `#ctl22_txtDate_dateInput` (`DD/MM/YYYY`) via regex so the initial GET day is reused without a duplicate POST.
  - `gzipJson(payload)` compresses JSON via `CompressionStream('gzip')` (with safe fallback to plain JSON if `CompressionStream` is unavailable).
  - Upstream fetches use 15s timeout, 1 retry (500ms backoff), `User-Agent: Mozilla/5.0 (compatible; VietnamPortIntelligence/1.0)`, and 3 MB cap per page.
  - `scheduled` runs `[runCdn, runDongNai, runPhp, runGmd]` via `Promise.allSettled`, logs every job's outcome, and throws a combined `Error` listing any failed job(s).
- `workers/vessel-plans/README.md`: Vietnamese setup/deploy/verify runbook matching `workers/youtube-live/README.md` (`vietnam-port-vessel-plans`, `APP_URL`, `CRON_SECRET`, `npx wrangler@4 deploy --config workers/vessel-plans/wrangler.toml --keep-vars`, verification checklist).
- `vercel.json`: update to:
  ```json
  {
    "$schema": "https://openapi.vercel.sh/vercel.json",
    "crons": []
  }
  ```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/vessel-plans-worker.test.ts`
Expected: PASS (all tests green).

- [ ] **Step 5: Commit**

```bash
git add workers/vessel-plans/index.ts workers/vessel-plans/wrangler.toml workers/vessel-plans/README.md vercel.json tests/vessel-plans-worker.test.ts
git commit -m "feat(cron): add unified Cloudflare vessel-plans worker and remove Vercel crons"
```

---

### Task 5: Full Quality Verification & Operational Backfill (PHP `2026-12-11` + Missing GMD Days)

**Files:**
- No code changes (verification + Neon DB backfill only).

- [ ] **Step 1: Run full test suite, typecheck, and lint**

Run:
- `npm test`
- `npm run typecheck`
- `npm run lint`
Expected: All unit tests pass, zero TypeScript errors, zero ESLint errors.

- [ ] **Step 2: Backfill PHP for `2026-12-11` (and check `2026-12-12` if available)**

Run: `npm run php:backfill -- --from 2026-12-11 --to 2026-12-11`
Verify in Neon DB that `vessel_plan_days` has `2026-12-11` (`haiphong-maritime-authority`) and `getPhpTodayArrivals('2026-12-11')` returns `available: true` with 6 PHP arrivals (53,397 DWT).

- [ ] **Step 3: Inspect missing GMD dates in Neon DB and backfill them**

Query `SELECT max(plan_date)::text FROM hcm_vtp_days` in Neon DB to find the exact gap (expected `2026-12-03` → `2026-12-11`), then run:
`npm run gmd:backfill -- --from=<first-missing-day> --to=2026-12-11`
Verify `hcm_vtp_days` coverage and `hcm_vtp_arrivals` counts in Neon DB match the backfilled range with zero remaining failed days.
