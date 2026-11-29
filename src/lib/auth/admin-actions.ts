'use server';
import {revalidatePath} from 'next/cache';
import {requireAdmin} from './admin';
import {hashPassword} from './security';
import {
 createAccount,
 deleteAccount,
 revokeAccountSessions,
 updateAccountPassword,
 updateAccountRole,
} from './admin-accounts';
import {
 isValidUuid,
 validateAdminCreateAccount,
 validateAdminPassword,
} from './admin-validation';

export type AdminAccountActionState={
 ok:boolean;
 message:string;
 fields?:Partial<Record<'email'|'password'|'name'|'role',string>>;
 resetKey?:number;
};

export async function createAccountAction(
 _prev:AdminAccountActionState,
 formData:FormData,
):Promise<AdminAccountActionState>{
 await requireAdmin();
 const validated=validateAdminCreateAccount({
  email:formData.get('email'),
  password:formData.get('password'),
  name:formData.get('name'),
  role:formData.get('role'),
 });
 if(Object.keys(validated.errors).length){
  return {
   ok:false,
   message:'Vui lòng kiểm tra lại thông tin tài khoản.',
   fields:validated.errors,
  };
 }
 try{
  const passwordHash=await hashPassword(validated.password);
  const result=await createAccount({
   name:validated.name,
   email:validated.email,
   passwordHash,
   role:validated.role,
  });
  if(!result.created){
   return {
    ok:false,
    message:'Email này đã tồn tại trong hệ thống.',
    fields:{email:'Email này đã được sử dụng.'},
   };
  }
  revalidatePath('/admin/accounts');
  revalidatePath('/admin');
  return {
   ok:true,
   message:`Đã tạo tài khoản ${validated.email}.`,
   resetKey:Date.now(),
  };
 }catch{
  return {ok:false,message:'Không thể tạo tài khoản lúc này. Vui lòng thử lại.'};
 }
}

export async function resetPasswordAction(
 _prev:AdminAccountActionState,
 formData:FormData,
):Promise<AdminAccountActionState>{
 const actor=await requireAdmin();
 const rawId=formData.get('userId');
 if(!isValidUuid(rawId))return {ok:false,message:'Tài khoản không hợp lệ.'};
 const userId=rawId.trim();
 const check=validateAdminPassword(formData.get('password'));
 if(check.error)return {ok:false,message:check.error,fields:{password:check.error}};
 try{
  const passwordHash=await hashPassword(check.password);
  const updated=await updateAccountPassword(userId,passwordHash);
  if(!updated)return {ok:false,message:'Không tìm thấy tài khoản cần đổi mật khẩu.'};
  revalidatePath('/admin/accounts');
  revalidatePath('/admin');
  return {
   ok:true,
   message:userId===actor.id
    ?'Đã đổi mật khẩu. Các phiên trước đã bị thu hồi, bạn cần đăng nhập lại.'
    :'Đã cập nhật mật khẩu mới và đăng xuất các phiên cũ của tài khoản này.',
   resetKey:Date.now(),
  };
 }catch{
  return {ok:false,message:'Không thể cập nhật mật khẩu lúc này. Vui lòng thử lại.'};
 }
}

export async function updateRoleAction(
 _prev:AdminAccountActionState,
 formData:FormData,
):Promise<AdminAccountActionState>{
 const actor=await requireAdmin();
 const rawId=formData.get('userId');
 const role=formData.get('role');
 if(!isValidUuid(rawId)||(role!=='user'&&role!=='admin')){
  return {ok:false,message:'Thông tin phân quyền không hợp lệ.'};
 }
 const userId=rawId.trim();
 if(userId===actor.id&&role!=='admin'){
  return {ok:false,message:'Không thể tự hạ quyền quản trị của chính bạn.'};
 }
 try{
  const result=await updateAccountRole(userId,role);
  if(result==='not-found')return {ok:false,message:'Không tìm thấy tài khoản.'};
  if(result==='last-admin')return {ok:false,message:'Hệ thống cần giữ lại ít nhất một tài khoản admin.'};
  revalidatePath('/admin/accounts');
  revalidatePath('/admin');
  return {
   ok:true,
   message:role==='admin'?'Đã cấp quyền quản trị cho tài khoản.':'Đã chuyển tài khoản về quyền người dùng.',
  };
 }catch{
  return {ok:false,message:'Không thể cập nhật vai trò lúc này. Vui lòng thử lại.'};
 }
}

export async function revokeSessionsAction(
 _prev:AdminAccountActionState,
 formData:FormData,
):Promise<AdminAccountActionState>{
 const actor=await requireAdmin();
 const rawId=formData.get('userId');
 if(!isValidUuid(rawId))return {ok:false,message:'Tài khoản không hợp lệ.'};
 const userId=rawId.trim();
 if(userId===actor.id){
  return {ok:false,message:'Dùng nút Đăng xuất ở góc trên để kết thúc phiên của chính bạn.'};
 }
 try{
  const count=await revokeAccountSessions(userId);
  revalidatePath('/admin/accounts');
  revalidatePath('/admin');
  return {
   ok:true,
   message:count>0?`Đã thu hồi ${count} phiên đăng nhập của tài khoản này.`:'Tài khoản này hiện không có phiên đăng nhập nào đang hoạt động.',
  };
 }catch{
  return {ok:false,message:'Không thể thu hồi phiên đăng nhập lúc này.'};
 }
}

export async function deleteAccountAction(
 _prev:AdminAccountActionState,
 formData:FormData,
):Promise<AdminAccountActionState>{
 const actor=await requireAdmin();
 const rawId=formData.get('userId');
 if(!isValidUuid(rawId))return {ok:false,message:'Tài khoản không hợp lệ.'};
 const userId=rawId.trim();
 if(userId===actor.id){
  return {ok:false,message:'Không thể xóa tài khoản admin đang đăng nhập.'};
 }
 try{
  const result=await deleteAccount(userId);
  if(result==='not-found')return {ok:false,message:'Tài khoản không còn tồn tại.'};
  if(result==='last-admin')return {ok:false,message:'Không thể xóa tài khoản quản trị cuối cùng.'};
  revalidatePath('/admin/accounts');
  revalidatePath('/admin');
  return {ok:true,message:'Đã xóa tài khoản khỏi hệ thống.'};
 }catch{
  return {ok:false,message:'Không thể xóa tài khoản lúc này. Vui lòng thử lại.'};
 }
}
