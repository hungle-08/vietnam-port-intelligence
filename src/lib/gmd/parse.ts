import * as cheerio from 'cheerio';
import { resolveHcmTerminalCode, type HcmTerminalCode } from './config';

export type ParsedHcmArrival = {
  eventKey: string;
  planDate: string;
  plannedTime: string | null;
  vesselName: string;
  callSign: string | null;
  flagName: string | null;
  dwt: number | null;
  loa: number | null;
  draft: number | null;
  cargoInfo: string | null;
  berthName: string;
  terminalCode: HcmTerminalCode | null;
  shipAgencyName: string | null;
  channelName: string | null;
};

function cleanCell(value: string | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function parsePositiveNum(value: string | undefined): number | null {
  const s = cleanCell(value).replace(/,/g, '');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function cleanVesselName(value: string | undefined): string {
  return cleanCell(value).replace(/^\*+\s*/, '').trim();
}

function normalizeTime(value: string | undefined): string | null {
  const s = cleanCell(value);
  const m = s.match(/\b(\d{1,2}):(\d{2})\b/);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function parseHcmScheduleDate(html: string): string | null {
  const $ = cheerio.load(html);
  const isoVal = $('#ctl22_txtDate').attr('value')?.trim();
  if (isoVal && /^\d{4}-\d{2}-\d{2}$/.test(isoVal)) return isoVal;
  const dmyVal = $('#ctl22_txtDate_dateInput').attr('value')?.trim();
  const m = dmyVal?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return null;
}

/**
 * Extracts Table #4 ("Tàu đến") from Cảng vụ Hàng hải TP.HCM – Vũng Tàu schedule HTML.
 * Identifies the arrivals table dynamically by header columns (`Tên tàu`, `DWT`, `Vị trí neo đậu`,
 * `Dự kiến đến`) so minor DOM table-index shifts never break parsing.
 */
export function parseHcmArrivalsHtml(html: string, expectedDate: string): ParsedHcmArrival[] {
  const $ = cheerio.load(html);
  let arrivalTable: ReturnType<typeof $> | null = null;

  $('table').each((_, tbl) => {
    const firstRowText = $(tbl)
      .find('tr')
      .first()
      .text()
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
    if (
      firstRowText.includes('tên tàu') &&
      firstRowText.includes('dwt') &&
      firstRowText.includes('vị trí neo đậu') &&
      firstRowText.includes('dự kiến đến')
    ) {
      arrivalTable = $(tbl);
      return false;
    }
  });

  if (!arrivalTable) return [];

  const dedup = new Map<string, ParsedHcmArrival>();
  (arrivalTable as ReturnType<typeof $>).find('tr').each((rowIdx, tr) => {
    if (rowIdx === 0) return;
    const cells = $(tr)
      .find('td')
      .map((__, td) => cleanCell($(td).text()))
      .get();
    if (cells.length < 10) return;

    const vesselName = cleanVesselName(cells[1]);
    const berthName = cleanCell(cells[8]);
    if (!vesselName || !berthName) return;

    const flagName = cleanCell(cells[2]) || null;
    const callSign = cleanCell(cells[3]) || null;
    const dwt = parsePositiveNum(cells[4]);
    const loa = parsePositiveNum(cells[5]);
    const draft = parsePositiveNum(cells[6]);
    const rawCargo = cleanCell(cells[7]);
    const cargoInfo = rawCargo && rawCargo.toUpperCase() !== 'NIL' ? rawCargo : null;
    const plannedTime = normalizeTime(cells[9]);
    const shipAgencyName = cleanCell(cells[12]) || null;
    const channelName = cleanCell(cells[13]) || null;
    const terminalCode = resolveHcmTerminalCode(berthName);

    const eventKey = [
      expectedDate,
      vesselName.toUpperCase(),
      (callSign ?? '-').toUpperCase(),
      berthName.toUpperCase(),
      plannedTime ?? '-',
    ].join('|');

    if (!dedup.has(eventKey)) {
      dedup.set(eventKey, {
        eventKey,
        planDate: expectedDate,
        plannedTime,
        vesselName,
        callSign,
        flagName,
        dwt,
        loa,
        draft,
        cargoInfo,
        berthName,
        terminalCode,
        shipAgencyName,
        channelName,
      });
    }
  });

  return [...dedup.values()];
}
