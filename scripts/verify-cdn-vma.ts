import { db, fail } from './db-runtime';

async function main() {
  const sql = db();

  const [totals] = await sql`
    SELECT
      count(*)::int AS total_arrivals,
      count(*) FILTER (WHERE is_cdn_berth AND NOT via_shifting)::int AS cdn_direct,
      count(*) FILTER (WHERE is_cdn_berth AND via_shifting)::int AS cdn_via_shifting,
      count(*) FILTER (WHERE is_cdn_berth)::int AS cdn_total,
      min(plan_date)::text AS min_date,
      max(plan_date)::text AS max_date,
      count(DISTINCT plan_date)::int AS days_covered,
      count(*) FILTER (WHERE is_cdn_berth AND dwt IS NOT NULL)::int AS cdn_with_dwt,
      count(*) FILTER (WHERE is_cdn_berth AND gt IS NOT NULL)::int AS cdn_with_gt,
      count(*) FILTER (WHERE is_cdn_berth AND loa IS NOT NULL)::int AS cdn_with_loa,
      count(*) FILTER (WHERE is_cdn_berth AND imo_number IS NOT NULL)::int AS cdn_with_imo,
      count(*) FILTER (WHERE is_cdn_berth AND ship_agency_name IS NOT NULL)::int AS cdn_with_agency,
      round(sum(dwt) FILTER (WHERE is_cdn_berth), 1)::text AS cdn_total_dwt,
      round(sum(gt) FILTER (WHERE is_cdn_berth), 1)::text AS cdn_total_gt
    FROM cdn_vma_arrivals
  `;

  const byMonth = await sql`
    SELECT
      to_char(plan_date, 'YYYY-MM') AS month,
      count(*)::int AS regional_arrivals,
      count(*) FILTER (WHERE is_cdn_berth)::int AS cdn_arrivals,
      count(*) FILTER (WHERE is_cdn_berth AND NOT via_shifting)::int AS cdn_direct,
      count(*) FILTER (WHERE is_cdn_berth AND via_shifting)::int AS cdn_shifted,
      round(sum(dwt) FILTER (WHERE is_cdn_berth), 1)::text AS cdn_dwt,
      round(sum(gt) FILTER (WHERE is_cdn_berth), 1)::text AS cdn_gt
    FROM cdn_vma_arrivals
    GROUP BY 1
    ORDER BY 1
  `;

  const byBerth = await sql`
    SELECT
      coalesce(cdn_berth_code, 'UNKNOWN') AS berth,
      count(*)::int AS arrivals,
      round(sum(dwt), 1)::text AS total_dwt
    FROM cdn_vma_arrivals
    WHERE is_cdn_berth
    GROUP BY 1
    ORDER BY arrivals DESC
  `;

  const columns = await sql`
    SELECT table_name, count(*)::int AS column_count
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name IN ('cdn_vma_arrivals', 'cdn_vma_shiftings', 'cdn_vma_cargos')
    GROUP BY table_name
    ORDER BY table_name
  `;

  const [sizes] = await sql`
    SELECT
      pg_size_pretty(pg_total_relation_size('cdn_vma_arrivals')) AS arrivals_size,
      pg_size_pretty(pg_total_relation_size('cdn_vma_shiftings')) AS shiftings_size,
      pg_size_pretty(pg_total_relation_size('cdn_vma_cargos')) AS cargos_size
  `;

  console.log(JSON.stringify({ totals, byMonth, byBerth, columns, sizes }, null, 2));
}

main().catch(fail);
