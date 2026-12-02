import { describe, expect, it } from 'vitest';
import { isCdnTienSaHarbour, resolveCdnBerthCode } from '@/lib/cdn/config';
import {
  parseCdnArrival,
  parseCdnCargo,
  parseCdnShifting,
  parseVmaDateTime,
  resolveEffectiveCdnAttribution,
} from '@/lib/cdn/parse';

describe('CDN VMA Da Nang parser & attribution', () => {
  it('parses valid VMA timestamps and rejects out-of-range year typos', () => {
    expect(parseVmaDateTime('02/12/2026 04:00')).toEqual({
      date: '2026-12-02',
      iso: '2026-12-02T04:00:00+07:00',
    });
    expect(parseVmaDateTime('03/03/3023 19:00')).toBeNull();
    expect(parseVmaDateTime('')).toBeNull();
  });

  it('resolves Tien Sa berth codes cleanly and excludes non-CDN harbours', () => {
    expect(isCdnTienSaHarbour('BC78')).toBe(true);
    expect(isCdnTienSaHarbour('BC318')).toBe(false);
    expect(resolveCdnBerthCode('BC78', '41308', 'Mép thượng lưu Cầu cảng số 1 (Tiên Sa 1b)')).toBe('TS1B');
    expect(resolveCdnBerthCode('BC78', '70226', 'Cầu cảng số 4 (Tiên Sa 4)')).toBe('TS4');
    expect(resolveCdnBerthCode('BC82', '6X193', 'Cảng Sơn Trà')).toBeNull();
  });

  it('attributes anchorage arrivals that later shift into Tien Sa (BC78)', () => {
    const arrival = parseCdnArrival({
      vmaItineraryScheduleId: 79155,
      itineraryNo: 'DNG.NOV2600445',
      nameOfShip: 'NAM PHÁT 268',
      timeOfArrival: '01/12/2026 23:00',
      portHarbourCode: 'BC318',
      portWharfCode: '41326',
      anchoringPortWharfName: 'KHU VỰC HH ĐÀ NẴNG, Khu neo Vịnh Đà Nẵng, Khu neo',
      dwt: 5120,
      gt: 2999,
      loa: 92.5,
    });
    expect(arrival).not.toBeNull();
    expect(arrival!.isCdnBerth).toBe(false);
    expect(arrival!.viaShifting).toBe(false);

    const shifting = parseCdnShifting({
      vmaScheduleShiftingId: 28001,
      itineraryNo: 'DNG.NOV2600445',
      nameOfShip: 'NAM PHÁT 268',
      shiftingDate: '02/12/2026 06:00',
      anchoringPortHarbourCode: 'BC318',
      shiftingPortHarbourCode: 'BC78',
      shiftingPortWharfCode: '41309',
      shiftingPortWharfName: 'Mép hạ lưu Cầu cảng số 2 (Tiên Sa 2a)',
      to: 'Bến cảng Tiên Sa, Mép hạ lưu Cầu cảng số 2 (Tiên Sa 2a)',
      imoNumber: '9876543',
      shipAgencyName: 'DAI LY ABC',
    });
    expect(shifting).not.toBeNull();
    expect(shifting!.isToCdn).toBe(true);
    expect(shifting!.toCdnBerthCode).toBe('TS2A');

    const [resolved] = resolveEffectiveCdnAttribution([arrival!], [shifting!]);
    expect(resolved.isCdnBerth).toBe(true);
    expect(resolved.viaShifting).toBe(true);
    expect(resolved.harbourCode).toBe('BC78');
    expect(resolved.cdnBerthCode).toBe('TS2A');
    expect(resolved.imoNumber).toBe('9876543');
    expect(resolved.shipAgencyName).toBe('DAI LY ABC');
  });

  it('parses slim cargo rows accurately', () => {
    const cargo = parseCdnCargo({
      vmaScheduleCargolistId: 9001,
      itineraryNo: 'DNG.NOV2600438',
      nameOfShip: 'BIENDONG MARINER',
      portHarbourCode: 'BC78',
      portWharfCode: '70227',
      portWharfName: 'Cầu cảng số 5 (Tiên Sa 5)',
      cargoCategoryName: 'HÀNG NỘI ĐỊA (HÀNG DỠ)',
      cargoTypeName: 'CONTAINER',
      cargoCodeName: 'CONTAINER CÓ HÀNG',
      description: 'Import: 280 Conts / 420 Teus',
      quantity: 3985,
      unit: 'TNE',
    });
    expect(cargo).not.toBeNull();
    expect(cargo!.isCdnBerth).toBe(true);
    expect(cargo!.cdnBerthCode).toBe('TS5');
    expect(cargo!.quantity).toBe(3985);
    expect(cargo!.description).toBe('Import: 280 Conts / 420 Teus');
  });
});
