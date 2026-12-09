import { useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';

type Theme = 'light' | 'dark';
const key = 'univoz.theme';
const change = 'univoz-theme-changed';
let sessionPreference: Theme | null = null;

function preference(): Theme | null {
  if (sessionPreference) return sessionPreference;
  try {
    const value = localStorage.getItem(key);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

const system = () => matchMedia('(prefers-color-scheme: dark)');
const effective = (): Theme => preference() ?? (system().matches ? 'dark' : 'light');
const snapshot = (): Theme => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';

function subscribe(listener: () => void) {
  const media = system();
  const sync = () => {
    document.documentElement.dataset.theme = effective();
    listener();
  };
  const storage = (event: StorageEvent) => {
    if (event.key !== key && event.key !== null) return;
    sessionPreference = null;
    sync();
  };
  window.addEventListener(change, listener);
  window.addEventListener('storage', storage);
  media.addEventListener('change', sync);
  sync();
  return () => {
    window.removeEventListener(change, listener);
    window.removeEventListener('storage', storage);
    media.removeEventListener('change', sync);
  };
}

export function setTheme(theme: Theme) {
  sessionPreference = theme;
  try { localStorage.setItem(key, theme); } catch { /* preserve the choice for this session */ }
  document.documentElement.dataset.theme = theme;
  window.dispatchEvent(new Event(change));
}

export function useTheme() {
  return useSyncExternalStore(subscribe, snapshot);
}

export function ThemeToggle({ withLabel = false }: { withLabel?: boolean }) {
  const current = useTheme();
  const next = current === 'dark' ? 'light' : 'dark';
  const label = next === 'dark' ? 'Ativar tema escuro' : 'Ativar tema claro';
  return <button type="button" className={'theme-toggle ' + (withLabel ? 'theme-labeled' : 'icon-button')} aria-label={label} title={label} onClick={() => setTheme(next)}>
    {next === 'dark' ? <Moon aria-hidden="true" size={19}/> : <Sun aria-hidden="true" size={19}/>}
    {withLabel && <span>{next === 'dark' ? 'Tema escuro' : 'Tema claro'}</span>}
  </button>;
}

export function ThemeOptions() {
  const theme = useTheme();
  return <fieldset className="theme-options">
    <legend>Escolha o tema</legend>
    {([{value:'light',label:'Claro',icon:Sun},{value:'dark',label:'Escuro',icon:Moon}] as const).map(({value,label,icon:Icon}) =>
      <label key={value}><input type="radio" name="appearance" value={value} checked={theme===value} onChange={()=>setTheme(value)}/>
        <Icon size={18} aria-hidden="true"/>{label}
      </label>)}
  </fieldset>;
}


export function animateSelection(event: Event) {
  const control = event.target;
  const isField = control instanceof HTMLSelectElement ||
    (control instanceof HTMLInputElement && (control.type === 'checkbox' || control.type === 'radio'));
  if (!isField || control.closest('dialog') || document.documentElement.hasAttribute('data-a11y-motion') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const halo = getComputedStyle(control).getPropertyValue('--focus-halo').trim();
  control.animate?.([
    { boxShadow: `0 0 0 2px ${halo}` },
    { boxShadow: '0 0 0 5px transparent' },
  ], { duration: 220, easing: 'ease-out' });
}
