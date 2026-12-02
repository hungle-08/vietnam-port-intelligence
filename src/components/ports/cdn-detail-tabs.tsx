'use client';

import type { ReactNode } from 'react';
import { Tabs } from '@base-ui/react/tabs';
import { Building2 } from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import { CDN_TERMINALS, type CdnTerminalId } from '@/lib/cdn/presentation';
import './php-detail-tabs.css';

export function CdnDetailTabs({
  locale,
  terminalContent,
}: {
  locale: Locale;
  terminalContent: Record<CdnTerminalId, ReactNode>;
}) {
  const vi = locale === 'vi';
  const defaultTab = CDN_TERMINALS[0].id;
  const singleTab = CDN_TERMINALS.length === 1;

  return (
    <Tabs.Root defaultValue={defaultTab} className="php-system-tabs">
      <div className="php-system-tab-nav">
        <Tabs.List
          className={`php-system-tab-list${singleTab ? ' cdn-single-tab-list' : ''}`}
          activateOnFocus
          aria-label={vi ? 'Khu bến thuộc Cảng Đà Nẵng (CDN)' : 'Port of Da Nang (CDN) terminals'}
        >
          {CDN_TERMINALS.map(terminal => (
            <Tabs.Tab
              key={terminal.id}
              value={terminal.id}
              className={`php-system-tab${singleTab ? ' cdn-single-tab' : ''}`}
            >
              <Building2 size={15} />
              {vi ? terminal.vi : terminal.en}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </div>
      {CDN_TERMINALS.length > 2 && (
        <p className="php-system-tab-hint">
          {vi
            ? `Vuốt ngang để xem đủ ${CDN_TERMINALS.length} tab →`
            : `Swipe to see all ${CDN_TERMINALS.length} tabs →`}
        </p>
      )}
      {CDN_TERMINALS.map(terminal => (
        <Tabs.Panel key={terminal.id} value={terminal.id} className="php-system-panel">
          {terminalContent[terminal.id]}
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}
