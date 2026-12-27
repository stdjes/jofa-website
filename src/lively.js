// Small movements that answer what a visitor does: a press, a filter, a longer list. Nothing here runs by itself.
import { calm } from './tools.jsx';
const OUT = 'cubic-bezier(.16,1,.3,1)', SMALL = '.btn,.tb a,.tabs button,.days button,.tbs button,.x,.nxt,.tog,.burger,.sbt,.fab', CARD = '.fr,.t,.sr,.r5>div,.c3,.cts>a', LIST = '.fr,.r5>div,.sr,.ld1,.sh';
const seen = e => { const r = e.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight; };
function press(e) {
  const small = e.target.closest?.(SMALL), el = small || e.target.closest?.(CARD); if (!el || el.disabled) return;
  el.animate([{ scale: 1 }, { scale: small ? .93 : .98, offset: .35 }, { scale: 1 }], { duration: small ? 340 : 420, easing: 'ease-out' });
}
const after = f => requestAnimationFrame(() => requestAnimationFrame(f));
const arrive = list => list.filter(seen).slice(0, 14).forEach((e, i) => e.animate([{ opacity: 0, translate: '0 16px' }, { opacity: 1, translate: '0 0' }], { duration: 460, delay: i * 45, easing: OUT, fill: 'backwards' }));
function click(e) {
  const b = e.target.closest?.('.tabs button,.days button'), more = !b && e.target.closest?.('.mid1 button'); if (!b && !more) return;
  const scope = (b || more).closest('.pn,section'), had = new Set(scope.querySelectorAll(LIST));
  if (more) return after(() => arrive([...scope.querySelectorAll(LIST)].filter(x => !had.has(x))));
  const group = b.parentElement, old = group.querySelector('.on'), a = old?.getBoundingClientRect();
  after(() => {
    const now = group.querySelector('.on'); if (!now || now === old) return;
    // The highlight slides from the old choice to the new one.
    if (a) { const z = now.getBoundingClientRect(); now.animate([{ translate: `${a.left - z.left}px ${a.top - z.top}px`, width: a.width + 'px' }, { translate: '0 0', width: z.width + 'px' }], { duration: 420, easing: OUT, pseudoElement: '::before' }); }
    if (group.matches('.tabs')) arrive([...scope.querySelectorAll(LIST)]);
  });
}
export function startLively() { if (calm()) return; addEventListener('pointerdown', press, { passive: true }); addEventListener('click', click, true); }
// Fields that need another look give one short shake.
export const shake = list => { if (!calm()) list.forEach(e => e.animate([0, -7, 6, -4, 2, 0].map(x => ({ translate: `${x}px 0` })), { duration: 380, easing: 'ease-out' })); };
// The new theme spreads out from the switch.
export function spread(from, change) {
  if (calm() || !document.startViewTransition) return false;
  const r = from.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const v = document.startViewTransition(change);
  v.ready.then(() => document.documentElement.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 620, easing: 'cubic-bezier(.45,.05,.25,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  return true;
}
