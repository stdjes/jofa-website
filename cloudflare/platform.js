// The same as lib/platform.js, for Cloudflare: the database and the pictures added in the admin live inside
// a Durable Object, and the design files are served by Cloudflare itself.
import built from '../dist/client/.vite/manifest.json';

let model; // Cloudflare's own AI, if the site was given one
export const ai = { get ready() { return !!model; }, run: (name, input) => model.run(name, input) };
let storage; // the live database, handed over each time the site wakes up
const plain = v => v instanceof ArrayBuffer ? Buffer.from(v) : v;
const bind = v => ArrayBuffer.isView(v) ? v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength) : v;
const rows = (sql, a) => storage.sql.exec(sql, ...a.map(bind)).toArray().map(r => { for (const k in r) r[k] = plain(r[k]); return r; });
export const db = {
  exec(sql) { storage.sql.exec(sql); },
  prepare: sql => ({
    all: (...a) => rows(sql, a), get: (...a) => rows(sql, a)[0],
    run(...a) { rows(sql, a); const r = rows('SELECT last_insert_rowid() id, changes() n', [])[0]; return { lastInsertRowid: r.id, changes: r.n }; },
  }),
};
export function connect(s, m) {
  storage = s; model = m;
  db.exec(`CREATE TABLE IF NOT EXISTS upkeep(key TEXT PRIMARY KEY, value INTEGER NOT NULL) STRICT;
  CREATE TABLE IF NOT EXISTS pictures(name TEXT PRIMARY KEY, body BLOB NOT NULL) STRICT;`);
}
export const tx = fn => storage.transactionSync(fn);
export const version = () => db.prepare("SELECT value FROM upkeep WHERE key='version'").get()?.value ?? 0;
export const setVersion = n => db.prepare("INSERT INTO upkeep VALUES('version',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(n);

// The key, the private addresses and the first code are Cloudflare secrets. The site will not start without them.
const need = (name, ok) => { const v = process.env[name] || ''; if (!ok(v)) throw new Error(`The secret ${name} is missing or not right`); return v; };
const address = name => need(name, v => /^\/[a-z0-9-]{14,60}$/.test(v));
export const secret = () => Buffer.from(need('DATA_KEY', v => Buffer.from(v, 'base64').length >= 32), 'base64');
export const adminPath = () => address('ADMIN_PATH');
export const privatePath = () => { const p = address('PRIVATE_PATH'); if (p === adminPath()) throw new Error('The private pages and the admin need different addresses'); return p; };
export const firstCode = { read: () => need('SETUP_CODE', v => v.length >= 16).toUpperCase(), done() {} };
// Only for a private preview on a computer.
export const previewLink = () => '', previewDoor = () => '';
// Cloudflare gives the site one alarm. Emails and notifications share it: each keeps its own time in the database, and the alarm is set for the sooner one,
// so neither ever cancels the other. worker.js answers the alarm with "ring".
const wakes = () => db.prepare("SELECT key, value FROM upkeep WHERE key LIKE 'wake %' ORDER BY value").all(), aim = () => { const w = wakes()[0]; (w ? storage.setAlarm(w.value) : storage.deleteAlarm()).catch(e => console.error('no alarm', e.name)); };
const setWake = (job, at) => db.prepare('INSERT INTO upkeep VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(`wake ${job}`, at);
export const later = (ms, fn, job = 'mail') => { setWake(job, Date.now() + Math.round(ms)); aim(); };
// One job for each alarm, because every alarm may only make about 50 calls to other sites. If the site stops halfway, the job wakes again after seven minutes.
export async function ring(jobs) {
  const l = wakes(), job = l.length ? l[0].value <= Date.now() + 250 && l[0].key.slice(5) : 'mail', hold = Date.now() + 420e3; if (!job || !jobs[job]) return aim();
  setWake(job, hold); aim(); try { await jobs[job](); } finally { db.prepare('DELETE FROM upkeep WHERE key=? AND value=?').run(`wake ${job}`, hold); aim(); }
}
export const CLOCK = true; // the ten-minute clock in wrangler.jsonc wakes the site too
export const linkNote = { leave() {}, done() {} };
// As strong as the setting on a computer, in the smaller memory Cloudflare allows.
export const COST = { N: 2 ** 14, r: 8, p: 5, maxmem: 64 * 2 ** 20 };

// Pictures added in the admin. Each is under 1 MB, so they are kept, and backed up, with the database.
const MEDIA = /^[a-f0-9]{32}\.(webp|jpg|png)$/;
export const media = {
  async put(name, buf) { if (!MEDIA.test(name)) throw new Error('bad media name'); db.prepare('INSERT INTO pictures VALUES(?,?)').run(name, buf); },
  async get(name) { return MEDIA.test(name) ? db.prepare('SELECT body FROM pictures WHERE name=?').get(name)?.body ?? null : null; },
  async drop(name) { db.prepare('DELETE FROM pictures WHERE name=?').run(name); },
};
export const manifest = () => built;
export const staticFile = () => false; // Cloudflare answers these before the site is asked
