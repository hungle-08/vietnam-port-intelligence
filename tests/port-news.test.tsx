import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({ collect: vi.fn(), user: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('../src/lib/auth/actions', () => ({ logout: async () => {} }));
vi.mock('../src/lib/auth/session', () => ({ getCurrentUser: mock.user }));
vi.mock('../src/lib/news/collect', () => ({ collectPortNews: mock.collect }));

import { GET } from '../src/app/api/ports/news/route';
import {
  matchesNewsTab,
  parseCafeSymbolArticles,
  parseDanangPortPosts,
} from '../src/lib/news/parse';
import { PortNewsHub } from '../src/components/news/port-news-hub';

beforeEach(() => {
  mock.collect.mockReset();
  mock.user.mockResolvedValue({
    id: '1',
    name: 'User',
    email: 'user@example.test',
    role: 'user',
  });
});

describe('Port news parsers', () => {
  it('parses Da Nang Port WordPress REST posts safely with featured image', () => {
    const articles = parseDanangPortPosts([
      {
        date: '2026-11-27T09:58:25',
        link: 'https://danangport.com/30-nam-hanh-trinh/',
        title: { rendered: 'Cảng Đà Nẵng đón chuyến tàu mới' },
        _embedded: {
          'wp:featuredmedia': [
            { source_url: 'https://danangport.com/wp-content/uploads/2026/11/hero.jpg' },
          ],
        },
      },
      {
        date: '2026-11-20T08:00:00',
        link: 'http://evil.example/post',
        title: { rendered: 'Untrusted origin' },
      },
    ]);
    expect(articles).toHaveLength(1);
    expect(articles[0]).toEqual({
      url: 'https://danangport.com/30-nam-hanh-trinh/',
      title: 'Cảng Đà Nẵng đón chuyến tàu mới',
      publishedDay: '2026-11-27',
      source: 'danangport',
      tab: 'cdn',
      imageUrl: 'https://danangport.com/wp-content/uploads/2026/11/hero.jpg',
    });
  });

  it('parses CafeF CDN symbol HTML and classifies topics per tab', () => {
    const html = `<div id="divEvents"><ul class="News_Title_Link"><li><a href="/du-lieu/CDN-123/cdn-bctc.chn">CDN: Báo cáo tài chính quý 3/2026</a> (22/10/2026 13:55)</li></ul></div>`;
    const rows = parseCafeSymbolArticles(html, 'cdn');
    expect(rows).toHaveLength(1);
    expect(rows[0].source).toBe('cafef-cdn');
    expect(rows[0].tab).toBe('cdn');
    expect(rows[0].publishedDay).toBe('2026-10-22');

    expect(matchesNewsTab('Cảng Đà Nẵng mở rộng Bến cảng Tiên Sa', 'cdn')).toBe(true);
    expect(matchesNewsTab('Cảng Hải Phòng đón tàu container tại HTIT', 'php')).toBe(true);
    expect(matchesNewsTab('Sản lượng hàng qua cảng biển Việt Nam tăng mạnh', 'industry')).toBe(
      true,
    );
  });
});

describe('Port news API route', () => {
  it('rejects unauthenticated and invalid tab/month requests', async () => {
    mock.user.mockResolvedValueOnce(null);
    expect(
      (await GET(new Request('https://local.test/api/ports/news?tab=industry&month=2026-11')))
        .status,
    ).toBe(401);

    expect(
      (await GET(new Request('https://local.test/api/ports/news?tab=unknown&month=2026-11')))
        .status,
    ).toBe(400);

    expect(
      (await GET(new Request('https://local.test/api/ports/news?tab=cdn&month=2026-13'))).status,
    ).toBe(400);
  });

  it('forwards valid tab and month to collectPortNews', async () => {
    mock.collect.mockResolvedValue({
      tab: 'cdn',
      month: '2026-11',
      fetchedAt: '2026-12-02T00:00:00Z',
      articles: [],
      sources: [{ id: 'danangport', status: 'ok', count: 0 }],
    });
    const req = new Request('https://local.test/api/ports/news?tab=cdn&month=2026-11');
    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(mock.collect).toHaveBeenCalledWith('cdn', '2026-11', req.signal);
  });
});

describe('PortNewsHub tabs', () => {
  it('renders Ngành cảng biển as default first tab, followed by PHP and CDN', () => {
    for (const locale of ['vi', 'en'] as const) {
      const $ = load(
        renderToStaticMarkup(
          <PortNewsHub locale={locale} user={null} initialMonth="2026-11" />,
        ),
      );
      const tabs = $('.php-system-tab-list [role=tab]');
      expect(tabs).toHaveLength(3);
      expect(tabs.first().attr('aria-selected')).toBe('true');
      expect(tabs.map((_, el) => $(el).text()).get()).toEqual(
        locale === 'vi' ? ['Ngành cảng biển', 'PHP', 'CDN'] : ['Port industry', 'PHP', 'CDN'],
      );
    }
  });
});
