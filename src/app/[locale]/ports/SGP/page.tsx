import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import type { Metadata } from 'next';
import { PageSkeleton } from '@/components/loading/skeletons';
import { isLocale, type Locale } from '@/lib/i18n';
import { requireUser } from '@/lib/auth/session';
import { vietnamDay } from '@/lib/php/config';
import { sgpMessages } from '@/lib/sgp/messages';
import {
  aggregateSgpContributions,
  aggregateSgpJvMonths,
  aggregateSgpMonths,
  resolveReportYear,
} from '@/lib/sgp/monthly';
import {
  getSgpDailyData,
  getSgpReportMetadata,
  getSgpTodayArrivals,
} from '@/lib/sgp/queries';
import { SgpReport } from '@/components/ports/sgp-report';

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return {
    title: `SGP · ${sgpMessages(locale).title} | Vietnam Port Intelligence`,
    description: sgpMessages(locale).intro,
    alternates: { languages: { vi: '/vi/ports/SGP', en: '/en/ports/SGP' } },
  };
}

async function SgpReportContent({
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

  const todayPromise = getSgpTodayArrivals(asOf)
    .then(data => ({ data, error: false }))
    .catch(() => ({ data: { available: false, observedAt: null, arrivals: [] }, error: true }));

  let report = aggregateSgpMonths([], year, asOf);
  let tanThuanReport = aggregateSgpMonths([], year, asOf);
  let hiepPhuocReport = aggregateSgpMonths([], year, asOf);
  let contributions = aggregateSgpContributions([], [], year, asOf);
  let tanThuanContributions = aggregateSgpContributions([], [], year, asOf);
  let hiepPhuocContributions = aggregateSgpContributions([], [], year, asOf);
  let jvMonths = aggregateSgpJvMonths([], [], year, asOf);
  let metadata: Awaited<ReturnType<typeof getSgpReportMetadata>> = {
    lastDay: null,
    updatedAt: null,
  };
  let loadError = false;

  try {
    const [daily, details] = await Promise.all([
      getSgpDailyData(`${year}-01-01`, `${year}-12-31`),
      getSgpReportMetadata(year, asOf),
    ]);
    report = aggregateSgpMonths(daily.combinedDays, year, asOf);
    tanThuanReport = aggregateSgpMonths(daily.tanThuanDays, year, asOf);
    hiepPhuocReport = aggregateSgpMonths(daily.hiepPhuocDays, year, asOf);
    contributions = aggregateSgpContributions(daily.combinedDays, daily.siteDaily, year, asOf);
    tanThuanContributions = aggregateSgpContributions(
      daily.tanThuanDays,
      daily.siteDaily.filter(r => r.siteId === 'sgp-tan-thuan'),
      year,
      asOf,
    );
    hiepPhuocContributions = aggregateSgpContributions(
      daily.hiepPhuocDays,
      daily.siteDaily.filter(r => r.siteId === 'sgp-hiep-phuoc'),
      year,
      asOf,
    );
    jvMonths = aggregateSgpJvMonths(daily.hcmDays, daily.jvDaily, year, asOf);
    metadata = details;
  } catch {
    loadError = true;
  }

  const today = await todayPromise;

  return (
    <SgpReport
      user={user}
      today={asOf}
      locale={locale}
      year={year}
      currentYear={currentYear}
      report={report}
      tanThuanReport={tanThuanReport}
      hiepPhuocReport={hiepPhuocReport}
      contributions={contributions}
      tanThuanContributions={tanThuanContributions}
      hiepPhuocContributions={hiepPhuocContributions}
      jvMonths={jvMonths}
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
      <SgpReportContent locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}
