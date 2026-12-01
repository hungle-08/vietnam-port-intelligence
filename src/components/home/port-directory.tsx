'use client';

import Image from 'next/image';
import Link from 'next/link';
import {motion,useReducedMotion} from 'motion/react';
import {Anchor,ArrowUpRight,Building2,Clock3,MapPin,Ship} from 'lucide-react';
import {getMessages,portName,type Locale} from '@/lib/i18n';
import type {PortRecord,Region} from '@/lib/ports/types';
import type {HomePhpPulse} from './port-home';
import './port-directory.css';

const REGION_ACCENT:Record<Region,{bg:string;fg:string;border:string}>={
 north:{bg:'color-mix(in srgb, #0b74c4 11%, var(--card))',fg:'#0965ae',border:'color-mix(in srgb, #0b74c4 28%, var(--border))'},
 central:{bg:'color-mix(in srgb, #4f46e5 10%, var(--card))',fg:'#4338ca',border:'color-mix(in srgb, #4f46e5 26%, var(--border))'},
 south:{bg:'color-mix(in srgb, #0284c7 11%, var(--card))',fg:'#0369a1',border:'color-mix(in srgb, #0284c7 28%, var(--border))'},
};

export function PortDirectory({
 ports,
 locale,
 selectedId,
 phpPulse,
}:{
 ports:PortRecord[];
 locale:Locale;
 selectedId:string|null;
 phpPulse?:HomePhpPulse;
}){
 const t=getMessages(locale),vi=locale==='vi';
 const reduced=useReducedMotion();
 const featuredPhp=ports.find(port=>port.stockTicker==='PHP')??null;
 const others=ports.filter(port=>port.stockTicker!=='PHP');
 const ready=featuredPhp?1:0;

 return <div className="port-catalog">
  <div className="port-catalog-summary">
   <span><strong>{ports.length}</strong> {vi?'cảng / doanh nghiệp':'ports / operators'}</span>
   <span className="port-catalog-availability"><i/>{ready} {vi?'có trang chi tiết':'detail page available'}</span>
  </div>

  {ports.length?(
   <>
    {featuredPhp&&(
     <Link
      href={`/${locale}/ports/PHP`}
      className="port-spotlight"
      aria-label={`${portName(featuredPhp,locale)} · ${vi?'Xem chi tiết':'View details'}`}
     >
      <div className="port-spotlight-media">
       <Image
        src="/images/php-haiphong-banner.jpg"
        alt={vi?'Hệ thống Cảng Hải Phòng và bến nước sâu Lạch Huyện':'Port of Hai Phong and Lach Huyen deep-water berths'}
        fill
        sizes="(min-width: 960px) 44vw, 100vw"
        className="port-spotlight-img"
       />
       <div className="port-spotlight-scrim" aria-hidden="true"/>
       <div className="port-spotlight-badges">
        <span className="port-spotlight-live"><i/>{vi?'Đã có dữ liệu trực tiếp':'Live data available'}</span>
        <span className="port-spotlight-schedule">{vi?'Cập nhật 08:00 & 14:00':'Synced 08:00 & 14:00'}</span>
       </div>
      </div>

      <div className="port-spotlight-body">
       <div className="port-spotlight-head">
        <div className="port-spotlight-ticker">
         <strong>PHP</strong>
         <span>{featuredPhp.exchange||'UPCOM'}</span>
        </div>
        <span className="port-spotlight-region"><MapPin size={13}/>{featuredPhp.sourceLocation} · {t[featuredPhp.region]}</span>
       </div>

       <h3>{portName(featuredPhp,locale)}</h3>
       <p className="port-spotlight-desc">
        {vi
         ?'Báo cáo tổng hợp lượt tàu và sức chở DWT theo kế hoạch cho 5 cảng thuộc hệ thống Hải Phòng cùng biểu đồ so sánh thị phần Lạch Huyện (HICT · HTIT · HHIT).'
         :'Full planned vessel calls and DWT analytics across all 5 Hai Phong system terminals, plus Lach Huyen deep-water share (HICT · HTIT · HHIT).'}
       </p>

       <div className="port-spotlight-footer">
        <div className="port-spotlight-stats">
         {phpPulse?.todayCalls!==null&&phpPulse?.todayCalls!==undefined&&(
          <span><Ship size={14}/><strong>{phpPulse.todayCalls}</strong> {vi?'tàu dự kiến hôm nay':'calls today'}</span>
         )}
         {phpPulse?.totalCalls&&(
          <span><Building2 size={14}/><strong>{new Intl.NumberFormat(vi?'vi-VN':'en-US').format(phpPulse.totalCalls)}</strong> {vi?'lượt tích lũy':'cumulative calls'}</span>
         )}
        </div>
        <span className="port-spotlight-cta">
         {vi?'Mở báo cáo chi tiết':'Open full report'}
         <ArrowUpRight size={16}/>
        </span>
       </div>
      </div>
     </Link>
    )}

    {others.length>0&&(
     <div className="port-catalog-grid">
      {others.map((port,index)=>{
       const ticker=port.stockTicker||port.internalCode;
       const tone=REGION_ACCENT[port.region];
       return (
        <motion.article
         key={port.internalCode}
         layout={!reduced}
         initial={reduced?false:{opacity:0,y:10}}
         animate={{opacity:1,y:0}}
         transition={{duration:0.26,delay:Math.min(index*0.025,0.2),ease:[0.22,1,0.36,1]}}
         className={`port-catalog-card is-pending${selectedId===port.internalCode?' is-selected':''}`}
         data-region={port.region}
        >
         <div className="port-catalog-card-top">
          <span
           className="port-catalog-crest"
           style={{background:tone.bg,color:tone.fg,borderColor:tone.border}}
          >
           {ticker.slice(0,3)}
          </span>
          <div className="port-catalog-top-badges">
           {port.exchange&&<span className="port-catalog-exchange">{port.exchange}</span>}
           <span className="port-catalog-badge">{vi?'Sắp ra mắt':'Planned'}</span>
          </div>
         </div>

         <div className="port-catalog-code">
          <strong>{ticker}</strong>
         </div>
         <h3>{portName(port,locale)}</h3>
         <p className="port-catalog-cluster">{port.seaportName}</p>
         <p className="port-catalog-location">
          <MapPin size={13}/>
          {port.sourceLocation}
          <span>· {port.entityType==='group'?(vi?'Hệ thống cảng':'Port network'):t[port.region]}</span>
         </p>
         <div className="port-catalog-card-footer">
          <span>{vi?'Dữ liệu vận hành đang tích hợp':'Operational feed in progress'}</span>
          <Clock3 size={15}/>
         </div>
        </motion.article>
       );
      })}
     </div>
    )}
   </>
  ):(
   <div className="port-catalog-empty" role="status"><Anchor size={28}/><p>{t.noResults}</p></div>
  )}
 </div>;
}
