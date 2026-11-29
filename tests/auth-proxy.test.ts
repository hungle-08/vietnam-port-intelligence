import {describe,it,expect} from 'vitest';
import {NextRequest} from 'next/server';
import {proxy} from '../src/proxy';

describe('mandatory login proxy',()=>{
 it('redirects unauthenticated requests to localized login pages',()=>{
  for(const [path,expected] of [
   ['/','/vi/login'],
   ['/vi','/vi/login'],
   ['/vi/ports/PHP','/vi/login'],
   ['/vi/livestreams','/vi/login'],
   ['/admin','/vi/login'],
   ['/en','/en/login'],
   ['/en/ports/PHP','/en/login'],
   ['/en/livestreams','/en/login'],
  ] as const){
   const response=proxy(new NextRequest(`https://example.test${path}`));
   expect(response.status).toBe(307);
   expect(response.headers.get('location')).toBe(`https://example.test${expected}`);
  }
 });

 it('rejects malformed session cookies',()=>{
  const request=new NextRequest('https://example.test/vi',{headers:{cookie:'vpi_session=not-a-valid-token'}});
  const response=proxy(request);
  expect(response.status).toBe(307);
  expect(response.headers.get('location')).toBe('https://example.test/vi/login');
 });

 it('allows login pages and requests carrying a well-formed session token',()=>{
  for(const path of ['/vi/login','/en/login']){
   const response=proxy(new NextRequest(`https://example.test${path}`));
   expect(response.status).toBe(200);
   expect(response.headers.get('location')).toBeNull();
  }
  const request=new NextRequest('https://example.test/vi',{headers:{cookie:`vpi_session=${'a'.repeat(64)}`}});
  const response=proxy(request);
  expect(response.status).toBe(200);
  expect(response.headers.get('location')).toBeNull();
 });
});
