'use client';

import { useActionState } from 'react';
import { Clock, RefreshCw, Ship } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { triggerCdnSyncNow, updateCdnConfig } from '@/lib/cdn/actions';
import type { CdnJobConfig } from '@/lib/cdn/jobs';
import type { CdnAdminSummary } from '@/lib/cdn/queries';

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

export function CdnDataConfig({
  config,
  lastRunAt,
  summary,
}: {
  config: CdnJobConfig;
  lastRunAt: string | null;
  summary: CdnAdminSummary;
}) {
  const [state, action, pending] = useActionState(updateCdnConfig, { ok: false, message: '' });
  const [syncState, syncAction, syncing] = useActionState(triggerCdnSyncNow, {
    ok: false,
    message: '',
  });

  return (
    <section className="cron-panel" aria-labelledby="cdn-config-title">
      <div className="cron-title">
        <span className="brand-mark">
          <Ship size={22} />
        </span>
        <div>
          <p className="eyebrow">CDN · CẢNG ĐÀ NẴNG</p>
          <h2 id="cdn-config-title">Kế hoạch tàu &amp; tổng DWT vào cảng</h2>
          <p>
            Thu thập kế hoạch tàu vùng Cảng vụ Đà Nẵng (VMA); báo cáo CDN lọc tàu cập Bến cảng Tiên
            Sa (BC78).
          </p>
        </div>
      </div>

      <div className="cron-schedule-note">
        <Clock size={17} />
        <p>
          Mỗi lượt đồng bộ lấy tàu cập cảng (noticeShipType = 1), lệnh chuyển cầu và danh sách hàng
          hóa từ Cảng vụ Hàng hải Đà Nẵng cho ngày hiện tại và 3 ngày trước. Hệ thống tự gán cả tàu
          cập thẳng BC78 lẫn tàu chuyển cầu từ khu neo/hoa tiêu vào Tiên Sa và không cộng trùng.
        </p>
      </div>

      <div className="cron-summary">
        <div>
          <span>Ngày có dữ liệu trong DB</span>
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
          <strong>Bến cảng Tiên Sa (BC78)</strong>
          <span>
            7 cầu thương mại (TS1A–TS5) · {formatNum(summary.totals.directArrivals)} cập thẳng ·{' '}
            {formatNum(summary.totals.shiftedArrivals)} qua khu neo
          </span>
        </div>
        <div>
          <strong>Dữ liệu VMA toàn vùng</strong>
          <span>
            {formatNum(summary.totals.regionalArrivals)} lượt đến ·{' '}
            {formatNum(summary.totals.shiftings)} chuyển cầu · {formatNum(summary.totals.cargos)}{' '}
            hàng hóa
          </span>
        </div>
      </div>

      <div className="cron-summary">
        <div>
          <span>Lượt cập Tiên Sa (CDN) · đã lưu</span>
          <strong>{formatNum(summary.totals.cdnArrivals)}</strong>
        </div>
        <div>
          <span>Tổng DWT đã biết · Tiên Sa</span>
          <strong>
            {summary.totals.dwt === null ? 'Chưa có dữ liệu' : formatNum(summary.totals.dwt)}
          </strong>
        </div>
        <div>
          <span>Lượt Tiên Sa thiếu DWT</span>
          <strong>{formatNum(summary.totals.missingDwt)}</strong>
        </div>
      </div>

      <form action={action} className="cron-form">
        <input type="hidden" name="revision" value={config.revision} />
        <input type="hidden" name="runHour" value="8" />
        <label className="cron-switch">
          <input type="checkbox" name="enabled" defaultChecked={config.enabled} />
          Bật thu thập tự động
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
            <small>
              Giống lịch PHP: chạy 2 khung giờ 08:00–08:59 và 14:00–14:59. Đổi giờ cần cập nhật lịch
              Vercel và deploy lại.
            </small>
          </label>
        </div>

        <label>
          URL nguồn VMA
          <input type="url" name="sourceUrl" defaultValue={config.sourceUrl} required />
          <small>
            Nguồn chính thức: http://tttb.cangvuhanghaidanang.gov.vn (mã cảng vụ 18, bến BC78).
          </small>
        </label>

        <p className="php-config-help">
          Mỗi lượt lấy kế hoạch ngày hiện tại và 3 ngày trước (tổng 4 ngày). Lượt 14:00 cập nhật lại
          tàu mới hoặc lệnh chuyển cầu từ khu neo vào Tiên Sa (upsert theo schedule_id, không cộng
          trùng).
        </p>

        <div className="cron-submit">
          <Button type="submit" disabled={pending} aria-busy={pending}>
            {pending ? (
              <>
                <Spinner aria-hidden="true" role={undefined} aria-label={undefined} />
                Đang lưu…
              </>
            ) : (
              'Lưu cấu hình CDN'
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

      {summary.recentRuns.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <p className="eyebrow" style={{ marginBottom: 8 }}>
            LỊCH SỬ ĐỒNG BỘ GẦN NHẤT
          </p>
          <div className="php-site-list">
            {summary.recentRuns.map(run => (
              <div key={run.id}>
                <strong>
                  {run.fromDate} → {run.toDate} ·{' '}
                  {run.status === 'success'
                    ? 'Thành công'
                    : run.status === 'failed'
                      ? 'Lỗi'
                      : 'Đang chạy'}
                </strong>
                <span>
                  {formatTime(run.startedAt)} · {run.cdnArrivalsStored}/{run.arrivalsStored} tàu
                  Tiên Sa · {run.httpRequests} req ({run.avgLatencyMs} ms)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
