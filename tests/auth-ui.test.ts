import {describe,it,expect,vi} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
vi.mock('../src/lib/auth/actions',()=>({submitAuth:async()=>({})}));
import {AuthForm} from '../src/components/auth/auth-form';
import {validateCredentials} from '../src/lib/auth/security';
describe('localized login form',()=>{
 it('accepts Unicode passwords without artificial HTML min/max length limits',()=>{
  const html=renderToStaticMarkup(createElement(AuthForm,{locale:'vi'}));
  const password=html.match(/<input[^>]*name="password"[^>]*>/)?.[0]??'';
  expect(password).not.toMatch(/maxLength|minLength/i);
  expect(validateCredentials({email:'test@example.com',password:'𐐀'.repeat(100)},false).errors).toEqual({});
 });
 it('offers login-only access with no registration or public home bypass in both languages',()=>{
  for(const locale of ['vi','en'] as const){
   const html=renderToStaticMarkup(createElement(AuthForm,{locale}));
   expect(html).toContain('autoComplete="current-password"');
   expect(html).not.toContain('name="name"');
   expect(html).not.toContain('/register');
   expect(html).not.toContain(`href="/${locale}"`);
   expect(html).toContain(`href="/${locale}/login"`);
   expect(html).not.toContain(locale==='vi'?'không cần đăng nhập':'without signing in');
  }
 });
});
