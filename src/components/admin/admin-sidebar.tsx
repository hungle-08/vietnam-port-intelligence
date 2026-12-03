'use client';

import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {MapPinned,Settings,ShieldCheck,Ship,Users} from 'lucide-react';

export const ADMIN_NAV_GROUPS=[
 {
  label:'Tài khoản',
  items:[
   {
    href:'/admin/accounts',
    title:'Quản lý tài khoản',
    description:'Thêm tài khoản, đổi mật khẩu, phân quyền',
    icon:'users' as const,
    soon:false,
   },
  ],
 },
  {
   label:'Dữ liệu & Đồng bộ',
   items:[
    {
     href:'/admin/php',
     title:'Kế hoạch tàu & tổng DWT vào cảng',
     description:'PHP · Cảng Hải Phòng',
     icon:'ship' as const,
     soon:false,
    },
    {
     href:'/admin/cdn',
     title:'Kế hoạch tàu & tổng DWT vào cảng (CDN)',
     description:'CDN · Cảng Đà Nẵng',
     icon:'ship' as const,
     soon:false,
    },
    {
     href:'/admin/gmd',
     title:'Kế hoạch tàu & tổng DWT vào cảng (GMD)',
     description:'GMD · Gemadept (Gemalink & NDV)',
     icon:'ship' as const,
     soon:false,
    },
    {
     href:'/admin/sgp',
     title:'Kế hoạch tàu & tổng DWT vào cảng (SGP)',
     description:'SGP · Cảng Sài Gòn',
     icon:'ship' as const,
     soon:false,
    },
    {
     href:'/admin/dvp',
     title:'Kế hoạch tàu & tổng DWT vào cảng (DVP)',
     description:'DVP · Cảng Đình Vũ',
     icon:'ship' as const,
     soon:false,
    },
    {
     href:'/admin/vgr',
     title:'Kế hoạch tàu & tổng DWT vào cảng (VGR)',
     description:'VGR · Cảng Xanh VIP',
     icon:'ship' as const,
     soon:false,
    },
    {
     href:'/admin/pdn',
     title:'Kế hoạch tàu & tổng DWT vào cảng (PDN)',
     description:'PDN · Cảng Đồng Nai',
     icon:'ship' as const,
     soon:false,
    },
   ],
  },
 {
  label:'Cấu hình khác',
  items:[
   {
    href:'/admin/ports',
    title:'Danh mục cảng',
    description:'Thông tin cảng, khu vực, đơn vị khai thác',
    icon:'ports' as const,
    soon:true,
   },
   {
    href:'/admin/settings',
    title:'Cấu hình website',
    description:'Thiết lập chung của hệ thống',
    icon:'settings' as const,
    soon:true,
   },
  ],
 },
] as const;

const ICONS={
 users:Users,
 ship:Ship,
 ports:MapPinned,
 settings:Settings,
};

export function AdminSidebar({email}:{email:string}){
 const pathname=usePathname();
 return (
  <aside className="admin-sidebar" aria-label="Điều hướng quản trị">
   <div className="admin-sidebar-head">
    <div>
     <strong>Quản trị hệ thống</strong>
     <span>Chọn mục cấu hình</span>
    </div>
    <span className="admin-badge"><ShieldCheck size={14}/>Admin</span>
   </div>

   <nav className="admin-nav-groups" aria-label="Các trang quản trị">
    {ADMIN_NAV_GROUPS.map(group=>(
     <div className="admin-nav-group" key={group.label}>
      <span className="admin-nav-group-label">{group.label}</span>
      {group.items.map(item=>{
       const Icon=ICONS[item.icon];
       const active=pathname===item.href||pathname.startsWith(`${item.href}/`);
       return (
        <Link
         key={item.href}
         href={item.href}
         className="admin-nav-item"
         aria-current={active?'page':undefined}
        >
         <span className="admin-nav-item-icon"><Icon size={16}/></span>
         <span className="admin-nav-item-copy">
          <span className="admin-nav-item-title">
           <span>{item.title}</span>
           {item.soon&&<span className="admin-nav-soon">Sắp có</span>}
          </span>
          <span className="admin-nav-item-desc">{item.description}</span>
         </span>
        </Link>
       );
      })}
     </div>
    ))}
   </nav>

   <div className="admin-sidebar-foot">
    <span>Đang đăng nhập</span>
    <strong>{email}</strong>
   </div>
  </aside>
 );
}
