import Link from 'next/link';
import {Anchor,ArrowUpRight,Compass,Database,Radio,Ship} from 'lucide-react';
import {BrandLogo} from './brand-logo';
import type {Locale} from '@/lib/i18n';
import './site-footer.css';

export function SiteFooter({locale,year}:{locale:Locale;year:string|number}){
 const vi=locale==='vi';
 return (
  <footer className="vpi-footer" aria-label={vi?'Chân trang':'Site footer'}>
   <div className="vpi-footer-grid">
    <div className="vpi-footer-brand">
     <Link href={`/${locale}`} className="vpi-footer-logo" aria-label="Vietnam Port Intelligence">
      <span className="site-brand-icon vpi-footer-mark"><BrandLogo size={22}/></span>
      <span className="site-brand-wordmark">
       <strong className="site-brand-name">Vietnam Port</strong>
       <span className="site-brand-sub">INTELLIGENCE</span>
      </span>
     </Link>
     <p className="vpi-footer-desc">
      {vi
       ?'Tổng hợp và đối chiếu dữ liệu vận hành cảng biển, kế hoạch tàu vào bến, kim ngạch xuất nhập khẩu và năng lực đội tàu container phục vụ phân tích đầu tư.'
       :'Synthesizing traceable port operations, scheduled vessel calls, national trade flows, and global container carrier capacity for investment research.'}
     </p>
     <div className="vpi-footer-status">
      <span className="vpi-footer-live-dot" aria-hidden="true"/>
      <span>{vi?'Đồng bộ tự động hàng ngày · Múi giờ Việt Nam (UTC+7)':'Automated daily sync · Vietnam Time (UTC+7)'}</span>
     </div>
    </div>

    <div className="vpi-footer-col">
     <h3><Compass size={14}/>{vi?'Phân khu dữ liệu':'Workspace'}</h3>
     <ul>
      <li><Link href={`/${locale}#directory`}><Anchor size={13}/>{vi?'Danh mục 15 cảng niêm yết':'15 listed port operators'}</Link></li>
      <li><Link href={`/${locale}#vietnam-trade`}><Database size={13}/>{vi?'Xuất nhập khẩu Việt Nam':'Vietnam merchandise trade'}</Link></li>
      <li><Link href={`/${locale}#shipping-lines`}><Ship size={13}/>{vi?'Top 10 hãng tàu container':'Top 10 container carriers'}</Link></li>
      <li><Link href={`/${locale}/livestreams`}><Radio size={13}/>{vi?'Livestream phân tích':'Analysis livestreams'}</Link></li>
     </ul>
    </div>

    <div className="vpi-footer-col">
     <h3><Database size={14}/>{vi?'Nguồn đối chiếu chính thức':'Verified data sources'}</h3>
     <ul>
      <li><a href="https://vinamarine.gov.vn/" target="_blank" rel="noopener noreferrer">{vi?'Cục Hàng hải Việt Nam':'Vietnam Maritime Administration'}<ArrowUpRight size={12}/></a></li>
      <li><a href="https://www.customs.gov.vn/" target="_blank" rel="noopener noreferrer">{vi?'Tổng cục Hải quan Việt Nam':'General Dept. of Vietnam Customs'}<ArrowUpRight size={12}/></a></li>
      <li><a href="https://alphaliner.axsmarine.com/PublicTop100/" target="_blank" rel="noopener noreferrer">Alphaliner TOP 100<ArrowUpRight size={12}/></a></li>
      <li><a href="https://cangvuhaiphong.gov.vn/ke-hoach-tau/" target="_blank" rel="noopener noreferrer">{vi?'Hệ thống Cảng vụ Hàng hải':'Maritime Port Authorities'}<ArrowUpRight size={12}/></a></li>
     </ul>
    </div>
   </div>

   <div className="vpi-footer-bottom">
    <span>© {year} Vietnam Port Intelligence</span>
    <p>{vi?'Số liệu phục vụ theo dõi và nghiên cứu; luôn đối chiếu nguồn gốc đi kèm từng báo cáo.':'Figures are provided for monitoring and research; always reference the linked primary source on each report.'}</p>
   </div>
  </footer>
 );
}
