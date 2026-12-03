'use client';

import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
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

  const maxVal = Math.max(
    1,
    ...months.map(m => {
      const v = getValues(m).total;
      return v !== null && v > 0 ? v : 0;
    }),
  );

  const width = 760;
  const height = 250;
  const padLeft = 18;
  const padRight = 18;
  const padTop = 32;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const colW = plotW / 12;
  const barW = Math.min(34, colW * 0.56);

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
    <section className="php-chart-card" aria-label={heading}>
      <div className="php-chart-head">
        <div>
          <p className="eyebrow">
            {focusZone === 'PDN_GO_DAU_B'
              ? 'BC187 · GÒ DẦU B'
              : focusZone === 'PDN_GO_DAU_A'
                ? 'BC186 · GÒ DẦU A'
                : vi
                  ? 'CỤM NƯỚC SÂU GÒ DẦU (SÔNG THỊ VẢI)'
                  : 'GO DAU DEEP-WATER CLUSTER (THI VAI RIVER)'}
          </p>
          <h2>{heading}</h2>
        </div>
        <div className="php-chart-controls">
          <div className="php-chart-toggle" role="group" aria-label={vi ? 'Chỉ số' : 'Metric'}>
            <button
              type="button"
              aria-pressed={metric === 'dwt'}
              onClick={() => setMetric('dwt')}
            >
              DWT
            </button>
            <button
              type="button"
              aria-pressed={metric === 'calls'}
              onClick={() => setMetric('calls')}
            >
              {vi ? 'Lượt tàu' : 'Calls'}
            </button>
          </div>
        </div>
      </div>

      {!focusZone && (
        <div className="pdn-chart-legend">
          <span>
            <i style={{ background: PDN_PRIMARY_COLOR }} />
            {vi ? 'Gò Dầu B (BC187)' : 'Go Dau B (BC187)'}
          </span>
          <span>
            <i style={{ background: PDN_SECONDARY_COLOR }} />
            {vi ? 'Gò Dầu A (BC186)' : 'Go Dau A (BC186)'}
          </span>
        </div>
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
        <>
          <div className="php-chart-svg-wrap">
            <svg
              className="php-chart-svg"
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              aria-label={heading}
            >
              {[0.25, 0.5, 0.75, 1].map(ratio => {
                const y = padTop + plotH * (1 - ratio);
                return (
                  <line
                    key={ratio}
                    x1={padLeft}
                    x2={width - padRight}
                    y1={y}
                    y2={y}
                    className="php-chart-grid"
                  />
                );
              })}

              {months.map((m, idx) => {
                const cx = padLeft + colW * idx + colW / 2;
                const x = cx - barW / 2;
                const { total, partB, partA } = getValues(m);
                const covered = m.daysAvailable > 0;
                const isSelected = selected?.month === m.month;
                const valB = partB !== null && partB > 0 ? partB : 0;
                const valA = partA !== null && partA > 0 ? partA : 0;
                const hB = total !== null && total > 0 ? (valB / maxVal) * plotH : 0;
                const hA = total !== null && total > 0 ? (valA / maxVal) * plotH : 0;
                const yB = padTop + plotH - hB;
                const yA = yB - hA;
                const topY = Math.min(yA, yB);
                const monthLabel = vi ? `T${m.month}` : `M${m.month}`;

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
                      x={padLeft + colW * idx}
                      y={padTop}
                      width={colW}
                      height={plotH}
                      fill="transparent"
                    />
                    {covered && total !== null && total > 0 ? (
                      <>
                        {hB > 0 && (
                          <rect
                            x={x}
                            y={yB}
                            width={barW}
                            height={Math.max(2, hB)}
                            rx={hA > 0 ? 0 : 5}
                            fill={PDN_PRIMARY_COLOR}
                            opacity={isSelected ? 1 : 0.88}
                          />
                        )}
                        {hA > 0 && (
                          <rect
                            x={x}
                            y={yA}
                            width={barW}
                            height={Math.max(2, hA)}
                            rx={5}
                            fill={PDN_SECONDARY_COLOR}
                            opacity={isSelected ? 1 : 0.88}
                          />
                        )}
                        <text
                          x={cx}
                          y={Math.max(14, topY - 7)}
                          textAnchor="middle"
                          className="php-chart-bar-total"
                        >
                          {metric === 'dwt' ? compact(total) : fmt(total)}
                        </text>
                      </>
                    ) : covered ? (
                      <text
                        x={cx}
                        y={padTop + plotH - 8}
                        textAnchor="middle"
                        className="php-chart-axis"
                      >
                        {total === null ? '—' : '0'}
                      </text>
                    ) : null}
                    <text x={cx} y={height - 10} textAnchor="middle" className="php-chart-axis">
                      {monthLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {selected && (
            <div className="php-chart-detail">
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
        </>
      )}
    </section>
  );
}
