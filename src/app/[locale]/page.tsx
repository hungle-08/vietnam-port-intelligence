import {requireUser} from '@/lib/auth/session';
import { Suspense } from 'react';
import {PageSkeleton} from '@/components/loading/skeletons';
import { notFound } from 'next/navigation';
import { getMessages, isLocale, type Locale } from '@/lib/i18n';
import { getPortDirectory } from '@/lib/ports/repository';
import {vietnamDay} from '@/lib/php/config';
import {getPhpDataSummary,getPhpTodayArrivals} from '@/lib/php/repository';
import {fetchTradeData} from '@/lib/trade/api';
import { PortHome, type HomePhpPulse } from '@/components/home/port-home';
import type { Metadata } from 'next';
export async function generateMetadata({params}:{params:Promise<{locale:string}>}):Promise<Metadata> {
 const {locale}=await params;if(!isLocale(locale)) return {};
 return {title:'Vietnam Port Intelligence',description:getMessages(locale).intro,alternates:{languages:{vi:'/vi',en:'/en'}}};
}
async function DirectoryHome({locale,searchParams}:{locale:Locale;searchParams:Promise<Record<string,string|string[]|undefined>>}) {
 const user=await requireUser(locale);
 const today=vietnamDay();
 let ports: Awaited<ReturnType<typeof getPortDirectory>>=[];let loadError=false;
 const [portResult,tradeResult,todayResult,summaryResult]=await Promise.allSettled([
  getPortDirectory(),
  fetchTradeData(),
  getPhpTodayArrivals(today),
  getPhpDataSummary(),
 ]);
 if(portResult.status==='fulfilled')ports=portResult.value;else loadError=true;
 const phpPulse:HomePhpPulse={
  todayCalls:todayResult.status==='fulfilled'&&todayResult.value.available?todayResult.value.arrivals.length:null,
  todayDwt:todayResult.status==='fulfilled'&&todayResult.value.available?todayResult.value.arrivals.reduce((s,a)=>s+(a.dwt??0),0):null,
  totalDwt:summaryResult.status==='fulfilled'?summaryResult.value.totals.dwt:null,
  totalCalls:summaryResult.status==='fulfilled'?summaryResult.value.totals.arrivals:null,
  lastDay:summaryResult.status==='fulfilled'?summaryResult.value.coverage.lastDay:null,
 };
 const query=await searchParams;
 const region=typeof query.region==='string'&&['all','north','central','south'].includes(query.region)?query.region:'all';
 return <PortHome user={user} locale={locale} ports={ports} loadError={loadError} tradeDataset={tradeResult.status==='fulfilled'?tradeResult.value:undefined} tradeLoadError={tradeResult.status==='rejected'} phpPulse={phpPulse} currentDay={today} initialQuery={typeof query.q==='string'?query.q:''} initialRegion={region} initialSelected={typeof query.port==='string'?query.port:null}/>;
}
export default async function Page({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}) {
 const {locale}=await params;if(!isLocale(locale)) notFound();
 return <Suspense fallback={<PageSkeleton locale={locale} variant="home"/>}><DirectoryHome locale={locale} searchParams={searchParams}/></Suspense>;
}
