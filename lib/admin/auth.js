// Who may enter the admin. A password, and a code from their phone too: always for owners, and for anyone else who has turned it on. Or a fingerprint or face on a phone they set up (keys.js).
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { db, COST, firstCode } from '#platform';
import { HTTPS } from '../config.js';
import { Halt } from '../halt.js';
import { lock, unlock } from '../box.js';
import { SENDING } from '../send.js';
import { log } from './kinds.js';
const scrypt = promisify(crypto.scrypt), sha = s => crypto.createHash('sha256').update(s).digest('hex');
export const same = (a, b) => { a = Buffer.from(a); b = Buffer.from(b); return a.length === b.length && crypto.timingSafeEqual(a, b); };
const IDLE = 24 * 3600e3, LIFE = 7 * 864e5, HALF = 10 * 60e3, FRESH = 15 * 60e3;
export const COOKIE = HTTPS ? '__Host-jofa' : 'jofa', DOOR = HTTPS ? '__Host-jofa-register' : 'jofa-register'; // the dashboard, and the register's own page
const LIVE = ['in', 'door']; // fully signed in. The other stages are half-way and last ten minutes.
// What an admin can be allowed to do. Main admins can do all of it, and only they can change it.
export const PERMS = ['fixtures', 'results', 'lineups', 'training', 'scan', 'register', 'events', 'players', 'coaches', 'news', 'photos', 'partners', 'forms', 'medical'];
// All that staff can ever be given. Players, coaches, partners, forms and medical notes are for owners and admins. Line-ups are for coaches too.
export const STAFF = ['fixtures', 'results', 'training', 'scan', 'register', 'events', 'news', 'photos'], COACH = ['lineups', ...STAFF];
export const mayGet = a => a.coach ? COACH : STAFF, permsOf = a => a.main ? PERMS : JSON.parse(a.perms).filter(p => mayGet(a).includes(p));
// What a person is called beside their name, wherever it shows. "title" is their tag: "Owner, Founder", "Admin, Media", "Head coach", "News". Without one: Owner, Admin, Coach or Staff.
export const roleOf = a => a.main ? (a.main === 2 ? 'Owner' : 'Admin') + (a.title && `, ${a.title}`) : a.coach ? !a.title ? 'Coach' : /coach/i.test(a.title) ? a.title : `Coach, ${a.title}` : a.title || 'Staff';

// Who needs the phone code as well: every owner, and everyone else who has turned it on in Settings.
export const twoStep = a => a.main === 2 || !!a.totp;
export const joined = id => { db.prepare('UPDATE admins SET joined=1, invite=NULL, invite_until=0 WHERE id=?').run(id); db.prepare("DELETE FROM post WHERE admin_id=? AND kind='welcome'").run(id); };
export const twoOff = id => db.prepare("UPDATE admins SET totp=NULL, totp_last=0, backup='[]' WHERE id=?").run(id);
export const pend = (key, box) => db.prepare('UPDATE logins SET pending=? WHERE token_hash=?').run(box, key);

// One password check at a time, so a flood of guesses cannot use up the memory.
let queue = Promise.resolve(), waiting = 0;
// An account moved here from a computer keeps the password it had, made with that computer's setting. A 1 in front of it says so.
const MOVED = { N: 2 ** 16, r: 8, p: 1, maxmem: 96 * 2 ** 20 }, isMoved = h => h?.length === 65 && h[0] === 1;
export const moved = h => Buffer.concat([Buffer.from([1]), h]);
function hash(pw, salt, cost = COST) {
  if (waiting > 20) throw new Halt(429, 'Busy right now. Try again in a minute.'); waiting++;
  const r = queue.then(() => scrypt(pw.normalize('NFKC'), salt, 64, cost)); queue = r.catch(() => {}).finally(() => { waiting--; }); return r;
}
export function weak(pw, about = '') {
  if (typeof pw !== 'string' || pw.length < 12) return 'Use at least 12 characters.';
  if (pw.length > 200) return 'Use fewer than 200 characters.';
  const low = pw.toLowerCase(), names = about.toLowerCase().split(/[^a-z0-9]+/).filter(x => x.length > 3);
  if (new Set(low).size < 6 || /password|jofa|johnny|football|academy|123456|qwerty|admin/.test(low) || names.some(n => low.includes(n))) return 'That password is easy to guess. Try four unrelated words.';
  return '';
}
export async function setPassword(id, pw) { const salt = crypto.randomBytes(32), h = await hash(pw, salt); unforget(id); db.prepare('UPDATE admins SET salt=?, hash=?, tries=CASE WHEN locked>? THEN tries ELSE 0 END WHERE id=?').run(salt, h, Date.now(), id); }
export async function checkPassword(a, pw) { const old = isMoved(a?.hash), h = await hash(typeof pw === 'string' ? pw.slice(0, 200) : '', a?.salt || Buffer.alloc(32), old ? MOVED : COST); return !!a?.hash && same(h, old ? a.hash.subarray(1) : a.hash); }

export const person = id => db.prepare('SELECT * FROM admins WHERE id=?').get(id);
export const byLogin = l => typeof l === 'string' ? db.prepare('SELECT * FROM admins WHERE login=? AND active=1').get(l.trim().toLowerCase()) : undefined;
export const anyone = () => !!db.prepare('SELECT 1 FROM admins WHERE joined=1 LIMIT 1').get();
// Five wrong tries lock an account until an owner unlocks it, or an admin for staff. Nothing the person holds opens it: not a new
// password, not a code, not biometrics, because someone else may have their phone. The one exception is an owner with no other owner
// free to unlock them, or nobody could ever get in again. They choose a new password with the emailed link and the code from their
// phone. Until the website can send emails, their lock ends by itself after 15 minutes instead.
const TRIES = 5, SHUT = 9e15;
export const resting = a => a.locked > Date.now();
export const alone = a => a.main === 2 && !db.prepare('SELECT 1 FROM admins WHERE main=2 AND active=1 AND joined=1 AND totp IS NOT NULL AND locked<? AND id<>?').get(Date.now(), a.id);
export const barred = a => resting(a) && !alone(a); // from choosing a new password
export function miss(a, mail = SENDING) {
  const n = db.prepare('UPDATE admins SET tries=tries+1 WHERE id=? RETURNING tries').get(a.id)?.tries; if (!(n >= TRIES)) return n;
  const shut = mail || !alone(a); db.prepare('UPDATE admins SET locked=? WHERE id=?').run(shut ? SHUT : Date.now() + 15 * 60e3, a.id);
  if (n === TRIES) log({ id: null, name: 'The website' }, 'main', `${a.name}'s account was locked after five wrong tries`); return n;
}
// What the person sees. It is the same for an email with no account, and does not mention a new password, only who can help.
export const CLOSED = 'This account is paused after 5 wrong tries. Contact an owner or admin.';
export const used = (n, what) => n >= TRIES ? CLOSED : `${what} is not right. You have used ${n} of ${TRIES} tries. After ${TRIES} wrong tries, your account will be paused.`;
const part = s => sha('guess ' + s);
export function wrong(login, a, rest) {
  if (rest) return CLOSED; if (a) return used(miss(a), 'That email or password'); const now = Date.now(), k = part(String(login ?? '').trim().toLowerCase().slice(0, 200));
  db.prepare('DELETE FROM guesses WHERE at<?').run(now - 30 * 864e5); db.prepare('DELETE FROM guesses WHERE login_hash IN (SELECT login_hash FROM guesses ORDER BY at DESC LIMIT -1 OFFSET 5000)').run();
  return used(db.prepare('INSERT INTO guesses VALUES(?,1,?) ON CONFLICT(login_hash) DO UPDATE SET n=n+1, at=excluded.at RETURNING n').get(k, now).n, 'That email or password');
}
export const clearMiss = id => db.prepare('UPDATE admins SET tries=0, locked=0 WHERE id=?').run(id);
export const clearTries = id => db.prepare('UPDATE admins SET tries=0 WHERE id=? AND locked<?').run(id, Date.now());

// First run: a code only the site's owner can read proves the setup is theirs.
export function checkFirst(c) { if (anyone()) { firstCode.done(); return false; } return typeof c === 'string' && same(sha(c.trim().toUpperCase()), sha(firstCode.read())); }
export const needsSetup = () => { if (anyone()) { firstCode.done(); return false; } firstCode.read(); return true; };

// Sessions. The browser holds a random token; the database holds only its fingerprint.
export function start(id, stage, agent, extra = null) {
  const token = crypto.randomBytes(32).toString('base64url'), now = Date.now(); sweep(now);
  db.prepare('INSERT INTO logins(token_hash, admin_id, stage, created, seen, strong, agent, pending) VALUES(?,?,?,?,?,?,?,?)').run(sha(token), id, stage, now, now, stage === 'in' ? now : 0, (stage.startsWith('door') ? 'Register page, ' : '') + device(agent), extra); return token;
}
const sweep = now => db.prepare("DELETE FROM logins WHERE seen<? OR created<? OR (stage NOT IN ('in','door') AND created<?)").run(now - IDLE, now - LIFE, now - HALF);
export function device(ua = '') { const s = String(ua), b = /Edg\//.test(s) ? 'Edge' : /OPR\//.test(s) ? 'Opera' : /Firefox\//.test(s) ? 'Firefox' : /Chrome\//.test(s) ? 'Chrome' : /Safari\//.test(s) ? 'Safari' : 'A browser', o = /iPhone/.test(s) ? 'iPhone' : /iPad/.test(s) ? 'iPad' : /Android/.test(s) ? 'Android' : /Mac OS/.test(s) ? 'Mac' : /Windows/.test(s) ? 'Windows' : 'a computer'; return `${b} on ${o}`; }
// A register sign-in never opens the dashboard, and a dashboard sign-in never opens the register, even if someone moves the token across.
// "quiet" is for the chat asking by itself, which must not keep a forgotten sign-in open.
export function session(req, door = false, quiet = false) {
  const m = String(req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith((door ? DOOR : COOKIE) + '=')), token = m && m.slice((door ? DOOR : COOKIE).length + 1); if (!token || token.length !== 43) return null;
  const key = sha(token), s = db.prepare('SELECT l.*, a.name, a.login, a.main, a.coach, a.title, a.perms, a.active, a.totp FROM logins l JOIN admins a ON a.id=l.admin_id WHERE l.token_hash=?').get(key), now = Date.now(); if (!s || s.stage.startsWith('door') !== door) return null;
  if (!s.active || now - s.seen > IDLE || now - s.created > (LIVE.includes(s.stage) ? LIFE : HALF)) { end(key); return null; }
  if (!quiet && now - s.seen > 60e3) db.prepare('UPDATE logins SET seen=? WHERE token_hash=?').run(now, key);
  const perms = permsOf(s);
  return { key, id: s.admin_id, stage: s.stage, name: s.name, login: s.login, main: s.main > 0, owner: s.main === 2, title: s.title, role: roleOf(s), perms, can: p => perms.includes(p), fresh: now - s.strong < FRESH, pending: s.pending, agent: s.agent, code: twoStep(s), csrf: crypto.createHmac('sha256', token).update('csrf').digest('base64url') };
}
export const end = key => db.prepare('DELETE FROM logins WHERE token_hash=?').run(key);
export const endAll = (id, but = '') => db.prepare('DELETE FROM logins WHERE admin_id=? AND token_hash<>?').run(id, but);
export const refresh = key => db.prepare('UPDATE logins SET strong=? WHERE token_hash=?').run(Date.now(), key);
export const cookie = (v, age = LIFE / 1000, name = COOKIE) => `${name}=${v}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${HTTPS ? '; Secure' : ''}`;

// Two-step codes (RFC 6238), which every authenticator app understands.
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const newTotp = () => [...crypto.randomBytes(32)].map(b => A[b & 31]).join('');
export function totpAt(secret, step) {
  let bits = ''; for (const c of secret) bits += A.indexOf(c).toString(2).padStart(5, '0');
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', Buffer.from(bits.match(/.{8}/g).map(b => parseInt(b, 2)))).update(msg).digest(), o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
export function totpStep(secret, code, last = 0) { const c = typeof code === 'string' ? code.replace(/\s/g, '') : ''; if (!/^\d{6}$/.test(c)) return 0; const now = Math.floor(Date.now() / 30000); for (const s of [now, now - 1, now + 1]) if (s > last && same(totpAt(secret, s), c)) return s; return 0; }
export const keep = (id, secret, step) => { db.prepare('UPDATE admins SET totp=?, totp_last=? WHERE id=?').run(lock(secret, `totp ${id}`), step, id); joined(id); };
export function newBackup(id) { const codes = Array.from({ length: 8 }, () => String(crypto.randomInt(1e10)).padStart(10, '0')); db.prepare('UPDATE admins SET backup=? WHERE id=?').run(JSON.stringify(codes.map(sha)), id); return codes.map(c => c.slice(0, 5) + '-' + c.slice(5)); }
// A fresh code from the app, or an unused backup code. Either is used up here.
export function second(id, code) {
  const a = person(id); if (!a?.totp) return ''; const step = totpStep(unlock(a.totp, `totp ${id}`), code, a.totp_last);
  if (step) { db.prepare('UPDATE admins SET totp_last=? WHERE id=?').run(step, id); return 'app'; }
  const c = typeof code === 'string' ? code.replace(/[\s-]/g, '') : ''; if (!/^\d{10}$/.test(c)) return '';
  const list = JSON.parse(a.backup), k = list.findIndex(h => same(h, sha(c))); if (k < 0) return ''; list.splice(k, 1); db.prepare('UPDATE admins SET backup=? WHERE id=?').run(JSON.stringify(list), id); return 'backup';
}
// Forgotten passwords. The link lasts 30 minutes and works once. Asking changes nothing by itself, so nobody can be locked out by it.
// Someone who has never finished joining needs a link from an owner instead.
const canReset = a => !!a?.active && !!a.hash && !!a.joined && (!twoStep(a) || !!a.totp);
export function forget(a, mail) {
  db.prepare('DELETE FROM resets WHERE until<?').run(Date.now()); if (!canReset(a)) return ''; const t = crypto.randomBytes(32).toString('base64url');
  db.prepare("INSERT INTO resets(admin_id, token_hash, until) VALUES(?,?,?) ON CONFLICT(admin_id) DO UPDATE SET token_hash=excluded.token_hash, until=excluded.until").run(a.id, sha(t), Date.now() + 30 * 60e3); mail(t, Date.now() + 30 * 60e3); return t;
}
export function forgotten(t) { const a = typeof t === 'string' && t.length === 43 ? db.prepare('SELECT a.* FROM resets r JOIN admins a ON a.id=r.admin_id WHERE r.token_hash=? AND r.until>?').get(sha(t), Date.now()) : undefined; return canReset(a) ? a : undefined; }
// True only for the first to use it.
export const unforget = id => { db.prepare("DELETE FROM post WHERE admin_id=? AND kind='reset'").run(id); return db.prepare('DELETE FROM resets WHERE admin_id=?').run(id).changes === 1; };
// A link for a new person, or for someone who lost their phone. It works once, for two days.
export function invite(id) { const t = crypto.randomBytes(32).toString('base64url'); db.prepare("UPDATE admins SET joined=0, invite=?, invite_until=?, salt=NULL, hash=NULL, totp=NULL, totp_last=0, backup='[]', tries=0, locked=0 WHERE id=?").run(sha(t), Date.now() + 2 * 864e5, id); db.prepare('DELETE FROM passkeys WHERE admin_id=?').run(id); unforget(id); endAll(id); return t; }
export const invited = t => typeof t === 'string' && t.length === 43 ? db.prepare('SELECT * FROM admins WHERE invite=? AND invite_until>? AND active=1').get(sha(t), Date.now()) : undefined;
