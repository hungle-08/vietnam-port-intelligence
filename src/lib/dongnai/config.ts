export const DONGNAI_VMA_BASE_URL = 'http://123.25.204.166';
export const DONGNAI_VMA_INIT_PATH =
  '/web/guest/public-kh?p_p_id=vma_WAR_TichHopGiaoThongportlet&p_p_lifecycle=2&p_p_state=normal&p_p_mode=view&p_p_cacheability=cacheLevelPage&p_p_col_id=column-1&p_p_col_count=1&p_p_resource_id=getURLInit';
export const DONGNAI_JOB_ID = 'dongnai-vessel-dwt';
export const DONGNAI_RUN_HOUR_MORNING = 8;
export const DONGNAI_RUN_HOUR_AFTERNOON = 14;

export type DongNaiTerminalCode =
  | 'PDN_GO_DAU_B'
  | 'PDN_GO_DAU_A'
  | 'PDN_LONG_BINH_TAN'
  | 'PAP_PHUOC_AN';

export type DongNaiConfigInput = {
  enabled: boolean;
  intervalDays: number;
  runHour: number;
  sourceUrl: string;
};

function isAllowedDongNaiHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === '123.25.204.166' ||
    host === 'cangvuhanghaidongnai.gov.vn' ||
    host.endsWith('.cangvuhanghaidongnai.gov.vn')
  );
}

export function validateDongNaiConfig(input: DongNaiConfigInput): DongNaiConfigInput {
  if (typeof input.enabled !== 'boolean') {
    throw new Error('Trạng thái bật/tắt không hợp lệ.');
  }
  if (!Number.isInteger(input.intervalDays) || input.intervalDays < 1 || input.intervalDays > 4) {
    throw new Error('Chu kỳ phải từ 1 đến 4 ngày để không bỏ sót cửa sổ dữ liệu.');
  }
  if (input.runHour !== DONGNAI_RUN_HOUR_MORNING) {
    throw new Error('Khung giờ chạy cố định ở 08:00 và 14:00 (giờ Việt Nam).');
  }
  let parsed: URL;
  try {
    parsed = new URL(input.sourceUrl.trim());
  } catch {
    throw new Error('URL nguồn không hợp lệ.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('URL nguồn phải dùng giao thức http hoặc https.');
  }
  if (!isAllowedDongNaiHost(parsed.hostname)) {
    throw new Error(
      'Chỉ hỗ trợ cổng VMA chính thức của Cảng vụ Hàng hải Đồng Nai (123.25.204.166 hoặc *.cangvuhanghaidongnai.gov.vn).',
    );
  }
  return {
    enabled: input.enabled,
    intervalDays: input.intervalDays,
    runHour: DONGNAI_RUN_HOUR_MORNING,
    sourceUrl: `${parsed.protocol}//${parsed.host}`,
  };
}

// Verified Dong Nai Maritime Authority (portofAuthority=11) harbour & wharf codes:
// - BC187: Bến cảng Gò Dầu B (PDN)
// - BC186: Bến cảng Gò Dầu A (PDN)
// - BC185: Bến cảng Đồng Nai - Phân cảng Long Bình Tân (PDN — stored regionally, excluded from PDN live charts)
// - K0002: Bến cảng Phước An (PAP — stored regionally for future PAP report)
// Strictly excludes K0005 (Cảng thủy nội địa SOWATCO Long Bình), BC188 (Vedan), BC189 (Long Thành), BC190 (Gas PVC).
export const DONGNAI_GO_DAU_B_HARBOUR = 'BC187';
export const DONGNAI_GO_DAU_A_HARBOUR = 'BC186';
export const DONGNAI_LONG_BINH_TAN_HARBOUR = 'BC185';
export const DONGNAI_PHUOC_AN_HARBOUR = 'K0002';

const GO_DAU_B_WHARVES: Record<string, string> = {
  '55122': 'B1',
  '55123': 'B2',
  '55124': 'B3',
  '6X365': 'B4',
  '70509': 'B5',
};

const GO_DAU_A_WHARVES: Record<string, string> = {
  '55119': 'A1',
  '55120': 'A2',
  '55121': 'A3',
};

const LONG_BINH_TAN_WHARVES: Record<string, string> = {
  '54948': 'LBT2',
  '55050': 'LBT3',
};

const PHUOC_AN_WHARVES: Record<string, string> = {
  K0034: 'PA5',
  K0010: 'PA6',
  K0039: 'PA7',
  K0045: 'PA8',
  K0048: 'PA9',
};

function stripAccents(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('đ', 'd')
    .replaceAll('Đ', 'D')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function classifyDongNaiBerth(
  harbourCode: string | null | undefined,
  wharfCode: string | null | undefined,
  berthLabel?: string | null,
): { terminalCode: DongNaiTerminalCode | null; berthCode: string | null } {
  const hc = (harbourCode ?? '').trim().toUpperCase();
  const wc = (wharfCode ?? '').trim().toUpperCase();
  const label = berthLabel ? stripAccents(berthLabel) : '';

  if (hc === DONGNAI_GO_DAU_B_HARBOUR) {
    if (wc && GO_DAU_B_WHARVES[wc]) {
      return { terminalCode: 'PDN_GO_DAU_B', berthCode: GO_DAU_B_WHARVES[wc] };
    }
    const m = label.match(/\bB\s*([1-9])\b/) ?? label.match(/CAU(?:\s+CANG)?\s+SO\s*([1-9])\b/);
    return { terminalCode: 'PDN_GO_DAU_B', berthCode: m ? `B${m[1]}` : 'GDB' };
  }

  if (hc === DONGNAI_GO_DAU_A_HARBOUR) {
    if (wc && GO_DAU_A_WHARVES[wc]) {
      return { terminalCode: 'PDN_GO_DAU_A', berthCode: GO_DAU_A_WHARVES[wc] };
    }
    const m = label.match(/\bA\s*([1-9])\b/) ?? label.match(/CAU(?:\s+CANG)?\s+SO\s*([1-9])\b/);
    return { terminalCode: 'PDN_GO_DAU_A', berthCode: m ? `A${m[1]}` : 'GDA' };
  }

  if (hc === DONGNAI_LONG_BINH_TAN_HARBOUR) {
    if (wc && LONG_BINH_TAN_WHARVES[wc]) {
      return { terminalCode: 'PDN_LONG_BINH_TAN', berthCode: LONG_BINH_TAN_WHARVES[wc] };
    }
    const m = label.match(/CAU(?:\s+CANG)?\s+SO\s*([1-9])\b/);
    return { terminalCode: 'PDN_LONG_BINH_TAN', berthCode: m ? `LBT${m[1]}` : 'LBT' };
  }

  if (hc === DONGNAI_PHUOC_AN_HARBOUR) {
    if (wc && PHUOC_AN_WHARVES[wc]) {
      return { terminalCode: 'PAP_PHUOC_AN', berthCode: PHUOC_AN_WHARVES[wc] };
    }
    const m = label.match(/CAU(?:\s+CANG)?\s+SO\s*([1-9])\b/);
    return { terminalCode: 'PAP_PHUOC_AN', berthCode: m ? `PA${m[1]}` : 'PA' };
  }

  return { terminalCode: null, berthCode: null };
}

export function isPdnGoDauTerminal(code: DongNaiTerminalCode | string | null | undefined): boolean {
  return code === 'PDN_GO_DAU_B' || code === 'PDN_GO_DAU_A';
}
