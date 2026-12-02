import { Suspense } from 'react';
import { CdnDataConfig } from '@/components/admin/cdn-data-config';
import { Skeleton } from '@/components/ui/skeleton';
import { requireAdmin } from '@/lib/auth/admin';
import { getCdnJob } from '@/lib/cdn/jobs';
import { getCdnAdminSummary } from '@/lib/cdn/queries';

export const metadata = {
  title: 'Kế hoạch tàu & tổng DWT CDN | Quản trị | Vietnam Port Intelligence',
  robots: { index: false, follow: false },
};

function PanelFallback() {
  return (
    <div className="cron-panel" role="status" aria-busy="true">
      <span className="sr-only">Đang tải cấu hình CDN…</span>
      <div className="space-y-4" aria-hidden="true">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    </div>
  );
}

async function CdnAdminContent() {
  await requireAdmin();
  const [cdnJob, summary] = await Promise.all([getCdnJob(), getCdnAdminSummary()]);
  return (
    <CdnDataConfig
      key={`cdn-${cdnJob.config.revision}`}
      config={cdnJob.config}
      lastRunAt={cdnJob.lastRunAt}
      summary={summary}
    />
  );
}

export default function AdminCdnPage() {
  return (
    <Suspense fallback={<PanelFallback />}>
      <CdnAdminContent />
    </Suspense>
  );
}
