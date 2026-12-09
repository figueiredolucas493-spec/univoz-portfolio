import { StrictMode,Suspense,lazy,useEffect,useRef,useState,type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter,Link,NavLink,Navigate,Route,Routes,useLocation,useNavigate } from 'react-router-dom';
import { Bell,Building2,ClipboardList,Headphones,LayoutGrid,LogOut,Menu,Megaphone,Search,Settings,ShieldCheck,UserRound,X,Plus,BarChart3,LockKeyhole,Eye,EyeOff,GraduationCap,Users,Landmark } from 'lucide-react';
import { admin, labels,type SessionUser,type Notification } from './domain';
import { Alert,api,ApiError,Brand,errorText,Skeleton,useResource } from './ui';
import { animateSelection, ThemeToggle } from './appearance';
import { AccessibilityControl } from './accessibility';
import './palette.css';
import './styles.css';
import './select.css';
import './login.css';
import './motion.css';
import './accessibility.css';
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
  { label:'Estudante', id:'estudante', presentationId:'estudante.cg', icon:GraduationCap },
  { label:'Docente', id:'docente', presentationId:'docente.cg', icon:Users },
  { label:'Admin local', id:'local', presentationId:'local.cg', icon:Building2 },
  { label:'Admin central', id:'central', presentationId:'central', icon:ShieldCheck },
];
function Login({onLogin,expired}:{onLogin:()=>Promise<void>;expired:boolean}) {
  const config=useResource<{demo:boolean;recovery:boolean;presentationShortcuts?:boolean}>('/config');
  const formRef=useRef<HTMLFormElement>(null);
  const location=useLocation();
  const navigate=useNavigate();
  const reset=location.pathname==='/redefinir-senha';
  const recover=location.pathname==='/recuperar-senha';
  const [show,setShow]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [success,setSuccess]=useState('');
  useEffect(()=>{ setError('');setSuccess(''); },[location.pathname]);

  function fillPresentationProfile(profile: string) {
    const institution = formRef.current?.querySelector<HTMLInputElement>('[name="institution"]');
    const identifier = formRef.current?.querySelector<HTMLInputElement>('[name="identifier"]');
    if (!institution || !identifier || !demoRoles.some(role => role.presentationId === profile)) return;

    institution.value = 'uepb-apresentacao-demo';
    identifier.value = profile+'@apresentacao.univoz.test';
    setError('');
    formRef.current?.querySelector<HTMLInputElement>('[name="password"]')?.focus();
  }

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
    <section className="login-story" aria-label="Sobre o UniVoz">
      <Brand/>
      <div className="story-copy">
        <p className="story-title">Ouvidoria universitária</p>
        <p>Registre uma demanda, consulte o protocolo e acompanhe as respostas da sua instituição.</p>
      </div>
      <img className="login-photo" src="/campus-univoz.webp" width="1100" height="733" alt="" fetchPriority="high"/>
    </section>
    <section className="login-side">
      <div className="login-tools"><div className="login-mobile-brand"><Brand/></div><div className="login-actions"><AccessibilityControl/><ThemeToggle withLabel/></div></div>
      <div className="login-card">
      <h1>{reset?'Redefinir senha':recover?'Recuperar senha':'Acesse sua conta'}</h1>
      <p>{reset?'Escolha uma nova senha para o seu acesso.':recover?'Informe os dados vinculados à sua conta.':'Use o código da instituição e sua matrícula ou e-mail.'}</p>
      {error && <Alert>{error}</Alert>}{expired && !error && <Alert>Sua sessão expirou. Entre novamente para continuar.</Alert>}{success && <Alert good>{success}</Alert>}
      {!recover && !reset && config.data?.presentationShortcuts &&
        <div className="presentation-access" role="group" aria-labelledby="presentation-label">
          <strong id="presentation-label">Perfis de demonstração</strong>
          <div className="demo-roles">
            {demoRoles.map(({ label, presentationId, icon: Icon }) =>
              <button type="button" className="demo-role" key={presentationId} disabled={busy}
                aria-label={'Usar acesso de '+label} onClick={() => fillPresentationProfile(presentationId)}>
                <Icon size={15} aria-hidden="true"/>{label}
              </button>
            )}
          </div>
        </div>}
      <form className="login-form" ref={formRef} onSubmit={submit} key={location.pathname}>
        {!reset && <><label>Instituição<div className="input-icon"><Landmark size={18}/><input name="institution" required placeholder="Ex.: uepb" autoCapitalize="none" autoComplete="organization" pattern="[A-Za-z0-9-]+" maxLength={60}/></div></label>
        <label>Matrícula ou e-mail institucional<div className="input-icon"><UserRound size={18}/><input required name="identifier" placeholder="Digite sua matrícula ou e-mail" autoComplete="username" maxLength={200}/></div></label></>}
        {!recover && <label>{reset?'Nova senha':'Senha'}<div className="input-icon"><LockKeyhole size={18}/><input name="password" type={show?'text':'password'} placeholder={reset?'Use pelo menos 12 caracteres':'Digite sua senha'} required minLength={reset?12:1} maxLength={128} autoComplete={reset?'new-password':'current-password'}/><button type="button" className="icon-button" onClick={()=>setShow(!show)} aria-label={show?'Ocultar senha':'Mostrar senha'}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>}
        {config.data?.recovery && !recover && !reset && <Link className="forgot" to="/recuperar-senha">Esqueci minha senha</Link>}
        <button className="button primary login-submit" disabled={busy}>{busy?'Aguarde…':reset?'Redefinir senha':recover?'Enviar instruções':'Entrar'}</button>
        {(reset||recover) && <Link className="text-link" to="/login">Voltar para o acesso</Link>}
      </form>
      {!recover && !reset && config.data?.demo && <div className="demo-box"><div><strong>Explorar demonstração</strong><span>Ambiente de teste com dados sintéticos</span></div><div className="demo-roles">{demoRoles.map(({label,id,icon:Icon})=><button type="button" className="demo-role" disabled={busy} key={id} onClick={()=>void enter('uepb-demo',id+'@demo.univoz.test','UniVoz.Demo.2026')}><Icon size={15}/>{label}</button>)}</div></div>}
    </div></section>
  </main>;
}

function Shell({user,onLogout}:{user:SessionUser;onLogout:()=>Promise<void>}) {
  const navigate=useNavigate();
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
      <div className="institution"><span className="soft-icon"><Landmark size={20}/></span><div><strong>{['uepb-demo','uepb-apresentacao-demo'].includes(user.institution)?'UEPB':user.university}</strong><small>{user.campus ?? 'Rede universitária'}</small></div></div>
      <nav aria-label="Navegação principal">{nav.map(({to,icon:Icon,text})=><NavLink end={to==='/'} key={to} to={to} onClick={()=>setMenu(false)}><Icon size={19}/><span>{text}</span>{to==='/notificacoes' && unread>0 && <i className="nav-count">{unread}</i>}</NavLink>)}</nav>
      <div className="sidebar-bottom"><NavLink to="/ajuda" onClick={()=>setMenu(false)}><Headphones size={19}/> Central de ajuda</NavLink><button className="sidebar-exit" onClick={()=>void exit()}><LogOut size={18}/> Sair</button></div>
    </aside>
    <div className="workspace">
      <header className="topbar"><button className="icon-button mobile-menu" aria-label="Abrir menu" aria-expanded={menu} aria-controls="primary-sidebar" onClick={()=>setMenu(!menu)}><Menu size={22}/></button>
        <form className="top-search" role="search" onSubmit={e=>{e.preventDefault();navigate('/demandas'+(search.trim()?'?q='+encodeURIComponent(search.trim()):''));setMenu(false);}}>
          <Search size={18}/><input id="global-search" aria-label="Buscar por assunto ou protocolo" placeholder="Buscar demanda ou protocolo" value={search} maxLength={120} onChange={e=>setSearch(e.target.value)}/><kbd>Ctrl K</kbd>
        </form>
        <AccessibilityControl signedIn/>
        <ThemeToggle/>
        <NavLink to="/notificacoes" className="icon-button top-notice" aria-label={unread?'Notificações, '+unread+' não lidas':'Notificações'}><Bell size={21}/>{unread>0 && <span aria-hidden="true">{unread>99?'99+':unread}</span>}</NavLink>
        <NavLink to="/perfil" className="profile-link" aria-label="Meu perfil"><span className="avatar">{initials}</span><span><strong>{user.name}</strong><small>{labels.role[user.role]}</small></span></NavLink>
      </header>
      {user.institution.endsWith('-demo') && <div className="demo-banner"><span/> Ambiente de demonstração · Dados sintéticos</div>}
      <main id="main-content" className="content" tabIndex={-1}>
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
          <Route path="/apresentacao" element={<Navigate to="/" replace/>}/>
          <Route path="/compartilhar.html" element={<Navigate to="/" replace/>}/>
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
    document.addEventListener('change',animateSelection,true);
    return()=>{
      window.removeEventListener('univoz-session-ended',ended);
      document.removeEventListener('change',animateSelection,true);
    };
  },[]);
  useEffect(()=>{window.scrollTo({top:0,left:0});},[location.pathname]);
  if (initial) return <main className="startup-screen">
    <div className="startup-status" role="status">
      <img src="/univoz-icon.svg" alt="" width="64" height="64"/>
      <strong>UniVoz</strong>
      <span>Verificando sua sessão…</span>
    </div>
  </main>;
  if (error) return <div className="loading-screen"><Brand/><Alert>{error}</Alert><button className="button primary" onClick={()=>{setInitial(true);void load();}}>Tentar novamente</button></div>;
  if (!user) return <Login expired={expired} onLogin={load}/>;
  return <Shell user={user} onLogout={async()=>{await api('/auth/logout',{method:'POST'});setUser(null);setExpired(false);navigate('/login',{replace:true});}}/>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><BrowserRouter><App/></BrowserRouter></StrictMode>);
