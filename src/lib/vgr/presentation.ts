import { normalizeLocation } from '@/lib/php/directory';
import { PORT_COLORS } from '@/lib/ports/colors';

export const VGR_PUBLIC_SOURCE = 'https://cangvuhaiphong.gov.vn/ke-hoach-tau/';
export const VGR_WEBSITE = 'https://vipgreenport.com.vn/';
export const VGR_EPORT_URL = 'https://eport.vipgreenport.com.vn/';
export const VGR_COLOR = PORT_COLORS.hoangDieu;

export const VGR_TABS = [
  { id: 'vgr-overview', vi: 'Cảng Xanh VIP', en: 'VIP Greenport' },
  { id: 'vgr-corridor', vi: 'Cụm bán đảo Đình Vũ', en: 'Dinh Vu Corridor' },
] as const;

export type VgrTabId = (typeof VGR_TABS)[number]['id'];

export function isVgrLocation(rawName: string | null | undefined): boolean {
  if (!rawName) return false;
  const normalized = normalizeLocation(rawName);
  return normalized === 'VIP GREEN PORT' || normalized === 'VIP GREENPORT';
}

export function isSeparateGreenPort(rawName: string | null | undefined): boolean {
  if (!rawName) return false;
  const normalized = normalizeLocation(rawName);
  return normalized === 'GREEN PORT' || normalized === 'GREENPORT';
}
