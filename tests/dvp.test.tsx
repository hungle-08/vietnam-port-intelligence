import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const sqlMock = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/vi/ports/DVP',
  useParams: () => ({ locale: 'vi' }),
}));
vi.mock('../src/lib/auth/actions', () => ({ logout: async () => {} }));
vi.mock('../src/lib/db', () => ({ getDb: () => sqlMock.fn }));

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
import {
  getDvpAdminSummary,
  getDvpDailyData,
  getDvpDataSummary,
  getDvpHistoryMonths,
  getDvpReportMetadata,
  getDvpTodayArrivals,
} from '../src/lib/dvp/queries';
import { DvpReport } from '../src/components/ports/dvp-report';
import { DvpCorridorChart } from '../src/components/ports/dvp-corridor-chart';
import { DvpMonthlyChart } from '../src/components/ports/dvp-monthly-chart';
import { DvpTodayArrivals } from '../src/components/ports/dvp-today-arrivals';
import { PortDirectory } from '../src/components/home/port-directory';
import { PortDetails } from '../src/components/home/port-details';
import { DvpDataConfig } from '../src/components/admin/dvp-data-config';
import type { PortRecord } from '../src/lib/ports/types';

beforeEach(() => {
  sqlMock.fn.mockReset();
});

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

describe('DVP shared Hai Phong DB queries', () => {
  it('handles covered zero days, whole-region snapshot filtering, and diacritic peer folding in getDvpDailyData', async () => {
    const queries: string[] = [];
    sqlMock.fn.mockImplementation((strings: TemplateStringsArray) => {
      const q = strings.join('?');
      queries.push(q);
      if (q.includes('e.to_terminal')) {
        return Promise.resolve([
          { day: '2026-01-01', calls: 2, dwt: 31000, missing_dwt: 0 },
          { day: '2026-01-02', calls: 0, dwt: 0, missing_dwt: 0 },
        ]);
      }
      if (q.includes('TD_ShowShipPlan_Vao') && q.includes('to_name')) {
        return Promise.resolve([
          { day: '2026-01-01', to_name: 'DINH VU', calls: 1, dwt: 15000, missing_dwt: 0 },
          { day: '2026-01-01', to_name: 'Đình Vũ', calls: 1, dwt: 16000, missing_dwt: 0 },
          { day: '2026-01-01', to_name: 'EURO DINH VU', calls: 4, dwt: 50000, missing_dwt: 0 },
          { day: '2026-01-01', to_name: 'VIP GREEN PORT', calls: 2, dwt: null, missing_dwt: 2 },
        ]);
      }
      if (q.includes('TD_ShowShipPlan_Vao')) {
        return Promise.resolve([{ day: '2026-01-01' }]);
      }
      return Promise.resolve([]);
    });

    const result = await getDvpDailyData('2026-01-01', '2026-01-03');
    expect(result.dvpDays).toEqual([
      { day: '2026-01-01', available: true, calls: 2, dwt: 31000, missingDwt: 0 },
      { day: '2026-01-02', available: true, calls: 0, dwt: 0, missingDwt: 0 },
    ]);
    expect(result.corridorDays).toEqual([
      { day: '2026-01-01', available: true, calls: 0, dwt: 0, missingDwt: 0 },
    ]);
    expect(result.corridorDaily).toEqual([
      { day: '2026-01-01', code: 'DINH VU', calls: 2, dwt: 31000, missingDwt: 0 },
      { day: '2026-01-01', code: 'VIP GREEN PORT', calls: 2, dwt: null, missingDwt: 2 },
    ]);
    expect(queries.some(q => q.includes('TD_ShowShipPlan_Vao'))).toBe(true);
  });

  it('returns available:false when today snapshot is missing and maps vessel fields when present', async () => {
    sqlMock.fn.mockResolvedValueOnce([{ available: false, observed_at: null, event_key: null }]);
    const missing = await getDvpTodayArrivals('2026-12-02');
    expect(missing).toEqual({ available: false, observedAt: null, arrivals: [] });

    sqlMock.fn.mockResolvedValueOnce([
      {
        available: true,
        observed_at: '2026-12-02T01:05:00.000Z',
        event_key: 'evt-1',
        planned_time: '09:30',
        vessel_name: 'SITC HAI PHONG',
        dwt: '21500.5',
        loa: '172.0',
        from_name: 'HON DAU',
        agent: 'SITC VIETNAM',
      },
    ]);
    const live = await getDvpTodayArrivals('2026-12-02');
    expect(live.available).toBe(true);
    expect(live.observedAt).toBe('2026-12-02T01:05:00.000Z');
    expect(live.arrivals).toEqual([
      {
        eventKey: 'evt-1',
        plannedTime: '09:30',
        vesselName: 'SITC HAI PHONG',
        dwt: 21500.5,
        loa: 172,
        fromName: 'HON DAU',
        agent: 'SITC VIETNAM',
      },
    ]);
  });

  it('builds continuous multi-year TerminalMonth history, metadata, data summary, and 6-peer admin summary', async () => {
    sqlMock.fn
      .mockResolvedValueOnce([
        { period: '2026-01', days: 31 },
        { period: '2026-03', days: 5 },
      ])
      .mockResolvedValueOnce([
        { period: '2026-01', calls: 42, dwt: '720000', missing_dwt: 0 },
        { period: '2026-03', calls: 8, dwt: '140000', missing_dwt: 0 },
      ]);

    const history = await getDvpHistoryMonths('2026-03-05');
    expect(history).toHaveLength(3);
    expect(history[0]).toMatchObject({ period: '2026-01', status: 'complete', calls: 42, dwt: 720000 });
    expect(history[1]).toMatchObject({ period: '2026-02', status: 'missing', calls: null, dwt: null });
    expect(history[2]).toMatchObject({ period: '2026-03', status: 'current', calls: 8, dwt: 140000 });

    sqlMock.fn.mockResolvedValueOnce([
      { last_day: '2026-12-02', updated_at: '2026-12-02T07:00:00.000Z' },
    ]);
    expect(await getDvpReportMetadata(2026, '2026-12-02')).toEqual({
      lastDay: '2026-12-02',
      updatedAt: '2026-12-02T07:00:00.000Z',
    });

    sqlMock.fn.mockResolvedValueOnce([{ calls: 320, dwt: '5400000', last_day: '2026-12-02' }]);
    expect(await getDvpDataSummary()).toEqual({
      totalCalls: 320,
      totalDwt: 5400000,
      lastDay: '2026-12-02',
    });

    sqlMock.fn
      .mockResolvedValueOnce([{ days_with_data: 300, first_day: '2026-01-01', last_day: '2026-12-02' }])
      .mockResolvedValueOnce([{ calls: 320, dwt: '5400000', missing_dwt: 2 }])
      .mockResolvedValueOnce([{ regional_days: 280 }])
      .mockResolvedValueOnce([
        { to_name: 'DINH VU', calls: 300, dwt: '5100000', missing_dwt: 1 },
        { to_name: 'TAN VU', calls: 450, dwt: '8200000', missing_dwt: 0 },
      ]);
    const admin = await getDvpAdminSummary();
    expect(admin.daysWithData).toBe(300);
    expect(admin.regionalSnapshotDays).toBe(280);
    expect(admin.dvpCalls).toBe(320);
    expect(admin.dvpMissingDwt).toBe(2);
    expect(admin.peerBreakdown).toHaveLength(6);
    expect(admin.peerBreakdown[0]).toEqual({ code: 'DINH VU', calls: 300, dwt: 5100000, missingDwt: 1 });
    expect(admin.peerBreakdown[5]).toEqual({ code: 'PTSC DINH VU', calls: 0, dwt: null, missingDwt: 0 });
  });
});

describe('DVP report & corridor SSR components', () => {
  const sampleDays: DailyMetric[] = [
    { day: '2026-01-01', available: true, calls: 2, dwt: 32000, missingDwt: 0 },
    { day: '2026-02-01', available: true, calls: 1, dwt: 18000, missingDwt: 0 },
  ];
  const sampleReport = aggregateDvpMonths(sampleDays, 2026, '2026-02-15');
  const sampleCorridor = aggregateDvpCorridorMonths(
    sampleDays,
    [
      { day: '2026-01-01', code: 'DINH VU', calls: 2, dwt: 32000, missingDwt: 0 },
      { day: '2026-01-01', code: 'TAN VU', calls: 2, dwt: 48000, missingDwt: 0 },
      { day: '2026-02-01', code: 'DINH VU', calls: 1, dwt: 18000, missingDwt: 0 },
      { day: '2026-02-01', code: 'NAM DINH VU', calls: 1, dwt: null, missingDwt: 1 },
    ],
    2026,
    '2026-02-15',
  );

  it('renders DvpReport in both vi and en with hero KPIs, 2 tabs, profile/ecosystem, arrivals, and 12-month table', () => {
    for (const locale of ['vi', 'en'] as const) {
      const html = renderToStaticMarkup(
        <DvpReport
          locale={locale}
          today="2026-02-15"
          year={2026}
          currentYear={2026}
          report={sampleReport}
          corridorMonths={sampleCorridor}
          historyMonths={[
            {
              period: '2026-01',
              daysAvailable: 1,
              daysExpected: 31,
              status: 'partial',
              dwt: 32000,
              calls: 2,
              missingDwt: 0,
            },
          ]}
          metadata={{ lastDay: '2026-02-01', updatedAt: '2026-02-01T07:00:00.000Z' }}
          todayArrivals={{
            available: true,
            observedAt: '2026-02-15T01:00:00.000Z',
            arrivals: [
              {
                eventKey: 'k1',
                plannedTime: '10:00',
                vesselName: 'SITC HAI PHONG',
                dwt: 21000,
                loa: 172,
                fromName: 'HON DAU',
                agent: 'SITC',
              },
            ],
          }}
        />,
      );
      const $ = load(html);
      expect(html).toContain('HOSE');
      expect(html).toContain('DVP');
      expect($('[role="tab"]')).toHaveLength(2);
      expect($('[role="tab"]').map((_, el) => $(el).text().trim()).get()).toEqual(
        locale === 'vi'
          ? ['Cảng Đình Vũ', 'Cụm bán đảo Đình Vũ']
          : ['Dinh Vu Port', 'Dinh Vu Corridor'],
      );
      expect(html).toContain(locale === 'vi' ? '513.942 TEU' : '513,942 TEU');
      expect(html).toContain(locale === 'vi' ? '650.000 TEU' : '650,000 TEU');
      expect(html).toContain('51%');
      expect(html).toContain(locale === 'vi' ? '18,7%' : '18.7%');
      expect(html).toContain(locale === 'vi' ? '8,533%' : '8.533%');
      expect(html).toContain(locale === 'vi' ? 'Depot Minh Phương' : 'Minh Phuong');
      expect(html).toContain('SITC');
      expect(html).toContain('SITC HAI PHONG');
      expect($('.php-monthly-table tbody tr')).toHaveLength(12);
      expect($('.php-monthly-table tfoot tr')).toHaveLength(1);
    }

    const emptyHtml = renderToStaticMarkup(
      <DvpReport
        locale="vi"
        today="2026-02-15"
        year={2026}
        currentYear={2026}
        report={sampleReport}
        corridorMonths={sampleCorridor}
        historyMonths={[]}
        metadata={{ lastDay: null, updatedAt: null }}
        todayArrivals={{ available: false, observedAt: null, arrivals: [] }}
      />,
    );
    expect(emptyHtml).toContain('Chưa có dữ liệu kế hoạch tàu cho hôm nay');

    const errHtml = renderToStaticMarkup(
      <DvpReport
        locale="en"
        today="2026-02-15"
        year={2026}
        currentYear={2026}
        report={sampleReport}
        corridorMonths={sampleCorridor}
        historyMonths={[]}
        metadata={{ lastDay: null, updatedAt: null }}
        todayArrivals={{ available: false, observedAt: null, arrivals: [] }}
        todayLoadError
      />,
    );
    expect(errHtml).toContain('Could not load today’s vessel list');
  });

  it('renders DvpCorridorChart with all 6 peers, DVP badge, honest dash when DWT missing, and empty state', () => {
    for (const locale of ['vi', 'en'] as const) {
      const html = renderToStaticMarkup(
        <DvpCorridorChart locale={locale} year={2026} months={sampleCorridor} />,
      );
      const $ = load(html);
      expect($('.cai-mep-key > div')).toHaveLength(6);
      expect($('.dvp-corridor-badge').first().text()).toBe('DVP');
      expect(html).toContain('VIP Greenport');
      expect(html).toContain('PTSC Đình Vũ');
    }

    const missingDwtOnly = aggregateDvpCorridorMonths(
      [{ day: '2026-02-01', available: true, calls: 0, dwt: 0, missingDwt: 0 }],
      [
        { day: '2026-02-01', code: 'DINH VU', calls: 1, dwt: 18000, missingDwt: 0 },
        { day: '2026-02-01', code: 'NAM DINH VU', calls: 1, dwt: null, missingDwt: 1 },
      ],
      2026,
      '2026-02-15',
    );
    const missingHtml = renderToStaticMarkup(
      <DvpCorridorChart locale="vi" year={2026} months={missingDwtOnly} />,
    );
    const $m = load(missingHtml);
    expect($m('.cai-mep-bar-values strong').first().text()).toBe('—');

    const emptyCorridor = aggregateDvpCorridorMonths([], [], 2026, '2026-02-15');
    const emptyHtml = renderToStaticMarkup(
      <DvpCorridorChart locale="en" year={2026} months={emptyCorridor} />,
    );
    expect(emptyHtml).toContain('No Dinh Vu corridor data available');
  });
});

describe('DVP home directory, map details, and /admin/dvp integration', () => {
  const dvpPort: PortRecord = {
    internalCode: 'VN-DVP',
    nameVi: 'CTCP Đầu tư và Phát triển Cảng Đình Vũ',
    nameEn: 'Dinh Vu Port Investment and Development JSC',
    seaportName: 'Cảng biển Hải Phòng',
    region: 'north',
    sourceLocation: 'Hải Phòng',
    address: 'Đình Vũ, Đông Hải, Hải Phòng',
    latitude: 20.84,
    longitude: 106.76,
    coordinateAccuracy: 'approximate',
    operationalStatus: 'active',
    officialCodes: [],
    sources: { directory: null, codes: null, coordinates: null, operation: null },
    verifiedAt: null,
    website: 'https://dinhvuport.com.vn/',
    stockTicker: 'DVP',
    entityType: 'port',
    exchange: 'HOSE',
    sourceId: 'test',
    appendix: 'I',
    ordinal: 1,
    sourcePages: [1],
  };

  it('renders DVP as a live link card in PortDirectory with dvpPulse and detail link in PortDetails', () => {
    for (const locale of ['vi', 'en'] as const) {
      const html = renderToStaticMarkup(
        <PortDirectory
          ports={[dvpPort]}
          locale={locale}
          selectedId={null}
          dvpPulse={{
            todayCalls: 3,
            todayDwt: 54000,
            totalCalls: 420,
            totalDwt: 7200000,
            lastDay: '2026-12-02',
          }}
        />,
      );
      const $ = load(html);
      expect($(`a.port-card.is-live[href="/${locale}/ports/DVP"]`)).toHaveLength(1);
      expect(html).toContain('420');
      expect(html).toContain(locale === 'vi' ? 'bán đảo Đình Vũ' : 'Dinh Vu peninsula');
    }

    const detailHtml = renderToStaticMarkup(
      <PortDetails port={dvpPort} locale="vi" onClose={() => {}} />,
    );
    const $d = load(detailHtml);
    expect($d('a.port-report-link[href="/vi/ports/DVP"]')).toHaveLength(1);
  });

  it('renders DvpDataConfig with Hai Phong coverage, 6 corridor peers, and links to /admin/php and /vi/ports/DVP', () => {
    const html = renderToStaticMarkup(
      <DvpDataConfig
        config={{
          enabled: true,
          intervalDays: 1,
          runHour: 0,
          secondaryRunHour: 14,
          sourceUrl: 'https://cangvuhaiphong.gov.vn/ke-hoach-tau/',
          revision: 1,
          nextRunAt: '2026-12-03T01:00:00.000Z',
          updatedAt: '2026-12-02T01:00:00.000Z',
        }}
        lastRunAt="2026-12-02T07:00:00.000Z"
        summary={{
          daysWithData: 300,
          firstDay: '2026-01-01',
          lastDay: '2026-12-02',
          dvpCalls: 320,
          dvpDwt: 5400000,
          dvpMissingDwt: 2,
          regionalSnapshotDays: 280,
          peerBreakdown: [
            { code: 'DINH VU', calls: 300, dwt: 5100000, missingDwt: 1 },
            { code: 'TAN VU', calls: 450, dwt: 8200000, missingDwt: 0 },
            { code: 'NAM DINH VU', calls: 380, dwt: 7600000, missingDwt: 0 },
            { code: 'VIP GREEN PORT', calls: 290, dwt: 5300000, missingDwt: 0 },
            { code: 'NAM HAI DINH VU', calls: 210, dwt: 3900000, missingDwt: 0 },
            { code: 'PTSC DINH VU', calls: 150, dwt: 2400000, missingDwt: 0 },
          ],
        }}
      />,
    );
    const $ = load(html);
    expect($('a[href="/admin/php"]')).toHaveLength(1);
    expect($('a[href="/vi/ports/DVP"]')).toHaveLength(1);
    expect(html).toContain('300 ngày');
    expect(html).toContain('280 ngày');
    expect(html).toContain('VIP Greenport');
    expect(html).toContain('PTSC Đình Vũ');
  });
});

describe('DVP UI styling & accessibility regression contracts', () => {
  it('loads gmd-report.css and php-contribution-chart.css for DvpCorridorChart so leaderboard bars render visibly', () => {
    const corridorSrc = readFileSync('src/components/ports/dvp-corridor-chart.tsx', 'utf8');
    expect(corridorSrc).toContain("import './gmd-report.css'");
    expect(corridorSrc).toContain("import './php-contribution-chart.css'");
  });

  it('uses valid SVG classes, keyboard-accessible month groups, styled detail box, and dash for null-DWT months in DvpMonthlyChart', () => {
    const months = aggregateDvpMonths(
      [
        { day: '2026-01-01', available: true, calls: 2, dwt: 30000, missingDwt: 0 },
        { day: '2026-02-01', available: true, calls: 2, dwt: null, missingDwt: 2 },
      ],
      2026,
      '2026-03-10',
    ).months;

    const html = renderToStaticMarkup(<DvpMonthlyChart locale="vi" year={2026} months={months} />);
    const $ = load(html);
    expect(html).not.toContain('php-chart-unit');
    expect(html).not.toContain('php-chart-total');
    expect($('.php-chart-bar-total')).toHaveLength(1);
    expect($('g.php-chart-month[tabindex="0"][role="button"]')).toHaveLength(2);
    // Feb has daysAvailable > 0 but dwt === null -> must show '—', never '0'
    const febText = $('g.php-chart-month').eq(1).find('text.php-chart-axis').text().trim();
    expect(febText).toBe('—');

    const dvpCss = readFileSync('src/components/ports/dvp-report.css', 'utf8');
    expect(dvpCss).toContain('.php-chart-detail');
  });

  it('uses php-today-arrivals-footer & php-today-arrivals-updated and hides timestamp on unavailable/error states', () => {
    const liveHtml = renderToStaticMarkup(
      <DvpTodayArrivals
        locale="vi"
        day="2026-12-02"
        data={{ available: true, observedAt: '2026-12-02T01:05:00.000Z', arrivals: [] }}
      />,
    );
    const $live = load(liveHtml);
    expect($live('.php-today-arrivals-footer')).toHaveLength(1);
    expect($live('.php-today-arrivals-foot')).toHaveLength(0);
    expect($live('.php-today-arrivals-updated')).toHaveLength(1);

    const errHtml = renderToStaticMarkup(
      <DvpTodayArrivals
        locale="vi"
        day="2026-12-02"
        data={{ available: true, observedAt: '2026-12-02T01:05:00.000Z', arrivals: [] }}
        loadError
      />,
    );
    expect(load(errHtml)('.php-today-arrivals-updated')).toHaveLength(0);
  });

  it('defines vertical spacing and h3 typography for DvpProfile output and ecosystem cards', () => {
    const dvpCss = readFileSync('src/components/ports/dvp-report.css', 'utf8');
    expect(dvpCss).toMatch(/\.dvp-outputs-section\s*\{[^}]*margin-bottom:/);
    expect(dvpCss).toMatch(/\.dvp-ecosystem-section\s*\{[^}]*margin-bottom:/);
    expect(dvpCss).toMatch(/\.dvp-outputs-section h3,\s*\.dvp-ecosystem-section h3\s*\{/);
  });
});
