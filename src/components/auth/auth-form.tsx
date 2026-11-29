'use client';
import {SiteBrand} from '@/components/layout/site-brand';
import {Spinner} from '@/components/ui/spinner';
import {useActionState,useState,type FormEvent} from 'react';
import {validateCredentials} from '@/lib/auth/validation';
import Link from 'next/link';
import {ThemeToggle} from '@/components/theme/theme-toggle';
import {Anchor,Eye,EyeOff} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {submitAuth} from '@/lib/auth/actions';
import {authMessages} from '@/lib/auth/messages';
import type {AuthState} from '@/lib/auth/types';
import type {Locale} from '@/lib/i18n';
export function AuthForm({locale}:{locale:Locale}){
 const t=authMessages(locale);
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

 return <div className="auth-page">
  <header className="auth-header"><SiteBrand locale={locale} href={`/${locale}/login`}/><div className="auth-header-controls"><ThemeToggle locale={locale}/><div className="home-language" aria-label={t.language}>{(['vi','en'] as const).map(l=><Link key={l} href={`/${l}/login`} aria-current={locale===l?'page':undefined}>{l.toUpperCase()}</Link>)}</div></div></header>
  <main className="auth-main"><section className="auth-card" aria-labelledby="auth-title">
   <div className="auth-emblem"><Anchor size={28}/></div><p className="eyebrow">VIETNAM PORT INTELLIGENCE</p><h1 id="auth-title">{t.loginTitle}</h1><p className="auth-intro">{t.intro}</p>
   <form action={action} onSubmit={validateForm} onChange={()=>setClientFields({})} className="auth-form">
    {state.error&&<p className="auth-error" role="alert">{t[state.error]}</p>}
    <div className="auth-field"><label htmlFor="email">{t.email}</label><input id="email" name="email" type="email" inputMode="email" autoComplete="email" required maxLength={254} defaultValue={state.values?.email} aria-invalid={!!fields?.email} aria-describedby={fields?.email?'email-error':undefined} placeholder="you@example.com"/>{fields?.email&&<p id="email-error" className="auth-field-error">{fields.email}</p>}</div>
    <div className="auth-field"><label htmlFor="password">{t.password}</label><div className="auth-password"><input id="password" name="password" type={visible?'text':'password'} autoComplete="current-password" required aria-invalid={!!fields?.password} aria-describedby={fields?.password?'password-error':undefined}/><button type="button" onClick={()=>setVisible(!visible)} aria-label={visible?t.hide:t.show} aria-pressed={visible}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>{fields?.password&&<p id="password-error" className="auth-field-error">{fields.password}</p>}</div>
    <Button type="submit" className="auth-submit" disabled={pending} aria-busy={pending}>{pending?<><Spinner aria-hidden="true" role={undefined} aria-label={undefined}/>{t.pending}</>:t.login}</Button>
   </form>
  </section></main>
 </div>;
}
