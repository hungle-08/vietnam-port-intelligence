import { AlertTriangle, Info, MapPin } from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import { PDN_LONG_BINH_TAN_PROFILE } from '@/lib/pdn/profile';

/**
 * Dedicated Long Binh Tan tab: displays ONLY the prominent 67% domestic container barge
 * data-exclusion banner and basic facility information. Never renders vessel/DWT charts.
 */
export function PdnLongBinhTan({ locale }: { locale: Locale }) {
  const vi = locale === 'vi';
  const p = PDN_LONG_BINH_TAN_PROFILE;

  return (
    <div className="pdn-lbt-wrap">
      <div className="pdn-lbt-banner" role="note" aria-labelledby="pdn-lbt-banner-title">
        <span className="pdn-lbt-banner-icon" aria-hidden="true">
          <AlertTriangle size={20} />
        </span>
        <div>
          <h3 id="pdn-lbt-banner-title">{p.bannerTitle[locale]}</h3>
          <p>{p.banner[locale]}</p>
        </div>
      </div>

      <section className="pdn-lbt-section" aria-labelledby="pdn-lbt-info-title">
        <div className="terminal-ownership-heading">
          <div>
            <p className="eyebrow">
              {vi ? 'THÔNG TIN CƠ BẢN PHÂN CẢNG' : 'BASIC FACILITY INFORMATION'}
            </p>
            <h3 id="pdn-lbt-info-title">{p.title[locale]}</h3>
          </div>
        </div>

        <p className="terminal-profile-location">
          <MapPin size={14} />
          {vi
            ? 'Phường Long Bình Tân, TP. Biên Hòa, tỉnh Đồng Nai (dưới chân cầu Đồng Nai, Quốc lộ 1)'
            : 'Long Binh Tan Ward, Bien Hoa, Dong Nai (foot of Dong Nai Bridge, National Highway 1)'}
        </p>

        <dl className="pdn-lbt-specs-grid">
          {p.specs.map(spec => (
            <div className="pdn-spec-card" key={spec.label.en}>
              <dt>{spec.label[locale]}</dt>
              <dd>
                <strong>{spec.value[locale]}</strong>
                <span>{spec.note[locale]}</span>
              </dd>
            </div>
          ))}
        </dl>

        <p className="terminal-ownership-note">
          <Info size={14} />
          {p.sowatcoDistinction[locale]}
        </p>
      </section>
    </div>
  );
}
