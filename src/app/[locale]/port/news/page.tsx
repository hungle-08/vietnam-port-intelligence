import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import type { Metadata } from 'next';
import { PageSkeleton } from '@/components/loading/skeletons';
import { isLocale, type Locale } from '@/lib/i18n';
import { requireUser } from '@/lib/auth/session';
import { vietnamDay } from '@/lib/php/config';
import { monthRange } from '@/lib/news/parse';
import { isPortNewsTab } from '@/lib/news/types';
import { PortNewsHub } from '@/components/news/port-news-hub';

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const vi = locale === 'vi';
  return {
    title: `${vi ? 'Tin tức cảng biển' : 'Port news'} | Vietnam Port Intelligence`,
    description: vi
      ? 'Tổng hợp tin tức ngành cảng biển Việt Nam, Cảng Hải Phòng (PHP) và Cảng Đà Nẵng (CDN).'
      : 'Vietnam seaport industry news, Port of Hai Phong (PHP) and Port of Da Nang (CDN) updates.',
    alternates: { languages: { vi: '/vi/port/news', en: '/en/port/news' } },
  };
}

async function NewsContent({
  locale,
  searchParams,
}: {
  locale: Locale;
  searchParams: Props['searchParams'];
}) {
  await connection();
  const user = await requireUser(locale);
  const query = await searchParams;
  const rawTab = typeof query.tab === 'string' ? query.tab : undefined;
  const initialTab = isPortNewsTab(rawTab) ? rawTab : 'industry';

  const todayMonth = vietnamDay().slice(0, 7);
  const rawMonth = typeof query.month === 'string' ? query.month : undefined;
  let initialMonth = todayMonth;
  if (rawMonth) {
    try {
      monthRange(rawMonth);
      initialMonth = rawMonth;
    } catch {
      initialMonth = todayMonth;
    }
  }

  return (
    <PortNewsHub
      locale={locale}
      user={user}
      initialTab={initialTab}
      initialMonth={initialMonth}
    />
  );
}

export default async function Page({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<PageSkeleton locale={locale} variant="php" />}>
      <NewsContent locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}
