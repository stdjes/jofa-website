// The chat as this page knows it. One question to the site stays open until something is new, so messages arrive by themselves on every page of the admin.
import { useSyncExternalStore } from 'react';
import { call } from './kit.jsx';
const none = () => ({ ready: false, rows: [], out: [], team: [], tasks: [], pin: null, doing: [], n: 0, news: 0, newsTop: 0, seen: 0, me: 0, pics: {}, from: -1, more: false, lost: false, peek: null });
let s = none(), run = 0, stop = null, rev = -1, turn = ''; const ears = new Set(), set = p => { s = { ...s, ...p }; ears.forEach(f => f()); };
export const now = () => s, watch = f => { ears.add(f); return () => ears.delete(f); }, useChat = () => useSyncExternalStore(watch, now), pictures = (id, tag) => { const pics = { ...s.pics }; if (tag) pics[id] = tag; else delete pics[id]; set({ pics }); };
const top = l => l.reduce((n, r) => Math.max(n, r.id), 0), nap = ms => new Promise(r => setTimeout(r, ms));
const merge = (old, rows) => { const m = new Map(old.map(r => [r.id, r])); for (const r of rows) r.gone ? m.delete(r.id) : m.set(r.id, r); return [...m.values()].sort((a, b) => a.id - b.id); };
// The tone, for a message from someone else. Two open tabs make one sound between them.
const SOUND = 'jofa-chat-sound', HEARD = 'jofa-chat-heard'; let tone = null;
export const soundOn = () => { try { return localStorage.getItem(SOUND) !== 'off'; } catch { return true; } }, setSound = on => { try { localStorage.setItem(SOUND, on ? 'on' : 'off'); } catch { /* it stays as it was */ } set({}); if (on) ring(); };
const ready = () => tone ||= Object.assign(new Audio('/snd/chat.m4a'), { preload: 'auto' });
const ring = () => { const a = ready(); a.muted = false; a.currentTime = 0; a.play().catch(() => {}); };
const wake = () => { const a = ready(); a.muted = true; a.play().then(() => { a.pause(); a.currentTime = 0; a.muted = false; }, () => {}); }; // phones only allow a sound that a touch has started once
function arrived(l) {
  const last = l.at(-1); try { if (Number(localStorage.getItem(HEARD) || 0) >= last.id) return; localStorage.setItem(HEARD, last.id); } catch { /* then each tab makes its own */ }
  if (soundOn() && !(document.hidden && window.Notification?.permission === 'granted' && localStorage.getItem('jofa-admins-push') === 'on')) ring();
}
function take(d) {
  if (s.ready && !d.all && d.from !== s.from) { rev = -1; turn = ''; return; } // the older messages were just shown or hidden, so this page starts again
  const first = !s.ready, was = top(s.rows), rows = d.all ? d.rows : merge(s.rows, d.rows), news = first ? [] : d.rows.filter(r => !r.gone && r.id > was && r.by !== d.me); rev = d.rev; turn = d.turn;
  const got = new Set(rows.map(r => r.uid)); set({ ready: true, lost: false, rows, out: s.out.filter(o => !got.has(o.uid)), team: d.team, tasks: d.tasks, pin: d.pin, doing: d.doing, n: d.n, news: d.news, newsTop: d.newsTop, seen: Math.max(s.seen, d.seen), me: d.me, pics: JSON.stringify(d.pics) === JSON.stringify(s.pics) ? s.pics : d.pics, from: d.from, ...(d.all ? { more: d.more } : {}), ...(news.length ? { peek: news.at(-1) } : {}) });
  if (news.length) arrived(news);
}
const TAB = Math.random().toString(36).slice(2, 12), LONG = 30 * 6e4; let hidden = 0; const shown = () => document.visibilityState === 'visible', at = () => location.hash.slice(1, 80);
async function loop(me, out) {
  let fails = 0, quick = true;
  while (run === me) {
    if (!shown() && hidden && Date.now() - hidden > LONG) { await nap(3000); continue; } // a page left in the background for half an hour rests until someone looks at it
    const c = new AbortController(); stop = c; const t = setTimeout(() => c.abort(), 45e3);
    try { const d = await call('chatwait', { rev, turn, tab: TAB, here: shown(), at: at(), now: quick }, undefined, c.signal); if (run !== me) return; take(d); fails = 0; quick = false; await nap(150); }
    catch (e) { if (run !== me) return; if (e.need === 'signin') { set({ lost: true }); return out(e); } if (c.signal.aborted) { quick = false; continue; } if (++fails > 1) set({ lost: true }); quick = true; await Promise.race([nap(Math.min(30e3, 1500 * 2 ** fails)), new Promise(r => addEventListener('online', r, { once: true }))]); }
    finally { clearTimeout(t); }
  }
}
export function start(out) {
  const me = ++run; s = none(); rev = -1; turn = ''; set({}); loop(me, out); let t; const again = () => { clearTimeout(t); t = setTimeout(() => stop?.abort(), 250); }, see = () => { hidden = shown() ? 0 : Date.now(); stop?.abort(); };
  document.addEventListener('visibilitychange', see); addEventListener('hashchange', again); addEventListener('pointerdown', wake, { once: true });
  return () => { run++; stop?.abort(); clearTimeout(t); document.removeEventListener('visibilitychange', see); removeEventListener('hashchange', again); removeEventListener('pointerdown', wake); s = none(); };
}
export const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
export const own = new Map(); // what this page sent, so its own photo is not fetched back
const put = r => set({ rows: merge(s.rows, [r]), tasks: r.kind === 'task' ? s.tasks.some(t => t.id === r.id) ? s.tasks.map(t => t.id === r.id ? r : t) : [...s.tasks, r] : s.tasks, out: s.out.filter(o => o.uid !== r.uid) });
// Shows at once, greyed until the site has it. One that fails stays, with a button to try again.
export async function send(m) { const o = { uid: newId(), at: Date.now(), ...m, state: 'going' }; if (o.kind === 'photo') own.set(o.uid, URL.createObjectURL(o.blob)); set({ out: [...s.out.filter(x => x.uid !== o.uid), o] }); await push(o); }
async function push(o) {
  try { if (o.blob) for (let n = 0; n < o.parts; n++) await call('chatvoice', { part: `${o.uid}.${n}` }, o.blob.slice(n * SLICE, (n + 1) * SLICE, o.blob.type)); const { blob, state, why, at: _, answer, ...b } = o; put((await call('chatsend', { ...b, reply: o.reply ?? null })).row); }
  catch (e) { set({ out: s.out.map(x => x.uid === o.uid ? { ...x, state: 'failed', why: e.message } : x) }); }
}
export const SLICE = 17e5, retry = o => { set({ out: s.out.map(x => x.uid === o.uid ? { ...x, state: 'going' } : x) }); return push(o); }, forget = uid => set({ out: s.out.filter(x => x.uid !== uid) });
// For pop-ups, which stay open and say what is wrong.
export const make = async b => put((await call('chatsend', { uid: newId(), ...b })).row);
export const act = async (what, b) => { const r = await call(what, b); if (r.row) put(r.row); return r; };
export const drop = async r => { await call('chatdrop', { id: r.id }); set({ rows: s.rows.filter(x => x.id !== r.id), tasks: s.tasks.filter(x => x.id !== r.id), pin: s.pin?.id === r.id ? null : s.pin }); };
export const older = async () => { const d = await call('chatold', { before: s.rows[0]?.id ?? 1e15 }); set({ rows: merge(s.rows, d.rows), more: d.more }); };
let telling = 0; export function read() { const id = top(s.rows); if (!id || id <= s.seen || id <= telling || !shown()) return; telling = id; call('chatseen', { id }).then(() => set({ seen: Math.max(s.seen, id), n: 0 }), () => {}).finally(() => { telling = 0; }); }
export const clearNews = () => set({ news: 0 }), hidePeek = () => set({ peek: null });
