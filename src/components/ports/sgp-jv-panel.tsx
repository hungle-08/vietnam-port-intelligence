'use client';

import { useId, useState } from 'react';
import { ArrowUpRight, Handshake, Info, Sparkles } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { Locale } from '@/lib/i18n';
import type { SgpJvMonth } from '@/lib/sgp/monthly';
import { sgpMessages } from '@/lib/sgp/messages';
import { SGP_JV_SITES, SGP_PUBLIC_SOURCE } from '@/lib/sgp/presentation';
import './php-contribution-chart.css';
import './lach-huyen-chart.css';

export function SgpJvPanel({
  locale,
  year,
  months,
}: {
  locale: Locale;
  year: number;
  months: SgpJvMonth[];
}) {
  const vi = locale === 'vi';
  const id = useId();
  const t = sgpMessages(locale);
  const [metric, setMetric] = useState<'dwt' | 'calls'>('dwt');

  const coveredMonths = months.filter(m => m.daysAvailable > 0);
  const defaultIdx = months.findLastIndex(m => m.daysAvailable > 0 && m.status !== 'collecting');
  const fallbackIdx = months.findLastIndex(m => m.daysAvailable > 0);
  const [selectedIdx, setSelectedIdx] = useState<number>(
    defaultIdx >= 0 ? defaultIdx : fallbackIdx >= 0 ? fallbackIdx : 10,
  );
  const active = months[selectedIdx] ?? coveredMonths.at(-1) ?? null;

  const formatNum = (value: number | null, maxDigits = 1) =>
    value === null
      ? '—'
      : new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', {
          maximumFractionDigits: maxDigits,
        }).format(value);
  const compactDwt = (value: number) =>
    new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', {
      notation: 'compact',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);

  // Full-year totals per JV
  const yearlyByJv = SGP_JV_SITES.map(jv => {
    let calls = 0;
    let dwt = 0;
    for (const m of coveredMonths) {
      const row = m.jvs.find(j => j.code === jv.code);
      calls += row?.calls ?? 0;
      dwt += row?.dwt ?? 0;
    }
    return { jv, calls, dwt };
  });

  const sortedActiveJvs = active
    ? SGP_JV_SITES.map(jv => {
        const stats = active.jvs.find(j => j.code === jv.code);
        return {
          jv,
          calls: stats?.calls ?? null,
          dwt: stats?.dwt ?? null,
          share: metric === 'dwt' ? (stats?.dwtShare ?? null) : (stats?.callShare ?? null),
        };
      }).sort((a, b) => (b.share ?? -1) - (a.share ?? -1))
    : [];

  const left = 64;
  const base = 274;
  const height = 210;
  const column = 72;
  const width = 42;

  const monthTotal = (m: SgpJvMonth): number => {
    let sum = 0;
    for (const jv of m.jvs) {
      sum += (metric === 'dwt' ? jv.dwt : jv.calls) ?? 0;
    }
    return sum;
  };
  const maxTotal = Math.max(1, ...months.map(monthTotal));
  const step = 10 ** Math.floor(Math.log10(maxTotal));
  const top =
    metric === 'calls'
      ? Math.max(4, Math.ceil(maxTotal / (step / 10) / 4) * 4 * (step / 10))
      : Math.ceil(maxTotal / step) * step;
  const millions = metric === 'dwt' && top >= 1_000_000;
  const axisFmt = new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', { maximumFractionDigits: 1 });

  return (
    <div className="sgp-jv-panel">
      <section className="lach-huyen sgp-jv-section" aria-labelledby={`${id}-title`}>
        <div className="lh-heading">
          <div>
            <p className="eyebrow">
              {vi ? 'CẢNG LIÊN DOANH & LIÊN KẾT · CÁI MÉP – THỊ VẢI' : 'JOINT VENTURES · CAI MEP – THI VAI'}
            </p>
            <h2 id={`${id}-title`}>
              {vi
                ? 'Danh mục 4 cảng liên doanh nước sâu của SGP'
                : 'SGP’s four Cai Mep – Thi Vai joint-venture ports'}
            </h2>
            <p>
              {vi
                ? 'Động lực lợi nhuận cốt lõi của Cảng Sài Gòn thông qua lãi công ty liên doanh liên kết (LDLK). Dữ liệu được tách riêng hoàn toàn khỏi Tổng quan hợp nhất 2 cảng trực tiếp.'
                : 'Core earnings driver for Saigon Port via equity-method JV income. Tracked completely separately from consolidated direct-terminal totals.'}
            </p>
          </div>
          <span className="lh-window">
            {year}
            <small>
              {vi
                ? `${coveredMonths.length} tháng có dữ liệu · Cảng vụ TP.HCM – Vũng Tàu`
                : `${coveredMonths.length} months covered · HCMC – Vung Tau Maritime Admin`}
            </small>
          </span>
        </div>

        <div className="sgp-jv-cards">
          {yearlyByJv.map(({ jv, calls, dwt }) => (
            <article
              key={jv.code}
              className="sgp-jv-card"
              style={{ '--jv-color': jv.color } as React.CSSProperties}
            >
              <div className="sgp-jv-card-head">
                <span className="sgp-jv-name">
                  <i />
                  <strong>{jv.name}</strong>
                </span>
                <span className="sgp-jv-equity">
                  <Handshake size={12} />
                  SGP {formatNum(jv.ownershipPercent, 2)}%
                </span>
              </div>
              <p className="sgp-jv-fullname">{vi ? jv.vi : jv.en}</p>
              <div className="sgp-jv-stats">
                <div>
                  <span>{vi ? `DWT năm ${year}` : `${year} DWT`}</span>
                  <strong>{dwt > 0 ? compactDwt(dwt) : '—'}</strong>
                </div>
                <div>
                  <span>{vi ? 'Lượt tàu' : 'Calls'}</span>
                  <strong>{formatNum(calls, 0)}</strong>
                </div>
              </div>
              <div className="sgp-jv-capacity">
                <span>{vi ? 'Công suất thiết kế' : 'Design capacity'}</span>
                <strong>{vi ? jv.capacityVi : jv.capacityEn}</strong>
              </div>
              <p className="sgp-jv-meta">
                {vi ? jv.partnerVi : jv.partnerEn} · {vi ? jv.cargoVi : jv.cargoEn}
              </p>
            </article>
          ))}
        </div>

        <div className="lh-chart-card">
          <div className="lh-toolbar">
            <div role="group" aria-label={vi ? 'Chỉ số biểu đồ liên doanh' : 'JV chart metric'}>
              {(['dwt', 'calls'] as const).map(m => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={metric === m}
                  onClick={() => setMetric(m)}
                >
                  {m === 'dwt' ? (vi ? 'Theo DWT' : 'By DWT') : vi ? 'Theo lượt tàu' : 'By arrivals'}
                </button>
              ))}
            </div>
            {coveredMonths.length > 0 && active && (
              <label className="cai-mep-month-picker">
                <span>{vi ? 'Tháng xem chi tiết:' : 'Selected month:'}</span>
                <select
                  aria-label={vi ? 'Chọn tháng xem cảng liên doanh SGP' : 'Select SGP JV month'}
                  value={active.month}
                  onChange={e => setSelectedIdx(Number(e.target.value) - 1)}
                >
                  {coveredMonths.map(m => (
                    <option key={m.month} value={m.month}>
                      {vi
                        ? `Tháng ${String(m.month).padStart(2, '0')}/${year}`
                        : `${String(m.month).padStart(2, '0')}/${year}`}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {coveredMonths.length === 0 ? (
            <p className="lh-empty">
              {vi
                ? 'Chưa có dữ liệu nhóm cảng liên doanh Cái Mép cho năm này.'
                : 'No Cai Mep JV data available for this year.'}
            </p>
          ) : (
            <>
              {active && (
                <div className="cai-mep-share-board">
                  <div className="cai-mep-board-head">
                    <strong>
                      {vi
                        ? `Quy mô 4 cảng liên doanh · Tháng ${String(active.month).padStart(2, '0')}/${year}`
                        : `4 JV Terminals · ${String(active.month).padStart(2, '0')}/${year}`}
                    </strong>
                    <span className="php-month-status" data-status={active.status}>
                      {active.status === 'collecting' && <span className="php-status-dot" />}
                      {t.status[active.status]} · {active.daysAvailable}/{active.daysExpected}{' '}
                      {vi ? 'ngày' : 'days'}
                    </span>
                  </div>

                  <div className="cai-mep-bars">
                    {sortedActiveJvs.map(({ jv, calls, dwt, share }) => (
                      <div key={jv.code} className="cai-mep-bar-row">
                        <div className="cai-mep-bar-meta">
                          <span className="cai-mep-bar-name">
                            <i style={{ background: jv.color }} />
                            <strong>{jv.name}</strong>
                            <em className="cai-mep-gmd-badge">
                              SGP {formatNum(jv.ownershipPercent, 2)}%
                            </em>
                          </span>
                          <span className="cai-mep-bar-values">
                            <strong>{share === null ? '—' : `${formatNum(share, 1)}%`}</strong>
                            <small>
                              {formatNum(dwt, 0)} DWT · {formatNum(calls, 0)}{' '}
                              {vi ? 'lượt' : 'calls'}
                            </small>
                          </span>
                        </div>
                        <div className="cai-mep-bar-track" aria-hidden="true">
                          <span
                            style={{
                              width: `${Math.max(0, Math.min(100, share ?? 0))}%`,
                              background: jv.color,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 12-month stacked volume chart across all 4 JVs */}
              <div className="php-chart-area cai-mep-trend-wrap">
                <div className="php-chart-scroll">
                  <svg
                    viewBox="0 0 960 322"
                    className="php-stacked-chart"
                    role="group"
                    aria-label={
                      vi
                        ? `Biểu đồ sản lượng kế hoạch 4 cảng liên doanh SGP năm ${year}`
                        : `Monthly planned volume across SGP’s 4 Cai Mep JVs ${year}`
                    }
                  >
                    <text x={left} y={24} className="php-chart-axis">
                      {metric === 'calls'
                        ? vi
                          ? 'Lượt tàu'
                          : 'Arrivals'
                        : millions
                          ? vi
                            ? 'Triệu DWT'
                            : 'Million DWT'
                          : 'DWT'}
                    </text>
                    {[0, 0.25, 0.5, 0.75, 1].map(tick => {
                      const y = base - tick * height;
                      const val = top * tick;
                      return (
                        <g key={tick}>
                          <line x1={left} x2={944} y1={y} y2={y} className="php-chart-grid" />
                          <text x={left - 10} y={y + 4} textAnchor="end" className="php-chart-axis">
                            {millions ? `${axisFmt.format(val / 1_000_000)}M` : axisFmt.format(val)}
                          </text>
                        </g>
                      );
                    })}

                    {months.map((m, idx) => {
                      const x = left + idx * column + (column - width) / 2;
                      const mTot = monthTotal(m);
                      let stacked = 0;
                      const isSelected = active?.month === m.month;
                      return (
                        <g
                          key={m.month}
                          className="php-chart-month"
                          style={{ cursor: m.daysAvailable > 0 ? 'pointer' : 'default' }}
                          onClick={() => {
                            if (m.daysAvailable > 0) setSelectedIdx(idx);
                          }}
                        >
                          <rect
                            x={left + idx * column + 2}
                            y={42}
                            width={column - 4}
                            height={height + 20}
                            rx={6}
                            className={isSelected ? 'php-chart-current' : 'php-chart-hit'}
                          />
                          {m.daysAvailable > 0 && mTot > 0 ? (
                            <>
                              <defs>
                                <clipPath id={`${id}-jv-${idx}`}>
                                  <rect
                                    x={x}
                                    y={base - (mTot / top) * height}
                                    width={width}
                                    height={(mTot / top) * height}
                                    rx={5}
                                  />
                                </clipPath>
                              </defs>
                              <g clipPath={`url(#${id}-jv-${idx})`}>
                                {SGP_JV_SITES.map(jv => {
                                  const row = m.jvs.find(j => j.code === jv.code);
                                  const val = (metric === 'dwt' ? row?.dwt : row?.calls) ?? 0;
                                  const h = (val / top) * height;
                                  stacked += h;
                                  return val > 0 ? (
                                    <rect
                                      key={jv.code}
                                      x={x}
                                      y={base - stacked}
                                      width={width}
                                      height={h}
                                      fill={jv.color}
                                    >
                                      <title>{`${jv.name}: ${formatNum(val, 0)}`}</title>
                                    </rect>
                                  ) : null;
                                })}
                              </g>
                            </>
                          ) : (
                            <text
                              x={x + width / 2}
                              y={base - 10}
                              textAnchor="middle"
                              className="php-chart-axis"
                            >
                              —
                            </text>
                          )}
                          <text
                            x={x + width / 2}
                            y={302}
                            textAnchor="middle"
                            className={`php-chart-month-label${isSelected ? ' is-current' : ''}${
                              m.status === 'future' ? ' is-future' : ''
                            }`}
                          >
                            {vi ? 'Tháng ' : 'M'}
                            {String(m.month).padStart(2, '0')}
                            {m.status === 'collecting' ? '*' : ''}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
            </>
          )}

          <div className="lh-definition">
            <Info size={15} />
            <p>
              {vi
                ? 'Số liệu hiển thị là 100% quy mô lượt tàu & DWT thực tế cập từng cảng liên doanh (chưa nhân tỷ lệ sở hữu của SGP). Các cảng liên doanh hạch toán theo phương pháp vốn chủ sở hữu (lãi LDLK), KHÔNG cộng vào Tổng quan 2 cảng trực tiếp.'
                : 'Figures reflect 100% terminal-level planned arrivals & DWT at each JV (unweighted by SGP equity). Equity-accounted JVs are intentionally excluded from consolidated direct-port totals.'}
            </p>
          </div>
        </div>

        {/* 12-month detailed matrix across all 4 JVs */}
        {coveredMonths.length > 0 && (
          <div className="sgp-jv-table-wrap">
            <div className="php-table-heading">
              <h3>
                {vi
                  ? 'Bảng chi tiết theo tháng · 4 cảng liên doanh (DWT / lượt)'
                  : 'Monthly breakdown · 4 Cai Mep JVs (DWT / calls)'}
              </h3>
              <span>
                {year} · {coveredMonths.length} {vi ? 'tháng' : 'months'}
              </span>
            </div>
            <div className="php-monthly-table">
              <Table
                aria-label={
                  vi ? `Bảng 4 cảng liên doanh Cái Mép ${year}` : `4 Cai Mep JVs table ${year}`
                }
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>{t.month}</TableHead>
                    {SGP_JV_SITES.map(jv => (
                      <TableHead key={jv.code} className="text-right">
                        {jv.name} ({formatNum(jv.ownershipPercent, 2)}%)
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {months
                    .filter(m => m.daysAvailable > 0)
                    .map(m => (
                      <TableRow
                        key={m.month}
                        className={m.status === 'collecting' ? 'php-current-row' : ''}
                      >
                        <TableCell className="font-medium">
                          {vi
                            ? `Tháng ${String(m.month).padStart(2, '0')}`
                            : `${String(m.month).padStart(2, '0')}/${year}`}
                        </TableCell>
                        {SGP_JV_SITES.map(jv => {
                          const row = m.jvs.find(j => j.code === jv.code);
                          return (
                            <TableCell key={jv.code} className="text-right font-mono tabular-nums">
                              {row?.dwt ? compactDwt(row.dwt) : '—'}
                              <small style={{ display: 'block', opacity: 0.7 }}>
                                {formatNum(row?.calls ?? 0, 0)} {vi ? 'lượt' : 'calls'}
                              </small>
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        <div className="sgp-future-note">
          <Sparkles size={15} />
          <p>
            {vi
              ? 'Dự án chiến lược dài hạn: SGP tham gia đề xuất góp vốn dự kiến 15% cùng VIMC và MSC/TIL tại Siêu cảng trung chuyển quốc tế Cần Giờ (chưa đi vào khai thác, sẽ bổ sung khi vận hành).'
              : 'Long-term pipeline: SGP has proposed a 15% stake alongside VIMC and MSC/TIL in the Can Gio International Transshipment Port (pre-operational; will be tracked upon launch).'}
          </p>
        </div>

        <div className="lh-footer">
          <p>
            {vi
              ? 'Bấm trực tiếp vào cột tháng trên biểu đồ hoặc chọn tháng ở góc phải để đối chiếu 4 cảng liên doanh.'
              : 'Click any month column or use the selector above to inspect monthly JV activity.'}
          </p>
          <a href={SGP_PUBLIC_SOURCE} target="_blank" rel="noreferrer">
            {vi ? 'Nguồn: Cảng vụ TP.HCM – Vũng Tàu' : 'Source: HCMC – Vung Tau Maritime Admin'}
            <ArrowUpRight size={12} />
          </a>
        </div>
      </section>
    </div>
  );
}
