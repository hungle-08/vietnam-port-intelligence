import { ArrowUpRight, CalendarDays, Clock3, Ship } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { Locale } from '@/lib/i18n';
import { pdnMessages } from '@/lib/pdn/messages';
import { PDN_PUBLIC_SOURCE } from '@/lib/pdn/presentation';
import type { PdnTodayArrivalsResult } from '@/lib/pdn/queries';

export function PdnTodayArrivals({
  locale,
  day,
  data,
  loadError = false,
}: {
  locale: Locale;
  day: string;
  data: PdnTodayArrivalsResult;
  loadError?: boolean;
}) {
  const vi = locale === 'vi';
  const t = pdnMessages(locale);

  const fmt = (n: number | null) =>
    n === null
      ? '—'
      : new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', { maximumFractionDigits: 2 }).format(n);

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(vi ? 'vi-VN' : 'en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date(`${value}T12:00:00+07:00`));

  const fmtUpdated = (iso: string) => {
    const parts = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour12: false,
      timeZone: 'Asia/Ho_Chi_Minh',
    }).formatToParts(new Date(iso));
    const g = (type: string) => parts.find(p => p.type === type)?.value ?? '';
    return `${g('hour')}:${g('minute')} ${g('day')}/${g('month')}/${g('year')}`;
  };

  const totalDwt = data.arrivals.reduce((sum, a) => sum + (a.dwt ?? 0), 0);

  return (
    <section className="php-today-arrivals" aria-labelledby="pdn-today-title">
      <div className="php-today-arrivals-heading">
        <div className="php-today-arrivals-title-row">
          <span className="php-today-arrivals-icon">
            <Ship size={17} />
          </span>
          <div>
            <p className="eyebrow">
              {vi ? 'THEO DÕI TRONG NGÀY · GÒ DẦU A & B' : 'DAILY TRACKING · GO DAU A & B'}
            </p>
            <h2 id="pdn-today-title">{t.todayTitle}</h2>
          </div>
        </div>
        <div className="php-today-arrivals-meta">
          <span className="php-today-arrivals-date">
            <CalendarDays size={14} />
            {formatDate(day)}
          </span>
          {!loadError && data.available && (
            <span className="php-today-arrivals-count">
              {data.arrivals.length} {vi ? 'tàu' : 'vessels'} · {fmt(totalDwt)} DWT
            </span>
          )}
        </div>
      </div>

      <p className="php-today-arrivals-intro">
        {vi
          ? 'Kế hoạch tàu biển & tàu pha sông biển (VR-SB) cập Cụm Gò Dầu B (BC187) và Gò Dầu A (BC186) trong ngày từ Cảng vụ Hàng hải Đồng Nai.'
          : 'Planned ocean & VR-SB vessel arrivals at Go Dau B (BC187) and Go Dau A (BC186) from the Dong Nai Maritime Authority.'}
      </p>

      {loadError ? (
        <div className="php-today-arrivals-state" role="alert">
          {t.todayError}
        </div>
      ) : !data.available ? (
        <div className="php-today-arrivals-state" role="status">
          {t.todayUnavailable}
        </div>
      ) : data.arrivals.length === 0 ? (
        <div className="php-today-arrivals-state" role="status">
          {t.todayEmpty}
        </div>
      ) : (
        <div className="php-today-arrivals-table">
          <Table aria-label={t.todayTitle}>
            <TableHeader>
              <TableRow>
                <TableHead>{vi ? 'Giờ' : 'Time'}</TableHead>
                <TableHead>{vi ? 'Tên tàu' : 'Vessel'}</TableHead>
                <TableHead>{vi ? 'Khu bến / Cầu' : 'Zone / Berth'}</TableHead>
                <TableHead className="text-right">DWT</TableHead>
                <TableHead className="text-right">LOA (m)</TableHead>
                <TableHead>{vi ? 'Đại lý' : 'Agency'}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.arrivals.map(a => {
                const isB = a.terminalCode === 'PDN_GO_DAU_B';
                return (
                  <TableRow key={a.scheduleId}>
                    <TableCell className="font-mono">{a.plannedTime ?? '—'}</TableCell>
                    <TableCell>
                      <strong>{a.vesselName}</strong>
                      {a.viaShifting && (
                        <span className="php-today-shift-pill">
                          {vi ? 'Qua khu neo' : 'Via anchorage'}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className={`pdn-zone-badge ${isB ? 'is-b' : 'is-a'}`}>
                        {isB ? (vi ? 'Gò Dầu B' : 'Go Dau B') : vi ? 'Gò Dầu A' : 'Go Dau A'} ·{' '}
                        {a.berthCode}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono">{fmt(a.dwt)}</TableCell>
                    <TableCell className="text-right font-mono">{fmt(a.loa)}</TableCell>
                    <TableCell>{a.shipAgencyName ?? '—'}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <div className="php-today-arrivals-footer">
        <a href={PDN_PUBLIC_SOURCE} target="_blank" rel="noreferrer">
          {vi ? 'Cảng vụ Hàng hải Đồng Nai (VMA)' : 'Dong Nai Maritime Authority (VMA)'}
          <ArrowUpRight size={13} />
        </a>
        {data.available && data.observedAt && !loadError && (
          <span className="php-today-arrivals-updated">
            <Clock3 size={12} />
            {vi ? 'Cập nhật:' : 'Updated:'}{' '}
            <time dateTime={data.observedAt}>{fmtUpdated(data.observedAt)}</time>
          </span>
        )}
      </div>
    </section>
  );
}
