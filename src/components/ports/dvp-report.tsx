import Image from 'next/image';
import Link from 'next/link';
import {
  Anchor,
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Clock3,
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
import type { TerminalMonth } from '@/lib/php/terminal-history';
import { dvpMessages } from '@/lib/dvp/messages';
import type { aggregateDvpMonths, DvpCorridorMonth } from '@/lib/dvp/monthly';
import { DINH_VU_CORRIDOR_PEERS, DVP_PUBLIC_SOURCE } from '@/lib/dvp/presentation';
import { DVP_PORT_PROFILE } from '@/lib/dvp/profile';
import type { DvpReportMetadata, DvpTodayArrivalsResult } from '@/lib/dvp/queries';
import { DvpCorridorChart } from './dvp-corridor-chart';
import { DvpDetailTabs } from './dvp-detail-tabs';
import { DvpMonthlyChart } from './dvp-monthly-chart';
import { DvpProfile } from './dvp-profile';
import { DvpTodayArrivals } from './dvp-today-arrivals';
import { ReportYearSelect } from './report-year-select';
import { TerminalDwtChart } from './terminal-dwt-chart';
import '@/components/home/home-overview.css';
import './php-report.css';
import './port-report-theme.css';
import './dvp-report.css';

type Report = ReturnType<typeof aggregateDvpMonths>;

export function DvpReport({
  locale,
  today,
  year,
  currentYear,
  report,
  corridorMonths,
  historyMonths = [],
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
  corridorMonths: DvpCorridorMonth[];
  historyMonths?: TerminalMonth[];
  metadata: DvpReportMetadata;
  user?: AccountUser | null;
  loadError?: boolean;
  todayArrivals?: DvpTodayArrivalsResult;
  todayLoadError?: boolean;
}) {
  const t = dvpMessages(locale);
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

  const avgDwtPerCall =
    report.totalDwt !== null && report.totalCalls !== null && report.totalCalls > 0
      ? Math.round(report.totalDwt / report.totalCalls)
      : null;
  const daysCovered = report.months.reduce((sum, m) => sum + m.daysAvailable, 0);
  const avgCallsPerDay =
    daysCovered > 0 && report.totalCalls !== null ? report.totalCalls / daysCovered : null;
  const peakMonth =
    report.months
      .filter(m => m.daysAvailable > 0 && m.dwt !== null && m.dwt > 0)
      .sort((a, b) => (b.dwt ?? 0) - (a.dwt ?? 0))[0] ?? null;

  const overviewPanel = (
    <>
      <DvpProfile locale={locale} />

      <DvpTodayArrivals
        locale={locale}
        day={today}
        data={todayArrivals}
        loadError={todayLoadError}
      />

      {loadError ? (
        <section className="php-report-error" role="alert">
          <p>{t.error}</p>
          <Link href={`/${locale}/ports/DVP?year=${year}`}>
            {t.retry}
            <ArrowUpRight size={15} />
          </Link>
        </section>
      ) : (
        <>
          <div className="php-overview-toolbar">
            <div>
              <h2>{vi ? 'Báo cáo hoạt động' : 'Activity report'}</h2>
              <p>
                {vi
                  ? 'DWT và lượt tàu vào theo kế hoạch · Cảng Đình Vũ (DINH VU)'
                  : 'Planned inbound vessel DWT and arrivals · Dinh Vu Port (DINH VU)'}
              </p>
            </div>
            <ReportYearSelect
              key={year}
              year={year}
              currentYear={currentYear}
              locale={locale}
              portPath="DVP"
            />
          </div>

          <div className="php-report-summary php-report-summary-4">
            <div>
              <Ship size={18} />
              <span>
                {t.yearTotal} · {year}
              </span>
              <strong>
                {number(report.totalDwt)} <small>DWT</small>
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
              <strong>{number(report.totalCalls)}</strong>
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
            <p>{t.definition}</p>
          </div>

          <section className="php-monthly" aria-labelledby="dvp-monthly-title">
            <div className="php-monthly-heading">
              <div>
                <p className="eyebrow">{vi ? 'DỮ LIỆU THEO THÁNG' : 'MONTHLY DATA'}</p>
                <h2 id="dvp-monthly-title">{t.monthlyTitle}</h2>
                <p>{t.monthlyIntro}</p>
              </div>
              <span className="php-section-year">{year}</span>
            </div>

            {!report.hasData && (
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

            <DvpMonthlyChart key={year} locale={locale} year={year} months={report.months} />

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
                    <TableHead className="text-right">{t.avgDwt}</TableHead>
                    <TableHead className="text-right">{t.coverage}</TableHead>
                    <TableHead>{t.state}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.months.map(month => {
                    const monthAvg =
                      month.dwt !== null && month.calls !== null && month.calls > 0
                        ? Math.round(month.dwt / month.calls)
                        : null;
                    return (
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
                        <TableCell className="text-right tabular-nums">
                          {number(month.calls)}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums text-muted-foreground">
                          {number(monthAvg)}
                        </TableCell>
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
                    );
                  })}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell>{t.total}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {number(report.totalDwt)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {number(report.totalCalls)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {number(avgDwtPerCall)}
                    </TableCell>
                    <TableCell colSpan={2} />
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
            {report.missingDwt > 0 && (
              <p className="php-report-note">
                * {report.missingDwt} {t.missing}
              </p>
            )}
            <div className="php-data-provenance">
              <a href={DVP_PUBLIC_SOURCE} target="_blank" rel="noreferrer">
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

          {historyMonths.length > 0 && (
            <TerminalDwtChart
              locale={locale}
              name={t.terminalName}
              color={DVP_PORT_PROFILE.color}
              months={historyMonths}
            />
          )}
        </>
      )}
    </>
  );

  const corridorPanel = (
    <DvpCorridorChart key={`corridor-${year}`} locale={locale} year={year} months={corridorMonths} />
  );

  return (
    <div className="port-site php-report-site dvp-report-site">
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
                  href={`/${l}/ports/DVP?year=${year}`}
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
              src={DVP_PORT_PROFILE.photo}
              alt={
                vi
                  ? 'Toàn cảnh Cảng Đình Vũ (DVP) tại bán đảo Đình Vũ, Hải Phòng'
                  : 'Aerial view of Dinh Vu Port (DVP), Hai Phong'
              }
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
                    <span>DVP</span>
                  </span>
                  <div>
                    <p className="eyebrow">
                      DVP <span className="php-exchange">HOSE</span>
                    </p>
                    <h1>{t.title}</h1>
                    <p>{t.intro}</p>
                  </div>
                </div>
                <div className="php-hero-meta-pills">
                  <span className="php-report-location">
                    <MapPin size={14} />
                    {vi ? 'Hải Phòng · Miền Bắc' : 'Hai Phong · Northern Vietnam'}
                  </span>
                  <span className="php-hero-sync-pill">
                    <Clock3 size={13} />
                    {vi ? 'Nguồn: Cảng vụ HH Hải Phòng' : 'Source: Hai Phong Maritime Admin'}
                  </span>
                </div>
              </div>

              <div
                className="php-hero-terminals"
                aria-label={
                  vi ? 'Cụm cảng container bán đảo Đình Vũ' : 'Dinh Vu peninsula container terminals'
                }
              >
                {DINH_VU_CORRIDOR_PEERS.map(peer => (
                  <span key={peer.code} className="php-hero-terminal-pill">
                    <i style={{ background: peer.color }} />
                    {peer.name}
                    {peer.isDvp ? ' · DVP' : ''}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </FadeInView>

        <DvpDetailTabs
          locale={locale}
          tabContent={{
            'dvp-overview': overviewPanel,
            'dvp-corridor': corridorPanel,
          }}
        />
      </main>

      <SiteFooter locale={locale} year={currentYear} />
    </div>
  );
}
