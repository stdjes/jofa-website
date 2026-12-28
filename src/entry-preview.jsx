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
import { Fixture } from './home.jsx';
import { Crest } from './icons.jsx';
import { Logo } from './tools.jsx';
// A match on its own, just as its row looks on the Fixtures or Results page.
const One = ({ m }) => <main className="one"><section className="slab lite"><div className="w">{m.score ? <div className="r5"><div className="g"><div className="cs"><Logo /><Crest k={m.crest} /></div><div className="big">{m.score}</div><b>{m.name} v {m.club}</b><br /><span className="mut">{m.date}</span></div></div> : <div className="g pn fx"><Fixture m={m} open={() => {}} /></div>}</div></section></main>;
const root = createRoot(document.getElementById('root')); let last = '';
addEventListener('message', e => {
  if (e.origin !== location.origin || e.source !== parent || !e.data?.view) return; const { view, find, again } = e.data;
  document.documentElement.classList.toggle('dark', !e.data.light);
  flushSync(() => root.render(view.name === 'lineup' ? <main><LineUp m={view.data.m} id="see" benchOpen /></main> : view.name === 'fixture' ? <One m={view.data.m} /> : <App key={view.name + view.path} view={view} />));
  document.querySelectorAll('.see-now').forEach(x => x.classList.remove('see-now')); const el = find && document.querySelector(find);
  if (el) { if (el.matches('.fr,.r5>.g')) el.classList.add('see-now'); if (again || last !== view.name + find) requestAnimationFrame(() => scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + scrollY - (el.matches('.ph1,.arh') ? 0 : 130)), behavior: 'instant' })); } last = view.name + find;
});
addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); }, true); addEventListener('submit', e => e.preventDefault(), true); addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') e.preventDefault(); }, true);
parent.postMessage('ready', location.origin);
