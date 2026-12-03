import Image from 'next/image';
import {
  Anchor,
  ArrowUpRight,
  Building2,
  Container,
  Info,
  Layers,
  MapPin,
  Ship,
  Warehouse,
} from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import {
  DVP_ECOSYSTEM_ASSETS,
  DVP_ECOSYSTEM_NOTE,
  DVP_PORT_PROFILE,
} from '@/lib/dvp/profile';
import './terminal-detail.css';

const SPEC_ICONS = [Anchor, Ship, Container] as const;
const OWNER_COLORS = [
  'var(--dvp-owner-php, #0b74c4)',
  'var(--dvp-owner-agri, #0f766e)',
  'var(--dvp-owner-america, #b06210)',
  'var(--dvp-owner-other, #94a3b8)',
] as const;

export function DvpProfile({ locale }: { locale: Locale }) {
  const vi = locale === 'vi';
  const p = DVP_PORT_PROFILE;
  const formatPct = (value: number) =>
    `${new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', { maximumFractionDigits: 3 }).format(value)}%`;

  return (
    <div
      className="terminal-detail dvp-profile"
      style={{ '--terminal-color': p.color } as React.CSSProperties}
    >
      {/* 1. Core Seaport Profile & Key Specs */}
      <section className="terminal-profile dvp-profile-card" aria-labelledby="dvp-profile-title">
        <div className="terminal-profile-copy">
          <p className="eyebrow">{vi ? 'HỒ SƠ CẢNG & DOANH NGHIỆP' : 'PORT & OPERATOR PROFILE'}</p>
          <h2 id="dvp-profile-title">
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

          <div className="dvp-profile-links">
            <a className="terminal-source" href={p.website} target="_blank" rel="noreferrer">
              {vi ? 'Trang chủ Cảng Đình Vũ (dinhvuport.com.vn)' : 'Official Dinh Vu Port website'}
              <ArrowUpRight size={13} />
            </a>
            <a className="terminal-source" href={p.infraUrl} target="_blank" rel="noreferrer">
              {vi ? 'Hồ sơ cơ sở hạ tầng' : 'Infrastructure specifications'}
              <ArrowUpRight size={13} />
            </a>
          </div>

          <details className="php-scope-details dvp-profile-scope">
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
                  ? 'Toàn cảnh Cảng Đình Vũ (DVP) tại bán đảo Đình Vũ, Hải Phòng'
                  : 'Aerial view of Dinh Vu Port (DVP), Hai Phong'
              }
              fill
              sizes="(min-width: 900px) 46vw, 100vw"
              style={{ objectFit: 'cover' }}
            />
          </div>
          <figcaption>
            <a href={p.website} target="_blank" rel="noreferrer">
              {vi ? 'Ảnh: Cảng Đình Vũ (DVP)' : 'Photo: Dinh Vu Port (DVP)'}
              <ArrowUpRight size={11} />
            </a>
            <span>
              {vi ? 'Ảnh tư liệu, không phải ảnh trực tiếp.' : 'Reference photo, not a live view.'}
            </span>
          </figcaption>
        </figure>

        <dl
          className="dvp-profile-key-specs"
          aria-label={vi ? 'Thông số chính Cảng Đình Vũ' : 'Dinh Vu Port key specifications'}
        >
          {p.keySpecs.map((spec, idx) => {
            const Icon = SPEC_ICONS[idx];
            return (
              <div className="dvp-key-spec" key={spec.label.en}>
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

      {/* 2. Verified Throughput Disclosures */}
      <section className="dvp-outputs-section" aria-labelledby="dvp-outputs-title">
        <div className="terminal-ownership-heading">
          <div>
            <p className="eyebrow">{vi ? 'SẢN LƯỢNG CÔNG BỐ' : 'PUBLISHED THROUGHPUT'}</p>
            <h3 id="dvp-outputs-title">
              {vi ? 'Thực hiện 2025 & Kế hoạch ĐHĐCĐ 2026' : '2025 actual vs 2026 AGM target'}
            </h3>
          </div>
        </div>
        <div className="dvp-outputs-grid">
          {p.outputs.map(out => (
            <div className="dvp-output-card" key={out.period.en}>
              <span className="dvp-output-kind" data-kind={out.kind}>
                {out.kind === 'actual'
                  ? vi
                    ? 'Thực hiện'
                    : 'Actual'
                  : vi
                    ? 'Kế hoạch ĐHĐCĐ'
                    : 'AGM Target'}
              </span>
              <strong>{out.value[locale]}</strong>
              <span>{out.period[locale]}</span>
              <a className="terminal-source" href={out.sourceUrl} target="_blank" rel="noreferrer">
                {out.sourceLabel[locale]}
                <ArrowUpRight size={12} />
              </a>
            </div>
          ))}
        </div>
        <p className="terminal-ownership-note">
          <Info size={14} />
          {p.outputNote[locale]}
        </p>
      </section>

      {/* 3. Supporting Logistics Ecosystem (Non-seaport Depot & JV) */}
      <section className="dvp-ecosystem-section" aria-labelledby="dvp-ecosystem-title">
        <div className="terminal-ownership-heading">
          <div>
            <p className="eyebrow">
              {vi ? 'HỆ SINH THÁI HẬU CẢNG & LIÊN DOANH' : 'SUPPORTING DEPOT & JV ECOSYSTEM'}
            </p>
            <h3 id="dvp-ecosystem-title">
              {vi
                ? 'Hạ tầng hậu cần ngoài cầu tàu biển (Depot & SITC – Đình Vũ)'
                : 'Inland logistics facilities (Minh Phuong Depot & SITC – Dinh Vu)'}
            </h3>
          </div>
        </div>

        <div className="dvp-ecosystem-grid">
          {DVP_ECOSYSTEM_ASSETS.map(asset => (
            <article className="dvp-ecosystem-card" key={asset.id}>
              <div className="dvp-ecosystem-head">
                <h4>{asset.name[locale]}</h4>
                <span className="dvp-ecosystem-pct">DVP {formatPct(asset.ownershipPercent)}</span>
              </div>
              <div className="dvp-ecosystem-meta">
                <span>
                  <Warehouse size={13} />
                  {asset.relation[locale]}
                </span>
                <span>
                  <Layers size={13} />
                  {asset.scale[locale]}
                </span>
                <span>
                  <MapPin size={13} />
                  {asset.location[locale]}
                </span>
              </div>
              <p>{asset.description[locale]}</p>
              <a className="terminal-source" href={asset.sourceUrl} target="_blank" rel="noreferrer">
                {vi ? 'Thông tin đơn vị' : 'Facility source'}
                <ArrowUpRight size={12} />
              </a>
            </article>
          ))}
        </div>

        <p className="terminal-ownership-note">
          <Info size={14} />
          {DVP_ECOSYSTEM_NOTE[locale]}
        </p>
      </section>

      {/* 4. Shareholder Structure */}
      <section className="terminal-ownership" aria-labelledby="dvp-ownership-title">
        <div className="terminal-ownership-heading">
          <div>
            <p className="eyebrow">{vi ? 'SỞ HỮU & QUẢN TRỊ' : 'OWNERSHIP & GOVERNANCE'}</p>
            <h3 id="dvp-ownership-title">
              {vi ? 'Cơ cấu cổ đông chính (DVP)' : 'Major shareholders (DVP)'}
            </h3>
          </div>
          <span>
            {vi ? 'Hồ sơ tại' : 'As of'}{' '}
            {new Intl.DateTimeFormat(vi ? 'vi-VN' : 'en-GB', { timeZone: 'UTC' }).format(
              new Date(`${p.ownershipAsOf}T00:00:00Z`),
            )}
          </span>
        </div>

        <div className="terminal-owner-list dvp-owner-list">
          {p.owners.map((owner, idx) => (
            <div className="terminal-owner" key={owner.name.en}>
              <div>
                <i style={{ background: OWNER_COLORS[idx] ?? OWNER_COLORS[3] }} />
                <span>
                  {owner.name[locale]}{' '}
                  <small className="dvp-owner-role">· {owner.role[locale]}</small>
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

        <a
          className="terminal-source"
          href={p.ownershipSource}
          target="_blank"
          rel="noreferrer"
        >
          {vi ? 'Nguồn: Báo cáo thường niên DVP 2025 (trang 16)' : 'Source: DVP Annual Report 2025 (p. 16)'}
          <ArrowUpRight size={12} />
        </a>
      </section>
    </div>
  );
}
