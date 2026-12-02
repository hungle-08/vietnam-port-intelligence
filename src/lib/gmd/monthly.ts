import {
  aggregatePhpMonths,
  resolveReportYear,
  type DailyMetric,
  type MonthlyMetric,
  type MonthStatus,
} from '@/lib/php/monthly';
import {
  CAI_MEP_PEERS,
  GMD_SITES,
  type CaiMepPeerCode,
  type GmdSiteId,
} from './presentation';

export { resolveReportYear, type DailyMetric, type MonthlyMetric, type MonthStatus };

export type GmdSiteDailyMetric = {
  day: string;
  siteId: GmdSiteId;
  calls: number;
  dwt: number | null;
  missingDwt: number;
};

export type GmdContributionMonth = MonthlyMetric & {
  sites: {
    id: GmdSiteId;
    dwt: number | null;
    calls: number | null;
    missingDwt: number;
  }[];
};

export type CaiMepDailyRow = {
  day: string;
  terminalCode: CaiMepPeerCode;
  calls: number;
  dwt: number | null;
  missingDwt: number;
};

export type CaiMepMonth = {
  period: string;
  month: number;
  status: MonthStatus;
  daysAvailable: number;
  daysExpected: number;
  peers: {
    code: CaiMepPeerCode;
    calls: number | null;
    dwt: number | null;
    missingDwt: number;
    dwtShare: number | null;
    callShare: number | null;
  }[];
};

export function aggregateGmdMonths(days: DailyMetric[], year: number, asOf: string) {
  return aggregatePhpMonths(days, year, asOf);
}

export function aggregateGmdContributions(
  days: DailyMetric[],
  siteRows: GmdSiteDailyMetric[],
  year: number,
  asOf: string,
): GmdContributionMonth[] {
  const byDaySite = new Map(siteRows.map(r => [`${r.day}:${r.siteId}`, r]));

  const perSite = GMD_SITES.map(site => ({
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

export function aggregateCaiMepMonths(
  hcmDays: DailyMetric[],
  peerRows: CaiMepDailyRow[],
  year: number,
  asOf: string,
): CaiMepMonth[] {
  const byDayPeer = new Map(peerRows.map(r => [`${r.day}:${r.terminalCode}`, r]));
  const baseMonths = aggregatePhpMonths(hcmDays, year, asOf).months;

  const perPeer = CAI_MEP_PEERS.map(peer => ({
    code: peer.code,
    months: aggregatePhpMonths(
      hcmDays.map(day => {
        const row = byDayPeer.get(`${day.day}:${peer.code}`);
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
    const rawPeers = perPeer.map(p => ({
      code: p.code,
      calls: p.months[idx].calls,
      dwt: p.months[idx].dwt,
      missingDwt: p.months[idx].missingDwt,
    }));

    const anyMissingDwt = rawPeers.some(p => p.missingDwt > 0);
    const totalDwt = rawPeers.reduce((sum, p) => sum + (p.dwt ?? 0), 0);
    const totalCalls = rawPeers.reduce((sum, p) => sum + (p.calls ?? 0), 0);

    return {
      period,
      month: month.month,
      status: month.status,
      daysAvailable: month.daysAvailable,
      daysExpected: month.daysExpected,
      peers: rawPeers.map(p => ({
        ...p,
        dwtShare:
          month.daysAvailable > 0 && !anyMissingDwt && totalDwt > 0 && p.dwt !== null
            ? (p.dwt / totalDwt) * 100
            : null,
        callShare:
          month.daysAvailable > 0 && totalCalls > 0 && p.calls !== null
            ? (p.calls / totalCalls) * 100
            : null,
      })),
    };
  });
}
