import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, {
  extractHiddenInputs,
  parseHcmInputDate,
} from '../workers/vessel-plans/index';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function gunzipJson(body: BodyInit | null | undefined, contentEncoding?: string | null): Promise<unknown> {
  if (!body) return null;
  if (contentEncoding === 'gzip') {
    const stream = new Response(body).body!.pipeThrough(new DecompressionStream('gzip'));
    const text = await new Response(stream).text();
    return JSON.parse(text);
  }
  const text = await new Response(body).text();
  return JSON.parse(text);
}

describe('extractHiddenInputs & parseHcmInputDate', () => {
  it('extracts hidden inputs with mixed quotes, arbitrary attribute order, and HTML entities', () => {
    const html = `
      <form>
        <input type="hidden" name="__VIEWSTATE" value="abc&amp;def&#39;ghi" />
        <input value='tok&quot;123' name='__EVENTVALIDATION' type='HIDDEN'>
        <input type="text" name="visible" value="skip-me" />
        <input name="__VIEWSTATEGENERATOR" type="hidden" value="CA0B0334" />
      </form>
    `;
    expect(extractHiddenInputs(html)).toEqual({
      __VIEWSTATE: "abc&def'ghi",
      __EVENTVALIDATION: 'tok"123',
      __VIEWSTATEGENERATOR: 'CA0B0334',
    });
  });

  it('extracts ISO or DMY schedule date from HCM ASP.NET inputs', () => {
    expect(parseHcmInputDate('<input id="ctl22_txtDate" value="2026-12-12" />')).toBe('2026-12-12');
    expect(parseHcmInputDate("<input value='11/12/2026' id='ctl22_txtDate_dateInput' />")).toBe('2026-12-11');
    expect(parseHcmInputDate('<html>no date</html>')).toBeNull();
  });
});

describe('vessel-plans scheduled Cloudflare Worker', () => {
  it('rejects missing secrets, non-HTTPS APP_URL, embedded credentials, and redirects without forwarding credentials', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(worker.scheduled({}, { APP_URL: 'http://example.vercel.app', CRON_SECRET: 's' })).rejects.toThrow();
    await expect(worker.scheduled({}, { APP_URL: 'https://user:pass@example.vercel.app', CRON_SECRET: 's' })).rejects.toThrow();
    await expect(worker.scheduled({}, { APP_URL: 'https://example.vercel.app', CRON_SECRET: '' })).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();

    const redirectMock = vi.fn().mockResolvedValue(
      new Response(null, { status: 302, headers: { Location: 'https://other.example/steal' } }),
    );
    vi.stubGlobal('fetch', redirectMock);
    await expect(
      worker.scheduled({}, { APP_URL: 'https://example.vercel.app', CRON_SECRET: 'secret' }),
    ).rejects.toThrow('302');
    for (const [, init] of redirectMock.mock.calls as [URL | string, RequestInit][]) {
      expect(init.redirect).toBe('manual');
    }
  });

  it('skips upstream fetches for PHP & GMD when probes return due:false while triggering CDN and Dong Nai', async () => {
    const calls: string[] = [];
    const fetchMock = vi.fn(async (input: URL | string, init?: RequestInit) => {
      const url = String(input);
      calls.push(`${init?.method ?? 'GET'} ${url}`);
      expect(init?.redirect).toBe('manual');
      expect(new Headers(init?.headers).get('authorization')).toBe('Bearer sec');
      if (url.includes('probe=1')) {
        return new Response(JSON.stringify({ due: false }), { status: 200 });
      }
      return new Response(JSON.stringify({ status: 'skipped' }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    await worker.scheduled({}, { APP_URL: 'https://example.vercel.app/', CRON_SECRET: 'sec' });

    expect(calls.sort()).toEqual([
      'GET https://example.vercel.app/api/cron/cdn-vessel-plans',
      'GET https://example.vercel.app/api/cron/dongnai-vessel-plans',
      'GET https://example.vercel.app/api/cron/gmd-vessel-plans?probe=1',
      'GET https://example.vercel.app/api/cron/php-vessel-plans?probe=1',
    ]);
  });

  it('edge-fetches PHP (4 GETs) and GMD (init GET + 3 ViewState POSTs), gzips payloads, and POSTs to Vercel', async () => {
    const phpPosted: unknown[] = [];
    const gmdPosted: unknown[] = [];
    const gmdUpstreamPostBodies: string[] = [];
    const phpUpstreamUrls: string[] = [];

    const gmdInitHtml = `<html>
      <input type="hidden" name="__VIEWSTATE" value="vs-token" />
      <input id="ctl22_txtDate" value="2026-12-12" />
      <table><tr><td>init-day</td></tr></table>
    </html>`;

    const fetchMock = vi.fn(async (input: URL | string, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();

      if (url === 'https://example.vercel.app/api/cron/cdn-vessel-plans') {
        return new Response(JSON.stringify({ status: 'success', daysSaved: 4 }), { status: 200 });
      }
      if (url === 'https://example.vercel.app/api/cron/dongnai-vessel-plans') {
        return new Response(JSON.stringify({ status: 'success', daysSaved: 4 }), { status: 200 });
      }
      if (url === 'https://example.vercel.app/api/cron/php-vessel-plans?probe=1') {
        return new Response(
          JSON.stringify({
            due: true,
            today: '2026-12-12',
            days: ['2026-12-12', '2026-12-11', '2026-12-10', '2026-12-09'],
            sourceUrl: 'https://cangvuhaiphong.gov.vn/ke-hoach-tau/',
          }),
          { status: 200 },
        );
      }
      if (url.startsWith('https://csdltau.cangvuhaiphong.gov.vn/pages/ship_plan.aspx')) {
        expect(init?.redirect).toBe('manual');
        expect(init?.cache).toBeUndefined();
        phpUpstreamUrls.push(url);
        const offset = new URL(url).searchParams.get('d');
        return new Response(`<html>php-offset-${offset}</html>`, { status: 200 });
      }
      if (url === 'https://example.vercel.app/api/cron/php-vessel-plans' && method === 'POST') {
        const headers = new Headers(init?.headers);
        expect(headers.get('authorization')).toBe('Bearer sec');
        expect(headers.get('content-encoding')).toBe('gzip');
        phpPosted.push(await gunzipJson(init?.body, headers.get('content-encoding')));
        return new Response(JSON.stringify({ status: 'success', daysSaved: 4 }), { status: 200 });
      }
      if (url === 'https://example.vercel.app/api/cron/gmd-vessel-plans?probe=1') {
        return new Response(
          JSON.stringify({
            due: true,
            today: '2026-12-12',
            fromDate: '2026-12-09',
            toDate: '2026-12-12',
            days: ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'],
            sourceUrl: 'https://cangvuhanghaitphcm.gov.vn/index.aspx?page=shipschedule&cat=3107',
          }),
          { status: 200 },
        );
      }
      if (url === 'https://cangvuhanghaitphcm.gov.vn/index.aspx?page=shipschedule&cat=3107') {
        if (method === 'GET') {
          return new Response(gmdInitHtml, { status: 200 });
        }
        const formText = String(init?.body ?? '');
        gmdUpstreamPostBodies.push(formText);
        const params = new URLSearchParams(formText);
        expect(params.get('__VIEWSTATE')).toBe('vs-token');
        expect(params.get('ctl22$btnSearch')).toBe('Tìm kiếm');
        const requestedDay = params.get('ctl22$txtDate');
        return new Response(`<html><input id="ctl22_txtDate" value="${requestedDay}" /></html>`, {
          status: 200,
        });
      }
      if (url === 'https://example.vercel.app/api/cron/gmd-vessel-plans' && method === 'POST') {
        const headers = new Headers(init?.headers);
        expect(headers.get('authorization')).toBe('Bearer sec');
        expect(headers.get('content-encoding')).toBe('gzip');
        gmdPosted.push(await gunzipJson(init?.body, headers.get('content-encoding')));
        return new Response(JSON.stringify({ status: 'success', daysSaved: 4 }), { status: 200 });
      }
      throw new Error(`Unexpected fetch: ${method} ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    await worker.scheduled({}, { APP_URL: 'https://example.vercel.app', CRON_SECRET: 'sec' });

    expect(phpUpstreamUrls.sort()).toEqual([
      'https://csdltau.cangvuhaiphong.gov.vn/pages/ship_plan.aspx?d=-1',
      'https://csdltau.cangvuhaiphong.gov.vn/pages/ship_plan.aspx?d=-2',
      'https://csdltau.cangvuhaiphong.gov.vn/pages/ship_plan.aspx?d=-3',
      'https://csdltau.cangvuhaiphong.gov.vn/pages/ship_plan.aspx?d=0',
    ]);
    expect(phpPosted).toEqual([
      {
        pages: [
          { day: '2026-12-12', html: '<html>php-offset-0</html>' },
          { day: '2026-12-11', html: '<html>php-offset--1</html>' },
          { day: '2026-12-10', html: '<html>php-offset--2</html>' },
          { day: '2026-12-09', html: '<html>php-offset--3</html>' },
        ],
        fetchErrors: [],
      },
    ]);

    expect(gmdUpstreamPostBodies).toHaveLength(3);
    expect(gmdPosted).toHaveLength(1);
    const gmdBody = gmdPosted[0] as { pages: Array<{ day: string; html: string }>; fetchErrors: unknown[] };
    expect(gmdBody.pages.map(p => p.day).sort()).toEqual([
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
    ]);
    expect(gmdBody.fetchErrors).toEqual([]);
  });

  it('still POSTs empty pages + fetchErrors on total Edge failure, finishes all sibling jobs, and rejects naming failed job', async () => {
    const completedSiblings: string[] = [];
    let phpPostPayload: unknown = null;

    const fetchMock = vi.fn(async (input: URL | string, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();

      if (url === 'https://example.vercel.app/api/cron/cdn-vessel-plans') {
        completedSiblings.push('cdn');
        return new Response(JSON.stringify({ status: 'success' }), { status: 200 });
      }
      if (url === 'https://example.vercel.app/api/cron/dongnai-vessel-plans') {
        completedSiblings.push('dongnai');
        return new Response(JSON.stringify({ status: 'success' }), { status: 200 });
      }
      if (url === 'https://example.vercel.app/api/cron/gmd-vessel-plans?probe=1') {
        completedSiblings.push('gmd');
        return new Response(JSON.stringify({ due: false }), { status: 200 });
      }
      if (url === 'https://example.vercel.app/api/cron/php-vessel-plans?probe=1') {
        return new Response(
          JSON.stringify({
            due: true,
            today: '2026-12-12',
            days: ['2026-12-12', '2026-12-11'],
            sourceUrl: 'https://cangvuhaiphong.gov.vn/ke-hoach-tau/',
          }),
          { status: 200 },
        );
      }
      if (url.startsWith('https://csdltau.cangvuhaiphong.gov.vn/')) {
        throw new DOMException('timed out', 'TimeoutError');
      }
      if (url === 'https://example.vercel.app/api/cron/php-vessel-plans' && method === 'POST') {
        const headers = new Headers(init?.headers);
        phpPostPayload = await gunzipJson(init?.body, headers.get('content-encoding'));
        return new Response(JSON.stringify({ status: 'failed', daysSaved: 0 }), { status: 502 });
      }
      throw new Error(`Unexpected fetch: ${method} ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      worker.scheduled({}, { APP_URL: 'https://example.vercel.app', CRON_SECRET: 'sec' }),
    ).rejects.toThrow(/php/i);

    expect(completedSiblings.sort()).toEqual(['cdn', 'dongnai', 'gmd']);
    expect(phpPostPayload).toEqual({
      pages: [],
      fetchErrors: [
        { day: '2026-12-12', error: 'TimeoutError' },
        { day: '2026-12-11', error: 'TimeoutError' },
      ],
    });
  });

  it('removes all vessel crons from vercel.json', () => {
    const config = JSON.parse(readFileSync('vercel.json', 'utf8')) as { crons?: unknown[] };
    expect(config.crons ?? []).toEqual([]);
  });
});
