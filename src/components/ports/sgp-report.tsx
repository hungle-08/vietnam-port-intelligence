import Image from 'next/image';
import Link from 'next/link';
import {
  Anchor,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CalendarDays,
  Clock3,
  Container,
  Handshake,
  Info,
  MapPin,
  Ship,
  TrendingUp,
} from 'lucide-react';
import { SiteBrand } from '@/components/layout/site-brand';
import { BrandLogo } from '@/components/layout/brand-logo';
import { SiteFooter } from '@/components/layout/site-footer';
import { AccountMenu } from '@/components/layout/account-menu';
import { FadeInView } from '@/components/ui/motion-primitives';
import { ThemeToggle } from '@/components/theme/theme-toggle';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { AccountUser } from '@/lib/auth/types';
import type { Locale } from '@/lib/i18n';
import { sgpMessages } from '@/lib/sgp/messages';
import type {
  aggregateSgpMonths,
  SgpContributionMonth,
  SgpJvMonth,
} from '@/lib/sgp/monthly';
import {
  SGP_DIRECT_SITES,
  SGP_PUBLIC_SOURCE,
  type SgpDirectSiteId,
} from '@/lib/sgp/presentation';
import { SGP_PARENT_OWNERS, SGP_TERMINAL_PROFILES } from '@/lib/sgp/profile';
import type { SgpReportMetadata, SgpTodayArrivalsResult } from '@/lib/sgp/queries';
import { ReportYearSelect } from './report-year-select';
import { SgpContributionChart } from './sgp-contribution-chart';
import { SgpDetailTabs } from './sgp-detail-tabs';
import { SgpJvPanel } from './sgp-jv-panel';
import { SgpTodayArrivals } from './sgp-today-arrivals';
import '@/components/home/home-overview.css';
import './php-report.css';
import './terminal-detail.css';
import './port-report-theme.css';
import './cdn-report.css';
import './gmd-report.css';
import './sgp-report.css';

type Report = ReturnType<typeof aggregateSgpMonths>;
const SPEC_ICONS = [Anchor, Ship, Container] as const;

export function SgpReport({
  locale,
  today,
  year,
  currentYear,
  report,
  tanThuanReport,
  hiepPhuocReport,
  contributions,
  tanThuanContributions,
  hiepPhuocContributions,
  jvMonths,
  metadata,
  user = null,
  loadError = false,
  todayArrivals = { available: false, observedAt: null, arrivals: [] },
  todayLoadError = false,
}: {
  locale: Locale;
  today: string;
  year: number;
  currentYear: number;
  report: Report;
  tanThuanReport: Report;
  hiepPhuocReport: Report;
  contributions: SgpContributionMonth[];
  tanThuanContributions: SgpContributionMonth[];
  hiepPhuocContributions: SgpContributionMonth[];
  jvMonths: SgpJvMonth[];
  metadata: SgpReportMetadata;
  user?: AccountUser | null;
  loadError?: boolean;
  todayArrivals?: SgpTodayArrivalsResult;
  todayLoadError?: boolean;
}) {
  const t = sgpMessages(locale);
  const vi = locale === 'vi';
  const number = (value: number | null) =>
    value === null
      ? '—'
      : new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', { maximumFractionDigits: 3 }).format(value);
  const compactDwt = (value: number) =>
    new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', {
      notation: 'compact',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(vi ? 'vi-VN' : 'en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date(value));
  const formatPct = (value: number) =>
    `${new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', { maximumFractionDigits: 2 }).format(value)}%`;

  function renderActivitySection({
    sectionReport,
    sectionContributions,
    subtitle,
    singleSiteId,
  }: {
    sectionReport: Report;
    sectionContributions: SgpContributionMonth[];
    subtitle: string;
    singleSiteId?: SgpDirectSiteId;
  }) {
    const avgDwtPerCall =
      sectionReport.totalDwt !== null &&
      sectionReport.totalCalls !== null &&
      sectionReport.totalCalls > 0
        ? Math.round(sectionReport.totalDwt / sectionReport.totalCalls)
        : null;
    const daysCovered = sectionReport.months.reduce((sum, m) => sum + m.daysAvailable, 0);
    const avgCallsPerDay =
      daysCovered > 0 && sectionReport.totalCalls !== null
        ? sectionReport.totalCalls / daysCovered
        : null;
    const peakMonth =
      sectionReport.months
        .filter(m => m.daysAvailable > 0 && m.dwt !== null && m.dwt > 0)
        .sort((a, b) => (b.dwt ?? 0) - (a.dwt ?? 0))[0] ?? null;

    return (
      <>
        <div className="php-overview-toolbar">
          <div>
            <h2>{vi ? 'Báo cáo hoạt động' : 'Activity report'}</h2>
            <p>{subtitle}</p>
          </div>
          <ReportYearSelect
            key={`${singleSiteId ?? 'all'}-${year}`}
            year={year}
            currentYear={currentYear}
            locale={locale}
            portPath="SGP"
          />
        </div>

        <div className="php-report-summary php-report-summary-4">
          <div>
            <Ship size={18} />
            <span>
              {t.yearTotal} · {year}
            </span>
            <strong>
              {number(sectionReport.totalDwt)} <small>DWT</small>
            </strong>
            {avgDwtPerCall !== null && (
              <em className="php-kpi-meta">
                {vi
                  ? `TB ${number(avgDwtPerCall)} DWT / tàu`
                  : `Avg ${number(avgDwtPerCall)} DWT / vessel`}
              </em>
            )}
          </div>
          <div>
            <Anchor size={18} />
            <span>{t.yearCalls}</span>
            <strong>{number(sectionReport.totalCalls)}</strong>
            {avgCallsPerDay !== null && (
              <em className="php-kpi-meta">
                {vi
                  ? `TB ${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(
                      avgCallsPerDay,
                    )} lượt / ngày`
                  : `Avg ${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(
                      avgCallsPerDay,
                    )} calls / day`}
              </em>
            )}
          </div>
          <div>
            <TrendingUp size={18} />
            <span>{vi ? 'Tháng cao điểm nhất' : 'Peak month'}</span>
            <strong className="php-summary-date">
              {peakMonth
                ? vi
                  ? `Tháng ${String(peakMonth.month).padStart(2, '0')}`
                  : new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }).format(
                      new Date(Date.UTC(year, peakMonth.month - 1, 1)),
                    )
                : t.noUpdate}
            </strong>
            {peakMonth && peakMonth.dwt !== null && (
              <em className="php-kpi-meta">
                {compactDwt(peakMonth.dwt)} DWT · {number(peakMonth.calls)}{' '}
                {vi ? 'lượt' : 'calls'}
              </em>
            )}
          </div>
          <div>
            <CalendarDays size={18} />
            <span>{t.through}</span>
            <strong className="php-summary-date">
              {metadata.lastDay ? formatDate(metadata.lastDay) : t.noUpdate}
            </strong>
            {daysCovered > 0 && (
              <em className="php-kpi-meta">
                {vi ? `${daysCovered} ngày đã ghi nhận` : `${daysCovered} days covered`}
              </em>
            )}
          </div>
        </div>

        <div className="php-metric-definition">
          <Info size={15} />
          <p>
            {singleSiteId === 'sgp-tan-thuan'
              ? vi
                ? 'Chỉ tính tàu dự kiến cập cầu bến cứng Cảng Tân Thuận (K12, K12A, K12B, K12C, K12C1, TAN.T.2); loại trừ Cảng Tân Thuận Đông (TTD) và các cầu bến lân cận.'
                : 'Counts planned inbound arrivals at Tan Thuan hard berths (K12, K12A, K12B, K12C, K12C1, TAN.T.2) only, excluding Tan Thuan Dong (TTD) and neighboring docks.'
              : singleSiteId === 'sgp-hiep-phuoc'
                ? vi
                  ? 'Chỉ tính tàu dự kiến cập 3 cầu cảng cứng SG-HP của CTCP Cảng Sài Gòn – Hiệp Phước; loại trừ cảng xi măng H.PHUOC, Tân Cảng Hiệp Phước (TCHP) và SPCT.'
                  : 'Counts planned inbound arrivals at SG-HP Berths 1–3 only, excluding cement berth H.PHUOC, Tan Cang Hiep Phuoc (TCHP), and SPCT.'
                : t.definition}
          </p>
        </div>

        <section className="php-monthly">
          <div className="php-monthly-heading">
            <div>
              <p className="eyebrow">{vi ? 'DỮ LIỆU THEO THÁNG' : 'MONTHLY DATA'}</p>
              <h2>{t.monthlyTitle}</h2>
              <p>{t.monthlyIntro}</p>
            </div>
            <span className="php-section-year">{year}</span>
          </div>

          {!sectionReport.hasData && (
            <div className="php-no-data" role="status">
              <CalendarDays size={22} />
              <div>
                <strong>
                  {t.empty} {year}
                </strong>
                <p>
                  {vi
                    ? 'Chọn năm khác để xem dữ liệu đã được ghi nhận.'
                    : 'Choose another year to view recorded data.'}
                </p>
              </div>
            </div>
          )}

          <SgpContributionChart
            key={`${singleSiteId ?? 'all'}-${year}`}
            locale={locale}
            year={year}
            months={sectionContributions}
            singleSiteId={singleSiteId}
          />

          <div className="php-table-heading">
            <h3>{vi ? 'Bảng tổng hợp theo tháng' : 'Monthly totals'}</h3>
            <span>
              {year} · 12 {vi ? 'tháng' : 'months'}
            </span>
          </div>
          <p className="php-table-hint">
            {vi ? 'Vuốt ngang để xem đầy đủ các cột →' : 'Swipe to view all columns →'}
          </p>
          <div className="php-monthly-table">
            <Table aria-label={`${t.monthlyTitle} ${year}`}>
              <TableHeader>
                <TableRow>
                  <TableHead>{t.month}</TableHead>
                  <TableHead className="text-right">{t.dwt}</TableHead>
                  <TableHead className="text-right">{t.calls}</TableHead>
                  <TableHead className="text-right">{t.coverage}</TableHead>
                  <TableHead>{t.state}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sectionReport.months.map(month => (
                  <TableRow
                    key={month.month}
                    className={
                      month.status === 'future'
                        ? 'php-future-row'
                        : month.status === 'collecting'
                          ? 'php-current-row'
                          : ''
                    }
                  >
                    <TableCell className="font-medium">
                      {vi
                        ? `Tháng ${String(month.month).padStart(2, '0')}`
                        : new Intl.DateTimeFormat('en', {
                            month: 'long',
                            timeZone: 'UTC',
                          }).format(new Date(Date.UTC(year, month.month - 1, 1)))}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {number(month.dwt)}
                      {month.missingDwt > 0 && (
                        <span className="php-missing-dwt" title={`${month.missingDwt} ${t.missing}`}>
                          *
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{number(month.calls)}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {month.status === 'future'
                        ? '—'
                        : `${month.daysAvailable}/${month.daysExpected}`}
                    </TableCell>
                    <TableCell>
                      <span className="php-month-status" data-status={month.status}>
                        {month.status === 'collecting' && <span className="php-status-dot" />}
                        {t.status[month.status]}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell>{t.total}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {number(sectionReport.totalDwt)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {number(sectionReport.totalCalls)}
                  </TableCell>
                  <TableCell colSpan={2} />
                </TableRow>
              </TableFooter>
            </Table>
          </div>
          {sectionReport.missingDwt > 0 && (
            <p className="php-report-note">
              * {sectionReport.missingDwt} {t.missing}
            </p>
          )}
          <div className="php-data-provenance">
            <a href={SGP_PUBLIC_SOURCE} target="_blank" rel="noreferrer">
              {t.source}
              <ArrowUpRight size={13} />
            </a>
            {metadata.updatedAt && (
              <span>
                {t.updated}: {formatDate(metadata.updatedAt)}
              </span>
            )}
          </div>
        </section>
      </>
    );
  }

  function renderTerminalPanel(siteId: SgpDirectSiteId) {
    const profile = SGP_TERMINAL_PROFILES[siteId];
    const siteMeta = SGP_DIRECT_SITES.find(s => s.id === siteId)!;
    const isHiepPhuoc = siteId === 'sgp-hiep-phuoc';
    const sectionReport = isHiepPhuoc ? hiepPhuocReport : tanThuanReport;
    const sectionContributions = isHiepPhuoc ? hiepPhuocContributions : tanThuanContributions;

    return (
      <div
        className="terminal-detail"
        style={{ '--terminal-color': siteMeta.color } as React.CSSProperties}
      >
        <section className="terminal-profile">
          <div className="terminal-profile-copy">
            <p className="eyebrow">{vi ? 'HỒ SƠ CẢNG' : 'TERMINAL PROFILE'}</p>
            <h2>
              {profile.name[locale]}
              <span className="terminal-ticker">SGP · UPCOM</span>
            </h2>
            <p className="terminal-role">{profile.role[locale]}</p>
            <p className="terminal-description">{profile.description[locale]}</p>
            <dl>
              <div>
                <dt>
                  <MapPin size={15} />
                  {vi ? 'Vị trí' : 'Location'}
                </dt>
                <dd>{profile.location[locale]}</dd>
              </div>
              <div>
                <dt>
                  <Building2 size={15} />
                  {vi ? 'Đơn vị khai thác' : 'Operator'}
                </dt>
                <dd>{profile.operator[locale]}</dd>
              </div>
            </dl>
            <a className="terminal-source" href={profile.website} target="_blank" rel="noreferrer">
              {vi ? 'Website chính thức Cảng Sài Gòn' : 'Official Saigon Port website'}
              <ArrowUpRight size={13} />
            </a>
          </div>

          <figure>
            <div className="terminal-photo">
              <Image
                src={profile.photo}
                alt={profile.name[locale]}
                fill
                sizes="(min-width: 900px) 46vw, 100vw"
                style={{ objectFit: 'cover' }}
              />
            </div>
            <figcaption>
              <a href={profile.website} target="_blank" rel="noreferrer">
                {vi ? 'Ảnh: Cảng Sài Gòn' : 'Photo: Saigon Port'}
                <ArrowUpRight size={11} />
              </a>
              <span>
                {vi ? 'Ảnh tư liệu, không phải ảnh trực tiếp.' : 'Reference photo, not a live view.'}
              </span>
            </figcaption>
          </figure>

          <dl className="cdn-profile-key-specs">
            {profile.keySpecs.map((spec, idx) => {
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

        <section className="terminal-ownership">
          <div className="terminal-ownership-heading">
            <div>
              <p className="eyebrow">{vi ? 'SỞ HỮU & HỢP NHẤT' : 'OWNERSHIP & CONSOLIDATION'}</p>
              <h3>{vi ? 'Tỷ lệ lợi ích của Cảng Sài Gòn (SGP)' : 'Saigon Port (SGP) equity interest'}</h3>
            </div>
            <span>{vi ? 'BCTC 2025–2026' : '2025–2026 filing'}</span>
          </div>
          <div
            className="terminal-owner-list"
            style={{
              gridTemplateColumns: profile.owners.length === 1 ? '1fr' : undefined,
            }}
          >
            {profile.owners.map((owner, idx) => (
              <div className="terminal-owner" key={owner.name.en}>
                <div>
                  <i
                    style={{
                      background:
                        idx === 0 ? siteMeta.color : 'var(--sgp-owner-other, #94a3b8)',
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
                        idx === 0 ? siteMeta.color : 'var(--sgp-owner-other, #94a3b8)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
          <p className="terminal-ownership-note">
            <Info size={14} />
            {profile.ownershipNote[locale]}
          </p>
        </section>

        <SgpTodayArrivals
          locale={locale}
          day={today}
          data={todayArrivals}
          filterSite={siteId}
          loadError={todayLoadError}
        />

        {!loadError &&
          renderActivitySection({
            sectionReport,
            sectionContributions,
            subtitle: `${profile.name[locale]} · ${
              vi ? 'DWT và lượt tàu vào cầu bến cứng' : 'Planned inbound DWT & arrivals at hard berths'
            }`,
            singleSiteId: siteId,
          })}
      </div>
    );
  }

  return (
    <div className="port-site php-report-site sgp-report-site">
      <header className="home-header">
        <SiteBrand locale={locale} />
        <nav className="home-desktop-nav" aria-label={t.title}>
          <Link href={`/${locale}#directory`}>{vi ? 'Hệ thống cảng' : 'Port network'}</Link>
          <Link href={`/${locale}/port/news`}>{vi ? 'Tin tức' : 'News'}</Link>
          <Link href={`/${locale}/livestreams`}>{vi ? 'Livestream' : 'Livestreams'}</Link>
        </nav>
        <div className="home-header-tools">
          <div className="home-utility-group">
            <ThemeToggle locale={locale} />
            <div className="home-language" aria-label={vi ? 'Chọn ngôn ngữ' : 'Language'}>
              {(['vi', 'en'] as const).map(l => (
                <Link
                  key={l}
                  href={`/${l}/ports/SGP?year=${year}`}
                  aria-current={l === locale ? 'page' : undefined}
                >
                  {l.toUpperCase()}
                </Link>
              ))}
            </div>
          </div>
          {user && (
            <div className="home-account php-header-account">
              <AccountMenu user={user} locale={locale} />
            </div>
          )}
        </div>
      </header>

      <main className="php-report-main">
        <Link className="admin-back" href={`/${locale}#directory`}>
          <ArrowLeft size={15} />
          {t.back}
        </Link>

        <FadeInView y={12}>
          <div className="php-report-heading php-hero-banner">
            <Image
              src="/images/ports/sgp-caimap-aerial.jpg"
              alt={vi ? 'Hệ thống Cảng Sài Gòn (Tân Thuận & Sài Gòn – Hiệp Phước)' : 'Saigon Port network'}
              fill
              priority
              sizes="(min-width: 1200px) 1312px, 100vw"
              className="php-hero-banner-img"
            />
            <div className="php-hero-banner-scrim" aria-hidden="true" />
            <div className="php-hero-banner-inner">
              <div className="php-hero-top">
                <div className="php-company">
                  <span className="php-company-mark">
                    <BrandLogo size={28} />
                    <span>SGP</span>
                  </span>
                  <div>
                    <p className="eyebrow">
                      SGP <span className="php-exchange">UPCOM</span>
                    </p>
                    <h1>{t.title}</h1>
                    <p>{t.intro}</p>
                  </div>
                </div>
                <div className="php-hero-meta-pills">
                  <span className="php-report-location">
                    <MapPin size={14} />
                    {vi ? 'TP.HCM & Cái Mép – Thị Vải' : 'Ho Chi Minh City & Cai Mep – Thi Vai'}
                  </span>
                  <span className="php-hero-sync-pill">
                    <Clock3 size={13} />
                    {vi ? 'Đồng bộ 08:00 & 14:00 (VN)' : 'Synced 08:00 & 14:00 (VN)'}
                  </span>
                </div>
              </div>

              <div
                className="php-hero-terminals"
                aria-label={vi ? 'Các cảng cốt lõi của SGP' : 'Core SGP terminals'}
              >
                {SGP_DIRECT_SITES.map(site => (
                  <span key={site.id} className="php-hero-terminal-pill">
                    <i style={{ background: site.color }} />
                    {vi ? site.vi : site.en} · {site.ownershipPercent}%
                  </span>
                ))}
                <span className="php-hero-terminal-pill">
                  <Handshake size={12} />
                  {vi ? '+ 4 liên doanh Cái Mép (tab riêng)' : '+ 4 Cai Mep JVs (separate tab)'}
                </span>
              </div>
            </div>
          </div>
        </FadeInView>

        <SgpDetailTabs
          locale={locale}
          terminalContent={{
            'sgp-tan-thuan': renderTerminalPanel('sgp-tan-thuan'),
            'sgp-hiep-phuoc': renderTerminalPanel('sgp-hiep-phuoc'),
          }}
          jvContent={<SgpJvPanel locale={locale} year={year} months={jvMonths} />}
        >
          <section className="php-company-overview" aria-labelledby="sgp-company-overview-title">
            <div>
              <h2 id="sgp-company-overview-title">
                {vi ? 'Về hệ thống Cảng Sài Gòn (SGP)' : 'About Saigon Port (SGP)'}
              </h2>
              <p>
                {vi
                  ? 'CTCP Cảng Sài Gòn (công ty mẹ VIMC nắm 65,45%) khai thác trực tiếp 2 cảng cầu bến cứng hợp nhất tại TP.HCM (Tân Thuận & Sài Gòn – Hiệp Phước) và sở hữu cổ phần chiến lược tại 4 cảng liên doanh nước sâu ở cụm Cái Mép – Thị Vải.'
                  : 'Saigon Port JSC (65.45% owned by VIMC) directly operates two consolidated hard-berth ports in Ho Chi Minh City (Tan Thuan & Saigon – Hiep Phuoc) and holds strategic equity stakes in four deep-water Cai Mep – Thi Vai joint ventures.'}
              </p>
              <details className="php-scope-details">
                <summary>{vi ? 'Phạm vi báo cáo & Cổ đông lớn' : 'Reporting scope & major shareholders'}</summary>
                <p>
                  {vi
                    ? `Tổng quan SGP chỉ tính tàu vào 2 cảng cầu bến cứng: Cảng Tân Thuận (K12–K12C, K12C1, TAN.T.2) và Cảng Sài Gòn – Hiệp Phước (3 cầu SG-HP). Không tính bến phao chuyển tải CSG (tránh trùng tàu giảm tải), khu Nhà Rồng – Khánh Hội đã chuyển đổi công năng, và loại trừ Tân Thuận Đông (TTD), Bến Nghé (K15*), Rau Quả (K16), Bông Sen (K17–18), xi măng Hiệp Phước (H.PHUOC). Cổ đông lớn: ${SGP_PARENT_OWNERS[0].name.vi} (${SGP_PARENT_OWNERS[0].percent}%).`
                    : `SGP overview counts hard-berth arrivals only: Tan Thuan (K12–K12C, K12C1, TAN.T.2) and Saigon – Hiep Phuoc (SG-HP Berths 1–3). Excludes CSG transfer buoys, converted Nha Rong – Khanh Hoi, Tan Thuan Dong (TTD), Ben Nghe (K15*), Rau Qua (K16), Bong Sen (K17–18), and cement berth H.PHUOC. Controlling parent: ${SGP_PARENT_OWNERS[0].name.en} (${SGP_PARENT_OWNERS[0].percent}%).`}
                </p>
              </details>
            </div>
            <div className="php-company-facts">
              <span>
                <Building2 size={15} />
                {vi ? '2 cảng cầu bến cứng · Hợp nhất' : '2 hard-berth ports · Consolidated'}
              </span>
              <span>
                <Container size={15} />
                {vi
                  ? 'Công suất trực tiếp ~14 – 15 triệu tấn/năm'
                  : 'Direct capacity ~14–15M tons/year'}
              </span>
              <span>
                <Handshake size={15} />
                {vi
                  ? '4 liên doanh Cái Mép · SSIT · SP-PSA · Thị Vải · CMIT'
                  : '4 Cai Mep JVs · SSIT · SP-PSA · Thi Vai · CMIT'}
              </span>
            </div>
          </section>

          <SgpTodayArrivals
            locale={locale}
            day={today}
            data={todayArrivals}
            loadError={todayLoadError}
          />

          {loadError ? (
            <section className="php-report-error" role="alert">
              <p>{t.error}</p>
              <Link href={`/${locale}/ports/SGP?year=${year}`}>
                {t.retry}
                <ArrowUpRight size={15} />
              </Link>
            </section>
          ) : (
            renderActivitySection({
              sectionReport: report,
              sectionContributions: contributions,
              subtitle: vi
                ? 'DWT và lượt tàu vào cầu bến cứng · Cảng Tân Thuận & Sài Gòn – Hiệp Phước'
                : 'Planned inbound DWT & arrivals · Tan Thuan & Saigon – Hiep Phuoc',
            })
          )}
        </SgpDetailTabs>
      </main>

      <SiteFooter locale={locale} year={currentYear} />
    </div>
  );
}
