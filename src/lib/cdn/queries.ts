import 'server-only';

import { getDb } from '@/lib/db';
import type { CdnBerthDailyMetric, DailyMetric } from './monthly';
import { normalizeCdnBerthGroup } from './presentation';

export type CdnReportMetadata = {
  lastDay: string | null;
  updatedAt: string | null;
};

export type CdnTodayArrival = {
  scheduleId: string;
  plannedTime: string | null;
  vesselName: string;
  berthCode: string;
  berthName: string | null;
  viaShifting: boolean;
  shipAgencyName: string | null;
  dwt: number | null;
  loa: number | null;
  flagCode: string | null;
};

export type CdnTodayArrivalsResult = {
  available: boolean;
  observedAt: string | null;
  arrivals: CdnTodayArrival[];
};

export type CdnDataSummary = {
  totalCalls: number;
  totalDwt: number | null;
  lastDay: string | null;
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

export async function getCdnDailyMetrics(
  fromDay: string,
  toDay: string,
): Promise<DailyMetric[]> {
  const sql = getDb();
  const rows = (await sql`
    WITH covered_days AS (
      SELECT DISTINCT plan_date AS day
      FROM cdn_vma_arrivals
      WHERE plan_date BETWEEN ${fromDay}::date AND ${toDay}::date
      UNION
      SELECT gs::date AS day
      FROM cdn_vma_sync_runs r
      CROSS JOIN LATERAL generate_series(
        GREATEST(r.from_date, ${fromDay}::date),
        LEAST(r.to_date, ${toDay}::date),
        interval '1 day'
      ) AS gs
      WHERE r.status = 'success'
        AND r.to_date >= ${fromDay}::date
        AND r.from_date <= ${toDay}::date
    ),
    daily_cdn AS (
      SELECT
        plan_date AS day,
        COUNT(*)::int AS calls,
        CASE WHEN COUNT(dwt) > 0 THEN SUM(dwt)::double precision ELSE NULL END AS dwt,
        COUNT(*) FILTER (WHERE dwt IS NULL)::int AS missing_dwt
      FROM cdn_vma_arrivals
      WHERE is_cdn_berth = true
        AND plan_date BETWEEN ${fromDay}::date AND ${toDay}::date
      GROUP BY plan_date
    )
    SELECT
      to_char(c.day, 'YYYY-MM-DD') AS day,
      COALESCE(d.calls, 0)::int AS calls,
      CASE WHEN d.calls IS NULL THEN 0::double precision ELSE d.dwt END AS dwt,
      COALESCE(d.missing_dwt, 0)::int AS missing_dwt
    FROM covered_days c
    LEFT JOIN daily_cdn d ON d.day = c.day
    ORDER BY c.day ASC
  `) as Array<{
    day: string;
    calls: number;
    dwt: number | null;
    missing_dwt: number;
  }>;

  return rows.map(row => ({
    day: row.day,
    available: true,
    calls: Number(row.calls),
    dwt: toNumberOrNull(row.dwt),
    missingDwt: Number(row.missing_dwt),
  }));
}

export async function getCdnBerthDailyMetrics(
  fromDay: string,
  toDay: string,
): Promise<CdnBerthDailyMetric[]> {
  const sql = getDb();
  const rows = (await sql`
    SELECT
      to_char(plan_date, 'YYYY-MM-DD') AS day,
      cdn_berth_code,
      COUNT(*)::int AS calls,
      CASE WHEN COUNT(dwt) > 0 THEN SUM(dwt)::double precision ELSE NULL END AS dwt,
      COUNT(*) FILTER (WHERE dwt IS NULL)::int AS missing_dwt
    FROM cdn_vma_arrivals
    WHERE is_cdn_berth = true
      AND plan_date BETWEEN ${fromDay}::date AND ${toDay}::date
    GROUP BY plan_date, cdn_berth_code
    ORDER BY plan_date ASC
  `) as Array<{
    day: string;
    cdn_berth_code: string | null;
    calls: number;
    dwt: number | null;
    missing_dwt: number;
  }>;

  // Merge sub-berths (TS1A + TS1B -> TS1, TS2A + TS2B -> TS2) per day
  const merged = new Map<string, CdnBerthDailyMetric>();
  for (const row of rows) {
    const berthGroup = normalizeCdnBerthGroup(row.cdn_berth_code);
    const key = `${row.day}:${berthGroup}`;
    const existing = merged.get(key);
    const dwt = toNumberOrNull(row.dwt);
    if (!existing) {
      merged.set(key, {
        day: row.day,
        berthGroup,
        calls: Number(row.calls),
        dwt,
        missingDwt: Number(row.missing_dwt),
      });
    } else {
      existing.calls += Number(row.calls);
      existing.missingDwt += Number(row.missing_dwt);
      if (dwt !== null) {
        existing.dwt = (existing.dwt ?? 0) + dwt;
      }
    }
  }
  return Array.from(merged.values());
}

export async function getCdnReportMetadata(
  year: number,
  asOf: string,
): Promise<CdnReportMetadata> {
  const sql = getDb();
  const fromDay = `${year}-01-01`;
  const toDay = `${year}-12-31`;

  const [coverageRow] = (await sql`
    WITH covered AS (
      SELECT MAX(plan_date) AS max_day, MAX(updated_at) AS max_updated
      FROM cdn_vma_arrivals
      WHERE plan_date BETWEEN ${fromDay}::date AND LEAST(${toDay}::date, ${asOf}::date)
    ),
    synced AS (
      SELECT
        MAX(LEAST(to_date, ${toDay}::date, ${asOf}::date)) AS max_day,
        MAX(finished_at) AS max_updated
      FROM cdn_vma_sync_runs
      WHERE status = 'success'
        AND to_date >= ${fromDay}::date
        AND from_date <= LEAST(${toDay}::date, ${asOf}::date)
    )
    SELECT
      to_char(GREATEST(covered.max_day, synced.max_day), 'YYYY-MM-DD') AS last_day,
      GREATEST(covered.max_updated, synced.max_updated) AS updated_at
    FROM covered, synced
  `) as Array<{ last_day: string | null; updated_at: string | Date | null }>;

  const updatedAt = coverageRow?.updated_at
    ? new Date(coverageRow.updated_at).toISOString()
    : null;

  return {
    lastDay: coverageRow?.last_day ?? null,
    updatedAt,
  };
}

export async function getCdnTodayArrivals(day: string): Promise<CdnTodayArrivalsResult> {
  const sql = getDb();
  const [coverageRow] = (await sql`
    SELECT
      (
        EXISTS(SELECT 1 FROM cdn_vma_arrivals WHERE plan_date = ${day}::date)
        OR EXISTS(
          SELECT 1 FROM cdn_vma_sync_runs
          WHERE status = 'success'
            AND ${day}::date BETWEEN from_date AND to_date
        )
      ) AS available,
      GREATEST(
        (SELECT MAX(updated_at) FROM cdn_vma_arrivals WHERE plan_date = ${day}::date),
        (SELECT MAX(finished_at) FROM cdn_vma_sync_runs WHERE status = 'success' AND ${day}::date BETWEEN from_date AND to_date)
      ) AS observed_at
  `) as Array<{ available: boolean; observed_at: string | Date | null }>;

  if (!coverageRow?.available) {
    return { available: false, observedAt: null, arrivals: [] };
  }

  const rows = (await sql`
    SELECT
      schedule_id,
      arrived_at,
      vessel_name,
      cdn_berth_code,
      berth_name,
      via_shifting,
      ship_agency_name,
      dwt,
      loa,
      flag_code
    FROM cdn_vma_arrivals
    WHERE plan_date = ${day}::date
      AND is_cdn_berth = true
    ORDER BY arrived_at ASC NULLS LAST, vessel_name ASC
  `) as Array<{
    schedule_id: string;
    arrived_at: string | Date | null;
    vessel_name: string;
    cdn_berth_code: string | null;
    berth_name: string | null;
    via_shifting: boolean;
    ship_agency_name: string | null;
    dwt: number | null;
    loa: number | null;
    flag_code: string | null;
  }>;

  return {
    available: true,
    observedAt: coverageRow.observed_at ? new Date(coverageRow.observed_at).toISOString() : null,
    arrivals: rows.map(r => ({
      scheduleId: r.schedule_id,
      plannedTime: formatVietnamTime(r.arrived_at),
      vesselName: r.vessel_name,
      berthCode: r.cdn_berth_code ?? 'TS',
      berthName: r.berth_name,
      viaShifting: Boolean(r.via_shifting),
      shipAgencyName: r.ship_agency_name,
      dwt: toNumberOrNull(r.dwt),
      loa: toNumberOrNull(r.loa),
      flagCode: r.flag_code,
    })),
  };
}

export async function getCdnDataSummary(): Promise<CdnDataSummary> {
  const sql = getDb();
  const [row] = (await sql`
    SELECT
      COUNT(*)::int AS total_calls,
      CASE WHEN COUNT(dwt) > 0 THEN SUM(dwt)::double precision ELSE NULL END AS total_dwt,
      to_char(MAX(plan_date), 'YYYY-MM-DD') AS last_day
    FROM cdn_vma_arrivals
    WHERE is_cdn_berth = true
  `) as Array<{
    total_calls: number;
    total_dwt: number | null;
    last_day: string | null;
  }>;

  return {
    totalCalls: Number(row?.total_calls ?? 0),
    totalDwt: toNumberOrNull(row?.total_dwt),
    lastDay: row?.last_day ?? null,
  };
}

export type CdnRecentSyncRun = {
  id: string;
  startedAt: string;
  fromDate: string;
  toDate: string;
  status: string;
  arrivalsStored: number;
  cdnArrivalsStored: number;
  shiftingsStored: number;
  cargosStored: number;
  httpRequests: number;
  avgLatencyMs: number;
};

export type CdnAdminSummary = {
  coverage: {
    daysWithData: number;
    firstDay: string | null;
    lastDay: string | null;
    failedRuns: number;
  };
  totals: {
    regionalArrivals: number;
    cdnArrivals: number;
    directArrivals: number;
    shiftedArrivals: number;
    dwt: number | null;
    missingDwt: number;
    shiftings: number;
    cargos: number;
  };
  recentRuns: CdnRecentSyncRun[];
};

export async function getCdnAdminSummary(): Promise<CdnAdminSummary> {
  const sql = getDb();
  const [coverageRows, totalsRows, auxRows, recentRows] = await Promise.all([
    sql`
      SELECT
        COUNT(DISTINCT plan_date)::int AS days_with_data,
        to_char(MIN(plan_date), 'YYYY-MM-DD') AS first_day,
        to_char(MAX(plan_date), 'YYYY-MM-DD') AS last_day,
        (SELECT COUNT(*)::int FROM cdn_vma_sync_runs WHERE status = 'failed') AS failed_runs
      FROM cdn_vma_arrivals
    `,
    sql`
      SELECT
        COUNT(*)::int AS regional_arrivals,
        COUNT(*) FILTER (WHERE is_cdn_berth)::int AS cdn_arrivals,
        COUNT(*) FILTER (WHERE is_cdn_berth AND NOT via_shifting)::int AS direct_arrivals,
        COUNT(*) FILTER (WHERE is_cdn_berth AND via_shifting)::int AS shifted_arrivals,
        CASE
          WHEN COUNT(dwt) FILTER (WHERE is_cdn_berth) > 0
            THEN SUM(dwt) FILTER (WHERE is_cdn_berth)::double precision
          ELSE NULL
        END AS dwt,
        COUNT(*) FILTER (WHERE is_cdn_berth AND dwt IS NULL)::int AS missing_dwt
      FROM cdn_vma_arrivals
    `,
    sql`
      SELECT
        (SELECT COUNT(*)::int FROM cdn_vma_shiftings) AS shiftings,
        (SELECT COUNT(*)::int FROM cdn_vma_cargos) AS cargos
    `,
    sql`
      SELECT
        id::text AS id,
        started_at,
        to_char(from_date, 'YYYY-MM-DD') AS from_date,
        to_char(to_date, 'YYYY-MM-DD') AS to_date,
        status,
        arrivals_stored,
        cdn_arrivals_stored,
        shiftings_stored,
        cargos_stored,
        http_requests,
        avg_latency_ms
      FROM cdn_vma_sync_runs
      ORDER BY started_at DESC
      LIMIT 5
    `,
  ]);

  const coverageRow = coverageRows[0] as
    | {
        days_with_data: number;
        first_day: string | null;
        last_day: string | null;
        failed_runs: number;
      }
    | undefined;
  const totalsRow = totalsRows[0] as
    | {
        regional_arrivals: number;
        cdn_arrivals: number;
        direct_arrivals: number;
        shifted_arrivals: number;
        dwt: number | null;
        missing_dwt: number;
      }
    | undefined;
  const auxRow = auxRows[0] as { shiftings: number; cargos: number } | undefined;
  const recentTyped = recentRows as Array<{
    id: string;
    started_at: string | Date;
    from_date: string;
    to_date: string;
    status: string;
    arrivals_stored: number;
    cdn_arrivals_stored: number;
    shiftings_stored: number;
    cargos_stored: number;
    http_requests: number;
    avg_latency_ms: number;
  }>;

  return {
    coverage: {
      daysWithData: Number(coverageRow?.days_with_data ?? 0),
      firstDay: coverageRow?.first_day ?? null,
      lastDay: coverageRow?.last_day ?? null,
      failedRuns: Number(coverageRow?.failed_runs ?? 0),
    },
    totals: {
      regionalArrivals: Number(totalsRow?.regional_arrivals ?? 0),
      cdnArrivals: Number(totalsRow?.cdn_arrivals ?? 0),
      directArrivals: Number(totalsRow?.direct_arrivals ?? 0),
      shiftedArrivals: Number(totalsRow?.shifted_arrivals ?? 0),
      dwt: toNumberOrNull(totalsRow?.dwt),
      missingDwt: Number(totalsRow?.missing_dwt ?? 0),
      shiftings: Number(auxRow?.shiftings ?? 0),
      cargos: Number(auxRow?.cargos ?? 0),
    },
    recentRuns: recentTyped.map(r => ({
      id: r.id,
      startedAt: new Date(r.started_at).toISOString(),
      fromDate: r.from_date,
      toDate: r.to_date,
      status: r.status,
      arrivalsStored: Number(r.arrivals_stored ?? 0),
      cdnArrivalsStored: Number(r.cdn_arrivals_stored ?? 0),
      shiftingsStored: Number(r.shiftings_stored ?? 0),
      cargosStored: Number(r.cargos_stored ?? 0),
      httpRequests: Number(r.http_requests ?? 0),
      avgLatencyMs: Number(r.avg_latency_ms ?? 0),
    })),
  };
}
