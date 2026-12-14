import 'server-only';

import { randomUUID } from 'node:crypto';
import { getDb } from '@/lib/db';
import { formatCronErrorReason, type PrefetchedPagesPayload } from '@/lib/cron/ingest';
import { addDays, nextDailyRun, vietnamDay } from '@/lib/php/config';
import { collectHcmVtpRange, type HcmDayCollection, type HcmRangeCollection } from './collect';
import {
  GMD_HCM_SOURCE_URL,
  GMD_JOB_ID,
  GMD_RUN_HOUR_AFTERNOON,
  validateGmdConfig,
  type GmdConfigInput,
} from './config';
import { parseHcmArrivalsHtml, parseHcmScheduleDate } from './parse';
import { saveHcmVtpRange } from './repository';

export type GmdProbeResult =
  | { due: false }
  | {
      due: true;
      today: string;
      fromDate: string;
      toDate: string;
      days: string[];
      sourceUrl: string;
    };

function buildGmdDateWindow(today: string): { fromDate: string; toDate: string; days: string[] } {
  const rawFrom = addDays(today, -3);
  const fromDate = rawFrom < '2026-01-01' ? '2026-01-01' : rawFrom;
  const toDate = today;
  const days: string[] = [];
  for (let d = fromDate; d <= toDate; d = addDays(d, 1)) {
    days.push(d);
    if (days.length > 7) break;
  }
  return { fromDate, toDate, days };
}

export async function probeGmdDaily(): Promise<GmdProbeResult> {
  const sql = getDb();
  const [job] = await sql`
    SELECT source_url
    FROM vessel_daily_jobs
    WHERE id = ${GMD_JOB_ID}
      AND enabled
      AND next_run_at <= now()
      AND (lease_until IS NULL OR lease_until < now())
  `;
  if (!job) return { due: false };
  const today = vietnamDay();
  const { fromDate, toDate, days } = buildGmdDateWindow(today);
  const sourceUrl =
    typeof job.source_url === 'string' && job.source_url.trim()
      ? job.source_url.trim()
      : GMD_HCM_SOURCE_URL;
  return { due: true, today, fromDate, toDate, days, sourceUrl };
}

export type GmdJobConfig = GmdConfigInput & {
  secondaryRunHour: number;
  revision: number;
  nextRunAt: string;
  updatedAt: string;
};

export type GmdDailyRunResult =
  | { status: 'skipped' }
  | {
      status: 'success';
      fromDate: string;
      toDate: string;
      daysSaved: number;
      arrivalsStored: number;
      gemalinkStored: number;
    }
  | { status: 'failed'; fromDate: string; toDate: string; daysSaved: number };

export async function getGmdJob() {
  const sql = getDb();
  const [c] = await sql`SELECT * FROM vessel_daily_jobs WHERE id = ${GMD_JOB_ID}`;
  if (!c) throw Error('Missing GMD daily job row (run migration 0028_hcm_vtp_arrivals.sql)');
  const [latest] = await sql`
    SELECT started_at
    FROM vessel_daily_job_runs
    WHERE job_id = ${GMD_JOB_ID}
    ORDER BY started_at DESC
    LIMIT 1
  `;

  return {
    config: {
      enabled: c.enabled as boolean,
      intervalDays: c.interval_days as number,
      runHour: c.run_hour as number,
      secondaryRunHour:
        typeof c.secondary_run_hour === 'number' ? c.secondary_run_hour : GMD_RUN_HOUR_AFTERNOON,
      sourceUrl: c.source_url as string,
      revision: c.revision as number,
      nextRunAt: new Date(c.next_run_at).toISOString(),
      updatedAt: new Date(c.updated_at).toISOString(),
    } satisfies GmdJobConfig,
    lastRunAt: latest ? new Date(latest.started_at).toISOString() : null,
  };
}

export async function saveGmdConfig(input: GmdConfigInput, userId: string, revision: number) {
  const c = validateGmdConfig(input);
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
    WHERE id = ${GMD_JOB_ID} AND revision = ${revision}
    RETURNING id
  `;
  if (!rows.length) throw Error('Config changed');
}

export async function runGmdDaily(options?: {
  force?: boolean;
  prefetched?: PrefetchedPagesPayload;
}): Promise<GmdDailyRunResult> {
  const sql = getDb();
  const id = randomUUID();
  const force = Boolean(options?.force);

  const [job] = force
    ? await sql`
        WITH claim AS (
          UPDATE vessel_daily_jobs
          SET lease_token = ${id}::uuid, lease_until = now() + interval '5 minutes'
          WHERE id = ${GMD_JOB_ID}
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
          WHERE id = ${GMD_JOB_ID}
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
  const { fromDate, toDate, days: activeDays } = buildGmdDateWindow(today);

  try {
    const sourceUrl =
      typeof job.source_url === 'string' && job.source_url.trim()
        ? job.source_url.trim()
        : GMD_HCM_SOURCE_URL;

    let collection: HcmRangeCollection;
    const failureDetails: string[] = [];

    if (options?.prefetched) {
      const pageMap = new Map(options.prefetched.pages.map(p => [p.day, p.html]));
      const errorMap = new Map(options.prefetched.fetchErrors.map(e => [e.day, e.error]));
      const days: HcmDayCollection[] = [];
      const failedDays: string[] = [];

      for (const planDate of activeDays) {
        const html = pageMap.get(planDate);
        if (html === undefined) {
          failedDays.push(planDate);
          const errReason = errorMap.get(planDate) ?? 'Missing prefetched HTML';
          failureDetails.push(`${planDate}: ${errReason}`);
          continue;
        }
        try {
          const returnedDate = parseHcmScheduleDate(html);
          if (!returnedDate || returnedDate !== planDate) {
            throw new Error(`Date mismatch: requested ${planDate}, got ${returnedDate ?? 'none'}`);
          }
          const arrivals = parseHcmArrivalsHtml(html, planDate);
          days.push({ planDate, arrivals });
        } catch (err) {
          failedDays.push(planDate);
          failureDetails.push(`${planDate}: ${formatCronErrorReason(err)}`);
        }
      }

      collection = {
        fromDate,
        toDate,
        days,
        failedDays,
        telemetry: {
          httpRequests: options.prefetched.pages.length + options.prefetched.fetchErrors.length,
          httpErrors: options.prefetched.fetchErrors.length,
          avgLatencyMs: 0,
        },
      };
    } else {
      collection = await collectHcmVtpRange(fromDate, toDate, {
        sourceUrl,
        concurrency: 3,
      });
    }

    const saved = await saveHcmVtpRange(
      sql,
      collection,
      force
        ? `Manual admin sync ${fromDate}..${toDate}`
        : options?.prefetched
          ? `Edge-fetched daily cron ${fromDate}..${toDate}`
          : `Scheduled daily cron ${fromDate}..${toDate}`,
    );

    const failed = collection.failedDays.length > 0;
    const detailsText = failureDetails.length
      ? failureDetails.join('; ')
      : collection.failedDays.join(', ');
    const detailSuffix = detailsText ? ` (${detailsText})` : '';
    const summaryMsg = failed
      ? `Có ngày chưa lấy được dữ liệu Cảng vụ TP.HCM – Vũng Tàu${detailSuffix}.`.slice(0, 240)
      : `Đã đồng bộ ${fromDate} → ${toDate}: ${saved.arrivalsStored} tàu đến TP.HCM/Vũng Tàu (${saved.gemalinkStored} tàu Gemalink).`;

    const [done] = await sql`
      WITH done AS (
        UPDATE vessel_daily_jobs
        SET
          next_run_at = CASE
            WHEN revision = ${job.revision} AND ${!force} AND ${!failed}
              THEN ${nextDailyRun(new Date(), job.interval_days)}::timestamptz
            ELSE next_run_at
          END,
          lease_token = NULL,
          lease_until = NULL
        WHERE id = ${GMD_JOB_ID}
          AND lease_token = ${id}::uuid
          AND lease_until > now()
        RETURNING id
      )
      UPDATE vessel_daily_job_runs
      SET
        status = ${failed ? 'failed' : 'success'},
        finished_at = now(),
        days_saved = ${saved.daysSaved},
        message = ${summaryMsg}
      FROM done
      WHERE vessel_daily_job_runs.id = ${id}::uuid
      RETURNING vessel_daily_job_runs.id
    `;
    if (!done) throw Error('Lost lease');

    return failed
      ? { status: 'failed', fromDate, toDate, daysSaved: saved.daysSaved }
      : {
          status: 'success',
          fromDate,
          toDate,
          daysSaved: saved.daysSaved,
          arrivalsStored: saved.arrivalsStored,
          gemalinkStored: saved.gemalinkStored,
        };
  } catch (err) {
    const reason = formatCronErrorReason(err);
    const abortMsg = `Đồng bộ GMD (Gemalink) bị gián đoạn (${reason}). Dữ liệu tốt trước đó được giữ nguyên.`.slice(
      0,
      240,
    );
    await sql.transaction([
      sql`
        UPDATE vessel_daily_job_runs
        SET
          status = 'failed',
          finished_at = now(),
          days_saved = 0,
          message = ${abortMsg}
        WHERE id = ${id}::uuid AND status = 'running'
      `,
      sql`
        UPDATE vessel_daily_jobs
        SET lease_token = NULL, lease_until = NULL
        WHERE id = ${GMD_JOB_ID} AND lease_token = ${id}::uuid
      `,
    ]);
    return { status: 'failed', fromDate, toDate, daysSaved: 0 };
  }
}
