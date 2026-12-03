import { beforeEach, describe, expect, it, vi } from 'vitest';

const jobsMock = vi.hoisted(() => ({ runDongNaiDaily: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('../src/lib/dongnai/jobs', () => ({
  runDongNaiDaily: jobsMock.runDongNaiDaily,
}));

import {
  classifyDongNaiBerth,
  DONGNAI_VMA_BASE_URL,
  validateDongNaiConfig,
} from '../src/lib/dongnai/config';
import {
  parseDongNaiArrival,
  parseDongNaiCargo,
  parseDongNaiShifting,
  parseDongNaiVmaDateTime,
  resolveEffectiveDongNaiAttribution,
} from '../src/lib/dongnai/parse';
import { collectDongNaiVmaRange } from '../src/lib/dongnai/collect';
import { GET as cronGet } from '../src/app/api/cron/dongnai-vessel-plans/route';

beforeEach(() => {
  jobsMock.runDongNaiDaily.mockReset();
});

describe('Dong Nai VMA config and berth classification', () => {
  it('validates allowed Dong Nai VMA hosts (static IP and official domain) and rejects arbitrary hosts', () => {
    expect(
      validateDongNaiConfig({
        enabled: true,
        intervalDays: 1,
        runHour: 8,
        sourceUrl: 'http://123.25.204.166/web/guest/public-kh',
      }),
    ).toEqual({
      enabled: true,
      intervalDays: 1,
      runHour: 8,
      sourceUrl: 'http://123.25.204.166',
    });

    expect(
      validateDongNaiConfig({
        enabled: true,
        intervalDays: 2,
        runHour: 8,
        sourceUrl: 'https://tttb.cangvuhanghaidongnai.gov.vn/public-kh',
      }).sourceUrl,
    ).toBe('https://tttb.cangvuhanghaidongnai.gov.vn');

    expect(() =>
      validateDongNaiConfig({
        enabled: true,
        intervalDays: 1,
        runHour: 8,
        sourceUrl: 'https://evil.example.com',
      }),
    ).toThrow();

    expect(() =>
      validateDongNaiConfig({
        enabled: true,
        intervalDays: 7,
        runHour: 8,
        sourceUrl: DONGNAI_VMA_BASE_URL,
      }),
    ).toThrow();
  });

  it('classifies PDN (Go Dau B, Go Dau A, Long Binh Tan) and PAP (Phuoc An) while strictly excluding Sowatco Long Binh & Vedan', () => {
    expect(classifyDongNaiBerth('BC187', '55122', 'Bến cảng Gò Dầu B, Cầu cảng số 1')).toEqual({
      terminalCode: 'PDN_GO_DAU_B',
      berthCode: 'B1',
    });
    expect(classifyDongNaiBerth('BC187', '6X365', 'Bến cảng Gò Dầu B, Cầu cảng số 4')).toEqual({
      terminalCode: 'PDN_GO_DAU_B',
      berthCode: 'B4',
    });
    expect(classifyDongNaiBerth('BC187', '99999', 'Bến cảng Gò Dầu B, Cầu cảng số 6')).toEqual({
      terminalCode: 'PDN_GO_DAU_B',
      berthCode: 'B6',
    });
    expect(classifyDongNaiBerth('BC186', '55119', 'Bến cảng Gò Dầu A, GÒ DẦU A1')).toEqual({
      terminalCode: 'PDN_GO_DAU_A',
      berthCode: 'A1',
    });
    expect(classifyDongNaiBerth('BC186', '55121', 'Bến cảng Gò Dầu A, Cầu cảng số 3')).toEqual({
      terminalCode: 'PDN_GO_DAU_A',
      berthCode: 'A3',
    });
    expect(
      classifyDongNaiBerth(
        'BC185',
        '54948',
        'Bến cảng Đồng Nai - Phân cảng Long Bình Tân, Cầu cảng số 2',
      ),
    ).toEqual({
      terminalCode: 'PDN_LONG_BINH_TAN',
      berthCode: 'LBT2',
    });
    expect(classifyDongNaiBerth('K0002', 'K0010', 'Bến cảng Phước An, Cầu cảng số 6')).toEqual({
      terminalCode: 'PAP_PHUOC_AN',
      berthCode: 'PA6',
    });

    // Strict exclusions
    expect(
      classifyDongNaiBerth('K0005', 'K0015', 'Cảng thủy nội địa Long Bình, Cầu cảng số 2'),
    ).toEqual({ terminalCode: null, berthCode: null });
    expect(classifyDongNaiBerth('BC188', '55118', 'Bến cảng chuyên dùng Phước Thái - Vedan')).toEqual(
      { terminalCode: null, berthCode: null },
    );
    expect(classifyDongNaiBerth('K0001', 'K0001', 'KHU NEO VŨNG TÀU')).toEqual({
      terminalCode: null,
      berthCode: null,
    });
  });
});

describe('Dong Nai VMA parsing, outlier filtering, shifting attribution, and cargo deduplication', () => {
  it('deterministically rejects future-year typo outliers like 2028 and 2032', () => {
    expect(parseDongNaiVmaDateTime('22/05/2032 00:00', '2026-12-17')).toBeNull();
    expect(parseDongNaiVmaDateTime('24/07/2028 09:49', '2026-12-17')).toBeNull();
    expect(parseDongNaiVmaDateTime('03/12/2026 07:00', '2026-12-17')).toEqual({
      date: '2026-12-03',
      iso: '2026-12-03T07:00:00+07:00',
    });
  });

  it('attributes anchorage arrivals shifted into Go Dau B or Phuoc An without overwriting intra-port berth shifts', () => {
    const anchorageArrival = parseDongNaiArrival(
      {
        vmaItineraryScheduleId: 1001,
        itineraryNo: 'DNI.DEC2600001',
        timeOfArrival: '01/12/2026 08:00',
        nameOfShip: 'OCEAN BULKER',
        imoNumber: '9123456',
        portHarbourCode: 'K0001',
        portWharfCode: 'K0001',
        anchoringPortWharfName: 'KHU NEO VŨNG TÀU',
        dwt: 28000,
      },
      '2026-12-17',
    )!;
    const directArrival = parseDongNaiArrival(
      {
        vmaItineraryScheduleId: 1002,
        itineraryNo: 'DNI.DEC2600002',
        timeOfArrival: '01/12/2026 10:00',
        nameOfShip: 'HAI NAM 39',
        imoNumber: '9276755',
        portHarbourCode: 'BC187',
        portWharfCode: '55122',
        anchoringPortWharfName: 'Bến cảng Gò Dầu B, Cầu cảng số 1',
        dwt: 29794,
      },
      '2026-12-17',
    )!;

    const shiftToGoDauB = parseDongNaiShifting(
      {
        vmaScheduleShiftingId: 5001,
        itineraryNo: 'DNI.DEC2600001',
        shiftingDate: '02/12/2026 06:00',
        nameOfShip: 'OCEAN BULKER',
        anchoringPortHarbourCode: 'K0001',
        shiftingPortHarbourCode: 'BC187',
        shiftingPortWharfCode: '6X365',
        shiftingPortWharfName: 'Cầu cảng số 4',
      },
      '2026-12-17',
    )!;
    const intraShift = parseDongNaiShifting(
      {
        vmaScheduleShiftingId: 5002,
        itineraryNo: 'DNI.DEC2600002',
        shiftingDate: '02/12/2026 09:00',
        nameOfShip: 'HAI NAM 39',
        anchoringPortHarbourCode: 'BC187',
        shiftingPortHarbourCode: 'BC186',
        shiftingPortWharfCode: '55121',
        shiftingPortWharfName: 'Cầu cảng số 3',
      },
      '2026-12-17',
    )!;

    const resolved = resolveEffectiveDongNaiAttribution(
      [anchorageArrival, directArrival],
      [shiftToGoDauB, intraShift],
    );
    expect(resolved[0]).toMatchObject({
      terminalCode: 'PDN_GO_DAU_B',
      berthCode: 'B4',
      viaShifting: true,
    });
    expect(resolved[1]).toMatchObject({
      terminalCode: 'PDN_GO_DAU_B',
      berthCode: 'B1',
      viaShifting: false,
    });

    // Chronological multi-shifting ordering & per-field spec backfill
    const multiAnchorage = parseDongNaiArrival(
      {
        vmaItineraryScheduleId: 1003,
        itineraryNo: 'DNI.DEC2600003',
        timeOfArrival: '01/12/2026 06:00',
        nameOfShip: 'MULTI SHIFT',
        portHarbourCode: 'K0001',
        portWharfCode: 'K0001',
        anchoringPortWharfName: 'KHU NEO VŨNG TÀU',
      },
      '2026-12-17',
    )!;
    const laterShift = parseDongNaiShifting(
      {
        vmaScheduleShiftingId: 5011,
        itineraryNo: 'DNI.DEC2600003',
        shiftingDate: '02/12/2026 14:00',
        nameOfShip: 'MULTI SHIFT',
        anchoringPortHarbourCode: 'BC187',
        shiftingPortHarbourCode: 'BC186',
        shiftingPortWharfCode: '55120',
        dwt: 22000,
      },
      '2026-12-17',
    )!;
    const earlierShift = parseDongNaiShifting(
      {
        vmaScheduleShiftingId: 5010,
        itineraryNo: 'DNI.DEC2600003',
        shiftingDate: '02/12/2026 05:00',
        nameOfShip: 'MULTI SHIFT',
        anchoringPortHarbourCode: 'K0001',
        shiftingPortHarbourCode: 'BC187',
        shiftingPortWharfCode: '55122',
        imoNumber: '9888777',
        loa: 165,
      },
      '2026-12-17',
    )!;
    const multiResolved = resolveEffectiveDongNaiAttribution(
      [multiAnchorage],
      [laterShift, earlierShift],
    );
    expect(multiResolved[0]).toMatchObject({
      terminalCode: 'PDN_GO_DAU_B',
      berthCode: 'B1',
      viaShifting: true,
      imoNumber: '9888777',
      dwt: 22000,
      loa: 165,
    });
  });

  it('leaves blank-harbour cargo summary rows unclassified while classifying explicit BC186/BC187 cargo rows', () => {
    const summaryRow = parseDongNaiCargo({
      vmaScheduleCargolistId: 147979,
      itineraryNo: 'DNI.NOV2600634',
      nameOfShip: 'HỒNG HÀ GAS',
      portHarbourCode: '',
      portWharfCode: '',
      cargoTypeName: 'HÀNG LỎNG',
      cargoCodeName: 'LPG (KHÍ HÓA LỎNG)',
      quantity: 860,
      unit: 'TNE',
    })!;
    const berthRow = parseDongNaiCargo({
      vmaScheduleCargolistId: 147980,
      itineraryNo: 'DNI.NOV2600634',
      nameOfShip: 'HỒNG HÀ GAS',
      portHarbourCode: 'BC186',
      portWharfCode: '55120',
      portWharfName: 'Cầu cảng số 2',
      cargoTypeName: 'HÀNG LỎNG',
      cargoCodeName: 'LPG (KHÍ HÓA LỎNG)',
      quantity: 430,
      unit: 'TNE',
    })!;

    expect(summaryRow.terminalCode).toBeNull();
    expect(berthRow.terminalCode).toBe('PDN_GO_DAU_A');
    expect(berthRow.berthCode).toBe('A2');
    expect(berthRow.quantity).toBe(430);
    expect(berthRow.unit).toBe('TNE');
  });

  it('rewrites getURLInit endpoint origins to match configured baseUrl during collection', async () => {
    const requestedUrls: string[] = [];
    const fetchMock: typeof fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.includes('getURLInit')) {
        return new Response(
          JSON.stringify({
            getVmaItinerarySchedule_Come_URL:
              'http://123.25.204.166/public-kh?p_p_resource_id=vma_itinerary_schedule_come',
            getVmaScheduleShiftingURL:
              'http://123.25.204.166/public-kh?p_p_resource_id=vma_schedule_shifting',
            getVmaScheduleCargolistURL:
              'http://123.25.204.166/public-kh?p_p_resource_id=vma_schedule_cargolist',
            getVmaShip_Ship_URL:
              'http://123.25.204.166/public-kh?p_p_resource_id=vma_ship_ship',
          }),
          { status: 200 },
        );
      }
      if (url.includes('vma_itinerary_schedule_come')) {
        return new Response(
          JSON.stringify({
            total: 2,
            data: [
              {
                vmaItineraryScheduleId: 9001,
                itineraryNo: 'DNI.DEC2600030',
                timeOfArrival: '03/12/2026 07:00',
                nameOfShip: 'HẢI NAM 39',
                imoNumber: '9276755',
                portHarbourCode: 'BC187',
                portWharfCode: '6X365',
                anchoringPortWharfName: 'Bến cảng Gò Dầu B, Cầu cảng số 4',
                dwt: 29794,
              },
              {
                vmaItineraryScheduleId: 9002,
                itineraryNo: 'DNI.TYPO',
                timeOfArrival: '22/05/2032 00:00',
                nameOfShip: 'SKY 1',
                portHarbourCode: 'K0002',
                portWharfCode: 'K0010',
                dwt: 237,
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ total: 0, data: [] }), { status: 200 });
    }) as typeof fetch;

    const col = await collectDongNaiVmaRange('2026-12-01', '2026-12-03', {
      baseUrl: 'https://tttb.cangvuhanghaidongnai.gov.vn',
      maxPages: 1,
      fetchImpl: fetchMock,
    });

    expect(col.arrivals).toHaveLength(1);
    expect(col.arrivals[0].terminalCode).toBe('PDN_GO_DAU_B');
    expect(col.telemetry.outliersSkipped).toBe(1);
    expect(
      requestedUrls.every(u => u.startsWith('https://tttb.cangvuhanghaidongnai.gov.vn/')),
    ).toBe(true);
  });

  it('enforces CRON_SECRET bearer auth on /api/cron/dongnai-vessel-plans', async () => {
    const prev = process.env.CRON_SECRET;
    process.env.CRON_SECRET = 'test-secret-123';
    try {
      const unauth = await cronGet(
        new Request('http://localhost/api/cron/dongnai-vessel-plans'),
      );
      expect(unauth.status).toBe(401);

      jobsMock.runDongNaiDaily.mockResolvedValueOnce({
        status: 'success',
        fromDate: '2026-11-30',
        toDate: '2026-12-03',
        daysSaved: 4,
        arrivalsStored: 42,
        pdnArrivalsStored: 10,
        papArrivalsStored: 15,
      });
      const auth = await cronGet(
        new Request('http://localhost/api/cron/dongnai-vessel-plans?slot=morning', {
          headers: { authorization: 'Bearer test-secret-123' },
        }),
      );
      expect(auth.status).toBe(200);
      expect(await auth.json()).toMatchObject({ status: 'success', pdnArrivalsStored: 10 });
    } finally {
      process.env.CRON_SECRET = prev;
    }
  });
});
