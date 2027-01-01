// What the site needs from the machine it runs on. This one is for a computer or a normal
// server; cloudflare/platform.js will be the same thing for Cloudflare.
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { DATA_DIR, ROOT } from './paths.js';

fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 }); fs.chmodSync(DATA_DIR, 0o700);
const file = path.join(DATA_DIR, 'site.db');
export const db = new DatabaseSync(file);
db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000; PRAGMA secure_delete=ON; PRAGMA trusted_schema=OFF;');
for (const f of [file, file + '-wal', file + '-shm']) if (fs.existsSync(f)) fs.chmodSync(f, 0o600);
export function tx(fn) { db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } }
export const version = () => db.prepare('PRAGMA user_version').get().user_version;
export const setVersion = n => db.exec(`PRAGMA user_version=${Number(n)}`);

// The key that locks form entries. It is made once and kept beside the database, never in the code.
export function secret() {
  if (process.env.DATA_KEY) { const k = Buffer.from(process.env.DATA_KEY, 'base64'); if (k.length < 32) throw new Error('DATA_KEY needs at least 32 bytes'); return k; }
  const f = path.join(DATA_DIR, 'key'); try { fs.writeFileSync(f, crypto.randomBytes(32), { mode: 0o600, flag: 'wx' }); } catch (e) { if (e.code !== 'EEXIST') throw e; }
  const k = fs.readFileSync(f); if (k.length !== 32) throw new Error('The key file is damaged'); return k;
}
// Where the admin lives, and where the pages that are not on the website live. Each address is made up once, kept beside
// the database and never in the code, so it cannot be guessed or read on GitHub. To change one, delete its file and
// start the site again. Changing the private folder also stops every printed card and every election link.
const SECRET = /^\/[a-z0-9-]{14,60}$/;
function secretPath(file, given, make) {
  const f = path.join(DATA_DIR, file); let p = given;
  if (!p) { try { fs.writeFileSync(f, `/${make()}\n`, { mode: 0o600, flag: 'wx' }); } catch (e) { if (e.code !== 'EEXIST') throw e; } p = fs.readFileSync(f, 'utf8').trim(); }
  if (!SECRET.test(p)) throw new Error(`The address in ${file} must be / and then 14 to 60 small letters, numbers or dashes`); return p;
}
const letters = n => [...crypto.randomBytes(n)].map(b => 'abcdefghjkmnpqrstuvwxyz234567899'[b & 31]).join('');
export const adminPath = () => secretPath('admin-address.txt', process.env.ADMIN_PATH, () => letters(16).match(/.{4}/g).join('-'));
// The folder in front of /elections and /card. People outside the admin get these links, so it is never the admin's address.
export const privatePath = () => { const p = secretPath('private-address.txt', process.env.PRIVATE_PATH, () => letters(32)); if (p === adminPath()) throw new Error('The private pages and the admin need different addresses'); return p; };
// While a temporary link to the private pages is open on this computer, its address is kept here. Never used once the site has https.
export const previewLink = () => { try { return fs.readFileSync(path.join(DATA_DIR, 'preview-link.txt'), 'utf8').trim().match(/^(?:https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+){1,4}|http:\/\/localhost:\d{4,5})$/)?.[0] || ''; } catch { return ''; } };
// The full admin link of a private preview, with its key, so that links made in the admin open for someone who has never been there.
export const previewDoor = () => { try { return fs.readFileSync(path.join(DATA_DIR, 'preview-admin.txt'), 'utf8').trim().match(/^(?:https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+){1,4}|http:\/\/localhost:\d{4,5})\/\?team=[\w-]{16,60}$/)?.[0] || ''; } catch { return ''; } };
// How hard each password guess is made to be (64 MB of memory a time).
export const COST = { N: 2 ** 16, r: 8, p: 1, maxmem: 96 * 2 ** 20 };
// The first main admin proves the site is theirs with a code written beside the database.
const codeFile = path.join(DATA_DIR, 'first-code.txt');
export const firstCode = {
  read() { try { return fs.readFileSync(codeFile, 'utf8').trim(); } catch (e) { if (e.code !== 'ENOENT') throw e; } const c = [...crypto.randomBytes(16)].map(b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b & 31]).join('').match(/.{4}/g).join('-'); fs.writeFileSync(codeFile, c + '\n', { mode: 0o600 }); return c; },
  done() { fs.rmSync(codeFile, { force: true }); },
};
// Wakes the email sender or the notifications after a while. Each has its own timer, and only its latest call counts.
const timers = new Map(); export const later = (ms, fn, job = 'mail') => { clearTimeout(timers.get(job)); timers.set(job, setTimeout(fn, ms).unref()); };
export const CLOCK = false; // nothing else wakes the site by itself here
// While the site runs on a computer with no email, a forgotten password's link is left in this file. Only that computer can read it.
const linkFile = path.join(DATA_DIR, 'reset-link.txt');
export const linkNote = { leave(url) { fs.writeFileSync(linkFile, url + '\n', { mode: 0o600 }); }, done() { fs.rmSync(linkFile, { force: true }); } };
// The AI that turns speech into words and writes summaries. Only the site on Cloudflare has one. A test may hand in its own.
let model = null; export const ai = { get ready() { return !!model; }, run: (name, input) => model(name, input), use(fn) { model = fn; } };
// Pictures added in the admin. Names are made by the site, never taken from the upload.
const mediaDir = path.join(DATA_DIR, 'media'), MEDIA = /^[a-f0-9]{32}\.(webp|jpg|png)$/;
export const media = {
  async put(name, buf) { if (!MEDIA.test(name)) throw new Error('bad media name'); fs.mkdirSync(mediaDir, { recursive: true, mode: 0o700 }); fs.writeFileSync(path.join(mediaDir, name), buf, { mode: 0o600, flag: 'wx' }); },
  async get(name) { if (!MEDIA.test(name)) return null; try { return fs.readFileSync(path.join(mediaDir, name)); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } },
  async drop(name) { if (MEDIA.test(name)) fs.rmSync(path.join(mediaDir, name), { force: true }); },
};
// Files are listed once at start. A request can only ever match this list, never a path on disk.
const TYPES = { '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.m4a': 'audio/mp4', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const files = new Map(), dir = path.join(ROOT, 'dist/client');
if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) {
  const type = TYPES[path.extname(f.name)]; if (!f.isFile() || !type) continue;
  const full = path.join(f.parentPath, f.name), buf = fs.readFileSync(full), text = /\.(css|js|svg)$/.test(f.name);
  files.set('/' + path.relative(dir, full).split(path.sep).join('/'), { buf, br: text ? zlib.brotliCompressSync(buf) : null, type, tag: '"' + crypto.createHash('sha256').update(buf).digest('base64url').slice(0, 20) + '"' });
}
// The built page parts: which script and style the page needs.
export const manifest = () => JSON.parse(fs.readFileSync(path.join(dir, '.vite/manifest.json'), 'utf8'));

export function staticFile(req, res, url) {
  const f = files.get(url); if (!f) return false;
  const h = { 'Content-Type': f.type, ETag: f.tag, 'Cache-Control': url.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600', Vary: 'Accept-Encoding' };
  if (req.headers['if-none-match'] === f.tag) { res.writeHead(304, h); res.end(); return true; }
  // Phones ask for videos a piece at a time.
  if (f.type === 'video/mp4') {
    h['Accept-Ranges'] = 'bytes';
    const m = String(req.headers.range || '').match(/^bytes=(\d*)-(\d*)$/);
    if (m && (m[1] || m[2])) {
      const size = f.buf.length, start = m[1] ? +m[1] : Math.max(0, size - +m[2]), end = m[1] && m[2] ? Math.min(size - 1, +m[2]) : size - 1;
      if (start > end || start >= size) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); res.end(); return true; }
      res.writeHead(206, { ...h, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
      res.end(req.method === 'HEAD' ? undefined : f.buf.subarray(start, end + 1)); return true;
    }
  }
  const br = f.br && /\bbr\b/.test(req.headers['accept-encoding'] || ''), b = br ? f.br : f.buf;
  res.writeHead(200, { ...h, 'Content-Length': b.length, ...(br ? { 'Content-Encoding': 'br' } : {}) });
  res.end(req.method === 'HEAD' ? undefined : b); return true;
}
