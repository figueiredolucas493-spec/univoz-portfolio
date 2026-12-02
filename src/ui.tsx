import { useEffect,useState,type ReactNode } from 'react';
import { AudioLines, CircleAlert, CircleHelp, Inbox, MessageSquare, Building2, LayoutList, ChevronRight, ChevronLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { labels,type DemandRow,type Status } from './domain';

export class ApiError extends Error {
  constructor(message: string,readonly status: number) { super(message); }
}
export async function api<T>(path: string,options: { method?: string; data?: unknown; signal?: AbortSignal } = {}) {
  let response: Response;
  try {
    response = await fetch('/api'+path,{
      method:options.method ?? 'GET',credentials:'same-origin',signal:options.signal,
      ...(options.data === undefined ? {} : { headers:{ 'content-type':'application/json' },body:JSON.stringify(options.data) }),
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiError('Não foi possível conectar. Verifique sua conexão e tente novamente.',0);
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    if (response.status===401 && path!=='/auth/login' && path!=='/auth/me') window.dispatchEvent(new Event('univoz-session-ended'));
    throw new ApiError(payload?.error ?? 'Não foi possível concluir a operação.',response.status);
  }
  return response.json() as Promise<T>;
}
export const errorText = (error: unknown) => error instanceof Error ? error.message : 'Não foi possível concluir a operação.';
export function useResource<T>(path: string | null, version = 0) {
  const [state,setState] = useState<{ key: string; data: T | null; error: string }>({ key:'',data:null,error:'' });
  const key = (path ?? '') + ':' + version;
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api<T>(path,{ signal:controller.signal }).then(data => setState({ key,data,error:'' })).catch(error => {
      if (!controller.signal.aborted) setState({ key,data:null,error:errorText(error) });
    });
    return () => controller.abort();
  },[path,key]);
  return state.key===key ? { ...state, loading:false } : { data:null,error:'',loading:!!path };
}
export function query(values: URLSearchParams | Record<string,string>) {
  const text = new URLSearchParams(values).toString();
  return text ? '?'+text : '';
}
export const formatDate = (value: string|null|undefined,short = false) => value ?
  new Intl.DateTimeFormat('pt-BR',{ timeZone:'America/Fortaleza',dateStyle:'short',...short?{}:{timeStyle:'short'} }).format(new Date(value)) : '—';
export const numeric = (value: number | null, digits=1) => value===null ? '—' :
  new Intl.NumberFormat('pt-BR',{ maximumFractionDigits:digits }).format(value);
export function elapsed(hours: number | null) {
  if (hours===null) return '—';
  return hours>=24 ? numeric(hours/24)+' dias' : numeric(hours)+' h';
}

const logo = Object.values(import.meta.glob<string>('./assets/univoz-horizontal.*', { query:'?url', import:'default', eager:true }))[0];
export function Brand() {
  if (logo) return <span className="brand-logo-wrap"><img className="brand-image" src={logo} alt="UniVoz · Gestão universitária"/></span>;
  return <span className="brand"><span className="brand-symbol" aria-hidden="true"><AudioLines size={24}/></span><span>Uni<span>Voz</span><small>GESTÃO UNIVERSITÁRIA</small></span></span>;
}
export function Alert({children,good = false}: { children: ReactNode; good?: boolean }) {
  return <div className={'feedback '+(good?'success':'')} role={good?'status':'alert'}><CircleAlert size={19}/><span>{children}</span></div>;
}
export function Skeleton({ tall=false }:{ tall?:boolean }) {
  return <div className={'skeleton '+(tall?'tall':'')} role="status" aria-label="Carregando"><span/><span/><span/></div>;
}
export function Empty({title='Nenhum registro encontrado',children}:{title?:string;children?:ReactNode}) {
  return <div className="empty"><span className="soft-icon"><Inbox size={23}/></span><strong>{title}</strong>{children && <p>{children}</p>}</div>;
}
export function StatusBadge({status}:{status:Status}) {
  return <span className={'badge status-'+status}>{labels.status[status]}</span>;
}
export function Heading({title,description,children}:{title:string;description?:string;children?:ReactNode}) {
  return <div className="page-heading"><div><h1 tabIndex={-1}>{title}</h1>{description && <p>{description}</p>}</div>{children && <div className="heading-actions">{children}</div>}</div>;
}
export function Panel({title,subtitle,action,children,className=''}:{title?:string;subtitle?:string;action?:ReactNode;children:ReactNode;className?:string}) {
  return <section className={'panel '+className}>{(title||action) && <header className="panel-header"><div>{title && <h2>{title}</h2>}{subtitle && <p>{subtitle}</p>}</div>{action}</header>}{children}</section>;
}
export function DemandTable({ rows,staff=false }:{rows:DemandRow[];staff?:boolean}) {
  if (!rows.length) return <Empty>Novas demandas aparecerão aqui.</Empty>;
  return <div className="table-wrap"><table className="data-table demands-table">
    <thead><tr><th>Demanda</th>{staff && <th>Campus</th>}<th>Categoria</th><th>Status</th><th>Atualização</th><th><span className="sr-only">Ações</span></th></tr></thead>
    <tbody>{rows.map(row => <tr key={row.id}><td><Link className="row-title" to={row.status==='draft'?'/nova/'+row.id:'/demandas/'+row.id}>{row.subject || 'Rascunho sem assunto'}</Link><small>{row.protocol || 'Rascunho'}</small></td>
    {staff && <td>{row.campus}</td>}<td>{row.category ?? '—'}</td><td><StatusBadge status={row.status}/></td><td className="nowrap">{formatDate(row.updated_at,true)}</td>
    <td><Link className="icon-button row-action" aria-label={'Abrir '+(row.protocol??row.subject??'rascunho')} to={row.status==='draft'?'/nova/'+row.id:'/demandas/'+row.id}><ChevronRight size={18}/></Link></td></tr>)}</tbody>
  </table></div>;
}
export function Pager({page,total,size,onChange}:{page:number;total:number;size:number;onChange:(page:number)=>void}) {
  const last=Math.max(1,Math.ceil(total/size));
  return <div className="pager"><span>{total ? `${(page-1)*size+1}–${Math.min(total,page*size)} de ${total}` : '0 resultados'}</span><div><button className="button secondary compact" disabled={page<=1} onClick={()=>onChange(page-1)}><ChevronLeft size={16}/> Anterior</button><button className="button secondary compact" disabled={page>=last} onClick={()=>onChange(page+1)}>Próxima <ChevronRight size={16}/></button></div></div>;
}
export function QuickHelp() {
  return <Panel title="Antes de registrar" className="help-panel" action={<CircleHelp size={22} className="ink-blue"/>}><div className="help-list">
    <div><span className="soft-icon"><MessageSquare size={18}/></span><span><strong>Descreva o que aconteceu</strong><small>Inclua datas e detalhes que ajudem a entender a situação.</small></span></div>
    <div><span className="soft-icon"><Building2 size={18}/></span><span><strong>Indique o local</strong><small>Informe o prédio, a sala ou o serviço envolvido.</small></span></div>
    <div><span className="soft-icon"><LayoutList size={18}/></span><span><strong>Acompanhe o protocolo</strong><small>Veja as respostas e atualizações em Minhas demandas.</small></span></div>
  </div></Panel>;
}

export async function downloadReport(path:string,filename:string) {
  const response=await fetch('/api'+path);
  if (!response.ok) {
    const problem=await response.json().catch(()=>null);
    if (response.status===401) window.dispatchEvent(new Event('univoz-session-ended'));
    throw new Error(problem?.error??'Não foi possível exportar o relatório.');
  }
  const url=URL.createObjectURL(await response.blob());
  const link=document.createElement('a');
  link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),30000);
}
