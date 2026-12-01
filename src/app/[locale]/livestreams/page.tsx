import Link from 'next/link';
import Image from 'next/image';
import {ArrowLeft,ArrowUpRight,CalendarDays,LogOut,Play,Radio,ShieldCheck} from 'lucide-react';
import {Suspense} from 'react';
import {notFound} from 'next/navigation';
import {connection} from 'next/server';
import {SiteBrand} from '@/components/layout/site-brand';
import {SiteFooter} from '@/components/layout/site-footer';
import {UserIdentity} from '@/components/layout/user-identity';
import {ThemeToggle} from '@/components/theme/theme-toggle';
import {PageSkeleton} from '@/components/loading/skeletons';
import {FadeInView} from '@/components/ui/motion-primitives';
import '@/components/home/home-overview.css';
import './livestreams.css';
import {isLocale,type Locale} from '@/lib/i18n';
import {logout} from '@/lib/auth/actions';
import {requireUser} from '@/lib/auth/session';
import {getDb} from '@/lib/db';

async function LivestreamsContent({locale}:{locale:Locale}){
 await connection();
 const user=await requireUser(locale);
 const vi=locale==='vi';
 const result=await (async()=>{
  try{
   const sql=getDb();
   return await sql`SELECT video_id,title,published_at,detected_at,channel_verified,start_time_known FROM youtube_live_videos ORDER BY published_at DESC LIMIT 500`;
  }catch{return null;}
 })();
 const formatDate=(x:unknown,timeKnown:boolean)=>new Intl.DateTimeFormat(vi?'vi-VN':'en-GB',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric',...(timeKnown?{hour:'2-digit',minute:'2-digit'}:{})}).format(new Date(String(x)));
 const currentYear=new Date().getUTCFullYear();

 return (
  <div className="port-site home-shell">
   <header className="home-header">
    <SiteBrand locale={locale}/>
    <nav className="home-header-tools" aria-label={vi?'Điều hướng trang':'Page navigation'}>
     <Link href={`/${locale}`} className="hidden rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-[var(--muted-foreground)] transition-colors hover:bg-[var(--muted)] hover:text-[var(--foreground)] md:inline-flex md:items-center md:gap-1.5">
      <ArrowLeft size={14}/>{vi?'Trang chủ':'Home'}
     </Link>
     <ThemeToggle locale={locale}/>
     <div className="home-language" aria-label={vi?'Chọn ngôn ngữ':'Language'}>
      {(['vi','en'] as const).map(l=>(
       <Link key={l} href={`/${l}/livestreams`} aria-current={l===locale?'page':undefined}>{l.toUpperCase()}</Link>
      ))}
     </div>
     <div className="home-account">
      <UserIdentity user={user}/>
      <div className="home-account-actions">
       {user.role==='admin'&&<Link href="/admin" className="home-admin"><ShieldCheck size={14}/>{vi?'Quản trị':'Admin'}</Link>}
       <form action={logout.bind(null,locale)}>
        <button type="submit" className="home-logout"><LogOut size={14}/>{vi?'Đăng xuất':'Sign out'}</button>
       </form>
      </div>
     </div>
    </nav>
   </header>

   <main className="livestreams-main">
    <Link href={`/${locale}`} className="admin-back"><ArrowLeft size={15}/>{vi?'Về trang chủ':'Back to home'}</Link>

    <FadeInView y={12}>
     <section className="livestreams-hero livestreams-hero-banner">
      <Image
       src="/images/region-south.jpg"
       alt=""
       aria-hidden="true"
       fill
       priority
       sizes="(min-width: 1200px) 1312px, 100vw"
       className="livestreams-hero-bg"
      />
      <div className="livestreams-hero-scrim" aria-hidden="true"/>
      <div className="livestreams-hero-inner">
       <div className="livestreams-channel">
        <div className="livestreams-avatar">
         <Image src="https://yt3.googleusercontent.com/nTM9mMMid5EEdc6wrrXaSkF4_AXxKfErzLE-Hey1NUGKbfWIM0VgVTMhbIqXEtzu2DxJfMFM_w=s900-c-k-c0x00ffffff-no-rj" alt={vi?'Ảnh đại diện kênh Đầu tư chứng khoán dài hạn':'Đầu tư chứng khoán dài hạn channel avatar'} fill unoptimized sizes="92px" className="object-cover"/>
        </div>
        <div className="livestreams-channel-copy">
         <span className="livestreams-handle"><Radio size={13}/>@NguyenHuy2594</span>
         <h1>Đầu tư chứng khoán dài hạn</h1>
         <p>{vi?'Theo dõi lại các buổi livestream phân tích doanh nghiệp cảng & thị trường đã được tự động ghi nhận từ kênh YouTube.':'Browse saved market and port-sector livestreams automatically archived from the YouTube channel.'}</p>
        </div>
       </div>
       <a href="https://www.youtube.com/@NguyenHuy2594" target="_blank" rel="noopener noreferrer" className="livestreams-cta">
        {vi?'Xem kênh YouTube':'View YouTube channel'}
        <ArrowUpRight size={15}/>
        <span className="sr-only">{vi?'(mở trong tab mới)':'(opens in a new tab)'}</span>
       </a>
      </div>
     </section>
    </FadeInView>

    <div className="livestreams-section-head">
     <h2>{vi?'Livestream đã lưu':'Saved livestreams'}</h2>
     {result&&<span className="livestreams-count">{result.length} {vi?'video':'videos'}</span>}
    </div>

    {!result?(
     <p role="alert" className="livestreams-empty">{vi?'Không thể tải danh sách lúc này. Vui lòng thử lại sau.':'Unable to load the list. Please try again later.'}</p>
    ):!result.length?(
     <p className="livestreams-empty">{vi?'Chưa lưu được livestream nào.':'No livestreams have been saved yet.'}</p>
    ):(
     <FadeInView delay={0.05}>
      <div className="livestreams-grid">
       {result.map(row=>{
        const videoId=String(row.video_id);
        return (
         <a key={videoId} href={`https://www.youtube.com/watch?v=${videoId}`} target="_blank" rel="noopener noreferrer" className="livestream-card">
          <span className="livestream-thumb">
           <Image src={`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`} alt="" fill unoptimized sizes="(min-width: 1180px) 25vw, (min-width: 820px) 33vw, (min-width: 560px) 50vw, 100vw"/>
           <span aria-hidden="true" className="livestream-play-overlay">
            <span className="livestream-play-btn"><Play size={18} fill="currentColor" className="ml-0.5"/></span>
           </span>
          </span>
          <span className="livestream-body">
           <strong>{String(row.title)}</strong>
           <span className="livestream-meta">
            <span className="inline-flex items-center gap-1.5"><CalendarDays size={13}/>{formatDate(row.published_at,row.start_time_known===true)}</span>
            <ArrowUpRight aria-hidden="true" size={14}/>
           </span>
           {row.channel_verified===false&&<span className="livestream-unverified">{vi?'Kênh chưa được xác minh':'Channel not verified'}</span>}
           <span className="sr-only">{vi?'Mở video trên YouTube trong tab mới':'Open video on YouTube in a new tab'}</span>
          </span>
         </a>
        );
       })}
      </div>
     </FadeInView>
    )}
   </main>

   <SiteFooter locale={locale} year={currentYear}/>
  </div>
 );
}

export default async function LivestreamsPage({params}:{params:Promise<{locale:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();
 return <Suspense fallback={<PageSkeleton locale={locale} variant="home"/>}><LivestreamsContent locale={locale}/></Suspense>;
}
