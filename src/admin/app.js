// JOFA Admins on a phone or computer: its chat notifications and its place on the Home Screen. Chat notifications are on unless the person turns them
// off, but every browser asks its own question first, and only after a tap. So the first tap in the chat brings that question up. The dashboard keeps its own sign-up, apart from the one the public website may have on the same phone.
import { call, HERE } from './kit.jsx';
import { able, addable, addHome, android, inApp, installed, phone, system } from '../push.js';
export { able, addHome, android, inApp, installed, phone, system };
// On Android the menu always has it, even when the browser does not offer it, for example because the public JOFA app is already there.
export const addWay = () => installed() || inApp() ? '' : addable() || (android() ? 'menu' : '');
const FILE = '/push-admins.js'; let rule; const file = () => window.trustedTypes ? (rule ||= trustedTypes.createPolicy('jofa-sw', { createScriptURL: s => { if (s !== FILE) throw new TypeError('Not allowed'); return s; } })).createScriptURL(FILE) : FILE;
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), sameKey = (a, b) => !!a && a.byteLength === b.length && new Uint8Array(a).every((x, i) => x === b[i]);
const reg = async () => { const r = await navigator.serviceWorker.getRegistration(HERE); return r && new URL(r.scope).pathname === HERE ? r : null; }, current = async () => (await reg())?.pushManager.getSubscription() ?? null;
const KEPT = 'jofa-admins-push', keep = v => { try { localStorage.setItem(KEPT, v); } catch { /* then it cannot be repaired by itself */ } }, kept = () => { try { return localStorage.getItem(KEPT); } catch { return null; } };
const bell = (act, body = {}) => call('chatbell', { do: act, ...body });
export async function isOn() { if (able() !== 'ok' || Notification.permission !== 'granted') return false; const s = await current(); return !!s && (await bell('look', { endpoint: s.endpoint })).in; }
async function join() {
  const r = await navigator.serviceWorker.register(file(), { scope: HERE }); if (!r.active) await new Promise((ok, no) => { const w = r.installing || r.waiting, t = setTimeout(no, 20e3); w?.addEventListener('statechange', () => w.state === 'activated' && (clearTimeout(t), ok())); });
  const k = bytes((await bell('key')).key); let s = await r.pushManager.getSubscription(); if (s && !sameKey(s.options.applicationServerKey, k)) { await s.unsubscribe(); s = null; }
  try { s ||= await Promise.race([r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k }), new Promise((_, no) => setTimeout(no, 20e3))]); } catch { throw new Error('This browser could not turn notifications on. Check your connection, or try Chrome or Safari.'); }
  await bell('save', { sub: s.toJSON() }); keep('on');
}
// Must be called straight from a tap: the browser asks its own question first, before anything else is waited for.
export async function turnOn() { const say = await Notification.requestPermission(); if (say !== 'granted') return say === 'denied' ? 'blocked' : 'closed'; try { await join(); } catch (e) { throw e?.message ? e : new Error('This browser could not turn notifications on. Try again in a minute.'); } return 'on'; }
export async function turnOff() { keep('off'); const s = await current(); if (!s) return; await bell('stop', { endpoint: s.endpoint }); await s.unsubscribe().catch(() => {}); }
// Runs quietly after signing in, wherever the browser already allows notifications, unless the person turned them off here. Signing out ends the sign-up
// on the site, so this makes it again too.
let healing; export const heal = () => healing ||= (async () => { if (kept() === 'off' || able() !== 'ok' || Notification.permission !== 'granted') return false; try { if (!await isOn()) await join(); return true; } catch { return false; } })().finally(() => { healing = null; });
// Whether the first tap in the chat should bring up the browser's question: not after "off" or the card's cross, and at most once in three days.
const ASKED = 'jofa-admins-asked'; export const toAsk = () => { try { return able() === 'ok' && Notification.permission === 'default' && kept() !== 'off' && !resting() && Date.now() - Number(localStorage.getItem(ASKED) || 0) > 3 * 864e5; } catch { return false; } }, askedNow = () => { try { localStorage.setItem(ASKED, Date.now()); } catch { /* toAsk says no when nothing can be kept */ } };
export async function test() { const s = await current(); return s ? (await bell('test', { endpoint: s.endpoint })).is : 'gone'; }
// Whether this phone or computer has the app: the person said so, the browser said it was added, or it was opened as the app. An iPhone keeps the app and
// Safari apart, so there only the person can say.
const HAVE = 'jofa-admins-have'; export const have = () => { try { return localStorage.getItem(HAVE) === '1'; } catch { return false; } }, gotIt = () => { try { localStorage.setItem(HAVE, '1'); } catch { /* it asks again next time */ } };
// The cross puts it away for three days.
const LATER = 'jofa-admins-later'; export const put = () => { try { return Date.now() - Number(localStorage.getItem(LATER) || 0) < 3 * 864e5; } catch { return true; } }, putAway = () => { try { localStorage.setItem(LATER, Date.now()); } catch { /* it asks again next time */ } };
if (installed()) gotIt(); addEventListener('appinstalled', () => { gotIt(); dispatchEvent(new Event('jofa-have')); });
// Closing the card keeps it away for a month, or three days in the app itself, where notifications are the point.
const NAME = 'jofa-admins-card'; export const resting = () => { try { return Date.now() - Number(localStorage.getItem(NAME) || 0) < (installed() ? 3 : 30) * 864e5; } catch { return true; } }, rest = () => { try { localStorage.setItem(NAME, Date.now()); } catch { /* it asks again next time */ } };
