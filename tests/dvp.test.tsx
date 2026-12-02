import { describe, expect, it } from 'vitest';
import {
  DINH_VU_CORRIDOR_PEERS,
  DVP_TABS,
  matchDinhVuCorridorPeer,
} from '../src/lib/dvp/presentation';
import { DVP_ECOSYSTEM_ASSETS, DVP_PORT_PROFILE } from '../src/lib/dvp/profile';
import { dvpMessages } from '../src/lib/dvp/messages';
import {
  aggregateDvpCorridorMonths,
  aggregateDvpMonths,
  type DailyMetric,
  type DvpCorridorDailyRow,
} from '../src/lib/dvp/monthly';

describe('DVP domain presentation & profile', () => {
  it('matches all 6 canonical Dinh Vu corridor peers including diacritics and whitespace while rejecting non-peers', () => {
    expect(DINH_VU_CORRIDOR_PEERS).toHaveLength(6);
    expect(DINH_VU_CORRIDOR_PEERS.filter(p => p.isDvp).map(p => p.code)).toEqual(['DINH VU']);
    expect(DVP_TABS.map(t => t.id)).toEqual(['dvp-overview', 'dvp-corridor']);

    expect(matchDinhVuCorridorPeer('DINH VU')).toBe('DINH VU');
    expect(matchDinhVuCorridorPeer('Đình Vũ')).toBe('DINH VU');
    expect(matchDinhVuCorridorPeer('TAN VU')).toBe('TAN VU');
    expect(matchDinhVuCorridorPeer('NAM DINH VU')).toBe('NAM DINH VU');
    expect(matchDinhVuCorridorPeer('  VIP  Green Port ')).toBe('VIP GREEN PORT');
    expect(matchDinhVuCorridorPeer('Nam Hải Đình Vũ')).toBe('NAM HAI DINH VU');
    expect(matchDinhVuCorridorPeer('PTSC DINH VU')).toBe('PTSC DINH VU');

    for (const rejected of ['EURO DINH VU', 'NAM HAI', 'HICT', 'CHUA VE', '', null, undefined]) {
      expect(matchDinhVuCorridorPeer(rejected)).toBeNull();
    }
  });

  it('keeps DVP shareholder percentages summing to 100, separates 2025 actual from 2026 plan, and models 2 ecosystem assets', () => {
    const totalPct = DVP_PORT_PROFILE.owners.reduce((sum, o) => sum + o.percent, 0);
    expect(totalPct).toBeCloseTo(100, 3);
    expect(DVP_PORT_PROFILE.owners[0].percent).toBe(51);

    expect(DVP_PORT_PROFILE.outputs).toHaveLength(2);
    expect(DVP_PORT_PROFILE.outputs[0]).toMatchObject({ kind: 'actual' });
    expect(DVP_PORT_PROFILE.outputs[0].value.vi).toContain('513.942 TEU');
    expect(DVP_PORT_PROFILE.outputs[1]).toMatchObject({ kind: 'target' });
    expect(DVP_PORT_PROFILE.outputs[1].value.vi).toContain('650.000 TEU');

    expect(DVP_ECOSYSTEM_ASSETS).toHaveLength(2);
    expect(DVP_ECOSYSTEM_ASSETS[0].ownershipPercent).toBe(100);
    expect(DVP_ECOSYSTEM_ASSETS[1].ownershipPercent).toBe(51);
    expect(dvpMessages('vi').title).toContain('Đình Vũ');
    expect(dvpMessages('en').title).toContain('Dinh Vu');
  });
});

describe('DVP monthly & Dinh Vu corridor aggregation', () => {
  it('distinguishes covered zero-arrival days from missing days and computes annual totals', () => {
    const days: DailyMetric[] = [
      { day: '2026-01-01', available: true, calls: 2, dwt: 30000, missingDwt: 0 },
      { day: '2026-01-02', available: true, calls: 0, dwt: 0, missingDwt: 0 },
      { day: '2026-02-01', available: true, calls: 0, dwt: 0, missingDwt: 0 },
      { day: '2026-04-01', available: true, calls: 1, dwt: 18500, missingDwt: 0 },
    ];
    const report = aggregateDvpMonths(days, 2026, '2026-04-10');
    expect(report.totalCalls).toBe(3);
    expect(report.totalDwt).toBe(48500);
    expect(report.months[0]).toMatchObject({ month: 1, calls: 2, dwt: 30000, status: 'incomplete' });
    expect(report.months[1]).toMatchObject({ month: 2, calls: 0, dwt: 0, daysAvailable: 1 });
    expect(report.months[2]).toMatchObject({ month: 3, calls: null, dwt: null, status: 'no-data' });
    expect(report.months[3]).toMatchObject({ month: 4, calls: 1, dwt: 18500, status: 'collecting' });
    expect(report.months[4]).toMatchObject({ month: 5, calls: null, dwt: null, status: 'future' });
  });

  it('computes 100% corridor shares and hides dwtShare when any peer has missingDwt while keeping callShare', () => {
    const corridorDays: DailyMetric[] = [
      { day: '2026-01-01', available: true, calls: 0, dwt: 0, missingDwt: 0 },
      { day: '2026-02-01', available: true, calls: 0, dwt: 0, missingDwt: 0 },
    ];
    const peerRows: DvpCorridorDailyRow[] = [
      { day: '2026-01-01', code: 'DINH VU', calls: 2, dwt: 40000, missingDwt: 0 },
      { day: '2026-01-01', code: 'TAN VU', calls: 3, dwt: 60000, missingDwt: 0 },
      { day: '2026-02-01', code: 'DINH VU', calls: 1, dwt: 20000, missingDwt: 0 },
      { day: '2026-02-01', code: 'NAM DINH VU', calls: 3, dwt: 50000, missingDwt: 1 },
    ];

    const months = aggregateDvpCorridorMonths(corridorDays, peerRows, 2026, '2026-03-15');
    const jan = months[0];
    const janDvp = jan.peers.find(p => p.code === 'DINH VU')!;
    const janTv = jan.peers.find(p => p.code === 'TAN VU')!;
    expect(janDvp.dwtShare).toBeCloseTo(40, 5);
    expect(janTv.dwtShare).toBeCloseTo(60, 5);
    expect(janDvp.callShare).toBeCloseTo(40, 5);
    expect(jan.peers.reduce((s, p) => s + (p.dwtShare ?? 0), 0)).toBeCloseTo(100, 5);

    const feb = months[1];
    expect(feb.peers.every(p => p.dwtShare === null)).toBe(true);
    expect(feb.peers.find(p => p.code === 'DINH VU')!.callShare).toBeCloseTo(25, 5);
    expect(feb.peers.find(p => p.code === 'NAM DINH VU')!.callShare).toBeCloseTo(75, 5);

    const mar = months[2];
    expect(mar.daysAvailable).toBe(0);
    expect(mar.peers.every(p => p.dwtShare === null && p.callShare === null)).toBe(true);
  });
});
