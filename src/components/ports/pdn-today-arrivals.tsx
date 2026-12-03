import { AlertTriangle, Anchor, Clock3, Ship } from 'lucide-react';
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
      <div className="php-today-arrivals-head">
        <div>
          <p className="eyebrow">
            {vi ? 'KẾ HOẠCH TÀU HÔM NAY · GÒ DẦU A & B' : 'TODAY’S ARRIVALS · GO DAU A & B'}
          </p>
          <h2 id="pdn-today-title">{t.todayTitle}</h2>
        </div>
        <div className="php-today-arrivals-meta">
          <span className="php-today-arrivals-day">
            <Clock3 size={13} />
            {day.split('-').reverse().join('/')}
          </span>
          {!loadError && data.available && (
            <span className="php-today-arrivals-count">
              <Ship size={13} />
              <strong>{data.arrivals.length}</strong> {vi ? 'tàu' : 'vessels'} · {fmt(totalDwt)} DWT
            </span>
          )}
        </div>
      </div>

      {loadError ? (
        <div className="php-today-arrivals-empty" role="alert">
          <AlertTriangle size={16} />
          <span>{t.todayError}</span>
        </div>
      ) : !data.available ? (
        <div className="php-today-arrivals-empty">
          <Anchor size={16} />
          <span>{t.todayUnavailable}</span>
        </div>
      ) : data.arrivals.length === 0 ? (
        <div className="php-today-arrivals-empty">
          <Anchor size={16} />
          <span>{t.todayEmpty}</span>
        </div>
      ) : (
        <div className="php-today-arrivals-table-wrap">
          <Table className="php-today-arrivals-table">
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
        <span>
          {vi
            ? 'Nguồn: Cảng vụ Hàng hải Đồng Nai (VMA) — chỉ gồm tàu biển & VR-SB cập Gò Dầu A (BC186) & Gò Dầu B (BC187).'
            : 'Source: Dong Nai Maritime Authority (VMA) — ocean & VR-SB calls at Go Dau A (BC186) & Go Dau B (BC187) only.'}
        </span>
        {data.available && data.observedAt && !loadError && (
          <span className="php-today-arrivals-updated">
            {vi ? 'Cập nhật:' : 'Updated:'}{' '}
            <time dateTime={data.observedAt}>{fmtUpdated(data.observedAt)}</time>
          </span>
        )}
      </div>
    </section>
  );
}
