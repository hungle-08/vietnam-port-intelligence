import * as cheerio from 'cheerio';
import { validateDay, vietnamDay } from '@/lib/php/config';
import { monthRange } from '@/lib/php/news/parse';
import type { PortNewsArticle, PortNewsSourceId, PortNewsTab } from './types';

export { monthRange };

const SOURCE_ORIGINS: Record<PortNewsSourceId, string> = {
  vietnam: 'https://www.vietnam.vn',
  haiphongport: 'https://haiphongport.com.vn',
  'cafef-php': 'https://cafef.vn',
  danangport: 'https://danangport.com',
  'cafef-cdn': 'https://cafef.vn',
};

const cleanText = (s: string) => {
  const $ = cheerio.load(s);
  $('script,style').remove();
  return $.text().replace(/\s+/g, ' ').trim();
};

const normalized = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('đ', 'd')
    .replaceAll('Đ', 'D')
    .toLowerCase();

export function matchesNewsTab(titleAndDesc: string, tab: PortNewsTab): boolean {
  const s = normalized(titleAndDesc);
  if (tab === 'php') {
    return /^php\s*:/.test(s) || /\b(cang hai phong|cang tan vu|cang hoang dieu|cang chua ve|htit)\b/.test(s);
  }
  if (tab === 'cdn') {
    return /^cdn\s*:/.test(s) || /\b(cang da nang|ben cang tien sa|cang tien sa|cang lien chieu)\b/.test(s);
  }
  return /\b(cang bien|ben cang|cau cang|hang qua cang|san luong cang|cang container|cang nuoc sau|cang lach huyen|nganh cang|khai thac cang|hang hai|vimc|cang hai phong|cang da nang|cang cai mep|cang cat lai|cang quy nhon|cang sai gon|tau container|logistics)\b/.test(
    s,
  );
}

export function safePortArticleUrl(value: string, source: PortNewsSourceId): string | null {
  try {
    const origin = SOURCE_ORIGINS[source];
    const u = new URL(value, origin);
    if (
      u.protocol !== 'https:' ||
      u.hostname !== new URL(origin).hostname ||
      u.username ||
      u.password ||
      u.port
    ) {
      return null;
    }
    if (source === 'haiphongport' && !/^\/vi\/[a-z0-9-]+\/[^/]+\.html$/i.test(u.pathname)) {
      return null;
    }
    if ((source === 'cafef-php' || source === 'cafef-cdn') && !u.pathname.endsWith('.chn')) {
      return null;
    }
    if (
      source === 'vietnam' &&
      (!/^\/[a-z0-9-]+\/?$/.test(u.pathname) ||
        ['/search', '/category', '/authors'].includes(u.pathname))
    ) {
      return null;
    }
    if (source === 'danangport' && (u.pathname === '/' || u.pathname.startsWith('/wp-'))) {
      return null;
    }
    u.search = '';
    u.hash = '';
    return u.toString();
  } catch {
    return null;
  }
}

function safeImageUrl(value: string | undefined, source: PortNewsSourceId): string | null {
  if (!value) return null;
  try {
    const origin = SOURCE_ORIGINS[source];
    const u = new URL(value, origin);
    const allowedHosts = [
      new URL(origin).hostname,
      'vstatic.vietnam.vn',
      'vphoto.vietnam.vn',
      'cafefcdn.com',
    ];
    return u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      !u.port &&
      (allowedHosts.includes(u.hostname) || u.hostname.endsWith('.mediacdn.vn'))
      ? u.toString()
      : null;
  } catch {
    return null;
  }
}

function dayFromText(value: string): string | null {
  const m = value.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  if (!m) return null;
  try {
    return validateDay(`${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`);
  } catch {
    return null;
  }
}

export function parseHaiPhongPortArticles(html: string): PortNewsArticle[] {
  const $ = cheerio.load(html);
  const rows: PortNewsArticle[] = [];
  $('.gd_post__item').each((_, el) => {
    const item = $(el);
    const link = item.find('.gd_post__title, .gd_post__content a').first();
    const title = cleanText(link.text()).slice(0, 300);
    const url = safePortArticleUrl(link.attr('href') ?? '', 'haiphongport');
    const publishedDay = dayFromText(item.find('.gd_date_new').text());
    if (url && title && publishedDay) {
      rows.push({
        url,
        title,
        publishedDay,
        source: 'haiphongport',
        tab: 'php',
        imageUrl: safeImageUrl(item.find('img').attr('src'), 'haiphongport'),
      });
    }
  });
  return rows;
}

export function parseCafeSymbolArticles(
  html: string,
  symbol: 'php' | 'cdn',
): PortNewsArticle[] {
  const source: PortNewsSourceId = symbol === 'php' ? 'cafef-php' : 'cafef-cdn';
  const $ = cheerio.load(html);
  const rows: PortNewsArticle[] = [];
  $('#divEvents li, .News_Title_Link li').each((_, el) => {
    const item = $(el);
    const link = item.find('a[href]').first();
    const title = cleanText(link.text()).slice(0, 300);
    const url = safePortArticleUrl(link.attr('href') ?? '', source);
    const publishedDay = dayFromText(item.text());
    if (url && title && publishedDay) {
      rows.push({
        url,
        title,
        publishedDay,
        source,
        tab: symbol,
        imageUrl: null,
      });
    }
  });
  return [...new Map(rows.map(row => [row.url, row])).values()];
}

export function parseDanangPortPosts(rows: unknown[]): PortNewsArticle[] {
  const out: PortNewsArticle[] = [];
  for (const raw of rows) {
    if (!raw || typeof raw !== 'object') continue;
    const row = raw as Record<string, unknown>;
    const link = typeof row.link === 'string' ? row.link : '';
    const titleObj = row.title as { rendered?: unknown } | undefined;
    const rawTitle = typeof titleObj?.rendered === 'string' ? titleObj.rendered : '';
    const dateStr = typeof row.date === 'string' ? row.date : '';
    const url = safePortArticleUrl(link, 'danangport');
    const title = cleanText(rawTitle).slice(0, 300);
    const dayMatch = dateStr.match(/^(\d{4}-\d{2}-\d{2})/);
    if (!url || !title || !dayMatch) continue;
    let publishedDay: string;
    try {
      publishedDay = validateDay(dayMatch[1]);
    } catch {
      continue;
    }

    let thumb: string | undefined;
    const embedded = row._embedded as { 'wp:featuredmedia'?: unknown } | undefined;
    if (Array.isArray(embedded?.['wp:featuredmedia']) && embedded['wp:featuredmedia'].length > 0) {
      const media = embedded['wp:featuredmedia'][0] as { source_url?: unknown } | undefined;
      if (typeof media?.source_url === 'string') {
        thumb = media.source_url;
      }
    }

    out.push({
      url,
      title,
      publishedDay,
      source: 'danangport',
      tab: 'cdn',
      imageUrl: safeImageUrl(thumb, 'danangport'),
    });
  }
  return out;
}

export function parseVietnamArticlesForTab(rows: unknown[], tab: PortNewsTab): PortNewsArticle[] {
  return rows.flatMap(value => {
    if (!value || typeof value !== 'object') return [];
    const row = value as Record<string, unknown>;
    if (
      typeof row.title !== 'string' ||
      typeof row.slug !== 'string' ||
      typeof row.tsPublished !== 'number' ||
      !Number.isFinite(row.tsPublished) ||
      row.tsPublished <= 0
    ) {
      return [];
    }
    const title = cleanText(row.title).slice(0, 300);
    const desc = typeof row.description === 'string' ? cleanText(row.description) : '';
    const url = safePortArticleUrl('/' + row.slug, 'vietnam');
    if (!url || !title || !matchesNewsTab(`${title} ${desc}`, tab)) return [];
    try {
      return [
        {
          url,
          title,
          publishedDay: vietnamDay(new Date(row.tsPublished)),
          source: 'vietnam' as const,
          tab,
          imageUrl: safeImageUrl(
            typeof row.thumbUrl === 'string' ? row.thumbUrl : undefined,
            'vietnam',
          ),
        },
      ];
    } catch {
      return [];
    }
  });
}

export function mergePortNews(rows: PortNewsArticle[], month: string): PortNewsArticle[] {
  const { start, end } = monthRange(month);
  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();
  return rows
    .filter(row => {
      if (row.publishedDay < start || row.publishedDay > end) return false;
      const key = `${row.publishedDay}:${normalized(row.title)
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()}`;
      if (seenUrls.has(row.url) || seenTitles.has(key)) return false;
      seenUrls.add(row.url);
      seenTitles.add(key);
      return true;
    })
    .sort((a, b) => b.publishedDay.localeCompare(a.publishedDay));
}
