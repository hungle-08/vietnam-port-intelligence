import { PORT_COLORS } from '@/lib/ports/colors';

export const PDN_PUBLIC_SOURCE = 'https://cangvuhanghaidongnai.gov.vn/';
export const PDN_VMA_PUBLIC_URL =
  'http://123.25.204.166/web/guest/public-kh#/tra-cuu/ke_hoach/0/0/KeHoachDieuDongTau2';
export const PDN_WEBSITE = 'https://www.dongnaiport.com.vn/';
export const PDN_EPORT_URL = 'https://vietnamhub.vn/login';

export const PDN_GO_DAU_TERMINALS = ['PDN_GO_DAU_B', 'PDN_GO_DAU_A'] as const;
export type PdnGoDauTerminal = (typeof PDN_GO_DAU_TERMINALS)[number];

export const PDN_TABS = [
  { id: 'godau', vi: 'Cụm Gò Dầu (A & B)', en: 'Go Dau Cluster (A & B)' },
  { id: 'godau-b', vi: 'Gò Dầu B', en: 'Go Dau B' },
  { id: 'godau-a', vi: 'Gò Dầu A', en: 'Go Dau A' },
  { id: 'long-binh-tan', vi: 'Long Bình Tân', en: 'Long Binh Tan' },
] as const;

export type PdnTabId = (typeof PDN_TABS)[number]['id'];

export const PDN_ZONES: readonly {
  code: PdnGoDauTerminal;
  harbourCode: string;
  vi: string;
  en: string;
  shortVi: string;
  shortEn: string;
  color: string;
}[] = [
  {
    code: 'PDN_GO_DAU_B',
    harbourCode: 'BC187',
    vi: 'Cảng Gò Dầu B',
    en: 'Go Dau B Port',
    shortVi: 'Gò Dầu B',
    shortEn: 'Go Dau B',
    color: PORT_COLORS.chuaVe,
  },
  {
    code: 'PDN_GO_DAU_A',
    harbourCode: 'BC186',
    vi: 'Cảng Gò Dầu A',
    en: 'Go Dau A Port',
    shortVi: 'Gò Dầu A',
    shortEn: 'Go Dau A',
    color: PORT_COLORS.dinhVu,
  },
];

export const PDN_PRIMARY_COLOR = PORT_COLORS.chuaVe;
export const PDN_SECONDARY_COLOR = PORT_COLORS.dinhVu;

export type PdnCargoGroup = 'dry' | 'liquid' | 'general';

export function normalizeCargoTonnes(
  quantity: number | string | null | undefined,
  unit: string | null | undefined,
): number | null {
  if (quantity === null || quantity === undefined || quantity === '') return null;
  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty <= 0) return null;
  const u = (unit ?? '').trim().toUpperCase();
  if (u === 'TNE' || u === 'MT' || u === 'TON' || u === 'TONS' || u === 'T') {
    return qty;
  }
  if (u === 'KGM' || u === 'KG') {
    return qty / 1000;
  }
  return null;
}

function stripAccents(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('đ', 'd')
    .replaceAll('Đ', 'D')
    .toUpperCase();
}

export function bucketCargoGroup(
  cargoTypeName: string | null | undefined,
  cargoCodeName?: string | null,
): PdnCargoGroup {
  const combined = stripAccents(`${cargoTypeName ?? ''} ${cargoCodeName ?? ''}`);
  if (
    combined.includes('HANG LONG') ||
    combined.includes('LIQ') ||
    combined.includes('LPG') ||
    combined.includes('XANG') ||
    combined.includes('DAU') ||
    combined.includes('HOA CHAT') ||
    combined.includes('GAS')
  ) {
    return 'liquid';
  }
  if (
    combined.includes('HANG KHO') ||
    combined.includes('HANG ROI') ||
    combined.includes('DRY') ||
    combined.includes('THAN') ||
    combined.includes('XI SAT') ||
    combined.includes('XI MANG') ||
    combined.includes('ALUMIN') ||
    combined.includes('CAT') ||
    combined.includes('CLINKER') ||
    combined.includes('QUANG')
  ) {
    return 'dry';
  }
  return 'general';
}
