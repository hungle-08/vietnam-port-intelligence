import {
  aggregatePhpMonths,
  resolveReportYear,
  type DailyMetric,
  type MonthlyMetric,
  type MonthStatus,
} from '@/lib/php/monthly';
import {
  SGP_DIRECT_SITES,
  SGP_JV_SITES,
  type SgpDirectSiteId,
  type SgpJvCode,
} from './presentation';

export { resolveReportYear, type DailyMetric, type MonthlyMetric, type MonthStatus };

export type SgpSiteDailyMetric = {
  day: string;
  siteId: SgpDirectSiteId;
  calls: number;
  dwt: number | null;
  missingDwt: number;
};

export type SgpContributionMonth = MonthlyMetric & {
  sites: {
    id: SgpDirectSiteId;
    dwt: number | null;
    calls: number | null;
    missingDwt: number;
  }[];
};

export type SgpJvDailyRow = {
  day: string;
  code: SgpJvCode;
  calls: number;
  dwt: number | null;
  missingDwt: number;
};

export type SgpJvMonth = {
  period: string;
  month: number;
  status: MonthStatus;
  daysAvailable: number;
  daysExpected: number;
  jvs: {
    code: SgpJvCode;
    calls: number | null;
    dwt: number | null;
    missingDwt: number;
    dwtShare: number | null;
    callShare: number | null;
  }[];
};

export function aggregateSgpMonths(days: DailyMetric[], year: number, asOf: string) {
  return aggregatePhpMonths(days, year, asOf);
}

export function aggregateSgpContributions(
  days: DailyMetric[],
  siteRows: SgpSiteDailyMetric[],
  year: number,
  asOf: string,
): SgpContributionMonth[] {
  const byDaySite = new Map(siteRows.map(r => [`${r.day}:${r.siteId}`, r]));

  const perSite = SGP_DIRECT_SITES.map(site => ({
    id: site.id,
    months: aggregatePhpMonths(
      days.map(day => {
        const row = byDaySite.get(`${day.day}:${site.id}`);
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
    sites: perSite.map(site => ({
      id: site.id,
      dwt: site.months[index].dwt,
      calls: site.months[index].calls,
      missingDwt: site.months[index].missingDwt,
    })),
  }));
}

export function aggregateSgpJvMonths(
  hcmDays: DailyMetric[],
  jvRows: SgpJvDailyRow[],
  year: number,
  asOf: string,
): SgpJvMonth[] {
  const byDayJv = new Map(jvRows.map(r => [`${r.day}:${r.code}`, r]));
  const baseMonths = aggregatePhpMonths(hcmDays, year, asOf).months;

  const perJv = SGP_JV_SITES.map(jv => ({
    code: jv.code,
    months: aggregatePhpMonths(
      hcmDays.map(day => {
        const row = byDayJv.get(`${day.day}:${jv.code}`);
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

  return baseMonths.map((month, idx) => {
    const period = `${year}-${String(month.month).padStart(2, '0')}`;
    const rawJvs = perJv.map(j => ({
      code: j.code,
      calls: j.months[idx].calls,
      dwt: j.months[idx].dwt,
      missingDwt: j.months[idx].missingDwt,
    }));

    const anyMissingDwt = rawJvs.some(j => j.missingDwt > 0);
    const totalDwt = rawJvs.reduce((sum, j) => sum + (j.dwt ?? 0), 0);
    const totalCalls = rawJvs.reduce((sum, j) => sum + (j.calls ?? 0), 0);

    return {
      period,
      month: month.month,
      status: month.status,
      daysAvailable: month.daysAvailable,
      daysExpected: month.daysExpected,
      jvs: rawJvs.map(j => ({
        ...j,
        dwtShare:
          month.daysAvailable > 0 && !anyMissingDwt && totalDwt > 0 && j.dwt !== null
            ? (j.dwt / totalDwt) * 100
            : null,
        callShare:
          month.daysAvailable > 0 && totalCalls > 0 && j.calls !== null
            ? (j.calls / totalCalls) * 100
            : null,
      })),
    };
  });
}
