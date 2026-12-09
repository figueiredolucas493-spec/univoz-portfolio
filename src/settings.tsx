import { useState,type FormEvent } from 'react';
import { Link,useSearchParams } from 'react-router-dom';
import { Bell,Building2,Check,ChevronDown,ClipboardList,GraduationCap,LockKeyhole,Megaphone,Plus,Save,ShieldCheck,Users } from 'lucide-react';
import { labels,roles,type Announcement,type Campus,type Category,type Notification,type ReferenceData,type Role,type SessionUser,type Unit } from './domain';
import { ThemeOptions } from './appearance';
import { Alert,Empty,Heading,Panel,Skeleton,api,errorText,formatDate,useResource } from './ui';

export function Notifications({onRead}:{onRead:()=>void}) {
  const [version,setVersion]=useState(0);
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const items=useResource<Notification[]>('/notifications',version);
  async function read() {
    setBusy(true);setError('');
    try {await api('/notifications/read',{method:'PATCH'});setVersion(v=>v+1);onRead();}
    catch(e) {setError(errorText(e));}
    finally {setBusy(false);}
  }
  return <><Heading title="Notificações" description="Acompanhe novas mensagens e mudanças de status.">{items.data?.some(n=>!n.read_at)&&<button className="button secondary" disabled={busy} onClick={()=>void read()}><Check size={17}/> Marcar todas como lidas</button>}</Heading>
    {(items.error||error)&&<Alert>{items.error||error}</Alert>}{items.loading?<Skeleton/>:<Panel>{items.data?.length?<div className="notification-list">{items.data.map(n=><article key={n.id} className={n.read_at?'':'unread'}><span className="soft-icon"><Bell size={19}/></span><div><strong>{n.title}</strong><small>{formatDate(n.created_at)}{!n.read_at?' · Não lida':''}</small></div>{n.demand_id&&<Link className="text-link" to={'/demandas/'+n.demand_id}>Ver demanda</Link>}</article>)}</div>:<Empty title="Nenhuma notificação"/>}</Panel>}</>;
}
export function Announcements({user}:{user:SessionUser}) {
  const [version,setVersion]=useState(0);
  const [compose,setCompose]=useState(false);
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const items=useResource<Announcement[]>('/announcements',version);
  async function publish(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();setBusy(true);setError('');
    const data=Object.fromEntries(new FormData(e.currentTarget));
    try {await api('/admin/announcements',{method:'POST',data});setVersion(v=>v+1);setCompose(false);}
    catch(e) {setError(errorText(e));}
    finally {setBusy(false);}
  }
  return <><Heading title="Comunicados institucionais" description="Avisos publicados pela administração da sua universidade.">{user.role==='central_admin'&&<button className="button primary" onClick={()=>setCompose(!compose)}><Plus size={17}/> Novo comunicado</button>}</Heading>
    {(items.error||error)&&<Alert>{items.error||error}</Alert>}
    {compose&&<Panel title="Publicar comunicado"><form className="workflow-form stack" onSubmit={publish}><label>Título<input name="title" required maxLength={120}/></label><label>Mensagem<textarea name="body" required minLength={5} maxLength={4000} rows={5}/></label><div className="form-actions"><button className="button secondary" type="button" onClick={()=>setCompose(false)}>Cancelar</button><button className="button primary" disabled={busy}>Publicar</button></div></form></Panel>}
    {items.loading?<Skeleton/>:items.data?.length?<div className="announcement-grid">{items.data.map(a=><Panel key={a.id}><article className="announcement"><span className="soft-icon"><Megaphone size={21}/></span><small>{formatDate(a.created_at,true)}</small><h2>{a.title}</h2><p className="prose">{a.body}</p></article></Panel>)}</div>:<Panel><Empty title="Nenhum comunicado publicado"/></Panel>}
  </>;
}
export function Profile({user}:{user:SessionUser}) {
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  async function update(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();setBusy(true);setError('');
    const form=new FormData(e.currentTarget);
    try {await api('/auth/password',{method:'POST',data:{current:form.get('current'),password:form.get('password')}});
      window.dispatchEvent(new Event('univoz-session-ended'));
    } catch(e) {setError(errorText(e));}
    finally {setBusy(false);}
  }
  return <><Heading title="Meu perfil" description="Consulte seus dados, altere a senha ou escolha o tema."/><div className="dashboard-grid lower">
    <Panel title="Vínculo institucional" action={<GraduationCap className="ink-blue" size={24}/>}><dl className="facts detail-body">
      <div className="span-two"><dt>Nome</dt><dd>{user.name}</dd></div><div className="span-two"><dt>E-mail</dt><dd>{user.email}</dd></div><div className="span-two"><dt>Universidade</dt><dd>{user.university}</dd></div><div><dt>Perfil</dt><dd>{labels.role[user.role]}</dd></div><div><dt>Campus</dt><dd>{user.campus??'Administração central'}</dd></div>
    </dl></Panel>
    <div className="detail-column"><Panel title="Aparência" subtitle="Sua escolha é salva neste navegador."><ThemeOptions/></Panel><Panel title="Alterar senha" action={<LockKeyhole className="ink-blue" size={20}/>}><form className="workflow-form stack" onSubmit={update}>
      {error&&<Alert>{error}</Alert>}<label>Senha atual<input type="password" name="current" required autoComplete="current-password" maxLength={128}/></label><label>Nova senha<input type="password" name="password" required minLength={12} maxLength={128} autoComplete="new-password"/><small>Use pelo menos 12 caracteres.</small></label><button className="button primary" disabled={busy}><Save size={17}/> Atualizar senha</button>
    </form></Panel></div></div></>;
}

export function Help({user}:{user:SessionUser}) {
  const faq = [
    ['Como ajustar a acessibilidade?', 'Abra Acessibilidade na barra superior. Você pode ampliar o texto, reforçar o contraste, espaçar a leitura ou reduzir o movimento. As respostas e os avisos ficam disponíveis em Notificações e no histórico de cada demanda.'],
    ['Como registrar uma demanda?','Abra Nova demanda ou Nova solicitação, selecione a categoria e descreva a situação. Revise o conteúdo antes de enviar.'],
    ['Onde encontro o protocolo?', 'O número aparece na confirmação de envio e na lista de demandas do seu perfil. Use a busca para localizar um protocolo.'],
    ['Quem pode ver a minha manifestação?', 'Você pode ver as suas manifestações. O atendimento é feito por pessoas autorizadas para o seu campus e pela administração central da universidade.'],
    ['Como solicito uma reabertura?', 'Abra uma demanda concluída, selecione Solicitar reabertura e explique o que ainda precisa de atendimento.'],
    ['O que fazer se eu perder a senha?', 'Use a recuperação no acesso quando sua instituição tiver habilitado o serviço por e-mail. Se o recurso estiver indisponível, entre em contato com a administração do seu campus.'],
  ];
  return <><Heading title="Central de ajuda" description="Encontre respostas sobre acesso, registro e acompanhamento."/><div className="dashboard-grid student-grid">
    <Panel title="Perguntas frequentes"><div className="faq">{faq.map(([q,a])=><details key={q}><summary>{q}<ChevronDown size={16}/></summary><p>{a}</p></details>)}</div></Panel>
    <Panel title="Encontre seus registros" action={<ClipboardList className="ink-blue" size={20}/>}><div className="detail-body"><p>Consulte as demandas disponíveis para seu perfil e abra os detalhes do protocolo.</p><Link className="button primary" to="/demandas">{user.role.endsWith('admin')?'Gestão de demandas':'Minhas demandas'}</Link></div></Panel>
  </div></>;
}

type Account={id:string;name:string;email:string;registration:string|null;role:Role;campus_id:string|null;active:boolean;campus:string|null};
type Tab='campuses'|'units'|'categories'|'accounts';
type Item=Campus|Unit|Category|Account;
const sections: { id:Tab; label:string; icon:typeof Building2 }[]=[
  {id:'campuses',label:'Campi',icon:Building2},{id:'units',label:'Unidades',icon:GraduationCap},
  {id:'categories',label:'Categorias e prazos',icon:ClipboardList},{id:'accounts',label:'Usuários e perfis',icon:Users},
];
export function Organization() {
  const [params,setParams]=useSearchParams();
  const tab=sections.find(s=>s.id===params.get('aba'))?.id??'campuses';
  const [revision,setRevision]=useState(0);const [page,setPage]=useState(1);
  const [editing,setEditing]=useState<Item|'new'|null>(null);
  const references=useResource<ReferenceData>('/reference',revision);
  const accounts=useResource<Account[]>(tab==='accounts'?'/admin/accounts?page='+page:null,revision);
  const data=references.data;
  const items: Item[]=(tab==='accounts'?accounts.data:data?.[tab])??[];
  const section=sections.find(s=>s.id===tab)!;
  return <><Heading title="Administração institucional" description="Gerencie a estrutura, os acessos e os prazos da universidade.">
    <button className="button primary" onClick={()=>setEditing('new')}><Plus size={17}/> Novo registro</button></Heading>
    <div className="tabs admin-tabs">{sections.map(({id,label,icon:Icon})=><button key={id} aria-pressed={tab===id} onClick={()=>{setEditing(null);setPage(1);setParams({aba:id});}}><Icon size={18}/>{label}</button>)}</div>
    {(references.error||accounts.error)&&<Alert>{references.error||accounts.error}</Alert>}
    {references.loading||accounts.loading?<Skeleton/>:data&&<div className={'org-layout '+(editing?'editing':'')}>
      <Panel title={section.label}>{items.length?<div className="org-list">{items.map(item=><article key={item.id}>
        <div><strong>{item.name}</strong><small>{'email' in item?item.email+' · '+labels.role[item.role]:'kind' in item?({center:'Centro acadêmico',department:'Departamento',sector:'Setor'}[item.kind]):'sla_hours' in item?((item.sla_hours??'Sem')+(item.sla_hours?' h corridas de SLA':' SLA')):''}</small></div>
        <span className={'badge '+(item.active?'status-done':'status-cancelled')}>{item.active?'Ativo':'Inativo'}</span><button className="button secondary compact" onClick={()=>setEditing(item)} aria-label={'Editar '+item.name}>Editar</button>
      </article>)}</div>:<Empty/>}{tab==='accounts'&&(page>1||items.length===200)&&<div className="pager"><button className="button secondary compact" disabled={page===1} onClick={()=>setPage(p=>p-1)}>Anterior</button><button className="button secondary compact" disabled={items.length<200} onClick={()=>setPage(p=>p+1)}>Próxima</button></div>}</Panel>
      {editing&&<OrgEditor key={tab+':'+(editing==='new'?'new':editing.id)} tab={tab} item={editing==='new'?null:editing} refs={data} close={()=>setEditing(null)} done={()=>{setEditing(null);setRevision(v=>v+1);}}/>}
    </div>}
  </>;
}
function OrgEditor({tab,item,refs,close,done}:{tab:Tab;item:Item|null;refs:ReferenceData;close:()=>void;done:()=>void}) {
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const account=item&&'email' in item?item:null;
  const unit=item&&'kind' in item?item:null;
  const category=item&&'sla_hours' in item?item:null;
  const [kind,setKind]=useState<Unit['kind']>(unit?.kind??'center');
  const [campus,setCampus]=useState((unit?.campus_id??account?.campus_id)??'');
  const [role,setRole]=useState<Role>(account?.role??'student');
  const [questions,setQuestions]=useState(category?.questions??[]);
  const [parent,setParent]=useState((unit?.parent_id??category?.parent_id)??'');
  const parentKind=kind==='sector'?'department':'center';
  async function save(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();setBusy(true);setError('');
    const form=new FormData(e.currentTarget);
    const name=form.get('name');const active=form.get('active')==='on';
    const data=tab==='campuses'?{name,active}:tab==='units'?{name,active,campus_id:campus,kind,parent_id:parent||null}:
      tab==='categories'?{name,active,parent_id:parent||null,sla_hours:form.get('sla')?Number(form.get('sla')):null,questions}:
      {name,active,role,campus_id:campus||null,email:form.get('email'),registration:form.get('registration')||null,password:form.get('password')||undefined};
    try {await api('/admin/'+tab+(item?'/'+item.id:''),{method:item?'PATCH':'POST',data});done();}
    catch(e) {setError(errorText(e));}
    finally {setBusy(false);}
  }
  return <Panel title={item?'Editar registro':'Novo registro'}><form className="workflow-form stack" onSubmit={save}>
    {error&&<Alert>{error}</Alert>}
    <label>Nome<input name="name" defaultValue={item?.name} required maxLength={120}/></label>
    {tab==='accounts'&&<><label>E-mail<input type="email" name="email" defaultValue={account?.email} required maxLength={200}/></label><label>Matrícula<input name="registration" defaultValue={account?.registration??''} maxLength={40}/></label>
      <label>Perfil<select value={role} onChange={e=>setRole(e.target.value as Role)}>{roles.map(r=><option key={r} value={r}>{labels.role[r]}</option>)}</select></label>
      <label>{item?'Nova senha (opcional)':'Senha inicial'}<input autoComplete="new-password" type="password" name="password" minLength={12} maxLength={128} required={!item}/></label></>}
    {(tab==='accounts'||tab==='units')&&<label>Campus<select value={campus} required={tab==='units'||role!=='central_admin'} disabled={!!unit} onChange={e=>{setCampus(e.target.value);setParent('');}}><option value="">Selecione</option>{refs.campuses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
    {tab==='units'&&<><label>Tipo de unidade<select value={kind} disabled={!!unit} onChange={e=>{setKind(e.target.value as Unit['kind']);setParent('');}}><option value="center">Centro acadêmico</option><option value="department">Departamento</option><option value="sector">Setor</option></select></label>
      {kind!=='center'&&<label>Unidade superior<select required value={parent} disabled={!!unit} onChange={e=>setParent(e.target.value)}><option value="">Selecione</option>{refs.units.filter(u=>u.campus_id===campus&&u.kind===parentKind).map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select></label>}</>}
    {tab==='categories'&&<><label>Categoria principal<select disabled={!!category} value={parent} onChange={e=>setParent(e.target.value)}><option value="">Nenhuma (categoria principal)</option>{refs.categories.filter(c=>!c.parent_id&&c.id!==item?.id).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Prazo em horas corridas<input type="number" name="sla" min={1} max={8760} defaultValue={category?.sla_hours??''}/></label>
      <fieldset className="question-fields"><legend>Perguntas do formulário</legend>{questions.map((q,i)=><div key={i} className="question-edit"><label>Pergunta<input value={q.label} onChange={e=>setQuestions(v=>v.map((item,j)=>j===i?{...item,label:e.target.value}:item))} required maxLength={120}/></label>
        <label className="checkbox"><input type="checkbox" checked={q.required} onChange={e=>setQuestions(v=>v.map((item,j)=>j===i?{...item,required:e.target.checked}:item))}/> Obrigatória</label><button type="button" className="text-link" onClick={()=>setQuestions(v=>v.filter((_,j)=>j!==i))}>Remover</button></div>)}
        {questions.length<20&&<button type="button" className="button secondary compact" onClick={()=>setQuestions(v=>[...v,{id:'q_'+crypto.randomUUID().replaceAll('-','').slice(0,18),label:'',required:false}])}><Plus size={15}/> Adicionar pergunta</button>}</fieldset></>}
    <label className="checkbox"><input type="checkbox" name="active" defaultChecked={item?.active??true}/> Acesso ou cadastro ativo</label>
    <div className="form-actions"><button type="button" className="button secondary" onClick={close}>Cancelar</button><button className="button primary" disabled={busy}><Save size={17}/> Salvar</button></div>
  </form></Panel>;
}

interface AuditRow {id:string;action:string;actor:string;entity_id:string;correlation_id:string;created_at:string;previous:unknown;next:unknown}
export function Audit() {
  const [page,setPage]=useState(1);
  const rows=useResource<AuditRow[]>('/admin/audit?page='+page);
  return <><Heading title="Auditoria" description="Consulte as operações administrativas da sua universidade."/><Panel title="Eventos de auditoria" action={<ShieldCheck size={22} className="ink-blue"/>}>
    {rows.error&&<Alert>{rows.error}</Alert>}{rows.loading?<Skeleton/>:rows.data?.length?<div className="audit-list">{rows.data.map(r=><details key={r.id}><summary><strong>{r.action}</strong><span>{r.actor}</span><small>{formatDate(r.created_at)}</small><ChevronDown size={17}/></summary><dl className="facts detail-body"><div><dt>Entidade</dt><dd>{r.entity_id}</dd></div><div><dt>Correlação</dt><dd>{r.correlation_id}</dd></div><div className="span-two"><dt>Alterações</dt><dd><pre>{JSON.stringify({anterior:r.previous,atual:r.next},null,2)}</pre></dd></div></dl></details>)}</div>:<Empty title="Nenhum evento nesta página"/>}
    {(page>1||(rows.data?.length??0)>=200)&&<div className="pager"><button className="button secondary" disabled={page===1} onClick={()=>setPage(p=>p-1)}>Anterior</button><button className="button secondary" disabled={(rows.data?.length??0)<200} onClick={()=>setPage(p=>p+1)}>Próxima</button></div>}
  </Panel></>;
}
