/**
 * Backfill script for Ho Chi Minh City & Vung Tau Maritime Administration arrivals
 * (covers Gemalink / GMD and the Cai Mep - Thi Vai container cluster).
 * Automatically chunks multi-month ranges by calendar month so each month commits
 * independently to Neon Postgres and failed days get an automatic retry pass.
 *
 * Usage:
 *   npm run gmd:backfill -- --from=2026-01-01 --to=2026-10-31
 */
import { readFileSync } from 'node:fs';
import { neon } from '@neondatabase/serverless';
import { collectHcmVtpRange } from '../src/lib/gmd/collect';
import { saveHcmVtpRange } from '../src/lib/gmd/repository';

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

function parseArg(name: string, fallback: string): string {
  const found = process.argv.find(a => a.startsWith(`--${name}=`));
  return found ? found.slice(name.length + 3) : fallback;
}

function splitByMonth(fromDate: string, toDate: string): Array<{ from: string; to: string }> {
  const chunks: Array<{ from: string; to: string }> = [];
  let [y, m] = fromDate.split('-').map(Number);
  const [endY, endM] = toDate.split('-').map(Number);

  while (y < endY || (y === endY && m <= endM)) {
    const mm = String(m).padStart(2, '0');
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const monthStart = `${y}-${mm}-01`;
    const monthEnd = `${y}-${mm}-${String(lastDay).padStart(2, '0')}`;
    const from = monthStart < fromDate ? fromDate : monthStart;
    const to = monthEnd > toDate ? toDate : monthEnd;
    if (from <= to) chunks.push({ from, to });
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  return chunks;
}

async function main() {
  const fromDate = parseArg('from', '2026-11-01');
  const toDate = parseArg('to', '2026-12-02');
  const concurrency = Math.max(1, Math.min(6, Number(parseArg('concurrency', '4')) || 4));
  const sql = neon(resolveDatabaseUrl());

  const chunks = splitByMonth(fromDate, toDate);
  console.log(
    `Backfilling HCM/Vung Tau arrivals ${fromDate} → ${toDate} across ${chunks.length} chunk(s) (concurrency=${concurrency})...`,
  );

  let totalDaysSaved = 0;
  let totalArrivalsStored = 0;
  let totalGemalinkStored = 0;
  const remainingFailed: string[] = [];

  for (const chunk of chunks) {
    const t0 = Date.now();
    console.log(`\n[${chunk.from} → ${chunk.to}] Fetching...`);
    const collection = await collectHcmVtpRange(chunk.from, chunk.to, { concurrency });

    // Retry any transiently failed days once individually with lower concurrency
    if (collection.failedDays.length > 0) {
      console.log(
        `  Retrying ${collection.failedDays.length} failed day(s): ${collection.failedDays.join(', ')}`,
      );
      const stillFailed: string[] = [];
      for (const day of collection.failedDays) {
        const retry = await collectHcmVtpRange(day, day, { concurrency: 1 });
        if (retry.days.length > 0) {
          collection.days.push(...retry.days);
        } else {
          stillFailed.push(day);
        }
      }
      collection.days.sort((a, b) => a.planDate.localeCompare(b.planDate));
      collection.failedDays = stillFailed;
    }

    const saved = await saveHcmVtpRange(
      sql,
      collection,
      `Manual backfill ${chunk.from}..${chunk.to}`,
    );

    totalDaysSaved += saved.daysSaved;
    totalArrivalsStored += saved.arrivalsStored;
    totalGemalinkStored += saved.gemalinkStored;
    remainingFailed.push(...collection.failedDays);

    const sec = ((Date.now() - t0) / 1000).toFixed(1);
    console.log(
      `  ✓ Saved ${saved.daysSaved} days (${saved.arrivalsStored} arrivals, ${saved.gemalinkStored} Gemalink) ` +
        `| errors=${collection.telemetry.httpErrors}, failed=${collection.failedDays.length}, avg=${collection.telemetry.avgLatencyMs}ms, elapsed=${sec}s`,
    );
  }

  console.log(
    `\n=== BACKFILL COMPLETE: ${totalDaysSaved} days saved, ${totalArrivalsStored} total arrivals, ${totalGemalinkStored} Gemalink arrivals, failed=${remainingFailed.length} ===`,
  );
  if (remainingFailed.length > 0) {
    console.log(`Remaining failed days: ${remainingFailed.join(', ')}`);
  }

  // Print monthly coverage & Gemalink summary across the requested year
  const year = Number(fromDate.slice(0, 4));
  const monthly = (await sql`
    WITH days AS (
      SELECT
        EXTRACT(MONTH FROM plan_date)::int AS month,
        COUNT(*)::int AS days_covered
      FROM hcm_vtp_days
      WHERE plan_date >= make_date(${year}, 1, 1)
        AND plan_date < make_date(${year + 1}, 1, 1)
      GROUP BY 1
    ),
    arr AS (
      SELECT
        EXTRACT(MONTH FROM plan_date)::int AS month,
        COUNT(*)::int AS all_calls,
        COUNT(*) FILTER (WHERE terminal_code = 'GMD_GEMALINK')::int AS gmd_calls,
        COALESCE(SUM(dwt) FILTER (WHERE terminal_code = 'GMD_GEMALINK'), 0)::double precision AS gmd_dwt,
        COUNT(*) FILTER (WHERE terminal_code = 'GMD_GEMALINK' AND dwt IS NULL)::int AS gmd_missing_dwt
      FROM hcm_vtp_arrivals
      WHERE plan_date >= make_date(${year}, 1, 1)
        AND plan_date < make_date(${year + 1}, 1, 1)
      GROUP BY 1
    )
    SELECT
      d.month,
      d.days_covered,
      COALESCE(a.all_calls, 0)::int AS all_calls,
      COALESCE(a.gmd_calls, 0)::int AS gmd_calls,
      COALESCE(a.gmd_dwt, 0)::double precision AS gmd_dwt,
      COALESCE(a.gmd_missing_dwt, 0)::int AS gmd_missing_dwt
    FROM days d
    LEFT JOIN arr a ON a.month = d.month
    ORDER BY d.month
  `) as Array<{
    month: number;
    days_covered: number;
    all_calls: number;
    gmd_calls: number;
    gmd_dwt: number;
    gmd_missing_dwt: number;
  }>;

  console.log(`\n=== ${year} MONTHLY COVERAGE (HCM/VTP & GEMALINK) ===`);
  for (const row of monthly) {
    console.log(
      `  T${String(row.month).padStart(2, '0')}: days=${String(row.days_covered).padStart(2)} | ` +
        `all=${String(row.all_calls).padStart(4)} | gemalink=${String(row.gmd_calls).padStart(3)} calls | ` +
        `dwt=${String(Math.round(row.gmd_dwt)).padStart(10)} | missing_dwt=${row.gmd_missing_dwt}`,
    );
  }

  // Print full-year breakdown by terminal_code
  const breakdown = (await sql`
    SELECT
      COALESCE(terminal_code, 'OTHER') AS code,
      COUNT(*)::int AS calls,
      SUM(dwt)::double precision AS total_dwt,
      COUNT(*) FILTER (WHERE dwt IS NULL)::int AS missing_dwt
    FROM hcm_vtp_arrivals
    WHERE plan_date >= make_date(${year}, 1, 1)
      AND plan_date < make_date(${year + 1}, 1, 1)
    GROUP BY COALESCE(terminal_code, 'OTHER')
    ORDER BY total_dwt DESC NULLS LAST
  `) as Array<{ code: string; calls: number; total_dwt: number | null; missing_dwt: number }>;

  console.log(`\n=== ${year} TERMINAL BREAKDOWN ===`);
  for (const row of breakdown) {
    console.log(
      `  ${row.code.padEnd(14)} | calls=${String(row.calls).padStart(5)} | dwt=${String(
        Math.round(row.total_dwt ?? 0),
      ).padStart(11)} | missing_dwt=${row.missing_dwt}`,
    );
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
