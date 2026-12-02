import 'server-only';

import { getDb } from '@/lib/db';
import { validateDay } from '@/lib/php/config';
import type { TerminalMonth } from '@/lib/php/terminal-history';
import type { DailyMetric, DvpCorridorDailyRow } from './monthly';
import {
  DINH_VU_CORRIDOR_PEERS,
  matchDinhVuCorridorPeer,
  type DinhVuPeerCode,
} from './presentation';

const HP_SOURCE_ID = 'haiphong-maritime-authority';
const DVP_TERMINAL_ID = 'dvp-dinh-vu';

export type DvpReportMetadata = {
  lastDay: string | null;
  updatedAt: string | null;
};

export type DvpTodayArrival = {
  eventKey: string;
  plannedTime: string | null;
  vesselName: string;
  dwt: number | null;
  loa: number | null;
  fromName: string | null;
  agent: string | null;
};

export type DvpTodayArrivalsResult = {
  available: boolean;
  observedAt: string | null;
  arrivals: DvpTodayArrival[];
};

export type DvpDataSummary = {
  totalCalls: number;
  totalDwt: number | null;
  lastDay: string | null;
};

export type DvpAdminSummary = {
  daysWithData: number;
  firstDay: string | null;
  lastDay: string | null;
  dvpCalls: number;
  dvpDwt: number | null;
  dvpMissingDwt: number;
  regionalSnapshotDays: number;
  peerBreakdown: {
    code: DinhVuPeerCode;
    calls: number;
    dwt: number | null;
    missingDwt: number;
  }[];
};

function toNum(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export async function getDvpDailyData(
  fromDay: string,
  toDay: string,
): Promise<{
  dvpDays: DailyMetric[];
  corridorDays: DailyMetric[];
  corridorDaily: DvpCorridorDailyRow[];
}> {
  validateDay(fromDay);
  validateDay(toDay);
  if (fromDay > toDay) throw Error('Invalid DVP metrics range');

  const sql = getDb();
  const [dvpRows, regionalDayRows, corridorRawRows] = await Promise.all([
    sql`
      WITH hp_days AS (
        SELECT plan_date AS day, snapshot_id
        FROM vessel_plan_days
        WHERE source_id = ${HP_SOURCE_ID}
          AND plan_date BETWEEN ${fromDay}::date AND ${toDay}::date
      ),
      dvp_events AS (
        SELECT
          d.day,
          COUNT(*)::int AS calls,
          CASE WHEN COUNT(e.dwt) > 0 THEN SUM(e.dwt)::double precision ELSE NULL END AS dwt,
          COUNT(*) FILTER (WHERE e.dwt IS NULL)::int AS missing_dwt
        FROM hp_days d
        JOIN vessel_plan_events e ON e.snapshot_id = d.snapshot_id
        WHERE e.movement = 'arrival'
          AND e.to_terminal = ${DVP_TERMINAL_ID}
        GROUP BY d.day
      )
      SELECT
        to_char(d.day, 'YYYY-MM-DD') AS day,
        COALESCE(v.calls, 0)::int AS calls,
        CASE WHEN v.calls IS NULL THEN 0::double precision ELSE v.dwt END AS dwt,
        COALESCE(v.missing_dwt, 0)::int AS missing_dwt
      FROM hp_days d
      LEFT JOIN dvp_events v ON v.day = d.day
      ORDER BY d.day ASC
    `,
    sql`
      SELECT to_char(d.plan_date, 'YYYY-MM-DD') AS day
      FROM vessel_plan_days d
      JOIN vessel_plan_snapshots s ON s.id = d.snapshot_id
      WHERE d.source_id = ${HP_SOURCE_ID}
        AND d.plan_date BETWEEN ${fromDay}::date AND ${toDay}::date
        AND s.raw_html LIKE '%TD_ShowShipPlan_Vao%'
      ORDER BY d.plan_date ASC
    `,
    sql`
      SELECT
        to_char(d.plan_date, 'YYYY-MM-DD') AS day,
        upper(trim(COALESCE(e.payload->>'toName', ''))) AS to_name,
        COUNT(*)::int AS calls,
        CASE WHEN COUNT(e.dwt) > 0 THEN SUM(e.dwt)::double precision ELSE NULL END AS dwt,
        COUNT(*) FILTER (WHERE e.dwt IS NULL)::int AS missing_dwt
      FROM vessel_plan_days d
      JOIN vessel_plan_snapshots s ON s.id = d.snapshot_id
      JOIN vessel_plan_events e ON e.snapshot_id = d.snapshot_id
      WHERE d.source_id = ${HP_SOURCE_ID}
        AND d.plan_date BETWEEN ${fromDay}::date AND ${toDay}::date
        AND s.raw_html LIKE '%TD_ShowShipPlan_Vao%'
        AND e.movement = 'arrival'
      GROUP BY d.plan_date, upper(trim(COALESCE(e.payload->>'toName', '')))
      ORDER BY d.plan_date ASC
    `,
  ]);

  const dvpDays: DailyMetric[] = (
    dvpRows as Array<{ day: string; calls: number; dwt: number | null; missing_dwt: number }>
  ).map(r => {
    const calls = Number(r.calls);
    return {
      day: String(r.day),
      available: true,
      calls,
      dwt: calls === 0 ? 0 : toNum(r.dwt),
      missingDwt: Number(r.missing_dwt),
    };
  });

  const corridorDays: DailyMetric[] = (regionalDayRows as Array<{ day: string }>).map(r => ({
    day: String(r.day),
    available: true,
    calls: 0,
    dwt: 0,
    missingDwt: 0,
  }));

  const folded = new Map<string, DvpCorridorDailyRow>();
  for (const r of corridorRawRows as Array<{
    day: string;
    to_name: string | null;
    calls: number;
    dwt: number | null;
    missing_dwt: number;
  }>) {
    const code = matchDinhVuCorridorPeer(r.to_name);
    if (!code) continue;
    const day = String(r.day);
    const key = `${day}:${code}`;
    const calls = Number(r.calls);
    const dwt = toNum(r.dwt);
    const missingDwt = Number(r.missing_dwt);
    const existing = folded.get(key);
    if (!existing) {
      folded.set(key, { day, code, calls, dwt, missingDwt });
    } else {
      existing.calls += calls;
      existing.missingDwt += missingDwt;
      if (dwt !== null) {
        existing.dwt = (existing.dwt ?? 0) + dwt;
      }
    }
  }

  return {
    dvpDays,
    corridorDays,
    corridorDaily: [...folded.values()],
  };
}

export async function getDvpHistoryMonths(asOf: string): Promise<TerminalMonth[]> {
  validateDay(asOf);
  const sql = getDb();
  const [coverageRows, metricRows] = await Promise.all([
    sql`
      SELECT
        to_char(plan_date, 'YYYY-MM') AS period,
        COUNT(*)::int AS days
      FROM vessel_plan_days
      WHERE source_id = ${HP_SOURCE_ID}
        AND plan_date <= ${asOf}::date
      GROUP BY 1
      ORDER BY 1
    `,
    sql`
      SELECT
        to_char(d.plan_date, 'YYYY-MM') AS period,
        COUNT(*)::int AS calls,
        CASE WHEN COUNT(e.dwt) > 0 THEN SUM(e.dwt)::double precision ELSE NULL END AS dwt,
        COUNT(*) FILTER (WHERE e.dwt IS NULL)::int AS missing_dwt
      FROM vessel_plan_days d
      JOIN vessel_plan_events e ON e.snapshot_id = d.snapshot_id
      WHERE d.source_id = ${HP_SOURCE_ID}
        AND d.plan_date <= ${asOf}::date
        AND e.movement = 'arrival'
        AND e.to_terminal = ${DVP_TERMINAL_ID}
      GROUP BY 1
      ORDER BY 1
    `,
  ]);

  const last = asOf.slice(0, 7);
  const coverage = (coverageRows as Array<{ period: string; days: number }>).map(r => ({
    period: String(r.period),
    days: Number(r.days),
  }));
  const first = coverage
    .filter(c => c.days > 0 && c.period <= last)
    .map(c => c.period)
    .sort()[0];
  if (!first) return [];

  const start = new Date(`${first}-01T00:00:00Z`);
  const count =
    (Number(last.slice(0, 4)) - start.getUTCFullYear()) * 12 +
    Number(last.slice(5)) -
    start.getUTCMonth();

  const daysMap = new Map(coverage.map(c => [c.period, c.days]));
  const metricsMap = new Map(
    (
      metricRows as Array<{
        period: string;
        calls: number;
        dwt: number | string | null;
        missing_dwt: number;
      }>
    ).map(r => [
      String(r.period),
      {
        calls: Number(r.calls),
        dwt: toNum(r.dwt),
        missingDwt: Number(r.missing_dwt),
      },
    ]),
  );

  return Array.from({ length: count }, (_, i) => {
    const date = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1));
    const period = date.toISOString().slice(0, 7);
    const daysAvailable = daysMap.get(period) ?? 0;
    const daysExpected = new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
    ).getUTCDate();
    const row = metricsMap.get(period);
    const missingDwt = row?.missingDwt ?? 0;
    return {
      period,
      daysAvailable,
      daysExpected,
      dwt: daysAvailable ? (row ? row.dwt : 0) : null,
      calls: daysAvailable ? (row?.calls ?? 0) : null,
      missingDwt,
      status: !daysAvailable
        ? 'missing'
        : period === last
          ? 'current'
          : daysAvailable < daysExpected || missingDwt > 0
            ? 'partial'
            : 'complete',
    } satisfies TerminalMonth;
  });
}

export async function getDvpReportMetadata(
  year: number,
  asOf: string,
): Promise<DvpReportMetadata> {
  validateDay(asOf);
  if (!Number.isInteger(year) || year < 1900 || year > 2100) {
    throw Error('Invalid report year');
  }
  const sql = getDb();
  const rows = await sql`
    SELECT
      to_char(MAX(plan_date), 'YYYY-MM-DD') AS last_day,
      MAX(observed_at) AS updated_at
    FROM vessel_plan_days
    WHERE source_id = ${HP_SOURCE_ID}
      AND plan_date >= ${`${year}-01-01`}::date
      AND plan_date <= ${`${year}-12-31`}::date
      AND plan_date <= ${asOf}::date
  `;
  const row = rows[0] as { last_day: string | null; updated_at: string | Date | null } | undefined;
  return {
    lastDay: row?.last_day ? String(row.last_day) : null,
    updatedAt: row?.updated_at ? new Date(row.updated_at).toISOString() : null,
  };
}

export async function getDvpTodayArrivals(day: string): Promise<DvpTodayArrivalsResult> {
  validateDay(day);
  const sql = getDb();
  const rows = await sql`
    SELECT
      d.snapshot_id IS NOT NULL AS available,
      d.observed_at,
      e.event_key,
      to_char(e.planned_time, 'HH24:MI') AS planned_time,
      e.vessel_name,
      e.dwt::text AS dwt,
      e.payload->>'loa' AS loa,
      e.payload->>'fromName' AS from_name,
      e.payload->>'agent' AS agent
    FROM (SELECT 1) AS requested
    LEFT JOIN vessel_plan_days d
      ON d.source_id = ${HP_SOURCE_ID} AND d.plan_date = ${day}::date
    LEFT JOIN vessel_plan_events e
      ON e.snapshot_id = d.snapshot_id
      AND e.movement = 'arrival'
      AND e.to_terminal = ${DVP_TERMINAL_ID}
    ORDER BY e.planned_time NULLS LAST, e.vessel_name, e.event_key
  `;

  const first = rows[0] as
    | { available?: boolean; observed_at?: string | Date | null }
    | undefined;
  if (first?.available !== true) {
    return { available: false, observedAt: null, arrivals: [] };
  }

  return {
    available: true,
    observedAt: first.observed_at ? new Date(first.observed_at).toISOString() : null,
    arrivals: (
      rows as Array<{
        event_key: string | null;
        planned_time: string | null;
        vessel_name: string | null;
        dwt: string | number | null;
        loa: string | number | null;
        from_name: string | null;
        agent: string | null;
      }>
    )
      .filter(r => r.event_key !== null && r.event_key !== undefined)
      .map(r => ({
        eventKey: String(r.event_key),
        plannedTime: r.planned_time === null ? null : String(r.planned_time),
        vesselName: String(r.vessel_name ?? ''),
        dwt: toNum(r.dwt),
        loa: toNum(r.loa),
        fromName: r.from_name ? String(r.from_name) : null,
        agent: r.agent ? String(r.agent) : null,
      })),
  };
}

export async function getDvpDataSummary(): Promise<DvpDataSummary> {
  const sql = getDb();
  const rows = await sql`
    SELECT
      COUNT(*)::int AS calls,
      SUM(e.dwt)::double precision AS dwt,
      to_char(MAX(d.plan_date), 'YYYY-MM-DD') AS last_day
    FROM vessel_plan_days d
    JOIN vessel_plan_events e ON e.snapshot_id = d.snapshot_id
    WHERE d.source_id = ${HP_SOURCE_ID}
      AND e.movement = 'arrival'
      AND e.to_terminal = ${DVP_TERMINAL_ID}
  `;
  const row = rows[0] as
    | { calls: number; dwt: number | string | null; last_day: string | null }
    | undefined;
  return {
    totalCalls: Number(row?.calls ?? 0),
    totalDwt: toNum(row?.dwt),
    lastDay: row?.last_day ? String(row.last_day) : null,
  };
}

export async function getDvpAdminSummary(): Promise<DvpAdminSummary> {
  const sql = getDb();
  const [covRows, dvpRows, regionalCovRows, peerRows] = await Promise.all([
    sql`
      SELECT
        COUNT(*)::int AS days_with_data,
        to_char(MIN(plan_date), 'YYYY-MM-DD') AS first_day,
        to_char(MAX(plan_date), 'YYYY-MM-DD') AS last_day
      FROM vessel_plan_days
      WHERE source_id = ${HP_SOURCE_ID}
    `,
    sql`
      SELECT
        COUNT(*)::int AS calls,
        CASE WHEN COUNT(e.dwt) > 0 THEN SUM(e.dwt)::double precision ELSE NULL END AS dwt,
        COUNT(*) FILTER (WHERE e.dwt IS NULL)::int AS missing_dwt
      FROM vessel_plan_days d
      JOIN vessel_plan_events e ON e.snapshot_id = d.snapshot_id
      WHERE d.source_id = ${HP_SOURCE_ID}
        AND e.movement = 'arrival'
        AND e.to_terminal = ${DVP_TERMINAL_ID}
    `,
    sql`
      SELECT COUNT(*)::int AS regional_days
      FROM vessel_plan_days d
      JOIN vessel_plan_snapshots s ON s.id = d.snapshot_id
      WHERE d.source_id = ${HP_SOURCE_ID}
        AND s.raw_html LIKE '%TD_ShowShipPlan_Vao%'
    `,
    sql`
      SELECT
        upper(trim(COALESCE(e.payload->>'toName', ''))) AS to_name,
        COUNT(*)::int AS calls,
        CASE WHEN COUNT(e.dwt) > 0 THEN SUM(e.dwt)::double precision ELSE NULL END AS dwt,
        COUNT(*) FILTER (WHERE e.dwt IS NULL)::int AS missing_dwt
      FROM vessel_plan_days d
      JOIN vessel_plan_snapshots s ON s.id = d.snapshot_id
      JOIN vessel_plan_events e ON e.snapshot_id = d.snapshot_id
      WHERE d.source_id = ${HP_SOURCE_ID}
        AND s.raw_html LIKE '%TD_ShowShipPlan_Vao%'
        AND e.movement = 'arrival'
      GROUP BY upper(trim(COALESCE(e.payload->>'toName', '')))
    `,
  ]);

  const cov = covRows[0] as
    | { days_with_data: number; first_day: string | null; last_day: string | null }
    | undefined;
  const dvp = dvpRows[0] as
    | { calls: number; dwt: number | string | null; missing_dwt: number }
    | undefined;
  const regional = regionalCovRows[0] as { regional_days: number } | undefined;

  const peerTotals = new Map<
    DinhVuPeerCode,
    { calls: number; dwt: number | null; missingDwt: number }
  >();
  for (const r of peerRows as Array<{
    to_name: string | null;
    calls: number;
    dwt: number | string | null;
    missing_dwt: number;
  }>) {
    const code = matchDinhVuCorridorPeer(r.to_name);
    if (!code) continue;
    const calls = Number(r.calls);
    const dwt = toNum(r.dwt);
    const missingDwt = Number(r.missing_dwt);
    const current = peerTotals.get(code);
    if (!current) {
      peerTotals.set(code, { calls, dwt, missingDwt });
    } else {
      current.calls += calls;
      current.missingDwt += missingDwt;
      if (dwt !== null) current.dwt = (current.dwt ?? 0) + dwt;
    }
  }

  return {
    daysWithData: Number(cov?.days_with_data ?? 0),
    firstDay: cov?.first_day ? String(cov.first_day) : null,
    lastDay: cov?.last_day ? String(cov.last_day) : null,
    dvpCalls: Number(dvp?.calls ?? 0),
    dvpDwt: toNum(dvp?.dwt),
    dvpMissingDwt: Number(dvp?.missing_dwt ?? 0),
    regionalSnapshotDays: Number(regional?.regional_days ?? 0),
    peerBreakdown: DINH_VU_CORRIDOR_PEERS.map(peer => {
      const row = peerTotals.get(peer.code);
      return {
        code: peer.code,
        calls: row?.calls ?? 0,
        dwt: row ? row.dwt : null,
        missingDwt: row?.missingDwt ?? 0,
      };
    }),
  };
}
