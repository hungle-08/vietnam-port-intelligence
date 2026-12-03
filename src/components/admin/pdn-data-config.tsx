'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { ArrowUpRight, Clock, RefreshCw, Ship } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import type { DongNaiJobConfig } from '@/lib/dongnai/jobs';
import { triggerDongNaiSyncNow, updateDongNaiConfig } from '@/lib/pdn/actions';
import type { PdnAdminSummary } from '@/lib/pdn/queries';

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

export function PdnDataConfig({
  config,
  lastRunAt,
  summary,
}: {
  config: DongNaiJobConfig;
  lastRunAt: string | null;
  summary: PdnAdminSummary;
}) {
  const [state, action, pending] = useActionState(updateDongNaiConfig, { ok: false, message: '' });
  const [syncState, syncAction, syncing] = useActionState(triggerDongNaiSyncNow, {
    ok: false,
    message: '',
  });

  return (
    <section className="cron-panel" aria-labelledby="pdn-config-title">
      <div className="cron-title">
        <span className="brand-mark">
          <Ship size={22} />
        </span>
        <div>
          <p className="eyebrow">PDN · CẢNG ĐỒNG NAI (VMA ĐỒNG NAI DÙNG CHUNG)</p>
          <h2 id="pdn-config-title">Kế hoạch tàu &amp; tổng DWT vào cảng</h2>
          <p>
            Thu thập kế hoạch tàu, lệnh chuyển cầu và hàng hóa từ Cảng vụ Hàng hải Đồng Nai (VMA
            portofAuthority = 11). Báo cáo PDN hiển thị Cụm Gò Dầu B (BC187) &amp; Gò Dầu A (BC186);
            dữ liệu Phước An (K0002) được lưu sẵn cho PAP.
          </p>
        </div>
      </div>

      <div className="cron-schedule-note">
        <Clock size={17} />
        <p>
          Mỗi lượt đồng bộ lấy 4 ngày gần nhất (hôm nay và 3 ngày trước) cho toàn vùng Đồng Nai,
          tự động gán tàu chuyển cầu từ khu neo Vũng Tàu / sông Thị Vải vào đúng bến và không cộng
          trùng. Long Bình Tân (BC185) chỉ lưu đối chiếu vùng, không cộng vào biểu đồ PDN (do mảng
          sà lan container nội địa chiếm ~67% doanh thu đi qua Cảng vụ Đường thủy nội địa).
        </p>
      </div>

      <div className="cron-summary">
        <div>
          <span>Ngày có dữ liệu VMA Đồng Nai</span>
          <strong>{summary.coverage.daysWithData} ngày</strong>
        </div>
        <div>
          <span>Khoảng dữ liệu đã lưu</span>
          <strong>
            {summary.coverage.firstDay ?? '—'} → {summary.coverage.lastDay ?? '—'}
          </strong>
        </div>
        <div>
          <span>Lượt đồng bộ lỗi</span>
          <strong>{summary.coverage.failedRuns} lượt</strong>
        </div>
      </div>

      <div className="php-site-list">
        <div>
          <strong>Cụm Gò Dầu PDN (BC187 + BC186 · đang hiển thị báo cáo)</strong>
          <span>
            Gò Dầu B: {formatNum(summary.totals.goDauBCalls)} lượt (
            {summary.totals.goDauBDwt === null ? '—' : `${formatNum(summary.totals.goDauBDwt)} DWT`}
            ) · Gò Dầu A: {formatNum(summary.totals.goDauACalls)} lượt (
            {summary.totals.goDauADwt === null ? '—' : `${formatNum(summary.totals.goDauADwt)} DWT`}
            ) · Qua khu neo: {formatNum(summary.totals.shiftedPdnCalls)} lượt
          </span>
        </div>
        <div>
          <strong>Phân cảng Long Bình Tân (BC185 · lưu đối chiếu, không tính vào PDN)</strong>
          <span>
            {formatNum(summary.totals.longBinhTanCalls)} lượt tàu biển/VR-SB (loại trừ K0005 SOWATCO
            Long Bình)
          </span>
        </div>
        <div>
          <strong>Bến cảng Phước An (K0002 · đã lưu sẵn cho PAP) &amp; Toàn vùng Đồng Nai</strong>
          <span>
            Phước An: {formatNum(summary.totals.phuocAnCalls)} lượt · Toàn vùng:{' '}
            {formatNum(summary.totals.regionalArrivals)} lượt đến ·{' '}
            {formatNum(summary.totals.shiftings)} chuyển cầu · {formatNum(summary.totals.cargos)}{' '}
            dòng hàng hóa
          </span>
        </div>
      </div>

      <div className="cron-submit" style={{ marginTop: 14 }}>
        <Link
          href="/vi/ports/PDN"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            fontSize: 13,
            fontWeight: 600,
            textDecoration: 'underline',
          }}
        >
          Mở báo cáo PDN
          <ArrowUpRight size={14} />
        </Link>
      </div>

      <form action={action} className="cron-form" style={{ marginTop: 16 }}>
        <input type="hidden" name="revision" value={config.revision} />
        <input type="hidden" name="runHour" value="8" />
        <label className="cron-switch">
          <input type="checkbox" name="enabled" defaultChecked={config.enabled} />
          Bật thu thập tự động VMA Đồng Nai
        </label>

        <div className="cron-fields">
          <label>
            Chu kỳ (ngày)
            <input
              type="number"
              name="intervalDays"
              min={1}
              max={4}
              defaultValue={config.intervalDays}
              required
            />
            <small>Mặc định mỗi ngày. Tối đa 4 ngày để không bỏ sót cửa sổ dữ liệu.</small>
          </label>
          <label>
            Giờ chạy · Việt Nam
            <input type="text" value="08:00 và 14:00 — 2 lần/ngày" readOnly />
            <small>Chạy 2 khung giờ 08:00 và 14:00 (UTC 01:00 &amp; 07:00 trên Vercel).</small>
          </label>
        </div>

        <label>
          URL nguồn VMA Đồng Nai
          <input type="url" name="sourceUrl" defaultValue={config.sourceUrl} required />
          <small>
            Hỗ trợ IP chính thức http://123.25.204.166 hoặc tên miền *.cangvuhanghaidongnai.gov.vn.
          </small>
        </label>

        <div className="cron-submit">
          <Button type="submit" disabled={pending} aria-busy={pending}>
            {pending ? (
              <>
                <Spinner aria-hidden="true" role={undefined} aria-label={undefined} />
                Đang lưu…
              </>
            ) : (
              'Lưu cấu hình Đồng Nai / PDN'
            )}
          </Button>
          {state.message && <p role={state.ok ? 'status' : 'alert'}>{state.message}</p>}
        </div>
      </form>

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
                Đồng bộ ngay (4 ngày gần nhất)
              </>
            )}
          </Button>
          {syncState.message && (
            <p role={syncState.ok ? 'status' : 'alert'}>{syncState.message}</p>
          )}
        </div>
      </form>

      <div className="cron-summary">
        <div>
          <span>Thu thập tự động</span>
          <strong>{config.enabled ? 'Đã bật' : 'Tạm dừng'}</strong>
        </div>
        <div>
          <span>Lịch tiếp theo</span>
          <strong>{config.enabled ? formatTime(config.nextRunAt) : '—'}</strong>
        </div>
        <div>
          <span>Lần cron gần nhất</span>
          <strong>
            {lastRunAt ? <time dateTime={lastRunAt}>{formatTime(lastRunAt)}</time> : 'Chưa chạy cron'}
          </strong>
        </div>
      </div>
    </section>
  );
}
