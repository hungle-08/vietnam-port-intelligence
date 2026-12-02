'use client';

import { useId, useState } from 'react';
import './php-contribution-chart.css';
import type { Locale } from '@/lib/i18n';
import type { GmdContributionMonth } from '@/lib/gmd/monthly';
import { gmdMessages } from '@/lib/gmd/messages';
import { GMD_SITES, type GmdSiteId } from '@/lib/gmd/presentation';

export function GmdContributionChart({
  locale,
  year,
  months,
  singleSiteId,
}: {
  locale: Locale;
  year: number;
  months: GmdContributionMonth[];
  singleSiteId?: GmdSiteId;
}) {
  const [metric, setMetric] = useState<'dwt' | 'calls'>('dwt');
  const [active, setActive] = useState<number | null>(null);
  const id = useId();
  const vi = locale === 'vi';
  const t = gmdMessages(locale);

  const visibleSites = singleSiteId
    ? GMD_SITES.filter(s => s.id === singleSiteId)
    : GMD_SITES;

  const title = singleSiteId
    ? vi
      ? `Hoạt động theo tháng · ${visibleSites[0].vi}`
      : `Monthly activity · ${visibleSites[0].en}`
    : vi
      ? 'Đóng góp của từng cảng thuộc GMD'
      : 'Contributions by GMD port';

  const subtitle = singleSiteId
    ? vi
      ? `${visibleSites[0].regionVi} · Lượt tàu vào theo kế hoạch`
      : `${visibleSites[0].regionEn} · Planned inbound arrivals`
    : vi
      ? 'Nam Đình Vũ & Gemalink · Lượt tàu vào theo kế hoạch'
      : 'Nam Dinh Vu & Gemalink · Planned inbound arrivals';

  const number = (value: number | null) =>
    value === null
      ? '—'
      : new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', { maximumFractionDigits: 2 }).format(value);
  const total = (month: GmdContributionMonth): number => {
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
  const barTotal = (value: number) =>
    metric === 'dwt' && value >= 1_000_000 ? compactDwt.format(value) : compactShort.format(value);

  const left = 80;
  const base = 302;
  const height = 242;
  const column = 74;
  const width = 44;
  const current = active === null ? null : months[active];
  const hasData = months.some(month => month.daysAvailable > 0);

  return (
    <section className="php-contribution" aria-labelledby={`${id}-title`}>
      <div className="php-contribution-heading">
        <div>
          <h3 id={`${id}-title`}>{title}</h3>
          <p>
            {subtitle} · {year}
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

      <ul className="php-chart-legend" aria-label={vi ? 'Chú thích cảng' : 'Port legend'}>
        {visibleSites.map(site => (
          <li key={site.id}>
            <span className="php-chart-swatch" style={{ background: site.color }} />
            <strong>{vi ? site.vi : site.en}</strong>
          </li>
        ))}
      </ul>

      {hasData ? (
        <div className="php-chart-area">
          <p className="php-chart-scroll-hint">
            {vi ? 'Vuốt ngang để xem đủ 12 tháng →' : 'Swipe to see all 12 months →'}
          </p>
          <div className="php-chart-scroll">
            <svg
              viewBox="0 0 980 360"
              className="php-stacked-chart"
              role="group"
              aria-label={`${title} ${year} · ${metric === 'dwt' ? 'DWT' : t.calls}`}
            >
              <text x={left} y={24} className="php-chart-axis">
                {metric === 'dwt'
                  ? millions
                    ? vi
                      ? 'Triệu DWT'
                      : 'Million DWT'
                    : 'DWT'
                  : vi
                    ? 'Lượt tàu'
                    : 'Arrivals'}
              </text>
              {Array.from({ length: 5 }, (_, i) => {
                const value = (top * i) / 4;
                const y = base - (height * i) / 4;
                return (
                  <g key={i}>
                    <line x1={left} x2={968} y1={y} y2={y} className="php-chart-grid" />
                    <text x={left - 12} y={y + 4} textAnchor="end" className="php-chart-axis">
                      {metric === 'calls'
                        ? number(Math.round(value))
                        : axis.format(millions ? value / 1_000_000 : value)}
                    </text>
                  </g>
                );
              })}
              {months.map((month, index) => {
                const x = left + index * column + (column - width) / 2;
                let stacked = 0;
                const monthTotal = total(month);
                const label = `${vi ? 'Tháng' : 'Month'} ${month.month} · ${t.status[month.status]} · ${
                  month.daysAvailable ? number(monthTotal) : '—'
                } ${metric === 'dwt' ? 'DWT' : t.calls}`;
                return (
                  <g
                    key={month.month}
                    tabIndex={0}
                    aria-label={label}
                    onMouseEnter={() => setActive(index)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(index)}
                    onBlur={() => setActive(null)}
                    className="php-chart-month"
                  >
                    <title>{label}</title>
                    <rect
                      x={left + index * column + 3}
                      y={40}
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
                      <clipPath id={`${id}-bar-${index}`}>
                        <rect
                          x={x}
                          y={base - (monthTotal / top) * height}
                          width={width}
                          height={(monthTotal / top) * height}
                          rx={5}
                        />
                      </clipPath>
                    </defs>
                    <g clipPath={`url(#${id}-bar-${index})`}>
                      {visibleSites.map(site => {
                        const value =
                          month.sites.find(row => row.id === site.id)?.[metric] ?? 0;
                        const h = (value / top) * height;
                        stacked += h;
                        return value > 0 ? (
                          <rect
                            key={site.id}
                            x={x}
                            y={base - stacked}
                            width={width}
                            height={h}
                            fill={site.color}
                          >
                            <title>{`${vi ? site.vi : site.en}: ${number(value)} ${
                              metric === 'dwt' ? 'DWT' : t.calls
                            }`}</title>
                          </rect>
                        ) : null;
                      })}
                    </g>
                    {(!month.daysAvailable || monthTotal === 0) && (
                      <text x={x + width / 2} y={base - 10} textAnchor="middle" className="php-chart-axis">
                        {month.daysAvailable ? '0' : '—'}
                      </text>
                    )}
                    <text
                      x={x + width / 2}
                      y={334}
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
                {vi ? 'Tháng' : 'Month'} {current.month} / {year}
                <small>
                  {t.status[current.status]} · {current.daysAvailable}/{current.daysExpected}{' '}
                  {vi ? 'ngày có dữ liệu' : 'days covered'}
                </small>
              </strong>
              {visibleSites.map(site => {
                const row = current.sites.find(item => item.id === site.id);
                const value = row?.[metric] ?? null;
                return (
                  <div key={site.id}>
                    <span>
                      <i style={{ background: site.color }} />
                      {vi ? site.vi : site.en}
                    </span>
                    <b>
                      {number(value)}
                      {metric === 'dwt' && row && row.missingDwt > 0 ? '*' : ''}
                    </b>
                  </div>
                );
              })}
              <div className="php-chart-tooltip-total">
                <span>{t.total}</span>
                <b>
                  {current.daysAvailable ? number(total(current)) : '—'}{' '}
                  {metric === 'dwt' ? 'DWT' : ''}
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
          ? 'Không điều chỉnh theo tỷ lệ sở hữu. Tháng hiện tại (*) đang tổng hợp; tháng thiếu dữ liệu chỉ hiển thị số liệu đã ghi nhận.'
          : 'No ownership weighting. The current month (*) is in progress; incomplete months show recorded data only.'}
      </p>
    </section>
  );
}
