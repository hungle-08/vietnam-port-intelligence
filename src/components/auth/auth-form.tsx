'use client';
import Image from 'next/image';
import {SiteBrand} from '@/components/layout/site-brand';
import {BrandLogo} from '@/components/layout/brand-logo';
import {Spinner} from '@/components/ui/spinner';
import {FadeInView} from '@/components/ui/motion-primitives';
import {useActionState,useState,type FormEvent} from 'react';
import {validateCredentials} from '@/lib/auth/validation';
import Link from 'next/link';
import {ThemeToggle} from '@/components/theme/theme-toggle';
import {Anchor,Compass,Eye,EyeOff,Lock,Ship,TrendingUp} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {submitAuth} from '@/lib/auth/actions';
import {authMessages} from '@/lib/auth/messages';
import type {AuthState} from '@/lib/auth/types';
import type {Locale} from '@/lib/i18n';
import './auth-page.css';

export function AuthForm({locale}:{locale:Locale}){
 const t=authMessages(locale);
 const vi=locale==='vi';
 const [state,action,pending]=useActionState(submitAuth.bind(null,locale),{} as AuthState);
 const [visible,setVisible]=useState(false);
 const [clientFields,setClientFields]=useState<AuthState['fields']>({});
 const fields={...state.fields,...clientFields};

 function validateForm(event:FormEvent<HTMLFormElement>){
  const data=new FormData(event.currentTarget);
  const {errors}=validateCredentials({email:data.get('email'),password:data.get('password')},false);
  if(Object.keys(errors).length){
   event.preventDefault();setClientFields({
    ...(errors.email?{email:t.emailError}:{}),
    ...(errors.password?{password:t.loginPasswordError}:{})
   });
  }else setClientFields({});
 }

 const highlights=vi?[
  {icon:Anchor,title:'15 doanh nghiệp & cảng niêm yết',desc:'Bản đồ cảng Bắc – Trung – Nam kèm phạm vi khai thác rõ ràng'},
  {icon:Ship,title:'Kế hoạch điều động tàu cập nhật hàng ngày',desc:'Tổng hợp dữ liệu lượt tàu & sức chở DWT theo ngày từ các cảng vụ hàng hải'},
  {icon:TrendingUp,title:'Xuất nhập khẩu & Top 100 hãng tàu',desc:'Dữ liệu Hải quan Việt Nam & năng lực đội tàu Alphaliner'},
 ]:[
  {icon:Anchor,title:'15 listed port operators & hubs',desc:'Interactive North–Central–South maritime map and directory'},
  {icon:Ship,title:'Daily vessel call schedules',desc:'Planned inbound vessel counts and DWT capacity from maritime authorities'},
  {icon:TrendingUp,title:'Trade flows & Top 100 carriers',desc:'Vietnam Customs turnover and live Alphaliner fleet share'},
 ];

 return <div className="auth-page auth-split-page">
  <header className="auth-header">
   <SiteBrand locale={locale} href={`/${locale}/login`}/>
   <div className="auth-header-controls">
    <ThemeToggle locale={locale}/>
    <div className="home-language" aria-label={t.language}>
     {(['vi','en'] as const).map(l=><Link key={l} href={`/${l}/login`} aria-current={locale===l?'page':undefined}>{l.toUpperCase()}</Link>)}
    </div>
   </div>
  </header>

  <main className="auth-main auth-split-main">
   <div className="auth-split-shell">
    <FadeInView className="auth-showcase" y={14}>
     <Image
      src="/images/login-port-hero.jpg"
      alt={vi?'Toàn cảnh cảng container nước sâu Việt Nam':'Aerial view of a deep-water container port in Vietnam'}
      fill
      priority
      sizes="(min-width: 960px) 54vw, 100vw"
      className="auth-showcase-img"
     />
     <div className="auth-showcase-scrim" aria-hidden="true"/>
     <div className="auth-showcase-content">
      <div className="auth-showcase-pill">
       <Compass size={14}/>
       <span>{vi?'NỀN TẢNG TÌNH BÁO CẢNG BIỂN VIỆT NAM':'VIETNAM MARITIME INTELLIGENCE'}</span>
      </div>
      <div className="auth-showcase-copy">
       <h2>
        {vi
         ?'Theo dõi nhịp vận hành cảng biển Việt Nam theo từng chuyến tàu.'
         :'Track Vietnam’s seaport pulse down to every scheduled vessel call.'}
       </h2>
       <p>
        {vi
         ?'Dữ liệu thực tế từ Cảng vụ Hàng hải, Tổng cục Hải quan và Alphaliner — chuẩn hóa cho phân tích doanh nghiệp cảng.'
         :'Primary data from Maritime Authorities, Vietnam Customs, and Alphaliner — structured for listed port research.'}
       </p>
      </div>
      <div className="auth-showcase-cards">
       {highlights.map(item=>{
        const Icon=item.icon;
        return (
         <div key={item.title} className="auth-showcase-card">
          <span className="auth-showcase-card-icon"><Icon size={17}/></span>
          <div>
           <strong>{item.title}</strong>
           <span>{item.desc}</span>
          </div>
         </div>
        );
       })}
      </div>
     </div>
    </FadeInView>

    <FadeInView className="auth-card-wrap" delay={0.08} y={14}>
     <section className="auth-card" aria-labelledby="auth-title">
      <div className="auth-emblem"><BrandLogo size={30}/></div>
      <p className="eyebrow">VIETNAM PORT INTELLIGENCE</p>
      <h1 id="auth-title">{t.loginTitle}</h1>
      <p className="auth-intro">{t.intro}</p>
      <form action={action} onSubmit={validateForm} onChange={()=>setClientFields({})} className="auth-form">
       {state.error&&<p className="auth-error" role="alert">{t[state.error]}</p>}
       <div className="auth-field">
        <label htmlFor="email">{t.email}</label>
        <input id="email" name="email" type="email" inputMode="email" autoComplete="email" required maxLength={254} defaultValue={state.values?.email} aria-invalid={!!fields?.email} aria-describedby={fields?.email?'email-error':undefined} placeholder="you@example.com"/>
        {fields?.email&&<p id="email-error" className="auth-field-error">{fields.email}</p>}
       </div>
       <div className="auth-field">
        <label htmlFor="password">{t.password}</label>
        <div className="auth-password">
         <input id="password" name="password" type={visible?'text':'password'} autoComplete="current-password" required aria-invalid={!!fields?.password} aria-describedby={fields?.password?'password-error':undefined}/>
         <button type="button" onClick={()=>setVisible(!visible)} aria-label={visible?t.hide:t.show} aria-pressed={visible}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button>
        </div>
        {fields?.password&&<p id="password-error" className="auth-field-error">{fields.password}</p>}
       </div>
       <Button type="submit" className="auth-submit" disabled={pending} aria-busy={pending}>
        {pending?<><Spinner aria-hidden="true" role={undefined} aria-label={undefined}/>{t.pending}</>:t.login}
       </Button>
      </form>
      <div className="auth-card-foot">
       <Lock size={13}/>
       <span>{vi?'Quyền truy cập nội bộ được quản trị viên cấp phát.':'Internal access is provisioned by the system administrator.'}</span>
      </div>
     </section>
    </FadeInView>
   </div>
  </main>
 </div>;
}
