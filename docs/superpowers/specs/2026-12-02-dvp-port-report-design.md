# DVP (CTCP Đầu tư và Phát triển Cảng Đình Vũ) Port Intelligence Report — Design Spec

**Date:** 2026-12-02
**Size:** Project (full port detail report, shared-DB query layer, corridor comparison chart, home integration, admin page, and tests)

## 1. Intent & Why

**DVP** (Công ty Cổ phần Đầu tư và Phát triển Cảng Đình Vũ, HOSE: DVP) is one of Vietnam's highest-margin listed container port operators and a 51%-owned subsidiary of Port of Hai Phong (`PHP`). Currently, `DVP` is listed as a non-clickable "Planned" (`Sắp ra mắt`) card on the Home Port Directory, even though daily planned vessel arrivals at `DINH VU` are **already collected every day** in Neon Postgres by the existing Hai Phong Maritime Administration (`cangvuhaiphong.gov.vn`) pipeline.

Promoting `DVP` to a standalone live port report (`/[locale]/ports/DVP`) gives investors and maritime analysts dedicated visibility into DVP's single seaport, its supporting depot/JV logistics ecosystem, today's live arrivals, monthly DWT/call trends, and its competitive market share against neighboring container terminals on the Dinh Vu peninsula—with **zero new cron jobs** and **zero new database migrations**.

## 2. Goals, Non-Goals & Anti-Goals

- **Goals:**
  - Launch a bilingual (`vi` / `en`) standalone report page at `/[locale]/ports/DVP` consistent with the existing `CDN`, `GMD`, and `SGP` report architecture (`port-report-theme.css` + `php-report.css`).
  - Reuse the existing Hai Phong Maritime Administration tables (`vessel_plan_days`, `vessel_plan_snapshots`, `vessel_plan_events`) without adding duplicate scraping or new tables.
  - Clearly present DVP's verified corporate structure: 1 seaport (**Cảng Đình Vũ**), 2 supporting non-seaport logistics assets (**Depot Minh Phương** 100% DVP and **SITC – Đình Vũ Logistics** 51% DVP / 49% SITC), and verified shareholder structure (`PHP` 51%, Vật tư Nông sản 18.7%, America LLC 8.533%, Others 21.767%).
  - Provide a dedicated **Dinh Vu Peninsula Container Corridor** comparison tab comparing `DINH VU` (DVP) against its 5 direct container peers (`TAN VU`, `NAM DINH VU`, `VIP GREEN PORT`, `NAM HAI DINH VU`, `PTSC DINH VU`) using whole-region Hai Phong snapshots.
  - Promote `DVP` to live status on the Home Port Directory (with live `dvpPulse`), Vietnam Map `PortDetails`, and add a read-only shared-DB monitoring page at `/admin/dvp`.
- **Non-Goals:**
  - Scraping `dinhvuport.com.vn` for berth-level C1 vs C2 splits or carrier ETA/ETD (the Maritime Authority source reports terminal-level `DINH VU` only).
  - Adding a new cron route, job row, or database migration.
  - Changing the existing `PHP` report or removing the `Đình Vũ` tab inside `/[locale]/ports/PHP` (DVP remains part of PHP's consolidated system view while gaining its own standalone issuer page).
  - Computing container TEU utilization rates from DWT (DWT is planned vessel deadweight capacity, not actual TEU handled).
- **Anti-Goals:**
  - Double-counting or polluting `DINH VU` with similarly named Hai Phong terminals (`NAM DINH VU`, `NAM HAI DINH VU`, `PTSC DINH VU`, `EURO DINH VU`).
  - Computing corridor market shares on historical days that only stored PHP-scoped extracts (invalid denominator); regional share queries must strictly require whole-region snapshots (`raw_html LIKE '%TD_ShowShipPlan_Vao%'`).
  - Mixing advertised handling capability (`>600,000 TEU/yr`), verified 2025 actual throughput (`513,942 TEU`), and 2026 AGM target (`650,000 TEU`) under a single label.

## 3. Constraints & Existing Data Architecture

- **Database (Neon Postgres, read-only reuse):**
  - `vessel_plan_days` (`source_id = 'haiphong-maritime-authority'`, `plan_date`, `snapshot_id`, `observed_at`)
  - `vessel_plan_snapshots` (`id`, `raw_html`, `plan_date`, ...)
  - `vessel_plan_events` (`snapshot_id`, `event_key`, `movement`, `vessel_name`, `planned_time`, `dwt`, `to_terminal`, `payload`) — indexed on `(to_terminal, movement)` (`vessel_plan_events_to`).
  - In `src/lib/php/directory.ts`, `matchTerminal()` maps normalized `DINH VU` strictly to `to_terminal = 'dvp-dinh-vu'`.
  - **Querying rule for DVP primary metrics:** Query `vessel_plan_days` joined to `vessel_plan_events` with `d.source_id = 'haiphong-maritime-authority' AND e.movement = 'arrival' AND e.to_terminal = 'dvp-dinh-vu'`. This avoids fragility if `issuer_terminal_memberships.valid_from` does not cover backfilled pre-2026 dates, uses the existing index, and guarantees exact numerical parity with the `Đình Vũ` tab on `/[locale]/ports/PHP`.
  - **Querying rule for Dinh Vu Corridor peers:** Join `vessel_plan_days d` with `vessel_plan_snapshots s ON s.id = d.snapshot_id` where `d.source_id = 'haiphong-maritime-authority' AND s.raw_html LIKE '%TD_ShowShipPlan_Vao%'`, then aggregate `e.movement = 'arrival'` by normalized `upper(trim(COALESCE(e.payload->>'toName', '')))` matched strictly against the 6 peer codes below.
- **Next.js 16 & App Conventions:**
  - Server Components call `await connection()` and `await requireUser(locale)` on port report pages (matching `CDN`/`GMD`/`SGP`).
  - Admin page calls `await requireAdmin()` and wraps async content in `<Suspense>`.
  - Strict separation of `'server-only'` DB query files from client components.
  - Bilingual `vi` / `en` support across every label, tooltip, badge, and disclosure note; Vietnam timezone (`Asia/Ho_Chi_Minh`) for dates and timestamps.

## 4. Approaches Considered

1. **Approach 1 — Standalone Single-Port Report (`CDN`/`SGP` pattern) + Dinh Vu Peninsula Corridor Comparison Tab *(Selected)***
   - Dedicated `/[locale]/ports/DVP` page with two tabs: **Cảng Đình Vũ** (profile, shareholders, Depot/SITC ecosystem, today's arrivals, monthly chart & 12-month table, historical DWT chart) and **Cụm bán đảo Đình Vũ** (6-peer market share leaderboard + 12-month 100%-stacked share trend), plus Home live integration and read-only `/admin/dvp`.
   - *Trade-off:* Zero new cron/DB migrations, rich investment context comparable to `PHP`/`GMD`/`SGP`, depends on whole-region snapshots for Tab 2 (days without whole-region HTML are honestly excluded from Tab 2 coverage).
   - *Why selected:* Maximizes insight from already-collected Hai Phong regional data while keeping operational maintenance at zero.
2. **Approach 2 — Single-Tab Report Only (no corridor comparison)**
   - Same as Approach 1 without Tab 2.
   - *Trade-off:* Slightly smaller scope, but leaves DVP thinner analytically than `CDN` (7-berth breakdown) or `GMD`/`SGP` (Cái Mép peers) because Maritime Authority data does not split berths C1/C2.
3. **Approach 3 — Add Secondary Crawler for `dinhvuport.com.vn` (C1/C2 berth split)**
   - Add a dedicated scraper, DB tables, and cron job targeting `dinhvuport.com.vn` vessel schedules.
   - *Trade-off:* Adds berth-level C1/C2 granularity, but introduces fragile HTML scraping maintenance, duplicate infrastructure, and lacks historical backfill.

## 5. Decided Design Details

### 5.1 Module Layout (`src/lib/dvp/`)

Mirror `src/lib/sgp/` and `src/lib/cdn/` cleanly:

- `src/lib/dvp/presentation.ts`:
  - `DVP_PUBLIC_SOURCE = 'https://cangvuhaiphong.gov.vn/ke-hoach-tau/'`
  - `DVP_WEBSITE = 'https://dinhvuport.com.vn/'`
  - `DVP_TABS`: `[{ id: 'dvp-overview', vi: 'Cảng Đình Vũ', en: 'Dinh Vu Port' }, { id: 'dvp-corridor', vi: 'Cụm bán đảo Đình Vũ', en: 'Dinh Vu Corridor' }]`
  - `DINH_VU_CORRIDOR_PEERS` (6 canonical container terminals on the Dinh Vu peninsula, matched by exact normalized `toName`):
    1. `DINH VU` — **Cảng Đình Vũ** (`DVP`, `isDvp: true`, `color: PORT_COLORS.dinhVu`)
    2. `TAN VU` — **Cảng Tân Vũ** (`PHP`, `isDvp: false`, `color: PORT_COLORS.tanVu`)
    3. `NAM DINH VU` — **Cảng Nam Đình Vũ** (`GMD`, `isDvp: false`, `color: PORT_COLORS.hict`)
    4. `VIP GREEN PORT` — **Cảng VIP Greenport** (`VGR`, `isDvp: false`, `color: PORT_COLORS.hoangDieu`)
    5. `NAM HAI DINH VU` — **Cảng Nam Hải Đình Vũ** (`VSC`, `isDvp: false`, `color: PORT_COLORS.htit`)
    6. `PTSC DINH VU` — **Cảng PTSC Đình Vũ** (`PSP`, `isDvp: false`, `color: PORT_COLORS.chuaVe`)
  - Export helper `matchDinhVuCorridorPeer(rawName: string | null | undefined): DinhVuPeerCode | null` using `normalizeLocation` from `@/lib/php/directory` (handles Vietnamese diacritics and extra whitespace cleanly so `VIP GREEN PORT`, `NAM DINH VU`, `DINH VU`, etc. never collide).
- `src/lib/dvp/profile.ts`:
  - Structured verified profile `DVP_PORT_PROFILE` (reusing verified facts from `docs/research/2026-10-16-php-terminal-profiles.md` and `src/lib/php/terminal-facts.ts`):
    - Ticker `DVP`, Exchange `HOSE`, Photo `/images/ports/dvp.jpg`
    - 3 primary `keySpecs`:
      1. Quay infrastructure: `2 cầu · 425 m` (`C1: 236,8 m · C2: 188,2 m`, 24 ha total / 22 ha container yard)
      2. Max vessel acceptance: `50.000 DWT` (published vessel acceptance; container, general cargo & Ro-Ro vehicles)
      3. Throughput & capability: `513.942 TEU (2025)` (actual 2025 per AR p.20 · 2026 AGM target 650.000 TEU · advertised capability >600.000 TEU/yr)
    - Additional infrastructure specs: CFS warehouse `1.800 m²`, Vehicle storage yard `12.000 m²`.
    - Shareholders (`ownershipAsOf: '2025-12-31'`, AR 2025 p.16): PHP 51%, CTCP Vật tư Nông sản 18.7%, America LLC 8.533%, Other shareholders 21.767%, with source URL `https://dinhvuport.com.vn/userdata/IR/2026/16-20260313---DVP---ANNUAL-REPORT-2025.pdf#page=17`.
    - `DVP_ECOSYSTEM_ASSETS` (2 supporting non-seaport logistics assets):
      1. **Bãi container Cảng Đình Vũ (Depot Minh Phương):** `100% DVP` · Lô KB4, KCN Minh Phương (~1.5 km from port) · `4,4 ha`, ~`3.000 TEU` capacity · Empty/laden depot, stuffing/unstuffing, reefer PTI.
      2. **Công ty TNHH Tiếp vận SITC – Đình Vũ:** `51% DVP / 49% SITC` (associate / JV) · KCN Đình Vũ · ~`15 ha` depot, CFS & bonded warehouse · Strategic intra-Asia cargo anchor with SITC Shipping.
    - Explicit scope disclosure note: both ecosystem assets are inland/depot logistics facilities with no ocean-going berths and are excluded from daily vessel DWT totals.
- `src/lib/dvp/messages.ts`:
  - Bilingual `dvpMessages(locale)` dictionary covering titles, intro, KPI labels, status labels (`complete`, `partial`, `collecting`, `missing`, `future`), table columns, corridor comparison headings, scope disclosures, and error/retry states.
- `src/lib/dvp/monthly.ts`:
  - Reuses `aggregatePhpMonths` and `resolveReportYear` from `@/lib/php/monthly` for DVP's 12-month report (`aggregateDvpMonths`).
  - `aggregateDvpCorridorMonths(corridorDays: DailyMetric[], peerRows: DvpCorridorDailyRow[], year: number, asOf: string): DvpCorridorMonth[]` computing monthly calls, DWT, `missingDwt`, `dwtShare` (null if any peer in that month has `missingDwt > 0` or `totalDwt <= 0`), and `callShare` across all 6 peers — following the exact honesty rules of `aggregateSgpJvMonths` / `buildLachHuyenMonths`.
- `src/lib/dvp/queries.ts` (`'server-only'`):
  - `getDvpDailyData(fromDay, toDay)`: returns `{ dvpDays: DailyMetric[], corridorDays: DailyMetric[], corridorDaily: DvpCorridorDailyRow[] }` in parallel SQL queries.
    - `dvpDays`: covers all `vessel_plan_days` for `haiphong-maritime-authority` in range; counts `e.movement = 'arrival' AND e.to_terminal = 'dvp-dinh-vu'`. Days with a snapshot and zero DVP arrivals yield `available: true, calls: 0, dwt: 0, missingDwt: 0`.
    - `corridorDays` & `corridorDaily`: covers only whole-region snapshots (`s.raw_html LIKE '%TD_ShowShipPlan_Vao%'`), aggregates arrivals where `upper(trim(COALESCE(e.payload->>'toName', '')))` matches the 6 `DINH_VU_CORRIDOR_PEERS` (normalizing diacritics in JS or matching exact uppercase ASCII names stored by Cảng vụ Hải Phòng — see Builder Note below).
  - `getDvpHistoryMonths(asOf)`: returns multi-year monthly `TerminalHistoryMonth[]` for `dvp-dinh-vu` (compatible with existing `TerminalDwtChart` component) so users can inspect DVP's long-term DWT trend beyond a single calendar year.
  - `getDvpReportMetadata(year, asOf)`: returns `{ lastDay, updatedAt }` from `vessel_plan_days` for `haiphong-maritime-authority` within the requested year capped at `asOf`.
  - `getDvpTodayArrivals(day)`: returns `{ available, observedAt, arrivals }` for `e.to_terminal = 'dvp-dinh-vu'` on `day` (includes `eventKey`, `plannedTime`, `vesselName`, `dwt`, `loa`, `fromName`, `agent`).
  - `getDvpDataSummary()`: returns `{ totalCalls, totalDwt, lastDay }` for Home `dvpPulse`.
  - `getDvpAdminSummary()`: returns `{ daysWithData, firstDay, lastDay, dvpCalls, dvpDwt, dvpMissingDwt, regionalSnapshotDays, peerBreakdown: { code, calls, dwt, missingDwt }[] }` for `/admin/dvp`.

### 5.2 UI Components & Pages

- **Report Route:** `src/app/[locale]/ports/DVP/page.tsx`
  - Dynamic server page with `generateMetadata`, `<Suspense fallback={<PageSkeleton locale={locale} variant="php" />}>`, `await connection()`, `await requireUser(locale)`, year resolution via `searchParams.year`, parallel fetch of `getDvpDailyData`, `getDvpReportMetadata`, `getDvpHistoryMonths`, and `getDvpTodayArrivals`, resilient error handling (`loadError`, `todayLoadError`).
- **Report Components (`src/components/ports/`):**
  - `dvp-report.tsx` + `dvp-report.css`: Hero banner (with `/images/ports/dvp.jpg`, `DVP · HOSE`, 4 annual KPIs, year selector `ReportYearSelect`, scope note), wraps `DvpDetailTabs`, SiteFooter, header with `SiteBrand`/`BrandLogo`/`ThemeToggle`/`AccountMenu`/locale switch.
  - `dvp-detail-tabs.tsx`: Two-tab switcher (`Cảng Đình Vũ` | `Cụm bán đảo Đình Vũ`) using `@base-ui/react/tabs` and `php-detail-tabs.css`.
  - `dvp-profile.tsx`: Renders `DVP_PORT_PROFILE` (3 key specs, CFS/vehicle yard facts, verified 2025 actual vs 2026 plan with source links, shareholder breakdown, and the 2-card `DVP_ECOSYSTEM_ASSETS` block for Depot Minh Phương & SITC – Đình Vũ).
  - `dvp-today-arrivals.tsx`: Renders today's scheduled arrivals at `DINH VU` (matching `CdnTodayArrivals` / `SgpTodayArrivals` visual design).
  - `dvp-monthly-chart.tsx`: Annual 12-month bar chart for DVP with `Theo DWT` / `Theo lượt tàu` toggle, active-month highlight, and peak/average summary (matching `CdnBerthChart` / `SgpContributionChart` visual styling).
  - `dvp-corridor-chart.tsx`: Dinh Vu Peninsula 6-peer market share leaderboard + 12-month 100%-stacked SVG trend chart (following `CaiMepChart` UX, highlighting `DVP` row with a `DVP` badge).
  - Reuses existing `TerminalDwtChart` (`src/components/ports/terminal-dwt-chart.tsx`) inside Tab 1 for multi-year monthly DWT history.
- **Home & Map Integration:**
  - `src/app/[locale]/page.tsx`: fetch `getDvpTodayArrivals(today)` and `getDvpDataSummary()` inside `Promise.allSettled`, build `dvpPulse`, pass to `<PortHome>`.
  - `src/components/home/port-home.tsx`: accept optional `dvpPulse?: HomePhpPulse` and forward to `<PortDirectory>`.
  - `src/components/home/port-directory.tsx`: add `'DVP'` to `LIVE_PORT_ORDER` (`['PHP', 'CDN', 'GMD', 'SGP', 'DVP']`), add `isDvp` branch, render DVP summary copy (VI/EN) and `dvpPulse`.
  - `src/components/home/port-details.tsx`: include `'DVP'` in the live-ticker condition for the map popup's detail link (`/${locale}/ports/DVP`).
- **Admin Integration:**
  - `src/app/(entry)/admin/dvp/page.tsx`: admin page using `requireAdmin()`, `getPhpJob()`, and `getDvpAdminSummary()`.
  - `src/components/admin/dvp-data-config.tsx`: read-only shared-DB panel mirroring `SgpDataConfig` — explains shared Hai Phong cron, links to `/admin/php` for cron configuration and `/vi/ports/DVP` for the live report, displays Hai Phong coverage, DVP totals, and 6-peer Dinh Vu corridor counts.
  - `src/components/admin/admin-sidebar.tsx`: add `/admin/dvp` under `Dữ liệu & Đồng bộ` (`DVP · Cảng Đình Vũ`).

### 5.3 Testing & Verification

- Create `tests/dvp.test.tsx` covering:
  1. `matchDinhVuCorridorPeer()` strict matching (exact 6 peers including diacritics/spacing, and strict rejection of `EURO DINH VU`, `NAM HAI`, `HICT`, `CHUA VE`, etc.).
  2. `aggregateDvpMonths()` and `aggregateDvpCorridorMonths()` (covered zero days vs missing days, `collecting` vs `partial` vs `complete` vs `future`, `dwtShare` becomes `null` when any peer has `missingDwt > 0` while `callShare` still computes).
  3. SSR rendering of `DvpReport` in both `vi` and `en` (hero KPIs, verified 2025 actual 513.942 TEU & 2026 target 650.000 TEU, shareholders, Depot Minh Phương + SITC – Đình Vũ ecosystem cards, today's arrivals, 12-month table, `DvpCorridorChart` tab).
  4. Home `PortDirectory` and `PortDetails` verifying `DVP` renders as a live `<a href="/vi/ports/DVP">` link with `dvpPulse` and map detail link.
  5. `DvpDataConfig` & `AdminSidebar` verifying `/admin/dvp` nav entry and shared Hai Phong cron link to `/admin/php`.
- Run full `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build`.

## 6. What's Left to the Builder

- **Corridor SQL normalization:** In `getDvpDailyData` and `getDvpAdminSummary`, Cảng vụ Hải Phòng normally stores uppercase ASCII names (`DINH VU`, `TAN VU`, `NAM DINH VU`, `VIP GREEN PORT`, `NAM HAI DINH VU`, `PTSC DINH VU`), but the builder may group by `upper(trim(COALESCE(e.payload->>'toName', '')))` in SQL and fold through `matchDinhVuCorridorPeer()` in JS (or include common diacritic variants in the SQL `WHERE`) so any diacritic spelling is never silently dropped.
- **Exact CSS accent tokens** in `src/components/ports/dvp-report.css` (using existing `--port-dinh-vu` and Ocean Azure surface variables for Light and Dark mode contrast).
- **Existing test adjustments:** Update `tests/admin-sidebar.test.ts` (or any home/port-directory test) if it asserts an exact list or count of live ports / admin nav items.
