// Keeps an open page up to date. It asks the website whether anything has changed: every 20 seconds while someone is looking, every minute once they have
// not touched the page for five minutes, and every five minutes while it is out of sight. It also asks the moment the page is opened again, such as the
// JOFA icon on a phone, which brings back the old page without loading it, and the moment a notification arrives.
import { startTransition } from 'react';
const SOON = 20e3, IDLE = 60e3, HIDDEN = 300e3;
// Nothing on the page moves while someone is typing or has a window open. The bell still counts.
const busy = () => !!document.querySelector('dialog[open], .m-open') || document.body.classList.contains('locked') || !!document.activeElement?.matches('input,textarea,select'), typed = () => [...document.querySelectorAll('form input:not([type=hidden]),form textarea')].some(e => e.type === 'checkbox' || e.type === 'radio' ? e.checked : e.value);
export function startLive(first, set) {
  const at = location.pathname.replace(/(.)\/+$/, '$1'); let v = first.v, t, last = Date.now(), used = Date.now(), going = false, bad = 0;
  const wait = () => { clearTimeout(t); t = setTimeout(look, Math.max(document.hidden ? HIDDEN : Date.now() - used > HIDDEN ? IDLE : SOON, Math.min(HIDDEN, bad * IDLE))); };
  async function look() {
    if (going) return; going = true; clearTimeout(t); last = Date.now();
    try {
      const r = await fetch(`/api/live?at=${encodeURIComponent(at)}&v=${v}`, { cache: 'no-store', signal: AbortSignal.timeout(15e3) }); if (!r.ok) throw 0; const d = await r.json(); bad = 0;
      if (d.b !== first.b && renew(d.b)) return;
      if (d.v !== v && d.bell) { const all = d.view && !busy() && d.b === first.b; if (all) v = d.v; startTransition(() => set(all ? d.view : now => ({ ...now, site: { ...now.site, bell: d.bell } }))); }
    } catch { bad++; /* no connection: it asks again later */ } finally { going = false; wait(); }
  }
  // A new version of the website itself needs the page loaded again. That waits until nothing typed can be lost, and is tried once for each version.
  function renew(b) { try { if (busy() || typed() || sessionStorage.getItem('jofa-b') === b) return false; sessionStorage.setItem('jofa-b', b); } catch { return false; } location.reload(); return true; }
  const back = () => { if (document.hidden) return wait(); used = Date.now(); if (Date.now() - last > 2000) look(); else wait(); }, touch = () => { const slow = Date.now() - used > HIDDEN; used = Date.now(); if (slow) back(); }, push = e => { if (e.data?.jofa === 'push') look(); }, shown = e => { if (e.persisted) look(); };
  document.addEventListener('visibilitychange', back); addEventListener('online', look); addEventListener('pageshow', shown); navigator.serviceWorker?.addEventListener('message', push); for (const k of ['pointerdown', 'keydown', 'scroll']) addEventListener(k, touch, { passive: true }); wait();
  return () => { clearTimeout(t); document.removeEventListener('visibilitychange', back); removeEventListener('online', look); removeEventListener('pageshow', shown); navigator.serviceWorker?.removeEventListener('message', push); for (const k of ['pointerdown', 'keydown', 'scroll']) removeEventListener(k, touch); };
}
