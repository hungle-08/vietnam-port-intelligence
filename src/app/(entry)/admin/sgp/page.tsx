import { Suspense } from 'react';
import { SgpDataConfig } from '@/components/admin/sgp-data-config';
import { Skeleton } from '@/components/ui/skeleton';
import { requireAdmin } from '@/lib/auth/admin';
import { getGmdJob } from '@/lib/gmd/jobs';
import { getSgpAdminSummary } from '@/lib/sgp/queries';

export const metadata = {
  title: 'Kế hoạch tàu & tổng DWT SGP | Quản trị | Vietnam Port Intelligence',
  robots: { index: false, follow: false },
};

function PanelFallback() {
  return (
    <div className="cron-panel" role="status" aria-busy="true">
      <span className="sr-only">Đang tải thông tin dữ liệu SGP…</span>
      <div className="space-y-4" aria-hidden="true">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    </div>
  );
}

async function SgpAdminContent() {
  await requireAdmin();
  const [sharedJob, summary] = await Promise.all([getGmdJob(), getSgpAdminSummary()]);
  return (
    <SgpDataConfig
      config={sharedJob.config}
      lastRunAt={sharedJob.lastRunAt}
      summary={summary}
    />
  );
}

export default function AdminSgpPage() {
  return (
    <Suspense fallback={<PanelFallback />}>
      <SgpAdminContent />
    </Suspense>
  );
}
