import {
  aggregatePhpMonths,
  resolveReportYear,
  type DailyMetric,
  type MonthStatus,
  type MonthlyMetric,
} from '@/lib/php/monthly';
import type { PdnGoDauTerminal } from './presentation';

export { resolveReportYear, type DailyMetric, type MonthStatus, type MonthlyMetric };

export type PdnZoneDailyRow = {
  day: string;
  code: PdnGoDauTerminal;
  calls: number;
  dwt: number | null;
  missingDwt: number;
};

export type PdnMonthlyCargoRow = {
  period: string; // YYYY-MM
  tonnes: number;
  goDauBTonnes: number;
  goDauATonnes: number;
};

export type PdnZoneMonthSlice = {
  calls: number;
  dwt: number | null;
  missingDwt: number;
  dwtShare: number | null;
  callShare: number | null;
};

export type PdnClusterMonth = {
  month: number;
  period: string;
  daysAvailable: number;
  daysExpected: number;
  status: MonthStatus;
  totalCalls: number;
  totalDwt: number | null;
  missingDwt: number;
  declaredTonnes: number;
  goDauBTonnes: number;
  goDauATonnes: number;
  goDauB: PdnZoneMonthSlice;
  goDauA: PdnZoneMonthSlice;
};

export function aggregatePdnMonths(days: DailyMetric[], year: number, today: string) {
  return aggregatePhpMonths(days, year, today);
}

export function aggregatePdnClusterMonths(
  coveredDays: DailyMetric[],
  zoneRows: PdnZoneDailyRow[],
  cargoMonthly: PdnMonthlyCargoRow[],
  year: number,
  today: string,
): PdnClusterMonth[] {
  const base = aggregatePhpMonths(coveredDays, year, today);
  const cargoByPeriod = new Map<string, PdnMonthlyCargoRow>();
  for (const row of cargoMonthly) {
    cargoByPeriod.set(row.period, row);
  }

  type Bucket = { calls: number; dwt: number; hasDwt: boolean; missingDwt: number };
  const makeBucket = (): Bucket => ({ calls: 0, dwt: 0, hasDwt: false, missingDwt: 0 });
  const zoneByPeriod = new Map<string, Record<PdnGoDauTerminal, Bucket>>();

  for (const row of zoneRows) {
    const period = row.day.slice(0, 7);
    if (!period.startsWith(`${year}-`)) continue;
    let map = zoneByPeriod.get(period);
    if (!map) {
      map = { PDN_GO_DAU_B: makeBucket(), PDN_GO_DAU_A: makeBucket() };
      zoneByPeriod.set(period, map);
    }
    const b = map[row.code];
    b.calls += row.calls;
    b.missingDwt += row.missingDwt;
    if (row.dwt !== null) {
      b.dwt += row.dwt;
      b.hasDwt = true;
    }
  }

  return base.months.map(m => {
    const period = `${year}-${String(m.month).padStart(2, '0')}`;
    const map = zoneByPeriod.get(period);
    const rawB = map?.PDN_GO_DAU_B ?? makeBucket();
    const rawA = map?.PDN_GO_DAU_A ?? makeBucket();
    const bDwt = rawB.calls === 0 ? 0 : rawB.hasDwt ? rawB.dwt : null;
    const aDwt = rawA.calls === 0 ? 0 : rawA.hasDwt ? rawA.dwt : null;
    const totalCalls = rawB.calls + rawA.calls;
    const knownDwtTotal =
      rawB.hasDwt || rawA.hasDwt ? (rawB.hasDwt ? rawB.dwt : 0) + (rawA.hasDwt ? rawA.dwt : 0) : null;
    const totalDwt = totalCalls === 0 ? (m.daysAvailable > 0 ? 0 : null) : knownDwtTotal;
    const dwtShareAllowed = totalDwt !== null && totalDwt > 0 && rawB.missingDwt === 0 && rawA.missingDwt === 0;
    const cargo = cargoByPeriod.get(period);

    const toSlice = (raw: Bucket, dwt: number | null): PdnZoneMonthSlice => ({
      calls: raw.calls,
      dwt: m.daysAvailable > 0 ? dwt : null,
      missingDwt: raw.missingDwt,
      dwtShare: dwtShareAllowed && dwt !== null ? (dwt / totalDwt) * 100 : null,
      callShare: totalCalls > 0 ? (raw.calls / totalCalls) * 100 : null,
    });

    return {
      month: m.month,
      period,
      daysAvailable: m.daysAvailable,
      daysExpected: m.daysExpected,
      status: m.status,
      totalCalls,
      totalDwt: m.daysAvailable > 0 ? totalDwt : null,
      missingDwt: rawB.missingDwt + rawA.missingDwt,
      declaredTonnes: cargo?.tonnes ?? 0,
      goDauBTonnes: cargo?.goDauBTonnes ?? 0,
      goDauATonnes: cargo?.goDauATonnes ?? 0,
      goDauB: toSlice(rawB, bDwt),
      goDauA: toSlice(rawA, aDwt),
    };
  });
}
