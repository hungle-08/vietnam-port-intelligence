import {
  aggregatePhpMonths,
  resolveReportYear,
  type DailyMetric,
  type MonthlyMetric,
  type MonthStatus,
} from '@/lib/php/monthly';
import { CDN_BERTH_GROUPS, type CdnBerthGroupId } from './presentation';

export { resolveReportYear, type DailyMetric, type MonthlyMetric, type MonthStatus };

export type CdnBerthDailyMetric = {
  day: string;
  berthGroup: CdnBerthGroupId;
  calls: number;
  dwt: number | null;
  missingDwt: number;
};

export type CdnBerthContributionMonth = MonthlyMetric & {
  berths: {
    id: CdnBerthGroupId;
    dwt: number | null;
    calls: number | null;
    missingDwt: number;
  }[];
};

export function aggregateCdnMonths(days: DailyMetric[], year: number, asOf: string) {
  return aggregatePhpMonths(days, year, asOf);
}

export function aggregateCdnBerthContributions(
  days: DailyMetric[],
  berthRows: CdnBerthDailyMetric[],
  year: number,
  asOf: string,
): CdnBerthContributionMonth[] {
  const byDayBerth = new Map(berthRows.map(row => [`${row.day}:${row.berthGroup}`, row]));

  const perBerth = CDN_BERTH_GROUPS.map(group => ({
    id: group.id,
    months: aggregatePhpMonths(
      days.map(day => {
        const row = byDayBerth.get(`${day.day}:${group.id}`);
        return {
          day: day.day,
          available: day.available,
          calls: day.available ? (row?.calls ?? 0) : null,
          dwt: day.available ? (row ? row.dwt : 0) : null,
          missingDwt: day.available ? (row?.missingDwt ?? 0) : null,
        };
      }),
      year,
      asOf,
    ).months,
  }));

  return aggregatePhpMonths(days, year, asOf).months.map((month, index) => ({
    ...month,
    berths: perBerth.map(berth => ({
      id: berth.id,
      dwt: berth.months[index].dwt,
      calls: berth.months[index].calls,
      missingDwt: berth.months[index].missingDwt,
    })),
  }));
}
