import Link from 'next/link';
import { ArrowUpRight, Clock, Ship } from 'lucide-react';
import type { PhpJobConfig } from '@/lib/php/jobs';
import { DINH_VU_CORRIDOR_PEERS } from '@/lib/dvp/presentation';
import type { DvpAdminSummary } from '@/lib/dvp/queries';

const formatTime = (s: string) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Ho_Chi_Minh',
  }).formatToParts(new Date(s));
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? '';
  return `${get('hour')}:${get('minute')} ${get('day')}/${get('month')}/${get('year')}`;
};

const formatNum = (n: number) =>
  new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 3 }).format(n);

export function DvpDataConfig({
  config,
  lastRunAt,
  summary,
}: {
  config: PhpJobConfig;
  lastRunAt: string | null;
  summary: DvpAdminSummary;
}) {
  return (
    <section className="cron-panel" aria-labelledby="dvp-config-title">
      <div className="cron-title">
        <span className="brand-mark">
          <Ship size={22} />
        </span>
        <div>
          <p className="eyebrow">DVP · CẢNG ĐÌNH VŨ</p>
          <h2 id="dvp-config-title">Kế hoạch tàu &amp; tổng DWT vào cảng</h2>
          <p>
            Dùng chung nguồn Cảng vụ Hàng hải Hải Phòng cho Cảng Đình Vũ (điểm đến DINH VU) và bảng
            so sánh 6 cảng container bán đảo Đình Vũ.
          </p>
        </div>
      </div>

      <div className="cron-schedule-note">
        <Clock size={17} />
        <p>
          DVP đọc trực tiếp từ bảng dữ liệu Cảng vụ Hàng hải Hải Phòng (dùng chung lịch cron với PHP
          để tránh cào trùng lặp lên cổng nhà nước). Để thay đổi lịch chạy hoặc URL nguồn dùng
          chung, cấu hình tại{' '}
          <Link href="/admin/php" style={{ textDecoration: 'underline', fontWeight: 600 }}>
            trang quản trị PHP / Cảng vụ Hải Phòng
          </Link>
          .
        </p>
      </div>

      <div className="cron-summary">
        <div>
          <span>Ngày có dữ liệu Hải Phòng</span>
          <strong>{summary.daysWithData} ngày</strong>
        </div>
        <div>
          <span>Khoảng dữ liệu</span>
          <strong>
            {summary.firstDay ?? '—'} → {summary.lastDay ?? '—'}
          </strong>
        </div>
        <div>
          <span>Bản lưu toàn vùng (cụm Đình Vũ)</span>
          <strong>{summary.regionalSnapshotDays} ngày</strong>
        </div>
      </div>

      <div className="php-site-list">
        <div>
          <strong>Cảng Đình Vũ (100% DVP · điểm đến DINH VU)</strong>
          <span>
            {formatNum(summary.dvpCalls)} lượt ·{' '}
            {summary.dvpDwt === null ? 'Chưa có DWT' : `${formatNum(summary.dvpDwt)} DWT`} (thiếu
            DWT: {formatNum(summary.dvpMissingDwt)} lượt)
          </span>
        </div>
        <div>
          <strong>6 cảng container cụm bán đảo Đình Vũ (snapshot toàn vùng)</strong>
          <span>
            {summary.peerBreakdown
              .map(item => {
                const meta = DINH_VU_CORRIDOR_PEERS.find(p => p.code === item.code);
                return `${meta?.name ?? item.code}: ${formatNum(item.calls)} lượt`;
              })
              .join(' · ')}
          </span>
        </div>
      </div>

      <div className="cron-submit" style={{ marginTop: 14 }}>
        <Link
          href="/vi/ports/DVP"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            fontSize: 13,
            fontWeight: 600,
            textDecoration: 'underline',
          }}
        >
          Mở báo cáo DVP
          <ArrowUpRight size={14} />
        </Link>
      </div>

      <div className="cron-summary">
        <div>
          <span>Cron dùng chung (Cảng vụ Hải Phòng)</span>
          <strong>
            {config.enabled
              ? `Đã bật (${String(config.runHour).padStart(2, '0')}:00 & ${String(config.secondaryRunHour).padStart(2, '0')}:00)`
              : 'Tạm dừng'}
          </strong>
        </div>
        <div>
          <span>Lịch chạy tiếp theo</span>
          <strong>{config.enabled ? formatTime(config.nextRunAt) : '—'}</strong>
        </div>
        <div>
          <span>Lần đồng bộ gần nhất</span>
          <strong>
            {lastRunAt ? <time dateTime={lastRunAt}>{formatTime(lastRunAt)}</time> : 'Chưa chạy cron'}
          </strong>
        </div>
      </div>
    </section>
  );
}
