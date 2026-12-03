import { Suspense } from 'react';
import { DvpDataConfig } from '@/components/admin/dvp-data-config';
import { Skeleton } from '@/components/ui/skeleton';
import { requireAdmin } from '@/lib/auth/admin';
import { getPhpJob } from '@/lib/php/jobs';
import { getDvpAdminSummary } from '@/lib/dvp/queries';

export const metadata = {
  title: 'Kế hoạch tàu & tổng DWT DVP | Quản trị | Vietnam Port Intelligence',
  robots: { index: false, follow: false },
};

function PanelFallback() {
  return (
    <div className="cron-panel" role="status" aria-busy="true">
      <span className="sr-only">Đang tải thông tin dữ liệu DVP…</span>
      <div className="space-y-4" aria-hidden="true">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    </div>
  );
}

async function DvpAdminContent() {
  await requireAdmin();
  const [sharedJob, summary] = await Promise.all([getPhpJob(), getDvpAdminSummary()]);
  return (
    <DvpDataConfig
      config={sharedJob.config}
      lastRunAt={sharedJob.lastRunAt}
      summary={summary}
    />
  );
}

export default function AdminDvpPage() {
  return (
    <Suspense fallback={<PanelFallback />}>
      <DvpAdminContent />
    </Suspense>
  );
}
