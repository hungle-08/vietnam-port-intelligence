import { isCdnTienSaHarbour, resolveCdnBerthCode } from './config';

export type VmaRawRecord = Record<string, unknown>;

export type ParsedCdnArrival = {
  scheduleId: number;
  itineraryNo: string | null;
  planDate: string; // YYYY-MM-DD in Asia/Ho_Chi_Minh
  arrivedAt: string; // ISO with +07:00
  vesselName: string;
  imoNumber: string | null;
  flagCode: string | null;
  harbourCode: string | null;
  wharfCode: string | null;
  berthName: string | null;
  cdnBerthCode: string | null;
  isCdnBerth: boolean;
  viaShifting: boolean;
  dwt: number | null;
  gt: number | null;
  loa: number | null;
  shipAgencyName: string | null;
  payload: VmaRawRecord;
};

export type ParsedCdnShifting = {
  shiftingId: number;
  itineraryNo: string;
  shiftingDate: string | null;
  shiftingAt: string | null;
  vesselName: string;
  fromHarbourCode: string | null;
  toHarbourCode: string | null;
  toWharfCode: string | null;
  toWharfName: string | null;
  isToCdn: boolean;
  toCdnBerthCode: string | null;
  reasonToShift: string | null;
  // Transient enrichment fields (used in memory to backfill parent arrival, not duplicated in shiftings table)
  enrichment: {
    imoNumber: string | null;
    shipAgencyName: string | null;
    dwt: number | null;
    gt: number | null;
    loa: number | null;
  };
};

export type ParsedCdnCargo = {
  cargolistId: number;
  itineraryNo: string;
  vesselName: string;
  portHarbourCode: string | null;
  isCdnBerth: boolean;
  cdnBerthCode: string | null;
  cargoCategoryName: string | null;
  cargoTypeName: string | null;
  cargoCodeName: string | null;
  description: string | null;
  quantity: number | null;
  unit: string | null;
};

function cleanText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).replace(/\s+/g, ' ').trim();
  return trimmed.length ? trimmed : null;
}

function positiveNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

/**
 * Parses Vinamarine VMA timestamps like "02/12/2026 04:00" or "02/12/2026"
 * into Vietnam calendar date (YYYY-MM-DD) and ISO timestamp (+07:00).
 * Filters out obvious source year typos (e.g. "03/03/3023").
 */
export function parseVmaDateTime(raw: unknown): { date: string; iso: string } | null {
  const text = cleanText(raw);
  if (!text) return null;
  const match = text.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const hour = match[4] ? Number(match[4]) : 0;
  const minute = match[5] ? Number(match[5]) : 0;
  const second = match[6] ? Number(match[6]) : 0;
  if (year < 2015 || year > 2035) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (hour > 23 || minute > 59 || second > 59) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null;
  }
  const date = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`;
  return { date, iso: `${date}T${time}+07:00` };
}

export function parseCdnArrival(raw: VmaRawRecord): ParsedCdnArrival | null {
  const scheduleId = positiveNumber(raw.vmaItineraryScheduleId);
  const vesselName = cleanText(raw.nameOfShip);
  const parsedArrival = parseVmaDateTime(raw.timeOfArrival);
  if (!scheduleId || !vesselName || !parsedArrival) return null;

  const harbourCode = cleanText(raw.portHarbourCode);
  const wharfCode = cleanText(raw.portWharfCode);
  const berthName = cleanText(raw.anchoringPortWharfName);
  const isCdnBerth = isCdnTienSaHarbour(harbourCode);
  const cdnBerthCode = resolveCdnBerthCode(harbourCode, wharfCode, berthName);

  return {
    scheduleId: Math.trunc(scheduleId),
    itineraryNo: cleanText(raw.itineraryNo),
    planDate: parsedArrival.date,
    arrivedAt: parsedArrival.iso,
    vesselName,
    imoNumber: cleanText(raw.imoNumber),
    flagCode: cleanText(raw.flagStateOfShip),
    harbourCode,
    wharfCode,
    berthName,
    cdnBerthCode,
    isCdnBerth,
    viaShifting: false,
    dwt: positiveNumber(raw.dwt),
    gt: positiveNumber(raw.gt),
    loa: positiveNumber(raw.loa),
    shipAgencyName: cleanText(raw.shipAgencyName),
    payload: raw,
  };
}

export function parseCdnShifting(raw: VmaRawRecord): ParsedCdnShifting | null {
  const shiftingId = positiveNumber(raw.vmaScheduleShiftingId);
  const itineraryNo = cleanText(raw.itineraryNo);
  const vesselName = cleanText(raw.nameOfShip);
  if (!shiftingId || !itineraryNo || !vesselName) return null;

  const rawDate = cleanText(raw.shiftingDate) ?? cleanText(raw.issueDate);
  const parsedDate = parseVmaDateTime(rawDate);
  const toHarbourCode = cleanText(raw.shiftingPortHarbourCode);
  const toWharfCode = cleanText(raw.shiftingPortWharfCode);
  const toWharfName = cleanText(raw.shiftingPortWharfName) ?? cleanText(raw.to);
  const isToCdn = isCdnTienSaHarbour(toHarbourCode);
  const toCdnBerthCode = resolveCdnBerthCode(toHarbourCode, toWharfCode, toWharfName);

  return {
    shiftingId: Math.trunc(shiftingId),
    itineraryNo,
    shiftingDate: parsedDate?.date ?? null,
    shiftingAt: parsedDate?.iso ?? null,
    vesselName,
    fromHarbourCode: cleanText(raw.anchoringPortHarbourCode),
    toHarbourCode,
    toWharfCode,
    toWharfName,
    isToCdn,
    toCdnBerthCode,
    reasonToShift: cleanText(raw.reasonToShift),
    enrichment: {
      imoNumber: cleanText(raw.imoNumber),
      shipAgencyName: cleanText(raw.shipAgencyName) ?? cleanText(raw.nameOfShipownersAgents),
      dwt: positiveNumber(raw.dwt),
      gt: positiveNumber(raw.gt),
      loa: positiveNumber(raw.loa),
    },
  };
}

export function parseCdnCargo(raw: VmaRawRecord): ParsedCdnCargo | null {
  const cargolistId = positiveNumber(raw.vmaScheduleCargolistId);
  const itineraryNo = cleanText(raw.itineraryNo);
  const vesselName = cleanText(raw.nameOfShip);
  if (!cargolistId || !itineraryNo || !vesselName) return null;

  const portHarbourCode = cleanText(raw.portHarbourCode);
  const portWharfCode = cleanText(raw.portWharfCode);
  const portWharfName = cleanText(raw.portWharfName);
  const isCdnBerth = isCdnTienSaHarbour(portHarbourCode);
  const cdnBerthCode = resolveCdnBerthCode(portHarbourCode, portWharfCode, portWharfName);

  return {
    cargolistId: Math.trunc(cargolistId),
    itineraryNo,
    vesselName,
    portHarbourCode,
    isCdnBerth,
    cdnBerthCode,
    cargoCategoryName: cleanText(raw.cargoCategoryName),
    cargoTypeName: cleanText(raw.cargoTypeName),
    cargoCodeName: cleanText(raw.cargoCodeName),
    description: cleanText(raw.description),
    quantity: positiveNumber(raw.quantity),
    unit: cleanText(raw.unit),
  };
}

/**
 * Resolves effective CDN berth attribution for arrivals that first entered at
 * anchorage (BC318) or pilot station (R0001) and later shifted into Tien Sa (BC78).
 */
export function resolveEffectiveCdnAttribution(
  arrivals: ParsedCdnArrival[],
  shiftings: ParsedCdnShifting[],
): ParsedCdnArrival[] {
  const cdnShiftByItinerary = new Map<string, ParsedCdnShifting>();
  for (const s of shiftings) {
    if (!s.isToCdn) continue;
    const existing = cdnShiftByItinerary.get(s.itineraryNo);
    if (!existing || (s.shiftingAt && (!existing.shiftingAt || s.shiftingAt < existing.shiftingAt))) {
      cdnShiftByItinerary.set(s.itineraryNo, s);
    }
  }

  return arrivals.map(arrival => {
    if (arrival.isCdnBerth) return arrival;
    const cdnShift = arrival.itineraryNo ? cdnShiftByItinerary.get(arrival.itineraryNo) : undefined;
    if (!cdnShift) return arrival;
    return {
      ...arrival,
      harbourCode: cdnShift.toHarbourCode,
      wharfCode: cdnShift.toWharfCode,
      berthName: cdnShift.toWharfName ?? arrival.berthName,
      cdnBerthCode: cdnShift.toCdnBerthCode,
      isCdnBerth: true,
      viaShifting: true,
      imoNumber: arrival.imoNumber ?? cdnShift.enrichment.imoNumber,
      shipAgencyName: arrival.shipAgencyName ?? cdnShift.enrichment.shipAgencyName,
      dwt: arrival.dwt ?? cdnShift.enrichment.dwt,
      gt: arrival.gt ?? cdnShift.enrichment.gt,
      loa: arrival.loa ?? cdnShift.enrichment.loa,
    };
  });
}
