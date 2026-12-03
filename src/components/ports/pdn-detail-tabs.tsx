'use client';

import type { ReactNode } from 'react';
import { Tabs } from '@base-ui/react/tabs';
import { Anchor, Building2, Info, LayoutDashboard } from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import { PDN_TABS, type PdnTabId } from '@/lib/pdn/presentation';
import './php-detail-tabs.css';

export function PdnDetailTabs({
  locale,
  overviewContent,
  goDauBContent,
  goDauAContent,
  longBinhTanContent,
}: {
  locale: Locale;
  overviewContent: ReactNode;
  goDauBContent: ReactNode;
  goDauAContent: ReactNode;
  longBinhTanContent: ReactNode;
}) {
  const vi = locale === 'vi';
  const iconFor = (id: PdnTabId) => {
    if (id === 'godau') return <LayoutDashboard size={15} />;
    if (id === 'long-binh-tan') return <Info size={15} />;
    return id === 'godau-b' ? <Anchor size={15} /> : <Building2 size={15} />;
  };

  return (
    <Tabs.Root defaultValue="godau" className="php-system-tabs">
      <div className="php-system-tab-nav">
        <Tabs.List
          className="php-system-tab-list"
          activateOnFocus
          aria-label={vi ? 'Hệ thống Cảng Đồng Nai (PDN)' : 'Dong Nai Port (PDN) sections'}
        >
          {PDN_TABS.map(tab => (
            <Tabs.Tab key={tab.id} value={tab.id} className="php-system-tab">
              {iconFor(tab.id)}
              {vi ? tab.vi : tab.en}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        <p className="php-system-tab-hint">
          {vi ? 'Vuốt ngang để chọn phân khu →' : 'Swipe to switch sections →'}
        </p>
      </div>
      <Tabs.Panel value="godau" className="php-system-panel">
        {overviewContent}
      </Tabs.Panel>
      <Tabs.Panel value="godau-b" className="php-system-panel">
        {goDauBContent}
      </Tabs.Panel>
      <Tabs.Panel value="godau-a" className="php-system-panel">
        {goDauAContent}
      </Tabs.Panel>
      <Tabs.Panel value="long-binh-tan" className="php-system-panel">
        {longBinhTanContent}
      </Tabs.Panel>
    </Tabs.Root>
  );
}
