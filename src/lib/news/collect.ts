import 'server-only';

import { vietnamDay } from '@/lib/php/config';
import {
  mergePortNews,
  monthRange,
  parseCafeSymbolArticles,
  parseDanangPortPosts,
  parseHaiPhongPortArticles,
  parseVietnamArticlesForTab,
} from './parse';
import {
  sourcesForTab,
  type PortNewsArticle,
  type PortNewsResponse,
  type PortNewsSourceId,
  type PortNewsTab,
} from './types';

type NewsPage = { articles: PortNewsArticle[]; days: string[] };

async function scanPortMonth(
  loadPage: (page: number) => Promise<PortNewsArticle[] | NewsPage>,
  month: string,
  maxRequests = 24,
) {
  const { start, end } = monthRange(month);
  const cache = new Map<number, NewsPage>();
  const articles: PortNewsArticle[] = [];
  let requests = 0;

  const read = async (page: number) => {
    if (cache.has(page)) return cache.get(page)!;
    if (++requests > maxRequests) throw Error('Request budget');
    const value = await loadPage(page);
    const rows = Array.isArray(value)
      ? { articles: value, days: value.map(row => row.publishedDay) }
      : value;
    cache.set(page, rows);
    return rows;
  };
  const oldest = (rows: NewsPage) =>
    rows.days.reduce((day, value) => (value < day ? value : day), '9999-12-31');

  try {
    const first = await read(1);
    if (!first.days.length || first.days.every(day => day < start)) {
      return { articles, complete: true };
    }
    let low = 1;
    let high = 1;
    if (oldest(first) > end) {
      high = 2;
      while (true) {
        const rows = await read(high);
        if (!rows.days.length || oldest(rows) <= end) break;
        low = high;
        high *= 2;
      }
      while (low + 1 < high) {
        const mid = Math.floor((low + high) / 2);
        const rows = await read(mid);
        if (!rows.days.length || oldest(rows) <= end) high = mid;
        else low = mid;
      }
    }
    const fingerprints = new Set<string>();
    for (let page = high; ; page++) {
      const rows = await read(page);
      if (!rows.days.length) return { articles, complete: true };
      const fingerprint = rows.articles.map(row => row.url).join('|');
      if (fingerprint && fingerprints.has(fingerprint)) return { articles, complete: false };
      fingerprints.add(fingerprint);
      articles.push(
        ...rows.articles.filter(row => row.publishedDay >= start && row.publishedDay <= end),
      );
      if (oldest(rows) < start) return { articles, complete: true };
    }
  } catch {
    return { articles, complete: false };
  }
}

async function fetchText(url: string, signal: AbortSignal, body?: Record<string, string>) {
  const response = await fetch(url, {
    method: body ? 'POST' : 'GET',
    body: body ? JSON.stringify(body) : undefined,
    headers: body ? { 'Content-Type': 'application/json; charset=utf-8' } : undefined,
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    redirect: 'error',
    cache: 'no-store',
  });
  if (!response.ok || !response.body) throw Error('Source unavailable');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.length;
      if (size > 3_000_000) throw Error('Source response too large');
      chunks.push(chunk.value);
    }
  } finally {
    await reader.cancel();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return new TextDecoder().decode(bytes);
}

async function loadDanangPortMonth(month: string, signal: AbortSignal) {
  const { start, end } = monthRange(month);
  const articles: PortNewsArticle[] = [];
  let readable = false;
  try {
    for (let page = 1; page <= 4; page++) {
      const url = new URL('https://danangport.com/wp-json/wp/v2/posts');
      url.search = new URLSearchParams({
        after: `${start}T00:00:00`,
        before: `${end}T23:59:59`,
        per_page: '30',
        page: String(page),
        _embed: 'wp:featuredmedia',
      }).toString();

      const response = await fetch(url.toString(), {
        signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
        redirect: 'error',
        cache: 'no-store',
      });
      // WordPress returns 400 rest_post_invalid_page_number when past the last page
      if (response.status === 400 && page > 1) break;
      if (!response.ok) throw Error('Da Nang Port feed unavailable');
      const rows = (await response.json()) as unknown;
      if (!Array.isArray(rows)) throw Error('Invalid Da Nang Port feed');
      readable = true;
      articles.push(...parseDanangPortPosts(rows));
      if (rows.length < 30) break;
    }
    return { articles, status: 'ok' as const };
  } catch {
    return { articles, status: readable ? ('partial' as const) : ('error' as const) };
  }
}

export async function collectPortNews(
  tab: PortNewsTab,
  month: string,
  requestSignal?: AbortSignal,
): Promise<PortNewsResponse> {
  monthRange(month);
  const deadline = AbortSignal.timeout(40000);
  const signal = requestSignal ? AbortSignal.any([requestSignal, deadline]) : deadline;

  const activeSources = sourcesForTab(tab);

  const loadSource = async (
    id: PortNewsSourceId,
  ): Promise<{ id: PortNewsSourceId; articles: PortNewsArticle[]; status: 'ok' | 'partial' | 'error' }> => {
    if (id === 'danangport') {
      const res = await loadDanangPortMonth(month, signal);
      return { id, ...res };
    }

    let readable = false;
    const loader = async (page: number): Promise<PortNewsArticle[] | NewsPage> => {
      if (id === 'haiphongport') {
        const raw = JSON.parse(
          await fetchText('https://haiphongport.com.vn/WebService/Article.asmx/GetArticles', signal, {
            cat: '6',
            lang: 'vi',
            PageIndex: String(page),
            PageSize: '30',
          }),
        );
        if (typeof raw.d !== 'string') throw Error('Invalid source response');
        const value = JSON.parse(raw.d);
        if (!Array.isArray(value) || value.length < 2 || typeof value[1] !== 'string') {
          throw Error('Invalid port feed');
        }
        const articles = parseHaiPhongPortArticles(value[1]);
        if (articles.length !== Number(value[0])) throw Error('Port feed structure changed');
        return articles;
      }

      if (id === 'cafef-php' || id === 'cafef-cdn') {
        const symbol = id === 'cafef-php' ? 'PHP' : 'CDN';
        const url = new URL('https://cafef.vn/du-lieu/Ajax/NewsBySymbol.aspx');
        url.search = new URLSearchParams({
          symbol,
          configID: '0',
          PageIndex: String(page),
          PageSize: '30',
          Type: '1',
        }).toString();
        const html = await fetchText(url.toString(), signal);
        const articles = parseCafeSymbolArticles(html, symbol === 'PHP' ? 'php' : 'cdn');
        if (html.trim() && !html.includes('divEvents')) throw Error('CafeF feed structure changed');
        if (html.includes('<li') && !articles.length) throw Error('CafeF article dates missing');
        return articles;
      }

      // vietnam.vn maritime/VIMC feed
      const url = new URL('https://api.vietnam.vn/api/page/category/d16f0555b40d47eb933532f2fe97dc4c');
      url.search = new URLSearchParams({
        type: '0',
        page: String(page - 1),
        limit: '30',
      }).toString();
      const raw = JSON.parse(await fetchText(url.toString(), signal));
      if (raw.error !== 0 || !Array.isArray(raw.data?.listNewsPage)) {
        throw Error('Vietnam.vn feed structure changed');
      }
      const rows = raw.data.listNewsPage as Record<string, unknown>[];
      const days = rows.map(row => {
        if (typeof row.tsPublished !== 'number' || !Number.isFinite(row.tsPublished) || row.tsPublished <= 0) {
          throw Error('Missing published date');
        }
        return vietnamDay(new Date(row.tsPublished));
      });
      if (days.some((day, i) => i > 0 && day > days[i - 1])) throw Error('Unordered maritime feed');
      return { articles: parseVietnamArticlesForTab(rows, tab), days };
    };

    const result = await scanPortMonth(
      async page => {
        const data = await loader(page);
        readable = true;
        return data;
      },
      month,
    );

    return {
      id,
      articles: result.articles,
      status: result.complete ? 'ok' : readable ? 'partial' : 'error',
    };
  };

  const results = await Promise.all(activeSources.map(source => loadSource(source.id)));
  const today = vietnamDay();
  const articles = mergePortNews(
    results.flatMap(source => source.articles),
    month,
  ).filter(article => article.publishedDay <= today);

  return {
    tab,
    month,
    fetchedAt: new Date().toISOString(),
    articles,
    sources: results.map(source => ({
      id: source.id,
      status: source.status,
      count: articles.filter(article => article.source === source.id).length,
    })),
  };
}
