import 'server-only';

import { randomUUID } from 'node:crypto';
import { getDb } from '@/lib/db';
import { addDays, nextDailyRun, vietnamDay } from '@/lib/php/config';
import { collectDongNaiVmaRange } from './collect';
import {
  DONGNAI_JOB_ID,
  DONGNAI_RUN_HOUR_AFTERNOON,
  DONGNAI_VMA_BASE_URL,
  validateDongNaiConfig,
  type DongNaiConfigInput,
} from './config';
import { loadKnownDongNaiShips, saveDongNaiVmaRange } from './repository';

export type DongNaiJobConfig = DongNaiConfigInput & {
  secondaryRunHour: number;
  revision: number;
  nextRunAt: string;
  updatedAt: string;
};

export type DongNaiDailyRunResult =
  | { status: 'skipped' }
  | {
      status: 'success';
      fromDate: string;
      toDate: string;
      daysSaved: number;
      arrivalsStored: number;
      pdnArrivalsStored: number;
      papArrivalsStored: number;
    }
  | { status: 'failed'; fromDate: string; toDate: string; daysSaved: number };

export async function getDongNaiJob() {
  const sql = getDb();
  const [c] = await sql`SELECT * FROM vessel_daily_jobs WHERE id = ${DONGNAI_JOB_ID}`;
  if (!c) {
    throw Error('Missing Dong Nai daily job row (run migration 0030_dongnai_vma_schedules.sql)');
  }
  const [latest] = await sql`
    SELECT started_at
    FROM vessel_daily_job_runs
    WHERE job_id = ${DONGNAI_JOB_ID}
    ORDER BY started_at DESC
    LIMIT 1
  `;

  return {
    config: {
      enabled: c.enabled as boolean,
      intervalDays: c.interval_days as number,
      runHour: c.run_hour as number,
      secondaryRunHour:
        typeof c.secondary_run_hour === 'number'
          ? c.secondary_run_hour
          : DONGNAI_RUN_HOUR_AFTERNOON,
      sourceUrl: c.source_url as string,
      revision: c.revision as number,
      nextRunAt: new Date(c.next_run_at).toISOString(),
      updatedAt: new Date(c.updated_at).toISOString(),
    } satisfies DongNaiJobConfig,
    lastRunAt: latest ? new Date(latest.started_at).toISOString() : null,
  };
}

export async function saveDongNaiConfig(
  input: DongNaiConfigInput,
  userId: string,
  revision: number,
) {
  const c = validateDongNaiConfig(input);
  const sql = getDb();
  const rows = await sql`
    UPDATE vessel_daily_jobs
    SET
      enabled = ${c.enabled},
      interval_days = ${c.intervalDays},
      source_url = ${c.sourceUrl},
      next_run_at = CASE
        WHEN interval_days = ${c.intervalDays} AND enabled = ${c.enabled} THEN next_run_at
        ELSE ${nextDailyRun(new Date(), c.intervalDays)}::timestamptz
      END,
      revision = revision + CASE
        WHEN enabled = ${c.enabled} AND interval_days = ${c.intervalDays} AND source_url = ${c.sourceUrl} THEN 0
        ELSE 1
      END,
      updated_at = now(),
      updated_by = ${userId}::uuid
    WHERE id = ${DONGNAI_JOB_ID} AND revision = ${revision}
    RETURNING id
  `;
  if (!rows.length) throw Error('Config changed');
}

export async function runDongNaiDaily(options?: {
  force?: boolean;
}): Promise<DongNaiDailyRunResult> {
  const sql = getDb();
  const id = randomUUID();
  const force = Boolean(options?.force);

  const [job] = force
    ? await sql`
        WITH claim AS (
          UPDATE vessel_daily_jobs
          SET lease_token = ${id}::uuid, lease_until = now() + interval '5 minutes'
          WHERE id = ${DONGNAI_JOB_ID}
            AND (lease_until IS NULL OR lease_until < now())
          RETURNING *
        ),
        run AS (
          INSERT INTO vessel_daily_job_runs(id, job_id, status)
          SELECT ${id}::uuid, id, 'running' FROM claim
          RETURNING id
        )
        SELECT claim.* FROM claim CROSS JOIN run
      `
    : await sql`
        WITH claim AS (
          UPDATE vessel_daily_jobs
          SET lease_token = ${id}::uuid, lease_until = now() + interval '5 minutes'
          WHERE id = ${DONGNAI_JOB_ID}
            AND enabled
            AND next_run_at <= now()
            AND (lease_until IS NULL OR lease_until < now())
          RETURNING *
        ),
        run AS (
          INSERT INTO vessel_daily_job_runs(id, job_id, status)
          SELECT ${id}::uuid, id, 'running' FROM claim
          RETURNING id
        )
        SELECT claim.* FROM claim CROSS JOIN run
      `;

  if (!job) return { status: 'skipped' };

  const today = vietnamDay();
  const rawFrom = addDays(today, -3);
  const fromDate = rawFrom < '2026-01-01' ? '2026-01-01' : rawFrom;
  const toDate = today;

  try {
    const baseUrl =
      typeof job.source_url === 'string' && job.source_url.trim()
        ? job.source_url.trim()
        : DONGNAI_VMA_BASE_URL;

    const knownShips = await loadKnownDongNaiShips(sql);

    const collection = await collectDongNaiVmaRange(fromDate, toDate, {
      pageSize: 100,
      maxPages: 20,
      enrichConcurrency: 5,
      baseUrl,
      knownShips,
    });

    const saved = await saveDongNaiVmaRange(
      sql,
      collection,
      force
        ? `Manual admin sync ${fromDate}..${toDate}`
        : `Scheduled daily cron ${fromDate}..${toDate}`,
    );

    const daysSaved =
      Math.round(
        (Date.parse(`${toDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`)) / 86_400_000,
      ) + 1;

    const summaryMsg = `Đã đồng bộ ${fromDate} → ${toDate}: ${saved.arrivalsStored} tàu vùng Đồng Nai (${saved.pdnArrivalsStored} tàu Gò Dầu PDN, ${saved.papArrivalsStored} tàu Phước An PAP), ${saved.shiftingsStored} chuyển cầu, ${saved.cargosStored} dòng hàng hóa.`;

    const [done] = await sql`
      WITH done AS (
        UPDATE vessel_daily_jobs
        SET
          next_run_at = CASE
            WHEN revision = ${job.revision} AND ${!force}
              THEN ${nextDailyRun(new Date(), job.interval_days)}::timestamptz
            ELSE next_run_at
          END,
          lease_token = NULL,
          lease_until = NULL
        WHERE id = ${DONGNAI_JOB_ID}
          AND lease_token = ${id}::uuid
          AND lease_until > now()
        RETURNING id
      )
      UPDATE vessel_daily_job_runs
      SET
        status = 'success',
        finished_at = now(),
        days_saved = ${daysSaved},
        message = ${summaryMsg}
      FROM done
      WHERE vessel_daily_job_runs.id = ${id}::uuid
      RETURNING vessel_daily_job_runs.id
    `;
    if (!done) throw Error('Lost lease');

    return {
      status: 'success',
      fromDate,
      toDate,
      daysSaved,
      arrivalsStored: saved.arrivalsStored,
      pdnArrivalsStored: saved.pdnArrivalsStored,
      papArrivalsStored: saved.papArrivalsStored,
    };
  } catch {
    await sql.transaction([
      sql`
        UPDATE vessel_daily_job_runs
        SET
          status = 'failed',
          finished_at = now(),
          days_saved = 0,
          message = 'Đồng bộ VMA Đồng Nai bị gián đoạn. Dữ liệu tốt trước đó được giữ nguyên.'
        WHERE id = ${id}::uuid AND status = 'running'
      `,
      sql`
        UPDATE vessel_daily_jobs
        SET lease_token = NULL, lease_until = NULL
        WHERE id = ${DONGNAI_JOB_ID} AND lease_token = ${id}::uuid
      `,
    ]);
    return { status: 'failed', fromDate, toDate, daysSaved: 0 };
  }
}
