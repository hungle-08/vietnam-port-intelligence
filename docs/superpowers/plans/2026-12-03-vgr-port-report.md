# VGR (CTCP Cảng Xanh VIP / VIP Greenport) Port Intelligence Report Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Launch a standalone bilingual (`vi` / `en`) port intelligence report for **VGR (Cảng Xanh VIP / VIP Greenport)** at `/[locale]/ports/VGR` sharing a generalized 6-peer Dinh Vu Peninsula corridor comparison chart with `DVP`, Home directory/map live integration (`vgrPulse`), and a read-only `/admin/vgr` monitoring page—reusing the existing Hai Phong Maritime Administration database with zero new cron jobs or migrations.

**Architecture:** Build `src/lib/vgr/` (`presentation`, `profile`, `messages`, `monthly`, `queries`) reading strictly from whole-region Hai Phong snapshots (`source_id = 'haiphong-maritime-authority'` and `raw_html LIKE '%TD_ShowShipPlan_Vao%'`) and strictly isolating `VIP GREEN PORT` / `VIP GREENPORT` from Viconship's separate `GREEN PORT` and `NAM HAI DINH VU` terminals. Extract `src/components/ports/dinh-vu-corridor-chart.tsx` from `dvp-corridor-chart.tsx` so both `/ports/DVP` and `/ports/VGR` share one styled 6-peer corridor chart, build the VGR report UI using `port-report-theme.css` + `php-report.css`, and wire `VGR` into Home, Map `PortDetails`, and `/admin/vgr`.

**Tech Stack:** Next.js 16 (App Router, Server Components, `connection()`), React 19, TypeScript, Neon Postgres (`@neondatabase/serverless`), `@base-ui/react/tabs`, `lucide-react`, CSS custom properties, Vitest + `react-dom/server` + `cheerio`.

**Spec:** `docs/superpowers/specs/2026-12-03-vgr-port-report-design.md`

## Global Constraints

- Zero new cron routes, zero new `vessel_daily_jobs` rows, and zero new database migrations.
- Do not modify `PHP`, `CDN`, `GMD`, or `SGP` report metrics or break existing `DVP` report behavior/tests.
- Strictly match `VIP GREEN PORT` and `VIP GREENPORT` (normalized via `normalizeLocation()`) for VGR; NEVER match `GREEN PORT`, `GREENPORT`, `NAM HAI DINH VU`, `NAM DINH VU`, or `DINH VU`.
- Gate ALL VGR coverage and queries strictly on whole-region snapshots (`s.raw_html LIKE '%TD_ShowShipPlan_Vao%'`) so older PHP-scoped snapshots never fabricate false zero-arrival days.
- Clearly label VGR's verified 2025 actual vs 2026 AGM plan figures as corporate revenue/PBT (not unverified TEU throughput); never infer TEU utilization from vessel DWT.
- Support both `vi` and `en` locales everywhere and format Vietnam dates/times with `Asia/Ho_Chi_Minh`.

## Review Focus

- `GREEN PORT` vs `VIP GREEN PORT` isolation: a day containing both `GREEN PORT` (Evergreen vessel calling VSC's separate Greenport) and `VIP GREEN PORT` (Evergreen vessel calling VGR) must count ONLY `VIP GREEN PORT` in VGR totals and report `GREEN PORT` separately under `greenPortExcludedCalls` in admin summary.
- Whole-region snapshot gating on every VGR query (`getVgrDailyData`, `getVgrTodayArrivals`, `getVgrHistoryMonths`, `getVgrReportMetadata`, `getVgrDataSummary`): a date present in `vessel_plan_days` whose snapshot lacks `TD_ShowShipPlan_Vao` must yield `available: false` (never a false `calls: 0, dwt: 0`).
- Extracting `DinhVuCorridorChart` must keep both `DvpCorridorChart` (`highlightPeer="DINH VU"`, `DVP` badge, `./gmd-report.css` + `./php-contribution-chart.css` imported) and VGR's Tab 2 (`highlightPeer="VIP GREEN PORT"`, `VGR` badge) styled identically without breaking any `tests/dvp.test.tsx` assertions.
- UI CSS & accessibility parity from day one: `VgrMonthlyChart` must use `.php-chart-axis`, `.php-chart-bar-total`, `.php-chart-detail`, keyboard `tabIndex`/`role="button"`/`onKeyDown`/`onBlur`, and `'—'` for covered null-DWT months; `VgrTodayArrivals` must use `.php-today-arrivals-footer` and `.php-today-arrivals-updated` gated on `data.available && data.observedAt && !loadError`; `VgrProfile` sections must have proper vertical spacing and `h3` typography.
- Existing `tests/admin-sidebar.test.ts` and `PortDirectory`: adding `/admin/vgr` and `'VGR'` to `LIVE_PORT_ORDER` must keep all existing live ports (`PHP`, `CDN`, `GMD`, `SGP`, `DVP`) and tests green.

---

### Task 1: Create VGR domain modules and support `VIP GREENPORT` variant in corridor matching

**Files:**
- Modify: `src/lib/dvp/presentation.ts`
- Create: `src/lib/vgr/presentation.ts`
- Create: `src/lib/vgr/profile.ts`
- Create: `src/lib/vgr/messages.ts`
- Create: `src/lib/vgr/monthly.ts`
- Create: `tests/vgr.test.tsx`

**Interfaces:**
- Consumes: `normalizeLocation` from `@/lib/php/directory`, `PORT_COLORS` from `@/lib/ports/colors`, `aggregatePhpMonths`, `resolveReportYear`, `DailyMetric`, `MonthlyMetric`, `MonthStatus` from `@/lib/php/monthly`, `aggregateDvpCorridorMonths`, `DvpCorridorDailyRow`, `DvpCorridorMonth` from `@/lib/dvp/monthly`, `Locale` from `@/lib/i18n`.
- Produces:
  - Updated `matchDinhVuCorridorPeer()` in `src/lib/dvp/presentation.ts` normalizing `'VIP GREENPORT'` → `'VIP GREEN PORT'`.
  - `VGR_PUBLIC_SOURCE`, `VGR_WEBSITE`, `VGR_EPORT_URL`, `VGR_TABS`, `VgrTabId`, `VGR_COLOR`, `isVgrLocation(rawName: string | null | undefined): boolean`, `isSeparateGreenPort(rawName: string | null | undefined): boolean` in `src/lib/vgr/presentation.ts`.
  - `VGR_PORT_PROFILE`, `VGR_VSC_SCOPE_CLARIFICATION` in `src/lib/vgr/profile.ts`.
  - `vgrMessages(locale: Locale)` in `src/lib/vgr/messages.ts`.
  - `aggregateVgrMonths`, `aggregateVgrCorridorMonths`, re-exported types in `src/lib/vgr/monthly.ts`.

- [ ] **Step 1: Write failing domain tests in `tests/vgr.test.tsx`**

Create `tests/vgr.test.tsx` testing:
1. `isVgrLocation()` returns `true` for `'VIP GREEN PORT'`, `'VIP GREENPORT'`, `'  vip  green port '`, `'Vip GreenPort'` and returns `false` for `'GREEN PORT'`, `'GREENPORT'`, `'NAM HAI DINH VU'`, `'NAM DINH VU'`, `'DINH VU'`, `''`, `null`, `undefined`.
2. `isSeparateGreenPort()` returns `true` for `'GREEN PORT'` and `'GREENPORT'`, and `false` for `'VIP GREEN PORT'`, `'VIP GREENPORT'`, `'DINH VU'`.
3. `matchDinhVuCorridorPeer('VIP GREENPORT')` resolves to `'VIP GREEN PORT'` while `matchDinhVuCorridorPeer('GREEN PORT')` remains `null`.
4. `VGR_PORT_PROFILE` shareholders sum to `100` (`54.35 + 21.74 + 13.7 + 10.21`), photo is `/images/ports/vgr-aerial.jpg`, financials clearly separate 2025 actual (`1.153 tỷ`) vs 2026 plan (`1.021,6 tỷ`), and `vgrMessages('vi'|'en')` returns localized strings.
5. `aggregateVgrMonths` and `aggregateVgrCorridorMonths` compute totals and corridor shares accurately.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/vgr.test.tsx`
Expected: FAIL because `src/lib/vgr/*` modules do not exist yet.

- [ ] **Step 3: Update `src/lib/dvp/presentation.ts` and implement `src/lib/vgr/{presentation,profile,messages,monthly}.ts`**

- In `src/lib/dvp/presentation.ts`, normalize `'VIP GREENPORT'` to `'VIP GREEN PORT'` inside `matchDinhVuCorridorPeer()`.
- Implement `src/lib/vgr/presentation.ts`, `profile.ts`, `messages.ts`, and `monthly.ts` with exact spec values (2 berths · 400 m, 20 ha, -9.5 m, 42,000 DWT / 2,500 TEU / LOA 226 m, 12,000 TEU yard / 2,000 reefer plugs / 5 quay cranes, VSC 54.35% / Evergreen 21.74% / Leadvisors 13.70% / Others 10.21%, explicit VSC `GREEN PORT` & `NAM HAI DINH VU` exclusion block).

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/vgr.test.tsx tests/dvp.test.tsx`
Expected: PASS (all VGR + DVP domain tests green).

- [ ] **Step 5: Commit Task 1**

```bash
git add docs/superpowers/specs/2026-12-03-vgr-port-report-design.md docs/superpowers/plans/2026-12-03-vgr-port-report.md src/lib/dvp/presentation.ts src/lib/vgr/presentation.ts src/lib/vgr/profile.ts src/lib/vgr/messages.ts src/lib/vgr/monthly.ts tests/vgr.test.tsx
git commit -m "feat(vgr): add VGR domain profile, strict location matching, and monthly wrappers"
```

---

### Task 2: Add VGR shared-DB Hai Phong query layer (`src/lib/vgr/queries.ts`)

**Files:**
- Create: `src/lib/vgr/queries.ts`
- Modify: `tests/vgr.test.tsx`

**Interfaces:**
- Consumes: `getDb` from `@/lib/db`, `validateDay` from `@/lib/php/config`, `TerminalMonth` from `@/lib/php/terminal-history`, `DINH_VU_CORRIDOR_PEERS`, `matchDinhVuCorridorPeer`, `DinhVuPeerCode` from `@/lib/dvp/presentation`, `isVgrLocation`, `isSeparateGreenPort` from `./presentation`, `DailyMetric`, `VgrCorridorDailyRow` from `./monthly`.
- Produces:
  - `VgrReportMetadata`, `VgrTodayArrival`, `VgrTodayArrivalsResult`, `VgrDataSummary`, `VgrAdminSummary`
  - `getVgrDailyData(fromDay: string, toDay: string): Promise<{ vgrDays: DailyMetric[]; corridorDays: DailyMetric[]; corridorDaily: VgrCorridorDailyRow[] }>`
  - `getVgrHistoryMonths(asOf: string): Promise<TerminalMonth[]>`
  - `getVgrReportMetadata(year: number, asOf: string): Promise<VgrReportMetadata>`
  - `getVgrTodayArrivals(day: string): Promise<VgrTodayArrivalsResult>`
  - `getVgrDataSummary(): Promise<VgrDataSummary>`
  - `getVgrAdminSummary(): Promise<VgrAdminSummary>`

- [ ] **Step 1: Add failing query tests in `tests/vgr.test.tsx`**

Mock `server-only` and `../src/lib/db` and assert:
1. `getVgrDailyData('2026-01-01', '2026-01-03')`:
   - Both SQL queries strictly include `TD_ShowShipPlan_Vao` (whole-region snapshots only).
   - Covered day `2026-01-01` with `VIP GREEN PORT` (1 call, 22383 DWT), `VIP GREENPORT` (1 call, 18000 DWT), and `GREEN PORT` (2 calls, 40000 DWT) folds ONLY `VIP GREEN PORT` + `VIP GREENPORT` into `vgrDays` (`calls: 2, dwt: 40383`) and ignores `GREEN PORT`.
   - Covered day `2026-01-02` with zero VGR arrivals yields `available: true, calls: 0, dwt: 0`.
   - Uncovered / PHP-only day `2026-01-03` is absent from `vgrDays` and `corridorDays`.
2. `getVgrTodayArrivals('2026-12-02')`:
   - Returns `{ available: false, observedAt: null, arrivals: [] }` when no whole-region snapshot exists (`TD_ShowShipPlan_Vao`).
   - Filters returned rows through `isVgrLocation()` so `GREEN PORT` rows are excluded even if present in the snapshot.
3. `getVgrHistoryMonths('2026-03-05')`, `getVgrReportMetadata(2026, '2026-12-02')`, `getVgrDataSummary()`, and `getVgrAdminSummary()`: verify whole-region gating, `greenPortExcludedCalls` counting `GREEN PORT` separately, and 6-peer `peerBreakdown`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/vgr.test.tsx`
Expected: FAIL because `src/lib/vgr/queries.ts` does not exist yet.

- [ ] **Step 3: Implement `src/lib/vgr/queries.ts`**

Implement all 6 query functions with `'server-only'`, `validateDay` guards, strict `d.source_id = 'haiphong-maritime-authority' AND s.raw_html LIKE '%TD_ShowShipPlan_Vao%'` filtering, and JS folding via `isVgrLocation()`, `isSeparateGreenPort()`, and `matchDinhVuCorridorPeer()`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/vgr.test.tsx`
Expected: PASS (all Task 1 + Task 2 VGR tests green).

- [ ] **Step 5: Commit Task 2**

```bash
git add src/lib/vgr/queries.ts tests/vgr.test.tsx
git commit -m "feat(vgr): add whole-region Hai Phong DB query layer isolating VIP Greenport"
```

---

### Task 3: Extract shared `DinhVuCorridorChart` and build VGR report UI + `/[locale]/ports/VGR` page

**Files:**
- Create: `src/components/ports/dinh-vu-corridor-chart.tsx`
- Modify: `src/components/ports/dvp-corridor-chart.tsx`
- Create: `src/components/ports/vgr-report.css`
- Create: `src/components/ports/vgr-profile.tsx`
- Create: `src/components/ports/vgr-today-arrivals.tsx`
- Create: `src/components/ports/vgr-monthly-chart.tsx`
- Create: `src/components/ports/vgr-detail-tabs.tsx`
- Create: `src/components/ports/vgr-report.tsx`
- Create: `src/app/[locale]/ports/VGR/page.tsx`
- Modify: `tests/vgr.test.tsx`

**Interfaces:**
- Consumes: `src/lib/vgr/*`, `DINH_VU_CORRIDOR_PEERS`, `DinhVuPeerCode` from `@/lib/dvp/presentation`, `TerminalDwtChart`, `ReportYearSelect`, `SiteBrand`, `BrandLogo`, `SiteFooter`, `AccountMenu`, `ThemeToggle`, `FadeInView`, `Table*`, `PageSkeleton`, `requireUser`, `vietnamDay`.
- Produces:
  - Shared `DinhVuCorridorChart` (`src/components/ports/dinh-vu-corridor-chart.tsx`) accepting `highlightPeer: DinhVuPeerCode`
  - Thin `DvpCorridorChart` wrapper keeping all CSS imports & `DVP` badge intact
  - `VgrReport`, `VgrMonthlyChart`, `VgrTodayArrivals` components and `src/app/[locale]/ports/VGR/page.tsx`.

- [ ] **Step 1: Add failing SSR & UI regression contract tests in `tests/vgr.test.tsx`**

Test:
1. `VgrReport` renders in both `vi` and `en` with hero (`VGR`, `UPCOM`, `/images/ports/vgr-aerial.jpg`), 2 tabs (`Cảng Xanh VIP` & `Cụm bán đảo Đình Vũ` / `VIP Greenport` & `Dinh Vu Corridor`), 3 key specs (`400 m`, `42.000 DWT`/`42,000 DWT`, `12.000 TEU`/`12,000 TEU`), 2025/2026 financial disclosure (`1.153`, `1.021,6` / `1,021.6`), shareholders (`54,35%`/`54.35%`, `21,74%`/`21.74%`, `13,7%`/`13.7%`), VSC scope separation card (`GREEN PORT`), today's arrivals + empty/error states, and 12-month table.
2. `DinhVuCorridorChart` with `highlightPeer="VIP GREEN PORT"` renders all 6 peers, highlights `VIP Greenport` with `VGR` badge (`is-highlighted`), and shows `—` on missing-DWT months.
3. UI regression contracts matching DVP's hardened checks:
   - `dinh-vu-corridor-chart.tsx` imports `./lach-huyen-chart.css`, `./php-contribution-chart.css`, `./gmd-report.css`, and `./dvp-report.css`.
   - `VgrMonthlyChart` uses `.php-chart-axis`, `.php-chart-bar-total`, keyboard `tabindex="0"` + `role="button"`, `'—'` for covered null-DWT months, and `.php-chart-detail` styled in `vgr-report.css`.
   - `VgrTodayArrivals` uses `.php-today-arrivals-footer` and `.php-today-arrivals-updated` (hidden on `loadError` / `available: false`).
   - `vgr-report.css` defines `margin-bottom` and `h3` typography for VGR profile sections.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/vgr.test.tsx`
Expected: FAIL because `DinhVuCorridorChart` and `VgrReport` components do not exist yet.

- [ ] **Step 3: Implement shared `DinhVuCorridorChart`, refactor `DvpCorridorChart` wrapper, and implement VGR UI + `/[locale]/ports/VGR/page.tsx`**

- Extract `src/components/ports/dinh-vu-corridor-chart.tsx` supporting `highlightPeer: DinhVuPeerCode` (`'DINH VU'` → `DVP` badge + `.is-dvp`; `'VIP GREEN PORT'` → `VGR` badge + `.is-highlighted`), keeping `./gmd-report.css` and `./php-contribution-chart.css` imported in both `dinh-vu-corridor-chart.tsx` and `dvp-corridor-chart.tsx`.
- Implement `vgr-report.css`, `vgr-profile.tsx`, `vgr-today-arrivals.tsx`, `vgr-monthly-chart.tsx`, `vgr-detail-tabs.tsx`, `vgr-report.tsx`, and `src/app/[locale]/ports/VGR/page.tsx`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/vgr.test.tsx tests/dvp.test.tsx`
Expected: PASS (all VGR + DVP tests green).

- [ ] **Step 5: Commit Task 3**

```bash
git add src/components/ports/dinh-vu-corridor-chart.tsx src/components/ports/dvp-corridor-chart.tsx src/components/ports/vgr-report.css src/components/ports/vgr-profile.tsx src/components/ports/vgr-today-arrivals.tsx src/components/ports/vgr-monthly-chart.tsx src/components/ports/vgr-detail-tabs.tsx src/components/ports/vgr-report.tsx src/app/\[locale\]/ports/VGR/page.tsx tests/vgr.test.tsx
git commit -m "feat(vgr): extract shared Dinh Vu corridor chart and add VGR port report page"
```

---

### Task 4: Wire VGR into Home directory, Vietnam map details, and `/admin/vgr` monitoring page

**Files:**
- Modify: `src/app/[locale]/page.tsx`
- Modify: `src/components/home/port-home.tsx`
- Modify: `src/components/home/port-directory.tsx`
- Modify: `src/components/home/port-details.tsx`
- Create: `src/components/admin/vgr-data-config.tsx`
- Create: `src/app/(entry)/admin/vgr/page.tsx`
- Modify: `src/components/admin/admin-sidebar.tsx`
- Modify: `tests/admin-sidebar.test.ts`
- Modify: `tests/vgr.test.tsx`

**Interfaces:**
- Consumes: `getVgrTodayArrivals`, `getVgrDataSummary`, `getVgrAdminSummary` from `@/lib/vgr/queries`, `getPhpJob` from `@/lib/php/jobs`, `DINH_VU_CORRIDOR_PEERS` from `@/lib/dvp/presentation`, `HomePhpPulse` from `src/components/home/port-home.tsx`.
- Produces:
  - Live `VGR` card in `PortDirectory` (`LIVE_PORT_ORDER` = `['PHP', 'CDN', 'GMD', 'SGP', 'DVP', 'VGR']`) with `vgrPulse` and `<Link href="/{locale}/ports/VGR">`
  - Live `VGR` detail link in `PortDetails`
  - Read-only `/admin/vgr` page + `VgrDataConfig` + `/admin/vgr` item in `AdminSidebar`.

- [ ] **Step 1: Add failing integration tests in `tests/vgr.test.tsx` and update `tests/admin-sidebar.test.ts`**

- In `tests/vgr.test.tsx`, assert:
  1. `PortDirectory` renders `VGR` as `<a class="port-card is-live" href="/vi/ports/VGR">` (and `/en/ports/VGR`) with `vgrPulse` and VGR summary copy.
  2. `PortDetails` renders `<a href="/vi/ports/VGR" class="port-report-link">` for a `VGR` `PortRecord`.
  3. `VgrDataConfig` renders Hai Phong whole-region coverage, VGR totals, excluded `GREEN PORT` arrival count, 6 corridor peers, link to `/admin/php`, and link to `/vi/ports/VGR`.
- In `tests/admin-sidebar.test.ts`, add `/admin/vgr` and `'VGR · Cảng Xanh VIP'` to the asserted navigation items.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/vgr.test.tsx tests/admin-sidebar.test.ts`
Expected: FAIL because VGR is not yet in `LIVE_PORT_ORDER`, `PortDetails`, `AdminSidebar`, or `VgrDataConfig`.

- [ ] **Step 3: Implement Home, Map, and Admin integrations**

- `src/app/[locale]/page.tsx`: fetch `getVgrTodayArrivals(today)` and `getVgrDataSummary()` inside `Promise.allSettled`, build `vgrPulse`, pass to `<PortHome>`.
- `src/components/home/port-home.tsx`: add optional `vgrPulse?: HomePhpPulse` prop and pass to `<PortDirectory>`.
- `src/components/home/port-directory.tsx`: add `'VGR'` to `LIVE_PORT_ORDER`, wire `vgrPulse` & `isVgr`, add VI/EN description copy (*"Theo dõi lượt tàu & sức chở DWT tại Cảng Xanh VIP cùng thị phần cụm container bán đảo Đình Vũ."* / *"Planned inbound calls & DWT at VIP Greenport plus Dinh Vu peninsula container corridor share."*).
- `src/components/home/port-details.tsx`: add `port.stockTicker === 'VGR'` to the live report link check.
- `src/components/admin/vgr-data-config.tsx` & `src/app/(entry)/admin/vgr/page.tsx`: mirror `DvpDataConfig` and `admin/dvp/page.tsx` using `getPhpJob()` and `getVgrAdminSummary()`, explicitly displaying excluded `GREEN PORT` calls alongside the 6 corridor peers.
- `src/components/admin/admin-sidebar.tsx`: add `/admin/vgr` (`VGR · Cảng Xanh VIP`) under `Dữ liệu & Đồng bộ`.

- [ ] **Step 4: Run full verification suite**

Run:
- `npx vitest run tests/vgr.test.tsx tests/dvp.test.tsx tests/admin-sidebar.test.ts` (Expected: PASS)
- `npm test` (Expected: all test suites PASS)
- `npm run typecheck` (Expected: exit 0)
- `npm run lint` (Expected: exit 0)
- `npm run build` (Expected: exit 0 with `/[locale]/ports/VGR` and `/admin/vgr` routes built cleanly)

- [ ] **Step 5: Commit Task 4**

```bash
git add src/app/\[locale\]/page.tsx src/components/home/port-home.tsx src/components/home/port-directory.tsx src/components/home/port-details.tsx src/components/admin/vgr-data-config.tsx src/app/\(entry\)/admin/vgr/page.tsx src/components/admin/admin-sidebar.tsx tests/admin-sidebar.test.ts tests/vgr.test.tsx
git commit -m "feat(vgr): enable VGR on home directory, map details, and /admin/vgr"
```
