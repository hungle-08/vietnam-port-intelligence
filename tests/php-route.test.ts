import {afterEach,it,expect,vi} from 'vitest';
const mock=vi.hoisted(()=>({run:vi.fn(),probe:vi.fn()}));
vi.mock('../src/lib/php/jobs',()=>({runPhpDaily:mock.run,probePhpDaily:mock.probe}));
import {GET,POST} from '../src/app/api/cron/php-vessel-plans/route';
afterEach(()=>{vi.unstubAllEnvs();vi.clearAllMocks();});
it('checks the secret before touching PHP data',async()=>{vi.stubEnv('CRON_SECRET','test-only');expect((await GET(new Request('https://example.test'))).status).toBe(401);expect(mock.run).not.toHaveBeenCalled();expect(mock.probe).not.toHaveBeenCalled();});
it('responds without caching and exposes no database details on failure',async()=>{vi.stubEnv('CRON_SECRET','test-only');const req=()=>new Request('https://example.test',{headers:{authorization:'Bearer test-only'}});mock.run.mockResolvedValue({status:'skipped'});const r=await GET(req());expect(r.status).toBe(200);expect(r.headers.get('cache-control')).toBe('no-store');mock.run.mockRejectedValue(Error('private details'));const bad=await GET(req());expect(bad.status).toBe(500);expect(await bad.text()).not.toContain('private');});
it('handles GET ?probe=1 via probePhpDaily without calling runPhpDaily',async()=>{
 vi.stubEnv('CRON_SECRET','test-only');
 mock.probe.mockResolvedValue({due:true,today:'2026-12-12',days:['2026-12-12'],sourceUrl:'https://cangvuhaiphong.gov.vn/ke-hoach-tau/'});
 const res=await GET(new Request('https://example.test/api/cron/php-vessel-plans?probe=1',{headers:{authorization:'Bearer test-only'}}));
 expect(res.status).toBe(200);
 expect(res.headers.get('cache-control')).toBe('no-store');
 expect(await res.json()).toEqual({due:true,today:'2026-12-12',days:['2026-12-12'],sourceUrl:'https://cangvuhaiphong.gov.vn/ke-hoach-tau/'});
 expect(mock.probe).toHaveBeenCalledOnce();
 expect(mock.run).not.toHaveBeenCalled();
});
it('handles POST with plain or gzipped prefetched payloads and validates auth and payload bounds',async()=>{
 vi.stubEnv('CRON_SECRET','test-only');
 expect((await POST(new Request('https://example.test',{method:'POST',body:'{}'}))).status).toBe(401);

 const badReq=new Request('https://example.test',{method:'POST',headers:{authorization:'Bearer test-only'},body:'{"pages":"bad"}'});
 expect((await POST(badReq)).status).toBe(400);

 const payload={pages:[{day:'2026-12-12',html:'<html>ok</html>'}],fetchErrors:[]};
 mock.run.mockResolvedValueOnce({status:'success',daysSaved:1});
 const compressed=new Uint8Array(await new Response(new Blob([JSON.stringify(payload)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
 const okRes=await POST(new Request('https://example.test',{
  method:'POST',
  headers:{authorization:'Bearer test-only','content-encoding':'gzip'},
  body:compressed,
 }));
 expect(okRes.status).toBe(200);
 expect(okRes.headers.get('cache-control')).toBe('no-store');
 expect(mock.run).toHaveBeenCalledWith({prefetched:payload});

 mock.run.mockResolvedValueOnce({status:'failed',daysSaved:0});
 const failRes=await POST(new Request('https://example.test',{
  method:'POST',
  headers:{authorization:'Bearer test-only'},
  body:JSON.stringify({pages:[],fetchErrors:[{day:'2026-12-12',error:'TimeoutError'}]}),
 }));
 expect(failRes.status).toBe(502);
});
