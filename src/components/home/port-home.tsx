'use client';
import Image from 'next/image';
import {HomeHeader} from './home-header';
import './home-hero.css';
import './home-overview.css';
import {useState} from 'react';
import type {AccountUser} from '@/lib/auth/types';
import {Anchor,ArrowUpRight,Compass,Database,Activity,MapPin,Search} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {SiteFooter} from '@/components/layout/site-footer';
import {AnimatedNumber,FadeInView} from '@/components/ui/motion-primitives';
import {getMessages,type Locale} from '@/lib/i18n';
import {filterPorts} from '@/lib/ports/domain';
import type {PortRecord,Region} from '@/lib/ports/types';
import {PortMap} from './port-map';
import {HeroOceanBackdrop} from './hero-ocean-backdrop';
import {PortDirectory} from './port-directory';
import {PortDetails} from './port-details';
import {LiveShippingRanking} from './live-shipping-ranking';
import {TradeChart} from './trade-chart';
import type {TradeData} from '@/lib/trade/types';

export type HomePhpPulse={
 todayCalls:number|null;
 todayDwt:number|null;
 totalDwt:number|null;
 totalCalls:number|null;
 lastDay:string|null;
};

export function PortHome({
 locale,
 ports,
 loadError,
 tradeDataset,
 tradeLoadError=false,
 phpPulse,
 currentDay,
 user=null,
 initialQuery='',
 initialRegion='all',
 initialSelected=null,
}:{
 locale:Locale;
 ports:PortRecord[];
 loadError:boolean;
 tradeDataset?:TradeData;
 tradeLoadError?:boolean;
 phpPulse?:HomePhpPulse;
 currentDay:string;
 user?:AccountUser|null;
 initialQuery?:string;
 initialRegion?:string;
 initialSelected?:string|null;
}){
 const t=getMessages(locale);
 const vi=locale==='vi';
 const [query,setQuery]=useState(initialQuery);
 const [region,setRegion]=useState(initialRegion);
 const [selected,setSelected]=useState<string|null>(initialSelected);
 const filtered=filterPorts(ports,query,region);
 const holdingSelected=ports.find(p=>p.internalCode===selected&&p.mapVisible===false);
 const context=new URLSearchParams();
 if(query)context.set('q',query);
 if(region!=='all')context.set('region',region);
 if(selected)context.set('port',selected);

 const northCount=ports.filter(p=>p.region==='north').length;
 const centralCount=ports.filter(p=>p.region==='central').length;
 const southCount=ports.filter(p=>p.region==='south').length;

 const latestTrade=tradeDataset?.months
  ?.filter(m=>m.exportsUsd!==null&&m.importsUsd!==null)
  .at(-1);
 const latestTurnoverBn=latestTrade?((latestTrade.exportsUsd??0)+(latestTrade.importsUsd??0))/1_000_000_000:null;

 function jumpToRegion(targetRegion:Region){
  setRegion(targetRegion);
  document.getElementById('directory')?.scrollIntoView({behavior:'smooth',block:'start'});
 }

 const regionCards:{id:Region;title:string;clusters:string;image:string;count:number}[]=[
  {
   id:'north',
   title:vi?'Cụm cảng Miền Bắc':'Northern Port Cluster',
   clusters:vi?'Hải Phòng · Lạch Huyện · Quảng Ninh':'Hai Phong · Lach Huyen · Quang Ninh',
   image:'/images/php-haiphong-banner.jpg',
   count:northCount,
  },
  {
   id:'central',
   title:vi?'Cụm cảng Miền Trung':'Central Port Cluster',
   clusters:vi?'Đà Nẵng · Quy Nhơn · Nghệ Tĩnh':'Da Nang · Quy Nhon · Nghe Tinh',
   image:'/images/region-central.jpg',
   count:centralCount,
  },
  {
   id:'south',
   title:vi?'Cụm cảng Miền Nam':'Southern Port Cluster',
   clusters:vi?'Cái Mép – Thị Vải · TP.HCM · Đồng Nai':'Cai Mep – Thi Vai · HCMC · Dong Nai',
   image:'/images/region-south.jpg',
   count:southCount,
  },
 ];

 return <div className="port-site home-shell">
  <HomeHeader locale={locale} user={user} context={context.toString()}/>
  <main>
   <section className="home-hero">
    <HeroOceanBackdrop/>
    <FadeInView className="hero-copy" y={14}>
     <p className="eyebrow hero-eyebrow-pill"><span className="hero-live-dot"/>{t.eyebrow}</p>
     <h1>
      {vi
       ?<>Theo dõi dữ liệu <span className="hero-heading-accent">cảng Việt Nam</span></>
       :<>Track <span className="hero-heading-accent">Vietnam’s port data</span></>}
     </h1>
     <p className="hero-lead">{t.introDetail}</p>

     <div className="home-hero-actions">
      <a className="home-primary-action" href="#directory">
       <Anchor size={16}/>
       {t.explore}
       <ArrowUpRight size={16}/>
      </a>
      <a className="home-secondary-action" href="#vietnam-trade">
       {vi?'Xem dữ liệu thương mại':'Explore trade data'}
       <ArrowUpRight size={15}/>
      </a>
     </div>

     <div className="hero-metric-bar" aria-label={vi?'Chỉ số tổng quan':'Platform overview metrics'}>
      <a href="#directory" className="hero-metric-item">
       <strong><AnimatedNumber value={ports.length} locale={locale}/></strong>
       <span>{vi?'Mã cảng & DN':'Port tickers'}</span>
      </a>
      <a href="#directory" className="hero-metric-item">
       <strong><AnimatedNumber value={3} locale={locale}/> <small>{vi?'miền':'regions'}</small></strong>
       <span>{vi?'Bắc · Trung · Nam':'North · Central · South'}</span>
      </a>
      {latestTurnoverBn!==null&&(
       <a href="#vietnam-trade" className="hero-metric-item">
        <strong>$<AnimatedNumber value={latestTurnoverBn} locale={locale} minimumFractionDigits={1} maximumFractionDigits={1}/> <small>{vi?'tỷ':'B'}</small></strong>
        <span>{latestTrade?`${vi?'XNK':'Trade'} ${latestTrade.period.slice(5)}/${latestTrade.period.slice(0,4)}`:(vi?'Kim ngạch XNK':'Merchandise trade')}</span>
       </a>
      )}
      <a href="#shipping-lines" className="hero-metric-item">
       <strong>Top <AnimatedNumber value={10} locale={locale}/></strong>
       <span>{vi?'Hãng tàu toàn cầu':'Global carriers'}</span>
      </a>
     </div>

     <div className="hero-region-pills" aria-label={vi?'Đi nhanh tới cụm vùng biển':'Jump to maritime region'}>
      <span className="hero-region-pills-label"><Compass size={13}/>{vi?'Cụm cảng:':'Corridors:'}</span>
      {([
       {id:'north' as Region,label:t.north,count:northCount},
       {id:'central' as Region,label:t.central,count:centralCount},
       {id:'south' as Region,label:t.south,count:southCount},
      ]).map(item=>(
       <button
        key={item.id}
        type="button"
        onClick={()=>jumpToRegion(item.id)}
        className={`hero-region-pill${region===item.id?' is-active':''}`}
       >
        <MapPin size={12}/>
        {item.label}
        <em>{item.count}</em>
       </button>
      ))}
     </div>
    </FadeInView>

    <FadeInView className="home-map-stage" delay={0.08} y={14}>
     <svg className="home-map-nautical-grid" viewBox="0 0 600 660" fill="none" aria-hidden="true">
      <circle cx="315" cy="330" r="135" stroke="currentColor" strokeDasharray="3 7" strokeWidth="1"/>
      <circle cx="315" cy="330" r="225" stroke="currentColor" strokeDasharray="4 9" strokeWidth="1"/>
      <circle cx="315" cy="330" r="305" stroke="currentColor" strokeDasharray="2 10" strokeWidth="1"/>
      <line x1="315" y1="20" x2="315" y2="640" stroke="currentColor" strokeDasharray="3 8" strokeWidth="1"/>
      <line x1="20" y1="330" x2="580" y2="330" stroke="currentColor" strokeDasharray="3 8" strokeWidth="1"/>
     </svg>
     <PortMap ports={ports} locale={locale} selectedId={selected} onSelect={setSelected}/>
     <p className="home-map-caption">{t.mapHint}</p>
    </FadeInView>
   </section>

   <FadeInView>
    <section id="directory" className="directory-section">
     <div className="section-heading">
      <div>
       <p className="eyebrow">{locale==='vi'?'DANH MỤC CẢNG':'PORT DIRECTORY'}</p>
       <h2>{t.directoryTitle}</h2>
       <p>{t.directoryIntro}</p>
      </div>
      <span className="source-tag">{t.sourceNote}</span>
     </div>

     <div className="region-corridor-grid" aria-label={vi?'Lọc nhanh theo cụm vùng biển':'Filter by maritime region'}>
      {regionCards.map(card=>{
       const active=region===card.id;
       return (
        <button
         key={card.id}
         type="button"
         onClick={()=>setRegion(active?'all':card.id)}
         aria-pressed={active}
         className={`region-corridor-card${active?' is-active':''}`}
        >
         <Image
          src={card.image}
          alt={card.title}
          fill
          sizes="(min-width: 900px) 33vw, 100vw"
          className="region-corridor-img"
         />
         <span className="region-corridor-scrim" aria-hidden="true"/>
         <span className="region-corridor-body">
          <span className="region-corridor-pill">{card.count} {vi?'cảng':'ports'}</span>
          <strong>{card.title}</strong>
          <small>{card.clusters}</small>
         </span>
        </button>
       );
      })}
     </div>

     <div className="directory-filters">
      <label className="search-box">
       <Search size={18}/>
       <input aria-label={t.searchLabel} placeholder={t.search} value={query} onChange={e=>{setQuery(e.target.value)}}/>
      </label>
      <div className="region-tabs">
       {(['all','north','central','south'] as const).map(r=>(
        <button key={r} type="button" aria-pressed={region===r} onClick={()=>{setRegion(r)}}>{t[r]}</button>
       ))}
      </div>
     </div>

     {loadError
      ?<div role="alert" className="empty-message">{t.loadError}<Button onClick={()=>window.location.reload()}>{t.retry}</Button></div>
      :<PortDirectory ports={filtered} locale={locale} selectedId={selected} phpPulse={phpPulse}/>}
     {holdingSelected&&<div className="mt-4 max-w-sm"><PortDetails port={holdingSelected} locale={locale} onClose={()=>setSelected(null)}/></div>}
     <p className="directory-note">{t.evidenceNote} {t.mapMissing}</p>
    </section>
   </FadeInView>

   <FadeInView>
    <TradeChart locale={locale} currentDay={currentDay} dataset={tradeDataset} loadError={tradeLoadError}/>
   </FadeInView>

   <FadeInView>
    <LiveShippingRanking locale={locale}/>
   </FadeInView>

   <FadeInView>
    <section className="home-method" aria-label={locale==='vi'?'Thông tin dữ liệu':'About the data'}>
     <div>
      <span className="home-method-icon"><Database size={20}/></span>
      <div>
       <h3>{locale==='vi'?'Dữ liệu có nguồn đối chiếu':'Traceable data sources'}</h3>
       <p>{locale==='vi'?'Các báo cáo đi kèm nguồn, thời điểm cập nhật và phạm vi thống kê minh bạch.':'Reports include their primary source, update timestamp, and statistical scope.'}</p>
      </div>
     </div>
     <div>
      <span className="home-method-icon"><Activity size={20}/></span>
      <div>
       <h3>{locale==='vi'?'Đọc số liệu đúng phạm vi':'Understand each metric'}</h3>
       <p>{locale==='vi'?'DWT là sức chở tàu theo kế hoạch. Kim ngạch thương mại là giá trị hàng hóa bằng USD.':'DWT measures planned vessel capacity. Trade value measures merchandise in USD.'}</p>
      </div>
     </div>
    </section>
   </FadeInView>
  </main>
  <SiteFooter locale={locale} year={currentDay.slice(0,4)}/>
 </div>;
}
