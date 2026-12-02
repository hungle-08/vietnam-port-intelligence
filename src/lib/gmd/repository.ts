import { randomUUID } from 'node:crypto';
import type { NeonQueryFunction } from '@neondatabase/serverless';
import type { HcmRangeCollection } from './collect';

export type SaveHcmRangeResult = {
  runId: string;
  daysSaved: number;
  arrivalsStored: number;
  gemalinkStored: number;
};

export async function saveHcmVtpRange(
  sql: NeonQueryFunction<false, false>,
  collection: HcmRangeCollection,
  notes?: string,
): Promise<SaveHcmRangeResult> {
  const runId = randomUUID();
  const totalArrivals = collection.days.reduce((s, d) => s + d.arrivals.length, 0);
  const totalGemalink = collection.days.reduce(
    (s, d) => s + d.arrivals.filter(a => a.terminalCode === 'GMD_GEMALINK').length,
    0,
  );

  await sql`
    INSERT INTO hcm_vtp_sync_runs(
      id, from_date, to_date, status, http_requests, http_errors, avg_latency_ms, notes
    ) VALUES (
      ${runId}::uuid,
      ${collection.fromDate}::date,
      ${collection.toDate}::date,
      'running',
      ${collection.telemetry.httpRequests},
      ${collection.telemetry.httpErrors},
      ${collection.telemetry.avgLatencyMs},
      ${notes ?? null}
    )
  `;

  try {
    for (const day of collection.days) {
      const gemalinkCount = day.arrivals.filter(a => a.terminalCode === 'GMD_GEMALINK').length;
      const statements = [
        sql`DELETE FROM hcm_vtp_arrivals WHERE plan_date = ${day.planDate}::date`,
        ...day.arrivals.map(
          a => sql`
            INSERT INTO hcm_vtp_arrivals(
              event_key, plan_date, planned_time, vessel_name, call_sign, flag_name,
              dwt, loa, draft, cargo_info, berth_name, terminal_code,
              ship_agency_name, channel_name, updated_at
            ) VALUES (
              ${a.eventKey}, ${a.planDate}::date, ${a.plannedTime}, ${a.vesselName},
              ${a.callSign}, ${a.flagName}, ${a.dwt}, ${a.loa}, ${a.draft},
              ${a.cargoInfo}, ${a.berthName}, ${a.terminalCode},
              ${a.shipAgencyName}, ${a.channelName}, now()
            )
            ON CONFLICT (event_key) DO UPDATE SET
              planned_time = EXCLUDED.planned_time,
              dwt = COALESCE(EXCLUDED.dwt, hcm_vtp_arrivals.dwt),
              loa = COALESCE(EXCLUDED.loa, hcm_vtp_arrivals.loa),
              draft = COALESCE(EXCLUDED.draft, hcm_vtp_arrivals.draft),
              cargo_info = COALESCE(EXCLUDED.cargo_info, hcm_vtp_arrivals.cargo_info),
              terminal_code = EXCLUDED.terminal_code,
              ship_agency_name = COALESCE(EXCLUDED.ship_agency_name, hcm_vtp_arrivals.ship_agency_name),
              channel_name = COALESCE(EXCLUDED.channel_name, hcm_vtp_arrivals.channel_name),
              updated_at = now()
          `,
        ),
        sql`
          INSERT INTO hcm_vtp_days(plan_date, arrivals_count, gemalink_count, status, observed_at)
          VALUES (${day.planDate}::date, ${day.arrivals.length}, ${gemalinkCount}, 'ok', now())
          ON CONFLICT (plan_date) DO UPDATE SET
            arrivals_count = EXCLUDED.arrivals_count,
            gemalink_count = EXCLUDED.gemalink_count,
            status = 'ok',
            observed_at = now()
        `,
      ];

      // Replace the day atomically so 14:00 updates cleanly supersede 08:00 rows without ghosts
      await sql.transaction(statements);
    }

    const finalStatus = collection.failedDays.length > 0 && collection.days.length === 0 ? 'failed' : 'success';

    await sql`
      UPDATE hcm_vtp_sync_runs
      SET
        finished_at = now(),
        status = ${finalStatus},
        days_saved = ${collection.days.length},
        arrivals_stored = ${totalArrivals},
        gemalink_stored = ${totalGemalink},
        http_requests = ${collection.telemetry.httpRequests},
        http_errors = ${collection.telemetry.httpErrors},
        avg_latency_ms = ${collection.telemetry.avgLatencyMs}
      WHERE id = ${runId}::uuid
    `;

    return {
      runId,
      daysSaved: collection.days.length,
      arrivalsStored: totalArrivals,
      gemalinkStored: totalGemalink,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message.slice(0, 300) : 'Unknown error';
    await sql`
      UPDATE hcm_vtp_sync_runs
      SET finished_at = now(), status = 'failed', notes = ${msg}
      WHERE id = ${runId}::uuid
    `;
    throw err;
  }
}
