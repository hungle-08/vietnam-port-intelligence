'use client';

import {useActionState,useState} from 'react';
import {
 Eye,
 EyeOff,
 KeyRound,
 LogOut,
 Search,
 Shield,
 Trash2,
 UserPlus,
 Users,
} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Spinner} from '@/components/ui/spinner';
import {
 Table,
 TableBody,
 TableCell,
 TableHead,
 TableHeader,
 TableRow,
} from '@/components/ui/table';
import {
 createAccountAction,
 deleteAccountAction,
 resetPasswordAction,
 revokeSessionsAction,
 updateRoleAction,
 type AdminAccountActionState,
} from '@/lib/auth/admin-actions';
import type {ManagedAccount} from '@/lib/auth/admin-accounts';
import './account-management.css';

const INITIAL_STATE:AdminAccountActionState={ok:false,message:''};

const formatDate=(iso:string)=>
 new Intl.DateTimeFormat('vi-VN',{
  day:'2-digit',
  month:'2-digit',
  year:'numeric',
  hour:'2-digit',
  minute:'2-digit',
  timeZone:'Asia/Ho_Chi_Minh',
 }).format(new Date(iso));

function AccountRow({
 account,
 isCurrent,
 adminCount,
}:{
 account:ManagedAccount;
 isCurrent:boolean;
 adminCount:number;
}){
 const [showReset,setShowReset]=useState(false);
 const [showPassword,setShowPassword]=useState(false);
 const [confirmDelete,setConfirmDelete]=useState(false);
 const [lastAction,setLastAction]=useState<'reset'|'role'|'revoke'|'delete'|null>(null);

 const [resetState,resetAction,resetPending]=useActionState(resetPasswordAction,INITIAL_STATE);
 const [roleState,roleAction,rolePending]=useActionState(updateRoleAction,INITIAL_STATE);
 const [revokeState,revokeAction,revokePending]=useActionState(revokeSessionsAction,INITIAL_STATE);
 const [deleteState,deleteAction,deletePending]=useActionState(deleteAccountAction,INITIAL_STATE);

 const busy=resetPending||rolePending||revokePending||deletePending;
 const isLastAdmin=account.role==='admin'&&adminCount<=1;
 const stateByAction={reset:resetState,role:roleState,revoke:revokeState,delete:deleteState};
 const feedback=lastAction?stateByAction[lastAction]:null;

 return <>
  <TableRow>
   <TableCell>
    <div className="account-identity">
     <div className="account-identity-top">
      <strong>{account.name}</strong>
      {isCurrent&&<span className="account-self-pill">Bạn</span>}
     </div>
     <span>{account.email}</span>
    </div>
    {feedback?.message&&(
     <p className="account-row-feedback account-feedback" data-status={feedback.ok?'ok':'error'} role={feedback.ok?'status':'alert'}>
      {feedback.message}
     </p>
    )}
   </TableCell>
   <TableCell>
    <span className="account-role-badge" data-role={account.role}>
     {account.role==='admin'&&<Shield size={12}/>}
     {account.role==='admin'?'Admin':'User'}
    </span>
   </TableCell>
   <TableCell className="tabular-nums">{account.activeSessions}</TableCell>
   <TableCell className="tabular-nums text-muted-foreground">{formatDate(account.createdAt)}</TableCell>
   <TableCell>
    <div className="account-actions">
     <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={busy}
      onClick={()=>{setShowReset(prev=>!prev);setConfirmDelete(false);}}
     >
      <KeyRound size={14}/>
      Đổi mật khẩu
     </Button>

     {!isCurrent&&(
      <form action={roleAction} onSubmit={()=>setLastAction('role')} className="account-inline-form">
       <input type="hidden" name="userId" value={account.id}/>
       <input type="hidden" name="role" value={account.role==='admin'?'user':'admin'}/>
       <Button
        type="submit"
        size="sm"
        variant="outline"
        disabled={busy||isLastAdmin}
        aria-busy={rolePending}
        title={isLastAdmin?'Cần giữ lại ít nhất 1 admin':undefined}
       >
        {rolePending&&<Spinner aria-hidden="true" role={undefined} aria-label={undefined}/>}
        {account.role==='admin'?'Hạ về User':'Cấp Admin'}
       </Button>
      </form>
     )}

     {!isCurrent&&account.activeSessions>0&&(
      <form action={revokeAction} onSubmit={()=>setLastAction('revoke')} className="account-inline-form">
       <input type="hidden" name="userId" value={account.id}/>
       <Button type="submit" size="sm" variant="ghost" disabled={busy} aria-busy={revokePending} title="Đăng xuất tất cả phiên của tài khoản này">
        {revokePending?<Spinner aria-hidden="true" role={undefined} aria-label={undefined}/>:<LogOut size={14}/>}
        Thu hồi phiên
       </Button>
      </form>
     )}

     {!isCurrent&&(
      confirmDelete?(
       <form action={deleteAction} onSubmit={()=>setLastAction('delete')} className="account-inline-form">
        <input type="hidden" name="userId" value={account.id}/>
        <Button type="submit" size="sm" variant="destructive" disabled={busy||isLastAdmin} aria-busy={deletePending}>
         {deletePending?<Spinner aria-hidden="true" role={undefined} aria-label={undefined}/>:<Trash2 size={14}/>}
         Xác nhận xóa
        </Button>
        <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={()=>setConfirmDelete(false)}>
         Hủy
        </Button>
       </form>
      ):(
       <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={busy||isLastAdmin}
        onClick={()=>{setConfirmDelete(true);setShowReset(false);}}
        title={isLastAdmin?'Không thể xóa admin cuối cùng':'Xóa tài khoản'}
       >
        <Trash2 size={14}/>
        Xóa
       </Button>
      )
     )}
    </div>
   </TableCell>
  </TableRow>

  {showReset&&(
   <TableRow className="account-reset-row">
    <TableCell colSpan={5}>
     <form key={resetState.resetKey??0} action={resetAction} onSubmit={()=>setLastAction('reset')} className="account-reset-form">
      <input type="hidden" name="userId" value={account.id}/>
      <label>
       Mật khẩu mới cho {account.email}
       <div className="account-password-wrap">
        <input
         name="password"
         type={showPassword?'text':'password'}
         required
         minLength={8}
         maxLength={128}
         autoComplete="new-password"
         placeholder="Tối thiểu 8 ký tự"
        />
        <button
         type="button"
         className="account-password-toggle"
         onClick={()=>setShowPassword(prev=>!prev)}
         aria-label={showPassword?'Ẩn mật khẩu':'Hiện mật khẩu'}
         aria-pressed={showPassword}
        >
         {showPassword?<EyeOff size={16}/>:<Eye size={16}/>}
        </button>
       </div>
      </label>
      <Button type="submit" size="sm" disabled={resetPending} aria-busy={resetPending}>
       {resetPending&&<Spinner aria-hidden="true" role={undefined} aria-label={undefined}/>}
       Lưu mật khẩu mới
      </Button>
      <Button type="button" size="sm" variant="ghost" disabled={resetPending} onClick={()=>setShowReset(false)}>
       Đóng
      </Button>
     </form>
    </TableCell>
   </TableRow>
  )}
 </>;
}

export function AccountManagement({
 accounts,
 currentUserId,
}:{
 accounts:ManagedAccount[];
 currentUserId:string;
}){
 const [createState,createAction,createPending]=useActionState(createAccountAction,INITIAL_STATE);
 const [showPassword,setShowPassword]=useState(false);
 const [query,setQuery]=useState('');

 const adminCount=accounts.filter(a=>a.role==='admin').length;
 const userCount=accounts.length-adminCount;
 const activeSessions=accounts.reduce((sum,a)=>sum+a.activeSessions,0);

 const normalizedQuery=query.trim().toLowerCase();
 const filtered=normalizedQuery
  ?accounts.filter(a=>a.email.toLowerCase().includes(normalizedQuery)||a.name.toLowerCase().includes(normalizedQuery))
  :accounts;

 return (
  <section className="cron-panel" aria-labelledby="account-management-title">
   <div className="cron-title">
    <span className="brand-mark"><Users size={22}/></span>
    <div>
     <p className="eyebrow">TÀI KHOẢN &amp; TRUY CẬP</p>
     <h2 id="account-management-title">Quản lý tài khoản</h2>
     <p>Cấp tài khoản đăng nhập (email / mật khẩu), đổi mật khẩu, phân quyền và thu hồi phiên đăng nhập.</p>
    </div>
   </div>

   <div className="cron-summary">
    <div><span>Tổng số tài khoản</span><strong>{accounts.length}</strong></div>
    <div><span>Phân quyền</span><strong>{adminCount} admin · {userCount} user</strong></div>
    <div><span>Phiên đang hoạt động</span><strong>{activeSessions}</strong></div>
   </div>

   <div className="account-section-head">
    <div>
     <h3>Thêm tài khoản mới</h3>
     <p>Chỉ cần nhập email và mật khẩu; tên hiển thị sẽ tự lấy từ email nếu để trống.</p>
    </div>
   </div>

   <form key={createState.resetKey??0} action={createAction} className="cron-form">
    <div className="cron-fields">
     <label>
      Email
      <input
       name="email"
       type="email"
       inputMode="email"
       autoComplete="off"
       required
       maxLength={254}
       placeholder="user@example.com"
       aria-invalid={!!createState.fields?.email}
      />
      {createState.fields?.email&&<span className="account-field-error">{createState.fields.email}</span>}
     </label>

     <label>
      Mật khẩu
      <div className="account-password-wrap">
       <input
        name="password"
        type={showPassword?'text':'password'}
        autoComplete="new-password"
        required
        minLength={8}
        maxLength={128}
        placeholder="Tối thiểu 8 ký tự"
        aria-invalid={!!createState.fields?.password}
       />
       <button
        type="button"
        className="account-password-toggle"
        onClick={()=>setShowPassword(prev=>!prev)}
        aria-label={showPassword?'Ẩn mật khẩu':'Hiện mật khẩu'}
        aria-pressed={showPassword}
       >
        {showPassword?<EyeOff size={17}/>:<Eye size={17}/>}
       </button>
      </div>
      {createState.fields?.password
       ?<span className="account-field-error">{createState.fields.password}</span>
       :<small>Mật khẩu được băm bằng scrypt trước khi lưu vào Neon.</small>}
     </label>
    </div>

    <div className="cron-fields">
     <label>
      Tên hiển thị (tùy chọn)
      <input
       name="name"
       type="text"
       autoComplete="off"
       maxLength={80}
       placeholder="Để trống sẽ lấy từ email"
       aria-invalid={!!createState.fields?.name}
      />
      {createState.fields?.name&&<span className="account-field-error">{createState.fields.name}</span>}
     </label>

     <label>
      Vai trò
      <select name="role" defaultValue="user">
       <option value="user">User (người dùng thường)</option>
       <option value="admin">Admin (quản trị hệ thống)</option>
      </select>
     </label>
    </div>

    <div className="cron-submit">
     <Button type="submit" disabled={createPending} aria-busy={createPending}>
      {createPending?<Spinner aria-hidden="true" role={undefined} aria-label={undefined}/>:<UserPlus size={16}/>}
      {createPending?'Đang tạo tài khoản…':'Thêm tài khoản'}
     </Button>
     {createState.message&&(
      <p className="account-feedback" data-status={createState.ok?'ok':'error'} role={createState.ok?'status':'alert'}>
       {createState.message}
      </p>
     )}
    </div>
   </form>

   <hr className="account-panel-divider"/>

   <div className="account-section-head">
    <div>
     <h3>Danh sách tài khoản ({filtered.length})</h3>
     <p>Đổi mật khẩu sẽ tự động đăng xuất mọi phiên cũ của tài khoản đó.</p>
    </div>
    <label className="account-search">
     <Search size={15}/>
     <input
      type="search"
      value={query}
      onChange={e=>setQuery(e.target.value)}
      aria-label="Tìm tài khoản theo tên hoặc email"
      placeholder="Tìm tên hoặc email…"
     />
    </label>
   </div>

   <div className="account-table-wrap">
    {filtered.length?(
     <Table aria-label="Danh sách tài khoản hệ thống">
      <TableHeader>
       <TableRow>
        <TableHead>Tài khoản</TableHead>
        <TableHead>Vai trò</TableHead>
        <TableHead>Phiên hoạt động</TableHead>
        <TableHead>Ngày tạo</TableHead>
        <TableHead className="text-right">Thao tác</TableHead>
       </TableRow>
      </TableHeader>
      <TableBody>
       {filtered.map(account=>(
        <AccountRow
         key={account.id}
         account={account}
         isCurrent={account.id===currentUserId}
         adminCount={adminCount}
        />
       ))}
      </TableBody>
     </Table>
    ):(
     <p className="account-empty">Không tìm thấy tài khoản phù hợp.</p>
    )}
   </div>
  </section>
 );
}
