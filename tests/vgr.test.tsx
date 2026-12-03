import { describe, expect, it } from 'vitest';
import { matchDinhVuCorridorPeer } from '../src/lib/dvp/presentation';
import {
  isSeparateGreenPort,
  isVgrLocation,
  VGR_TABS,
} from '../src/lib/vgr/presentation';
import {
  VGR_PORT_PROFILE,
  VGR_VSC_SCOPE_CLARIFICATION,
} from '../src/lib/vgr/profile';
import { vgrMessages } from '../src/lib/vgr/messages';
import {
  aggregateVgrCorridorMonths,
  aggregateVgrMonths,
  type DailyMetric,
  type VgrCorridorDailyRow,
} from '../src/lib/vgr/monthly';

describe('VGR domain presentation & profile', () => {
  it('strictly isolates VIP GREEN PORT / VIP GREENPORT from GREEN PORT and other Hai Phong terminals', () => {
    expect(VGR_TABS.map(t => t.id)).toEqual(['vgr-overview', 'vgr-corridor']);

    for (const valid of ['VIP GREEN PORT', 'VIP GREENPORT', '  vip  green port ', 'Vip GreenPort']) {
      expect(isVgrLocation(valid)).toBe(true);
      expect(isSeparateGreenPort(valid)).toBe(false);
    }

    for (const greenOnly of ['GREEN PORT', 'GREENPORT', '  green  port ']) {
      expect(isVgrLocation(greenOnly)).toBe(false);
      expect(isSeparateGreenPort(greenOnly)).toBe(true);
    }

    for (const other of ['NAM HAI DINH VU', 'NAM DINH VU', 'DINH VU', 'TAN VU', '', null, undefined]) {
      expect(isVgrLocation(other)).toBe(false);
      expect(isSeparateGreenPort(other)).toBe(false);
    }

    expect(matchDinhVuCorridorPeer('VIP GREENPORT')).toBe('VIP GREEN PORT');
    expect(matchDinhVuCorridorPeer('GREEN PORT')).toBeNull();
  });

  it('keeps VGR shareholders summing to 100, uses vgr-aerial photo, and separates 2025 actual vs 2026 plan', () => {
    const totalPct = VGR_PORT_PROFILE.owners.reduce((s, o) => s + o.percent, 0);
    expect(totalPct).toBeCloseTo(100, 3);
    expect(VGR_PORT_PROFILE.owners[0].percent).toBe(54.35);
    expect(VGR_PORT_PROFILE.owners[1].percent).toBe(21.74);
    expect(VGR_PORT_PROFILE.photo).toBe('/images/ports/vgr-aerial.jpg');

    expect(VGR_PORT_PROFILE.financials).toHaveLength(2);
    expect(VGR_PORT_PROFILE.financials[0]).toMatchObject({ kind: 'actual' });
    expect(VGR_PORT_PROFILE.financials[0].revenue.vi).toContain('1.153 tỷ');
    expect(VGR_PORT_PROFILE.financials[1]).toMatchObject({ kind: 'target' });
    expect(VGR_PORT_PROFILE.financials[1].revenue.vi).toContain('1.021,6 tỷ');

    expect(VGR_VSC_SCOPE_CLARIFICATION.excludedTerminals).toHaveLength(2);
    expect(vgrMessages('vi').title).toContain('Cảng Xanh VIP');
    expect(vgrMessages('en').title).toContain('VIP Greenport');
  });
});

describe('VGR monthly & corridor aggregation', () => {
  it('computes monthly VGR totals and 6-peer Dinh Vu corridor shares accurately', () => {
    const days: DailyMetric[] = [
      { day: '2026-01-01', available: true, calls: 2, dwt: 44000, missingDwt: 0 },
      { day: '2026-01-02', available: true, calls: 0, dwt: 0, missingDwt: 0 },
    ];
    const report = aggregateVgrMonths(days, 2026, '2026-02-10');
    expect(report.totalCalls).toBe(2);
    expect(report.totalDwt).toBe(44000);
    expect(report.months[0]).toMatchObject({ month: 1, calls: 2, dwt: 44000, daysAvailable: 2 });
    expect(report.months[1]).toMatchObject({ month: 2, calls: null, dwt: null, status: 'collecting' });

    const peerRows: VgrCorridorDailyRow[] = [
      { day: '2026-01-01', code: 'VIP GREEN PORT', calls: 2, dwt: 44000, missingDwt: 0 },
      { day: '2026-01-01', code: 'DINH VU', calls: 2, dwt: 56000, missingDwt: 0 },
    ];
    const corridor = aggregateVgrCorridorMonths(days, peerRows, 2026, '2026-02-10');
    const janVgr = corridor[0].peers.find(p => p.code === 'VIP GREEN PORT')!;
    expect(janVgr.dwtShare).toBeCloseTo(44, 5);
    expect(janVgr.callShare).toBeCloseTo(50, 5);
  });
});
