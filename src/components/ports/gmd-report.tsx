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
import { gmdMessages } from '@/lib/gmd/messages';
import type {
  aggregateGmdMonths,
  CaiMepMonth,
  GmdContributionMonth,
} from '@/lib/gmd/monthly';
import {
  GMD_HCM_PUBLIC_SOURCE,
  GMD_HP_PUBLIC_SOURCE,
  GMD_SITES,
  type GmdSiteId,
} from '@/lib/gmd/presentation';
import { GMD_TERMINAL_PROFILES } from '@/lib/gmd/profile';
import type { GmdReportMetadata, GmdTodayArrivalsResult } from '@/lib/gmd/queries';
import { CaiMepChart } from './cai-mep-chart';
import { GmdContributionChart } from './gmd-contribution-chart';
import { GmdDetailTabs } from './gmd-detail-tabs';
import { GmdTodayArrivals } from './gmd-today-arrivals';
import { ReportYearSelect } from './report-year-select';
import '@/components/home/home-overview.css';
import './php-report.css';
import './terminal-detail.css';
import './port-report-theme.css';
import './cdn-report.css';
import './gmd-report.css';

type Report = ReturnType<typeof aggregateGmdMonths>;
const SPEC_ICONS = [Anchor, Ship, Container] as const;

export function GmdReport({
  locale,
  today,
  year,
  currentYear,
  report,
  ndvReport,
  gemalinkReport,
  contributions,
  ndvContributions,
  gemalinkContributions,
  caiMepMonths,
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
  ndvReport: Report;
  gemalinkReport: Report;
  contributions: GmdContributionMonth[];
  ndvContributions: GmdContributionMonth[];
  gemalinkContributions: GmdContributionMonth[];
  caiMepMonths: CaiMepMonth[];
  metadata: GmdReportMetadata;
  user?: AccountUser | null;
  loadError?: boolean;
  todayArrivals?: GmdTodayArrivalsResult;
  todayLoadError?: boolean;
}) {
  const t = gmdMessages(locale);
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
    lastDay,
    subtitle,
    singleSiteId,
    sourceHref,
    sourceLabel,
  }: {
    sectionReport: Report;
    sectionContributions: GmdContributionMonth[];
    lastDay: string | null;
    subtitle: string;
    singleSiteId?: GmdSiteId;
    sourceHref: string;
    sourceLabel: string;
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
            portPath="GMD"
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
              {lastDay ? formatDate(lastDay) : t.noUpdate}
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
          <p>{t.definition}</p>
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

          <GmdContributionChart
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
            <a href={sourceHref} target="_blank" rel="noreferrer">
              {sourceLabel}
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

  function renderTerminalPanel(siteId: GmdSiteId) {
    const profile = GMD_TERMINAL_PROFILES[siteId];
    const siteMeta = GMD_SITES.find(s => s.id === siteId)!;
    const isGemalink = siteId === 'gmd-gemalink';
    const sectionReport = isGemalink ? gemalinkReport : ndvReport;
    const sectionContributions = isGemalink ? gemalinkContributions : ndvContributions;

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
              <span className="terminal-ticker">GMD · HOSE</span>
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
              {vi ? 'Website chính thức đơn vị khai thác' : 'Official operator website'}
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
                {vi ? 'Ảnh: Gemadept' : 'Photo: Gemadept'}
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
              <p className="eyebrow">{vi ? 'SỞ HỮU & QUẢN TRỊ' : 'OWNERSHIP & GOVERNANCE'}</p>
              <h3>{vi ? 'Tỷ lệ lợi ích của Gemadept (GMD)' : 'Gemadept (GMD) equity interest'}</h3>
            </div>
            <span>{vi ? 'Hồ sơ 2025–2026' : '2025–2026 disclosure'}</span>
          </div>
          <div
            className="terminal-owner-list"
            style={{
              gridTemplateColumns:
                profile.owners.length === 3 ? 'repeat(3, minmax(0, 1fr))' : undefined,
            }}
          >
            {profile.owners.map((owner, idx) => (
              <div className="terminal-owner" key={owner.name.en}>
                <div>
                  <i
                    style={{
                      background:
                        idx === 0
                          ? siteMeta.color
                          : idx === 1
                            ? 'var(--cm-tctt, #6366f1)'
                            : 'var(--gmd-owner-other, #94a3b8)',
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
                          ? siteMeta.color
                          : idx === 1
                            ? 'var(--cm-tctt, #6366f1)'
                            : 'var(--gmd-owner-other, #94a3b8)',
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

        <GmdTodayArrivals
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
            lastDay: isGemalink ? metadata.gemalinkLastDay : metadata.ndvLastDay,
            subtitle: `${profile.name[locale]} · ${
              vi ? 'DWT và lượt tàu vào theo kế hoạch' : 'Planned inbound vessel DWT & arrivals'
            }`,
            singleSiteId: siteId,
            sourceHref: isGemalink ? GMD_HCM_PUBLIC_SOURCE : GMD_HP_PUBLIC_SOURCE,
            sourceLabel: isGemalink
              ? vi
                ? 'Nguồn: Cảng vụ TP.HCM – Vũng Tàu'
                : 'Source: HCMC – Vung Tau Maritime Admin'
              : vi
                ? 'Nguồn: Cảng vụ Hải Phòng'
                : 'Source: Hai Phong Maritime Admin',
          })}

        {isGemalink && <CaiMepChart locale={locale} year={year} months={caiMepMonths} />}
      </div>
    );
  }

  return (
    <div className="port-site php-report-site gmd-report-site">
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
                  href={`/${l}/ports/GMD?year=${year}`}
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
              src="/images/ports/gmd-gemalink-aerial.jpg"
              alt={vi ? 'Siêu cảng nước sâu Gemalink (Gemadept)' : 'Gemalink deep-water international port (Gemadept)'}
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
                    <span>GMD</span>
                  </span>
                  <div>
                    <p className="eyebrow">
                      GMD <span className="php-exchange">HOSE</span>
                    </p>
                    <h1>{t.title}</h1>
                    <p>{t.intro}</p>
                  </div>
                </div>
                <div className="php-hero-meta-pills">
                  <span className="php-report-location">
                    <MapPin size={14} />
                    {vi ? 'Hải Phòng & Cái Mép · Bắc – Nam' : 'Hai Phong & Cai Mep · North – South'}
                  </span>
                  <span className="php-hero-sync-pill">
                    <Clock3 size={13} />
                    {vi ? 'Đồng bộ 08:00 & 14:00 (VN)' : 'Synced 08:00 & 14:00 (VN)'}
                  </span>
                </div>
              </div>

              <div
                className="php-hero-terminals"
                aria-label={vi ? '2 cảng biển chủ lực của GMD' : 'Two core GMD seaports'}
              >
                {GMD_SITES.map(site => (
                  <span key={site.id} className="php-hero-terminal-pill">
                    <i style={{ background: site.color }} />
                    {vi ? site.vi : site.en} · {site.ownershipPercent}%
                  </span>
                ))}
              </div>
            </div>
          </div>
        </FadeInView>

        <GmdDetailTabs
          locale={locale}
          terminalContent={{
            'gmd-nam-dinh-vu': renderTerminalPanel('gmd-nam-dinh-vu'),
            'gmd-gemalink': renderTerminalPanel('gmd-gemalink'),
          }}
        >
          <section className="php-company-overview" aria-labelledby="gmd-company-overview-title">
            <div>
              <h2 id="gmd-company-overview-title">
                {vi ? 'Về hệ thống cảng Gemadept (GMD)' : 'About Gemadept (GMD) port network'}
              </h2>
              <p>
                {vi
                  ? 'Theo dõi 2 cảng biển container chủ lực của Gemadept: Cảng Nam Đình Vũ (Hải Phòng, GMD 62%) và Siêu cảng nước sâu Gemalink (Cái Mép, GMD 65,13%), kèm so sánh thị phần cụm Cái Mép – Thị Vải.'
                  : 'Tracking Gemadept’s two flagship container seaports: Nam Dinh Vu (Hai Phong, 62%) and deep-water Gemalink (Cai Mep, 65.13%), plus Cai Mep – Thi Vai regional share.'}
              </p>
              <details className="php-scope-details">
                <summary>{vi ? 'Phạm vi báo cáo' : 'Reporting scope'}</summary>
                <p>
                  {vi
                    ? 'Tổng hợp lượt tàu đến và DWT tại Nam Đình Vũ (Cảng vụ Hải Phòng) và Gemalink (Cảng vụ TP.HCM – Vũng Tàu), không nhân tỷ lệ sở hữu. Loại trừ Nam Hải và Nam Hải Đình Vũ (đã thoái vốn); các cảng ICD/sông (Phước Long, Bình Dương, ICD Nam Hải) và Dung Quất không thuộc phạm vi lịch tàu biển hàng ngày này.'
                    : 'Aggregates planned inbound calls and DWT at Nam Dinh Vu (Hai Phong Maritime Admin) and Gemalink (HCMC – Vung Tau Maritime Admin) without equity weighting. Excludes divested Nam Hai / Nam Hai Dinh Vu; inland ICDs and Dung Quat are outside daily maritime plan tracking.'}
                </p>
              </details>
            </div>
            <div className="php-company-facts">
              <span>
                <Building2 size={15} />
                {vi ? '2 cảng biển chủ lực · Bắc & Nam' : '2 flagship seaports · North & South'}
              </span>
              <span>
                <Anchor size={15} />
                {vi ? 'Gemalink · Siêu tàu đến 250.000 DWT' : 'Gemalink · ULCVs up to 250,000 DWT'}
              </span>
            </div>
          </section>

          <GmdTodayArrivals
            locale={locale}
            day={today}
            data={todayArrivals}
            loadError={todayLoadError}
          />

          {loadError ? (
            <section className="php-report-error" role="alert">
              <p>{t.error}</p>
              <Link href={`/${locale}/ports/GMD?year=${year}`}>
                {t.retry}
                <ArrowUpRight size={15} />
              </Link>
            </section>
          ) : (
            renderActivitySection({
              sectionReport: report,
              sectionContributions: contributions,
              lastDay: metadata.lastDay,
              subtitle: vi
                ? 'DWT và lượt tàu vào theo kế hoạch · Nam Đình Vũ & Gemalink'
                : 'Planned inbound vessel DWT & arrivals · Nam Dinh Vu & Gemalink',
              sourceHref: GMD_HCM_PUBLIC_SOURCE,
              sourceLabel: t.source,
            })
          )}
        </GmdDetailTabs>
      </main>

      <SiteFooter locale={locale} year={currentYear} />
    </div>
  );
}
