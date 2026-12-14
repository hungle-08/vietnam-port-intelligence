import * as cheerio from 'cheerio';
import { addDays } from '@/lib/php/config';
import { GMD_HCM_SOURCE_URL } from './config';
import { parseHcmArrivalsHtml, parseHcmScheduleDate, type ParsedHcmArrival } from './parse';

export type HcmDayCollection = {
  planDate: string;
  arrivals: ParsedHcmArrival[];
};

export type HcmRangeCollection = {
  fromDate: string;
  toDate: string;
  days: HcmDayCollection[];
  failedDays: string[];
  telemetry: {
    httpRequests: number;
    httpErrors: number;
    avgLatencyMs: number;
  };
};

type FetchFn = typeof fetch;

function extractHiddenFields(html: string): Record<string, string> {
  const $ = cheerio.load(html);
  const fields: Record<string, string> = {};
  $('input[type="hidden"]').each((_, el) => {
    const name = $(el).attr('name');
    if (name) fields[name] = $(el).attr('value') ?? '';
  });
  return fields;
}

async function fetchHtmlWithRetry(
  url: string,
  init: RequestInit,
  stats: { httpRequests: number; httpErrors: number; latenciesMs: number[] },
  fetchImpl: FetchFn,
  retries = 2,
): Promise<string> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const t0 = Date.now();
    stats.httpRequests++;
    try {
      const res = await fetchImpl(url, {
        ...init,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; VietnamPortIntelligence/1.0)',
          ...(init.headers ?? {}),
        },
        signal: AbortSignal.timeout(20_000),
      });
      stats.latenciesMs.push(Date.now() - t0);
      if (!res.ok) {
        stats.httpErrors++;
        throw new Error(`HTTP ${res.status}`);
      }
      return await res.text();
    } catch (err) {
      stats.httpErrors++;
      lastError = err;
      if (attempt < retries) {
        await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

export async function collectHcmVtpRange(
  fromDate: string,
  toDate: string,
  options?: {
    sourceUrl?: string;
    concurrency?: number;
    fetchImpl?: FetchFn;
  },
): Promise<HcmRangeCollection> {
  const sourceUrl = options?.sourceUrl?.trim() || GMD_HCM_SOURCE_URL;
  const concurrency = options?.concurrency ?? 3;
  const fetchImpl = options?.fetchImpl ?? fetch;
  const stats = { httpRequests: 0, httpErrors: 0, latenciesMs: [] as number[] };

  // Build ordered date list fromDate..toDate
  const dateList: string[] = [];
  for (let d = fromDate; d <= toDate; d = addDays(d, 1)) {
    dateList.push(d);
    if (dateList.length > 400) break;
  }

  // Initial GET to obtain ASP.NET ViewState & current default day
  const initHtml = await fetchHtmlWithRetry(sourceUrl, { method: 'GET' }, stats, fetchImpl);
  const initDate = parseHcmScheduleDate(initHtml);
  const hiddenFields = extractHiddenFields(initHtml);

  const days: HcmDayCollection[] = [];
  const failedDays: string[] = [];

  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, dateList.length) }, async () => {
      while (cursor < dateList.length) {
        const planDate = dateList[cursor++];
        try {
          let html: string;
          if (initDate === planDate) {
            html = initHtml;
          } else {
            const [y, m, d] = planDate.split('-');
            const dmy = `${d}/${m}/${y}`;
            const form = new URLSearchParams();
            for (const [k, v] of Object.entries(hiddenFields)) {
              form.set(k, v);
            }
            form.set('ctl22$txtDate', planDate);
            form.set('ctl22$txtDate$dateInput', dmy);
            form.set(
              'ctl22_txtDate_dateInput_ClientState',
              JSON.stringify({
                enabled: true,
                emptyMessage: '',
                validationText: `${planDate}-00-00-00`,
                valueAsString: `${planDate}-00-00-00`,
                minDateStr: '1980-01-01-00-00-00',
                maxDateStr: '2099-12-30-00-00-00',
                lastSetTextBoxValue: dmy,
              }),
            );
            form.set('ctl22$btnSearch', 'Tìm kiếm');

            html = await fetchHtmlWithRetry(
              sourceUrl,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: form.toString(),
              },
              stats,
              fetchImpl,
            );
          }

          const returnedDate = parseHcmScheduleDate(html);
          if (!returnedDate || returnedDate !== planDate) {
            throw new Error(`Date mismatch: requested ${planDate}, got ${returnedDate ?? 'none'}`);
          }

          const arrivals = parseHcmArrivalsHtml(html, planDate);
          days.push({ planDate, arrivals });
        } catch {
          failedDays.push(planDate);
        }
      }
    }),
  );

  days.sort((a, b) => a.planDate.localeCompare(b.planDate));
  failedDays.sort();

  const avgLatencyMs = stats.latenciesMs.length
    ? Math.round(stats.latenciesMs.reduce((a, b) => a + b, 0) / stats.latenciesMs.length)
    : 0;

  return {
    fromDate,
    toDate,
    days,
    failedDays,
    telemetry: {
      httpRequests: stats.httpRequests,
      httpErrors: stats.httpErrors,
      avgLatencyMs,
    },
  };
}
