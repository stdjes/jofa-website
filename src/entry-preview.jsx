// Shows a page inside the admin exactly as visitors would see it. It holds nothing by itself:
// the admin page hands it the content, and nothing in it can be pressed.
import '@fontsource-variable/urbanist/wght.css';
import '@fontsource-variable/hanken-grotesk/wght.css';
import './design.css';
import './site.css';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { App } from './app.jsx';
import { LineUp } from './lineup.jsx';
const root = createRoot(document.getElementById('root')); let last = '';
addEventListener('message', e => {
  if (e.origin !== location.origin || e.source !== parent || !e.data?.view) return; const { view, find, again } = e.data;
  document.documentElement.classList.toggle('dark', !e.data.light);
  flushSync(() => root.render(view.name === 'lineup' ? <main><LineUp m={view.data.m} id="see" /></main> : <App key={view.name + view.path} view={view} />));
  document.querySelectorAll('.see-now').forEach(x => x.classList.remove('see-now')); const el = find && document.querySelector(find);
  if (el) { if (el.matches('.fr,.r5>.g')) el.classList.add('see-now'); if (again || last !== view.name + find) requestAnimationFrame(() => scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + scrollY - (el.matches('.ph1,.arh') ? 0 : 130)), behavior: 'instant' })); } last = view.name + find;
});
addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); }, true); addEventListener('submit', e => e.preventDefault(), true); addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') e.preventDefault(); }, true);
parent.postMessage('ready', location.origin);
