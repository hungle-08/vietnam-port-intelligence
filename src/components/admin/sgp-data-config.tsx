'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Clock, RefreshCw, Ship } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { triggerGmdSyncNow } from '@/lib/gmd/actions';
import type { GmdJobConfig } from '@/lib/gmd/jobs';
import { SGP_JV_SITES } from '@/lib/sgp/presentation';
import type { SgpAdminSummary } from '@/lib/sgp/queries';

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

export function SgpDataConfig({
  config,
  lastRunAt,
  summary,
}: {
  config: GmdJobConfig;
  lastRunAt: string | null;
  summary: SgpAdminSummary;
}) {
  const [syncState, syncAction, syncing] = useActionState(triggerGmdSyncNow, {
    ok: false,
    message: '',
  });

  return (
    <section className="cron-panel" aria-labelledby="sgp-config-title">
      <div className="cron-title">
        <span className="brand-mark">
          <Ship size={22} />
        </span>
        <div>
          <p className="eyebrow">SGP · CẢNG SÀI GÒN</p>
          <h2 id="sgp-config-title">Kế hoạch tàu &amp; tổng DWT vào cảng</h2>
          <p>
            Dùng chung nguồn Cảng vụ TP.HCM – Vũng Tàu (08:00 &amp; 14:00 giờ VN) cho 2 cảng cầu bến
            cứng trực tiếp (Tân Thuận, Sài Gòn – Hiệp Phước) và 4 cảng liên doanh Cái Mép.
          </p>
        </div>
      </div>

      <div className="cron-schedule-note">
        <Clock size={17} />
        <p>
          SGP đọc trực tiếp từ bảng dữ liệu Cảng vụ TP.HCM – Vũng Tàu (dùng chung lịch cron 2
          lần/ngày với GMD để tránh cào trùng lặp lên cổng nhà nước). Để thay đổi lịch chạy hoặc URL
          nguồn dùng chung, cấu hình tại{' '}
          <Link href="/admin/gmd" style={{ textDecoration: 'underline', fontWeight: 600 }}>
            trang quản trị GMD / TP.HCM – Vũng Tàu
          </Link>
          .
        </p>
      </div>

      <div className="cron-summary">
        <div>
          <span>Ngày có dữ liệu TP.HCM / VT</span>
          <strong>{summary.daysWithData} ngày</strong>
        </div>
        <div>
          <span>Khoảng dữ liệu</span>
          <strong>
            {summary.firstDay ?? '—'} → {summary.lastDay ?? '—'}
          </strong>
        </div>
        <div>
          <span>Thiếu DWT (2 cảng trực tiếp)</span>
          <strong>{summary.directMissingDwt} lượt</strong>
        </div>
      </div>

      <div className="php-site-list">
        <div>
          <strong>Cảng Tân Thuận (100% SGP · K12–K12C, TAN.T.2)</strong>
          <span>
            {formatNum(summary.tanThuanCalls)} lượt ·{' '}
            {summary.tanThuanDwt === null
              ? 'Chưa có DWT'
              : `${formatNum(summary.tanThuanDwt)} DWT`}
          </span>
        </div>
        <div>
          <strong>Cảng Sài Gòn – Hiệp Phước (90,54% SGP · Cầu 1–3 SG-HP)</strong>
          <span>
            {formatNum(summary.hiepPhuocCalls)} lượt ·{' '}
            {summary.hiepPhuocDwt === null
              ? 'Chưa có DWT'
              : `${formatNum(summary.hiepPhuocDwt)} DWT`}
          </span>
        </div>
        <div>
          <strong>4 cảng liên doanh Cái Mép – Thị Vải (tab riêng)</strong>
          <span>
            {formatNum(summary.jvCalls)} lượt ·{' '}
            {summary.jvDwt === null ? 'Chưa có DWT' : `${formatNum(summary.jvDwt)} DWT`} (
            {summary.jvBreakdown
              .map(item => {
                const meta = SGP_JV_SITES.find(j => j.code === item.code);
                return `${meta?.name ?? item.code}: ${formatNum(item.calls)}`;
              })
              .join(' · ')}
            )
          </span>
        </div>
        <div>
          <strong>Bến phao CSG (loại trừ khỏi Tổng quan cầu bến cứng)</strong>
          <span>{formatNum(summary.buoyCalls)} lượt chuyển tải phao đã phân loại riêng</span>
        </div>
      </div>

      <form action={syncAction} className="cron-form" style={{ marginTop: 14 }}>
        <div className="cron-submit">
          <Button type="submit" variant="outline" disabled={syncing} aria-busy={syncing}>
            {syncing ? (
              <>
                <Spinner aria-hidden="true" role={undefined} aria-label={undefined} />
                Đang đồng bộ 4 ngày gần nhất…
              </>
            ) : (
              <>
                <RefreshCw size={15} />
                Đồng bộ ngay nguồn TP.HCM – Vũng Tàu (4 ngày gần nhất)
              </>
            )}
          </Button>
          <Link
            href="/vi/ports/SGP"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontSize: 13,
              fontWeight: 600,
              textDecoration: 'underline',
            }}
          >
            Mở báo cáo SGP
            <ArrowUpRight size={14} />
          </Link>
          {syncState.message && (
            <p role={syncState.ok ? 'status' : 'alert'}>{syncState.message}</p>
          )}
        </div>
      </form>

      <div className="cron-summary">
        <div>
          <span>Cron dùng chung (TP.HCM – VT)</span>
          <strong>{config.enabled ? 'Đã bật (08:00 & 14:00)' : 'Tạm dừng'}</strong>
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
