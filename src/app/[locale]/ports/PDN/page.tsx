import type { Metadata } from 'next';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { PageSkeleton } from '@/components/loading/skeletons';
import { PdnReport } from '@/components/ports/pdn-report';
import { requireUser } from '@/lib/auth/session';
import { isLocale, type Locale } from '@/lib/i18n';
import { vietnamDay } from '@/lib/php/config';
import { pdnMessages } from '@/lib/pdn/messages';
import {
  aggregatePdnClusterMonths,
  aggregatePdnMonths,
  resolveReportYear,
} from '@/lib/pdn/monthly';
import {
  getPdnCargoSummary,
  getPdnDailyData,
  getPdnReportMetadata,
  getPdnTodayArrivals,
  type PdnBerthTotal,
  type PdnCargoSummary,
  type PdnReportMetadata,
  type PdnTodayArrivalsResult,
} from '@/lib/pdn/queries';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = pdnMessages(locale);
  return {
    title: `${t.title} | Vietnam Port Intelligence`,
    description: t.intro,
    alternates: { languages: { vi: '/vi/ports/PDN', en: '/en/ports/PDN' } },
  };
}

async function PdnReportContent({
  locale,
  searchParams,
}: {
  locale: Locale;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const user = await requireUser(locale);
  const query = await searchParams;
  const now = new Date();
  const today = vietnamDay(now);
  const currentYear = Number(today.slice(0, 4));
  const year = resolveReportYear(query.year, now);
  const from = `${year}-01-01`;
  const to = today < `${year}-12-31` ? today : `${year}-12-31`;

  let days: Awaited<ReturnType<typeof getPdnDailyData>>['days'] = [];
  let zoneDaily: Awaited<ReturnType<typeof getPdnDailyData>>['zoneDaily'] = [];
  let berthTotals: PdnBerthTotal[] = [];
  let cargoSummary: PdnCargoSummary = {
    totalTonnes: 0,
    byGroup: { dry: 0, liquid: 0, general: 0 },
    byZone: {
      PDN_GO_DAU_B: { dry: 0, liquid: 0, general: 0 },
      PDN_GO_DAU_A: { dry: 0, liquid: 0, general: 0 },
    },
    monthly: [],
  };
  let metadata: PdnReportMetadata = { lastDay: null, updatedAt: null };
  let todayArrivals: PdnTodayArrivalsResult = { available: false, observedAt: null, arrivals: [] };
  let loadError = false;
  let cargoLoadError = false;
  let todayLoadError = false;

  const [dailyRes, cargoRes, metaRes, todayRes] = await Promise.allSettled([
    getPdnDailyData(from, to),
    getPdnCargoSummary(from, to),
    getPdnReportMetadata(year, today),
    getPdnTodayArrivals(today),
  ]);

  if (dailyRes.status === 'fulfilled') {
    days = dailyRes.value.days;
    zoneDaily = dailyRes.value.zoneDaily;
    berthTotals = dailyRes.value.berthTotals;
  } else {
    loadError = true;
  }

  if (cargoRes.status === 'fulfilled') {
    cargoSummary = cargoRes.value;
  } else {
    cargoLoadError = true;
  }

  if (metaRes.status === 'fulfilled') {
    metadata = metaRes.value;
  }

  if (todayRes.status === 'fulfilled') {
    todayArrivals = todayRes.value;
  } else {
    todayLoadError = true;
  }

  const report = aggregatePdnMonths(days, year, today);
  const clusterMonths = aggregatePdnClusterMonths(
    days,
    zoneDaily,
    cargoSummary.monthly,
    year,
    today,
  );

  return (
    <PdnReport
      locale={locale}
      today={today}
      year={year}
      currentYear={currentYear}
      report={report}
      clusterMonths={clusterMonths}
      berthTotals={berthTotals}
      cargoSummary={cargoSummary}
      metadata={metadata}
      user={user}
      loadError={loadError}
      cargoLoadError={cargoLoadError}
      todayArrivals={todayArrivals}
      todayLoadError={todayLoadError}
    />
  );
}

export default async function PdnPortPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<PageSkeleton locale={locale} variant="php" />}>
      <PdnReportContent locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}
