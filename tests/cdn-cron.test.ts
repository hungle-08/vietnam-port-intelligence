import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({
  sql: vi.fn(),
  collectCdnVmaRange: vi.fn(),
  saveCdnVmaRange: vi.fn(),
  loadKnownCdnShips: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('../src/lib/db', () => ({ getDb: () => mock.sql }));
vi.mock('../src/lib/cdn/collect', () => ({ collectCdnVmaRange: mock.collectCdnVmaRange }));
vi.mock('../src/lib/cdn/repository', () => ({
  saveCdnVmaRange: mock.saveCdnVmaRange,
  loadKnownCdnShips: mock.loadKnownCdnShips,
}));

import { CDN_VMA_BASE_URL, validateCdnConfig } from '../src/lib/cdn/config';
import { runCdnDaily } from '../src/lib/cdn/jobs';
import { GET } from '../src/app/api/cron/cdn-vessel-plans/route';

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] });
  // 2026-12-02 08:05 Vietnam time (01:05Z)
  vi.setSystemTime(new Date('2026-12-02T01:05:00Z'));

  mock.sql.mockImplementation(async (strings: TemplateStringsArray) => {
    const query = strings.join('?');
    if (query.includes('WITH claim AS')) {
      return [{ revision: 1, interval_days: 1, source_url: CDN_VMA_BASE_URL }];
    }
    return [{ id: 'cdn-run-id' }];
  });

  mock.collectCdnVmaRange.mockResolvedValue({
    fromDate: '2026-11-29',
    toDate: '2026-12-02',
    arrivals: [],
    shiftings: [],
    cargos: [],
    telemetry: {
      httpRequests: 12,
      httpErrors: 0,
      latenciesMs: [200],
      avgLatencyMs: 200,
      maxLatencyMs: 200,
      pagesScanned: 1,
      outliersSkipped: 0,
      itinerariesEnriched: 4,
    },
  });

  mock.loadKnownCdnShips.mockResolvedValue(new Map());

  mock.saveCdnVmaRange.mockResolvedValue({
    runId: 'sync-run-1',
    arrivalsStored: 18,
    cdnArrivalsStored: 7,
    shiftingsStored: 4,
    cargosStored: 25,
  });
});

afterEach(() => {
  vi.useRealTimers();
  delete process.env.CRON_SECRET;
});

describe('CDN config validation', () => {
  it('accepts valid VMA source and 1-4 day interval, rejecting untrusted origins or bad intervals', () => {
    expect(
      validateCdnConfig({
        enabled: true,
        intervalDays: 1,
        runHour: 8,
        sourceUrl: 'http://tttb.cangvuhanghaidanang.gov.vn/public-kh',
      }),
    ).toEqual({
      enabled: true,
      intervalDays: 1,
      runHour: 8,
      sourceUrl: 'http://tttb.cangvuhanghaidanang.gov.vn',
    });

    expect(() =>
      validateCdnConfig({
        enabled: true,
        intervalDays: 5,
        runHour: 8,
        sourceUrl: CDN_VMA_BASE_URL,
      }),
    ).toThrow();

    expect(() =>
      validateCdnConfig({
        enabled: true,
        intervalDays: 1,
        runHour: 8,
        sourceUrl: 'https://evil.example.com',
      }),
    ).toThrow();
  });
});

describe('CDN twice-daily cron runner and route', () => {
  it('runs a 4-day rolling sync (today-3..today) at 08:05 VN and schedules 14:00 VN same day', async () => {
    const result = await runCdnDaily();
    expect(result).toEqual({
      status: 'success',
      fromDate: '2026-11-29',
      toDate: '2026-12-02',
      daysSaved: 4,
      arrivalsStored: 18,
      cdnArrivalsStored: 7,
    });
    expect(mock.collectCdnVmaRange).toHaveBeenCalledWith('2026-11-29', '2026-12-02', {
      pageSize: 100,
      maxPages: 12,
      enrichConcurrency: 5,
      baseUrl: CDN_VMA_BASE_URL,
      knownShips: expect.any(Map),
    });
    const doneCall = mock.sql.mock.calls.find(([strings]) =>
      (strings as TemplateStringsArray).join('?').includes('WITH done AS'),
    );
    expect(doneCall?.slice(1)).toContain('2026-12-02T07:00:00.000Z');
  });

  it('authorizes GET /api/cron/cdn-vessel-plans via CRON_SECRET bearer token', async () => {
    process.env.CRON_SECRET = 'top-secret-token';
    const unauthorized = await GET(new Request('https://local.test/api/cron/cdn-vessel-plans'));
    expect(unauthorized.status).toBe(401);

    const authorized = await GET(
      new Request('https://local.test/api/cron/cdn-vessel-plans?slot=morning', {
        headers: { authorization: 'Bearer top-secret-token' },
      }),
    );
    expect(authorized.status).toBe(200);
    const body = await authorized.json();
    expect(body.status).toBe('success');
    expect(body.cdnArrivalsStored).toBe(7);
  });
});
