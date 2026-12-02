import Image from 'next/image';
import {
  Anchor,
  ArrowUpRight,
  Building2,
  Compass,
  Container,
  Info,
  MapPin,
  Ship,
} from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import { CDN_TIEN_SA_PROFILE } from '@/lib/cdn/profile';
import './terminal-detail.css';

const SPEC_ICONS = [Anchor, Ship, Container] as const;

export function CdnTienSaProfile({ locale }: { locale: Locale }) {
  const vi = locale === 'vi';
  const p = CDN_TIEN_SA_PROFILE;
  const formatPct = (value: number) =>
    `${new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', { maximumFractionDigits: 2 }).format(value)}%`;

  return (
    <div
      className="terminal-detail cdn-tien-sa-profile"
      style={{ '--terminal-color': p.color } as React.CSSProperties}
    >
      {/* 1. Profile & Key Capacity Specs Card */}
      <section className="terminal-profile cdn-profile-card" aria-labelledby="cdn-profile-title">
        <div className="terminal-profile-copy">
          <p className="eyebrow">{vi ? 'HỒ SƠ CẢNG & DOANH NGHIỆP' : 'PORT & OPERATOR PROFILE'}</p>
          <h2 id="cdn-profile-title">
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
            <div>
              <dt>
                <Compass size={15} />
                {vi ? 'Mở rộng hậu cần' : 'Logistics expansion'}
              </dt>
              <dd>{p.expansion[locale]}</dd>
            </div>
          </dl>

          <div className="cdn-profile-links">
            <a className="terminal-source" href={p.website} target="_blank" rel="noreferrer">
              {vi ? 'Hồ sơ từ Cảng Đà Nẵng (danangport.com)' : 'Official Da Nang Port profile'}
              <ArrowUpRight size={13} />
            </a>
          </div>

          <details className="php-scope-details cdn-profile-scope">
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
                  ? 'Toàn cảnh Bến cảng Tiên Sa thuộc Cảng Đà Nẵng'
                  : 'Aerial view of Tien Sa Port, Port of Da Nang'
              }
              fill
              sizes="(min-width: 900px) 46vw, 100vw"
              style={{ objectFit: 'cover' }}
            />
          </div>
          <figcaption>
            <a href={p.website} target="_blank" rel="noreferrer">
              {vi ? 'Ảnh: Cảng Đà Nẵng' : 'Photo: Da Nang Port'}
              <ArrowUpRight size={11} />
            </a>
            <span>
              {vi ? 'Ảnh tư liệu, không phải ảnh trực tiếp.' : 'Reference photo, not a live view.'}
            </span>
          </figcaption>
        </figure>

        <dl
          className="cdn-profile-key-specs"
          aria-label={vi ? 'Thông số chính Bến cảng Tiên Sa' : 'Tien Sa key specifications'}
        >
          {p.keySpecs.map((spec, idx) => {
            const Icon = SPEC_ICONS[idx];
            return (
              <div className="cdn-key-spec" key={spec.label.en}>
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

      {/* 2. Shareholder Structure */}
      <section className="terminal-ownership" aria-labelledby="cdn-ownership-title">
        <div className="terminal-ownership-heading">
          <div>
            <p className="eyebrow">{vi ? 'SỞ HỮU & QUẢN TRỊ' : 'OWNERSHIP & GOVERNANCE'}</p>
            <h3 id="cdn-ownership-title">
              {vi ? 'Cơ cấu cổ đông chính (CDN)' : 'Major shareholders (CDN)'}
            </h3>
          </div>
          <span>
            {vi ? 'Hồ sơ tại' : 'As of'}{' '}
            {new Intl.DateTimeFormat(vi ? 'vi-VN' : 'en-GB', { timeZone: 'UTC' }).format(
              new Date(`${p.ownershipAsOf}T00:00:00Z`),
            )}
          </span>
        </div>

        <div className="terminal-owner-list cdn-owner-list">
          {p.owners.map((owner, idx) => (
            <div className="terminal-owner" key={owner.name.en}>
              <div>
                <i
                  style={{
                    background:
                      idx === 0
                        ? 'var(--cdn-berth-ts4, #0284c7)'
                        : idx === 1
                          ? 'var(--cdn-berth-ts3, #f59e0b)'
                          : 'var(--cdn-owner-other, #94a3b8)',
                  }}
                />
                <span>
                  {owner.name[locale]}{' '}
                  <small className="cdn-owner-role">· {owner.role[locale]}</small>
                </span>
                <strong>{formatPct(owner.percent)}</strong>
              </div>
              <div className="terminal-owner-track" aria-hidden="true">
                <span
                  style={{
                    width: `${owner.percent}%`,
                    background:
                      idx === 0
                        ? 'var(--cdn-berth-ts4, #0284c7)'
                        : idx === 1
                          ? 'var(--cdn-berth-ts3, #f59e0b)'
                          : 'var(--cdn-owner-other, #94a3b8)',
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
          {vi ? 'Nguồn: Công bố thông tin Cảng Đà Nẵng (CDN)' : 'Source: Da Nang Port (CDN) disclosures'}
          <ArrowUpRight size={12} />
        </a>
      </section>
    </div>
  );
}
