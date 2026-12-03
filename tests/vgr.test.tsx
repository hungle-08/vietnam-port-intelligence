import { beforeEach, describe, expect, it, vi } from 'vitest';

const sqlMock = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('../src/lib/db', () => ({ getDb: () => sqlMock.fn }));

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
import {
  getVgrAdminSummary,
  getVgrDailyData,
  getVgrDataSummary,
  getVgrHistoryMonths,
  getVgrReportMetadata,
  getVgrTodayArrivals,
} from '../src/lib/vgr/queries';

beforeEach(() => {
  sqlMock.fn.mockReset();
});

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

describe('VGR whole-region Hai Phong DB queries', () => {
  it('gates getVgrDailyData strictly on TD_ShowShipPlan_Vao, folds VIP GREENPORT, excludes GREEN PORT, and handles covered zero days', async () => {
    const queries: string[] = [];
    sqlMock.fn.mockImplementation((strings: TemplateStringsArray) => {
      const q = strings.join('?');
      queries.push(q);
      if (q.includes('to_name')) {
        return Promise.resolve([
          { day: '2026-01-01', to_name: 'VIP GREEN PORT', calls: 1, dwt: 22383, missing_dwt: 0 },
          { day: '2026-01-01', to_name: 'VIP GREENPORT', calls: 1, dwt: 18000, missing_dwt: 0 },
          { day: '2026-01-01', to_name: 'GREEN PORT', calls: 2, dwt: 40000, missing_dwt: 0 },
          { day: '2026-01-01', to_name: 'DINH VU', calls: 1, dwt: 15000, missing_dwt: 0 },
        ]);
      }
      return Promise.resolve([{ day: '2026-01-01' }, { day: '2026-01-02' }]);
    });

    const result = await getVgrDailyData('2026-01-01', '2026-01-03');
    expect(queries.length).toBe(2);
    expect(queries.every(q => q.includes('TD_ShowShipPlan_Vao'))).toBe(true);
    expect(result.vgrDays).toEqual([
      { day: '2026-01-01', available: true, calls: 2, dwt: 40383, missingDwt: 0 },
      { day: '2026-01-02', available: true, calls: 0, dwt: 0, missingDwt: 0 },
    ]);
    expect(result.corridorDays).toHaveLength(2);
    expect(result.corridorDaily).toEqual([
      { day: '2026-01-01', code: 'VIP GREEN PORT', calls: 2, dwt: 40383, missingDwt: 0 },
      { day: '2026-01-01', code: 'DINH VU', calls: 1, dwt: 15000, missingDwt: 0 },
    ]);
  });

  it('gates getVgrTodayArrivals on whole-region snapshot and excludes GREEN PORT rows', async () => {
    const queries: string[] = [];
    sqlMock.fn.mockImplementationOnce((strings: TemplateStringsArray) => {
      queries.push(strings.join('?'));
      return Promise.resolve([{ available: false, observed_at: null, event_key: null }]);
    });
    expect(await getVgrTodayArrivals('2026-12-02')).toEqual({
      available: false,
      observedAt: null,
      arrivals: [],
    });
    expect(queries[0]).toContain('TD_ShowShipPlan_Vao');

    sqlMock.fn.mockResolvedValueOnce([
      {
        available: true,
        observed_at: '2026-12-02T01:05:00.000Z',
        event_key: 'e1',
        planned_time: '08:00',
        vessel_name: 'EVER CONFORM',
        to_name: 'VIP GREEN PORT',
        dwt: '22383',
        loa: '172',
        from_name: 'HON DAU',
        agent: 'EVERGREEN',
      },
      {
        available: true,
        observed_at: '2026-12-02T01:05:00.000Z',
        event_key: 'e2',
        planned_time: '09:00',
        vessel_name: 'EVER CALM',
        to_name: 'GREEN PORT',
        dwt: '22217',
        loa: '172',
        from_name: 'HON DAU',
        agent: 'EVERGREEN',
      },
    ]);
    const live = await getVgrTodayArrivals('2026-12-02');
    expect(live.available).toBe(true);
    expect(live.arrivals).toHaveLength(1);
    expect(live.arrivals[0]).toMatchObject({
      eventKey: 'e1',
      vesselName: 'EVER CONFORM',
      dwt: 22383,
    });
  });

  it('builds whole-region history, metadata, data summary, and admin summary with greenPortExcludedCalls', async () => {
    sqlMock.fn
      .mockResolvedValueOnce([
        { period: '2026-01', days: 31 },
        { period: '2026-03', days: 5 },
      ])
      .mockResolvedValueOnce([
        { period: '2026-01', to_name: 'VIP GREEN PORT', calls: 30, dwt: '660000', missing_dwt: 0 },
        { period: '2026-01', to_name: 'GREEN PORT', calls: 25, dwt: '500000', missing_dwt: 0 },
        { period: '2026-03', to_name: 'VIP GREENPORT', calls: 6, dwt: '132000', missing_dwt: 0 },
      ]);
    const history = await getVgrHistoryMonths('2026-03-05');
    expect(history).toHaveLength(3);
    expect(history[0]).toMatchObject({ period: '2026-01', status: 'complete', calls: 30, dwt: 660000 });
    expect(history[1]).toMatchObject({ period: '2026-02', status: 'missing', calls: null, dwt: null });
    expect(history[2]).toMatchObject({ period: '2026-03', status: 'current', calls: 6, dwt: 132000 });

    sqlMock.fn.mockResolvedValueOnce([
      { last_day: '2026-12-02', updated_at: '2026-12-02T07:00:00.000Z' },
    ]);
    expect(await getVgrReportMetadata(2026, '2026-12-02')).toEqual({
      lastDay: '2026-12-02',
      updatedAt: '2026-12-02T07:00:00.000Z',
    });

    sqlMock.fn.mockResolvedValueOnce([
      { to_name: 'VIP GREEN PORT', calls: 210, dwt: '4600000', last_day: '2026-12-02' },
      { to_name: 'GREEN PORT', calls: 180, dwt: '3600000', last_day: '2026-12-02' },
    ]);
    expect(await getVgrDataSummary()).toEqual({
      totalCalls: 210,
      totalDwt: 4600000,
      lastDay: '2026-12-02',
    });

    sqlMock.fn
      .mockResolvedValueOnce([{ days_with_data: 280, first_day: '2026-01-01', last_day: '2026-12-02' }])
      .mockResolvedValueOnce([
        { to_name: 'VIP GREEN PORT', calls: 210, dwt: '4600000', missing_dwt: 1 },
        { to_name: 'GREEN PORT', calls: 180, dwt: '3600000', missing_dwt: 0 },
        { to_name: 'DINH VU', calls: 300, dwt: '5100000', missing_dwt: 0 },
      ]);
    const admin = await getVgrAdminSummary();
    expect(admin.daysWithData).toBe(280);
    expect(admin.vgrCalls).toBe(210);
    expect(admin.vgrDwt).toBe(4600000);
    expect(admin.vgrMissingDwt).toBe(1);
    expect(admin.greenPortExcludedCalls).toBe(180);
    expect(admin.peerBreakdown).toHaveLength(6);
    expect(admin.peerBreakdown.find(p => p.code === 'VIP GREEN PORT')).toEqual({
      code: 'VIP GREEN PORT',
      calls: 210,
      dwt: 4600000,
      missingDwt: 1,
    });
  });
});
