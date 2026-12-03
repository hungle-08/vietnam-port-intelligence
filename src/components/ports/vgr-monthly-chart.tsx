'use client';

import { useId, useState } from 'react';
import './php-contribution-chart.css';
import type { Locale } from '@/lib/i18n';
import { vgrMessages } from '@/lib/vgr/messages';
import type { MonthlyMetric } from '@/lib/vgr/monthly';
import { VGR_COLOR } from '@/lib/vgr/presentation';

export function VgrMonthlyChart({
  locale,
  year,
  months,
}: {
  locale: Locale;
  year: number;
  months: MonthlyMetric[];
}) {
  const [metric, setMetric] = useState<'dwt' | 'calls'>('dwt');
  const [active, setActive] = useState<number | null>(null);
  const id = useId();
  const vi = locale === 'vi';
  const t = vgrMessages(locale);

  const number = (value: number | null) =>
    value === null
      ? '—'
      : new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', { maximumFractionDigits: 2 }).format(value);
  const valueOf = (m: MonthlyMetric) => (metric === 'dwt' ? (m.dwt ?? 0) : (m.calls ?? 0));
  const max = Math.max(1, ...months.map(valueOf));
  const step = 10 ** Math.floor(Math.log10(max));
  const top =
    metric === 'calls'
      ? Math.max(4, Math.ceil(max / Math.max(1, step / 10) / 4) * 4 * Math.max(1, step / 10))
      : Math.ceil(max / step) * step;
  const millions = metric === 'dwt' && top >= 1_000_000;
  const axis = new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', { maximumFractionDigits: 2 });
  const compactDwt = new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', {
    notation: 'compact',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const compactShort = new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', {
    notation: 'compact',
    maximumFractionDigits: 2,
  });
  const barLabel = (value: number) =>
    metric === 'dwt' && value >= 1_000_000 ? compactDwt.format(value) : compactShort.format(value);

  const left = 80;
  const base = 302;
  const height = 242;
  const column = 74;
  const width = 42;
  const current = active === null ? null : months[active];
  const hasData = months.some(m => m.daysAvailable > 0);

  return (
    <section className="php-contribution" aria-labelledby={`${id}-title`}>
      <div className="php-contribution-heading">
        <div>
          <h3 id={`${id}-title`}>
            {vi ? 'Biểu đồ hoạt động Cảng Xanh VIP theo tháng' : 'Monthly VIP Greenport activity'}
          </h3>
          <p>
            {vi
              ? 'Lượt tàu vào & tổng DWT theo kế hoạch · Điểm đến VIP GREEN PORT'
              : 'Planned inbound arrivals & DWT · Destination VIP GREEN PORT'}{' '}
            · {year}
          </p>
        </div>
        <div
          className="php-chart-switch"
          role="group"
          aria-label={vi ? 'Chỉ số biểu đồ' : 'Chart metric'}
        >
          {(['dwt', 'calls'] as const).map(value => (
            <button
              key={value}
              type="button"
              aria-pressed={metric === value}
              onClick={() => {
                setMetric(value);
                setActive(null);
              }}
            >
              {value === 'dwt' ? 'DWT' : vi ? 'Lượt tàu' : 'Arrivals'}
            </button>
          ))}
        </div>
      </div>

      {!hasData ? (
        <p className="php-chart-empty">
          {vi ? `Chưa có dữ liệu biểu đồ cho năm ${year}.` : `No chart data for ${year}.`}
        </p>
      ) : (
        <div className="php-chart-area">
          <div className="php-chart-scroll">
            <svg
              viewBox="0 0 980 342"
              className="php-stacked-chart"
              role="group"
              aria-label={
                vi
                  ? `Biểu đồ ${metric === 'dwt' ? 'DWT' : 'lượt tàu'} Cảng Xanh VIP năm ${year}`
                  : `VIP Greenport ${metric === 'dwt' ? 'DWT' : 'arrivals'} chart ${year}`
              }
            >
              <text x={left} y={24} className="php-chart-axis">
                {metric === 'dwt'
                  ? millions
                    ? vi
                      ? 'Triệu DWT'
                      : 'M DWT'
                    : 'DWT'
                  : vi
                    ? 'Lượt'
                    : 'Calls'}
              </text>
              {[0, 0.25, 0.5, 0.75, 1].map(frac => {
                const y = base - frac * height;
                const val = top * frac;
                return (
                  <g key={frac}>
                    <line x1={left} x2={966} y1={y} y2={y} className="php-chart-grid" />
                    <text x={left - 10} y={y + 4} textAnchor="end" className="php-chart-axis">
                      {millions ? axis.format(val / 1_000_000) : axis.format(val)}
                    </text>
                  </g>
                );
              })}

              {months.map((m, idx) => {
                const x = left + idx * column + (column - width) / 2;
                const val = valueOf(m);
                const h = m.daysAvailable > 0 && val > 0 ? Math.max(3, (val / top) * height) : 0;
                const isSelected = active === idx;
                const monthLabel = vi
                  ? `Tháng ${String(m.month).padStart(2, '0')}/${year}`
                  : `${String(m.month).padStart(2, '0')}/${year}`;
                const displayVal = metric === 'dwt' ? m.dwt : m.calls;
                return (
                  <g
                    key={m.month}
                    className="php-chart-month"
                    style={{ cursor: m.daysAvailable > 0 ? 'pointer' : 'default' }}
                    tabIndex={m.daysAvailable > 0 ? 0 : undefined}
                    role={m.daysAvailable > 0 ? 'button' : undefined}
                    aria-label={
                      m.daysAvailable > 0
                        ? `${monthLabel}: ${number(displayVal)} ${metric === 'dwt' ? 'DWT' : vi ? 'lượt tàu' : 'arrivals'}`
                        : undefined
                    }
                    onMouseEnter={() => {
                      if (m.daysAvailable > 0) setActive(idx);
                    }}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => {
                      if (m.daysAvailable > 0) setActive(idx);
                    }}
                    onBlur={() => setActive(null)}
                    onClick={() => {
                      if (m.daysAvailable > 0) setActive(idx);
                    }}
                    onKeyDown={e => {
                      if (m.daysAvailable > 0 && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        setActive(idx);
                      }
                    }}
                  >
                    <rect
                      x={left + idx * column + 3}
                      y={42}
                      width={column - 6}
                      height={height + 24}
                      rx={6}
                      className={isSelected ? 'php-chart-current' : 'php-chart-hit'}
                    />
                    {h > 0 ? (
                      <>
                        <rect
                          x={x}
                          y={base - h}
                          width={width}
                          height={h}
                          rx={5}
                          fill={VGR_COLOR}
                        >
                          <title>{`${monthLabel}: ${number(displayVal)}`}</title>
                        </rect>
                        <text
                          x={x + width / 2}
                          y={Math.max(46, base - h - 7)}
                          textAnchor="middle"
                          className="php-chart-bar-total"
                        >
                          {barLabel(val)}
                        </text>
                      </>
                    ) : (
                      <text
                        x={x + width / 2}
                        y={base - 10}
                        textAnchor="middle"
                        className="php-chart-axis"
                      >
                        {m.daysAvailable > 0 ? (displayVal === null ? '—' : '0') : '—'}
                      </text>
                    )}
                    <text
                      x={x + width / 2}
                      y={324}
                      textAnchor="middle"
                      className={`php-chart-month-label${isSelected ? ' is-current' : ''}${
                        m.status === 'future' ? ' is-future' : ''
                      }`}
                    >
                      {vi ? 'T' : 'M'}
                      {String(m.month).padStart(2, '0')}
                      {m.status === 'collecting' ? '*' : ''}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
          {current && (
            <div className="php-chart-detail" aria-live="polite">
              <strong>
                {vi
                  ? `Tháng ${String(current.month).padStart(2, '0')}/${year}`
                  : `${String(current.month).padStart(2, '0')}/${year}`}
              </strong>
              <span>
                {number(current.dwt)} DWT · {number(current.calls)} {vi ? 'lượt tàu' : 'arrivals'} ·{' '}
                {current.daysAvailable}/{current.daysExpected} {vi ? 'ngày' : 'days'} ·{' '}
                {t.status[current.status]}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
