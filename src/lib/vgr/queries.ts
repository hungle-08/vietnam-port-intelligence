import 'server-only';

import { getDb } from '@/lib/db';
import { validateDay } from '@/lib/php/config';
import type { TerminalMonth } from '@/lib/php/terminal-history';
import {
  DINH_VU_CORRIDOR_PEERS,
  matchDinhVuCorridorPeer,
  type DinhVuPeerCode,
} from '@/lib/dvp/presentation';
import type { DailyMetric, VgrCorridorDailyRow } from './monthly';
import { isSeparateGreenPort, isVgrLocation } from './presentation';

const HP_SOURCE_ID = 'haiphong-maritime-authority';

export type VgrReportMetadata = {
  lastDay: string | null;
  updatedAt: string | null;
};

export type VgrTodayArrival = {
  eventKey: string;
  plannedTime: string | null;
  vesselName: string;
  dwt: number | null;
  loa: number | null;
  fromName: string | null;
  agent: string | null;
};

export type VgrTodayArrivalsResult = {
  available: boolean;
  observedAt: string | null;
  arrivals: VgrTodayArrival[];
};

export type VgrDataSummary = {
  totalCalls: number;
  totalDwt: number | null;
  lastDay: string | null;
};

export type VgrAdminSummary = {
  daysWithData: number;
  firstDay: string | null;
  lastDay: string | null;
  vgrCalls: number;
  vgrDwt: number | null;
  vgrMissingDwt: number;
  greenPortExcludedCalls: number;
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

export async function getVgrDailyData(
  fromDay: string,
  toDay: string,
): Promise<{
  vgrDays: DailyMetric[];
  corridorDays: DailyMetric[];
  corridorDaily: VgrCorridorDailyRow[];
}> {
  validateDay(fromDay);
  validateDay(toDay);
  if (fromDay > toDay) throw Error('Invalid VGR metrics range');

  const sql = getDb();
  const [regionalDayRows, arrivalRows] = await Promise.all([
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

  const vgrByDay = new Map<string, { calls: number; dwt: number | null; missingDwt: number }>();
  const foldedCorridor = new Map<string, VgrCorridorDailyRow>();

  for (const r of arrivalRows as Array<{
    day: string;
    to_name: string | null;
    calls: number;
    dwt: number | string | null;
    missing_dwt: number;
  }>) {
    const day = String(r.day);
    const calls = Number(r.calls);
    const dwt = toNum(r.dwt);
    const missingDwt = Number(r.missing_dwt);

    if (isVgrLocation(r.to_name)) {
      const existing = vgrByDay.get(day);
      if (!existing) {
        vgrByDay.set(day, { calls, dwt, missingDwt });
      } else {
        existing.calls += calls;
        existing.missingDwt += missingDwt;
        if (dwt !== null) existing.dwt = (existing.dwt ?? 0) + dwt;
      }
    }

    const peerCode = matchDinhVuCorridorPeer(r.to_name);
    if (peerCode) {
      const key = `${day}:${peerCode}`;
      const existing = foldedCorridor.get(key);
      if (!existing) {
        foldedCorridor.set(key, { day, code: peerCode, calls, dwt, missingDwt });
      } else {
        existing.calls += calls;
        existing.missingDwt += missingDwt;
        if (dwt !== null) existing.dwt = (existing.dwt ?? 0) + dwt;
      }
    }
  }

  const coveredDays = (regionalDayRows as Array<{ day: string }>).map(r => String(r.day));

  const vgrDays: DailyMetric[] = coveredDays.map(day => {
    const row = vgrByDay.get(day);
    if (!row) {
      return { day, available: true, calls: 0, dwt: 0, missingDwt: 0 };
    }
    return {
      day,
      available: true,
      calls: row.calls,
      dwt: row.calls === 0 ? 0 : row.dwt,
      missingDwt: row.missingDwt,
    };
  });

  const corridorDays: DailyMetric[] = coveredDays.map(day => ({
    day,
    available: true,
    calls: 0,
    dwt: 0,
    missingDwt: 0,
  }));

  return {
    vgrDays,
    corridorDays,
    corridorDaily: [...foldedCorridor.values()],
  };
}

export async function getVgrHistoryMonths(asOf: string): Promise<TerminalMonth[]> {
  validateDay(asOf);
  const sql = getDb();
  const [coverageRows, metricRows] = await Promise.all([
    sql`
      SELECT
        to_char(d.plan_date, 'YYYY-MM') AS period,
        COUNT(*)::int AS days
      FROM vessel_plan_days d
      JOIN vessel_plan_snapshots s ON s.id = d.snapshot_id
      WHERE d.source_id = ${HP_SOURCE_ID}
        AND d.plan_date <= ${asOf}::date
        AND s.raw_html LIKE '%TD_ShowShipPlan_Vao%'
      GROUP BY 1
      ORDER BY 1
    `,
    sql`
      SELECT
        to_char(d.plan_date, 'YYYY-MM') AS period,
        upper(trim(COALESCE(e.payload->>'toName', ''))) AS to_name,
        COUNT(*)::int AS calls,
        CASE WHEN COUNT(e.dwt) > 0 THEN SUM(e.dwt)::double precision ELSE NULL END AS dwt,
        COUNT(*) FILTER (WHERE e.dwt IS NULL)::int AS missing_dwt
      FROM vessel_plan_days d
      JOIN vessel_plan_snapshots s ON s.id = d.snapshot_id
      JOIN vessel_plan_events e ON e.snapshot_id = d.snapshot_id
      WHERE d.source_id = ${HP_SOURCE_ID}
        AND d.plan_date <= ${asOf}::date
        AND s.raw_html LIKE '%TD_ShowShipPlan_Vao%'
        AND e.movement = 'arrival'
      GROUP BY 1, 2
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
  const metricsMap = new Map<string, { calls: number; dwt: number | null; missingDwt: number }>();

  for (const r of metricRows as Array<{
    period: string;
    to_name: string | null;
    calls: number;
    dwt: number | string | null;
    missing_dwt: number;
  }>) {
    if (!isVgrLocation(r.to_name)) continue;
    const period = String(r.period);
    const calls = Number(r.calls);
    const dwt = toNum(r.dwt);
    const missingDwt = Number(r.missing_dwt);
    const existing = metricsMap.get(period);
    if (!existing) {
      metricsMap.set(period, { calls, dwt, missingDwt });
    } else {
      existing.calls += calls;
      existing.missingDwt += missingDwt;
      if (dwt !== null) existing.dwt = (existing.dwt ?? 0) + dwt;
    }
  }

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

export async function getVgrReportMetadata(
  year: number,
  asOf: string,
): Promise<VgrReportMetadata> {
  validateDay(asOf);
  if (!Number.isInteger(year) || year < 1900 || year > 2100) {
    throw Error('Invalid report year');
  }
  const sql = getDb();
  const rows = await sql`
    SELECT
      to_char(MAX(d.plan_date), 'YYYY-MM-DD') AS last_day,
      MAX(d.observed_at) AS updated_at
    FROM vessel_plan_days d
    JOIN vessel_plan_snapshots s ON s.id = d.snapshot_id
    WHERE d.source_id = ${HP_SOURCE_ID}
      AND s.raw_html LIKE '%TD_ShowShipPlan_Vao%'
      AND d.plan_date >= ${`${year}-01-01`}::date
      AND d.plan_date <= ${`${year}-12-31`}::date
      AND d.plan_date <= ${asOf}::date
  `;
  const row = rows[0] as { last_day: string | null; updated_at: string | Date | null } | undefined;
  return {
    lastDay: row?.last_day ? String(row.last_day) : null,
    updatedAt: row?.updated_at ? new Date(row.updated_at).toISOString() : null,
  };
}

export async function getVgrTodayArrivals(day: string): Promise<VgrTodayArrivalsResult> {
  validateDay(day);
  const sql = getDb();
  const rows = await sql`
    SELECT
      s.id IS NOT NULL AS available,
      d.observed_at,
      e.event_key,
      to_char(e.planned_time, 'HH24:MI') AS planned_time,
      e.vessel_name,
      upper(trim(COALESCE(e.payload->>'toName', ''))) AS to_name,
      e.dwt::text AS dwt,
      e.payload->>'loa' AS loa,
      e.payload->>'fromName' AS from_name,
      e.payload->>'agent' AS agent
    FROM (SELECT 1) AS requested
    LEFT JOIN vessel_plan_days d
      ON d.source_id = ${HP_SOURCE_ID} AND d.plan_date = ${day}::date
    LEFT JOIN vessel_plan_snapshots s
      ON s.id = d.snapshot_id AND s.raw_html LIKE '%TD_ShowShipPlan_Vao%'
    LEFT JOIN vessel_plan_events e
      ON e.snapshot_id = s.id AND e.movement = 'arrival'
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
        to_name: string | null;
        dwt: string | number | null;
        loa: string | number | null;
        from_name: string | null;
        agent: string | null;
      }>
    )
      .filter(r => r.event_key !== null && r.event_key !== undefined && isVgrLocation(r.to_name))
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

export async function getVgrDataSummary(): Promise<VgrDataSummary> {
  const sql = getDb();
  const rows = await sql`
    SELECT
      upper(trim(COALESCE(e.payload->>'toName', ''))) AS to_name,
      COUNT(*)::int AS calls,
      CASE WHEN COUNT(e.dwt) > 0 THEN SUM(e.dwt)::double precision ELSE NULL END AS dwt,
      to_char(MAX(d.plan_date), 'YYYY-MM-DD') AS last_day
    FROM vessel_plan_days d
    JOIN vessel_plan_snapshots s ON s.id = d.snapshot_id
    JOIN vessel_plan_events e ON e.snapshot_id = d.snapshot_id
    WHERE d.source_id = ${HP_SOURCE_ID}
      AND s.raw_html LIKE '%TD_ShowShipPlan_Vao%'
      AND e.movement = 'arrival'
    GROUP BY upper(trim(COALESCE(e.payload->>'toName', '')))
  `;

  let totalCalls = 0;
  let totalDwt: number | null = null;
  let lastDay: string | null = null;

  for (const r of rows as Array<{
    to_name: string | null;
    calls: number;
    dwt: number | string | null;
    last_day: string | null;
  }>) {
    if (!isVgrLocation(r.to_name)) continue;
    totalCalls += Number(r.calls);
    const dwt = toNum(r.dwt);
    if (dwt !== null) totalDwt = (totalDwt ?? 0) + dwt;
    const day = r.last_day ? String(r.last_day) : null;
    if (day && (!lastDay || day > lastDay)) lastDay = day;
  }

  return { totalCalls, totalDwt, lastDay };
}

export async function getVgrAdminSummary(): Promise<VgrAdminSummary> {
  const sql = getDb();
  const [covRows, arrivalRows] = await Promise.all([
    sql`
      SELECT
        COUNT(*)::int AS days_with_data,
        to_char(MIN(d.plan_date), 'YYYY-MM-DD') AS first_day,
        to_char(MAX(d.plan_date), 'YYYY-MM-DD') AS last_day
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

  let vgrCalls = 0;
  let vgrDwt: number | null = null;
  let vgrMissingDwt = 0;
  let greenPortExcludedCalls = 0;

  const peerTotals = new Map<
    DinhVuPeerCode,
    { calls: number; dwt: number | null; missingDwt: number }
  >();

  for (const r of arrivalRows as Array<{
    to_name: string | null;
    calls: number;
    dwt: number | string | null;
    missing_dwt: number;
  }>) {
    const calls = Number(r.calls);
    const dwt = toNum(r.dwt);
    const missingDwt = Number(r.missing_dwt);

    if (isVgrLocation(r.to_name)) {
      vgrCalls += calls;
      vgrMissingDwt += missingDwt;
      if (dwt !== null) vgrDwt = (vgrDwt ?? 0) + dwt;
    } else if (isSeparateGreenPort(r.to_name)) {
      greenPortExcludedCalls += calls;
    }

    const peerCode = matchDinhVuCorridorPeer(r.to_name);
    if (!peerCode) continue;
    const current = peerTotals.get(peerCode);
    if (!current) {
      peerTotals.set(peerCode, { calls, dwt, missingDwt });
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
    vgrCalls,
    vgrDwt,
    vgrMissingDwt,
    greenPortExcludedCalls,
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
