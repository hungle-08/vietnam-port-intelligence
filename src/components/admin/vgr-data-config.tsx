import Link from 'next/link';
import { ArrowUpRight, Clock, Ship } from 'lucide-react';
import type { PhpJobConfig } from '@/lib/php/jobs';
import { DINH_VU_CORRIDOR_PEERS } from '@/lib/dvp/presentation';
import type { VgrAdminSummary } from '@/lib/vgr/queries';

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

export function VgrDataConfig({
  config,
  lastRunAt,
  summary,
}: {
  config: PhpJobConfig;
  lastRunAt: string | null;
  summary: VgrAdminSummary;
}) {
  return (
    <section className="cron-panel" aria-labelledby="vgr-config-title">
      <div className="cron-title">
        <span className="brand-mark">
          <Ship size={22} />
        </span>
        <div>
          <p className="eyebrow">VGR · CẢNG XANH VIP</p>
          <h2 id="vgr-config-title">Kế hoạch tàu &amp; tổng DWT vào cảng</h2>
          <p>
            Dùng chung snapshot toàn vùng Cảng vụ Hàng hải Hải Phòng cho Cảng Xanh VIP (điểm đến
            VIP GREEN PORT) và bảng so sánh 6 cảng container bán đảo Đình Vũ.
          </p>
        </div>
      </div>

      <div className="cron-schedule-note">
        <Clock size={17} />
        <p>
          VGR đọc trực tiếp từ các bản lưu toàn vùng (toàn khu vực Hải Phòng) trong bảng dữ liệu
          Cảng vụ Hàng hải Hải Phòng — dùng chung lịch cron với PHP để tránh cào trùng lặp lên cổng
          nhà nước. Để thay đổi lịch chạy hoặc URL nguồn dùng chung, cấu hình tại{' '}
          <Link href="/admin/php" style={{ textDecoration: 'underline', fontWeight: 600 }}>
            trang quản trị PHP / Cảng vụ Hải Phòng
          </Link>
          .
        </p>
      </div>

      <div className="cron-summary">
        <div>
          <span>Ngày có snapshot toàn vùng Hải Phòng</span>
          <strong>{summary.daysWithData} ngày</strong>
        </div>
        <div>
          <span>Khoảng dữ liệu</span>
          <strong>
            {summary.firstDay ?? '—'} → {summary.lastDay ?? '—'}
          </strong>
        </div>
        <div>
          <span>Loại trừ GREEN PORT (cảng riêng VSC)</span>
          <strong>{formatNum(summary.greenPortExcludedCalls)} lượt</strong>
        </div>
      </div>

      <div className="php-site-list">
        <div>
          <strong>Cảng Xanh VIP (100% VGR · điểm đến VIP GREEN PORT)</strong>
          <span>
            {formatNum(summary.vgrCalls)} lượt ·{' '}
            {summary.vgrDwt === null ? 'Chưa có DWT' : `${formatNum(summary.vgrDwt)} DWT`} (thiếu
            DWT: {formatNum(summary.vgrMissingDwt)} lượt)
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
          href="/vi/ports/VGR"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            fontSize: 13,
            fontWeight: 600,
            textDecoration: 'underline',
          }}
        >
          Mở báo cáo VGR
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
