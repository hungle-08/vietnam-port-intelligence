import 'server-only';

import { getDb } from '@/lib/db';
import type { DailyMetric, SgpJvDailyRow, SgpSiteDailyMetric } from './monthly';
import {
  SGP_DIRECT_SITES,
  SGP_JV_SITES,
  type SgpDirectSiteId,
  type SgpJvCode,
} from './presentation';

export type SgpReportMetadata = {
  lastDay: string | null;
  updatedAt: string | null;
};

export type SgpTodayArrival = {
  eventKey: string;
  siteId: SgpDirectSiteId;
  plannedTime: string | null;
  vesselName: string;
  berthName: string;
  cargoInfo: string | null;
  shipAgencyName: string | null;
  loa: number | null;
  dwt: number | null;
};

export type SgpTodayArrivalsResult = {
  available: boolean;
  observedAt: string | null;
  arrivals: SgpTodayArrival[];
};

export type SgpDataSummary = {
  totalCalls: number;
  totalDwt: number | null;
  lastDay: string | null;
};

export type SgpAdminSummary = {
  daysWithData: number;
  firstDay: string | null;
  lastDay: string | null;
  tanThuanCalls: number;
  tanThuanDwt: number | null;
  hiepPhuocCalls: number;
  hiepPhuocDwt: number | null;
  directMissingDwt: number;
  jvCalls: number;
  jvDwt: number | null;
  jvBreakdown: { code: SgpJvCode; calls: number; dwt: number | null; missingDwt: number }[];
  buoyCalls: number;
};

function toNum(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

const DIRECT_CODES = SGP_DIRECT_SITES.map(s => s.terminalCode);
const JV_CODES = SGP_JV_SITES.map(j => j.code);

export async function getSgpDailyData(
  fromDay: string,
  toDay: string,
): Promise<{
  hcmDays: DailyMetric[];
  combinedDays: DailyMetric[];
  tanThuanDays: DailyMetric[];
  hiepPhuocDays: DailyMetric[];
  siteDaily: SgpSiteDailyMetric[];
  jvDaily: SgpJvDailyRow[];
}> {
  const sql = getDb();
  const [dayRows, directRows, jvRows] = await Promise.all([
    sql`
      SELECT to_char(plan_date, 'YYYY-MM-DD') AS day
      FROM hcm_vtp_days
      WHERE plan_date BETWEEN ${fromDay}::date AND ${toDay}::date
      ORDER BY plan_date ASC
    `,
    sql`
      SELECT
        to_char(plan_date, 'YYYY-MM-DD') AS day,
        terminal_code,
        COUNT(*)::int AS calls,
        CASE WHEN COUNT(dwt) > 0 THEN SUM(dwt)::double precision ELSE NULL END AS dwt,
        COUNT(*) FILTER (WHERE dwt IS NULL)::int AS missing_dwt
      FROM hcm_vtp_arrivals
      WHERE terminal_code = ANY(${DIRECT_CODES})
        AND plan_date BETWEEN ${fromDay}::date AND ${toDay}::date
      GROUP BY plan_date, terminal_code
      ORDER BY plan_date ASC
    `,
    sql`
      SELECT
        to_char(plan_date, 'YYYY-MM-DD') AS day,
        terminal_code,
        COUNT(*)::int AS calls,
        CASE WHEN COUNT(dwt) > 0 THEN SUM(dwt)::double precision ELSE NULL END AS dwt,
        COUNT(*) FILTER (WHERE dwt IS NULL)::int AS missing_dwt
      FROM hcm_vtp_arrivals
      WHERE terminal_code = ANY(${JV_CODES})
        AND plan_date BETWEEN ${fromDay}::date AND ${toDay}::date
      GROUP BY plan_date, terminal_code
      ORDER BY plan_date ASC
    `,
  ]);

  const observedDays = (dayRows as Array<{ day: string }>).map(r => r.day);
  const directTyped = directRows as Array<{
    day: string;
    terminal_code: 'SGP_TAN_THUAN' | 'SGP_HIEP_PHUOC';
    calls: number;
    dwt: number | null;
    missing_dwt: number;
  }>;

  const byDayCode = new Map(directTyped.map(r => [`${r.day}:${r.terminal_code}`, r]));

  const buildSiteDays = (code: 'SGP_TAN_THUAN' | 'SGP_HIEP_PHUOC'): DailyMetric[] =>
    observedDays.map(day => {
      const row = byDayCode.get(`${day}:${code}`);
      return {
        day,
        available: true,
        calls: row ? Number(row.calls) : 0,
        dwt: row ? toNum(row.dwt) : 0,
        missingDwt: row ? Number(row.missing_dwt) : 0,
      };
    });

  const tanThuanDays = buildSiteDays('SGP_TAN_THUAN');
  const hiepPhuocDays = buildSiteDays('SGP_HIEP_PHUOC');

  const combinedDays: DailyMetric[] = observedDays.map((day, idx) => {
    const tt = tanThuanDays[idx];
    const hp = hiepPhuocDays[idx];
    const calls = (tt.calls ?? 0) + (hp.calls ?? 0);
    const missingDwt = (tt.missingDwt ?? 0) + (hp.missingDwt ?? 0);
    const dwt =
      tt.dwt === null && hp.dwt === null ? null : (tt.dwt ?? 0) + (hp.dwt ?? 0);
    return { day, available: true, calls, dwt, missingDwt };
  });

  const hcmDays: DailyMetric[] = observedDays.map(day => ({
    day,
    available: true,
    calls: 0,
    dwt: 0,
    missingDwt: 0,
  }));

  const siteDaily: SgpSiteDailyMetric[] = [
    ...tanThuanDays.map(d => ({
      day: d.day,
      siteId: 'sgp-tan-thuan' as SgpDirectSiteId,
      calls: d.calls ?? 0,
      dwt: d.dwt,
      missingDwt: d.missingDwt ?? 0,
    })),
    ...hiepPhuocDays.map(d => ({
      day: d.day,
      siteId: 'sgp-hiep-phuoc' as SgpDirectSiteId,
      calls: d.calls ?? 0,
      dwt: d.dwt,
      missingDwt: d.missingDwt ?? 0,
    })),
  ];

  const jvDaily: SgpJvDailyRow[] = (
    jvRows as Array<{
      day: string;
      terminal_code: SgpJvCode;
      calls: number;
      dwt: number | null;
      missing_dwt: number;
    }>
  ).map(r => ({
    day: r.day,
    code: r.terminal_code,
    calls: Number(r.calls),
    dwt: toNum(r.dwt),
    missingDwt: Number(r.missing_dwt),
  }));

  return { hcmDays, combinedDays, tanThuanDays, hiepPhuocDays, siteDaily, jvDaily };
}

export async function getSgpReportMetadata(
  year: number,
  asOf: string,
): Promise<SgpReportMetadata> {
  const sql = getDb();
  const fromDay = `${year}-01-01`;
  const toDay = `${year}-12-31`;

  const rows = await sql`
    SELECT
      to_char(MAX(plan_date), 'YYYY-MM-DD') AS last_day,
      MAX(observed_at) AS updated_at
    FROM hcm_vtp_days
    WHERE plan_date BETWEEN ${fromDay}::date AND LEAST(${toDay}::date, ${asOf}::date)
  `;
  const row = rows[0] as { last_day: string | null; updated_at: string | Date | null } | undefined;
  return {
    lastDay: row?.last_day ?? null,
    updatedAt: row?.updated_at ? new Date(row.updated_at).toISOString() : null,
  };
}

export async function getSgpTodayArrivals(day: string): Promise<SgpTodayArrivalsResult> {
  const sql = getDb();
  const [dayRows, arrivalRows] = await Promise.all([
    sql`SELECT observed_at FROM hcm_vtp_days WHERE plan_date = ${day}::date LIMIT 1`,
    sql`
      SELECT
        event_key,
        terminal_code,
        planned_time,
        vessel_name,
        berth_name,
        cargo_info,
        ship_agency_name,
        loa,
        dwt
      FROM hcm_vtp_arrivals
      WHERE plan_date = ${day}::date
        AND terminal_code = ANY(${DIRECT_CODES})
      ORDER BY planned_time ASC NULLS LAST, vessel_name ASC
    `,
  ]);

  const dayMeta = dayRows[0] as { observed_at: string | Date } | undefined;
  if (!dayMeta) {
    return { available: false, observedAt: null, arrivals: [] };
  }

  const typed = arrivalRows as Array<{
    event_key: string;
    terminal_code: 'SGP_TAN_THUAN' | 'SGP_HIEP_PHUOC';
    planned_time: string | null;
    vessel_name: string;
    berth_name: string;
    cargo_info: string | null;
    ship_agency_name: string | null;
    loa: number | null;
    dwt: number | null;
  }>;

  return {
    available: true,
    observedAt: new Date(dayMeta.observed_at).toISOString(),
    arrivals: typed.map(r => ({
      eventKey: r.event_key,
      siteId: r.terminal_code === 'SGP_HIEP_PHUOC' ? 'sgp-hiep-phuoc' : 'sgp-tan-thuan',
      plannedTime: r.planned_time,
      vesselName: r.vessel_name,
      berthName: r.berth_name,
      cargoInfo: r.cargo_info,
      shipAgencyName: r.ship_agency_name,
      loa: toNum(r.loa),
      dwt: toNum(r.dwt),
    })),
  };
}

export async function getSgpDataSummary(): Promise<SgpDataSummary> {
  const sql = getDb();
  const rows = await sql`
    SELECT
      COUNT(*)::int AS calls,
      SUM(dwt)::double precision AS dwt,
      to_char(MAX(plan_date), 'YYYY-MM-DD') AS last_day
    FROM hcm_vtp_arrivals
    WHERE terminal_code = ANY(${DIRECT_CODES})
  `;
  const row = rows[0] as { calls: number; dwt: number | null; last_day: string | null } | undefined;
  return {
    totalCalls: Number(row?.calls ?? 0),
    totalDwt: toNum(row?.dwt),
    lastDay: row?.last_day ?? null,
  };
}

export async function getSgpAdminSummary(): Promise<SgpAdminSummary> {
  const sql = getDb();
  const [covRows, directRows, jvRows, buoyRows] = await Promise.all([
    sql`
      SELECT
        COUNT(*)::int AS days_with_data,
        to_char(MIN(plan_date), 'YYYY-MM-DD') AS first_day,
        to_char(MAX(plan_date), 'YYYY-MM-DD') AS last_day
      FROM hcm_vtp_days
    `,
    sql`
      SELECT
        COUNT(*) FILTER (WHERE terminal_code = 'SGP_TAN_THUAN')::int AS tt_calls,
        SUM(dwt) FILTER (WHERE terminal_code = 'SGP_TAN_THUAN')::double precision AS tt_dwt,
        COUNT(*) FILTER (WHERE terminal_code = 'SGP_HIEP_PHUOC')::int AS hp_calls,
        SUM(dwt) FILTER (WHERE terminal_code = 'SGP_HIEP_PHUOC')::double precision AS hp_dwt,
        COUNT(*) FILTER (WHERE terminal_code = ANY(${DIRECT_CODES}) AND dwt IS NULL)::int AS direct_missing_dwt
      FROM hcm_vtp_arrivals
    `,
    sql`
      SELECT
        terminal_code,
        COUNT(*)::int AS calls,
        SUM(dwt)::double precision AS dwt,
        COUNT(*) FILTER (WHERE dwt IS NULL)::int AS missing_dwt
      FROM hcm_vtp_arrivals
      WHERE terminal_code = ANY(${JV_CODES})
      GROUP BY terminal_code
    `,
    sql`
      SELECT COUNT(*)::int AS buoy_calls
      FROM hcm_vtp_arrivals
      WHERE terminal_code = 'SGP_BUOYS'
    `,
  ]);

  const cov = covRows[0] as
    | { days_with_data: number; first_day: string | null; last_day: string | null }
    | undefined;
  const direct = directRows[0] as
    | {
        tt_calls: number;
        tt_dwt: number | null;
        hp_calls: number;
        hp_dwt: number | null;
        direct_missing_dwt: number;
      }
    | undefined;
  const jvTyped = jvRows as Array<{
    terminal_code: SgpJvCode;
    calls: number;
    dwt: number | null;
    missing_dwt: number;
  }>;
  const jvMap = new Map(jvTyped.map(r => [r.terminal_code, r]));
  const jvBreakdown = SGP_JV_SITES.map(jv => {
    const r = jvMap.get(jv.code);
    return {
      code: jv.code,
      calls: Number(r?.calls ?? 0),
      dwt: toNum(r?.dwt),
      missingDwt: Number(r?.missing_dwt ?? 0),
    };
  });

  const jvCalls = jvBreakdown.reduce((s, r) => s + r.calls, 0);
  const jvDwt = jvBreakdown.reduce((s, r) => s + (r.dwt ?? 0), 0);
  const buoy = buoyRows[0] as { buoy_calls: number } | undefined;

  return {
    daysWithData: Number(cov?.days_with_data ?? 0),
    firstDay: cov?.first_day ?? null,
    lastDay: cov?.last_day ?? null,
    tanThuanCalls: Number(direct?.tt_calls ?? 0),
    tanThuanDwt: toNum(direct?.tt_dwt),
    hiepPhuocCalls: Number(direct?.hp_calls ?? 0),
    hiepPhuocDwt: toNum(direct?.hp_dwt),
    directMissingDwt: Number(direct?.direct_missing_dwt ?? 0),
    jvCalls,
    jvDwt: jvCalls > 0 ? jvDwt : null,
    jvBreakdown,
    buoyCalls: Number(buoy?.buoy_calls ?? 0),
  };
}
