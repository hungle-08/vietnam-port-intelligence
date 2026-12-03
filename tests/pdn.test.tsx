import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const sqlMock = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/vi/ports/PDN',
  useParams: () => ({ locale: 'vi' }),
}));
vi.mock('../src/lib/auth/actions', () => ({ logout: async () => {} }));
vi.mock('../src/lib/db', () => ({ getDb: () => sqlMock.fn }));

import {
  bucketCargoGroup,
  normalizeCargoTonnes,
  PDN_GO_DAU_TERMINALS,
  PDN_TABS,
  PDN_ZONES,
} from '../src/lib/pdn/presentation';
import {
  PDN_LONG_BINH_TAN_PROFILE,
  PDN_PORT_PROFILE,
} from '../src/lib/pdn/profile';
import { pdnMessages } from '../src/lib/pdn/messages';
import {
  aggregatePdnClusterMonths,
  aggregatePdnMonths,
  type DailyMetric,
  type PdnZoneDailyRow,
} from '../src/lib/pdn/monthly';
import {
  getPdnAdminSummary,
  getPdnCargoSummary,
  getPdnDailyData,
  getPdnDataSummary,
  getPdnReportMetadata,
  getPdnTodayArrivals,
} from '../src/lib/pdn/queries';
import { PdnReport } from '../src/components/ports/pdn-report';
import { PdnClusterChart } from '../src/components/ports/pdn-cluster-chart';
import { PdnLongBinhTan } from '../src/components/ports/pdn-long-binh-tan';
import { PdnTodayArrivals } from '../src/components/ports/pdn-today-arrivals';
import { PortDirectory } from '../src/components/home/port-directory';
import { PortDetails } from '../src/components/home/port-details';
import { PdnDataConfig } from '../src/components/admin/pdn-data-config';
import type { PortRecord } from '../src/lib/ports/types';

beforeEach(() => {
  sqlMock.fn.mockReset();
});

describe('PDN domain presentation, cargo helpers, and corporate profile', () => {
  it('defines 4 PDN tabs, strictly limits live terminals to Go Dau A & B, and normalizes cargo tonnes & buckets', () => {
    expect(PDN_TABS.map(t => t.id)).toEqual(['godau', 'godau-b', 'godau-a', 'long-binh-tan']);
    expect(PDN_ZONES.map(z => z.code)).toEqual(['PDN_GO_DAU_B', 'PDN_GO_DAU_A']);
    expect(PDN_GO_DAU_TERMINALS).toEqual(['PDN_GO_DAU_B', 'PDN_GO_DAU_A']);

    expect(normalizeCargoTonnes(1600, 'TNE')).toBe(1600);
    expect(normalizeCargoTonnes(250, 'MT')).toBe(250);
    expect(normalizeCargoTonnes(100, 'TON')).toBe(100);
    expect(normalizeCargoTonnes(2500, 'KGM')).toBeCloseTo(2.5, 5);
    expect(normalizeCargoTonnes(296, 'TEU')).toBeNull();
    expect(normalizeCargoTonnes(0, 'TNE')).toBeNull();
    expect(normalizeCargoTonnes(null, 'TNE')).toBeNull();

    expect(bucketCargoGroup('HÀNG KHÔ', 'XỈ SẮT')).toBe('dry');
    expect(bucketCargoGroup('HÀNG KHÔ', 'BÃ ĐẬU NÀNH')).toBe('dry');
    expect(bucketCargoGroup('HÀNG LỎNG', 'LPG (KHÍ HÓA LỎNG)')).toBe('liquid');
    expect(bucketCargoGroup('HÀNG BAO KIỆN', 'THÉP CUỘN')).toBe('general');
  });

  it('keeps PDN shareholders summing to 100, uses pdn-godau photo, and explicitly separates 67% container vs 33% bulk revenue', () => {
    const shareSum = PDN_PORT_PROFILE.shareholders.reduce((sum, s) => sum + s.percent, 0);
    expect(shareSum).toBeCloseTo(100, 2);
    expect(PDN_PORT_PROFILE.photo).toBe('/images/ports/pdn-godau.jpg');
    expect(PDN_PORT_PROFILE.financials[0].revenue.vi).toContain('1.616');
    expect(PDN_PORT_PROFILE.revenueSplit.containerPercent).toBe(67);
    expect(PDN_PORT_PROFILE.revenueSplit.generalBulkPercent).toBe(33);
    expect(PDN_LONG_BINH_TAN_PROFILE.banner.vi).toContain('67%');
    expect(PDN_LONG_BINH_TAN_PROFILE.banner.en).toContain('67%');
    expect(PDN_LONG_BINH_TAN_PROFILE.sowatcoDistinction.vi).toContain('SOWATCO');

    expect(pdnMessages('vi').title).toContain('Cảng Đồng Nai');
    expect(pdnMessages('en').title).toContain('Dong Nai Port');
  });
});

describe('PDN monthly & Go Dau A/B cluster aggregation', () => {
  it('aggregates Go Dau B + Go Dau A monthly DWT, calls, shares, and declared tonnage cleanly', () => {
    const days: DailyMetric[] = [
      { day: '2026-01-01', available: true, calls: 3, dwt: 60000, missingDwt: 0 },
      { day: '2026-02-01', available: true, calls: 1, dwt: null, missingDwt: 1 },
    ];
    const report = aggregatePdnMonths(days, 2026, '2026-03-10');
    expect(report.totalCalls).toBe(4);
    expect(report.totalDwt).toBe(60000);
    expect(report.months[1].daysAvailable).toBe(1);
    expect(report.months[1].dwt).toBeNull();

    const zoneRows: PdnZoneDailyRow[] = [
      { day: '2026-01-01', code: 'PDN_GO_DAU_B', calls: 2, dwt: 45000, missingDwt: 0 },
      { day: '2026-01-01', code: 'PDN_GO_DAU_A', calls: 1, dwt: 15000, missingDwt: 0 },
      { day: '2026-02-01', code: 'PDN_GO_DAU_B', calls: 1, dwt: null, missingDwt: 1 },
    ];
    const cluster = aggregatePdnClusterMonths(
      days,
      zoneRows,
      [{ period: '2026-01', tonnes: 42500, goDauBTonnes: 31000, goDauATonnes: 11500 }],
      2026,
      '2026-03-10',
    );
    expect(cluster[0].goDauB.dwt).toBe(45000);
    expect(cluster[0].goDauA.dwt).toBe(15000);
    expect(cluster[0].goDauB.dwtShare).toBeCloseTo(75, 4);
    expect(cluster[0].goDauA.dwtShare).toBeCloseTo(25, 4);
    expect(cluster[0].declaredTonnes).toBe(42500);
    expect(cluster[1].totalDwt).toBeNull();
  });
});

describe('PDN DB queries (Go Dau A & B isolation and deduplicated cargo joins)', () => {
  it('filters getPdnDailyData strictly to PDN_GO_DAU_A and PDN_GO_DAU_B and computes berth breakdown', async () => {
    const captured: string[] = [];
    sqlMock.fn.mockImplementation((strings: TemplateStringsArray) => {
      const q = strings.join('?');
      captured.push(q);
      if (q.includes('covered_days')) {
        return Promise.resolve([
          { day: '2026-01-01' },
          { day: '2026-01-02' },
        ]);
      }
      if (q.includes('GROUP BY plan_date, terminal_code')) {
        return Promise.resolve([
          { day: '2026-01-01', terminal_code: 'PDN_GO_DAU_B', calls: 2, dwt: '45000', missing_dwt: 0 },
          { day: '2026-01-01', terminal_code: 'PDN_GO_DAU_A', calls: 1, dwt: '15000', missing_dwt: 0 },
        ]);
      }
      return Promise.resolve([
        { terminal_code: 'PDN_GO_DAU_B', berth_code: 'B4', calls: 2, dwt: '45000' },
        { terminal_code: 'PDN_GO_DAU_A', berth_code: 'A3', calls: 1, dwt: '15000' },
      ]);
    });

    const data = await getPdnDailyData('2026-01-01', '2026-01-02');
    expect(captured.length).toBe(3);
    expect(captured[1]).toContain("'PDN_GO_DAU_B'");
    expect(captured[1]).toContain("'PDN_GO_DAU_A'");
    expect(captured[1]).not.toContain('PDN_LONG_BINH_TAN');
    expect(captured[1]).not.toContain('PAP_PHUOC_AN');

    expect(data.days).toEqual([
      { day: '2026-01-01', available: true, calls: 3, dwt: 60000, missingDwt: 0 },
      { day: '2026-01-02', available: true, calls: 0, dwt: 0, missingDwt: 0 },
    ]);
    expect(data.zoneDaily).toHaveLength(2);
    expect(data.berthTotals).toEqual([
      { terminalCode: 'PDN_GO_DAU_B', berthCode: 'B4', calls: 2, dwt: 45000 },
      { terminalCode: 'PDN_GO_DAU_A', berthCode: 'A3', calls: 1, dwt: 15000 },
    ]);
  });

  it('deduplicates itinerary plan_date in getPdnCargoSummary and excludes TEU / non-Go-Dau rows', async () => {
    const captured: string[] = [];
    sqlMock.fn.mockImplementation((strings: TemplateStringsArray) => {
      captured.push(strings.join('?'));
      return Promise.resolve([
        {
          period: '2026-01',
          terminal_code: 'PDN_GO_DAU_B',
          cargo_type_name: 'HÀNG KHÔ',
          cargo_code_name: 'XỈ SẮT',
          quantity: '28850',
          unit: 'TNE',
        },
        {
          period: '2026-01',
          terminal_code: 'PDN_GO_DAU_A',
          cargo_type_name: 'HÀNG LỎNG',
          cargo_code_name: 'LPG',
          quantity: '430',
          unit: 'TNE',
        },
        {
          period: '2026-01',
          terminal_code: 'PDN_GO_DAU_A',
          cargo_type_name: 'CONTAINER',
          cargo_code_name: 'CONT',
          quantity: '100',
          unit: 'TEU',
        },
      ]);
    });

    const cargo = await getPdnCargoSummary('2026-01-01', '2026-12-31');
    expect(captured[0]).toContain('MIN(plan_date)');
    expect(captured[0]).toContain("'PDN_GO_DAU_B'");
    expect(captured[0]).toContain("'PDN_GO_DAU_A'");
    expect(cargo.totalTonnes).toBeCloseTo(29280, 2);
    expect(cargo.byZone.PDN_GO_DAU_B.dry).toBeCloseTo(28850, 2);
    expect(cargo.byZone.PDN_GO_DAU_A.liquid).toBeCloseTo(430, 2);
    expect(cargo.monthly).toEqual([
      { period: '2026-01', tonnes: 29280, goDauBTonnes: 28850, goDauATonnes: 430 },
    ]);
  });

  it('queries today arrivals, metadata, data summary, and admin summary cleanly', async () => {
    const responses: unknown[][] = [
      [{ has_day: true, observed_at: '2026-12-03T01:05:00.000Z' }],
      [
        {
          schedule_id: 216210,
          arrived_at: '2026-12-03T00:00:00.000Z',
          vessel_name: 'HẢI NAM 39',
          terminal_code: 'PDN_GO_DAU_B',
          berth_code: 'B4',
          berth_name: 'Bến cảng Gò Dầu B, Cầu cảng số 4',
          via_shifting: false,
          ship_agency_name: 'VOSCO',
          dwt: '29794',
          loa: '175.5',
          flag_code: 'VN',
        },
      ],
      [{ last_day: '2026-12-03', updated_at: '2026-12-03T07:00:00.000Z' }],
      [{ total_calls: 620, total_dwt: '4900000', last_day: '2026-12-03' }],
      [
        {
          days_with_data: 330,
          first_day: '2026-01-01',
          last_day: '2026-12-03',
          regional_arrivals: 4200,
          go_dau_b_calls: 370,
          go_dau_b_dwt: '3600000',
          go_dau_a_calls: 250,
          go_dau_a_dwt: '1300000',
          long_binh_tan_calls: 72,
          phuoc_an_calls: 1180,
          shifted_pdn_calls: 14,
        },
      ],
      [{ shiftings: 210 }],
      [{ cargos: 5100 }],
      [{ failed_runs: 0 }],
    ];
    const queries: string[] = [];
    sqlMock.fn.mockImplementation((strings: TemplateStringsArray) => {
      queries.push(strings.join('?'));
      return Promise.resolve(responses.shift() ?? []);
    });

    const today = await getPdnTodayArrivals('2026-12-03');
    expect(today.available).toBe(true);
    expect(today.arrivals).toHaveLength(1);
    expect(today.arrivals[0]).toMatchObject({
      vesselName: 'HẢI NAM 39',
      terminalCode: 'PDN_GO_DAU_B',
      berthCode: 'B4',
      dwt: 29794,
    });

    expect(await getPdnReportMetadata(2026, '2026-12-03')).toEqual({
      lastDay: '2026-12-03',
      updatedAt: '2026-12-03T07:00:00.000Z',
    });

    expect(await getPdnDataSummary()).toEqual({
      totalCalls: 620,
      totalDwt: 4900000,
      lastDay: '2026-12-03',
    });

    const admin = await getPdnAdminSummary();
    expect(admin.coverage.daysWithData).toBe(330);
    expect(admin.totals.goDauBCalls).toBe(370);
    expect(admin.totals.goDauACalls).toBe(250);
    expect(admin.totals.longBinhTanCalls).toBe(72);
    expect(admin.totals.phuocAnCalls).toBe(1180);
    expect(admin.totals.regionalArrivals).toBe(4200);
    expect(queries[0]).toContain('BETWEEN from_date AND to_date');
    expect(queries[0]).toMatch(/observed_at[\s\S]*BETWEEN from_date AND to_date|BETWEEN from_date AND to_date[\s\S]*observed_at/);
    expect(queries[1]).toContain("'PDN_GO_DAU_B'");
    expect(queries[1]).toContain("'PDN_GO_DAU_A'");
  });
});

describe('PDN 4-tab report UI, Long Binh Tan 67% exclusion banner, and CSS/a11y contracts', () => {
  const sampleDays: DailyMetric[] = [
    { day: '2026-01-01', available: true, calls: 3, dwt: 60000, missingDwt: 0 },
    { day: '2026-02-01', available: true, calls: 1, dwt: null, missingDwt: 1 },
  ];
  const sampleReport = aggregatePdnMonths(sampleDays, 2026, '2026-03-10');
  const sampleCluster = aggregatePdnClusterMonths(
    sampleDays,
    [
      { day: '2026-01-01', code: 'PDN_GO_DAU_B', calls: 2, dwt: 45000, missingDwt: 0 },
      { day: '2026-01-01', code: 'PDN_GO_DAU_A', calls: 1, dwt: 15000, missingDwt: 0 },
      { day: '2026-02-01', code: 'PDN_GO_DAU_B', calls: 1, dwt: null, missingDwt: 1 },
    ],
    [{ period: '2026-01', tonnes: 42500, goDauBTonnes: 31000, goDauATonnes: 11500 }],
    2026,
    '2026-03-10',
  );
  const sampleCargo = {
    totalTonnes: 42500,
    byGroup: { dry: 31000, liquid: 11500, general: 0 },
    byZone: {
      PDN_GO_DAU_B: { dry: 31000, liquid: 0, general: 0 },
      PDN_GO_DAU_A: { dry: 0, liquid: 11500, general: 0 },
    },
    monthly: [{ period: '2026-01', tonnes: 42500, goDauBTonnes: 31000, goDauATonnes: 11500 }],
  };

  it('renders PdnReport in vi and en with 4 tabs, scope banner, financials, shareholders, arrivals, 12-month table, and error states', () => {
    for (const locale of ['vi', 'en'] as const) {
      const html = renderToStaticMarkup(
        <PdnReport
          locale={locale}
          today="2026-03-10"
          year={2026}
          currentYear={2026}
          report={sampleReport}
          clusterMonths={sampleCluster}
          berthTotals={[
            { terminalCode: 'PDN_GO_DAU_B', berthCode: 'B4', calls: 2, dwt: 45000 },
            { terminalCode: 'PDN_GO_DAU_A', berthCode: 'A3', calls: 1, dwt: 15000 },
          ]}
          cargoSummary={sampleCargo}
          metadata={{ lastDay: '2026-02-01', updatedAt: '2026-02-01T07:00:00.000Z' }}
          todayArrivals={{
            available: true,
            observedAt: '2026-03-10T01:05:00.000Z',
            arrivals: [
              {
                scheduleId: '216210',
                plannedTime: '07:00',
                vesselName: 'HẢI NAM 39',
                terminalCode: 'PDN_GO_DAU_B',
                berthCode: 'B4',
                berthName: 'Bến cảng Gò Dầu B, Cầu cảng số 4',
                viaShifting: false,
                shipAgencyName: 'VOSCO',
                dwt: 29794,
                loa: 175.5,
                flagCode: 'VN',
              },
            ],
          }}
        />,
      );
      const $ = load(html);
      expect(html).toContain('PDN');
      expect(html).toContain('HOSE');
      expect($('[role="tab"]')).toHaveLength(4);
      expect($('[role="tab"]').map((_, el) => $(el).text().trim()).get()).toEqual(
        locale === 'vi'
          ? ['Cụm Gò Dầu (A & B)', 'Gò Dầu B', 'Gò Dầu A', 'Long Bình Tân']
          : ['Go Dau Cluster (A & B)', 'Go Dau B', 'Go Dau A', 'Long Binh Tan'],
      );
      expect(html).toContain('67%');
      expect(html).toContain('HẢI NAM 39');
      expect(html).toContain(locale === 'vi' ? '1.616 tỷ' : '1,616B');
      expect(html).toContain(locale === 'vi' ? '51%' : '51%');
      expect(html).toContain(locale === 'vi' ? '20,25%' : '20.25%');
      expect($('.php-monthly-table tbody tr')).toHaveLength(12);
      expect($('.php-monthly-table tfoot tr')).toHaveLength(1);
    }

    const loadErrHtml = renderToStaticMarkup(
      <PdnReport
        locale="vi"
        today="2026-03-10"
        year={2026}
        currentYear={2026}
        report={sampleReport}
        clusterMonths={sampleCluster}
        berthTotals={[]}
        cargoSummary={sampleCargo}
        metadata={{ lastDay: null, updatedAt: null }}
        todayArrivals={{ available: false, observedAt: null, arrivals: [] }}
        loadError
      />,
    );
    expect(load(loadErrHtml)('.php-report-error[role="alert"]').length).toBeGreaterThanOrEqual(1);
  });

  it('renders PdnLongBinhTan with the explicit 67% domestic container barge exclusion banner, basic info, and NO vessel chart', () => {
    for (const locale of ['vi', 'en'] as const) {
      const html = renderToStaticMarkup(<PdnLongBinhTan locale={locale} />);
      const $ = load(html);
      expect($('.pdn-lbt-banner[role="note"]')).toHaveLength(1);
      expect($('.pdn-lbt-banner').text()).toContain('67%');
      expect(html).toContain(locale === 'vi' ? 'sà lan container nội địa' : 'domestic inland barges');
      expect(html).toContain('5.000 DWT'.replace('.', locale === 'vi' ? '.' : ','));
      expect(html).toContain('SOWATCO');
      // Must NOT render any vessel/DWT chart on Long Binh Tan tab
      expect($('svg.php-chart-svg')).toHaveLength(0);
      expect($('.php-monthly-table')).toHaveLength(0);
    }
  });

  it('satisfies PdnClusterChart keyboard/null-DWT, PdnTodayArrivals footer, preload image, and CSS contracts', () => {
    const stackedHtml = renderToStaticMarkup(
      <PdnClusterChart locale="vi" year={2026} months={sampleCluster} />,
    );
    const $s = load(stackedHtml);
    expect($s('g.php-chart-month[tabindex="0"][role="button"]')).toHaveLength(2);
    expect($s('g.php-chart-month').eq(1).find('text.php-chart-axis').first().text().trim()).toBe(
      '—',
    );

    const focusHtml = renderToStaticMarkup(
      <PdnClusterChart locale="en" year={2026} months={sampleCluster} focusZone="PDN_GO_DAU_B" />,
    );
    expect(load(focusHtml)('g.php-chart-month[tabindex="0"][role="button"]')).toHaveLength(2);

    const liveArr = renderToStaticMarkup(
      <PdnTodayArrivals
        locale="vi"
        day="2026-03-10"
        data={{ available: true, observedAt: '2026-03-10T01:05:00.000Z', arrivals: [] }}
      />,
    );
    expect(load(liveArr)('.php-today-arrivals-footer')).toHaveLength(1);
    expect(load(liveArr)('.php-today-arrivals-updated')).toHaveLength(1);

    const errArr = renderToStaticMarkup(
      <PdnTodayArrivals
        locale="vi"
        day="2026-03-10"
        data={{ available: true, observedAt: '2026-03-10T01:05:00.000Z', arrivals: [] }}
        loadError
      />,
    );
    expect(load(errArr)('.php-today-arrivals-updated')).toHaveLength(0);

    const reportSrc = readFileSync('src/components/ports/pdn-report.tsx', 'utf8');
    expect(reportSrc).toContain("import './terminal-detail.css'");
    expect(reportSrc).toContain('preload');
    expect(reportSrc).not.toMatch(/\bpriority\b/);
    expect(reportSrc).toContain('php-report-summary-4');
    expect(reportSrc).toContain('home-desktop-nav');
    expect(reportSrc).toContain('key={year}');

    const chartSrc = readFileSync('src/components/ports/pdn-cluster-chart.tsx', 'utf8');
    expect(chartSrc).toContain("import './php-contribution-chart.css'");
    expect(chartSrc).toContain('php-contribution');
    expect(chartSrc).toContain('php-chart-switch');
    expect(chartSrc).toContain('clipPath');
    expect(chartSrc).toContain('aria-live="polite"');

    const profileSrc = readFileSync('src/components/ports/pdn-profile.tsx', 'utf8');
    expect(profileSrc).toContain('terminal-ownership');
    expect(profileSrc).toContain('terminal-owner-track');

    const arrivalsSrc = readFileSync('src/components/ports/pdn-today-arrivals.tsx', 'utf8');
    expect(arrivalsSrc).toContain('php-today-arrivals-heading');
    expect(arrivalsSrc).toContain('php-today-arrivals-state');

    const pdnCss = readFileSync('src/components/ports/pdn-report.css', 'utf8');
    expect(pdnCss).toContain('.php-chart-detail');
    expect(pdnCss).toContain('.pdn-lbt-banner');
    expect(pdnCss).toContain('.php-today-shift-pill');
  });
});

describe('PDN Home directory, Map details, and /admin/pdn integration', () => {
  const pdnPort: PortRecord = {
    internalCode: 'PDN',
    nameVi: 'Cảng Đồng Nai',
    nameEn: 'Dong Nai Port',
    seaportName: 'Cảng biển Đồng Nai',
    region: 'south',
    sourceLocation: 'Đồng Nai',
    address: 'KCN Gò Dầu & Long Bình Tân, tỉnh Đồng Nai',
    latitude: 10.9,
    longitude: 106.84,
    mapVisible: true,
    coordinateAccuracy: 'approximate',
    operationalStatus: 'active',
    officialCodes: [],
    sources: { directory: null, codes: null, coordinates: null, operation: null },
    verifiedAt: null,
    website: 'https://www.dongnaiport.com.vn/',
    stockTicker: 'PDN',
    entityType: 'port',
    exchange: 'HOSE',
    sourceId: 'test',
    appendix: 'I',
    ordinal: 5,
    sourcePages: [1],
  };

  it('renders PDN as a live card in PortDirectory with pdnPulse and detail link in PortDetails', () => {
    for (const locale of ['vi', 'en'] as const) {
      const html = renderToStaticMarkup(
        <PortDirectory
          ports={[pdnPort]}
          locale={locale}
          selectedId={null}
          pdnPulse={{
            todayCalls: 4,
            todayDwt: 58000,
            totalCalls: 1485,
            totalDwt: 12500000,
            lastDay: '2026-12-03',
          }}
        />,
      );
      const $ = load(html);
      expect($(`a.port-card.is-live[href="/${locale}/ports/PDN"]`)).toHaveLength(1);
      expect(html).toContain(locale === 'vi' ? '1.485' : '1,485');
      expect(html).toContain(locale === 'vi' ? 'Gò Dầu' : 'Go Dau');
    }

    const detailHtml = renderToStaticMarkup(
      <PortDetails port={pdnPort} locale="vi" onClose={() => {}} />,
    );
    expect(load(detailHtml)('a.port-report-link[href="/vi/ports/PDN"]')).toHaveLength(1);
  });

  it('renders PdnDataConfig with Dong Nai VMA coverage, Go Dau B/A, Long Binh Tan exclusion note, Phuoc An PAP count, and report link', () => {
    const html = renderToStaticMarkup(
      <PdnDataConfig
        config={{
          enabled: true,
          intervalDays: 1,
          runHour: 8,
          secondaryRunHour: 14,
          sourceUrl: 'http://123.25.204.166',
          revision: 1,
          nextRunAt: '2026-12-04T01:00:00.000Z',
          updatedAt: '2026-12-03T01:00:00.000Z',
        }}
        lastRunAt="2026-12-03T07:00:00.000Z"
        summary={{
          coverage: {
            daysWithData: 337,
            firstDay: '2026-01-01',
            lastDay: '2026-12-03',
            failedRuns: 0,
          },
          totals: {
            regionalArrivals: 12853,
            goDauBCalls: 920,
            goDauBDwt: 9800000,
            goDauACalls: 565,
            goDauADwt: 3400000,
            longBinhTanCalls: 112,
            phuocAnCalls: 2964,
            shiftedPdnCalls: 18,
            shiftings: 1748,
            cargos: 16964,
          },
        }}
      />,
    );
    const $ = load(html);
    expect($('a[href="/vi/ports/PDN"]')).toHaveLength(1);
    expect(html).toContain('337 ngày');
    expect(html).toContain('920');
    expect(html).toContain('565');
    expect(html).toContain('2.964');
    expect(html).toContain('123.25.204.166');
    expect(html).toContain('Long Bình Tân');
  });
});
