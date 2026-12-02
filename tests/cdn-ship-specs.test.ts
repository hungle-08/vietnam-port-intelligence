import { describe, expect, it } from 'vitest';
import type { ParsedCdnArrival } from '../src/lib/cdn/parse';
import {
  applyShipSpecsToArrivals,
  matchVmaShipRecord,
  type CdnShipSpec,
} from '../src/lib/cdn/ship-specs';

describe('CDN ship spec matching & enrichment', () => {
  it('strictly matches by imoNumber even when multiple ships share similar names', () => {
    const rows = [
      { shipName: 'MAERSK JAKARTA', imoNumber: '1111111', dwt: 9999, gt: 8888, loa: 100 },
      { shipName: 'MAERSK JAKARTA', imoNumber: '9865881', dwt: 37505, gt: 32965, loa: 185.99, flagStateOfShip: 'SG' },
    ];
    const matched = matchVmaShipRecord(rows, {
      imoNumber: '9865881',
      vesselName: 'MAERSK JAKARTA',
    });
    expect(matched).toEqual({
      imoNumber: '9865881',
      shipName: 'MAERSK JAKARTA',
      flagCode: 'SG',
      dwt: 37505,
      gt: 32965,
      loa: 185.99,
    });
  });

  it('rejects mismatched imoNumber so wrong vessel DWT is never applied', () => {
    const rows = [
      { shipName: '107 HYODONG CHEMI', imoNumber: '9123456', dwt: 3447, gt: 2440, loa: 87.31 },
    ];
    const matched = matchVmaShipRecord(rows, {
      imoNumber: '9865881',
      vesselName: 'MAERSK JAKARTA',
    });
    expect(matched).toBeNull();
  });

  it('ignores zero or non-positive specs and never overwrites existing positive DWT/GT/LOA', () => {
    const baseArrival: ParsedCdnArrival = {
      scheduleId: 1001,
      itineraryNo: 'DNG.NOV2600001',
      planDate: '2026-11-28',
      arrivedAt: '2026-11-28T01:00:00+07:00',
      vesselName: 'MAERSK JAKARTA',
      imoNumber: '9865881',
      flagCode: 'SG',
      harbourCode: 'BC78',
      wharfCode: '70226',
      berthName: 'Tiên Sa 4',
      cdnBerthCode: 'TS4',
      isCdnBerth: true,
      viaShifting: false,
      dwt: null,
      gt: 32000,
      loa: null,
      shipAgencyName: 'Vietfracht',
      payload: {},
    };

    const cache = new Map<string, CdnShipSpec>([
      [
        '9865881',
        {
          imoNumber: '9865881',
          shipName: 'MAERSK JAKARTA',
          flagCode: 'SG',
          dwt: 37505,
          gt: 32965,
          loa: 185.99,
        },
      ],
    ]);

    const enriched = applyShipSpecsToArrivals([baseArrival], cache);
    expect(enriched[0].dwt).toBe(37505);
    // Existing positive GT is preserved, not overwritten
    expect(enriched[0].gt).toBe(32000);
    expect(enriched[0].loa).toBe(185.99);
  });

  it('returns null when VMA record only has zero specs', () => {
    const rows = [{ shipName: 'EMPTY SHIP', imoNumber: '9000001', dwt: 0, gt: 0, loa: 0 }];
    expect(matchVmaShipRecord(rows, { imoNumber: '9000001', vesselName: 'EMPTY SHIP' })).toBeNull();
  });
});
