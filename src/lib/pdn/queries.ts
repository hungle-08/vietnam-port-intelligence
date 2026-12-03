import 'server-only';

import { getDb } from '@/lib/db';
import { validateDay } from '@/lib/php/config';
import type { DailyMetric, PdnMonthlyCargoRow, PdnZoneDailyRow } from './monthly';
import {
  bucketCargoGroup,
  normalizeCargoTonnes,
  type PdnCargoGroup,
  type PdnGoDauTerminal,
} from './presentation';

export type PdnBerthTotal = {
  terminalCode: PdnGoDauTerminal;
  berthCode: string;
  calls: number;
  dwt: number | null;
};

export type PdnDailyData = {
  days: DailyMetric[];
  zoneDaily: PdnZoneDailyRow[];
  berthTotals: PdnBerthTotal[];
};

export type PdnCargoBreakdown = Record<PdnCargoGroup, number>;

export type PdnCargoSummary = {
  totalTonnes: number;
  byGroup: PdnCargoBreakdown;
  byZone: Record<PdnGoDauTerminal, PdnCargoBreakdown>;
  monthly: PdnMonthlyCargoRow[];
};

export type PdnReportMetadata = {
  lastDay: string | null;
  updatedAt: string | null;
};

export type PdnTodayArrival = {
  scheduleId: string;
  plannedTime: string | null;
  vesselName: string;
  terminalCode: PdnGoDauTerminal;
  berthCode: string;
  berthName: string | null;
  viaShifting: boolean;
  shipAgencyName: string | null;
  dwt: number | null;
  loa: number | null;
  flagCode: string | null;
};

export type PdnTodayArrivalsResult = {
  available: boolean;
  observedAt: string | null;
  arrivals: PdnTodayArrival[];
};

export type PdnDataSummary = {
  totalCalls: number;
  totalDwt: number | null;
  lastDay: string | null;
};

export type PdnAdminSummary = {
  coverage: {
    daysWithData: number;
    firstDay: string | null;
    lastDay: string | null;
    failedRuns: number;
  };
  totals: {
    regionalArrivals: number;
    goDauBCalls: number;
    goDauBDwt: number | null;
    goDauACalls: number;
    goDauADwt: number | null;
    longBinhTanCalls: number;
    phuocAnCalls: number;
    shiftedPdnCalls: number;
    shiftings: number;
    cargos: number;
  };
};

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function formatVietnamTime(iso: unknown): string | null {
  if (!iso) return null;
  const date = iso instanceof Date ? iso : new Date(String(iso));
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(date);
}

/**
 * Fetches covered regional Dong Nai days plus strictly Go Dau A & B (BC186 & BC187) daily metrics and berth totals.
 * Never includes Long Binh Tan (BC185) or Phuoc An (K0002) in PDN live charts.
 */
export async function getPdnDailyData(fromDay: string, toDay: string): Promise<PdnDailyData> {
  const from = validateDay(fromDay);
  const to = validateDay(toDay);
  const sql = getDb();

  const [rawCovered, rawZones, rawBerths] = await Promise.all([
    sql`
      WITH covered_days AS (
        SELECT DISTINCT plan_date AS day
        FROM dongnai_vma_arrivals
        WHERE plan_date BETWEEN ${from}::date AND ${to}::date
        UNION
        SELECT gs::date AS day
        FROM dongnai_vma_sync_runs r
        CROSS JOIN LATERAL generate_series(
          GREATEST(r.from_date, ${from}::date),
          LEAST(r.to_date, ${to}::date),
          interval '1 day'
        ) AS gs
        WHERE r.status = 'success'
          AND r.to_date >= ${from}::date
          AND r.from_date <= ${to}::date
      )
      SELECT to_char(day, 'YYYY-MM-DD') AS day
      FROM covered_days
      ORDER BY day ASC
    `,
    sql`
      SELECT
        to_char(plan_date, 'YYYY-MM-DD') AS day,
        terminal_code,
        COUNT(*)::int AS calls,
        CASE WHEN COUNT(dwt) > 0 THEN SUM(dwt)::double precision ELSE NULL END AS dwt,
        COUNT(*) FILTER (WHERE dwt IS NULL)::int AS missing_dwt
      FROM dongnai_vma_arrivals
      WHERE terminal_code IN ('PDN_GO_DAU_B', 'PDN_GO_DAU_A')
        AND plan_date BETWEEN ${from}::date AND ${to}::date
      GROUP BY plan_date, terminal_code
      ORDER BY plan_date ASC, terminal_code ASC
    `,
    sql`
      SELECT
        terminal_code,
        COALESCE(berth_code, CASE WHEN terminal_code = 'PDN_GO_DAU_B' THEN 'GDB' ELSE 'GDA' END) AS berth_code,
        COUNT(*)::int AS calls,
        CASE WHEN COUNT(dwt) > 0 THEN SUM(dwt)::double precision ELSE NULL END AS dwt
      FROM dongnai_vma_arrivals
      WHERE terminal_code IN ('PDN_GO_DAU_B', 'PDN_GO_DAU_A')
        AND plan_date BETWEEN ${from}::date AND ${to}::date
      GROUP BY terminal_code, COALESCE(berth_code, CASE WHEN terminal_code = 'PDN_GO_DAU_B' THEN 'GDB' ELSE 'GDA' END)
      ORDER BY terminal_code ASC, berth_code ASC
    `,
  ]);

  const coveredRows = rawCovered as Array<{ day: string }>;
  const zoneRows = rawZones as Array<{
    day: string;
    terminal_code: PdnGoDauTerminal;
    calls: number;
    dwt: number | string | null;
    missing_dwt: number;
  }>;
  const berthRows = rawBerths as Array<{
    terminal_code: PdnGoDauTerminal;
    berth_code: string;
    calls: number;
    dwt: number | string | null;
  }>;

  const zoneDaily: PdnZoneDailyRow[] = zoneRows.map(r => ({
    day: r.day,
    code: r.terminal_code,
    calls: Number(r.calls),
    dwt: toNumberOrNull(r.dwt),
    missingDwt: Number(r.missing_dwt),
  }));

  const dayTotals = new Map<string, { calls: number; dwt: number; hasDwt: boolean; missingDwt: number }>();
  for (const row of zoneDaily) {
    const cur = dayTotals.get(row.day) ?? { calls: 0, dwt: 0, hasDwt: false, missingDwt: 0 };
    cur.calls += row.calls;
    cur.missingDwt += row.missingDwt;
    if (row.dwt !== null) {
      cur.dwt += row.dwt;
      cur.hasDwt = true;
    }
    dayTotals.set(row.day, cur);
  }

  const days: DailyMetric[] = coveredRows.map(r => {
    const t = dayTotals.get(r.day);
    if (!t) {
      return { day: r.day, available: true, calls: 0, dwt: 0, missingDwt: 0 };
    }
    return {
      day: r.day,
      available: true,
      calls: t.calls,
      dwt: t.hasDwt ? t.dwt : null,
      missingDwt: t.missingDwt,
    };
  });

  const berthTotals: PdnBerthTotal[] = berthRows.map(r => ({
    terminalCode: r.terminal_code,
    berthCode: r.berth_code,
    calls: Number(r.calls),
    dwt: toNumberOrNull(r.dwt),
  }));

  return { days, zoneDaily, berthTotals };
}

/**
 * Aggregates declared cargo tonnage strictly for berth-attributed Go Dau A & B rows (`BC186`/`BC187`).
 * Deduplicates itinerary arrival dates via `MIN(plan_date)` CTE so multi-schedule itineraries never fan out.
 */
export async function getPdnCargoSummary(fromDay: string, toDay: string): Promise<PdnCargoSummary> {
  const from = validateDay(fromDay);
  const to = validateDay(toDay);
  const sql = getDb();

  const rows = (await sql`
    WITH itinerary_dates AS (
      SELECT
        itinerary_no,
        MIN(plan_date) AS plan_date
      FROM dongnai_vma_arrivals
      WHERE itinerary_no IS NOT NULL
        AND terminal_code IN ('PDN_GO_DAU_B', 'PDN_GO_DAU_A')
      GROUP BY itinerary_no
    )
    SELECT
      to_char(d.plan_date, 'YYYY-MM') AS period,
      c.terminal_code,
      c.cargo_type_name,
      c.cargo_code_name,
      c.quantity,
      c.unit
    FROM dongnai_vma_cargos c
    JOIN itinerary_dates d ON d.itinerary_no = c.itinerary_no
    WHERE c.terminal_code IN ('PDN_GO_DAU_B', 'PDN_GO_DAU_A')
      AND d.plan_date BETWEEN ${from}::date AND ${to}::date
  `) as Array<{
    period: string;
    terminal_code: PdnGoDauTerminal;
    cargo_type_name: string | null;
    cargo_code_name: string | null;
    quantity: number | string | null;
    unit: string | null;
  }>;

  const byGroup: PdnCargoBreakdown = { dry: 0, liquid: 0, general: 0 };
  const byZone: Record<PdnGoDauTerminal, PdnCargoBreakdown> = {
    PDN_GO_DAU_B: { dry: 0, liquid: 0, general: 0 },
    PDN_GO_DAU_A: { dry: 0, liquid: 0, general: 0 },
  };
  const monthlyMap = new Map<string, PdnMonthlyCargoRow>();
  let totalTonnes = 0;

  for (const r of rows) {
    const tonnes = normalizeCargoTonnes(r.quantity, r.unit);
    if (tonnes === null) continue;
    const group = bucketCargoGroup(r.cargo_type_name, r.cargo_code_name);
    totalTonnes += tonnes;
    byGroup[group] += tonnes;
    byZone[r.terminal_code][group] += tonnes;

    const cur = monthlyMap.get(r.period) ?? {
      period: r.period,
      tonnes: 0,
      goDauBTonnes: 0,
      goDauATonnes: 0,
    };
    cur.tonnes += tonnes;
    if (r.terminal_code === 'PDN_GO_DAU_B') cur.goDauBTonnes += tonnes;
    else cur.goDauATonnes += tonnes;
    monthlyMap.set(r.period, cur);
  }

  const monthly = [...monthlyMap.values()].sort((a, b) => a.period.localeCompare(b.period));
  return { totalTonnes, byGroup, byZone, monthly };
}

export async function getPdnReportMetadata(year: number, today: string): Promise<PdnReportMetadata> {
  const from = `${year}-01-01`;
  const to = today < `${year}-12-31` ? today : `${year}-12-31`;
  const sql = getDb();

  const [row] = (await sql`
    SELECT
      to_char(MAX(plan_date), 'YYYY-MM-DD') AS last_day,
      MAX(updated_at) AS updated_at
    FROM dongnai_vma_arrivals
    WHERE plan_date BETWEEN ${from}::date AND ${to}::date
  `) as Array<{ last_day: string | null; updated_at: Date | string | null }>;

  return {
    lastDay: row?.last_day ?? null,
    updatedAt: row?.updated_at ? new Date(row.updated_at).toISOString() : null,
  };
}

export async function getPdnTodayArrivals(day: string): Promise<PdnTodayArrivalsResult> {
  const validDay = validateDay(day);
  const sql = getDb();

  const [coverage] = (await sql`
    SELECT
      (
        EXISTS (SELECT 1 FROM dongnai_vma_arrivals WHERE plan_date = ${validDay}::date)
        OR EXISTS (
          SELECT 1
          FROM dongnai_vma_sync_runs
          WHERE status = 'success'
            AND ${validDay}::date BETWEEN from_date AND to_date
        )
      ) AS has_day,
      COALESCE(
        (
          SELECT MAX(finished_at)
          FROM dongnai_vma_sync_runs
          WHERE status = 'success'
            AND ${validDay}::date BETWEEN from_date AND to_date
        ),
        (
          SELECT MAX(updated_at)
          FROM dongnai_vma_arrivals
          WHERE plan_date = ${validDay}::date
        )
      ) AS observed_at
  `) as Array<{ has_day: boolean; observed_at: Date | string | null }>;

  if (!coverage?.has_day) {
    return { available: false, observedAt: null, arrivals: [] };
  }

  const rows = (await sql`
    SELECT
      schedule_id,
      arrived_at,
      vessel_name,
      terminal_code,
      COALESCE(berth_code, CASE WHEN terminal_code = 'PDN_GO_DAU_B' THEN 'GDB' ELSE 'GDA' END) AS berth_code,
      berth_name,
      via_shifting,
      ship_agency_name,
      dwt,
      loa,
      flag_code
    FROM dongnai_vma_arrivals
    WHERE plan_date = ${validDay}::date
      AND terminal_code IN ('PDN_GO_DAU_B', 'PDN_GO_DAU_A')
    ORDER BY arrived_at ASC NULLS LAST, schedule_id ASC
  `) as Array<{
    schedule_id: number | string;
    arrived_at: Date | string | null;
    vessel_name: string;
    terminal_code: PdnGoDauTerminal;
    berth_code: string;
    berth_name: string | null;
    via_shifting: boolean;
    ship_agency_name: string | null;
    dwt: number | string | null;
    loa: number | string | null;
    flag_code: string | null;
  }>;

  return {
    available: true,
    observedAt: coverage.observed_at ? new Date(coverage.observed_at).toISOString() : null,
    arrivals: rows.map(r => ({
      scheduleId: String(r.schedule_id),
      plannedTime: formatVietnamTime(r.arrived_at),
      vesselName: r.vessel_name,
      terminalCode: r.terminal_code,
      berthCode: r.berth_code,
      berthName: r.berth_name,
      viaShifting: Boolean(r.via_shifting),
      shipAgencyName: r.ship_agency_name,
      dwt: toNumberOrNull(r.dwt),
      loa: toNumberOrNull(r.loa),
      flagCode: r.flag_code,
    })),
  };
}

export async function getPdnDataSummary(): Promise<PdnDataSummary> {
  const sql = getDb();
  const [row] = (await sql`
    SELECT
      COUNT(*)::int AS total_calls,
      CASE WHEN COUNT(dwt) > 0 THEN SUM(dwt)::double precision ELSE NULL END AS total_dwt,
      to_char(MAX(plan_date), 'YYYY-MM-DD') AS last_day
    FROM dongnai_vma_arrivals
    WHERE terminal_code IN ('PDN_GO_DAU_B', 'PDN_GO_DAU_A')
  `) as Array<{
    total_calls: number;
    total_dwt: number | string | null;
    last_day: string | null;
  }>;

  return {
    totalCalls: Number(row?.total_calls ?? 0),
    totalDwt: toNumberOrNull(row?.total_dwt),
    lastDay: row?.last_day ?? null,
  };
}

export async function getPdnAdminSummary(): Promise<PdnAdminSummary> {
  const sql = getDb();
  const [rawArr, rawShift, rawCargo, rawRuns] = await Promise.all([
    sql`
      SELECT
        COUNT(DISTINCT plan_date)::int AS days_with_data,
        to_char(MIN(plan_date), 'YYYY-MM-DD') AS first_day,
        to_char(MAX(plan_date), 'YYYY-MM-DD') AS last_day,
        COUNT(*)::int AS regional_arrivals,
        COUNT(*) FILTER (WHERE terminal_code = 'PDN_GO_DAU_B')::int AS go_dau_b_calls,
        SUM(dwt) FILTER (WHERE terminal_code = 'PDN_GO_DAU_B')::double precision AS go_dau_b_dwt,
        COUNT(*) FILTER (WHERE terminal_code = 'PDN_GO_DAU_A')::int AS go_dau_a_calls,
        SUM(dwt) FILTER (WHERE terminal_code = 'PDN_GO_DAU_A')::double precision AS go_dau_a_dwt,
        COUNT(*) FILTER (WHERE terminal_code = 'PDN_LONG_BINH_TAN')::int AS long_binh_tan_calls,
        COUNT(*) FILTER (WHERE terminal_code = 'PAP_PHUOC_AN')::int AS phuoc_an_calls,
        COUNT(*) FILTER (WHERE terminal_code IN ('PDN_GO_DAU_B', 'PDN_GO_DAU_A') AND via_shifting)::int AS shifted_pdn_calls
      FROM dongnai_vma_arrivals
    `,
    sql`SELECT COUNT(*)::int AS shiftings FROM dongnai_vma_shiftings`,
    sql`SELECT COUNT(*)::int AS cargos FROM dongnai_vma_cargos`,
    sql`SELECT COUNT(*)::int AS failed_runs FROM dongnai_vma_sync_runs WHERE status = 'failed'`,
  ]);

  const [arr] = rawArr as Array<{
    days_with_data: number;
    first_day: string | null;
    last_day: string | null;
    regional_arrivals: number;
    go_dau_b_calls: number;
    go_dau_b_dwt: number | string | null;
    go_dau_a_calls: number;
    go_dau_a_dwt: number | string | null;
    long_binh_tan_calls: number;
    phuoc_an_calls: number;
    shifted_pdn_calls: number;
  }>;
  const [shift] = rawShift as Array<{ shiftings: number }>;
  const [cargo] = rawCargo as Array<{ cargos: number }>;
  const [runs] = rawRuns as Array<{ failed_runs: number }>;

  return {
    coverage: {
      daysWithData: Number(arr?.days_with_data ?? 0),
      firstDay: arr?.first_day ?? null,
      lastDay: arr?.last_day ?? null,
      failedRuns: Number(runs?.failed_runs ?? 0),
    },
    totals: {
      regionalArrivals: Number(arr?.regional_arrivals ?? 0),
      goDauBCalls: Number(arr?.go_dau_b_calls ?? 0),
      goDauBDwt: toNumberOrNull(arr?.go_dau_b_dwt),
      goDauACalls: Number(arr?.go_dau_a_calls ?? 0),
      goDauADwt: toNumberOrNull(arr?.go_dau_a_dwt),
      longBinhTanCalls: Number(arr?.long_binh_tan_calls ?? 0),
      phuocAnCalls: Number(arr?.phuoc_an_calls ?? 0),
      shiftedPdnCalls: Number(arr?.shifted_pdn_calls ?? 0),
      shiftings: Number(shift?.shiftings ?? 0),
      cargos: Number(cargo?.cargos ?? 0),
    },
  };
}
