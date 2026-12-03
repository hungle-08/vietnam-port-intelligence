'use client';

import type { ReactNode } from 'react';
import { Tabs } from '@base-ui/react/tabs';
import { Building2, Compass } from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import { VGR_TABS, type VgrTabId } from '@/lib/vgr/presentation';
import './php-detail-tabs.css';

export function VgrDetailTabs({
  locale,
  tabContent,
}: {
  locale: Locale;
  tabContent: Record<VgrTabId, ReactNode>;
}) {
  const vi = locale === 'vi';

  return (
    <Tabs.Root defaultValue="vgr-overview" className="php-system-tabs">
      <div className="php-system-tab-nav">
        <Tabs.List
          className="php-system-tab-list"
          activateOnFocus
          aria-label={vi ? 'Phân khu dữ liệu Cảng Xanh VIP (VGR)' : 'VIP Greenport (VGR) report views'}
        >
          {VGR_TABS.map(tab => (
            <Tabs.Tab key={tab.id} value={tab.id} className="php-system-tab">
              {tab.id === 'vgr-overview' ? <Building2 size={15} /> : <Compass size={15} />}
              {vi ? tab.vi : tab.en}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </div>
      {VGR_TABS.map(tab => (
        <Tabs.Panel key={tab.id} value={tab.id} className="php-system-panel">
          {tabContent[tab.id]}
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}
