// A small message beside the button a person just pressed, saying what is missing or wrong. Choosing a line goes to that answer.
// It watches every form on the page, so a new form gets it without any extra work.
import { emailWrong, phoneWrong } from '../lib/valid.js';
const ACTS = 'button[type=submit],form button:not([type]),.btn.y,.act .btn,.pa .btn,.rp-v .btn', SCOPE = 'form,dialog,[role=dialog],.pn';
let last = null, when = 0, box = null, tied = null, timer, run = 0;
const shown = e => e.getClientRects().length > 0, words = e => { const c = e.cloneNode(true); c.querySelectorAll('small,.er').forEach(x => x.remove()); return c.textContent.trim().replace(/\s+/g, ' ').replace(/\?$/, ''); };
const shut = () => { clearTimeout(timer); box?.remove(); box = tied = null; };
// Above the button, or below it where there is no room. It is measured after it is placed, as a pop-up can have its own starting point.
function put() {
  if (!box) return; if (!tied.isConnected || !shown(tied)) return shut(); const b = tied.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, wide = document.documentElement.clientWidth, up = b.top - h - 14 > 8, x = Math.min(Math.max(10, b.left + b.width / 2 - w / 2), Math.max(10, wide - w - 10)), y = up ? b.top - h - 14 : b.bottom + 14;
  box.classList.toggle('low', !up); box.style.left = `${x}px`; box.style.top = `${y}px`; const r = box.getBoundingClientRect(); box.style.left = `${2 * x - r.left}px`; box.style.top = `${2 * y - r.top}px`; box.style.setProperty('--tip', `${Math.min(Math.max(20, b.left + b.width / 2 - x), w - 20)}px`);
}
function show(by, head, rows = []) {
  shut(); tied = by; box = document.createElement('div'); box.className = 'nudge'; box.setAttribute('role', 'alert'); const b = document.createElement('b'); b.textContent = head; box.append(b);
  if (rows.length) { const l = document.createElement('ul'); for (const r of rows.slice(0, 4)) { const i = document.createElement('li'), a = document.createElement('button'); a.type = 'button'; if (r.name) { const s = document.createElement('strong'); s.textContent = r.name; a.append(s, ' '); } a.append(r.say); a.addEventListener('click', () => visit(r.at)); i.append(a); l.append(i); } box.append(l); if (rows.length > 4) { const p = document.createElement('p'); p.textContent = `And ${rows.length - 4} more.`; box.append(p); } }
  (by.closest('dialog,[role=dialog]') || document.body).append(box); put(); timer = setTimeout(shut, rows.length ? 14e3 : 8e3);
}
function visit(at) { shut(); const f = at.matches('input,select,textarea,button') ? at : at.querySelector('input:not([type=file]):not([hidden]),select,textarea,button') || at; f.focus({ preventScroll: true }); at.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
// Everything marked wrong in the same form, with the name of each question.
function wrongs(by) {
  const scope = by.closest(SCOPE) || document.querySelector('main') || document.body, out = new Map(); for (const e of scope.querySelectorAll('.er')) {
    const say = e.textContent.trim(); if (!say || !shown(e)) continue; const f = (e.id.endsWith('-e') && document.getElementById(e.id.slice(0, -2))) || e.closest('.f,.fl,.ck') || e, wrap = f.closest('.f,.fl,.ck'), label = wrap?.matches('.ck') ? null : (f.id && scope.querySelector(`label[for="${CSS.escape(f.id)}"]`)) || wrap?.querySelector('label,b'); if (!out.has(f)) out.set(f, { at: wrap || f, name: label ? words(label) : '', say });
  } return [...out.values()];
}
const head = n => n === 1 ? 'One thing needs your attention' : `${n} things need your attention`;
// After a press, wait for the form to answer. A button that is busy sending is given time to finish.
async function follow(by) {
  const me = ++run, until = Date.now() + 20e3, rest = ms => new Promise(r => setTimeout(r, ms)); await rest(90);
  while (me === run && by.isConnected && by.disabled && Date.now() < until) await rest(100); for (const ms of [0, 250]) { await rest(ms); if (me !== run || !by.isConnected || !shown(by)) return; const l = wrongs(by); if (l.length) return show(by, head(l.length), l); }
}
// For a message that belongs to no single question. Says false if the button has gone, so it can be shown another way.
export function near(message) { if (!last?.isConnected || !shown(last) || Date.now() - when > 25e3) return false; const r = last.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return false; show(last, message); return true; }
export function startNudge({ fields = false } = {}) {
  document.addEventListener('click', e => { if (box?.contains(e.target)) return; shut(); const b = e.target.closest?.(ACTS); if (b) { last = b; when = Date.now(); follow(b); } }, true);
  document.addEventListener('input', () => { if (box) setTimeout(() => { if (box && tied && box.querySelector('ul') && !wrongs(tied).length) shut(); }, 60); }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape') shut(); }); addEventListener('scroll', put, { passive: true, capture: true }); addEventListener('resize', put); addEventListener('hashchange', shut);
  // The browser's own checks, such as an empty box that must be filled in, are shown the same way.
  let odd = []; document.addEventListener('invalid', e => { e.preventDefault(); const f = e.target; if (!odd.length) setTimeout(() => { const l = odd; odd = []; const by = last?.isConnected && shown(last) ? last : l[0].at, name = x => x.labels?.[0] ? words(x.labels[0]) : ''; run++; show(by, head(l.length), l.map(x => ({ at: x.at, name: name(x.at), say: x.at.validity.valueMissing ? 'Please fill this in.' : (x.at.type === 'email' && emailWrong(x.at.value)) || x.at.validationMessage }))); }); odd.push({ at: f }); }, true);
  // In the admin, an email or phone number is checked as soon as the person leaves the box.
  if (fields) document.addEventListener('focusout', e => { const f = e.target; if (!f.matches?.('input[type=email],input[type=tel]:not([autocomplete=one-time-code]):not([inputmode=numeric])') || f.readOnly) return; const s = f.value.trim(), m = s && (f.type === 'email' ? emailWrong(s) : phoneWrong(s)); if (m) setTimeout(() => f.isConnected && show(f, m), 120); });
}
