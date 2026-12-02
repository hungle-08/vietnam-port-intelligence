import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import type { Metadata } from 'next';
import { PageSkeleton } from '@/components/loading/skeletons';
import { isLocale, type Locale } from '@/lib/i18n';
import { requireUser } from '@/lib/auth/session';
import { vietnamDay } from '@/lib/php/config';
import { cdnMessages } from '@/lib/cdn/messages';
import {
  aggregateCdnBerthContributions,
  aggregateCdnMonths,
  resolveReportYear,
} from '@/lib/cdn/monthly';
import {
  getCdnBerthDailyMetrics,
  getCdnDailyMetrics,
  getCdnReportMetadata,
  getCdnTodayArrivals,
} from '@/lib/cdn/queries';
import { CdnReport } from '@/components/ports/cdn-report';

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return {
    title: `CDN · ${cdnMessages(locale).title} | Vietnam Port Intelligence`,
    description: cdnMessages(locale).intro,
    alternates: { languages: { vi: '/vi/ports/CDN', en: '/en/ports/CDN' } },
  };
}

async function CdnReportContent({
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

  const todayPromise = getCdnTodayArrivals(asOf)
    .then(data => ({ data, error: false }))
    .catch(() => ({ data: { available: false, observedAt: null, arrivals: [] }, error: true }));

  let report = aggregateCdnMonths([], year, asOf);
  let berthContributions = aggregateCdnBerthContributions([], [], year, asOf);
  let metadata: Awaited<ReturnType<typeof getCdnReportMetadata>> = {
    lastDay: null,
    updatedAt: null,
  };
  let loadError = false;

  try {
    const [days, details, berthDays] = await Promise.all([
      getCdnDailyMetrics(`${year}-01-01`, `${year}-12-31`),
      getCdnReportMetadata(year, asOf),
      getCdnBerthDailyMetrics(`${year}-01-01`, `${year}-12-31`),
    ]);
    report = aggregateCdnMonths(days, year, asOf);
    berthContributions = aggregateCdnBerthContributions(days, berthDays, year, asOf);
    metadata = details;
  } catch {
    loadError = true;
  }

  const today = await todayPromise;

  return (
    <CdnReport
      user={user}
      today={asOf}
      locale={locale}
      year={year}
      currentYear={currentYear}
      report={report}
      berthContributions={berthContributions}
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
      <CdnReportContent locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}
