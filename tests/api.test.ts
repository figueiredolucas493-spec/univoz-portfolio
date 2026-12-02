import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import { unzipSync,strFromU8 } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { handle } from '../server/api';
import { sendRecoveries } from '../server/auth';
import netlifyHandler from '../netlify/functions/api';
import { database } from '../server/db';
import type { DashboardData,DemandDetail,ReferenceData,SessionUser } from '../src/domain';

const url = process.env.DATABASE_URL ?? '';
if (!url || !/\/univoz_test(?:\?|$)/.test(url) || !['localhost','127.0.0.1'].includes(new URL(url).hostname)) {
  throw new Error('Os testes de integração exigem o banco local descartável univoz_test, via .env.test.');
}
const origin = process.env.APP_ORIGIN ?? 'http://localhost:3000';
const sql=database();
after(()=>sql.end());
function request(path:string,method='GET',data?:unknown,cookie='',sentOrigin=origin) {
  return handle(new Request(origin+path,{
    method,headers:{cookie,origin:sentOrigin,...(data===undefined?{}:{'content-type':'application/json'})},
    body:data===undefined?undefined:JSON.stringify(data),
  }),'integration-synthetic');
}
async function responseIs(response:Response,status:number) {
  assert.equal(response.status,status, status!==response.status?await response.text():undefined);
  return response;
}
async function signIn(id:string,institution='uepb-demo') {
  const response=await responseIs(await request('/api/auth/login','POST',{institution,identifier:id+'@demo.univoz.test',password:'UniVoz.Demo.2026'}),200);
  const cookie=response.headers.get('set-cookie')!.split(';')[0];
  const user=await (await responseIs(await request('/api/auth/me','GET',undefined,cookie),200)).json() as SessionUser;
  return {cookie,user};
}
const data=async <T>(path:string,cookie:string) => (await responseIs(await request(path,'GET',undefined,cookie),200)).json() as Promise<T>;
const svgFreePng='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/XioAAAAASUVORK5CYII=';

test('jornadas da API, escopos, concorrência, anexos, sessão e exportações', async () => {
  const student=await signIn('estudante');
  const teacher=await signIn('docente');
  const local=await signIn('local');
  const central=await signIn('central');
  const outside=await signIn('local-guarabira');
  const foreign=await signIn('central','outra-demo');
  const refs=await data<ReferenceData>('/api/reference',student.cookie);
  const [cat]=refs.categories.filter(c=>!c.parent_id&&c.questions.every(q=>!q.required));
  const form={kind:'complaint',campus_id:student.user.campus_id,category_id:cat.id,subject:'Integração '+randomUUID(),description:'Descrição sintética para a jornada do usuário.',answers:{}};
  const key=randomUUID();
  const payload={key,submit:true,form};
  const [one,two]=await Promise.all([request('/api/demands','POST',payload,student.cookie),request('/api/demands','POST',payload,student.cookie)]);
  const opened=await (await responseIs(one,201)).json();
  assert.deepEqual(await (await responseIs(two,201)).json(),opened);
  const [historyCount]=await sql`SELECT count(*)::int total FROM demand_history WHERE demand_id=${opened.id}`;
  assert.equal(historyCount.total,1);
  await responseIs(await request('/api/demands','POST',{...payload,form:{...form,subject:'Conteúdo alterado'}},student.cookie),409);
  const path='/api/demands/'+opened.id;
  for (const actor of [teacher,outside,foreign]) await responseIs(await request(path,'GET',undefined,actor.cookie),404);
  const foreignCampus=(await data<ReferenceData>('/api/reference',outside.cookie)).campuses[0].id;
  await responseIs(await request('/api/demands','POST',{form:{...form,campus_id:foreignCampus},key:randomUUID(),submit:true},student.cookie),403);
  await responseIs(await request('/api/admin/accounts','GET',undefined,local.cookie),403);
  await responseIs(await request('/api/reports/csv','GET',undefined,teacher.cookie),403);
  await responseIs(await request(path+'/treatment','PATCH',{version:opened.version,status:'triage'},student.cookie),403);
  await responseIs(await request(path+'/attachments','POST',{name:'arquivo.pdf',mime:'application/pdf',base64:svgFreePng},student.cookie),422);
  const attached=await (await responseIs(await request(path+'/attachments','POST',{name:'imagem.png',mime:'image/png',base64:svgFreePng},student.cookie),201)).json();
  const file=path+'/attachments/'+attached.id;
  await responseIs(await request(file,'GET',undefined,teacher.cookie),404);
  const downloaded=await responseIs(await request(file,'GET',undefined,local.cookie),200);
  assert.equal(Buffer.from(await downloaded.arrayBuffer()).toString('base64'),svgFreePng);
  await responseIs(await request(path+'/messages','POST',{message:'Origem diferente'},student.cookie,'http://outro.local'),403);
  await responseIs(await request(path+'/messages','POST',{message:'  '},student.cookie),422);
  await responseIs(await request(path+'/messages','POST',{message:'Complemento sintético'},student.cookie),201);
  const first={version:opened.version,status:'triage',priority:'high',assignee_id:local.user.id,note:'Nota exclusiva para a equipe'};
  const updates=await Promise.all([request(path+'/treatment','PATCH',first,local.cookie),request(path+'/treatment','PATCH',first,central.cookie)]);
  assert.deepEqual(updates.map(r=>r.status).sort(),[200,409]);
  const localView=await data<DemandDetail>(path,local.cookie);
  assert.equal(localView.messages.filter(m=>m.internal).length,1);
  assert.equal((await data<DemandDetail>(path,student.cookie)).messages.filter(m=>m.internal).length,0);
  await responseIs(await request(path+'/treatment','PATCH',{version:localView.version,status:'handling',response:'Estamos atendendo.'},local.cookie),200);
  const current=await data<DemandDetail>(path,central.cookie);
  await responseIs(await request(path+'/treatment','PATCH',{version:current.version,status:'done'},central.cookie),422);
  await responseIs(await request(path+'/treatment','PATCH',{version:current.version,status:'done',response:'Atendimento concluído.'},central.cookie),200);
  await responseIs(await request(path+'/rating','POST',{score:5,comment:''},student.cookie),201);
  await responseIs(await request(path+'/rating','POST',{score:5,comment:''},student.cookie),409);
  const closed=await data<DemandDetail>(path,student.cookie);
  assert.equal(closed.rating?.score,5);
  const diagnostics='?q='+encodeURIComponent(opened.protocol);
  const metrics=await data<DashboardData>('/api/dashboard'+diagnostics,central.cookie);
  assert.equal(metrics.total,1);assert.equal(metrics.completed,1);assert.equal(metrics.satisfaction,5);
  assert.equal((await data<DashboardData>('/api/dashboard'+diagnostics,outside.cookie)).total,0);
  for (const format of ['csv','xlsx','pdf']) {
    const response=await responseIs(await request('/api/reports/'+format+diagnostics,'GET',undefined,local.cookie),200);
    const bytes=new Uint8Array(await response.arrayBuffer());
    if (format==='csv') {
      const contents=new TextDecoder().decode(bytes);
      assert.ok(contents.includes(opened.protocol));
      assert.ok(!contents.includes(student.user.name));
    } else if (format==='xlsx') {
      const contents=strFromU8(unzipSync(bytes)['xl/worksheets/sheet1.xml']);
      assert.ok(contents.includes(opened.protocol));
      assert.ok(!contents.includes(student.user.name));
    } else assert.equal((await PDFDocument.load(bytes)).getPageCount(),1);
  }
  await responseIs(await request(path+'/treatment','PATCH',{version:closed.version,status:'reopened',reason:'Teste de reabertura'},student.cookie),200);
  assert.equal((await data<DashboardData>('/api/dashboard'+diagnostics,central.cookie)).reopen_rate,100);
  assert.equal((await sql`SELECT 1 FROM rating WHERE demand_id=${opened.id}`).length,1);
  const draftRequest={form:{...form,kind:'request'},key:randomUUID(),submit:false};
  const draft=await (await responseIs(await request('/api/demands','POST',draftRequest,teacher.cookie),201)).json();
  await responseIs(await request('/api/demands/'+draft.id,'GET',undefined,central.cookie),404);
  const submitTeacher={form:{...form,kind:'request',unit_id:refs.units[0].id},key:randomUUID(),submit:true,version:draft.version};
  const sent=await (await responseIs(await request('/api/demands/'+draft.id,'PATCH',submitTeacher,teacher.cookie),200)).json();
  assert.notEqual(sent.protocol,opened.protocol);
  const delayedReplay=await (await responseIs(await request('/api/demands','POST',draftRequest,teacher.cookie),201)).json();
  assert.deepEqual(delayedReplay,draft);
  assert.equal((await data<DemandDetail>('/api/demands/'+draft.id,teacher.cookie)).protocol,sent.protocol);
  assert.equal((await data<DemandDetail>('/api/demands/'+draft.id,local.cookie)).requester_role,'teacher');
  const before=await data<{title:string;read_at:string|null}[]>('/api/notifications',student.cookie);
  assert.ok(before.some(n=>n.title.includes('Concluída')));
  await responseIs(await request('/api/notifications/read','PATCH',undefined,student.cookie),200);
  assert.ok((await data<typeof before>('/api/notifications',student.cookie)).every(n=>n.read_at));
  await sql`UPDATE session SET expires_at=now()-interval '1 minute' WHERE account_id=${teacher.user.id}`;
  await responseIs(await request('/api/auth/me','GET',undefined,teacher.cookie),401);
  await responseIs(await request('/api/auth/logout','POST',undefined,student.cookie),200);
  await responseIs(await request('/api/auth/me','GET',undefined,student.cookie),401);
});

test('indicadores PostgreSQL correspondem a cenários de referência independentes', async () => {
  const synthetic='metricas-'+randomUUID().slice(0,8);
  const [fixture]=await sql`SELECT password_hash FROM account WHERE email='central@demo.univoz.test' LIMIT 1`;
  const [uni]=await sql`INSERT INTO university (slug,name) VALUES (${synthetic},'Indicadores sintéticos') RETURNING id`;
  const [a,b]=await sql`INSERT INTO campus (university_id,name) VALUES (${uni.id},'A'),(${uni.id},'B') RETURNING id`;
  const [student,central]=await sql`INSERT INTO account (university_id,campus_id,name,email,role,password_hash) VALUES
    (${uni.id},${a.id},'Aluno fictício','student@demo.univoz.test','student',${fixture.password_hash}),
    (${uni.id},NULL,'Admin fictício','central@demo.univoz.test','central_admin',${fixture.password_hash}) RETURNING id`;
  const [cat]=await sql`INSERT INTO category (university_id,name) VALUES (${uni.id},'Categoria de teste') RETURNING id`;
  for (const [i,campus,status,start,deadline,close,answer,score] of [
    [1,a.id,'done','2025-02-01T03:00Z','2025-02-04T03:00Z','2025-02-03T03:00Z','2025-02-01T09:00Z',5],
    [2,a.id,'done','2025-02-05T12:00Z','2025-02-08T12:00Z','2025-02-09T12:00Z','2025-02-06T12:00Z',4],
    [3,a.id,'handling','2025-02-06T12:00Z','2025-02-08T12:00Z',null,null,null],
    [4,a.id,'received','2025-02-07T12:00Z',null,null,'2025-02-07T11:59Z',null],
    [5,b.id,'reopened','2025-02-08T12:00Z','2025-02-10T12:00Z','2025-02-10T12:00Z',null,null],
    [6,b.id,'cancelled','2025-02-10T12:00Z','2025-02-15T12:00Z',null,null,null],
    [7,b.id,'done','2025-02-12T12:00Z',null,'2025-02-18T12:00Z','2025-02-14T12:00Z',3],
    [8,b.id,'done','2025-02-20T12:00Z','2025-03-01T03:00Z','2025-03-01T03:00Z','2025-03-01T03:00Z',5],
    [9,b.id,'received','2025-03-01T03:00Z',null,null,null,null],
    [10,b.id,'done','2025-02-01T02:59:59Z',null,'2025-02-02T02:59:59Z',null,null],
  ] as const) {
    const [d]=await sql`INSERT INTO demand (university_id,campus_id,category_id,requester_id,requester_role,kind,subject,description,status,deadline,registered_at,created_at,updated_at,protocol)
      VALUES (${uni.id},${campus},${cat.id},${student.id},'student','complaint','Registro de teste','Descrição sintética determinística.',${status},${deadline},${start},${start},${start},${synthetic+'-'+i}) RETURNING id`;
    await sql`INSERT INTO demand_history (demand_id,actor_id,to_status,occurred_at) VALUES (${d.id},${student.id},'received',${start})`;
    if (i===3||i===8) await sql`INSERT INTO demand_history (demand_id,actor_id,to_status,occurred_at) VALUES (${d.id},${central.id},'handling',${start}::timestamptz+interval '1 hour')`;
    if (i===6) await sql`INSERT INTO demand_history (demand_id,actor_id,to_status,occurred_at) VALUES (${d.id},${central.id},'cancelled',${start}::timestamptz+interval '1 day')`;
    if (close) {
      const [e]=await sql`INSERT INTO demand_history (demand_id,actor_id,to_status,occurred_at) VALUES (${d.id},${central.id},'done',${close}) RETURNING id`;
      if (score) await sql`INSERT INTO rating (demand_id,cycle_id,score,created_at) VALUES (${d.id},${e.id},${score},${close}::timestamptz+interval '1 hour')`;
      if (i===5) await sql`INSERT INTO demand_history (demand_id,actor_id,to_status,occurred_at) VALUES
        (${d.id},${student.id},'reopened',${close}::timestamptz+interval '1 day'),
        (${d.id},${central.id},'done',${close}::timestamptz+interval '3 days'),
        (${d.id},${student.id},'reopened',${close}::timestamptz+interval '4 days')`;
    }
    if (answer) await sql`INSERT INTO message (demand_id,author_id,body,staff,created_at) VALUES
      (${d.id},${central.id},'Resposta humana',true,${answer}),(${d.id},${central.id},'Resposta duplicada',true,${answer})`;
    if (i===3) await sql`INSERT INTO message (demand_id,author_id,body,staff,internal,created_at) VALUES
      (${d.id},${central.id},'Nota interna',true,true,${start}::timestamptz+interval '1 hour'),
      (${d.id},${student.id},'Confirmação automatizada',false,false,${start}::timestamptz+interval '1 minute')`;
  }
  const actor=await signIn('central',synthetic);
  const window='?from=2025-02-01&to=2025-02-28';
  const result=await data<DashboardData>('/api/dashboard'+window,actor.cookie);
  const {total,open,completed,overdue,in_progress,resolution_rate,mean_response_hours,mean_resolution_hours,median_resolution_hours,sla_rate,satisfaction,satisfaction_count,reopen_rate,overdue_total_rate,overdue_open_rate}=result;
  assert.deepEqual({total,open,completed,overdue,in_progress,mean_response_hours,mean_resolution_hours,median_resolution_hours,sla_rate,satisfaction,satisfaction_count,reopen_rate,overdue_total_rate,overdue_open_rate},{
    total:8,open:4,completed:3,overdue:2,in_progress:2,mean_response_hours:26,mean_resolution_hours:96,median_resolution_hours:96,sla_rate:50,satisfaction:4,satisfaction_count:3,reopen_rate:25,overdue_total_rate:25,overdue_open_rate:50});
  assert.ok(Math.abs(resolution_rate!-300/7)<1e-10);
  assert.equal(result.series.length,28);
  assert.ok(result.series.some(x=>x.received===0 && x.completed===0));
  assert.equal(result.series.reduce((sum,x)=>sum+x.received,0),8);
  assert.equal(result.series.reduce((sum,x)=>sum+x.completed,0),5);
  const campus=await data<DashboardData>('/api/dashboard'+window+'&campus='+a.id,actor.cookie);
  assert.equal(campus.total,4);assert.equal(campus.mean_resolution_hours,72);
  const empty=await data<DashboardData>('/api/dashboard?from=2024-12-01&to=2024-12-31',actor.cookie);
  assert.equal(empty.total,0);assert.equal(empty.satisfaction,null);assert.equal(empty.sla_rate,null);
  const page=await data<{total:number}>('/api/demands'+window+'&status=handling',actor.cookie);
  assert.equal(page.total,in_progress);
});

test('recuperação usa fila, resposta genérica e token de uso único', async () => {
  const institution='senha-'+randomUUID().slice(0,12);
  const [fixture]=await sql`SELECT password_hash FROM account WHERE email='central@demo.univoz.test' LIMIT 1`;
  const [u]=await sql`INSERT INTO university (slug,name) VALUES (${institution},'Recuperação sintética') RETURNING id`;
  await sql`INSERT INTO account (university_id,name,email,role,password_hash)
    VALUES (${u.id},'Conta fictícia','central@demo.univoz.test','central_admin',${fixture.password_hash})`;
  const current=await signIn('central',institution);
  const originalFetch=globalThis.fetch;
  const existingKey=process.env.RESEND_API_KEY;
  const existingFrom=process.env.RECOVERY_FROM_EMAIL;
  let deliveries=0;
  let sentToken='';
  process.env.RESEND_API_KEY='token-sintetico';
  process.env.RECOVERY_FROM_EMAIL='no-reply@demo.univoz.test';
  globalThis.fetch=async (target,options) => {
    assert.equal(String(target),'https://api.resend.com/emails');
    const outgoing=JSON.parse(String(options?.body));
    assert.equal(outgoing.to[0],'central@demo.univoz.test');
    const link=new URL(outgoing.text.split(' em ')[1]);
    sentToken=new URLSearchParams(link.hash.slice(1)).get('token') ?? '';
    deliveries++;
    return new Response(null,{status:200});
  };
  try {
    for (const identifier of ['inexistente@demo.univoz.test','central@demo.univoz.test']) {
      const res=await responseIs(await request('/api/auth/recover','POST',{institution,identifier}),200);
      assert.deepEqual(await res.json(),{ok:true});
    }
    assert.equal(deliveries,0);
    await sendRecoveries();
    assert.equal(deliveries,1);
    assert.equal(sentToken.length,43);
    const values={token:sentToken,password:'Ambiente.Sintetico.2026'};
    await responseIs(await request('/api/auth/reset','POST',values),200);
    await responseIs(await request('/api/auth/reset','POST',values),422);
    await responseIs(await request('/api/auth/me','GET',undefined,current.cookie),401);
    await responseIs(await request('/api/auth/login','POST',{institution,identifier:current.user.email,password:values.password}),200);
  } finally {
    globalThis.fetch=originalFetch;
    if (existingKey===undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY=existingKey;
    if (existingFrom===undefined) delete process.env.RECOVERY_FROM_EMAIL;
    else process.env.RECOVERY_FROM_EMAIL=existingFrom;
  }
});

test('adaptador Netlify exige origem HTTPS e normaliza caminho da função', async () => {
  await responseIs(await netlifyHandler(new Request(origin+'/api/config'),{}),503);
  const previous=process.env.APP_ORIGIN;
  process.env.APP_ORIGIN='https://univoz.exemplo.test';
  try {
    const response=await responseIs(await netlifyHandler(new Request('https://univoz.exemplo.test/.netlify/functions/api/config'),{}),200);
    assert.equal((await response.json()).demo,false);
  } finally {
    if(previous===undefined) delete process.env.APP_ORIGIN;
    else process.env.APP_ORIGIN=previous;
  }
});

test('administração central gerencia estrutura, categorias, comunicados e revoga acessos',async()=>{
  const central=await signIn('central');
  const suffix=randomUUID().slice(0,8);
  async function create(resource:string,values:unknown) {
    return (await responseIs(await request('/api/admin/'+resource,'POST',values,central.cookie),201)).json();
  }
  async function update(resource:string,id:string,values:unknown) {
    return responseIs(await request('/api/admin/'+resource+'/'+id,'PATCH',values,central.cookie),200);
  }
  const campus=await create('campuses',{name:'Campus '+suffix});
  await update('campuses',campus.id,{name:'Campus revisado '+suffix,active:true});
  const center=await create('units',{name:'Centro '+suffix,campus_id:campus.id,kind:'center',parent_id:null});
  const department=await create('units',{name:'Departamento '+suffix,campus_id:campus.id,kind:'department',parent_id:center.id});
  await responseIs(await request('/api/admin/units','POST',{name:'Vínculo inválido',campus_id:campus.id,kind:'sector',parent_id:center.id},central.cookie),422);
  const sector=await create('units',{name:'Setor '+suffix,campus_id:campus.id,kind:'sector',parent_id:department.id});
  await update('units',sector.id,{name:'Setor atualizado '+suffix,campus_id:campus.id,kind:'sector',parent_id:department.id,active:true});
  const category=await create('categories',{name:'Categoria '+suffix,parent_id:null,sla_hours:72,questions:[]});
  const subcategory=await create('categories',{name:'Subcategoria '+suffix,parent_id:category.id,sla_hours:48,questions:[]});
  await update('categories',subcategory.id,{name:'Subcategoria '+suffix,parent_id:category.id,sla_hours:36,questions:[{id:'contexto',label:'Qual é o contexto?',required:true}]});
  const email='conta-'+suffix+'@demo.univoz.test';
  const account=await create('accounts',{name:'Conta '+suffix,email,campus_id:campus.id,registration:null,role:'student',password:'UniVoz.Demo.2026'});
  const profile=await signIn('conta-'+suffix);
  assert.equal(profile.user.campus_id,campus.id);
  await responseIs(await request('/api/demands','POST',{key:randomUUID(),submit:true,form:{
    campus_id:campus.id,unit_id:sector.id,category_id:category.id,subcategory_id:subcategory.id,
    subject:'Formulário por categoria',description:'Descrição válida sem resposta obrigatória.',kind:'request',answers:{},
  }},profile.cookie),422);
  await update('accounts',account.id,{name:'Conta inativa '+suffix,email,campus_id:campus.id,registration:null,role:'student',active:false});
  await responseIs(await request('/api/auth/me','GET',undefined,profile.cookie),401);
  await responseIs(await request('/api/auth/login','POST',{institution:'uepb-demo',identifier:email,password:'UniVoz.Demo.2026'}),401);
  await responseIs(await request('/api/admin/accounts/'+central.user.id,'PATCH',{
    name:central.user.name,email:central.user.email,role:'student',active:true,campus_id:campus.id,registration:null,
  },central.cookie),422);
  const announcement='Aviso sintético '+suffix;
  await create('announcements',{title:announcement,body:'Comunicado para o teste de administração.'});
  assert.ok((await data<{title:string}[]>('/api/announcements',central.cookie)).some(a=>a.title===announcement));
  const audits=await data<{action:string;entity_id:string}[]>('/api/admin/audit',central.cookie);
  assert.ok(audits.some(a=>a.action==='campus.create'&&a.entity_id===campus.id));
  assert.ok(audits.some(a=>a.action==='account.update'&&a.entity_id===account.id));
  const accounts=await data<{id:string;active:boolean}[]>('/api/admin/accounts',central.cookie);
  assert.ok(accounts.some(a=>a.id===account.id&&!a.active));
});
