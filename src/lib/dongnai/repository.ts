import { randomUUID } from 'node:crypto';
import type { NeonQueryFunction } from '@neondatabase/serverless';
import { positiveNum } from '@/lib/cdn/ship-specs';
import { isPdnGoDauTerminal } from './config';
import type { DongNaiRangeCollection, DongNaiShipSpec } from './collect';

export async function loadKnownDongNaiShips(
  sql: NeonQueryFunction<false, false>,
): Promise<Map<string, DongNaiShipSpec>> {
  const rows = (await sql`
    SELECT imo_number, ship_name, flag_code, dwt, gt, loa
    FROM dongnai_vma_ships
  `) as Array<{
    imo_number: string;
    ship_name: string;
    flag_code: string | null;
    dwt: number | string | null;
    gt: number | string | null;
    loa: number | string | null;
  }>;

  const map = new Map<string, DongNaiShipSpec>();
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

export async function saveDongNaiShips(
  sql: NeonQueryFunction<false, false>,
  ships: DongNaiShipSpec[],
): Promise<number> {
  if (!ships.length) return 0;
  for (let i = 0; i < ships.length; i += 40) {
    const batch = ships.slice(i, i + 40);
    await sql.transaction(
      batch.map(
        s => sql`
          INSERT INTO dongnai_vma_ships(imo_number, ship_name, flag_code, dwt, gt, loa, updated_at)
          VALUES (${s.imoNumber}, ${s.shipName}, ${s.flagCode}, ${s.dwt}, ${s.gt}, ${s.loa}, now())
          ON CONFLICT (imo_number) DO UPDATE SET
            ship_name = EXCLUDED.ship_name,
            flag_code = COALESCE(EXCLUDED.flag_code, dongnai_vma_ships.flag_code),
            dwt = COALESCE(EXCLUDED.dwt, dongnai_vma_ships.dwt),
            gt = COALESCE(EXCLUDED.gt, dongnai_vma_ships.gt),
            loa = COALESCE(EXCLUDED.loa, dongnai_vma_ships.loa),
            updated_at = now()
        `,
      ),
    );
  }
  return ships.length;
}

export type SaveDongNaiRangeResult = {
  runId: string;
  arrivalsStored: number;
  pdnArrivalsStored: number;
  papArrivalsStored: number;
  shiftingsStored: number;
  cargosStored: number;
};

export async function saveDongNaiVmaRange(
  sql: NeonQueryFunction<false, false>,
  collection: DongNaiRangeCollection,
  notes?: string,
): Promise<SaveDongNaiRangeResult> {
  const runId = randomUUID();
  const pdnArrivalsStored = collection.arrivals.filter(a => isPdnGoDauTerminal(a.terminalCode)).length;
  const papArrivalsStored = collection.arrivals.filter(a => a.terminalCode === 'PAP_PHUOC_AN').length;

  await sql`
    INSERT INTO dongnai_vma_sync_runs(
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
    for (let i = 0; i < collection.arrivals.length; i += 40) {
      const batch = collection.arrivals.slice(i, i + 40);
      await sql.transaction(
        batch.map(
          a => sql`
            INSERT INTO dongnai_vma_arrivals(
              schedule_id, itinerary_no, plan_date, arrived_at, vessel_name, imo_number, flag_code,
              vr_code, harbour_code, wharf_code, berth_name, terminal_code, berth_code, via_shifting,
              dwt, gt, loa, ship_agency_name, payload, updated_at
            ) VALUES (
              ${a.scheduleId}, ${a.itineraryNo}, ${a.planDate}::date, ${a.arrivedAt}::timestamptz,
              ${a.vesselName}, ${a.imoNumber}, ${a.flagCode},
              ${a.vrCode}, ${a.harbourCode}, ${a.wharfCode}, ${a.berthName},
              ${a.terminalCode}, ${a.berthCode}, ${a.viaShifting},
              ${a.dwt}, ${a.gt}, ${a.loa}, ${a.shipAgencyName}, ${JSON.stringify(a.payload)}::jsonb, now()
            )
            ON CONFLICT (schedule_id) DO UPDATE SET
              itinerary_no = EXCLUDED.itinerary_no,
              plan_date = EXCLUDED.plan_date,
              arrived_at = EXCLUDED.arrived_at,
              vessel_name = EXCLUDED.vessel_name,
              imo_number = COALESCE(EXCLUDED.imo_number, dongnai_vma_arrivals.imo_number),
              flag_code = COALESCE(EXCLUDED.flag_code, dongnai_vma_arrivals.flag_code),
              vr_code = COALESCE(EXCLUDED.vr_code, dongnai_vma_arrivals.vr_code),
              harbour_code = EXCLUDED.harbour_code,
              wharf_code = EXCLUDED.wharf_code,
              berth_name = EXCLUDED.berth_name,
              terminal_code = EXCLUDED.terminal_code,
              berth_code = EXCLUDED.berth_code,
              via_shifting = EXCLUDED.via_shifting,
              dwt = COALESCE(EXCLUDED.dwt, dongnai_vma_arrivals.dwt),
              gt = COALESCE(EXCLUDED.gt, dongnai_vma_arrivals.gt),
              loa = COALESCE(EXCLUDED.loa, dongnai_vma_arrivals.loa),
              ship_agency_name = COALESCE(EXCLUDED.ship_agency_name, dongnai_vma_arrivals.ship_agency_name),
              payload = EXCLUDED.payload,
              updated_at = now()
          `,
        ),
      );
    }

    for (let i = 0; i < collection.shiftings.length; i += 40) {
      const batch = collection.shiftings.slice(i, i + 40);
      await sql.transaction(
        batch.map(
          s => sql`
            INSERT INTO dongnai_vma_shiftings(
              shifting_id, itinerary_no, shifting_date, shifting_at, vessel_name,
              from_harbour_code, to_harbour_code, to_wharf_code, to_wharf_name,
              to_terminal_code, to_berth_code, reason_to_shift, updated_at
            ) VALUES (
              ${s.shiftingId}, ${s.itineraryNo}, ${s.shiftingDate}::date, ${s.shiftingAt}::timestamptz,
              ${s.vesselName}, ${s.fromHarbourCode}, ${s.toHarbourCode}, ${s.toWharfCode},
              ${s.toWharfName}, ${s.toTerminalCode}, ${s.toBerthCode}, ${s.reasonToShift}, now()
            )
            ON CONFLICT (shifting_id) DO UPDATE SET
              shifting_date = EXCLUDED.shifting_date,
              shifting_at = EXCLUDED.shifting_at,
              to_harbour_code = EXCLUDED.to_harbour_code,
              to_wharf_code = EXCLUDED.to_wharf_code,
              to_wharf_name = EXCLUDED.to_wharf_name,
              to_terminal_code = EXCLUDED.to_terminal_code,
              to_berth_code = EXCLUDED.to_berth_code,
              reason_to_shift = EXCLUDED.reason_to_shift,
              updated_at = now()
          `,
        ),
      );
    }

    for (let i = 0; i < collection.cargos.length; i += 40) {
      const batch = collection.cargos.slice(i, i + 40);
      await sql.transaction(
        batch.map(
          c => sql`
            INSERT INTO dongnai_vma_cargos(
              cargolist_id, itinerary_no, vessel_name, port_harbour_code, port_wharf_code,
              terminal_code, berth_code, cargo_category_name, cargo_type_name, cargo_code_name,
              description, quantity, unit, updated_at
            ) VALUES (
              ${c.cargolistId}, ${c.itineraryNo}, ${c.vesselName}, ${c.portHarbourCode},
              ${c.portWharfCode}, ${c.terminalCode}, ${c.berthCode}, ${c.cargoCategoryName},
              ${c.cargoTypeName}, ${c.cargoCodeName}, ${c.description}, ${c.quantity}, ${c.unit}, now()
            )
            ON CONFLICT (cargolist_id) DO UPDATE SET
              port_harbour_code = EXCLUDED.port_harbour_code,
              port_wharf_code = EXCLUDED.port_wharf_code,
              terminal_code = EXCLUDED.terminal_code,
              berth_code = EXCLUDED.berth_code,
              cargo_category_name = EXCLUDED.cargo_category_name,
              cargo_type_name = EXCLUDED.cargo_type_name,
              cargo_code_name = EXCLUDED.cargo_code_name,
              description = EXCLUDED.description,
              quantity = EXCLUDED.quantity,
              unit = EXCLUDED.unit,
              updated_at = now()
          `,
        ),
      );
    }

    if (collection.ships.length) {
      await saveDongNaiShips(sql, collection.ships);
    }

    await sql`
      UPDATE dongnai_vma_sync_runs
      SET
        finished_at = now(),
        status = 'success',
        arrivals_stored = ${collection.arrivals.length},
        pdn_arrivals_stored = ${pdnArrivalsStored},
        pap_arrivals_stored = ${papArrivalsStored},
        shiftings_stored = ${collection.shiftings.length},
        cargos_stored = ${collection.cargos.length}
      WHERE id = ${runId}::uuid
    `;

    return {
      runId,
      arrivalsStored: collection.arrivals.length,
      pdnArrivalsStored,
      papArrivalsStored,
      shiftingsStored: collection.shiftings.length,
      cargosStored: collection.cargos.length,
    };
  } catch (err) {
    await sql`
      UPDATE dongnai_vma_sync_runs
      SET
        finished_at = now(),
        status = 'failed',
        notes = COALESCE(notes, '') || ' | ' || ${err instanceof Error ? err.message : 'Error'}
      WHERE id = ${runId}::uuid
    `;
    throw err;
  }
}
