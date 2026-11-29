export type AccountRole='user'|'admin';

const EMAIL_PATTERN=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_PATTERN=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value:unknown):value is string{
 return typeof value==='string'&&UUID_PATTERN.test(value.trim());
}

export function deriveAccountName(email:string,rawName?:unknown):string{
 const trimmed=typeof rawName==='string'?rawName.trim():'';
 if(trimmed)return trimmed;
 const local=(email.split('@')[0]??'').replace(/[._+-]+/g,' ').trim();
 const chars=Array.from(local);
 if(chars.length>=2)return chars.slice(0,80).join('');
 return 'Người dùng';
}

export function validateAdminPassword(raw:unknown):{password:string;error?:string}{
 const password=typeof raw==='string'?raw:'';
 const length=Array.from(password).length;
 if(length<8||length>128||Buffer.byteLength(password,'utf8')>1024){
  return {password,error:'Mật khẩu cần từ 8 đến 128 ký tự.'};
 }
 return {password};
}

export function validateAdminCreateAccount(input:{email:unknown;password:unknown;name?:unknown;role?:unknown}){
 const email=typeof input.email==='string'?input.email.trim().toLowerCase():'';
 const passwordCheck=validateAdminPassword(input.password);
 const role:AccountRole=input.role==='admin'?'admin':'user';
 const explicitName=typeof input.name==='string'?input.name.trim():'';
 const name=deriveAccountName(email,explicitName);
 const errors:Partial<Record<'email'|'password'|'name'|'role',string>>={};
 if(email.length>254||!EMAIL_PATTERN.test(email))errors.email='Nhập địa chỉ email hợp lệ.';
 if(passwordCheck.error)errors.password=passwordCheck.error;
 const nameLen=Array.from(name).length;
 if(explicitName&&(nameLen<2||nameLen>80))errors.name='Tên hiển thị cần từ 2 đến 80 ký tự.';
 if(input.role!==undefined&&input.role!==null&&input.role!==''&&input.role!=='user'&&input.role!=='admin'){
  errors.role='Vai trò không hợp lệ.';
 }
 return {email,password:passwordCheck.password,name,role,errors};
}
