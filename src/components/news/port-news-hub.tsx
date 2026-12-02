'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Tabs } from '@base-ui/react/tabs';
import {
  Anchor,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CalendarDays,
  Newspaper,
  RefreshCw,
  TriangleAlert,
} from 'lucide-react';
import { SiteBrand } from '@/components/layout/site-brand';
import { SiteFooter } from '@/components/layout/site-footer';
import { AccountMenu } from '@/components/layout/account-menu';
import { ThemeToggle } from '@/components/theme/theme-toggle';
import { Spinner } from '@/components/ui/spinner';
import { Skeleton } from '@/components/ui/skeleton';
import { NewsSkeleton } from '@/components/loading/skeletons';
import type { AccountUser } from '@/lib/auth/types';
import type { Locale } from '@/lib/i18n';
import { vietnamDay } from '@/lib/php/config';
import {
  PORT_NEWS_SOURCES,
  PORT_NEWS_TABS,
  sourcesForTab,
  type PortNewsResponse,
  type PortNewsTab,
} from '@/lib/news/types';
import '@/components/home/home-overview.css';
import '@/components/ports/php-report.css';
import '@/components/ports/php-detail-tabs.css';
import '@/components/ports/php-news.css';
import '@/components/ports/port-report-theme.css';

function NewsImage({ url, label }: { url?: string | null; label?: string }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  return url && !failed ? (
    <>
      {!loaded && <Skeleton className="news-image-placeholder" />}
      <Image
        src={url}
        alt=""
        width={600}
        height={338}
        unoptimized
        loading="lazy"
        style={{ opacity: loaded ? 1 : 0 }}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
      />
    </>
  ) : (
    <div className="php-news-image-empty">
      <Newspaper size={32} />
      <span>{label}</span>
    </div>
  );
}

type FetchResult = {
  key: string;
  data: PortNewsResponse | null;
  error: boolean;
};

const TAB_META: Record<
  PortNewsTab,
  {
    vi: string;
    en: string;
    headingVi: string;
    headingEn: string;
    descVi: string;
    descEn: string;
    badgeVi: string;
    badgeEn: string;
  }
> = {
  industry: {
    vi: 'Ngành cảng biển',
    en: 'Port industry',
    headingVi: 'Tin tức ngành cảng biển Việt Nam',
    headingEn: 'Vietnam seaport & maritime industry news',
    descVi: 'Tổng hợp diễn biến ngành cảng biển, hàng hải và hạ tầng logistics từ nguồn công khai.',
    descEn: 'Curated developments across Vietnam’s seaport, maritime, and logistics industry.',
    badgeVi: 'Ngành cảng biển',
    badgeEn: 'Port industry',
  },
  php: {
    vi: 'PHP',
    en: 'PHP',
    headingVi: 'Tin tức Cảng Hải Phòng (PHP)',
    headingEn: 'Port of Hai Phong (PHP) news',
    descVi: 'Tin doanh nghiệp từ Cảng Hải Phòng, thông tin chứng khoán PHP trên CafeF và báo chí hàng hải.',
    descEn: 'Company updates from Port of Hai Phong, PHP disclosures on CafeF, and maritime coverage.',
    badgeVi: 'PHP',
    badgeEn: 'PHP',
  },
  cdn: {
    vi: 'CDN',
    en: 'CDN',
    headingVi: 'Tin tức Cảng Đà Nẵng (CDN)',
    headingEn: 'Port of Da Nang (CDN) news',
    descVi: 'Tin hoạt động từ Cảng Đà Nẵng (Tiên Sa), thông tin chứng khoán CDN trên CafeF và báo chí hàng hải.',
    descEn: 'Company news from Port of Da Nang (Tien Sa), CDN disclosures on CafeF, and maritime press.',
    badgeVi: 'CDN',
    badgeEn: 'CDN',
  },
};

function previousMonth(month: string): string {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  const prev = new Date(Date.UTC(y, m - 2, 1));
  return `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function PortNewsHub({
  locale,
  user,
  initialTab = 'industry',
  initialMonth,
}: {
  locale: Locale;
  user: AccountUser | null;
  initialTab?: PortNewsTab;
  initialMonth?: string;
}) {
  const vi = locale === 'vi';
  const today = vietnamDay();
  const currentYear = Number(today.slice(0, 4));
  const [tab, setTab] = useState<PortNewsTab>(initialTab);
  const [month, setMonth] = useState<string>(initialMonth ?? today.slice(0, 7));
  const [source, setSource] = useState<string>('all');
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<FetchResult | null>(null);

  const requestKey = `${tab}:${month}:${refresh}`;

  useEffect(() => {
    const controller = new AbortController();
    fetch(
      `/api/ports/news?tab=${encodeURIComponent(tab)}&month=${encodeURIComponent(month)}`,
      { cache: 'no-store', signal: controller.signal },
    )
      .then(async response => {
        if (!response.ok) throw Error('News unavailable');
        return (await response.json()) as PortNewsResponse;
      })
      .then(data => {
        if (!controller.signal.aborted) {
          setResult({ key: requestKey, data, error: false });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setResult({ key: requestKey, data: null, error: true });
        }
      });

    return () => controller.abort();
  }, [tab, month, refresh, requestKey]);

  const tabSources = sourcesForTab(tab);
  const meta = TAB_META[tab];
  const loading = !result || result.key !== requestKey;
  const data = result?.key === requestKey ? result.data : null;
  const articles =
    data?.articles.filter(article => source === 'all' || article.source === source) ?? [];
  const failures = data?.sources.filter(item => item.status !== 'ok') ?? [];

  const monthOptions = Array.from({ length: 12 }, (_, i) => ({
    value: String(i + 1).padStart(2, '0'),
    label: new Intl.DateTimeFormat(vi ? 'vi-VN' : 'en-GB', {
      month: 'long',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(2026, i, 1))),
  }));

  const formatDay = (day: string) =>
    new Intl.DateTimeFormat(vi ? 'vi-VN' : 'en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${day}T00:00:00Z`));

  const formatMonth = new Intl.DateTimeFormat(vi ? 'vi-VN' : 'en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${month}-01T00:00:00Z`));

  const reload = () => {
    setResult(null);
    setRefresh(value => value + 1);
  };

  const handleTabChange = (nextTab: string) => {
    if (nextTab === 'industry' || nextTab === 'php' || nextTab === 'cdn') {
      setTab(nextTab);
      setSource('all');
    }
  };

  return (
    <div className="port-site php-report-site">
      <header className="home-header">
        <SiteBrand locale={locale} />
        <nav className="home-desktop-nav" aria-label={vi ? 'Điều hướng chính' : 'Main navigation'}>
          <Link href={`/${locale}#directory`}>{vi ? 'Hệ thống cảng' : 'Port network'}</Link>
          <Link href={`/${locale}/port/news`} aria-current="page">
            {vi ? 'Tin tức' : 'News'}
          </Link>
          <Link href={`/${locale}/livestreams`}>{vi ? 'Livestream' : 'Livestreams'}</Link>
        </nav>
        <div className="home-header-tools">
          <div className="home-utility-group">
            <ThemeToggle locale={locale} />
            <div className="home-language" aria-label={vi ? 'Chọn ngôn ngữ' : 'Language'}>
              {(['vi', 'en'] as const).map(l => (
                <Link
                  key={l}
                  href={`/${l}/port/news?tab=${tab}&month=${month}`}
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
        <Link className="admin-back" href={`/${locale}`}>
          <ArrowLeft size={15} />
          {vi ? 'Về trang chủ' : 'Back to home'}
        </Link>

        <Tabs.Root value={tab} onValueChange={handleTabChange} className="php-system-tabs">
          <div className="php-system-tab-nav">
            <Tabs.List
              className="php-system-tab-list"
              activateOnFocus
              aria-label={vi ? 'Chuyên mục tin tức cảng biển' : 'Port news categories'}
              style={{ width: 'fit-content' }}
            >
              {PORT_NEWS_TABS.map(item => (
                <Tabs.Tab
                  key={item}
                  value={item}
                  className="php-system-tab"
                  style={{ flex: '0 0 auto', minWidth: item === 'industry' ? '176px' : '116px' }}
                >
                  {item === 'industry' ? <Anchor size={15} /> : <Building2 size={15} />}
                  {vi ? TAB_META[item].vi : TAB_META[item].en}
                </Tabs.Tab>
              ))}
            </Tabs.List>
          </div>

          <section className="php-news" aria-labelledby="port-news-title">
            <div className="php-news-heading">
              <div>
                <p className="eyebrow">{vi ? 'TIN TỨC & CẬP NHẬT' : 'NEWS & UPDATES'}</p>
                <h1 id="port-news-title" style={{ fontSize: 'clamp(24px, 3vw, 32px)', fontWeight: 700, letterSpacing: '-0.025em', margin: '8px 0', color: 'var(--port-ink-strong)' }}>
                  {vi ? meta.headingVi : meta.headingEn}
                </h1>
                <p>{vi ? meta.descVi : meta.descEn}</p>
              </div>
              <button
                type="button"
                className="php-news-refresh"
                onClick={reload}
                disabled={loading}
                aria-busy={loading}
              >
                {loading ? (
                  <Spinner aria-hidden="true" role={undefined} aria-label={undefined} />
                ) : (
                  <RefreshCw size={15} />
                )}{' '}
                {loading ? (vi ? 'Đang tải…' : 'Loading…') : vi ? 'Tải lại' : 'Refresh'}
              </button>
            </div>

            <div className="php-news-toolbar">
              <div className="php-news-month">
                <span>
                  <CalendarDays size={14} />
                  {vi ? 'Tháng xem tin' : 'News month'}
                </span>
                <div className="php-news-month-controls">
                  <select
                    aria-label={vi ? 'Chọn tháng tin tức' : 'Select news month'}
                    value={month.slice(5, 7)}
                    onChange={event => setMonth(month.slice(0, 5) + event.target.value)}
                  >
                    {monthOptions.map(option => (
                      <option
                        key={option.value}
                        value={option.value}
                        disabled={
                          month.slice(0, 4) === today.slice(0, 4) &&
                          option.value > today.slice(5, 7)
                        }
                      >
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={vi ? 'Chọn năm tin tức' : 'Select news year'}
                    value={month.slice(0, 4)}
                    onChange={event =>
                      setMonth(
                        `${event.target.value}-${
                          event.target.value === today.slice(0, 4) &&
                          month.slice(5, 7) > today.slice(5, 7)
                            ? today.slice(5, 7)
                            : month.slice(5, 7)
                        }`,
                      )
                    }
                  >
                    {Array.from({ length: currentYear - 1999 }, (_, i) => currentYear - i).map(
                      year => (
                        <option key={year} value={year}>
                          {year}
                        </option>
                      ),
                    )}
                  </select>
                </div>
              </div>

              {tabSources.length > 1 && (
                <label className="php-news-source">
                  <span>{vi ? 'Nguồn tin' : 'Source'}</span>
                  <select
                    aria-label={vi ? 'Lọc nguồn tin' : 'Filter news source'}
                    value={source}
                    onChange={event => setSource(event.target.value)}
                  >
                    <option value="all">{vi ? 'Tất cả nguồn' : 'All sources'}</option>
                    {tabSources.map(item => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            {data && (
              <div className="php-news-meta">
                <span>
                  <strong>{articles.length}</strong> {vi ? 'tin trong' : 'articles in'}{' '}
                  {formatMonth}
                </span>
                <span>
                  {vi ? 'Lần tải mới nhất' : 'Last fetched'}:{' '}
                  {new Intl.DateTimeFormat(vi ? 'vi-VN' : 'en-GB', {
                    dateStyle: 'short',
                    timeStyle: 'medium',
                    timeZone: 'Asia/Ho_Chi_Minh',
                  }).format(new Date(data.fetchedAt))}
                </span>
              </div>
            )}

            {failures.length > 0 && (
              <div className="php-news-warning" role="status">
                <TriangleAlert size={16} />
                <p>
                  {vi ? 'Một số nguồn chưa đọc đầy đủ: ' : 'Some sources could not be fully read: '}
                  {failures
                    .map(item => PORT_NEWS_SOURCES.find(s => s.id === item.id)?.name)
                    .join(', ')}
                  .{' '}
                  {vi
                    ? 'Danh sách đang hiển thị các tin lấy được. Bạn có thể tải lại.'
                    : 'Available articles are shown. You can retry with Refresh.'}
                </p>
              </div>
            )}

            {loading ? (
              <NewsSkeleton locale={locale} />
            ) : result?.error ? (
              <div className="php-news-empty" role="alert">
                <TriangleAlert size={30} />
                <h3>{vi ? 'Chưa thể tải tin tức' : 'Unable to load news'}</h3>
                <p>
                  {vi
                    ? 'Các nguồn tin hiện chưa phản hồi. Vui lòng thử lại sau.'
                    : 'The sources are currently unavailable. Please try again later.'}
                </p>
                <button className="php-news-refresh" onClick={reload}>
                  {vi ? 'Thử lại' : 'Try again'}
                </button>
              </div>
            ) : articles.length ? (
              <div className="php-news-grid">
                {articles.map(article => {
                  const srcName = PORT_NEWS_SOURCES.find(s => s.id === article.source)?.name;
                  return (
                    <a
                      className="php-news-card"
                      href={article.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      key={article.url}
                    >
                      <div className="php-news-image">
                        <NewsImage url={article.imageUrl} label={srcName} />
                        <span className="php-news-topic-label">
                          {vi ? meta.badgeVi : meta.badgeEn}
                        </span>
                      </div>
                      <div className="php-news-card-body">
                        <div className="php-news-card-meta">
                          <span>{srcName}</span>
                          <time dateTime={article.publishedDay}>
                            {formatDay(article.publishedDay)}
                          </time>
                        </div>
                        <h3>{article.title}</h3>
                        <span className="php-news-read">
                          {vi ? 'Đọc tại nguồn' : 'Read at source'}
                          <ArrowUpRight size={15} />
                        </span>
                      </div>
                    </a>
                  );
                })}
              </div>
            ) : (
              <div className="php-news-empty" role="status">
                <Newspaper size={30} />
                <h3>{vi ? 'Chưa có bài viết trong tháng này' : 'No articles found for this month'}</h3>
                <p>
                  {vi
                    ? 'Thử chuyển sang tháng trước hoặc chọn nguồn tin khác.'
                    : 'Try switching to the previous month or choosing another source.'}
                </p>
                <button
                  type="button"
                  className="php-news-refresh"
                  onClick={() => setMonth(previousMonth(month))}
                >
                  {vi ? 'Xem tháng trước' : 'View previous month'}
                </button>
              </div>
            )}

            <div className="php-news-provenance">
              <p>
                {vi ? 'Nguồn:' : 'Sources:'}{' '}
                {tabSources.map(item => (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    key={item.id}
                  >
                    {item.name}
                    <ArrowUpRight size={11} />
                  </a>
                ))}
              </p>
              <p>
                {vi
                  ? 'Tin được lấy mới trực tiếp từ các nguồn công khai khi mở tab hoặc đổi tháng, không lưu vào cơ sở dữ liệu.'
                  : 'Articles are fetched live from public sources when opening a tab or changing the month, without database storage.'}
              </p>
            </div>
          </section>
        </Tabs.Root>
      </main>

      <SiteFooter locale={locale} year={currentYear} />
    </div>
  );
}
