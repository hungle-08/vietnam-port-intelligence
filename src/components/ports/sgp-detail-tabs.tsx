'use client';

import type { ReactNode } from 'react';
import { Tabs } from '@base-ui/react/tabs';
import { Building2, Handshake, LayoutDashboard } from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import { SGP_DIRECT_SITES, type SgpDirectSiteId } from '@/lib/sgp/presentation';
import './php-detail-tabs.css';

export function SgpDetailTabs({
  locale,
  children,
  terminalContent,
  jvContent,
}: {
  locale: Locale;
  children: ReactNode;
  terminalContent: Record<SgpDirectSiteId, ReactNode>;
  jvContent: ReactNode;
}) {
  const vi = locale === 'vi';
  return (
    <Tabs.Root defaultValue="sgp" className="php-system-tabs">
      <div className="php-system-tab-nav">
        <Tabs.List
          className="php-system-tab-list sgp-tab-list"
          activateOnFocus
          aria-label={vi ? 'Hệ thống cảng Sài Gòn (SGP)' : 'Saigon Port (SGP) network'}
        >
          <Tabs.Tab value="sgp" className="php-system-tab sgp-tab">
            <LayoutDashboard size={16} />
            {vi ? 'Tổng quan SGP' : 'SGP overview'}
          </Tabs.Tab>
          {SGP_DIRECT_SITES.map(site => (
            <Tabs.Tab key={site.id} value={site.id} className="php-system-tab sgp-tab">
              <Building2 size={15} />
              {vi ? site.vi : site.en}
            </Tabs.Tab>
          ))}
          <Tabs.Tab value="sgp-jv" className="php-system-tab sgp-tab">
            <Handshake size={15} />
            {vi ? 'Liên doanh Cái Mép' : 'Cai Mep JVs'}
          </Tabs.Tab>
        </Tabs.List>
      </div>
      <Tabs.Panel value="sgp" className="php-system-panel">
        {children}
      </Tabs.Panel>
      {SGP_DIRECT_SITES.map(site => (
        <Tabs.Panel key={site.id} value={site.id} className="php-system-panel">
          {terminalContent[site.id]}
        </Tabs.Panel>
      ))}
      <Tabs.Panel value="sgp-jv" className="php-system-panel">
        {jvContent}
      </Tabs.Panel>
    </Tabs.Root>
  );
}
