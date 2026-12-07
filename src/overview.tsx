import { lazy,Suspense,useCallback,useEffect,useState } from 'react';
import { Link,useSearchParams } from 'react-router-dom';
import { Activity,BarChart3,CalendarDays,CheckCircle2,CircleDot,ClipboardList,Clock3,Download,Layers,MapPin,Plus,SlidersHorizontal,Star,TimerReset,TriangleAlert,Search,LayoutGrid,List,FileText } from 'lucide-react';
import { admin, kinds, labels, priorities, statuses,type DashboardData,type DemandRow,type ReferenceData,type SessionUser } from './domain';
import { dateRange } from './calendar';
import { Alert,DemandTable,Empty,Heading,Panel,Pager,QuickHelp,Skeleton,downloadReport,elapsed,errorText,numeric,query,useResource } from './ui';

const palette = [1,2,3,4,5,6].map(n=>'var(--chart-'+n+')');

function Filters({user,values,set,reference,search,period=false}:{user:SessionUser;values:URLSearchParams;set:(key:string,value:string)=>void;reference:ReferenceData|null;search?:{text:string;update:(value:string)=>void};period?:boolean}) {
  const staff=admin(user.role);
  const [extra,setExtra]=useState(false);
  function select(label:string,key:string,choices:{id:string;name:string}[],placeholder='Todos') {
    return <label key={key}>{label}<select value={values.get(key)??''} onChange={e=>set(key,e.target.value)}>
      <option value="">{placeholder}</option>{choices.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>;
  }
  const matches = (preset:'month'|'semester') => {
    const range = dateRange(preset);
    return range.from===values.get('from') && range.to===values.get('to');
  };
  const periodValue = matches('month')?'month':matches('semester')?'semester':
    values.has('from')||values.has('to')?'custom':'all';
  const campus=values.get('campus');
  const category=values.get('category');
  const unitList=reference?.units.filter(u=>!campus||u.campus_id===campus)??[];
  return <div className="filter-panel">
    <div className="filters">
      {search && <label className="filter-search">Busca<div className="input-icon"><Search size={17}/><input placeholder="Assunto ou protocolo" value={search.text} maxLength={120} onChange={e=>search.update(e.target.value)}/></div></label>}
      {period && <label>Período<select value={periodValue} onChange={e=>set('period',e.target.value)}>
        <option value="month">Últimos 30 dias</option><option value="semester">Últimos seis meses</option>
        <option value="all">Todo o histórico</option><option value="custom" disabled>Datas personalizadas</option>
      </select></label>}
      {staff && select('Campus','campus',reference?.campuses??[],'Todos os campi')}
      {select('Status','status',statuses.filter(s=>staff?s!=='draft':true).map(id=>({id,name:labels.status[id]})))}
      {select('Categoria','category',reference?.categories.filter(c=>!c.parent_id)??[],'Todas as categorias')}
      <label>De<input type="date" value={values.get('from')??''} onChange={e=>set('from',e.target.value)}/></label>
      <label>Até<input type="date" value={values.get('to')??''} onChange={e=>set('to',e.target.value)}/></label>
    </div>
    <div className="filter-tags">
      {staff && <button type="button" className="button secondary compact filters-more" aria-expanded={extra} aria-controls={extra?'advanced-filters':undefined} onClick={()=>setExtra(!extra)}><SlidersHorizontal size={17}/> {extra?'Ocultar filtros':'Mais filtros'}</button>}
      {values.get('overdue') && <button className="pill" onClick={()=>set('overdue','')}>Em atraso ×</button>}
      {[['unit','Unidade'],['subcategory','Subcategoria'],['kind','Tipo'],['role','Perfil'],['priority','Prioridade'],['assignee','Responsável']].map(([key,label])=>values.has(key)&&<button className="pill" key={key} onClick={()=>set(key,'')}>{label} ×</button>)}
      {[...values.keys()].some(key=>key!=='page'&&key!=='period') && <button className="text-link" type="button" onClick={()=>{search?.update('');set('','');}}>Limpar filtros</button>}
    </div>
    {staff && extra && <div className="filters more-filters" id="advanced-filters">
      {select('Unidade','unit',unitList)}
      {select('Subcategoria','subcategory',reference?.categories.filter(c=>c.parent_id&&(!category||c.parent_id===category))??[])}
      {select('Tipo','kind',kinds.map(id=>({id,name:labels.kind[id]})))}
      {select('Perfil','role',(['student','teacher'] as const).map(id=>({id,name:labels.role[id]})))}
      {select('Prioridade','priority',priorities.map(id=>({id,name:labels.priority[id]})))}
      {select('Responsável','assignee',reference?.staff.filter(a=>!campus||!a.campus_id||a.campus_id===campus)??[])}
    </div>}
  </div>;
}

function useFilters(withPeriod=false, initialPeriod:'month'|'semester'='month') {
  const [parameters,setParameters]=useSearchParams();
  const values=new URLSearchParams(parameters);
  if (withPeriod && !parameters.size) Object.entries(dateRange(initialPeriod)).forEach(([k,v])=>values.set(k,v));
  const serialized=values.toString();
  const set=useCallback((key:string,value:string)=>{
    if (!key) { setParameters(withPeriod?{period:'all'}:{},{replace:true});return; }
    const next=new URLSearchParams(serialized);
    if (key!=='page') next.delete('page');
    if (key==='campus') { next.delete('unit');next.delete('assignee'); }
    if (key==='category') next.delete('subcategory');
    if (key==='period') {
      next.delete('from');
      next.delete('to');
      if (value==='month' || value==='semester') {
        Object.entries(dateRange(value)).forEach(([name,date])=>next.set(name,date));
        next.delete('period');
      } else next.set('period','all');
      setParameters(next,{replace:true});
      return;
    }
    if (value) next.set(key,value);else next.delete(key);
    if (withPeriod && !next.size) next.set('period','all');
    setParameters(next,{replace:true});
  },[serialized,setParameters,withPeriod]);
  return { values,set };
}

function Stats({data,staff,toList}:{data:DashboardData;staff:boolean;toList:(key:string,value:string)=>string}) {
  const items=staff?[
    {label:'Demandas totais',value:data.total,icon:Layers,color:'blue',url:toList('','')},
    {label:'Demandas abertas',value:data.open,icon:CircleDot,color:'sky',url:undefined},
    {label:'Em atraso',value:data.overdue,icon:TriangleAlert,color:'red',url:toList('overdue','1')},
    {label:'Concluídas',value:data.completed,icon:CheckCircle2,color:'mint',url:toList('status','done')},
    {label:'Tempo de resolução',value:elapsed(data.mean_resolution_hours),icon:TimerReset,color:'violet',url:undefined},
    {label:'Satisfação',value:data.satisfaction===null?'—':numeric(data.satisfaction)+' / 5',icon:Star,color:'amber',url:undefined},
  ]:[
    {label:'Demandas abertas',value:data.open,icon:ClipboardList,color:'blue',url:undefined},
    {label:'Em atendimento',value:data.in_progress,icon:Activity,color:'violet',url:toList('status','handling')},
    {label:'Concluídas',value:data.completed,icon:CheckCircle2,color:'mint',url:toList('status','done')},
    {label:'Primeiro retorno médio',value:elapsed(data.mean_response_hours),icon:Clock3,color:'sky',url:undefined},
  ];
  return <div className={'stats '+(staff?'staff-stats':'')}>{items.map(({label,value,icon:Icon,color,url})=>{
    const content=<><span className={'soft-icon '+color}><Icon size={21}/></span><span>{label}</span><strong>{value}</strong></>;
    return url?<Link key={label} className="stat" to={url}>{content}</Link>:<div className="stat" key={label}>{content}</div>;
  })}</div>;
}

const Trend=lazy(async()=>({default:(await import('./charts')).Trend}));
const Distribution=lazy(async()=>({default:(await import('./charts')).Distribution}));

export function Dashboard({user,report=false}:{user:SessionUser;report?:boolean}) {
  const staff=admin(user.role);
  const {values,set}=useFilters(staff,user.institution==='uepb-apresentacao-demo'?'semester':'month');
  const search=query(values);
  const reference=useResource<ReferenceData>(staff?'/reference':null);
  const result=useResource<DashboardData>('/dashboard'+search);
  const recent=useResource<DemandRow[]>(staff?null:'/demands/recent');
  const newLabel=user.role==='teacher'?'Nova solicitação':'Nova demanda';
  const toList=(key:string,value:string)=>{const next=new URLSearchParams(values);if(key)next.set(key,value);return '/demandas'+query(next);};
  const data=result.data;
  const [exportError,setExportError]=useState('');
  const [exporting,setExporting]=useState(false);
  async function exportFile(format:string) {
    setExportError('');setExporting(true);
    try {await downloadReport('/reports/'+format+search,'univoz-demandas.'+format);}
    catch(error) {setExportError(errorText(error));}
    finally {setExporting(false);}
  }
  const exports=staff&&<details className="export"><summary className="button secondary"><Download size={17}/> Exportar relatório</summary><div>{['csv','xlsx','pdf'].map(format=><button key={format} disabled={exporting} onClick={()=>void exportFile(format)}><FileText size={16}/> {format.toUpperCase()}</button>)}</div></details>;
  return <>{staff?<Heading title={report?'Relatórios institucionais':'Visão geral'} description={report?'Compare a distribuição e os indicadores de atendimento.':'Acompanhe os atendimentos e os prazos da sua instituição.'}>{exports}</Heading>:<div className="hero">
    <div className="hero-copy"><span className="hero-tag"><MapPin size={15}/>{user.campus}</span><h1>Olá, {user.name.split(' ')[0]}!</h1><p>{user.role==='teacher'?'Registre solicitações relacionadas às suas atividades e consulte as respostas da equipe.':'Registre uma demanda ou consulte seus protocolos.'}</p><Link className="button hero-button" to="/nova"><Plus size={18}/>{newLabel}</Link></div>
  </div>}
  {staff&&<Filters user={user} values={values} set={set} reference={reference.data} period/>}
  {(result.error||exportError)&&<Alert>{result.error||exportError}</Alert>}{result.loading&&<Skeleton tall/>}
  {data&&<><Stats data={data} staff={staff} toList={toList}/>
    {staff&&<><div className="dashboard-grid"><Suspense fallback={<Skeleton tall/>}><Trend data={data}/><Distribution data={data} selected={values.get('category')} drill={id=>set('category',values.get('category')===id?'':id)}/></Suspense></div>
    <div className="dashboard-grid lower"><Panel title={report?'Comparação por campus':'Indicadores de atendimento'}><div className="metric-lines">
      {report?data.campuses.length?data.campuses.map(c=><button className="metric-line" key={c.id} onClick={()=>set('campus',c.id)}><span>{c.name}</span><strong>{c.total}</strong></button>):<Empty/>:[
        ['Taxa de resolução',data.resolution_rate===null?'—':numeric(data.resolution_rate)+'%'],
        ['Atendimentos dentro do prazo',data.sla_rate===null?'—':numeric(data.sla_rate)+'%'],
        ['Primeira resposta média',elapsed(data.mean_response_hours)],['Mediana de resolução',elapsed(data.median_resolution_hours)],
        ['Taxa de reabertura',data.reopen_rate===null?'—':numeric(data.reopen_rate)+'%'],['Avaliações recebidas',data.satisfaction_count],
      ].map(([label,value])=><div className="metric-line" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div></Panel>
      <Panel title={report?'Distribuição por perfil':'Volume por campus'} action={<BarChart3 className="ink-blue" size={21}/>}><div className="metric-lines">
        {(report?data.roles:data.campuses).map((c,i)=><button className="metric-line" key={c.id} onClick={()=>set(report?'role':'campus',c.id)}>
          <span><i className="marker" style={{background:palette[i%palette.length]}}/>{report?labels.role[c.id as keyof typeof labels.role]:c.name}</span><strong>{c.total}</strong></button>)}
        {!(report?data.roles:data.campuses).length&&<Empty/>}</div></Panel></div></>}
  </>}
  <div className={staff?'recent-block':'dashboard-grid student-grid'}><Panel title={staff?'Fila recente':'Demandas recentes'} subtitle={staff?'Demandas ordenadas pela última atualização':'Consulte o status das suas últimas demandas'} action={<Link className="text-link" to={toList('','')}>Ver todas</Link>}>
    {recent.error&&<Alert>{recent.error}</Alert>}{(recent.loading||staff&&result.loading)?<Skeleton/>:<DemandTable rows={(staff?data?.recent:recent.data)??[]} staff={staff}/>}
  </Panel>{!staff&&<QuickHelp/>}</div>
  </>;
}

export function DemandList({user}:{user:SessionUser}) {
  const staff=admin(user.role);
  const {values,set}=useFilters();
  const [board,setBoard]=useState(false);
  const appliedSearch=values.get('q')??'';
  const [search,setSearch]=useState(appliedSearch);
  useEffect(()=>{setSearch(appliedSearch);},[appliedSearch]);
  const searchPending=search!==appliedSearch;
  useEffect(()=>{
    if (!searchPending) return;
    const timer=window.setTimeout(()=>set('q',search),320);
    return ()=>window.clearTimeout(timer);
  },[search,searchPending,set]);
  const reference=useResource<ReferenceData>('/reference');
  const result=useResource<{rows:DemandRow[];total:number;page:number;pageSize:number}>(searchPending?null:'/demands'+query(values));
  const loading=searchPending||result.loading;
  const rows=result.data?.rows??[];
  return <><Heading title={staff?'Gestão de demandas':user.role==='teacher'?'Minhas solicitações':'Minhas demandas'} description={staff?'Consulte, filtre e encaminhe as manifestações da comunidade.':'Acompanhe protocolos, conversas e atualizações do atendimento.'}>
    {!staff?<Link className="button primary" to="/nova"><Plus size={18}/>{user.role==='teacher'?'Nova solicitação':'Nova demanda'}</Link>:<div className="segmented"><button onClick={()=>setBoard(false)} aria-pressed={!board}><List size={17}/> Lista</button><button onClick={()=>setBoard(true)} aria-pressed={board}><LayoutGrid size={17}/> Quadro</button></div>}
  </Heading>
  <Filters user={user} values={values} set={set} reference={reference.data} search={{text:search,update:setSearch}}/>
  <div className="list-tools"><span>{result.data?result.data.total+' demandas':loading?'Buscando demandas…':'Resultados da consulta'}</span><label><CalendarDays size={16}/><select aria-label="Ordenar demandas" value={values.get('sort')??'recent'} onChange={e=>set('sort',e.target.value)}><option value="recent">Últimas atualizações</option><option value="oldest">Mais antigas primeiro</option><option value="deadline">Prazo mais próximo</option></select></label></div>
  {result.error&&<Alert>{result.error}</Alert>}
  {loading?<Skeleton tall/>:result.data&&<Panel className="list-panel">
    {board&&rows.length?<div className="kanban">{statuses.filter(s=>rows.some(r=>r.status===s)).map(s=><section key={s}><h2>{labels.status[s]}</h2>{rows.filter(r=>r.status===s).map(r=><Link key={r.id} to={'/demandas/'+r.id}><small>{r.protocol}</small><strong>{r.subject}</strong><span>{r.campus}</span></Link>)}</section>)}</div>:<DemandTable rows={rows} staff={staff}/>}
    <Pager page={result.data.page} size={result.data.pageSize} total={result.data.total} onChange={page=>set('page',String(page))}/>
  </Panel>}
  </>;
}
