import { availableParallelism } from 'node:os';
import { createHash,randomBytes,randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { handle } from '../server/api';
import { database } from '../server/db';

const target=new URL(process.env.DATABASE_URL??'');
if (!['localhost','127.0.0.1'].includes(target.hostname)||!['/univoz_test','/univoz_benchmark'].includes(target.pathname)) {
  throw new Error('Use o banco descartável local univoz_test ou univoz_benchmark.');
}
const sql=database();
const tokenHash=(token:string)=>createHash('sha256').update(token).digest('hex');
const origin=process.env.APP_ORIGIN??'http://localhost:3000';
const results=[];
try {
  const [seed]=await sql`SELECT * FROM demand WHERE university_id=(SELECT id FROM university WHERE slug='uepb-demo') AND status='received' LIMIT 1`;
  const [central]=await sql`SELECT id FROM account WHERE university_id=${seed.university_id} AND role='central_admin' LIMIT 1`;
  const slug='carga-'+randomUUID();
  for (const peak of [100,500,1000]) {
    await sql`WITH new_demands AS (
      INSERT INTO demand(university_id,campus_id,requester_id,requester_role,category_id,kind,subject,
        description,status,deadline,registered_at,protocol)
      SELECT ${seed.university_id},${seed.campus_id},${seed.requester_id},${seed.requester_role},${seed.category_id},
        'request','Demanda sintética de carga','Massa de teste para medição local.','received',now()+interval '3 days',
        now()-make_interval(days=>(n%28)::int,secs=>1),${slug}||'-'||nextval('demand_protocol_seq')
      FROM generate_series(1,${peak}::int) n RETURNING id,registered_at
    ) INSERT INTO demand_history (demand_id,actor_id,to_status,occurred_at)
      SELECT id,${seed.requester_id},'received',registered_at FROM new_demands`;
    const [count]=await sql`SELECT count(*)::int total FROM demand WHERE university_id=${seed.university_id}`;
    const tokens=Array.from({length:peak},()=>randomBytes(32).toString('base64url'));
    await sql`INSERT INTO session (token_hash,account_id,expires_at)
      SELECT token,${central.id},now()+interval '1 hour' FROM unnest(${tokens.map(tokenHash)}::text[]) token`;
    const started=performance.now();
    const responses=await Promise.all(tokens.map(async (token,index)=>{
      const began=performance.now();
      const path=index%10===0?'/api/dashboard':'/api/demands';
      const result=await handle(new Request(origin+path,{headers:{cookie:'univoz_session='+token}}),'synthetic');
      await result.arrayBuffer();
      return {ms:performance.now()-began,status:result.status};
    }));
    const duration=performance.now()-started;
    const sorted=responses.map(r=>r.ms).sort((a,b)=>a-b);
    results.push({
      concurrent:peak,records:count.total,duration_ms:Math.round(duration),
      requests_per_second:Number((peak/duration*1000).toFixed(1)),p50_ms:Math.round(sorted[Math.ceil(peak*.5)-1]),
      p95_ms:Math.round(sorted[Math.ceil(peak*.95)-1]),errors:responses.filter(r=>r.status!==200).length,
    });
    await sql`DELETE FROM session WHERE token_hash=ANY(${tokens.map(tokenHash)}::text[])`;
  }
  const [pg]=await sql`SHOW server_version`;
  console.log(JSON.stringify({node:process.version,pg:pg.server_version,available_cpus:availableParallelism(),profile:'90% listagem e 10% painel; chamadas in-process ao handler; sessões sintéticas do mesmo perfil',results},null,2));
} finally { await sql.end(); }
