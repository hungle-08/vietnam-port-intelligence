import { ArrowUpRight, Info, MapPin, ShieldCheck } from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import { PDN_PORT_PROFILE } from '@/lib/pdn/profile';

const OWNER_COLORS = [
  'var(--port-chua-ve)',
  'var(--port-dinh-vu)',
  'var(--port-tan-vu)',
  'var(--port-htit)',
];

export function PdnProfile({ locale }: { locale: Locale }) {
  const vi = locale === 'vi';
  const p = PDN_PORT_PROFILE;
  const fmtPct = (v: number) =>
    `${new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', { maximumFractionDigits: 2 }).format(v)}%`;

  return (
    <div className="pdn-profile-stack">
      {/* 1. Port specs & revenue split */}
      <section className="pdn-profile-grid" aria-labelledby="pdn-profile-title">
        <div className="terminal-ownership-heading">
          <div>
            <p className="eyebrow">{vi ? 'HỒ SƠ DOANH NGHIỆP CẢNG' : 'PORT OPERATOR PROFILE'}</p>
            <h3 id="pdn-profile-title">{p.name[locale]}</h3>
          </div>
          <div className="terminal-profile-links">
            <a href={p.website} target="_blank" rel="noreferrer" className="terminal-ext-link">
              {vi ? 'Website Cảng Đồng Nai' : 'Dong Nai Port website'}
              <ArrowUpRight size={13} />
            </a>
          </div>
        </div>

        <p className="terminal-profile-location">
          <MapPin size={14} />
          {p.location[locale]}
        </p>
        <p className="terminal-profile-summary">{p.summary[locale]}</p>

        <dl className="pdn-specs-grid">
          {p.keySpecs.map(spec => (
            <div className="pdn-spec-card" key={spec.label.en}>
              <dt>{spec.label[locale]}</dt>
              <dd>
                <strong>{spec.value[locale]}</strong>
                <span>{spec.note[locale]}</span>
              </dd>
            </div>
          ))}
        </dl>

        <div className="pdn-revenue-split">
          <div className="pdn-revenue-split-bar" aria-hidden="true">
            <div
              className="pdn-revenue-split-bulk"
              style={{ width: `${p.revenueSplit.generalBulkPercent}%` }}
            />
            <div
              className="pdn-revenue-split-container"
              style={{ width: `${p.revenueSplit.containerPercent}%` }}
            />
          </div>
          <div className="pdn-revenue-split-legend">
            <div className="pdn-revenue-split-item">
              <span className="pdn-revenue-dot is-bulk" />
              <span>
                <strong>{p.revenueSplit.generalBulkPercent}%</strong> —{' '}
                {p.revenueSplit.generalBulkNote[locale]}
              </span>
            </div>
            <div className="pdn-revenue-split-item">
              <span className="pdn-revenue-dot is-container" />
              <span>
                <strong>{p.revenueSplit.containerPercent}%</strong> —{' '}
                {p.revenueSplit.containerNote[locale]}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Financials & B6 / Long Thanh Catalyst */}
      <section className="pdn-profile-grid" aria-labelledby="pdn-financials-title">
        <div className="terminal-ownership-heading">
          <div>
            <p className="eyebrow">{vi ? 'KẾT QUẢ KINH DOANH & XÚC TÁC' : 'FINANCIALS & CATALYSTS'}</p>
            <h3 id="pdn-financials-title">
              {vi ? 'Kết quả kinh doanh 2025 – 9T/2026' : '2025 – 9M 2026 Performance'}
            </h3>
          </div>
        </div>
        <div className="pdn-financials-grid">
          {p.financials.map(item => (
            <div className="pdn-financial-card" key={item.period.en}>
              <div className="pdn-financial-head">
                <span className="pdn-financial-period">{item.period[locale]}</span>
                <span className="pdn-financial-kind">{vi ? 'Thực hiện' : 'Actual'}</span>
              </div>
              <span className="pdn-financial-rev-label">
                {vi ? 'Doanh thu / Biên' : 'Revenue / Margin'}
              </span>
              <strong>{item.revenue[locale]}</strong>
              <span className="pdn-financial-profit">{item.profit[locale]}</span>
              <p>{item.note[locale]}</p>
            </div>
          ))}
        </div>
        <p className="terminal-ownership-note">
          <Info size={14} />
          {p.financialNote[locale]}
        </p>
      </section>

      {/* 3. Major Shareholders (uses shared terminal-ownership / terminal-owner-track primitives) */}
      <section className="terminal-ownership" aria-labelledby="pdn-owners-title">
        <div className="terminal-ownership-heading">
          <div>
            <p className="eyebrow">{vi ? 'CƠ CẤU CỔ ĐÔNG' : 'OWNERSHIP STRUCTURE'}</p>
            <h3 id="pdn-owners-title">
              {vi ? 'Cổ đông lớn của CTCP Cảng Đồng Nai (PDN)' : 'Major Shareholders of PDN'}
            </h3>
          </div>
          <span>{vi ? 'Sonadezi chi phối 51%' : 'Sonadezi 51% controlling stake'}</span>
        </div>

        <div className="terminal-owner-list pdn-owner-list">
          {p.shareholders.map((owner, idx) => (
            <div className="terminal-owner" key={owner.name.en}>
              <div>
                <i style={{ background: OWNER_COLORS[idx] ?? OWNER_COLORS[3] }} />
                <span>
                  {owner.name[locale]}{' '}
                  <small className="pdn-owner-role">· {owner.role[locale]}</small>
                </span>
                <strong>{fmtPct(owner.percent)}</strong>
              </div>
              <span className="terminal-owner-track" aria-hidden="true">
                <span
                  style={{
                    width: `${Math.min(100, owner.percent)}%`,
                    background: OWNER_COLORS[idx] ?? OWNER_COLORS[3],
                  }}
                />
              </span>
            </div>
          ))}
        </div>

        <p className="terminal-ownership-note">
          <ShieldCheck size={14} />
          {vi
            ? 'Tỷ lệ cổ đông cập nhật theo công bố thông tin năm 2026 trên HOSE.'
            : 'Shareholding percentages per 2026 HOSE public disclosures.'}
        </p>
      </section>
    </div>
  );
}
