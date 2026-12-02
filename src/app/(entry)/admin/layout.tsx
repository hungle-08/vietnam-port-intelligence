import {Suspense,type ReactNode} from 'react';
import Link from 'next/link';
import {connection} from 'next/server';
import {ArrowLeft,LogOut} from 'lucide-react';
import {SiteBrand} from '@/components/layout/site-brand';
import {UserIdentity} from '@/components/layout/user-identity';
import {ThemeToggle} from '@/components/theme/theme-toggle';
import {Button} from '@/components/ui/button';
import {PageSkeleton} from '@/components/loading/skeletons';
import {AdminSidebar} from '@/components/admin/admin-sidebar';
import {requireAdmin} from '@/lib/auth/admin';
import {logout} from '@/lib/auth/actions';
import '@/components/admin/admin-layout.css';

export const metadata={
 title:'Quản trị | Vietnam Port Intelligence',
 robots:{index:false,follow:false},
};

async function AdminShell({children}:{children:ReactNode}){
 await connection();
 const user=await requireAdmin();
 return (
  <div className="admin-workspace">
   <header className="admin-topbar">
    <div className="admin-topbar-inner">
     <SiteBrand locale="vi"/>
     <nav className="admin-topbar-actions" aria-label="Tài khoản quản trị">
      <Link href="/vi" className="admin-topbar-home">
       <ArrowLeft size={15}/>
       <span>Về trang chủ</span>
      </Link>
      <ThemeToggle locale="vi"/>
      <UserIdentity user={user}/>
      <form action={logout.bind(null,'vi')}>
       <Button type="submit" variant="ghost"><LogOut size={15}/>Đăng xuất</Button>
      </form>
     </nav>
    </div>
   </header>

   <div className="admin-shell">
    <AdminSidebar email={user.email}/>
    <main className="admin-content">{children}</main>
   </div>
  </div>
 );
}

export default function AdminLayout({children}:{children:ReactNode}){
 return (
  <Suspense fallback={<PageSkeleton locale="vi" variant="admin"/>}>
   <AdminShell>{children}</AdminShell>
  </Suspense>
 );
}
