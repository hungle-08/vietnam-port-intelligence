'use client';

import type { Locale } from '@/lib/i18n';
import type { DvpCorridorMonth } from '@/lib/dvp/monthly';
import { DinhVuCorridorChart } from './dinh-vu-corridor-chart';
import './lach-huyen-chart.css';
import './php-contribution-chart.css';
import './gmd-report.css';

export function DvpCorridorChart({
  locale,
  year,
  months,
  loadError = false,
}: {
  locale: Locale;
  year: number;
  months: DvpCorridorMonth[];
  loadError?: boolean;
}) {
  return (
    <DinhVuCorridorChart
      locale={locale}
      year={year}
      months={months}
      highlightPeer="DINH VU"
      loadError={loadError}
    />
  );
}
