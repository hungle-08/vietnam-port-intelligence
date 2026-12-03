# PDN (CTCP Cảng Đồng Nai) Port Intelligence Report & Shared Dong Nai VMA Pipeline — Design Specification

**Date:** 2026-12-03
**Ticker:** `PDN` (HOSE — Công ty Cổ phần Cảng Đồng Nai / Dong Nai Port JSC)
**Scope:** Standalone bilingual (`vi` / `en`) port report at `/[locale]/ports/PDN`, live Home/Map integration, `/admin/pdn` operational config & sync panel, and a **shared Dong Nai Maritime Authority (VMA) ingestion foundation** (`dongnai_vma_*`) designed to serve both `PDN` now and `PAP` (Cảng Phước An) in a follow-up with zero new cron jobs or schema migrations.

---

## 1. Verified Business & Operational Context (PDN)

- **Operator:** CTCP Cảng Đồng Nai (HOSE: `PDN`), website `https://www.dongnaiport.com.vn/`.
- **Major Shareholders (late 2026):**
  - Tổng Công ty Phát triển Khu công nghiệp — Sonadezi (`SNZ`): **51.00%**
  - Tổng Công ty CP Đường sông Miền Nam — Sowatco (`SWC`): **20.25%**
  - CTCP Transimex (`TMS`): **9.63%**
  - Other institutional & public shareholders: **19.12%** (sum = `100.00%`)
- **Verified Financials & Volume (2025 AGM Report & 9M 2026):**
  - **FY 2025 Actual:** Total revenue **1,616 tỷ đồng** (net revenue ~1,576 tỷ), Net profit after tax **436 tỷ đồng** (+26% YoY).
    - **Container & Logistics segment (~67% of operating revenue):** **1,061 tỷ đồng**, **1.53 million TEU** (+9% YoY) — centered at **Long Bình Tân** via domestic river barges (Dong Nai River ↔ Cat Lai / Cai Mep).
    - **General / Bulk / Liquid Cargo segment (~33% of operating revenue):** **515 tỷ đồng**, **7.65 million tonnes** (+13% YoY) — centered at **Gò Dầu A & B** on the Thi Vai River (vessels up to 30,000 DWT: iron slag, coal, alumina, cement, steel, chemicals, LPG).
  - **9M 2026 Actual:** Net profit **>369 tỷ đồng** (+11% YoY, ~81% of full-year profit target), gross margin ~40%, cash/stock dividend policy ~40%.
  - **Key Growth Catalyst (Gò Dầu B):** **Berth B6 (30,000 DWT)** dredging completed and **Gò Dầu fuel depot** progressing to supply jet fuel for Long Thanh International Airport.
- **Asset Image:** Existing aerial photo `public/images/ports/pdn-godau.jpg` (visually verified: Thi Vai River view of Gò Dầu wharves, bulk yards, LPG/liquid tanks, and berthed vessels).

---

## 2. Official Data Source & Shared Dong Nai VMA Architecture

### 2.1 Primary Data Source (Verified Live)
- **Authority:** Cảng vụ Hàng hải Đồng Nai (`https://cangvuhanghaidongnai.gov.vn/`, `portofAuthority = "11"`).
- **Public VMA Portal:** `http://123.25.204.166/web/guest/public-kh` (linked directly from the official Dong Nai Maritime Authority homepage under *"Kế hoạch điều động tàu"*).
- **Protocol:** Identical Liferay VMA `vma_WAR_TichHopGiaoThongportlet` JSON API already proven in production for Da Nang (`src/lib/cdn/`):
  - Verified init path `DONGNAI_VMA_INIT_PATH`:
    `/web/guest/public-kh?p_p_id=vma_WAR_TichHopGiaoThongportlet&p_p_lifecycle=2&p_p_state=normal&p_p_mode=view&p_p_cacheability=cacheLevelPage&p_p_col_id=column-1&p_p_col_count=1&p_p_resource_id=getURLInit`
  - Returns session-scoped endpoints (`getVmaItinerarySchedule_Come_URL`, `getVmaScheduleShiftingURL`, `getVmaScheduleCargolistURL`, `getVmaShip_Ship_URL`). Collector rewrites returned endpoint origins to match configured `baseUrl` so switching `source_url` to a future official hostname works seamlessly.
- **Live Data Verification (500 most recent rows, 2026-10-23 → 2026-12-03):**
  - `BC187` (**Bến cảng Gò Dầu B**): 55 calls (~41/mo), **100% have DWT**, max 29,794 DWT. Wharves: `55122` (`B1`), `55123` (`B2`), `55124` (`B3`), `6X365` (`B4`), `70509` (`B5`), plus regex fallback on berth name (`cầu (?:cảng )?số (\d+)` / `B(\d+)`) for upcoming `B6`.
  - `BC186` (**Bến cảng Gò Dầu A**): 38 calls (~28/mo), **100% have DWT**, max 19,766 DWT. Wharves: `55119` (`A1`), `55120` (`A2`), `55121` (`A3`), plus regex fallback (`A(\d+)` / `cầu (?:cảng )?số (\d+)`).
  - `BC185` (**Bến cảng Đồng Nai – Phân cảng Long Bình Tân**): only 9 calls (~7/mo, ocean/VR-SB only; omits domestic container barges). Wharves: `54948` (`LBT2`), `55050` (`LBT3`) + regex fallback.
  - `K0002` (**Bến cảng Phước An — `PAP`**): 175 calls (~130/mo), max 119,954 DWT (container vessels MSC, SITC, Wan Hai). Wharves: `K0034` (`PA5`), `K0010` (`PA6`), `K0039` (`PA7`), `K0045` (`PA8`), `K0048` (`PA9`) + regex fallback.
  - **Strict Exclusions:** `K0005` (*Cảng thủy nội địa Long Bình* — Sowatco/SWC in Thu Duc, NOT PDN), `BC188` (Vedan), `BC189` (Long Thành), `BC190` (Gas PVC Phước Thái).
  - **Multi-Terminal Shifting Attribution (Shared PDN + PAP):** Whenever an arrival has `terminal_code IS NULL` (e.g., anchorage `K0001` or `BC401`) and a shifting order for the same `itinerary_no` moves the vessel to any classified `to_terminal_code` (`PDN_GO_DAU_B`, `PDN_GO_DAU_A`, `PDN_LONG_BINH_TAN`, `PAP_PHUOC_AN`), the arrival adopts `terminal_code = to_terminal_code`, `berth_code = to_berth_code`, `via_shifting = true`. Direct calls with a non-null `terminal_code` keep their original terminal on intra-port berth shifts (e.g., `B1` → `B2`).
  - **Deterministic Outlier Window:** `parseDongNaiVmaDateTime(raw, maxAllowedDate)` rejects `year < 2015` or `date > maxAllowedDate` (default `addDays(toDate, 14)`), deterministically skipping VMA typo outliers like `2028` and `2032` without skipping valid near-term schedules.
  - **Cargo Deduplication & Tonnage Aggregation Rule:** Live VMA `cargolist` responses contain vessel-level summary rows with `portHarbourCode === ""` (e.g., 860 TNE split across 430 TNE at `BC186` and 430 TNE at `BC185`). To prevent double-counting, PDN cargo aggregation counts **only berth-attributed cargo rows** (`terminal_code IN ('PDN_GO_DAU_A', 'PDN_GO_DAU_B')`, i.e., explicit `BC186`/`BC187` rows), deduplicates `plan_date` via a per-`itinerary_no` CTE (`SELECT itinerary_no, MIN(plan_date) AS plan_date FROM dongnai_vma_arrivals WHERE terminal_code IN ('PDN_GO_DAU_A', 'PDN_GO_DAU_B') GROUP BY itinerary_no`) so multi-schedule itineraries never fan out, normalizes tonnage units (`TNE`/`MT`/`TON` as 1×, `KGM` as ÷1000; non-weight units like `TEU` excluded from tonnage), and buckets `cargo_type_name` into 3 groups: **Dry / Bulk** (`HÀNG KHÔ` / `DRY*`), **Liquid & LPG** (`HÀNG LỎNG` / `LIQ*`), and **General / Other**.
- **Configurable Source URL:** Admin validation allows both the verified static IP `123.25.204.166` and any official `*.cangvuhanghaidongnai.gov.vn` / `cangvuhanghaidongnai.gov.vn` hostname (HTTP or HTTPS) so operators can migrate seamlessly if the authority binds a domain later.

### 2.2 Database Schema (`db/migrations/0030_dongnai_vma_schedules.sql`)
Mirrors the slimmed production CDN schema (`0025` + `0026` + `0027`), generalized for all Dong Nai ports:
- `dongnai_vma_arrivals`: `schedule_id` PK, `itinerary_no`, `plan_date`, `arrived_at`, `vessel_name`, `imo_number`, `flag_code`, `vr_code`, `harbour_code`, `wharf_code`, `berth_name`, `terminal_code` (`'PDN_GO_DAU_B' | 'PDN_GO_DAU_A' | 'PDN_LONG_BINH_TAN' | 'PAP_PHUOC_AN' | null`), `berth_code` (`'B1'..'B6'`, `'A1'..'A3'`, `'LBT2'..'LBT3'`, `'PA5'..'PA9'`), `via_shifting`, `dwt`, `gt`, `loa`, `ship_agency_name`, `payload` jsonb, `updated_at`.
  - Indexes on `(plan_date)`, `(terminal_code, plan_date)`, `(harbour_code, plan_date)`, `(itinerary_no)`.
- `dongnai_vma_shiftings`: `shifting_id` PK, `itinerary_no`, `shifting_date`, `shifting_at`, `vessel_name`, `from_harbour_code`, `to_harbour_code`, `to_wharf_code`, `to_wharf_name`, `to_terminal_code`, `to_berth_code`, `reason_to_shift`, `updated_at`.
- `dongnai_vma_cargos`: `cargolist_id` PK, `itinerary_no`, `vessel_name`, `port_harbour_code`, `terminal_code`, `berth_code`, `cargo_category_name`, `cargo_type_name`, `cargo_code_name`, `description`, `quantity`, `unit`, `updated_at`.
- `dongnai_vma_ships`: persistent IMO ship spec cache (`imo_number` PK, `ship_name`, `flag_code`, `dwt`, `gt`, `loa`, `updated_at`).
- `dongnai_vma_sync_runs`: run telemetry (`id`, `from_date`, `to_date`, `started_at`, `finished_at`, `status`, `arrivals_stored`, `pdn_arrivals_stored`, `pap_arrivals_stored`, `shiftings_stored`, `cargos_stored`, `http_requests`, `http_errors`, `avg_latency_ms`, `notes`).
- `vessel_daily_jobs` seed row: `id = 'dongnai-vessel-dwt'`, `enabled = true`, `interval_days = 1`, `run_hour = 8`, `secondary_run_hour = 14`, `source_url = 'http://123.25.204.166'`.

### 2.3 Cron & Backfill Pipeline
- **Cron route:** `src/app/api/cron/dongnai-vessel-plans/route.ts` (`maxDuration = 60`, Bearer `CRON_SECRET`, calls `runDongNaiDaily()`).
- **Vercel Cron (`vercel.json`):** Twice daily with unique query paths required by Vercel:
  - `/api/cron/dongnai-vessel-plans?slot=morning` (`0 1 * * *` UTC = 08:00 Vietnam time)
  - `/api/cron/dongnai-vessel-plans?slot=afternoon` (`0 7 * * *` UTC = 14:00 Vietnam time)
  - Syncs today and the past 3 days (`intervalDays` window, refreshing shifting/cargo updates without duplicates, default `maxPages = 20` for daily runs).
- **CLI Backfill:** `scripts/backfill-dongnai-vma.ts` (`npm run dongnai:backfill`) with `--from` / `--to` flags, raising `maxPages = 150` (covering up to 15,000 arrivals so full-year 2026 backfill never truncates) and preloading `knownShips` from `dongnai_vma_ships`. During implementation we run `npm run db:migrate` and backfill `2026-01-01` → today so `/vi/ports/PDN` launches with real 2026 monthly data immediately.

---

## 3. PDN Report UX & Scope Rules (`/[locale]/ports/PDN`)

### 3.1 Strict Statistical Scope (User Requirement)
- **Live vessel/DWT/cargo metrics cover ONLY the Gò Dầu Deep-Water Cluster (`PDN_GO_DAU_B` + `PDN_GO_DAU_A`)** on the Thi Vai River (~33% of operating revenue, 7.65M tonnes general/bulk/liquid cargo in 2025).
- **Long Bình Tân (`BC185`) is intentionally excluded from PDN live vessel charts/totals** because its core business—**domestic inland container barges (~67% of PDN operating revenue, 1.53M TEU/year)**—is regulated by the Inland Waterways Authority rather than the Dong Nai Maritime Authority, and PDN's `vietnamhub.vn` ePort requires customer login. Mixing ~7 ocean/VR-SB calls/month from `BC185` into PDN charts would misrepresent Long Bình Tân.
- **Persistent Scope Banner:** A clear callout banner on the report overview and a prominent warning banner at the top of the **Long Bình Tân** tab explicitly inform readers that **Long Bình Tân does not currently supply operational data for the domestic inland container barge segment (67% of revenue)**.

### 3.2 Page Structure & 4 Tabs (`PdnDetailTabs`)
1. **Hero Banner:** `public/images/ports/pdn-godau.jpg` (`preload`), `PDN · HOSE`, title, scope subtitle, source & metadata pills, `ReportYearSelect`.
2. **Scope Notice Banner:** Concise bilingual notice clarifying Gò Dầu A & B live coverage (~33% revenue) vs Long Bình Tân domestic container barge exclusion (~67% revenue).
3. **Tab 1 — `Cụm Gò Dầu (A & B)` / `Go Dau Cluster (A & B)`** *(default)*:
   - 4 KPI cards: Total planned DWT, Total inbound calls (with direct vs anchorage-shifted breakdown), Average DWT per call, Declared cargo tonnage (`TNE` from `dongnai_vma_cargos`, plus peak month).
   - **Today's Inbound Vessels** (`PdnTodayArrivals` — Gò Dầu A & B only, showing zone badge `Gò Dầu B` / `Gò Dầu A`, berth `B1–B6` / `A1–A3`, vessel name, DWT, LOA, agency, shifted indicator; hides timestamp on error/unavailable).
   - **12-Month Stacked DWT & Calls Chart** (`PdnClusterChart` — stacked `Gò Dầu B` + `Gò Dầu A` monthly bars, toggle/keyboard-accessible `tabIndex={0}`/`role="button"`/`onKeyDown`/`onBlur`, `'—'` for covered null-DWT months).
   - **Berth & Cargo Mix Summary** (Gò Dầu B vs Gò Dầu A share + top declared cargo groups in tonnes: dry bulk, liquid/LPG, general cargo).
   - **12-Month Breakdown Table** (Month, Gò Dầu B DWT/calls, Gò Dầu A DWT/calls, Total DWT, Total calls, Declared tonnes, Coverage).
   - **Corporate Profile (`PdnProfile`):** Key specs, 2025 actual vs 9M 2026 financial disclosures (explicitly splitting 67% Container vs 33% General/Bulk revenue), B6 30,000 DWT & Long Thanh airport fuel depot catalyst, 4-row shareholder breakdown (`SNZ 51% · SWC 20.25% · TMS 9.63% · Others 19.12%`).
4. **Tab 2 — `Gò Dầu B` / `Go Dau B`:**
   - Technical profile of Gò Dầu B (`BC187`: 5 active berths `B1–B5` + `B6` 30,000 DWT under completion, Thi Vai River, up to 30,000 DWT).
   - Year-scoped 12-month DWT/calls chart (`PdnClusterChart` with `focusZone="PDN_GO_DAU_B"`) + per-berth distribution (`B1`–`B6`) + declared cargo tonnage summary for `PDN_GO_DAU_B`.
5. **Tab 3 — `Gò Dầu A` / `Go Dau A`:**
   - Technical profile of Gò Dầu A (`BC186`: 3 berths `A1–A3`, Thi Vai River, up to 20,000–30,000 DWT, general/bulk/LPG).
   - Year-scoped 12-month DWT/calls chart (`PdnClusterChart` with `focusZone="PDN_GO_DAU_A"`) + per-berth distribution (`A1`–`A3`) + declared cargo tonnage summary for `PDN_GO_DAU_A`.
6. **Tab 4 — `Long Bình Tân` / `Long Binh Tan`** *(Basic Info + Data Exclusion Banner ONLY — NO misleading vessel/DWT chart)*:
   - **Prominent Data-Exclusion Banner:** Clearly states that **Long Bình Tân currently does not provide operational tracking data for its domestic inland container barge segment (accounting for ~67% of PDN's operating revenue, 1.53M TEU in 2025)**, because inland river barges operate under the Inland Waterways Authority rather than the Dong Nai Maritime Authority and `vietnamhub.vn` ePort requires customer authentication.
   - **Basic Facility Profile Card:** Location (foot of Dong Nai Bridge, National Highway 1, Bien Hoa, Dong Nai), river draft & vessel class (Dong Nai River, up to 5,000 DWT, Berths 2, 3 & connecting wharf), yard & logistics role (serving 50+ industrial parks in Dong Nai & Binh Duong, 2 ha empty container depot expansion, 2025 under-bridge two-way truck traffic routing, barge feeder hub to Cat Lai & Cai Mep), and a scope note distinguishing Long Bình Tân from **Sowatco Long Bình Inland Port** (`K0005`, Thu Duc, operated by SWC).

---

## 4. Home Directory, Map & Admin Integration

- **Home Directory (`src/components/home/port-directory.tsx`, `port-home.tsx`, `src/app/[locale]/page.tsx`):**
  - Add `'PDN'` to `LIVE_PORT_ORDER` (`['PHP', 'CDN', 'GMD', 'SGP', 'DVP', 'VGR', 'PDN']`).
  - Wire `pdnPulse` from `getPdnTodayArrivals(today)` and `getPdnDataSummary()` (Gò Dầu A & B counts).
  - Concise VI/EN card description noting Gò Dầu A & B live vessel/DWT tracking and basic profile for Long Bình Tân.
- **Vietnam Map (`src/components/home/port-details.tsx`):**
  - Enable `<Link href="/{locale}/ports/PDN" className="port-report-link">` for `port.stockTicker === 'PDN'`.
- **Admin (`/admin/pdn` + `AdminSidebar`):**
  - New admin page `src/app/(entry)/admin/pdn/page.tsx` + client panel `src/components/admin/pdn-data-config.tsx` + server actions `src/lib/pdn/actions.ts` (`updateDongNaiConfig`, `triggerDongNaiSyncNow`).
  - Displays regional Dong Nai VMA coverage, sync runs & errors, breakdown for `Gò Dầu B (BC187)`, `Gò Dầu A (BC186)`, `Long Bình Tân (BC185 — stored in regional DB, excluded from PDN live metrics)`, and `Phước An (K0002 — ready for PAP)`.
  - Add `/admin/pdn` (`PDN · Cảng Đồng Nai`) to `AdminSidebar` under `Dữ liệu & Đồng bộ`.

---

## 5. Verification Plan

- Unit & SSR tests in `tests/pdn.test.tsx`:
  - Terminal/berth classification (`BC187` → `PDN_GO_DAU_B`, `BC186` → `PDN_GO_DAU_A`, `BC185` → `PDN_LONG_BINH_TAN`, `K0002` → `PAP_PHUOC_AN`, strict exclusion of `K0005` Sowatco Long Binh & `BC188` Vedan).
  - VMA parser outlier filtering (`2028`/`2032` skipped), shifting attribution from `K0001`/`BC401` into `BC186`/`BC187`, cargo parsing (`TNE`/`TEU`).
  - Config URL validation (`123.25.204.166` + `*.cangvuhanghaidongnai.gov.vn` allowed; arbitrary hosts rejected).
  - Query isolation (PDN metrics include only `PDN_GO_DAU_A` & `PDN_GO_DAU_B`, never `PDN_LONG_BINH_TAN` or `PAP_PHUOC_AN`).
  - UI SSR tests in `vi` and `en`: 4 tabs, Long Bình Tân tab renders the 67% domestic container barge exclusion banner + basic info and NO vessel chart, keyboard accessibility & CSS contracts, `PortDirectory` + `PortDetails` + `PdnDataConfig` + `AdminSidebar`.
- Live DB migration (`npm run db:migrate`) + real 2026 backfill (`npm run dongnai:backfill -- --from 2026-01-01`).
- Full verification: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`.
