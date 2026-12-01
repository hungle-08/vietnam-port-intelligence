'use client';
import {useState} from 'react';
import Image from 'next/image';
import {Skeleton} from '@/components/ui/skeleton';
import type {Locale} from '@/lib/i18n';

export function TerminalPhoto({src,name,locale}:{src:string;name:string;locale:Locale}){
 const [loaded,setLoaded]=useState(false);
 const [failed,setFailed]=useState(false);
 const activeSrc=failed?'/images/php-haiphong-banner.jpg':src;
 return (
  <div className="terminal-photo">
   {!loaded&&<Skeleton className="terminal-photo-skeleton"/>}
   <Image
    src={activeSrc}
    alt={`${locale==='vi'?'Hình ảnh':'Photo of'} ${name}`}
    width={1200}
    height={750}
    unoptimized={!failed}
    loading="lazy"
    onLoad={()=>setLoaded(true)}
    onError={()=>{
     if(!failed){
      setFailed(true);
     }
    }}
    style={{opacity:loaded?1:0,transition:'opacity .35s ease'}}
   />
  </div>
 );
}
