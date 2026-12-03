import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {describe,expect,it,vi} from 'vitest';

const mock=vi.hoisted(()=>({pathname:'/admin/accounts'}));
vi.mock('next/navigation',()=>({usePathname:()=>mock.pathname}));

import {AdminSidebar} from '../src/components/admin/admin-sidebar';

describe('AdminSidebar',()=>{
 it('renders dedicated links for each admin section and highlights the active route',()=>{
  mock.pathname='/admin/php';
  const html=renderToStaticMarkup(createElement(AdminSidebar,{email:'admin@example.test'}));
  const $=load(html);
  for(const href of ['/admin/accounts','/admin/php','/admin/cdn','/admin/gmd','/admin/sgp','/admin/dvp','/admin/vgr','/admin/pdn','/admin/ports','/admin/settings']){
   expect($(`a[href="${href}"]`)).toHaveLength(1);
  }
  expect(html).toContain('Quản lý tài khoản');
  expect(html).toContain('Kế hoạch tàu &amp; tổng DWT vào cảng');
  expect(html).toContain('CDN · Cảng Đà Nẵng');
  expect(html).toContain('GMD · Gemadept');
  expect(html).toContain('SGP · Cảng Sài Gòn');
  expect(html).toContain('DVP · Cảng Đình Vũ');
  expect(html).toContain('VGR · Cảng Xanh VIP');
  expect(html).toContain('PDN · Cảng Đồng Nai');
  expect($('a[href="/admin/php"]').attr('aria-current')).toBe('page');
  expect($('a[href="/admin/accounts"]').attr('aria-current')).toBeUndefined();
  expect(html).toContain('admin@example.test');
 });
});
