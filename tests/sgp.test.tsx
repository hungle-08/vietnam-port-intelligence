import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { describe, expect, it } from 'vitest';

import { resolveHcmTerminalCode } from '../src/lib/gmd/config';
import {
  aggregateSgpContributions,
  aggregateSgpJvMonths,
  aggregateSgpMonths,
} from '../src/lib/sgp/monthly';
import { SgpDetailTabs } from '../src/components/ports/sgp-detail-tabs';
import { SgpJvPanel } from '../src/components/ports/sgp-jv-panel';

describe('SGP berth classification & strict exclusion rules', () => {
  it('classifies Tan Thuan, Saigon-Hiep Phuoc, CSG buoys, and Cai Mep JVs cleanly', () => {
    // 1. Tan Thuan (Area 1 K12* + Area 2 TAN.T.2)
    expect(resolveHcmTerminalCode('K12')).toBe('SGP_TAN_THUAN');
    expect(resolveHcmTerminalCode('K12A')).toBe('SGP_TAN_THUAN');
    expect(resolveHcmTerminalCode('K12B')).toBe('SGP_TAN_THUAN');
    expect(resolveHcmTerminalCode('K12C')).toBe('SGP_TAN_THUAN');
    expect(resolveHcmTerminalCode('K12C1')).toBe('SGP_TAN_THUAN');
    expect(resolveHcmTerminalCode('TAN.T.2')).toBe('SGP_TAN_THUAN');

    // 2. Saigon - Hiep Phuoc (SG-HP berths 1-3)
    expect(resolveHcmTerminalCode('CAU CANG SO 1 SG-HP')).toBe('SGP_HIEP_PHUOC');
    expect(resolveHcmTerminalCode('CAU CANG SO 2 SG-HP')).toBe('SGP_HIEP_PHUOC');
    expect(resolveHcmTerminalCode('CAU CANG SO 3 SG-HP')).toBe('SGP_HIEP_PHUOC');

    // 3. CSG Buoys (classified separately so they stay out of hard-berth SGP totals)
    expect(resolveHcmTerminalCode('BP14 - CSG')).toBe('SGP_BUOYS');
    expect(resolveHcmTerminalCode('B7 - CSG')).toBe('SGP_BUOYS');

    // 4. Cai Mep - Thi Vai JVs
    expect(resolveHcmTerminalCode('CẦU CẢNG SỐ 1 - SSIT')).toBe('SSIT');
    expect(resolveHcmTerminalCode('CẦU CẢNG SỐ 1 - SP-PSA')).toBe('SP_PSA');
    expect(resolveHcmTerminalCode('CẦU CẢNG TỔNG HỢP THỊ VẢI (ODA)')).toBe('THI_VAI_ODA');
    expect(resolveHcmTerminalCode('CẢNG QUỐC TẾ CAI MÉP (CMIT)')).toBe('CMIT');
  });

  it('strictly excludes non-SGP neighbors: TTD, H.PHUOC, K15*, K16, K17-18, and K1-K10', () => {
    expect(resolveHcmTerminalCode('TTD')).toBeNull();
    expect(resolveHcmTerminalCode('Cảng Tân Thuận Đông')).toBeNull();
    expect(resolveHcmTerminalCode('H.PHUOC')).toBeNull();
    expect(resolveHcmTerminalCode('TCHP 01')).toBeNull();
    expect(resolveHcmTerminalCode('SPCT 1')).toBeNull();
    expect(resolveHcmTerminalCode('K15')).toBeNull();
    expect(resolveHcmTerminalCode('K15B')).toBeNull();
    expect(resolveHcmTerminalCode('K15C')).toBeNull();
    expect(resolveHcmTerminalCode('K16')).toBeNull();
    expect(resolveHcmTerminalCode('K17')).toBeNull();
    expect(resolveHcmTerminalCode('K18')).toBeNull();
    expect(resolveHcmTerminalCode('K1')).toBeNull();
    expect(resolveHcmTerminalCode('K10')).toBeNull();
  });
});

describe('SGP monthly, hard-berth contribution & 4-JV aggregation', () => {
  it('computes hard-berth totals and separates 4 Cai Mep JV shares accurately', () => {
    const novDays = Array.from({ length: 30 }, (_, i) => ({
      day: `2026-11-${String(i + 1).padStart(2, '0')}`,
      available: true,
      calls: i === 0 ? 5 : 0,
      dwt: i === 0 ? 120000 : 0,
      missingDwt: 0,
    }));

    const monthly = aggregateSgpMonths(novDays, 2026, '2026-12-02');
    expect(monthly.months[10].status).toBe('complete');
    expect(monthly.months[10].calls).toBe(5);
    expect(monthly.months[10].dwt).toBe(120000);

    const contrib = aggregateSgpContributions(
      novDays,
      [
        { day: '2026-11-01', siteId: 'sgp-tan-thuan', calls: 4, dwt: 100000, missingDwt: 0 },
        { day: '2026-11-01', siteId: 'sgp-hiep-phuoc', calls: 1, dwt: 20000, missingDwt: 0 },
      ],
      2026,
      '2026-12-02',
    );
    expect(contrib[10].sites).toEqual([
      { id: 'sgp-tan-thuan', dwt: 100000, calls: 4, missingDwt: 0 },
      { id: 'sgp-hiep-phuoc', dwt: 20000, calls: 1, missingDwt: 0 },
    ]);

    const jvs = aggregateSgpJvMonths(
      novDays,
      [
        { day: '2026-11-01', code: 'SSIT', calls: 2, dwt: 200000, missingDwt: 0 },
        { day: '2026-11-01', code: 'SP_PSA', calls: 1, dwt: 50000, missingDwt: 0 },
        { day: '2026-11-01', code: 'THI_VAI_ODA', calls: 1, dwt: 50000, missingDwt: 0 },
        { day: '2026-11-01', code: 'CMIT', calls: 4, dwt: 200000, missingDwt: 0 },
      ],
      2026,
      '2026-12-02',
    );
    const novJv = jvs[10];
    expect(novJv.jvs.find(j => j.code === 'SSIT')?.dwtShare).toBeCloseTo(40, 5);
    expect(novJv.jvs.find(j => j.code === 'CMIT')?.callShare).toBeCloseTo(50, 5);
    expect(novJv.jvs.reduce((s, j) => s + (j.dwtShare ?? 0), 0)).toBeCloseTo(100, 5);
  });
});

describe('SGP Detail UI components', () => {
  it('renders 4 tabs: Tổng quan SGP, Cảng Tân Thuận, Sài Gòn – Hiệp Phước, Liên doanh Cái Mép', () => {
    const html = renderToStaticMarkup(
      <SgpDetailTabs
        locale="vi"
        terminalContent={{
          'sgp-tan-thuan': <div>TT Panel</div>,
          'sgp-hiep-phuoc': <div>HP Panel</div>,
        }}
        jvContent={<div>JV Panel</div>}
      >
        <div>Overview Panel</div>
      </SgpDetailTabs>,
    );
    const $ = load(html);
    expect($('[role="tab"]')).toHaveLength(4);
    expect(html).toContain('Tổng quan SGP');
    expect(html).toContain('Cảng Tân Thuận');
    expect(html).toContain('Sài Gòn – Hiệp Phước');
    expect(html).toContain('Liên doanh Cái Mép');
  });

  it('renders SgpJvPanel with all 4 Cai Mep JVs, equity stakes, and Can Gio pipeline note', () => {
    const novDays = Array.from({ length: 30 }, (_, i) => ({
      day: `2026-11-${String(i + 1).padStart(2, '0')}`,
      available: true,
      calls: 0,
      dwt: 0,
      missingDwt: 0,
    }));
    const jvMonths = aggregateSgpJvMonths(
      novDays,
      [
        { day: '2026-11-01', code: 'SSIT', calls: 2, dwt: 200000, missingDwt: 0 },
        { day: '2026-11-01', code: 'SP_PSA', calls: 1, dwt: 50000, missingDwt: 0 },
        { day: '2026-11-01', code: 'THI_VAI_ODA', calls: 1, dwt: 50000, missingDwt: 0 },
        { day: '2026-11-01', code: 'CMIT', calls: 4, dwt: 200000, missingDwt: 0 },
      ],
      2026,
      '2026-12-02',
    );
    const html = renderToStaticMarkup(<SgpJvPanel locale="vi" year={2026} months={jvMonths} />);
    expect(html).toContain('SSIT');
    expect(html).toContain('38,93%');
    expect(html).toContain('SP-PSA');
    expect(html).toContain('Thị Vải ODA');
    expect(html).toContain('CMIT');
    expect(html).toContain('Cần Giờ');
  });
});
