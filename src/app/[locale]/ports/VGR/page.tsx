import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import type { Metadata } from 'next';
import { PageSkeleton } from '@/components/loading/skeletons';
import { isLocale, type Locale } from '@/lib/i18n';
import { requireUser } from '@/lib/auth/session';
import { vietnamDay } from '@/lib/php/config';
import type { TerminalMonth } from '@/lib/php/terminal-history';
import { vgrMessages } from '@/lib/vgr/messages';
import {
  aggregateVgrCorridorMonths,
  aggregateVgrMonths,
  resolveReportYear,
} from '@/lib/vgr/monthly';
import {
  getVgrDailyData,
  getVgrHistoryMonths,
  getVgrReportMetadata,
  getVgrTodayArrivals,
} from '@/lib/vgr/queries';
import { VgrReport } from '@/components/ports/vgr-report';

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return {
    title: `VGR · ${vgrMessages(locale).title} | Vietnam Port Intelligence`,
    description: vgrMessages(locale).intro,
    alternates: { languages: { vi: '/vi/ports/VGR', en: '/en/ports/VGR' } },
  };
}

async function VgrReportContent({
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

  const todayPromise = getVgrTodayArrivals(asOf)
    .then(data => ({ data, error: false }))
    .catch(() => ({ data: { available: false, observedAt: null, arrivals: [] }, error: true }));

  let report = aggregateVgrMonths([], year, asOf);
  let corridorMonths = aggregateVgrCorridorMonths([], [], year, asOf);
  let historyMonths: TerminalMonth[] = [];
  let metadata: Awaited<ReturnType<typeof getVgrReportMetadata>> = {
    lastDay: null,
    updatedAt: null,
  };
  let loadError = false;

  try {
    const [daily, details, history] = await Promise.all([
      getVgrDailyData(`${year}-01-01`, `${year}-12-31`),
      getVgrReportMetadata(year, asOf),
      getVgrHistoryMonths(asOf),
    ]);
    report = aggregateVgrMonths(daily.vgrDays, year, asOf);
    corridorMonths = aggregateVgrCorridorMonths(
      daily.corridorDays,
      daily.corridorDaily,
      year,
      asOf,
    );
    historyMonths = history;
    metadata = details;
  } catch {
    loadError = true;
  }

  const today = await todayPromise;

  return (
    <VgrReport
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
      <VgrReportContent locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}
