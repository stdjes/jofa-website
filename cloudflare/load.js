// Brings the website's content over from the owner's computer, before anyone has signed up on the new site.
import { db, tx, media } from './platform.js';
import '../lib/db.js';
import { checkFirst, needsSetup, moved } from '../lib/admin/auth.js';
import { lock } from '../lib/box.js';
import { limit } from '../lib/http.js';
import { TABLES } from './tables.js';
import { start as watch } from '../lib/push.js';
const no = error => ({ ok: false, error }), NAME = /^[a-z_0-9]+$/;
export async function load(code, part) {
  try { limit('load', 300, 900e3); } catch { return no('Too many tries. Wait 15 minutes.'); }
  if (!needsSetup() || !checkFirst(code)) return no('Not allowed.');
  if (part?.picture) { const { name, body } = part.picture; await media.drop(name); await media.put(name, Buffer.from(body, 'base64')); return { ok: true }; }
  if (part?.accounts) return accounts(part.accounts);
  const c = part?.content; if (!c || !TABLES.every(t => Array.isArray(c[t]))) return no('The content is not complete.');
  tx(() => {
    db.exec('PRAGMA defer_foreign_keys=ON'); // the tables point at each other, so links are checked once all are in
    for (const t of [...TABLES].reverse()) db.exec(`DELETE FROM ${t}`);
    for (const t of TABLES) for (const r of c[t]) { const k = Object.keys(r); if (!k.every(x => NAME.test(x))) throw new Error('bad column'); db.prepare(`INSERT INTO ${t}(${k.join(',')}) VALUES(${k.map(() => '?').join(',')})`).run(...Object.values(r)); }
    db.exec('DELETE FROM moves'); db.exec('DELETE FROM push_items'); db.exec("DELETE FROM switches WHERE name='pushed'");
  });
  watch(); // content that came over is not news, so nobody is notified about it
  return { ok: true, counts: Object.fromEntries(TABLES.map(t => [t, db.prepare(`SELECT count(*) n FROM ${t}`).get().n])) };
}
// The people who sign in, with the passwords and phone codes they already use. This closes the first sign-up, so it comes last.
// Fingerprints and faces only work at the address they were made for, so they stay behind.
function accounts(list) {
  if (!Array.isArray(list) || !list.some(a => a.main === 2 && a.active === 1 && a.totp)) return no('One of the accounts must be an owner with phone codes.');
  tx(() => {
    db.exec('DELETE FROM logins'); db.exec('DELETE FROM admins');
    for (const a of list) {
      const salt = Buffer.from(a.salt, 'base64'), hash = Buffer.from(a.hash, 'base64'); if (salt.length !== 32 || hash.length !== 64) throw new Error('bad account');
      db.prepare('INSERT INTO admins(id, name, login, main, perms, active, salt, hash, totp, totp_last, backup, created, title, coach, joined) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)')
        .run(a.id, a.name, a.login, a.main, a.perms, a.active, salt, moved(hash), a.totp ? lock(a.totp, `totp ${a.id}`) : null, a.totp_last, a.backup, a.created, a.title, a.coach ?? 0);
    }
  });
  return { ok: true, accounts: list.length };
}
