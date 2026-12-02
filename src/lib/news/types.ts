export const PORT_NEWS_TABS = ['industry', 'php', 'cdn'] as const;
export type PortNewsTab = (typeof PORT_NEWS_TABS)[number];

export function isPortNewsTab(value: string | null | undefined): value is PortNewsTab {
  return value === 'industry' || value === 'php' || value === 'cdn';
}

export const PORT_NEWS_SOURCES = [
  {
    id: 'vietnam',
    name: 'Vietnam.vn',
    url: 'https://www.vietnam.vn/category/vimc',
    tabs: ['industry', 'php', 'cdn'] as readonly PortNewsTab[],
  },
  {
    id: 'haiphongport',
    name: 'Cảng Hải Phòng',
    url: 'https://haiphongport.com.vn/vi/tin-tuc',
    tabs: ['php'] as readonly PortNewsTab[],
  },
  {
    id: 'cafef-php',
    name: 'CafeF (PHP)',
    url: 'https://cafef.vn/du-lieu/php/thong-tin-chung.chn',
    tabs: ['php'] as readonly PortNewsTab[],
  },
  {
    id: 'danangport',
    name: 'Cảng Đà Nẵng',
    url: 'https://danangport.com/tin-tuc/',
    tabs: ['cdn'] as readonly PortNewsTab[],
  },
  {
    id: 'cafef-cdn',
    name: 'CafeF (CDN)',
    url: 'https://cafef.vn/du-lieu/cdn/thong-tin-chung.chn',
    tabs: ['cdn'] as readonly PortNewsTab[],
  },
] as const;

export type PortNewsSourceId = (typeof PORT_NEWS_SOURCES)[number]['id'];

export type PortNewsArticle = {
  url: string;
  title: string;
  publishedDay: string;
  source: PortNewsSourceId;
  tab: PortNewsTab;
  imageUrl: string | null;
};

export type PortNewsSourceState = {
  id: PortNewsSourceId;
  status: 'ok' | 'partial' | 'error';
  count: number;
};

export type PortNewsResponse = {
  tab: PortNewsTab;
  month: string;
  fetchedAt: string;
  articles: PortNewsArticle[];
  sources: PortNewsSourceState[];
};

export function sourcesForTab(tab: PortNewsTab) {
  return PORT_NEWS_SOURCES.filter(source => source.tabs.includes(tab));
}
