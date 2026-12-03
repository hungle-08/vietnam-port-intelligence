'use client';

import { useId, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import './php-contribution-chart.css';
import type { Locale } from '@/lib/i18n';
import type { PdnClusterMonth } from '@/lib/pdn/monthly';
import {
  PDN_PRIMARY_COLOR,
  PDN_SECONDARY_COLOR,
  type PdnGoDauTerminal,
} from '@/lib/pdn/presentation';

export function PdnClusterChart({
  locale,
  year,
  months,
  focusZone,
  loadError = false,
}: {
  locale: Locale;
  year: number;
  months: PdnClusterMonth[];
  focusZone?: PdnGoDauTerminal;
  loadError?: boolean;
}) {
  const vi = locale === 'vi';
  const id = useId();
  const [metric, setMetric] = useState<'dwt' | 'calls'>('dwt');
  const [activeMonth, setActiveMonth] = useState<number | null>(null);

  const fmt = (n: number | null) =>
    n === null
      ? '—'
      : new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', { maximumFractionDigits: 1 }).format(n);

  const compact = (n: number) =>
    new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(n);

  const axisFmt = new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', { maximumFractionDigits: 2 });

  const getValues = (m: PdnClusterMonth) => {
    if (focusZone === 'PDN_GO_DAU_B') {
      const val = metric === 'dwt' ? m.goDauB.dwt : m.daysAvailable > 0 ? m.goDauB.calls : null;
      return { total: val, partB: val, partA: 0 };
    }
    if (focusZone === 'PDN_GO_DAU_A') {
      const val = metric === 'dwt' ? m.goDauA.dwt : m.daysAvailable > 0 ? m.goDauA.calls : null;
      return { total: val, partB: 0, partA: val };
    }
    if (metric === 'calls') {
      return {
        total: m.daysAvailable > 0 ? m.totalCalls : null,
        partB: m.daysAvailable > 0 ? m.goDauB.calls : null,
        partA: m.daysAvailable > 0 ? m.goDauA.calls : null,
      };
    }
    return {
      total: m.totalDwt,
      partB: m.goDauB.dwt,
      partA: m.goDauA.dwt,
    };
  };

  const maxRaw = Math.max(
    1,
    ...months.map(m => {
      const v = getValues(m).total;
      return v !== null && v > 0 ? v : 0;
    }),
  );
  const step = 10 ** Math.floor(Math.log10(maxRaw));
  const top =
    metric === 'calls'
      ? Math.max(4, Math.ceil(maxRaw / Math.max(1, step / 10) / 4) * 4 * Math.max(1, step / 10))
      : Math.ceil(maxRaw / step) * step;
  const millions = metric === 'dwt' && top >= 1_000_000;

  const left = 76;
  const base = 296;
  const plotH = 232;
  const colW = 74;
  const barW = 42;
  const width = left + colW * 12 + 16;
  const height = 342;

  const selected =
    months.find(m => m.month === activeMonth) ??
    [...months].reverse().find(m => m.daysAvailable > 0) ??
    null;

  const heading =
    focusZone === 'PDN_GO_DAU_B'
      ? vi
        ? `Kế hoạch tàu theo tháng — Gò Dầu B (${year})`
        : `Monthly planned volume — Go Dau B (${year})`
      : focusZone === 'PDN_GO_DAU_A'
        ? vi
          ? `Kế hoạch tàu theo tháng — Gò Dầu A (${year})`
          : `Monthly planned volume — Go Dau A (${year})`
        : vi
          ? `Tổng hợp Gò Dầu B & Gò Dầu A theo tháng (${year})`
          : `Monthly Go Dau B & Go Dau A stacked volume (${year})`;

  return (
    <section className="php-contribution" aria-labelledby={`${id}-title`}>
      <div className="php-contribution-heading">
        <div>
          <h3 id={`${id}-title`}>{heading}</h3>
          <p>
            {focusZone === 'PDN_GO_DAU_B'
              ? 'BC187 · Gò Dầu B · Sông Thị Vải'
              : focusZone === 'PDN_GO_DAU_A'
                ? 'BC186 · Gò Dầu A · Sông Thị Vải'
                : vi
                  ? 'Cụm nước sâu Gò Dầu (BC187 + BC186 · Sông Thị Vải)'
                  : 'Go Dau deep-water cluster (BC187 + BC186 · Thi Vai River)'}{' '}
            · {year}
          </p>
        </div>
        <div
          className="php-chart-switch"
          role="group"
          aria-label={vi ? 'Chỉ số biểu đồ' : 'Chart metric'}
        >
          <button
            type="button"
            aria-pressed={metric === 'dwt'}
            onClick={() => {
              setMetric('dwt');
              setActiveMonth(null);
            }}
          >
            DWT
          </button>
          <button
            type="button"
            aria-pressed={metric === 'calls'}
            onClick={() => {
              setMetric('calls');
              setActiveMonth(null);
            }}
          >
            {vi ? 'Lượt tàu' : 'Calls'}
          </button>
        </div>
      </div>

      {!focusZone && (
        <ul className="php-chart-legend" aria-label={vi ? 'Chú thích khu bến' : 'Zone legend'}>
          <li>
            <span className="php-chart-swatch" style={{ background: PDN_PRIMARY_COLOR }} />
            <strong>{vi ? 'Gò Dầu B (BC187)' : 'Go Dau B (BC187)'}</strong>
          </li>
          <li>
            <span className="php-chart-swatch" style={{ background: PDN_SECONDARY_COLOR }} />
            <strong>{vi ? 'Gò Dầu A (BC186)' : 'Go Dau A (BC186)'}</strong>
          </li>
        </ul>
      )}

      {loadError ? (
        <div className="php-report-error" role="alert">
          <AlertTriangle size={16} />
          <span>
            {vi
              ? 'Không thể tải dữ liệu biểu đồ Cụm Gò Dầu.'
              : 'Could not load Go Dau cluster chart data.'}
          </span>
        </div>
      ) : (
        <div className="php-chart-area">
          <div className="php-chart-scroll">
            <svg
              className="php-stacked-chart"
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              aria-label={heading}
            >
              <text x={left - 12} y={36} textAnchor="end" className="php-chart-axis">
                {metric === 'dwt'
                  ? millions
                    ? vi
                      ? 'Triệu DWT'
                      : 'M DWT'
                    : 'DWT'
                  : vi
                    ? 'Lượt tàu'
                    : 'Calls'}
              </text>

              {Array.from({ length: 5 }, (_, i) => {
                const tickVal = (top * i) / 4;
                const y = base - (plotH * i) / 4;
                return (
                  <g key={i}>
                    <line x1={left} x2={width - 12} y1={y} y2={y} className="php-chart-grid" />
                    <text x={left - 12} y={y + 4} textAnchor="end" className="php-chart-axis">
                      {metric === 'calls'
                        ? fmt(Math.round(tickVal))
                        : axisFmt.format(millions ? tickVal / 1_000_000 : tickVal)}
                    </text>
                  </g>
                );
              })}

              {months.map((m, idx) => {
                const x = left + idx * colW + (colW - barW) / 2;
                const cx = x + barW / 2;
                const { total, partB } = getValues(m);
                const covered = m.daysAvailable > 0;
                const isSelected = selected?.month === m.month;
                const valB = partB !== null && partB > 0 ? partB : 0;
                const totalPos = total !== null && total > 0 ? total : 0;
                const totalH = totalPos > 0 ? Math.max(3, (totalPos / top) * plotH) : 0;
                const hB = totalPos > 0 ? (valB / totalPos) * totalH : 0;
                const hA = totalPos > 0 ? totalH - hB : 0;
                const barTopY = base - totalH;
                const monthLabel = vi ? `T${String(m.month).padStart(2, '0')}` : `M${String(m.month).padStart(2, '0')}`;
                const clipId = `${id}-bar-${idx}`;

                return (
                  <g
                    key={m.month}
                    className={`php-chart-month${isSelected ? ' is-active' : ''}`}
                    tabIndex={covered ? 0 : undefined}
                    role={covered ? 'button' : undefined}
                    aria-label={
                      covered
                        ? `${monthLabel}/${year}: ${
                            total === null
                              ? '—'
                              : `${fmt(total)} ${metric === 'dwt' ? 'DWT' : vi ? 'lượt' : 'calls'}`
                          }`
                        : undefined
                    }
                    onMouseEnter={() => covered && setActiveMonth(m.month)}
                    onFocus={() => covered && setActiveMonth(m.month)}
                    onBlur={() => setActiveMonth(null)}
                    onClick={() => covered && setActiveMonth(m.month)}
                    onKeyDown={e => {
                      if (!covered) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveMonth(m.month);
                      }
                    }}
                  >
                    <rect
                      x={left + idx * colW + 3}
                      y={42}
                      width={colW - 6}
                      height={plotH + 22}
                      rx={6}
                      className={m.status === 'collecting' ? 'php-chart-current' : 'php-chart-hit'}
                    />
                    {covered && totalPos > 0 ? (
                      <>
                        <defs>
                          <clipPath id={clipId}>
                            <rect x={x} y={barTopY} width={barW} height={totalH} rx={5} />
                          </clipPath>
                        </defs>
                        <g clipPath={`url(#${clipId})`}>
                          {hB > 0 && (
                            <rect
                              x={x}
                              y={base - hB}
                              width={barW}
                              height={hB}
                              fill={PDN_PRIMARY_COLOR}
                              opacity={isSelected ? 1 : 0.9}
                            />
                          )}
                          {hA > 0 && (
                            <rect
                              x={x}
                              y={barTopY}
                              width={barW}
                              height={hA}
                              fill={PDN_SECONDARY_COLOR}
                              opacity={isSelected ? 1 : 0.9}
                            />
                          )}
                        </g>
                        <text
                          x={cx}
                          y={Math.max(24, barTopY - 9)}
                          textAnchor="middle"
                          className="php-chart-bar-total"
                        >
                          {metric === 'dwt' ? compact(totalPos) : fmt(totalPos)}
                        </text>
                      </>
                    ) : covered ? (
                      <text x={cx} y={base - 10} textAnchor="middle" className="php-chart-axis">
                        {total === null ? '—' : '0'}
                      </text>
                    ) : null}
                    <text
                      x={cx}
                      y={326}
                      textAnchor="middle"
                      className={`php-chart-month-label${
                        m.status === 'collecting' ? ' is-current' : ''
                      }${m.status === 'future' ? ' is-future' : ''}`}
                    >
                      {monthLabel}
                      {m.status === 'collecting' ? '*' : ''}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {selected && (
            <div className="php-chart-detail" aria-live="polite">
              <strong>
                {vi ? `Tháng ${selected.month}/${year}` : `Month ${selected.month}/${year}`}
              </strong>
              <span>
                {focusZone === 'PDN_GO_DAU_B'
                  ? `${vi ? 'Gò Dầu B' : 'Go Dau B'}: ${fmt(selected.goDauB.dwt)} DWT · ${fmt(selected.goDauB.calls)} ${vi ? 'lượt' : 'calls'} · ${fmt(selected.goDauBTonnes)} ${vi ? 'tấn hàng' : 'tonnes'}`
                  : focusZone === 'PDN_GO_DAU_A'
                    ? `${vi ? 'Gò Dầu A' : 'Go Dau A'}: ${fmt(selected.goDauA.dwt)} DWT · ${fmt(selected.goDauA.calls)} ${vi ? 'lượt' : 'calls'} · ${fmt(selected.goDauATonnes)} ${vi ? 'tấn hàng' : 'tonnes'}`
                    : `${vi ? 'Tổng' : 'Total'}: ${fmt(selected.totalDwt)} DWT (${fmt(selected.totalCalls)} ${vi ? 'lượt' : 'calls'}) · ${vi ? 'Gò Dầu B' : 'Go Dau B'}: ${fmt(selected.goDauB.dwt)} · ${vi ? 'Gò Dầu A' : 'Go Dau A'}: ${fmt(selected.goDauA.dwt)} · ${fmt(selected.declaredTonnes)} ${vi ? 'tấn' : 't'}`}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
