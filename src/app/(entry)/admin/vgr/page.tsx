import { Suspense } from 'react';
import { VgrDataConfig } from '@/components/admin/vgr-data-config';
import { Skeleton } from '@/components/ui/skeleton';
import { requireAdmin } from '@/lib/auth/admin';
import { getPhpJob } from '@/lib/php/jobs';
import { getVgrAdminSummary } from '@/lib/vgr/queries';

export const metadata = {
  title: 'Kế hoạch tàu & tổng DWT VGR | Quản trị | Vietnam Port Intelligence',
  robots: { index: false, follow: false },
};

function PanelFallback() {
  return (
    <div className="cron-panel" role="status" aria-busy="true">
      <span className="sr-only">Đang tải thông tin dữ liệu VGR…</span>
      <div className="space-y-4" aria-hidden="true">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    </div>
  );
}

async function VgrAdminContent() {
  await requireAdmin();
  const [sharedJob, summary] = await Promise.all([getPhpJob(), getVgrAdminSummary()]);
  return (
    <VgrDataConfig
      config={sharedJob.config}
      lastRunAt={sharedJob.lastRunAt}
      summary={summary}
    />
  );
}

export default function AdminVgrPage() {
  return (
    <Suspense fallback={<PanelFallback />}>
      <VgrAdminContent />
    </Suspense>
  );
}
