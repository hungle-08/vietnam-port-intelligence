'use client';

import Image from 'next/image';
import Link from 'next/link';
import {motion,useReducedMotion} from 'motion/react';
import {Anchor,ArrowUpRight,Building2,Clock3,MapPin,Ship} from 'lucide-react';
import {getMessages,portName,type Locale} from '@/lib/i18n';
import type {PortRecord,Region} from '@/lib/ports/types';
import type {HomePhpPulse} from './port-home';
import './port-directory.css';

const PORT_CARD_MEDIA:Record<string,{src:string;kind?:'photo'|'logo'}>={
 PHP:{src:'/images/php-haiphong-banner.jpg'},
 GMD:{src:'/images/ports/gmd-gemalink-aerial.jpg'},
 VGR:{src:'/images/ports/vgr-aerial.jpg'},
 DVP:{src:'/images/ports/dvp.jpg'},
 PDN:{src:'/images/ports/pdn-godau.jpg'},
 CDN:{src:'/images/ports/cdn-tiensa.jpg'},
 CQN:{src:'/images/ports/cqn-cailan.jpg'},
 DXP:{src:'/images/ports/dxp-aerial.jpg'},
 PSP:{src:'/images/ports/psp.jpg'},
 PAP:{src:'/images/ports/pap.jpg'},
 SGP:{src:'/images/ports/sgp-caimap-aerial.jpg'},
 QNP:{src:'/images/ports/qnp.jpg'},
 QSP:{src:'/images/ports/qsp-aerial.jpg'},
 NAP:{src:'/images/ports/nap.jpg'},
 MVN:{src:'/images/ports/mvn-logo.png',kind:'logo'},
};

const REGION_FALLBACK_PHOTO:Record<Region,string>={
 north:'/images/php-haiphong-banner.jpg',
 central:'/images/region-central.jpg',
 south:'/images/region-south.jpg',
};

const LIVE_PORT_ORDER=['PHP','CDN','GMD','SGP','DVP','VGR','PDN'] as const;

export function PortDirectory({
 ports,
 locale,
 selectedId,
 phpPulse,
 cdnPulse,
 gmdPulse,
 sgpPulse,
 dvpPulse,
 vgrPulse,
 pdnPulse,
}:{
 ports:PortRecord[];
 locale:Locale;
 selectedId:string|null;
 phpPulse?:HomePhpPulse;
 cdnPulse?:HomePhpPulse;
 gmdPulse?:HomePhpPulse;
 sgpPulse?:HomePhpPulse;
 dvpPulse?:HomePhpPulse;
 vgrPulse?:HomePhpPulse;
 pdnPulse?:HomePhpPulse;
}){
 const t=getMessages(locale),vi=locale==='vi';
 const reduced=useReducedMotion();
 const orderedPorts=[
  ...LIVE_PORT_ORDER.flatMap(code=>ports.filter(port=>port.stockTicker===code)),
  ...ports.filter(port=>!LIVE_PORT_ORDER.includes(port.stockTicker as (typeof LIVE_PORT_ORDER)[number])),
 ];
 const ready=orderedPorts.filter(port=>LIVE_PORT_ORDER.includes(port.stockTicker as (typeof LIVE_PORT_ORDER)[number])).length;

 return <div className="port-catalog">
  <div className="port-catalog-summary">
   <span><strong>{ports.length}</strong> {vi?'cảng / doanh nghiệp':'ports / operators'}</span>
   <span className="port-catalog-availability"><i/>{ready} {vi?'có trang chi tiết':'detail pages available'}</span>
  </div>

  {orderedPorts.length?(
   <div className="port-catalog-grid">
    {orderedPorts.map((port,index)=>{
     const ticker=port.stockTicker||port.internalCode;
     const isPhp=ticker==='PHP';
     const isCdn=ticker==='CDN';
     const isGmd=ticker==='GMD';
     const isSgp=ticker==='SGP';
     const isDvp=ticker==='DVP';
     const isVgr=ticker==='VGR';
     const isPdn=ticker==='PDN';
     const isLive=isPhp||isCdn||isGmd||isSgp||isDvp||isVgr||isPdn;
     const pulse=isPhp?phpPulse:isCdn?cdnPulse:isGmd?gmdPulse:isSgp?sgpPulse:isDvp?dvpPulse:isVgr?vgrPulse:isPdn?pdnPulse:undefined;
     const media=PORT_CARD_MEDIA[ticker]||PORT_CARD_MEDIA[port.internalCode]||{src:REGION_FALLBACK_PHOTO[port.region],kind:'photo' as const};
     const isLogo=media.kind==='logo';
     const regionLabel=port.entityType==='group'?(vi?'Hệ thống cảng':'Port network'):t[port.region];
     const showCluster=!isLive&&Boolean(port.seaportName&&port.seaportName!==port.sourceLocation);
     const cardClassName=`port-card${isLive?' is-live':' is-pending'}${selectedId===port.internalCode?' is-selected':''}`;

     const cardContent=(
      <>
       <div className={`port-card-media${isLogo?' is-logo':''}`}>
        {isLogo?(
         <div className="port-card-logo-stage">
          <Image
           src={media.src}
           alt={portName(port,locale)}
           width={1100}
           height={330}
           sizes="(min-width: 960px) 220px, 70vw"
           className="port-card-logo-img"
          />
         </div>
        ):(
         <>
          <Image
           src={media.src}
           alt={isPhp
            ?(vi?'Hệ thống Cảng Hải Phòng và bến nước sâu Lạch Huyện':'Port of Hai Phong and Lach Huyen deep-water berths')
            :isCdn
             ?(vi?'Bến cảng Tiên Sa thuộc Cảng Đà Nẵng':'Tien Sa Port, Port of Da Nang')
             :portName(port,locale)}
           fill
           sizes="(min-width: 960px) 24vw, (min-width: 600px) 36vw, 100vw"
           className="port-card-img"
          />
          <div className="port-card-scrim" aria-hidden="true"/>
         </>
        )}
        <div className="port-card-badges">
         {isLive?(
          <span className="port-card-pill is-live"><i/>{vi?'Đã có dữ liệu trực tiếp':'Live data available'}</span>
         ):(
          <span className="port-card-pill is-pending"><i/>{vi?'Sắp ra mắt':'Planned'}</span>
         )}
        </div>
       </div>

       <div className="port-card-body">
        <div className="port-card-head">
         <div className="port-card-ticker">
          <strong>{ticker}</strong>
          {(port.exchange||isPhp)&&<span>{port.exchange||'UPCOM'}</span>}
         </div>
         <span className="port-card-region">
          <MapPin size={13}/>
          {port.sourceLocation} · {regionLabel}
         </span>
        </div>

        <h3>{portName(port,locale)}</h3>

        {isPhp&&(
         <p className="port-card-desc">
          {vi
           ?'Tổng hợp lượt tàu & sức chở DWT theo kế hoạch cho 5 cảng Hải Phòng cùng thị phần Lạch Huyện (HICT · HTIT · HHIT).'
           :'Planned vessel calls & DWT across 5 Hai Phong terminals plus Lach Huyen deep-water share (HICT · HTIT · HHIT).'}
         </p>
        )}
        {isCdn&&(
         <p className="port-card-desc">
          {vi
           ?'Theo dõi lượt tàu & sức chở DWT theo kế hoạch cập 7 cầu bến thương mại tại Bến cảng Tiên Sa (TS1A–TS5).'
           :'Planned inbound vessel calls & DWT across 7 commercial berths at Tien Sa Port (TS1A–TS5).'}
         </p>
        )}
        {isGmd&&(
         <p className="port-card-desc">
          {vi
           ?'Theo dõi lượt tàu & sức chở DWT tại Nam Đình Vũ và Gemalink cùng thị phần cụm Cái Mép – Thị Vải.'
           :'Planned inbound vessel calls & DWT across Nam Dinh Vu and Gemalink plus Cai Mep – Thi Vai share.'}
         </p>
        )}
        {isSgp&&(
         <p className="port-card-desc">
          {vi
           ?'Theo dõi lượt tàu & sức chở DWT tại Cảng Tân Thuận và Sài Gòn – Hiệp Phước cùng tab riêng 4 liên doanh Cái Mép.'
           :'Planned inbound calls & DWT at Tan Thuan and Saigon – Hiep Phuoc plus a dedicated 4-JV Cai Mep tab.'}
         </p>
        )}
        {isDvp&&(
         <p className="port-card-desc">
          {vi
           ?'Theo dõi lượt tàu & sức chở DWT tại Cảng Đình Vũ cùng thị phần cụm container bán đảo Đình Vũ.'
           :'Planned inbound calls & DWT at Dinh Vu Port plus Dinh Vu peninsula container corridor share.'}
         </p>
        )}
        {isVgr&&(
         <p className="port-card-desc">
          {vi
           ?'Theo dõi lượt tàu & sức chở DWT tại Cảng Xanh VIP cùng thị phần cụm container bán đảo Đình Vũ.'
           :'Planned inbound calls & DWT at VIP Greenport plus Dinh Vu peninsula container corridor share.'}
         </p>
        )}
        {isPdn&&(
         <p className="port-card-desc">
          {vi
           ?'Theo dõi lượt tàu, DWT & sản lượng hàng tại Cụm Gò Dầu A/B (sông Thị Vải); Long Bình Tân hiển thị hồ sơ cơ bản.'
           :'Live inbound calls, DWT & cargo tonnage at Go Dau A/B (Thi Vai River); basic profile only for Long Binh Tan.'}
         </p>
        )}

        {showCluster&&<p className="port-card-cluster">{port.seaportName}</p>}

        <div className="port-card-footer">
         {isLive?(
          <>
           <div className="port-card-stats">
            {pulse?.todayCalls!==null&&pulse?.todayCalls!==undefined&&(
             <span><Ship size={14}/><strong>{pulse.todayCalls}</strong> {vi?'tàu hôm nay':'today'}</span>
            )}
            {pulse?.totalCalls!==null&&pulse?.totalCalls!==undefined&&pulse.totalCalls>0&&(
             <span><Building2 size={14}/><strong>{new Intl.NumberFormat(vi?'vi-VN':'en-US').format(pulse.totalCalls)}</strong> {vi?'lượt':'calls'}</span>
            )}
           </div>
           <span className="port-card-cta">
            {vi?'Mở báo cáo':'Open report'}
            <ArrowUpRight size={15}/>
           </span>
          </>
         ):(
          <>
           <span className="port-card-status">
            <Clock3 size={14}/>
            {vi?'Dữ liệu vận hành đang tích hợp':'Operational feed in progress'}
           </span>
           <span className="port-card-cta is-disabled" aria-hidden="true">
            {vi?'Sắp ra mắt':'Planned'}
           </span>
          </>
         )}
        </div>
       </div>
      </>
     );

     return (
      <motion.div
       key={port.internalCode}
       layout={!reduced}
       initial={reduced?false:{opacity:0,y:10}}
       animate={{opacity:1,y:0}}
       transition={{duration:0.26,delay:Math.min(index*0.025,0.2),ease:[0.22,1,0.36,1]}}
       className="port-card-slot"
      >
       {isLive?(
        <Link
         href={`/${locale}/ports/${ticker}`}
         className={cardClassName}
         data-region={port.region}
         aria-label={`${portName(port,locale)} · ${vi?'Xem chi tiết':'View details'}`}
        >
         {cardContent}
        </Link>
       ):(
        <article className={cardClassName} data-region={port.region}>
         {cardContent}
        </article>
       )}
      </motion.div>
     );
    })}
   </div>
  ):(
   <div className="port-catalog-empty" role="status"><Anchor size={28}/><p>{t.noResults}</p></div>
  )}
 </div>;
}
