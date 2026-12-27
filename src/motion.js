// Scroll animation: things rise into place on the way in, and lift, shrink and fade on the way out.
import { calm } from './tools.jsx';
const KINDS = [['h2,.slab .hd .btn,.elx .tx>*,.jn .btn,.jn .tx p,footer>*', 'up'], ['.pn,.sr,.ld1,.elx .f,.jn .f', 'up'], ['.ph1 h1,.ph1 .w>p,.ph1 .bt,.duel,.fa>div,.br>div,.stp>div,.res>*,.r5>div,.mc,.pr,.sh,.pick,.pt,.duo>div,.cts>a,.ow1,.helpr p,.tabs', 'up'], ['.ph1 .hi,.ow2 img', 'rise'], ['.gal>*,.wall2>*', 'zoom'], ['.wk tr', 'fade'], ['.wk td.on,.sh .j3,.r5 .big,.br .bi,.fa .ic,.res .ic,.stp .g .ic', 'pop'], ['.pn .fr,.pn .ss', 'fade'], ['.t .im img,.elx .cut img,.jn .cl2', 'rise'], ['.t', 'up'], ['.home-lu .big1', 'left'], ['.home-lu .jp', 'pop'], ['.fan,.wall', 'zoom'], ['.hero h1,.hero .txt p,.hero .txt .btn,.hero .c1,.hero .c2,.hero .c3', 'up']];
export function startMotion(root) {
  if (calm()) return () => {};
  const all = new Map(); for (const [s, k] of KINDS) root.querySelectorAll(s).forEach(e => { if (!all.has(e) && !e.closest('dialog,header,.mm,form')) all.set(e, k); });
  const count = new Map(), wait = new Map();
  for (const [e, k] of all) {
    const p = e.closest('section,footer,.hero,.ph1') || root, key = p.className + k, n = count.get(key) || 0; count.set(key, n + 1);
    const d = Math.min(n, 10) * (k === 'pop' ? .07 : .08) + (k === 'rise' ? .12 : k === 'fade' ? .25 : 0); wait.set(e, d);
    e.style.setProperty('--d', d + 's'); e.dataset.kind = k; e.dataset.ms = 'pre';
  }
  // A cut-out is watched through its card, so moving it never hides it from view.
  const watch = e => e.closest('.t,.elx .cut,.home-lu,.jn,.hero,.ph1,.ow2') || e, live = new Set(), timers = [];
  const show = e => { e.dataset.ms = 'go'; timers.push(setTimeout(() => { delete e.dataset.ms; live.add(e); tick(); }, 1100 + wait.get(e) * 1000)); };
  const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting || x.boundingClientRect.bottom < 0) { io.unobserve(x.target); for (const [e] of all) if (watch(e) === x.target && e.dataset.ms === 'pre') show(e); } }), { rootMargin: '0px 0px -10% 0px' });
  new Set([...all.keys()].map(watch)).forEach(e => io.observe(e));
  const out = [...all].filter(([e, k]) => !['fade', 'pop'].includes(k) && !e.parentElement.closest('.pn') && !(k === 'rise' && e.closest('.t')) && !e.closest('.fo')).map(([e]) => e);
  const gone = new Map(); let q = 0;
  function tick() {
    q = 0; const zone = innerHeight * .4, y0 = scrollY, set = [];
    for (const e of out) { if (!live.has(e)) continue; const b = e.getBoundingClientRect().bottom - (gone.get(e) || 0), z = Math.min(zone, b + y0); set.push([e, z > 0 ? Math.max(0, Math.min(1, 1 - b / z)) : 0]); }
    for (const [e, p] of set) { if (!p && !gone.get(e)) continue; const y = -120 * p; gone.set(e, y); if (p) { e.style.opacity = 1 - p; e.style.translate = `0 ${y}px`; e.style.scale = 1 - .14 * p; } else e.style.opacity = e.style.translate = e.style.scale = ''; }
  }
  const scroll = () => { q ||= requestAnimationFrame(tick); };
  addEventListener('scroll', scroll, { passive: true }); addEventListener('resize', scroll);
  return () => { io.disconnect(); timers.forEach(clearTimeout); removeEventListener('scroll', scroll); removeEventListener('resize', scroll); };
}
