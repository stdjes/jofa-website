// Asking a phone for notifications. Nothing here runs until someone taps, except the quiet look at what this browser can do.
const ua = () => navigator.userAgent, apple = () => /iP(hone|ad|od)/.test(ua()) || (/Macintosh/.test(ua()) && navigator.maxTouchPoints > 1);
export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, phone = () => apple() || /Android/i.test(ua()), android = () => /Android/i.test(ua());
export const inApp = () => /FBAN|FBAV|Instagram|TikTok|musical_ly|BytedanceWebview/i.test(ua()); // a page opened inside Facebook, Instagram or TikTok
// "ok", "blocked" when the person or the browser said no before, "iphone" when it must go on the Home Screen first, or "no".
export const able = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && isSecureContext ? Notification.permission === 'denied' ? 'blocked' : 'ok' : apple() && !installed() ? 'iphone' : 'no';
export async function ask(act, body = {}) {
  let r, d; try { r = await fetch('/api/push/' + act, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); d = await r.json(); } catch { throw new Error('The website could not be reached. Check your connection and try again.'); }
  if (!r.ok) throw new Error(d.error || 'Something went wrong. Try again.'); return d;
}
// The security policy lets these pages name one script address and no other: the file that shows the notifications.
const FILE = '/push.js'; let rule; const file = () => window.trustedTypes ? (rule ||= trustedTypes.createPolicy('jofa-sw', { createScriptURL: s => { if (s !== FILE) throw new TypeError('Not allowed'); return s; } })).createScriptURL(FILE) : FILE;
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), sameKey = (a, b) => !!a && a.byteLength === b.length && new Uint8Array(a).every((x, i) => x === b[i]);
const current = async () => { const r = await navigator.serviceWorker.getRegistration('/'); return r ? r.pushManager.getSubscription() : null; };
// What this phone chose before, or null.
export async function mine() { if (able() !== 'ok' || Notification.permission !== 'granted') return null; const s = await current(); if (!s) return null; const r = await ask('look', { endpoint: s.endpoint }); return r.in ? r : null; }
// Must be called straight from a tap: the browser asks its own question first, before anything else is waited for.
export async function turnOn(key, topics, teams) {
  const say = await Notification.requestPermission(); if (say !== 'granted') return say === 'denied' ? 'blocked' : 'closed';
  await navigator.serviceWorker.register(file(), { scope: '/' }); const r = await navigator.serviceWorker.ready, k = bytes(key); let s = await r.pushManager.getSubscription();
  if (s && !sameKey(s.options.applicationServerKey, k)) { await s.unsubscribe(); s = null; }
  // On a poor connection some phones never answer, so this waits 20 seconds and no longer.
  try { s ||= await Promise.race([r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k }), new Promise((_, no) => setTimeout(no, 20e3))]); if (!s.endpoint) throw 0; } catch { throw new Error('This browser could not turn notifications on. Check your connection, or try Chrome or Safari.'); }
  await ask('save', { sub: s.toJSON(), topics, teams }); return 'on';
}
export async function turnOff() { const s = await current(); if (!s) return; await ask('stop', { endpoint: s.endpoint }); await s.unsubscribe().catch(() => {}); }
// Putting JOFA on the Home Screen. Chrome says when it can, and the question waits here until someone has turned notifications on.
let offer = null; if (typeof window !== 'undefined') { addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; }); addEventListener('appinstalled', () => { offer = null; }); }
// "ask" when a button can do it, "menu" when the person does it from the browser's own menu, or nothing when it is there already.
export const addable = () => installed() || inApp() ? '' : offer ? 'ask' : android() && !('onbeforeinstallprompt' in window) ? 'menu' : '';
export async function addHome() { const o = offer; if (!o) return false; offer = null; await o.prompt(); return (await o.userChoice).outcome === 'accepted'; }
// Opening JOFA takes the number off its icon.
export const seen = () => { if (!document.hidden) navigator.clearAppBadge?.().catch(() => {}); };
// Closing the card keeps it away for four months.
const NAME = 'jofa-push', AWAY = 120 * 864e5; export const resting = () => { try { return Date.now() - Number(localStorage.getItem(NAME) || 0) < AWAY; } catch { return true; } }, rest = () => { try { localStorage.setItem(NAME, Date.now()); } catch { /* it asks again next time */ } };
