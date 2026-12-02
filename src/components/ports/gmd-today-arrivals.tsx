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
  GMD_HCM_PUBLIC_SOURCE,
  GMD_HP_PUBLIC_SOURCE,
  GMD_SITES,
  type GmdSiteId,
} from '@/lib/gmd/presentation';
import type { GmdTodayArrivalsResult } from '@/lib/gmd/queries';

const siteMap = new Map<GmdSiteId, (typeof GMD_SITES)[number]>(GMD_SITES.map(s => [s.id, s]));

export function GmdTodayArrivals({
  locale,
  day,
  data,
  filterSite,
  loadError = false,
}: {
  locale: Locale;
  day: string;
  data: GmdTodayArrivalsResult;
  filterSite?: GmdSiteId;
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
      ? 'Tàu dự kiến cập cảng GMD hôm nay'
      : 'Vessels scheduled at GMD ports today';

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
            ? `Kế hoạch tàu vào ${activeSite.vi} trong ngày từ Cảng vụ Hàng hải. Đây là lịch kế hoạch dự kiến.`
            : `Planned vessel arrivals for ${activeSite.en} from official maritime administration schedules.`
          : vi
            ? 'Kế hoạch tàu đến Nam Đình Vũ (Hải Phòng) và Gemalink (Cái Mép). Đây là lịch dự kiến, không xác nhận tàu thực tế đã cập bến.'
            : 'Planned arrivals at Nam Dinh Vu (Hai Phong) and Gemalink (Cai Mep). Scheduled plans, not berthing confirmation.'}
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
            ? 'Chưa có tàu dự kiến cập cảng trong ngày hôm nay.'
            : 'No vessels are scheduled to arrive today.'}
        </div>
      ) : (
        <div className="php-today-arrivals-table">
          <Table aria-label={heading}>
            <TableHeader>
              <TableRow>
                <TableHead>{vi ? 'Giờ dự kiến' : 'Planned time'}</TableHead>
                <TableHead>{vi ? 'Tên tàu' : 'Vessel'}</TableHead>
                <TableHead>{vi ? 'Cảng đến' : 'Terminal'}</TableHead>
                <TableHead>{vi ? 'Đại lý / Bến' : 'Agency / Berth'}</TableHead>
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
                      </span>
                    </TableCell>
                    <TableCell className="cdn-agency-cell">
                      {arrival.shipAgencyName ?? arrival.berthName}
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
          href={filterSite === 'gmd-nam-dinh-vu' ? GMD_HP_PUBLIC_SOURCE : GMD_HCM_PUBLIC_SOURCE}
          target="_blank"
          rel="noreferrer"
        >
          {filterSite === 'gmd-nam-dinh-vu'
            ? vi
              ? 'Nguồn: Cảng vụ Hải Phòng'
              : 'Source: Hai Phong Maritime Admin'
            : filterSite === 'gmd-gemalink'
              ? vi
                ? 'Nguồn: Cảng vụ TP.HCM – Vũng Tàu'
                : 'Source: HCMC – Vung Tau Maritime Admin'
              : vi
                ? 'Nguồn: Cảng vụ Hải Phòng & TP.HCM – Vũng Tàu'
                : 'Source: Hai Phong & HCMC – Vung Tau Maritime Admins'}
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
          {activeSite ? (vi ? activeSite.vi : activeSite.en) : vi ? '2 cảng biển GMD' : '2 GMD seaports'}
        </span>
      </div>
    </section>
  );
}
