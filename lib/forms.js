// Receives form entries. Each one is checked, then locked with a key kept outside the database,
// so a copied database file alone does not reveal a child's details.
import crypto from 'node:crypto';
import { db, secret } from '#platform';
import { FORMS, TEAM_FORMS, check } from './fields.js';
import { Halt } from './halt.js';
const part = use => crypto.hkdfSync('sha256', secret(), '', 'jofa ' + use, 32);
const BOX = Buffer.from(part('entries')), SIGN = Buffer.from(part('form token'));
export function lock(o, about) { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', BOX, iv); c.setAAD(Buffer.from(about)); const b = Buffer.concat([c.update(JSON.stringify(o), 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]); }
export function unlock(box, about) { const b = Buffer.from(box), d = crypto.createDecipheriv('aes-256-gcm', BOX, b.subarray(0, 12)); d.setAAD(Buffer.from(about)); d.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')); }
// A signed pass shows the form was opened on this site a moment ago. Each pass stores one entry only.
const sign = s => crypto.createHmac('sha256', SIGN).update(s).digest('base64url');
export const pass = (now = Date.now()) => { const s = `${now.toString(36)}.${crypto.randomBytes(12).toString('base64url')}`; return `${s}.${sign(s)}`; };
function readPass(p, now) {
  const m = /^([a-z0-9]{6,12})\.([\w-]{16})\.([\w-]{43})$/.exec(typeof p === 'string' ? p : ''); if (!m) return null;
  const want = Buffer.from(sign(`${m[1]}.${m[2]}`)), got = Buffer.from(m[3]); if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return null;
  return { age: now - parseInt(m[1], 36), once: m[2] };
}
const DAY = 864e5, lagosDay = now => new Date(now + 36e5).toISOString().slice(0, 10);
export function receive(kind, body, now = Date.now()) {
  if (!Object.hasOwn(FORMS, kind)) throw new Halt(404, 'That form is not here.');
  if (!body || typeof body !== 'object' || Array.isArray(body) || !body.values || typeof body.values !== 'object' || Array.isArray(body.values)) throw new Halt(400, 'The form did not arrive whole. Try again.');
  const p = readPass(body.pass, now); if (!p || p.age < 2500 || p.age > DAY) return { status: 409, body: { error: 'One moment, then send it again.', pass: pass(now) } };
  // People never see this box. Programs that fill in everything do, and get a polite answer.
  if (body.website) return { status: 200, body: { ok: true } };
  const { clean, errors } = check(kind, body.values, lagosDay(now)); if (Object.keys(errors).length) return { status: 422, body: { error: 'Some answers need another look.', errors } };
  if (db.prepare('SELECT 1 FROM entries WHERE once=?').get(p.once)) return { status: 200, body: { ok: true } };
  if (db.prepare('SELECT count(*) n FROM entries WHERE sent>?').get(new Date(now - DAY).toISOString()).n >= 400) throw new Halt(429, 'We have had a lot of forms today. Please call us instead.');
  const team = TEAM_FORMS.includes(kind) ? db.prepare('SELECT id FROM teams WHERE slug=?').get(kind)?.id ?? null : null;
  db.prepare('INSERT INTO entries(kind, team_id, sent, once, box) VALUES(?,?,?,?,?)').run(kind, team, new Date(now).toISOString(), p.once, lock(clean, `${kind} ${p.once}`));
  return { status: 200, body: { ok: true } };
}
