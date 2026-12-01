'use client';
import {SiteBrand} from '@/components/layout/site-brand';
import {AccountMenu} from '@/components/layout/account-menu';
import {UserIdentity} from '@/components/layout/user-identity';
import Link from 'next/link';
import {Menu,ArrowUpRight,LogOut,ShieldCheck} from 'lucide-react';
import {ThemeToggle} from '@/components/theme/theme-toggle';
import {logout} from '@/lib/auth/actions';
import type {AccountUser} from '@/lib/auth/types';
import type {Locale} from '@/lib/i18n';

export function HomeHeader({locale,user,context}:{locale:Locale;user:AccountUser|null;context:string}) {
 const vi=locale==='vi';
 const links=[
  {href:'#directory',label:vi?'Hệ thống cảng':'Port network'},
  {href:'#vietnam-trade',label:vi?'Xuất nhập khẩu':'Vietnam trade'},
  {href:'#shipping-lines',label:vi?'Hãng tàu':'Shipping lines'},
  {href:`/${locale}/livestreams`,label:vi?'Livestream':'Livestreams'},
 ];

 const mobileAccount=user?(
  <>
   <UserIdentity user={user}/>
   <div className="home-account-actions">
    {user.role==='admin'&&<Link href="/admin" className="home-admin"><ShieldCheck size={14}/>{vi?'Quản trị':'Admin'}</Link>}
    <form action={logout.bind(null,locale)}><button type="submit" className="home-logout"><LogOut size={14}/>{vi?'Đăng xuất':'Sign out'}</button></form>
   </div>
  </>
 ):<Link href={`/${locale}/login`} className="home-login-link">{vi?'Đăng nhập':'Sign in'}</Link>;

 return (
  <header className="home-header">
   <SiteBrand locale={locale}/>

   <nav className="home-desktop-nav" aria-label={vi?'Điều hướng chính':'Main navigation'}>
    {links.map(l=><a key={l.href} href={l.href}>{l.label}</a>)}
   </nav>

   <div className="home-header-tools">
    <div className="home-utility-group">
     <ThemeToggle locale={locale}/>
     <div className="home-language" aria-label={vi?'Ngôn ngữ':'Language'}>
      {(['vi','en'] as const).map(l=><Link key={l} href={`/${l}${context?'?'+context:''}`} aria-current={l===locale?'page':undefined}>{l.toUpperCase()}</Link>)}
     </div>
    </div>

    <div className="home-account">
     {user?<AccountMenu user={user} locale={locale}/>:<Link href={`/${locale}/login`} className="home-login-link">{vi?'Đăng nhập':'Sign in'}</Link>}
    </div>

    <details className="home-mobile-menu">
     <summary aria-label={vi?'Mở điều hướng':'Open navigation'}><Menu size={18}/></summary>
     <nav aria-label={vi?'Điều hướng mobile':'Mobile navigation'}>
      {links.map(l=><a key={l.href} href={l.href} onClick={e=>{e.currentTarget.closest('details')?.removeAttribute('open');}}>{l.label}<ArrowUpRight size={14}/></a>)}
      <div className="home-mobile-account">{mobileAccount}</div>
     </nav>
    </details>
   </div>
  </header>
 );
}
