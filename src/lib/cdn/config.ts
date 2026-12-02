export const CDN_VMA_BASE_URL = 'http://tttb.cangvuhanghaidanang.gov.vn';
export const CDN_VMA_INIT_PATH =
  '/public-kh?p_p_id=vma_WAR_TichHopGiaoThongportlet&p_p_lifecycle=2&p_p_state=normal&p_p_mode=view&p_p_cacheability=cacheLevelPage&p_p_col_id=column-1&p_p_col_count=1&p_p_resource_id=getURLInit';
export const CDN_VMA_MARITIME_CODE = '18';
export const CDN_JOB_ID = 'cdn-vessel-dwt';
export const CDN_RUN_HOUR_MORNING = 8;
export const CDN_RUN_HOUR_AFTERNOON = 14;

export type CdnConfigInput = {
  enabled: boolean;
  intervalDays: number;
  runHour: number;
  sourceUrl: string;
};

export function validateCdnConfig(input: CdnConfigInput): CdnConfigInput {
  if (typeof input.enabled !== 'boolean') {
    throw new Error('Trạng thái bật/tắt không hợp lệ.');
  }
  if (!Number.isInteger(input.intervalDays) || input.intervalDays < 1 || input.intervalDays > 4) {
    throw new Error('Chu kỳ phải từ 1 đến 4 ngày để không bỏ sót cửa sổ dữ liệu.');
  }
  if (input.runHour !== CDN_RUN_HOUR_MORNING) {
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
  if (parsed.hostname.toLowerCase() !== 'tttb.cangvuhanghaidanang.gov.vn') {
    throw new Error('Chỉ hỗ trợ nguồn chính thức tttb.cangvuhanghaidanang.gov.vn.');
  }
  return {
    enabled: input.enabled,
    intervalDays: input.intervalDays,
    runHour: CDN_RUN_HOUR_MORNING,
    sourceUrl: `${parsed.protocol}//${parsed.hostname}`,
  };
}

// Official Da Nang Port (CDN) Tien Sa harbour code in Vinamarine VMA.
export const CDN_TIEN_SA_HARBOUR_CODE = 'BC78';

// Verified Tien Sa wharf codes from tttb.cangvuhanghaidanang.gov.vn.
export const CDN_TIEN_SA_WHARF_CODES: Record<string, string> = {
  '41307': 'TS1A',
  '41308': 'TS1B',
  '41309': 'TS2A',
  '41310': 'TS2B',
  '41311': 'TS3',
  '70226': 'TS4',
  '70227': 'TS5',
};

export function resolveCdnBerthCode(
  harbourCode: string | null | undefined,
  wharfCode: string | null | undefined,
  wharfName?: string | null,
): string | null {
  const hc = (harbourCode ?? '').trim().toUpperCase();
  const wc = (wharfCode ?? '').trim().toUpperCase();
  if (hc && hc !== CDN_TIEN_SA_HARBOUR_CODE) return null;
  if (wc && CDN_TIEN_SA_WHARF_CODES[wc]) return CDN_TIEN_SA_WHARF_CODES[wc];

  const label = (wharfName ?? '').normalize('NFC').toLowerCase();
  if (!hc && !label.includes('tiên sa') && !label.includes('tien sa')) return null;

  const explicit = label.match(/ti[êe]n\s*sa\s*(\d+[ab]?)/i);
  if (explicit) return `TS${explicit[1].toUpperCase()}`;
  const numbered = label.match(/cầu\s*cảng\s*số\s*(\d+)/i);
  if (numbered) return `TS${numbered[1]}`;
  return hc === CDN_TIEN_SA_HARBOUR_CODE ? 'TS' : null;
}

export function isCdnTienSaHarbour(harbourCode: string | null | undefined): boolean {
  return (harbourCode ?? '').trim().toUpperCase() === CDN_TIEN_SA_HARBOUR_CODE;
}
