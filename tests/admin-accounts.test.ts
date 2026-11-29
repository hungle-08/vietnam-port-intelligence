import {beforeEach,describe,expect,it,vi} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

const mock=vi.hoisted(()=>({
 requireAdmin:vi.fn(),
 revalidatePath:vi.fn(),
 hashPassword:vi.fn(),
 createAccount:vi.fn(),
 updateAccountPassword:vi.fn(),
 updateAccountRole:vi.fn(),
 revokeAccountSessions:vi.fn(),
 deleteAccount:vi.fn(),
}));

vi.mock('next/cache',()=>({revalidatePath:mock.revalidatePath}));
vi.mock('../src/lib/auth/admin',()=>({requireAdmin:mock.requireAdmin}));
vi.mock('../src/lib/auth/security',()=>({hashPassword:mock.hashPassword}));
vi.mock('../src/lib/auth/admin-accounts',()=>({
 createAccount:mock.createAccount,
 updateAccountPassword:mock.updateAccountPassword,
 updateAccountRole:mock.updateAccountRole,
 revokeAccountSessions:mock.revokeAccountSessions,
 deleteAccount:mock.deleteAccount,
}));

import {
 deriveAccountName,
 validateAdminCreateAccount,
 validateAdminPassword,
} from '../src/lib/auth/admin-validation';
import {
 createAccountAction,
 deleteAccountAction,
 resetPasswordAction,
 revokeSessionsAction,
 updateRoleAction,
} from '../src/lib/auth/admin-actions';
import {AccountManagement} from '../src/components/admin/account-management';

const ADMIN_ID='76bed77d-a8b4-4460-8a9d-537044e375df';
const OTHER_ID='11111111-2222-4333-8444-555555555555';

function makeForm(entries:Record<string,string>){
 const form=new FormData();
 for(const [k,v] of Object.entries(entries))form.set(k,v);
 return form;
}

beforeEach(()=>{
 vi.clearAllMocks();
 mock.requireAdmin.mockResolvedValue({id:ADMIN_ID,name:'admin',email:'admin@example.test',role:'admin'});
 mock.hashPassword.mockResolvedValue('scrypt:hashed');
});

describe('admin account validation',()=>{
 it('derives a valid display name from email when name is omitted',()=>{
  expect(deriveAccountName('nguyen.van.a@example.com','')).toBe('nguyen van a');
  expect(deriveAccountName('a@example.com','')).toBe('Người dùng');
  const res=validateAdminCreateAccount({email:'  Analyst@Port.VN ',password:'password123'});
  expect(res.errors).toEqual({});
  expect(res.email).toBe('analyst@port.vn');
  expect(res.name).toBe('analyst');
  expect(res.role).toBe('user');
 });

 it('rejects invalid email, short passwords, and invalid roles',()=>{
  const res=validateAdminCreateAccount({email:'invalid',password:'1234',name:'x',role:'superadmin'});
  expect(res.errors.email).toBeTruthy();
  expect(res.errors.password).toBeTruthy();
  expect(res.errors.name).toBeTruthy();
  expect(res.errors.role).toBeTruthy();
  expect(validateAdminPassword('1234567').error).toBeTruthy();
  expect(validateAdminPassword('12345678').error).toBeUndefined();
 });
});

describe('admin account actions',()=>{
 it('creates an account with hashed password and revalidates /admin',async()=>{
  mock.createAccount.mockResolvedValueOnce({created:true,id:OTHER_ID});
  const result=await createAccountAction({ok:false,message:''},makeForm({email:'USER@example.com',password:'secret-pass-1',role:'user'}));
  expect(result.ok).toBe(true);
  expect(mock.requireAdmin).toHaveBeenCalledOnce();
  expect(mock.hashPassword).toHaveBeenCalledWith('secret-pass-1');
  expect(mock.createAccount).toHaveBeenCalledWith({name:'user',email:'user@example.com',passwordHash:'scrypt:hashed',role:'user'});
  expect(mock.revalidatePath).toHaveBeenCalledWith('/admin');
  expect(JSON.stringify(result)).not.toContain('secret-pass-1');
 });

 it('reports duplicate email cleanly',async()=>{
  mock.createAccount.mockResolvedValueOnce({created:false});
  const result=await createAccountAction({ok:false,message:''},makeForm({email:'dup@example.com',password:'secret-pass-1'}));
  expect(result.ok).toBe(false);
  expect(result.fields?.email).toBeTruthy();
  expect(mock.revalidatePath).not.toHaveBeenCalled();
 });

 it('blocks self-demotion and self-deletion while allowing actions on other accounts',async()=>{
  const demoteSelf=await updateRoleAction({ok:false,message:''},makeForm({userId:ADMIN_ID,role:'user'}));
  expect(demoteSelf.ok).toBe(false);
  expect(mock.updateAccountRole).not.toHaveBeenCalled();

  const deleteSelf=await deleteAccountAction({ok:false,message:''},makeForm({userId:ADMIN_ID}));
  expect(deleteSelf.ok).toBe(false);
  expect(mock.deleteAccount).not.toHaveBeenCalled();

  mock.deleteAccount.mockResolvedValueOnce('deleted');
  const deleteOther=await deleteAccountAction({ok:false,message:''},makeForm({userId:OTHER_ID}));
  expect(deleteOther.ok).toBe(true);
  expect(mock.deleteAccount).toHaveBeenCalledWith(OTHER_ID);
  expect(mock.revalidatePath).toHaveBeenCalledWith('/admin');
 });

 it('resets password and revokes sessions securely',async()=>{
  mock.updateAccountPassword.mockResolvedValueOnce(true);
  const reset=await resetPasswordAction({ok:false,message:''},makeForm({userId:OTHER_ID,password:'new-pass-2026'}));
  expect(reset.ok).toBe(true);
  expect(mock.updateAccountPassword).toHaveBeenCalledWith(OTHER_ID,'scrypt:hashed');
  expect(JSON.stringify(reset)).not.toContain('new-pass-2026');

  mock.revokeAccountSessions.mockResolvedValueOnce(2);
  const revoked=await revokeSessionsAction({ok:false,message:''},makeForm({userId:OTHER_ID}));
  expect(revoked.ok).toBe(true);
  expect(revoked.message).toContain('2');
 });
});

describe('AccountManagement UI',()=>{
 it('renders the add-account form and account table',()=>{
  const html=renderToStaticMarkup(
   createElement(AccountManagement,{
    currentUserId:ADMIN_ID,
    accounts:[
     {id:ADMIN_ID,name:'admin',email:'admin@example.test',role:'admin',createdAt:'2026-10-13T05:41:14.369Z',activeSessions:1},
     {id:OTHER_ID,name:'Analyst',email:'analyst@example.test',role:'user',createdAt:'2026-10-15T08:00:00.000Z',activeSessions:2},
    ],
   }),
  );
  expect(html).toContain('Quản lý tài khoản');
  expect(html).toContain('Thêm tài khoản mới');
  expect(html).toContain('admin@example.test');
  expect(html).toContain('analyst@example.test');
  expect(html).toContain('Đổi mật khẩu');
  expect(html).toContain('Cấp Admin');
  expect(html).toContain('Thu hồi phiên');
 });
});
