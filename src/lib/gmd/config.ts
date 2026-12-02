export const GMD_HCM_SOURCE_URL =
  'https://cangvuhanghaitphcm.gov.vn/index.aspx?page=shipschedule&cat=3107';
export const GMD_JOB_ID = 'gmd-vessel-dwt';
export const GMD_RUN_HOUR_MORNING = 8;
export const GMD_RUN_HOUR_AFTERNOON = 14;

export type HcmTerminalCode =
  | 'GMD_GEMALINK'
  | 'CMIT'
  | 'TCIT'
  | 'TCTT'
  | 'SSIT'
  | 'SP_PSA'
  | 'THI_VAI_ODA'
  | 'SITV'
  | 'SP_ITC'
  | 'CAT_LAI'
  | 'SGP_TAN_THUAN'
  | 'SGP_HIEP_PHUOC'
  | 'SGP_BUOYS';

export type GmdConfigInput = {
  enabled: boolean;
  intervalDays: number;
  runHour: number;
  sourceUrl: string;
};

export function validateGmdConfig(input: GmdConfigInput): GmdConfigInput {
  if (typeof input.enabled !== 'boolean') {
    throw new Error('Trạng thái bật/tắt không hợp lệ.');
  }
  if (!Number.isInteger(input.intervalDays) || input.intervalDays < 1 || input.intervalDays > 4) {
    throw new Error('Chu kỳ phải từ 1 đến 4 ngày để không bỏ sót cửa sổ dữ liệu.');
  }
  if (input.runHour !== GMD_RUN_HOUR_MORNING) {
    throw new Error('Khung giờ chạy cố định ở 08:00 và 14:00 (giờ Việt Nam).');
  }
  let parsed: URL;
  try {
    parsed = new URL(input.sourceUrl.trim());
  } catch {
    throw new Error('URL nguồn không hợp lệ.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('URL nguồn phải dùng giao thức https hoặc http.');
  }
  if (parsed.hostname.toLowerCase() !== 'cangvuhanghaitphcm.gov.vn') {
    throw new Error('Chỉ hỗ trợ nguồn chính thức cangvuhanghaitphcm.gov.vn.');
  }
  return {
    enabled: input.enabled,
    intervalDays: input.intervalDays,
    runHour: GMD_RUN_HOUR_MORNING,
    sourceUrl: parsed.toString(),
  };
}

function normalizeBerth(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('đ', 'd')
    .replaceAll('Đ', 'D')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Classifies standardized terminal code strictly from the `Vị trí neo đậu` (berth_name) column
 * of Cảng vụ Hàng hải TP.HCM – Vũng Tàu so agency names like `ISS-GEMADEPT` never pollute Gemalink.
 */
export function resolveHcmTerminalCode(berthName: string | null | undefined): HcmTerminalCode | null {
  if (!berthName) return null;
  const b = normalizeBerth(berthName);
  if (!b) return null;

  // 1. Gemalink (GMD flagship deep-water port in Cai Mep)
  if (b.includes('GEMADEPT-TERMINAL LINK') || b.includes('GEMALINK')) {
    return 'GMD_GEMALINK';
  }
  // 2. Cai Mep - Thi Vai deep-water container peers
  if (b.includes('CMIT') || b.includes('CANG QUOC TE CAI MEP')) return 'CMIT';
  if (b.includes('TCTT') || b.includes('THI VAI - TAN CANG') || b.includes('CAI MEP THI VAI')) {
    return 'TCTT';
  }
  if (b.includes('TCIT') || b.includes('TCCT') || b.includes('TAN CANG - CAI MEP') || b.includes('TAN CANG CAI MEP')) {
    return 'TCIT';
  }
  if (b.includes('SSIT')) return 'SSIT';
  if (b.includes('SP-PSA') || b.includes('SP PSA')) return 'SP_PSA';
  if (b.includes('TONG HOP THI VAI')) return 'THI_VAI_ODA';
  if (b.includes('SITV')) return 'SITV';

  // 3. Ho Chi Minh City major terminals
  if (b.includes('SP-ITC') || b.includes('SP ITC')) return 'SP_ITC';
  if (/^C\.?\s*LAI\b/.test(b) || b.includes('CAT LAI')) return 'CAT_LAI';

  // 4. Saigon Port (SGP) direct operating terminals & buoys (strictly excluding Ben Nghe K15*, Rau Qua K16,
  //    Bong Sen K17-K18, Khanh Hoi K1-K10, Tan Thuan Dong TTD, and Holcim/Insee H.PHUOC)
  if (
    /^K12([ABC]|C1)?$/.test(b) ||
    /^TAN\.?\s*T\.?\s*2$/.test(b) ||
    (b.includes('TAN THUAN') && !b.includes('TAN THUAN DONG'))
  ) {
    return 'SGP_TAN_THUAN';
  }
  if (
    b.includes('SG-HP') ||
    b.includes('SGHP') ||
    b.includes('SAI GON - HIEP PHUOC') ||
    b.includes('SAI GON HIEP PHUOC')
  ) {
    return 'SGP_HIEP_PHUOC';
  }
  if (/-\s*CSG\b/.test(b)) {
    return 'SGP_BUOYS';
  }
  return null;
}

export function isNamDinhVuLocation(toName: string | null | undefined): boolean {
  if (!toName) return false;
  const n = normalizeBerth(toName);
  // Strictly Nam Dinh Vu (GMD 62%); explicitly excludes divested Nam Hai / Nam Hai Dinh Vu.
  return n === 'NAM DINH VU' || n.startsWith('NAM DINH VU ');
}
