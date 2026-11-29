import 'server-only';
import {randomUUID} from 'node:crypto';
import {getDb} from '@/lib/db';
import type {AccountRole} from './admin-validation';

export type ManagedAccount={
 id:string;
 name:string;
 email:string;
 role:AccountRole;
 createdAt:string;
 activeSessions:number;
};

export async function listAccounts():Promise<ManagedAccount[]>{
 const rows=await getDb()`
  SELECT
   u.id,
   u.name,
   u.email,
   u.role,
   u.created_at,
   count(s.token_hash) FILTER (WHERE s.revoked_at IS NULL AND s.expires_at > now())::integer AS active_sessions
  FROM auth_users u
  LEFT JOIN auth_sessions s ON s.user_id = u.id
  GROUP BY u.id, u.name, u.email, u.role, u.created_at
  ORDER BY (u.role = 'admin') DESC, u.created_at ASC
 `;
 return rows.map(row=>({
  id:String(row.id),
  name:String(row.name),
  email:String(row.email),
  role:row.role==='admin'?'admin':'user',
  createdAt:new Date(String(row.created_at)).toISOString(),
  activeSessions:Number(row.active_sessions??0),
 }));
}

export async function createAccount(input:{name:string;email:string;passwordHash:string;role:AccountRole}):Promise<{created:boolean;id?:string}>{
 const id=randomUUID();
 const rows=await getDb()`
  INSERT INTO auth_users(id,name,email,password_hash,role)
  VALUES(${id}::uuid,${input.name},${input.email},${input.passwordHash},${input.role})
  ON CONFLICT(email) DO NOTHING
  RETURNING id
 `;
 return rows.length?{created:true,id:String(rows[0].id)}:{created:false};
}

export async function updateAccountPassword(userId:string,passwordHash:string):Promise<boolean>{
 const sql=getDb();
 const [updated]=await sql.transaction([
  sql`UPDATE auth_users SET password_hash=${passwordHash} WHERE id=${userId}::uuid RETURNING id`,
  sql`UPDATE auth_sessions SET revoked_at=now() WHERE user_id=${userId}::uuid AND revoked_at IS NULL`,
 ]);
 return updated.length>0;
}

export async function updateAccountRole(userId:string,role:AccountRole):Promise<'updated'|'not-found'|'last-admin'>{
 const sql=getDb();
 if(role==='user'){
  const rows=await sql`
   UPDATE auth_users
   SET role='user'
   WHERE id=${userId}::uuid
    AND (role <> 'admin' OR (SELECT count(*) FROM auth_users WHERE role='admin') > 1)
   RETURNING id
  `;
  if(rows.length)return 'updated';
  const existing=await sql`SELECT role FROM auth_users WHERE id=${userId}::uuid`;
  return existing.length?'last-admin':'not-found';
 }
 const rows=await sql`UPDATE auth_users SET role='admin' WHERE id=${userId}::uuid RETURNING id`;
 return rows.length?'updated':'not-found';
}

export async function revokeAccountSessions(userId:string):Promise<number>{
 const rows=await getDb()`
  UPDATE auth_sessions
  SET revoked_at=now()
  WHERE user_id=${userId}::uuid AND revoked_at IS NULL
  RETURNING token_hash
 `;
 return rows.length;
}

export async function deleteAccount(userId:string):Promise<'deleted'|'not-found'|'last-admin'>{
 const sql=getDb();
 const [target]=await sql`SELECT id, role FROM auth_users WHERE id=${userId}::uuid`;
 if(!target)return 'not-found';
 if(target.role==='admin'){
  const [counts]=await sql`SELECT count(*)::integer AS total FROM auth_users WHERE role='admin'`;
  if(Number(counts?.total??0)<=1)return 'last-admin';
 }
 const results=await sql.transaction([
  sql`UPDATE admin_job_configs SET updated_by=NULL WHERE updated_by=${userId}::uuid`,
  sql`UPDATE vessel_daily_jobs SET updated_by=NULL WHERE updated_by=${userId}::uuid`,
  sql`DELETE FROM auth_sessions WHERE user_id=${userId}::uuid`,
  sql`DELETE FROM auth_users WHERE id=${userId}::uuid RETURNING id`,
 ]);
 const deleted=results[3];
 return deleted.length?'deleted':'not-found';
}
