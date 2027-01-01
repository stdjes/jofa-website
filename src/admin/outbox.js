// Reports waiting on this phone. Each one is written here before it is sent, and removed once the site has it, so a weak connection never loses a report.
import { call } from './kit.jsx';
const open = () => new Promise((ok, no) => { const r = indexedDB.open('jofa-reports', 1); r.onupgradeneeded = () => r.result.createObjectStore('out', { keyPath: 'uid' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const use = async (mode, f) => { const d = await open(); try { return await new Promise((ok, no) => { const t = d.transaction('out', mode), r = f(t.objectStore('out')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
const ears = new Set(), tell = () => ears.forEach(f => f()); export const changed = f => { ears.add(f); return () => ears.delete(f); };
const memory = new Map(); // for a browser that keeps nothing, such as a private window
const sent = new Map(), gone = new Set(), safe = new Set(); // parts already on the site, recordings taken back, and recordings the site has saved
export const isSafe = uid => safe.has(uid);
const ids = new Map(); export const idOf = uid => ids.get(uid); // the site's own number for a report it has saved
const store = async x => { memory.set(x.uid, x); try { await use('readwrite', s => s.put(x)); x.only = 0; } catch { x.only = 1; /* it stays in memory while the page is open */ } };
// A recording is held as a draft the moment it ends, and becomes a full report when the person presses Send.
export async function hold(x) { const parts = await Promise.all(x.parts.map(async b => ({ type: b.type, data: await b.arrayBuffer() }))); await store({ ...x, parts }); }
export async function letGo(uid) { memory.delete(uid); try { await use('readwrite', s => s.delete(uid)); } catch { /* it was only in memory */ } }
// Taking a recording back: from this phone, and from the site if any of it is there.
export async function takeBack(uid) { const some = safe.has(uid) || sent.has(uid) || busy; if (some) await call('reportdrop', { uid }); gone.add(uid); await letGo(uid); if (some) tell(); }
export async function waiting(who) { let l = null; try { l = await use('readonly', s => s.getAll()); } catch { /* as above */ } return [...(l || []).map(x => memory.get(x.uid) || x), ...[...memory.values()].filter(x => x.only || !l)].filter((x, i, a) => x.who === who && a.findIndex(y => y.uid === x.uid) === i).sort((a, b) => a.wrote - b.wrote); }
let busy = null;
// Sends what is waiting, oldest first. Every part is sent once and remembered, so it carries on where it stopped. Answers what went wrong with the report asked about, if anything.
export async function post(who, uid) { while (busy) await busy.catch(() => {}); busy = go(who, uid); try { return await busy; } finally { busy = null; } }
async function go(who, uid) {
  let bad = null, n = 0;
  for (let x of await waiting(who)) {
    const f = x.form, tag = [x.parts.length, x.wrote, f.team, f.kind, f.match_id || 0].join('.');
    try {
      for (let i = sent.get(x.uid) ?? x.sent ?? 0; i < x.parts.length && !gone.has(x.uid); i++) { const r = await call('voice', { part: `${x.uid}.${i}.${tag}` }, new Blob([x.parts[i].data], { type: x.parts[i].type })); if (r.saved) safe.add(x.uid); sent.set(x.uid, i + 1); const now = memory.get(x.uid) || x; if (!gone.has(x.uid)) await store({ ...now, sent: i + 1 }); }
      x = memory.get(x.uid) || x; if (!gone.has(x.uid)) { ids.set(x.uid, (await call('reportsave', { ...x.form, uid: x.uid, parts: x.parts.length, wrote: x.wrote, ...(x.draft ? { auto: 1 } : {}) })).id); if (x.parts.length) safe.add(x.uid); }
      if (gone.has(x.uid)) { if (sent.has(x.uid)) await call('reportdrop', { uid: x.uid }); continue; }
      if (!memory.has(x.uid) || !!memory.get(x.uid).draft === !!x.draft) await letGo(x.uid); n++; // if Send was pressed meanwhile, the full report is still waiting here
    } catch (e) { if (e.need === 'parts') { sent.delete(x.uid); await store({ ...x, sent: 0 }); } if (!uid || uid === x.uid) bad = e; if (!e.lost && e.need !== 'signin' && e.need !== 'parts' && e.status < 500 && e.status !== 429) { if (uid !== x.uid) await store({ ...x, why: e.message }); continue; } break; }
  } if (n) tell(); return bad;
}
