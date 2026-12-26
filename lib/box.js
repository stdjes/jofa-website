// Locks private details with a key kept outside the database.
import crypto from 'node:crypto';
import { secret } from '#platform';
export const part = use => Buffer.from(crypto.hkdfSync('sha256', secret(), '', 'jofa ' + use, 32));
const BOX = part('entries');
export function lock(o, about) { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', BOX, iv); c.setAAD(Buffer.from(about)); const b = Buffer.concat([c.update(JSON.stringify(o), 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]); }
export function unlock(box, about) { const b = Buffer.from(box), d = crypto.createDecipheriv('aes-256-gcm', BOX, b.subarray(0, 12)); d.setAAD(Buffer.from(about)); d.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')); }
