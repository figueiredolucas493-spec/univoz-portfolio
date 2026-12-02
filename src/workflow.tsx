import { useRef,useState,type FormEvent } from 'react';
import { Link,useParams } from 'react-router-dom';
import { ChevronLeft,Check,CheckCircle2,ClipboardList,Clock3,MapPin,MessageCircle,Paperclip,Printer,Save,Send,Shield,Star,UploadCloud,X } from 'lucide-react';
import { admin, isTerminal, kinds, labels, priorities, submittedSchema, transitions,
  type DemandDetail,type DemandForm,type Priority,type ReferenceData,type SessionUser,type Status } from './domain';
import { Alert,Empty,Heading,Panel,QuickHelp,Skeleton,StatusBadge,api,errorText,formatDate,useResource } from './ui';

function fileBase64(file:File) {
  return new Promise<string>((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result).split(',')[1]);
    reader.onerror=()=>reject(new Error('Não foi possível ler o arquivo.'));
    reader.readAsDataURL(file);
  });
}
const blank=(user:SessionUser):DemandForm=>({kind:user.role==='teacher'?'request':'complaint',campus_id:user.campus_id??'',unit_id:null,category_id:null,subcategory_id:null,subject:'',description:'',location:'',answers:{}});
const jumpToHeading=()=>{window.scrollTo({top:0,behavior:'instant'});document.querySelector<HTMLElement>('.page-heading h1')?.focus();};

export function NewDemand({user}:{user:SessionUser}) {
  const {id}=useParams();
  const saved=useResource<DemandDetail>(id?'/demands/'+id:null);
  const references=useResource<ReferenceData>('/reference');
  if (saved.loading||references.loading) return <Skeleton tall/>;
  if (saved.error||references.error) return <Alert>{saved.error||references.error}</Alert>;
  if (saved.data&&saved.data.status!=='draft') return <Empty title="Demanda já registrada"><Link className="text-link" to={'/demandas/'+id}>Acompanhar demanda</Link></Empty>;
  return references.data&&<Wizard key={id??'new'} user={user} references={references.data} initial={saved.data}/>;
}
function Wizard({user,references,initial}:{user:SessionUser;references:ReferenceData;initial:DemandDetail|null}) {
  const [form,setForm]=useState<DemandForm>(initial?{kind:initial.kind,campus_id:initial.campus_id,unit_id:initial.unit_id,category_id:initial.category_id,subcategory_id:initial.subcategory_id,subject:initial.subject,description:initial.description,location:initial.location,answers:initial.answers}:blank(user));
  const [record,setRecord]=useState<{id:string;version:number}|null>(initial);
  const [files,setFiles]=useState<File[]>([]);
  const [existing,setExisting]=useState(initial?.attachments.map(a=>a.name)??[]);
  const [step,setStep]=useState(1);const [busy,setBusy]=useState(false);
  const [complete,setComplete]=useState<{id:string;protocol:string}|null>(null);
  const [issue,setIssue]=useState('');const [notice,setNotice]=useState('');
  const idempotency=useRef<{ signature:string;key:string }|null>(null);
  const category=references.categories.find(c=>c.id===form.category_id);
  const sub=references.categories.find(c=>c.id===form.subcategory_id);
  const questions=[...new Map([...(category?.questions??[]),...(sub?.questions??[])].map(q=>[q.id,q])).values()];
  const teacher=user.role==='teacher';
  const title=teacher?'Nova solicitação':'Nova demanda';
  function set<K extends keyof DemandForm>(key:K,value:DemandForm[K]) { setForm(f=>({...f,[key]:value})); }
  function add(picked:File[]) {
    setIssue('');
    if (files.length+existing.length+picked.length>3 || picked.some(f=>f.size>3145728||!/^(image\/(jpeg|png)|application\/pdf)$/.test(f.type))) {
      setIssue('Selecione até três arquivos JPG, PNG ou PDF de até 3 MB cada.');return;
    }
    setFiles(v=>[...v,...picked]);
  }
  async function persist(current:typeof record,submit:boolean) {
    const signature=JSON.stringify({form,submit,version:current?.version,id:current?.id});
    if (idempotency.current?.signature!==signature) idempotency.current={signature,key:crypto.randomUUID()};
    const saved=await api<{id:string;version:number;protocol:string|null}>(current?'/demands/'+current.id:'/demands',{
      method:current?'PATCH':'POST',data:{form,submit,version:current?.version,key:idempotency.current.key},
    });
    idempotency.current=null;
    return saved;
  }
  async function save(submit:boolean) {
    setIssue('');setNotice('');setBusy(true);
    try {
      let current=record;
      if (files.length) {
        current=await persist(current,false);setRecord(current);
        for (const file of files) {
          await api('/demands/'+current.id+'/attachments',{method:'POST',data:{name:file.name,mime:file.type,base64:await fileBase64(file)}});
          setFiles(items=>items.filter(item=>item!==file));setExisting(items=>[...items,file.name]);
        }
        if (!submit) {setNotice('Rascunho salvo. Você pode retomá-lo na lista de demandas.');return;}
      }
      const saved=await persist(current,submit);setRecord(saved);
      if (submit&&saved.protocol) {setComplete({id:saved.id,protocol:saved.protocol});setStep(3);jumpToHeading();}
      else setNotice('Rascunho salvo. Você pode retomá-lo na lista de demandas.');
    } catch(e) {setIssue(errorText(e));}
    finally {setBusy(false);}
  }
  function review(e:FormEvent) {
    e.preventDefault();setIssue('');setNotice('');
    if (!submittedSchema.safeParse(form).success) {setIssue('Selecione uma categoria e escreva um assunto e uma descrição completos.');return;}
    if (questions.some(q=>q.required&&!form.answers[q.id]?.trim())) {setIssue('Preencha as perguntas obrigatórias da categoria.');return;}
    setStep(2);jumpToHeading();
  }
  return <>
    <Link className="back-link" to="/demandas"><ChevronLeft size={16}/> Voltar às demandas</Link>
    <Heading title={title} description={teacher?'Registre uma solicitação ligada às suas atividades acadêmicas.':'Registre uma reclamação, solicitação, sugestão ou elogio.'}/>
    <div className="steps" aria-label="Etapas do registro">{['Dados da demanda','Revisão','Protocolo'].map((label,i)=><div key={label} aria-current={step===i+1?'step':undefined} className={step>=i+1?'reached':''}><span>{step>i+1?<Check size={16}/>:i+1}</span>{label}</div>)}</div>
    {issue&&<Alert>{issue}</Alert>}{notice&&<Alert good>{notice}</Alert>}
    {step===3&&complete?<Panel><div className="confirmation"><span className="soft-icon mint"><CheckCircle2 size={33}/></span><h2>Demanda registrada</h2><p>O atendimento pode ser acompanhado pelo protocolo abaixo.</p><div className="protocol"><small>Seu protocolo</small><strong>{complete.protocol}</strong></div><Link className="button primary" to={'/demandas/'+complete.id}>Acompanhar demanda</Link><Link className="text-link" to="/demandas">Ver minhas demandas</Link></div></Panel>:
    <div className="form-layout">
      <Panel title={step===1?'Dados da demanda':'Revise antes de enviar'} subtitle={step===1?'Campos com * são obrigatórios.':'Confira o conteúdo que será entregue à equipe.'}>
      {step===1?<form onSubmit={review} className="workflow-form">
        <div className="form-grid">
          <label>Tipo de manifestação *<select value={form.kind} onChange={e=>set('kind',e.target.value as DemandForm['kind'])}>{kinds.map(k=><option value={k} key={k}>{labels.kind[k]}</option>)}</select></label>
          <label>Campus *<select required value={form.campus_id} onChange={e=>setForm(f=>({...f,campus_id:e.target.value,unit_id:null}))}><option value="">Selecione</option>{references.campuses.filter(c=>c.active||c.id===form.campus_id).map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
          <label>Categoria *<select required value={form.category_id??''} onChange={e=>setForm(f=>({...f,category_id:e.target.value||null,subcategory_id:null,answers:{}}))}><option value="">Selecione a categoria</option>{references.categories.filter(c=>!c.parent_id&&(c.active||c.id===form.category_id)).map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
          <label>Subcategoria<select value={form.subcategory_id??''} onChange={e=>setForm(f=>({...f,subcategory_id:e.target.value||null,answers:Object.fromEntries(Object.entries(f.answers).filter(([key])=>category?.questions.some(q=>q.id===key)))}))}><option value="">Selecione, se aplicável</option>{references.categories.filter(c=>c.parent_id&&c.parent_id===form.category_id&&c.active).map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
          <label>Local<input maxLength={160} placeholder="Ex.: Biblioteca, bloco ou sala" value={form.location} onChange={e=>set('location',e.target.value)}/></label>
          <label>{teacher?'Departamento, laboratório ou setor':'Unidade ou setor'}<select value={form.unit_id??''} onChange={e=>set('unit_id',e.target.value||null)}><option value="">Selecione, se aplicável</option>{references.units.filter(u=>u.campus_id===form.campus_id&&u.active).map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
          <label className="span-two">Assunto *<input required minLength={4} maxLength={120} placeholder="Informe um título breve e objetivo" value={form.subject} onChange={e=>set('subject',e.target.value)}/></label>
          <label className="span-two">Descrição detalhada *<textarea required minLength={12} maxLength={2000} rows={5} placeholder="Conte o que aconteceu, quando e onde." value={form.description} onChange={e=>set('description',e.target.value)}/><small className="field-note">{form.description.length} / 2.000 caracteres</small></label>
          {questions.map(q=><label key={q.id} className="span-two">{q.label}{q.required?' *':''}{q.options?<select required={q.required} value={form.answers[q.id]??''} onChange={e=>set('answers',{...form.answers,[q.id]:e.target.value})}><option value="">Selecione</option>{q.options.map(o=><option key={o}>{o}</option>)}</select>:<input required={q.required} maxLength={500} value={form.answers[q.id]??''} onChange={e=>set('answers',{...form.answers,[q.id]:e.target.value})}/>}</label>)}
        </div>
        <div className="upload-block"><strong>Anexos <small>(opcional)</small></strong><label className="dropzone" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();add(Array.from(e.dataTransfer.files));}}>
          <UploadCloud size={28}/><span>Arraste arquivos ou <b>clique para anexar</b></span><small>JPG, PNG ou PDF · até 3 MB por arquivo</small><input aria-label="Anexar arquivos" className="sr-only" type="file" accept="image/png,image/jpeg,application/pdf" multiple onChange={e=>{add(Array.from(e.target.files??[]));e.target.value='';}}/>
        </label>{(existing.length>0||files.length>0)&&<ul className="file-list">{existing.map((f,i)=><li key={f+i}><Paperclip size={16}/>{f}<span>Salvo</span></li>)}{files.map((f,i)=><li key={f.name+i}><Paperclip size={16}/>{f.name}<button type="button" className="icon-button" aria-label={'Remover '+f.name} onClick={()=>setFiles(list=>list.filter((_,j)=>i!==j))}><X size={16}/></button></li>)}</ul>}</div>
        <div className="info-strip"><Shield size={19}/><span>O registro fica vinculado à sua conta e à equipe autorizada do campus.</span></div>
        <div className="form-actions"><button className="button secondary" type="button" disabled={busy} onClick={()=>void save(false)}><Save size={17}/> Salvar rascunho</button><button className="button primary" disabled={busy}>Revisar demanda</button></div>
      </form>:<div className="workflow-form"><dl className="facts">
        <div><dt>Tipo</dt><dd>{labels.kind[form.kind]}</dd></div><div><dt>Campus</dt><dd>{references.campuses.find(c=>c.id===form.campus_id)?.name}</dd></div>
        <div><dt>Categoria</dt><dd>{category?.name}{sub?' · '+sub.name:''}</dd></div><div><dt>Local</dt><dd>{form.location||'—'}</dd></div>
        <div className="span-two"><dt>Assunto</dt><dd>{form.subject}</dd></div><div className="span-two"><dt>Descrição</dt><dd className="prose">{form.description}</dd></div>
        {questions.filter(q=>form.answers[q.id]).map(q=><div className="span-two" key={q.id}><dt>{q.label}</dt><dd>{form.answers[q.id]}</dd></div>)}
        {(existing.length+files.length)>0&&<div className="span-two"><dt>Anexos</dt><dd>{[...existing,...files.map(f=>f.name)].join(', ')}</dd></div>}
      </dl><div className="form-actions"><button className="button secondary" disabled={busy} onClick={()=>{setStep(1);jumpToHeading();}}>Editar dados</button><button disabled={busy} className="button primary" onClick={()=>void save(true)}><Send size={17}/>{busy?'Enviando…':'Enviar demanda'}</button></div></div>}
      </Panel><QuickHelp/>
    </div>}
  </>;
}

export function DemandView({user}:{user:SessionUser}) {
  const {id}=useParams();
  const [revision,setRevision]=useState(0);
  const resource=useResource<DemandDetail>('/demands/'+id,revision);
  const reference=useResource<ReferenceData>('/reference');
  if (resource.loading) return <Skeleton tall/>;
  if (!resource.data) return <><Link className="back-link" to="/demandas"><ChevronLeft size={16}/> Voltar às demandas</Link><Alert>{resource.error||'Demanda não encontrada.'}</Alert></>;
  const d=resource.data;
  if (d.status==='draft') return <Empty title="Esta demanda é um rascunho"><Link className="button primary" to={'/nova/'+id}>Continuar rascunho</Link></Empty>;
  const staff=admin(user.role);
  const refresh=()=>setRevision(v=>v+1);
  return <>
    <Link className="back-link" to="/demandas"><ChevronLeft size={16}/> Voltar às demandas</Link>
    <Heading title="Detalhes da demanda" description={'Protocolo '+d.protocol}><button className="button secondary no-print" onClick={()=>window.print()}><Printer size={17}/> Imprimir comprovante</button></Heading>
    <div className="detail-summary"><span className="soft-icon blue"><ClipboardList size={25}/></span><div><span>{d.protocol}</span><h2>{d.subject}</h2></div><StatusBadge status={d.status}/>{d.overdue&&<span className="badge status-cancelled">Em atraso</span>}</div>
    <div className="detail-layout">
      <div className="detail-column">
        <Panel title="Informações da demanda"><div className="detail-body"><p className="prose">{d.description}</p>
          <dl className="facts compact-facts"><div><dt><MapPin size={15}/> Campus</dt><dd>{d.campus}</dd></div><div><dt>Categoria</dt><dd>{d.category||'—'}{d.subcategory?' · '+d.subcategory:''}</dd></div>
          <div><dt>Local</dt><dd>{d.location||'—'}</dd></div><div><dt>Tipo</dt><dd>{labels.kind[d.kind]}</dd></div>
          {d.unit&&<div><dt>Unidade</dt><dd>{d.unit}</dd></div>}<div><dt>Registro</dt><dd>{formatDate(d.registered_at)}</dd></div>
          {staff&&<><div><dt>Solicitante</dt><dd>{d.requester} · {labels.role[d.requester_role]}</dd></div><div><dt>Prazo</dt><dd>{formatDate(d.deadline)}</dd></div></>}
          </dl>
          {Object.keys(d.answers).length>0&&<dl className="facts answers">{Object.entries(d.answers).map(([key,value])=><div key={key}><dt>{reference.data?.categories.flatMap(c=>c.questions).find(q=>q.id===key)?.label??key}</dt><dd>{value}</dd></div>)}</dl>}
          {d.attachments.length>0&&<><h3>Anexos</h3><ul className="file-list">{d.attachments.map(f=><li key={f.id}><Paperclip size={16}/><a className="text-link" href={'/api/demands/'+d.id+'/attachments/'+f.id}>{f.name}</a><span>{Math.ceil(f.size/1024)} KB</span></li>)}</ul></>}
        </div></Panel>
        <Conversation record={d} staff={staff} refresh={refresh}/>
      </div>
      <div className="detail-column">
        <Panel title="Andamento da demanda" action={<Clock3 size={21} className="ink-blue"/>}><ol className="timeline">{d.history.map((h,i)=><li key={h.id} className={i===d.history.length-1?'last':''}><span/><div><strong>{labels.status[h.to_status]}</strong><small>{formatDate(h.occurred_at)}</small>{h.reason&&<p>{h.reason}</p>}</div></li>)}</ol></Panel>
        {staff?<Treatment key={d.version} record={d} refs={reference.data} refresh={refresh}/>:d.status==='done'&&<Rating record={d} refresh={refresh}/>}
      </div>
    </div>
  </>;
}
function Conversation({record,staff,refresh}:{record:DemandDetail;staff:boolean;refresh:()=>void}) {
  const [internal,setInternal]=useState(false);const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');const [error,setError]=useState('');
  const messages=record.messages.filter(m=>m.internal===internal);
  async function send(e:FormEvent) {
    e.preventDefault();setError('');setBusy(true);
    try {await api('/demands/'+record.id+'/messages',{method:'POST',data:{message}});setMessage('');refresh();}
    catch(error) {setError(errorText(error));}
    finally {setBusy(false);}
  }
  return <Panel title="Conversas e atualizações" action={<MessageCircle className="ink-blue" size={21}/>}>
    {staff&&<div className="tabs compact-tabs"><button aria-pressed={!internal} onClick={()=>setInternal(false)}>Conversa</button><button aria-pressed={internal} onClick={()=>setInternal(true)}>Notas internas</button></div>}
    <div className="thread">{messages.length?messages.map(m=><article key={m.id} className={m.staff?'message staff-message':'message'}><header><strong>{m.author}</strong><small>{formatDate(m.created_at)}</small></header><p className="prose">{m.body}</p></article>):<Empty title={internal?'Nenhuma nota interna':'Sem mensagens ainda'}/>}
    {error&&<Alert>{error}</Alert>}
    {!internal&&!isTerminal(record.status)&&<form className="message-form" onSubmit={send}><label className="sr-only" htmlFor="message">Sua mensagem</label><textarea id="message" required rows={2} maxLength={3000} placeholder="Digite sua mensagem" value={message} onChange={e=>setMessage(e.target.value)}/><button className="button primary icon-only" disabled={busy} aria-label="Enviar mensagem"><Send size={18}/></button></form>}</div>
  </Panel>;
}
function Treatment({record,refs,refresh}:{record:DemandDetail;refs:ReferenceData|null;refresh:()=>void}) {
  const [status,setStatus]=useState<Status>(record.status);
  const [priority,setPriority]=useState<Priority>(record.priority);
  const [assignee,setAssignee]=useState(record.assignee_id??'');
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  async function apply(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();setBusy(true);setError('');
    const data=new FormData(e.currentTarget);
    try {await api('/demands/'+record.id+'/treatment',{method:'PATCH',data:{version:record.version,status,priority,assignee_id:assignee||null,reason:String(data.get('reason')??''),response:String(data.get('response')??''),note:String(data.get('note')??'')}});refresh();}
    catch(error) {setError(errorText(error));}
    finally {setBusy(false);}
  }
  return <Panel title="Atendimento" subtitle="Atualize a situação e registre o retorno."><form className="treatment-form" onSubmit={apply}>
    {error&&<Alert>{error}</Alert>}
    <label>Status<select value={status} onChange={e=>setStatus(e.target.value as Status)}>{[record.status,...transitions[record.status]].map(s=><option value={s} key={s}>{labels.status[s]}</option>)}</select></label>
    <label>Prioridade<select value={priority} onChange={e=>setPriority(e.target.value as Priority)}>{priorities.map(p=><option key={p} value={p}>{labels.priority[p]}</option>)}</select></label>
    <label>Responsável<select value={assignee} onChange={e=>setAssignee(e.target.value)}><option value="">Sem responsável</option>{refs?.staff.filter(a=>a.role==='central_admin'||a.campus_id===record.campus_id).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
    {status!==record.status&&['reopened','cancelled','forwarded'].includes(status)&&<label>Justificativa visível ao solicitante<input name="reason" required maxLength={500}/></label>}
    <label>Resposta ao solicitante<textarea name="response" rows={3} required={status==='done'&&record.status!=='done'} maxLength={3000} placeholder="Escreva o retorno do atendimento"/></label>
    <label>Nota interna<textarea name="note" rows={3} maxLength={3000} placeholder="Visível apenas à equipe autorizada"/></label>
    <button className="button primary" disabled={busy}><Check size={18}/> {busy?'Salvando…':'Salvar atualização'}</button>
  </form></Panel>;
}
function Rating({record,refresh}:{record:DemandDetail;refresh:()=>void}) {
  const [score,setScore]=useState(0);const [reopen,setReopen]=useState(false);
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();setBusy(true);setError('');
    const data=new FormData(e.currentTarget);
    try {
      if(reopen) await api('/demands/'+record.id+'/treatment',{method:'PATCH',data:{version:record.version,status:'reopened',reason:data.get('reason')}});
      else await api('/demands/'+record.id+'/rating',{method:'POST',data:{score,comment:data.get('comment')??''}});
      refresh();
    } catch(error) {setError(errorText(error));}
    finally {setBusy(false);}
  }
  return <Panel title={reopen?'Reabrir demanda':'Avalie o atendimento'} action={<Star className="ink-blue" size={20}/>}>
    <form className="treatment-form" onSubmit={submit}>
      {error&&<Alert>{error}</Alert>}
      {reopen?<><label>Motivo da reabertura<textarea required name="reason" maxLength={500} rows={3}/></label><button className="button primary" disabled={busy}>Reabrir demanda</button></>:record.rating?<div className="info-strip"><CheckCircle2 size={18}/> Você avaliou o atendimento com {record.rating.score} de 5.</div>:<>
        <fieldset className="rating"><legend>Nota de 1 a 5</legend>{[1,2,3,4,5].map(n=><label key={n} className={n<=score?'selected':''}><input type="radio" name="score" value={n} checked={n===score} onChange={()=>setScore(n)} required/><Star size={18}/>{n}</label>)}</fieldset>
        <label>Comentário (opcional)<textarea name="comment" maxLength={500} rows={2}/></label><button className="button primary" disabled={busy}>Enviar avaliação</button>
      </>}
      <button className="text-link" type="button" onClick={()=>{setError('');setReopen(!reopen);}}>{reopen?'Voltar para a avaliação':'Solicitar reabertura'}</button>
    </form>
  </Panel>;
}
