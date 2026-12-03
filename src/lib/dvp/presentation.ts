import { normalizeLocation } from '@/lib/php/directory';
import { PORT_COLORS } from '@/lib/ports/colors';

export const DVP_PUBLIC_SOURCE = 'https://cangvuhaiphong.gov.vn/ke-hoach-tau/';
export const DVP_WEBSITE = 'https://dinhvuport.com.vn/';

export const DVP_TABS = [
  { id: 'dvp-overview', vi: 'Cảng Đình Vũ', en: 'Dinh Vu Port' },
  { id: 'dvp-corridor', vi: 'Cụm bán đảo Đình Vũ', en: 'Dinh Vu Corridor' },
] as const;

export type DvpTabId = (typeof DVP_TABS)[number]['id'];

export const DINH_VU_CORRIDOR_PEERS = [
  {
    code: 'DINH VU',
    name: 'Cảng Đình Vũ',
    ticker: 'DVP',
    vi: 'CTCP Đầu tư và Phát triển Cảng Đình Vũ (DVP · 51% PHP)',
    en: 'Dinh Vu Port Investment & Development JSC (DVP · 51% PHP)',
    isDvp: true,
    color: PORT_COLORS.dinhVu,
  },
  {
    code: 'TAN VU',
    name: 'Cảng Tân Vũ',
    ticker: 'PHP',
    vi: 'Chi nhánh Cảng Tân Vũ (PHP)',
    en: 'Tan Vu Port Branch (PHP)',
    isDvp: false,
    color: PORT_COLORS.tanVu,
  },
  {
    code: 'NAM DINH VU',
    name: 'Nam Đình Vũ',
    ticker: 'GMD',
    vi: 'Cảng Nam Đình Vũ (GMD · 62%)',
    en: 'Nam Dinh Vu Port (GMD · 62%)',
    isDvp: false,
    color: PORT_COLORS.hict,
  },
  {
    code: 'VIP GREEN PORT',
    name: 'VIP Greenport',
    ticker: 'VGR',
    vi: 'Cảng Xanh VIP (VGR · VSC)',
    en: 'VIP Greenport (VGR · VSC)',
    isDvp: false,
    color: PORT_COLORS.hoangDieu,
  },
  {
    code: 'NAM HAI DINH VU',
    name: 'Nam Hải Đình Vũ',
    ticker: 'VSC',
    vi: 'Cảng Nam Hải Đình Vũ (VSC)',
    en: 'Nam Hai Dinh Vu Port (VSC)',
    isDvp: false,
    color: PORT_COLORS.htit,
  },
  {
    code: 'PTSC DINH VU',
    name: 'PTSC Đình Vũ',
    ticker: 'PSP',
    vi: 'Cảng Dịch vụ Dầu khí Đình Vũ (PSP)',
    en: 'PTSC Dinh Vu Port (PSP)',
    isDvp: false,
    color: PORT_COLORS.chuaVe,
  },
] as const;

export type DinhVuPeerCode = (typeof DINH_VU_CORRIDOR_PEERS)[number]['code'];

const PEER_CODES = new Set<string>(DINH_VU_CORRIDOR_PEERS.map(peer => peer.code));

export function matchDinhVuCorridorPeer(
  rawName: string | null | undefined,
): DinhVuPeerCode | null {
  if (!rawName) return null;
  const normalized = normalizeLocation(rawName);
  const canonical = normalized === 'VIP GREENPORT' ? 'VIP GREEN PORT' : normalized;
  return PEER_CODES.has(canonical) ? (canonical as DinhVuPeerCode) : null;
}
