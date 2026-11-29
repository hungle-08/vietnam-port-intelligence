import {Suspense} from 'react';
import {PageSkeleton} from '@/components/loading/skeletons';
import {notFound,redirect} from 'next/navigation';
import {isLocale,type Locale} from '@/lib/i18n';
import {getCurrentUser} from '@/lib/auth/session';
import {AuthForm} from './auth-form';
async function Content({locale}:{locale:Locale}){
 if(await getCurrentUser())redirect(`/${locale}`);
 return <AuthForm locale={locale}/>;
}
export async function AuthPage({params}:{params:Promise<{locale:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();
 return <Suspense fallback={<PageSkeleton locale={locale} variant="auth"/>}><Content locale={locale}/></Suspense>;
}
