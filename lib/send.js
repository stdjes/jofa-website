// Sends the emails that lib/mail.js has written. It uses Resend's web address for sending, and starts only when both
// MAIL_KEY (a secret key that can send and nothing else) and MAIL_FROM ("JOFA <hello@example.org>") are set.
import { db, later } from '#platform';
import { unlock } from './box.js';
import { guides } from '../dist/server/entry-server.js';
const KEY = process.env.MAIL_KEY || '', FROM = process.env.MAIL_FROM || '', TO = process.env.MAIL_URL || 'https://api.resend.com/emails';
export const SENDING = !!(KEY && FROM);
if (!SENDING && (KEY || FROM)) console.error('Emails are off: MAIL_KEY and MAIL_FROM are both needed');
const DAY = 864e5, RETRY = 600e3, STUCK = 420e3, WAITING = "status IN ('waiting','sending')"; // "sending" is left behind only if the site stopped halfway

// One email. The same key twice within a day never sends twice, so trying again is safe.
async function send(m, key) {
  const reply = db.prepare('SELECT email FROM details WHERE id=1').get()?.email;
  try {
    const r = await fetch(TO, { method: 'POST', signal: AbortSignal.timeout(15e3), headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': key }, body: JSON.stringify({ from: FROM, to: [m.to], subject: m.subject.replace(/\s+/g, ' '), text: m.text, ...(reply ? { reply_to: reply } : {}), ...(m.files ? { attachments: m.files.filter(f => !f.guide || guides[f.guide]).map(f => ({ filename: f.name, content: f.guide ? guides[f.guide] : Buffer.from(f.text).toString('base64') })) } : {}) }) });
    const why = (await r.json().catch(() => ({})))?.name; if (r.ok || why === 'invalid_idempotent_request') return 'sent'; // the second: it went out before
    console.error('email not sent', r.status, /^[a-z_]{1,60}$/.test(why || '') ? why : ''); // never the address or the words
    return r.status === 400 || r.status === 422 ? 'failed' : 'waiting';
  } catch (e) { console.error('email not sent', e.name); return 'waiting'; }
}
const open = (box, name) => { try { return unlock(box, name); } catch { return null; } };
// Up to 20 emails. Answers how long to wait before the next go, or 0 when nothing is left.
async function round() {
  const now = Date.now(); db.prepare('DELETE FROM post WHERE until<=?').run(now);
  db.prepare(`UPDATE mails SET status='late' WHERE ${WAITING} AND at<?`).run(new Date(now - 2 * DAY).toISOString());
  db.prepare(`UPDATE mails SET status='skipped' WHERE ${WAITING} AND kind='accepted' AND entry_id IN (SELECT id FROM entries WHERE status<>'accepted')`).run();
  // Sign-in links first: someone is waiting for them.
  for (const { id, until } of db.prepare(`SELECT id, until FROM post WHERE ${WAITING} ORDER BY id LIMIT 20`).all()) {
    const p = db.prepare('SELECT * FROM post WHERE id=? AND until=?').get(id, until); if (!p) continue; const m = open(p.box, `post ${p.admin_id} ${p.kind}`);
    const s = m ? await send(m, `post-${id}-${until}`) : 'failed'; if (s === 'waiting') return RETRY;
    db.prepare('DELETE FROM post WHERE id=? AND until=?').run(id, until); // it holds a private link, so no copy is kept
  }
  for (const { id } of db.prepare(`SELECT id FROM mails WHERE ${WAITING} ORDER BY id LIMIT 20`).all()) {
    if (!db.prepare(`UPDATE mails SET status='sending' WHERE id=? AND ${WAITING}`).run(id).changes) continue; // deleted a moment ago
    const p = db.prepare('SELECT * FROM mails WHERE id=?').get(id), m = open(p.box, `mail ${p.entry_id} ${p.kind}`), s = m ? await send(m, `mail-${id}-${p.at}`) : 'failed';
    db.prepare('UPDATE mails SET status=? WHERE id=?').run(s, id); if (s === 'waiting') return RETRY;
  }
  return db.prepare(`SELECT 1 FROM post WHERE ${WAITING} UNION SELECT 1 FROM mails WHERE ${WAITING}`).get() ? 1000 : 0;
}
let since = 0, again = false;
export async function deliver() {
  if (!SENDING) return; if (Date.now() - since < STUCK) { again = true; return; } // one at a time
  const mine = since = Date.now(); let wait = RETRY; try { do { again = false; wait = await round(); } while (again && !wait); } finally { if (since === mine) since = 0; if (wait) later(wait, deliver); }
}
// Called when an email is written. It goes a moment later, once the form or the person is safely stored.
export const soon = () => { if (SENDING) queueMicrotask(() => later(300, deliver)); };
export const start = () => { if (SENDING && db.prepare(`SELECT 1 FROM post WHERE ${WAITING} UNION SELECT 1 FROM mails WHERE ${WAITING}`).get()) soon(); };
