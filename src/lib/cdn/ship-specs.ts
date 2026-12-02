import type { ParsedCdnArrival, VmaRawRecord } from './parse';

export type CdnShipSpec = {
  imoNumber: string;
  shipName: string;
  flagCode: string | null;
  dwt: number | null;
  gt: number | null;
  loa: number | null;
};

export function positiveNum(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function cleanStr(value: unknown): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const s = String(value).trim();
  return s ? s : null;
}

/**
 * Matches a vessel record from VMA's `getVmaShip_Ship_URL` response.
 * When `target.imoNumber` is provided, strictly requires exact IMO equality
 * to prevent ever cross-contaminating specs between similarly named ships.
 */
export function matchVmaShipRecord(
  rows: VmaRawRecord[],
  target: { imoNumber: string | null; vesselName: string },
): CdnShipSpec | null {
  if (!rows.length) return null;
  const targetImo = cleanStr(target.imoNumber);
  const targetName = target.vesselName.trim().toUpperCase();

  let matched: VmaRawRecord | undefined;

  if (targetImo) {
    const imoMatches = rows.filter(r => cleanStr(r.imoNumber) === targetImo);
    matched =
      imoMatches.find(r => positiveNum(r.dwt) !== null) ??
      imoMatches.find(r => positiveNum(r.gt) !== null || positiveNum(r.loa) !== null);
  } else {
    const exactNameMatches = rows.filter(
      r => (cleanStr(r.shipName)?.toUpperCase() ?? '') === targetName,
    );
    if (exactNameMatches.length === 1) {
      matched = exactNameMatches[0];
    }
  }

  if (!matched) return null;

  const imoNumber = cleanStr(matched.imoNumber) ?? targetImo;
  if (!imoNumber) return null;

  const dwt = positiveNum(matched.dwt);
  const gt = positiveNum(matched.gt);
  const loa = positiveNum(matched.loa);
  if (dwt === null && gt === null && loa === null) return null;

  return {
    imoNumber,
    shipName: cleanStr(matched.shipName) ?? target.vesselName.trim(),
    flagCode: cleanStr(matched.flagStateOfShip),
    dwt,
    gt,
    loa,
  };
}

export function mergeShipSpec(
  existing: CdnShipSpec | undefined,
  incoming: CdnShipSpec,
): CdnShipSpec {
  if (!existing) return incoming;
  return {
    imoNumber: existing.imoNumber,
    shipName: existing.shipName || incoming.shipName,
    flagCode: existing.flagCode ?? incoming.flagCode,
    dwt: existing.dwt ?? incoming.dwt,
    gt: existing.gt ?? incoming.gt,
    loa: existing.loa ?? incoming.loa,
  };
}

/**
 * Non-destructively fills missing DWT, GT, and LOA on arrival rows from IMO-indexed specs.
 * Existing positive values on an arrival row are never overwritten.
 */
export function applyShipSpecsToArrivals(
  arrivals: ParsedCdnArrival[],
  specsByImo: Map<string, CdnShipSpec>,
): ParsedCdnArrival[] {
  return arrivals.map(arrival => {
    const imo = cleanStr(arrival.imoNumber);
    if (!imo) return arrival;
    const spec = specsByImo.get(imo);
    if (!spec) return arrival;

    const dwt = arrival.dwt !== null && arrival.dwt > 0 ? arrival.dwt : spec.dwt;
    const gt = arrival.gt !== null && arrival.gt > 0 ? arrival.gt : spec.gt;
    const loa = arrival.loa !== null && arrival.loa > 0 ? arrival.loa : spec.loa;

    if (dwt === arrival.dwt && gt === arrival.gt && loa === arrival.loa) {
      return arrival;
    }
    return { ...arrival, dwt, gt, loa };
  });
}
