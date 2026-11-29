'use client';
import {useParams} from 'next/navigation';
import {PageSkeleton,ChartSkeleton} from './skeletons';
function useLoadingLocale(){const params=useParams<{locale?:string}>();return params?.locale==='en'?'en':'vi';}
export function RouteLoading({variant}:{variant:'home'|'php'|'auth'|'admin'}){return <PageSkeleton locale={useLoadingLocale()} variant={variant}/>;}
export function ChartLoading({className}:{className?:string}){return <ChartSkeleton locale={useLoadingLocale()} className={className}/>;}
