import { db } from './db-runtime';
import { collectDongNaiVmaRange } from '../src/lib/dongnai/collect';
import { isPdnGoDauTerminal } from '../src/lib/dongnai/config';
import { loadKnownDongNaiShips, saveDongNaiVmaRange } from '../src/lib/dongnai/repository';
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
  const knownShips = await loadKnownDongNaiShips(sql);

  console.log(
    `Collecting Dong Nai Maritime Authority (VMA) schedules from ${fromDate} to ${toDate} (${knownShips.size} cached IMO ships)...`,
  );
  const collection = await collectDongNaiVmaRange(fromDate, toDate, {
    pageSize: 100,
    maxPages: 150,
    enrichConcurrency: 6,
    knownShips,
  });

  const pdnCount = collection.arrivals.filter(a => isPdnGoDauTerminal(a.terminalCode)).length;
  const papCount = collection.arrivals.filter(a => a.terminalCode === 'PAP_PHUOC_AN').length;
  console.log(
    `Collected ${collection.arrivals.length} regional arrivals (${pdnCount} PDN Go Dau A/B, ${papCount} PAP Phuoc An), ` +
      `${collection.shiftings.length} shiftings, ${collection.cargos.length} cargo rows ` +
      `(${collection.telemetry.httpRequests} HTTP requests, ${collection.telemetry.httpErrors} errors, ` +
      `avg ${collection.telemetry.avgLatencyMs}ms, max ${collection.telemetry.maxLatencyMs}ms).`,
  );

  const saved = await saveDongNaiVmaRange(sql, collection, `CLI backfill ${fromDate}..${toDate}`);
  console.log(
    JSON.stringify(
      {
        fromDate,
        toDate,
        ...saved,
        telemetry: {
          httpRequests: collection.telemetry.httpRequests,
          httpErrors: collection.telemetry.httpErrors,
          avgLatencyMs: collection.telemetry.avgLatencyMs,
          maxLatencyMs: collection.telemetry.maxLatencyMs,
          pagesScanned: collection.telemetry.pagesScanned,
          outliersSkipped: collection.telemetry.outliersSkipped,
          itinerariesEnriched: collection.telemetry.itinerariesEnriched,
          shipsEnriched: collection.telemetry.shipsEnriched,
        },
      },
      null,
      2,
    ),
  );
}

main().catch(err => {
  console.error(
    'Dong Nai VMA backfill failed:',
    err instanceof Error ? err.message : 'Unknown error',
  );
  process.exitCode = 1;
});
