import 'server-only';
import {randomUUID} from 'node:crypto';
import {getDb} from '../db';
import {formatCronErrorReason,type PrefetchedPagesPayload} from '../cron/ingest';
import {validatePhpConfig,nextDailyRun,vietnamDay,addDays,type PhpConfigInput} from './config';
import {collectPhpDay} from './collect';
import {parseHaiphongPlan} from './parse';
import {savePhpDay,recordPhpFailure} from './repository';
const JOB='php-vessel-dwt';
export type PhpJobConfig=PhpConfigInput&{secondaryRunHour:number;revision:number;nextRunAt:string;updatedAt:string};
export type PhpProbeResult={due:false}|{due:true;today:string;days:string[];sourceUrl:string};
function activePhpDays(today:string):string[]{
 const days:string[]=[];
 for(let offset=0;offset<=3;offset++){
  const day=addDays(today,-offset);
  if(day>='2026-01-01')days.push(day);
 }
 return days;
}
export async function probePhpDaily():Promise<PhpProbeResult>{
 const sql=getDb();
 const [job]=await sql`SELECT source_url FROM vessel_daily_jobs WHERE id=${JOB} AND enabled AND next_run_at<=now() AND (lease_until IS NULL OR lease_until<now())`;
 if(!job)return {due:false};
 const today=vietnamDay();
 return {due:true,today,days:activePhpDays(today),sourceUrl:String(job.source_url)};
}
export async function getPhpJob(){const sql=getDb();const [c]=await sql`SELECT * FROM vessel_daily_jobs WHERE id=${JOB}`;if(!c)throw Error('Missing PHP job');const [latest]=await sql`SELECT started_at FROM vessel_daily_job_runs WHERE job_id=${JOB} ORDER BY started_at DESC LIMIT 1`;
 return {config:{enabled:c.enabled as boolean,intervalDays:c.interval_days as number,runHour:c.run_hour as number,secondaryRunHour:typeof c.secondary_run_hour==='number'?c.secondary_run_hour:14,sourceUrl:c.source_url as string,revision:c.revision as number,nextRunAt:new Date(c.next_run_at).toISOString(),updatedAt:new Date(c.updated_at).toISOString()},lastRunAt:latest?new Date(latest.started_at).toISOString():null};}
export async function savePhpConfig(input:PhpConfigInput,userId:string,revision:number){
 const c=validatePhpConfig(input),sql=getDb();
 const rows=await sql`UPDATE vessel_daily_jobs SET enabled=${c.enabled},interval_days=${c.intervalDays},source_url=${c.sourceUrl},next_run_at=CASE WHEN interval_days=${c.intervalDays} AND enabled=${c.enabled} THEN next_run_at ELSE ${nextDailyRun(new Date(),c.intervalDays)}::timestamptz END,revision=revision+CASE WHEN enabled=${c.enabled} AND interval_days=${c.intervalDays} AND source_url=${c.sourceUrl} THEN 0 ELSE 1 END,updated_at=now(),updated_by=${userId}::uuid WHERE id=${JOB} AND revision=${revision} RETURNING id`;
 if(!rows.length)throw Error('Config changed');
}
export async function runPhpDaily(options?:{prefetched?:PrefetchedPagesPayload}){
 const sql=getDb(),id=randomUUID();
 const [job]=await sql`WITH claim AS (UPDATE vessel_daily_jobs SET lease_token=${id}::uuid,lease_until=now()+interval '5 minutes' WHERE id=${JOB} AND enabled AND next_run_at<=now() AND (lease_until IS NULL OR lease_until<now()) RETURNING *), run AS (INSERT INTO vessel_daily_job_runs(id,job_id,status) SELECT ${id}::uuid,id,'running' FROM claim RETURNING id) SELECT claim.* FROM claim CROSS JOIN run`;
 if(!job)return {status:'skipped' as const};
 let daysSaved=0;const today=vietnamDay();let failed=false;
 const failures:string[]=[];
 const deadline=AbortSignal.timeout(45000);
 const prefetched=options?.prefetched;
 const prefetchedPages=prefetched?new Map(prefetched.pages.map(p=>[p.day,p.html])):null;
 const prefetchedErrors=prefetched?new Map(prefetched.fetchErrors.map(e=>[e.day,e.error])):null;
 try{
  // Today's plan plus three previous days; failed older dates remain visible for backfill retry.
  for(const day of activePhpDays(today)){
   try{
    if(prefetchedPages){
     const html=prefetchedPages.get(day);
     if(html===undefined){
      throw Error(prefetchedErrors?.get(day)||'Missing prefetched HTML');
     }
     const s=parseHaiphongPlan(html,day,new Date().toISOString(),job.source_url);
     await savePhpDay(s,id);
    }else{
     const s=await collectPhpDay(day,job.source_url,deadline);
     await savePhpDay(s,id);
    }
    daysSaved++;
   }catch(err){
    const reason=formatCronErrorReason(err);
    await recordPhpFailure(day,reason);
    failures.push(`${day}: ${reason}`);
    failed=true;
   }
  }
  const failMsg=failures.length
   ?`Có ngày chưa lấy được (${failures.join('; ')}); dữ liệu tốt trước đó được giữ nguyên.`.slice(0,240)
   :'Có ngày chưa lấy được; dữ liệu tốt trước đó được giữ nguyên. Sẽ thử lại ở lượt kiểm tra tiếp theo.';
  const [done]=await sql`WITH done AS (UPDATE vessel_daily_jobs SET next_run_at=CASE WHEN revision=${job.revision} AND ${!failed} THEN ${nextDailyRun(new Date(),job.interval_days)}::timestamptz ELSE next_run_at END,lease_token=NULL,lease_until=NULL WHERE id=${JOB} AND lease_token=${id}::uuid AND lease_until>now() RETURNING id) UPDATE vessel_daily_job_runs SET status=${failed?'failed':'success'},finished_at=now(),days_saved=${daysSaved},message=${failed?failMsg:'Đã cập nhật kế hoạch ngày hiện tại và ba ngày gần nhất; bản mới hơn sẽ thay thế nếu dữ liệu thay đổi.'} FROM done WHERE vessel_daily_job_runs.id=${id}::uuid RETURNING vessel_daily_job_runs.id`;
  if(!done)throw Error('Lost lease');
  return {status:failed?'failed' as const:'success' as const,daysSaved};
 }catch(err){
  const reason=formatCronErrorReason(err);
  const abortMsg=`Đồng bộ bị gián đoạn (${reason}). Dữ liệu tốt trước đó được giữ nguyên.`.slice(0,240);
  await sql.transaction([sql`UPDATE vessel_daily_job_runs SET status='failed',finished_at=now(),days_saved=${daysSaved},message=${abortMsg} WHERE id=${id}::uuid AND status='running'`,sql`UPDATE vessel_daily_jobs SET lease_token=NULL,lease_until=NULL WHERE id=${JOB} AND lease_token=${id}::uuid`]);
  return {status:'failed' as const,daysSaved};
 }
}
