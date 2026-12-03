# VGR (CTCP Cảng Xanh VIP / VIP Greenport) Port Intelligence Report — Design Spec

**Date:** 2026-12-03
**Size:** Project (full port detail report, shared-DB Hai Phong query layer, shared Dinh Vu corridor comparison refactor, Home integration, read-only `/admin/vgr`, and tests)

## 1. Intent & Why

**VGR** (Công ty Cổ phần Cảng Xanh VIP — VIP Greenport, UPCoM: VGR, with a 2026 plan to transfer to HOSE) is a pure-play, high-margin container terminal operator on the Dinh Vu – Cat Hai corridor of Hai Phong, controlled by Viconship (`VSC`, 54.35%) with global liner **Evergreen Marine Corp.** (21.74%) as a strategic shareholder. Currently `VGR` appears as a non-clickable "Planned" card on the Home Port Directory even though planned arrivals at `VIP GREEN PORT` are **already captured every day** inside Neon Postgres by the existing Hai Phong Maritime Administration (`cangvuhaiphong.gov.vn`) pipeline.

Launching `/[locale]/ports/VGR` gives analysts dedicated visibility into VIP Greenport's daily arrivals, monthly DWT/call trends, multi-year history, corporate/shareholder disclosures, and competitive market share across the 6 Dinh Vu peninsula container terminals—with **zero new cron jobs** and **zero new database migrations**.

## 2. Goals, Non-Goals & Anti-Goals

- **Goals:**
  - Launch a bilingual (`vi` / `en`) standalone report page at `/[locale]/ports/VGR` matching the unified `DVP`/`CDN`/`GMD`/`SGP` design system (`port-report-theme.css`, `php-report.css`, `gmd-report.css`, `lach-huyen-chart.css`, `php-contribution-chart.css`).
  - Reuse the existing Hai Phong Maritime Administration tables (`vessel_plan_days`, `vessel_plan_snapshots`, `vessel_plan_events`) with **zero new cron jobs or migrations**.
  - Strictly isolate **`VIP GREEN PORT`** (and whitespace-omitted variant **`VIP GREENPORT`**) from Viconship's separate **`GREEN PORT`** terminal and **`NAM HAI DINH VU`** terminal.
  - Gate all VGR coverage strictly on whole-region snapshots (`s.raw_html LIKE '%TD_ShowShipPlan_Vao%'`) so older PHP-only snapshots never create false zero-arrival days.
  - Extract/generalize the 6-peer **Dinh Vu Peninsula Corridor** chart (`DinhVuCorridorChart`) so both `DVP` and `VGR` share one clean, bug-free comparison component (highlighting `VGR` on `/ports/VGR` and `DVP` on `/ports/DVP`).
  - Promote `VGR` to live status on the Home Port Directory (`LIVE_PORT_ORDER` = `['PHP', 'CDN', 'GMD', 'SGP', 'DVP', 'VGR']` with `vgrPulse`), Vietnam Map `PortDetails`, and add a read-only monitoring page at `/admin/vgr`.
- **Non-Goals:**
  - Scraping `eport.vipgreenport.com.vn` for real-time berth-level (Berth 1 vs Berth 2) or carrier ETA/ETD data.
  - Adding a new cron route, `vessel_daily_jobs` row, or database migration.
  - Changing `/[locale]/ports/PHP`, `/[locale]/ports/CDN`, `/[locale]/ports/GMD`, `/[locale]/ports/SGP`, or altering DVP's existing metrics/UI behavior (other than sharing the generalized corridor chart cleanly).
  - Computing container TEU utilization from vessel DWT or inventing an unverified TEU throughput figure for VGR.
- **Anti-Goals:**
  - Matching `'GREEN PORT'` (VSC's separate Greenport terminal) into VGR's arrivals or DWT totals—even though both terminals serve Evergreen vessels.
  - Counting days that only have PHP-scoped snapshots (lacking `TD_ShowShipPlan_Vao`) as covered zero-arrival days for VGR.
  - Computing corridor `dwtShare` in any month where any of the 6 peers has `missingDwt > 0` (must display `—` honestly while keeping `callShare`).

## 3. Constraints & Existing Data Architecture

- **Database (Neon Postgres, read-only reuse):**
  - `vessel_plan_days` (`source_id = 'haiphong-maritime-authority'`, `plan_date`, `snapshot_id`, `observed_at`)
  - `vessel_plan_snapshots` (`id`, `raw_html`, `plan_date`)
  - `vessel_plan_events` (`snapshot_id`, `event_key`, `movement`, `vessel_name`, `planned_time`, `dwt`, `to_terminal`, `payload`)
  - **Whole-region gating rule (critical for VGR):** Because `VIP GREEN PORT` is not in `phpTerminals`, `e.to_terminal` is `NULL` and VGR arrivals exist in `e.payload->>'toName'` **only** on whole-region snapshots (`s.raw_html LIKE '%TD_ShowShipPlan_Vao%'`). Every VGR query (`getVgrDailyData`, `getVgrHistoryMonths`, `getVgrReportMetadata`, `getVgrTodayArrivals`, `getVgrDataSummary`, `getVgrAdminSummary`) MUST join `vessel_plan_snapshots s ON s.id = d.snapshot_id` and filter `d.source_id = 'haiphong-maritime-authority' AND s.raw_html LIKE '%TD_ShowShipPlan_Vao%'`.
  - **Location matching rule:** Normalize `rawName` via `normalizeLocation()` from `@/lib/php/directory` (uppercase, strip diacritics, collapse whitespace). `isVgrLocation(rawName)` returns `true` **only** when normalized equals `'VIP GREEN PORT'` or `'VIP GREENPORT'`. It MUST return `false` for `'GREEN PORT'`, `'GREENPORT'`, `'NAM HAI DINH VU'`, `'NAM DINH VU'`, `'DINH VU'`, etc. Also update `matchDinhVuCorridorPeer()` in `src/lib/dvp/presentation.ts` to map `'VIP GREENPORT'` → `'VIP GREEN PORT'` so both DVP and VGR corridor charts stay 100% consistent.
- **Next.js 16 & App Conventions:**
  - Server Components call `await connection()` and `await requireUser(locale)` on `/[locale]/ports/VGR`.
  - Admin page `/admin/vgr` calls `await requireAdmin()` inside `<Suspense>`, reads `getPhpJob()`, and stays strictly read-only (no duplicate cron sync button).
  - Bilingual `vi` / `en` support across every label, tooltip, badge, and disclosure note; Vietnam timezone (`Asia/Ho_Chi_Minh`).

## 4. Approaches Considered

1. **Approach 1 — Standalone 2-Tab Report (`DVP` pattern) with Shared `DinhVuCorridorChart` *(Selected)***
   - Dedicated `/[locale]/ports/VGR` page with two tabs: **Cảng Xanh VIP** (`vgr-overview`: profile, shareholders, VSC scope clarification, today's arrivals, 12-month bar chart & table, multi-year `TerminalDwtChart`) and **Cụm bán đảo Đình Vũ** (`vgr-corridor`: shared 6-peer market share leaderboard & 100%-stacked trend highlighting `VGR`), plus Home live integration and read-only `/admin/vgr`.
   - *Trade-off:* Zero new cron/DB migrations, zero duplicated corridor chart code (shared between DVP and VGR), full analytical parity with `DVP`/`GMD`/`SGP`.
   - *Why selected:* Gives direct competitive benchmarking of VGR against DVP, PHP Tân Vũ, GMD Nam Đình Vũ, VSC Nam Hải Đình Vũ, and PSP PTSC Đình Vũ on already-collected regional data.
2. **Approach 2 — Single-Tab Report Only (no corridor comparison)**
   - Same as Approach 1 without Tab 2.
   - *Trade-off:* Slightly less code, but drops valuable market-share context for a single-terminal issuer whose berth split (Berth 1 vs 2) isn't exposed by the Maritime Authority.

## 5. Decided Design Details

### 5.1 Shared Dinh Vu Corridor Chart Refactor

- Update `src/lib/dvp/presentation.ts`:
  - Map both `'VIP GREEN PORT'` and `'VIP GREENPORT'` in `matchDinhVuCorridorPeer()` to `'VIP GREEN PORT'` (keeping `'GREEN PORT'` strictly rejected).
  - Keep `DINH_VU_CORRIDOR_PEERS` exported unchanged; add optional `highlightPeer?: DinhVuPeerCode` support to the shared chart component.
- Create `src/components/ports/dinh-vu-corridor-chart.tsx` (extracted from `dvp-corridor-chart.tsx`):
  - Props: `{ locale: Locale; year: number; months: DvpCorridorMonth[]; highlightPeer: DinhVuPeerCode; loadError?: boolean }`.
  - Imports `./lach-huyen-chart.css`, `./php-contribution-chart.css`, `./gmd-report.css`, and `./dvp-report.css`.
  - Highlights whichever peer matches `highlightPeer` (showing its `ticker` badge—`DVP` on `/ports/DVP`, `VGR` on `/ports/VGR`—and `.is-highlighted` / `.is-dvp` row highlight).
  - Keep `src/components/ports/dvp-corridor-chart.tsx` as a thin wrapper rendering `<DinhVuCorridorChart ... highlightPeer="DINH VU" />` so all existing DVP imports and tests continue passing cleanly.

### 5.2 VGR Domain & Query Layer (`src/lib/vgr/`)

- `src/lib/vgr/presentation.ts`:
  - `VGR_PUBLIC_SOURCE = 'https://cangvuhaiphong.gov.vn/ke-hoach-tau/'`
  - `VGR_WEBSITE = 'https://vipgreenport.com.vn/'`
  - `VGR_EPORT_URL = 'https://eport.vipgreenport.com.vn/'`
  - `VGR_TABS`: `[{ id: 'vgr-overview', vi: 'Cảng Xanh VIP', en: 'VIP Greenport' }, { id: 'vgr-corridor', vi: 'Cụm bán đảo Đình Vũ', en: 'Dinh Vu Corridor' }]`
  - `VGR_COLOR = PORT_COLORS.hoangDieu` (matches VIP Greenport's corridor color in `DINH_VU_CORRIDOR_PEERS` for visual identity consistency across the app!)
  - `isVgrLocation(rawName: string | null | undefined): boolean` (strict exact normalized check for `'VIP GREEN PORT'` or `'VIP GREENPORT'`; rejects `'GREEN PORT'`, `'NAM HAI DINH VU'`, etc.).
- `src/lib/vgr/profile.ts`:
  - `VGR_PORT_PROFILE`:
    - Ticker `VGR`, Exchange `UPCOM`, Photo `/images/ports/vgr-aerial.jpg`, Website `https://vipgreenport.com.vn/`
    - 3 primary `keySpecs` (official `vipgreenport.com.vn`):
      1. Quay & terminal footprint: `2 bến · 400 m` (`Diện tích 20 ha · Độ sâu trước bến -9,5 m · Chuẩn ISPS / ISO`)
      2. Max vessel acceptance: `Đến 42.000 DWT` (`~2.500 TEU · Chiều dài tàu (LOA) tối đa 226 m · Khai thác 24/7`)
      3. Yard & equipment: `12.000 TEU · 2.000 ổ lạnh` (`5 cẩu tuyến cầu tàu (45–100+ tấn) · Năng suất ~28 moves/giờ/cẩu`)
    - Verified business disclosures (`VGR_PORT_PROFILE.financials`, 2025 actual vs 2026 plan, clearly labeled as corporate financial figures, not TEU throughput):
      - 2025 Actual: Revenue `1.153 tỷ đồng` (+6% YoY), PBT `~559 tỷ đồng` (+43% YoY).
      - 2026 AGM Plan: Revenue `1.021,6 tỷ đồng`, PBT `371 tỷ đồng`, dividend `≥20%`, plus UPCoM → HOSE listing transfer plan.
    - Shareholder structure (`ownershipAsOf: '2025-12-31'`, summing to `100.00%`):
      - `CTCP Container Việt Nam (VSC / Viconship)`: `54.35%` (Controlling parent; reduced from 74.35% in mid-2025)
      - `Evergreen Marine Corp. (Taiwan)`: `21.74%` (Strategic carrier shareholder)
      - `CTCP Quản lý quỹ Leadvisors`: `13.70%` (Major domestic institutional investor; note later updates ~14.92% disclosed in `ownershipNote`)
      - `Các cổ đông khác (gộp)`: `10.21%`
    - `VGR_VSC_SCOPE_NOTE`: Explicit scope clarification block explaining that VGR is a pure-play single-terminal operator; parent Viconship (`VSC`) separately operates **Cảng Xanh (`GREEN PORT`)** and **Cảng Nam Hải Đình Vũ (`NAM HAI DINH VU`)**, both of which are strictly excluded from VGR's vessel arrival and DWT totals.
- `src/lib/vgr/messages.ts`:
  - Complete bilingual `vgrMessages(locale)` mirroring `dvpMessages(locale)`.
- `src/lib/vgr/monthly.ts`:
  - Re-exports `aggregateDvpCorridorMonths` (as `aggregateVgrCorridorMonths`), `resolveReportYear`, `DailyMetric`, `MonthlyMetric`, `MonthStatus`, `DvpCorridorDailyRow` (`VgrCorridorDailyRow`), `DvpCorridorMonth` (`VgrCorridorMonth`), and defines `aggregateVgrMonths(days, year, asOf)`.
- `src/lib/vgr/queries.ts` (`'server-only'`):
  - `getVgrDailyData(fromDay, toDay)`: returns `{ vgrDays, corridorDays, corridorDaily }`. Uses whole-region snapshot days (`s.raw_html LIKE '%TD_ShowShipPlan_Vao%'`) for BOTH `vgrDays` and `corridorDays`, grouping arrival events by `plan_date, upper(trim(COALESCE(e.payload->>'toName', '')))` in one shared arrival query and folding through `isVgrLocation()` / `matchDinhVuCorridorPeer()` in JS! (Only 2 parallel SQL queries instead of 3 — cleaner and lower Neon egress!)
  - `getVgrHistoryMonths(asOf)`: returns multi-year `TerminalMonth[]` built strictly over whole-region snapshot days (`s.raw_html LIKE '%TD_ShowShipPlan_Vao%'`), matching `isVgrLocation()` on arrivals.
  - `getVgrReportMetadata(year, asOf)`: returns `{ lastDay, updatedAt }` over whole-region snapshot days in `year` capped at `asOf`.
  - `getVgrTodayArrivals(day)`: returns `{ available, observedAt, arrivals }` where `available: true` only if a whole-region snapshot exists for `day`, filtering arrivals by `isVgrLocation(fromRow.to_name)` (returns `eventKey`, `plannedTime`, `vesselName`, `dwt`, `loa`, `fromName`, `agent`).
  - `getVgrDataSummary()`: returns `{ totalCalls, totalDwt, lastDay }` over whole-region snapshots for Home `vgrPulse`.
  - `getVgrAdminSummary()`: returns `{ daysWithData, firstDay, lastDay, vgrCalls, vgrDwt, vgrMissingDwt, greenPortExcludedCalls, peerBreakdown }` (including `greenPortExcludedCalls` count so admins can verify at a glance that `GREEN PORT` is cleanly separated from `VIP GREEN PORT`!).

### 5.3 UI Components & Pages

- **Report Route:** `src/app/[locale]/ports/VGR/page.tsx` (mirrors `DVP/page.tsx`: `generateMetadata`, `<Suspense>`, `await connection()`, `await requireUser(locale)`, parallel fetch with `loadError`/`todayLoadError` fallbacks).
- **Report Components (`src/components/ports/`):**
  - `vgr-report.css`: `.vgr-report-site` Light/Dark accent tokens (`--port-hoang-dieu` emerald/teal identity), spacing, and heading styles (reusing `.dvp-*` / `.terminal-*` patterns cleanly and avoiding all issues caught in the DVP review!).
  - `vgr-profile.tsx`: Hero profile card (`/images/ports/vgr-aerial.jpg`, `VGR · UPCOM`, 3 key specs, verified 2025 actual vs 2026 plan financial disclosure card, VSC ecosystem scope clarification card distinguishing `VIP GREEN PORT` vs `GREEN PORT` & `NAM HAI DINH VU`, and 4-row shareholder breakdown).
  - `vgr-today-arrivals.tsx`: Today's scheduled arrivals at `VIP GREEN PORT` using exact `php-today-arrivals-footer` and `php-today-arrivals-updated` classes gated on `data.available && data.observedAt && !loadError`.
  - `vgr-monthly-chart.tsx`: Interactive 12-month bar chart (`Theo DWT` / `Theo lượt tàu`) using valid `.php-chart-axis`, `.php-chart-bar-total`, `.php-chart-detail`, keyboard-accessible `<g role="button" tabIndex={0}>`, and `'—'` for null-DWT covered months.
  - `vgr-detail-tabs.tsx`: Two-tab `@base-ui/react/tabs` wrapper (`Cảng Xanh VIP` | `Cụm bán đảo Đình Vũ`).
  - `vgr-report.tsx`: Assembles header, Hero Banner (`/images/ports/vgr-aerial.jpg`, `VGR · UPCOM`, 6 corridor pills), `VgrDetailTabs` (Tab 1: `VgrProfile` + `VgrTodayArrivals` + KPI strip + `VgrMonthlyChart` + 12-month `Table` + `TerminalDwtChart`; Tab 2: shared `DinhVuCorridorChart` with `highlightPeer="VIP GREEN PORT"`), and `SiteFooter`.
- **Home & Map Integration:**
  - `src/app/[locale]/page.tsx`: fetch `getVgrTodayArrivals(today)` & `getVgrDataSummary()`, pass `vgrPulse` to `<PortHome>`.
  - `src/components/home/port-home.tsx` & `src/components/home/port-directory.tsx`: add `'VGR'` to `LIVE_PORT_ORDER` (`['PHP', 'CDN', 'GMD', 'SGP', 'DVP', 'VGR']`), add `vgrPulse`, `isVgr` copy (VI/EN), and link to `/${locale}/ports/VGR`.
  - `src/components/home/port-details.tsx`: add `port.stockTicker === 'VGR'` to the live report link check.
- **Admin Integration:**
  - `src/app/(entry)/admin/vgr/page.tsx` + `src/components/admin/vgr-data-config.tsx`: read-only monitoring panel using `getPhpJob()` and `getVgrAdminSummary()`, linking to `/admin/php` and `/vi/ports/VGR`, showing Hai Phong whole-region coverage, VGR totals, excluded `GREEN PORT` count, and 6-peer Dinh Vu corridor counts.
  - `src/components/admin/admin-sidebar.tsx`: add `/admin/vgr` (`VGR · Cảng Xanh VIP`) under `Dữ liệu & Đồng bộ`, and update `tests/admin-sidebar.test.ts`.

### 5.4 Testing & Verification

- Create `tests/vgr.test.tsx` covering:
  1. `isVgrLocation()` & updated `matchDinhVuCorridorPeer()` (`'VIP GREEN PORT'`, `'VIP GREENPORT'`, `'  vip  green port '` → match; `'GREEN PORT'`, `'GREENPORT'`, `'NAM HAI DINH VU'`, `'DINH VU'`, `''`, `null` → reject).
  2. `getVgrDailyData()`, `getVgrTodayArrivals()`, `getVgrHistoryMonths()`, `getVgrReportMetadata()`, `getVgrDataSummary()`, `getVgrAdminSummary()` verifying whole-region snapshot gating (`TD_ShowShipPlan_Vao`), strict separation of `GREEN PORT` from `VIP GREEN PORT`, covered zero days, and `greenPortExcludedCalls`.
  3. SSR rendering of `VgrReport` (both `vi` and `en`, hero, 2 tabs, specs, 2025/2026 disclosures, shareholders, VSC scope separation note, today's arrivals + empty/error states, 12-month table, `DinhVuCorridorChart` highlighting `VGR`).
  4. UI regression contracts (valid CSS imports, `.php-chart-bar-total`, `.php-today-arrivals-footer`, `.php-today-arrivals-updated`, keyboard focus on month bars, `'—'` on null-DWT months).
  5. Home `PortDirectory` (`vgrPulse`, `/vi/ports/VGR`), `PortDetails`, `VgrDataConfig`, and `AdminSidebar` (`/admin/vgr`).
- Run full `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build`.

## 6. What's Left to the Builder

- Exact color shading in `src/components/ports/vgr-report.css` (using existing `--port-hoang-dieu` teal-emerald accent and Ocean Azure Light/Dark tokens).
- Keep the existing `tests/dvp.test.tsx` passing when extracting `DinhVuCorridorChart` from `dvp-corridor-chart.tsx` (note: `tests/dvp.test.tsx` asserts `dvp-corridor-chart.tsx` or the shared chart imports `./gmd-report.css` and `./php-contribution-chart.css` — ensure `dvp-corridor-chart.tsx` and `dinh-vu-corridor-chart.tsx` keep that contract intact).
