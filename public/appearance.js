/* global localStorage, document, matchMedia */
(() => {
  let theme;
  try { theme = localStorage.getItem('univoz.theme'); } catch { /* storage may be blocked */ }
  document.documentElement.dataset.theme = theme === 'light' || theme === 'dark'
    ? theme
    : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
})();
