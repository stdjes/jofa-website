// Profile pictures of the people who sign in. They stay inside the admin: nothing public shows them, and only somebody signed in can open one.
import crypto from 'node:crypto';
import { db, tx } from '#platform';
import { all } from '../db.js';
import { Halt } from '../halt.js';
import { cleanImage } from './images.js';
const SIDE = 640, MOST = 4e5;
// Everybody may change their own. Only an owner may change somebody else's.
function whose(who, v) {
  if (v === 'me' || v === String(who.id)) return { id: who.id, name: who.name, self: true }; if (!who.owner) throw new Halt(403, 'Only an owner can change somebody else\'s picture.');
  const a = /^\d{1,9}$/.test(v || '') && all('SELECT id, name FROM admins WHERE id=?', +v)[0]; if (!a) throw new Halt(404, 'That person is not here.'); return a;
}
export const tags = () => Object.fromEntries(all('SELECT admin_id id, tag FROM admin_pics').map(p => [p.id, p.tag]));
export function put(who, buf, type, part, log) {
  const a = whose(who, part); if (!/^image\/(jpeg|png|webp)$/.test(type || '')) throw new Halt(415, 'Choose a picture.'); if (buf.length > MOST) throw new Halt(413, 'That picture is too large.');
  const img = cleanImage(buf), [w, h] = img.size; if (w !== h || w > SIDE) throw new Halt(422, 'Choose the picture again and crop it to a square.'); const tag = crypto.randomBytes(8).toString('hex');
  tx(() => { db.prepare('INSERT INTO admin_pics(admin_id, tag, type, body) VALUES(?,?,?,?) ON CONFLICT(admin_id) DO UPDATE SET tag=excluded.tag, type=excluded.type, body=excluded.body').run(a.id, tag, { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[img.ext], img.buf); if (!a.self) log(who, 'main', `${a.name}'s profile picture was changed`); }); return { id: a.id, tag };
}
export function drop(who, v, log) { const a = whose(who, v); tx(() => { if (db.prepare('DELETE FROM admin_pics WHERE admin_id=?').run(a.id).changes && !a.self) log(who, 'main', `${a.name}'s profile picture was removed`); }); return { id: a.id, tag: '' }; }
export function open(id, tag) { const p = all('SELECT type, body FROM admin_pics WHERE admin_id=? AND tag=?', id, tag)[0]; if (!p) throw new Halt(404, 'That picture is not here.'); return { type: p.type, body: Buffer.from(p.body) }; }
