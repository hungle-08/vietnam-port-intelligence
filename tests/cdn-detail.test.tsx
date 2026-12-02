import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { describe, expect, it } from 'vitest';
import {
  aggregateCdnBerthContributions,
  aggregateCdnMonths,
  type CdnBerthDailyMetric,
  type DailyMetric,
} from '../src/lib/cdn/monthly';
import { normalizeCdnBerthGroup } from '../src/lib/cdn/presentation';
import { CdnDetailTabs } from '../src/components/ports/cdn-detail-tabs';
import { CdnTienSaProfile } from '../src/components/ports/cdn-tien-sa-profile';
import { CdnTodayArrivals } from '../src/components/ports/cdn-today-arrivals';
import { CdnBerthChart } from '../src/components/ports/cdn-berth-chart';
import { CDN_TIEN_SA_PROFILE } from '../src/lib/cdn/profile';

describe('CDN berth normalization & monthly aggregation', () => {
  it('groups Tien Sa sub-berths cleanly into TS1..TS5', () => {
    expect(normalizeCdnBerthGroup('TS1A')).toBe('TS1');
    expect(normalizeCdnBerthGroup('TS1B')).toBe('TS1');
    expect(normalizeCdnBerthGroup('TS2A')).toBe('TS2');
    expect(normalizeCdnBerthGroup('TS2B')).toBe('TS2');
    expect(normalizeCdnBerthGroup('TS3')).toBe('TS3');
    expect(normalizeCdnBerthGroup('TS4')).toBe('TS4');
    expect(normalizeCdnBerthGroup('TS5')).toBe('TS5');
  });

  it('aggregates unified Tien Sa monthly DWT, calls, missing DWT, and berth breakdown', () => {
    const days: DailyMetric[] = [
      { day: '2026-11-01', available: true, calls: 4, dwt: 52000, missingDwt: 1 },
      { day: '2026-11-02', available: true, calls: 0, dwt: 0, missingDwt: 0 },
      { day: '2026-12-01', available: true, calls: 5, dwt: 75958.3, missingDwt: 0 },
    ];
    const berthRows: CdnBerthDailyMetric[] = [
      { day: '2026-11-01', berthGroup: 'TS4', calls: 2, dwt: 40000, missingDwt: 0 },
      { day: '2026-11-01', berthGroup: 'TS1', calls: 2, dwt: 12000, missingDwt: 1 },
      { day: '2026-12-01', berthGroup: 'TS3', calls: 5, dwt: 75958.3, missingDwt: 0 },
    ];

    const summary = aggregateCdnMonths(days, 2026, '2026-12-01');
    expect(summary.hasData).toBe(true);
    expect(summary.totalCalls).toBe(9);
    expect(summary.totalDwt).toBeCloseTo(127958.3, 1);
    expect(summary.missingDwt).toBe(1);

    const nov = summary.months[10];
    expect(nov.status).toBe('incomplete');
    expect(nov.daysAvailable).toBe(2);
    expect(nov.daysExpected).toBe(30);

    const dec = summary.months[11];
    expect(dec.status).toBe('collecting');
    expect(dec.daysAvailable).toBe(1);
    expect(dec.daysExpected).toBe(1);

    const contrib = aggregateCdnBerthContributions(days, berthRows, 2026, '2026-12-01');
    const novTs4 = contrib[10].berths.find(b => b.id === 'TS4');
    const novTs1 = contrib[10].berths.find(b => b.id === 'TS1');
    const decTs3 = contrib[11].berths.find(b => b.id === 'TS3');
    expect(novTs4).toEqual({ id: 'TS4', dwt: 40000, calls: 2, missingDwt: 0 });
    expect(novTs1).toEqual({ id: 'TS1', dwt: 12000, calls: 2, missingDwt: 1 });
    expect(decTs3).toEqual({ id: 'TS3', dwt: 75958.3, calls: 5, missingDwt: 0 });
  });
});

describe('CDN UI components', () => {
  it('renders a single Tien Sa tab ready for future terminals', () => {
    for (const locale of ['vi', 'en'] as const) {
      const $ = load(
        renderToStaticMarkup(
          <CdnDetailTabs
            locale={locale}
            terminalContent={{ 'tien-sa': <div id="tien-sa-panel">Tien Sa</div> }}
          />,
        ),
      );
      const tabs = $('.php-system-tab-list [role=tab]');
      expect(tabs).toHaveLength(1);
      expect(tabs.first().attr('aria-selected')).toBe('true');
      expect(tabs.first().text()).toBe(locale === 'vi' ? 'Cảng Tiên Sa' : 'Tien Sa Port');
      expect($('#tien-sa-panel')).toHaveLength(1);
    }
  });

  it('renders today arrivals with berth badge and shifting tag', () => {
    const $ = load(
      renderToStaticMarkup(
        <CdnTodayArrivals
          locale="vi"
          day="2026-12-01"
          data={{
            available: true,
            observedAt: '2026-12-01T15:00:00Z',
            arrivals: [
              {
                scheduleId: '1',
                plannedTime: '08:30',
                vesselName: 'MAERSK JAKARTA',
                berthCode: 'TS4',
                berthName: 'Tiên Sa 4',
                viaShifting: true,
                shipAgencyName: 'Vietfracht',
                dwt: 28000,
                loa: 185.5,
                flagCode: 'SG',
              },
            ],
          }}
        />,
      ),
    );
    expect($('.php-today-arrivals-count').text()).toContain('1 tàu');
    expect($('.php-today-arrival-vessel').text()).toContain('MAERSK JAKARTA');
    expect($('.cdn-via-shifting-tag').text()).toBe('Qua neo');
  });

  it('renders stacked monthly berth chart when data exists', () => {
    const days: DailyMetric[] = [
      { day: '2026-11-01', available: true, calls: 2, dwt: 30000, missingDwt: 0 },
    ];
    const berthRows: CdnBerthDailyMetric[] = [
      { day: '2026-11-01', berthGroup: 'TS4', calls: 2, dwt: 30000, missingDwt: 0 },
    ];
    const months = aggregateCdnBerthContributions(days, berthRows, 2026, '2026-12-01');
    const $ = load(
      renderToStaticMarkup(<CdnBerthChart locale="vi" year={2026} months={months} />),
    );
    expect($('.php-stacked-chart')).toHaveLength(1);
    expect($('.php-chart-legend li')).toHaveLength(5);
  });

  it('renders Tien Sa profile with 3 key specs inside the profile card and 100% shareholder breakdown', () => {
    const sumPercent = CDN_TIEN_SA_PROFILE.owners.reduce((sum, o) => sum + o.percent, 0);
    expect(sumPercent).toBeCloseTo(100, 2);

    for (const locale of ['vi', 'en'] as const) {
      const $ = load(renderToStaticMarkup(<CdnTienSaProfile locale={locale} />));
      expect($('.terminal-profile')).toHaveLength(1);
      expect($('.terminal-facts')).toHaveLength(0);
      expect($('.terminal-profile .cdn-key-spec')).toHaveLength(3);
      expect($('.terminal-ownership .terminal-owner')).toHaveLength(3);
    }
  });
});
