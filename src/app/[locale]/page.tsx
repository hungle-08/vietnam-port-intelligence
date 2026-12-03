import {requireUser} from '@/lib/auth/session';
import { Suspense } from 'react';
import {PageSkeleton} from '@/components/loading/skeletons';
import { notFound } from 'next/navigation';
import { getMessages, isLocale, type Locale } from '@/lib/i18n';
import { getPortDirectory } from '@/lib/ports/repository';
import {vietnamDay} from '@/lib/php/config';
import {getPhpDataSummary,getPhpTodayArrivals} from '@/lib/php/repository';
import {getCdnDataSummary,getCdnTodayArrivals} from '@/lib/cdn/queries';
import {getGmdDataSummary,getGmdTodayArrivals} from '@/lib/gmd/queries';
import {getSgpDataSummary,getSgpTodayArrivals} from '@/lib/sgp/queries';
import {getDvpDataSummary,getDvpTodayArrivals} from '@/lib/dvp/queries';
import {getVgrDataSummary,getVgrTodayArrivals} from '@/lib/vgr/queries';
import {getPdnDataSummary,getPdnTodayArrivals} from '@/lib/pdn/queries';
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
 const [portResult,tradeResult,todayResult,summaryResult,cdnTodayResult,cdnSummaryResult,gmdTodayResult,gmdSummaryResult,sgpTodayResult,sgpSummaryResult,dvpTodayResult,dvpSummaryResult,vgrTodayResult,vgrSummaryResult,pdnTodayResult,pdnSummaryResult]=await Promise.allSettled([
  getPortDirectory(),
  fetchTradeData(),
  getPhpTodayArrivals(today),
  getPhpDataSummary(),
  getCdnTodayArrivals(today),
  getCdnDataSummary(),
  getGmdTodayArrivals(today),
  getGmdDataSummary(),
  getSgpTodayArrivals(today),
  getSgpDataSummary(),
  getDvpTodayArrivals(today),
  getDvpDataSummary(),
  getVgrTodayArrivals(today),
  getVgrDataSummary(),
  getPdnTodayArrivals(today),
  getPdnDataSummary(),
 ]);
 if(portResult.status==='fulfilled')ports=portResult.value;else loadError=true;
 const phpPulse:HomePhpPulse={
  todayCalls:todayResult.status==='fulfilled'&&todayResult.value.available?todayResult.value.arrivals.length:null,
  todayDwt:todayResult.status==='fulfilled'&&todayResult.value.available?todayResult.value.arrivals.reduce((s,a)=>s+(a.dwt??0),0):null,
  totalDwt:summaryResult.status==='fulfilled'?summaryResult.value.totals.dwt:null,
  totalCalls:summaryResult.status==='fulfilled'?summaryResult.value.totals.arrivals:null,
  lastDay:summaryResult.status==='fulfilled'?summaryResult.value.coverage.lastDay:null,
 };
 const cdnPulse:HomePhpPulse={
  todayCalls:cdnTodayResult.status==='fulfilled'&&cdnTodayResult.value.available?cdnTodayResult.value.arrivals.length:null,
  todayDwt:cdnTodayResult.status==='fulfilled'&&cdnTodayResult.value.available?cdnTodayResult.value.arrivals.reduce((s,a)=>s+(a.dwt??0),0):null,
  totalDwt:cdnSummaryResult.status==='fulfilled'?cdnSummaryResult.value.totalDwt:null,
  totalCalls:cdnSummaryResult.status==='fulfilled'?cdnSummaryResult.value.totalCalls:null,
  lastDay:cdnSummaryResult.status==='fulfilled'?cdnSummaryResult.value.lastDay:null,
 };
 const gmdPulse:HomePhpPulse={
  todayCalls:gmdTodayResult.status==='fulfilled'&&gmdTodayResult.value.available?gmdTodayResult.value.arrivals.length:null,
  todayDwt:gmdTodayResult.status==='fulfilled'&&gmdTodayResult.value.available?gmdTodayResult.value.arrivals.reduce((s,a)=>s+(a.dwt??0),0):null,
  totalDwt:gmdSummaryResult.status==='fulfilled'?gmdSummaryResult.value.totalDwt:null,
  totalCalls:gmdSummaryResult.status==='fulfilled'?gmdSummaryResult.value.totalCalls:null,
  lastDay:gmdSummaryResult.status==='fulfilled'?gmdSummaryResult.value.lastDay:null,
 };
 const sgpPulse:HomePhpPulse={
  todayCalls:sgpTodayResult.status==='fulfilled'&&sgpTodayResult.value.available?sgpTodayResult.value.arrivals.length:null,
  todayDwt:sgpTodayResult.status==='fulfilled'&&sgpTodayResult.value.available?sgpTodayResult.value.arrivals.reduce((s,a)=>s+(a.dwt??0),0):null,
  totalDwt:sgpSummaryResult.status==='fulfilled'?sgpSummaryResult.value.totalDwt:null,
  totalCalls:sgpSummaryResult.status==='fulfilled'?sgpSummaryResult.value.totalCalls:null,
  lastDay:sgpSummaryResult.status==='fulfilled'?sgpSummaryResult.value.lastDay:null,
 };
 const dvpPulse:HomePhpPulse={
  todayCalls:dvpTodayResult.status==='fulfilled'&&dvpTodayResult.value.available?dvpTodayResult.value.arrivals.length:null,
  todayDwt:dvpTodayResult.status==='fulfilled'&&dvpTodayResult.value.available?dvpTodayResult.value.arrivals.reduce((s,a)=>s+(a.dwt??0),0):null,
  totalDwt:dvpSummaryResult.status==='fulfilled'?dvpSummaryResult.value.totalDwt:null,
  totalCalls:dvpSummaryResult.status==='fulfilled'?dvpSummaryResult.value.totalCalls:null,
  lastDay:dvpSummaryResult.status==='fulfilled'?dvpSummaryResult.value.lastDay:null,
 };
 const vgrPulse:HomePhpPulse={
  todayCalls:vgrTodayResult.status==='fulfilled'&&vgrTodayResult.value.available?vgrTodayResult.value.arrivals.length:null,
  todayDwt:vgrTodayResult.status==='fulfilled'&&vgrTodayResult.value.available?vgrTodayResult.value.arrivals.reduce((s,a)=>s+(a.dwt??0),0):null,
  totalDwt:vgrSummaryResult.status==='fulfilled'?vgrSummaryResult.value.totalDwt:null,
  totalCalls:vgrSummaryResult.status==='fulfilled'?vgrSummaryResult.value.totalCalls:null,
  lastDay:vgrSummaryResult.status==='fulfilled'?vgrSummaryResult.value.lastDay:null,
 };
 const pdnPulse:HomePhpPulse={
  todayCalls:pdnTodayResult.status==='fulfilled'&&pdnTodayResult.value.available?pdnTodayResult.value.arrivals.length:null,
  todayDwt:pdnTodayResult.status==='fulfilled'&&pdnTodayResult.value.available?pdnTodayResult.value.arrivals.reduce((s,a)=>s+(a.dwt??0),0):null,
  totalDwt:pdnSummaryResult.status==='fulfilled'?pdnSummaryResult.value.totalDwt:null,
  totalCalls:pdnSummaryResult.status==='fulfilled'?pdnSummaryResult.value.totalCalls:null,
  lastDay:pdnSummaryResult.status==='fulfilled'?pdnSummaryResult.value.lastDay:null,
 };
 const query=await searchParams;
 const region=typeof query.region==='string'&&['all','north','central','south'].includes(query.region)?query.region:'all';
 return <PortHome user={user} locale={locale} ports={ports} loadError={loadError} tradeDataset={tradeResult.status==='fulfilled'?tradeResult.value:undefined} tradeLoadError={tradeResult.status==='rejected'} phpPulse={phpPulse} cdnPulse={cdnPulse} gmdPulse={gmdPulse} sgpPulse={sgpPulse} dvpPulse={dvpPulse} vgrPulse={vgrPulse} pdnPulse={pdnPulse} currentDay={today} initialQuery={typeof query.q==='string'?query.q:''} initialRegion={region} initialSelected={typeof query.port==='string'?query.port:null}/>;
}
export default async function Page({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}) {
 const {locale}=await params;if(!isLocale(locale)) notFound();
 return <Suspense fallback={<PageSkeleton locale={locale} variant="home"/>}><DirectoryHome locale={locale} searchParams={searchParams}/></Suspense>;
}
