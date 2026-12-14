import {PHP_SOURCE,PHP_UPSTREAM,sourceOffset,validatePhpConfig} from './config';
import {parseHaiphongPlan} from './parse';

const PHP_USER_AGENT='Mozilla/5.0 (compatible; VietnamPortIntelligence/1.0)';
const PHP_TIMEOUT_MS=20_000;
const PHP_RETRY_BACKOFF_MS=600;

async function sleepWithAbort(ms:number,signal?:AbortSignal){
 if(signal?.aborted)throw signal.reason??new DOMException('Aborted','AbortError');
 await new Promise<void>((resolve,reject)=>{
  const timer=setTimeout(()=>{signal?.removeEventListener('abort',onAbort);resolve();},ms);
  const onAbort=()=>{clearTimeout(timer);reject(signal?.reason??new DOMException('Aborted','AbortError'));};
  signal?.addEventListener('abort',onAbort,{once:true});
 });
}

export async function collectPhpDay(day:string,sourceUrl=PHP_SOURCE,signal?:AbortSignal){
 validatePhpConfig({enabled:true,intervalDays:1,runHour:8,sourceUrl});
 const url=new URL(PHP_UPSTREAM);url.searchParams.set('d',String(sourceOffset(day)));
 let lastError:unknown;
 for(let attempt=0;attempt<=1;attempt++){
  try{
   const timeoutSignal=AbortSignal.timeout(PHP_TIMEOUT_MS);
   const response=await fetch(url,{
    cache:'no-store',
    redirect:'error',
    headers:{'User-Agent':PHP_USER_AGENT},
    signal:signal?AbortSignal.any([signal,timeoutSignal]):timeoutSignal,
   });
   if(!response.ok||!response.body){
    const statusErr=Error(`HTTP ${response.status} from Hai Phong source`);
    if(response.status>=500&&attempt===0){lastError=statusErr;await sleepWithAbort(PHP_RETRY_BACKOFF_MS,signal);continue;}
    throw statusErr;
   }
   const chunks:Uint8Array[]=[];let size=0;const reader=response.body.getReader();
   try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>3_000_000)throw Error('Source too large');chunks.push(value);}}finally{await reader.cancel();}
   return parseHaiphongPlan(Buffer.concat(chunks).toString('utf8'),day,new Date().toISOString(),sourceUrl);
  }catch(err){
   lastError=err;
   const isParseOrSize=err instanceof Error&&['Source too large','Source date mismatch','Missing source section','Missing source table','Source headers changed','Incomplete source row','Invalid planned time','Invalid source number','Ambiguous repeated planned event'].includes(err.message);
   if(attempt===0&&!isParseOrSize&&!signal?.aborted){
    await sleepWithAbort(PHP_RETRY_BACKOFF_MS,signal);
    continue;
   }
   throw err;
  }
 }
 throw lastError;
}
