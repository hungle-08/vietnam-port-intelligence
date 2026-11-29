import {describe,it,expect} from 'vitest';
import {authenticate,type AuthStore} from '../src/lib/auth/service';
import {hashPassword,hashSessionToken,rateKey} from '../src/lib/auth/security';
import type {AccountUser} from '../src/lib/auth/types';
function memoryStore(){
 const users=new Map<string,AccountUser&{passwordHash:string}>(),sessions=new Map<string,{user:AccountUser;expires:Date;revoked:boolean}>(),limits=new Map<string,number>();
 const store:AuthStore={
  async attempt(key,window){const k=key+window.toISOString();const count=(limits.get(k)??0)+1;limits.set(k,count);return count;},
  async findAccount(email){return users.get(email)??null;},
  async createSession(userId,hash,expires){const user=[...users.values()].find(u=>u.id===userId)!;sessions.set(hash,{user,expires,revoked:false});},
  async currentUser(hash){const s=sessions.get(hash);return s&&!s.revoked&&s.expires>new Date()?{id:s.user.id,name:s.user.name,email:s.user.email,role:s.user.role}:null;},
  async revoke(hash){const s=sessions.get(hash);if(s)s.revoked=true;}
 };return {store,users,sessions,limits};
}
const credentials={email:'test@example.com',password:'a long passphrase here'};
describe('account and session lifecycle',()=>{
 it('logs in existing accounts, stores only token digests, and revokes or expires sessions',async()=>{
  const {store,users,sessions}=memoryStore();
  users.set(credentials.email,{id:'user-1',name:'Test User',email:credentials.email,role:'user',passwordHash:await hashPassword(credentials.password)});
  const first=await authenticate(store,credentials);expect('token' in first).toBe(true);
  if(!('token' in first))throw Error('Login failed');
  const digest=hashSessionToken(first.token)!;
  expect(sessions.has(first.token)).toBe(false);expect(sessions.has(digest)).toBe(true);
  expect(first.user).toEqual({id:'user-1',email:credentials.email,name:'Test User',role:'user'});
  const second=await authenticate(store,credentials);expect('token' in second).toBe(true);
  if(!('token' in second))throw Error('Second login failed');
  expect(second.token).not.toBe(first.token);
  expect(await store.currentUser(digest)).toEqual(first.user);
  await store.revoke(digest);expect(await store.currentUser(digest)).toBeNull();
  sessions.get(hashSessionToken(second.token)!)!.expires=new Date(0);
  expect(await store.currentUser(hashSessionToken(second.token)!)).toBeNull();
 },15000);
 it('preserves the server-stored admin role on login',async()=>{
  const {store,users}=memoryStore();
  users.set(credentials.email,{id:'admin-id',name:'Admin',email:credentials.email,role:'admin',passwordHash:await hashPassword(credentials.password)});
  const result=await authenticate(store,credentials);
  if('error' in result)throw Error('Login failed');
  expect(result.user).toEqual({id:'admin-id',name:'Admin',email:credentials.email,role:'admin'});
 },10000);
 it('shares the same error for missing users and wrong passwords',async()=>{
  const {store,users}=memoryStore();
  users.set(credentials.email,{id:'existing',role:'user',name:'Test User',email:credentials.email,passwordHash:await hashPassword(credentials.password)});
  expect(await authenticate(store,{...credentials,password:'incorrect password'})).toEqual({error:'invalid'});
  expect(await authenticate(store,{...credentials,email:'missing@example.com'})).toEqual({error:'invalid'});
 },15000);
 it('already blocked emails cannot consume the shared work budget',async()=>{
  const {store,limits}=memoryStore();const now=new Date('2026-10-13T00:01:00Z'),window='2026-10-13T00:00:00.000Z';
  limits.set(rateKey('login:'+credentials.email)+window,10);
  for(let i=0;i<501;i++)expect(await authenticate(store,credentials,now)).toEqual({error:'limited'});
  expect(limits.get(rateKey('global:login')+window)??0).toBe(0);
  expect(await authenticate(store,{...credentials,email:'unrelated@example.com'},now)).toEqual({error:'invalid'});
 },10000);
 it('blocks excessive attempts before password hashing and resets at the next window',async()=>{
  const {store,limits}=memoryStore();const now=new Date('2026-10-13T00:01:00Z'),window='2026-10-13T00:00:00.000Z';
  limits.set(rateKey('login:'+credentials.email)+window,10);
  expect(await authenticate(store,credentials,now)).toEqual({error:'limited'});
  expect(await authenticate(store,credentials,new Date('2026-10-13T00:16:00Z'))).toEqual({error:'invalid'});
  limits.set(rateKey('global:login')+window,500);
  expect(await authenticate(store,{...credentials,email:'other@example.com'},now)).toEqual({error:'limited'});
 },10000);
});
