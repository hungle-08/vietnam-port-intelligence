import { Suspense } from 'react';
import { PdnDataConfig } from '@/components/admin/pdn-data-config';
import { Skeleton } from '@/components/ui/skeleton';
import { requireAdmin } from '@/lib/auth/admin';
import { getDongNaiJob } from '@/lib/dongnai/jobs';
import { getPdnAdminSummary } from '@/lib/pdn/queries';

export const metadata = {
  title: 'Kế hoạch tàu & tổng DWT PDN | Quản trị | Vietnam Port Intelligence',
  robots: { index: false, follow: false },
};

function PanelFallback() {
  return (
    <div className="cron-panel" role="status" aria-busy="true">
      <span className="sr-only">Đang tải thông tin dữ liệu PDN…</span>
      <div className="space-y-4" aria-hidden="true">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    </div>
  );
}

async function PdnAdminContent() {
  await requireAdmin();
  const [job, summary] = await Promise.all([getDongNaiJob(), getPdnAdminSummary()]);
  return (
    <PdnDataConfig
      key={`pdn-${job.config.revision}`}
      config={job.config}
      lastRunAt={job.lastRunAt}
      summary={summary}
    />
  );
}

export default function AdminPdnPage() {
  return (
    <Suspense fallback={<PanelFallback />}>
      <PdnAdminContent />
    </Suspense>
  );
}
