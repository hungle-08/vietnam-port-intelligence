import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import type { Metadata } from 'next';
import { PageSkeleton } from '@/components/loading/skeletons';
import { isLocale, type Locale } from '@/lib/i18n';
import { requireUser } from '@/lib/auth/session';
import { vietnamDay } from '@/lib/php/config';
import type { TerminalMonth } from '@/lib/php/terminal-history';
import { dvpMessages } from '@/lib/dvp/messages';
import {
  aggregateDvpCorridorMonths,
  aggregateDvpMonths,
  resolveReportYear,
} from '@/lib/dvp/monthly';
import {
  getDvpDailyData,
  getDvpHistoryMonths,
  getDvpReportMetadata,
  getDvpTodayArrivals,
} from '@/lib/dvp/queries';
import { DvpReport } from '@/components/ports/dvp-report';

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return {
    title: `DVP · ${dvpMessages(locale).title} | Vietnam Port Intelligence`,
    description: dvpMessages(locale).intro,
    alternates: { languages: { vi: '/vi/ports/DVP', en: '/en/ports/DVP' } },
  };
}

async function DvpReportContent({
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

  const todayPromise = getDvpTodayArrivals(asOf)
    .then(data => ({ data, error: false }))
    .catch(() => ({ data: { available: false, observedAt: null, arrivals: [] }, error: true }));

  let report = aggregateDvpMonths([], year, asOf);
  let corridorMonths = aggregateDvpCorridorMonths([], [], year, asOf);
  let historyMonths: TerminalMonth[] = [];
  let metadata: Awaited<ReturnType<typeof getDvpReportMetadata>> = {
    lastDay: null,
    updatedAt: null,
  };
  let loadError = false;

  try {
    const [daily, details, history] = await Promise.all([
      getDvpDailyData(`${year}-01-01`, `${year}-12-31`),
      getDvpReportMetadata(year, asOf),
      getDvpHistoryMonths(asOf),
    ]);
    report = aggregateDvpMonths(daily.dvpDays, year, asOf);
    corridorMonths = aggregateDvpCorridorMonths(daily.corridorDays, daily.corridorDaily, year, asOf);
    historyMonths = history;
    metadata = details;
  } catch {
    loadError = true;
  }

  const today = await todayPromise;

  return (
    <DvpReport
      user={user}
      today={asOf}
      locale={locale}
      year={year}
      currentYear={currentYear}
      report={report}
      corridorMonths={corridorMonths}
      historyMonths={historyMonths}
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
      <DvpReportContent locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}
