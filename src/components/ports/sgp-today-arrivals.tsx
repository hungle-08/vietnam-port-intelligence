import { Anchor, ArrowUpRight, CalendarDays, Clock3, Ship } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { Locale } from '@/lib/i18n';
import {
  SGP_DIRECT_SITES,
  SGP_PUBLIC_SOURCE,
  type SgpDirectSiteId,
} from '@/lib/sgp/presentation';
import type { SgpTodayArrivalsResult } from '@/lib/sgp/queries';

const siteMap = new Map<SgpDirectSiteId, (typeof SGP_DIRECT_SITES)[number]>(
  SGP_DIRECT_SITES.map(s => [s.id, s]),
);

export function SgpTodayArrivals({
  locale,
  day,
  data,
  filterSite,
  loadError = false,
}: {
  locale: Locale;
  day: string;
  data: SgpTodayArrivalsResult;
  filterSite?: SgpDirectSiteId;
  loadError?: boolean;
}) {
  const vi = locale === 'vi';
  const rows = filterSite ? data.arrivals.filter(a => a.siteId === filterSite) : data.arrivals;
  const activeSite = filterSite ? siteMap.get(filterSite) : null;

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(vi ? 'vi-VN' : 'en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date(`${value}T12:00:00+07:00`));
  const formatTime = (value: string) =>
    new Intl.DateTimeFormat(vi ? 'vi-VN' : 'en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date(value));
  const formatNum = (value: number | null, maxDigits = 2) =>
    value === null
      ? '—'
      : new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', {
          maximumFractionDigits: maxDigits,
        }).format(value);

  const heading = activeSite
    ? vi
      ? `Tàu dự kiến cập ${activeSite.vi} hôm nay`
      : `Vessels scheduled at ${activeSite.en} today`
    : vi
      ? 'Tàu dự kiến cập cảng SGP hôm nay'
      : 'Vessels scheduled at SGP ports today';

  return (
    <section className="php-today-arrivals" aria-label={heading}>
      <div className="php-today-arrivals-heading">
        <div className="php-today-arrivals-title-row">
          <span className="php-today-arrivals-icon">
            <Ship size={17} />
          </span>
          <div>
            <p className="eyebrow">{vi ? 'THEO DÕI TRONG NGÀY' : 'DAILY TRACKING'}</p>
            <h2>{heading}</h2>
          </div>
        </div>
        <div className="php-today-arrivals-meta">
          <span className="php-today-arrivals-date">
            <CalendarDays size={14} />
            {formatDate(day)}
          </span>
          {data.available && !loadError && (
            <span className="php-today-arrivals-count">
              {rows.length} {vi ? 'tàu' : 'vessels'}
            </span>
          )}
        </div>
      </div>

      <p className="php-today-arrivals-intro">
        {activeSite
          ? vi
            ? `Kế hoạch tàu vào cầu bến cứng tại ${activeSite.vi} từ Cảng vụ Hàng hải TP.HCM – Vũng Tàu. Đây là lịch kế hoạch dự kiến.`
            : `Planned inbound vessels at ${activeSite.en} hard berths from HCMC – Vung Tau Maritime Admin.`
          : vi
            ? 'Kế hoạch tàu cập 2 cảng cầu bến cứng hợp nhất của SGP (Tân Thuận & Sài Gòn – Hiệp Phước), không bao gồm bến phao chuyển tải.'
            : 'Planned arrivals across SGP’s two consolidated hard-berth terminals (Tan Thuan & Saigon – Hiep Phuoc), excluding transfer buoys.'}
      </p>

      {loadError ? (
        <div className="php-today-arrivals-state" role="alert">
          {vi
            ? 'Không thể tải danh sách tàu hôm nay. Vui lòng thử tải lại trang.'
            : 'Could not load today’s vessel list. Please reload the page.'}
        </div>
      ) : !data.available ? (
        <div className="php-today-arrivals-state" role="status">
          {vi ? 'Chưa có dữ liệu kế hoạch tàu cho hôm nay.' : 'Today’s vessel plan has not been saved yet.'}
        </div>
      ) : rows.length === 0 ? (
        <div className="php-today-arrivals-state" role="status">
          {vi
            ? 'Chưa có tàu dự kiến cập cầu bến trong ngày hôm nay.'
            : 'No vessels are scheduled to arrive at hard berths today.'}
        </div>
      ) : (
        <div className="php-today-arrivals-table">
          <Table aria-label={heading}>
            <TableHeader>
              <TableRow>
                <TableHead>{vi ? 'Giờ dự kiến' : 'Planned time'}</TableHead>
                <TableHead>{vi ? 'Tên tàu' : 'Vessel'}</TableHead>
                <TableHead>{vi ? 'Cảng / Cầu bến' : 'Terminal / Berth'}</TableHead>
                <TableHead>{vi ? 'Hàng hóa / Đại lý' : 'Cargo / Agency'}</TableHead>
                <TableHead className="text-right">LOA (m)</TableHead>
                <TableHead className="text-right">DWT</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(arrival => {
                const site = siteMap.get(arrival.siteId);
                return (
                  <TableRow key={arrival.eventKey}>
                    <TableCell className="php-today-arrival-time">
                      {arrival.plannedTime ?? '—'}
                    </TableCell>
                    <TableCell className="php-today-arrival-vessel">{arrival.vesselName}</TableCell>
                    <TableCell>
                      <span className="php-today-arrival-port">
                        <i style={{ background: site?.color }} />
                        {site ? (vi ? site.vi : site.en) : arrival.siteId}
                        <small style={{ marginLeft: 6, opacity: 0.72 }}>({arrival.berthName})</small>
                      </span>
                    </TableCell>
                    <TableCell className="cdn-agency-cell">
                      {arrival.cargoInfo || arrival.shipAgencyName || '—'}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {formatNum(arrival.loa, 1)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {formatNum(arrival.dwt, 1)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <div className="php-today-arrivals-footer">
        <a
          className="php-today-arrivals-source"
          href={SGP_PUBLIC_SOURCE}
          target="_blank"
          rel="noreferrer"
        >
          {vi ? 'Nguồn: Cảng vụ TP.HCM – Vũng Tàu' : 'Source: HCMC – Vung Tau Maritime Admin'}
          <ArrowUpRight size={13} />
        </a>
        {data.available && data.observedAt && !loadError && (
          <span className="php-today-arrivals-updated">
            <Clock3 size={13} />
            {vi ? 'Cập nhật' : 'Updated'} {formatTime(data.observedAt)}
          </span>
        )}
        <span className="php-today-arrivals-scope">
          <Anchor size={13} />
          {activeSite
            ? vi
              ? activeSite.vi
              : activeSite.en
            : vi
              ? '2 cảng cầu bến cứng SGP'
              : '2 SGP hard-berth ports'}
        </span>
      </div>
    </section>
  );
}
