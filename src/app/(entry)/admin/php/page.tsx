import {Suspense} from 'react';
import {PhpDataConfig} from '@/components/admin/php-data-config';
import {Skeleton} from '@/components/ui/skeleton';
import {requireAdmin} from '@/lib/auth/admin';
import {getPhpJob} from '@/lib/php/jobs';
import {getPhpDataSummary} from '@/lib/php/repository';

export const metadata={
 title:'Kế hoạch tàu & tổng DWT vào cảng | Quản trị | Vietnam Port Intelligence',
 robots:{index:false,follow:false},
};

function PanelFallback(){
 return (
  <div className="cron-panel" role="status" aria-busy="true">
   <span className="sr-only">Đang tải cấu hình PHP…</span>
   <div className="space-y-4" aria-hidden="true">
    <Skeleton className="h-7 w-64"/>
    <Skeleton className="h-20 w-full"/>
    <Skeleton className="h-56 w-full"/>
   </div>
  </div>
 );
}

async function PhpAdminContent(){
 await requireAdmin();
 const [phpJob,summary]=await Promise.all([getPhpJob(),getPhpDataSummary()]);
 return <PhpDataConfig key={`php-${phpJob.config.revision}`} config={phpJob.config} lastRunAt={phpJob.lastRunAt} summary={summary}/>;
}

export default function AdminPhpPage(){
 return (
  <Suspense fallback={<PanelFallback/>}>
   <PhpAdminContent/>
  </Suspense>
 );
}
