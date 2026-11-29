import {Settings} from 'lucide-react';

export const metadata={
 title:'Cấu hình website | Quản trị | Vietnam Port Intelligence',
 robots:{index:false,follow:false},
};

export default function AdminSettingsPage(){
 return (
  <section className="admin-placeholder-card" aria-labelledby="admin-settings-title">
   <span className="brand-mark"><Settings size={22}/></span>
   <h1 id="admin-settings-title">Cấu hình website</h1>
   <p>Quản lý các thiết lập chung, hiển thị và cấu hình vận hành của Vietnam Port Intelligence.</p>
   <span className="admin-placeholder-badge">Sắp có</span>
  </section>
 );
}
