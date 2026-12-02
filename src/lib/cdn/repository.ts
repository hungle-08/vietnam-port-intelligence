import { randomUUID } from 'node:crypto';
import type { NeonQueryFunction } from '@neondatabase/serverless';
import type { CdnRangeCollection } from './collect';
import { positiveNum, type CdnShipSpec } from './ship-specs';

export async function loadKnownCdnShips(
  sql: NeonQueryFunction<false, false>,
): Promise<Map<string, CdnShipSpec>> {
  const rows = (await sql`
    SELECT imo_number, ship_name, flag_code, dwt, gt, loa
    FROM cdn_vma_ships
  `) as Array<{
    imo_number: string;
    ship_name: string;
    flag_code: string | null;
    dwt: number | string | null;
    gt: number | string | null;
    loa: number | string | null;
  }>;

  const map = new Map<string, CdnShipSpec>();
  for (const r of rows) {
    map.set(r.imo_number, {
      imoNumber: r.imo_number,
      shipName: r.ship_name,
      flagCode: r.flag_code,
      dwt: positiveNum(r.dwt),
      gt: positiveNum(r.gt),
      loa: positiveNum(r.loa),
    });
  }
  return map;
}

export async function saveCdnShips(
  sql: NeonQueryFunction<false, false>,
  ships: CdnShipSpec[],
): Promise<number> {
  if (!ships.length) return 0;
  for (let i = 0; i < ships.length; i += 40) {
    const batch = ships.slice(i, i + 40);
    await sql.transaction(
      batch.map(
        s => sql`
          INSERT INTO cdn_vma_ships(imo_number, ship_name, flag_code, dwt, gt, loa, updated_at)
          VALUES (${s.imoNumber}, ${s.shipName}, ${s.flagCode}, ${s.dwt}, ${s.gt}, ${s.loa}, now())
          ON CONFLICT (imo_number) DO UPDATE SET
            ship_name = EXCLUDED.ship_name,
            flag_code = COALESCE(EXCLUDED.flag_code, cdn_vma_ships.flag_code),
            dwt = COALESCE(EXCLUDED.dwt, cdn_vma_ships.dwt),
            gt = COALESCE(EXCLUDED.gt, cdn_vma_ships.gt),
            loa = COALESCE(EXCLUDED.loa, cdn_vma_ships.loa),
            updated_at = now()
        `,
      ),
    );
  }
  return ships.length;
}

export type SaveCdnRangeResult = {
  runId: string;
  arrivalsStored: number;
  cdnArrivalsStored: number;
  shiftingsStored: number;
  cargosStored: number;
};

export async function saveCdnVmaRange(
  sql: NeonQueryFunction<false, false>,
  collection: CdnRangeCollection,
  notes?: string,
): Promise<SaveCdnRangeResult> {
  const runId = randomUUID();
  const cdnArrivalsStored = collection.arrivals.filter(a => a.isCdnBerth).length;

  await sql`
    INSERT INTO cdn_vma_sync_runs(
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
    // Upsert arrivals in chunks of 40
    for (let i = 0; i < collection.arrivals.length; i += 40) {
      const batch = collection.arrivals.slice(i, i + 40);
      await sql.transaction(
        batch.map(a => sql`
          INSERT INTO cdn_vma_arrivals(
            schedule_id, itinerary_no, plan_date, arrived_at, vessel_name, imo_number, flag_code,
            harbour_code, wharf_code, berth_name, cdn_berth_code, is_cdn_berth, via_shifting,
            dwt, gt, loa, ship_agency_name, payload, updated_at
          ) VALUES (
            ${a.scheduleId}, ${a.itineraryNo}, ${a.planDate}::date, ${a.arrivedAt}::timestamptz,
            ${a.vesselName}, ${a.imoNumber}, ${a.flagCode},
            ${a.harbourCode}, ${a.wharfCode}, ${a.berthName}, ${a.cdnBerthCode},
            ${a.isCdnBerth}, ${a.viaShifting},
            ${a.dwt}, ${a.gt}, ${a.loa}, ${a.shipAgencyName}, ${JSON.stringify(a.payload)}::jsonb, now()
          )
          ON CONFLICT (schedule_id) DO UPDATE SET
            itinerary_no = EXCLUDED.itinerary_no,
            plan_date = EXCLUDED.plan_date,
            arrived_at = EXCLUDED.arrived_at,
            vessel_name = EXCLUDED.vessel_name,
            imo_number = COALESCE(EXCLUDED.imo_number, cdn_vma_arrivals.imo_number),
            flag_code = COALESCE(EXCLUDED.flag_code, cdn_vma_arrivals.flag_code),
            harbour_code = EXCLUDED.harbour_code,
            wharf_code = EXCLUDED.wharf_code,
            berth_name = EXCLUDED.berth_name,
            cdn_berth_code = EXCLUDED.cdn_berth_code,
            is_cdn_berth = EXCLUDED.is_cdn_berth,
            via_shifting = EXCLUDED.via_shifting,
            dwt = COALESCE(EXCLUDED.dwt, cdn_vma_arrivals.dwt),
            gt = COALESCE(EXCLUDED.gt, cdn_vma_arrivals.gt),
            loa = COALESCE(EXCLUDED.loa, cdn_vma_arrivals.loa),
            ship_agency_name = COALESCE(EXCLUDED.ship_agency_name, cdn_vma_arrivals.ship_agency_name),
            payload = EXCLUDED.payload,
            updated_at = now()
        `),
      );
    }

    // Upsert shiftings
    for (let i = 0; i < collection.shiftings.length; i += 40) {
      const batch = collection.shiftings.slice(i, i + 40);
      await sql.transaction(
        batch.map(s => sql`
          INSERT INTO cdn_vma_shiftings(
            shifting_id, itinerary_no, shifting_date, shifting_at, vessel_name,
            from_harbour_code, to_harbour_code, to_wharf_code, to_wharf_name,
            is_to_cdn, to_cdn_berth_code, reason_to_shift, updated_at
          ) VALUES (
            ${s.shiftingId}, ${s.itineraryNo}, ${s.shiftingDate}::date, ${s.shiftingAt}::timestamptz,
            ${s.vesselName}, ${s.fromHarbourCode}, ${s.toHarbourCode}, ${s.toWharfCode},
            ${s.toWharfName}, ${s.isToCdn}, ${s.toCdnBerthCode}, ${s.reasonToShift}, now()
          )
          ON CONFLICT (shifting_id) DO UPDATE SET
            shifting_date = EXCLUDED.shifting_date,
            shifting_at = EXCLUDED.shifting_at,
            from_harbour_code = EXCLUDED.from_harbour_code,
            to_harbour_code = EXCLUDED.to_harbour_code,
            to_wharf_code = EXCLUDED.to_wharf_code,
            to_wharf_name = EXCLUDED.to_wharf_name,
            is_to_cdn = EXCLUDED.is_to_cdn,
            to_cdn_berth_code = EXCLUDED.to_cdn_berth_code,
            reason_to_shift = EXCLUDED.reason_to_shift,
            updated_at = now()
        `),
      );
    }

    // Upsert cargos
    for (let i = 0; i < collection.cargos.length; i += 40) {
      const batch = collection.cargos.slice(i, i + 40);
      await sql.transaction(
        batch.map(c => sql`
          INSERT INTO cdn_vma_cargos(
            cargolist_id, itinerary_no, vessel_name, port_harbour_code,
            is_cdn_berth, cdn_berth_code, cargo_category_name, cargo_type_name,
            cargo_code_name, description, quantity, unit, updated_at
          ) VALUES (
            ${c.cargolistId}, ${c.itineraryNo}, ${c.vesselName}, ${c.portHarbourCode},
            ${c.isCdnBerth}, ${c.cdnBerthCode}, ${c.cargoCategoryName}, ${c.cargoTypeName},
            ${c.cargoCodeName}, ${c.description}, ${c.quantity}, ${c.unit}, now()
          )
          ON CONFLICT (cargolist_id) DO UPDATE SET
            port_harbour_code = EXCLUDED.port_harbour_code,
            is_cdn_berth = EXCLUDED.is_cdn_berth,
            cdn_berth_code = EXCLUDED.cdn_berth_code,
            cargo_category_name = EXCLUDED.cargo_category_name,
            cargo_type_name = EXCLUDED.cargo_type_name,
            cargo_code_name = EXCLUDED.cargo_code_name,
            description = EXCLUDED.description,
            quantity = EXCLUDED.quantity,
            unit = EXCLUDED.unit,
            updated_at = now()
        `),
      );
    }

    // Persist any newly discovered or updated vessel specs to cdn_vma_ships cache
    if (collection.ships && collection.ships.length > 0) {
      await saveCdnShips(sql, collection.ships);
    }

    await sql`
      UPDATE cdn_vma_sync_runs
      SET finished_at = now(),
          status = 'success',
          arrivals_stored = ${collection.arrivals.length},
          cdn_arrivals_stored = ${cdnArrivalsStored},
          shiftings_stored = ${collection.shiftings.length},
          cargos_stored = ${collection.cargos.length},
          http_requests = ${collection.telemetry.httpRequests},
          http_errors = ${collection.telemetry.httpErrors},
          avg_latency_ms = ${collection.telemetry.avgLatencyMs}
      WHERE id = ${runId}::uuid
    `;

    return {
      runId,
      arrivalsStored: collection.arrivals.length,
      cdnArrivalsStored,
      shiftingsStored: collection.shiftings.length,
      cargosStored: collection.cargos.length,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message.slice(0, 300) : 'Unknown error';
    // Persist any newly discovered or updated vessel specs to cdn_vma_ships cache
    if (collection.ships && collection.ships.length > 0) {
      await saveCdnShips(sql, collection.ships);
    }

    await sql`
      UPDATE cdn_vma_sync_runs
      SET finished_at = now(), status = 'failed', notes = ${msg}
      WHERE id = ${runId}::uuid
    `;
    throw err;
  }
}
