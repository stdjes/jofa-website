// Fingerprint and Face ID sign-in (the web standard called passkeys). The finger or face is checked by the
// phone and never leaves it. The phone then signs a one-time question; only its public half is kept here.
import crypto from 'node:crypto';
import { db } from '#platform';
import { KEY_SITES } from '../config.js';
import { Halt } from '../halt.js';
import { part } from '../box.js';
const RPS = [...new Set(KEY_SITES.values())], sha = s => crypto.createHash('sha256').update(s).digest(), ASK = 3 * 60e3, MOST = 6;
const no = (m = 'That did not work. Try again, or use your password.') => { throw new Halt(401, m); };
const bytes = (v, max) => { if (typeof v !== 'string' || !v || v.length > max || !/^[\w-]+$/.test(v)) no(); return Buffer.from(v, 'base64url'); };

// A question works once, for three minutes, for one purpose and (once signed in) one person.
export function ask(use, id = 0) {
  const now = Date.now(); db.prepare('DELETE FROM asks WHERE until<?').run(now); if (id) db.prepare('DELETE FROM asks WHERE admin_id=? AND purpose=?').run(id, use);
  if (db.prepare('SELECT count(*) n FROM asks').get().n > 2000) throw new Halt(429, 'Busy right now. Try again in a minute.');
  const c = crypto.randomBytes(32); db.prepare('INSERT INTO asks VALUES(?,?,?,?)').run(sha(c).toString('hex'), use, id, now + ASK); return c.toString('base64url');
}
// What the phone needs to answer: the question, and the names this site's keys are made for.
export const question = (use, id = 0) => ({ challenge: ask(use, id), rps: RPS });
// What the browser says it was asked, by whom, and on which site.
function clientData(raw, type, use, id) {
  let c; try { c = JSON.parse(raw.toString('utf8')); } catch { no(); }
  if (c?.type !== type || !KEY_SITES.has(c.origin) || c.crossOrigin === true || typeof c.challenge !== 'string') no();
  const n = db.prepare('DELETE FROM asks WHERE hash=? AND purpose=? AND admin_id=? AND until>=?').run(sha(Buffer.from(c.challenge, 'base64url')).toString('hex'), use, id, Date.now()).changes; if (!n) no('That took too long. Try again.'); return KEY_SITES.get(c.origin);
}
// The phone's own statement: made for this site, with the person present and their finger, face or phone lock checked.
function statement(b, rp) { if (b.length < 37 || !b.subarray(0, 32).equals(sha(rp))) no(); if ((b[32] & 5) !== 5) no('Your phone did not check your finger, face or phone lock.'); return { flags: b[32], count: b.readUInt32BE(33) }; }

export const list = id => db.prepare('SELECT id, name, created, used FROM passkeys WHERE admin_id=? ORDER BY id').all(id);
export const creds = id => db.prepare('SELECT cred FROM passkeys WHERE admin_id=?').all(id).map(k => k.cred);
export function options(a) {
  if (list(a.id).length >= MOST) throw new Halt(409, `You have ${MOST} devices already. Remove one first.`);
  return { ...question('add', a.id), rp: { name: 'JOFA' }, user: { id: crypto.createHmac('sha256', part('passkey user')).update(`${a.id} ${a.created}`).digest('base64url'), name: a.login, displayName: a.name }, not: creds(a.id) };
}
export function add(a, b, device) {
  const rp = clientData(bytes(b.client, 4000), 'webauthn.create', 'add', a.id), auth = bytes(b.auth, 8000), s = statement(auth, rp), id = bytes(b.id, 1400), der = bytes(b.key, 1600);
  if (!(s.flags & 64) || auth.length < 55 + id.length || auth.readUInt16BE(53) !== id.length || !auth.subarray(55, 55 + id.length).equals(id)) no();
  let k; try { k = crypto.createPublicKey({ key: der, format: 'der', type: 'spki' }); } catch { no(); }
  if (!(k.asymmetricKeyType === 'ec' && k.asymmetricKeyDetails.namedCurve === 'prime256v1') && !(k.asymmetricKeyType === 'rsa' && k.asymmetricKeyDetails.modulusLength >= 2048)) no('This device uses a kind of key we do not accept.');
  if (db.prepare('SELECT 1 FROM passkeys WHERE cred=?').get(b.id)) throw new Halt(409, 'This device is already set up.'); if (list(a.id).length >= MOST) no();
  db.prepare('INSERT INTO passkeys(admin_id, cred, key, count, name, created) VALUES(?,?,?,?,?,?)').run(a.id, b.id, der, s.count, device, new Date().toISOString());
}
// Gives the account the signed answer belongs to, or stops.
export function check(b, use, only = 0) {
  const raw = bytes(b.client, 4000), auth = bytes(b.auth, 4000), sig = bytes(b.sig, 1400); bytes(b.id, 1400); const rp = clientData(raw, 'webauthn.get', use, only);
  const k = db.prepare('SELECT * FROM passkeys WHERE cred=?').get(b.id); if (!k || (only && k.admin_id !== only)) throw Object.assign(new Halt(401, 'This device is not set up for sign-in. Use your password, then set it up in My account.'), { need: 'setup' });
  const s = statement(auth, rp); let good = false; try { good = crypto.verify('sha256', Buffer.concat([auth, sha(raw)]), crypto.createPublicKey({ key: Buffer.from(k.key), format: 'der', type: 'spki' }), sig); } catch { /* not a signature */ } if (!good) no();
  // Phones that count their signatures must always count upwards. One that goes back may have been copied.
  if ((s.count || k.count) && s.count <= k.count) no('This device could not be trusted. Use your password.');
  db.prepare('UPDATE passkeys SET count=?, used=? WHERE id=?').run(s.count, new Date().toISOString(), k.id); return k.admin_id;
}
export const forget = (admin, id) => Number.isSafeInteger(id) ? db.prepare('DELETE FROM passkeys WHERE id=? AND admin_id=?').run(id, admin).changes : 0;
// After the password: whether this person has a fingerprint or face set up, which is asked for before the code.
export const second = id => ({ stage: 'code', touch: creds(id).length > 0 });
export const askSecond = id => ({ ...question('second', id), only: creds(id) });
