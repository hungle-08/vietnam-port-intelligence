import {describe,it,expect,vi,beforeEach} from 'vitest';
const mock=vi.hoisted(()=>({collect:vi.fn(),user:vi.fn()}));
vi.mock('../src/lib/auth/session',()=>({getCurrentUser:mock.user}));
vi.mock('../src/lib/php/news/collect',()=>({collectPhpNews:mock.collect}));
import {GET} from '../src/app/api/ports/PHP/news/route';
beforeEach(()=>{mock.collect.mockReset();mock.user.mockResolvedValue({id:'1',name:'User',email:'user@example.test',role:'user'});});
describe('PHP on-demand news route',()=>{
 it('rejects unauthenticated requests without contacting sources',async()=>{
  mock.user.mockResolvedValueOnce(null);
  const response=await GET(new Request('https://local.test/api/ports/PHP/news?month=2026-09'));
  expect(response.status).toBe(401);expect(mock.collect).not.toHaveBeenCalled();
 });
 it('rejects invalid calendar months without contacting sources',async()=>{
  const response=await GET(new Request('https://local.test/api/ports/PHP/news?month=2026-13'));
  expect(response.status).toBe(400);expect(mock.collect).not.toHaveBeenCalled();
 });
 it('returns partial success uncached, passing the selected month and cancellation signal',async()=>{
  mock.collect.mockResolvedValue({month:'2026-09',articles:[],sources:[{id:'cafef',status:'error'},{id:'haiphongport',status:'ok'}]});
  const request=new Request('https://local.test/api/ports/PHP/news?month=2026-09'),response=await GET(request);
  expect(response.status).toBe(200);expect(response.headers.get('Cache-Control')).toContain('no-store');
  expect(mock.collect).toHaveBeenCalledWith('2026-09',request.signal);
 });
 it('reports all-source failures as unavailable rather than an empty successful month',async()=>{
  mock.collect.mockResolvedValue({month:'2026-09',articles:[],sources:[{id:'cafef',status:'error'}]});
  expect((await GET(new Request('https://local.test/api/ports/PHP/news?month=2026-09'))).status).toBe(503);
 });
});
