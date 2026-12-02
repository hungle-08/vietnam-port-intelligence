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
import {
  applyShipSpecsToArrivals,
  matchVmaShipRecord,
  mergeShipSpec,
  type CdnShipSpec,
} from './ship-specs';

export type CdnCollectionTelemetry = {
  httpRequests: number;
  httpErrors: number;
  latenciesMs: number[];
  avgLatencyMs: number;
  maxLatencyMs: number;
  pagesScanned: number;
  outliersSkipped: number;
  itinerariesEnriched: number;
  shipsEnriched: number;
};

export type CdnRangeCollection = {
  fromDate: string;
  toDate: string;
  arrivals: ParsedCdnArrival[];
  shiftings: ParsedCdnShifting[];
  cargos: ParsedCdnCargo[];
  ships?: CdnShipSpec[];
  telemetry: CdnCollectionTelemetry;
};

type FetchFn = typeof fetch;

type VmaInitUrls = {
  comeUrl: string;
  shiftingUrl: string;
  cargoUrl: string;
  shipUrl: string;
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
  const shipUrl = String(initData.getVmaShip_Ship_URL ?? '');
  if (!comeUrl || !shiftingUrl || !cargoUrl) {
    throw new Error('Missing expected VMA endpoints from Da Nang getURLInit');
  }
  return { comeUrl, shiftingUrl, cargoUrl, shipUrl };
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
    knownShips?: Map<string, CdnShipSpec>;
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
  const attributedArrivals = resolveEffectiveCdnAttribution(rawArrivals, shiftings);

  // 2-tier ship spec enrichment: DB/batch cache first, then VMA ship registry by shipName + strict IMO match.
  const specsByImo = new Map<string, CdnShipSpec>(options?.knownShips ?? []);
  const discoveredShips = new Map<string, CdnShipSpec>();

  for (const a of attributedArrivals) {
    const imo = a.imoNumber?.trim();
    if (!imo) continue;
    if ((a.dwt !== null && a.dwt > 0) || (a.gt !== null && a.gt > 0) || (a.loa !== null && a.loa > 0)) {
      const merged = mergeShipSpec(specsByImo.get(imo), {
        imoNumber: imo,
        shipName: a.vesselName,
        flagCode: a.flagCode,
        dwt: a.dwt !== null && a.dwt > 0 ? a.dwt : null,
        gt: a.gt !== null && a.gt > 0 ? a.gt : null,
        loa: a.loa !== null && a.loa > 0 ? a.loa : null,
      });
      specsByImo.set(imo, merged);
      discoveredShips.set(imo, merged);
    }
  }

  // Only query VMA registry for vessels still missing DWT, GT, or LOA after cache lookup
  const toLookup = new Map<string, { imoNumber: string; vesselName: string }>();
  for (const a of attributedArrivals) {
    const imo = a.imoNumber?.trim();
    if (!imo) continue;
    const cached = specsByImo.get(imo);
    const hasDwt = (a.dwt !== null && a.dwt > 0) || (cached?.dwt !== null && (cached?.dwt ?? 0) > 0);
    const hasGt = (a.gt !== null && a.gt > 0) || (cached?.gt !== null && (cached?.gt ?? 0) > 0);
    const hasLoa = (a.loa !== null && a.loa > 0) || (cached?.loa !== null && (cached?.loa ?? 0) > 0);
    if (!hasDwt || !hasGt || !hasLoa) {
      if (!toLookup.has(imo)) {
        toLookup.set(imo, { imoNumber: imo, vesselName: a.vesselName });
      }
    }
  }

  let shipsEnriched = 0;
  if (urls.shipUrl && toLookup.size > 0) {
    await mapWithConcurrency([...toLookup.values()], enrichConcurrency, async target => {
      try {
        const body = await fetchJsonWithRetry(
          `${urls.shipUrl}&shipName=${encodeURIComponent(target.vesselName)}&start=0&end=10`,
          stats,
          fetchImpl,
          1,
        );
        const rows = Array.isArray(body.data) ? (body.data as VmaRawRecord[]) : [];
        const matched = matchVmaShipRecord(rows, target);
        if (matched) {
          const merged = mergeShipSpec(specsByImo.get(matched.imoNumber), matched);
          specsByImo.set(matched.imoNumber, merged);
          discoveredShips.set(matched.imoNumber, merged);
          shipsEnriched++;
        }
      } catch {
        // Best-effort ship enrichment; never fail the entire arrival sync
      }
    });
  }

  const arrivals = applyShipSpecsToArrivals(attributedArrivals, specsByImo);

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
    ships: [...discoveredShips.values()],
    telemetry: {
      httpRequests: stats.httpRequests,
      httpErrors: stats.httpErrors,
      latenciesMs: stats.latenciesMs,
      avgLatencyMs,
      maxLatencyMs,
      pagesScanned,
      outliersSkipped,
      itinerariesEnriched: uniqueItineraries.length,
      shipsEnriched,
    },
  };
}
