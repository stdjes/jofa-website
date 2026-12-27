// Runs before the page is drawn, so the right theme shows from the first moment.
// The site follows the device's light or dark setting, unless the visitor chose the other one with the switch.
(() => {
  const root = document.documentElement, device = matchMedia('(prefers-color-scheme: dark)');
  const paint = () => {
    const chose = /(?:^|;\s*)jofa-theme=(light|dark)(?:;|$)/.exec(document.cookie)?.[1], dark = chose ? chose === 'dark' : device.matches;
    root.classList.toggle('dark', dark); document.querySelector('meta[name=theme-color]').content = dark ? '#24231F' : '#F7F4EA';
    dispatchEvent(new Event('jofa-theme'));
  };
  paint(); device.addEventListener('change', paint);
})();
