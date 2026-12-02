import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {it,expect,vi} from 'vitest';
vi.mock('../src/lib/auth/actions',()=>({logout:async()=>{}}));
import {HomeHeader} from '../src/components/home/home-header';
it('links the main navigation to Port network, News, and Livestreams without trade/carrier anchors or registration links',()=>{
 const html=renderToStaticMarkup(createElement(HomeHeader,{locale:'vi',user:null,context:'q=PHP'}));
 for(const href of ['#directory','/vi/port/news','/vi/livestreams','/vi/login','/en?q=PHP'])expect(html).toContain(`href="${href}"`);
 expect(html).toContain('Hệ thống cảng');expect(html).toContain('Tin tức');
 expect(html).not.toContain('#vietnam-trade');expect(html).not.toContain('#shipping-lines');
 expect(html).not.toContain('/vi/register');expect(html).not.toContain('Tạo tài khoản');expect(html).not.toContain('href="/admin"');
});
it('shows admin access only to an admin, displays user avatar with username and email, and translates the header',()=>{
 const user={id:'id',name:'Admin',email:'admin@example.test',role:'admin' as const};
 const html=renderToStaticMarkup(createElement(HomeHeader,{locale:'en',user,context:''}));
 expect(html).toContain('href="/admin"');expect(html).toContain('Port network');expect(html).toContain('Sign out');expect(html).not.toContain('/en/register');
 expect(html).toContain('class="user-identity"');expect(html).toContain('class="user-identity-avatar"');
 expect(html).toContain('class="user-identity-name">Admin<');expect(html).toContain('class="user-identity-email">admin@example.test<');
 const member=renderToStaticMarkup(createElement(HomeHeader,{locale:'en',user:{...user,role:'user'},context:''}));expect(member).not.toContain('href="/admin"');expect(member).toContain('admin@example.test');
});
