import Image from 'next/image';
import {
  Anchor,
  ArrowUpRight,
  Building2,
  Container,
  Info,
  MapPin,
  ShieldAlert,
  Ship,
} from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import {
  VGR_PORT_PROFILE,
  VGR_VSC_SCOPE_CLARIFICATION,
} from '@/lib/vgr/profile';
import './terminal-detail.css';

const SPEC_ICONS = [Anchor, Ship, Container] as const;
const OWNER_COLORS = [
  'var(--vgr-owner-vsc, #0f766e)',
  'var(--vgr-owner-evergreen, #0b74c4)',
  'var(--vgr-owner-leadvisors, #b06210)',
  'var(--vgr-owner-other, #94a3b8)',
] as const;

export function VgrProfile({ locale }: { locale: Locale }) {
  const vi = locale === 'vi';
  const p = VGR_PORT_PROFILE;
  const formatPct = (value: number) =>
    `${new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', { maximumFractionDigits: 2 }).format(value)}%`;

  return (
    <div
      className="terminal-detail vgr-profile"
      style={{ '--terminal-color': p.color } as React.CSSProperties}
    >
      {/* 1. Core Seaport Profile & Key Specs */}
      <section className="terminal-profile vgr-profile-card" aria-labelledby="vgr-profile-title">
        <div className="terminal-profile-copy">
          <p className="eyebrow">{vi ? 'HỒ SƠ CẢNG & DOANH NGHIỆP' : 'PORT & OPERATOR PROFILE'}</p>
          <h2 id="vgr-profile-title">
            {p.title[locale]}
            <span className="terminal-ticker">
              {p.ticker} · {p.exchange}
            </span>
          </h2>
          <p className="terminal-role">{p.role[locale]}</p>
          <p className="terminal-description">{p.description[locale]}</p>

          <dl>
            <div>
              <dt>
                <MapPin size={15} />
                {vi ? 'Vị trí' : 'Location'}
              </dt>
              <dd>{p.location[locale]}</dd>
            </div>
            <div>
              <dt>
                <Building2 size={15} />
                {vi ? 'Đơn vị khai thác' : 'Operator'}
              </dt>
              <dd>{p.operator[locale]}</dd>
            </div>
          </dl>

          <div className="vgr-profile-links">
            <a className="terminal-source" href={p.website} target="_blank" rel="noreferrer">
              {vi ? 'Trang chủ Cảng Xanh VIP (vipgreenport.com.vn)' : 'Official VIP Greenport website'}
              <ArrowUpRight size={13} />
            </a>
            <a className="terminal-source" href={p.eportUrl} target="_blank" rel="noreferrer">
              {vi ? 'Cổng điện tử ePort' : 'VIP Greenport ePort'}
              <ArrowUpRight size={13} />
            </a>
          </div>

          <details className="php-scope-details vgr-profile-scope">
            <summary>{vi ? 'Phạm vi thống kê dữ liệu tàu' : 'Vessel data reporting scope'}</summary>
            <p>{p.scopeSummary[locale]}</p>
          </details>
        </div>

        <figure>
          <div className="terminal-photo">
            <Image
              src={p.photo}
              alt={
                vi
                  ? 'Toàn cảnh Cảng Xanh VIP (VGR) tại KKT Đình Vũ – Cát Hải, Hải Phòng'
                  : 'Aerial view of VIP Greenport (VGR), Hai Phong'
              }
              fill
              sizes="(min-width: 900px) 46vw, 100vw"
              style={{ objectFit: 'cover' }}
            />
          </div>
          <figcaption>
            <a href={p.website} target="_blank" rel="noreferrer">
              {vi ? 'Ảnh: Cảng Xanh VIP (VGR)' : 'Photo: VIP Greenport (VGR)'}
              <ArrowUpRight size={11} />
            </a>
            <span>
              {vi ? 'Ảnh tư liệu, không phải ảnh trực tiếp.' : 'Reference photo, not a live view.'}
            </span>
          </figcaption>
        </figure>

        <dl
          className="vgr-profile-key-specs"
          aria-label={vi ? 'Thông số chính Cảng Xanh VIP' : 'VIP Greenport key specifications'}
        >
          {p.keySpecs.map((spec, idx) => {
            const Icon = SPEC_ICONS[idx];
            return (
              <div className="vgr-key-spec" key={spec.label.en}>
                <dt>
                  <Icon size={15} />
                  {spec.label[locale]}
                </dt>
                <dd>{spec.value[locale]}</dd>
                <p>{spec.note[locale]}</p>
              </div>
            );
          })}
        </dl>
      </section>

      {/* 2. Verified Financial Disclosures (2025 Actual vs 2026 Plan) */}
      <section className="vgr-financials-section" aria-labelledby="vgr-financials-title">
        <div className="terminal-ownership-heading">
          <div>
            <p className="eyebrow">{vi ? 'KẾT QUẢ & KẾ HOẠCH KINH DOANH' : 'BUSINESS RESULTS & PLAN'}</p>
            <h3 id="vgr-financials-title">
              {vi ? 'Doanh thu & LNTT 2025 – Kế hoạch ĐHĐCĐ 2026' : '2025 Actual vs 2026 AGM Plan'}
            </h3>
          </div>
        </div>
        <div className="vgr-financials-grid">
          {p.financials.map(item => (
            <div className="vgr-financial-card" key={item.period.en}>
              <div className="vgr-financial-head">
                <span className="vgr-financial-period">{item.period[locale]}</span>
                <span className="vgr-financial-kind" data-kind={item.kind}>
                  {item.kind === 'actual'
                    ? vi
                      ? 'Thực hiện'
                      : 'Actual'
                    : vi
                      ? 'Kế hoạch ĐHĐCĐ'
                      : 'AGM Plan'}
                </span>
              </div>
              <span className="vgr-financial-rev-label">{vi ? 'Doanh thu' : 'Revenue'}</span>
              <strong>{item.revenue[locale]}</strong>
              <span className="vgr-financial-pbt">{item.pbt[locale]}</span>
              <p>{item.note[locale]}</p>
            </div>
          ))}
        </div>
        <p className="terminal-ownership-note">
          <Info size={14} />
          {p.financialNote[locale]}
        </p>
      </section>

      {/* 3. VSC Ecosystem Scope Separation */}
      <section className="vgr-scope-section" aria-labelledby="vgr-scope-title">
        <div className="terminal-ownership-heading">
          <div>
            <p className="eyebrow">
              {vi ? 'RANH GIỚI PHẠM VI VICONSHIP (VSC)' : 'VICONSHIP (VSC) SCOPE BOUNDARY'}
            </p>
            <h3 id="vgr-scope-title">{VGR_VSC_SCOPE_CLARIFICATION.title[locale]}</h3>
          </div>
        </div>
        <p className="terminal-ownership-note">
          <ShieldAlert size={14} />
          {VGR_VSC_SCOPE_CLARIFICATION.summary[locale]}
        </p>
        <div className="vgr-excluded-grid">
          {VGR_VSC_SCOPE_CLARIFICATION.excludedTerminals.map(term => (
            <div className="vgr-excluded-card" key={term.code}>
              <div className="vgr-excluded-head">
                <h4>{term.name[locale]}</h4>
                <span className="vgr-excluded-code">{term.code}</span>
              </div>
              <p>{term.note[locale]}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Shareholder Structure */}
      <section className="terminal-ownership" aria-labelledby="vgr-ownership-title">
        <div className="terminal-ownership-heading">
          <div>
            <p className="eyebrow">{vi ? 'SỞ HỮU & QUẢN TRỊ' : 'OWNERSHIP & GOVERNANCE'}</p>
            <h3 id="vgr-ownership-title">
              {vi ? 'Cơ cấu cổ đông chính (VGR)' : 'Major shareholders (VGR)'}
            </h3>
          </div>
          <span>
            {vi ? 'Hồ sơ tại' : 'As of'}{' '}
            {new Intl.DateTimeFormat(vi ? 'vi-VN' : 'en-GB', { timeZone: 'UTC' }).format(
              new Date(`${p.ownershipAsOf}T00:00:00Z`),
            )}
          </span>
        </div>

        <div className="terminal-owner-list vgr-owner-list">
          {p.owners.map((owner, idx) => (
            <div className="terminal-owner" key={owner.name.en}>
              <div>
                <i style={{ background: OWNER_COLORS[idx] ?? OWNER_COLORS[3] }} />
                <span>
                  {owner.name[locale]}{' '}
                  <small className="vgr-owner-role">· {owner.role[locale]}</small>
                </span>
                <strong>{formatPct(owner.percent)}</strong>
              </div>
              <div className="terminal-owner-track" aria-hidden="true">
                <span
                  style={{
                    width: `${owner.percent}%`,
                    background: OWNER_COLORS[idx] ?? OWNER_COLORS[3],
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        <p className="terminal-ownership-note">
          <Info size={14} />
          {p.ownershipNote[locale]}
        </p>

        <a className="terminal-source" href={p.website} target="_blank" rel="noreferrer">
          {vi ? 'Nguồn: Công bố thông tin Cảng Xanh VIP (VGR)' : 'Source: VIP Greenport (VGR) disclosures'}
          <ArrowUpRight size={12} />
        </a>
      </section>
    </div>
  );
}
