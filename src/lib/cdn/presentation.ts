import { PORT_COLORS } from '@/lib/ports/colors';

export const CDN_PUBLIC_SOURCE =
  'https://cangvuhanghaidanang.gov.vn/vi/ke-hoach-dieu-dong-tau-thuyen';

/**
 * Terminals belonging to Da Nang Port (CDN).
 * Structured as an array so future terminals (e.g., Lien Chieu, Hoa Vang)
 * can be added cleanly as new tabs in CdnDetailTabs.
 */
export const CDN_TERMINALS = [
  {
    id: 'tien-sa',
    vi: 'Cảng Tiên Sa',
    en: 'Tien Sa Port',
    harbourCode: 'BC78',
    color: PORT_COLORS.tanVu,
  },
] as const;

export type CdnTerminalId = (typeof CDN_TERMINALS)[number]['id'];

/**
 * Five berth groups at Tien Sa Port (BC78) used for hero pills and the monthly stacked chart.
 * Colors are defined via dedicated --cdn-berth-* CSS tokens in cdn-report.css for crisp
 * light & dark visual harmony independent of PHP.
 */
export const CDN_BERTH_GROUPS = [
  { id: 'TS4', vi: 'Cầu TS4', en: 'Berth TS4', short: 'TS4', color: 'var(--cdn-berth-ts4, #0284c7)' },
  { id: 'TS3', vi: 'Cầu TS3', en: 'Berth TS3', short: 'TS3', color: 'var(--cdn-berth-ts3, #f59e0b)' },
  { id: 'TS5', vi: 'Cầu TS5', en: 'Berth TS5', short: 'TS5', color: 'var(--cdn-berth-ts5, #6366f1)' },
  { id: 'TS1', vi: 'Cầu TS1 (1A·1B)', en: 'Berth TS1 (1A·1B)', short: 'TS1', color: 'var(--cdn-berth-ts1, #10b981)' },
  { id: 'TS2', vi: 'Cầu TS2 (2A·2B)', en: 'Berth TS2 (2A·2B)', short: 'TS2', color: 'var(--cdn-berth-ts2, #f43f5e)' },
] as const;

export type CdnBerthGroupId = (typeof CDN_BERTH_GROUPS)[number]['id'];

export function normalizeCdnBerthGroup(code: string | null | undefined): CdnBerthGroupId {
  const c = (code ?? '').trim().toUpperCase();
  if (c.startsWith('TS4')) return 'TS4';
  if (c.startsWith('TS3')) return 'TS3';
  if (c.startsWith('TS5')) return 'TS5';
  if (c.startsWith('TS1')) return 'TS1';
  if (c.startsWith('TS2')) return 'TS2';
  return 'TS4';
}

export function berthGroupColor(code: string | null | undefined): string {
  const group = normalizeCdnBerthGroup(code);
  return CDN_BERTH_GROUPS.find(g => g.id === group)?.color ?? 'var(--cdn-berth-ts4, #0284c7)';
}
