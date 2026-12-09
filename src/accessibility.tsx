import { useId, useRef, useState } from 'react';
import { Accessibility, Bell, X } from 'lucide-react';
import { Link } from 'react-router-dom';

const textSizes = ['100', '125', '150'] as const;
type Preferences = {
  text: typeof textSizes[number];
  contrast: boolean;
  spacing: boolean;
  motion: boolean;
};

const defaults: Preferences = { text: '100', contrast: false, spacing: false, motion: false };
const options = [
  { key: 'contrast', label: 'Contraste reforçado', description: 'Destaca texto, bordas e foco.' },
  { key: 'spacing', label: 'Mais espaço no texto', description: 'Aumenta o espaço entre linhas e parágrafos.' },
  { key: 'motion', label: 'Reduzir movimento', description: 'Desativa as animações da interface.' },
] as const;

function currentPreferences(): Preferences {
  const { a11yText, a11yContrast, a11ySpacing, a11yMotion } = document.documentElement.dataset;
  return {
    text: textSizes.find(size => size === a11yText) ?? defaults.text,
    contrast: a11yContrast === 'true',
    spacing: a11ySpacing === 'true',
    motion: a11yMotion === 'true',
  };
}

export function AccessibilityControl({ signedIn = false }:{ signedIn?: boolean }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [preferences, setPreferences] = useState(currentPreferences);
  const [status, setStatus] = useState('');

  function apply(next: Preferences) {
    const root = document.documentElement;
    root.dataset.a11yText = next.text;
    for (const {key} of options) {
      if (next[key]) root.setAttribute('data-a11y-'+key, 'true');
      else root.removeAttribute('data-a11y-'+key);
    }
    setPreferences(next);
    try { localStorage.setItem('univoz.accessibility', JSON.stringify(next)); } catch { /* keep the choice on this page */ }
  }

  function open() {
    const panel = dialog.current;
    if (!panel || panel.open) return;
    setPreferences(currentPreferences());
    setStatus('');
    panel.showModal();
    panel.scrollTop = 0;
  }

  function close() {
    dialog.current?.close();
  }

  return <>
    <button ref={opener} type="button" className="icon-button accessibility-trigger" aria-label="Acessibilidade"
      aria-haspopup="dialog" aria-controls={id} title="Acessibilidade" onClick={open}>
      <Accessibility size={20} aria-hidden="true"/>
    </button>
    <dialog ref={dialog} id={id} className="accessibility-panel" aria-labelledby={id+'-title'}
      aria-describedby={id+'-description'} onClose={() => opener.current?.focus()}>
      <header className="accessibility-heading">
        <div>
          <h2 id={id+'-title'}>Acessibilidade</h2>
          <p id={id+'-description'}>Ajuste a leitura e a navegação neste navegador.</p>
        </div>
        <button type="button" className="icon-button" aria-label="Fechar acessibilidade" onClick={close}>
          <X size={20} aria-hidden="true"/>
        </button>
      </header>
      <fieldset className="accessibility-sizes">
        <legend>Tamanho do texto</legend>
        <div>
          {textSizes.map(size => <label key={size}>
            <input type="radio" name={id+'-text'} checked={size === preferences.text}
              onChange={() => { apply({...preferences, text: size}); setStatus(''); }}/>
            {size}%
          </label>)}
        </div>
      </fieldset>
      <div className="accessibility-options">
        {options.map(({key,label,description}) => <div className="accessibility-option" key={key}>
          <div>
            <label htmlFor={id+'-'+key}>{label}</label>
            <p id={id+'-'+key+'-help'}>{description}</p>
          </div>
          <input id={id+'-'+key} type="checkbox" checked={preferences[key]} aria-describedby={id+'-'+key+'-help'}
            onChange={event => { apply({...preferences, [key]:event.currentTarget.checked}); setStatus(''); }}/>
        </div>)}
      </div>
      {signedIn && <Link to="/notificacoes" className="accessibility-notices text-link" onClick={close}>
        <Bell size={17} aria-hidden="true"/> Ver avisos por escrito
      </Link>}
      <footer className="accessibility-footer">
        <button type="button" className="button secondary" onClick={() => {
          apply(defaults);
          setStatus('Preferências restauradas.');
        }}>Restaurar padrão</button>
        <button type="button" className="button primary" onClick={close}>Concluir</button>
      </footer>
      <p className="sr-only" role="status">{status}</p>
    </dialog>
  </>;
}
