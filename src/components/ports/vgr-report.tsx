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
import { DINH_VU_CORRIDOR_PEERS } from '@/lib/dvp/presentation';
import { vgrMessages } from '@/lib/vgr/messages';
import type { aggregateVgrMonths, VgrCorridorMonth } from '@/lib/vgr/monthly';
import { VGR_PUBLIC_SOURCE } from '@/lib/vgr/presentation';
import { VGR_PORT_PROFILE } from '@/lib/vgr/profile';
import type { VgrReportMetadata, VgrTodayArrivalsResult } from '@/lib/vgr/queries';
import { DinhVuCorridorChart } from './dinh-vu-corridor-chart';
import { ReportYearSelect } from './report-year-select';
import { TerminalDwtChart } from './terminal-dwt-chart';
import { VgrDetailTabs } from './vgr-detail-tabs';
import { VgrMonthlyChart } from './vgr-monthly-chart';
import { VgrProfile } from './vgr-profile';
import { VgrTodayArrivals } from './vgr-today-arrivals';
import '@/components/home/home-overview.css';
import './php-report.css';
import './port-report-theme.css';
import './dvp-report.css';
import './vgr-report.css';

type Report = ReturnType<typeof aggregateVgrMonths>;

export function VgrReport({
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
  corridorMonths: VgrCorridorMonth[];
  historyMonths?: TerminalMonth[];
  metadata: VgrReportMetadata;
  user?: AccountUser | null;
  loadError?: boolean;
  todayArrivals?: VgrTodayArrivalsResult;
  todayLoadError?: boolean;
}) {
  const t = vgrMessages(locale);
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
      <VgrProfile locale={locale} />

      <VgrTodayArrivals
        locale={locale}
        day={today}
        data={todayArrivals}
        loadError={todayLoadError}
      />

      {loadError ? (
        <section className="php-report-error" role="alert">
          <p>{t.error}</p>
          <Link href={`/${locale}/ports/VGR?year=${year}`}>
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
                  ? 'DWT và lượt tàu vào theo kế hoạch · Cảng Xanh VIP (VIP GREEN PORT)'
                  : 'Planned inbound vessel DWT and arrivals · VIP Greenport (VIP GREEN PORT)'}
              </p>
            </div>
            <ReportYearSelect
              key={year}
              year={year}
              currentYear={currentYear}
              locale={locale}
              portPath="VGR"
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
                  {vi ? `${daysCovered} ngày toàn vùng` : `${daysCovered} regional days`}
                </em>
              )}
            </div>
          </div>

          <div className="php-metric-definition">
            <Info size={15} />
            <p>{t.definition}</p>
          </div>

          <section className="php-monthly" aria-labelledby="vgr-monthly-title">
            <div className="php-monthly-heading">
              <div>
                <p className="eyebrow">{vi ? 'DỮ LIỆU THEO THÁNG' : 'MONTHLY DATA'}</p>
                <h2 id="vgr-monthly-title">{t.monthlyTitle}</h2>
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

            <VgrMonthlyChart key={year} locale={locale} year={year} months={report.months} />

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
                            <span
                              className="php-missing-dwt"
                              title={`${month.missingDwt} ${t.missing}`}
                            >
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
              <a href={VGR_PUBLIC_SOURCE} target="_blank" rel="noreferrer">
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
              color={VGR_PORT_PROFILE.color}
              months={historyMonths}
            />
          )}
        </>
      )}
    </>
  );

  const corridorPanel = (
    <DinhVuCorridorChart
      key={`vgr-corridor-${year}`}
      locale={locale}
      year={year}
      months={corridorMonths}
      highlightPeer="VIP GREEN PORT"
      loadError={loadError}
    />
  );

  return (
    <div className="port-site php-report-site vgr-report-site">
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
                  href={`/${l}/ports/VGR?year=${year}`}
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
              src={VGR_PORT_PROFILE.photo}
              alt={
                vi
                  ? 'Toàn cảnh Cảng Xanh VIP (VGR) tại KKT Đình Vũ – Cát Hải, Hải Phòng'
                  : 'Aerial view of VIP Greenport (VGR), Hai Phong'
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
                    <span>VGR</span>
                  </span>
                  <div>
                    <p className="eyebrow">
                      VGR <span className="php-exchange">UPCOM</span>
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
                    {peer.code === 'VIP GREEN PORT' ? ' · VGR' : ''}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </FadeInView>

        <VgrDetailTabs
          locale={locale}
          tabContent={{
            'vgr-overview': overviewPanel,
            'vgr-corridor': corridorPanel,
          }}
        />
      </main>

      <SiteFooter locale={locale} year={currentYear} />
    </div>
  );
}
