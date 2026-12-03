import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const sqlMock = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/vi/ports/VGR',
  useParams: () => ({ locale: 'vi' }),
}));
vi.mock('../src/lib/auth/actions', () => ({ logout: async () => {} }));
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
import { DinhVuCorridorChart } from '../src/components/ports/dinh-vu-corridor-chart';
import { VgrReport } from '../src/components/ports/vgr-report';
import { VgrMonthlyChart } from '../src/components/ports/vgr-monthly-chart';
import { VgrTodayArrivals } from '../src/components/ports/vgr-today-arrivals';
import { PortDirectory } from '../src/components/home/port-directory';
import { PortDetails } from '../src/components/home/port-details';
import { VgrDataConfig } from '../src/components/admin/vgr-data-config';
import type { PortRecord } from '../src/lib/ports/types';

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
          { day: '2026-01-03', to_name: 'VIP GREEN PORT', calls: 1, dwt: null, missing_dwt: 1 },
        ]);
      }
      return Promise.resolve([{ day: '2026-01-01' }, { day: '2026-01-02' }, { day: '2026-01-03' }]);
    });

    const result = await getVgrDailyData('2026-01-01', '2026-01-03');
    expect(queries.length).toBe(2);
    expect(queries.every(q => q.includes('TD_ShowShipPlan_Vao'))).toBe(true);
    expect(result.vgrDays).toEqual([
      { day: '2026-01-01', available: true, calls: 2, dwt: 40383, missingDwt: 0 },
      { day: '2026-01-02', available: true, calls: 0, dwt: 0, missingDwt: 0 },
      { day: '2026-01-03', available: true, calls: 1, dwt: null, missingDwt: 1 },
    ]);
    expect(result.corridorDays).toHaveLength(3);
    expect(result.corridorDaily).toEqual([
      { day: '2026-01-01', code: 'VIP GREEN PORT', calls: 2, dwt: 40383, missingDwt: 0 },
      { day: '2026-01-01', code: 'DINH VU', calls: 1, dwt: 15000, missingDwt: 0 },
      { day: '2026-01-03', code: 'VIP GREEN PORT', calls: 1, dwt: null, missingDwt: 1 },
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

  it('builds whole-region history, metadata, data summary, and admin summary with greenPortExcludedCalls and SQL gating', async () => {
    const capturedQueries: { sql: string; params: unknown[] }[] = [];
    const responses: unknown[][] = [
      [
        { period: '2026-01', days: 31 },
        { period: '2026-03', days: 5 },
      ],
      [
        { period: '2026-01', to_name: 'VIP GREEN PORT', calls: 30, dwt: '660000', missing_dwt: 0 },
        { period: '2026-01', to_name: 'GREEN PORT', calls: 25, dwt: '500000', missing_dwt: 0 },
        { period: '2026-03', to_name: 'VIP GREENPORT', calls: 6, dwt: '132000', missing_dwt: 0 },
      ],
      [{ last_day: '2026-12-02', updated_at: '2026-12-02T07:00:00.000Z' }],
      [
        { to_name: 'VIP GREEN PORT', calls: 210, dwt: '4600000', last_day: '2026-12-02' },
        { to_name: 'GREEN PORT', calls: 180, dwt: '3600000', last_day: '2026-12-02' },
      ],
      [{ days_with_data: 280, first_day: '2026-01-01', last_day: '2026-12-02' }],
      [
        { to_name: 'VIP GREEN PORT', calls: 210, dwt: '4600000', missing_dwt: 1 },
        { to_name: 'GREEN PORT', calls: 180, dwt: '3600000', missing_dwt: 0 },
        { to_name: 'DINH VU', calls: 300, dwt: '5100000', missing_dwt: 0 },
      ],
    ];
    sqlMock.fn.mockImplementation((strings: TemplateStringsArray, ...params: unknown[]) => {
      capturedQueries.push({ sql: strings.join('?'), params });
      return Promise.resolve(responses.shift() ?? []);
    });

    const history = await getVgrHistoryMonths('2026-03-05');
    expect(history).toHaveLength(3);
    expect(history[0]).toMatchObject({ period: '2026-01', status: 'complete', calls: 30, dwt: 660000 });
    expect(history[1]).toMatchObject({ period: '2026-02', status: 'missing', calls: null, dwt: null });
    expect(history[2]).toMatchObject({ period: '2026-03', status: 'current', calls: 6, dwt: 132000 });

    expect(await getVgrReportMetadata(2026, '2026-12-02')).toEqual({
      lastDay: '2026-12-02',
      updatedAt: '2026-12-02T07:00:00.000Z',
    });

    expect(await getVgrDataSummary()).toEqual({
      totalCalls: 210,
      totalDwt: 4600000,
      lastDay: '2026-12-02',
    });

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

    expect(capturedQueries).toHaveLength(6);
    for (const q of capturedQueries) {
      expect(q.sql).toContain('TD_ShowShipPlan_Vao');
      expect(q.params).toContain('haiphong-maritime-authority');
    }
  });
});

describe('VGR report, shared DinhVuCorridorChart, and UI regression contracts', () => {
  const sampleDays: DailyMetric[] = [
    { day: '2026-01-01', available: true, calls: 2, dwt: 44000, missingDwt: 0 },
    { day: '2026-02-01', available: true, calls: 1, dwt: 22000, missingDwt: 0 },
  ];
  const sampleReport = aggregateVgrMonths(sampleDays, 2026, '2026-02-15');
  const sampleCorridor = aggregateVgrCorridorMonths(
    sampleDays,
    [
      { day: '2026-01-01', code: 'VIP GREEN PORT', calls: 2, dwt: 44000, missingDwt: 0 },
      { day: '2026-01-01', code: 'DINH VU', calls: 2, dwt: 36000, missingDwt: 0 },
      { day: '2026-02-01', code: 'VIP GREEN PORT', calls: 1, dwt: 22000, missingDwt: 0 },
      { day: '2026-02-01', code: 'NAM DINH VU', calls: 1, dwt: null, missingDwt: 1 },
    ],
    2026,
    '2026-02-15',
  );

  it('renders VgrReport in vi and en with hero, 2 tabs, specs, financials, shareholders, VSC scope separation, arrivals, and 12-month table', () => {
    for (const locale of ['vi', 'en'] as const) {
      const html = renderToStaticMarkup(
        <VgrReport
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
              dwt: 44000,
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
                eventKey: 'v1',
                plannedTime: '08:30',
                vesselName: 'EVER CONFORM',
                dwt: 22383,
                loa: 172,
                fromName: 'HON DAU',
                agent: 'EVERGREEN',
              },
            ],
          }}
        />,
      );
      const $ = load(html);
      expect(html).toContain('VGR');
      expect(html).toContain('UPCOM');
      expect($('[role="tab"]')).toHaveLength(2);
      expect($('[role="tab"]').map((_, el) => $(el).text().trim()).get()).toEqual(
        locale === 'vi'
          ? ['Cảng Xanh VIP', 'Cụm bán đảo Đình Vũ']
          : ['VIP Greenport', 'Dinh Vu Corridor'],
      );
      expect(html).toContain('400 m');
      expect(html).toContain(locale === 'vi' ? '42.000 DWT' : '42,000 DWT');
      expect(html).toContain(locale === 'vi' ? '12.000 TEU' : '12,000 TEU');
      expect(html).toContain(locale === 'vi' ? '1.153 tỷ' : '1,153B');
      expect(html).toContain(locale === 'vi' ? '1.021,6 tỷ' : '1,021.6B');
      expect(html).toContain(
        locale === 'vi' ? 'Thực hiện cả năm 2025' : 'Full year 2025 actual',
      );
      expect(html).toContain(
        locale === 'vi' ? 'Kế hoạch ĐHĐCĐ năm 2026' : 'Full year 2026 AGM plan',
      );
      expect($('.vgr-financial-card').first().text()).toContain(
        locale === 'vi' ? 'Doanh thu' : 'Revenue',
      );
      expect(html).toContain(locale === 'vi' ? '54,35%' : '54.35%');
      expect(html).toContain(locale === 'vi' ? '21,74%' : '21.74%');
      expect(html).toContain(locale === 'vi' ? '13,7%' : '13.7%');
      expect(html).toContain('GREEN PORT');
      expect(html).toContain('EVER CONFORM');
      expect($('.php-monthly-table tbody tr')).toHaveLength(12);
      expect($('.php-monthly-table tfoot tr')).toHaveLength(1);
    }

    const emptyHtml = renderToStaticMarkup(
      <VgrReport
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
      <VgrReport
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

    const loadErrHtml = renderToStaticMarkup(
      <VgrReport
        locale="vi"
        today="2026-02-15"
        year={2026}
        currentYear={2026}
        report={sampleReport}
        corridorMonths={sampleCorridor}
        historyMonths={[]}
        metadata={{ lastDay: null, updatedAt: null }}
        todayArrivals={{ available: false, observedAt: null, arrivals: [] }}
        loadError
      />,
    );
    const $err = load(loadErrHtml);
    expect($err('.php-report-error[role="alert"]')).toHaveLength(1);

    const corridorErrHtml = renderToStaticMarkup(
      <DinhVuCorridorChart
        locale="en"
        year={2026}
        months={sampleCorridor}
        highlightPeer="VIP GREEN PORT"
        loadError
      />,
    );
    expect(load(corridorErrHtml)('[role="alert"]')).toHaveLength(1);
  });

  it('renders shared DinhVuCorridorChart highlighting VGR with VGR badge and dash on missing DWT', () => {
    const html = renderToStaticMarkup(
      <DinhVuCorridorChart
        locale="vi"
        year={2026}
        months={sampleCorridor}
        highlightPeer="VIP GREEN PORT"
      />,
    );
    const $ = load(html);
    expect($('.cai-mep-key > div')).toHaveLength(6);
    expect($('.dvp-corridor-badge').first().text()).toBe('VGR');
    expect($('.cai-mep-bar-row.is-highlighted')).toHaveLength(1);

    const missingOnly = aggregateVgrCorridorMonths(
      [{ day: '2026-02-01', available: true, calls: 0, dwt: 0, missingDwt: 0 }],
      [
        { day: '2026-02-01', code: 'VIP GREEN PORT', calls: 1, dwt: 22000, missingDwt: 0 },
        { day: '2026-02-01', code: 'NAM DINH VU', calls: 1, dwt: null, missingDwt: 1 },
      ],
      2026,
      '2026-02-15',
    );
    const missingHtml = renderToStaticMarkup(
      <DinhVuCorridorChart
        locale="en"
        year={2026}
        months={missingOnly}
        highlightPeer="VIP GREEN PORT"
      />,
    );
    expect(load(missingHtml)('.cai-mep-bar-values strong').first().text()).toBe('—');
  });

  it('satisfies UI CSS & accessibility regression contracts across corridor chart, monthly chart, arrivals footer, and profile CSS', () => {
    const corridorSrc = readFileSync('src/components/ports/dinh-vu-corridor-chart.tsx', 'utf8');
    expect(corridorSrc).toContain("import './lach-huyen-chart.css'");
    expect(corridorSrc).toContain("import './php-contribution-chart.css'");
    expect(corridorSrc).toContain("import './gmd-report.css'");
    expect(corridorSrc).toContain("import './dvp-report.css'");

    const months = aggregateVgrMonths(
      [
        { day: '2026-01-01', available: true, calls: 2, dwt: 44000, missingDwt: 0 },
        { day: '2026-02-01', available: true, calls: 1, dwt: null, missingDwt: 1 },
      ],
      2026,
      '2026-03-10',
    ).months;
    const chartHtml = renderToStaticMarkup(<VgrMonthlyChart locale="vi" year={2026} months={months} />);
    const $c = load(chartHtml);
    expect(chartHtml).not.toContain('php-chart-unit');
    expect(chartHtml).not.toContain('php-chart-total');
    expect($c('.php-chart-bar-total')).toHaveLength(1);
    expect($c('g.php-chart-month[tabindex="0"][role="button"]')).toHaveLength(2);
    expect($c('g.php-chart-month').eq(1).find('text.php-chart-axis').text().trim()).toBe('—');

    const liveArr = renderToStaticMarkup(
      <VgrTodayArrivals
        locale="vi"
        day="2026-12-02"
        data={{ available: true, observedAt: '2026-12-02T01:05:00.000Z', arrivals: [] }}
      />,
    );
    expect(load(liveArr)('.php-today-arrivals-footer')).toHaveLength(1);
    expect(load(liveArr)('.php-today-arrivals-updated')).toHaveLength(1);

    const errArr = renderToStaticMarkup(
      <VgrTodayArrivals
        locale="vi"
        day="2026-12-02"
        data={{ available: true, observedAt: '2026-12-02T01:05:00.000Z', arrivals: [] }}
        loadError
      />,
    );
    expect(load(errArr)('.php-today-arrivals-updated')).toHaveLength(0);

    const vgrCss = readFileSync('src/components/ports/vgr-report.css', 'utf8');
    expect(vgrCss).toContain('.php-chart-detail');
    expect(vgrCss).toContain('.vgr-financial-kind');
    expect(vgrCss).toContain('.vgr-financial-period');
    expect(vgrCss).toMatch(/\.vgr-financials-section\s*\{[^}]*margin-bottom:/);
    expect(vgrCss).toMatch(/\.vgr-scope-section\s*\{[^}]*margin-bottom:/);
    expect(vgrCss).toMatch(/\.vgr-financials-section h3,\s*\.vgr-scope-section h3\s*\{/);

    const vgrReportSrc = readFileSync('src/components/ports/vgr-report.tsx', 'utf8');
    expect(vgrReportSrc).toContain('preload');
    expect(vgrReportSrc).not.toMatch(/\bpriority\b/);
  });
});

describe('VGR Home directory, Map details, and Admin monitoring integration', () => {
  const vgrPort: PortRecord = {
    internalCode: 'VGR',
    nameVi: 'Cảng Xanh VIP',
    nameEn: 'VIP Greenport',
    seaportName: 'Cảng biển Hải Phòng',
    region: 'north',
    sourceLocation: 'Hải Phòng',
    address: 'Khu kinh tế Đình Vũ - Cát Hải, Đông Hải, Hải Phòng',
    latitude: 20.84,
    longitude: 106.79,
    mapVisible: true,
    coordinateAccuracy: 'approximate',
    operationalStatus: 'active',
    officialCodes: [],
    sources: { directory: null, codes: null, coordinates: null, operation: null },
    verifiedAt: null,
    website: 'https://vipgreenport.com.vn/',
    stockTicker: 'VGR',
    entityType: 'port',
    exchange: 'UPCOM',
    sourceId: 'test',
    appendix: 'I',
    ordinal: 1,
    sourcePages: [1],
  };

  it('renders VGR as a live link card in PortDirectory with vgrPulse and detail link in PortDetails', () => {
    for (const locale of ['vi', 'en'] as const) {
      const html = renderToStaticMarkup(
        <PortDirectory
          ports={[vgrPort]}
          locale={locale}
          selectedId={null}
          vgrPulse={{
            todayCalls: 2,
            todayDwt: 44766,
            totalCalls: 315,
            totalDwt: 6100000,
            lastDay: '2026-12-02',
          }}
        />,
      );
      const $ = load(html);
      expect($(`a.port-card.is-live[href="/${locale}/ports/VGR"]`)).toHaveLength(1);
      expect(html).toContain('315');
      expect(html).toContain(locale === 'vi' ? 'Cảng Xanh VIP' : 'VIP Greenport');
      expect(html).toContain(locale === 'vi' ? 'bán đảo Đình Vũ' : 'Dinh Vu peninsula');
    }

    const detailHtml = renderToStaticMarkup(
      <PortDetails port={vgrPort} locale="vi" onClose={() => {}} />,
    );
    const $d = load(detailHtml);
    expect($d('a.port-report-link[href="/vi/ports/VGR"]')).toHaveLength(1);
  });

  it('renders VgrDataConfig with Hai Phong whole-region coverage, VGR totals, excluded GREEN PORT calls, 6 peers, and links', () => {
    const html = renderToStaticMarkup(
      <VgrDataConfig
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
          daysWithData: 280,
          firstDay: '2026-01-01',
          lastDay: '2026-12-02',
          vgrCalls: 290,
          vgrDwt: 5300000,
          vgrMissingDwt: 1,
          greenPortExcludedCalls: 145,
          peerBreakdown: [
            { code: 'DINH VU', calls: 300, dwt: 5100000, missingDwt: 1 },
            { code: 'TAN VU', calls: 450, dwt: 8200000, missingDwt: 0 },
            { code: 'NAM DINH VU', calls: 380, dwt: 7600000, missingDwt: 0 },
            { code: 'VIP GREEN PORT', calls: 290, dwt: 5300000, missingDwt: 1 },
            { code: 'NAM HAI DINH VU', calls: 210, dwt: 3900000, missingDwt: 0 },
            { code: 'PTSC DINH VU', calls: 150, dwt: 2400000, missingDwt: 0 },
          ],
        }}
      />,
    );
    const $ = load(html);
    expect($('a[href="/admin/php"]')).toHaveLength(1);
    expect($('a[href="/vi/ports/VGR"]')).toHaveLength(1);
    expect(html).toContain('280 ngày');
    expect(html).toContain('290 lượt');
    expect(html).toContain('145 lượt');
    expect(html).toContain('GREEN PORT');
    expect(html).toContain('VIP Greenport');
    expect(html).toContain('PTSC Đình Vũ');
  });
});
