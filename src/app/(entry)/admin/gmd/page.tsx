import { Suspense } from 'react';
import { GmdDataConfig } from '@/components/admin/gmd-data-config';
import { Skeleton } from '@/components/ui/skeleton';
import { requireAdmin } from '@/lib/auth/admin';
import { getGmdJob } from '@/lib/gmd/jobs';
import { getGmdAdminSummary } from '@/lib/gmd/queries';

export const metadata = {
  title: 'Kế hoạch tàu & tổng DWT GMD | Quản trị | Vietnam Port Intelligence',
  robots: { index: false, follow: false },
};

function PanelFallback() {
  return (
    <div className="cron-panel" role="status" aria-busy="true">
      <span className="sr-only">Đang tải cấu hình GMD…</span>
      <div className="space-y-4" aria-hidden="true">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    </div>
  );
}

async function GmdAdminContent() {
  await requireAdmin();
  const [gmdJob, summary] = await Promise.all([getGmdJob(), getGmdAdminSummary()]);
  return (
    <GmdDataConfig
      key={`gmd-${gmdJob.config.revision}`}
      config={gmdJob.config}
      lastRunAt={gmdJob.lastRunAt}
      summary={summary}
    />
  );
}

export default function AdminGmdPage() {
  return (
    <Suspense fallback={<PanelFallback />}>
      <GmdAdminContent />
    </Suspense>
  );
}
