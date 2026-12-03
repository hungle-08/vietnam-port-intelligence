'use client';

import type { ReactNode } from 'react';
import { Tabs } from '@base-ui/react/tabs';
import { Building2, Compass } from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import { DVP_TABS, type DvpTabId } from '@/lib/dvp/presentation';
import './php-detail-tabs.css';

export function DvpDetailTabs({
  locale,
  tabContent,
}: {
  locale: Locale;
  tabContent: Record<DvpTabId, ReactNode>;
}) {
  const vi = locale === 'vi';

  return (
    <Tabs.Root defaultValue="dvp-overview" className="php-system-tabs">
      <div className="php-system-tab-nav">
        <Tabs.List
          className="php-system-tab-list"
          activateOnFocus
          aria-label={vi ? 'Phân khu dữ liệu Cảng Đình Vũ (DVP)' : 'Dinh Vu Port (DVP) report views'}
        >
          {DVP_TABS.map(tab => (
            <Tabs.Tab key={tab.id} value={tab.id} className="php-system-tab">
              {tab.id === 'dvp-overview' ? <Building2 size={15} /> : <Compass size={15} />}
              {vi ? tab.vi : tab.en}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </div>
      {DVP_TABS.map(tab => (
        <Tabs.Panel key={tab.id} value={tab.id} className="php-system-panel">
          {tabContent[tab.id]}
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}
