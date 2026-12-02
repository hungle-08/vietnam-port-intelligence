/**
 * One-time / on-demand script to backfill missing DWT, GT, and LOA on existing
 * `cdn_vma_arrivals` rows using the 2-tier cache (`cdn_vma_ships` -> VMA `getVmaShip_Ship_URL`).
 *
 * Usage:
 *   npm run cdn:enrich-dwt
 */
import { readFileSync } from 'node:fs';
import { neon } from '@neondatabase/serverless';
import { CDN_VMA_BASE_URL, CDN_VMA_INIT_PATH } from '../src/lib/cdn/config';
import type { VmaRawRecord } from '../src/lib/cdn/parse';
import { loadKnownCdnShips, saveCdnShips } from '../src/lib/cdn/repository';
import { matchVmaShipRecord, mergeShipSpec, type CdnShipSpec } from '../src/lib/cdn/ship-specs';

function resolveDatabaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  try {
    const envText = readFileSync('.env.local', 'utf8');
    const match = envText.match(/^DATABASE_URL=["']?([^"'\n]+)["']?/m);
    if (match?.[1]) return match[1];
  } catch {
    // ignore
  }
  throw new Error('Missing DATABASE_URL. Configure .env.local first.');
}

async function fetchJson(url: string): Promise<VmaRawRecord> {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; VietnamPortIntelligence/1.0)',
      Accept: 'application/json, text/plain, */*',
    },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const text = await res.text();
  return text.trim() ? (JSON.parse(text) as VmaRawRecord) : {};
}

async function main() {
  const sql = neon(resolveDatabaseUrl());

  const [beforeStats] = (await sql`
    SELECT
      COUNT(*) FILTER (WHERE is_cdn_berth)::int AS cdn_total,
      COUNT(*) FILTER (WHERE is_cdn_berth AND dwt IS NULL)::int AS cdn_missing_dwt,
      SUM(dwt) FILTER (WHERE is_cdn_berth)::double precision AS cdn_dwt_sum,
      COUNT(*) FILTER (WHERE dwt IS NULL OR gt IS NULL OR loa IS NULL)::int AS all_missing_specs
    FROM cdn_vma_arrivals
  `) as Array<{
    cdn_total: number;
    cdn_missing_dwt: number;
    cdn_dwt_sum: number | null;
    all_missing_specs: number;
  }>;

  console.log('=== BEFORE ENRICHMENT ===');
  console.log(beforeStats);

  const missingRows = (await sql`
    SELECT schedule_id, vessel_name, imo_number, dwt, gt, loa
    FROM cdn_vma_arrivals
    WHERE dwt IS NULL OR gt IS NULL OR loa IS NULL
  `) as Array<{
    schedule_id: number;
    vessel_name: string;
    imo_number: string | null;
    dwt: number | null;
    gt: number | null;
    loa: number | null;
  }>;

  if (!missingRows.length) {
    console.log('No rows missing DWT/GT/LOA. Nothing to do.');
    return;
  }

  const specsByImo = await loadKnownCdnShips(sql);
  console.log(`Loaded ${specsByImo.size} cached ships from cdn_vma_ships.`);

  // Identify IMOs still missing DWT, GT, or LOA in cache
  const toLookup = new Map<string, { imoNumber: string; vesselName: string }>();
  for (const row of missingRows) {
    const imo = row.imo_number?.trim();
    if (!imo) continue;
    const cached = specsByImo.get(imo);
    const hasDwt = (row.dwt !== null && Number(row.dwt) > 0) || (cached?.dwt ?? 0) > 0;
    const hasGt = (row.gt !== null && Number(row.gt) > 0) || (cached?.gt ?? 0) > 0;
    const hasLoa = (row.loa !== null && Number(row.loa) > 0) || (cached?.loa ?? 0) > 0;
    if (!hasDwt || !hasGt || !hasLoa) {
      if (!toLookup.has(imo)) {
        toLookup.set(imo, { imoNumber: imo, vesselName: row.vessel_name });
      }
    }
  }

  const newlyDiscovered: CdnShipSpec[] = [];
  if (toLookup.size > 0) {
    const init = await fetchJson(`${CDN_VMA_BASE_URL}${CDN_VMA_INIT_PATH}`);
    const shipUrl = String(init.getVmaShip_Ship_URL ?? '');
    if (!shipUrl) throw new Error('Missing getVmaShip_Ship_URL from VMA getURLInit');

    console.log(`Querying VMA ship registry for ${toLookup.size} unique IMOs...`);
    const targets = [...toLookup.values()];
    let cursor = 0;
    const concurrency = 5;
    await Promise.all(
      Array.from({ length: Math.min(concurrency, targets.length) }, async () => {
        while (cursor < targets.length) {
          const target = targets[cursor++];
          try {
            const body = await fetchJson(
              `${shipUrl}&shipName=${encodeURIComponent(target.vesselName)}&start=0&end=10`,
            );
            const rows = Array.isArray(body.data) ? (body.data as VmaRawRecord[]) : [];
            const matched = matchVmaShipRecord(rows, target);
            if (matched) {
              const merged = mergeShipSpec(specsByImo.get(matched.imoNumber), matched);
              specsByImo.set(matched.imoNumber, merged);
              newlyDiscovered.push(merged);
              console.log(
                `  [HIT] ${target.vesselName} (${matched.imoNumber}) -> DWT=${matched.dwt}, GT=${matched.gt}, LOA=${matched.loa}`,
              );
            } else {
              console.log(`  [MISS] ${target.vesselName} (${target.imoNumber})`);
            }
          } catch (err) {
            console.warn(`  [ERR] ${target.vesselName}: ${err instanceof Error ? err.message : err}`);
          }
        }
      }),
    );

    if (newlyDiscovered.length > 0) {
      await saveCdnShips(sql, newlyDiscovered);
      console.log(`Saved ${newlyDiscovered.length} ship specs into cdn_vma_ships.`);
    }
  }

  // Apply enriched specs back to cdn_vma_arrivals in a single atomic SQL UPDATE via cdn_vma_ships
  const updated = (await sql`
    UPDATE cdn_vma_arrivals a
    SET
      dwt = COALESCE(a.dwt, s.dwt),
      gt = COALESCE(a.gt, s.gt),
      loa = COALESCE(a.loa, s.loa),
      updated_at = now()
    FROM cdn_vma_ships s
    WHERE a.imo_number = s.imo_number
      AND (
        (a.dwt IS NULL AND s.dwt IS NOT NULL)
        OR (a.gt IS NULL AND s.gt IS NOT NULL)
        OR (a.loa IS NULL AND s.loa IS NOT NULL)
      )
    RETURNING a.schedule_id
  `) as Array<{ schedule_id: number }>;

  console.log(`Updated ${updated.length} rows in cdn_vma_arrivals.`);

  const [afterStats] = (await sql`
    SELECT
      COUNT(*) FILTER (WHERE is_cdn_berth)::int AS cdn_total,
      COUNT(*) FILTER (WHERE is_cdn_berth AND dwt IS NULL)::int AS cdn_missing_dwt,
      SUM(dwt) FILTER (WHERE is_cdn_berth)::double precision AS cdn_dwt_sum,
      COUNT(*) FILTER (WHERE dwt IS NULL OR gt IS NULL OR loa IS NULL)::int AS all_missing_specs
    FROM cdn_vma_arrivals
  `) as Array<{
    cdn_total: number;
    cdn_missing_dwt: number;
    cdn_dwt_sum: number | null;
    all_missing_specs: number;
  }>;

  console.log('=== AFTER ENRICHMENT ===');
  console.log(afterStats);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
