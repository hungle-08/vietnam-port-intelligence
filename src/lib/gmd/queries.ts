import 'server-only';

import { getDb } from '@/lib/db';
import type { CaiMepDailyRow, DailyMetric, GmdSiteDailyMetric } from './monthly';
import { CAI_MEP_PEERS, type CaiMepPeerCode, type GmdSiteId } from './presentation';

export type GmdReportMetadata = {
  lastDay: string | null;
  updatedAt: string | null;
  ndvLastDay: string | null;
  gemalinkLastDay: string | null;
};

export type GmdTodayArrival = {
  eventKey: string;
  siteId: GmdSiteId;
  plannedTime: string | null;
  vesselName: string;
  berthName: string;
  shipAgencyName: string | null;
  loa: number | null;
  dwt: number | null;
};

export type GmdTodayArrivalsResult = {
  available: boolean;
  observedAt: string | null;
  arrivals: GmdTodayArrival[];
};

export type GmdDataSummary = {
  totalCalls: number;
  totalDwt: number | null;
  lastDay: string | null;
};

export type GmdRecentSyncRun = {
  id: string;
  startedAt: string;
  fromDate: string;
  toDate: string;
  status: string;
  daysSaved: number;
  arrivalsStored: number;
  gemalinkStored: number;
  httpRequests: number;
  avgLatencyMs: number;
};

export type GmdAdminSummary = {
  gemalink: {
    daysWithData: number;
    firstDay: string | null;
    lastDay: string | null;
    failedRuns: number;
    regionalArrivals: number;
    gemalinkArrivals: number;
    gemalinkDwt: number | null;
    missingDwt: number;
  };
  namDinhVu: {
    daysWithData: number;
    firstDay: string | null;
    lastDay: string | null;
    arrivals: number;
    dwt: number | null;
  };
  recentRuns: GmdRecentSyncRun[];
};

function toNum(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

const CAI_MEP_CODES = CAI_MEP_PEERS.map(p => p.code);

export async function getGmdDailyData(
  fromDay: string,
  toDay: string,
): Promise<{
  combinedDays: DailyMetric[];
  ndvDays: DailyMetric[];
  gemalinkDays: DailyMetric[];
  siteDaily: GmdSiteDailyMetric[];
  caiMepDaily: CaiMepDailyRow[];
}> {
  const sql = getDb();
  const [ndvRows, gmlRows, cmRows] = await Promise.all([
    // 1. Nam Dinh Vu from existing Hai Phong vessel_plan_days / vessel_plan_events
    sql`
      WITH hp_days AS (
        SELECT plan_date AS day, snapshot_id
        FROM vessel_plan_days
        WHERE plan_date BETWEEN ${fromDay}::date AND ${toDay}::date
      ),
      ndv_events AS (
        SELECT
          d.day,
          COUNT(*)::int AS calls,
          CASE WHEN COUNT(e.dwt) > 0 THEN SUM(e.dwt)::double precision ELSE NULL END AS dwt,
          COUNT(*) FILTER (WHERE e.dwt IS NULL)::int AS missing_dwt
        FROM hp_days d
        JOIN vessel_plan_events e ON e.snapshot_id = d.snapshot_id
        WHERE e.movement = 'arrival'
          AND (
            upper(trim(COALESCE(e.payload->>'toName', ''))) = 'NAM DINH VU'
            OR upper(trim(COALESCE(e.payload->>'toName', ''))) LIKE 'NAM DINH VU %'
          )
        GROUP BY d.day
      )
      SELECT
        to_char(d.day, 'YYYY-MM-DD') AS day,
        COALESCE(n.calls, 0)::int AS calls,
        CASE WHEN n.calls IS NULL THEN 0::double precision ELSE n.dwt END AS dwt,
        COALESCE(n.missing_dwt, 0)::int AS missing_dwt
      FROM hp_days d
      LEFT JOIN ndv_events n ON n.day = d.day
      ORDER BY d.day ASC
    `,
    // 2. Gemalink from hcm_vtp_days / hcm_vtp_arrivals
    sql`
      WITH gml_events AS (
        SELECT
          plan_date AS day,
          COUNT(*)::int AS calls,
          CASE WHEN COUNT(dwt) > 0 THEN SUM(dwt)::double precision ELSE NULL END AS dwt,
          COUNT(*) FILTER (WHERE dwt IS NULL)::int AS missing_dwt
        FROM hcm_vtp_arrivals
        WHERE terminal_code = 'GMD_GEMALINK'
          AND plan_date BETWEEN ${fromDay}::date AND ${toDay}::date
        GROUP BY plan_date
      )
      SELECT
        to_char(d.plan_date, 'YYYY-MM-DD') AS day,
        COALESCE(g.calls, 0)::int AS calls,
        CASE WHEN g.calls IS NULL THEN 0::double precision ELSE g.dwt END AS dwt,
        COALESCE(g.missing_dwt, 0)::int AS missing_dwt
      FROM hcm_vtp_days d
      LEFT JOIN gml_events g ON g.day = d.plan_date
      WHERE d.plan_date BETWEEN ${fromDay}::date AND ${toDay}::date
      ORDER BY d.plan_date ASC
    `,
    // 3. Cai Mep - Thi Vai peer cluster from hcm_vtp_arrivals
    sql`
      SELECT
        to_char(plan_date, 'YYYY-MM-DD') AS day,
        terminal_code,
        COUNT(*)::int AS calls,
        CASE WHEN COUNT(dwt) > 0 THEN SUM(dwt)::double precision ELSE NULL END AS dwt,
        COUNT(*) FILTER (WHERE dwt IS NULL)::int AS missing_dwt
      FROM hcm_vtp_arrivals
      WHERE terminal_code = ANY(${CAI_MEP_CODES})
        AND plan_date BETWEEN ${fromDay}::date AND ${toDay}::date
      GROUP BY plan_date, terminal_code
      ORDER BY plan_date ASC
    `,
  ]);

  const ndvDays: DailyMetric[] = (
    ndvRows as Array<{ day: string; calls: number; dwt: number | null; missing_dwt: number }>
  ).map(r => ({
    day: r.day,
    available: true,
    calls: Number(r.calls),
    dwt: toNum(r.dwt),
    missingDwt: Number(r.missing_dwt),
  }));

  const gemalinkDays: DailyMetric[] = (
    gmlRows as Array<{ day: string; calls: number; dwt: number | null; missing_dwt: number }>
  ).map(r => ({
    day: r.day,
    available: true,
    calls: Number(r.calls),
    dwt: toNum(r.dwt),
    missingDwt: Number(r.missing_dwt),
  }));

  const siteDaily: GmdSiteDailyMetric[] = [
    ...ndvDays.map(d => ({
      day: d.day,
      siteId: 'gmd-nam-dinh-vu' as GmdSiteId,
      calls: d.calls ?? 0,
      dwt: d.dwt,
      missingDwt: d.missingDwt ?? 0,
    })),
    ...gemalinkDays.map(d => ({
      day: d.day,
      siteId: 'gmd-gemalink' as GmdSiteId,
      calls: d.calls ?? 0,
      dwt: d.dwt,
      missingDwt: d.missingDwt ?? 0,
    })),
  ];

  // Combine days across NDV + Gemalink for the unified GMD system overview
  const byDay = new Map<string, DailyMetric>();
  for (const row of [...ndvDays, ...gemalinkDays]) {
    const existing = byDay.get(row.day);
    if (!existing) {
      byDay.set(row.day, { ...row });
    } else {
      existing.calls = (existing.calls ?? 0) + (row.calls ?? 0);
      existing.missingDwt = (existing.missingDwt ?? 0) + (row.missingDwt ?? 0);
      if (row.dwt !== null) {
        existing.dwt = (existing.dwt ?? 0) + row.dwt;
      }
    }
  }
  const combinedDays = [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day));

  const caiMepDaily: CaiMepDailyRow[] = (
    cmRows as Array<{
      day: string;
      terminal_code: CaiMepPeerCode;
      calls: number;
      dwt: number | null;
      missing_dwt: number;
    }>
  ).map(r => ({
    day: r.day,
    terminalCode: r.terminal_code,
    calls: Number(r.calls),
    dwt: toNum(r.dwt),
    missingDwt: Number(r.missing_dwt),
  }));

  return { combinedDays, ndvDays, gemalinkDays, siteDaily, caiMepDaily };
}

export async function getGmdReportMetadata(
  year: number,
  asOf: string,
): Promise<GmdReportMetadata> {
  const sql = getDb();
  const fromDay = `${year}-01-01`;
  const toDay = `${year}-12-31`;

  const [hpRows, hcmRows] = await Promise.all([
    sql`
      SELECT
        to_char(MAX(plan_date), 'YYYY-MM-DD') AS last_day,
        MAX(observed_at) AS updated_at
      FROM vessel_plan_days
      WHERE plan_date BETWEEN ${fromDay}::date AND LEAST(${toDay}::date, ${asOf}::date)
    `,
    sql`
      SELECT
        to_char(MAX(plan_date), 'YYYY-MM-DD') AS last_day,
        MAX(observed_at) AS updated_at
      FROM hcm_vtp_days
      WHERE plan_date BETWEEN ${fromDay}::date AND LEAST(${toDay}::date, ${asOf}::date)
    `,
  ]);

  const hp = hpRows[0] as { last_day: string | null; updated_at: string | Date | null } | undefined;
  const hcm = hcmRows[0] as { last_day: string | null; updated_at: string | Date | null } | undefined;

  const lastDays = [hp?.last_day, hcm?.last_day].filter((v): v is string => Boolean(v)).sort();
  const timestamps = [hp?.updated_at, hcm?.updated_at]
    .filter((v): v is string | Date => Boolean(v))
    .map(v => new Date(v).getTime())
    .sort((a, b) => a - b);

  return {
    lastDay: lastDays.at(-1) ?? null,
    updatedAt: timestamps.length ? new Date(timestamps.at(-1)!).toISOString() : null,
    ndvLastDay: hp?.last_day ?? null,
    gemalinkLastDay: hcm?.last_day ?? null,
  };
}

export async function getGmdTodayArrivals(day: string): Promise<GmdTodayArrivalsResult> {
  const sql = getDb();
  const [hpDayRows, hcmDayRows, ndvRows, gmlRows] = await Promise.all([
    sql`SELECT snapshot_id, observed_at FROM vessel_plan_days WHERE plan_date = ${day}::date LIMIT 1`,
    sql`SELECT observed_at FROM hcm_vtp_days WHERE plan_date = ${day}::date LIMIT 1`,
    sql`
      SELECT
        e.event_key,
        e.planned_time,
        e.vessel_name,
        COALESCE(e.payload->>'toName', 'NAM DINH VU') AS berth_name,
        e.dwt
      FROM vessel_plan_days d
      JOIN vessel_plan_events e ON e.snapshot_id = d.snapshot_id
      WHERE d.plan_date = ${day}::date
        AND e.movement = 'arrival'
        AND (
          upper(trim(COALESCE(e.payload->>'toName', ''))) = 'NAM DINH VU'
          OR upper(trim(COALESCE(e.payload->>'toName', ''))) LIKE 'NAM DINH VU %'
        )
      ORDER BY e.planned_time ASC NULLS LAST, e.vessel_name ASC
    `,
    sql`
      SELECT
        event_key,
        planned_time,
        vessel_name,
        berth_name,
        ship_agency_name,
        loa,
        dwt
      FROM hcm_vtp_arrivals
      WHERE plan_date = ${day}::date
        AND terminal_code = 'GMD_GEMALINK'
      ORDER BY planned_time ASC NULLS LAST, vessel_name ASC
    `,
  ]);

  const hpDay = hpDayRows[0] as { observed_at: string | Date } | undefined;
  const hcmDay = hcmDayRows[0] as { observed_at: string | Date } | undefined;
  if (!hpDay && !hcmDay) {
    return { available: false, observedAt: null, arrivals: [] };
  }

  const timestamps = [hpDay?.observed_at, hcmDay?.observed_at]
    .filter((v): v is string | Date => Boolean(v))
    .map(v => new Date(v).getTime())
    .sort((a, b) => a - b);

  const arrivals: GmdTodayArrival[] = [
    ...(
      ndvRows as Array<{
        event_key: string;
        planned_time: string | null;
        vessel_name: string;
        berth_name: string;
        dwt: number | null;
      }>
    ).map(r => ({
      eventKey: `ndv:${r.event_key}`,
      siteId: 'gmd-nam-dinh-vu' as GmdSiteId,
      plannedTime: r.planned_time,
      vesselName: r.vessel_name,
      berthName: r.berth_name,
      shipAgencyName: null,
      loa: null,
      dwt: toNum(r.dwt),
    })),
    ...(
      gmlRows as Array<{
        event_key: string;
        planned_time: string | null;
        vessel_name: string;
        berth_name: string;
        ship_agency_name: string | null;
        loa: number | null;
        dwt: number | null;
      }>
    ).map(r => ({
      eventKey: `gml:${r.event_key}`,
      siteId: 'gmd-gemalink' as GmdSiteId,
      plannedTime: r.planned_time,
      vesselName: r.vessel_name,
      berthName: r.berth_name,
      shipAgencyName: r.ship_agency_name,
      loa: toNum(r.loa),
      dwt: toNum(r.dwt),
    })),
  ].sort((a, b) => (a.plannedTime ?? '99:99').localeCompare(b.plannedTime ?? '99:99'));

  return {
    available: true,
    observedAt: timestamps.length ? new Date(timestamps.at(-1)!).toISOString() : null,
    arrivals,
  };
}

export async function getGmdDataSummary(): Promise<GmdDataSummary> {
  const sql = getDb();
  const [ndvRows, gmlRows] = await Promise.all([
    sql`
      SELECT
        COUNT(*)::int AS calls,
        SUM(e.dwt)::double precision AS dwt,
        to_char(MAX(d.plan_date), 'YYYY-MM-DD') AS last_day
      FROM vessel_plan_days d
      JOIN vessel_plan_events e ON e.snapshot_id = d.snapshot_id
      WHERE e.movement = 'arrival'
        AND (
          upper(trim(COALESCE(e.payload->>'toName', ''))) = 'NAM DINH VU'
          OR upper(trim(COALESCE(e.payload->>'toName', ''))) LIKE 'NAM DINH VU %'
        )
    `,
    sql`
      SELECT
        COUNT(*)::int AS calls,
        SUM(dwt)::double precision AS dwt,
        to_char(MAX(plan_date), 'YYYY-MM-DD') AS last_day
      FROM hcm_vtp_arrivals
      WHERE terminal_code = 'GMD_GEMALINK'
    `,
  ]);

  const ndv = ndvRows[0] as { calls: number; dwt: number | null; last_day: string | null } | undefined;
  const gml = gmlRows[0] as { calls: number; dwt: number | null; last_day: string | null } | undefined;
  const totalCalls = Number(ndv?.calls ?? 0) + Number(gml?.calls ?? 0);
  const dwtParts = [toNum(ndv?.dwt), toNum(gml?.dwt)].filter((v): v is number => v !== null);
  const lastDays = [ndv?.last_day, gml?.last_day].filter((v): v is string => Boolean(v)).sort();

  return {
    totalCalls,
    totalDwt: dwtParts.length ? dwtParts.reduce((a, b) => a + b, 0) : null,
    lastDay: lastDays.at(-1) ?? null,
  };
}

export async function getGmdAdminSummary(): Promise<GmdAdminSummary> {
  const sql = getDb();
  const [hcmCovRows, hcmTotalsRows, ndvRows, recentRows] = await Promise.all([
    sql`
      SELECT
        COUNT(*)::int AS days_with_data,
        to_char(MIN(plan_date), 'YYYY-MM-DD') AS first_day,
        to_char(MAX(plan_date), 'YYYY-MM-DD') AS last_day,
        (SELECT COUNT(*)::int FROM hcm_vtp_sync_runs WHERE status = 'failed') AS failed_runs
      FROM hcm_vtp_days
    `,
    sql`
      SELECT
        COUNT(*)::int AS regional_arrivals,
        COUNT(*) FILTER (WHERE terminal_code = 'GMD_GEMALINK')::int AS gemalink_arrivals,
        SUM(dwt) FILTER (WHERE terminal_code = 'GMD_GEMALINK')::double precision AS gemalink_dwt,
        COUNT(*) FILTER (WHERE terminal_code = 'GMD_GEMALINK' AND dwt IS NULL)::int AS missing_dwt
      FROM hcm_vtp_arrivals
    `,
    sql`
      SELECT
        COUNT(DISTINCT d.plan_date)::int AS days_with_data,
        to_char(MIN(d.plan_date), 'YYYY-MM-DD') AS first_day,
        to_char(MAX(d.plan_date), 'YYYY-MM-DD') AS last_day,
        COUNT(*)::int AS arrivals,
        SUM(e.dwt)::double precision AS dwt
      FROM vessel_plan_days d
      JOIN vessel_plan_events e ON e.snapshot_id = d.snapshot_id
      WHERE e.movement = 'arrival'
        AND (
          upper(trim(COALESCE(e.payload->>'toName', ''))) = 'NAM DINH VU'
          OR upper(trim(COALESCE(e.payload->>'toName', ''))) LIKE 'NAM DINH VU %'
        )
    `,
    sql`
      SELECT
        id::text AS id,
        started_at,
        to_char(from_date, 'YYYY-MM-DD') AS from_date,
        to_char(to_date, 'YYYY-MM-DD') AS to_date,
        status,
        days_saved,
        arrivals_stored,
        gemalink_stored,
        http_requests,
        avg_latency_ms
      FROM hcm_vtp_sync_runs
      ORDER BY started_at DESC
      LIMIT 5
    `,
  ]);

  const cov = hcmCovRows[0] as
    | { days_with_data: number; first_day: string | null; last_day: string | null; failed_runs: number }
    | undefined;
  const tot = hcmTotalsRows[0] as
    | { regional_arrivals: number; gemalink_arrivals: number; gemalink_dwt: number | null; missing_dwt: number }
    | undefined;
  const ndv = ndvRows[0] as
    | { days_with_data: number; first_day: string | null; last_day: string | null; arrivals: number; dwt: number | null }
    | undefined;
  const recentTyped = recentRows as Array<{
    id: string;
    started_at: string | Date;
    from_date: string;
    to_date: string;
    status: string;
    days_saved: number;
    arrivals_stored: number;
    gemalink_stored: number;
    http_requests: number;
    avg_latency_ms: number;
  }>;

  return {
    gemalink: {
      daysWithData: Number(cov?.days_with_data ?? 0),
      firstDay: cov?.first_day ?? null,
      lastDay: cov?.last_day ?? null,
      failedRuns: Number(cov?.failed_runs ?? 0),
      regionalArrivals: Number(tot?.regional_arrivals ?? 0),
      gemalinkArrivals: Number(tot?.gemalink_arrivals ?? 0),
      gemalinkDwt: toNum(tot?.gemalink_dwt),
      missingDwt: Number(tot?.missing_dwt ?? 0),
    },
    namDinhVu: {
      daysWithData: Number(ndv?.days_with_data ?? 0),
      firstDay: ndv?.first_day ?? null,
      lastDay: ndv?.last_day ?? null,
      arrivals: Number(ndv?.arrivals ?? 0),
      dwt: toNum(ndv?.dwt),
    },
    recentRuns: recentTyped.map(r => ({
      id: r.id,
      startedAt: new Date(r.started_at).toISOString(),
      fromDate: r.from_date,
      toDate: r.to_date,
      status: r.status,
      daysSaved: Number(r.days_saved ?? 0),
      arrivalsStored: Number(r.arrivals_stored ?? 0),
      gemalinkStored: Number(r.gemalink_stored ?? 0),
      httpRequests: Number(r.http_requests ?? 0),
      avgLatencyMs: Number(r.avg_latency_ms ?? 0),
    })),
  };
}
