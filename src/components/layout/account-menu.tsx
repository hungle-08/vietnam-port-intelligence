'use client';

import {useEffect,useRef} from 'react';
import Link from 'next/link';
import {ChevronDown,LogOut,ShieldCheck} from 'lucide-react';
import {UserIdentity} from './user-identity';
import {logout} from '@/lib/auth/actions';
import type {AccountUser} from '@/lib/auth/types';
import type {Locale} from '@/lib/i18n';
import './account-menu.css';

export function AccountMenu({user,locale}:{user:AccountUser;locale:Locale}){
 const detailsRef=useRef<HTMLDetailsElement>(null);
 const vi=locale==='vi';

 useEffect(()=>{
  const handleOutside=(event:MouseEvent)=>{
   const el=detailsRef.current;
   if(el?.open&&!el.contains(event.target as Node)){
    el.removeAttribute('open');
   }
  };
  const handleKey=(event:KeyboardEvent)=>{
   const el=detailsRef.current;
   if(event.key==='Escape'&&el?.open){
    el.removeAttribute('open');
   }
  };
  document.addEventListener('mousedown',handleOutside);
  document.addEventListener('keydown',handleKey);
  return ()=>{
   document.removeEventListener('mousedown',handleOutside);
   document.removeEventListener('keydown',handleKey);
  };
 },[]);

 return (
  <details ref={detailsRef} className="account-menu">
   <summary className="account-menu-trigger" aria-label={vi?'Menu tài khoản':'Account menu'}>
    <UserIdentity user={user}/>
    <ChevronDown size={14} className="account-menu-chevron" aria-hidden="true"/>
   </summary>
   <div className="account-menu-popover">
    <div className="account-menu-header">
     <div className="account-menu-header-top">
      <strong>{user.name}</strong>
      <span className={`account-menu-role${user.role==='admin'?' is-admin':''}`}>
       {user.role==='admin'?(vi?'Quản trị viên':'Admin'):(vi?'Thành viên':'Member')}
      </span>
     </div>
     <span className="account-menu-email">{user.email}</span>
    </div>
    <div className="account-menu-list">
     {user.role==='admin'&&(
      <Link
       href="/admin"
       className="account-menu-item is-admin"
       onClick={()=>detailsRef.current?.removeAttribute('open')}
      >
       <ShieldCheck size={15}/>
       <span>{vi?'Quản trị':'Admin'}</span>
      </Link>
     )}
     <form action={logout.bind(null,locale)}>
      <button type="submit" className="account-menu-item is-danger">
       <LogOut size={15}/>
       <span>{vi?'Đăng xuất':'Sign out'}</span>
      </button>
     </form>
    </div>
   </div>
  </details>
 );
}
