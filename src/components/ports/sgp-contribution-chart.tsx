'use client';

import { useId, useState } from 'react';
import './php-contribution-chart.css';
import type { Locale } from '@/lib/i18n';
import { sgpMessages } from '@/lib/sgp/messages';
import type { SgpContributionMonth } from '@/lib/sgp/monthly';
import { SGP_DIRECT_SITES, type SgpDirectSiteId } from '@/lib/sgp/presentation';

export function SgpContributionChart({
  locale,
  year,
  months,
  singleSiteId,
}: {
  locale: Locale;
  year: number;
  months: SgpContributionMonth[];
  singleSiteId?: SgpDirectSiteId;
}) {
  const vi = locale === 'vi';
  const id = useId();
  const t = sgpMessages(locale);
  const [metric, setMetric] = useState<'dwt' | 'calls'>('dwt');
  const [active, setActive] = useState<number | null>(null);

  const visibleSites = singleSiteId
    ? SGP_DIRECT_SITES.filter(s => s.id === singleSiteId)
    : SGP_DIRECT_SITES;
  const heading = singleSiteId
    ? vi
      ? `Sản lượng kế hoạch theo tháng · ${visibleSites[0]?.vi}`
      : `Monthly planned volume · ${visibleSites[0]?.en}`
    : vi
      ? 'Đóng góp của 2 cảng cầu bến cứng SGP theo tháng'
      : 'Monthly contribution across SGP’s two hard-berth terminals';
  const subtitle = singleSiteId
    ? vi
      ? `${visibleSites[0]?.regionVi} · ${visibleSites[0]?.ownershipPercent}% sở hữu SGP`
      : `${visibleSites[0]?.regionEn} · ${visibleSites[0]?.ownershipPercent}% SGP ownership`
    : vi
      ? 'Cảng Tân Thuận (100%) & Sài Gòn – Hiệp Phước (90,54%) · Không tính bến phao'
      : 'Tan Thuan (100%) & Saigon – Hiep Phuoc (90.54%) · Hard berths only';

  const number = (value: number | null) =>
    value === null
      ? '—'
      : new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', { maximumFractionDigits: 2 }).format(value);

  const total = (month: SgpContributionMonth): number => {
    let sum = 0;
    for (const site of visibleSites) {
      sum += month.sites.find(s => s.id === site.id)?.[metric] ?? 0;
    }
    return sum;
  };

  const max = Math.max(1, ...months.map(total));
  const step = 10 ** Math.floor(Math.log10(max));
  const top =
    metric === 'calls'
      ? Math.max(4, Math.ceil(max / (step / 10) / 4) * 4 * (step / 10))
      : Math.ceil(max / step) * step;
  const millions = metric === 'dwt' && top >= 1_000_000;
  const thousands = metric === 'dwt' && !millions && top >= 10_000;
  const axis = new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', { maximumFractionDigits: 2 });
  const compactDwt = new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const barTotal = (value: number) =>
    metric === 'calls'
      ? axis.format(value)
      : value >= 1_000_000
        ? `${compactDwt.format(value / 1_000_000)}M`
        : value >= 1_000
          ? `${axis.format(Math.round(value / 1_000))}K`
          : axis.format(value);

  const axisTickLabel = (value: number) => {
    if (metric === 'calls') return axis.format(Math.round(value));
    if (millions) return `${axis.format(value / 1_000_000)}M`;
    if (thousands) return value === 0 ? '0' : `${axis.format(Math.round(value / 1_000))}K`;
    return axis.format(value);
  };

  const hasData = months.some(month => month.daysAvailable > 0);
  const left = 74;
  const base = 294;
  const height = 220;
  const column = 74;
  const width = 44;
  const current = active === null ? null : months[active];

  const monthLabel = (m: number) =>
    vi
      ? `Tháng ${String(m).padStart(2, '0')}/${year}`
      : new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
          new Date(Date.UTC(year, m - 1, 1)),
        );

  return (
    <section className="php-contribution" aria-labelledby={`${id}-title`}>
      <div className="php-contribution-heading">
        <div>
          <h3 id={`${id}-title`}>{heading}</h3>
          <p>{subtitle}</p>
        </div>
        <div className="php-chart-switch" role="group" aria-label={vi ? 'Chỉ số biểu đồ' : 'Chart metric'}>
          {(['dwt', 'calls'] as const).map(m => (
            <button
              key={m}
              type="button"
              aria-pressed={metric === m}
              onClick={() => {
                setMetric(m);
                setActive(null);
              }}
            >
              {m === 'dwt' ? 'DWT' : vi ? 'Lượt tàu' : 'Arrivals'}
            </button>
          ))}
        </div>
      </div>

      <ul className="php-chart-legend" aria-label={vi ? 'Chú giải cảng thành viên' : 'Terminal legend'}>
        {visibleSites.map(site => (
          <li key={site.id}>
            <span className="php-chart-swatch" style={{ background: site.color }} />
            <strong>{vi ? site.vi : site.en}</strong>
          </li>
        ))}
      </ul>

      {hasData ? (
        <div className="php-chart-area" onMouseLeave={() => setActive(null)}>
          <p className="php-chart-scroll-hint">
            {vi ? 'Vuốt ngang để xem đủ 12 tháng →' : 'Swipe to see all 12 months →'}
          </p>
          <div className="php-chart-scroll">
            <svg
              viewBox="0 0 980 356"
              className="php-stacked-chart"
              role="group"
              aria-label={`${heading} ${year}`}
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
                    : thousands
                      ? vi
                        ? 'Nghìn DWT'
                        : 'Thousand DWT'
                      : 'DWT'}
              </text>
              {[0, 0.25, 0.5, 0.75, 1].map(tick => {
                const y = base - tick * height;
                const value = top * tick;
                return (
                  <g key={tick}>
                    <line x1={left} x2={966} y1={y} y2={y} className="php-chart-grid" />
                    <text x={left - 12} y={y + 4} textAnchor="end" className="php-chart-axis">
                      {axisTickLabel(value)}
                    </text>
                  </g>
                );
              })}

              {months.map((month, index) => {
                const x = left + index * column + (column - width) / 2;
                const monthTotal = total(month);
                let stacked = 0;
                const label = `${monthLabel(month.month)} · ${t.status[month.status]} · ${
                  month.daysAvailable ? number(monthTotal) : '—'
                } ${metric === 'dwt' ? 'DWT' : t.calls}`;
                return (
                  <g
                    key={month.month}
                    className="php-chart-month"
                    tabIndex={0}
                    role="button"
                    aria-label={label}
                    onMouseEnter={() => setActive(index)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(index)}
                    onBlur={() => setActive(null)}
                    onClick={() => setActive(index)}
                  >
                    <title>{label}</title>
                    <rect
                      x={left + index * column + 3}
                      y={42}
                      width={column - 6}
                      height={height + 22}
                      rx={6}
                      className={
                        month.status === 'collecting' ? 'php-chart-current' : 'php-chart-hit'
                      }
                    />
                    {month.daysAvailable > 0 && monthTotal > 0 && (
                      <text
                        x={x + width / 2}
                        y={base - (monthTotal / top) * height - 10}
                        textAnchor="middle"
                        className="php-chart-bar-total"
                      >
                        {barTotal(monthTotal)}
                      </text>
                    )}
                    <defs>
                      <clipPath id={`${id}-sgp-${index}`}>
                        <rect
                          x={x}
                          y={base - (monthTotal / top) * height}
                          width={width}
                          height={(monthTotal / top) * height}
                          rx={5}
                        />
                      </clipPath>
                    </defs>
                    <g clipPath={`url(#${id}-sgp-${index})`}>
                      {visibleSites.map(site => {
                        const val = month.sites.find(s => s.id === site.id)?.[metric] ?? 0;
                        const h = (val / top) * height;
                        stacked += h;
                        return val > 0 ? (
                          <rect
                            key={site.id}
                            x={x}
                            y={base - stacked}
                            width={width}
                            height={h}
                            fill={site.color}
                          />
                        ) : null;
                      })}
                    </g>
                    {(!month.daysAvailable || monthTotal === 0) && (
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
                      y={324}
                      textAnchor="middle"
                      className={`php-chart-month-label${
                        month.status === 'collecting' ? ' is-current' : ''
                      }${month.status === 'future' ? ' is-future' : ''}`}
                    >
                      {vi ? 'Tháng ' : 'M'}
                      {String(month.month).padStart(2, '0')}
                      {month.status === 'collecting' ? '*' : ''}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {current && (
            <div className="php-chart-tooltip" role="status">
              <strong>
                {monthLabel(current.month)}
                <small>
                  {t.status[current.status]} · {current.daysAvailable}/{current.daysExpected}{' '}
                  {vi ? 'ngày' : 'days'}
                </small>
              </strong>
              {visibleSites.map(site => {
                const row = current.sites.find(s => s.id === site.id);
                const val = row?.[metric] ?? null;
                return (
                  <div key={site.id}>
                    <span>
                      <i style={{ background: site.color }} />
                      {vi ? site.vi : site.en}
                    </span>
                    <b>{current.daysAvailable ? number(val) : '—'}</b>
                  </div>
                );
              })}
              <div className="php-chart-tooltip-total">
                <span>{t.total}</span>
                <b>
                  {current.daysAvailable ? number(total(current)) : '—'}{' '}
                  {metric === 'dwt' ? 'DWT' : vi ? 'lượt' : 'calls'}
                </b>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="php-chart-empty" role="status">
          {t.empty} {year}
        </div>
      )}

      <p className="php-report-note">
        {vi
          ? '* Tháng đang thu thập dữ liệu. Di chuột hoặc bấm vào từng cột tháng để xem đóng góp chi tiết.'
          : '* Current month in progress. Hover or select any month column to inspect detailed contributions.'}
      </p>
    </section>
  );
}
