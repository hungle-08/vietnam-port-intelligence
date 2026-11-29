import {MapPinned} from 'lucide-react';

export const metadata={
 title:'Danh mục cảng | Quản trị | Vietnam Port Intelligence',
 robots:{index:false,follow:false},
};

export default function AdminPortsPage(){
 return (
  <section className="admin-placeholder-card" aria-labelledby="admin-ports-title">
   <span className="brand-mark"><MapPinned size={22}/></span>
   <h1 id="admin-ports-title">Danh mục cảng</h1>
   <p>Quản lý thông tin cảng, khu vực, tọa độ xác minh và đơn vị khai thác trong hệ thống Vietnam Port Intelligence.</p>
   <span className="admin-placeholder-badge">Sắp có</span>
  </section>
 );
}
