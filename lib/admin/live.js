// Keeps the chat live. A page asks "anything new?" and the question waits here until there is, for up to 25 seconds. Then the page asks again.
// Nothing here is kept: who is here now, and what they are working on, is forgotten when the site rests.
import crypto from 'node:crypto';
const HOLD = 25e3, HERE = 40e3, EACH = 8, boot = crypto.randomBytes(4).toString('hex'); let n = 0; const waiting = new Set(), seen = new Map();
export const turn = () => `${boot}.${n}`;
export function poke() { n++; for (const w of [...waiting]) w.done(); }
// Waits for the next change. One person's oldest question is let go when they have too many open.
export function hold(id, ms = HOLD) {
  const mine = [...waiting].filter(w => w.id === id); if (mine.length >= EACH) mine[0].done();
  return new Promise(ok => { const w = { id, done() { clearTimeout(t); waiting.delete(w); ok(); } }, t = setTimeout(w.done, ms); waiting.add(w); });
}
// One open page is "tab", and "key" is the sign-in it belongs to. Pages are counted one by one, so a hidden page never argues with a visible one of the same person.
export function mark(key, tab, id, at, doing, now = Date.now()) {
  const k = `${key} ${tab}`, was = seen.get(k), before = now0(id, now); for (const [x, v] of seen) if (v.now < now - 2 * HERE) seen.delete(x);
  if (at) seen.set(k, { key, id, now, doing, since: was?.doing === doing ? was.since : now }); else seen.delete(k); if (before !== now0(id, now)) poke();
}
const now0 = (id, now) => here(id, now) + ' ' + [...new Set(work(now).filter(v => v.id === id).map(v => v.doing))].sort().join();
export const here = (id, now = Date.now()) => [...seen.values()].some(v => v.id === id && v.now > now - HERE);
export const looking = (key, now = Date.now()) => [...seen.values()].some(v => v.key === key && v.now > now - HERE);
export const work = (now = Date.now()) => [...seen.values()].filter(v => v.doing && v.now > now - HERE);
export const away = key => { let some = false; for (const [k, v] of seen) if (v.key === key) some = seen.delete(k); if (some) poke(); };
