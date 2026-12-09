/* global localStorage, document, matchMedia */
(() => {
  let theme;
  try { theme = localStorage.getItem('univoz.theme'); } catch { /* storage may be blocked */ }
  document.documentElement.dataset.theme = theme === 'light' || theme === 'dark'
    ? theme
    : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

  let accessibility;
  try { accessibility = JSON.parse(localStorage.getItem('univoz.accessibility') ?? 'null'); } catch { /* use defaults */ }
  if (!accessibility) return;
  const root = document.documentElement;
  if (['100', '125', '150'].includes(accessibility.text)) root.dataset.a11yText = accessibility.text;
  for (const key of ['contrast', 'spacing', 'motion']) {
    if (accessibility[key] === true) root.setAttribute('data-a11y-'+key, 'true');
  }
})();
