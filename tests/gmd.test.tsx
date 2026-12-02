import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({
  sql: vi.fn(),
  collectHcmVtpRange: vi.fn(),
  saveHcmVtpRange: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('../src/lib/db', () => ({ getDb: () => mock.sql }));
vi.mock('../src/lib/gmd/collect', () => ({ collectHcmVtpRange: mock.collectHcmVtpRange }));
vi.mock('../src/lib/gmd/repository', () => ({ saveHcmVtpRange: mock.saveHcmVtpRange }));

import {
  GMD_HCM_SOURCE_URL,
  isNamDinhVuLocation,
  resolveHcmTerminalCode,
  validateGmdConfig,
} from '../src/lib/gmd/config';
import { parseHcmArrivalsHtml, parseHcmScheduleDate } from '../src/lib/gmd/parse';
import {
  aggregateCaiMepMonths,
  aggregateGmdContributions,
  aggregateGmdMonths,
} from '../src/lib/gmd/monthly';
import { runGmdDaily } from '../src/lib/gmd/jobs';
import { GET } from '../src/app/api/cron/gmd-vessel-plans/route';
import { GmdDetailTabs } from '../src/components/ports/gmd-detail-tabs';
import { CaiMepChart } from '../src/components/ports/cai-mep-chart';

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] });
  // 2026-12-02 08:05 Vietnam time (01:05Z)
  vi.setSystemTime(new Date('2026-12-02T01:05:00Z'));

  mock.sql.mockImplementation(async (strings: TemplateStringsArray) => {
    const query = strings.join('?');
    if (query.includes('WITH claim AS')) {
      return [{ revision: 1, interval_days: 1, source_url: GMD_HCM_SOURCE_URL }];
    }
    return [{ id: 'gmd-run-id' }];
  });

  mock.collectHcmVtpRange.mockResolvedValue({
    fromDate: '2026-11-29',
    toDate: '2026-12-02',
    days: [
      { planDate: '2026-11-29', arrivals: [] },
      { planDate: '2026-11-30', arrivals: [] },
      { planDate: '2026-12-01', arrivals: [] },
      { planDate: '2026-12-02', arrivals: [] },
    ],
    failedDays: [],
    telemetry: {
      httpRequests: 5,
      httpErrors: 0,
      latenciesMs: [400],
      avgLatencyMs: 400,
      maxLatencyMs: 400,
    },
  });

  mock.saveHcmVtpRange.mockResolvedValue({
    runId: 'gmd-sync-1',
    daysSaved: 4,
    arrivalsStored: 310,
    gemalinkStored: 9,
  });
});

afterEach(() => {
  vi.useRealTimers();
  delete process.env.CRON_SECRET;
});

describe('GMD terminal classification & scope guards', () => {
  it('classifies Cái Mép and TP.HCM terminals strictly by berth name', () => {
    expect(resolveHcmTerminalCode('CAI MEP GEMADEPT-TERMINAL LINK')).toBe('GMD_GEMALINK');
    expect(resolveHcmTerminalCode('Cảng Quốc tế Gemalink')).toBe('GMD_GEMALINK');
    expect(resolveHcmTerminalCode('CMIT - Cảng Quốc tế Cái Mép')).toBe('CMIT');
    expect(resolveHcmTerminalCode('TCIT (Tân Cảng - Cái Mép)')).toBe('TCIT');
    expect(resolveHcmTerminalCode('TCCT')).toBe('TCIT');
    expect(resolveHcmTerminalCode('TCTT - Cảng Tân Cảng Cái Mép Thị Vải')).toBe('TCTT');
    expect(resolveHcmTerminalCode('SSIT')).toBe('SSIT');
    expect(resolveHcmTerminalCode('SP-PSA')).toBe('SP_PSA');
    expect(resolveHcmTerminalCode('SITV')).toBe('SITV');
    expect(resolveHcmTerminalCode('SP-ITC')).toBe('SP_ITC');
    expect(resolveHcmTerminalCode('C.LAI B5')).toBe('CAT_LAI');
    expect(resolveHcmTerminalCode('K12C')).toBe('SGP_TAN_THUAN');
    expect(resolveHcmTerminalCode('Bến phao số 2')).toBeNull();
    expect(resolveHcmTerminalCode('ISS-GEMADEPT')).toBeNull();
  });

  it('includes Nam Đình Vũ only and excludes divested Nam Hải / Nam Hải Đình Vũ', () => {
    expect(isNamDinhVuLocation('NAM DINH VU')).toBe(true);
    expect(isNamDinhVuLocation('Nam Đình Vũ 2')).toBe(true);
    expect(isNamDinhVuLocation('NAM HAI DINH VU')).toBe(false);
    expect(isNamDinhVuLocation('NAM HAI')).toBe(false);
    expect(isNamDinhVuLocation('')).toBe(false);
    expect(isNamDinhVuLocation(null)).toBe(false);
  });
});

describe('HCMC – Vũng Tàu HTML schedule parser', () => {
  const sampleHtml = `
    <html><body>
      <input id="ctl22_txtDate" value="2026-11-15" />
      <table><tr><td>Header unrelated</td></tr></table>
      <table>
        <tr>
          <th>STT</th><th>Tên tàu</th><th>Quốc tịch</th><th>Hô hiệu</th><th>DWT</th>
          <th>LOA</th><th>Mớn nước</th><th>Hàng hóa</th><th>Vị trí neo đậu</th>
          <th>Dự kiến đến</th><th>Cảng rời</th><th>Ghi chú</th><th>Đại lý</th><th>Tuyến luồng</th>
        </tr>
        <tr>
          <td>1</td><td>* CONTI CORTESIA</td><td>LIBERIA</td><td>D5AB1</td><td>109,500</td>
          <td>334.0</td><td>14.2</td><td>Container</td><td>CAI MEP GEMADEPT-TERMINAL LINK</td>
          <td>08:30</td><td>SIN</td><td></td><td>CMA CGM</td><td>Vung Tau - Thi Vai</td>
        </tr>
        <tr>
          <td>2</td><td>* CONTI CORTESIA</td><td>LIBERIA</td><td>D5AB1</td><td>109,500</td>
          <td>334.0</td><td>14.2</td><td>Container</td><td>CAI MEP GEMADEPT-TERMINAL LINK</td>
          <td>08:30</td><td>SIN</td><td></td><td>CMA CGM</td><td>Vung Tau - Thi Vai</td>
        </tr>
        <tr>
          <td>3</td><td>MAERSK SAIGON</td><td>DENMARK</td><td>OX123</td><td>98,200</td>
          <td>318.5</td><td>13.6</td><td>NIL</td><td>CMIT</td>
          <td>14:05</td><td>HKG</td><td></td><td>ISS-GEMADEPT</td><td>Vung Tau - Thi Vai</td>
        </tr>
      </table>
    </body></html>
  `;

  it('extracts schedule date, strips leading *, deduplicates eventKey, and avoids agency false positives', () => {
    expect(parseHcmScheduleDate(sampleHtml)).toBe('2026-11-15');

    const rows = parseHcmArrivalsHtml(sampleHtml, '2026-11-15');
    expect(rows).toHaveLength(2);

    expect(rows[0]).toMatchObject({
      planDate: '2026-11-15',
      vesselName: 'CONTI CORTESIA',
      callSign: 'D5AB1',
      flagName: 'LIBERIA',
      dwt: 109500,
      loa: 334,
      draft: 14.2,
      cargoInfo: 'Container',
      berthName: 'CAI MEP GEMADEPT-TERMINAL LINK',
      terminalCode: 'GMD_GEMALINK',
      plannedTime: '08:30',
      shipAgencyName: 'CMA CGM',
      channelName: 'Vung Tau - Thi Vai',
    });

    // Ship with agency ISS-GEMADEPT berthing at CMIT must classify as CMIT, NOT GMD_GEMALINK
    expect(rows[1]).toMatchObject({
      vesselName: 'MAERSK SAIGON',
      cargoInfo: null,
      berthName: 'CMIT',
      terminalCode: 'CMIT',
      shipAgencyName: 'ISS-GEMADEPT',
    });
  });
});

describe('GMD monthly, contribution & Cái Mép market-share aggregation', () => {
  it('computes monthly totals, per-site contributions, and 100% Cái Mép peer shares', () => {
    const novDays = Array.from({ length: 30 }, (_, i) => {
      const day = `2026-11-${String(i + 1).padStart(2, '0')}`;
      return {
        day,
        available: true,
        calls: i === 0 ? 3 : 0,
        dwt: i === 0 ? 250000 : 0,
        missingDwt: 0,
      };
    });

    const monthly = aggregateGmdMonths(novDays, 2026, '2026-12-02');
    const nov = monthly.months[10];
    expect(nov.status).toBe('complete');
    expect(nov.calls).toBe(3);
    expect(nov.dwt).toBe(250000);

    const contrib = aggregateGmdContributions(
      novDays,
      [
        { day: '2026-11-01', siteId: 'gmd-nam-dinh-vu', calls: 1, dwt: 50000, missingDwt: 0 },
        { day: '2026-11-01', siteId: 'gmd-gemalink', calls: 2, dwt: 200000, missingDwt: 0 },
      ],
      2026,
      '2026-12-02',
    );
    expect(contrib[10].sites).toEqual([
      { id: 'gmd-nam-dinh-vu', dwt: 50000, calls: 1, missingDwt: 0 },
      { id: 'gmd-gemalink', dwt: 200000, calls: 2, missingDwt: 0 },
    ]);

    const caiMep = aggregateCaiMepMonths(
      novDays,
      [
        { day: '2026-11-01', terminalCode: 'GMD_GEMALINK', calls: 2, dwt: 200000, missingDwt: 0 },
        { day: '2026-11-01', terminalCode: 'CMIT', calls: 1, dwt: 100000, missingDwt: 0 },
        { day: '2026-11-01', terminalCode: 'TCIT', calls: 1, dwt: 100000, missingDwt: 0 },
        { day: '2026-11-01', terminalCode: 'TCTT', calls: 0, dwt: 0, missingDwt: 0 },
        { day: '2026-11-01', terminalCode: 'SSIT', calls: 0, dwt: 0, missingDwt: 0 },
      ],
      2026,
      '2026-12-02',
    );
    const novCm = caiMep[10];
    const gemalink = novCm.peers.find(p => p.code === 'GMD_GEMALINK');
    const cmit = novCm.peers.find(p => p.code === 'CMIT');
    expect(gemalink?.dwtShare).toBeCloseTo(50, 5);
    expect(cmit?.dwtShare).toBeCloseTo(25, 5);
    const dwtShareSum = novCm.peers.reduce((s, p) => s + (p.dwtShare ?? 0), 0);
    const callShareSum = novCm.peers.reduce((s, p) => s + (p.callShare ?? 0), 0);
    expect(dwtShareSum).toBeCloseTo(100, 5);
    expect(callShareSum).toBeCloseTo(100, 5);
  });
});

describe('GMD config validation, twice-daily cron & route auth', () => {
  it('accepts official cangvuhanghaitphcm.gov.vn URL and rejects bad intervals or foreign hosts', () => {
    expect(
      validateGmdConfig({
        enabled: true,
        intervalDays: 1,
        runHour: 8,
        sourceUrl: GMD_HCM_SOURCE_URL,
      }),
    ).toEqual({
      enabled: true,
      intervalDays: 1,
      runHour: 8,
      sourceUrl: GMD_HCM_SOURCE_URL,
    });

    expect(() =>
      validateGmdConfig({
        enabled: true,
        intervalDays: 5,
        runHour: 8,
        sourceUrl: GMD_HCM_SOURCE_URL,
      }),
    ).toThrow();

    expect(() =>
      validateGmdConfig({
        enabled: true,
        intervalDays: 1,
        runHour: 8,
        sourceUrl: 'https://untrusted.example.com/shipschedule',
      }),
    ).toThrow();
  });

  it('runs a 4-day rolling sync (today-3..today) at 08:05 VN and schedules 14:00 VN same day', async () => {
    const result = await runGmdDaily();
    expect(result).toEqual({
      status: 'success',
      fromDate: '2026-11-29',
      toDate: '2026-12-02',
      daysSaved: 4,
      arrivalsStored: 310,
      gemalinkStored: 9,
    });
    expect(mock.collectHcmVtpRange).toHaveBeenCalledWith('2026-11-29', '2026-12-02', {
      sourceUrl: GMD_HCM_SOURCE_URL,
      concurrency: 3,
    });
    const doneCall = mock.sql.mock.calls.find(([strings]) =>
      (strings as TemplateStringsArray).join('?').includes('WITH done AS'),
    );
    expect(doneCall?.slice(1)).toContain('2026-12-02T07:00:00.000Z');
  });

  it('authorizes GET /api/cron/gmd-vessel-plans via CRON_SECRET bearer token', async () => {
    process.env.CRON_SECRET = 'gmd-cron-secret';
    const unauthorized = await GET(new Request('https://local.test/api/cron/gmd-vessel-plans'));
    expect(unauthorized.status).toBe(401);

    const authorized = await GET(
      new Request('https://local.test/api/cron/gmd-vessel-plans?slot=morning', {
        headers: { authorization: 'Bearer gmd-cron-secret' },
      }),
    );
    expect(authorized.status).toBe(200);
    const body = await authorized.json();
    expect(body.status).toBe('success');
    expect(body.gemalinkStored).toBe(9);
  });
});

describe('GMD Detail UI components', () => {
  it('renders 3 GMD detail tabs: Tổng quan GMD, Nam Đình Vũ, Gemalink', () => {
    const html = renderToStaticMarkup(
      <GmdDetailTabs
        locale="vi"
        terminalContent={{
          'gmd-nam-dinh-vu': <div>NDV Panel</div>,
          'gmd-gemalink': <div>Gemalink Panel</div>,
        }}
      >
        <div>Overview Panel</div>
      </GmdDetailTabs>,
    );
    const $ = load(html);
    expect($('[role="tab"]')).toHaveLength(3);
    expect(html).toContain('Tổng quan GMD');
    expect(html).toContain('Nam Đình Vũ');
    expect(html).toContain('Gemalink');
  });

  it('renders CaiMepChart with 5 deep-water peers, GMD badge, and share leaderboard', () => {
    const novDays = Array.from({ length: 30 }, (_, i) => ({
      day: `2026-11-${String(i + 1).padStart(2, '0')}`,
      available: true,
      calls: 4,
      dwt: 400000,
      missingDwt: 0,
    }));
    const months = aggregateCaiMepMonths(
      novDays,
      [
        { day: '2026-11-01', terminalCode: 'GMD_GEMALINK', calls: 2, dwt: 200000, missingDwt: 0 },
        { day: '2026-11-01', terminalCode: 'CMIT', calls: 1, dwt: 100000, missingDwt: 0 },
        { day: '2026-11-01', terminalCode: 'TCIT', calls: 1, dwt: 100000, missingDwt: 0 },
      ],
      2026,
      '2026-12-02',
    );
    const html = renderToStaticMarkup(
      createElement(CaiMepChart, {
        locale: 'vi',
        year: 2026,
        months,
      }),
    );
    expect(html).toContain('Thị phần tàu vào cụm Cái Mép – Thị Vải');
    expect(html).toContain('Gemalink');
    expect(html).toContain('CMIT');
    expect(html).toContain('TCIT / TCCT');
    expect(html).toContain('TCTT');
    expect(html).toContain('SSIT');
    expect(html).toContain('50%');
  });
});
