import {
  aggregatePhpMonths,
  resolveReportYear,
  type DailyMetric,
  type MonthlyMetric,
  type MonthStatus,
} from '@/lib/php/monthly';
import { DINH_VU_CORRIDOR_PEERS, type DinhVuPeerCode } from './presentation';

export { resolveReportYear, type DailyMetric, type MonthlyMetric, type MonthStatus };

export type DvpCorridorDailyRow = {
  day: string;
  code: DinhVuPeerCode;
  calls: number;
  dwt: number | null;
  missingDwt: number;
};

export type DvpCorridorMonth = {
  period: string;
  month: number;
  status: MonthStatus;
  daysAvailable: number;
  daysExpected: number;
  peers: {
    code: DinhVuPeerCode;
    calls: number | null;
    dwt: number | null;
    missingDwt: number;
    dwtShare: number | null;
    callShare: number | null;
  }[];
};

export function aggregateDvpMonths(days: DailyMetric[], year: number, asOf: string) {
  return aggregatePhpMonths(days, year, asOf);
}

export function aggregateDvpCorridorMonths(
  corridorDays: DailyMetric[],
  peerRows: DvpCorridorDailyRow[],
  year: number,
  asOf: string,
): DvpCorridorMonth[] {
  const byDayPeer = new Map(peerRows.map(r => [`${r.day}:${r.code}`, r]));
  const baseMonths = aggregatePhpMonths(corridorDays, year, asOf).months;

  const perPeer = DINH_VU_CORRIDOR_PEERS.map(peer => ({
    code: peer.code,
    months: aggregatePhpMonths(
      corridorDays.map(day => {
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
    const rawPeers = perPeer.map(peer => ({
      code: peer.code,
      calls: peer.months[idx].calls,
      dwt: peer.months[idx].dwt,
      missingDwt: peer.months[idx].missingDwt,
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
