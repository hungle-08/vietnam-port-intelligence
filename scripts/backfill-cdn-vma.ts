import { db } from './db-runtime';
import { collectCdnVmaRange } from '../src/lib/cdn/collect';
import { loadKnownCdnShips, saveCdnVmaRange } from '../src/lib/cdn/repository';
import { validateDay, vietnamDay } from '../src/lib/php/config';

const option = (name: string, fallback: string) => {
  const i = process.argv.indexOf(name);
  return i < 0 ? fallback : (process.argv[i + 1] ?? '');
};

async function main() {
  const fromDate = validateDay(option('--from', '2026-01-01'));
  const toDate = validateDay(option('--to', vietnamDay()));
  if (fromDate > toDate) throw new Error('Invalid backfill range: --from must be <= --to');

  const sql = db();
  const knownShips = await loadKnownCdnShips(sql);

  console.log(
    `Collecting Da Nang VMA schedules from ${fromDate} to ${toDate} (${knownShips.size} cached IMO ships)...`,
  );
  const collection = await collectCdnVmaRange(fromDate, toDate, {
    pageSize: 100,
    maxPages: 150,
    enrichConcurrency: 6,
    knownShips,
  });
  console.log(
    `Collected ${collection.arrivals.length} arrivals (${collection.arrivals.filter(a => a.isCdnBerth).length} CDN Tien Sa), ` +
      `${collection.shiftings.length} shiftings, ${collection.cargos.length} cargo rows ` +
      `(${collection.telemetry.httpRequests} HTTP requests, ${collection.telemetry.httpErrors} errors, ` +
      `avg ${collection.telemetry.avgLatencyMs}ms, max ${collection.telemetry.maxLatencyMs}ms).`,
  );

  const saved = await saveCdnVmaRange(sql, collection, `CLI backfill ${fromDate}..${toDate}`);
  console.log(JSON.stringify({ fromDate, toDate, ...saved, telemetry: {
    httpRequests: collection.telemetry.httpRequests,
    httpErrors: collection.telemetry.httpErrors,
    avgLatencyMs: collection.telemetry.avgLatencyMs,
    maxLatencyMs: collection.telemetry.maxLatencyMs,
    pagesScanned: collection.telemetry.pagesScanned,
    outliersSkipped: collection.telemetry.outliersSkipped,
    itinerariesEnriched: collection.telemetry.itinerariesEnriched,
  } }, null, 2));
}

main().catch(err => {
  console.error('CDN VMA backfill failed:', err instanceof Error ? err.message : 'Unknown error');
  process.exitCode = 1;
});
