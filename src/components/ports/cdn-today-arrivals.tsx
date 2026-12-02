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
import { berthGroupColor, CDN_PUBLIC_SOURCE } from '@/lib/cdn/presentation';
import type { CdnTodayArrivalsResult } from '@/lib/cdn/queries';

export function CdnTodayArrivals({
  locale,
  day,
  data,
  loadError = false,
}: {
  locale: Locale;
  day: string;
  data: CdnTodayArrivalsResult;
  loadError?: boolean;
}) {
  const vi = locale === 'vi';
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
  const formatNum = (value: number | null, maxDigits = 3) =>
    value === null
      ? '—'
      : new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', {
          maximumFractionDigits: maxDigits,
        }).format(value);

  return (
    <section className="php-today-arrivals" aria-labelledby="cdn-today-arrivals-title">
      <div className="php-today-arrivals-heading">
        <div className="php-today-arrivals-title-row">
          <span className="php-today-arrivals-icon">
            <Ship size={17} />
          </span>
          <div>
            <p className="eyebrow">{vi ? 'THEO DÕI TRONG NGÀY' : 'DAILY TRACKING'}</p>
            <h2 id="cdn-today-arrivals-title">
              {vi ? 'Tàu dự kiến cập Tiên Sa hôm nay' : 'Vessels scheduled to berth at Tien Sa today'}
            </h2>
          </div>
        </div>
        <div className="php-today-arrivals-meta">
          <span className="php-today-arrivals-date">
            <CalendarDays size={14} />
            {formatDate(day)}
          </span>
          {data.available && !loadError && (
            <span className="php-today-arrivals-count">
              {data.arrivals.length} {vi ? 'tàu' : 'vessels'}
            </span>
          )}
        </div>
      </div>

      <p className="php-today-arrivals-intro">
        {vi
          ? 'Kế hoạch tàu cập Bến cảng Tiên Sa (BC78), bao gồm tàu cập thẳng và tàu chuyển cầu từ khu neo/hoa tiêu. Đây là lịch kế hoạch từ Cảng vụ Hàng hải Đà Nẵng.'
          : 'Planned arrivals berthing at Tien Sa Port (BC78), including direct calls and shifts from anchorage/pilot stations. Based on Da Nang Maritime Administration schedules.'}
      </p>

      {loadError ? (
        <div className="php-today-arrivals-state" role="alert">
          {vi
            ? 'Không thể tải danh sách tàu hôm nay. Vui lòng thử tải lại trang.'
            : 'Could not load today’s vessel list. Please reload the page.'}
        </div>
      ) : !data.available ? (
        <div className="php-today-arrivals-state" role="status">
          {vi
            ? 'Chưa có dữ liệu kế hoạch tàu cho hôm nay.'
            : 'Today’s vessel plan has not been saved yet.'}
        </div>
      ) : data.arrivals.length === 0 ? (
        <div className="php-today-arrivals-state" role="status">
          {vi
            ? 'Chưa có tàu dự kiến cập Bến cảng Tiên Sa trong ngày hôm nay.'
            : 'No vessels are scheduled to berth at Tien Sa Port today.'}
        </div>
      ) : (
        <div className="php-today-arrivals-table">
          <Table
            aria-label={
              vi
                ? 'Danh sách tàu dự kiến cập Bến cảng Tiên Sa hôm nay'
                : 'Vessels scheduled to berth at Tien Sa Port today'
            }
          >
            <TableHeader>
              <TableRow>
                <TableHead>{vi ? 'Giờ cập' : 'Planned time'}</TableHead>
                <TableHead>{vi ? 'Tên tàu' : 'Vessel'}</TableHead>
                <TableHead>{vi ? 'Cầu bến' : 'Berth'}</TableHead>
                <TableHead>{vi ? 'Đại lý' : 'Agency'}</TableHead>
                <TableHead className="text-right">LOA (m)</TableHead>
                <TableHead className="text-right">DWT</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.arrivals.map(arrival => (
                <TableRow key={arrival.scheduleId}>
                  <TableCell className="php-today-arrival-time">
                    {arrival.plannedTime ?? '—'}
                  </TableCell>
                  <TableCell className="php-today-arrival-vessel">
                    {arrival.vesselName}
                    {arrival.flagCode && (
                      <span className="cdn-flag-pill">{arrival.flagCode}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="php-today-arrival-port">
                      <i style={{ background: berthGroupColor(arrival.berthCode) }} />
                      {arrival.berthCode}
                      {arrival.viaShifting && (
                        <span
                          className="cdn-via-shifting-tag"
                          title={
                            vi
                              ? 'Cập khu neo/hoa tiêu trước khi chuyển cầu vào Tiên Sa'
                              : 'Arrived at anchorage/pilot station before shifting to Tien Sa'
                          }
                        >
                          {vi ? 'Qua neo' : 'Shifted'}
                        </span>
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="cdn-agency-cell">
                    {arrival.shipAgencyName ?? '—'}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {formatNum(arrival.loa, 1)}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {formatNum(arrival.dwt, 1)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <div className="php-today-arrivals-footer">
        <a
          className="php-today-arrivals-source"
          href={CDN_PUBLIC_SOURCE}
          target="_blank"
          rel="noreferrer"
        >
          {vi ? 'Nguồn: Cảng vụ HH Đà Nẵng' : 'Source: Da Nang Maritime Administration'}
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
          {vi ? 'Bến cảng Tiên Sa (BC78)' : 'Tien Sa Port (BC78)'}
        </span>
      </div>
    </section>
  );
}
