import { CDN_VMA_BASE_URL, CDN_VMA_INIT_PATH } from './config';
import {
  parseCdnArrival,
  parseCdnCargo,
  parseCdnShifting,
  parseVmaDateTime,
  resolveEffectiveCdnAttribution,
  type ParsedCdnArrival,
  type ParsedCdnCargo,
  type ParsedCdnShifting,
  type VmaRawRecord,
} from './parse';

export type CdnCollectionTelemetry = {
  httpRequests: number;
  httpErrors: number;
  latenciesMs: number[];
  avgLatencyMs: number;
  maxLatencyMs: number;
  pagesScanned: number;
  outliersSkipped: number;
  itinerariesEnriched: number;
};

export type CdnRangeCollection = {
  fromDate: string;
  toDate: string;
  arrivals: ParsedCdnArrival[];
  shiftings: ParsedCdnShifting[];
  cargos: ParsedCdnCargo[];
  telemetry: CdnCollectionTelemetry;
};

type FetchFn = typeof fetch;

type VmaInitUrls = {
  comeUrl: string;
  shiftingUrl: string;
  cargoUrl: string;
};

async function fetchJsonWithRetry(
  url: string,
  stats: { httpRequests: number; httpErrors: number; latenciesMs: number[] },
  fetchImpl: FetchFn = fetch,
  retries = 2,
): Promise<VmaRawRecord> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const t0 = Date.now();
    stats.httpRequests++;
    try {
      const res = await fetchImpl(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; VietnamPortIntelligence/1.0)',
          Accept: 'application/json, text/plain, */*',
        },
        signal: AbortSignal.timeout(25_000),
      });
      stats.latenciesMs.push(Date.now() - t0);
      if (!res.ok) {
        stats.httpErrors++;
        throw new Error(`HTTP ${res.status} for ${url}`);
      }
      const text = await res.text();
      if (!text.trim()) return { total: 0, data: [] };
      return JSON.parse(text) as VmaRawRecord;
    } catch (err) {
      stats.httpErrors++;
      lastError = err;
      if (attempt < retries) {
        await new Promise(resolve => setTimeout(resolve, 600 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

async function resolveVmaInitUrls(
  stats: { httpRequests: number; httpErrors: number; latenciesMs: number[] },
  fetchImpl: FetchFn = fetch,
  baseUrl: string = CDN_VMA_BASE_URL,
): Promise<VmaInitUrls> {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const initData = await fetchJsonWithRetry(
    `${cleanBase}${CDN_VMA_INIT_PATH}`,
    stats,
    fetchImpl,
  );
  const comeUrl = String(initData.getVmaItinerarySchedule_Come_URL ?? '');
  const shiftingUrl = String(initData.getVmaScheduleShiftingURL ?? '');
  const cargoUrl = String(initData.getVmaScheduleCargolistURL ?? '');
  if (!comeUrl || !shiftingUrl || !cargoUrl) {
    throw new Error('Missing expected VMA endpoints from Da Nang getURLInit');
  }
  return { comeUrl, shiftingUrl, cargoUrl };
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx]);
    }
  });
  await Promise.all(runners);
  return results;
}

export async function collectCdnVmaRange(
  fromDate: string,
  toDate: string,
  options?: {
    pageSize?: number;
    maxPages?: number;
    enrichConcurrency?: number;
    fetchImpl?: FetchFn;
    baseUrl?: string;
  },
): Promise<CdnRangeCollection> {
  const pageSize = options?.pageSize ?? 100;
  const maxPages = options?.maxPages ?? 40;
  const enrichConcurrency = options?.enrichConcurrency ?? 5;
  const fetchImpl = options?.fetchImpl ?? fetch;

  const stats = { httpRequests: 0, httpErrors: 0, latenciesMs: [] as number[] };
  const urls = await resolveVmaInitUrls(stats, fetchImpl, options?.baseUrl);

  const arrivalById = new Map<number, ParsedCdnArrival>();
  let pagesScanned = 0;
  let outliersSkipped = 0;

  for (let pageIndex = 0; pageIndex < maxPages; pageIndex++) {
    const start = pageIndex * pageSize;
    const end = start + pageSize;
    const pageUrl = `${urls.comeUrl}&start=${start}&end=${end}&noticeShipType=1`;
    const body = await fetchJsonWithRetry(pageUrl, stats, fetchImpl);
    const rows = Array.isArray(body.data) ? (body.data as VmaRawRecord[]) : [];
    pagesScanned++;
    if (!rows.length) break;

    let inRange = 0;
    let olderThanRange = 0;
    for (const raw of rows) {
      const parsedDt = parseVmaDateTime(raw.timeOfArrival);
      if (!parsedDt) {
        outliersSkipped++;
        continue;
      }
      if (parsedDt.date > toDate) continue;
      if (parsedDt.date < fromDate) {
        olderThanRange++;
        continue;
      }
      const parsed = parseCdnArrival(raw);
      if (parsed) {
        arrivalById.set(parsed.scheduleId, parsed);
        inRange++;
      }
    }

    // VMA returns arrivals sorted newest-first; once a full page is strictly older than fromDate, stop walking.
    if (olderThanRange >= Math.floor(rows.length * 0.6) && inRange === 0) break;
  }

  const rawArrivals = [...arrivalById.values()];
  const uniqueItineraries = [...new Set(rawArrivals.map(a => a.itineraryNo).filter((v): v is string => Boolean(v)))];

  const shiftingById = new Map<number, ParsedCdnShifting>();
  const cargoById = new Map<number, ParsedCdnCargo>();

  await mapWithConcurrency(uniqueItineraries, enrichConcurrency, async itineraryNo => {
    const encoded = encodeURIComponent(itineraryNo);
    const [shiftBody, cargoBody] = await Promise.all([
      fetchJsonWithRetry(`${urls.shiftingUrl}&itineraryNo=${encoded}&start=0&end=50`, stats, fetchImpl),
      fetchJsonWithRetry(`${urls.cargoUrl}&itineraryNo=${encoded}&start=0&end=100`, stats, fetchImpl),
    ]);

    const shiftRows = Array.isArray(shiftBody.data) ? (shiftBody.data as VmaRawRecord[]) : [];
    for (const raw of shiftRows) {
      const parsed = parseCdnShifting(raw);
      if (parsed) shiftingById.set(parsed.shiftingId, parsed);
    }

    const cargoRows = Array.isArray(cargoBody.data) ? (cargoBody.data as VmaRawRecord[]) : [];
    for (const raw of cargoRows) {
      const parsed = parseCdnCargo(raw);
      if (parsed) cargoById.set(parsed.cargolistId, parsed);
    }
  });

  const shiftings = [...shiftingById.values()];
  const cargos = [...cargoById.values()];
  const arrivals = resolveEffectiveCdnAttribution(rawArrivals, shiftings);

  const avgLatencyMs = stats.latenciesMs.length
    ? Math.round(stats.latenciesMs.reduce((a, b) => a + b, 0) / stats.latenciesMs.length)
    : 0;
  const maxLatencyMs = stats.latenciesMs.length ? Math.max(...stats.latenciesMs) : 0;

  return {
    fromDate,
    toDate,
    arrivals,
    shiftings,
    cargos,
    telemetry: {
      httpRequests: stats.httpRequests,
      httpErrors: stats.httpErrors,
      latenciesMs: stats.latenciesMs,
      avgLatencyMs,
      maxLatencyMs,
      pagesScanned,
      outliersSkipped,
      itinerariesEnriched: uniqueItineraries.length,
    },
  };
}
