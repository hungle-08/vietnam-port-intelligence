# DVP (CTCP Đầu tư và Phát triển Cảng Đình Vũ) Port Intelligence Report Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Launch a standalone bilingual (`vi` / `en`) port intelligence report for **DVP (Cảng Đình Vũ)** at `/[locale]/ports/DVP` with a 6-peer Dinh Vu Peninsula corridor comparison tab, Home directory/map live integration, and read-only `/admin/dvp` monitoring page—reusing the existing Hai Phong Maritime Administration database with zero new cron jobs or migrations.

**Architecture:** Build a dedicated `src/lib/dvp/` module (`presentation`, `profile`, `messages`, `monthly`, `queries`) mirroring `src/lib/sgp/` and `src/lib/cdn/` while reading directly from the existing `vessel_plan_days`, `vessel_plan_snapshots`, and `vessel_plan_events` tables (`source_id = 'haiphong-maritime-authority'`, `to_terminal = 'dvp-dinh-vu'`, and whole-region snapshots for corridor shares). Render `/[locale]/ports/DVP` using the shared `port-report-theme.css` + `php-report.css` design system with two `@base-ui/react/tabs` tabs (`Cảng Đình Vũ` and `Cụm bán đảo Đình Vũ`), wire `dvpPulse` into Home and `PortDetails`, and add `/admin/dvp` mirroring `/admin/sgp`.

**Tech Stack:** Next.js 16 (App Router, Server Components, `connection()`), React 19, TypeScript, Neon Postgres (`@neondatabase/serverless`), `@base-ui/react/tabs`, `lucide-react`, CSS custom properties (`port-report-theme.css`, `php-report.css`, `lach-huyen-chart.css`), Vitest + `react-dom/server` + `cheerio`.

**Spec:** `docs/superpowers/specs/2026-12-02-dvp-port-report-design.md`

## Global Constraints

- Zero new cron routes, zero new `vessel_daily_jobs` rows, and zero new database migrations.
- Do not modify existing `PHP` report behavior or remove the `Đình Vũ` tab inside `/[locale]/ports/PHP`.
- Query DVP primary arrival metrics strictly via `d.source_id = 'haiphong-maritime-authority' AND e.movement = 'arrival' AND e.to_terminal = 'dvp-dinh-vu'` (never mix `NAM DINH VU`, `NAM HAI DINH VU`, `PTSC DINH VU`, or `EURO DINH VU`).
- Query Dinh Vu corridor peer shares strictly on whole-region snapshots (`s.raw_html LIKE '%TD_ShowShipPlan_Vao%'`) so historical PHP-only extracts never corrupt market-share denominators.
- Keep advertised handling capability (`>600,000 TEU/yr`), verified 2025 actual throughput (`513,942 TEU`, AR 2025 p.20), and 2026 AGM target (`650,000 TEU`) clearly separated; never divide DWT by TEU or scale physical DWT by ownership percentage.
- Every UI label, chart, tooltip, status badge, and disclosure note must support both `vi` and `en` locales and format Vietnam dates/times with `Asia/Ho_Chi_Minh`.

## Review Focus

- Corridor peer matching with Vietnamese diacritics or extra whitespace (e.g. `'Đình Vũ'`, `'  VIP  Green Port '`, `'Nam Hải Đình Vũ'`): must normalize into the exact canonical peer code while strictly rejecting `'EURO DINH VU'`, `'NAM HAI'`, `'HICT'`, and `'CHUA VE'`.
- Covered zero-arrival days vs missing snapshot days: a day present in `vessel_plan_days` with zero DVP arrivals must render `calls: 0, dwt: 0` (not `null`), whereas a day absent from `vessel_plan_days` must remain `available: false` (`calls: null, dwt: null`).
- Missing DWT on any peer in a corridor month: `dwtShare` for every peer in that month must be `null` (honest disclosure, no partial denominator bias), while `callShare` still computes accurately from total calls.
- Whole-region snapshot gating for Tab 2: days whose snapshot lacks `TD_ShowShipPlan_Vao` must still count in Tab 1 (`dvpDays`) while being excluded from Tab 2 (`corridorDays`) so corridor market shares stay mathematically valid.
- Existing `tests/admin-sidebar.test.ts` and `PortDirectory` live-port ordering: adding `/admin/dvp` to `ADMIN_NAV_GROUPS` and `'DVP'` to `LIVE_PORT_ORDER` must keep all existing tests green without regressing PHP, CDN, GMD, or SGP links.

---

### Task 1: Create DVP domain presentation, verified profile, bilingual messages, and monthly/corridor aggregation

**Files:**
- Create: `src/lib/dvp/presentation.ts`
- Create: `src/lib/dvp/profile.ts`
- Create: `src/lib/dvp/messages.ts`
- Create: `src/lib/dvp/monthly.ts`
- Create: `tests/dvp.test.tsx`

**Interfaces:**
- Consumes: `PORT_COLORS` from `@/lib/ports/colors`, `normalizeLocation` from `@/lib/php/directory`, `aggregatePhpMonths`, `resolveReportYear`, `DailyMetric`, `MonthlyMetric`, `MonthStatus` from `@/lib/php/monthly`, `Locale` from `@/lib/i18n`.
- Produces:
  - `DVP_PUBLIC_SOURCE`, `DVP_WEBSITE`, `DVP_TABS`, `DvpTabId`, `DINH_VU_CORRIDOR_PEERS`, `DinhVuPeerCode`, `matchDinhVuCorridorPeer(rawName: string | null | undefined): DinhVuPeerCode | null` in `src/lib/dvp/presentation.ts`
  - `DVP_PORT_PROFILE`, `DVP_ECOSYSTEM_ASSETS` in `src/lib/dvp/profile.ts`
  - `dvpMessages(locale: Locale)` in `src/lib/dvp/messages.ts`
  - `DvpCorridorDailyRow`, `DvpCorridorMonth`, `aggregateDvpMonths(days: DailyMetric[], year: number, asOf: string)`, `aggregateDvpCorridorMonths(corridorDays: DailyMetric[], peerRows: DvpCorridorDailyRow[], year: number, asOf: string): DvpCorridorMonth[]`, re-exported `resolveReportYear`, `DailyMetric`, `MonthlyMetric`, `MonthStatus` in `src/lib/dvp/monthly.ts`.

- [ ] **Step 1: Write failing domain unit tests in `tests/dvp.test.tsx`**

Create `tests/dvp.test.tsx` testing:
1. `matchDinhVuCorridorPeer`: maps `'DINH VU'`, `'Đình Vũ'`, `'TAN VU'`, `'NAM DINH VU'`, `'  VIP  Green Port '`, `'Nam Hải Đình Vũ'`, `'PTSC DINH VU'` to their exact canonical `DinhVuPeerCode`s, and returns `null` for `'EURO DINH VU'`, `'NAM HAI'`, `'HICT'`, `'CHUA VE'`, `''`, `null`.
2. `aggregateDvpMonths`: distinguishes a covered zero-arrival day (`calls: 0, dwt: 0`) from an uncovered missing month (`calls: null, dwt: null`), assigns `complete` / `partial` / `collecting` / `future` statuses cleanly, and totals `totalCalls` and `totalDwt`.
3. `aggregateDvpCorridorMonths`: computes `dwtShare` and `callShare` summing to `100` across the 6 `DINH_VU_CORRIDOR_PEERS` when DWT is complete; sets `dwtShare` to `null` for all 6 peers in any month where any peer has `missingDwt > 0` while still computing accurate `callShare`; sets both shares to `null` on uncovered months (`daysAvailable === 0`).
4. `DVP_PORT_PROFILE` & `DVP_ECOSYSTEM_ASSETS`: asserts shareholders sum to `100` (`51 + 18.7 + 8.533 + 21.767`), 2 ecosystem assets exist (`Depot Minh Phương` 100% and `SITC – Đình Vũ` 51%), and verified 2025 actual (`513.942 TEU`) is kept distinct from 2026 plan (`650.000 TEU`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/dvp.test.tsx`
Expected: FAIL because `src/lib/dvp/*` modules do not exist yet.

- [ ] **Step 3: Implement `src/lib/dvp/presentation.ts`, `profile.ts`, `messages.ts`, and `monthly.ts`**

- In `src/lib/dvp/presentation.ts`: define `DVP_PUBLIC_SOURCE`, `DVP_WEBSITE`, `DVP_TABS` (`dvp-overview`, `dvp-corridor`), `DINH_VU_CORRIDOR_PEERS` (6 peers with exact codes `'DINH VU'`, `'TAN VU'`, `'NAM DINH VU'`, `'VIP GREEN PORT'`, `'NAM HAI DINH VU'`, `'PTSC DINH VU'`, `isDvp: true` only on `'DINH VU'`, colors from `PORT_COLORS`), and `matchDinhVuCorridorPeer()` normalizing via `normalizeLocation()`.
- In `src/lib/dvp/profile.ts`: encode the exact verified specs, throughput disclosures (2025 actual `513.942 TEU` AR p.20, 2026 AGM target `650.000 TEU`, advertised capability `>600.000 TEU/yr`), shareholder list as of `2025-12-31` (`PHP 51%`, `CTCP Vật tư Nông sản 18.7%`, `America LLC 8.533%`, `Other 21.767%`), source URLs, and `DVP_ECOSYSTEM_ASSETS` (`Depot Minh Phương` 4.4 ha / ~3,000 TEU / 100% DVP; `Công ty TNHH Tiếp vận SITC – Đình Vũ` ~15 ha / 51% DVP · 49% SITC) with explicit non-seaport scope note.
- In `src/lib/dvp/messages.ts`: provide complete `vi` and `en` copy mirroring `src/lib/cdn/messages.ts` & `src/lib/sgp/messages.ts`.
- In `src/lib/dvp/monthly.ts`: implement `aggregateDvpMonths` (delegating to `aggregatePhpMonths`) and `aggregateDvpCorridorMonths` (mirroring `aggregateSgpJvMonths` across `DINH_VU_CORRIDOR_PEERS`).

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/dvp.test.tsx`
Expected: PASS (all Task 1 domain tests green).

- [ ] **Step 5: Commit Task 1**

```bash
git add docs/superpowers/specs/2026-12-02-dvp-port-report-design.md docs/superpowers/plans/2026-12-02-dvp-port-report.md src/lib/dvp/presentation.ts src/lib/dvp/profile.ts src/lib/dvp/messages.ts src/lib/dvp/monthly.ts tests/dvp.test.tsx
git commit -m "feat(dvp): add DVP domain profile, corridor peer matching, and monthly aggregators"
```

---

### Task 2: Add DVP shared-DB Postgres query layer (`src/lib/dvp/queries.ts`)

**Files:**
- Create: `src/lib/dvp/queries.ts`
- Modify: `tests/dvp.test.tsx`

**Interfaces:**
- Consumes: `getDb` from `@/lib/db`, `validateDay` from `@/lib/php/config`, `TerminalMonth` from `@/lib/php/terminal-history`, `DailyMetric`, `DvpCorridorDailyRow` from `./monthly`, `DINH_VU_CORRIDOR_PEERS`, `DinhVuPeerCode`, `matchDinhVuCorridorPeer` from `./presentation`.
- Produces:
  - `DvpReportMetadata`, `DvpTodayArrival`, `DvpTodayArrivalsResult`, `DvpDataSummary`, `DvpAdminSummary`
  - `getDvpDailyData(fromDay: string, toDay: string): Promise<{ dvpDays: DailyMetric[]; corridorDays: DailyMetric[]; corridorDaily: DvpCorridorDailyRow[] }>`
  - `getDvpHistoryMonths(asOf: string): Promise<TerminalMonth[]>`
  - `getDvpReportMetadata(year: number, asOf: string): Promise<DvpReportMetadata>`
  - `getDvpTodayArrivals(day: string): Promise<DvpTodayArrivalsResult>`
  - `getDvpDataSummary(): Promise<DvpDataSummary>`
  - `getDvpAdminSummary(): Promise<DvpAdminSummary>`

- [ ] **Step 1: Add failing query tests in `tests/dvp.test.tsx`**

Mock `server-only` and `../src/lib/db` (`vi.mock('server-only', () => ({}))` and `vi.mock('../src/lib/db', ...)`), and test:
1. `getDvpDailyData('2026-01-01', '2026-01-03')`: verifies `dvpDays` turns a covered day with no DVP arrivals into `available: true, calls: 0, dwt: 0` while keeping uncovered days absent from `dvpDays`; verifies `corridorDays` includes only whole-region snapshot days (SQL query checks `TD_ShowShipPlan_Vao`); verifies `corridorDaily` folds diacritic/mixed-case `toName` rows (e.g. `'Đình Vũ'` and `'DINH VU'` on the same day) through `matchDinhVuCorridorPeer()` into a single `'DINH VU'` row and ignores non-peers like `'EURO DINH VU'`.
2. `getDvpTodayArrivals('2026-12-02')`: returns `{ available: false, observedAt: null, arrivals: [] }` when no `vessel_plan_days` row exists, and maps `event_key`, `planned_time`, `vessel_name`, `dwt`, `loa`, `from_name`, `agent` when present.
3. `getDvpHistoryMonths('2026-12-02')`: builds a continuous `TerminalMonth[]` timeline from first covered month through `asOf` with accurate `missing` / `partial` / `current` / `complete` statuses.
4. `getDvpDataSummary()` and `getDvpAdminSummary()`: verify numeric normalization and complete 6-peer `peerBreakdown` ordering even when some peers have zero calls.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/dvp.test.tsx`
Expected: FAIL because `src/lib/dvp/queries.ts` does not exist yet.

- [ ] **Step 3: Implement `src/lib/dvp/queries.ts`**

Implement all six exported query functions with `'server-only'`, `validateDay` input checks, strict `source_id = 'haiphong-maritime-authority'` filtering, `e.movement = 'arrival' AND e.to_terminal = 'dvp-dinh-vu'` for DVP primary queries, and `s.raw_html LIKE '%TD_ShowShipPlan_Vao%'` + JS `matchDinhVuCorridorPeer()` folding for corridor queries. Return `dwt: null` when `calls > 0` and all rows have `dwt IS NULL`, and `dwt: 0` when `calls === 0` on a covered day.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/dvp.test.tsx`
Expected: PASS (all Task 1 + Task 2 tests green).

- [ ] **Step 5: Commit Task 2**

```bash
git add src/lib/dvp/queries.ts tests/dvp.test.tsx
git commit -m "feat(dvp): add shared Hai Phong DB query layer for DVP and Dinh Vu corridor"
```

---

### Task 3: Build DVP report UI components and `/[locale]/ports/DVP` page

**Files:**
- Create: `src/components/ports/dvp-report.css`
- Create: `src/components/ports/dvp-profile.tsx`
- Create: `src/components/ports/dvp-today-arrivals.tsx`
- Create: `src/components/ports/dvp-monthly-chart.tsx`
- Create: `src/components/ports/dvp-corridor-chart.tsx`
- Create: `src/components/ports/dvp-detail-tabs.tsx`
- Create: `src/components/ports/dvp-report.tsx`
- Create: `src/app/[locale]/ports/DVP/page.tsx`
- Modify: `tests/dvp.test.tsx`

**Interfaces:**
- Consumes: `src/lib/dvp/{presentation,profile,messages,monthly,queries}`, `TerminalDwtChart` from `./terminal-dwt-chart`, `ReportYearSelect` from `./report-year-select`, `SiteBrand`, `BrandLogo`, `SiteFooter`, `AccountMenu`, `ThemeToggle`, `FadeInView`, `Table*`, `PageSkeleton`, `requireUser`, `vietnamDay`.
- Produces:
  - `DvpReport` component (`src/components/ports/dvp-report.tsx`)
  - `DvpCorridorChart` component (`src/components/ports/dvp-corridor-chart.tsx`)
  - Next.js App Router page `src/app/[locale]/ports/DVP/page.tsx` (`/vi/ports/DVP`, `/en/ports/DVP`).

- [ ] **Step 1: Add failing SSR component tests in `tests/dvp.test.tsx`**

Add tests using `renderToStaticMarkup` + `cheerio.load` asserting:
1. `DvpReport` renders in both `vi` and `en`:
   - Hero shows `DVP`, `HOSE`, annual KPIs (formatted DWT, calls, avg DWT/call, days covered), and year selector.
   - Tab list renders exactly 2 tabs (`Cảng Đình Vũ` & `Cụm bán đảo Đình Vũ` in `vi`; `Dinh Vu Port` & `Dinh Vu Corridor` in `en`).
   - Profile section renders `513.942 TEU` (2025 actual), `650.000 TEU` (2026 plan), `51%` (PHP), `18,7%` / `18.7%` (Vật tư Nông sản), `8,533%` / `8.533%` (America LLC), plus both ecosystem cards (`Depot Minh Phương` / `Minh Phuong` and `SITC`).
   - Today arrivals section renders vessel row when available, and honest empty/error messages when `available: false` or `todayLoadError: true`.
   - 12-month table renders 12 rows + total footer row.
2. `DvpCorridorChart` renders directly in both `vi` and `en`:
   - Renders all 6 Dinh Vu corridor peers with a `DVP` badge on `Cảng Đình Vũ`.
   - Displays `—` for DWT share when a month has `dwtShare: null` (missing DWT) without fabricating percentages, and shows honest empty state when `coveredMonths.length === 0`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/dvp.test.tsx`
Expected: FAIL because `DvpReport` and `DvpCorridorChart` do not exist yet.

- [ ] **Step 3: Implement DVP report components, CSS, and `/[locale]/ports/DVP/page.tsx`**

- `src/components/ports/dvp-report.css`: define `.dvp-report-site` Light/Dark tokens (building on `port-report-theme.css`, `php-report.css`, `cdn-report.css` patterns), 2-card `.dvp-ecosystem-grid`, `.dvp-corridor-badge` highlighting `DVP`, responsive breakpoints (`960px`, `600px`).
- `src/components/ports/dvp-profile.tsx`: render Cảng Đình Vũ profile card (photo `/images/ports/dvp.jpg`, 3 key specs, CFS/vehicle yard facts, verified 2025 actual vs 2026 AGM target with source links, 4-row shareholder breakdown as of `2025-12-31`, and 2-card logistics ecosystem section for Depot Minh Phương & SITC – Đình Vũ with clear non-seaport DWT disclosure).
- `src/components/ports/dvp-today-arrivals.tsx`: mirror `CdnTodayArrivals` for `DINH VU` (time, vessel, DWT, LOA, origin `fromName`, agent, source link to `DVP_PUBLIC_SOURCE`).
- `src/components/ports/dvp-monthly-chart.tsx`: interactive 12-month DWT/calls SVG bar chart reusing `php-contribution-chart.css` conventions.
- `src/components/ports/dvp-corridor-chart.tsx`: mirror `CaiMepChart` (`lach-huyen-chart.css`) for the 6 `DINH_VU_CORRIDOR_PEERS` (metric toggle `Theo DWT` / `Theo lượt tàu`, month selector, ranked horizontal market-share bars with `DVP` badge, 12-month 100%-stacked SVG trend columns, whole-region snapshot methodology note).
- `src/components/ports/dvp-detail-tabs.tsx`: `@base-ui/react/tabs` wrapper for `DVP_TABS` (`dvp-overview`, `dvp-corridor`).
- `src/components/ports/dvp-report.tsx`: assemble header, Hero Banner, `DvpDetailTabs` (Tab 1: `DvpProfile` + `DvpTodayArrivals` + `DvpMonthlyChart` + 12-month `Table` + `TerminalDwtChart`; Tab 2: `DvpCorridorChart`), and `SiteFooter`.
- `src/app/[locale]/ports/DVP/page.tsx`: mirror `src/app/[locale]/ports/SGP/page.tsx` (`generateMetadata`, `<Suspense>`, `await connection()`, `await requireUser(locale)`, parallel queries with `loadError`/`todayLoadError` fallbacks).

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/dvp.test.tsx`
Expected: PASS (all Task 1–3 tests green).

- [ ] **Step 5: Commit Task 3**

```bash
git add src/components/ports/dvp-report.css src/components/ports/dvp-profile.tsx src/components/ports/dvp-today-arrivals.tsx src/components/ports/dvp-monthly-chart.tsx src/components/ports/dvp-corridor-chart.tsx src/components/ports/dvp-detail-tabs.tsx src/components/ports/dvp-report.tsx src/app/\[locale\]/ports/DVP/page.tsx tests/dvp.test.tsx
git commit -m "feat(dvp): add standalone DVP port report page and Dinh Vu corridor comparison"
```

---

### Task 4: Wire DVP into Home directory, Vietnam map details, and `/admin/dvp` monitoring page

**Files:**
- Modify: `src/app/[locale]/page.tsx`
- Modify: `src/components/home/port-home.tsx`
- Modify: `src/components/home/port-directory.tsx`
- Modify: `src/components/home/port-details.tsx`
- Create: `src/components/admin/dvp-data-config.tsx`
- Create: `src/app/(entry)/admin/dvp/page.tsx`
- Modify: `src/components/admin/admin-sidebar.tsx`
- Modify: `tests/admin-sidebar.test.ts`
- Modify: `tests/dvp.test.tsx`

**Interfaces:**
- Consumes: `getDvpTodayArrivals`, `getDvpDataSummary`, `getDvpAdminSummary` from `@/lib/dvp/queries`, `getPhpJob` from `@/lib/php/jobs`, `DINH_VU_CORRIDOR_PEERS` from `@/lib/dvp/presentation`, `HomePhpPulse` from `src/components/home/port-home.tsx`.
- Produces:
  - Live `DVP` card in `PortDirectory` (`LIVE_PORT_ORDER` = `['PHP', 'CDN', 'GMD', 'SGP', 'DVP']`) with `dvpPulse` and `<Link href="/{locale}/ports/DVP">`
  - Live `DVP` detail link in `PortDetails`
  - Read-only `/admin/dvp` page + `DvpDataConfig` component + `/admin/dvp` item in `AdminSidebar`.

- [ ] **Step 1: Write failing integration tests in `tests/dvp.test.tsx` and update `tests/admin-sidebar.test.ts`**

- In `tests/dvp.test.tsx`, assert:
  1. `PortDirectory` renders `DVP` as `<a class="port-card is-live" href="/vi/ports/DVP">` (and `/en/ports/DVP`) with `dvpPulse` stats and DVP summary copy.
  2. `PortDetails` renders `<a href="/vi/ports/DVP" class="port-report-link">` when given a `DVP` `PortRecord`.
  3. `DvpDataConfig` renders Hai Phong coverage, DVP call/DWT totals, all 6 corridor peer counts, link to `/admin/php` for shared cron configuration, and link to `/vi/ports/DVP`.
- In `tests/admin-sidebar.test.ts`, add `/admin/dvp` and `'DVP · Cảng Đình Vũ'` to the asserted navigation items.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/dvp.test.tsx tests/admin-sidebar.test.ts`
Expected: FAIL because DVP is not yet in `LIVE_PORT_ORDER`, `PortDetails`, `AdminSidebar`, or `DvpDataConfig`.

- [ ] **Step 3: Implement Home, Map, and Admin integrations**

- `src/app/[locale]/page.tsx`: add `getDvpTodayArrivals(today)` and `getDvpDataSummary()` to `Promise.allSettled`, build `dvpPulse: HomePhpPulse`, pass `dvpPulse={dvpPulse}` to `<PortHome>`.
- `src/components/home/port-home.tsx`: add optional `dvpPulse?: HomePhpPulse` prop and forward to `<PortDirectory>`.
- `src/components/home/port-directory.tsx`: add `'DVP'` to `LIVE_PORT_ORDER`, add `dvpPulse?: HomePhpPulse`, handle `isDvp`, wire `pulse`, and add concise VI/EN description copy (*"Theo dõi lượt tàu & sức chở DWT tại Cảng Đình Vũ cùng thị phần cụm container bán đảo Đình Vũ."* / *"Planned inbound calls & DWT at Dinh Vu Port plus Dinh Vu peninsula container corridor share."*).
- `src/components/home/port-details.tsx`: add `port.stockTicker === 'DVP'` to the report link condition.
- `src/components/admin/dvp-data-config.tsx` & `src/app/(entry)/admin/dvp/page.tsx`: mirror `SgpDataConfig` and `admin/sgp/page.tsx` using `getPhpJob()` and `getDvpAdminSummary()` (read-only shared Hai Phong cron summary + link to `/admin/php` + link to `/vi/ports/DVP`, no duplicate sync button mutating PHP's job lease).
- `src/components/admin/admin-sidebar.tsx`: add `/admin/dvp` (`DVP · Cảng Đình Vũ`) under `Dữ liệu & Đồng bộ`.

- [ ] **Step 4: Run full verification suite**

Run:
- `npx vitest run tests/dvp.test.tsx tests/admin-sidebar.test.ts` (Expected: PASS)
- `npm test` (Expected: all test suites PASS)
- `npm run typecheck` (Expected: exit 0)
- `npm run lint` (Expected: exit 0)
- `npm run build` (Expected: Next.js production build succeeds with `/[locale]/ports/DVP` and `/admin/dvp` routes)

- [ ] **Step 5: Commit Task 4**

```bash
git add src/app/\[locale\]/page.tsx src/components/home/port-home.tsx src/components/home/port-directory.tsx src/components/home/port-details.tsx src/components/admin/dvp-data-config.tsx src/app/\(entry\)/admin/dvp/page.tsx src/components/admin/admin-sidebar.tsx tests/admin-sidebar.test.ts tests/dvp.test.tsx
git commit -m "feat(dvp): enable DVP on home directory, map details, and /admin/dvp"
```
