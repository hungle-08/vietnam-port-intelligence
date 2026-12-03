import Image from 'next/image';
import Link from 'next/link';
import {
  AlertTriangle,
  Anchor,
  ArrowLeft,
  CalendarDays,
  Clock3,
  Info,
  MapPin,
  Package,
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
import { pdnMessages } from '@/lib/pdn/messages';
import type { aggregatePdnMonths, PdnClusterMonth } from '@/lib/pdn/monthly';
import { PDN_ZONES, type PdnGoDauTerminal } from '@/lib/pdn/presentation';
import { PDN_PORT_PROFILE } from '@/lib/pdn/profile';
import type {
  PdnBerthTotal,
  PdnCargoBreakdown,
  PdnCargoSummary,
  PdnReportMetadata,
  PdnTodayArrivalsResult,
} from '@/lib/pdn/queries';
import { PdnClusterChart } from './pdn-cluster-chart';
import { PdnDetailTabs } from './pdn-detail-tabs';
import { PdnLongBinhTan } from './pdn-long-binh-tan';
import { PdnProfile } from './pdn-profile';
import { PdnTodayArrivals } from './pdn-today-arrivals';
import { ReportYearSelect } from './report-year-select';
import '@/components/home/home-overview.css';
import './php-report.css';
import './port-report-theme.css';
import './terminal-detail.css';
import './pdn-report.css';

type Report = ReturnType<typeof aggregatePdnMonths>;

export function PdnReport({
  locale,
  today,
  year,
  currentYear,
  report,
  clusterMonths,
  berthTotals,
  cargoSummary,
  metadata,
  user = null,
  loadError = false,
  cargoLoadError = false,
  todayArrivals = { available: false, observedAt: null, arrivals: [] },
  todayLoadError = false,
}: {
  locale: Locale;
  today: string;
  year: number;
  currentYear: number;
  report: Report;
  clusterMonths: PdnClusterMonth[];
  berthTotals: PdnBerthTotal[];
  cargoSummary: PdnCargoSummary;
  metadata: PdnReportMetadata;
  user?: AccountUser | null;
  loadError?: boolean;
  cargoLoadError?: boolean;
  todayArrivals?: PdnTodayArrivalsResult;
  todayLoadError?: boolean;
}) {
  const t = pdnMessages(locale);
  const vi = locale === 'vi';

  const fmt = (value: number | null) =>
    value === null
      ? '—'
      : new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', { maximumFractionDigits: 1 }).format(value);
  const compact = (value: number) =>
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

  const daysCovered = clusterMonths.reduce((s, m) => s + m.daysAvailable, 0);
  const totalGoDauBDwt = clusterMonths.reduce((s, m) => s + (m.goDauB.dwt ?? 0), 0);
  const totalGoDauBCalls = clusterMonths.reduce((s, m) => s + m.goDauB.calls, 0);
  const totalGoDauADwt = clusterMonths.reduce((s, m) => s + (m.goDauA.dwt ?? 0), 0);
  const totalGoDauACalls = clusterMonths.reduce((s, m) => s + m.goDauA.calls, 0);

  const renderCargoCards = (breakdown: PdnCargoBreakdown, title: string, eyebrow: string) => {
    if (loadError || cargoLoadError) {
      return (
        <section className="pdn-cargo-section">
          <div className="terminal-ownership-heading">
            <div>
              <p className="eyebrow">{eyebrow}</p>
              <h3>{title}</h3>
            </div>
          </div>
          <div className="php-report-error" role="alert">
            <AlertTriangle size={16} />
            <span>
              {vi
                ? 'Không thể tải dữ liệu sản lượng hàng hóa khai báo (VMA Cargolist).'
                : 'Could not load declared cargo tonnage (VMA Cargolist).'}
            </span>
          </div>
        </section>
      );
    }

    const sum = breakdown.dry + breakdown.liquid + breakdown.general;
    const pct = (val: number) => (sum > 0 ? `${Math.round((val / sum) * 100)}%` : '0%');
    return (
      <section className="pdn-cargo-section">
        <div className="terminal-ownership-heading">
          <div>
            <p className="eyebrow">{eyebrow}</p>
            <h3>{title}</h3>
          </div>
          <span>
            {fmt(Math.round(sum))} {vi ? 'tấn khai báo' : 'declared tonnes'}
          </span>
        </div>
        <div className="pdn-cargo-grid">
          <div className="pdn-cargo-card">
            <span>{t.cargoDry}</span>
            <strong>
              {fmt(Math.round(breakdown.dry))} {vi ? 'tấn' : 't'}
            </strong>
            <small>
              {pct(breakdown.dry)} {vi ? 'tổng sản lượng khai báo' : 'of declared tonnage'}
            </small>
          </div>
          <div className="pdn-cargo-card">
            <span>{t.cargoLiquid}</span>
            <strong>
              {fmt(Math.round(breakdown.liquid))} {vi ? 'tấn' : 't'}
            </strong>
            <small>
              {pct(breakdown.liquid)} {vi ? 'tổng sản lượng khai báo' : 'of declared tonnage'}
            </small>
          </div>
          <div className="pdn-cargo-card">
            <span>{t.cargoGeneral}</span>
            <strong>
              {fmt(Math.round(breakdown.general))} {vi ? 'tấn' : 't'}
            </strong>
            <small>
              {pct(breakdown.general)} {vi ? 'tổng sản lượng khai báo' : 'of declared tonnage'}
            </small>
          </div>
        </div>
      </section>
    );
  };

  const renderZonePanel = (zone: PdnGoDauTerminal) => {
    const zProfile = PDN_PORT_PROFILE.zoneProfiles[zone];
    const zoneBerths = berthTotals.filter(b => b.terminalCode === zone);
    const zoneCargo = cargoSummary.byZone[zone];

    return (
      <>
        <section className="pdn-zone-summary">
          <div className="terminal-ownership-heading">
            <div>
              <p className="eyebrow">
                {zone === 'PDN_GO_DAU_B' ? 'BC187 · SÔNG THỊ VẢI' : 'BC186 · SÔNG THỊ VẢI'}
              </p>
              <h3>{zProfile.title[locale]}</h3>
            </div>
          </div>
          <p className="terminal-profile-location">
            <MapPin size={14} />
            {zProfile.river[locale]}
          </p>
          <dl className="pdn-specs-grid">
            <div className="pdn-spec-card">
              <dt>{vi ? 'Hệ thống cầu bến' : 'Berth configuration'}</dt>
              <dd>
                <strong>{zProfile.berths[locale]}</strong>
              </dd>
            </div>
            <div className="pdn-spec-card">
              <dt>{vi ? 'Cỡ tàu tiếp nhận' : 'Vessel capacity'}</dt>
              <dd>
                <strong>{zProfile.maxVessel[locale]}</strong>
              </dd>
            </div>
            <div className="pdn-spec-card">
              <dt>{vi ? 'Nhóm hàng chủ lực' : 'Core cargo profile'}</dt>
              <dd>
                <span>{zProfile.cargoFocus[locale]}</span>
              </dd>
            </div>
          </dl>

          {!loadError && zoneBerths.length > 0 && (
            <div
              className="pdn-berth-chips"
              aria-label={vi ? 'Phân bổ theo cầu' : 'Per-berth totals'}
            >
              {zoneBerths.map(b => (
                <div className="pdn-berth-chip" key={`${b.terminalCode}-${b.berthCode}`}>
                  <strong>{vi ? `Cầu ${b.berthCode}` : `Berth ${b.berthCode}`}</strong>
                  <span>
                    {fmt(b.calls)} {vi ? 'lượt' : 'calls'} ·{' '}
                    {b.dwt !== null ? `${compact(b.dwt)} DWT` : '—'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <PdnClusterChart
          key={`${zone}-${year}`}
          locale={locale}
          year={year}
          months={clusterMonths}
          focusZone={zone}
          loadError={loadError}
        />

        {renderCargoCards(
          zoneCargo,
          vi
            ? `Cơ cấu hàng hóa khai báo — ${zone === 'PDN_GO_DAU_B' ? 'Gò Dầu B' : 'Gò Dầu A'} (${year})`
            : `Declared cargo mix — ${zone === 'PDN_GO_DAU_B' ? 'Go Dau B' : 'Go Dau A'} (${year})`,
          vi ? 'CƠ CẤU HÀNG HÓA (VMA CARGOLIST)' : 'CARGO MIX (VMA CARGOLIST)',
        )}
      </>
    );
  };

  const overviewContent = (
    <>
      <div className="php-report-toolbar">
        <ReportYearSelect
          key={year}
          locale={locale}
          year={year}
          currentYear={currentYear}
          portPath="PDN"
        />
        {metadata.lastDay && (
          <span className="php-toolbar-updated">
            <CalendarDays size={14} />
            {vi ? 'Dữ liệu đến' : 'Data through'} {formatDate(metadata.lastDay)}
          </span>
        )}
      </div>

      {loadError ? (
        <div className="php-report-error" role="alert">
          <AlertTriangle size={16} />
          <span>{t.loadError}</span>
        </div>
      ) : (
        <>
          <div className="php-report-summary php-report-summary-4">
            <div>
              <TrendingUp size={18} />
              <span>{t.totalDwt}</span>
              <strong>{report.totalDwt !== null ? compact(report.totalDwt) : '—'}</strong>
              <em className="php-kpi-meta">
                {report.totalDwt !== null ? `${fmt(report.totalDwt)} DWT` : '—'}
              </em>
            </div>

            <div>
              <Ship size={18} />
              <span>{t.totalCalls}</span>
              <strong>{fmt(report.totalCalls)}</strong>
              <em className="php-kpi-meta">
                {vi
                  ? `Gò Dầu B: ${fmt(totalGoDauBCalls)} · Gò Dầu A: ${fmt(totalGoDauACalls)}`
                  : `Go Dau B: ${fmt(totalGoDauBCalls)} · Go Dau A: ${fmt(totalGoDauACalls)}`}
              </em>
            </div>

            <div>
              <Anchor size={18} />
              <span>{t.avgDwt}</span>
              <strong>{avgDwtPerCall !== null ? `${fmt(avgDwtPerCall)} DWT` : '—'}</strong>
              <em className="php-kpi-meta">
                {vi ? 'Tàu biển & pha sông biển VR-SB' : 'Ocean & VR-SB coastal vessels'}
              </em>
            </div>

            <div>
              <Package size={18} />
              <span>{t.declaredTonnes}</span>
              <strong>
                {!cargoLoadError && cargoSummary.totalTonnes > 0
                  ? compact(cargoSummary.totalTonnes)
                  : '—'}
              </strong>
              <em className="php-kpi-meta">
                {cargoLoadError
                  ? vi
                    ? 'Lỗi tải dữ liệu hàng hóa'
                    : 'Cargo feed error'
                  : cargoSummary.totalTonnes > 0
                    ? `${fmt(Math.round(cargoSummary.totalTonnes))} ${t.declaredTonnesSub}`
                    : t.declaredTonnesSub}
              </em>
            </div>
          </div>

          <PdnTodayArrivals
            locale={locale}
            day={today}
            data={todayArrivals}
            loadError={todayLoadError}
          />

          <section className="php-monthly" aria-labelledby="pdn-monthly-table-title">
            <div className="php-monthly-heading">
              <div>
                <p className="eyebrow">
                  {vi ? 'DỮ LIỆU THEO THÁNG · GÒ DẦU A & B' : 'MONTHLY DATA · GO DAU A & B'}
                </p>
                <h2 id="pdn-monthly-table-title">{t.tableTitle}</h2>
              </div>
              <span className="php-section-year">{year}</span>
            </div>

            {!report.hasData && (
              <div className="php-no-data" role="status">
                <CalendarDays size={22} />
                <div>
                  <strong>
                    {vi ? `Chưa có dữ liệu năm ${year}` : `No data recorded for ${year}`}
                  </strong>
                  <p>
                    {vi
                      ? 'Chọn năm khác để xem dữ liệu tàu Cụm Gò Dầu đã được lưu.'
                      : 'Select another year to view stored Go Dau cluster data.'}
                  </p>
                </div>
              </div>
            )}

            <PdnClusterChart
              key={`cluster-${year}`}
              locale={locale}
              year={year}
              months={clusterMonths}
              loadError={loadError}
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
              <Table aria-label={`${t.tableTitle} ${year}`}>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t.colMonth}</TableHead>
                    <TableHead className="text-right">{t.colGoDauB}</TableHead>
                    <TableHead className="text-right">{t.colGoDauA}</TableHead>
                    <TableHead className="text-right">{t.colTotalDwt}</TableHead>
                    <TableHead className="text-right">{t.colCalls}</TableHead>
                    <TableHead className="text-right">{t.colTonnes}</TableHead>
                    <TableHead className="text-right">{t.colCoverage}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {clusterMonths.map(m => (
                    <TableRow key={m.month}>
                      <TableCell className="font-mono">
                        {vi ? `Tháng ${m.month}` : `Month ${m.month}`}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {m.daysAvailable > 0
                          ? `${fmt(m.goDauB.dwt)} (${fmt(m.goDauB.calls)})`
                          : '—'}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {m.daysAvailable > 0
                          ? `${fmt(m.goDauA.dwt)} (${fmt(m.goDauA.calls)})`
                          : '—'}
                      </TableCell>
                      <TableCell className="text-right font-mono font-semibold">
                        {m.daysAvailable > 0 ? fmt(m.totalDwt) : '—'}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {m.daysAvailable > 0 ? fmt(m.totalCalls) : '—'}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {!cargoLoadError && m.declaredTonnes > 0
                          ? fmt(Math.round(m.declaredTonnes))
                          : '—'}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {m.daysExpected > 0 ? `${m.daysAvailable}/${m.daysExpected}` : '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell>{t.totalRow}</TableCell>
                    <TableCell className="text-right font-mono">
                      {report.hasData ? `${fmt(totalGoDauBDwt)} (${fmt(totalGoDauBCalls)})` : '—'}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {report.hasData ? `${fmt(totalGoDauADwt)} (${fmt(totalGoDauACalls)})` : '—'}
                    </TableCell>
                    <TableCell className="text-right font-mono font-semibold">
                      {fmt(report.totalDwt)}
                    </TableCell>
                    <TableCell className="text-right font-mono">{fmt(report.totalCalls)}</TableCell>
                    <TableCell className="text-right font-mono">
                      {!cargoLoadError && cargoSummary.totalTonnes > 0
                        ? fmt(Math.round(cargoSummary.totalTonnes))
                        : '—'}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {daysCovered > 0 ? daysCovered : '—'}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
          </section>

          {renderCargoCards(
            cargoSummary.byGroup,
            vi
              ? `Cơ cấu hàng hóa khai báo Cụm Gò Dầu (${year})`
              : `Go Dau declared cargo mix (${year})`,
            vi ? 'SẢN LƯỢNG HÀNG KHAI BÁO (VMA CARGOLIST)' : 'DECLARED CARGO TONNAGE (VMA CARGOLIST)',
          )}
        </>
      )}

      <PdnProfile locale={locale} />
    </>
  );

  return (
    <div className="port-site php-report-site pdn-report-site">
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
                  href={`/${l}/ports/PDN${year !== currentYear ? `?year=${year}` : ''}`}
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
              src={PDN_PORT_PROFILE.photo}
              alt={
                vi
                  ? 'Toàn cảnh Cụm cảng Gò Dầu (Cảng Đồng Nai · PDN) ven sông Thị Vải'
                  : 'Aerial view of Go Dau Port cluster (Dong Nai Port · PDN) on the Thi Vai River'
              }
              fill
              preload
              sizes="(min-width: 1200px) 1312px, 100vw"
              className="php-hero-banner-img"
            />
            <div className="php-hero-banner-scrim" aria-hidden="true" />
            <div className="php-hero-banner-inner">
              <div className="php-hero-top">
                <div className="php-company">
                  <span className="php-company-mark">
                    <BrandLogo size={28} />
                    <span>PDN</span>
                  </span>
                  <div>
                    <p className="eyebrow">
                      PDN <span className="php-exchange">HOSE</span>
                    </p>
                    <h1>{t.title}</h1>
                    <p>{t.intro}</p>
                  </div>
                </div>
                <div className="php-hero-meta-pills">
                  <span className="php-report-location">
                    <MapPin size={14} />
                    {vi ? 'Đồng Nai · Miền Nam' : 'Dong Nai · Southern Vietnam'}
                  </span>
                  <span className="php-hero-sync-pill">
                    <Clock3 size={13} />
                    {vi ? 'Nguồn: Cảng vụ HH Đồng Nai' : 'Source: Dong Nai Maritime Admin'}
                  </span>
                </div>
              </div>

              <div
                className="php-hero-terminals"
                aria-label={vi ? 'Các phân khu cảng PDN' : 'PDN port zones'}
              >
                {PDN_ZONES.map(zone => (
                  <span key={zone.code} className="php-hero-terminal-pill">
                    <i style={{ background: zone.color }} />
                    {vi ? zone.vi : zone.en} · {zone.harbourCode}
                  </span>
                ))}
                <span className="php-hero-terminal-pill">
                  <i style={{ background: 'var(--port-ink-muted)' }} />
                  {vi ? 'Long Bình Tân (hồ sơ cơ bản)' : 'Long Binh Tan (basic info)'}
                </span>
              </div>
            </div>
          </div>
        </FadeInView>

        <div className="pdn-scope-banner" role="note">
          <Info size={18} />
          <div>
            <strong>{t.scopeBannerTitle}</strong>
            <p>{t.scopeBannerBody}</p>
          </div>
        </div>

        <PdnDetailTabs
          locale={locale}
          overviewContent={overviewContent}
          goDauBContent={renderZonePanel('PDN_GO_DAU_B')}
          goDauAContent={renderZonePanel('PDN_GO_DAU_A')}
          longBinhTanContent={<PdnLongBinhTan locale={locale} />}
        />
      </main>

      <SiteFooter locale={locale} year={currentYear} />
    </div>
  );
}
