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

import { GMD_HCM_SOURCE_URL } from '../src/lib/gmd/config';
import { probeGmdDaily, runGmdDaily } from '../src/lib/gmd/jobs';
import { GET, POST } from '../src/app/api/cron/gmd-vessel-plans/route';

function sampleGmdHtml(day: string, vessel = 'CMA CGM MARCO POLO'): string {
  const [y, m, d] = day.split('-');
  return `<!doctype html><html><body>
    <input id="ctl22_txtDate" value="${day}" />
    <input id="ctl22_txtDate_dateInput" value="${d}/${m}/${y}" />
    <table>
      <tr>
        <td>STT</td><td>Tên tàu</td><td>Quốc tịch</td><td>Hô hiệu</td><td>DWT</td><td>LOA</td><td>Mớn nước</td><td>Hàng hóa</td><td>Vị trí neo đậu</td><td>Dự kiến đến</td><td>Từ</td><td>Đến</td><td>Đại lý</td><td>Luồng</td>
      </tr>
      <tr>
        <td>1</td><td>${vessel}</td><td>MALTA</td><td>9HA1234</td><td>187,625</td><td>396</td><td>14.5</td><td>Container</td><td>GEMADEPT-TERMINAL LINK</td><td>08:30</td><td>SG</td><td>VN</td><td>CMA</td><td>Vung Tau</td>
      </tr>
    </table>
  </body></html>`;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] });
  // 2026-12-12 08:05 Vietnam time (01:05Z)
  vi.setSystemTime(new Date('2026-12-12T01:05:00Z'));

  mock.sql.mockImplementation(async (strings: TemplateStringsArray) => {
    const query = strings.join('?');
    if (query.includes('WITH claim AS')) {
      return [{ revision: 1, interval_days: 1, source_url: GMD_HCM_SOURCE_URL }];
    }
    return [{ id: 'gmd-run-id' }];
  });

  mock.saveHcmVtpRange.mockImplementation(async (_sql, collection) => ({
    runId: 'gmd-sync-1',
    daysSaved: collection.days.length,
    arrivalsStored: collection.days.reduce((s: number, d: { arrivals: unknown[] }) => s + d.arrivals.length, 0),
    gemalinkStored: collection.days.reduce((s: number, d: { arrivals: unknown[] }) => s + d.arrivals.length, 0),
  }));
});

afterEach(() => {
  vi.useRealTimers();
  delete process.env.CRON_SECRET;
});

describe('GMD probe & prefetched Edge-fetch ingest', () => {
  it('probes due status and returns ordered 4-day window when due, or due:false otherwise', async () => {
    mock.sql.mockResolvedValueOnce([{ source_url: GMD_HCM_SOURCE_URL }]);
    expect(await probeGmdDaily()).toEqual({
      due: true,
      today: '2026-12-12',
      fromDate: '2026-12-09',
      toDate: '2026-12-12',
      days: ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'],
      sourceUrl: GMD_HCM_SOURCE_URL,
    });

    mock.sql.mockResolvedValueOnce([]);
    expect(await probeGmdDaily()).toEqual({ due: false });
  });

  it('parses prefetched HTML without calling collectHcmVtpRange, ignores out-of-window days, and advances next_run_at', async () => {
    const days = ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'];
    const pages = [
      ...days.map(day => ({ day, html: sampleGmdHtml(day) })),
      { day: '2026-11-01', html: sampleGmdHtml('2026-11-01', 'OUT OF WINDOW VESSEL') },
    ];

    const result = await runGmdDaily({ prefetched: { pages, fetchErrors: [] } });
    expect(result).toEqual({
      status: 'success',
      fromDate: '2026-12-09',
      toDate: '2026-12-12',
      daysSaved: 4,
      arrivalsStored: 4,
      gemalinkStored: 4,
    });
    expect(mock.collectHcmVtpRange).not.toHaveBeenCalled();

    const savedCollection = mock.saveHcmVtpRange.mock.calls[0][1];
    expect(savedCollection.days.map((d: { planDate: string }) => d.planDate)).toEqual(days);
    expect(savedCollection.failedDays).toEqual([]);

    const doneCall = mock.sql.mock.calls.find(([strings]) =>
      (strings as TemplateStringsArray).join('?').includes('WITH done AS'),
    );
    expect(doneCall?.slice(1)).toContain('2026-12-12T07:00:00.000Z');
  });

  it('treats date-mismatched pages and empty pages with fetchErrors as failed and keeps next_run_at unchanged', async () => {
    const result = await runGmdDaily({
      prefetched: {
        pages: [{ day: '2026-12-12', html: sampleGmdHtml('2026-12-01') }],
        fetchErrors: [{ day: '2026-12-11', error: 'TimeoutError' }],
      },
    });

    expect(result).toEqual({
      status: 'failed',
      fromDate: '2026-12-09',
      toDate: '2026-12-12',
      daysSaved: 0,
    });

    const doneCall = mock.sql.mock.calls.find(([strings]) =>
      (strings as TemplateStringsArray).join('?').includes('WITH done AS'),
    );
    const params = doneCall?.slice(1) ?? [];
    expect(params.some(v => typeof v === 'string' && v.includes('TimeoutError'))).toBe(true);
    // failed=true => !failed is false so next_run_at is NOT advanced
    expect(params).toContain(false);
  });

  it('rejects HTML pages missing schedule date inputs instead of wiping stored arrivals as empty', async () => {
    const softErrorHtml = '<!doctype html><html><body><h1>503 Maintenance</h1></body></html>';
    const result = await runGmdDaily({
      prefetched: {
        pages: ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'].map(day => ({
          day,
          html: softErrorHtml,
        })),
        fetchErrors: [],
      },
    });

    expect(result).toEqual({
      status: 'failed',
      fromDate: '2026-12-09',
      toDate: '2026-12-12',
      daysSaved: 0,
    });
    const savedCollection = mock.saveHcmVtpRange.mock.calls[0][1];
    expect(savedCollection.days).toEqual([]);
    expect(savedCollection.failedDays).toEqual([
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
    ]);
  });

  it('marks partial GMD failures as failed, preserves diagnostics, and keeps next_run_at due for retry', async () => {
    const result = await runGmdDaily({
      prefetched: {
        pages: [
          { day: '2026-12-12', html: sampleGmdHtml('2026-12-12') },
          { day: '2026-12-11', html: sampleGmdHtml('2026-12-11') },
        ],
        fetchErrors: [
          { day: '2026-12-10', error: 'TimeoutError' },
          { day: '2026-12-09', error: 'HTTP 503' },
        ],
      },
    });

    expect(result).toEqual({
      status: 'failed',
      fromDate: '2026-12-09',
      toDate: '2026-12-12',
      daysSaved: 2,
    });

    const doneCall = mock.sql.mock.calls.find(([strings]) =>
      (strings as TemplateStringsArray).join('?').includes('WITH done AS'),
    );
    const params = doneCall?.slice(1) ?? [];
    expect(params.some(v => typeof v === 'string' && v.includes('TimeoutError'))).toBe(true);
    expect(params).toContain('failed');
    expect(params).toContain(false);
  });
});

describe('GMD cron route GET ?probe=1 and POST', () => {
  it('authorizes GET ?probe=1 via CRON_SECRET and returns probe result with no-store', async () => {
    process.env.CRON_SECRET = 'gmd-secret';
    const unauthorized = await GET(new Request('https://local.test/api/cron/gmd-vessel-plans?probe=1'));
    expect(unauthorized.status).toBe(401);

    mock.sql.mockResolvedValueOnce([{ source_url: GMD_HCM_SOURCE_URL }]);
    const res = await GET(
      new Request('https://local.test/api/cron/gmd-vessel-plans?probe=1', {
        headers: { authorization: 'Bearer gmd-secret' },
      }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({
      due: true,
      today: '2026-12-12',
      fromDate: '2026-12-09',
      toDate: '2026-12-12',
      days: ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'],
      sourceUrl: GMD_HCM_SOURCE_URL,
    });
  });

  it('authorizes POST, rejects bad payloads with 400, accepts gzipped JSON, and returns 200 or 502', async () => {
    process.env.CRON_SECRET = 'gmd-secret';
    expect(
      (await POST(new Request('https://local.test/api/cron/gmd-vessel-plans', { method: 'POST', body: '{}' }))).status,
    ).toBe(401);

    expect(
      (
        await POST(
          new Request('https://local.test/api/cron/gmd-vessel-plans', {
            method: 'POST',
            headers: { authorization: 'Bearer gmd-secret' },
            body: '{"pages":"invalid"}',
          }),
        )
      ).status,
    ).toBe(400);

    const payload = {
      pages: ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'].map(day => ({
        day,
        html: sampleGmdHtml(day),
      })),
      fetchErrors: [],
    };
    const compressed = new Uint8Array(
      await new Response(
        new Blob([JSON.stringify(payload)]).stream().pipeThrough(new CompressionStream('gzip')),
      ).arrayBuffer(),
    );
    const okRes = await POST(
      new Request('https://local.test/api/cron/gmd-vessel-plans', {
        method: 'POST',
        headers: {
          authorization: 'Bearer gmd-secret',
          'content-encoding': 'gzip',
        },
        body: compressed,
      }),
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('cache-control')).toBe('no-store');
    const okBody = await okRes.json();
    expect(okBody.status).toBe('success');
    expect(okBody.daysSaved).toBe(4);

    const failRes = await POST(
      new Request('https://local.test/api/cron/gmd-vessel-plans', {
        method: 'POST',
        headers: { authorization: 'Bearer gmd-secret' },
        body: JSON.stringify({
          pages: [],
          fetchErrors: [{ day: '2026-12-12', error: 'TimeoutError' }],
        }),
      }),
    );
    expect(failRes.status).toBe(502);
  });
});
