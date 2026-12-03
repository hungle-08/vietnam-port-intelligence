'use client';

import { useId, useState } from 'react';
import { ArrowUpRight, Info } from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import type { DvpCorridorMonth } from '@/lib/dvp/monthly';
import {
  DINH_VU_CORRIDOR_PEERS,
  DVP_PUBLIC_SOURCE,
  type DinhVuPeerCode,
} from '@/lib/dvp/presentation';
import { dvpMessages } from '@/lib/dvp/messages';
import './lach-huyen-chart.css';
import './php-contribution-chart.css';
import './gmd-report.css';
import './dvp-report.css';

export function DinhVuCorridorChart({
  locale,
  year,
  months,
  highlightPeer,
  loadError = false,
}: {
  locale: Locale;
  year: number;
  months: DvpCorridorMonth[];
  highlightPeer: DinhVuPeerCode;
  loadError?: boolean;
}) {
  const vi = locale === 'vi';
  const id = useId();
  const t = dvpMessages(locale);
  const [metric, setMetric] = useState<'dwt' | 'calls'>('dwt');

  const highlighted =
    DINH_VU_CORRIDOR_PEERS.find(p => p.code === highlightPeer) ?? DINH_VU_CORRIDOR_PEERS[0];

  const coveredMonths = months.filter(m => m.daysAvailable > 0);
  const defaultIdx = months.findLastIndex(m => m.daysAvailable > 0 && m.status !== 'collecting');
  const fallbackIdx = months.findLastIndex(m => m.daysAvailable > 0);
  const [selectedIdx, setSelectedIdx] = useState<number>(
    defaultIdx >= 0 ? defaultIdx : fallbackIdx >= 0 ? fallbackIdx : 0,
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
    ? DINH_VU_CORRIDOR_PEERS.map(peer => {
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
    <section
      className="lach-huyen cai-mep-section dvp-corridor-section"
      aria-labelledby={`${id}-title`}
    >
      <div className="lh-heading">
        <div>
          <p className="eyebrow">
            {vi ? 'SO SÁNH CỤM BÁN ĐẢO ĐÌNH VŨ' : 'DINH VU CORRIDOR COMPARISON'}
          </p>
          <h2 id={`${id}-title`}>
            {vi
              ? 'Thị phần tàu vào 6 cảng container bán đảo Đình Vũ'
              : 'Dinh Vu peninsula 6-terminal inbound vessel shares'}
          </h2>
          <p>
            {vi
              ? `So sánh ${highlighted.name} (${highlighted.ticker}) với 5 cảng container lân cận cùng tuyến luồng bán đảo Đình Vũ theo DWT hoặc lượt tàu vào.`
              : `Compare ${highlighted.name} (${highlighted.ticker}) with five neighboring container terminals along the Dinh Vu peninsula corridor by planned inbound DWT or arrivals.`}
          </p>
        </div>
        <span className="lh-window">
          {year}
          <small>
            {vi
              ? `${coveredMonths.length} tháng có dữ liệu toàn vùng · Cảng vụ HH Hải Phòng`
              : `${coveredMonths.length} regional months covered · Hai Phong Maritime Admin`}
          </small>
        </span>
      </div>

      <div className="lh-port-key cai-mep-key">
        {DINH_VU_CORRIDOR_PEERS.map(p => {
          const isTarget = p.code === highlightPeer;
          return (
            <div key={p.code} style={{ '--lh-port': p.color } as React.CSSProperties}>
              <div>
                <i />
                <strong>{p.name}</strong>
                {isTarget && <span className="dvp-corridor-badge">{p.ticker}</span>}
              </div>
              <p>{vi ? p.vi : p.en}</p>
            </div>
          );
        })}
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
                aria-label={vi ? 'Chọn tháng so sánh cụm Đình Vũ' : 'Select Dinh Vu corridor month'}
                value={active.month}
                onChange={e => setSelectedIdx(Number(e.target.value) - 1)}
              >
                {months
                  .filter(m => m.daysAvailable > 0)
                  .map(m => (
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

        {loadError ? (
          <p className="lh-empty" role="alert">
            {vi
              ? 'Không thể tải dữ liệu so sánh cụm bán đảo Đình Vũ. Vui lòng thử lại sau.'
              : 'Could not load Dinh Vu corridor comparison data. Please try again later.'}
          </p>
        ) : coveredMonths.length === 0 ? (
          <p className="lh-empty">
            {vi
              ? 'Chưa có dữ liệu toàn vùng cụm bán đảo Đình Vũ cho năm này.'
              : 'No Dinh Vu corridor data available for this year.'}
          </p>
        ) : (
          <>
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
                  {sortedActivePeers.map(({ peer, calls, dwt, share }) => {
                    const isTarget = peer.code === highlightPeer;
                    return (
                      <div
                        key={peer.code}
                        className={`cai-mep-bar-row${isTarget ? ' is-highlighted is-dvp' : ''}`}
                      >
                        <div className="cai-mep-bar-meta">
                          <span className="cai-mep-bar-name">
                            <i style={{ background: peer.color }} />
                            <strong>{peer.name}</strong>
                            {isTarget && <em className="dvp-corridor-badge">{peer.ticker}</em>}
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
                    );
                  })}
                </div>
              </div>
            )}

            <div className="php-chart-area cai-mep-trend-wrap">
              <div className="php-chart-scroll">
                <svg
                  viewBox="0 0 960 318"
                  className="php-stacked-chart"
                  role="group"
                  aria-label={
                    vi
                      ? `Biểu đồ tỷ trọng 100% cụm bán đảo Đình Vũ năm ${year}`
                      : `Dinh Vu corridor 100% stacked share chart ${year}`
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
                    const monthLabel = vi
                      ? `Tháng ${String(m.month).padStart(2, '0')}/${year}`
                      : `${String(m.month).padStart(2, '0')}/${year}`;
                    const hasRenderableShare =
                      m.daysAvailable > 0 &&
                      m.peers.some(p => (metric === 'dwt' ? (p.dwtShare ?? 0) : (p.callShare ?? 0)) > 0);
                    return (
                      <g
                        key={m.month}
                        className="php-chart-month"
                        style={{ cursor: m.daysAvailable > 0 ? 'pointer' : 'default' }}
                        tabIndex={m.daysAvailable > 0 ? 0 : undefined}
                        role={m.daysAvailable > 0 ? 'button' : undefined}
                        aria-label={m.daysAvailable > 0 ? monthLabel : undefined}
                        onClick={() => {
                          if (m.daysAvailable > 0) setSelectedIdx(idx);
                        }}
                        onKeyDown={e => {
                          if (m.daysAvailable > 0 && (e.key === 'Enter' || e.key === ' ')) {
                            e.preventDefault();
                            setSelectedIdx(idx);
                          }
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
                        {hasRenderableShare ? (
                          <>
                            <defs>
                              <clipPath id={`${id}-dv-${idx}`}>
                                <rect x={x} y={base - height} width={width} height={height} rx={5} />
                              </clipPath>
                            </defs>
                            <g clipPath={`url(#${id}-dv-${idx})`}>
                              {DINH_VU_CORRIDOR_PEERS.map(peer => {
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
              ? 'Tỷ trọng = chỉ số từng cảng / tổng 6 cảng container cụm bán đảo Đình Vũ (Đình Vũ, Tân Vũ, Nam Đình Vũ, VIP Greenport, Nam Hải Đình Vũ, PTSC Đình Vũ). Chỉ tính các ngày có bản lưu kế hoạch toàn vùng Hải Phòng để bảo đảm cùng mẫu số; tháng có bất kỳ cảng nào thiếu DWT sẽ để trống tỷ trọng DWT (—).'
              : 'Share = terminal metric / combined total of six Dinh Vu peninsula container terminals (Dinh Vu, Tan Vu, Nam Dinh Vu, VIP Greenport, Nam Hai Dinh Vu, PTSC Dinh Vu). Only whole-region Hai Phong snapshots are included for a valid denominator; DWT share displays “—” whenever any peer lacks DWT.'}
          </p>
        </div>
      </div>

      <div className="lh-footer">
        <p>
          {vi
            ? 'Bấm trực tiếp vào cột tháng trên biểu đồ hoặc chọn trong danh sách để đối chiếu tỷ trọng từng tháng.'
            : 'Click any covered month column or use the selector above to inspect monthly shares.'}
        </p>
        <a href={DVP_PUBLIC_SOURCE} target="_blank" rel="noreferrer">
          {vi ? 'Nguồn: Cảng vụ Hàng hải Hải Phòng' : 'Source: Hai Phong Maritime Administration'}
          <ArrowUpRight size={12} />
        </a>
      </div>
    </section>
  );
}
