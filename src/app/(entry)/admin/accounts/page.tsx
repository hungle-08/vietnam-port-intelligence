import {Suspense} from 'react';
import {AccountManagement} from '@/components/admin/account-management';
import {Skeleton} from '@/components/ui/skeleton';
import {requireAdmin} from '@/lib/auth/admin';
import {listAccounts} from '@/lib/auth/admin-accounts';

export const metadata={
 title:'Quản lý tài khoản | Quản trị | Vietnam Port Intelligence',
 robots:{index:false,follow:false},
};

function PanelFallback(){
 return (
  <div className="cron-panel" role="status" aria-busy="true">
   <span className="sr-only">Đang tải danh sách tài khoản…</span>
   <div className="space-y-4" aria-hidden="true">
    <Skeleton className="h-7 w-56"/>
    <Skeleton className="h-20 w-full"/>
    <Skeleton className="h-44 w-full"/>
   </div>
  </div>
 );
}

async function AccountsContent(){
 const user=await requireAdmin();
 const accounts=await listAccounts();
 return <AccountManagement accounts={accounts} currentUserId={user.id}/>;
}

export default function AdminAccountsPage(){
 return (
  <Suspense fallback={<PanelFallback/>}>
   <AccountsContent/>
  </Suspense>
 );
}
