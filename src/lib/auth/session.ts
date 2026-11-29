import 'server-only';
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import type {Locale} from '@/lib/i18n';
import {authStore} from './repository';
import {hashSessionToken} from './security';
export const SESSION_COOKIE='vpi_session';
export async function getCurrentUser(){
 const token=(await cookies()).get(SESSION_COOKIE)?.value;
 const hash=token?hashSessionToken(token):null;
 if(!hash)return null;
 return authStore.currentUser(hash);
}
export async function requireUser(locale:Locale='vi'){
 const user=await getCurrentUser();
 if(!user)redirect(`/${locale}/login`);
 return user;
}
