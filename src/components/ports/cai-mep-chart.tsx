'use client';

import { useId, useState } from 'react';
import { ArrowUpRight, Info } from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import type { CaiMepMonth } from '@/lib/gmd/monthly';
import { CAI_MEP_PEERS, GMD_HCM_PUBLIC_SOURCE } from '@/lib/gmd/presentation';
import { gmdMessages } from '@/lib/gmd/messages';
import './lach-huyen-chart.css';

export function CaiMepChart({
  locale,
  year,
  months,
}: {
  locale: Locale;
  year: number;
  months: CaiMepMonth[];
}) {
  const vi = locale === 'vi';
  const id = useId();
  const t = gmdMessages(locale);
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

  const left = 54;
  const base = 270;
  const height = 216;
  const column = 74;
  const width = 44;

  const sortedActivePeers = active
    ? CAI_MEP_PEERS.map(peer => {
        const stats = active.peers.find(p => p.code === peer.code);
        return {
          peer,
          calls: stats?.calls ?? null,
          dwt: stats?.dwt ?? null,
          share: metric === 'dwt' ? (stats?.dwtShare ?? null) : (stats?.callShare ?? null),
        };
      }).sort((a, b) => (b.share ?? -1) - (a.share ?? -1))
    : [];

  return (
    <section className="lach-huyen cai-mep-section" aria-labelledby={`${id}-title`}>
      <div className="lh-heading">
        <div>
          <p className="eyebrow">{vi ? 'SO SÁNH KHU VỰC' : 'REGIONAL COMPARISON'}</p>
          <h2 id={`${id}-title`}>
            {vi
              ? 'Thị phần tàu vào cụm Cái Mép – Thị Vải'
              : 'Cai Mep – Thi Vai inbound vessel shares'}
          </h2>
          <p>
            {vi
              ? 'So sánh Gemalink (GMD) với 4 cảng container nước sâu cùng cụm (CMIT, TCIT/TCCT, TCTT, SSIT) theo DWT hoặc lượt tàu vào.'
              : 'Compare Gemalink (GMD) with four deep-water container peers (CMIT, TCIT/TCCT, TCTT, SSIT) by planned inbound DWT or arrivals.'}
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

      <div className="lh-port-key cai-mep-key">
        {CAI_MEP_PEERS.map(p => (
          <div key={p.code} style={{ '--lh-port': p.color } as React.CSSProperties}>
            <div>
              <i />
              <strong>{p.name}</strong>
              {p.isGmd && <span className="cai-mep-gmd-badge">GMD</span>}
            </div>
            <p>{vi ? p.vi : p.en}</p>
          </div>
        ))}
      </div>

      <div className="lh-chart-card">
        <div className="lh-toolbar">
          <div role="group" aria-label={vi ? 'Cơ sở tính tỷ trọng' : 'Share basis'}>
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
                aria-label={vi ? 'Chọn tháng so sánh Cái Mép' : 'Select Cai Mep comparison month'}
                value={active.month}
                onChange={e => setSelectedIdx(Number(e.target.value) - 1)}
              >
                {months
                  .filter(m => m.daysAvailable > 0)
                  .map(m => (
                    <option key={m.month} value={m.month}>
                      {vi ? `Tháng ${String(m.month).padStart(2, '0')}/${year}` : `${String(m.month).padStart(2, '0')}/${year}`}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </div>

        {coveredMonths.length === 0 ? (
          <p className="lh-empty">
            {vi
              ? 'Chưa có dữ liệu cụm Cái Mép – Thị Vải cho năm này.'
              : 'No Cai Mep – Thi Vai data available for this year.'}
          </p>
        ) : (
          <>
            {/* Selected month horizontal market-share leaderboard (high clarity even with 1-2 months!) */}
            {active && (
              <div className="cai-mep-share-board">
                <div className="cai-mep-board-head">
                  <strong>
                    {vi
                      ? `Cơ cấu thị phần Tháng ${String(active.month).padStart(2, '0')}/${year}`
                      : `Market Share · ${String(active.month).padStart(2, '0')}/${year}`}
                  </strong>
                  <span className="php-month-status" data-status={active.status}>
                    {active.status === 'collecting' && <span className="php-status-dot" />}
                    {t.status[active.status]} · {active.daysAvailable}/{active.daysExpected}{' '}
                    {vi ? 'ngày' : 'days'}
                  </span>
                </div>

                <div className="cai-mep-bars">
                  {sortedActivePeers.map(({ peer, calls, dwt, share }) => (
                    <div
                      key={peer.code}
                      className={`cai-mep-bar-row${peer.isGmd ? ' is-gmd' : ''}`}
                    >
                      <div className="cai-mep-bar-meta">
                        <span className="cai-mep-bar-name">
                          <i style={{ background: peer.color }} />
                          <strong>{peer.name}</strong>
                          {peer.isGmd && <em className="cai-mep-gmd-badge">GMD</em>}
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
                            background: peer.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 12-month 100%-stacked trend columns */}
            <div className="php-chart-area cai-mep-trend-wrap">
              <div className="php-chart-scroll">
                <svg
                  viewBox="0 0 960 318"
                  className="php-stacked-chart"
                  role="group"
                  aria-label={
                    vi
                      ? `Biểu đồ tỷ trọng 100% cụm Cái Mép năm ${year}`
                      : `Cai Mep 100% stacked share chart ${year}`
                  }
                >
                  {[0, 25, 50, 75, 100].map(pct => {
                    const y = base - (pct / 100) * height;
                    return (
                      <g key={pct}>
                        <line x1={left} x2={944} y1={y} y2={y} className="php-chart-grid" />
                        <text x={left - 10} y={y + 4} textAnchor="end" className="php-chart-axis">
                          {pct}%
                        </text>
                      </g>
                    );
                  })}

                  {months.map((m, idx) => {
                    const x = left + idx * column + (column - width) / 2;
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
                          x={left + idx * column + 3}
                          y={44}
                          width={column - 6}
                          height={height + 16}
                          rx={6}
                          className={isSelected ? 'php-chart-current' : 'php-chart-hit'}
                        />
                        {m.daysAvailable > 0 ? (
                          <>
                            <defs>
                              <clipPath id={`${id}-cm-${idx}`}>
                                <rect x={x} y={base - height} width={width} height={height} rx={5} />
                              </clipPath>
                            </defs>
                            <g clipPath={`url(#${id}-cm-${idx})`}>
                              {CAI_MEP_PEERS.map(peer => {
                                const row = m.peers.find(p => p.code === peer.code);
                                const pct =
                                  metric === 'dwt' ? (row?.dwtShare ?? 0) : (row?.callShare ?? 0);
                                const h = (pct / 100) * height;
                                stacked += h;
                                return pct > 0 ? (
                                  <rect
                                    key={peer.code}
                                    x={x}
                                    y={base - stacked}
                                    width={width}
                                    height={h}
                                    fill={peer.color}
                                  >
                                    <title>{`${peer.name}: ${formatNum(pct, 1)}%`}</title>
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
                          y={298}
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
              ? 'Tỷ trọng = chỉ số cảng / tổng 5 cảng container nước sâu Cái Mép – Thị Vải (Gemalink, CMIT, TCIT/TCCT, TCTT, SSIT). Chỉ tính lượt tàu đến theo kế hoạch, không nhân tỷ lệ sở hữu; DWT là sức chở thiết kế của tàu, không phải sản lượng TEU thực tế.'
              : 'Share = terminal metric / combined total of five Cai Mep – Thi Vai deep-water container terminals (Gemalink, CMIT, TCIT/TCCT, TCTT, SSIT). Planned inbound arrivals only, without equity weighting; DWT is vessel capacity, not actual TEU.'}
          </p>
        </div>
      </div>

      <div className="lh-footer">
        <p>
          {vi
            ? 'Bấm trực tiếp vào cột tháng trên biểu đồ hoặc chọn trong danh sách để đối chiếu tỷ trọng từng tháng.'
            : 'Click any covered month column or use the selector above to inspect monthly shares.'}
        </p>
        <a href={GMD_HCM_PUBLIC_SOURCE} target="_blank" rel="noreferrer">
          {vi ? 'Nguồn: Cảng vụ TP.HCM – Vũng Tàu' : 'Source: HCMC – Vung Tau Maritime Admin'}
          <ArrowUpRight size={12} />
        </a>
      </div>
    </section>
  );
}
