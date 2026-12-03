import Image from 'next/image';
import Link from 'next/link';
import {
  AlertTriangle,
  Anchor,
  ArrowLeft,
  ArrowUpRight,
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
import { PDN_PUBLIC_SOURCE, type PdnGoDauTerminal } from '@/lib/pdn/presentation';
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
  todayArrivals?: PdnTodayArrivalsResult;
  todayLoadError?: boolean;
}) {
  const t = pdnMessages(locale);
  const vi = locale === 'vi';
  const otherLocale: Locale = vi ? 'en' : 'vi';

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

  const totalGoDauBDwt = clusterMonths.reduce((s, m) => s + (m.goDauB.dwt ?? 0), 0);
  const totalGoDauBCalls = clusterMonths.reduce((s, m) => s + m.goDauB.calls, 0);
  const totalGoDauADwt = clusterMonths.reduce((s, m) => s + (m.goDauA.dwt ?? 0), 0);
  const totalGoDauACalls = clusterMonths.reduce((s, m) => s + m.goDauA.calls, 0);

  const renderCargoCards = (breakdown: PdnCargoBreakdown, title: string, eyebrow: string) => {
    const sum = breakdown.dry + breakdown.liquid + breakdown.general;
    const pct = (val: number) =>
      sum > 0 ? `${Math.round((val / sum) * 100)}%` : '0%';
    return (
      <section className="pdn-cargo-section">
        <div className="terminal-ownership-heading">
          <div>
            <p className="eyebrow">{eyebrow}</p>
            <h3>{title}</h3>
          </div>
          <span className="terminal-ownership-total">
            <Package size={14} />
            {fmt(Math.round(sum))} {vi ? 'tấn khai báo' : 'declared tonnes'}
          </span>
        </div>
        <div className="pdn-cargo-grid">
          <div className="pdn-cargo-card">
            <span>{t.cargoDry}</span>
            <strong>{fmt(Math.round(breakdown.dry))} {vi ? 'tấn' : 't'}</strong>
            <small>{pct(breakdown.dry)} {vi ? 'tổng sản lượng khai báo' : 'of declared tonnage'}</small>
          </div>
          <div className="pdn-cargo-card">
            <span>{t.cargoLiquid}</span>
            <strong>{fmt(Math.round(breakdown.liquid))} {vi ? 'tấn' : 't'}</strong>
            <small>{pct(breakdown.liquid)} {vi ? 'tổng sản lượng khai báo' : 'of declared tonnage'}</small>
          </div>
          <div className="pdn-cargo-card">
            <span>{t.cargoGeneral}</span>
            <strong>{fmt(Math.round(breakdown.general))} {vi ? 'tấn' : 't'}</strong>
            <small>{pct(breakdown.general)} {vi ? 'tổng sản lượng khai báo' : 'of declared tonnage'}</small>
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

          {zoneBerths.length > 0 && (
            <div className="pdn-berth-chips" aria-label={vi ? 'Phân bổ theo cầu' : 'Per-berth totals'}>
              {zoneBerths.map(b => (
                <div className="pdn-berth-chip" key={`${b.terminalCode}-${b.berthCode}`}>
                  <strong>{vi ? `Cầu ${b.berthCode}` : `Berth ${b.berthCode}`}</strong>
                  <span>
                    {fmt(b.calls)} {vi ? 'lượt' : 'calls'} · {b.dwt !== null ? `${compact(b.dwt)} DWT` : '—'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <PdnClusterChart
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
      {loadError && (
        <div className="php-report-error" role="alert">
          <AlertTriangle size={16} />
          <span>{t.loadError}</span>
        </div>
      )}

      <div className="php-kpi-grid">
        <div className="php-kpi-card">
          <span className="php-kpi-label">
            <TrendingUp size={14} />
            {t.totalDwt}
          </span>
          <strong>{report.totalDwt !== null ? compact(report.totalDwt) : '—'}</strong>
          <span className="php-kpi-sub">
            {report.totalDwt !== null ? `${fmt(report.totalDwt)} DWT` : '—'}
          </span>
        </div>

        <div className="php-kpi-card">
          <span className="php-kpi-label">
            <Ship size={14} />
            {t.totalCalls}
          </span>
          <strong>{fmt(report.totalCalls)}</strong>
          <span className="php-kpi-sub">
            {vi
              ? `Gò Dầu B: ${fmt(totalGoDauBCalls)} · Gò Dầu A: ${fmt(totalGoDauACalls)}`
              : `Go Dau B: ${fmt(totalGoDauBCalls)} · Go Dau A: ${fmt(totalGoDauACalls)}`}
          </span>
        </div>

        <div className="php-kpi-card">
          <span className="php-kpi-label">
            <Anchor size={14} />
            {t.avgDwt}
          </span>
          <strong>{avgDwtPerCall !== null ? `${fmt(avgDwtPerCall)} DWT` : '—'}</strong>
          <span className="php-kpi-sub">
            {vi ? 'Tàu biển & pha sông biển VR-SB' : 'Ocean & VR-SB coastal vessels'}
          </span>
        </div>

        <div className="php-kpi-card">
          <span className="php-kpi-label">
            <Package size={14} />
            {t.declaredTonnes}
          </span>
          <strong>{cargoSummary.totalTonnes > 0 ? compact(cargoSummary.totalTonnes) : '—'}</strong>
          <span className="php-kpi-sub">
            {cargoSummary.totalTonnes > 0
              ? `${fmt(Math.round(cargoSummary.totalTonnes))} ${t.declaredTonnesSub}`
              : t.declaredTonnesSub}
          </span>
        </div>
      </div>

      <PdnTodayArrivals
        locale={locale}
        day={today}
        data={todayArrivals}
        loadError={todayLoadError}
      />

      <PdnClusterChart
        locale={locale}
        year={year}
        months={clusterMonths}
        loadError={loadError}
      />

      {renderCargoCards(
        cargoSummary.byGroup,
        vi ? `Cơ cấu hàng hóa khai báo Cụm Gò Dầu (${year})` : `Go Dau declared cargo mix (${year})`,
        vi ? 'SẢN LƯỢNG HÀNG KHAI BÁO (VMA CARGOLIST)' : 'DECLARED CARGO TONNAGE (VMA CARGOLIST)',
      )}

      <section className="php-table-card" aria-labelledby="pdn-monthly-table-title">
        <div className="php-table-head">
          <div>
            <p className="eyebrow">
              {vi ? 'BẢNG DỮ LIỆU 12 THÁNG · GÒ DẦU A & B' : '12-MONTH BREAKDOWN · GO DAU A & B'}
            </p>
            <h2 id="pdn-monthly-table-title">{t.tableTitle}</h2>
          </div>
        </div>
        <div className="php-table-wrap">
          <Table className="php-monthly-table">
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
                    {m.declaredTonnes > 0 ? fmt(Math.round(m.declaredTonnes)) : '—'}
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
                  {fmt(totalGoDauBDwt)} ({fmt(totalGoDauBCalls)})
                </TableCell>
                <TableCell className="text-right font-mono">
                  {fmt(totalGoDauADwt)} ({fmt(totalGoDauACalls)})
                </TableCell>
                <TableCell className="text-right font-mono font-semibold">
                  {fmt(report.totalDwt)}
                </TableCell>
                <TableCell className="text-right font-mono">{fmt(report.totalCalls)}</TableCell>
                <TableCell className="text-right font-mono">
                  {cargoSummary.totalTonnes > 0 ? fmt(Math.round(cargoSummary.totalTonnes)) : '—'}
                </TableCell>
                <TableCell className="text-right font-mono">
                  {clusterMonths.reduce((s, m) => s + m.daysAvailable, 0)}
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </div>
      </section>

      <PdnProfile locale={locale} />
    </>
  );

  return (
    <div className="port-site php-report-site pdn-report-site">
      <header className="home-header">
        <SiteBrand locale={locale} />
        <div className="home-header-actions">
          <ThemeToggle locale={locale} />
          <Link
            className="locale-switch"
            href={`/${otherLocale}/ports/PDN${year !== currentYear ? `?year=${year}` : ''}`}
          >
            {otherLocale.toUpperCase()}
          </Link>
          {user && <AccountMenu user={user} locale={locale} />}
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
                  <a
                    href={PDN_PUBLIC_SOURCE}
                    target="_blank"
                    rel="noreferrer"
                    className="php-source-pill"
                  >
                    <Anchor size={13} />
                    {t.sourceName}
                    <ArrowUpRight size={13} />
                  </a>
                  {metadata.lastDay && (
                    <span className="php-source-pill">
                      <CalendarDays size={13} />
                      {vi ? 'Dữ liệu đến' : 'Data through'} {formatDate(metadata.lastDay)}
                    </span>
                  )}
                  {metadata.updatedAt && (
                    <span className="php-source-pill">
                      <Clock3 size={13} />
                      {formatDate(metadata.updatedAt)}
                    </span>
                  )}
                </div>
              </div>

              <div className="php-hero-bottom">
                <span className="php-hero-location">
                  <MapPin size={14} />
                  {vi
                    ? 'Cụm Gò Dầu A & B (Sông Thị Vải) · Long Bình Tân (Sông Đồng Nai)'
                    : 'Go Dau A & B (Thi Vai River) · Long Binh Tan (Dong Nai River)'}
                </span>
                <ReportYearSelect
                  locale={locale}
                  year={year}
                  currentYear={currentYear}
                  label={t.yearLabel}
                />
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

      <SiteFooter locale={locale} year={today.slice(0, 4)} />
    </div>
  );
}
