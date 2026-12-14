import {readFileSync} from 'node:fs';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const mock=vi.hoisted(()=>({sql:vi.fn()}));
vi.mock('server-only',()=>({}));
vi.mock('../src/lib/db',()=>({getDb:()=>mock.sql}));
import {probePhpDaily,runPhpDaily} from '../src/lib/php/jobs';
import {PHP_SOURCE,addDays,nextDailyRun} from '../src/lib/php/config';
const html=readFileSync('data/sources/php-plan-2026-10-13.html','utf8');
beforeEach(()=>{
 vi.clearAllMocks();vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-10-16T01:05:00Z'));
 mock.sql.mockImplementation(async(strings:TemplateStringsArray)=>{
  const query=strings.join('?');
  if(query.includes('WITH claim AS'))return [{revision:1,interval_days:1,source_url:PHP_SOURCE}];
  return [{id:'test-snapshot-or-run'}];
 });
});
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});
it('schedules twice-daily runs at 08:00 and 14:00 Vietnam time',()=>{
 // Before 08:00 VN -> today 08:00 VN (01:00Z)
 expect(nextDailyRun(new Date('2026-10-16T00:30:00Z'),1)).toBe('2026-10-16T01:00:00.000Z');
 // At/after 08:00 VN and before 14:00 VN -> today 14:00 VN (07:00Z)
 expect(nextDailyRun(new Date('2026-10-16T01:00:00Z'),1)).toBe('2026-10-16T07:00:00.000Z');
 expect(nextDailyRun(new Date('2026-10-16T01:45:00Z'),2)).toBe('2026-10-16T07:00:00.000Z');
 // At/after 14:00 VN -> next active day 08:00 VN (01:00Z)
 expect(nextDailyRun(new Date('2026-10-16T07:00:00Z'),1)).toBe('2026-10-17T01:00:00.000Z');
 expect(nextDailyRun(new Date('2026-10-16T07:35:00Z'),2)).toBe('2026-10-18T01:00:00.000Z');
});
it('runs at 08:00 VN then 14:00 VN on the same day, updating active snapshots when afternoon data changes',async()=>{
 let phase:'morning'|'afternoon'='morning';
 const fetcher=vi.fn(async(input:URL|string)=>{
  const offset=Number(new URL(String(input)).searchParams.get('d'));
  const day=addDays('2026-10-16',offset),label=day.slice(8)+'/'+day.slice(5,7)+'/'+day.slice(0,4);
  const body=html.replaceAll('13/10/2026',label);
  return new Response(phase==='afternoon'?body.replace('PROCYON LEADER','PROCYON LEADER UPDATED'):body);
 });vi.stubGlobal('fetch',fetcher);

 // 1) Morning run at 08:05 VN -> schedules 14:00 VN same day
 expect(await runPhpDaily()).toEqual({status:'success',daysSaved:4});
 const morningDone=mock.sql.mock.calls.find(([strings])=>(strings as TemplateStringsArray).join('?').includes('WITH done AS'));
 expect(morningDone?.slice(1)).toContain('2026-10-16T07:00:00.000Z');
 const morningSaves=mock.sql.mock.calls.filter(([strings])=>(strings as TemplateStringsArray).join('?').includes('WITH owned AS'));
 expect(morningSaves).toHaveLength(4);
 for(const args of morningSaves){
  const values=args.slice(1);expect(values.some(value=>typeof value==='string'&&value.includes('TD_ShowShipPlan_Vao'))).toBe(true);
  const rows=JSON.parse(values.find(value=>typeof value==='string'&&value.startsWith('[{')) as string) as {movement:string;toTerminal:string|null}[];
  expect(new Set(rows.map(e=>e.movement))).toEqual(new Set(['arrival','departure','transfer','transit']));
  expect(rows.some(e=>e.movement==='arrival'&&e.toTerminal===null)).toBe(true);
 }

 // 2) Afternoon run at 14:05 VN -> saves newer snapshot ID/observed_at and schedules next day 08:00 VN
 mock.sql.mockClear();
 phase='afternoon';
 vi.setSystemTime(new Date('2026-10-16T07:05:00Z'));
 expect(await runPhpDaily()).toEqual({status:'success',daysSaved:4});
 const afternoonDone=mock.sql.mock.calls.find(([strings])=>(strings as TemplateStringsArray).join('?').includes('WITH done AS'));
 expect(afternoonDone?.slice(1)).toContain('2026-10-17T01:00:00.000Z');
 const afternoonSaves=mock.sql.mock.calls.filter(([strings])=>(strings as TemplateStringsArray).join('?').includes('WITH owned AS'));
 expect(afternoonSaves).toHaveLength(4);
 // Newer snapshot has a different content hash and later observed_at so vessel_plan_days points to the 14:00 data
 const morningTodayId=morningSaves[0].slice(1).find(v=>typeof v==='string'&&v.startsWith('hp:2026-10-16:'));
 const afternoonTodayId=afternoonSaves[0].slice(1).find(v=>typeof v==='string'&&v.startsWith('hp:2026-10-16:'));
 expect(morningTodayId).toBeTruthy();
 expect(afternoonTodayId).toBeTruthy();
 expect(afternoonTodayId).not.toBe(morningTodayId);
 expect(afternoonSaves[0].slice(1)).toContain('2026-10-16T07:05:00.000Z');
});

it('probes due status and returns the active 4-day window when due, or due:false otherwise',async()=>{
 mock.sql.mockResolvedValueOnce([{source_url:PHP_SOURCE}]);
 expect(await probePhpDaily()).toEqual({
  due:true,
  today:'2026-10-16',
  days:['2026-10-16','2026-10-15','2026-10-14','2026-10-13'],
  sourceUrl:PHP_SOURCE,
 });
 mock.sql.mockResolvedValueOnce([]);
 expect(await probePhpDaily()).toEqual({due:false});
});

it('ingests prefetched HTML pages without calling fetch and ignores out-of-window days',async()=>{
 const fetcher=vi.fn();
 vi.stubGlobal('fetch',fetcher);
 const days=['2026-10-16','2026-10-15','2026-10-14','2026-10-13'];
 const pages=[
  ...days.map(day=>({day,html:html.replaceAll('13/10/2026',`${day.slice(8)}/${day.slice(5,7)}/${day.slice(0,4)}`)})),
  {day:'2026-10-01',html:html.replaceAll('13/10/2026','01/10/2026')},
 ];
 expect(await runPhpDaily({prefetched:{pages,fetchErrors:[]}})).toEqual({status:'success',daysSaved:4});
 expect(fetcher).not.toHaveBeenCalled();
 const saves=mock.sql.mock.calls.filter(([strings])=>(strings as TemplateStringsArray).join('?').includes('WITH owned AS'));
 expect(saves).toHaveLength(4);
 const savedIds=saves.flatMap(args=>args.slice(1)).filter(v=>typeof v==='string'&&v.startsWith('hp:'));
 expect(savedIds.some(id=>id.startsWith('hp:2026-10-01:'))).toBe(false);
 const done=mock.sql.mock.calls.find(([strings])=>(strings as TemplateStringsArray).join('?').includes('WITH done AS'));
 expect(done?.slice(1)).toContain('2026-10-16T07:00:00.000Z');
});

it('records sanitized failure reasons and keeps next_run_at unchanged when prefetched pages fail',async()=>{
 const result=await runPhpDaily({
  prefetched:{
   pages:[],
   fetchErrors:[{day:'2026-10-16',error:'TimeoutError'}],
  },
 });
 expect(result).toEqual({status:'failed',daysSaved:0});
 const failureWrites=mock.sql.mock.calls.filter(([strings])=>(strings as TemplateStringsArray).join('?').includes('INSERT INTO vessel_plan_coverage'));
 expect(failureWrites.length).toBeGreaterThanOrEqual(4);
 expect(failureWrites[0].slice(1)).toContain('TimeoutError');
 const done=mock.sql.mock.calls.find(([strings])=>(strings as TemplateStringsArray).join('?').includes('WITH done AS'));
 expect(done?.slice(1).some(v=>typeof v==='string'&&v.includes('TimeoutError'))).toBe(true);
});
