// Copies the website's content from this computer to the new site, before its first owner signs up.
//   SETUP_CODE=... ADMIN_PATH=/... node cloudflare/copy.js https://address
// Made-up samples stay behind, with anything that belongs to them. SHOW_SAMPLES=1 brings them too, to a workers.dev test address only.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DATA_DIR } from '../lib/paths.js';
import { TABLES } from './tables.js';
// ACCOUNTS=1 brings the people who sign in as well, and closes the first sign-up.
const to = process.argv[2], { SETUP_CODE, ADMIN_PATH } = process.env; if (!to || !SETUP_CODE || !ADMIN_PATH) { console.error('Give the address, SETUP_CODE and ADMIN_PATH.'); process.exit(1); }
const db = new DatabaseSync(path.join(DATA_DIR, 'site.db'), { readOnly: true }), content = Object.fromEntries(TABLES.map(t => [t, db.prepare(`SELECT * FROM ${t}`).all()])); db.close();
const samples = process.env.SHOW_SAMPLES === '1' && new URL(to).hostname.endsWith('.workers.dev');
if (!samples) for (const t of TABLES) if (t !== 'clubs') content[t] = content[t].filter(r => !r.sample);
const has = t => new Set(content[t].map(r => r.id)), matches = has('matches'), sessions = has('sessions'), used = new Set(content.matches.map(m => m.club_id));
content.lineup = content.lineup.filter(l => matches.has(l.match_id)); content.cancels = content.cancels.filter(c => sessions.has(c.session_id)); content.clubs = content.clubs.filter(c => samples || !c.sample || used.has(c.id));
const send = async part => { const r = await fetch(to.replace(/\/$/, '') + ADMIN_PATH + '/load', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Setup-Code': SETUP_CODE }, body: JSON.stringify(part) }), o = await r.json().catch(() => ({ error: `The site answered ${r.status}` })); if (!o.ok) { console.error(o.error); process.exit(1); } return o; };
const names = [...new Set(JSON.stringify(content).match(/\b[0-9a-f]{32}\.(?:webp|jpg|png)\b/g))].filter(f => fs.existsSync(path.join(DATA_DIR, 'media', f)));
for (const name of names) await send({ picture: { name, body: fs.readFileSync(path.join(DATA_DIR, 'media', name)).toString('base64') } });
console.log((await send({ content })).counts, `${names.length} pictures`);
if (process.env.ACCOUNTS === '1') {
  const { db: here } = await import('../lib/platform.js'), { unlock } = await import('../lib/box.js');
  const accounts = here.prepare('SELECT id, name, login, main, perms, active, salt, hash, totp, totp_last, backup, created, title, coach FROM admins WHERE joined=1 AND hash IS NOT NULL').all()
    .map(a => ({ ...a, salt: Buffer.from(a.salt).toString('base64'), hash: Buffer.from(a.hash).toString('base64'), totp: a.totp && unlock(a.totp, `totp ${a.id}`) }));
  console.log(`${(await send({ accounts })).accounts} accounts`);
}
