'use client';

import { useActionState } from 'react';
import { Clock, RefreshCw, Ship } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { triggerGmdSyncNow, updateGmdConfig } from '@/lib/gmd/actions';
import type { GmdJobConfig } from '@/lib/gmd/jobs';
import type { GmdAdminSummary } from '@/lib/gmd/queries';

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

export function GmdDataConfig({
  config,
  lastRunAt,
  summary,
}: {
  config: GmdJobConfig;
  lastRunAt: string | null;
  summary: GmdAdminSummary;
}) {
  const [state, action, pending] = useActionState(updateGmdConfig, { ok: false, message: '' });
  const [syncState, syncAction, syncing] = useActionState(triggerGmdSyncNow, {
    ok: false,
    message: '',
  });

  return (
    <section className="cron-panel" aria-labelledby="gmd-config-title">
      <div className="cron-title">
        <span className="brand-mark">
          <Ship size={22} />
        </span>
        <div>
          <p className="eyebrow">GMD · GEMADEPT</p>
          <h2 id="gmd-config-title">Kế hoạch tàu &amp; tổng DWT vào cảng</h2>
          <p>
            Thu thập tàu đến Cảng vụ TP.HCM – Vũng Tàu cho Gemalink &amp; cụm Cái Mép; kết hợp dữ
            liệu Nam Đình Vũ từ Cảng vụ Hải Phòng.
          </p>
        </div>
      </div>

      <div className="cron-schedule-note">
        <Clock size={17} />
        <p>
          Mỗi lượt đồng bộ lấy bảng Tàu đến (Table #4) từ Cảng vụ TP.HCM – Vũng Tàu cho ngày hiện
          tại và 3 ngày trước, lưu cả Gemalink lẫn cụm Cái Mép – Thị Vải (CMIT, TCIT, TCTT, SSIT).
          Cảng Nam Đình Vũ tự động dùng chung dữ liệu từ cron Cảng vụ Hải Phòng.
        </p>
      </div>

      <div className="cron-summary">
        <div>
          <span>Ngày có dữ liệu Gemalink</span>
          <strong>{summary.gemalink.daysWithData} ngày</strong>
        </div>
        <div>
          <span>Khoảng dữ liệu Gemalink</span>
          <strong>
            {summary.gemalink.firstDay ?? '—'} → {summary.gemalink.lastDay ?? '—'}
          </strong>
        </div>
        <div>
          <span>Lượt đồng bộ lỗi</span>
          <strong>{summary.gemalink.failedRuns} lượt</strong>
        </div>
      </div>

      <div className="php-site-list">
        <div>
          <strong>Cảng Quốc tế Gemalink (65,13% GMD)</strong>
          <span>
            {formatNum(summary.gemalink.gemalinkArrivals)} lượt ·{' '}
            {summary.gemalink.gemalinkDwt === null
              ? 'Chưa có DWT'
              : `${formatNum(summary.gemalink.gemalinkDwt)} DWT`}{' '}
            · {formatNum(summary.gemalink.regionalArrivals)} lượt toàn vùng TP.HCM/VT
          </span>
        </div>
        <div>
          <strong>Cảng Nam Đình Vũ (62% GMD · từ DB Hải Phòng)</strong>
          <span>
            {formatNum(summary.namDinhVu.arrivals)} lượt ·{' '}
            {summary.namDinhVu.dwt === null
              ? 'Chưa có DWT'
              : `${formatNum(summary.namDinhVu.dwt)} DWT`}{' '}
            · {summary.namDinhVu.firstDay ?? '—'} → {summary.namDinhVu.lastDay ?? '—'}
          </span>
        </div>
      </div>

      <form action={action} className="cron-form">
        <input type="hidden" name="revision" value={config.revision} />
        <input type="hidden" name="runHour" value="8" />
        <label className="cron-switch">
          <input type="checkbox" name="enabled" defaultChecked={config.enabled} />
          Bật thu thập tự động (Gemalink · TP.HCM – Vũng Tàu)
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
              Giống lịch PHP &amp; CDN: chạy 2 khung giờ 08:00–08:59 và 14:00–14:59 giờ Việt Nam.
            </small>
          </label>
        </div>

        <label>
          URL nguồn Cảng vụ TP.HCM – Vũng Tàu
          <input type="url" name="sourceUrl" defaultValue={config.sourceUrl} required />
          <small>
            Nguồn chính thức: https://cangvuhanghaitphcm.gov.vn/index.aspx?page=shipschedule&amp;cat=3107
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
              'Lưu cấu hình GMD'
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
                  {formatTime(run.startedAt)} · {run.gemalinkStored}/{run.arrivalsStored} tàu
                  Gemalink · {run.daysSaved} ngày ({run.avgLatencyMs} ms)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
