// The emails JOFA sends to people who fill in a form. Each one is written and stored, locked, the moment it is due.
// Sending is connected when the site moves to its hosting. The sender must skip any email over two days old, and an
// "accepted" email whose form is no longer accepted.
// An email can be read by anyone who opens the inbox, so none of them holds a child's name, age, medical notes or answers.
import { db } from '#platform';
import { lock, unlock } from './box.js';
import { TEAM_FORMS } from './fields.js';
const first = s => String(s || '').trim().split(/\s+/)[0] || 'there';
const row = (sql, ...a) => db.prepare(sql).get(...a);
const sign = () => { const d = row('SELECT phone, email FROM details WHERE id=1'); return `Kind regards,\nJohnny Football Academy (JOFA)\n${d.phone}\n${d.email}`; };
const teamName = k => row('SELECT name FROM teams WHERE slug=?', k)?.name || 'JOFA';
const WORDS = {
  'team received': v => [`We have received your JOFA ${v.team} registration`, `Thank you for registering ${v.own ? '' : 'your child '}with JOFA ${v.team}. Your form has reached us safely.\n\nWhat happens next:\n1. The ${v.team} coach reads your form.\n2. The coach calls ${v.own ? 'you' : 'you, on the number you gave us,'} to answer your questions and agree a day for the first session.\n3. We email you when the place is confirmed.\n\nFor the first session, please bring boots, long socks, shin pads and a full bottle of water with the player's name on it.\n\nIf anything on your form needs to change, reply to this email or call us.`],
  'team accepted': v => [`Your place with JOFA ${v.team} is confirmed`, `Good news. ${v.own ? 'Your place' : "Your child's place"} with JOFA ${v.team} is confirmed, and we are pleased to welcome you to the academy.\n\nThe weekly timetable is on the Training page of our website, and any change shows there first. If you have not yet agreed a day for the first session, the coach will call you.\n\nPlease arrive a few minutes early, with boots, long socks, shin pads and water.`],
  'partner received': () => ['Thank you for offering to partner with JOFA', 'Thank you for getting in touch about partnering with Johnny Football Academy. We have received your message.\n\nSomeone from our team will reach out to you to talk about how you would like to help and what it would mean for our young players.\n\nWe look forward to having you on board.'],
  'partner accepted': () => ['Welcome on board as a JOFA partner', 'We are pleased to confirm our partnership. Your support helps young players in Okpanam and Asaba train, travel and play.\n\nSomeone from our team will contact you with the next steps, including how your name or logo will appear.\n\nThank you for believing in our players.'],
  'volunteer received': () => ['Thank you for offering to volunteer with JOFA', 'Thank you for offering your time to Johnny Football Academy. We have received your form.\n\nSomeone from the academy will read it and contact you about where you could help. Because many of our players are children, we speak with every volunteer before they begin.'],
  'volunteer accepted': () => ['Welcome to the JOFA volunteers', 'We would be glad to have you with us as a volunteer.\n\nSomeone from the academy will contact you to agree your first day and introduce you to the coaches.\n\nThank you for giving your time to our players.'],
  'contact received': () => ['We have received your message', 'Thank you for contacting Johnny Football Academy. Your message has reached us, and someone from our team will reply.\n\nIf it is urgent, please call us.'],
};
// "Dear …" and the sign-off are added to every email, so nobody has to type them.
const letter = (name, body) => `Dear ${first(name)},\n\n${body}\n\n${sign()}`;
const DAY = 864e5, adult = dob => !!dob && Date.now() - Date.parse(dob) > 18 * 365.25 * DAY;
export function write(kind, what, v) {
  const team = TEAM_FORMS.includes(kind), w = WORDS[`${team ? 'team' : kind} ${what}`]; if (!w) return null; const mine = row("SELECT subject, body FROM words WHERE form=? AND what=? AND body<>''", kind, what); const own = team && adult(v.dob) && !!v.email, to = own ? v.email : team ? v.gemail : v.email; if (!to) return null;
  const name = team && teamName(kind), [subject, body] = mine ? [mine.subject, mine.body].map(s => s.replaceAll('{team}', name || 'JOFA')) : w({ team: name, own }); return { to, subject, text: letter(own || !team ? v.name : v.guardian, body) };
}
// Turned on when the site is hosted and sending is connected.
export const SENDING = false;
// The email for a forgotten password. It says nothing about who asked, and that doing nothing is safe.
export const resetMail = (a, url) => ({ to: a.login, subject: 'Choose a new JOFA admin password', text: letter(a.name, `Someone asked for a new password for your JOFA admin account. To choose one, open this link within 30 minutes. It works once.\n\n${url}\n\nIf this was not you, do nothing. Your password stays the same.`) });
// The email for a new person. It carries a private link, never a password: they choose their own when they open it.
export const welcomeMail = (a, by, jobs, url) => ({ to: a.login, subject: `${by} has added you to the JOFA admin`, text: letter(a.name, `${by} has given you access to the Johnny Football Academy admin, where the website is kept up to date.\n\nYour role: ${['Staff', 'Admin', 'Owner'][a.main]}${a.title ? `, ${a.title}` : ''}\nYou can work on: ${a.main ? 'everything on the website' : jobs.join(', ')}\nYou sign in with: ${a.login}\n\nOpen this link to choose your own password. It works once, for two days.\n\n${url}\n\nDo not share this link. If you were not expecting this, you can ignore it.`) });
// Emails to admins wait here, one of each kind for a person. The sender must skip any that have run out.
export const post = (id, kind, until, m) => db.prepare("INSERT INTO post(admin_id, kind, until, box) VALUES(?,?,?,?) ON CONFLICT(admin_id, kind) DO UPDATE SET until=excluded.until, status='waiting', box=excluded.box").run(id, kind, until, lock(m, `post ${id} ${kind}`));
// A form is stored even if its email cannot be written.
export function queue(e, what, now = Date.now()) { try { const m = write(e.kind, what, unlock(e.box, `${e.kind} ${e.once}`)); if (m) db.prepare('INSERT INTO mails(entry_id, kind, at, box) VALUES(?,?,?,?)').run(e.id, what, new Date(now).toISOString(), lock(m, `mail ${e.id} ${what}`)); } catch (x) { console.error('email not written', x.message); } }
export const mailsFor = id => db.prepare('SELECT id, kind, at, status, box FROM mails WHERE entry_id=? ORDER BY id').all(id).flatMap(({ box, ...m }) => { try { return [{ ...m, ...unlock(box, `mail ${id} ${m.kind}`) }]; } catch { return []; } });
// Who a form's emails go to: the player when grown up, otherwise the parent.
export function person(kind, v) { const team = TEAM_FORMS.includes(kind), own = team && adult(v.dob) && !!v.email; return { to: (own ? v.email : team ? v.gemail : v.email) || '', name: own || !team ? v.name : v.guardian }; }
// An email one admin writes to one person. It waits with the form, like the others.
export function reply(e, v, subject, body, by, now = Date.now()) { const p = person(e.kind, v), m = { to: p.to, subject, text: letter(p.name, body), by }; db.prepare('INSERT INTO mails(entry_id, kind, at, box) VALUES(?,?,?,?)').run(e.id, 'reply', new Date(now).toISOString(), lock(m, `mail ${e.id} reply`)); return m; }
// Every automatic email with the words it has now, for the admin to read and change.
const PLAIN = { team: '{team}', own: false }, NAMES = { partner: 'Partner', volunteer: 'Volunteer', contact: 'Contact' };
export const wording = () => db.prepare('SELECT * FROM words ORDER BY id').all().map(w => { const [subject, body] = WORDS[`${NAMES[w.form] ? w.form : 'team'} ${w.what}`](PLAIN); return { id: w.id, form: w.form, what: w.what, name: NAMES[w.form] || teamName(w.form), own: !!w.body, subject: w.subject || subject, body: w.body || body, sign: sign() }; });
