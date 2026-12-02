import { StrictMode,Suspense,lazy,useEffect,useState,type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter,Link,NavLink,Navigate,Route,Routes,useLocation,useNavigate } from 'react-router-dom';
import { Bell,Building2,ClipboardList,Headphones,LayoutGrid,LogOut,Menu,Megaphone,Search,Settings,ShieldCheck,UserRound,X,Plus,BarChart3,LockKeyhole,Eye,EyeOff,GraduationCap,Users,Landmark } from 'lucide-react';
import { admin, labels,type SessionUser,type Notification } from './domain';
import { Alert,api,ApiError,Brand,errorText,Skeleton,useResource } from './ui';
import './styles.css';
const Announcements=lazy(async()=>({default:(await import('./settings')).Announcements}));
const Help=lazy(async()=>({default:(await import('./settings')).Help}));
const Notifications=lazy(async()=>({default:(await import('./settings')).Notifications}));
const Organization=lazy(async()=>({default:(await import('./settings')).Organization}));
const Profile=lazy(async()=>({default:(await import('./settings')).Profile}));
const Audit=lazy(async()=>({default:(await import('./settings')).Audit}));
const DemandView=lazy(async()=>({default:(await import('./workflow')).DemandView}));
const NewDemand=lazy(async()=>({default:(await import('./workflow')).NewDemand}));
const Dashboard=lazy(async()=>({default:(await import('./overview')).Dashboard}));
const DemandList=lazy(async()=>({default:(await import('./overview')).DemandList}));

const demoRoles = [
  { label:'Estudante', id:'estudante', icon:GraduationCap },
  { label:'Docente', id:'docente', icon:Users },
  { label:'Admin local', id:'local', icon:Building2 },
  { label:'Admin central', id:'central', icon:ShieldCheck },
];
function Login({onLogin,expired}:{onLogin:()=>Promise<void>;expired:boolean}) {
  const config=useResource<{demo:boolean;recovery:boolean}>('/config');
  const location=useLocation();
  const navigate=useNavigate();
  const reset=location.pathname==='/redefinir-senha';
  const recover=location.pathname==='/recuperar-senha';
  const [show,setShow]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [success,setSuccess]=useState('');
  useEffect(()=>{ setError('');setSuccess(''); },[location.pathname]);

  async function enter(institution:string,identifier:string,password:string) {
    setBusy(true);setError('');
    try { await api('/auth/login',{method:'POST',data:{institution,identifier,password}});await onLogin();navigate('/',{replace:true}); }
    catch(e) { setError(errorText(e)); }
    finally { setBusy(false); }
  }
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data=new FormData(e.currentTarget);
    const institution=String(data.get('institution')??'');
    const identifier=String(data.get('identifier')??'');
    const password=String(data.get('password')??'');
    if (!recover && !reset) { await enter(institution,identifier,password);return; }
    setBusy(true);setError('');setSuccess('');
    try {
      if (reset) {
        const token=new URLSearchParams(location.hash.slice(1)).get('token');
        await api('/auth/reset',{method:'POST',data:{token,password}});
        setSuccess('Senha atualizada. Você já pode entrar com a nova senha.');
      } else {
        await api('/auth/recover',{method:'POST',data:{institution,identifier}});
        setSuccess('Se a conta estiver ativa, você receberá as instruções por e-mail.');
      }
    } catch(e) { setError(errorText(e)); }
    finally { setBusy(false); }
  }
  return <main className="login">
    <section className="login-story"><Brand/><div className="story-copy"><div className="story-pill"><Landmark size={16}/> Ouvidoria universitária</div>
      <h1>Sua voz transforma a universidade.</h1><p>Registre demandas e acompanhe cada etapa do atendimento em um só lugar.</p></div>
      <div className="story-footer"><span/> Escuta, acompanhamento e transparência</div>
    </section>
    <section className="login-side"><div className="mobile-brand"><Brand/></div><div className="login-card">
      <span className="soft-icon login-icon"><LockKeyhole size={23}/></span>
      <h2>{reset?'Redefinir senha':recover?'Recuperar senha':'Acesse sua conta'}</h2>
      <p>{reset?'Escolha uma nova senha para o seu acesso.':recover?'Informe os dados vinculados à sua conta.':'Entre com o seu vínculo institucional para acessar o UniVoz.'}</p>
      {error && <Alert>{error}</Alert>}{expired && !error && <Alert>Sua sessão expirou. Entre novamente para continuar.</Alert>}{success && <Alert good>{success}</Alert>}
      <form className="login-form" onSubmit={submit} key={location.pathname}>
        {!reset && <><label>Instituição<div className="input-icon"><Landmark size={18}/><input name="institution" required placeholder="Ex.: uepb" autoCapitalize="none" autoComplete="organization" pattern="[A-Za-z0-9-]+" maxLength={60}/></div></label>
        <label>Matrícula ou e-mail institucional<div className="input-icon"><UserRound size={18}/><input required name="identifier" placeholder="Digite sua matrícula ou e-mail" autoComplete="username" maxLength={200}/></div></label></>}
        {!recover && <label>{reset?'Nova senha':'Senha'}<div className="input-icon"><LockKeyhole size={18}/><input name="password" type={show?'text':'password'} placeholder={reset?'Use pelo menos 12 caracteres':'Digite sua senha'} required minLength={reset?12:1} maxLength={128} autoComplete={reset?'new-password':'current-password'}/><button type="button" className="icon-button" onClick={()=>setShow(!show)} aria-label={show?'Ocultar senha':'Mostrar senha'}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>}
        {config.data?.recovery && !recover && !reset && <Link className="forgot" to="/recuperar-senha">Esqueci minha senha</Link>}
        <button className="button primary login-submit" disabled={busy}>{busy?'Aguarde…':reset?'Redefinir senha':recover?'Enviar instruções':'Entrar'}</button>
        {(reset||recover) && <Link className="text-link" to="/login">Voltar para o acesso</Link>}
      </form>
      {!recover && !reset && config.data?.demo && <div className="demo-box"><div><strong>Explorar demonstração</strong><span>Ambiente de teste com dados sintéticos</span></div><div className="demo-roles">{demoRoles.map(({label,id,icon:Icon})=><button type="button" className="demo-role" disabled={busy} key={id} onClick={()=>void enter('uepb-demo',id+'@demo.univoz.test','UniVoz.Demo.2026')}><Icon size={15}/>{label}</button>)}</div></div>}
      {!recover && !reset && <p className="login-lock"><ShieldCheck size={15}/> O seu perfil é identificado após o login.</p>}
    </div><footer className="login-footer">UniVoz · Gestão universitária</footer></section>
  </main>;
}

function Shell({user,onLogout}:{user:SessionUser;onLogout:()=>Promise<void>}) {
  const location=useLocation();const navigate=useNavigate();
  const [menu,setMenu]=useState(false);const [search,setSearch]=useState('');
  const [exitError,setExitError]=useState('');const [notificationVersion,setNotificationVersion]=useState(0);
  const notifications=useResource<Notification[]>('/notifications',notificationVersion);
  const unread=notifications.data?.filter(n=>!n.read_at).length ?? 0;
  const staff=admin(user.role);
  const nav=[
    {to:'/',icon:LayoutGrid,text:staff?'Visão geral':'Início'},
    {to:'/demandas',icon:ClipboardList,text:staff?'Gestão de demandas':'Minhas demandas'},
    ...(!staff ? [{to:'/nova',icon:Plus,text:user.role==='teacher'?'Nova solicitação':'Nova demanda'}] : [{to:'/relatorios',icon:BarChart3,text:'Relatórios'}]),
    {to:'/comunicados',icon:Megaphone,text:'Comunicados'},
    {to:'/notificacoes',icon:Bell,text:'Notificações'},
    ...(user.role==='central_admin' ? [{to:'/administracao',icon:Settings,text:'Administração'},{to:'/auditoria',icon:ShieldCheck,text:'Auditoria'}] : []),
  ];
  const initials=user.name.trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('');
  const current=nav.find(n=>n.to!=='/' && location.pathname.startsWith(n.to))?.text ??
    (location.pathname==='/perfil'?'Meu perfil':location.pathname==='/ajuda'?'Central de ajuda':staff?'Visão geral':'Início');
  useEffect(()=>{
    const focus=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();document.getElementById('global-search')?.focus();} if(e.key==='Escape')setMenu(false);};
    window.addEventListener('keydown',focus);return()=>window.removeEventListener('keydown',focus);
  },[]);
  async function exit() {
    setExitError('');
    try { await onLogout(); }
    catch(e) { setExitError(errorText(e)); }
  }
  return <div className="app-shell"><a className="skip-link" href="#main-content">Ir para o conteúdo</a>
    {menu && <button aria-label="Fechar navegação" className="mobile-backdrop" onClick={()=>setMenu(false)}/>}
    <aside id="primary-sidebar" className={'sidebar '+(menu?'open':'')}>
      <div className="sidebar-brand"><Link to="/" aria-label="UniVoz, página inicial" onClick={()=>setMenu(false)}><Brand/></Link><button className="icon-button mobile-close" aria-label="Fechar menu" onClick={()=>setMenu(false)}><X size={20}/></button></div>
      <div className="institution"><span className="soft-icon"><Landmark size={20}/></span><div><strong>{user.institution==='uepb-demo'?'UEPB':user.university}</strong><small>{user.campus ?? 'Rede universitária'}</small></div></div>
      <nav aria-label="Navegação principal">{nav.map(({to,icon:Icon,text})=><NavLink end={to==='/'} key={to} to={to} onClick={()=>setMenu(false)}><Icon size={19}/><span>{text}</span>{to==='/notificacoes' && unread>0 && <i className="nav-count">{unread}</i>}</NavLink>)}</nav>
      <div className="sidebar-bottom"><NavLink to="/ajuda" onClick={()=>setMenu(false)}><Headphones size={19}/> Central de ajuda</NavLink><button className="sidebar-exit" onClick={()=>void exit()}><LogOut size={18}/> Sair</button></div>
    </aside>
    <div className="workspace">
      <header className="topbar"><button className="icon-button mobile-menu" aria-label="Abrir menu" aria-expanded={menu} aria-controls="primary-sidebar" onClick={()=>setMenu(!menu)}><Menu size={22}/></button><span className="current-page">{current}</span>
        <form className="top-search" role="search" onSubmit={e=>{e.preventDefault();navigate('/demandas'+(search.trim()?'?q='+encodeURIComponent(search.trim()):''));setMenu(false);}}>
          <Search size={18}/><input id="global-search" aria-label="Buscar por assunto ou protocolo" placeholder="Buscar demanda ou protocolo" value={search} maxLength={120} onChange={e=>setSearch(e.target.value)}/><kbd>Ctrl K</kbd>
        </form>
        <NavLink to="/notificacoes" className="icon-button top-notice" aria-label={unread?'Notificações, '+unread+' não lidas':'Notificações'}><Bell size={21}/>{unread>0 && <span/>}</NavLink>
        <NavLink to="/perfil" className="profile-link"><span className="avatar">{initials}</span><span><strong>{user.name}</strong><small>{labels.role[user.role]}</small></span></NavLink>
      </header>
      {user.institution.endsWith('-demo') && <div className="demo-banner"><span/> Ambiente de demonstração · Dados sintéticos</div>}
      <main id="main-content" className="content">
        {exitError && <Alert>{exitError}</Alert>}
        <Suspense fallback={<Skeleton tall/>}><Routes>
          <Route path="/" element={<Dashboard user={user}/>}/>
          <Route path="/demandas" element={<DemandList user={user}/>}/>
          <Route path="/demandas/:id" element={<DemandView user={user}/>}/>
          <Route path="/nova" element={!staff?<NewDemand user={user}/>:<Denied/>}/>
          <Route path="/nova/:id" element={!staff?<NewDemand user={user}/>:<Denied/>}/>
          <Route path="/notificacoes" element={<Notifications onRead={()=>setNotificationVersion(v=>v+1)}/>}/>
          <Route path="/comunicados" element={<Announcements user={user}/>}/>
          <Route path="/perfil" element={<Profile user={user}/>}/>
          <Route path="/ajuda" element={<Help user={user}/>}/>
          <Route path="/relatorios" element={staff?<Dashboard user={user} report/>:<Denied/>}/>
          <Route path="/administracao" element={user.role==='central_admin'?<Organization/>:<Denied/>}/>
          <Route path="/auditoria" element={user.role==='central_admin'?<Audit/>:<Denied/>}/>
          <Route path="/login" element={<Navigate to="/" replace/>}/>
          <Route path="*" element={<Denied missing/>}/>
        </Routes></Suspense>
      </main>
    </div>
  </div>;
}
function Denied({missing=false}:{missing?:boolean}) {
  return <div className="empty"><ShieldCheck size={32}/><h1>{missing?'Página não encontrada':'Acesso não autorizado'}</h1><p>{missing?'Confira o endereço solicitado.':'Sua conta não tem acesso a esta área.'}</p><Link className="button primary" to="/">Voltar ao início</Link></div>;
}
function App() {
  const [user,setUser]=useState<SessionUser|null>(null);
  const [initial,setInitial]=useState(true);const [error,setError]=useState('');const [expired,setExpired]=useState(false);
  const location=useLocation();const navigate=useNavigate();
  async function load() {
    setError('');
    try { setUser(await api<SessionUser>('/auth/me'));setExpired(false); }
    catch(e) { if (!(e instanceof ApiError && e.status===401)) setError(errorText(e)); }
    finally { setInitial(false); }
  }
  useEffect(()=>{
    void load();
    const ended=()=>{setUser(null);setExpired(true);};
    window.addEventListener('univoz-session-ended',ended);
    return()=>window.removeEventListener('univoz-session-ended',ended);
  },[]);
  useEffect(()=>{window.scrollTo({top:0,left:0});},[location.pathname]);
  if (initial) return <div className="loading-screen"><Brand/><Skeleton/></div>;
  if (error) return <div className="loading-screen"><Brand/><Alert>{error}</Alert><button className="button primary" onClick={()=>{setInitial(true);void load();}}>Tentar novamente</button></div>;
  if (!user) return <Login expired={expired} onLogin={load}/>;
  return <Shell user={user} onLogout={async()=>{await api('/auth/logout',{method:'POST'});setUser(null);setExpired(false);navigate('/login',{replace:true});}}/>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><BrowserRouter><App/></BrowserRouter></StrictMode>);
