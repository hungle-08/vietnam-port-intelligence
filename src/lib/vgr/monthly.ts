import {
  aggregatePhpMonths,
  resolveReportYear,
  type DailyMetric,
  type MonthlyMetric,
  type MonthStatus,
} from '@/lib/php/monthly';
import {
  aggregateDvpCorridorMonths,
  type DvpCorridorDailyRow,
  type DvpCorridorMonth,
} from '@/lib/dvp/monthly';

export {
  resolveReportYear,
  type DailyMetric,
  type MonthlyMetric,
  type MonthStatus,
  type DvpCorridorDailyRow as VgrCorridorDailyRow,
  type DvpCorridorMonth as VgrCorridorMonth,
};

export function aggregateVgrMonths(days: DailyMetric[], year: number, asOf: string) {
  return aggregatePhpMonths(days, year, asOf);
}

export function aggregateVgrCorridorMonths(
  corridorDays: DailyMetric[],
  peerRows: DvpCorridorDailyRow[],
  year: number,
  asOf: string,
): DvpCorridorMonth[] {
  return aggregateDvpCorridorMonths(corridorDays, peerRows, year, asOf);
}
