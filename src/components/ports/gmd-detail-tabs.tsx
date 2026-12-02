'use client';

import type { ReactNode } from 'react';
import { Tabs } from '@base-ui/react/tabs';
import { Building2, LayoutDashboard } from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import { GMD_SITES, type GmdSiteId } from '@/lib/gmd/presentation';
import './php-detail-tabs.css';

export function GmdDetailTabs({
  locale,
  children,
  terminalContent,
}: {
  locale: Locale;
  children: ReactNode;
  terminalContent: Record<GmdSiteId, ReactNode>;
}) {
  const vi = locale === 'vi';
  return (
    <Tabs.Root defaultValue="gmd" className="php-system-tabs">
      <div className="php-system-tab-nav">
        <Tabs.List
          className="php-system-tab-list gmd-tab-list"
          activateOnFocus
          aria-label={vi ? 'Hệ thống cảng Gemadept (GMD)' : 'Gemadept (GMD) port network'}
        >
          <Tabs.Tab value="gmd" className="php-system-tab gmd-tab">
            <LayoutDashboard size={16} />
            {vi ? 'Tổng quan GMD' : 'GMD overview'}
          </Tabs.Tab>
          {GMD_SITES.map(site => (
            <Tabs.Tab key={site.id} value={site.id} className="php-system-tab gmd-tab">
              <Building2 size={15} />
              {vi ? site.vi : site.en}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </div>
      <Tabs.Panel value="gmd" className="php-system-panel">
        {children}
      </Tabs.Panel>
      {GMD_SITES.map(site => (
        <Tabs.Panel key={site.id} value={site.id} className="php-system-panel">
          {terminalContent[site.id]}
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}
