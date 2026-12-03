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
import { VGR_PUBLIC_SOURCE } from '@/lib/vgr/presentation';
import type { VgrTodayArrivalsResult } from '@/lib/vgr/queries';

export function VgrTodayArrivals({
  locale,
  day,
  data,
  loadError = false,
}: {
  locale: Locale;
  day: string;
  data: VgrTodayArrivalsResult;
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
    <section className="php-today-arrivals" aria-labelledby="vgr-today-arrivals-title">
      <div className="php-today-arrivals-heading">
        <div className="php-today-arrivals-title-row">
          <span className="php-today-arrivals-icon">
            <Ship size={17} />
          </span>
          <div>
            <p className="eyebrow">{vi ? 'THEO DÕI TRONG NGÀY' : 'DAILY TRACKING'}</p>
            <h2 id="vgr-today-arrivals-title">
              {vi
                ? 'Tàu dự kiến cập Cảng Xanh VIP hôm nay'
                : 'Vessels scheduled to berth at VIP Greenport today'}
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
          ? 'Kế hoạch tàu cập điểm đến VIP GREEN PORT (Cảng Xanh VIP · VGR) theo bảng điều động trong ngày của Cảng vụ Hàng hải Hải Phòng — loại trừ riêng Cảng Xanh (GREEN PORT).'
          : 'Planned inbound arrivals at VIP GREEN PORT (VIP Greenport · VGR) from Hai Phong Maritime Administration daily schedules — strictly excluding GREEN PORT.'}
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
            ? 'Chưa có tàu dự kiến cập Cảng Xanh VIP trong ngày hôm nay.'
            : 'No vessels are scheduled to berth at VIP Greenport today.'}
        </div>
      ) : (
        <div className="php-today-arrivals-table">
          <Table
            aria-label={
              vi
                ? 'Danh sách tàu dự kiến cập Cảng Xanh VIP hôm nay'
                : 'Today planned arrivals at VIP Greenport'
            }
          >
            <TableHeader>
              <TableRow>
                <TableHead>{vi ? 'Giờ dự kiến' : 'Planned time'}</TableHead>
                <TableHead>{vi ? 'Tên tàu' : 'Vessel'}</TableHead>
                <TableHead className="text-right">DWT</TableHead>
                <TableHead className="text-right">LOA (m)</TableHead>
                <TableHead>{vi ? 'Xuất phát' : 'From'}</TableHead>
                <TableHead>{vi ? 'Đại lý' : 'Agent'}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.arrivals.map(item => (
                <TableRow key={item.eventKey}>
                  <TableCell className="font-mono tabular-nums">
                    {item.plannedTime ?? '—'}
                  </TableCell>
                  <TableCell className="font-medium">{item.vesselName}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {formatNum(item.dwt)}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {formatNum(item.loa, 1)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{item.fromName ?? '—'}</TableCell>
                  <TableCell className="text-muted-foreground">{item.agent ?? '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <div className="php-today-arrivals-footer">
        <a href={VGR_PUBLIC_SOURCE} target="_blank" rel="noreferrer">
          {vi ? 'Nguồn: Cảng vụ Hàng hải Hải Phòng' : 'Source: Hai Phong Maritime Administration'}
          <ArrowUpRight size={12} />
        </a>
        {data.available && data.observedAt && !loadError && (
          <span className="php-today-arrivals-updated">
            <Clock3 size={12} />
            {vi ? 'Đồng bộ lúc' : 'Synced at'} {formatTime(data.observedAt)}
          </span>
        )}
      </div>
    </section>
  );
}
