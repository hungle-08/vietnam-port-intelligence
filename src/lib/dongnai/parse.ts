import { classifyDongNaiBerth, type DongNaiTerminalCode } from './config';

export type DongNaiRawRecord = Record<string, unknown>;

export type ParsedDongNaiArrival = {
  scheduleId: number;
  itineraryNo: string | null;
  planDate: string; // YYYY-MM-DD in Asia/Ho_Chi_Minh
  arrivedAt: string; // ISO with +07:00
  vesselName: string;
  imoNumber: string | null;
  flagCode: string | null;
  vrCode: string | null;
  harbourCode: string | null;
  wharfCode: string | null;
  berthName: string | null;
  terminalCode: DongNaiTerminalCode | null;
  berthCode: string | null;
  viaShifting: boolean;
  dwt: number | null;
  gt: number | null;
  loa: number | null;
  shipAgencyName: string | null;
  payload: DongNaiRawRecord;
};

export type ParsedDongNaiShifting = {
  shiftingId: number;
  itineraryNo: string;
  shiftingDate: string | null;
  shiftingAt: string | null;
  vesselName: string;
  fromHarbourCode: string | null;
  toHarbourCode: string | null;
  toWharfCode: string | null;
  toWharfName: string | null;
  toTerminalCode: DongNaiTerminalCode | null;
  toBerthCode: string | null;
  reasonToShift: string | null;
  enrichment: {
    imoNumber: string | null;
    shipAgencyName: string | null;
    dwt: number | null;
    gt: number | null;
    loa: number | null;
  };
};

export type ParsedDongNaiCargo = {
  cargolistId: number;
  itineraryNo: string;
  vesselName: string;
  portHarbourCode: string | null;
  portWharfCode: string | null;
  terminalCode: DongNaiTerminalCode | null;
  berthCode: string | null;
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

function nonNegativeNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

/**
 * Parses Dong Nai VMA timestamps like "03/12/2026 07:00" or "03/12/2026"
 * into Vietnam calendar date (YYYY-MM-DD) and ISO timestamp (+07:00).
 * Deterministically rejects typo outliers earlier than 2015 or later than `maxAllowedDate`.
 */
export function parseDongNaiVmaDateTime(
  raw: unknown,
  maxAllowedDate?: string,
): { date: string; iso: string } | null {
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
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  const date = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  if (maxAllowedDate && date > maxAllowedDate) return null;
  const time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`;
  return { date, iso: `${date}T${time}+07:00` };
}

export function parseDongNaiArrival(
  raw: DongNaiRawRecord,
  maxAllowedDate?: string,
): ParsedDongNaiArrival | null {
  const scheduleId = positiveNumber(raw.vmaItineraryScheduleId);
  const vesselName = cleanText(raw.nameOfShip);
  const parsedArrival = parseDongNaiVmaDateTime(raw.timeOfArrival, maxAllowedDate);
  if (!scheduleId || !vesselName || !parsedArrival) return null;

  const harbourCode = cleanText(raw.portHarbourCode);
  const wharfCode = cleanText(raw.portWharfCode);
  const berthName = cleanText(raw.anchoringPortWharfName);
  const { terminalCode, berthCode } = classifyDongNaiBerth(harbourCode, wharfCode, berthName);

  return {
    scheduleId: Math.trunc(scheduleId),
    itineraryNo: cleanText(raw.itineraryNo),
    planDate: parsedArrival.date,
    arrivedAt: parsedArrival.iso,
    vesselName,
    imoNumber: cleanText(raw.imoNumber),
    flagCode: cleanText(raw.flagStateOfShip),
    vrCode: cleanText(raw.vrCode),
    harbourCode,
    wharfCode,
    berthName,
    terminalCode,
    berthCode,
    viaShifting: false,
    dwt: positiveNumber(raw.dwt),
    gt: positiveNumber(raw.gt),
    loa: positiveNumber(raw.loa),
    shipAgencyName: cleanText(raw.shipAgencyName),
    payload: raw,
  };
}

export function parseDongNaiShifting(
  raw: DongNaiRawRecord,
  maxAllowedDate?: string,
): ParsedDongNaiShifting | null {
  const shiftingId = positiveNumber(raw.vmaScheduleShiftingId);
  const itineraryNo = cleanText(raw.itineraryNo);
  const vesselName = cleanText(raw.nameOfShip);
  if (!shiftingId || !itineraryNo || !vesselName) return null;

  const rawDate = cleanText(raw.shiftingDate) ?? cleanText(raw.issueDate);
  const parsedDate = parseDongNaiVmaDateTime(rawDate, maxAllowedDate);
  const toHarbourCode = cleanText(raw.shiftingPortHarbourCode);
  const toWharfCode = cleanText(raw.shiftingPortWharfCode);
  const toWharfName = cleanText(raw.shiftingPortWharfName) ?? cleanText(raw.to);
  const { terminalCode: toTerminalCode, berthCode: toBerthCode } = classifyDongNaiBerth(
    toHarbourCode,
    toWharfCode,
    toWharfName,
  );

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
    toTerminalCode,
    toBerthCode,
    reasonToShift: cleanText(raw.reasonToShift),
    enrichment: {
      imoNumber: cleanText(raw.imoNumber),
      shipAgencyName: cleanText(raw.shipAgencyName),
      dwt: positiveNumber(raw.dwt),
      gt: positiveNumber(raw.gt),
      loa: positiveNumber(raw.loa),
    },
  };
}

export function parseDongNaiCargo(raw: DongNaiRawRecord): ParsedDongNaiCargo | null {
  const cargolistId = positiveNumber(raw.vmaScheduleCargolistId);
  const itineraryNo = cleanText(raw.itineraryNo);
  const vesselName = cleanText(raw.nameOfShip);
  if (!cargolistId || !itineraryNo || !vesselName) return null;

  // Live Dong Nai VMA responses emit vessel-level summary rows with empty portHarbourCode
  // alongside per-berth unloading rows; keep empty portHarbourCode unclassified so berth queries never double-count.
  const portHarbourCode = cleanText(raw.portHarbourCode);
  const portWharfCode = cleanText(raw.portWharfCode);
  const portWharfName = cleanText(raw.portWharfName);
  const { terminalCode, berthCode } = portHarbourCode
    ? classifyDongNaiBerth(portHarbourCode, portWharfCode, portWharfName)
    : { terminalCode: null, berthCode: null };

  return {
    cargolistId: Math.trunc(cargolistId),
    itineraryNo,
    vesselName,
    portHarbourCode,
    portWharfCode,
    terminalCode,
    berthCode,
    cargoCategoryName: cleanText(raw.cargoCategoryName),
    cargoTypeName: cleanText(raw.cargoTypeName),
    cargoCodeName: cleanText(raw.cargoCodeName),
    description: cleanText(raw.description),
    quantity: nonNegativeNumber(raw.quantity),
    unit: cleanText(raw.unit)?.toUpperCase() ?? null,
  };
}

/**
 * Resolves multi-terminal berth attribution across PDN (Go Dau A/B, Long Binh Tan) and PAP (Phuoc An).
 * If an arrival initially anchored at an unclassified zone (terminalCode === null, e.g. K0001/BC401)
 * and a shifting order for the same itineraryNo moved it to any classified terminal, attribute it with viaShifting = true.
 * Direct calls already classified keep their original terminal on intra-port berth shifts.
 */
export function resolveEffectiveDongNaiAttribution(
  arrivals: ParsedDongNaiArrival[],
  shiftings: ParsedDongNaiShifting[],
): ParsedDongNaiArrival[] {
  const shiftsByItinerary = new Map<string, ParsedDongNaiShifting[]>();
  for (const s of shiftings) {
    const list = shiftsByItinerary.get(s.itineraryNo);
    if (list) list.push(s);
    else shiftsByItinerary.set(s.itineraryNo, [s]);
  }

  return arrivals.map(arrival => {
    const rawRelated = arrival.itineraryNo ? shiftsByItinerary.get(arrival.itineraryNo) : undefined;
    if (!rawRelated?.length) return arrival;

    // Sort chronologically by earliest shiftingAt (tie-break shiftingId) for deterministic attribution
    const related = [...rawRelated].sort((a, b) => {
      const cmp = (a.shiftingAt ?? '9999').localeCompare(b.shiftingAt ?? '9999');
      return cmp !== 0 ? cmp : a.shiftingId - b.shiftingId;
    });

    // Backfill each vessel spec field independently across shifting orders
    const enriched: ParsedDongNaiArrival = {
      ...arrival,
      imoNumber:
        arrival.imoNumber ?? related.find(s => s.enrichment.imoNumber !== null)?.enrichment.imoNumber ?? null,
      shipAgencyName:
        arrival.shipAgencyName ??
        related.find(s => s.enrichment.shipAgencyName !== null)?.enrichment.shipAgencyName ??
        null,
      dwt: arrival.dwt ?? related.find(s => s.enrichment.dwt !== null)?.enrichment.dwt ?? null,
      gt: arrival.gt ?? related.find(s => s.enrichment.gt !== null)?.enrichment.gt ?? null,
      loa: arrival.loa ?? related.find(s => s.enrichment.loa !== null)?.enrichment.loa ?? null,
    };

    if (enriched.terminalCode !== null) return enriched;

    const targetShift = related.find(s => s.toTerminalCode !== null);
    if (!targetShift) return enriched;

    return {
      ...enriched,
      harbourCode: targetShift.toHarbourCode ?? enriched.harbourCode,
      wharfCode: targetShift.toWharfCode ?? enriched.wharfCode,
      berthName: targetShift.toWharfName ?? enriched.berthName,
      terminalCode: targetShift.toTerminalCode,
      berthCode: targetShift.toBerthCode,
      viaShifting: true,
    };
  });
}
