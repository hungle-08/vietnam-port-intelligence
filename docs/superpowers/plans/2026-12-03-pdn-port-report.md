# PDN (CTCP Cảng Đồng Nai) Port Intelligence Report & Shared Dong Nai VMA Pipeline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a shared Dong Nai Maritime Authority (VMA) ingestion foundation (`dongnai_vma_*`, 1 twice-daily cron job ready for both `PDN` and future `PAP`), migrate and backfill real 2026 vessel/cargo data into Neon Postgres, and launch the standalone bilingual (`vi` / `en`) port intelligence report for **PDN (Cảng Đồng Nai)** at `/[locale]/ports/PDN` (live Gò Dầu B & A tracking; Long Bình Tân basic profile + explicit 67% domestic container barge exclusion banner), Home/Map live integration, and `/admin/pdn` configuration/sync page.

**Architecture:** Create `db/migrations/0030_dongnai_vma_schedules.sql` and `src/lib/dongnai/` (`config`, `parse`, `collect`, `repository`, `jobs`) mirroring the proven `src/lib/cdn/` VMA architecture (`http://123.25.204.166`, `vma_WAR_TichHopGiaoThongportlet`), classifying `BC187` (`PDN_GO_DAU_B`), `BC186` (`PDN_GO_DAU_A`), `BC185` (`PDN_LONG_BINH_TAN`), and `K0002` (`PAP_PHUOC_AN`) while strictly excluding `K0005` (Sowatco Long Bình) and neighboring industrial wharves. Build `src/lib/pdn/` querying strictly `PDN_GO_DAU_A` + `PDN_GO_DAU_B`, deduplicating declared cargo tonnage by berth-attributed rows, build the 4-tab PDN report UI, and wire PDN into Home, Map, and `/admin/pdn`.

**Tech Stack:** Next.js 16 (App Router, Server Components, `connection()`, `<Suspense>`), React 19, TypeScript, Neon Postgres (`@neondatabase/serverless`), `@base-ui/react/tabs`, `lucide-react`, CSS custom properties, Vitest + `react-dom/server` + `cheerio`.

**Spec:** `docs/superpowers/specs/2026-12-03-pdn-port-report-design.md`

## Global Constraints

- Single shared Dong Nai VMA ingestion table set (`dongnai_vma_*`) and single cron job (`dongnai-vessel-dwt`) serving `PDN` now and ready for `PAP` (`K0002`) without future migrations or extra cron jobs.
- PDN live vessel/DWT/cargo totals MUST include ONLY `PDN_GO_DAU_A` (`BC186`) and `PDN_GO_DAU_B` (`BC187`); NEVER mix `PDN_LONG_BINH_TAN` (`BC185`), `PAP_PHUOC_AN` (`K0002`), `K0005` (Sowatco Long Bình), or `BC188`–`BC190` into PDN live metrics.
- Long Bình Tân tab MUST render ONLY basic facility information plus a prominent bilingual banner explaining it does not currently supply operational data for the domestic inland container barge segment (~67% of PDN operating revenue, 1.53M TEU in 2025) — NEVER render a vessel/DWT chart on that tab.
- Deterministically reject VMA future-year typo outliers (`year < 2015` or `date > addDays(toDate, 14)`).
- Cargo tonnage aggregation MUST count only explicit berth-attributed rows (`terminal_code IN ('PDN_GO_DAU_A', 'PDN_GO_DAU_B')`), ignore blank-harbour summary rows (`portHarbourCode = ''`), and deduplicate arrival dates per `itinerary_no` to prevent double-counting.
- Support both `vi` and `en` locales everywhere, format Vietnam dates/times with `Asia/Ho_Chi_Minh`, use Next.js 16 `<Image preload>` (never deprecated `priority`), and do not break existing `PHP`/`CDN`/`GMD`/`SGP`/`DVP`/`VGR` tests.

## Review Focus

- Terminal & berth classification accuracy (`BC187` → `PDN_GO_DAU_B`, `BC186` → `PDN_GO_DAU_A`, `BC185` → `PDN_LONG_BINH_TAN`, `K0002` → `PAP_PHUOC_AN`, `K0005` Sowatco Long Bình → `null`), plus multi-terminal anchorage-shifting attribution (`K0001`/`BC401` → classified terminal without overwriting intra-port shifts).
- Deterministic outlier filtering (`2028`/`2032` skipped) and origin rewriting on VMA `getURLInit` endpoints so switching `source_url` from `123.25.204.166` to `*.cangvuhanghaidongnai.gov.vn` works cleanly.
- Cargo deduplication: `portHarbourCode = ''` summary rows must never inflate berth tonnage, multi-schedule `itinerary_no` joins must never fan out tonnage, and unit conversion (`TNE`/`MT`/`TON`, `KGM ÷ 1000`, excluding `TEU`) must be exact.
- PDN report UI scope & accessibility: Tab 4 (`Long Bình Tân`) shows the 67% domestic container barge exclusion banner + basic info and NO vessel/DWT chart; `PdnClusterChart` supports stacked `Gò Dầu B + A` and single-zone modes (`focusZone`) with keyboard navigation (`tabIndex`/`role="button"`/`onKeyDown`/`onBlur`) and `'—'` for covered null-DWT months; `PdnTodayArrivals` hides timestamp on error/unavailable; hero `<Image>` uses `preload`.
- Admin `/admin/pdn` config validation (`123.25.204.166` + `*.cangvuhanghaidongnai.gov.vn`), optimistic revision lock, force sync action, and `AdminSidebar` + `PortDirectory` + `PortDetails` integration keeping all existing tests green.

---

### Task 1: Create DB migration and shared Dong Nai VMA ingestion pipeline

**Files:**
- Create: `db/migrations/0030_dongnai_vma_schedules.sql`
- Create: `src/lib/dongnai/config.ts`
- Create: `src/lib/dongnai/parse.ts`
- Create: `src/lib/dongnai/collect.ts`
- Create: `src/lib/dongnai/repository.ts`
- Create: `src/lib/dongnai/jobs.ts`
- Create: `src/app/api/cron/dongnai-vessel-plans/route.ts`
- Create: `scripts/backfill-dongnai-vma.ts`
- Modify: `vercel.json`
- Modify: `package.json`
- Create: `tests/dongnai-vma.test.ts`

**Interfaces:**
- Produces: `DONGNAI_VMA_BASE_URL`, `DONGNAI_VMA_INIT_PATH`, `DONGNAI_JOB_ID`, `DongNaiTerminalCode`, `validateDongNaiConfig`, `classifyDongNaiBerth`, `parseDongNaiVmaDateTime`, `parseDongNaiArrival`, `parseDongNaiShifting`, `parseDongNaiCargo`, `resolveEffectiveDongNaiAttribution`, `collectDongNaiVmaRange`, `loadKnownDongNaiShips`, `saveDongNaiVmaRange`, `getDongNaiJob`, `saveDongNaiConfig`, `runDongNaiDaily`, `/api/cron/dongnai-vessel-plans`, `npm run dongnai:backfill`.

- [ ] **Step 1: Write failing unit tests in `tests/dongnai-vma.test.ts`**
  - Test `validateDongNaiConfig()` (accepts `http://123.25.204.166`, `https://tttb.cangvuhanghaidongnai.gov.vn`; rejects arbitrary hosts/invalid intervalDays/runHour).
  - Test `classifyDongNaiBerth()` for `BC187` (`B1`–`B5` + fallback `B6`), `BC186` (`A1`–`A3`), `BC185` (`LBT2`–`LBT3`), `K0002` (`PA5`–`PA9`), and strict `null` for `K0005` (Sowatco Long Bình), `BC188` (Vedan), `K0001`.
  - Test `parseDongNaiVmaDateTime()` rejects `22/05/2032` and `24/07/2028` when `maxAllowedDate = '2026-12-17'`.
  - Test `resolveEffectiveDongNaiAttribution()` attributes anchorage `K0001`/`BC401` shifted to `BC187` or `K0002` (`viaShifting: true`) while preserving direct `BC187` call on intra-port `B1 → B2` shift.
  - Test `parseDongNaiCargo()` sets `terminalCode = null` on blank-harbour summary rows (`portHarbourCode: ""`) and sets `PDN_GO_DAU_A` / `PDN_GO_DAU_B` on explicit berth rows.
  - Test `collectDongNaiVmaRange()` rewrites `getURLInit` origins to configured `baseUrl` and walks pages newest-first cleanly.
  - Test cron route `GET /api/cron/dongnai-vessel-plans` auth enforcement (`401` unauthorized, `200` authorized).
- [ ] **Step 2: Run `npx vitest run tests/dongnai-vma.test.ts` and confirm FAIL**
- [ ] **Step 3: Implement migration, `src/lib/dongnai/*`, cron route, `vercel.json`, `scripts/backfill-dongnai-vma.ts`, `package.json`**
- [ ] **Step 4: Run `npx vitest run tests/dongnai-vma.test.ts` and confirm PASS**
- [ ] **Step 5: Commit Task 1**

---

### Task 2: Run Neon DB migration and backfill real 2026 Dong Nai VMA data

**Files:**
- None (DB operational execution & verification)

- [ ] **Step 1: Run `npm run db:migrate` to apply `0030_dongnai_vma_schedules.sql` to Neon DB**
- [ ] **Step 2: Run `npm run dongnai:backfill -- --from 2026-01-01` to load full 2026 regional Dong Nai arrivals, shiftings, cargos, and ship specs**
- [ ] **Step 3: Verify stored row counts across `PDN_GO_DAU_B`, `PDN_GO_DAU_A`, `PDN_LONG_BINH_TAN`, `PAP_PHUOC_AN`, and `dongnai_vma_cargos` (confirm zero `K0005` pollution)**

---

### Task 3: Implement PDN domain modules, cargo/vessel queries, and admin server actions

**Files:**
- Create: `src/lib/pdn/presentation.ts`
- Create: `src/lib/pdn/profile.ts`
- Create: `src/lib/pdn/messages.ts`
- Create: `src/lib/pdn/monthly.ts`
- Create: `src/lib/pdn/queries.ts`
- Create: `src/lib/pdn/actions.ts`
- Create: `tests/pdn.test.tsx`

**Interfaces:**
- Consumes: `getDb` from `@/lib/db`, `PORT_COLORS` from `@/lib/ports/colors`, `aggregatePhpMonths`, `resolveReportYear`, `DailyMetric`, `MonthlyMetric` from `@/lib/php/monthly`, `validateDongNaiConfig`, `runDongNaiDaily`, `saveDongNaiConfig` from `@/lib/dongnai/*`.
- Produces: `PDN_TABS`, `PDN_ZONES`, `PDN_PORT_PROFILE`, `PDN_LONG_BINH_TAN_PROFILE`, `pdnMessages`, `aggregatePdnMonths`, `aggregatePdnClusterMonths`, `bucketCargoGroup`, `normalizeCargoTonnes`, `getPdnDailyData`, `getPdnCargoSummary`, `getPdnReportMetadata`, `getPdnTodayArrivals`, `getPdnDataSummary`, `getPdnAdminSummary`, `updateDongNaiConfig`, `triggerDongNaiSyncNow`.

- [ ] **Step 1: Write failing unit tests in `tests/pdn.test.tsx`**
  - Verify `PDN_PORT_PROFILE` shareholders sum to `100`, revenue split clearly labels 67% Container vs 33% General/Bulk, `pdn-godau.jpg` photo, `vi`/`en` messages.
  - Verify `normalizeCargoTonnes` (`TNE`/`MT`/`TON` = 1×, `KGM` = ÷1000, `TEU` = null) and `bucketCargoGroup` (`dry` / `liquid` / `general`).
  - Verify `aggregatePdnClusterMonths` accurately rolls up Gò Dầu B + Gò Dầu A monthly DWT/calls/shares and per-berth/tonnage totals.
  - Verify `getPdnDailyData`, `getPdnTodayArrivals`, `getPdnCargoSummary`, `getPdnDataSummary`, `getPdnAdminSummary` SQL strictly filters `terminal_code IN ('PDN_GO_DAU_A', 'PDN_GO_DAU_B')` (never `PDN_LONG_BINH_TAN` or `PAP_PHUOC_AN`) and deduplicates `itinerary_no` dates on cargo joins.
- [ ] **Step 2: Run `npx vitest run tests/pdn.test.tsx` and confirm FAIL**
- [ ] **Step 3: Implement `src/lib/pdn/{presentation,profile,messages,monthly,queries,actions}.ts`**
- [ ] **Step 4: Run `npx vitest run tests/pdn.test.tsx` and confirm PASS**
- [ ] **Step 5: Commit Task 3**

---

### Task 4: Build PDN 4-tab port report UI and `/[locale]/ports/PDN` page

**Files:**
- Create: `src/components/ports/pdn-report.css`
- Create: `src/components/ports/pdn-profile.tsx`
- Create: `src/components/ports/pdn-today-arrivals.tsx`
- Create: `src/components/ports/pdn-cluster-chart.tsx`
- Create: `src/components/ports/pdn-long-binh-tan.tsx`
- Create: `src/components/ports/pdn-detail-tabs.tsx`
- Create: `src/components/ports/pdn-report.tsx`
- Create: `src/app/[locale]/ports/PDN/page.tsx`
- Modify: `tests/pdn.test.tsx`

- [ ] **Step 1: Add failing SSR & CSS/a11y regression tests to `tests/pdn.test.tsx`**
  - `PdnReport` renders in `vi` and `en` with hero (`preload`, no deprecated `priority`), scope banner, 4 tabs (`Cụm Gò Dầu (A & B)`, `Gò Dầu B`, `Gò Dầu A`, `Long Bình Tân`), KPIs, arrivals table, 12-month table, financials (period + revenue labels), shareholders, and `loadError` / `todayLoadError` alerts.
  - `PdnLongBinhTan` renders the explicit **67% domestic inland container barge data-exclusion banner** (`role="note"` / prominent callout), basic facility info (Dong Nai Bridge, Berths 2–3 ≤5,000 DWT, Sowatco Long Bình distinction), and **NO `<svg>` chart or DWT table**.
  - `PdnClusterChart` renders stacked `Gò Dầu B + A` and `focusZone` modes with keyboard `tabIndex="0"` + `role="button"` and `'—'` on covered null-DWT months.
  - `PdnTodayArrivals` uses `.php-today-arrivals-footer` and hides `.php-today-arrivals-updated` on error/unavailable.
- [ ] **Step 2: Run `npx vitest run tests/pdn.test.tsx` and confirm FAIL**
- [ ] **Step 3: Implement all PDN UI components, CSS, and `src/app/[locale]/ports/PDN/page.tsx`**
- [ ] **Step 4: Run `npx vitest run tests/pdn.test.tsx` and confirm PASS**
- [ ] **Step 5: Commit Task 4**

---

### Task 5: Wire PDN into Home directory, Vietnam map details, and `/admin/pdn`

**Files:**
- Modify: `src/app/[locale]/page.tsx`
- Modify: `src/components/home/port-home.tsx`
- Modify: `src/components/home/port-directory.tsx`
- Modify: `src/components/home/port-details.tsx`
- Create: `src/components/admin/pdn-data-config.tsx`
- Create: `src/app/(entry)/admin/pdn/page.tsx`
- Modify: `src/components/admin/admin-sidebar.tsx`
- Modify: `tests/admin-sidebar.test.ts`
- Modify: `tests/pdn.test.tsx`

- [ ] **Step 1: Add failing integration tests in `tests/pdn.test.tsx` and `tests/admin-sidebar.test.ts`**
- [ ] **Step 2: Run `npx vitest run tests/pdn.test.tsx tests/admin-sidebar.test.ts` and confirm FAIL**
- [ ] **Step 3: Implement Home (`pdnPulse`, `LIVE_PORT_ORDER`), Map `PortDetails`, `/admin/pdn`, and `AdminSidebar`**
- [ ] **Step 4: Run full verification suite (`npm test`, `npm run typecheck`, `npm run lint`, `npm run build`)**
- [ ] **Step 5: Commit Task 5**
