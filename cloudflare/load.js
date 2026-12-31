// Brings the website's content over from the owner's computer, before anyone has signed up on the new site.
import { db, tx, media } from './platform.js';
import '../lib/db.js';
import { checkFirst, needsSetup } from '../lib/admin/auth.js';
import { limit } from '../lib/http.js';
import { TABLES } from './tables.js';
const no = error => ({ ok: false, error }), NAME = /^[a-z_0-9]+$/;
export async function load(code, part) {
  try { limit('load', 300, 900e3); } catch { return no('Too many tries. Wait 15 minutes.'); }
  if (!needsSetup() || !checkFirst(code)) return no('Not allowed.');
  if (part?.picture) { const { name, body } = part.picture; await media.drop(name); await media.put(name, Buffer.from(body, 'base64')); return { ok: true }; }
  const c = part?.content; if (!c || !TABLES.every(t => Array.isArray(c[t]))) return no('The content is not complete.');
  tx(() => {
    db.exec('PRAGMA defer_foreign_keys=ON'); // the tables point at each other, so links are checked once all are in
    for (const t of [...TABLES].reverse()) db.exec(`DELETE FROM ${t}`);
    for (const t of TABLES) for (const r of c[t]) { const k = Object.keys(r); if (!k.every(x => NAME.test(x))) throw new Error('bad column'); db.prepare(`INSERT INTO ${t}(${k.join(',')}) VALUES(${k.map(() => '?').join(',')})`).run(...Object.values(r)); }
    db.exec('DELETE FROM moves');
  });
  return { ok: true, counts: Object.fromEntries(TABLES.map(t => [t, db.prepare(`SELECT count(*) n FROM ${t}`).get().n])) };
}
