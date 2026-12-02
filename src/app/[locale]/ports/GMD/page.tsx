import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import type { Metadata } from 'next';
import { PageSkeleton } from '@/components/loading/skeletons';
import { isLocale, type Locale } from '@/lib/i18n';
import { requireUser } from '@/lib/auth/session';
import { vietnamDay } from '@/lib/php/config';
import { gmdMessages } from '@/lib/gmd/messages';
import {
  aggregateCaiMepMonths,
  aggregateGmdContributions,
  aggregateGmdMonths,
  resolveReportYear,
} from '@/lib/gmd/monthly';
import {
  getGmdDailyData,
  getGmdReportMetadata,
  getGmdTodayArrivals,
} from '@/lib/gmd/queries';
import { GmdReport } from '@/components/ports/gmd-report';

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return {
    title: `GMD · ${gmdMessages(locale).title} | Vietnam Port Intelligence`,
    description: gmdMessages(locale).intro,
    alternates: { languages: { vi: '/vi/ports/GMD', en: '/en/ports/GMD' } },
  };
}

async function GmdReportContent({
  locale,
  searchParams,
}: {
  locale: Locale;
  searchParams: Props['searchParams'];
}) {
  await connection();
  const user = await requireUser(locale);
  const now = new Date();
  const asOf = vietnamDay(now);
  const year = resolveReportYear((await searchParams).year, now);
  const currentYear = Number(asOf.slice(0, 4));

  const todayPromise = getGmdTodayArrivals(asOf)
    .then(data => ({ data, error: false }))
    .catch(() => ({ data: { available: false, observedAt: null, arrivals: [] }, error: true }));

  let report = aggregateGmdMonths([], year, asOf);
  let ndvReport = aggregateGmdMonths([], year, asOf);
  let gemalinkReport = aggregateGmdMonths([], year, asOf);
  let contributions = aggregateGmdContributions([], [], year, asOf);
  let ndvContributions = aggregateGmdContributions([], [], year, asOf);
  let gemalinkContributions = aggregateGmdContributions([], [], year, asOf);
  let caiMepMonths = aggregateCaiMepMonths([], [], year, asOf);
  let metadata: Awaited<ReturnType<typeof getGmdReportMetadata>> = {
    lastDay: null,
    updatedAt: null,
    ndvLastDay: null,
    gemalinkLastDay: null,
  };
  let loadError = false;

  try {
    const [daily, details] = await Promise.all([
      getGmdDailyData(`${year}-01-01`, `${year}-12-31`),
      getGmdReportMetadata(year, asOf),
    ]);
    report = aggregateGmdMonths(daily.combinedDays, year, asOf);
    ndvReport = aggregateGmdMonths(daily.ndvDays, year, asOf);
    gemalinkReport = aggregateGmdMonths(daily.gemalinkDays, year, asOf);
    contributions = aggregateGmdContributions(daily.combinedDays, daily.siteDaily, year, asOf);
    ndvContributions = aggregateGmdContributions(
      daily.ndvDays,
      daily.siteDaily.filter(r => r.siteId === 'gmd-nam-dinh-vu'),
      year,
      asOf,
    );
    gemalinkContributions = aggregateGmdContributions(
      daily.gemalinkDays,
      daily.siteDaily.filter(r => r.siteId === 'gmd-gemalink'),
      year,
      asOf,
    );
    caiMepMonths = aggregateCaiMepMonths(daily.gemalinkDays, daily.caiMepDaily, year, asOf);
    metadata = details;
  } catch {
    loadError = true;
  }

  const today = await todayPromise;

  return (
    <GmdReport
      user={user}
      today={asOf}
      locale={locale}
      year={year}
      currentYear={currentYear}
      report={report}
      ndvReport={ndvReport}
      gemalinkReport={gemalinkReport}
      contributions={contributions}
      ndvContributions={ndvContributions}
      gemalinkContributions={gemalinkContributions}
      caiMepMonths={caiMepMonths}
      metadata={metadata}
      loadError={loadError}
      todayArrivals={today.data}
      todayLoadError={today.error}
    />
  );
}

export default async function Page({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<PageSkeleton locale={locale} variant="php" />}>
      <GmdReportContent locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}
